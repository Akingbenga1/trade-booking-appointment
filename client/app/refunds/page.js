import Link from 'next/link';
import SiteFooter from '../../components/SiteFooter';

export const metadata = {
  title: 'Refunds — Cleaning Booking Hub',
  description: 'How card and bank payments are recorded, and when a job can be cancelled.',
};

export default function RefundsPage() {
  return (
    <div className="shell legal-page">
      <p>
        <Link href="/">Back to home</Link>
      </p>
      <article className="card stack">
        <h1>Refunds</h1>
        <p className="muted">Last updated 28 December 2026.</p>
        <p>
          This note is for businesses and cleaning agencies. It says how pay is recorded, and when a job can be cancelled.
        </p>
        <h2>Card payments</h2>
        <p>A business can pay the job total by card through Stripe Checkout.</p>
        <p>When that card payment succeeds, the hub marks the job as paid and keeps a payment record.</p>
        <p>The app has no refund button. A paid job cannot be cancelled in the app. It can be hidden to archive it.</p>
        <p>If you need to raise a card payment question, write from the email on the account.</p>
        <h2>Bank transfer</h2>
        <p>A business can also pay by bank transfer, using the bank details the agency shares, then upload the receipt.</p>
        <p>That money moves between the business and the agency. The hub records the receipt and the paid status.</p>
        <p>Questions about a bank transfer sit with the two sides on that job.</p>
        <h2>If a card payment does not finish</h2>
        <p>If checkout is left unfinished, or the card is declined, the job stays unpaid.</p>
        <p>The business can try the card again, or pay by bank transfer instead.</p>
        <h2>Cancelling a job</h2>
        <p>A business can cancel a job before a cleaner is locked in, if the job is not paid.</p>
        <p>A business can withdraw a chosen agency while the job is still open, or accepted but not yet started, and before staff are assigned.</p>
        <p>The <Link href="/fees">fees page</Link> says what is charged. The <Link href="/terms">terms and conditions</Link> cover the booking rules.</p>
      </article>
      <SiteFooter />
    </div>
  );
}
