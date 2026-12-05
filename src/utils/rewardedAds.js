/**
 * ============================================================================
 * WISH2027 — REWARDED AD HELPER (DEMO GUARD KE SAATH)
 * ============================================================================
 * SECURITY RULE (owner decision): Demo kabhi VIP / reward NAHI deta.
 *
 * Pehle ka behaviour (BUG): Agar Adsgram/Monetag ke live ad IDs configure
 * nahi hote the, to 5-second demo timer ke baad `rewarded: true` mil jata
 * tha — matlab koi bhi user production me free permanent VIP le sakta tha.
 * Smartlink-only config me bhi link khulne ke baad demo timer chal jata tha.
 *
 * Ab ka behaviour:
 * - Adsgram real ad (result.done === true)  -> rewarded: true
 * - Monetag real ad (promise resolve)       -> rewarded: true
 * - Ad complete nahi hua / ad band kiya      -> rewarded: false
 * - Koi real ad provider configured nahi     -> rewarded: false ('demo_disabled')
 * - SDK load nahi hua / koi error            -> rewarded: false (koi demo fallback nahi)
 * - Local DEV me demo timer UI test ke liye chalta hai, LEKIN end me
 *   hamesha rewarded: false deta hai — demo se VIP kabhi nahi khulta.
 *
 * NOTE: Ye browser-side ad proof hai (Adsgram/Monetag ka result.done).
 * Server isko independently verify nahi kar sakta — isliye ye helper
 * sirf tabhi reward deta hai jab asal ad network ne completion confirm
 * kiya ho. Demo path bilkul band hai.
 * ============================================================================
 */

function isDevBuild() {
  try {
    return import.meta.env?.DEV === true;
  } catch {
    return false;
  }
}

/**
 * SDK script (index.html me Adsgram) kabhi-kabhi late load hota hai.
 * Turant fail karne ki jagah thodi der wait karke check karte hain
 * (purana SDK-load race bug fix).
 */
async function waitForGlobal(getGlobal, timeoutMs = 3000) {
  const start = Date.now();

  while (Date.now() - start < timeoutMs) {
    const value = getGlobal();
    if (value) return value;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  return getGlobal() || null;
}

/**
 * Real rewarded ad dikhata hai.
 *
 * @param {Object} options
 * @param {string} options.adsgramBlockId - Adsgram block ID (Admin CMS se)
 * @param {string} options.monetagZone    - Monetag TMA zone function name, e.g. "show_8765432"
 * @param {Function} [options.onTick]     - Demo timer ke seconds ke liye callback (sirf DEV demo me)
 * @returns {Promise<{rewarded: boolean, success: boolean, demo: boolean, provider: string|null, reason: string|null}>}
 */
export async function showRewardedAd(options = {}) {
  const adsgramBlockId = String(
    options.adsgramBlockId || options.adsgramId || options.blockId || ''
  ).trim();

  const monetagZone = String(
    options.monetagZone || options.monetagTmaZone || options.zoneId || ''
  ).trim();

  const onTick = typeof options.onTick === 'function' ? options.onTick : null;

  const noReward = (reason, provider = null) => ({
    rewarded: false,
    success: false,
    demo: reason === 'demo_disabled',
    provider,
    reason,
  });

  // --------------------------------------------------------------------------
  // 1) Adsgram (Telegram Mini App rewarded video ads)
  // --------------------------------------------------------------------------
  if (adsgramBlockId) {
    try {
      const Adsgram = await waitForGlobal(() => window.Adsgram, 3000);

      if (Adsgram?.init) {
        const ad = Adsgram.init({ blockId: adsgramBlockId });
        const result = await ad.show();

        // Adsgram sirf tabhi reward deta hai jab ad poora dekha gaya ho.
        if (result?.done === true) {
          return {
            rewarded: true,
            success: true,
            demo: false,
            provider: 'adsgram',
            reason: null,
          };
        }

        return noReward('ad_not_completed', 'adsgram');
      }
    } catch {
      // Ad load/show fail — demo fallback NAHI chalega (security rule).
      return noReward('ad_failed', 'adsgram');
    }

    // Block ID hai lekin SDK hi load nahi hua — demo nahi, seedha no-reward.
    return noReward('ad_sdk_unavailable', 'adsgram');
  }

  // --------------------------------------------------------------------------
  // 2) Monetag TMA zone function
  // --------------------------------------------------------------------------
  if (monetagZone) {
    try {
      const showFn = await waitForGlobal(() => window[monetagZone], 3000);

      if (typeof showFn === 'function') {
        await showFn();
        return {
          rewarded: true,
          success: true,
          demo: false,
          provider: 'monetag',
          reason: null,
        };
      }
    } catch {
      return noReward('ad_failed', 'monetag');
    }

    return noReward('ad_sdk_unavailable', 'monetag');
  }

  // --------------------------------------------------------------------------
  // 3) DEMO — BAND HAI. Demo se VIP / extra spin / koi reward kabhi nahi.
  // --------------------------------------------------------------------------
  // Smartlink-only config pehle yahan demo timer tak pahunch jata tha aur
  // free reward de deta tha. Ab smartlink click ko rewarded ad completion
  // kabhi nahi mana jayega — koi real provider configured nahi hai to
  // seedha rewarded:false milega.
  //
  // Local DEV build me sirf UI testing ke liye 5-second timer chalta hai
  // (onTick callbacks ke saath), lekin result hamesha rewarded:false hota hai.

  if (isDevBuild() && onTick) {
    for (let sec = 1; sec <= 5; sec += 1) {
      onTick(sec);
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }

  return noReward('demo_disabled');
}

/**
 * Alias exports (dusre components purane naam use karein to build na toote).
 */
export const playRewardedAd = showRewardedAd;
export const watchRewardedAd = showRewardedAd;

/**
 * Monetization event server ko bhejata hai (fire-and-forget).
 * Types: 'rewarded_ad' | 'smartlink_click' | 'app_open_ad' | wagera.
 * Fail ho jaye to bhi user flow kabhi nahi rukta.
 */
export function trackMonetizationEvent(type) {
  try {
    fetch('/api/metrics/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: String(type || '').slice(0, 60) }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // metrics kabhi bhi UI ko block nahi karegi
  }
}
