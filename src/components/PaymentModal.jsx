import React, { useEffect, useState } from 'react';
import { X, Crown, ShieldCheck, Loader2, ExternalLink, CheckCircle2, AlertCircle, Copy, Check } from 'lucide-react';
import { BRAND_CONFIG } from '../config/monetization.js';
import { getTelegramInitData, openExternalLink } from '../utils/telegram.js';

const GUEST_ORDER_STORAGE_KEY = 'wish2027_guest_order';

function loadStoredGuestOrder() {
  try {
    const raw = localStorage.getItem(GUEST_ORDER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveStoredGuestOrder(order) {
  try {
    localStorage.setItem(GUEST_ORDER_STORAGE_KEY, JSON.stringify(order));
  } catch {
    // Browser storage unavailable — order sirf is modal session me rahega.
  }
}

function clearStoredGuestOrder() {
  try {
    localStorage.removeItem(GUEST_ORDER_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

function loadRazorpayScript() {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);

  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function availablePaymentMethods(serverConfig) {
  const methods = serverConfig?.paymentMethods;
  const list = [];

  if (methods?.manualUpi?.enabled) {
    list.push({ id: 'manual_upi', label: 'UPI (Manual)' });
  }
  if (methods?.razorpay?.enabled) {
    list.push({ id: 'razorpay', label: 'Razorpay (Auto)' });
  }
  if (methods?.razorpayLink?.enabled) {
    list.push({ id: 'razorpay_link', label: 'Razorpay Link' });
  }
  if (methods?.basepay?.enabled) {
    list.push({ id: 'basepay', label: 'BasePay' });
  }

  return list;
}

function preferredMethodId(serverConfig) {
  const methods = availablePaymentMethods(serverConfig).map((m) => m.id);

  for (const preferred of ['razorpay', 'manual_upi', 'razorpay_link', 'basepay']) {
    if (methods.includes(preferred)) return preferred;
  }

  return '';
}

export default function PaymentModal({
  open,
  onClose,
  defaultName,
  telegramId = '',
  telegramInitData = '',
  serverConfig,
  onVipUnlocked,
}) {
  const [customerName, setCustomerName] = useState(defaultName || '');
  const [customerPhone, setCustomerPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [orderData, setOrderData] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [checking, setChecking] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('');
  const [utr, setUtr] = useState('');
  const [submittingUtr, setSubmittingUtr] = useState(false);
  const [copiedUpi, setCopiedUpi] = useState(false);

  // Server config aate hi default payment method set karo
  // (Razorpay auto > Manual UPI > Razorpay Link > BasePay).
  useEffect(() => {
    if (!paymentMethod) {
      const preferred = preferredMethodId(serverConfig);
      if (preferred) {
        setPaymentMethod(preferred);
      }
    }
  }, [serverConfig, paymentMethod]);

  // Modal dobara khulne par pichla guest order restore karo,
  // taaki user UTR submit / status check jaari rakh sake.
  useEffect(() => {
    if (!open) return;

    const stored = loadStoredGuestOrder();

    if (stored?.orderId && stored?.token) {
      setOrderData((prev) =>
        prev || {
          orderId: stored.orderId,
          paymentMethod: stored.paymentMethod || 'manual_upi',
          amount: stored.amount,
          currency: stored.currency || 'INR',
          guestAccessToken: stored.token,
          upiId: stored.upiId || '',
          payeeName: stored.payeeName || '',
          upiIntentUrl: stored.upiIntentUrl || '',
          qrCode: stored.qrCode || '',
          paymentUrl: stored.paymentUrl || '',
          razorpayOrderId: stored.razorpayOrderId || '',
          keyId: stored.keyId || '',
        }
      );
      setInfoMsg(
        'Pichla order mila hai. Payment complete hai to "Verify Payment" dabayein, warna neeche UTR submit karein.'
      );
    }
    // Sirf open hone par restore karna hai — orderData jaan-bujh kar deps me nahi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const price = serverConfig?.vipPack?.price ?? BRAND_CONFIG.defaultVipPrice;
  const currency = serverConfig?.vipPack?.currency ?? 'INR';
  const methods = availablePaymentMethods(serverConfig);
  const hasTelegramSession = Boolean(telegramInitData || getTelegramInitData());

  const tokenForOrder = (order) => {
    if (order?.guestAccessToken) return order.guestAccessToken;

    const stored = loadStoredGuestOrder();
    return stored?.orderId === order?.orderId ? stored.token : '';
  };

  const buildAuthHeaders = (order) => {
    const headers = { 'Content-Type': 'application/json' };
    const initData = telegramInitData || getTelegramInitData();

    if (initData) {
      headers['x-telegram-init-data'] = initData;
    }

    const token = tokenForOrder(order);

    if (token) {
      headers['x-guest-order-token'] = token;
    }

    return headers;
  };

  const handleClose = () => {
    setOrderData(null);
    setError('');
    setInfoMsg('');
    setUtr('');
    onClose();
  };

  const verifyRazorpayPayment = async (order, response) => {
    setConfirming(true);
    setError('');

    try {
      const resp = await fetch('/api/payment/razorpay/verify', {
        method: 'POST',
        headers: buildAuthHeaders(order),
        body: JSON.stringify({
          orderId: order.orderId,
          razorpay_order_id: response.razorpay_order_id,
          razorpay_payment_id: response.razorpay_payment_id,
          razorpay_signature: response.razorpay_signature,
        }),
      });
      const data = await resp.json().catch(() => ({}));

      if (data.vipUnlocked) {
        clearStoredGuestOrder();
        onVipUnlocked(order.orderId);
        setOrderData(null);
        onClose();
        return;
      }

      if (data.success) {
        setInfoMsg(
          data.message ||
            'Payment verify ho gaya hai. VIP jald hi unlock hoga — "Verify Payment" dabakar status check karein.'
        );
        setOrderData((prev) =>
          prev ? { ...prev, status: data.status || prev.status } : prev
        );
        return;
      }

      throw new Error(
        data.error ||
          'Payment verify nahi hua. "Verify Payment" dabakar status check karein.'
      );
    } catch (err) {
      setError(err.message || 'Payment verify failed. Dobara try karein.');
    } finally {
      setConfirming(false);
    }
  };

  const openRazorpayCheckout = async (order) => {
    if (!order?.razorpayOrderId || !order?.keyId) {
      setError('Razorpay order details nahi mili. Dobara try karein.');
      return;
    }

    setError('');
    setInfoMsg('');

    const loaded = await loadRazorpayScript();

    if (!loaded || !window.Razorpay) {
      setError(
        'Razorpay checkout load nahi hua. Internet check karke dobara try karein, ya UPI choose karein.'
      );
      return;
    }

    setConfirming(true);

    try {
      const rzp = new window.Razorpay({
        key: order.keyId,
        amount: Math.round(Number(order.amount ?? price) * 100),
        currency: order.currency || currency || 'INR',
        name: 'Wish2027',
        description: 'VIP Gold 2027 Pack',
        order_id: order.razorpayOrderId,
        prefill: {
          name: customerName.trim() || undefined,
          contact: customerPhone.trim() || undefined,
        },
        notes: { orderId: order.orderId },
        theme: { color: '#b45309' },
        handler: (response) => {
          verifyRazorpayPayment(order, response);
        },
        modal: {
          ondismiss: () => {
            setConfirming(false);
            setInfoMsg(
              'Payment popup band ho gaya hai. Agar payment complete ho gaya tha to "Verify Payment" dabayein — warna "Pay with Razorpay" se dobara try karein.'
            );
          },
        },
      });

      rzp.on('payment.failed', () => {
        setConfirming(false);
        setError('Payment fail ho gaya. Dobara try karein ya UPI choose karein.');
      });

      rzp.open();
    } catch (err) {
      setConfirming(false);
      setError(err?.message || 'Razorpay checkout open nahi hua.');
    }
  };

  const handleCreateOrder = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');
    setLoading(true);

    try {
      const resp = await fetch('/api/payment/create-order', {
        method: 'POST',
        headers: buildAuthHeaders(null),
        body: JSON.stringify({
          customerName: customerName.trim() || 'Wish2027 User',
          customerPhone: customerPhone.trim(),
          plan: 'vip_gold_2027',
          paymentMethod: paymentMethod || undefined,
          telegramInitData: telegramInitData || getTelegramInitData() || undefined,
        }),
      });
      const data = await resp.json().catch(() => ({}));

      if (!resp.ok || !data.success) {
        throw new Error(data.error || 'Unable to start payment. Please try again.');
      }

      if (data.guestAccessToken) {
        saveStoredGuestOrder({
          orderId: data.orderId,
          token: data.guestAccessToken,
          paymentMethod: data.paymentMethod,
          amount: data.amount,
          currency: data.currency,
          upiId: data.upiId || '',
          payeeName: data.payeeName || '',
          upiIntentUrl: data.upiIntentUrl || '',
          qrCode: data.qrCode || '',
          paymentUrl: data.paymentUrl || '',
          razorpayOrderId: data.razorpayOrderId || '',
          keyId: data.keyId || '',
        });
      }

      setOrderData(data);

      if (data.paymentMethod === 'razorpay') {
        openRazorpayCheckout(data);
      }
    } catch (err) {
      setError(err.message || 'Payment service temporarily unavailable');
    } finally {
      setLoading(false);
    }
  };

  const handleCheckStatus = async () => {
    if (!orderData?.orderId) return;

    setChecking(true);
    setError('');

    try {
      const resp = await fetch(`/api/payment/status/${orderData.orderId}`, {
        headers: buildAuthHeaders(orderData),
      });
      const data = await resp.json().catch(() => ({}));

      if (!resp.ok || !data.success) {
        throw new Error(data.error || 'Payment status nahi mila. Dobara try karein.');
      }

      if (data.vipUnlocked) {
        clearStoredGuestOrder();
        onVipUnlocked(orderData.orderId);
        setOrderData(null);
        onClose();
        return;
      }

      setOrderData((prev) =>
        prev
          ? { ...prev, status: data.status, utrStatus: data.utrStatus }
          : prev
      );

      if (data.status === 'REJECTED') {
        setError(
          data.rejectionReason
            ? `Payment reject ho gaya hai: ${data.rejectionReason}`
            : 'Payment reject ho gaya hai. Support se sampark karein.'
        );
      } else if (data.utrStatus === 'PENDING') {
        setInfoMsg(
          'UTR submit ho chuka hai. Admin verification ke baad VIP unlock hoga — thodi der me dobara check karein.'
        );
      } else {
        setInfoMsg(
          'Payment abhi pending hai. Payment complete karke dobara "Verify Payment" dabayein.'
        );
      }
    } catch (err) {
      setError(err.message || 'Status check failed. Dobara try karein.');
    } finally {
      setChecking(false);
    }
  };

  const handleSubmitUtr = async (e) => {
    e.preventDefault();

    if (!orderData?.orderId) return;

    if (!utr.trim()) {
      setError('UTR / transaction reference daalein.');
      return;
    }

    setSubmittingUtr(true);
    setError('');

    try {
      const resp = await fetch('/api/payment/submit-utr', {
        method: 'POST',
        headers: buildAuthHeaders(orderData),
        body: JSON.stringify({
          orderId: orderData.orderId,
          utr: utr.trim(),
        }),
      });
      const data = await resp.json().catch(() => ({}));

      if (!resp.ok || !data.success) {
        throw new Error(data.error || 'UTR submit nahi hua. Dobara try karein.');
      }

      setOrderData((prev) =>
        prev ? { ...prev, utrStatus: data.utrStatus || 'PENDING' } : prev
      );
      setUtr('');
      setInfoMsg(
        'UTR submit ho gaya hai! Admin verify karega, phir VIP unlock hoga.'
      );
    } catch (err) {
      setError(err.message || 'UTR submit failed. Dobara try karein.');
    } finally {
      setSubmittingUtr(false);
    }
  };

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(orderData?.upiId || '');
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 2000);
    } catch {
      // Clipboard available nahi hai — user manually copy kar sakta hai.
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="luxury-card-gold relative w-full max-w-md rounded-3xl p-5 shadow-2xl">
        <button
          type="button"
          onClick={handleClose}
          className="absolute right-4 top-4 rounded-full bg-white/10 p-1.5 text-amber-100 hover:bg-white/20"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-3">
          <img
            src="/assets/vip-gold-badge.webp"
            alt="VIP Gold"
            className="h-12 w-12 rounded-2xl border border-amber-300/50 object-cover"
          />
          <div>
            <h3 className="font-display text-xl font-black gold-shimmer-text">
              VIP Gold 2027 Pack
            </h3>
            <p className="text-xs text-amber-100/70">
              Instant Unlock • Watermark-Free HD • Ad-Free
            </p>
          </div>
        </div>

        {error && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 p-3 text-xs text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {infoMsg && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 p-3 text-xs text-emerald-200">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{infoMsg}</span>
          </div>
        )}

        {!orderData ? (
          <form onSubmit={handleCreateOrder} className="mt-4 space-y-3">
            <div className="flex items-center justify-between rounded-2xl border border-amber-400/25 bg-black/40 px-4 py-3">
              <span className="text-sm font-bold text-amber-100">Total Payable</span>
              <span className="font-display text-2xl font-black text-amber-300">
                {BRAND_CONFIG.currencySymbol}{price}{' '}
                <span className="text-xs font-semibold text-amber-200/70">{currency}</span>
              </span>
            </div>

            {methods.length > 0 && (
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-amber-200/80">
                  Payment Method
                </label>
                <div className="flex flex-wrap gap-2">
                  {methods.map((method) => (
                    <button
                      key={method.id}
                      type="button"
                      onClick={() => setPaymentMethod(method.id)}
                      className={`rounded-xl px-3 py-2 text-xs font-black transition ${
                        paymentMethod === method.id
                          ? 'gold-btn text-slate-950'
                          : 'border border-white/15 bg-black/50 text-amber-100 hover:bg-white/10'
                      }`}
                    >
                      {method.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {methods.length === 0 && serverConfig && (
              <div className="rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2.5 text-xs font-bold text-amber-200">
                Abhi koi payment method available nahi hai. Thodi der baad try karein.
              </div>
            )}

            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase text-amber-200/80">
                Your Name
              </label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Enter your name"
                className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase text-amber-200/80">
                Mobile / WhatsApp (Optional)
              </label>
              <input
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="10-digit mobile number"
                className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
              />
            </div>

            {telegramId && !hasTelegramSession && (
              <p className="text-[11px] leading-relaxed text-amber-100/60">
                Telegram session verify nahi ho raha hai — ye order guest order
                banega aur VIP isi browser me unlock hoga.
              </p>
            )}

            <button
              type="submit"
              disabled={loading || !paymentMethod}
              className="gold-btn flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-black text-slate-950 transition hover:brightness-105 disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Processing...
                </>
              ) : paymentMethod === 'razorpay' ? (
                <>
                  <Crown className="h-4 w-4" /> Pay {BRAND_CONFIG.currencySymbol}{price} with Razorpay
                </>
              ) : (
                <>
                  <Crown className="h-4 w-4" /> Pay {BRAND_CONFIG.currencySymbol}{price} & Unlock VIP
                </>
              )}
            </button>

            <div className="flex items-center justify-center gap-1.5 text-[11px] text-amber-100/55">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              100% Secure Encrypted Checkout
            </div>
          </form>
        ) : (
          <div className="mt-4 space-y-3">
            <div className="rounded-2xl border border-amber-400/30 bg-black/45 p-4 text-center">
              <p className="text-xs font-semibold text-amber-200/75">Order Reference</p>
              <p className="mt-0.5 font-mono text-sm font-bold text-white">{orderData.orderId}</p>
              {orderData.amount != null && (
                <p className="mt-1 text-[11px] text-amber-100/65">
                  {BRAND_CONFIG.currencySymbol}{orderData.amount} {orderData.currency || currency}
                  {orderData.paymentMethod ? ` • ${orderData.paymentMethod}` : ''}
                </p>
              )}

              {orderData.guestAccessToken && (
                <p className="mt-2 text-[11px] leading-relaxed text-amber-100/60">
                  Ye order is browser me save ho gaya hai. Modal band karke
                  dobara kholne par bhi order milega.
                </p>
              )}

              {orderData.paymentMethod === 'manual_upi' && (
                <div className="mt-3 space-y-2 rounded-xl border border-amber-400/25 bg-black/40 p-3 text-left">
                  <p className="text-xs font-bold text-amber-100">UPI se payment karein</p>

                  {orderData.upiId && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="break-all font-mono text-xs text-white">
                        {orderData.upiId}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyUpi}
                        className="shrink-0 rounded-lg border border-amber-400/30 bg-amber-400/15 p-1.5 text-amber-200"
                        aria-label="Copy UPI ID"
                        title="Copy UPI ID"
                      >
                        {copiedUpi ? (
                          <Check className="h-3.5 w-3.5 text-emerald-300" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  )}

                  <p className="text-[11px] leading-relaxed text-amber-100/70">
                    Amount aur order reference payment app me auto-filled
                    aayega. Payment ke baad neeche UTR submit karein.
                  </p>

                  {orderData.qrCode && (
                    <img
                      src={orderData.qrCode}
                      alt="UPI QR Code"
                      className="mx-auto w-40 rounded-xl border border-amber-300/40 object-contain"
                    />
                  )}

                  {orderData.upiIntentUrl && (
                    <a
                      href={orderData.upiIntentUrl}
                      className="gold-btn mt-1 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-black text-slate-950"
                    >
                      Pay with UPI App <ExternalLink className="h-4 w-4" />
                    </a>
                  )}
                </div>
              )}

              {orderData.paymentMethod === 'razorpay' && (
                <button
                  type="button"
                  disabled={confirming}
                  onClick={() => openRazorpayCheckout(orderData)}
                  className="gold-btn mt-4 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-black text-slate-950 disabled:opacity-60"
                >
                  {confirming ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : null}
                  Pay with Razorpay <ExternalLink className="h-4 w-4" />
                </button>
              )}

              {orderData.paymentUrl && (
                <button
                  type="button"
                  onClick={() => openExternalLink(orderData.paymentUrl)}
                  className="gold-btn mt-4 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-black text-slate-950"
                >
                  Continue To Payment <ExternalLink className="h-4 w-4" />
                </button>
              )}

              {(orderData.paymentMethod === 'manual_upi' ||
                orderData.paymentMethod === 'razorpay_link') &&
                (orderData.utrStatus === 'PENDING' ? (
                  <p className="mt-3 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3 py-2.5 text-xs font-bold text-emerald-200">
                    UTR submit ho chuka hai — admin verification pending hai.
                  </p>
                ) : (
                  <form onSubmit={handleSubmitUtr} className="mt-3 space-y-2 text-left">
                    <label className="block text-[11px] font-bold uppercase text-amber-200/80">
                      {orderData.paymentMethod === 'manual_upi'
                        ? 'UPI UTR / Transaction ID'
                        : 'Razorpay Payment ID / Transaction Reference'}
                    </label>
                    <input
                      type="text"
                      value={utr}
                      onChange={(e) => setUtr(e.target.value)}
                      placeholder={
                        orderData.paymentMethod === 'manual_upi'
                          ? 'e.g. 12-digit UTR number'
                          : 'e.g. pay_xxxxxxxxxxxxxx'
                      }
                      className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                    />
                    <p className="text-[11px] leading-relaxed text-amber-100/60">
                      {orderData.paymentMethod === 'manual_upi'
                        ? 'Payment ke baad UPI app se 12-digit UTR / transaction ID yahan daalein. Admin verify karke VIP unlock karega.'
                        : 'Payment ke baad Razorpay payment ID (pay_...) ya transaction reference yahan daalein. Admin verify karke VIP unlock karega.'}
                    </p>
                    <button
                      type="submit"
                      disabled={submittingUtr}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 py-2.5 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/25 disabled:opacity-60"
                    >
                      {submittingUtr ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4" />
                      )}
                      {submittingUtr ? 'Submitting...' : 'Submit UTR for Verification'}
                    </button>
                  </form>
                ))}

              <button
                type="button"
                disabled={checking}
                onClick={handleCheckStatus}
                className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 py-2.5 text-xs font-bold text-emerald-200 disabled:opacity-60"
              >
                {checking ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                {checking ? 'Checking...' : 'Verify Payment & Unlock VIP'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
