import React, { useEffect, useRef } from 'react';
import { ArrowUpRight, CheckCircle2, FileText, Plus, Sparkles, X } from 'lucide-react';
import {
  ComputedAssessment,
  LoanApplication,
  NavPage,
  UploadedDocument,
} from '../types';
import { formatINR } from '../engine/financeEngine';

export function StatusBadge({ value }: { value: string }) {
  const cls = /completed|approved|low|resilient|verified|on track/i.test(value)
    ? 'green'
    : /attention|high|rejected|shortfall|critical|overdue|missing/i.test(value)
    ? 'red'
    : /pending|review|moderate|tight|warning|watchlist|extracted|hold/i.test(value)
    ? 'amber'
    : 'blue';
  return (
    <span className={`status ${cls}`}>
      <i aria-hidden="true" />
      {value}
    </span>
  );
}

export function BrandLogo() {
  return (
    <div className="brand">
      <span className="mark" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </span>
      CredPulse <b>AI</b>
    </div>
  );
}

export function PageHeader({
  eyebrow = 'CREDPULSE AI / UNDERWRITING',
  title,
  desc,
  action,
  onAction,
  secondaryAction,
  onSecondaryAction,
}: {
  eyebrow?: string;
  title: string;
  desc: string;
  action?: string;
  onAction?: () => void;
  secondaryAction?: string;
  onSecondaryAction?: () => void;
}) {
  return (
    <div className="pagehead">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{desc}</p>
      </div>
      <div className="headactions">
        {secondaryAction && onSecondaryAction && (
          <button type="button" className="secondary" onClick={onSecondaryAction}>
            {secondaryAction}
          </button>
        )}
        {action && onAction && (
          <button type="button" className="primary" onClick={onAction}>
            <Plus size={15} aria-hidden="true" />
            {action}
          </button>
        )}
      </div>
    </div>
  );
}

export function MetricCard({
  label,
  value,
  delta,
  deltaTone = 'positive',
  icon: Icon,
}: {
  label: string;
  value: string;
  delta: string;
  deltaTone?: 'positive' | 'negative' | 'neutral';
  icon: React.ComponentType<{ size?: number | string }>;
}) {
  return (
    <div className="metric">
      <div className="metrichead">
        <span>{label}</span>
        <span className="metricicon" aria-hidden="true">
          <Icon size={16} />
        </span>
      </div>
      <strong>{value}</strong>
      <small className={`delta ${deltaTone}`}>
        <ArrowUpRight size={12} aria-hidden="true" />
        {delta}
      </small>
    </div>
  );
}

const WORKFLOW_NODES: { label: string; page: NavPage }[] = [
  { label: '1. Application', page: 'New Application' },
  { label: '2. Documents', page: 'New Application' },
  { label: '3. Financial Analysis', page: 'Financial Analysis' },
  { label: '4. AI Evaluation', page: 'AI Evaluation' },
  { label: '5. Stress Testing', page: 'Loan Stress Testing' },
  { label: '6. Explainable AI', page: 'Explainable AI' },
  { label: '7. Loan Decision', page: 'Loan Decisions' },
  { label: '8. Monitoring', page: 'Risk Monitoring' },
];

export function ActiveBusinessBar({
  apps,
  selected,
  assessment,
  currentPage,
  onSelectApp,
  onNavigate,
}: {
  apps: LoanApplication[];
  selected: LoanApplication;
  assessment: ComputedAssessment;
  currentPage: NavPage;
  onSelectApp: (id: string) => void;
  onNavigate: (page: NavPage) => void;
}) {
  return (
    <section className="panel contextbar" aria-label="Active application underwriting workflow">
      <div className="contexttop">
        <div className="contextselect">
          <label htmlFor="active-app-select" className="eyebrow">
            ACTIVE UNDERWRITING DOSSIER
          </label>
          <div className="contextrow">
            <select
              id="active-app-select"
              value={selected.id}
              onChange={(e) => onSelectApp(e.target.value)}
            >
              {apps.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.id}) — {formatINR(a.requestedAmount)}
                </option>
              ))}
            </select>
            <StatusBadge value={selected.status} />
            <span className="chip">
              Score: <b>{assessment.potentialScore}/100</b>
            </span>
            <span className="chip">
              DSCR: <b>{assessment.dscr.toFixed(2)}x</b>
            </span>
            <span className="chip">
              Docs: <b>{assessment.verifiedDocsCount}/{assessment.totalRequiredDocs}</b>
            </span>
          </div>
        </div>
        <div className="contextrec">
          <span className="eyebrow">AI RECOMMENDATION</span>
          <div className="contextrow">
            <StatusBadge value={assessment.recommendation} />
            <button
              type="button"
              className="link"
              onClick={() => onNavigate('Loan Decisions')}
            >
              Review decision
            </button>
          </div>
        </div>
      </div>

      <nav className="workflowtrack" aria-label="End-to-end lending workflow">
        {WORKFLOW_NODES.map((node, idx) => {
          const isCurrent = node.page === currentPage && !(idx === 1 && currentPage === 'New Application');
          return (
            <button
              key={node.label}
              type="button"
              className={`wfnode ${isCurrent ? 'current' : ''}`}
              onClick={() => onNavigate(node.page)}
            >
              <span>{node.label}</span>
            </button>
          );
        })}
      </nav>
    </section>
  );
}

export function EvidenceDialog({
  doc,
  highlightTitle,
  highlightBody,
  onClose,
}: {
  doc: UploadedDocument | null;
  highlightTitle?: string;
  highlightBody?: string;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (doc && !el.open) {
      el.showModal();
    } else if (!doc && el.open) {
      el.close();
    }
  }, [doc]);

  return (
    <dialog
      ref={dialogRef}
      className="evidencedialog"
      aria-labelledby="evidence-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      {doc && (
        <div className="dialogbody">
          <div className="dialoghead">
            <div>
              <span className="eyebrow">SOURCE DOCUMENT EVIDENCE</span>
              <h2 id="evidence-dialog-title">{doc.label}</h2>
            </div>
            <button
              type="button"
              className="iconbutton"
              aria-label="Close document evidence"
              onClick={onClose}
            >
              <X size={18} />
            </button>
          </div>

          <div className="docmeta">
            <FileText size={16} aria-hidden="true" />
            <div>
              <b>{doc.fileName || 'No file uploaded yet'}</b>
              <small>
                Uploaded: {doc.uploadedAt} · OCR Confidence: {doc.ocrConfidence}%
              </small>
            </div>
            <StatusBadge value={doc.status} />
          </div>

          {highlightTitle && (
            <div className="notice positive">
              <Sparkles size={15} aria-hidden="true" />
              <div>
                <b>{highlightTitle}</b>
                <p>{highlightBody}</p>
              </div>
            </div>
          )}

          <p className="muted">{doc.sourceSummary}</p>

          <h3>OCR Extracted Line Items</h3>
          {Object.keys(doc.extractedFields).length > 0 ? (
            <div className="kvlist">
              {Object.entries(doc.extractedFields).map(([k, v]) => (
                <div key={k} className="kvrow">
                  <span>{k}</span>
                  <b>{v}</b>
                </div>
              ))}
            </div>
          ) : (
            <div className="notice warning">
              <p>Document missing. Upload this document in Smart Loan Application to replace estimated inputs with verified OCR values.</p>
            </div>
          )}

          <div className="dialogfoot">
            <span className="muted">
              <CheckCircle2 size={13} aria-hidden="true" /> Linked to CredPulse AI Explainability Ledger
            </span>
            <button type="button" className="primary" onClick={onClose}>
              Done
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
