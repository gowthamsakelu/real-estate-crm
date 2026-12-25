'use client';

import React from 'react';
import { navItem } from '@/lib/nav';
import { Icon } from '@/lib/icons';

export function ComingSoonView({ pageKey }: { pageKey: string }) {
  const item = navItem(pageKey) || { label: 'Section', icon: 'building' };

  return (
    <section className="sp sp-frame">
      <div className="sp-body">
        <div className="sp-soon">
          <div className="state-box">
            <div className="sp-soon-icon">
              <Icon name={item.icon} size={26} />
            </div>
            <h4>{item.label} is coming soon</h4>
            <p>This module is not built yet. Leads and everything else in the CRM keep working.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
