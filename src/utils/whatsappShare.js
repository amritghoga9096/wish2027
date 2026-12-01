import { renderFortunePoster } from './posterCanvas.js';

/**
 * ============================================================================
 * UNIVERSAL MULTI-PLATFORM SHARE ENGINE (CARD IMAGE + PYAARA MSG + LINK)
 * ============================================================================
 * Works on WhatsApp, Instagram, Telegram, Snapchat, Facebook & SMS!
 * - Builds a heartfelt, language-matched "Pyaara Sa New Year 2027 Message"
 * - Renders a crisp 1080×1920 HD PNG Greeting Poster Card
 * - Mobile: Uses Native Web Share API (`files: [pngFile]`) so BOTH the Poster Card
 *   Image + Pyaara Message + Personal Link are shared together in 1 tap!
 * - Desktop: Auto-downloads the HD Poster Card PNG + copies Pyaara Msg + opens
 *   WhatsApp / Telegram cleanly!
 */

const SWEET_MESSAGES = {
  hinglish: (name, url) =>
    `✨💖 *Dil Se Happy New Year 2027!* 💖✨\n\n*${name}* ne aapke liye ek bahot hi pyaara *2027 Surprise Gift Card* bheja hai! 🎁\nDua hai ki naya saal aapki zindagi mein khushiyan, sehat, pyaar aur beshumaar kamyabi lekar aaye. 🌟\n\n👇 Apna Surprise Gift Card + 2027 Lucky Spin abhi kholein:\n${url}`,
  hi: (name, url) =>
    `✨💖 *नव वर्ष 2027 की दिल से हार्दिक शुभकामनाएँ!* 💖✨\n\n*${name}* ने आपके लिए एक बहुत ही प्यारा *2027 सरप्राइज़ गिफ्ट कार्ड* भेजा है! 🎁\nईश्वर करे नया साल आपके जीवन में अनंत खुशियाँ, उत्तम स्वास्थ्य और अपार सफलता लेकर आए। 🌟\n\n👇 अपना गिफ्ट कार्ड और 2027 लकी स्पिन यहाँ खोलें:\n${url}`,
  en: (name, url) =>
    `✨💖 *Warmest Happy New Year 2027!* 💖✨\n\n*${name}* sent you a heartfelt *2027 Surprise Gift Card*! 🎁\nWishing you radiant joy, endless blessings, peace, and unstoppable success throughout 2027. 🌟\n\n👇 Tap to open your Surprise Card & 2027 Lucky Spin:\n${url}`,
  pa: (name, url) =>
    `✨💖 *ਨਵਾਂ ਸਾਲ 2027 ਦਿਲੋਂ ਮੁਬਾਰਕ ਹੋਵੇ ਜੀ!* 💖✨\n\n*${name}* ਨੇ ਤੁਹਾਡੇ ਲਈ ਇੱਕ ਪਿਆਰਾ *2027 ਸਰਪ੍ਰਾਈਜ਼ ਗਿਫ਼ਟ ਕਾਰਡ* ਭੇਜਿਆ ਹੈ! 🎁\nਵਾਹਿਗੁਰੂ ਤੁਹਾਨੂੰ ਅਤੇ ਤੁਹਾਡੇ ਪਰਿਵਾਰ ਨੂੰ ਹਮੇਸ਼ਾ ਚੜ੍ਹਦੀ ਕਲਾ ਅਤੇ ਖੁਸ਼ੀਆਂ ਬਖ਼ਸ਼ਣ। 🌟\n\n👇 ਆਪਣਾ ਗਿਫ਼ਟ ਕਾਰਡ ਇੱਥੇ ਖੋਲ੍ਹੋ:\n${url}`,
  mr: (name, url) =>
    `✨💖 *नवीन वर्ष २०२७ च्या मनःपूर्वक शुभेच्छा!* 💖✨\n\n*${name}* यांनी तुमच्यासाठी एक खास *२०२७ सरप्राईज गिफ्ट कार्ड* पाठवले आहे! 🎁\nहे वर्ष तुमच्या आयुष्यात सुख, समृद्धी आणि उत्तम आरोग्य घेऊन येवो. 🌟\n\n👇 तुमचे गिफ्ट कार्ड येथे उघडा:\n${url}`,
  gu: (name, url) =>
    `✨💖 *નવા વર્ષ 2027 ની હૃદયપૂર્વક શુભેચ્છાઓ!* 💖✨\n\n*${name}* એ તમારા માટે એક ખાસ *2027 સરપ્રાઈઝ ગિફ્ટ કાર્ડ* મોકલ્યું છે! 🎁\nનવું વર્ષ તમારા જીવનમાં અપાર ખુશીઓ અને સફળતા લાવે. 🌟\n\n👇 તમારું ગિફ્ટ કાર્ડ અહીં ખોલો:\n${url}`,
  ta: (name, url) =>
    `✨💖 *இனிய புத்தாண்டு 2027 நல்வாழ்த்துக்கள்!* 💖✨\n\n*${name}* உங்களுக்காக ஒரு அழகான *2027 பரிசு அட்டையை* அனுப்பியுள்ளார்! 🎁\nஇந்த புத்தாண்டு உங்கள் வாழ்வில் மகிழ்ச்சி, வளம் மற்றும் வெற்றியைக் கொண்டு வரட்டும். 🌟\n\n👇 உங்கள் பரிசு அட்டையை இங்கே திறக்கவும்:\n${url}`,
  te: (name, url) =>
    `✨💖 *నూతన సంవత్సర 2027 శుభాకాంక్షలు!* 💖✨\n\n*${name}* మీ కోసం ఒక అందమైన *2027 సర్ప్రైజ్ గిఫ్ట్ కార్డ్* పంపారు! 🎁\nఈ కొత్త సంవత్సరం మీ జీవితంలో ఆనందం, ఆరోగ్యం మరియు విజయాన్ని తీసుకురావాలని కోరుకుంటున్నాము. 🌟\n\n👇 మీ గిఫ్ట్ కార్డ్ ఇక్కడ తెరవండి:\n${url}`,
};

export function buildSweetNewYearMessage({
  senderName = 'Aapke Dost',
  lang = 'hinglish',
  shareUrl = '',
  customWishText = '',
}) {
  const safeName = (senderName || 'Aapke Dost').trim();
  const safeUrl = shareUrl || (typeof window !== 'undefined' ? window.location.href : '');
  if (customWishText) {
    return `✨💖 *${customWishText.trim()}* 💖✨\n\n— *${safeName}* ki taraf se Happy New Year 2027! 🎁🌟\n👇 Apna 2027 Surprise Gift Card + Lucky Spin yahan dekho:\n${safeUrl}`;
  }
  const builder = SWEET_MESSAGES[lang] || SWEET_MESSAGES.hinglish;
  return builder(safeName, safeUrl);
}

async function generatePosterBlob({ canvas, fortune, themeId = 'midnight', isVip = false }) {
  let targetCanvas = canvas;
  if (!targetCanvas && fortune) {
    targetCanvas = document.createElement('canvas');
    await renderFortunePoster(targetCanvas, {
      fortune,
      themeId: isVip ? 'royalGold' : themeId,
      isVip,
      photoDataUrl: null,
    });
  }
  if (!targetCanvas) return null;

  return new Promise((resolve) => {
    targetCanvas.toBlob((blob) => resolve(blob), 'image/png', 0.95);
  });
}

function downloadBlobAsPng(blob, filename) {
  if (!blob) return;
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 4000);
}

/**
 * Universal Share: Sends HD Poster Card PNG + Pyaara Message + Personal Link!
 * platform: 'whatsapp' | 'native' (Instagram/Snapchat/Any App) | 'telegram'
 */
export async function sharePosterAndLinkOnWhatsApp({
  canvas = null,
  fortune = null,
  themeId = 'midnight',
  isVip = false,
  lang = 'hinglish',
  senderName = 'Aapke Dost',
  customWishText = '',
  shareText = '',
  shareUrl = '',
  title = 'Happy New Year 2027 Surprise Gift Card ✨',
  platform = 'whatsapp',
}) {
  const finalText =
    shareText ||
    buildSweetNewYearMessage({
      senderName,
      lang,
      shareUrl,
      customWishText,
    });

  const safeUrl = shareUrl || (typeof window !== 'undefined' ? window.location.href : '');

  try {
    const blob = await generatePosterBlob({ canvas, fortune, themeId, isVip });
    const safeFileName = `Wish2027_${(fortune?.name || senderName || 'Gift').replace(
      /[^a-zA-Z0-9]/g,
      '_'
    )}_Card.png`;

    // 1. Mobile Native Web Share API with Card Image + Pyaara Msg + Link (Works for WhatsApp, Instagram, Telegram, Snapchat, Messages!)
    if (blob && typeof navigator !== 'undefined' && navigator.share && navigator.canShare) {
      const file = new File([blob], safeFileName, { type: 'image/png' });
      const payload = {
        title,
        text: finalText,
        files: [file],
      };

      if (navigator.canShare(payload)) {
        try {
          await navigator.share(payload);
          return { shared: true, method: 'native-card+msg+link', message: finalText };
        } catch (err) {
          if (err?.name === 'AbortError') {
            return { shared: false, method: 'cancelled' };
          }
        }
      }
    }

    // 2. Fallback (Desktop / Browsers without file share):
    // Auto-download HD Poster Card + Copy Pyaara Msg + Open Selected Platform!
    if (blob) {
      downloadBlobAsPng(blob, safeFileName);
    }

    try {
      await navigator.clipboard?.writeText(finalText);
    } catch {
      // Ignore clipboard permission errors
    }

    if (platform === 'telegram') {
      const tgUrl = `https://t.me/share/url?url=${encodeURIComponent(safeUrl)}&text=${encodeURIComponent(finalText)}`;
      window.open(tgUrl, '_blank', 'noopener,noreferrer');
      return { shared: true, method: 'desktop-download+telegram', message: finalText };
    }

    if (platform === 'native') {
      // If browser supports text-only native share without files
      if (typeof navigator !== 'undefined' && navigator.share) {
        try {
          await navigator.share({ title, text: finalText, url: safeUrl });
          return { shared: true, method: 'native-text+downloaded-card', message: finalText };
        } catch {
          // fall through
        }
      }
      return { shared: true, method: 'desktop-download+copied', message: finalText };
    }

    // Default WhatsApp Web / App link with full sweet msg + link
    const waUrl = `https://wa.me/?text=${encodeURIComponent(finalText)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
    return { shared: true, method: 'desktop-download+whatsapp', message: finalText };
  } catch {
    const waUrl = `https://wa.me/?text=${encodeURIComponent(finalText)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
    return { shared: true, method: 'whatsapp-link-only', message: finalText };
  }
}
