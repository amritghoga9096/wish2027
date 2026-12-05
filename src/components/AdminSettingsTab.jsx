import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Landmark,
  Link2,
  Loader2,
  RefreshCw,
  Save,
  Settings2,
  ShieldAlert,
  Undo2,
  Wallet,
  Zap,
} from 'lucide-react';

/**
 * ============================================================================
 * WISH2027 — ADMIN SETTINGS TAB (SaaS-style control center)
 * ============================================================================
 * - Payment methods (Manual UPI / Razorpay Auto / Razorpay Link / BasePay)
 *   har ek ka apna card: enable toggle + credentials + ready/missing status.
 * - Baaki saari .env values groups me — secret fields sirf masked dikhte
 *   hain, blank chhodne par purani value hi rehti hai.
 * - Save karte hi zyadatar changes LIVE apply hote hain (bina restart).
 *   Restart-required keys par save ke baad banner aa jata hai.
 * - Bootstrap keys (ADMIN_SECRET_KEY, SETTINGS_ENCRYPTION_KEY) locked hain —
 *   sirf server .env / hosting dashboard se badalte hain (security).
 * ============================================================================
 */

const PAYMENT_ICONS = {
  wallet: Wallet,
  zap: Zap,
  link: Link2,
  landmark: Landmark,
};

// Lambe inputs ko full-width dikhane ke liye
const WIDE_KEYS = new Set([
  'MONGODB_URI',
  'TELEGRAM_BOT_TOKEN',
  'TELEGRAM_ADMIN_IDS',
  'TELEGRAM_CHANNEL_ID',
  'RAZORPAY_PAYMENT_LINK',
  'PAYMENT_API_BASE_URL',
  'PAYMENT_QUERY_URL',
  'PAYMENT_NOTIFY_URL',
  'PAYMENT_RETURN_URL',
  'MANUAL_UPI_QR_URL',
]);

function initialValue(field) {
  if (!field) return '';
  if (field.type === 'boolean') return field.hasValue ? field.value : 'false';
  if (field.type === 'select') return field.value || field.options?.[0] || '';
  if (field.secret) return '';
  return field.value ?? '';
}

export default function AdminSettingsTab({ adminKey, flashNotice, setError, onSaved }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [drafts, setDrafts] = useState({});
  const [clears, setClears] = useState({});
  const [showSecrets, setShowSecrets] = useState({});
  const [savingKey, setSavingKey] = useState('');
  const [restartPending, setRestartPending] = useState([]);
  const [botTesting, setBotTesting] = useState(false);
  const [botTestResult, setBotTestResult] = useState(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteResult, setDeleteResult] = useState('');

  const headers = () => ({
    'Content-Type': 'application/json',
    'x-admin-key': (adminKey || '').trim(),
  });

  const loadSettings = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const resp = await fetch('/api/admin/settings', { headers: headers() });
      const payload = await resp.json().catch(() => ({}));
      if (!resp.ok || !payload.success) {
        throw new Error(payload.error || 'Settings load nahi ho payi');
      }
      setData(payload);
      setDrafts({});
      setClears({});
      setRestartPending([]);
    } catch (err) {
      setLoadError(err.message);
      setError?.(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fieldOf = (key) => data?.fields?.[key];

  const isFieldDirty = (key) => {
    const field = fieldOf(key);
    if (!field) return false;
    if (clears[key]) return field.source === 'panel';
    if (!(key in drafts)) return false;
    if (field.secret) return String(drafts[key] || '').trim() !== '';
    return drafts[key] !== initialValue(field);
  };

  const allKeys = useMemo(() => Object.keys(data?.fields || {}), [data]);
  const dirtyKeys = useMemo(
    () => allKeys.filter((k) => isFieldDirty(k)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, drafts, clears]
  );

  const setDraft = (key, value) => {
    setDrafts((prev) => ({ ...prev, [key]: value }));
    setClears((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const markClear = (key) => {
    setClears((prev) => ({ ...prev, [key]: true }));
  };

  const unmarkClear = (key) => {
    setClears((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const saveKeys = async (keys, saveId, successPrefix) => {
    const dirty = keys.filter((k) => isFieldDirty(k));
    if (dirty.length === 0) return;

    const values = {};
    for (const key of dirty) {
      values[key] = clears[key] ? null : drafts[key];
    }

    setSavingKey(saveId);
    setError?.('');
    try {
      const resp = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: headers(),
        body: JSON.stringify({ values }),
      });
      const payload = await resp.json().catch(() => ({}));

      if (!resp.ok || !payload.success) {
        throw new Error(payload.error || 'Save failed');
      }

      setData({
        fields: payload.fields,
        groups: payload.groups,
        paymentMethods: payload.paymentMethods,
        warnings: payload.warnings,
        bootstrap: payload.bootstrap,
        storedCount: payload.storedCount,
        settingsUpdatedAt: payload.settingsUpdatedAt,
      });
      setDrafts((prev) => Object.fromEntries(Object.entries(prev).filter(([key]) => !dirty.includes(key))));
      setClears((prev) => Object.fromEntries(Object.entries(prev).filter(([key]) => !dirty.includes(key))));

      const restartKeys = payload.restartRequiredKeys || [];
      setRestartPending((prev) =>
        Array.from(new Set([...prev, ...restartKeys]))
      );

      let msg = successPrefix || '✅ Settings saved!';
      if (payload.liveAppliedKeys?.length > 0) {
        msg += ` Live apply ho gaya (${payload.liveAppliedKeys.length} keys) — bina restart.`;
      }
      if (restartKeys.length > 0) {
        msg += ` ⚠️ ${restartKeys.join(', ')} ke liye server restart chahiye hoga.`;
      }
      flashNotice?.(msg);

      onSaved?.();
    } catch (err) {
      setError?.(err.message);
    } finally {
      setSavingKey('');
    }
  };

  const clearDatabase = async () => {
    if (deleteConfirmation !== 'DELETE ALL APP DATA' || deleting) return;
    if (!window.confirm('Final confirmation: permanently delete ALL app users and payment orders? This cannot be undone.')) return;
    setDeleting(true);
    setDeleteResult('');
    setError?.('');
    try {
      const resp = await fetch('/api/admin/database/clear', {
        method: 'POST', headers: headers(),
        body: JSON.stringify({ confirmation: deleteConfirmation }),
      });
      const payload = await resp.json().catch(() => ({}));
      if (!resp.ok || !payload.success) throw new Error(payload.error || 'Database clear failed.');
      setDeleteResult(`Deleted ${payload.deleted.users} users and ${payload.deleted.orders} orders.`);
      setDeleteConfirmation('');
    } catch (err) {
      setDeleteResult(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const testTelegramBot = async () => {
    setBotTesting(true);
    setBotTestResult(null);
    setError?.('');
    try {
      const resp = await fetch('/api/admin/settings/test-telegram', {
        method: 'POST',
        headers: headers(),
        body: JSON.stringify({}),
      });
      const payload = await resp.json().catch(() => ({}));
      if (!resp.ok || !payload.success) {
        throw new Error(payload.error || 'Bot test fail ho gaya');
      }
      setBotTestResult({ ok: true, text: payload.message });
    } catch (err) {
      setBotTestResult({ ok: false, text: err.message });
    } finally {
      setBotTesting(false);
    }
  };

  // --------------------------------------------------------------------------
  // Field renderers
  // --------------------------------------------------------------------------

  const sourceBadge = (field) => {
    if (field.source === 'panel') {
      return (
        <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[9px] font-bold text-emerald-300">
          Panel se set
        </span>
      );
    }
    if (field.source === 'env') {
      return (
        <span className="rounded-full bg-sky-500/20 px-2 py-0.5 text-[9px] font-bold text-sky-300">
          Server .env
        </span>
      );
    }
    return (
      <span className="rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-bold text-amber-100/60">
        Not set
      </span>
    );
  };

  const renderField = (key) => {
    const field = fieldOf(key);
    if (!field) return null;

    const dirty = isFieldDirty(key);
    const isCleared = Boolean(clears[key]);
    const wide = WIDE_KEYS.has(key) ? 'sm:col-span-2' : '';
    const draftVal = key in drafts ? drafts[key] : initialValue(field);

    const labelRow = (
      <div className="mb-1 flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-bold text-amber-200/85">
          {field.label}
          {dirty && <span className="ml-1 text-emerald-300">*</span>}
        </span>
        {sourceBadge(field)}
        {field.restartRequired && (
          <span className="rounded-full bg-amber-500/25 px-2 py-0.5 text-[9px] font-bold text-amber-200">
            Restart chahiye
          </span>
        )}
        <span className="font-mono text-[9px] text-white/35">{field.key}</span>
      </div>
    );

    const helpText = field.help ? (
      <p className="mt-1 text-[10px] leading-snug text-amber-100/55">{field.help}</p>
    ) : null;

    const clearControls = !isCleared && field.source === 'panel' && (
      <button
        type="button"
        onClick={() => markClear(key)}
        className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-rose-300 hover:text-rose-200"
      >
        <Undo2 className="h-3 w-3" />
        {field.secret
          ? 'Saved value clear karein (server .env fallback par jayega)'
          : 'Server .env wali value par wapas jayein'}
      </button>
    );

    // Cleared state — save par override hat jayega
    if (isCleared) {
      return (
        <div key={key} className={wide}>
          {labelRow}
          <div className="flex items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/10 px-3 py-2.5 text-[11px] font-bold text-amber-200">
            <span className="flex-1">
              Save karne par panel value hat jayegi aur server .env fallback lagega.
            </span>
            <button
              type="button"
              onClick={() => unmarkClear(key)}
              className="rounded-lg bg-white/10 px-2 py-1 text-[10px] font-bold text-amber-100 hover:bg-white/20"
            >
              Undo
            </button>
          </div>
          {helpText}
        </div>
      );
    }

    // Boolean — toggle switch
    if (field.type === 'boolean') {
      const on = draftVal === 'true';
      return (
        <div key={key} className={wide}>
          {labelRow}
          <div className="flex items-center gap-3">
            <button
              type="button"
              role="switch"
              aria-checked={on}
              onClick={() => setDraft(key, on ? 'false' : 'true')}
              className={`relative h-7 w-12 shrink-0 rounded-full transition ${
                on ? 'bg-emerald-500' : 'bg-white/15'
              }`}
            >
              <span
                className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${
                  on ? 'left-[22px]' : 'left-0.5'
                }`}
              />
            </button>
            <span
              className={`text-xs font-black ${on ? 'text-emerald-300' : 'text-amber-100/50'}`}
            >
              {on ? 'ENABLED — users ko dikhega' : 'DISABLED'}
            </span>
          </div>
          {helpText}
          {clearControls}
        </div>
      );
    }

    // Secret — password input, masked placeholder, show/hide
    if (field.secret) {
      const showing = Boolean(showSecrets[key]);
      return (
        <div key={key} className={wide}>
          {labelRow}
          <div className="relative">
            <input
              type={showing ? 'text' : 'password'}
              autoComplete="off"
              value={draftVal}
              onChange={(e) => setDraft(key, e.target.value)}
              placeholder={
                field.hasValue
                  ? `Saved hai (${field.maskedValue}) — blank = unchanged, naya likho to replace`
                  : field.placeholder || 'Not set — yahan paste karein'
              }
              className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 pr-10 font-mono text-xs text-white focus:border-amber-300 focus:outline-none"
            />
            <button
              type="button"
              onClick={() =>
                setShowSecrets((prev) => ({ ...prev, [key]: !prev[key] }))
              }
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1 text-amber-200/70 hover:text-amber-200"
              title={showing ? 'Chhupayein' : 'Dikhayein'}
            >
              {showing ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {helpText}
          {clearControls}
        </div>
      );
    }

    // Select
    if (field.type === 'select') {
      return (
        <div key={key} className={wide}>
          {labelRow}
          <select
            value={draftVal}
            onChange={(e) => setDraft(key, e.target.value)}
            className="w-full rounded-xl border border-white/15 bg-black/60 px-3 py-2.5 text-xs font-bold text-white focus:border-amber-300 focus:outline-none"
          >
            {(field.options || []).map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
          {helpText}
          {clearControls}
        </div>
      );
    }

    // Text / number / url
    return (
      <div key={key} className={wide}>
        {labelRow}
        <input
          type={field.type === 'number' ? 'number' : 'text'}
          inputMode={field.type === 'url' ? 'url' : undefined}
          step={field.type === 'number' ? 'any' : undefined}
          value={draftVal}
          onChange={(e) => setDraft(key, e.target.value)}
          placeholder={field.placeholder || ''}
          className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-xs text-white focus:border-amber-300 focus:outline-none"
        />
        {helpText}
        {clearControls}
      </div>
    );
  };

  const saveButton = (keys, saveId, label) => {
    const dirtyCount = keys.filter((k) => isFieldDirty(k)).length;
    const isSaving = savingKey === saveId;
    return (
      <button
        type="button"
        disabled={savingKey !== '' || dirtyCount === 0}
        onClick={() => saveKeys(keys, saveId, `✅ ${label} saved!`)}
        className="gold-btn inline-flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-black text-slate-950 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {isSaving ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Save className="h-3.5 w-3.5" />
        )}
        {isSaving ? 'Saving...' : dirtyCount > 0 ? `${label} (${dirtyCount})` : label}
      </button>
    );
  };

  // --------------------------------------------------------------------------
  // Loading / error states
  // --------------------------------------------------------------------------

  if (loading) {
    return (
      <div className="luxury-glass flex items-center justify-center gap-2 rounded-3xl p-10 text-sm font-bold text-amber-200">
        <Loader2 className="h-5 w-5 animate-spin" /> Settings load ho rahi hain...
      </div>
    );
  }

  if (loadError || !data) {
    return (
      <div className="luxury-glass space-y-3 rounded-3xl p-6 text-center">
        <p className="text-sm font-bold text-rose-300">
          Settings load nahi ho payi: {loadError || 'Unknown error'}
        </p>
        <button
          type="button"
          onClick={loadSettings}
          className="gold-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-black text-slate-950"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Dobara Try Karein
        </button>
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // Main UI
  // --------------------------------------------------------------------------

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-display text-lg font-black text-amber-200">
            <Settings2 className="h-5 w-5" /> Settings — SaaS Control Center
          </h2>
          <p className="mt-0.5 max-w-xl text-xs text-amber-100/65">
            Yahan se saari <code className="text-amber-200">.env</code> values aur payment methods manage karein —
            bina code/file edit kiye. Panel values server .env ke upar priority rakhti hain aur
            zyadatar changes <strong className="text-emerald-300">bina restart live</strong> lagte hain.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {dirtyKeys.length > 0 && (
            <span className="rounded-full bg-amber-500/25 px-3 py-1.5 text-[11px] font-black text-amber-200">
              {dirtyKeys.length} unsaved change{dirtyKeys.length > 1 ? 's' : ''}
            </span>
          )}
          <button
            type="button"
            onClick={loadSettings}
            className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold text-amber-200 hover:bg-white/10"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
          <button
            type="button"
            disabled={savingKey !== '' || dirtyKeys.length === 0}
            onClick={() => saveKeys(allKeys, 'all', '✅ Saari settings saved!')}
            className="gold-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-black text-slate-950 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {savingKey === 'all' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            Save All Settings
          </button>
        </div>
      </div>

      {/* Warnings */}
      {(data.warnings || []).length > 0 && (
        <div className="space-y-2">
          {data.warnings.map((w, i) => (
            <div
              key={i}
              className="flex items-start gap-2 rounded-2xl border border-amber-400/40 bg-amber-500/10 px-4 py-2.5 text-xs font-bold text-amber-200"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}

      {/* Restart pending banner (is session me save hue restart-required keys) */}
      {restartPending.length > 0 && (
        <div className="flex items-start gap-2 rounded-2xl border border-sky-400/40 bg-sky-500/10 px-4 py-2.5 text-xs font-bold text-sky-200">
          <RefreshCw className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Ye keys save ho gayi hain lekin <strong>server restart</strong> ke baad lagenge:{' '}
            <span className="font-mono">{restartPending.join(', ')}</span>. Hosting dashboard /
            Docker se service restart kar dein.
          </span>
        </div>
      )}

      {/* ============ PAYMENT METHODS ============ */}
      <div>
        <h3 className="mb-1 font-display text-base font-black text-amber-200">
          💳 Payment Methods — Enable / Disable
        </h3>
        <p className="mb-3 text-xs text-amber-100/60">
          Har method ka toggle aur uske credentials yahin hain. Toggle ON karke credentials bhar kar
          <strong className="text-amber-200"> Save </strong> karein — method checkout par turant dikhne lagega.
          Koi method ready nahi hai to users pay nahi kar payenge (upar warning ayegi).
        </p>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {(data.paymentMethods || []).map((m) => {
            const Icon = PAYMENT_ICONS[m.icon] || Wallet;
            const cardKeys = [m.enabledKey, ...(m.fieldKeys || [])];
            const missingReal = (m.missing || []).filter(
              (x) => x !== 'Method enable nahi hai'
            );

            return (
              <div key={m.id} className="luxury-glass space-y-3 rounded-3xl p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300">
                      <Icon className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="font-display text-sm font-black text-amber-100">{m.label}</p>
                      <p className="font-mono text-[9px] text-white/35">{m.id}</p>
                    </div>
                  </div>
                  {m.ready ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-1 text-[10px] font-black text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" /> READY — LIVE
                    </span>
                  ) : m.enabled ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/20 px-2.5 py-1 text-[10px] font-black text-rose-300">
                      <AlertTriangle className="h-3 w-3" /> ENABLED, LEKIN READY NAHI
                    </span>
                  ) : (
                    <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-black text-amber-100/60">
                      DISABLED
                    </span>
                  )}
                </div>

                <p className="text-[11px] leading-snug text-amber-100/60">{m.description}</p>

                <div className="space-y-3">
                  {renderField(m.enabledKey)}
                  {(m.fieldKeys || []).map((k) => renderField(k))}
                </div>

                {m.enabled && !m.ready && missingReal.length > 0 && (
                  <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-[11px] font-bold text-rose-200">
                    Missing: {missingReal.join(' • ')}
                  </div>
                )}

                <div className="flex justify-end pt-1">
                  {saveButton(cardKeys, `pay-${m.id}`, `Save ${m.label}`)}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ============ SETTINGS GROUPS ============ */}
      {(data.groups || []).map((group) => (
        <div key={group.id} className="luxury-glass space-y-4 rounded-3xl p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-black text-amber-200">{group.label}</h3>
              {group.description && (
                <p className="mt-0.5 max-w-2xl text-[11px] text-amber-100/60">{group.description}</p>
              )}
            </div>
            {saveButton(group.keys, `group-${group.id}`, 'Save')}
          </div>

          {group.id === 'telegram' && (
            <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/10 bg-black/40 px-4 py-3">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-100">
                <Bot className="h-4 w-4 text-sky-300" /> Saved bot token ka live test:
              </span>
              <button
                type="button"
                disabled={botTesting}
                onClick={testTelegramBot}
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/15 px-3 py-1.5 text-xs font-black text-sky-200 hover:bg-sky-500/25 disabled:opacity-50"
              >
                {botTesting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Zap className="h-3.5 w-3.5" />
                )}
                Test Bot Token
              </button>
              {botTestResult && (
                <span
                  className={`text-xs font-bold ${botTestResult.ok ? 'text-emerald-300' : 'text-rose-300'}`}
                >
                  {botTestResult.text}
                </span>
              )}
              <span className="w-full text-[10px] text-amber-100/50">
                Pehle token is group me save karein, phir test karein. Test saved (live) token par hota hai.
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {group.keys.map((k) => renderField(k))}
          </div>
        </div>
      ))}

      <section className="rounded-3xl border border-rose-500/50 bg-rose-950/30 p-5 space-y-3">
        <h3 className="flex items-center gap-2 font-display text-base font-black text-rose-200">
          <ShieldAlert className="h-5 w-5" /> Danger Zone — Clear App Database
        </h3>
        <p className="text-xs leading-relaxed text-rose-100/80">
          Permanently deletes all app MongoDB users and payment orders, including VIP and payment records.
          In-memory claims and metrics are also cleared. This cannot be undone; back up MongoDB first.
          Pause payments, webhooks and bot traffic before clearing: new data can arrive during the operation.
          Other MongoDB collections, indexes, CMS, uploaded files and settings are not deleted.
          MongoDB must be connected. Partial deletion is possible if an error occurs.
        </p>
        <label htmlFor="clear-database-confirmation" className="block text-xs font-bold text-rose-200">
          Type DELETE ALL APP DATA to confirm
        </label>
        <div className="flex flex-wrap gap-2">
          <input id="clear-database-confirmation" value={deleteConfirmation}
            onChange={(e) => setDeleteConfirmation(e.target.value)} autoComplete="off"
            className="min-w-0 flex-1 rounded-xl border border-rose-400/40 bg-black/50 px-3 py-2 text-sm text-white"
            placeholder="DELETE ALL APP DATA" />
          <button type="button" onClick={clearDatabase}
            disabled={deleting || deleteConfirmation !== 'DELETE ALL APP DATA'}
            className="rounded-xl bg-rose-700 px-4 py-2 text-xs font-black text-white disabled:cursor-not-allowed disabled:opacity-40">
            {deleting ? 'Deleting…' : 'Permanently clear app data'}
          </button>
        </div>
        {deleteResult && <p role="status" className="text-xs font-bold text-rose-100">{deleteResult}</p>}
      </section>

      {/* ============ BOOTSTRAP LOCKED KEYS ============ */}
      <div className="luxury-glass space-y-3 rounded-3xl border-dashed p-5">
        <h3 className="flex items-center gap-2 font-display text-base font-black text-amber-200">
          <ShieldAlert className="h-5 w-5 text-amber-300" /> Bootstrap Keys — Locked (Server .env se hi badalte hain)
        </h3>
        <p className="text-[11px] leading-snug text-amber-100/60">
          Ye keys panel se <strong className="text-amber-200">jaan-bujh kar nahi badli ja sakti</strong> — yehi
          keys panel login aur saved secrets ki encryption ko protect karti hain. Inhe badalna ho to
          server ki <code className="text-amber-200">.env</code> file ya hosting dashboard (Render/Railway/VPS)
          se badlein. Baaki saari settings upar panel se hi manage hoti hain.
        </p>

        <div className="space-y-2">
          {(data.bootstrap || []).map((b) => (
            <div
              key={b.key}
              className="rounded-2xl border border-white/10 bg-black/45 px-4 py-3"
            >
              <div className="flex flex-wrap items-center gap-2">
                <KeyRound className="h-4 w-4 text-amber-300" />
                <span className="text-xs font-black text-amber-100">{b.label}</span>
                <span className="font-mono text-[9px] text-white/35">{b.key}</span>
                {b.status === 'set' ? (
                  <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[9px] font-bold text-emerald-300">
                    SET hai
                  </span>
                ) : (
                  <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-[9px] font-bold text-rose-300">
                    SET nahi hai
                  </span>
                )}
              </div>
              <p className="mt-1 text-[10px] leading-snug text-amber-100/55">{b.help}</p>
            </div>
          ))}
        </div>

        <p className="text-[10px] text-amber-100/45">
          Panel me saved overrides: <strong className="text-amber-200">{data.storedCount ?? 0}</strong>
          {data.settingsUpdatedAt
            ? ` • Last saved: ${new Date(data.settingsUpdatedAt).toLocaleString('en-IN')}`
            : ''}
          {' '}• Priority: Panel saved value &gt; Server .env &gt; Built-in default
        </p>
      </div>
    </div>
  );
}
