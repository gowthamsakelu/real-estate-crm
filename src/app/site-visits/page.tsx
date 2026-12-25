'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useShell } from '@/components/shared/AppShell';
import { SplitPage } from '@/components/shared/SplitPage';
import { DetailCard, DetailGrid, OverviewCard, Pill, StatRow } from '@/components/shared/PageUi';
import { WizardModal, type WizardStep } from '@/components/shared/WizardModal';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Icon } from '@/lib/icons';
import { initials, money, plural } from '@/lib/lead-store';
import { saveDeal } from '@/lib/deal-store';
import {
  INTEREST_PILL,
  patchVisit,
  readVisits,
  removeVisit,
  saveVisit,
  VISIT_STATUS_PILL,
  type InterestTemp,
  type SiteVisitItem,
  type VisitStatus,
} from '@/lib/site-visit-store';

const WIZARD_STEPS: WizardStep[] = [
  {
    label: 'Buyer & Visit',
    title: 'Buyer & Visit Schedule',
    sub: 'Prospect details, project/unit, date, time, and assigned advisor.',
    fields: [
      { key: 'buyerName', type: 'text', label: 'Buyer name', placeholder: 'e.g. Siddharth Kapoor', max: 100 },
      { key: 'buyerPhone', type: 'tel', label: 'Buyer phone', placeholder: '+91 98201 44512', max: 30, half: true },
      { key: 'buyerEmail', type: 'email', label: 'Buyer email', placeholder: 'name@example.com', max: 140, half: true },
      { key: 'projectOrUnit', type: 'text', label: 'Project or unit', placeholder: 'e.g. Bayview Residences · Flat 1402', max: 120 },
      { key: 'location', type: 'text', label: 'Location', placeholder: 'e.g. Bandra West, Mumbai', max: 120, half: true },
      { key: 'assignedAgent', type: 'text', label: 'Assigned agent', placeholder: 'e.g. Aarav Kulkarni', max: 80, half: true },
      { key: 'visitDate', type: 'text', label: 'Visit date', placeholder: 'YYYY-MM-DD', max: 20, half: true },
      { key: 'visitTime', type: 'text', label: 'Visit time', placeholder: 'e.g. 11:00 AM', max: 20, half: true },
      {
        key: 'status',
        type: 'chips',
        label: 'Status',
        options: ['Scheduled', 'Confirmed', 'Completed', 'Cancelled', 'No-show'],
      },
    ],
  },
  {
    label: 'Requirements',
    title: 'Buyer Requirements & Pickup',
    sub: 'Budget, BHK, purpose, source, and pickup arrangement.',
    fields: [
      { key: 'budget', type: 'text', label: 'Budget', placeholder: 'e.g. ₹4.2Cr – ₹5.0Cr', max: 60, half: true },
      { key: 'bhk', type: 'text', label: 'BHK / Config', placeholder: 'e.g. 3 BHK', max: 40, half: true },
      { key: 'purpose', type: 'chips', label: 'Purpose', options: ['Own Use', 'Investment'] },
      { key: 'purchaseTimeline', type: 'select', label: 'Purchase timeline', options: ['Immediate', 'Within 1 month', '1 - 3 months', '3 - 6 months'], half: true },
      { key: 'leadSource', type: 'select', label: 'Lead source', options: ['99acres', 'MagicBricks', 'Website', 'Meta Ads', 'Referral', 'Walk-in'], half: true },
      { key: 'channelPartner', type: 'text', label: 'Channel partner', placeholder: 'e.g. Direct or Apex Realty', max: 80, half: true },
      { key: 'visitorsCount', type: 'number', label: 'Number of visitors', placeholder: '2', max: 3, half: true },
      { key: 'pickupAddress', type: 'text', label: 'Pickup address (leave blank if self-drive)', placeholder: 'e.g. 24, Juhu Tara Road, Mumbai', max: 160 },
    ],
  },
];

const BLANK_FORM = {
  buyerName: '',
  buyerPhone: '',
  buyerEmail: '',
  projectOrUnit: '',
  location: '',
  assignedAgent: 'Aarav Kulkarni',
  visitDate: new Date().toISOString().slice(0, 10),
  visitTime: '11:00 AM',
  status: 'Scheduled' as VisitStatus,
  budget: '',
  bhk: '3 BHK',
  purpose: 'Own Use' as 'Own Use' | 'Investment',
  purchaseTimeline: '1 - 3 months',
  leadSource: 'Website',
  channelPartner: 'Direct',
  visitorsCount: '2',
  pickupAddress: '',
};

function toFormValues(v: SiteVisitItem) {
  return {
    buyerName: v.buyerName,
    buyerPhone: v.buyerPhone,
    buyerEmail: v.buyerEmail,
    projectOrUnit: v.projectOrUnit,
    location: v.location,
    assignedAgent: v.assignedAgent,
    visitDate: v.visitDate,
    visitTime: v.visitTime,
    status: v.status,
    budget: v.budget,
    bhk: v.bhk,
    purpose: v.purpose,
    purchaseTimeline: v.purchaseTimeline,
    leadSource: v.leadSource,
    channelPartner: v.channelPartner,
    visitorsCount: String(v.visitorsCount || 1),
    pickupAddress: v.pickupNeeded ? v.pickupAddress : '',
  };
}

function SiteVisitsContent() {
  const router = useRouter();
  const { showToast } = useShell();
  const [visits, setVisits] = useState<SiteVisitItem[]>([]);
  const [wizard, setWizard] = useState<{ open: boolean; mode: 'add' | 'edit'; record: SiteVisitItem | null }>({ open: false, mode: 'add', record: null });
  const [rescheduleTarget, setRescheduleTarget] = useState<{ visit: SiteVisitItem; date: string; time: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SiteVisitItem | null>(null);

  const reload = useCallback(() => {
    setVisits(readVisits());
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const nowStamp = () =>
    `${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}, ${new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`;

  const updateStatus = (v: SiteVisitItem, status: VisitStatus) => {
    patchVisit(v.id, { status }, { dateTime: nowStamp(), title: `Marked ${status}`, desc: `Site visit status changed to ${status}.`, by: v.assignedAgent });
    reload();
    showToast(`Site visit marked ${status}.`);
  };

  const handleSaveWizard = (f: typeof BLANK_FORM, mode: 'add' | 'edit') => {
    const pickupAddr = f.pickupAddress.trim();
    saveVisit(
      {
        buyerName: f.buyerName.trim(),
        buyerPhone: f.buyerPhone.trim(),
        buyerEmail: f.buyerEmail.trim(),
        projectOrUnit: f.projectOrUnit.trim(),
        location: f.location.trim(),
        preferredLocation: f.location.trim(),
        assignedAgent: f.assignedAgent.trim() || 'Aarav Kulkarni',
        visitDate: f.visitDate.trim(),
        visitTime: f.visitTime.trim(),
        status: f.status,
        budget: f.budget.trim() || '—',
        bhk: f.bhk.trim(),
        purpose: f.purpose,
        purchaseTimeline: f.purchaseTimeline,
        leadSource: f.leadSource,
        channelPartner: f.channelPartner.trim() || 'Direct',
        visitorsCount: Number(f.visitorsCount) || 1,
        pickupNeeded: !!pickupAddr,
        pickupAddress: pickupAddr || 'Self-Drive (Direct at Site)',
      },
      { mode, id: wizard.record?.id }
    );
    reload();
    setWizard({ open: false, mode: 'add', record: null });
    showToast(mode === 'edit' ? 'Site visit updated.' : 'Site visit scheduled.');
  };

  const convertToDeal = (v: SiteVisitItem) => {
    const projectPart = v.projectOrUnit.split('·')[0]?.trim() || v.projectOrUnit;
    const unitPart = v.projectOrUnit.split('·')[1]?.trim() || v.bhk;
    const created = saveDeal({
      title: `${v.buyerName} — ${projectPart}`,
      clientName: v.buyerName,
      clientPhone: v.buyerPhone,
      clientEmail: v.buyerEmail,
      source: v.leadSource || 'Site Visit',
      nextFollowUp: v.nextFollowUpDate || 'Tomorrow',
      buyerBudget: v.budget,
      buyerRequirements: `${v.bhk} · ${v.purpose} · ${v.preferredLocation || v.location}`,
      coApplicants: [],
      projectName: projectPart,
      tower: 'Tower A',
      unitNumber: unitPart,
      unitAvailability: 'Reserved',
      propertyTitle: v.projectOrUnit,
      location: v.location || v.preferredLocation,
      propertyType: v.bhk.toLowerCase().includes('villa') ? 'Villa' : v.bhk.toLowerCase().includes('plot') ? 'Plot' : 'Apartment',
      stage: 'negotiation',
      dealValue: 0,
      bookingAmount: 0,
      receivedAmount: 0,
      commissionAmount: 0,
      advisorName: v.assignedAgent,
      expectedCloseDate: '',
      paymentMode: 'TBD',
      notes: v.agentRemarks || `Converted from site visit ${v.id}.`,
    });
    showToast(`Converted to Deal ${created.id}.`);
    router.push(`/deals?selected=${encodeURIComponent(created.id)}`);
  };

  const openWhatsApp = (phone: string, text: string) => {
    const digits = phone.replace(/\D+/g, '');
    if (!digits) return;
    window.open(`https://wa.me/${digits}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  };

  return (
    <>
      <SplitPage<SiteVisitItem>
        pageKey="site-visits"
        listTitle="All Site Visits"
        pluralLabel="Site Visits"
        addLabel="Schedule Visit"
        searchPlaceholder="Search buyer, project, agent..."
        subtitle={(items) => `${plural(items.length, 'visit')} · ${items.filter((i) => i.status === 'Confirmed' || i.status === 'Scheduled').length} upcoming`}
        items={visits}
        onAdd={() => setWizard({ open: true, mode: 'add', record: null })}
        onCallRow={(v) => {
          if (v.buyerPhone) window.location.href = `tel:${v.buyerPhone.replace(/\s+/g, '')}`;
        }}
        onWhatsAppRow={(v) =>
          openWhatsApp(v.buyerPhone, `Hi ${v.buyerName}, confirming your site visit for ${v.projectOrUnit} on ${v.visitDate} at ${v.visitTime}.`)
        }
        tabs={[
          { key: 'all', label: 'All', test: () => true },
          { key: 'Scheduled', label: 'Scheduled', test: (i) => i.status === 'Scheduled' },
          { key: 'Confirmed', label: 'Confirmed', test: (i) => i.status === 'Confirmed' },
          { key: 'Completed', label: 'Completed', test: (i) => i.status === 'Completed' },
          { key: 'Cancelled', label: 'Cancelled', test: (i) => i.status === 'Cancelled' || i.status === 'No-show' },
        ]}
        filterAllLabel="All Visits"
        filterOptions={[
          { value: 'pickup', label: 'Pickup Needed' },
          { value: 'Hot', label: 'Interest: Hot' },
          { value: 'Warm', label: 'Interest: Warm' },
          { value: 'Cold', label: 'Interest: Cold' },
        ]}
        filterTest={(i, val) => (val === 'pickup' ? i.pickupNeeded : i.interestTag === val)}
        searchText={(i) => `${i.id} ${i.buyerName} ${i.buyerPhone} ${i.projectOrUnit} ${i.location} ${i.assignedAgent}`}
        renderRow={(i) => ({
          tile: initials(i.buyerName),
          name: i.buyerName,
          pill: (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Pill kind={VISIT_STATUS_PILL[i.status]} label={i.status} />
              {i.interestTag && <Pill kind={INTEREST_PILL[i.interestTag]} label={i.interestTag} />}
            </span>
          ),
          sub: i.projectOrUnit,
          meta: `${i.visitDate} · ${i.visitTime} • ${i.assignedAgent}${i.pickupNeeded ? ' • 🚕 Pickup' : ''}`,
        })}
        renderDetail={(i) => ({
          head: {
            avatar: initials(i.buyerName),
            title: i.buyerName,
            pill: (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Pill kind={VISIT_STATUS_PILL[i.status]} label={i.status} />
                {i.interestTag && <Pill kind={INTEREST_PILL[i.interestTag]} label={i.interestTag} />}
              </span>
            ),
            subtitle: `${i.buyerPhone || 'No phone'} · ${i.projectOrUnit}`,
            chips: [
              { icon: 'calendar', text: `${i.visitDate} · ${i.visitTime}` },
              { icon: 'user', text: i.assignedAgent },
              ...(i.pickupNeeded ? [{ icon: 'pin', text: 'Pickup Requested' }] : []),
            ],
          },
          tabs: [
            { key: 'overview', label: 'Overview' },
            { key: 'shown', label: `Properties Shown (${i.propertiesShown.length})` },
            { key: 'feedback-followup', label: 'Feedback & Follow-up' },
            { key: 'activity-files', label: 'Activity & Files' },
          ],
          body: (tab) => {
            if (tab === 'shown') {
              const brochures = i.docs.filter((d) => d.label.toLowerCase().includes('brochure'));
              return (
                <>
                  <DetailCard icon="layers" title="Properties Shown">
                    {i.propertiesShown.length ? (
                      <div className="sp-group">
                        {i.propertiesShown.map((p) => (
                          <div key={p.id} className="sp-linkrow">
                            <span className="sp-tile sp-tile-sm">
                              <Icon name="building" size={18} />
                            </span>
                            <div className="sp-linkrow-text">
                              <b>{p.name}</b>
                              <small>{p.unit}</small>
                            </div>
                            <div className="sp-linkrow-right">
                              <Pill kind={p.reaction === 'Liked' ? 'active' : p.reaction === 'Maybe' ? 'warm' : 'hot'} label={p.reaction} />
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="sp-none">No properties shown recorded yet.</p>
                    )}
                  </DetailCard>
                  <DetailCard icon="note" title="Brochure Shared">
                    {brochures.length ? (
                      <div className="sp-group">
                        {brochures.map((b, idx) => (
                          <div key={idx} className="sp-linkrow">
                            <span className="sp-tile sp-tile-sm">
                              <Icon name="note" size={18} />
                            </span>
                            <div className="sp-linkrow-text">
                              <b>{b.label}</b>
                              <small>{b.meta}</small>
                            </div>
                            <div className="sp-linkrow-right">
                              <Pill kind={b.status === 'Pending' ? 'warm' : 'active'} label={b.status} />
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="sp-none">No brochure shared yet.</p>
                    )}
                  </DetailCard>
                </>
              );
            }

            if (tab === 'feedback-followup') {
              return (
                <>
                  <DetailCard
                    icon="sparkles"
                    title="Feedback"
                    right={i.interestTag ? <Pill kind={INTEREST_PILL[i.interestTag]} label={i.interestTag} /> : undefined}
                  >
                    <DetailGrid
                      pairs={[
                        ['Interest', i.interestTag || 'Pending Feedback'],
                        ['Rating', i.rating ? `${i.rating} / 5` : '—'],
                        ['What They Liked', i.likedPoints || '—'],
                        ['Objections', i.objections || 'None recorded'],
                      ]}
                    />
                  </DetailCard>
                  <OverviewCard text={i.agentRemarks} title="Agent Remarks" />
                  <DetailCard icon="clock" title="Follow-up">
                    <DetailGrid
                      pairs={[
                        ['Next Action', i.nextAction],
                        ['Follow-up Date', i.nextFollowUpDate],
                        ['Person Responsible', i.followUpOwner],
                      ]}
                    />
                  </DetailCard>
                </>
              );
            }

            if (tab === 'activity-files') {
              const visitFiles = i.docs.filter((d) => !d.label.toLowerCase().includes('brochure'));
              return (
                <>
                  <DetailCard icon="note" title="Visit Photo & Signed Visit Form">
                    {visitFiles.length ? (
                      <div className="sp-group">
                        {visitFiles.map((d, idx) => (
                          <div key={idx} className="sp-linkrow">
                            <span className="sp-tile sp-tile-sm">
                              <Icon name="note" size={18} />
                            </span>
                            <div className="sp-linkrow-text">
                              <b>{d.label}</b>
                              <small>{d.meta}</small>
                            </div>
                            <div className="sp-linkrow-right">
                              <Pill kind={d.status === 'Pending' ? 'warm' : 'active'} label={d.status} />
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="sp-none">No visit photos or signed forms uploaded yet.</p>
                    )}
                  </DetailCard>
                  <DetailCard icon="clock" title="Activity History">
                    <div className="sp-group">
                      {i.history.map((h) => (
                        <div key={h.id} className="sp-linkrow" style={{ alignItems: 'flex-start' }}>
                          <span className="sp-tile sp-tile-sm">
                            <Icon name="clock" size={18} />
                          </span>
                          <div className="sp-linkrow-text" style={{ whiteSpace: 'normal' }}>
                            <b>{h.title}</b>
                            <small>
                              {h.dateTime} · By {h.by}
                            </small>
                            <small style={{ color: '#334155', marginTop: 4, whiteSpace: 'normal' }}>{h.desc}</small>
                          </div>
                        </div>
                      ))}
                    </div>
                  </DetailCard>
                </>
              );
            }

            return (
              <>
                <DetailCard
                  icon="pin"
                  title="Visit Info"
                  right={
                    <button type="button" className="btn-edit-action" onClick={() => setWizard({ open: true, mode: 'edit', record: i })}>
                      <Icon name="edit" size={14} /> Edit
                    </button>
                  }
                >
                  <DetailGrid
                    pairs={[
                      ['Property / Unit', i.projectOrUnit],
                      ['Assigned Agent', i.assignedAgent],
                      ['Channel Partner', i.channelPartner],
                      ['Lead Source', i.leadSource],
                      ['Number of Visitors', `${i.visitorsCount} ${i.visitorsCount === 1 ? 'Visitor' : 'Visitors'}`],
                      ['Location', i.location],
                    ]}
                  />
                </DetailCard>
                <DetailCard icon="building" title="Buyer Requirements">
                  <DetailGrid
                    pairs={[
                      ['Budget', i.budget],
                      ['BHK / Configuration', i.bhk],
                      ['Preferred Location', i.preferredLocation || i.location],
                      ['Purpose', i.purpose],
                      ['Purchase Timeline', i.purchaseTimeline],
                    ]}
                  />
                </DetailCard>
                {i.pickupNeeded && (
                  <DetailCard icon="pin" title="Pickup & Drop" right={<Pill kind="active" label="Pickup Scheduled" />}>
                    <DetailGrid
                      pairs={[
                        ['Pickup Address', i.pickupAddress || '—'],
                        ['Pickup Time', i.pickupTime || '—'],
                        ['Driver', i.driverName || '—'],
                        ['Vehicle', i.vehicleInfo || '—'],
                        ['Travel Cost', i.travelCost ? money(i.travelCost) : '₹0'],
                      ]}
                    />
                  </DetailCard>
                )}
              </>
            );
          },
          foot: {
            primary: { label: 'Convert to Deal', icon: 'briefcase', onClick: () => convertToDeal(i) },
            quick: [
              {
                label: 'Call',
                icon: 'phone',
                tone: 'call',
                disabled: !i.buyerPhone,
                onClick: () => {
                  if (i.buyerPhone) window.location.href = `tel:${i.buyerPhone.replace(/\s+/g, '')}`;
                },
              },
              {
                label: 'WhatsApp',
                icon: 'whatsapp',
                tone: 'msg',
                disabled: !i.buyerPhone,
                onClick: () => openWhatsApp(i.buyerPhone, `Hi ${i.buyerName}, regarding your site visit for ${i.projectOrUnit}.`),
              },
              { label: 'Edit', icon: 'edit', tone: 'fwd', onClick: () => setWizard({ open: true, mode: 'edit', record: i }) },
              { label: 'More', icon: 'more', tone: 'more', onClick: () => {} },
            ],
          },
        })}
        rowMenu={(i) =>
          [
            { key: 'Confirmed', label: 'Confirm Visit', icon: 'checkCircle' },
            { key: 'reschedule', label: 'Reschedule Visit', icon: 'calendar' },
            { key: 'Completed', label: 'Mark Completed', icon: 'sparkles' },
            { key: 'Cancelled', label: 'Cancel Visit', icon: 'close' },
            { key: 'No-show', label: 'Mark No-show', icon: 'alertCircle' },
            { key: 'edit', label: 'Edit Visit', icon: 'edit' },
            { key: 'delete', label: 'Delete Visit', icon: 'trash', danger: true },
          ].filter((m) => m.key !== i.status)
        }
        onRowMenu={(key, item) => {
          if (key === 'reschedule') return setRescheduleTarget({ visit: item, date: item.visitDate, time: item.visitTime });
          if (key === 'Confirmed' || key === 'Completed' || key === 'Cancelled' || key === 'No-show') return updateStatus(item, key);
          if (key === 'edit') return setWizard({ open: true, mode: 'edit', record: item });
          if (key === 'delete') return setDeleteTarget(item);
        }}
      />

      <WizardModal
        key={`${wizard.mode}-${wizard.record?.id || 'new'}-${wizard.open}`}
        open={wizard.open}
        mode={wizard.mode}
        noun="site visit"
        requiredKey="buyerName"
        required={['buyerName', 'projectOrUnit']}
        steps={WIZARD_STEPS}
        initialValues={wizard.record ? toFormValues(wizard.record) : BLANK_FORM}
        preview={(v) => ({
          title: v.buyerName.trim() || 'Unnamed buyer',
          lines: [v.projectOrUnit, `${v.visitDate} · ${v.visitTime}`, v.status],
        })}
        onSave={handleSaveWizard}
        onClose={() => setWizard({ open: false, mode: 'add', record: null })}
      />

      {rescheduleTarget && (
        <div
          className="modal-overlay item-dialog-overlay sheet-overlay open"
          onClick={(e) => {
            if (e.target === e.currentTarget) setRescheduleTarget(null);
          }}
        >
          <div className="modal-card item-dialog" role="dialog" aria-modal="true" aria-label="Reschedule site visit">
            <div className="modal-header">
              <h3>Reschedule Site Visit</h3>
              <button type="button" className="sheet-close-btn" aria-label="Close" onClick={() => setRescheduleTarget(null)}>
                <Icon name="close" size={16} stroke={2.5} />
              </button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="fu-field">
                <label htmlFor="rs-date">New Visit Date</label>
                <div className="bld-input">
                  <input
                    id="rs-date"
                    type="date"
                    value={rescheduleTarget.date}
                    onChange={(e) => setRescheduleTarget({ ...rescheduleTarget, date: e.target.value })}
                  />
                </div>
              </div>
              <div className="fu-field">
                <label htmlFor="rs-time">New Visit Time</label>
                <div className="bld-input">
                  <input
                    id="rs-time"
                    type="text"
                    value={rescheduleTarget.time}
                    onChange={(e) => setRescheduleTarget({ ...rescheduleTarget, time: e.target.value })}
                  />
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn-secondary-desktop" onClick={() => setRescheduleTarget(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn-primary-desktop"
                onClick={() => {
                  const { visit, date, time } = rescheduleTarget;
                  patchVisit(
                    visit.id,
                    { visitDate: date, visitTime: time, status: 'Scheduled' },
                    { dateTime: nowStamp(), title: 'Visit Rescheduled', desc: `Rescheduled to ${date} at ${time}.`, by: visit.assignedAgent }
                  );
                  setRescheduleTarget(null);
                  reload();
                  showToast('Site visit rescheduled.');
                }}
              >
                Save Schedule
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title={`Delete site visit for ${deleteTarget?.buyerName || 'this buyer'}?`}
        text="This removes the site visit record from your CRM."
        confirm="Delete"
        danger
        onConfirm={() => {
          if (!deleteTarget) return;
          removeVisit(deleteTarget.id);
          setDeleteTarget(null);
          reload();
          showToast('Site visit deleted.');
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}

export default function SiteVisitsPage() {
  return (
    <Suspense fallback={null}>
      <SiteVisitsContent />
    </Suspense>
  );
}
