import WebApp from '@twa-dev/sdk';

let initialized = false;

export function isInsideTelegram() {
  try {
    return Boolean(
      typeof window !== 'undefined' &&
      window.Telegram?.WebApp?.initData
    );
  } catch {
    return false;
  }
}

/**
 * Returns raw Telegram WebApp initData.
 *
 * IMPORTANT:
 * Send this raw string to the backend for server-side
 * Telegram HMAC authentication verification.
 *
 * Never trust initDataUnsafe as authentication proof.
 */
export function getTelegramInitData() {
  try {
    if (typeof window === 'undefined') return '';

    return (
      window.Telegram?.WebApp?.initData ||
      WebApp.initData ||
      ''
    );
  } catch {
    return '';
  }
}

/**
 * Backend ko verified Telegram identity bhejne ke liye ready-made headers.
 * Agar initData maujood nahi hai (normal browser) to sirf extra headers jayenge.
 *
 * Usage:
 *   fetch(url, { headers: getTelegramAuthHeaders({ 'Content-Type': 'application/json' }) })
 */
export function getTelegramAuthHeaders(extra = {}) {
  const headers = { ...extra };
  const initData = getTelegramInitData();

  if (initData) {
    headers['x-telegram-init-data'] = initData;
  }

  return headers;
}

export function initTelegramMiniApp() {
  if (initialized) return getTelegramUser();

  initialized = true;

  try {
    if (
      typeof window !== 'undefined' &&
      window.Telegram?.WebApp
    ) {
      WebApp.ready();
      WebApp.expand();

      if (WebApp.setHeaderColor) {
        WebApp.setHeaderColor('#0b0416');
      }

      if (WebApp.setBackgroundColor) {
        WebApp.setBackgroundColor('#07030e');
      }
    }
  } catch {
    // Running in normal browser — safe fallback
  }

  return getTelegramUser();
}

export function getTelegramUser() {
  try {
    const user = window?.Telegram?.WebApp?.initDataUnsafe?.user;

    if (!user) return null;

    return {
      id: user.id,
      firstName: user.first_name || '',
      lastName: user.last_name || '',
      username: user.username || '',
      fullName: [user.first_name, user.last_name]
        .filter(Boolean)
        .join(' ')
        .trim(),
    };
  } catch {
    return null;
  }
}

export function triggerHaptic(type = 'medium') {
  try {
    const haptic = window?.Telegram?.WebApp?.HapticFeedback;

    if (!haptic) return;

    if (
      type === 'success' ||
      type === 'warning' ||
      type === 'error'
    ) {
      haptic.notificationOccurred(type);
    } else {
      haptic.impactOccurred(type);
    }
  } catch {
    // Browser fallback
  }
}

export function openTelegramLink(url) {
  try {
    if (
      isInsideTelegram() &&
      WebApp.openTelegramLink &&
      url.startsWith('https://t.me/')
    ) {
      WebApp.openTelegramLink(url);
      return;
    }
  } catch {
    // Fallback below
  }

  window.open(url, '_blank', 'noopener,noreferrer');
}

/**
 * Payment gateway links (Razorpay/BasePay) kholne ke liye.
 * Telegram Mini App ke andar WebApp.openLink use hota hai
 * (window.open WebView me aksar block ho jata hai),
 * normal browser me nayi tab khulti hai.
 */
export function openExternalLink(url) {
  try {
    if (
      isInsideTelegram() &&
      typeof window !== 'undefined' &&
      window.Telegram?.WebApp?.openLink
    ) {
      window.Telegram.WebApp.openLink(url);
      return;
    }
  } catch {
    // Fallback below
  }

  window.open(url, '_blank', 'noopener,noreferrer');
}
