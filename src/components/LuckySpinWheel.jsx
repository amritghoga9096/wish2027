import React, { useState } from 'react';
import {
  Sparkles,
  RotateCw,
  PlayCircle,
  Share2,
  Crown,
  ArrowRight,
  Send,
  Gift,
} from 'lucide-react';
import { playRewardPop } from '../utils/sound.js';
import { showRewardedAd, trackMonetizationEvent } from '../utils/rewardedAds.js';
import { openTelegramLink, triggerHaptic, getTelegramInitData } from '../utils/telegram.js';

export default function LuckySpinWheel({
  rewards: cmsRewards,
  serverConfig,
  playerName = 'Friend',
  telegramId = '',
  telegramInitData = '',
  muted,
  fortuneCode,
  onWinVip,
  onGoToDeals,
  onGoToPoster,
  onShareForSpin,
  onFireworks,
}) {
  const rewards = cmsRewards?.length >= 3 ? cmsRewards : [];
  const sliceCount = Math.max(1, rewards.length);
  const sliceDeg = 360 / sliceCount;

  const [spinsLeft, setSpinsLeft] = useState(() => {
    const saved = localStorage.getItem('wish2027_spins_left');
    return saved !== null ? Number(saved) : 1;
  });
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [wonResult, setWonResult] = useState(null);
  const [watchingAd, setWatchingAd] = useState(false);
  const [adSec, setAdSec] = useState(0);

  const updateSpins = (nextVal) => {
    setSpinsLeft(nextVal);
    localStorage.setItem('wish2027_spins_left', String(nextVal));
  };

  const handleSpin = async () => {
    if (spinning || spinsLeft <= 0 || rewards.length === 0) return;

    triggerHaptic('medium');
    setSpinning(true);
    setWonResult(null);
    updateSpins(Math.max(0, spinsLeft - 1));

    try {
      // Strictly Server-Side Weighted Roll (0% chance real prizes NEVER win!)
      // Telegram identity verified initData se jati hai (agar Telegram me ho).
      // Body wala plain telegramId server ab ignore karta hai (spoofing band).
      const initData = telegramInitData || getTelegramInitData();
      const headers = { 'Content-Type': 'application/json' };

      if (initData) {
        headers['x-telegram-init-data'] = initData;
      }

      const resp = await fetch('/api/spin/play', {
        method: 'POST',
        headers,
        body: JSON.stringify({ playerName }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.success) throw new Error('Spin failed');

      const pickedIndex = Math.min(sliceCount - 1, Math.max(0, Number(data.pickedIndex || 0)));
      const sliceCenterAngle = pickedIndex * sliceDeg + sliceDeg / 2;
      const targetMod = (360 - sliceCenterAngle) % 360;
      const currentMod = rotation % 360;
      const delta = (targetMod - currentMod + 360) % 360;
      const extraSpins = 360 * 5;
      const finalRotation = rotation + extraSpins + delta;

      setRotation(finalRotation);

      setTimeout(() => {
        setSpinning(false);
        const prize = data.reward || rewards[pickedIndex];
        setWonResult({
          prize,
          claimCode: data.claimCode || null,
          telegramClaimUrl: data.telegramClaimUrl || null,
        });
        playRewardPop(muted);
        triggerHaptic('success');
        onFireworks?.();

        if (prize?.type === 'vip') {
          onWinVip?.('LUCKY_SPIN_JACKPOT');
        } else if (prize?.type === 'extra_spin') {
          updateSpins(1);
        }
      }, 4200);
    } catch {
      setSpinning(false);
      updateSpins(spinsLeft);
    }
  };

  const handleWatchAdForSpin = async () => {
    if (watchingAd) return;
    setWatchingAd(true);

    // Optional High-CPM Smartlink opens cleanly in new tab if configured by Owner
    const smartlink = serverConfig?.monetization?.smartlinkUrl || '';
    if (smartlink) {
      trackMonetizationEvent('smartlink_click');
      window.open(smartlink, '_blank', 'noopener,noreferrer');
    }

    const res = await showRewardedAd({
      adsgramBlockId: serverConfig?.monetization?.adsgramBlockId || '',
      monetagZone: serverConfig?.monetization?.monetagTmaZone || '',
      onTick: (s) => setAdSec(s),
    });
    setWatchingAd(false);
    setAdSec(0);
    if (res.rewarded) {
      trackMonetizationEvent('rewarded_ad');
      updateSpins(spinsLeft + 1);
      triggerHaptic('success');
    }
  };

  const handleShareSpin = async () => {
    // Extra spin sirf tab milega jab share asal me complete ho.
    // Pehle button click par hi credit mil jata tha, chahe share cancel ho.
    const result = await onShareForSpin?.();

    if (result?.shared) {
      updateSpins(spinsLeft + 1);
    }
  };

  const conicStops = rewards
    .map((r, i) => `${r.color || '#f59e0b'} ${i * sliceDeg}deg ${(i + 1) * sliceDeg}deg`)
    .join(', ');

  return (
    <div className="space-y-4">
      <div className="luxury-card-gold rounded-3xl p-4 text-center">
        <div className="mb-1 inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-amber-400/15 px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-widest text-amber-200">
          <Sparkles className="h-3 w-3 text-amber-300" /> 2027 Mega Lucky Spin
        </div>
        <h2 className="font-display text-2xl font-black gold-shimmer-text">
          Spin & Win 2027 Gifts!
        </h2>
        <p className="mt-1 text-xs text-amber-100/75">
          Win Grand Gifts, Free VIP Gold Pass, 70% OFF Loot Deals & HD Posters!
        </p>

        {/* Wheel Stage */}
        <div className="relative mx-auto my-5 flex h-72 w-72 items-center justify-center">
          {/* Top Pointer */}
          <div className="absolute -top-2.5 left-1/2 z-30 -translate-x-1/2">
            <div className="h-0 w-0 border-l-[14px] border-r-[14px] border-t-[24px] border-l-transparent border-r-transparent border-t-amber-300 drop-shadow-[0_4px_10px_rgba(251,191,36,0.9)]" />
          </div>

          {/* Outer Luxury Gold Ring */}
          <div className="relative flex h-68 w-68 items-center justify-center rounded-full border-[6px] border-amber-300/90 p-1 shadow-[0_0_50px_rgba(245,158,11,0.45)]">
            <div
              className="relative h-64 w-64 overflow-hidden rounded-full shadow-inner"
              style={{
                background: conicStops ? `conic-gradient(${conicStops})` : '#1e1b4b',
                transform: `rotate(${rotation}deg)`,
                transition: spinning ? 'transform 4.1s cubic-bezier(0.14, 0.85, 0.22, 1)' : 'none',
              }}
            >
              {rewards.map((item, idx) => {
                const angle = idx * sliceDeg + sliceDeg / 2;
                return (
                  <div
                    key={item.id || idx}
                    className="absolute left-1/2 top-1/2 flex h-1/2 w-24 -translate-x-1/2 flex-col items-center pt-2.5"
                    style={{
                      transform: `translate(-50%, -100%) rotate(${angle}deg)`,
                      transformOrigin: '50% 100%',
                    }}
                  >
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.shortLabel}
                        className="mb-0.5 h-7 w-7 rounded-full border border-white/70 object-cover shadow"
                      />
                    ) : (
                      <span className="text-base leading-none drop-shadow">{item.emoji || '🎁'}</span>
                    )}
                    <span className="mt-0.5 block max-w-[72px] truncate text-center text-[10px] font-black leading-tight text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
                      {item.shortLabel || item.label}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Center Metallic Spin Hub */}
            <button
              type="button"
              disabled={spinning || spinsLeft <= 0}
              onClick={handleSpin}
              className="gold-btn absolute z-20 flex h-16 w-16 flex-col items-center justify-center rounded-full border-4 border-[#130624] text-slate-950 transition active:scale-95 disabled:opacity-60"
            >
              <RotateCw className={`h-5 w-5 ${spinning ? 'animate-spin' : ''}`} />
              <span className="text-[9px] font-black uppercase tracking-wider">SPIN</span>
            </button>
          </div>
        </div>

        {/* Spins CTA */}
        <div className="space-y-2.5">
          {spinsLeft > 0 ? (
            <button
              type="button"
              disabled={spinning}
              onClick={handleSpin}
              className="gold-btn flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-black text-slate-950 transition hover:brightness-105 active:scale-[0.98] disabled:opacity-60"
            >
              <RotateCw className={`h-4 w-4 ${spinning ? 'animate-spin' : ''}`} />
              {spinning ? 'Spinning Your 2027 Luck...' : `SPIN NOW (${spinsLeft} Free Spin Left)`}
            </button>
          ) : (
            <div className="space-y-2">
              <p className="text-xs font-bold text-amber-200">
                Aur FREE spins chahiye? Neeche se turant unlock karein 👇
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={watchingAd}
                  onClick={handleWatchAdForSpin}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-fuchsia-400 to-amber-300 py-3 text-xs font-black text-slate-950"
                >
                  <PlayCircle className="h-4 w-4" />
                  {watchingAd ? `Ad (${adSec}s)...` : 'Watch Ad (+1 Spin)'}
                </button>
                <button
                  type="button"
                  onClick={handleShareSpin}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-[#25D366] py-3 text-xs font-black text-slate-950"
                >
                  <Share2 className="h-4 w-4" />
                  Share (+1 Spin)
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Prize Celebration Card */}
      {wonResult?.prize && (
        <div className="luxury-glass rounded-3xl border-emerald-400/50 p-4 text-center">
          <div className="mx-auto mb-2 flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border border-amber-300/45 bg-black/50">
            {wonResult.prize.imageUrl ? (
              <img
                src={wonResult.prize.imageUrl}
                alt={wonResult.prize.label}
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="text-3xl">{wonResult.prize.emoji || '🎁'}</span>
            )}
          </div>

          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/20 px-3 py-0.5 text-[10px] font-black uppercase tracking-wider text-emerald-300">
            {wonResult.prize.isRealPrize ? (
              <>
                <Gift className="h-3 w-3" /> Real Prize Won!
              </>
            ) : (
              <>
                <Crown className="h-3 w-3" /> Reward Unlocked!
              </>
            )}
          </span>

          <h3 className="mt-1.5 font-display text-xl font-black text-amber-200">
            {wonResult.prize.label}
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-amber-100/80">
            {wonResult.prize.description}
          </p>

          {/* REAL PRIZE -> Direct Verified Claim Code + Telegram Bot Claim Button */}
          {wonResult.prize.isRealPrize ? (
            <div className="mt-3 space-y-2.5">
              {wonResult.claimCode && (
                <div className="rounded-xl border border-amber-300/45 bg-black/55 px-4 py-2">
                  <p className="text-[10px] font-bold uppercase text-amber-200/70">
                    Your Verified Claim Code
                  </p>
                  <p className="font-mono text-base font-black text-emerald-300">
                    {wonResult.claimCode}
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  const targetUrl =
                    wonResult.telegramClaimUrl ||
                    (serverConfig?.telegram?.botUsername
                      ? `https://t.me/${serverConfig.telegram.botUsername}?start=claim_${wonResult.claimCode}`
                      : '');
                  if (targetUrl) openTelegramLink(targetUrl);
                }}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-400 to-blue-500 py-3 text-xs font-black text-slate-950 shadow-lg"
              >
                <Send className="h-4 w-4" />
                Claim Prize On Telegram Bot Now →
              </button>
            </div>
          ) : (
            <div className="mt-3">
              {wonResult.prize.type === 'code' && fortuneCode && (
                <div className="mb-2.5 inline-block rounded-xl border border-amber-400/35 bg-black/50 px-4 py-1.5 font-mono text-sm font-black text-amber-300">
                  {fortuneCode}
                </div>
              )}
              <div>
                {wonResult.prize.type === 'deal' ? (
                  <button
                    type="button"
                    onClick={onGoToDeals}
                    className="gold-btn inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-black text-slate-950"
                  >
                    Open 70% OFF Deals <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onGoToPoster}
                    className="gold-btn inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-black text-slate-950"
                  >
                    Create My 2027 HD Poster <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
