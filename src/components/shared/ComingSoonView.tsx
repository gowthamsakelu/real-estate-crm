'use client';

import React from 'react';
import Link from 'next/link';
import { navItem } from '@/lib/nav';
import { Icon } from '@/lib/icons';
import { useShell } from '@/components/shared/AppShell';

export function ComingSoonView({ pageKey }: { pageKey: string }) {
  const item = navItem(pageKey) || { label: 'This page', icon: 'building' };

  // On phones the page title is in the top bar.
  const Heading = useShell().layout === 'mobile' ? 'h2' : 'h1';

  return (
    <section className="state-page">
      <div className="state-box">
        <div className="state-box-ico">
          <Icon name={item.icon} size={20} />
        </div>
        <Heading>{item.label} is not available yet</Heading>
        <p>There is nothing to set up here for now. Leads, deals and every other page work without it.</p>
        <Link href="/dashboard" className="btn-secondary-desktop">
          Go to Dashboard
        </Link>
      </div>
    </section>
  );
}
