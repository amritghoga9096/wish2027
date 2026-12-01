/**
 * ============================================================================
 * WISH2027 — CENTRALIZED FRONTEND MONETIZATION & BRAND CONFIG (ALL IN ONE PLACE)
 * ============================================================================
 * Yahan se aap apne saare Ads (Adsterra / Monetag / AdSense), Affiliate Links
 * (Amazon / Flipkart / EarnKaro), aur Viral Referral Settings control kar sakte hain.
 *
 * NOTE: Payment Gateway ki SECRET KEYS kabhi frontend mein mat daalna!
 * Saari Payment Gateway keys root folder ki `.env` file mein hain.
 */

export const BRAND_CONFIG = {
  name: 'Wish2027',
  domain: 'wish2027.in',
  tagline: 'India Ka #1 New Year 2027 Surprise & Fortune Hub',
  defaultSender: 'Aapka Khaas Dost',
  contactEmail: 'support@wish2027.in',
  // Viral Loop: Kitne doston ko WhatsApp share karne par Free VIP unlock hoga
  sharesRequiredForFreeVip: 3,
  // VIP fallback display price (server /api/config/public se live sync hota hai)
  defaultVipPrice: 19,
  currencySymbol: '₹',
};

/**
 * ============================================================================
 * 1. AD NETWORKS CONFIGURATION (Adsterra / Monetag / Google AdSense)
 * ============================================================================
 * Kaise activate karein:
 * - `enabled: true` rakhein
 * - `showPlaceholder: false` karein jab aap live ad HTML/script code paste kar dein
 * - Har slot ke `htmlCode` mein apna Adsterra Banner / Native / AdSense <ins> code paste karein.
 */
export const AD_CONFIG = {
  enabled: true,
  // Jab tak live ad code paste nahi karte, clean preview slots dikhenge
  showPlaceholder: true,
  slots: {
    topBanner: {
      id: 'ad-top-banner',
      label: '320×50 Top Mobile Banner (Adsterra / AdSense)',
      heightClass: 'min-h-[60px]',
      // Live hone par apna ad HTML/iframe code yahan daalein:
      htmlCode: '',
    },
    afterScratchBanner: {
      id: 'ad-after-scratch',
      label: '300×250 High-CTR Reward Card Ad (Adsterra / Monetag)',
      heightClass: 'min-h-[110px]',
      htmlCode: '',
    },
    inFeedNative: {
      id: 'ad-infeed-native',
      label: 'Native In-Feed Sponsored Ad (High RPM)',
      heightClass: 'min-h-[96px]',
      htmlCode: '',
    },
    stickyBottom: {
      id: 'ad-sticky-bottom',
      label: 'Sticky Bottom Mobile Banner (320×50)',
      heightClass: 'min-h-[54px]',
      htmlCode: '',
    },
  },
};

/**
 * ============================================================================
 * 1B. APP-OPEN CUSTOM AD CONFIGURATION (Full-Screen Sponsor / Affiliate / Network Ad)
 * ============================================================================
 * App open hote hi (3D Gift Box khulne par) ye luxury full-screen custom ad
 * 5-second skip timer ke saath dikhta hai (VIP users ko automatically skip hota hai!).
 *
 * 2 Modes supported:
 * - Custom Sponsor / Direct Deal Mode (default): niche title, subtitle, imageUrl, ctaUrl edit karein.
 * - Ad Network HTML Mode: `customHtml` mein apna Adsterra 300x250 / Monetag script paste kar dein!
 */
export const APP_OPEN_AD_CONFIG = {
  enabled: true,
  // Kitne seconds ke baad "Skip Ad" button active hoga (recommended: 4–5 sec)
  skipAfterSeconds: 5,
  // Ek browser session mein sirf 1 baar dikhega (taaki user irritate na ho)
  oncePerSession: true,
  // Optional: Direct Adsterra / Monetag HTML snippet dalne par custom creative ki jagah wo chalega
  customHtml: '',
  // Direct Sponsor / High-Paying Affiliate Creative (100% editable!)
  sponsorBadge: 'SPONSORED • NEW YEAR 2027 SPECIAL',
  headline: 'Flat 70% OFF — New Year 2027 Luxury Party & Gift Sale! ✨',
  description:
    'Warm Gold Fairy Lights, 2027 Leather Diaries, Party Speakers & Luxury Perfumes — Limited Stock New Year Offer!',
  offerTag: 'STARTING ₹299 ONLY',
  ctaLabel: 'Grab 70% OFF Deal Now →',
  ctaUrl: 'https://www.amazon.in/s?k=new+year+gift+hamper+lights&tag=wish2027-21',
  // Optional custom banner image URL (leave empty for built-in luxury royal gold artwork)
  bannerImageUrl: '',
};

/**
 * ============================================================================
 * 2. AFFILIATE DEALS CONFIGURATION (Amazon Associates / EarnKaro / Flipkart)
 * ============================================================================
 * Apne Amazon Associates tag (`?tag=yourtag-21`) ya EarnKaro profit links
 * neeche har product ke `affiliateUrl` mein replace kar dein!
 */
export const AFFILIATE_DEALS = [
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
    affiliateUrl: 'https://www.amazon.in/s?k=fairy+curtain+lights+decoration&tag=YOUR_AMAZON_TAG-21',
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
    affiliateUrl: 'https://www.amazon.in/s?k=2027+planner+diary+gift+set&tag=YOUR_AMAZON_TAG-21',
  },
  {
    id: 'deal-3',
    title: 'Mini RGB Bluetooth Party Speaker (10W Bass)',
    subtitle: '31st Dec House Party Special — 8 Hr Battery',
    price: '₹599',
    mrp: '₹1,499',
    discount: '60% OFF',
    badge: '🎵 Party Hit',
    platform: 'Flipkart / EarnKaro',
    emoji: '🔊',
    affiliateUrl: 'https://www.flipkart.com/search?q=rgb+bluetooth+party+speaker',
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
    affiliateUrl: 'https://www.amazon.in/s?k=luxury+perfume+gift+set+india&tag=YOUR_AMAZON_TAG-21',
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
    affiliateUrl: 'https://www.amazon.in/s?k=3d+moon+lamp+gift&tag=YOUR_AMAZON_TAG-21',
  },
  {
    id: 'deal-6',
    title: 'Royal Dry Fruits & Chocolate New Year Hamper',
    subtitle: 'Family & Office Gifting Premium Box',
    price: '₹549',
    mrp: '₹1,099',
    discount: '50% OFF',
    badge: '👨‍👩‍👧 Family Pick',
    platform: 'Flipkart / EarnKaro',
    emoji: '🍫',
    affiliateUrl: 'https://www.flipkart.com/search?q=new+year+dry+fruits+gift+hamper',
  },
];
