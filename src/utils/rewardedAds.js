/**
 * ============================================================================
 * TELEGRAM MINI APP + WEB REWARDED VIDEO ADS ENGINE (Phase 5)
 * ============================================================================
 * Priority order:
 * 1. Official Adsgram.ai SDK (if VITE_ADSGRAM_BLOCK_ID is set in .env)
 * 2. Official Monetag TMA SDK (if VITE_MONETAG_TMA_ZONE is set in .env)
 * 3. Clean 5-second Sponsored Preview Fallback (so you can test end-to-end before adding IDs)
 */
export async function showRewardedAd({ adsgramBlockId = '', monetagZone = '', onTick } = {}) {
  const blockId = adsgramBlockId || import.meta.env.VITE_ADSGRAM_BLOCK_ID || '';
  const monetagFnName = monetagZone || import.meta.env.VITE_MONETAG_TMA_ZONE || '';

  // 1. Live Adsgram.ai Rewarded Video Ad (Telegram Mini App highest CPM!)
  if (blockId && typeof window !== 'undefined' && window.Adsgram?.init) {
    try {
      const controller = window.Adsgram.init({ blockId: String(blockId) });
      const result = await controller.show();
      if (result?.done) {
        return { rewarded: true, provider: 'adsgram' };
      }
      return { rewarded: false, provider: 'adsgram', reason: 'Ad skipped early' };
    } catch (err) {
      return {
        rewarded: false,
        provider: 'adsgram',
        reason: err?.description || 'Ad not available right now. Try again in a moment.',
      };
    }
  }

  // 2. Live Monetag TMA Rewarded Interstitial
  if (monetagFnName && typeof window !== 'undefined' && typeof window[monetagFnName] === 'function') {
    try {
      await window[monetagFnName]();
      return { rewarded: true, provider: 'monetag_tma' };
    } catch {
      return { rewarded: false, provider: 'monetag_tma', reason: 'Ad closed early' };
    }
  }

  // 3. Built-in 5-second Sponsored Preview Mode (when no live Block ID is configured yet)
  return new Promise((resolve) => {
    let remaining = 5;
    onTick?.(remaining);
    const interval = setInterval(() => {
      remaining -= 1;
      onTick?.(remaining);
      if (remaining <= 0) {
        clearInterval(interval);
        resolve({ rewarded: true, provider: 'demo_preview' });
      }
    }, 1000);
  });
}

export function trackMonetizationEvent(type) {
  fetch('/api/metrics/event', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type }),
  }).catch(() => {});
}
