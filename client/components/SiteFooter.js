'use client';

import Link from 'next/link';
import { openCookieSettings } from './CookieBanner';

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <Link href="/fees">Fees</Link>
      <Link href="/terms">Terms and conditions</Link>
      <Link href="/privacy">Privacy</Link>
      <Link href="/refunds">Refunds</Link>
      <Link href="/insurance">Insurance and checks</Link>
      <Link href="/cookies">Cookies</Link>
      <button className="linkish" type="button" onClick={openCookieSettings}>
        Cookie settings
      </button>
      <Link href="/login">Sign in</Link>
    </footer>
  );
}
