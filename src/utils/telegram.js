import WebApp from '@twa-dev/sdk';

let initialized = false;

export function isInsideTelegram() {
  try {
    return Boolean(typeof window !== 'undefined' && window.Telegram?.WebApp?.initData);
  } catch {
    return false;
  }
}

export function initTelegramMiniApp() {
  if (initialized) return getTelegramUser();
  initialized = true;

  try {
    if (typeof window !== 'undefined' && window.Telegram?.WebApp) {
      WebApp.ready();
      WebApp.expand();
      if (WebApp.setHeaderColor) WebApp.setHeaderColor('#0b0416');
      if (WebApp.setBackgroundColor) WebApp.setBackgroundColor('#07030e');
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
      fullName: [user.first_name, user.last_name].filter(Boolean).join(' ').trim(),
    };
  } catch {
    return null;
  }
}

export function triggerHaptic(type = 'medium') {
  try {
    const haptic = window?.Telegram?.WebApp?.HapticFeedback;
    if (!haptic) return;
    if (type === 'success' || type === 'warning' || type === 'error') {
      haptic.notificationOccurred(type);
    } else {
      haptic.impactOccurred(type); // 'light' | 'medium' | 'heavy'
    }
  } catch {
    // Browser fallback
  }
}

export function openTelegramLink(url) {
  try {
    if (isInsideTelegram() && WebApp.openTelegramLink && url.startsWith('https://t.me/')) {
      WebApp.openTelegramLink(url);
      return;
    }
  } catch {
    // Fallback below
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}
