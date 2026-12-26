'use client';

import React, { Suspense, useState } from 'react';
import { useShell } from '@/components/shared/AppShell';
import { SplitPage } from '@/components/shared/SplitPage';
import { DetailCard, DetailGrid, OverviewCard, Pill } from '@/components/shared/PageUi';
import { WizardModal, type WizardStep } from '@/components/shared/WizardModal';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { openWhatsApp } from '@/lib/contact';
import { shortDate } from '@/lib/format';
import { Icon } from '@/lib/icons';
import { plural } from '@/lib/lead-store';

type DocStatus = 'Verified' | 'Pending' | 'Expiring';
type DocCategory = 'RERA Certificate' | 'Agreement' | 'KYC' | 'Title Papers' | 'Approvals';

interface DocRecord {
  id: string;
  title: string;
  category: DocCategory;
  projectOrDeal: string;
  reraNumber: string;
  status: DocStatus;
  validUntil: string;
  uploadedBy: string;
  fileMeta: string;
  notes: string;
}

const INITIAL_DOCS: DocRecord[] = [
  {
    id: 'DOC-101',
    title: 'Bayview Residences MahaRERA Certificate',
    category: 'RERA Certificate',
    projectOrDeal: 'Bayview Residences (Bandra West)',
    reraNumber: 'P51800048210',
    status: 'Verified',
    validUntil: '2028-12-31',
    uploadedBy: 'Meera Iyer (Legal)',
    fileMeta: 'PDF, 2.4 MB',
    notes: 'MahaRERA registration verified with quarterly progress updates filed.',
  },
  {
    id: 'DOC-102',
    title: 'Worli Sea Face 4 BHK Draft Agreement for Sale',
    category: 'Agreement',
    projectOrDeal: 'DL-301 · Devika Malhotra',
    reraNumber: 'P51900008411',
    status: 'Pending',
    validUntil: '2027-01-15',
    uploadedBy: 'Priya Menon',
    fileMeta: 'DOCX, 1.8 MB',
    notes: 'Draft shared with buyer legal counsel; awaiting stamp duty franking.',
  },
  {
    id: 'DOC-103',
    title: 'Siddharth & Nandini Kapoor KYC Pack',
    category: 'KYC',
    projectOrDeal: 'DL-302 · Bayview Flat 1402',
    reraNumber: '—',
    status: 'Verified',
    validUntil: 'N/A',
    uploadedBy: 'Aarav Kulkarni',
    fileMeta: 'PDF, 3.1 MB',
    notes: 'PAN, Aadhaar, and cancelled cheque verified for booking allotment.',
  },
  {
    id: 'DOC-104',
    title: 'Pawna Crest NA Title & 7/12 Extract',
    category: 'Title Papers',
    projectOrDeal: 'Pawna Crest Estates',
    reraNumber: 'P52100055301',
    status: 'Expiring',
    validUntil: '2027-01-05',
    uploadedBy: 'Meera Iyer (Legal)',
    fileMeta: 'PDF, 5.6 MB',
    notes: '30-year title search report; annual encumbrance renewal due in January.',
  },
  {
    id: 'DOC-105',
    title: 'Palm Meadows Occupation Certificate (OC)',
    category: 'Approvals',
    projectOrDeal: 'Palm Meadows (Whitefield)',
    reraNumber: 'PRM/KA/RERA/1251/446',
    status: 'Verified',
    validUntil: 'Permanent',
    uploadedBy: 'Vikramjit Nair',
    fileMeta: 'PDF, 4.0 MB',
    notes: 'BBMP Occupation Certificate & fire NOC verified.',
  },
];

const WIZARD_STEPS: WizardStep[] = [
  {
    label: 'Document',
    title: 'Document or RERA record',
    sub: 'Document title, category, linked project or deal, and RERA details.',
    fields: [
      { key: 'title', type: 'text', label: 'Document title', placeholder: 'e.g. MahaRERA Registration Certificate', max: 120 },
      { key: 'category', type: 'chips', label: 'Category', options: ['RERA Certificate', 'Agreement', 'KYC', 'Title Papers', 'Approvals'] },
      { key: 'projectOrDeal', type: 'text', label: 'Project or Deal', placeholder: 'e.g. Bayview Residences', max: 120, half: true },
      { key: 'reraNumber', type: 'text', label: 'RERA ID', placeholder: 'e.g. P51800048210', max: 60, half: true },
      { key: 'status', type: 'chips', label: 'Status', options: ['Verified', 'Pending', 'Expiring'] },
      { key: 'validUntil', type: 'text', label: 'Valid until / Due date', placeholder: 'YYYY-MM-DD or Permanent', max: 40, half: true },
      { key: 'uploadedBy', type: 'text', label: 'Uploaded by', placeholder: 'e.g. Meera Iyer', max: 80, half: true },
      { key: 'notes', type: 'textarea', label: 'Verification notes', placeholder: 'Legal or compliance remarks...', rows: 3, max: 600 },
    ],
  },
];

const CATEGORY_CODE: Record<DocCategory, string> = { 'RERA Certificate': 'RE', Agreement: 'AG', KYC: 'KY', 'Title Papers': 'TP', Approvals: 'AP' };

const validity = (until: string) => (/^\d{4}-/.test(until) ? `Valid until ${shortDate(until)}` : until === 'Permanent' ? 'Permanent' : 'No expiry date');

function DocumentsContent() {
  const { showToast } = useShell();
  const [docs, setDocs] = useState<DocRecord[]>(INITIAL_DOCS);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DocRecord | null>(null);

  const markVerified = (doc: DocRecord) => {
    setDocs((prev) => prev.map((d) => (d.id === doc.id ? { ...d, status: 'Verified' } : d)));
    showToast(`${doc.title} marked Verified.`);
  };

  const shareDetails = (doc: DocRecord) => {
    const lines = [`*${doc.title}*`, `${doc.category}, ${doc.projectOrDeal}`, doc.reraNumber !== '—' ? `RERA: ${doc.reraNumber}` : '', `Status: ${doc.status}`];
    openWhatsApp('', lines.filter(Boolean).join('\n'));
  };

  const statusPill = (s: DocStatus) => (s === 'Verified' ? 'active' : s === 'Pending' ? 'warm' : 'hot');

  return (
    <>
      <SplitPage<DocRecord>
        pageKey="documents"
        listTitle="Documents & RERA"
        pluralLabel="Documents"
        singularLabel="Document"
        addLabel="Add Document"
        searchPlaceholder="Search document, RERA ID, project..."
        subtitle={(list) => `${plural(list.length, 'document')}, ${list.filter((d) => d.status === 'Verified').length} verified`}
        items={docs}
        onAdd={() => setWizardOpen(true)}
        tabs={[
          { key: 'all', label: 'All', test: () => true },
          { key: 'Verified', label: 'Verified', test: (i) => i.status === 'Verified' },
          { key: 'Pending', label: 'Pending', test: (i) => i.status === 'Pending' },
          { key: 'Expiring', label: 'Expiring', test: (i) => i.status === 'Expiring' },
          { key: 'RERA', label: 'RERA', test: (i) => i.category === 'RERA Certificate' },
        ]}
        filterAllLabel="All categories"
        filterOptions={['RERA Certificate', 'Agreement', 'KYC', 'Title Papers', 'Approvals'].map((c) => ({ value: c, label: c }))}
        filterTest={(i, val) => i.category === val}
        searchText={(i) => `${i.id} ${i.title} ${i.category} ${i.projectOrDeal} ${i.reraNumber}`}
        renderRow={(i) => ({
          tile: CATEGORY_CODE[i.category],
          name: i.title,
          pill: <Pill kind={statusPill(i.status)} label={i.status} />,
          sub: `${i.category}, ${i.projectOrDeal}`,
          meta: [validity(i.validUntil), i.uploadedBy],
        })}
        renderDetail={(i) => ({
          head: {
            avatar: <Icon name="note" size={24} stroke={2} />,
            title: i.title,
            pill: <Pill kind={statusPill(i.status)} label={i.status} />,
            subtitle: `${i.category}, ${i.projectOrDeal}`,
            chips: [
              { icon: 'note', text: i.reraNumber !== '—' ? `RERA ${i.reraNumber}` : 'No RERA ID' },
              { icon: 'calendar', text: validity(i.validUntil) },
              { icon: 'user', text: i.uploadedBy },
            ],
          },
          tabs: [{ key: 'overview', label: 'Overview' }],
          body: () => (
            <>
              <DetailCard icon="note" title="Details">
                <DetailGrid
                  pairs={[
                    ['Document ID', i.id],
                    ['Category', i.category],
                    ['Project / Deal', i.projectOrDeal],
                    ['RERA Registration', i.reraNumber],
                    ['File', i.fileMeta],
                    ['Uploaded By', i.uploadedBy],
                  ]}
                />
              </DetailCard>
              <OverviewCard text={i.notes} title="Notes" />
            </>
          ),
          foot: {
            primary: i.status === 'Verified' ? { label: 'Share details', icon: 'whatsapp', onClick: () => shareDetails(i) } : { label: 'Mark Verified', icon: 'checkCircle', onClick: () => markVerified(i) },
            quick: i.status === 'Verified' ? [] : [{ label: 'Share details', icon: 'whatsapp', tone: 'msg', onClick: () => shareDetails(i) }],
          },
        })}
        rowMenu={(i) => [
          ...(i.status === 'Verified' ? [] : [{ key: 'verify', label: 'Mark Verified', icon: 'checkCircle' }]),
          { key: 'delete', label: 'Delete Document', icon: 'trash', danger: true },
        ]}
        onRowMenu={(key, item) => {
          if (key === 'verify') {
            markVerified(item);
          } else if (key === 'delete') {
            setDeleteTarget(item);
          }
        }}
      />

      <WizardModal
        key={`doc-wiz-${wizardOpen}`}
        open={wizardOpen}
        mode="add"
        noun="document"
        requiredKey="title"
        required={['title', 'projectOrDeal']}
        steps={WIZARD_STEPS}
        initialValues={{ title: '', category: 'RERA Certificate' as DocCategory, projectOrDeal: '', reraNumber: '', status: 'Pending' as DocStatus, validUntil: '', uploadedBy: 'Meera Iyer', notes: '' }}
        preview={(v) => ({ title: v.title.trim() || 'New document', lines: [v.category, v.projectOrDeal, v.status] })}
        onSave={(v) => {
          const next: DocRecord = {
            id: `DOC-${100 + docs.length + 1}`,
            title: v.title.trim(),
            category: v.category,
            projectOrDeal: v.projectOrDeal.trim(),
            reraNumber: v.reraNumber.trim() || '—',
            status: v.status,
            validUntil: v.validUntil.trim() || 'N/A',
            uploadedBy: v.uploadedBy.trim() || 'Estate Admin',
            fileMeta: 'No file attached',
            notes: v.notes.trim(),
          };
          setDocs((prev) => [next, ...prev]);
          setWizardOpen(false);
          showToast('Document added.');
        }}
        onClose={() => setWizardOpen(false)}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title={`Delete ${deleteTarget?.title || 'this document'}?`}
        text="This removes the document record from Documents & RERA."
        confirm="Delete"
        danger
        onConfirm={() => {
          if (!deleteTarget) return;
          setDocs((prev) => prev.filter((d) => d.id !== deleteTarget.id));
          setDeleteTarget(null);
          showToast('Document deleted.');
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}

export default function DocumentsPage() {
  return (
    <Suspense fallback={null}>
      <DocumentsContent />
    </Suspense>
  );
}
