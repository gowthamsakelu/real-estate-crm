'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useShell } from '@/components/shared/AppShell';
import { SplitPage } from '@/components/shared/SplitPage';
import { DetailCard, DetailGrid, EditButton, HighlightsCard, OverviewCard, Pill, RecordList, StatRow } from '@/components/shared/PageUi';
import { WizardModal, type WizardStep } from '@/components/shared/WizardModal';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { callPhone, openWhatsApp } from '@/lib/contact';
import { shortDate } from '@/lib/format';
import { initials, money, moneyShort, plural } from '@/lib/lead-store';
import { DEAL_STAGE_MAP, DEAL_STAGES, patchDeal, readDeals, removeDeal, saveDeal, type DealActivity, type DealItem, type DealStage } from '@/lib/deal-store';

const WIZARD_STEPS: WizardStep[] = [
  {
    label: 'Buyer & Unit',
    title: 'Buyer, Source & Property Unit',
    sub: 'Client contact details, deal source, and selected project/tower/flat.',
    fields: [
      { key: 'title', type: 'text', label: 'Deal title', placeholder: 'e.g. Bandra West 3 BHK Acquisition', max: 120 },
      { key: 'clientName', type: 'text', label: 'Buyer name', placeholder: 'e.g. Siddharth Kapoor', max: 100, half: true },
      { key: 'clientPhone', type: 'tel', label: 'Buyer phone', placeholder: '+91 98201 44512', max: 30, half: true },
      { key: 'clientEmail', type: 'email', label: 'Buyer email', placeholder: 'name@example.com', max: 140, half: true },
      { key: 'source', type: 'select', label: 'Lead source', options: ['99acres', 'MagicBricks', 'Website', 'Walk-in', 'Referral', 'Channel Partner'], half: true },
      { key: 'projectName', type: 'text', label: 'Project name', placeholder: 'e.g. Bayview Residences', max: 100, half: true },
      { key: 'tower', type: 'text', label: 'Tower / Wing', placeholder: 'e.g. Tower A', max: 60, half: true },
      { key: 'unitNumber', type: 'text', label: 'Flat / Unit no.', placeholder: 'e.g. Flat 1402', max: 60, half: true },
      { key: 'location', type: 'text', label: 'Location', placeholder: 'e.g. Bandra West, Mumbai', max: 120, half: true },
    ],
  },
  {
    label: 'Financials',
    title: 'Deal Financials & Stage',
    sub: 'Deal value, booking amount, received dues, closing date, and next follow-up.',
    fields: [
      { key: 'stage', type: 'chips', label: 'Deal stage', options: DEAL_STAGES.map((s) => ({ value: s.key, label: s.label })) },
      { key: 'dealValue', type: 'number', label: 'Deal value (₹)', placeholder: 'e.g. 46500000', max: 12, half: true },
      { key: 'bookingAmount', type: 'number', label: 'Booking amount (₹)', placeholder: 'e.g. 1000000', max: 12, half: true },
      { key: 'receivedAmount', type: 'number', label: 'Received amount (₹)', placeholder: 'e.g. 1000000', max: 12, half: true },
      { key: 'commissionAmount', type: 'number', label: 'Commission (₹)', placeholder: 'e.g. 930000', max: 12, half: true },
      { key: 'expectedCloseDate', type: 'date', label: 'Expected closing date', placeholder: 'YYYY-MM-DD', max: 20, half: true },
      { key: 'nextFollowUp', type: 'text', label: 'Next follow-up', placeholder: 'e.g. 28 Dec, 11:00 AM', max: 80, half: true },
      { key: 'advisorName', type: 'text', label: 'Sales advisor', placeholder: 'e.g. Aarav Kulkarni', max: 80, half: true },
      { key: 'paymentMode', type: 'text', label: 'Payment mode', placeholder: 'e.g. RTGS + HDFC Home Loan', max: 100, half: true },
      { key: 'notes', type: 'textarea', label: 'Deal notes', placeholder: 'Negotiation terms, loan bank status, legal remarks...', rows: 3, max: 1000 },
    ],
  },
];

const BLANK_FORM = {
  title: '',
  clientName: '',
  clientPhone: '',
  clientEmail: '',
  source: 'Website',
  nextFollowUp: '',
  buyerBudget: '',
  buyerRequirements: '',
  coApplicants: [] as string[],
  projectName: '',
  tower: '',
  unitNumber: '',
  unitAvailability: 'Reserved' as DealItem['unitAvailability'],
  location: '',
  propertyType: 'Apartment',
  advisorName: 'Aarav Kulkarni',
  stage: 'negotiation' as DealStage,
  dealValue: '',
  bookingAmount: '',
  receivedAmount: '',
  commissionAmount: '',
  expectedCloseDate: '',
  paymentMode: '',
  notes: '',
};

function toFormValues(d: DealItem) {
  return {
    title: d.title,
    clientName: d.clientName,
    clientPhone: d.clientPhone,
    clientEmail: d.clientEmail,
    source: d.source || 'Website',
    nextFollowUp: d.nextFollowUp || '',
    buyerBudget: d.buyerBudget || '',
    buyerRequirements: d.buyerRequirements || '',
    coApplicants: [...(d.coApplicants || [])],
    projectName: d.projectName || '',
    tower: d.tower || '',
    unitNumber: d.unitNumber || '',
    unitAvailability: d.unitAvailability || 'Reserved',
    location: d.location,
    propertyType: d.propertyType,
    advisorName: d.advisorName,
    stage: d.stage,
    dealValue: String(d.dealValue || ''),
    bookingAmount: String(d.bookingAmount || ''),
    receivedAmount: String(d.receivedAmount || ''),
    commissionAmount: String(d.commissionAmount || ''),
    expectedCloseDate: d.expectedCloseDate || '',
    paymentMode: d.paymentMode || '',
    notes: d.notes || '',
  };
}

const ACTIVITY_ICON: Record<DealActivity['kind'], string> = { Call: 'phone', Meeting: 'users', 'Site Visit': 'pin', Task: 'checkCircle', Note: 'note' };

function DealsContent() {
  const { showToast } = useShell();
  const [deals, setDeals] = useState<DealItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [wizard, setWizard] = useState<{ open: boolean; mode: 'add' | 'edit'; record: DealItem | null }>({ open: false, mode: 'add', record: null });
  const [deleteTarget, setDeleteTarget] = useState<DealItem | null>(null);

  const reload = useCallback(() => {
    setDeals(readDeals());
    setLoading(false);
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const handleSave = (v: typeof BLANK_FORM, mode: 'add' | 'edit') => {
    const project = v.projectName.trim();
    const unit = v.unitNumber.trim();
    saveDeal(
      {
        title: v.title.trim(),
        clientName: v.clientName.trim(),
        clientPhone: v.clientPhone.trim(),
        clientEmail: v.clientEmail.trim(),
        source: v.source || 'Website',
        nextFollowUp: v.nextFollowUp.trim() || 'TBD',
        buyerBudget: v.buyerBudget.trim() || moneyShort(Number(v.dealValue) || 0),
        buyerRequirements: v.buyerRequirements.trim() || v.notes.trim(),
        coApplicants: v.coApplicants || [],
        projectName: project || v.title.trim(),
        tower: v.tower.trim() || 'Tower A',
        unitNumber: unit || 'TBD',
        unitAvailability: v.unitAvailability || 'Reserved',
        propertyTitle: [project, unit].filter(Boolean).join(' · ') || v.title.trim(),
        location: v.location.trim(),
        propertyType: v.propertyType || 'Apartment',
        advisorName: v.advisorName.trim() || 'Unassigned',
        stage: v.stage || 'negotiation',
        dealValue: Number(v.dealValue) || 0,
        bookingAmount: Number(v.bookingAmount) || 0,
        receivedAmount: Number(v.receivedAmount) || 0,
        commissionAmount: Number(v.commissionAmount) || 0,
        expectedCloseDate: v.expectedCloseDate.trim(),
        paymentMode: v.paymentMode.trim(),
        notes: v.notes.trim(),
      },
      { mode, id: wizard.record?.id }
    );
    reload();
    setWizard({ open: false, mode: 'add', record: null });
    showToast(mode === 'edit' ? 'Deal updated.' : 'Deal created.');
  };

  const setStage = (deal: DealItem, stage: DealStage) => {
    patchDeal(deal.id, { stage });
    reload();
    showToast(`Deal moved to ${DEAL_STAGE_MAP[stage]?.label || stage}.`);
  };

  return (
    <>
      <SplitPage<DealItem>
        pageKey="deals"
        listTitle="Deals"
        pluralLabel="Deals"
        singularLabel="Deal"
        loading={loading}
        addLabel="Add Deal"
        searchPlaceholder="Search deal, client, property..."
        subtitle={(items) => `${plural(items.length, 'deal')}, ${moneyShort(items.reduce((s, d) => s + d.dealValue, 0))} total`}
        items={deals}
        onAdd={() => setWizard({ open: true, mode: 'add', record: null })}
        tabs={[
          { key: 'all', label: 'All', test: () => true },
          { key: 'negotiation', label: 'Negotiation', test: (i) => i.stage === 'negotiation' },
          { key: 'token_paid', label: 'Token Paid', test: (i) => i.stage === 'token_paid' },
          { key: 'agreement', label: 'Agreement', test: (i) => i.stage === 'agreement' || i.stage === 'loan_processing' },
          { key: 'closed_won', label: 'Closed Won', test: (i) => i.stage === 'closed_won' || i.stage === 'registered' },
          { key: 'lost', label: 'Lost', test: (i) => i.stage === 'lost' },
        ]}
        filterAllLabel="All types"
        filterOptions={[
          { value: 'Apartment', label: 'Apartment' },
          { value: 'Villa', label: 'Villa' },
          { value: 'Commercial', label: 'Commercial' },
          { value: 'Plot', label: 'Plot' },
        ]}
        filterTest={(i, val) => i.propertyType === val}
        searchText={(i) => `${i.id} ${i.title} ${i.clientName} ${i.propertyTitle} ${i.location} ${i.advisorName}`}
        renderRow={(i) => {
          const st = DEAL_STAGE_MAP[i.stage] || DEAL_STAGE_MAP.negotiation;
          return {
            tile: initials(i.clientName),
            name: i.title,
            pill: <Pill kind={st.pill} label={st.label} />,
            sub: [i.clientName, i.location].filter(Boolean).join(', '),
            meta: [moneyShort(i.dealValue), `${moneyShort(i.receivedAmount)} received`],
          };
        }}
        renderDetail={(i) => {
          const st = DEAL_STAGE_MAP[i.stage] || DEAL_STAGE_MAP.negotiation;
          const balance = Math.max(0, i.dealValue - i.receivedAmount);
          const activities = i.activities || [];
          const quotes = i.quotes || [];
          // The papers every deal needs. Nothing is marked as received until it has been.
          const documents =
            i.documents ||
            (['KYC', 'Booking Form', 'Agreement', 'Registration Papers'] as const).map((category) => ({
              id: category,
              name: category,
              category,
              status: 'Pending' as const,
              meta: 'Not received yet',
            }));
          const receipts = i.milestones.filter((m) => m.status === 'Paid');

          return {
            head: {
              avatar: initials(i.clientName),
              title: i.title,
              pill: <Pill kind={st.pill} label={st.label} />,
              subtitle: [i.clientName, i.projectName, i.unitNumber].filter(Boolean).join(', '),
              chips: [
                { icon: 'pin', text: i.location },
                { icon: 'rupee', text: moneyShort(i.dealValue) },
                { icon: 'user', text: i.advisorName },
              ],
            },
            tabs: [
              { key: 'overview', label: 'Overview' },
              { key: 'activities', label: `Activities (${activities.length})` },
              { key: 'quotation-payments', label: 'Quotes & Payments' },
              { key: 'documents', label: `Documents (${documents.length})` },
            ],
            body: (tab) => {
              if (tab === 'activities') {
                return (
                  <DetailCard icon="clock" title="Activity">
                    <RecordList
                      empty="No calls, meetings or notes recorded for this deal yet."
                      rows={activities.map((a) => ({
                        id: a.id,
                        icon: ACTIVITY_ICON[a.kind],
                        title: a.title,
                        sub: `${a.kind} by ${a.by}, ${a.dateTime}`,
                        note: a.summary,
                      }))}
                    />
                  </DetailCard>
                );
              }
              if (tab === 'quotation-payments') {
                return (
                  <>
                    <StatRow
                      cards={[
                        { label: 'Booking amount', value: moneyShort(i.bookingAmount || i.receivedAmount) },
                        { label: 'Paid', value: moneyShort(i.receivedAmount) },
                        { label: 'Balance due', value: moneyShort(balance) },
                        { label: 'Receipts', value: String(receipts.length) },
                      ]}
                    />
                    <DetailCard icon="note" title="Quotes">
                      <RecordList
                        empty="No quotes recorded for this deal yet."
                        rows={quotes.map((q) => ({
                          id: q.id,
                          title: q.label,
                          sub: `Quoted ${moneyShort(q.quotedPrice)}, ${q.discount ? `${moneyShort(q.discount)} discount` : 'no discount'}`,
                          value: moneyShort(q.finalOffer),
                          right: <Pill kind={q.approvalStatus === 'Approved' ? 'active' : q.approvalStatus === 'Pending Approval' ? 'warm' : 'draft'} label={q.approvalStatus} />,
                        }))}
                      />
                    </DetailCard>
                    <DetailCard icon="rupee" title="Payment schedule">
                      <RecordList
                        empty="No payment milestones added yet."
                        rows={i.milestones.map((m, idx) => ({
                          id: `${idx}-${m.label}`,
                          title: m.label,
                          sub: m.status === 'Paid' ? (m.receiptNo ? `Receipt ${m.receiptNo}` : 'Paid') : m.dueDate ? `Due ${m.dueDate}` : 'No due date set',
                          value: moneyShort(m.amount),
                          right: <Pill kind={m.status === 'Paid' ? 'active' : 'warm'} label={m.status} />,
                        }))}
                      />
                    </DetailCard>
                  </>
                );
              }
              if (tab === 'documents') {
                return (
                  <DetailCard icon="note" title="Documents">
                    <RecordList
                      empty="No documents recorded for this deal yet."
                      rows={documents.map((doc) => ({
                        id: doc.id,
                        icon: 'note',
                        title: doc.name,
                        sub: doc.name === doc.category ? doc.meta : `${doc.category}, ${doc.meta}`,
                        right: <Pill kind={doc.status === 'Pending' ? 'warm' : 'active'} label={doc.status} />,
                      }))}
                    />
                  </DetailCard>
                );
              }
              return (
                <>
                  <StatRow
                    cards={[
                      { label: 'Deal value', value: moneyShort(i.dealValue) },
                      { label: 'Received', value: moneyShort(i.receivedAmount) },
                      { label: 'Balance due', value: moneyShort(balance) },
                      { label: 'Commission', value: moneyShort(i.commissionAmount) },
                    ]}
                  />
                  <DetailCard
                    icon="briefcase"
                    title="Deal"
                    right={<EditButton what="deal" onClick={() => setWizard({ open: true, mode: 'edit', record: i })} />}
                  >
                    <DetailGrid
                      pairs={[
                        ['Stage', st.label],
                        ['Source', i.source || '—'],
                        i.closedOn ? ['Closed on', shortDate(i.closedOn)] : ['Expected closing', i.expectedCloseDate ? shortDate(i.expectedCloseDate) : '—'],
                        ['Next Follow-up', i.nextFollowUp || '—'],
                        ['Sales Advisor', i.advisorName],
                      ]}
                    />
                  </DetailCard>
                  <DetailCard icon="user" title="Buyer">
                    <DetailGrid
                      pairs={[
                        ['Buyer Name', i.clientName],
                        ['Contact Number', i.clientPhone],
                        ['Email ID', i.clientEmail],
                        ['Budget', i.buyerBudget || moneyShort(i.dealValue)],
                      ]}
                    />
                  </DetailCard>
                  <DetailCard
                    icon="building"
                    title="Unit"
                    right={<Pill kind={i.unitAvailability === 'Sold' ? 'converted' : 'active'} label={i.unitAvailability} />}
                  >
                    <DetailGrid
                      pairs={[
                        ['Project', i.projectName || i.propertyTitle],
                        ['Tower / Wing', i.tower || '—'],
                        ['Flat / Unit', i.unitNumber || '—'],
                        ['Property Type', i.propertyType],
                        ['Location', i.location],
                        ['Unit Price', money(i.dealValue)],
                        ['Payment Mode', i.paymentMode || '—'],
                      ]}
                    />
                  </DetailCard>
                  <OverviewCard text={i.buyerRequirements || i.notes} title="Requirements and notes" />
                  <HighlightsCard items={i.coApplicants} title="Co-applicants" icon="users" />
                </>
              );
            },
            foot: {
              primary: i.stage === 'closed_won' ? undefined : { label: 'Mark Closed Won', icon: 'checkCircle', onClick: () => setStage(i, 'closed_won') },
              quick: [
                {
                  label: 'Call',
                  icon: 'phone',
                  tone: 'call',
                  disabled: !i.clientPhone,
                  onClick: () => callPhone(i.clientPhone),
                },
                {
                  label: 'WhatsApp',
                  icon: 'whatsapp',
                  tone: 'msg',
                  disabled: !i.clientPhone,
                  onClick: () => openWhatsApp(i.clientPhone, `Hi ${i.clientName}, update regarding ${i.title}.`),
                },
                { label: 'Edit', icon: 'edit', tone: 'fwd', onClick: () => setWizard({ open: true, mode: 'edit', record: i }) },
              ],
            },
          };
        }}
        rowMenu={(i) =>
          [
            { key: 'token_paid', label: 'Mark Token Paid', icon: 'rupee' },
            { key: 'agreement', label: 'Move to Agreement', icon: 'note' },
            { key: 'closed_won', label: 'Mark Closed Won', icon: 'checkCircle' },
            { key: 'edit', label: 'Edit Deal', icon: 'edit' },
            { key: 'delete', label: 'Delete Deal', icon: 'trash', danger: true },
          ].filter((m) => m.key !== i.stage)
        }
        onRowMenu={(key, item) => {
          if (key === 'token_paid' || key === 'agreement' || key === 'closed_won') return setStage(item, key);
          if (key === 'edit') return setWizard({ open: true, mode: 'edit', record: item });
          if (key === 'delete') return setDeleteTarget(item);
        }}
      />

      <WizardModal
        key={`${wizard.mode}-${wizard.record?.id || 'new'}-${wizard.open}`}
        open={wizard.open}
        mode={wizard.mode}
        noun="deal"
        requiredKey="title"
        required={['title', 'clientName']}
        steps={WIZARD_STEPS}
        initialValues={wizard.record ? toFormValues(wizard.record) : BLANK_FORM}
        preview={(v) => ({
          title: v.title.trim() || 'Untitled deal',
          lines: [v.clientName, v.projectName || v.location, v.dealValue ? moneyShort(Number(v.dealValue)) : '', DEAL_STAGE_MAP[v.stage]?.label || 'Negotiation'],
        })}
        onSave={handleSave}
        onClose={() => setWizard({ open: false, mode: 'add', record: null })}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title={`Delete ${deleteTarget?.title || 'this deal'}?`}
        text="This removes the deal from your Real Estate CRM."
        confirm="Delete"
        danger
        onConfirm={() => {
          if (!deleteTarget) return;
          removeDeal(deleteTarget.id);
          setDeleteTarget(null);
          reload();
          showToast('Deal deleted.');
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}

export default function DealsPage() {
  return (
    <Suspense fallback={null}>
      <DealsContent />
    </Suspense>
  );
}
