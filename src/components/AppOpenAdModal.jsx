import React, { useEffect, useRef, useState } from 'react';
import { X, ExternalLink, Sparkles, Crown, ShieldCheck } from 'lucide-react';
import { APP_OPEN_AD_CONFIG, BRAND_CONFIG } from '../config/monetization.js';
import { trackMonetizationEvent } from '../utils/rewardedAds.js';
import { triggerHaptic } from '../utils/telegram.js';

export default function AppOpenAdModal({ open, isVip, cmsAdConfig, onClose, onGoVip }) {
  const adCfg = { ...APP_OPEN_AD_CONFIG, ...(cmsAdConfig || {}) };
  const [secondsLeft, setSecondsLeft] = useState(Number(adCfg.skipAfterSeconds || 5));
  const customHtmlRef = useRef(null);

  useEffect(() => {
    if (!open || isVip || !adCfg.enabled) return;

    trackMonetizationEvent('app_open_ad_view');
    setSecondsLeft(Number(adCfg.skipAfterSeconds || 5));

    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [open, isVip, adCfg.enabled, adCfg.skipAfterSeconds]);

  useEffect(() => {
    if (!open || !adCfg.customHtml || !customHtmlRef.current) return;
    const container = customHtmlRef.current;
    container.innerHTML = '';
    const temp = document.createElement('div');
    temp.innerHTML = adCfg.customHtml;
    Array.from(temp.childNodes).forEach((node) => {
      if (node.nodeName === 'SCRIPT') {
        const s = document.createElement('script');
        Array.from(node.attributes).forEach((attr) => s.setAttribute(attr.name, attr.value));
        s.textContent = node.textContent;
        container.appendChild(s);
      } else {
        container.appendChild(node.cloneNode(true));
      }
    });
  }, [open, adCfg.customHtml]);

  if (!open || isVip || !adCfg.enabled) return null;

  const canSkip = secondsLeft <= 0;
  const bannerImg = adCfg.bannerImageUrl || '/assets/app-open-banner.webp';

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#05020a]/95 p-4 backdrop-blur-xl">
      <div className="mb-3 flex w-full max-w-md items-center justify-between">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-amber-300">
          <Sparkles className="h-3 w-3" /> {adCfg.sponsorBadge}
        </span>

        <button
          type="button"
          disabled={!canSkip}
          onClick={() => {
            triggerHaptic('light');
            onClose();
          }}
          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
            canSkip
              ? 'border border-amber-300/60 bg-white/15 text-white hover:bg-white/25'
              : 'border border-white/15 bg-black/50 text-amber-200/70 cursor-not-allowed'
          }`}
        >
          {canSkip ? (
            <>
              Skip Ad <X className="h-3.5 w-3.5" />
            </>
          ) : (
            <>Skip in {secondsLeft}s</>
          )}
        </button>
      </div>

      <div className="luxury-card-gold relative w-full max-w-md overflow-hidden rounded-[2rem] p-5 text-center">
        {adCfg.customHtml ? (
          <div ref={customHtmlRef} className="flex min-h-[260px] items-center justify-center" />
        ) : (
          <>
            <img
              src={bannerImg}
              alt={adCfg.headline}
              className="mb-4 h-44 w-full rounded-2xl border border-amber-300/35 object-cover shadow-lg"
            />

            <span className="inline-block rounded-full border border-emerald-400/35 bg-emerald-400/20 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-emerald-300">
              {adCfg.offerTag}
            </span>

            <h2 className="mt-3 font-display text-2xl font-black leading-snug gold-shimmer-text">
              {adCfg.headline}
            </h2>

            <p className="mt-2 text-xs leading-relaxed text-amber-100/80">{adCfg.description}</p>

            <a
              href={adCfg.ctaUrl}
              target="_blank"
              rel="noopener noreferrer sponsored"
              onClick={() => {
                triggerHaptic('medium');
                trackMonetizationEvent('app_open_ad_click');
              }}
              className="gold-btn mt-4 flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-black text-slate-950 transition hover:brightness-105 active:scale-[0.98]"
            >
              {adCfg.ctaLabel}
              <ExternalLink className="h-4 w-4" />
            </a>
          </>
        )}

        <div className="gold-hairline my-4" />

        <div className="flex items-center justify-between text-[11px]">
          <span className="inline-flex items-center gap-1 text-amber-200/55">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            {BRAND_CONFIG.name} Partner
          </span>

          <button
            type="button"
            onClick={() => {
              onClose();
              onGoVip?.();
            }}
            className="inline-flex items-center gap-1 font-bold text-amber-300 hover:underline"
          >
            <Crown className="h-3.5 w-3.5" /> Remove Ads Forever (VIP)
          </button>
        </div>
      </div>

      {canSkip && (
        <button
          type="button"
          onClick={onClose}
          className="mt-4 text-xs font-semibold text-amber-200/70 underline underline-offset-4 hover:text-amber-200"
        >
          Continue to {BRAND_CONFIG.name} →
        </button>
      )}
    </div>
  );
}
