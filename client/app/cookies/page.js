import Link from 'next/link';
import SiteFooter from '../../components/SiteFooter';

export const metadata = {
  title: 'Cookies — Cleaning Booking Hub',
  description: 'How Cleaning Booking Hub uses cookies and similar browser storage.',
};

export default function CookiesPage() {
  return (
    <div className="shell legal-page">
      <p>
        <Link href="/">Back to home</Link>
      </p>
      <article className="card stack">
        <h1>Cookies and similar storage</h1>
        <p>
          This site uses browser storage so the service can work, and optional tools that stay off until you allow them.
        </p>
        <h2>Essential</h2>
        <p>These stay on because sign-in and your cookie choice need them.</p>
        <ul>
          <li>tba_token and tba_user in local storage keep you signed in.</li>
          <li>tba_selected_business in session storage remembers the business you are posting for.</li>
          <li>tba_cookie_consent in local storage remembers whether you allowed maps and job alerts.</li>
        </ul>
        <h2>Maps</h2>
        <p>If you allow maps, the page loads map pictures from OpenStreetMap and map marker images from unpkg.</p>
        <p>If you leave maps off, you can still search for an address and pick a suggestion.</p>
        <h2>Job alerts</h2>
        <p>If you allow job alerts, a signed-in browser may register for push messages through Firebase.</p>
        <p>If you leave job alerts off, the app does not ask this browser for push permission.</p>
        <h2>Change your choice</h2>
        <p>Use Cookie settings in the footer, or the banner when it is open. You can change the choice later.</p>
        <p>
          The <Link href="/privacy">privacy page</Link> and the <Link href="/terms">terms and conditions</Link> explain the wider use of the service.
        </p>
      </article>
      <SiteFooter />
    </div>
  );
}
