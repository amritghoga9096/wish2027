import React, { useEffect, useRef } from 'react';
import { ExternalLink, Sparkles } from 'lucide-react';
import { AD_CONFIG } from '../config/monetization.js';
import { trackMonetizationEvent } from '../utils/rewardedAds.js';

/**
 * ============================================================================
 * REAL LIVE AD NETWORK SLOT (Admin CMS + Script Execution + Smartlink Fallback)
 * ============================================================================
 * - Reads live HTML/Scripts pasted in Admin Panel -> Audio & Ads tab!
 * - NEVER shows developer/placeholder text to normal users!
 * - If no banner HTML is pasted yet AND Owner has set a Smartlink URL, renders
 *   a clean native sponsored deal strip to maximize revenue.
 */
export default function AdSlot({ slotKey, isVip = false, cmsAdNetworks = null, className = '' }) {
  const containerRef = useRef(null);

  const mapCmsKey = {
    topBanner: cmsAdNetworks?.topBannerHtml || '',
    afterScratchBanner: cmsAdNetworks?.afterScratchHtml || '',
    inFeedNative: cmsAdNetworks?.inFeedHtml || '',
  };

  const liveHtml = mapCmsKey[slotKey] || AD_CONFIG.slots[slotKey]?.htmlCode || '';
  const enabled = cmsAdNetworks ? cmsAdNetworks.enabled !== false : AD_CONFIG.enabled;
  const smartlinkUrl = cmsAdNetworks?.smartlinkUrl || '';

  useEffect(() => {
    if (!enabled || isVip || !liveHtml || !containerRef.current) return;

    const container = containerRef.current;
    container.innerHTML = '';

    const temp = document.createElement('div');
    temp.innerHTML = liveHtml;

    Array.from(temp.childNodes).forEach((node) => {
      if (node.nodeName === 'SCRIPT') {
        const script = document.createElement('script');
        Array.from(node.attributes).forEach((attr) => script.setAttribute(attr.name, attr.value));
        script.textContent = node.textContent;
        container.appendChild(script);
      } else {
        container.appendChild(node.cloneNode(true));
      }
    });
  }, [liveHtml, enabled, isVip]);

  if (!enabled || isVip) return null;

  if (liveHtml) {
    return (
      <div
        ref={containerRef}
        className={`w-full overflow-hidden rounded-2xl ${className}`}
      />
    );
  }

  // Clean high-converting Sponsored Offer strip if Owner set a Direct Smartlink URL
  if (smartlinkUrl) {
    return (
      <a
        href={smartlinkUrl}
        target="_blank"
        rel="noopener noreferrer sponsored"
        onClick={() => trackMonetizationEvent('smartlink_click')}
        className={`luxury-glass flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 transition hover:border-amber-300/60 ${className}`}
      >
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
              Sponsored Offer
            </p>
            <p className="text-xs font-extrabold text-white">
              Unlock Today’s Exclusive 2027 Bonus Deal
            </p>
          </div>
        </div>
        <span className="gold-btn inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-[10px] font-black text-slate-950">
          Open <ExternalLink className="h-3 w-3" />
        </span>
      </a>
    );
  }

  // Zero developer placeholders shown to live users!
  return null;
}
