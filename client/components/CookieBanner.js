'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { readConsent, subscribeConsent, writeConsent } from '../lib/cookieConsent';

export default function CookieBanner() {
  const [consent, setConsent] = useState(null);
  const [managing, setManaging] = useState(false);
  const [maps, setMaps] = useState(false);
  const [notifications, setNotifications] = useState(false);

  useEffect(() => {
    function sync() {
      const next = readConsent();
      setConsent(next);
      setMaps(next.maps);
      setNotifications(next.notifications);
    }
    sync();
    return subscribeConsent(sync);
  }, []);

  useEffect(() => {
    function openManager() {
      setManaging(true);
    }
    window.addEventListener('tba-open-cookie-settings', openManager);
    return () => window.removeEventListener('tba-open-cookie-settings', openManager);
  }, []);

  if (!consent) return null;
  if (consent.decided && !managing) return null;

  function save(nextMaps, nextNotifications) {
    writeConsent({ maps: nextMaps, notifications: nextNotifications });
    setManaging(false);
  }

  return (
    <div className="cookie-banner" role="dialog" aria-labelledby="cookie-title" aria-modal="false">
      <div className="cookie-card stack">
        <div>
          <h2 id="cookie-title">Cookies and similar storage</h2>
          <p className="muted">
            Essential storage keeps you signed in and remembers this choice. Maps and job alerts stay off until you allow them.
          </p>
        </div>
        {managing || !consent.decided ? (
          <div className="stack">
            <label className="cookie-choice">
              <input type="checkbox" checked disabled />
              Essential — sign-in and this cookie choice
            </label>
            <label className="cookie-choice">
              <input type="checkbox" checked={maps} onChange={(e) => setMaps(e.target.checked)} />
              Maps — show OpenStreetMap pictures on address and job maps
            </label>
            <label className="cookie-choice">
              <input
                type="checkbox"
                checked={notifications}
                onChange={(e) => setNotifications(e.target.checked)}
              />
              Job alerts — allow browser push alerts through Firebase
            </label>
          </div>
        ) : null}
        <div className="row cookie-actions">
          <button type="button" onClick={() => save(true, true)}>
            Accept all
          </button>
          <button className="secondary" type="button" onClick={() => save(false, false)}>
            Essential only
          </button>
          {managing ? (
            <button className="secondary" type="button" onClick={() => save(maps, notifications)}>
              Save choices
            </button>
          ) : (
            <button className="secondary" type="button" onClick={() => setManaging(true)}>
              Manage
            </button>
          )}
        </div>
        <p className="muted">
          Read the <Link href="/cookies">cookie list</Link>, the <Link href="/privacy">privacy page</Link>, and the <Link href="/terms">terms and conditions</Link>.
        </p>
      </div>
    </div>
  );
}

export function openCookieSettings() {
  window.dispatchEvent(new Event('tba-open-cookie-settings'));
}
