import Link from 'next/link';
import SiteFooter from '../../components/SiteFooter';

export const metadata = {
  title: 'Insurance and checks — Cleaning Booking Hub',
  description: 'The hub does not carry out the cleaning and does not check insurance or DBS.',
};

export default function InsurancePage() {
  return (
    <div className="shell legal-page">
      <p>
        <Link href="/">Back to home</Link>
      </p>
      <article className="card stack">
        <h1>Insurance and checks</h1>
        <p className="muted">Last updated 28 December 2026.</p>
        <p>
          This note is for businesses and cleaning agencies. It says what the hub does not check, and who is responsible for the work.
        </p>
        <h2>Who does the work</h2>
        <p>The chosen cleaning agency does the cleaning, with the staff it assigns.</p>
        <p>Cleaning Booking Hub records the job, the files, and the payment status. It is not the cleaner.</p>
        <h2>Insurance</h2>
        <p>The hub does not hold insurance for the cleaning work itself.</p>
        <p>The hub does not collect or check insurance certificates.</p>
        <p>The business and the agency are responsible for the cover they need for that job.</p>
        <h2>Background checks</h2>
        <p>The hub does not collect or check DBS records, references, or right-to-work documents.</p>
        <p>The agency is responsible for the staff it assigns. The business is responsible for the checks it requires before work starts.</p>
        <h2>Contracts</h2>
        <p>Both sides may upload a contract for the assigned job. That contract is between the business and the agency.</p>
        <p>
          The <Link href="/terms">terms and conditions</Link> set out how the hub is used. The <Link href="/refunds">refunds page</Link> covers pay records and cancellation.
        </p>
      </article>
      <SiteFooter />
    </div>
  );
}
