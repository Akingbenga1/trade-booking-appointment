const KEY = 'tba_cookie_consent';
const EVENT = 'tba-cookie-consent';

export const EMPTY_CONSENT = {
  decided: false,
  maps: false,
  notifications: false,
};

export function readConsent() {
  if (typeof window === 'undefined') return EMPTY_CONSENT;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return EMPTY_CONSENT;
    const parsed = JSON.parse(raw);
    return {
      decided: true,
      maps: Boolean(parsed.maps),
      notifications: Boolean(parsed.notifications),
    };
  } catch {
    return EMPTY_CONSENT;
  }
}

export function writeConsent({ maps, notifications }) {
  const next = {
    maps: Boolean(maps),
    notifications: Boolean(notifications),
    decidedAt: new Date().toISOString(),
  };
  localStorage.setItem(KEY, JSON.stringify(next));
  window.dispatchEvent(new Event(EVENT));
  return readConsent();
}

export function hasMapsConsent() {
  return readConsent().maps;
}

export function hasNotificationConsent() {
  return readConsent().notifications;
}

export function subscribeConsent(onChange) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}
