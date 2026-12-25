import type { Metadata } from 'next';
import './globals.css';
import { AppShell } from '@/components/shared/AppShell';

export const metadata: Metadata = {
  title: 'Estate Admin - Real Estate CRM',
  description: 'Manage and track real estate leads, site visits, properties, and deals on PC and mobile.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-layout="desktop" suppressHydrationWarning>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
