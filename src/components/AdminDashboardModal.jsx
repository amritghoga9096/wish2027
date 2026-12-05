import React, { useState } from 'react';
import { X, Shield, KeyRound, RefreshCw, CheckCircle2, Terminal } from 'lucide-react';

/**
 * Owner-only Admin & Payment Gateway Signature Diagnostic Modal
 * Access via URL: https://yourdomain.in/?admin=1
 *
 * NOTE: Ye purana chhota diagnostic modal hai. Complete owner panel
 * (/admin) AdminPanelPage.jsx me hai jahan pending UTR queue,
 * approve/reject sab kuch hai. Is modal me sirf quick overview
 * aur signature test rakha gaya hai.
 */
export default function AdminDashboardModal({ open, onClose }) {
  const [adminKey, setAdminKey] = useState('');
  const [overview, setOverview] = useState(null);
  const [sigTest, setSigTest] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const loadOverview = async (e) => {
    e?.preventDefault();
    setLoading(true);
    setError('');
    try {
      const resp = await fetch('/api/admin/overview', {
        headers: { 'x-admin-key': adminKey.trim() },
      });
      const data = await resp.json();
      if (!resp.ok || !data.success) throw new Error(data.error || 'Unauthorized');
      setOverview(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const runSignatureTest = async () => {
    setError('');
    try {
      const resp = await fetch('/api/admin/payment/test-signature', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-key': adminKey.trim(),
        },
        body: JSON.stringify({ customerName: 'Test Indian User' }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.success) throw new Error(data.error || 'Failed');
      setSigTest(data);
    } catch (err) {
      setError(err.message);
    }
  };

  const manualApproveOrder = async (orderId) => {
    setError('');
    try {
      const resp = await fetch(`/api/admin/orders/${orderId}/approve`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-key': adminKey.trim(),
        },
        body: JSON.stringify({ reviewedBy: 'admin-modal' }),
      });
      const data = await resp.json().catch(() => ({}));

      if (!resp.ok || !data.success) {
        throw new Error(
          data.error || 'Approve failed. Sirf UTR-submitted orders approve hote hain.'
        );
      }

      loadOverview();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/85 p-3 backdrop-blur-md">
      <div className="relative my-6 w-full max-w-xl rounded-3xl border border-amber-400/40 bg-[#120622] p-5 text-amber-50 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full bg-white/10 p-1.5 text-amber-200 hover:bg-white/20"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-xl font-black text-amber-200">
              Wish2027 Owner Control & Gateway Tester
            </h2>
            <p className="text-[11px] text-amber-100/60">
              Revenue • Orders • Payment Signature Inspector
            </p>
          </div>
        </div>

        {error && (
          <div className="mt-3 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
            {error}
          </div>
        )}

        {!overview ? (
          <form onSubmit={loadOverview} className="mt-4 space-y-3">
            <label className="block text-xs font-bold text-amber-200/80">
              Enter <code>ADMIN_SECRET_KEY</code> (from <code>.env</code>)
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <KeyRound className="absolute left-3 top-3 h-4 w-4 text-amber-300/60" />
                <input
                  type="password"
                  required
                  value={adminKey}
                  onChange={(e) => setAdminKey(e.target.value)}
                  placeholder="Enter Admin Secret Key"
                  className="w-full rounded-xl border border-white/15 bg-black/50 py-2.5 pl-9 pr-3 text-sm text-white focus:border-amber-400 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="gold-btn rounded-xl px-4 text-xs font-black text-slate-950"
              >
                {loading ? 'Checking...' : 'Unlock'}
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-4 space-y-4">
            {/* KPI Summary */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                { label: 'Revenue', val: `₹${overview.stats.totalRevenue}` },
                { label: 'Paid Orders', val: overview.stats.paidOrdersCount },
                { label: 'Bot Users', val: overview.stats.totalUsers },
                { label: 'VIP Users', val: overview.stats.vipUsers },
                { label: 'App-Open Ads', val: overview.stats.appOpenAdViews || 0 },
                { label: 'Ad Clicks', val: overview.stats.appOpenAdClicks || 0 },
                { label: 'Rewarded Ads', val: overview.stats.rewardedAdViews || 0 },
                { label: 'Deal Clicks', val: overview.stats.affiliateClicks || 0 },
              ].map((k) => (
                <div
                  key={k.label}
                  className="rounded-xl border border-amber-400/20 bg-black/40 p-2.5 text-center"
                >
                  <p className="text-[10px] font-bold uppercase text-amber-200/60">{k.label}</p>
                  <p className="mt-0.5 text-lg font-black text-amber-300">{k.val}</p>
                </div>
              ))}
            </div>

            {/* System Health Pills */}
            <div className="rounded-2xl border border-white/10 bg-black/35 p-3 text-[11px] space-y-1">
              <div className="flex justify-between">
                <span className="text-amber-100/60">Database:</span>
                <strong className="text-emerald-300">{overview.system.database}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-amber-100/60">Telegram Bot:</span>
                <strong className="text-sky-300">{overview.system.telegramBot}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-amber-100/60">Payment Gateway:</span>
                <strong className="text-amber-300">
                  {overview.system.paymentMode} • {overview.system.signType} ({overview.system.requestFormat})
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-amber-100/60">Razorpay Orders API:</span>
                <strong className="text-emerald-300">{overview.system.razorpay || 'NOT_CONFIGURED'}</strong>
              </div>
            </div>

            {/* Gateway Signature Inspector */}
            <div className="rounded-2xl border border-amber-400/25 bg-amber-500/10 p-3">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-extrabold text-amber-200">
                  <Terminal className="h-3.5 w-3.5" /> Chinese / Custom Gateway Signature Tester
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={runSignatureTest}
                    className="rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-black text-slate-950"
                  >
                    Test Signature
                  </button>
                  <button
                    type="button"
                    onClick={loadOverview}
                    className="rounded-lg bg-white/10 p-1.5 text-amber-200"
                    title="Refresh"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {sigTest && (
                <div className="mt-2.5 space-y-1.5 text-[10px]">
                  <p className="text-amber-100/80">
                    <strong>Generated Sign ({sigTest.debug.signType}):</strong>{' '}
                    <code className="break-all text-emerald-300">{sigTest.debug.signature}</code>
                  </p>
                  <pre className="max-h-40 overflow-auto rounded-xl bg-black/70 p-2.5 font-mono text-[10px] text-amber-100/85">
                    {JSON.stringify(sigTest.samplePayload, null, 2)}
                  </pre>
                </div>
              )}
            </div>

            {/* Recent Orders */}
            <div>
              <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-amber-200/80">
                Recent VIP Orders ({overview.recentOrders.length})
              </h3>
              <div className="max-h-48 space-y-1.5 overflow-y-auto">
                {overview.recentOrders.length === 0 ? (
                  <p className="rounded-xl bg-black/30 p-3 text-center text-xs text-amber-100/50">
                    No orders yet.
                  </p>
                ) : (
                  overview.recentOrders.map((o) => (
                    <div
                      key={o.orderId}
                      className="flex items-center justify-between rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-[11px]"
                    >
                      <div>
                        <p className="font-mono font-bold text-white">{o.orderId}</p>
                        <p className="text-[10px] text-amber-100/60">
                          {o.customerName} • ₹{o.amount} ({o.paymentMethod || o.mode})
                          {o.utr ? ` • UTR: ${o.utr}` : ''}
                          {o.utrStatus && o.utrStatus !== 'NOT_SUBMITTED'
                            ? ` • ${o.utrStatus}`
                            : ''}
                        </p>
                      </div>
                      {o.status === 'PAID' ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" /> PAID
                        </span>
                      ) : o.status === 'PENDING' && o.utrStatus === 'PENDING' ? (
                        <button
                          type="button"
                          onClick={() => manualApproveOrder(o.orderId)}
                          className="rounded-lg bg-amber-400 px-2 py-1 text-[10px] font-black text-slate-950"
                        >
                          Approve
                        </button>
                      ) : (
                        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold text-amber-100/70">
                          {o.status}
                        </span>
                      )}
                    </div>
                  ))
                )}
              </div>
              <p className="mt-2 text-[10px] text-amber-100/50">
                Pending UTR approve/reject ke liye poora Admin Panel (/admin) use karein.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
