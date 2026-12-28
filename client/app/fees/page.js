import Link from 'next/link';
import SiteFooter from '../../components/SiteFooter';

export const metadata = {
  title: 'Fees — Cleaning Booking Hub',
  description: 'What a business pays, and what a cleaning agency receives.',
};

export default function FeesPage() {
  return (
    <div className="shell legal-page">
      <p>
        <Link href="/">Back to home</Link>
      </p>
      <article className="card stack">
        <h1>Fees</h1>
        <p>
          This page is for businesses that need cleaning and for cleaning agencies. It says what is charged today.
        </p>
        <h2>Joining</h2>
        <p>Registering a business is free. Registering a cleaning agency is free.</p>
        <h2>Job pay</h2>
        <p>
          The business sets the hourly rate when it posts the job. A business job must be at least £12.71 an hour.
        </p>
        <p>The amount due is the hourly rate times the hours for that job. The app shows that total before the job is posted.</p>
        <h2>Platform fee</h2>
        <p>The app does not add a separate booking fee on top of the job total.</p>
        <p>The amount the business pays is the job total shown on the payment page.</p>
        <h2>How payment works</h2>
        <p>The business can pay the job total by card through Stripe Checkout.</p>
        <p>The business can also pay by bank transfer, using the bank details the agency shares, and then upload the receipt.</p>
        <p>After a receipt is checked, the agency can mark the job as paid.</p>
        <h2>Who receives the pay</h2>
        <p>The job pay is for the cleaning work. The agency or the assigned worker receives that job pay.</p>
        <p>
          Card payments are processed by Stripe. Any card charge from the payment provider is separate from the job total shown in this app.
        </p>
        <h2>Refunds</h2>
        <p>The app has no refund button. A paid job cannot be cancelled in the app.</p>
        <p>
          The <Link href="/refunds">refunds page</Link> has the full note, including unfinished card checkout and bank transfer.
        </p>
      </article>
      <SiteFooter />
    </div>
  );
}
