import React from 'react';
import { Crown, CheckCircle2, ExternalLink, ShoppingBag, Sparkles } from 'lucide-react';
import { AFFILIATE_DEALS, BRAND_CONFIG } from '../config/monetization.js';
import { trackMonetizationEvent } from '../utils/rewardedAds.js';
import RewardedAdUnlockCard from './RewardedAdUnlockCard.jsx';

export default function DealsAndVip({
  isVip,
  vipPrice,
  sharesDone,
  serverConfig,
  cmsData,
  onOpenVipModal,
  onShareWhatsApp,
  onRewardUnlocked,
}) {
  const vipCfg = cmsData?.vip || serverConfig?.vipPack || {};
  const deals = cmsData?.deals?.length ? cmsData.deals : AFFILIATE_DEALS;
  const requiredShares = Number(vipCfg.sharesForFreeVip ?? BRAND_CONFIG.sharesRequiredForFreeVip);
  const sharesNeeded = Math.max(0, requiredShares - sharesDone);
  const perks = vipCfg.perks?.length
    ? vipCfg.perks
    : [
        'Watermark-Free 1080×1920 HD Instagram & WhatsApp Posters',
        'Custom Circular Gold Photo Frame on your 2027 Card',
        'Exclusive VIP Gold Foil & Royal Crimson Poster Themes',
        '100% Ad-Free Experience across Wish2027',
      ];

  return (
    <div className="space-y-5">
      {/* VIP Gold 2027 Pack Banner with Custom Gold Crown Asset */}
      <div className="luxury-card-gold relative overflow-hidden rounded-3xl p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/assets/vip-gold-badge.webp"
              alt="VIP Gold Crown"
              className="h-14 w-14 shrink-0 rounded-2xl border border-amber-300/50 object-cover shadow-lg"
            />
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-slate-950">
                <Crown className="h-3 w-3" /> {vipCfg.badgeText || 'New Year 2027 Special'}
              </span>
              <h2 className="mt-1.5 font-display text-xl font-black gold-shimmer-text">
                {vipCfg.title || 'VIP Gold 2027 Pack'}
              </h2>
            </div>
          </div>

          <div className="shrink-0 text-right">
            <span className="text-xs text-amber-200/60 line-through">
              {BRAND_CONFIG.currencySymbol}{vipCfg.mrp || 99}
            </span>
            <p className="font-display text-2xl font-black text-amber-300">
              {BRAND_CONFIG.currencySymbol}{vipPrice}
            </p>
            <span className="text-[10px] font-bold text-emerald-300">One-Time</span>
          </div>
        </div>

        <ul className="mt-4 space-y-2 text-xs font-medium text-amber-50/90">
          {perks.map((perk, idx) => (
            <li key={idx} className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-amber-300" />
              <span>{perk}</span>
            </li>
          ))}
        </ul>

        {isVip ? (
          <div className="mt-4 flex items-center justify-center gap-2 rounded-2xl border border-emerald-400/40 bg-emerald-500/20 py-3 text-sm font-extrabold text-emerald-300">
            <Sparkles className="h-4 w-4" /> VIP Gold Pack Unlocked! Enjoy All Features
          </div>
        ) : (
          <div className="mt-4 space-y-2.5">
            <button
              type="button"
              onClick={onOpenVipModal}
              className="gold-btn flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-black text-slate-950 transition hover:brightness-105 active:scale-[0.98]"
            >
              <Crown className="h-4 w-4" /> Instant VIP Unlock — {BRAND_CONFIG.currencySymbol}{vipPrice}
            </button>

            <button
              type="button"
              onClick={onShareWhatsApp}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/10 py-2.5 text-xs font-bold text-emerald-200 hover:bg-emerald-500/20"
            >
              OR Free Unlock: {sharesNeeded} doston ko WhatsApp Gift Bhejo ({sharesDone}/
              {requiredShares})
            </button>
          </div>
        )}
      </div>

      {/* High-CPM Rewarded Video Ad Unlock */}
      <RewardedAdUnlockCard
        isVip={isVip}
        serverConfig={serverConfig}
        onRewardUnlocked={onRewardUnlocked}
      />

      {/* Live CMS Affiliate Deals Grid */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-4 w-4 text-amber-300" />
            <h3 className="font-display text-lg font-extrabold text-amber-200">
              New Year 2027 Gift & Party Deals
            </h3>
          </div>
          <span className="rounded-full bg-rose-500/20 px-2.5 py-0.5 text-[10px] font-bold text-rose-300">
            Up to 70% OFF
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {deals.map((deal) => (
            <a
              key={deal.id}
              href={deal.affiliateUrl}
              target="_blank"
              rel="noopener noreferrer sponsored"
              onClick={() => trackMonetizationEvent('affiliate_click')}
              className="luxury-glass group flex flex-col justify-between rounded-2xl p-3.5 transition hover:border-amber-300/60"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-2xl">{deal.emoji || '🎁'}</span>
                  <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                    {deal.badge}
                  </span>
                </div>
                <h4 className="mt-2 text-sm font-bold leading-snug text-white group-hover:text-amber-200">
                  {deal.title}
                </h4>
                <p className="mt-1 text-[11px] text-amber-100/60">{deal.subtitle}</p>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5">
                <div>
                  <span className="text-sm font-black text-amber-300">{deal.price}</span>{' '}
                  <span className="text-[11px] text-amber-100/40 line-through">{deal.mrp}</span>
                  <span className="ml-1.5 text-[10px] font-bold text-emerald-400">
                    {deal.discount}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 rounded-lg bg-amber-400/20 px-2 py-1 text-[11px] font-bold text-amber-200">
                  Grab <ExternalLink className="h-3 w-3" />
                </span>
              </div>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
