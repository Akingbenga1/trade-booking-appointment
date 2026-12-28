import Link from 'next/link';
import SiteFooter from '../../components/SiteFooter';

export const metadata = {
  title: 'Privacy — Cleaning Booking Hub',
  description: 'What account and job data Cleaning Booking Hub keeps.',
};

export default function PrivacyPage() {
  return (
    <div className="shell legal-page">
      <p>
        <Link href="/">Back to home</Link>
      </p>
      <article className="card stack">
        <h1>Privacy</h1>
        <p className="muted">Last updated 28 December 2026.</p>
        <p>
          This note is for businesses and cleaning agencies. It says what data the hub keeps to run a booking.
        </p>
        <h2>What we keep</h2>
        <p>We keep the name, email, role, and password needed to sign in.</p>
        <p>We keep the business or agency name, work phone, and work address, including the map pin used to find nearby jobs.</p>
        <p>We keep the job, the chosen agency, assigned staff, contract files, payment status, bank details you choose to share, and receipts.</p>
        <h2>What we do with it</h2>
        <p>We use it to run the booking: matching nearby agencies, showing the job, storing files, and recording pay.</p>
        <p>We send signup and job emails to the address on the account.</p>
        <p>We do not sell this data.</p>
        <h2>Maps and alerts</h2>
        <p>Address search can work without map pictures.</p>
        <p>Map pictures and browser job alerts stay off until you allow them in cookie settings.</p>
        <h2>How long we keep it</h2>
        <p>We keep account and job records while the account is open and the booking needs a record.</p>
        <p>You can ask us to close an account by writing from the email on that account.</p>
        <h2>Your rights</h2>
        <p>You can ask to see the data we keep on your account.</p>
        <p>You can ask us to correct it if it is wrong.</p>
        <p>You can ask us to close the account and delete data we no longer need for a booking record.</p>
        <p>Write from the email on the account. We reply to that address.</p>
        <p>
          You can also complain to the Information Commissioner’s Office (ICO) at{' '}
          <a href="https://ico.org.uk" rel="noreferrer">
            ico.org.uk
          </a>
          .
        </p>
        <h2>Cookies</h2>
        <p>
          Essential storage keeps you signed in and remembers your cookie choice. The <Link href="/cookies">cookie list</Link> has the detail.
        </p>
        <p>
          The <Link href="/terms">terms and conditions</Link> explain the wider use of the service. See also{' '}
          <Link href="/refunds">refunds</Link> and <Link href="/insurance">insurance and checks</Link>.
        </p>
      </article>
      <SiteFooter />
    </div>
  );
}
