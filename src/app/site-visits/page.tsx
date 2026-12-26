'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useShell } from '@/components/shared/AppShell';
import { SplitPage } from '@/components/shared/SplitPage';
import { DetailCard, DetailGrid, EditButton, OverviewCard, Pill, PillGroup, RecordList } from '@/components/shared/PageUi';
import { WizardModal, type WizardStep } from '@/components/shared/WizardModal';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Modal } from '@/components/shared/Modal';
import { callPhone, openWhatsApp } from '@/lib/contact';
import { isoDate, shortDate, shortDateTime, to12h, to24h } from '@/lib/format';
import { initials, money, plural } from '@/lib/lead-store';
import { saveDeal } from '@/lib/deal-store';
import {
  INTEREST_PILL,
  patchVisit,
  readVisits,
  removeVisit,
  saveVisit,
  VISIT_STATUS_PILL,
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
      { key: 'visitDate', type: 'date', label: 'Visit date', half: true },
      { key: 'visitTime', type: 'time', label: 'Visit time', half: true },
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
  visitDate: isoDate(new Date()),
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

const docRows = (docs: SiteVisitItem['docs']) =>
  docs.map((d) => ({ id: d.label, icon: 'note', title: d.label, sub: d.meta, right: <Pill kind={d.status === 'Pending' ? 'warm' : 'active'} label={d.status} /> }));

function SiteVisitsContent() {
  const router = useRouter();
  const { showToast } = useShell();
  const searchParams = useSearchParams();
  const [visits, setVisits] = useState<SiteVisitItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [wizard, setWizard] = useState<{ open: boolean; mode: 'add' | 'edit'; record: SiteVisitItem | null; preset?: Partial<typeof BLANK_FORM> }>({ open: false, mode: 'add', record: null });
  const [rescheduleTarget, setRescheduleTarget] = useState<{ visit: SiteVisitItem; date: string; time: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SiteVisitItem | null>(null);

  const reload = useCallback(() => {
    setVisits(readVisits());
    setLoading(false);
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  // "Schedule site visit" on a property or project opens this form with the place filled in.
  const scheduleFor = searchParams.get('schedule');
  const scheduleLocation = searchParams.get('location');
  // "Schedule Visit" on the calendar opens it on the selected day.
  const scheduleOn = searchParams.get('date');
  useEffect(() => {
    if (!scheduleFor && !scheduleOn) return;
    const preset: Partial<typeof BLANK_FORM> = scheduleFor ? { projectOrUnit: scheduleFor, location: scheduleLocation || '' } : { visitDate: scheduleOn! };
    setWizard({ open: true, mode: 'add', record: null, preset });
    router.replace('/site-visits', { scroll: false });
  }, [scheduleFor, scheduleLocation, scheduleOn, router]);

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

  const saveReschedule = () => {
    if (!rescheduleTarget) return;
    const { visit, date, time } = rescheduleTarget;
    patchVisit(
      visit.id,
      { visitDate: date, visitTime: time, status: 'Scheduled' },
      { dateTime: nowStamp(), title: 'Visit Rescheduled', desc: `Rescheduled to ${shortDate(date)} at ${time}.`, by: visit.assignedAgent }
    );
    setRescheduleTarget(null);
    reload();
    showToast('Site visit rescheduled.');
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

  return (
    <>
      <SplitPage<SiteVisitItem>
        pageKey="site-visits"
        listTitle="Site Visits"
        pluralLabel="Site Visits"
        singularLabel="Site Visit"
        loading={loading}
        addLabel="Schedule Visit"
        searchPlaceholder="Search buyer, project, agent..."
        subtitle={(items) => `${plural(items.length, 'visit')}, ${items.filter((i) => i.status === 'Confirmed' || i.status === 'Scheduled').length} upcoming`}
        items={visits}
        onAdd={() => setWizard({ open: true, mode: 'add', record: null })}
        onCallRow={(v) => callPhone(v.buyerPhone)}
        onWhatsAppRow={(v) =>
          openWhatsApp(v.buyerPhone, `Hi ${v.buyerName}, confirming your site visit for ${v.projectOrUnit} on ${shortDate(v.visitDate)} at ${v.visitTime}.`)
        }
        tabs={[
          { key: 'all', label: 'All', test: () => true },
          { key: 'Scheduled', label: 'Scheduled', test: (i) => i.status === 'Scheduled' },
          { key: 'Confirmed', label: 'Confirmed', test: (i) => i.status === 'Confirmed' },
          { key: 'Completed', label: 'Completed', test: (i) => i.status === 'Completed' },
          { key: 'Cancelled', label: 'Cancelled', test: (i) => i.status === 'Cancelled' || i.status === 'No-show' },
        ]}
        filterAllLabel="All visits"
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
            <PillGroup>
              <Pill kind={VISIT_STATUS_PILL[i.status]} label={i.status} />
              {i.interestTag && <Pill kind={INTEREST_PILL[i.interestTag]} label={i.interestTag} />}
            </PillGroup>
          ),
          sub: i.projectOrUnit,
          meta: [shortDateTime(i.visitDate, i.visitTime), i.assignedAgent, i.pickupNeeded ? 'Pickup needed' : ''],
        })}
        renderDetail={(i) => ({
          head: {
            avatar: initials(i.buyerName),
            title: i.buyerName,
            pill: (
              <PillGroup>
                <Pill kind={VISIT_STATUS_PILL[i.status]} label={i.status} />
                {i.interestTag && <Pill kind={INTEREST_PILL[i.interestTag]} label={i.interestTag} />}
              </PillGroup>
            ),
            subtitle: i.projectOrUnit,
            chips: [
              { icon: 'calendar', text: shortDateTime(i.visitDate, i.visitTime) },
              { icon: 'user', text: i.assignedAgent },
              ...(i.pickupNeeded ? [{ icon: 'car', text: 'Pickup needed' }] : []),
            ],
          },
          tabs: [
            { key: 'overview', label: 'Overview' },
            { key: 'shown', label: `Properties Shown (${i.propertiesShown.length})` },
            { key: 'feedback-followup', label: 'Feedback & Follow-up' },
            { key: 'activity-files', label: 'Files & Activity' },
          ],
          body: (tab) => {
            if (tab === 'shown') {
              const brochures = i.docs.filter((d) => d.label.toLowerCase().includes('brochure'));
              return (
                <>
                  <DetailCard icon="building" title="Properties shown">
                    <RecordList
                      empty="No properties recorded for this visit yet."
                      rows={i.propertiesShown.map((p) => ({
                        id: p.id,
                        title: p.name,
                        sub: p.unit,
                        right: <Pill kind={p.reaction === 'Liked' ? 'active' : p.reaction === 'Maybe' ? 'warm' : 'draft'} label={p.reaction} />,
                      }))}
                    />
                  </DetailCard>
                  <DetailCard icon="note" title="Brochures">
                    <RecordList empty="No brochure shared yet." rows={docRows(brochures)} />
                  </DetailCard>
                </>
              );
            }

            if (tab === 'feedback-followup') {
              return (
                <>
                  <DetailCard
                    icon="message"
                    title="Feedback"
                    right={i.interestTag ? <Pill kind={INTEREST_PILL[i.interestTag]} label={i.interestTag} /> : undefined}
                  >
                    <DetailGrid
                      pairs={[
                        ['Interest', i.interestTag || 'No feedback yet'],
                        ['Rating', i.rating ? `${i.rating} / 5` : '—'],
                        ['What They Liked', i.likedPoints || '—'],
                        ['Objections', i.objections || 'None recorded'],
                      ]}
                    />
                  </DetailCard>
                  <OverviewCard text={i.agentRemarks} title="Agent remarks" />
                  <DetailCard icon="clock" title="Follow-up">
                    <DetailGrid
                      pairs={[
                        ['Next Action', i.nextAction],
                        ['Follow-up Date', shortDate(i.nextFollowUpDate)],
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
                  <DetailCard icon="note" title="Files">
                    <RecordList empty="No visit photos or signed forms yet." rows={docRows(visitFiles)} />
                  </DetailCard>
                  <DetailCard icon="clock" title="Activity">
                    <RecordList
                      empty="No activity recorded yet."
                      rows={i.history.map((h) => ({ id: h.id, title: h.title, sub: `${h.dateTime}, by ${h.by}`, note: h.desc }))}
                    />
                  </DetailCard>
                </>
              );
            }

            return (
              <>
                <DetailCard
                  icon="pin"
                  title="Visit"
                  right={<EditButton what="site visit" onClick={() => setWizard({ open: true, mode: 'edit', record: i })} />}
                >
                  <DetailGrid
                    pairs={[
                      ['Property / Unit', i.projectOrUnit],
                      ['Buyer Phone', i.buyerPhone],
                      ['Buyer Email', i.buyerEmail],
                      ['Assigned Agent', i.assignedAgent],
                      ['Channel Partner', i.channelPartner],
                      ['Lead Source', i.leadSource],
                      ['Number of Visitors', i.visitorsCount],
                      ['Location', i.location],
                    ]}
                  />
                </DetailCard>
                <DetailCard icon="building" title="Requirements">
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
                  <DetailCard icon="car" title="Pickup">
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
                onClick: () => callPhone(i.buyerPhone),
              },
              {
                label: 'WhatsApp',
                icon: 'whatsapp',
                tone: 'msg',
                disabled: !i.buyerPhone,
                onClick: () => openWhatsApp(i.buyerPhone, `Hi ${i.buyerName}, regarding your site visit for ${i.projectOrUnit}.`),
              },
              { label: 'Edit', icon: 'edit', tone: 'fwd', onClick: () => setWizard({ open: true, mode: 'edit', record: i }) },
            ],
          },
        })}
        rowMenu={(i) =>
          [
            { key: 'Confirmed', label: 'Confirm Visit', icon: 'checkCircle' },
            { key: 'reschedule', label: 'Reschedule Visit', icon: 'calendar' },
            { key: 'Completed', label: 'Mark Completed', icon: 'check' },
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
        initialValues={wizard.record ? toFormValues(wizard.record) : { ...BLANK_FORM, ...wizard.preset }}
        preview={(v) => ({
          title: v.buyerName.trim() || 'Unnamed buyer',
          lines: [v.projectOrUnit, shortDateTime(v.visitDate, v.visitTime), v.status],
        })}
        onSave={handleSaveWizard}
        onClose={() => setWizard({ open: false, mode: 'add', record: null })}
      />

      <Modal
        open={!!rescheduleTarget}
        title="Reschedule site visit"
        width={440}
        onClose={() => setRescheduleTarget(null)}
        footer={
          <>
            <button type="button" className="btn-secondary-desktop" onClick={() => setRescheduleTarget(null)}>
              Cancel
            </button>
            <button type="button" className="btn-primary-desktop" disabled={!rescheduleTarget?.date || !rescheduleTarget?.time} onClick={saveReschedule}>
              Save new time
            </button>
          </>
        }
      >
        {rescheduleTarget && (
          <>
            <p className="modal-lead">
              {rescheduleTarget.visit.buyerName}, {rescheduleTarget.visit.projectOrUnit}
            </p>
            <div className="wiz-row">
              <div className="fu-field">
                <label htmlFor="rs-date">New date</label>
                <div className="bld-input">
                  <input id="rs-date" type="date" value={rescheduleTarget.date} onChange={(e) => setRescheduleTarget({ ...rescheduleTarget, date: e.target.value })} />
                </div>
              </div>
              <div className="fu-field">
                <label htmlFor="rs-time">New time</label>
                <div className="bld-input">
                  <input
                    id="rs-time"
                    type="time"
                    value={to24h(rescheduleTarget.time)}
                    onChange={(e) => setRescheduleTarget({ ...rescheduleTarget, time: to12h(e.target.value) })}
                  />
                </div>
              </div>
            </div>
          </>
        )}
      </Modal>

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
