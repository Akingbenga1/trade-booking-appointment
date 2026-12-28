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
          <Link href="/privacy">Privacy</Link>
          <Link href="/refunds">Refunds</Link>
          <Link href="/insurance">Insurance</Link>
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

      <section className="grid grid-2">
        <article className="card stack">
          <h2>Who this is for</h2>
          <p>A business with offices, shops, or sites that need regular or one-off cleaning.</p>
          <p>A cleaning agency that wants nearby paid jobs and a clear record of each booking.</p>
          <p>The public home is written for those two sides. Agency staff use the account their agency creates.</p>
        </article>
        <article className="card stack">
          <h2>Why use the hub</h2>
          <p>The job, the chosen agency, the contract files, and the payment sit in one place.</p>
          <p>A business can see which agencies are available, nearby, or already interested.</p>
          <p>An agency can see nearby offers and public cleaning contracts within 20 miles of its saved place.</p>
        </article>
      </section>

      <section className="grid grid-2">
        <article className="card stack">
          <h2>Who we are</h2>
          <p>Cleaning Booking Hub is the public name of this service.</p>
          <p>It is offered in the United Kingdom, for UK businesses and UK cleaning agencies.</p>
          <p>After you register, write from the email on your account. We reply to that address.</p>
        </article>
        <article className="card stack">
          <h2>Where it works</h2>
          <p>The hub is for cleaning jobs at UK sites.</p>
          <p>A posted job is shown to nearby agencies within about 20 km of the job place.</p>
          <p>Public cleaning contracts on the agency home are those within 20 miles of the agency’s saved place, plus notices with no single site.</p>
        </article>
      </section>

      <section className="grid grid-2">
        <article className="card stack">
          <h2>Who does the cleaning</h2>
          <p>The hub records the job, the chosen agency, the files, and the payment status.</p>
          <p>The chosen cleaning agency does the work, with the staff it assigns.</p>
          <p>Cleaning Booking Hub is not the cleaner.</p>
        </article>
        <article className="card stack">
          <h2>What an agency earns</h2>
          <p>The job pay is for the cleaning work. It goes to the agency or the assigned staff.</p>
          <p>The hub does not take a cut of that job total.</p>
          <p>Joining stays free. The <Link href="/fees">fees page</Link> has the full note.</p>
        </article>
      </section>

      <section className="card stack">
        <h2>How to start</h2>
        <ol className="steps">
          <li>Register the business or the cleaning agency with a real work email and a UK address.</li>
          <li>Confirm the email, then set a password.</li>
          <li>A business can post a job. An agency can see nearby jobs and public cleaning contracts.</li>
        </ol>
        <p className="muted">There is no extra approval step after signup.</p>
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

      <section className="card stack">
        <h2>What you get after you join</h2>
        <div className="grid grid-2">
          <div className="stack">
            <h3>Business</h3>
            <p>A business home to post work for one or more businesses.</p>
            <p>A jobs page, an agencies page, contracts, payments, bank details, and receipt upload.</p>
          </div>
          <div className="stack">
            <h3>Cleaning agency</h3>
            <p>An agency home with nearby offers, assigned jobs, and the public contracts list.</p>
            <p>Staff pages, contracts, payments, bank details, and receipts.</p>
          </div>
        </div>
      </section>

      <section className="card stack">
        <h2>Common questions</h2>
        <div className="faq">
          <h3>Does it cost anything to register?</h3>
          <p>No. Registering a business is free. Registering a cleaning agency is free.</p>
        </div>
        <div className="faq">
          <h3>What does a business pay?</h3>
          <p>The business pays the job total: the hourly rate times the hours. A business job must be at least £12.71 an hour.</p>
        </div>
        <div className="faq">
          <h3>Is there a separate booking fee?</h3>
          <p>No. The app does not add a booking fee on top of the job total. The fees page has the full note.</p>
        </div>
        <div className="faq">
          <h3>How does a business choose an agency?</h3>
          <p>Nearby agencies can show interest. The business picks one. The agency then accepts the job and assigns staff.</p>
        </div>
        <div className="faq">
          <h3>Can both sides keep the contract and the receipt?</h3>
          <p>Yes. They can upload contract files, pay by card or bank transfer, and keep the receipt on the job.</p>
        </div>
        <p>
          <Link href="/fees">Read the fees</Link>
          {' · '}
          <Link href="/terms">Read the terms and conditions</Link>
          {' · '}
          <Link href="/privacy">Read the privacy note</Link>
          {' · '}
          <Link href="/refunds">Read the refunds note</Link>
          {' · '}
          <Link href="/insurance">Read insurance and checks</Link>
        </p>
      </section>

      <section className="card stack">
        <h2>Privacy</h2>
        <p>We keep the account, job, contract, payment, and bank details needed to run a booking.</p>
        <p>We do not sell that data.</p>
        <p>Map pictures and job alerts stay off until you allow them in cookie settings.</p>
        <p>
          <Link href="/privacy">Read the privacy page</Link>
          {' · '}
          <Link href="/refunds">Read the refunds note</Link>
          {' · '}
          <Link href="/insurance">Read insurance and checks</Link>
          {' · '}
          <Link href="/cookies">Read the cookie list</Link>
        </p>
      </section>

      <section className="card stack close-cta">
        <h2>Start with the side that matches you</h2>
        <p>Register the business if you need cleaning. Register the agency if you run the cleaning team.</p>
        <div className="door-grid">
          <Link className="button-link" href="/register/business">
            Register your business
          </Link>
          <Link className="button-link" href="/register/agency">
            Register a cleaning agency
          </Link>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
