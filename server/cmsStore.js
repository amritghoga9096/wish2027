import crypto from 'node:crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { APP_CONFIG } from './config.js';
import { PAYMENT_CONFIG } from './paymentConfig.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CMS_FILE = path.join(__dirname, 'cmsData.json');

function getDefaultCms() {
  const tag = encodeURIComponent(APP_CONFIG.monetization.amazonAffiliateTag || 'wish2027-21');
  return {
    vip: {
      title: PAYMENT_CONFIG.vipPack.title || 'Wish2027 VIP Gold Pack',
      price: PAYMENT_CONFIG.vipPack.price || 19,
      mrp: 99,
      currency: PAYMENT_CONFIG.vipPack.currency || 'INR',
      sharesForFreeVip: APP_CONFIG.telegram.referralsForVip || 3,
      badgeText: 'New Year 2027 Special',
      perks: [
        'Watermark-Free 1080×1920 HD Instagram & WhatsApp Posters',
        'Custom Circular Gold Photo Frame on your 2027 Card',
        'Exclusive VIP Gold Foil & Royal Crimson Poster Themes',
        '100% Ad-Free Experience across Wish2027',
      ],
    },
    audio: {
      enabled: true,
      url: '', // Upload MP3 from Admin Panel OR paste direct .mp3 URL (falls back to built-in festive chime)
      loop: true,
      volume: 0.45,
    },
    adNetworks: {
      enabled: true,
      // Paste global verification/head script (AdSense / Monetag / Adsterra Social Bar)
      headScript: '',
      topBannerHtml: '',
      afterScratchHtml: '',
      inFeedHtml: '',
      // High-CPM Monetag Direct Link / Adsterra Smartlink URL (opens when users click Bonus Offer / Extra Spin)
      smartlinkUrl: '',
      adsgramBlockId: APP_CONFIG.monetization.adsgramBlockId || '',
      monetagTmaZone: APP_CONFIG.monetization.monetagTmaZone || '',
    },
    appOpenAd: {
      enabled: true,
      skipAfterSeconds: 5,
      oncePerSession: true,
      sponsorBadge: 'SPONSORED • NEW YEAR 2027 SALE',
      headline: 'Flat 70% OFF — New Year 2027 Luxury Party & Gift Deals! ✨',
      description:
        'Warm Gold Fairy Lights, 2027 Leather Diaries, Party Speakers & Luxury Perfumes — Limited Stock New Year Offer!',
      offerTag: 'STARTING ₹299 ONLY',
      ctaLabel: 'Grab 70% OFF Deal Now →',
      ctaUrl: `https://www.amazon.in/s?k=new+year+gift+hamper+lights&tag=${tag}`,
      bannerImageUrl: '/assets/app-open-banner.webp',
      customHtml: '',
    },
    /**
     * Pre-loaded Spin Wheel Prizes with EXACT Server-Side Win Probability (`winChance`)!
     * RULE: Agar kisi prize ka `winChance` = 0 rakha hai, toh wo KABHI BHI nahi jeetega (0.000% chance)!
     * `isRealPrize: true` -> Jeetne par verified Claim Code banega & winner ko Telegram Bot par bhejega!
     */
    spinRewards: [
      {
        id: 'iphone_jackpot',
        label: 'iPhone 16 Pro (Grand Prize)',
        shortLabel: '📱 iPhone',
        emoji: '📱',
        imageUrl: '',
        type: 'real_prize',
        isRealPrize: true,
        winChance: 0, // 0% -> Never hits unless owner increases % in Admin Panel!
        color: '#dc2626',
        description: 'UNBELIEVABLE! Aapne Grand Real Prize jeeta hai! Neeche Telegram Bot button dabakar apna Claim Code verify karein.',
      },
      {
        id: 'cash_voucher',
        label: '₹500 Amazon Gift Voucher',
        shortLabel: '💵 ₹500 Gift',
        emoji: '💵',
        imageUrl: '',
        type: 'real_prize',
        isRealPrize: true,
        winChance: 0, // 0% by default — set e.g. 0.5 or 1 in Admin Panel when running real giveaways!
        color: '#059669',
        description: 'Congratulations! Aapne ₹500 Amazon Gift Voucher jeeta hai! Claim karne ke liye Telegram Bot par message karein.',
      },
      {
        id: 'vip_pass',
        label: 'VIP Gold Pack (FREE!)',
        shortLabel: '👑 VIP Pass',
        emoji: '👑',
        imageUrl: '/assets/vip-gold-badge.webp',
        type: 'vip',
        isRealPrize: false,
        winChance: 10,
        color: '#d97706',
        description: 'Badhai ho! Aapne FREE VIP Gold Pack jeet liya — Watermark-Free HD Poster + Photo Frame abhi unlock ho gaya!',
      },
      {
        id: 'mega_deal',
        label: '70% OFF New Year Loot Deal',
        shortLabel: '🎁 70% Deal',
        emoji: '🎁',
        imageUrl: '/assets/hero-gift-2027.webp',
        type: 'deal',
        isRealPrize: false,
        winChance: 35,
        color: '#db2777',
        description: 'Exclusive New Year 2027 70% OFF Gift Deal unlocked! Deals tab mein turant check karein.',
      },
      {
        id: 'bonus_spin',
        label: 'Free Extra Spin!',
        shortLabel: '🔥 +1 Spin',
        emoji: '🔥',
        imageUrl: '',
        type: 'extra_spin',
        isRealPrize: false,
        winChance: 25,
        color: '#0284c7',
        description: 'Lucky! Aapko 1 aur FREE Bonus Spin mila hai — dubara ghumaiye!',
      },
      {
        id: 'hd_pack',
        label: '2027 Wealth Badge + HD Poster',
        shortLabel: '🔮 HD Pack',
        emoji: '🔮',
        imageUrl: '',
        type: 'poster',
        isRealPrize: false,
        winChance: 30,
        color: '#7c3aed',
        description: 'Rare 2027 Wealth Magnet Badge & 9:16 HD WhatsApp/Instagram Status Poster Maker unlocked!',
      },
    ],
    customWishes: [],
    deals: [
      {
        id: 'deal-1',
        title: 'Warm Gold Fairy Curtain Lights (300 LED)',
        subtitle: 'New Year 2027 Home & Party Decor Bestseller',
        price: '₹299',
        mrp: '₹999',
        discount: '70% OFF',
        badge: '🔥 Trending',
        platform: 'Amazon India',
        emoji: '✨',
        affiliateUrl: `https://www.amazon.in/s?k=fairy+curtain+lights+decoration&tag=${tag}`,
      },
      {
        id: 'deal-2',
        title: 'Premium 2027 Hardcover Leather Planner Diary',
        subtitle: 'Daily Goal Tracker + Metal Pen Gift Box',
        price: '₹349',
        mrp: '₹799',
        discount: '56% OFF',
        badge: '🎁 Best Gift',
        platform: 'Amazon India',
        emoji: '📓',
        affiliateUrl: `https://www.amazon.in/s?k=2027+planner+diary+gift+set&tag=${tag}`,
      },
      {
        id: 'deal-3',
        title: 'Mini RGB Bluetooth Party Speaker (10W Bass)',
        subtitle: '31st Dec House Party Special — 8 Hr Battery',
        price: '₹599',
        mrp: '₹1,499',
        discount: '60% OFF',
        badge: '🎵 Party Hit',
        platform: 'Amazon India',
        emoji: '🔊',
        affiliateUrl: `https://www.amazon.in/s?k=rgb+bluetooth+party+speaker&tag=${tag}`,
      },
      {
        id: 'deal-4',
        title: 'Luxury Unisex Perfume Gift Set (4 × 20ml)',
        subtitle: 'Long-Lasting Party Fragrance — Top New Year Gift',
        price: '₹449',
        mrp: '₹1,199',
        discount: '63% OFF',
        badge: '💎 Luxury',
        platform: 'Amazon India',
        emoji: '🧴',
        affiliateUrl: `https://www.amazon.in/s?k=luxury+perfume+gift+set+india&tag=${tag}`,
      },
      {
        id: 'deal-5',
        title: 'LED Personalized 3D Moon Lamp (16 Colors)',
        subtitle: 'Touch Control + Remote — Best for Friends & Crush',
        price: '₹499',
        mrp: '₹1,299',
        discount: '62% OFF',
        badge: '❤️ Romantic',
        platform: 'Amazon India',
        emoji: '🌕',
        affiliateUrl: `https://www.amazon.in/s?k=3d+moon+lamp+gift&tag=${tag}`,
      },
      {
        id: 'deal-6',
        title: 'Royal Dry Fruits & Chocolate New Year Hamper',
        subtitle: 'Family & Office Gifting Premium Box',
        price: '₹549',
        mrp: '₹1,099',
        discount: '50% OFF',
        badge: '👨‍👩‍👧 Family Pick',
        platform: 'Amazon India',
        emoji: '🍫',
        affiliateUrl: `https://www.amazon.in/s?k=new+year+dry+fruits+chocolate+gift+hamper&tag=${tag}`,
      },
    ],
  };
}

let cachedCms = null;

export function getCmsData() {
  if (cachedCms) return cachedCms;
  try {
    if (fs.existsSync(CMS_FILE)) {
      const raw = fs.readFileSync(CMS_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      const defaults = getDefaultCms();
      cachedCms = {
        ...defaults,
        ...parsed,
        vip: { ...defaults.vip, ...(parsed.vip || {}) },
        audio: { ...defaults.audio, ...(parsed.audio || {}) },
        adNetworks: { ...defaults.adNetworks, ...(parsed.adNetworks || {}) },
        appOpenAd: { ...defaults.appOpenAd, ...(parsed.appOpenAd || {}) },
      };
      return cachedCms;
    }
  } catch (err) {
    console.warn('[CMS] Could not read cmsData.json, using defaults:', err.message);
  }
  cachedCms = getDefaultCms();
  return cachedCms;
}

/**
 * VIP price jaise payment-critical fields ki validation.
 * Galat price save ho gaya to saare payment orders fail ho jate hain,
 * isliye yahan pehle hi rok dete hain.
 */
function validateVipPaymentFields(vipUpdate) {
  if (!vipUpdate || typeof vipUpdate !== 'object') return;

  if (vipUpdate.price !== undefined) {
    const price = Number(vipUpdate.price);

    if (
      !Number.isFinite(price) ||
      price <= 0 ||
      Math.abs(price * 100 - Math.round(price * 100)) > 1e-7
    ) {
      throw new Error(
        'VIP price must be a positive amount with maximum two decimal places.'
      );
    }
  }

  if (vipUpdate.mrp !== undefined) {
    const mrp = Number(vipUpdate.mrp);

    if (!Number.isFinite(mrp) || mrp < 0) {
      throw new Error('VIP MRP must be a valid non-negative amount.');
    }
  }

  if (vipUpdate.sharesForFreeVip !== undefined) {
    const shares = Number(vipUpdate.sharesForFreeVip);

    if (!Number.isInteger(shares) || shares < 1 || shares > 20) {
      throw new Error('Shares for free VIP must be between 1 and 20.');
    }
  }
}

export function saveCmsData(partialUpdate) {
  validateVipPaymentFields(partialUpdate?.vip);

  const current = getCmsData();

  // winChance hamesha finite non-negative number me save hoga.
  const spinRewardsToSave = Array.isArray(partialUpdate.spinRewards)
    ? partialUpdate.spinRewards.map((slice) => ({
        ...slice,
        winChance: Math.max(0, Number(slice?.winChance) || 0),
      }))
    : null;

  const updated = {
    ...current,
    ...(partialUpdate.vip ? { vip: { ...current.vip, ...partialUpdate.vip } } : {}),
    ...(partialUpdate.audio ? { audio: { ...current.audio, ...partialUpdate.audio } } : {}),
    ...(partialUpdate.adNetworks
      ? { adNetworks: { ...current.adNetworks, ...partialUpdate.adNetworks } }
      : {}),
    ...(partialUpdate.appOpenAd
      ? { appOpenAd: { ...current.appOpenAd, ...partialUpdate.appOpenAd } }
      : {}),
    ...(Array.isArray(partialUpdate.deals) ? { deals: partialUpdate.deals } : {}),
    ...(spinRewardsToSave ? { spinRewards: spinRewardsToSave } : {}),
    ...(Array.isArray(partialUpdate.customWishes) ? { customWishes: partialUpdate.customWishes } : {}),
  };

  cachedCms = updated;
  try {
    fs.writeFileSync(CMS_FILE, JSON.stringify(updated, null, 2), 'utf8');
  } catch (err) {
    console.warn('[CMS] Could not persist cmsData.json:', err.message);
  }
  return updated;
}

/**
 * STRICT Server-Side Weighted Spin Selector:
 * - Any item with winChance <= 0 is STRICTLY EXCLUDED (0.000% chance of EVER winning!)
 * - Uses cryptographically secure unbiased random selection across remaining positive weights.
 */
export function pickWeightedSpinReward() {
  const rewards = getCmsData().spinRewards || [];
  const eligible = rewards
    .map((item, index) => ({ item, index, weight: Math.max(0, Number(item.winChance) || 0) }))
    .filter((entry) => entry.weight > 0);

  // Safety fallback if owner accidentally set all slices to 0% -> pick first non-real prize
  if (eligible.length === 0) {
    const safeIdx = rewards.findIndex((r) => !r.isRealPrize);
    const idx = safeIdx >= 0 ? safeIdx : 0;
    return { index: idx, reward: rewards[idx] };
  }

  const totalWeight = eligible.reduce((acc, e) => acc + e.weight, 0);

  // Math.random ki jagah crypto random — server-side spin ke liye zyada secure.
  const roll =
    (crypto.randomInt(0, 1000000000) / 1000000000) * totalWeight;

  let remainingRoll = roll;

  for (const entry of eligible) {
    remainingRoll -= entry.weight;
    if (remainingRoll <= 0) {
      return { index: entry.index, reward: entry.item };
    }
  }

  const last = eligible[eligible.length - 1];
  return { index: last.index, reward: last.item };
}
