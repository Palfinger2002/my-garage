import type { Metadata } from 'next';
import Link from 'next/link';
import DemoBanner from '@/components/shared/DemoBanner/DemoBanner';
import './globals.css';

export const metadata: Metadata = {
  title: 'My Garage',
  description: 'Repairs, replacements and upgrades for my vehicles',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <DemoBanner />
        <header className="site-header">
          <Link href="/">My Garage</Link>
        </header>
        <main className="site-main">{children}</main>
      </body>
    </html>
  );
}
