import React, { useState } from 'react';
import { PlayCircle, Sparkles, Loader2, CheckCircle2 } from 'lucide-react';
import { showRewardedAd, trackMonetizationEvent } from '../utils/rewardedAds.js';
import { triggerHaptic } from '../utils/telegram.js';

/**
 * High-CPM Rewarded Video Ad Card (Adsgram.ai / Monetag TMA / Demo Preview)
 * Lets non-paying Indian users watch 1 short video ad to unlock VIP Gold Poster Pass!
 */
export default function RewardedAdUnlockCard({
  isVip,
  serverConfig,
  onRewardUnlocked,
  compact = false,
}) {
  const [watching, setWatching] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [statusMsg, setStatusMsg] = useState('');

  if (isVip) return null;

  const adsgramBlockId = serverConfig?.monetization?.adsgramBlockId || '';
  const monetagZone = serverConfig?.monetization?.monetagTmaZone || '';
  const smartlinkUrl = serverConfig?.monetization?.smartlinkUrl || '';
  const isLive = Boolean(adsgramBlockId || monetagZone || smartlinkUrl);

  const handleWatchAd = async () => {
    if (watching) return;
    triggerHaptic('medium');
    setWatching(true);
    setStatusMsg('');

    if (smartlinkUrl && !adsgramBlockId && !monetagZone) {
      trackMonetizationEvent('smartlink_click');
      window.open(smartlinkUrl, '_blank', 'noopener,noreferrer');
    }

    const result = await showRewardedAd({
      adsgramBlockId,
      monetagZone,
      onTick: (sec) => setCountdown(sec),
    });

    setWatching(false);
    setCountdown(0);

    if (result.rewarded) {
      trackMonetizationEvent('rewarded_ad');
      triggerHaptic('success');
      setStatusMsg('🎉 Reward Claimed! VIP Gold Poster Pass Unlocked!');
      onRewardUnlocked?.(result.provider);
    } else {
      setStatusMsg(result.reason || 'Ad complete nahi hua — dobara try karein.');
    }
  };

  return (
    <div
      className={`rounded-2xl border border-fuchsia-400/35 bg-gradient-to-r from-fuchsia-950/60 via-purple-950/70 to-amber-950/45 ${
        compact ? 'p-3' : 'p-4'
      } shadow-lg backdrop-blur-md`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-fuchsia-400 to-amber-400 text-slate-950">
            <PlayCircle className="h-5 w-5" />
          </div>
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-fuchsia-400/20 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-fuchsia-200">
              <Sparkles className="h-2.5 w-2.5" />
              {isLive ? 'Rewarded Video' : 'Free Ad Pass'}
            </span>
            <h4 className="mt-0.5 text-xs font-extrabold text-white">
              Watch 1 Short Ad → Unlock VIP Gold Pass FREE!
            </h4>
          </div>
        </div>
      </div>

      {!compact && (
        <p className="mt-2 text-[11px] leading-relaxed text-fuchsia-100/75">
          Paise kharch nahi karne? Sirf <strong>1 chhota video ad</strong> dekhein aur{' '}
          <strong className="text-amber-300">Watermark-Free HD Poster + Gold Themes</strong> turant unlock karein!
        </p>
      )}

      <button
        type="button"
        disabled={watching}
        onClick={handleWatchAd}
        className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-fuchsia-400 via-pink-400 to-amber-300 py-2.5 text-xs font-black text-slate-950 shadow-md transition hover:brightness-105 disabled:opacity-75"
      >
        {watching ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            {countdown > 0 ? `Sponsored Preview (${countdown}s)...` : 'Loading Rewarded Ad...'}
          </>
        ) : (
          <>
            <PlayCircle className="h-4 w-4" />
            Watch Short Ad & Unlock VIP Free
          </>
        )}
      </button>

      {statusMsg && (
        <p className="mt-2 flex items-center justify-center gap-1 text-[11px] font-bold text-emerald-300">
          <CheckCircle2 className="h-3.5 w-3.5" /> {statusMsg}
        </p>
      )}
    </div>
  );
}
