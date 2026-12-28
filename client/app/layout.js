import './globals.css';
import CookieBanner from '../components/CookieBanner';

export const metadata = {
  title: 'Cleaning Booking Hub',
  description: 'For businesses that need cleaning, and the agencies that do the work.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        {children}
        <CookieBanner />
      </body>
    </html>
  );
}
