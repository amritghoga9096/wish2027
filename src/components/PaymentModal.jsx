import React, { useState } from 'react';
import { X, Crown, ShieldCheck, Loader2, ExternalLink, CheckCircle2, AlertCircle } from 'lucide-react';
import { BRAND_CONFIG } from '../config/monetization.js';

export default function PaymentModal({
  open,
  onClose,
  defaultName,
  telegramId = '',
  serverConfig,
  onVipUnlocked,
}) {
  const [customerName, setCustomerName] = useState(defaultName || '');
  const [customerPhone, setCustomerPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [orderData, setOrderData] = useState(null);
  const [confirming, setConfirming] = useState(false);

  if (!open) return null;

  const price = serverConfig?.vipPack?.price ?? BRAND_CONFIG.defaultVipPrice;
  const currency = serverConfig?.vipPack?.currency ?? 'INR';

  const handleCreateOrder = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const resp = await fetch('/api/payment/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: customerName.trim() || 'Wish2027 User',
          customerPhone: customerPhone.trim(),
          telegramId: telegramId || '',
          plan: 'vip_gold_2027',
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.success) {
        throw new Error(data.error || 'Unable to start payment. Please try again.');
      }
      setOrderData(data);

      if (data.mode === 'live' && data.paymentUrl) {
        window.open(data.paymentUrl, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      setError(err.message || 'Payment service temporarily unavailable');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoConfirm = async () => {
    if (!orderData?.orderId) return;
    setConfirming(true);
    setError('');
    try {
      const resp = await fetch('/api/payment/demo-confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: orderData.orderId }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.success) throw new Error(data.error || 'Verification failed');
      onVipUnlocked(data.vipToken || orderData.orderId);
      setOrderData(null);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setConfirming(false);
    }
  };

  const handleCheckLiveStatus = async () => {
    if (!orderData?.orderId) return;
    setConfirming(true);
    setError('');
    try {
      const resp = await fetch(`/api/payment/status/${orderData.orderId}`);
      const data = await resp.json();
      if (data.vipUnlocked) {
        onVipUnlocked(orderData.orderId);
        setOrderData(null);
        onClose();
      } else {
        setError('Payment abhi pending hai. Payment complete karne ke baad dubara verify dabaiye.');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="luxury-card-gold relative w-full max-w-md rounded-3xl p-5 shadow-2xl">
        <button
          type="button"
          onClick={() => {
            setOrderData(null);
            setError('');
            onClose();
          }}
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

        {!orderData ? (
          <form onSubmit={handleCreateOrder} className="mt-4 space-y-3">
            <div className="flex items-center justify-between rounded-2xl border border-amber-400/25 bg-black/40 px-4 py-3">
              <span className="text-sm font-bold text-amber-100">Total Payable</span>
              <span className="font-display text-2xl font-black text-amber-300">
                {BRAND_CONFIG.currencySymbol}{price}{' '}
                <span className="text-xs font-semibold text-amber-200/70">{currency}</span>
              </span>
            </div>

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

            <button
              type="submit"
              disabled={loading}
              className="gold-btn flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-black text-slate-950 transition hover:brightness-105 disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Processing...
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

              {orderData.mode === 'demo' ? (
                <button
                  type="button"
                  disabled={confirming}
                  onClick={handleDemoConfirm}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-400 py-3 text-sm font-black text-slate-950 hover:brightness-105"
                >
                  {confirming ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                  Complete Payment & Unlock VIP
                </button>
              ) : (
                <>
                  {orderData.paymentUrl && (
                    <a
                      href={orderData.paymentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="gold-btn mt-4 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-black text-slate-950"
                    >
                      Continue To Payment <ExternalLink className="h-4 w-4" />
                    </a>
                  )}
                  <button
                    type="button"
                    disabled={confirming}
                    onClick={handleCheckLiveStatus}
                    className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 py-2.5 text-xs font-bold text-emerald-200"
                  >
                    {confirming ? 'Checking...' : 'Verify Payment & Unlock VIP'}
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
