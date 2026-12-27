'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getStoredUser } from '../lib/api';
import SiteFooter from '../components/SiteFooter';

const ROLE_HOME = {
  client: '/client',
  business: '/client',
  cleaner: '/cleaner',
  admin: '/admin',
  cleaning_agency: '/agency',
  agency_staff: '/cleaner',
};

export default function HomePage() {
  const [accountHref, setAccountHref] = useState('');

  useEffect(() => {
    const user = getStoredUser();
    if (user?.mustSetPassword) {
      setAccountHref('/auth/set-password');
      return;
    }
    if (user?.role && ROLE_HOME[user.role]) setAccountHref(ROLE_HOME[user.role]);
  }, []);

  return (
    <div className="shell public-home">
      <header className="topbar public-top">
        <div>
          <div className="brand">Cleaning Booking Hub</div>
          <p className="muted">For businesses that need cleaning, and the agencies that do the work.</p>
        </div>
        <div className="public-links">
          <Link href="/fees">Fees</Link>
          <Link href="/terms">Terms</Link>
          {accountHref ? <Link href={accountHref}>Open your account</Link> : <Link href="/login">Sign in</Link>}
        </div>
      </header>

      <section className="hero card stack">
        <p className="eyebrow">UK cleaning jobs</p>
        <h1>Post a cleaning need. Let a nearby agency take the job.</h1>
        <p>
          A business posts the work, hours, place, and pay. Nearby cleaning agencies can show interest.
          The business picks one agency, then both sides keep the contract, the payment, and the receipt in one place.
        </p>
        <div className="door-grid">
          <article className="card stack door">
            <h2>I need cleaning</h2>
            <p>Register the business, post the job, and choose the agency that should do it.</p>
            <Link className="button-link" href="/register/business">
              Register your business
            </Link>
          </article>
          <article className="card stack door">
            <h2>I run a cleaning agency</h2>
            <p>Register the agency, see nearby jobs, assign staff, and get paid for completed work.</p>
            <Link className="button-link" href="/register/agency">
              Register a cleaning agency
            </Link>
          </article>
        </div>
      </section>

      <section className="grid grid-2">
        <article className="card stack">
          <h2>What a business can do</h2>
          <p>Post one visit, a weekly repeat, or a repeat until a date.</p>
          <p>See agencies that are available, nearby, or already interested.</p>
          <p>Pick an agency, share the contract, pay, and upload the receipt.</p>
        </article>
        <article className="card stack">
          <h2>What an agency can do</h2>
          <p>See nearby offers and public cleaning contracts within 20 miles.</p>
          <p>Accept a chosen job, assign staff, and record their hours.</p>
          <p>Send the signed contract, share bank details, and mark a receipt as paid.</p>
        </article>
      </section>

      <section className="card stack">
        <h2>How a job moves</h2>
        <ol className="steps">
          <li>The business posts what is needed, where, when, and the hourly pay.</li>
          <li>Nearby agencies can show interest. The business picks one.</li>
          <li>The agency accepts, assigns staff, and both sides exchange the contract.</li>
          <li>The business pays by card or bank transfer and keeps the receipt.</li>
        </ol>
        <p className="muted">
          Joining is free. The fee page shows the job pay and how payment works.
        </p>
        <div className="row">
          <Link href="/fees">See fees</Link>
          <Link href="/jobs">Browse open job offers</Link>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
