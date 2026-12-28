import Link from 'next/link';
import SiteFooter from '../../components/SiteFooter';

export const metadata = {
  title: 'Terms and conditions — Cleaning Booking Hub',
  description: 'Terms for businesses and cleaning agencies using Cleaning Booking Hub.',
};

export default function TermsPage() {
  return (
    <div className="shell legal-page">
      <p>
        <Link href="/">Back to home</Link>
      </p>
      <article className="card stack">
        <h1>Terms and conditions</h1>
        <p className="muted">Last updated 28 December 2026.</p>
        <p>
          These terms apply when a business or a cleaning agency uses Cleaning Booking Hub. By creating an account or posting a job, you agree to them.
        </p>
        <h2>Who the service is for</h2>
        <p>The public service is for businesses with cleaning needs and for cleaning agencies.</p>
        <p>An agency may add its own staff so those people can confirm and carry out assigned jobs.</p>
        <h2>Accounts</h2>
        <p>You must give a real name, a working email, and a real work address.</p>
        <p>You are responsible for the password and for the people who use the account.</p>
        <p>We may close an account that gives false details or misuses the service.</p>
        <h2>Jobs</h2>
        <p>A business posts what is needed, where, when, and the hourly pay.</p>
        <p>A business job must pay at least £12.71 an hour.</p>
        <p>Nearby agencies may show interest. The business chooses which agency takes the job.</p>
        <p>The chosen agency may accept the job and assign staff. The business may withdraw a pick while the rules on the job page allow it.</p>
        <h2>Contracts, pay, and receipts</h2>
        <p>A business and its agency may upload contract files and signed copies for an assigned job.</p>
        <p>The business pays the job total shown in the app, by card or by bank transfer.</p>
        <p>The app does not add a separate booking fee on top of that job total. The fees page is part of these terms.</p>
        <p>A receipt records a payment made outside card checkout. The payee checks the receipt before marking the job paid.</p>
        <h2>Public pages</h2>
        <p>Some job offers and tool listings can be seen without signing in.</p>
        <p>Do not post private contact details, unlawful work, or content you do not have the right to share.</p>
        <h2>Maps and alerts</h2>
        <p>Address search can work without map pictures. Map pictures and browser job alerts stay off until you allow them in cookie settings.</p>
        <h2>Acceptable use</h2>
        <p>Do not use the service to harass anyone, take another person’s account, or interfere with the booking of a job.</p>
        <p>Do not copy the service or use it to send bulk messages that people did not ask for.</p>
        <h2>Responsibility</h2>
        <p>The business and the agency are responsible for the cleaning work, the agreed hours, and the pay for that job.</p>
        <p>The hub records the booking, the files, and the payment status. It does not itself carry out the cleaning.</p>
        <p>The service is provided as it stands. We do not promise that every job will be filled.</p>
        <h2>Insurance and checks</h2>
        <p>The hub does not collect or check insurance, DBS records, or references.</p>
        <p>
          The <Link href="/insurance">insurance and checks</Link> page has that note.
        </p>
        <h2>Refunds</h2>
        <p>The app has no refund button. A paid job cannot be cancelled in the app.</p>
        <p>
          The <Link href="/refunds">refunds page</Link> says how card and bank payments are recorded, and when a job can be cancelled.
        </p>
        <h2>Governing law</h2>
        <p>These terms are governed by the law of England and Wales.</p>
        <p>The courts of England and Wales have jurisdiction over disputes about these terms.</p>
        <h2>Changes</h2>
        <p>We may update these terms. The date at the top shows the latest version.</p>
        <p>
          Questions about these terms can be raised from the account email used to register. See also the{' '}
          <Link href="/fees">fees</Link>, <Link href="/privacy">privacy</Link>, and <Link href="/cookies">cookies</Link> pages.
        </p>
      </article>
      <SiteFooter />
    </div>
  );
}
