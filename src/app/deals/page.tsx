'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useShell } from '@/components/shared/AppShell';
import { SplitPage } from '@/components/shared/SplitPage';
import { DetailCard, DetailGrid, HighlightsCard, OverviewCard, Pill, StatRow } from '@/components/shared/PageUi';
import { WizardModal, type WizardStep } from '@/components/shared/WizardModal';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Icon } from '@/lib/icons';
import { initials, money, moneyShort, plural } from '@/lib/lead-store';
import { DEAL_STAGE_MAP, DEAL_STAGES, patchDeal, readDeals, removeDeal, saveDeal, type DealItem, type DealStage } from '@/lib/deal-store';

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
      { key: 'expectedCloseDate', type: 'text', label: 'Expected closing date', placeholder: 'YYYY-MM-DD', max: 20, half: true },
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

function DealsContent() {
  const { showToast } = useShell();
  const [deals, setDeals] = useState<DealItem[]>([]);
  const [wizard, setWizard] = useState<{ open: boolean; mode: 'add' | 'edit'; record: DealItem | null }>({ open: false, mode: 'add', record: null });
  const [deleteTarget, setDeleteTarget] = useState<DealItem | null>(null);

  const reload = useCallback(() => {
    setDeals(readDeals());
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
        listTitle="All Deals"
        pluralLabel="Deals"
        addLabel="Add Deal"
        searchPlaceholder="Search deal, client, property..."
        subtitle={(items) => `${plural(items.length, 'deal')} · ${moneyShort(items.reduce((s, d) => s + d.dealValue, 0))}`}
        items={deals}
        onAdd={() => setWizard({ open: true, mode: 'add', record: null })}
        tabs={[
          { key: 'all', label: 'All', test: () => true },
          { key: 'negotiation', label: 'Negotiation', test: (i) => i.stage === 'negotiation' },
          { key: 'token_paid', label: 'Token Paid', test: (i) => i.stage === 'token_paid' },
          { key: 'agreement', label: 'Agreement', test: (i) => i.stage === 'agreement' || i.stage === 'loan_processing' },
          { key: 'closed_won', label: 'Closed Won', test: (i) => i.stage === 'closed_won' || i.stage === 'registered' },
        ]}
        filterAllLabel="All Types"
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
            sub: `${i.clientName} • ${i.location}`,
            meta: `${moneyShort(i.dealValue)} • Paid ${moneyShort(i.receivedAmount)}`,
          };
        }}
        renderDetail={(i) => {
          const st = DEAL_STAGE_MAP[i.stage] || DEAL_STAGE_MAP.negotiation;
          const balance = Math.max(0, i.dealValue - i.receivedAmount);
          const activities = i.activities || [
            { id: 'act-def', kind: 'Note' as const, title: 'Deal Created', dateTime: 'Recent', by: i.advisorName, summary: i.notes || 'Deal added to pipeline.' },
          ];
          const quotes = i.quotes || [
            { id: 'q-def', label: 'Current Offer', quotedPrice: i.dealValue, discount: 0, finalOffer: i.dealValue, approvalStatus: 'Approved' as const },
          ];
          const documents = i.documents || [
            { id: 'd-def-1', name: `${i.clientName} KYC`, category: 'KYC' as const, status: 'Verified' as const, meta: 'PAN & Aadhaar' },
            { id: 'd-def-2', name: 'Booking Form', category: 'Booking Form' as const, status: 'Uploaded' as const, meta: 'Signed' },
            { id: 'd-def-3', name: 'Agreement for Sale', category: 'Agreement' as const, status: 'Pending' as const, meta: 'In Progress' },
            { id: 'd-def-4', name: 'Registration Papers', category: 'Registration Papers' as const, status: 'Pending' as const, meta: 'Awaiting Execution' },
          ];
          const receipts = i.milestones.filter((m) => m.status === 'Paid');

          return {
            head: {
              avatar: initials(i.clientName),
              title: i.title,
              pill: <Pill kind={st.pill} label={st.label} />,
              subtitle: `${i.clientName} · ${i.projectName} (${i.unitNumber})`,
              chips: [
                { icon: 'pin', text: i.location },
                { icon: 'chart', text: moneyShort(i.dealValue) },
                { icon: 'user', text: i.advisorName },
              ],
            },
            tabs: [
              { key: 'overview', label: 'Overview' },
              { key: 'activities', label: `Activities (${activities.length})` },
              { key: 'quotation-payments', label: 'Quotation & Payments' },
              { key: 'documents', label: `Documents (${documents.length})` },
            ],
            body: (tab) => {
              if (tab === 'activities') {
                return (
                  <DetailCard icon="clock" title="Calls, Meetings, Site Visits, Tasks & Notes">
                    <div className="sp-group">
                      {activities.map((a) => (
                        <div key={a.id} className="sp-linkrow" style={{ alignItems: 'flex-start' }}>
                          <span className="sp-tile sp-tile-sm">
                            <Icon name={a.kind === 'Call' ? 'phone' : a.kind === 'Site Visit' ? 'pin' : a.kind === 'Meeting' ? 'users' : 'note'} size={18} />
                          </span>
                          <div className="sp-linkrow-text" style={{ whiteSpace: 'normal' }}>
                            <b>{a.title}</b>
                            <small>
                              {a.dateTime} · By {a.by}
                            </small>
                            <small style={{ color: '#334155', marginTop: 4, whiteSpace: 'normal' }}>{a.summary}</small>
                          </div>
                          <div className="sp-linkrow-right">
                            <Pill kind="scheduled" label={a.kind} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </DetailCard>
                );
              }
              if (tab === 'quotation-payments') {
                return (
                  <>
                    <StatRow
                      cards={[
                        { icon: 'chart', label: 'Booking Amount', value: moneyShort(i.bookingAmount || i.receivedAmount), tone: 'blue' },
                        { icon: 'checkCircle', label: 'Total Paid', value: moneyShort(i.receivedAmount), tone: 'green' },
                        { icon: 'clock', label: 'Total Dues', value: moneyShort(balance), tone: 'amber' },
                        { icon: 'note', label: 'Receipts', value: String(receipts.length), tone: 'purple' },
                      ]}
                    />
                    <DetailCard icon="chart" title="Quotation & Negotiation">
                      <div className="sp-group">
                        {quotes.map((q) => (
                          <div key={q.id} className="sp-linkrow" style={{ alignItems: 'flex-start' }}>
                            <span className="sp-tile sp-tile-sm">
                              <Icon name="chart" size={18} />
                            </span>
                            <div className="sp-linkrow-text">
                              <b>{q.label}</b>
                              <small>
                                Quoted: {moneyShort(q.quotedPrice)} · Discount: {q.discount ? moneyShort(q.discount) : '₹0'}
                              </small>
                            </div>
                            <div className="sp-linkrow-right">
                              <b>{moneyShort(q.finalOffer)}</b>
                              <Pill kind={q.approvalStatus === 'Approved' ? 'active' : q.approvalStatus === 'Pending Approval' ? 'warm' : 'draft'} label={q.approvalStatus} />
                            </div>
                          </div>
                        ))}
                      </div>
                    </DetailCard>
                    <DetailCard icon="chart" title="Payments, Installment Schedule & Receipts">
                      {i.milestones.length ? (
                        <div className="sp-group">
                          {i.milestones.map((m, idx) => (
                            <div key={idx} className="sp-linkrow">
                              <span className="sp-tile sp-tile-sm">
                                <Icon name={m.status === 'Paid' ? 'checkCircle' : 'clock'} size={18} />
                              </span>
                              <div className="sp-linkrow-text">
                                <b>{m.label}</b>
                                <small>
                                  {m.status === 'Paid' ? `Receipt: ${m.receiptNo || 'Issued'}` : `Due: ${m.dueDate || 'Scheduled'}`}
                                </small>
                              </div>
                              <div className="sp-linkrow-right">
                                <b>{moneyShort(m.amount)}</b>
                                <Pill kind={m.status === 'Paid' ? 'active' : 'warm'} label={m.status} />
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="sp-none">No payment milestones added yet.</p>
                      )}
                    </DetailCard>
                  </>
                );
              }
              if (tab === 'documents') {
                return (
                  <DetailCard icon="note" title="KYC, Booking Form, Agreement & Registration Papers">
                    <div className="sp-group">
                      {documents.map((doc) => (
                        <div key={doc.id} className="sp-linkrow">
                          <span className="sp-tile sp-tile-sm">
                            <Icon name="note" size={18} />
                          </span>
                          <div className="sp-linkrow-text">
                            <b>{doc.name}</b>
                            <small>
                              {doc.category} · {doc.meta}
                            </small>
                          </div>
                          <div className="sp-linkrow-right">
                            <Pill kind={doc.status === 'Pending' ? 'warm' : 'active'} label={doc.status} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </DetailCard>
                );
              }
              return (
                <>
                  <StatRow
                    cards={[
                      { icon: 'chart', label: 'Deal Value', value: moneyShort(i.dealValue), tone: 'blue' },
                      { icon: 'checkCircle', label: 'Received', value: moneyShort(i.receivedAmount), tone: 'green' },
                      { icon: 'clock', label: 'Balance Due', value: moneyShort(balance), tone: 'amber' },
                      { icon: 'briefcase', label: 'Commission', value: moneyShort(i.commissionAmount), tone: 'purple' },
                    ]}
                  />
                  <DetailCard
                    icon="briefcase"
                    title="Deal Overview"
                    right={
                      <button
                        type="button"
                        className="btn-edit-action"
                        title="Edit Deal"
                        onClick={() => setWizard({ open: true, mode: 'edit', record: i })}
                      >
                        <Icon name="edit" size={14} />
                        Edit
                      </button>
                    }
                  >
                    <DetailGrid
                      pairs={[
                        ['Deal Value', money(i.dealValue)],
                        ['Stage', st.label],
                        ['Source', i.source || '—'],
                        ['Expected Closing Date', i.expectedCloseDate || '—'],
                        ['Next Follow-up', i.nextFollowUp || '—'],
                        ['Sales Advisor', i.advisorName],
                      ]}
                    />
                  </DetailCard>
                  <DetailCard icon="user" title="Buyer Details">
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
                    title="Property / Unit"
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
                        ['Availability', i.unitAvailability],
                        ['Payment Mode', i.paymentMode || '—'],
                      ]}
                    />
                  </DetailCard>
                  <OverviewCard text={i.buyerRequirements || i.notes} title="Buyer Requirements & Notes" />
                  <HighlightsCard items={i.coApplicants} title="Co-Applicants & Joint Holders" />
                </>
              );
            },
            foot: {
              primary: {
                label: i.stage === 'closed_won' ? 'Deal Closed Won' : 'Mark Closed Won',
                icon: 'checkCircle',
                onClick: () => setStage(i, 'closed_won'),
              },
              quick: [
                {
                  label: 'Call',
                  icon: 'phone',
                  tone: 'call',
                  disabled: !i.clientPhone,
                  onClick: () => {
                    if (i.clientPhone) window.location.href = `tel:${i.clientPhone.replace(/\s+/g, '')}`;
                  },
                },
                {
                  label: 'Message',
                  icon: 'message',
                  tone: 'msg',
                  disabled: !i.clientPhone,
                  onClick: () => {
                    const digits = i.clientPhone.replace(/\D+/g, '');
                    if (!digits) return;
                    window.open(`https://wa.me/${digits}?text=${encodeURIComponent(`Hi ${i.clientName}, update regarding ${i.title}.`)}`, '_blank', 'noopener');
                  },
                },
                { label: 'Edit', icon: 'edit', tone: 'fwd', onClick: () => setWizard({ open: true, mode: 'edit', record: i }) },
                { label: 'More', icon: 'more', tone: 'more', onClick: () => {} },
              ],
            },
          };
        }}
        rowMenu={(i) =>
          [
            { key: 'token_paid', label: 'Mark Token Paid', icon: 'checkCircle' },
            { key: 'agreement', label: 'Move to Agreement', icon: 'note' },
            { key: 'closed_won', label: 'Mark Closed Won', icon: 'sparkles' },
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
