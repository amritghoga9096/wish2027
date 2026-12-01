import React, { useEffect, useRef, useState } from 'react';
import { Download, Crown, Upload, Sparkles, Lock, Share2 } from 'lucide-react';
import { BIRTH_MONTHS, generateFortune2027 } from '../data/wishesData.js';
import { POSTER_THEMES, renderFortunePoster } from '../utils/posterCanvas.js';
import { BRAND_CONFIG } from '../config/monetization.js';
import RewardedAdUnlockCard from './RewardedAdUnlockCard.jsx';

export default function FortunePosterMaker({
  userName,
  setUserName,
  birthMonth,
  setBirthMonth,
  isVip,
  vipPrice,
  serverConfig,
  onOpenVipModal,
  onWhatsAppShare,
  onRewardUnlocked,
}) {
  const canvasRef = useRef(null);
  const [themeId, setThemeId] = useState('midnight');
  const [photoDataUrl, setPhotoDataUrl] = useState(null);
  const [downloading, setDownloading] = useState(false);

  const fortune = generateFortune2027(userName || 'Champion', birthMonth);

  useEffect(() => {
    const activeTheme = POSTER_THEMES[themeId]?.vipOnly && !isVip ? 'midnight' : themeId;
    renderFortunePoster(canvasRef.current, {
      fortune,
      themeId: activeTheme,
      isVip,
      photoDataUrl: isVip ? photoDataUrl : null,
    });
  }, [fortune.name, fortune.birthMonth, fortune.luckyCode, themeId, isVip, photoDataUrl]);

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!isVip) {
      onOpenVipModal();
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setPhotoDataUrl(reader.result);
    reader.readAsDataURL(file);
  };

  const handleDownload = () => {
    if (!canvasRef.current) return;
    setDownloading(true);
    try {
      const link = document.createElement('a');
      const safeName = (userName || 'My').replace(/[^a-zA-Z0-9]/g, '_');
      link.download = `${safeName}_2027_Fortune_${BRAND_CONFIG.name}.png`;
      link.href = canvasRef.current.toDataURL('image/png', 1.0);
      link.click();
    } finally {
      setTimeout(() => setDownloading(false), 600);
    }
  };

  return (
    <div className="space-y-4">
      {/* Controls Card */}
      <div className="rounded-3xl border border-amber-400/30 bg-white/[0.04] p-4 backdrop-blur-md">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-extrabold text-amber-200">
              Mera 2027 Report Card Poster
            </h2>
            <p className="text-xs text-amber-100/65">
              Instagram Story & WhatsApp Status (9:16 HD PNG)
            </p>
          </div>
          {isVip && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-1 text-[11px] font-extrabold text-amber-300">
              <Crown className="h-3.5 w-3.5" /> VIP ACTIVE
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-amber-300/80">
              Apna Naam Daalein
            </label>
            <input
              type="text"
              maxLength={24}
              value={userName}
              onChange={(e) => setUserName(e.target.value)}
              placeholder="e.g. Rahul Sharma"
              className="w-full rounded-xl border border-amber-400/25 bg-black/45 px-3.5 py-2.5 text-sm font-semibold text-white placeholder:text-amber-100/35 focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-amber-300/80">
              Birth Month
            </label>
            <select
              value={birthMonth}
              onChange={(e) => setBirthMonth(e.target.value)}
              className="w-full rounded-xl border border-amber-400/25 bg-black/65 px-3.5 py-2.5 text-sm font-semibold text-white focus:border-amber-400 focus:outline-none"
            >
              {BIRTH_MONTHS.map((m) => (
                <option key={m} value={m} className="bg-slate-900">
                  {m}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Theme Switcher */}
        <div className="mt-3">
          <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-amber-300/80">
            Poster Theme
          </label>
          <div className="grid grid-cols-3 gap-2">
            {Object.values(POSTER_THEMES).map((t) => {
              const locked = t.vipOnly && !isVip;
              const selected = themeId === t.id && !locked;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    if (locked) {
                      onOpenVipModal();
                    } else {
                      setThemeId(t.id);
                    }
                  }}
                  className={`flex items-center justify-center gap-1 rounded-xl border px-2 py-2 text-[11px] font-bold transition ${
                    selected
                      ? 'border-amber-300 bg-amber-400/20 text-amber-200'
                      : 'border-white/10 bg-black/35 text-amber-100/75 hover:bg-white/10'
                  }`}
                >
                  {locked && <Lock className="h-3 w-3 text-amber-400" />}
                  <span className="truncate">{t.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Optional VIP Photo Frame Upload */}
        <div className="mt-3 flex items-center justify-between rounded-xl border border-amber-400/20 bg-black/30 px-3 py-2.5">
          <div className="flex items-center gap-2">
            <Crown className="h-4 w-4 text-amber-400" />
            <div>
              <p className="text-xs font-bold text-amber-100">Apni Photo Frame Lagao</p>
              <p className="text-[10px] text-amber-200/60">
                {isVip ? 'VIP Unlocked — Photo add karein!' : `VIP Feature (${BRAND_CONFIG.currencySymbol}${vipPrice} ya 3 Share Free)`}
              </p>
            </div>
          </div>
          {isVip ? (
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-slate-950 hover:brightness-105">
              <Upload className="h-3.5 w-3.5" />
              {photoDataUrl ? 'Change' : 'Upload'}
              <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
            </label>
          ) : (
            <button
              type="button"
              onClick={onOpenVipModal}
              className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-amber-300 to-yellow-500 px-3 py-1.5 text-xs font-extrabold text-slate-950"
            >
              <Lock className="h-3 w-3" /> Unlock
            </button>
          )}
        </div>
      </div>

      {/* Live HD Poster Preview */}
      <div className="flex flex-col items-center rounded-3xl border border-amber-400/30 bg-black/40 p-4">
        <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-amber-300">
          <Sparkles className="h-3.5 w-3.5" /> Live 1080×1920 HD Preview
        </div>

        <canvas
          ref={canvasRef}
          className="w-full max-w-[285px] rounded-2xl border border-amber-400/35 shadow-2xl shadow-amber-900/40"
        />

        <div className="mt-4 grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={handleDownload}
            className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 px-4 py-3 text-xs font-black text-slate-950 shadow-lg shadow-amber-500/30 transition hover:brightness-105 active:scale-[0.98]"
          >
            <Download className="h-4 w-4" />
            {downloading ? 'Saving HD PNG...' : 'Download HD Poster'}
          </button>

          <button
            type="button"
            onClick={() => onWhatsAppShare?.(canvasRef.current, 'whatsapp')}
            className="flex items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-3 text-xs font-black text-slate-950 shadow-lg shadow-emerald-500/25 transition hover:brightness-105 active:scale-[0.98]"
          >
            <Share2 className="h-4 w-4" />
            WhatsApp (Card + Msg + Link)
          </button>

          <button
            type="button"
            onClick={() => onWhatsAppShare?.(canvasRef.current, 'native')}
            className="sm:col-span-2 flex items-center justify-center gap-2 rounded-xl border border-amber-300/45 bg-gradient-to-r from-fuchsia-500/25 via-purple-500/25 to-sky-500/25 px-4 py-2.5 text-xs font-extrabold text-amber-100 transition hover:brightness-110 active:scale-[0.98]"
          >
            <Share2 className="h-3.5 w-3.5 text-amber-300" />
            Share Card + Msg + Link On Instagram / Telegram / Any App
          </button>
        </div>

        {!isVip && (
          <div className="mt-3 w-full space-y-2.5">
            <button
              type="button"
              onClick={onOpenVipModal}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/10 py-2.5 text-xs font-bold text-amber-200 hover:bg-amber-500/20"
            >
              <Crown className="h-3.5 w-3.5 text-amber-300" />
              Watermark Hatao + Gold VIP Frame Unlock Karo ({BRAND_CONFIG.currencySymbol}{vipPrice})
            </button>

            <RewardedAdUnlockCard
              compact
              isVip={isVip}
              serverConfig={serverConfig}
              onRewardUnlocked={onRewardUnlocked}
            />
          </div>
        )}
      </div>
    </div>
  );
}
