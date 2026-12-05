import React, { useState } from 'react';
import {
  Shield,
  KeyRound,
  RefreshCw,
  CheckCircle2,
  Terminal,
  Crown,
  ShoppingBag,
  Tv,
  LayoutDashboard,
  Plus,
  Trash2,
  Save,
  ArrowLeft,
  RotateCw,
  Music,
  Upload,
  MessageSquareHeart,
  Gift,
  Settings2,
} from 'lucide-react';
import { LANGUAGES } from '../data/wishesData.js';
import AdminSettingsTab from './AdminSettingsTab.jsx';

/**
 * ============================================================================
 * WISH2027 — COMPLETE 8-TAB OWNER ADMIN PANEL (/admin)
 * ============================================================================
 * Zero secrets/defaults shown in UI!
 * Tabs: Overview | Spin & Prizes (%) | VIP Pack | Deals | Audio & Real Ads |
 *       Wishes | Orders & PG | Settings (.env values + payment toggles)
 */
export default function AdminPanelPage({ onExitAdmin, onCmsUpdated }) {
  const [adminKey, setAdminKey] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');
  const [overview, setOverview] = useState(null);
  const [cms, setCms] = useState(null);
  const [sigTest, setSigTest] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [rejectingOrderId, setRejectingOrderId] = useState('');
  const [rejectReason, setRejectReason] = useState('');

  const headers = (keyOverride) => ({
    'Content-Type': 'application/json',
    'x-admin-key': (keyOverride ?? adminKey).trim(),
  });

  const flashNotice = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3200);
  };

  const loadAll = async (e, keyOverride) => {
    e?.preventDefault();
    setLoading(true);
    setError('');
    try {
      const [ovResp, cmsResp] = await Promise.all([
        fetch('/api/admin/overview', { headers: headers(keyOverride) }),
        fetch('/api/admin/cms', { headers: headers(keyOverride) }),
      ]);
      const ovData = await ovResp.json();
      const cmsData = await cmsResp.json();
      if (!ovResp.ok || !ovData.success) throw new Error(ovData.error || 'Authentication failed');
      setOverview(ovData);
      setCms(cmsData.cms);
      setUnlocked(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const saveCmsSection = async (partial, successText) => {
    setSaving(true);
    setError('');
    try {
      const resp = await fetch('/api/admin/cms', {
        method: 'PUT',
        headers: headers(),
        body: JSON.stringify(partial),
      });
      const data = await resp.json();
      if (!resp.ok || !data.success) throw new Error(data.error || 'Save failed');
      setCms(data.cms);
      onCmsUpdated?.(data.cms);
      flashNotice(successText || '✅ Changes saved live!');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleAudioFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 9 * 1024 * 1024) {
      setError('Audio file must be under 9 MB.');
      return;
    }
    setUploadingAudio(true);
    setError('');
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const resp = await fetch('/api/admin/upload-audio', {
          method: 'POST',
          headers: headers(),
          body: JSON.stringify({ dataUrl: reader.result, fileName: file.name }),
        });
        const data = await resp.json();
        if (!resp.ok || !data.success) throw new Error(data.error || 'Audio upload failed');
        setCms(data.cms);
        onCmsUpdated?.(data.cms);
        flashNotice('🎵 Custom Audio uploaded & activated live!');
      } catch (err) {
        setError(err.message);
      } finally {
        setUploadingAudio(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const runSignatureTest = async () => {
    setError('');
    try {
      const resp = await fetch('/api/admin/payment/test-signature', {
        method: 'POST',
        headers: headers(),
        body: JSON.stringify({ customerName: 'Test Customer' }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.success) throw new Error(data.error || 'Test failed');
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
        headers: headers(),
        body: JSON.stringify({ reviewedBy: 'admin-panel' }),
      });
      const data = await resp.json().catch(() => ({}));

      if (!resp.ok || !data.success) {
        throw new Error(
          data.error || 'Approve failed. Sirf UTR-submitted manual orders approve hote hain.'
        );
      }

      flashNotice(`✅ Order ${orderId} approved & VIP unlocked!`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const manualRejectOrder = async (orderId) => {
    const reason = rejectReason.trim();

    if (reason.length < 3) {
      setError('Reject reason kam se kam 3 characters likhein.');
      return;
    }

    setError('');

    try {
      const resp = await fetch(`/api/admin/orders/${orderId}/reject`, {
        method: 'POST',
        headers: headers(),
        body: JSON.stringify({ reviewedBy: 'admin-panel', reason }),
      });
      const data = await resp.json().catch(() => ({}));

      if (!resp.ok || !data.success) {
        throw new Error(data.error || 'Reject failed.');
      }

      flashNotice(`Order ${orderId} rejected.`);
      setRejectingOrderId('');
      setRejectReason('');
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  // --- Spin Rewards Helpers ---
  const addSpinSlice = () => {
    const slice = {
      id: `prize-${Date.now()}`,
      label: 'New Year Surprise Gift',
      shortLabel: '🎁 Gift',
      emoji: '🎁',
      imageUrl: '',
      type: 'real_prize',
      isRealPrize: true,
      winChance: 0,
      color: '#ec4899',
      description: 'Congratulations! Claim this prize on our official Telegram Bot.',
    };
    setCms((prev) => ({ ...prev, spinRewards: [...(prev.spinRewards || []), slice] }));
  };

  const updateSpinField = (idx, field, value) => {
    setCms((prev) => {
      const next = [...(prev.spinRewards || [])];
      next[idx] = { ...next[idx], [field]: value };
      return { ...prev, spinRewards: next };
    });
  };

  const removeSpinSlice = (idx) => {
    setCms((prev) => ({
      ...prev,
      spinRewards: (prev.spinRewards || []).filter((_, i) => i !== idx),
    }));
  };

  // --- Deals Helpers ---
  const addNewDeal = () => {
    const newDeal = {
      id: `deal-${Date.now()}`,
      title: 'New Year 2027 Special Product',
      subtitle: 'Limited Time Mega Discount',
      price: '₹399',
      mrp: '₹999',
      discount: '60% OFF',
      badge: '🔥 Hot Deal',
      platform: 'Amazon India',
      emoji: '🎁',
      affiliateUrl: 'https://www.amazon.in/',
    };
    setCms((prev) => ({ ...prev, deals: [newDeal, ...(prev.deals || [])] }));
  };

  const updateDealField = (idx, field, value) => {
    setCms((prev) => {
      const nextDeals = [...prev.deals];
      nextDeals[idx] = { ...nextDeals[idx], [field]: value };
      return { ...prev, deals: nextDeals };
    });
  };

  const removeDeal = (idx) => {
    setCms((prev) => ({ ...prev, deals: prev.deals.filter((_, i) => i !== idx) }));
  };

  // --- Admin Wishes Helpers ---
  const addAdminWish = () => {
    const item = {
      id: `adm-w-${Date.now()}`,
      lang: 'hinglish',
      category: 'friends',
      text: 'Naya saal 2027 aapke liye dher saari khushiyan aur kamyabi lekar aaye! ✨',
    };
    setCms((prev) => ({ ...prev, customWishes: [item, ...(prev.customWishes || [])] }));
  };

  const totalWinWeight = (cms?.spinRewards || []).reduce(
    (sum, s) => sum + Math.max(0, Number(s.winChance) || 0),
    0
  );

  return (
    <div className="min-h-screen bg-[#06020d] px-4 py-6 text-amber-50">
      <div className="mx-auto max-w-5xl">
        {/* Top Bar */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/30 bg-white/[0.04] px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-lg font-black gold-shimmer-text">
                Wish2027 Admin Panel
              </h1>
              <p className="text-[11px] text-amber-100/60">
                Spin % • Real Prizes • Custom Audio • Live Ads • Deals • VIP • Orders • Settings (.env + Payments)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {unlocked && (
              <button
                type="button"
                onClick={() => loadAll()}
                className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-amber-200 hover:bg-white/10"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Refresh
              </button>
            )}
            <button
              type="button"
              onClick={onExitAdmin}
              className="inline-flex items-center gap-1 rounded-xl bg-amber-400/20 px-3 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-400/30"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back To App
            </button>
          </div>
        </div>

        {notice && (
          <div className="mb-4 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-bold text-emerald-200">
            {notice}
          </div>
        )}
        {error && (
          <div className="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-xs font-bold text-rose-200">
            {error}
          </div>
        )}

        {/* Secure Login Gate (ZERO secrets/defaults shown in UI!) */}
        {!unlocked ? (
          <form
            onSubmit={loadAll}
            className="luxury-glass mx-auto mt-10 max-w-md space-y-4 rounded-3xl p-6"
          >
            <div className="text-center">
              <KeyRound className="mx-auto h-10 w-10 text-amber-300" />
              <h2 className="mt-2 font-display text-2xl font-black text-amber-200">
                Owner Login
              </h2>
              <p className="mt-1 text-xs text-amber-100/65">
                Enter your private Admin Secret Key to continue.
              </p>
            </div>

            <input
              type="password"
              required
              autoComplete="current-password"
              value={adminKey}
              onChange={(e) => setAdminKey(e.target.value)}
              placeholder="Enter Admin Secret Key"
              className="w-full rounded-xl border border-amber-400/30 bg-black/50 px-4 py-3 text-sm text-white focus:border-amber-300 focus:outline-none"
            />

            <button
              type="submit"
              disabled={loading}
              className="gold-btn w-full rounded-xl py-3 text-sm font-black text-slate-950"
            >
              {loading ? 'Verifying...' : 'Sign In'}
            </button>
          </form>
        ) : (
          <div className="space-y-5">
            {/* 7 Admin Tabs */}
            <div className="flex gap-1.5 overflow-x-auto rounded-2xl border border-white/10 bg-black/45 p-1.5">
              {[
                { id: 'overview', label: 'Overview', icon: LayoutDashboard },
                { id: 'spin', label: 'Spin & Prizes %', icon: RotateCw },
                { id: 'audio_ads', label: 'Audio & Real Ads', icon: Tv },
                { id: 'vip', label: 'VIP Pack', icon: Crown },
                { id: 'deals', label: `Deals (${cms?.deals?.length || 0})`, icon: ShoppingBag },
                { id: 'wishes', label: 'Wishes', icon: MessageSquareHeart },
                { id: 'orders', label: 'Orders & PG', icon: Terminal },
                { id: 'settings', label: 'Settings', icon: Settings2 },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition ${
                      activeTab === t.id
                        ? 'gold-btn text-slate-950'
                        : 'text-amber-100/75 hover:bg-white/10'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" /> {t.label}
                  </button>
                );
              })}
            </div>

            {/* ===================== TAB 1: OVERVIEW ===================== */}
            {activeTab === 'overview' && overview && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                  {[
                    { label: 'Revenue', val: `₹${overview.stats.totalRevenue}` },
                    { label: 'Paid Orders', val: overview.stats.paidOrdersCount },
                    { label: 'Bot Users', val: overview.stats.totalUsers },
                    { label: 'VIP Users', val: overview.stats.vipUsers },
                    { label: 'Lucky Spins', val: overview.stats.luckySpins || 0 },
                    { label: 'App-Open Ads', val: overview.stats.appOpenAdViews || 0 },
                    { label: 'Rewarded Ads', val: overview.stats.rewardedAdViews || 0 },
                    { label: 'Smartlink Clicks', val: overview.stats.smartlinkClicks || 0 },
                    { label: 'Deal Clicks', val: overview.stats.affiliateClicks || 0 },
                    { label: 'Prize Claims', val: overview.stats.realPrizeClaimsCount || 0 },
                  ].map((k) => (
                    <div key={k.label} className="luxury-glass rounded-2xl p-3.5 text-center">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-amber-200/60">
                        {k.label}
                      </p>
                      <p className="mt-1 font-display text-xl font-black text-amber-300">
                        {k.val}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="luxury-glass space-y-2 rounded-2xl p-4 text-xs">
                  <h3 className="font-display text-sm font-black text-amber-200">System Health</h3>
                  <div className="flex justify-between">
                    <span className="text-amber-100/65">Database:</span>
                    <strong className="text-emerald-300">{overview.system.database}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-amber-100/65">Telegram Bot:</span>
                    <strong className="text-sky-300">{overview.system.telegramBot}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-amber-100/65">Payment Gateway:</span>
                    <strong className="text-amber-300">
                      {overview.system.paymentMode} • {overview.system.signType} ({overview.system.requestFormat})
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-amber-100/65">Razorpay Orders API:</span>
                    <strong className="text-emerald-300">{overview.system.razorpay || 'NOT_CONFIGURED'}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-amber-100/65">Payment Methods Ready:</span>
                    <strong className={overview.system.paymentMethodsReady > 0 ? 'text-emerald-300' : 'text-rose-300'}>
                      {overview.system.paymentMethodsReady || 0} / 4 — Settings tab se manage karein
                    </strong>
                  </div>
                </div>
              </div>
            )}

            {/* ===================== TAB 2: SPIN WHEEL, IMAGES & WINNING % ===================== */}
            {activeTab === 'spin' && cms && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-lg font-black text-amber-200">
                      Spin Wheel Gifts, Images & Exact Winning %
                    </h2>
                    <p className="text-xs text-amber-100/65">
                      <strong>0% = KABHI NAHI JEETEGA</strong> (server-side enforced!). Real Prize jeetne par winner ko verified Claim Code ke saath Telegram Bot par bheja jayega. Total Weight: <strong className="text-emerald-300">{totalWinWeight}%</strong>
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={addSpinSlice}
                      className="inline-flex items-center gap-1 rounded-xl border border-amber-400/40 bg-amber-400/15 px-3 py-2 text-xs font-bold text-amber-200"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Gift
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        saveCmsSection(
                          { spinRewards: cms.spinRewards },
                          '✅ Spin Wheel Prizes & Win % saved live!'
                        )
                      }
                      className="gold-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-black text-slate-950"
                    >
                      <Save className="h-3.5 w-3.5" /> {saving ? 'Saving...' : 'Save Spin'}
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  {(cms.spinRewards || []).map((slice, idx) => (
                    <div key={slice.id || idx} className="luxury-glass space-y-2.5 rounded-2xl p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className="inline-block h-4 w-4 rounded-full border border-white/50"
                            style={{ backgroundColor: slice.color }}
                          />
                          <span className="text-xs font-black text-amber-200">
                            Slice #{idx + 1}: {slice.label}
                          </span>
                          {Number(slice.winChance) <= 0 ? (
                            <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                              0% (Never Wins)
                            </span>
                          ) : (
                            <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                              Win Weight: {slice.winChance}%
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => removeSpinSlice(idx)}
                          className="inline-flex items-center gap-1 rounded-lg bg-rose-500/20 px-2.5 py-1 text-[11px] font-bold text-rose-300"
                        >
                          <Trash2 className="h-3 w-3" /> Delete
                        </button>
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                        <input
                          type="text"
                          value={slice.label}
                          onChange={(e) => updateSpinField(idx, 'label', e.target.value)}
                          placeholder="Full Prize Name"
                          className="sm:col-span-2 rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
                        />
                        <input
                          type="text"
                          value={slice.shortLabel}
                          onChange={(e) => updateSpinField(idx, 'shortLabel', e.target.value)}
                          placeholder="Wheel Short Text"
                          className="rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
                        />
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            max="100"
                            value={slice.winChance}
                            onChange={(e) =>
                              updateSpinField(idx, 'winChance', Math.max(0, Number(e.target.value)))
                            }
                            placeholder="Win %"
                            className="w-full rounded-xl border border-emerald-400/40 bg-black/50 px-3 py-2 text-xs font-bold text-emerald-300"
                          />
                          <span className="text-xs font-bold text-amber-200">%</span>
                        </div>

                        <input
                          type="text"
                          value={slice.imageUrl || ''}
                          onChange={(e) => updateSpinField(idx, 'imageUrl', e.target.value)}
                          placeholder="Gift Image URL (optional, e.g. /assets/hero-gift-2027.webp)"
                          className="sm:col-span-2 rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-sky-200"
                        />
                        <input
                          type="text"
                          value={slice.emoji || ''}
                          onChange={(e) => updateSpinField(idx, 'emoji', e.target.value)}
                          placeholder="Emoji (🎁)"
                          className="rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
                        />
                        <input
                          type="color"
                          value={slice.color || '#f59e0b'}
                          onChange={(e) => updateSpinField(idx, 'color', e.target.value)}
                          className="h-9 w-full cursor-pointer rounded-xl border border-white/15 bg-black/50 p-1"
                        />

                        <input
                          type="text"
                          value={slice.description || ''}
                          onChange={(e) => updateSpinField(idx, 'description', e.target.value)}
                          placeholder="Winner Popup Description"
                          className="sm:col-span-2 rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
                        />

                        <select
                          value={slice.type || 'deal'}
                          onChange={(e) => updateSpinField(idx, 'type', e.target.value)}
                          className="rounded-xl border border-white/15 bg-black/60 px-3 py-2 text-xs text-white"
                        >
                          <option value="real_prize">Real Prize (Telegram Claim)</option>
                          <option value="vip">Free VIP Pass</option>
                          <option value="deal">70% OFF Deal</option>
                          <option value="extra_spin">Extra +1 Spin</option>
                          <option value="poster">HD Poster / Badge</option>
                          <option value="code">Lucky Code</option>
                        </select>

                        <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs font-bold text-amber-100">
                          <input
                            type="checkbox"
                            checked={Boolean(slice.isRealPrize)}
                            onChange={(e) => updateSpinField(idx, 'isRealPrize', e.target.checked)}
                            className="h-4 w-4 accent-amber-400"
                          />
                          Real Prize (Send to Bot)
                        </label>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Real Prize Claims Log */}
                {overview?.recentClaims?.length > 0 && (
                  <div className="luxury-glass rounded-3xl p-4">
                    <h3 className="mb-2 flex items-center gap-1.5 font-display text-sm font-black text-amber-200">
                      <Gift className="h-4 w-4" /> Real Prize Claims ({overview.recentClaims.length})
                    </h3>
                    <div className="space-y-2">
                      {overview.recentClaims.map((c) => (
                        <div
                          key={c.claimCode}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/45 px-3 py-2 text-xs"
                        >
                          <div>
                            <p className="font-mono font-bold text-emerald-300">{c.claimCode}</p>
                            <p className="text-[11px] text-amber-100/75">
                              {c.prizeLabel} — {c.playerName} {c.telegramUsername ? `(@${c.telegramUsername})` : ''}
                            </p>
                          </div>
                          <span className="rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[10px] font-bold text-amber-200">
                            {c.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ===================== TAB 3: CUSTOM AUDIO & REAL AD NETWORKS ===================== */}
            {activeTab === 'audio_ads' && cms && (
              <div className="space-y-5">
                {/* Custom Background Audio Section */}
                <div className="luxury-glass space-y-3 rounded-3xl p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Music className="h-5 w-5 text-amber-300" />
                      <h2 className="font-display text-lg font-black text-amber-200">
                        Custom Celebration Audio (MP3 / WAV)
                      </h2>
                    </div>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        saveCmsSection({ audio: cms.audio }, '🎵 Audio settings saved live!')
                      }
                      className="gold-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-black text-slate-950"
                    >
                      <Save className="h-3.5 w-3.5" /> Save Audio
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-amber-200/75">
                        Upload Audio File Directly (MP3 / WAV / OGG — Max 9MB)
                      </label>
                      <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-amber-400/45 bg-amber-500/10 py-3 text-xs font-bold text-amber-200 hover:bg-amber-500/20">
                        <Upload className="h-4 w-4" />
                        {uploadingAudio ? 'Uploading...' : 'Choose MP3 / Audio File'}
                        <input
                          type="file"
                          accept="audio/*"
                          onChange={handleAudioFileUpload}
                          className="hidden"
                        />
                      </label>
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-amber-200/75">
                        OR Paste Direct Audio URL (.mp3)
                      </label>
                      <input
                        type="text"
                        value={cms.audio?.url || ''}
                        onChange={(e) =>
                          setCms({ ...cms, audio: { ...cms.audio, url: e.target.value } })
                        }
                        placeholder="https://.../newyear-song.mp3"
                        className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-xs text-white"
                      />
                    </div>
                  </div>

                  {cms.audio?.url && (
                    <audio controls src={cms.audio.url} className="mt-2 w-full" />
                  )}

                  <div className="flex flex-wrap items-center gap-5 pt-1 text-xs">
                    <label className="flex items-center gap-2 font-bold">
                      <input
                        type="checkbox"
                        checked={cms.audio?.enabled !== false}
                        onChange={(e) =>
                          setCms({ ...cms, audio: { ...cms.audio, enabled: e.target.checked } })
                        }
                        className="h-4 w-4 accent-amber-400"
                      />
                      Enable Audio
                    </label>
                    <label className="flex items-center gap-2 font-bold">
                      <input
                        type="checkbox"
                        checked={cms.audio?.loop !== false}
                        onChange={(e) =>
                          setCms({ ...cms, audio: { ...cms.audio, loop: e.target.checked } })
                        }
                        className="h-4 w-4 accent-amber-400"
                      />
                      Loop Background Music
                    </label>
                    <label className="flex items-center gap-2 font-bold">
                      Volume: {Math.round((cms.audio?.volume ?? 0.45) * 100)}%
                      <input
                        type="range"
                        min="0.1"
                        max="1"
                        step="0.05"
                        value={cms.audio?.volume ?? 0.45}
                        onChange={(e) =>
                          setCms({
                            ...cms,
                            audio: { ...cms.audio, volume: Number(e.target.value) },
                          })
                        }
                        className="accent-amber-400"
                      />
                    </label>
                  </div>
                </div>

                {/* Real Ad Networks (Adsterra / Monetag / AdSense / Adsgram / Smartlink) */}
                <div className="luxury-glass space-y-3 rounded-3xl p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-lg font-black text-amber-200">
                        Real Ad Networks (Adsterra / Monetag / AdSense / Smartlink)
                      </h2>
                      <p className="text-xs text-amber-100/65">
                        Live ad HTML/scripts yahan paste karein — bina code edit kiye turant real ads chalenge!
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        saveCmsSection(
                          { adNetworks: cms.adNetworks },
                          '✅ Real Ad Networks saved & live!'
                        )
                      }
                      className="gold-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-black text-slate-950"
                    >
                      <Save className="h-3.5 w-3.5" /> Save Ads
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-[11px] font-bold text-amber-200/75">
                        High-CPM Smartlink / Monetag Direct Link URL (Covers Server Cost Fast!)
                      </label>
                      <input
                        type="url"
                        value={cms.adNetworks?.smartlinkUrl || ''}
                        onChange={(e) =>
                          setCms({
                            ...cms,
                            adNetworks: { ...cms.adNetworks, smartlinkUrl: e.target.value },
                          })
                        }
                        placeholder="https://your-adsterra-or-monetag-direct-link..."
                        className="w-full rounded-xl border border-emerald-400/35 bg-black/50 px-3 py-2 text-xs text-emerald-200"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-amber-200/75">
                        Adsgram.ai Block ID (Telegram Rewarded Video Ads)
                      </label>
                      <input
                        type="text"
                        value={cms.adNetworks?.adsgramBlockId || ''}
                        onChange={(e) =>
                          setCms({
                            ...cms,
                            adNetworks: { ...cms.adNetworks, adsgramBlockId: e.target.value },
                          })
                        }
                        placeholder="e.g. 5821"
                        className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-amber-200/75">
                        Monetag TMA Zone Function (optional)
                      </label>
                      <input
                        type="text"
                        value={cms.adNetworks?.monetagTmaZone || ''}
                        onChange={(e) =>
                          setCms({
                            ...cms,
                            adNetworks: { ...cms.adNetworks, monetagTmaZone: e.target.value },
                          })
                        }
                        placeholder="e.g. show_8765432"
                        className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-[11px] font-bold text-amber-200/75">
                        Global Head / Social Bar Script (Adsterra Social Bar / AdSense / Monetag Tag)
                      </label>
                      <textarea
                        rows={2}
                        value={cms.adNetworks?.headScript || ''}
                        onChange={(e) =>
                          setCms({
                            ...cms,
                            adNetworks: { ...cms.adNetworks, headScript: e.target.value },
                          })
                        }
                        placeholder="<script src='...'></script>"
                        className="w-full rounded-xl border border-white/15 bg-black/50 p-2.5 font-mono text-[11px] text-amber-100"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-amber-200/75">
                        Top Mobile Banner HTML (320×50)
                      </label>
                      <textarea
                        rows={3}
                        value={cms.adNetworks?.topBannerHtml || ''}
                        onChange={(e) =>
                          setCms({
                            ...cms,
                            adNetworks: { ...cms.adNetworks, topBannerHtml: e.target.value },
                          })
                        }
                        placeholder="Paste Adsterra / AdSense 320x50 code"
                        className="w-full rounded-xl border border-white/15 bg-black/50 p-2.5 font-mono text-[11px] text-amber-100"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-amber-200/75">
                        Mid-Page / Native Banner HTML (300×250)
                      </label>
                      <textarea
                        rows={3}
                        value={cms.adNetworks?.afterScratchHtml || ''}
                        onChange={(e) =>
                          setCms({
                            ...cms,
                            adNetworks: { ...cms.adNetworks, afterScratchHtml: e.target.value },
                          })
                        }
                        placeholder="Paste Adsterra Native / 300x250 code"
                        className="w-full rounded-xl border border-white/15 bg-black/50 p-2.5 font-mono text-[11px] text-amber-100"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-[11px] font-bold text-amber-200/75">
                        In-Feed Banner HTML (Spin / Poster / Wishes Tabs)
                      </label>
                      <textarea
                        rows={2}
                        value={cms.adNetworks?.inFeedHtml || ''}
                        onChange={(e) =>
                          setCms({
                            ...cms,
                            adNetworks: { ...cms.adNetworks, inFeedHtml: e.target.value },
                          })
                        }
                        placeholder="Paste In-Feed Ad HTML"
                        className="w-full rounded-xl border border-white/15 bg-black/50 p-2.5 font-mono text-[11px] text-amber-100"
                      />
                    </div>
                  </div>
                </div>

                {/* App-Open Custom Ad Manager */}
                <div className="luxury-glass space-y-3 rounded-3xl p-5">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-lg font-black text-amber-200">
                      App-Open Custom Ad Overlay
                    </h2>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        saveCmsSection({ appOpenAd: cms.appOpenAd }, '✅ App-Open Custom Ad updated!')
                      }
                      className="gold-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-black text-slate-950"
                    >
                      <Save className="h-3.5 w-3.5" /> Save App-Open Ad
                    </button>
                  </div>

                  <label className="flex items-center gap-2 text-xs font-bold text-amber-100">
                    <input
                      type="checkbox"
                      checked={Boolean(cms.appOpenAd.enabled)}
                      onChange={(e) =>
                        setCms({
                          ...cms,
                          appOpenAd: { ...cms.appOpenAd, enabled: e.target.checked },
                        })
                      }
                      className="h-4 w-4 accent-amber-400"
                    />
                    Enable App-Open Custom Ad (Auto-hidden for VIP users)
                  </label>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <input
                      type="text"
                      value={cms.appOpenAd.headline}
                      onChange={(e) =>
                        setCms({ ...cms, appOpenAd: { ...cms.appOpenAd, headline: e.target.value } })
                      }
                      placeholder="Headline"
                      className="rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={cms.appOpenAd.offerTag}
                      onChange={(e) =>
                        setCms({ ...cms, appOpenAd: { ...cms.appOpenAd, offerTag: e.target.value } })
                      }
                      placeholder="Offer Tag"
                      className="rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
                    />
                    <input
                      type="url"
                      value={cms.appOpenAd.ctaUrl}
                      onChange={(e) =>
                        setCms({ ...cms, appOpenAd: { ...cms.appOpenAd, ctaUrl: e.target.value } })
                      }
                      placeholder="CTA Destination URL"
                      className="rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-emerald-200"
                    />
                    <input
                      type="number"
                      min={1}
                      max={15}
                      value={cms.appOpenAd.skipAfterSeconds}
                      onChange={(e) =>
                        setCms({
                          ...cms,
                          appOpenAd: { ...cms.appOpenAd, skipAfterSeconds: Number(e.target.value) },
                        })
                      }
                      placeholder="Skip Seconds"
                      className="rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
                    />
                    <textarea
                      rows={2}
                      value={cms.appOpenAd.customHtml || ''}
                      onChange={(e) =>
                        setCms({ ...cms, appOpenAd: { ...cms.appOpenAd, customHtml: e.target.value } })
                      }
                      placeholder="Optional Raw Adsterra/Monetag HTML (overrides custom banner)"
                      className="sm:col-span-2 rounded-xl border border-white/15 bg-black/50 p-2.5 font-mono text-[11px] text-amber-100"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* ===================== TAB 4: VIP PACK ===================== */}
            {activeTab === 'vip' && cms && (
              <div className="luxury-glass space-y-4 rounded-3xl p-5">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-black text-amber-200">
                    VIP Gold Pack Settings (Live Sync)
                  </h2>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => saveCmsSection({ vip: cms.vip }, '✅ VIP Pack updated live!')}
                    className="gold-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-black text-slate-950"
                  >
                    <Save className="h-3.5 w-3.5" /> {saving ? 'Saving...' : 'Save VIP'}
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-amber-200/75">VIP Title</label>
                    <input
                      type="text"
                      value={cms.vip.title}
                      onChange={(e) => setCms({ ...cms, vip: { ...cms.vip, title: e.target.value } })}
                      className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-amber-200/75">VIP Price (₹)</label>
                    <input
                      type="number"
                      value={cms.vip.price}
                      onChange={(e) => setCms({ ...cms, vip: { ...cms.vip, price: Number(e.target.value) } })}
                      className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-amber-200/75">MRP (₹)</label>
                    <input
                      type="number"
                      value={cms.vip.mrp || 99}
                      onChange={(e) => setCms({ ...cms, vip: { ...cms.vip, mrp: Number(e.target.value) } })}
                      className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-amber-200/75">Shares for Free VIP</label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={cms.vip.sharesForFreeVip || 3}
                      onChange={(e) =>
                        setCms({ ...cms, vip: { ...cms.vip, sharesForFreeVip: Number(e.target.value) } })
                      }
                      className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white"
                    />
                  </div>
                </div>

                <textarea
                  rows={4}
                  value={(cms.vip.perks || []).join('\n')}
                  onChange={(e) =>
                    setCms({
                      ...cms,
                      vip: {
                        ...cms.vip,
                        perks: e.target.value.split('\n').filter((line) => line.trim() !== ''),
                      },
                    })
                  }
                  className="w-full rounded-xl border border-white/15 bg-black/50 p-3 text-xs text-white"
                />
              </div>
            )}

            {/* ===================== TAB 5: DEALS MANAGER ===================== */}
            {activeTab === 'deals' && cms && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-lg font-black text-amber-200">
                    Affiliate Deals (Web + Telegram Bot Sync)
                  </h2>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={addNewDeal}
                      className="inline-flex items-center gap-1 rounded-xl border border-amber-400/40 bg-amber-400/15 px-3 py-2 text-xs font-bold text-amber-200"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Deal
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => saveCmsSection({ deals: cms.deals }, '✅ Deals saved live!')}
                      className="gold-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-black text-slate-950"
                    >
                      <Save className="h-3.5 w-3.5" /> Save Deals
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  {(cms.deals || []).map((deal, idx) => (
                    <div key={deal.id || idx} className="luxury-glass space-y-2 rounded-2xl p-4">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black text-amber-300">Deal #{idx + 1}</span>
                        <button
                          type="button"
                          onClick={() => removeDeal(idx)}
                          className="inline-flex items-center gap-1 rounded-lg bg-rose-500/20 px-2.5 py-1 text-[11px] font-bold text-rose-300"
                        >
                          <Trash2 className="h-3 w-3" /> Delete
                        </button>
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        <input
                          type="text"
                          value={deal.title}
                          onChange={(e) => updateDealField(idx, 'title', e.target.value)}
                          className="sm:col-span-2 rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
                        />
                        <input
                          type="text"
                          value={deal.badge}
                          onChange={(e) => updateDealField(idx, 'badge', e.target.value)}
                          className="rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
                        />
                        <input
                          type="text"
                          value={deal.price}
                          onChange={(e) => updateDealField(idx, 'price', e.target.value)}
                          className="rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
                        />
                        <input
                          type="text"
                          value={deal.mrp}
                          onChange={(e) => updateDealField(idx, 'mrp', e.target.value)}
                          className="rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
                        />
                        <input
                          type="text"
                          value={deal.discount}
                          onChange={(e) => updateDealField(idx, 'discount', e.target.value)}
                          className="rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
                        />
                        <input
                          type="url"
                          value={deal.affiliateUrl}
                          onChange={(e) => updateDealField(idx, 'affiliateUrl', e.target.value)}
                          className="sm:col-span-3 rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-emerald-200"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ===================== TAB 6: FEATURED WISHES MANAGER ===================== */}
            {activeTab === 'wishes' && cms && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-lg font-black text-amber-200">
                    Add Featured Wishes / Shayari
                  </h2>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={addAdminWish}
                      className="inline-flex items-center gap-1 rounded-xl border border-amber-400/40 bg-amber-400/15 px-3 py-2 text-xs font-bold text-amber-200"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Wish
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        saveCmsSection({ customWishes: cms.customWishes }, '✅ Wishes saved live!')
                      }
                      className="gold-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-black text-slate-950"
                    >
                      <Save className="h-3.5 w-3.5" /> Save Wishes
                    </button>
                  </div>
                </div>

                {(cms.customWishes || []).length === 0 ? (
                  <div className="luxury-glass rounded-2xl p-6 text-center text-xs text-amber-100/60">
                    35+ Pan-India wishes already built-in across 8 languages. Click "+ Add Wish" to add extra featured wishes!
                  </div>
                ) : (
                  <div className="space-y-3">
                    {cms.customWishes.map((w, idx) => (
                      <div key={w.id || idx} className="luxury-glass space-y-2 rounded-2xl p-4">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex gap-2">
                            <select
                              value={w.lang}
                              onChange={(e) => {
                                const next = [...cms.customWishes];
                                next[idx] = { ...next[idx], lang: e.target.value };
                                setCms({ ...cms, customWishes: next });
                              }}
                              className="rounded-lg border border-white/15 bg-black/60 px-2.5 py-1 text-xs text-white"
                            >
                              {LANGUAGES.map((l) => (
                                <option key={l.code} value={l.code}>
                                  {l.label}
                                </option>
                              ))}
                            </select>
                            <select
                              value={w.category}
                              onChange={(e) => {
                                const next = [...cms.customWishes];
                                next[idx] = { ...next[idx], category: e.target.value };
                                setCms({ ...cms, customWishes: next });
                              }}
                              className="rounded-lg border border-white/15 bg-black/60 px-2.5 py-1 text-xs text-white"
                            >
                              <option value="family">Family</option>
                              <option value="friends">Friends</option>
                              <option value="love">Love</option>
                              <option value="funny">Funny</option>
                              <option value="motivation">Motivation</option>
                              <option value="attitude">Attitude</option>
                            </select>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setCms({
                                ...cms,
                                customWishes: cms.customWishes.filter((_, i) => i !== idx),
                              })
                            }
                            className="rounded-lg bg-rose-500/20 px-2 py-1 text-[11px] font-bold text-rose-300"
                          >
                            Delete
                          </button>
                        </div>
                        <textarea
                          rows={2}
                          value={w.text}
                          onChange={(e) => {
                            const next = [...cms.customWishes];
                            next[idx] = { ...next[idx], text: e.target.value };
                            setCms({ ...cms, customWishes: next });
                          }}
                          className="w-full rounded-xl border border-white/15 bg-black/50 p-2.5 text-xs text-white"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ===================== TAB 7: ORDERS & PAYMENT GATEWAY ===================== */}
            {activeTab === 'orders' && overview && (
              <div className="space-y-4">
                <div className="luxury-glass rounded-3xl p-4">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-extrabold text-amber-200">
                      <Terminal className="h-4 w-4" /> Payment Gateway Signature Diagnostic
                    </span>
                    <button
                      type="button"
                      onClick={runSignatureTest}
                      className="gold-btn rounded-xl px-3.5 py-1.5 text-xs font-black text-slate-950"
                    >
                      Test Signature
                    </button>
                  </div>

                  {sigTest && (
                    <div className="mt-3 space-y-2 text-[11px]">
                      <p>
                        <strong>Generated Sign ({sigTest.debug.signType}):</strong>{' '}
                        <code className="break-all text-emerald-300">{sigTest.debug.signature}</code>
                      </p>
                      <pre className="max-h-48 overflow-auto rounded-xl bg-black/75 p-3 font-mono text-[10px] text-amber-100/85">
                        {JSON.stringify(sigTest.samplePayload, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>

                {/* Pending UTR Verification Queue */}
                <div className="luxury-glass rounded-3xl p-4">
                  <h3 className="mb-3 font-display text-sm font-black text-amber-200">
                    Pending UTR Verification ({overview.pendingOrders?.length || 0})
                  </h3>
                  <p className="mb-3 text-[11px] text-amber-100/60">
                    Sirf wahi orders yahan dikhte hain jinka UTR submit ho chuka hai.
                    Pehle apne UPI/Razorpay dashboard me UTR ka amount match karke dekhein, phir Approve/Reject karein.
                  </p>
                  <div className="space-y-2">
                    {(overview.pendingOrders || []).length === 0 ? (
                      <p className="py-6 text-center text-xs text-amber-100/50">
                        Koi pending UTR nahi hai.
                      </p>
                    ) : (
                      overview.pendingOrders.map((o) => (
                        <div
                          key={o.orderId}
                          className="space-y-2 rounded-xl border border-white/10 bg-black/45 px-3.5 py-2.5 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="font-mono font-bold text-white">{o.orderId}</p>
                              <p className="text-[11px] text-amber-100/60">
                                {o.customerName} • ₹{o.amount} ({o.paymentMethod || o.mode})
                                {o.createdAt
                                  ? ` • ${new Date(o.createdAt).toLocaleString('en-IN')}`
                                  : ''}
                              </p>
                              <p className="mt-0.5 font-mono text-[11px] font-bold text-emerald-300">
                                UTR: {o.utr}
                              </p>
                            </div>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => manualApproveOrder(o.orderId)}
                                className="gold-btn rounded-lg px-3 py-1.5 text-[11px] font-black text-slate-950"
                              >
                                Approve VIP
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRejectingOrderId(
                                    rejectingOrderId === o.orderId ? '' : o.orderId
                                  );
                                  setRejectReason('');
                                  setError('');
                                }}
                                className="rounded-lg bg-rose-500/20 px-3 py-1.5 text-[11px] font-bold text-rose-300"
                              >
                                Reject
                              </button>
                            </div>
                          </div>

                          {rejectingOrderId === o.orderId && (
                            <div className="flex flex-wrap items-center gap-2">
                              <input
                                type="text"
                                value={rejectReason}
                                onChange={(e) => setRejectReason(e.target.value)}
                                placeholder="Reject reason likhein (kam se kam 3 characters)"
                                className="w-full flex-1 rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white sm:w-auto"
                              />
                              <button
                                type="button"
                                onClick={() => manualRejectOrder(o.orderId)}
                                className="rounded-lg bg-rose-500 px-3 py-1.5 text-[11px] font-black text-white"
                              >
                                Confirm Reject
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRejectingOrderId('');
                                  setRejectReason('');
                                }}
                                className="rounded-lg bg-white/10 px-3 py-1.5 text-[11px] font-bold text-amber-100"
                              >
                                Cancel
                              </button>
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="luxury-glass rounded-3xl p-4">
                  <h3 className="mb-3 font-display text-sm font-black text-amber-200">
                    Recent VIP Orders ({overview.recentOrders.length})
                  </h3>
                  <div className="space-y-2">
                    {overview.recentOrders.length === 0 ? (
                      <p className="py-6 text-center text-xs text-amber-100/50">No orders yet.</p>
                    ) : (
                      overview.recentOrders.map((o) => (
                        <div
                          key={o.orderId}
                          className="flex items-center justify-between rounded-xl border border-white/10 bg-black/45 px-3.5 py-2.5 text-xs"
                        >
                          <div>
                            <p className="font-mono font-bold text-white">{o.orderId}</p>
                            <p className="text-[11px] text-amber-100/60">
                              {o.customerName} • ₹{o.amount} ({o.paymentMethod || o.mode}) •{' '}
                              {o.status}
                              {o.utrStatus && o.utrStatus !== 'NOT_SUBMITTED'
                                ? ` • UTR: ${o.utrStatus}`
                                : ''}
                              {o.utr ? ` • ${o.utr}` : ''}
                            </p>
                          </div>
                          {o.status === 'PAID' ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-1 text-[10px] font-bold text-emerald-300">
                              <CheckCircle2 className="h-3 w-3" /> PAID
                            </span>
                          ) : o.status === 'PENDING' && o.utrStatus === 'PENDING' ? (
                            <button
                              type="button"
                              onClick={() => manualApproveOrder(o.orderId)}
                              className="gold-btn rounded-lg px-3 py-1.5 text-[11px] font-black text-slate-950"
                            >
                              Approve VIP
                            </button>
                          ) : (
                            <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-bold text-amber-100/70">
                              {o.status}
                            </span>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ===================== TAB 8: SETTINGS (.env + PAYMENT METHODS) ===================== */}
            {/* hidden rakha hai (unmount nahi) taaki tab switch par unsaved drafts na udein */}
            <div className={activeTab === 'settings' ? '' : 'hidden'}>
              <AdminSettingsTab
                adminKey={adminKey}
                flashNotice={flashNotice}
                setError={setError}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
