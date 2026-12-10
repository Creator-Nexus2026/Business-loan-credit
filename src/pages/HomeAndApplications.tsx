import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BrainCircuit,
  Building2,
  ChartNoAxesCombined,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock3,
  CloudUpload,
  FileCheck2,
  FileText,
  FileWarning,
  Filter,
  FlaskConical,
  Gauge,
  LockKeyhole,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ActiveLoanRecord,
  ComputedAssessment,
  DocType,
  EarlyWarningAlert,
  LoanApplication,
  NavPage,
  UploadedDocument,
} from '../types';
import {
  assessApplication,
  formatINR,
  formatINRLakhs,
  simulateOcrExtraction,
} from '../engine/financeEngine';
import { MetricCard, PageHeader, StatusBadge } from '../components/SharedUI';

export function HomePage({
  apps,
  activeLoans,
  alerts,
  assessmentsById,
  reviewerName,
  onOpenApp,
  onNavigate,
}: {
  apps: LoanApplication[];
  activeLoans: ActiveLoanRecord[];
  alerts: EarlyWarningAlert[];
  assessmentsById: Record<string, ComputedAssessment>;
  reviewerName: string;
  onOpenApp: (app: LoanApplication, targetPage?: NavPage) => void;
  onNavigate: (p: NavPage) => void;
}) {
  const avgScore = useMemo(() => {
    const vals = apps.map((a) => assessmentsById[a.id]?.potentialScore ?? 0);
    return vals.length ? (vals.reduce((s, v) => s + v, 0) / vals.length).toFixed(1) : '0.0';
  }, [apps, assessmentsById]);

  const awaitingCount = apps.filter((a) => !['Approved', 'Rejected'].includes(a.status)).length;
  const openAlerts = alerts.filter((a) => !a.acknowledged);
  const totalExposure = activeLoans.reduce((s, l) => s + l.outstandingPrincipal, 0);

  // Aggregate portfolio monthly revenue across all applications for real chart data
  const portfolioTrend = useMemo(() => {
    const months = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return months.map((m) => {
      const revTotal = apps.reduce((sum, a) => {
        const pt = a.ledger.monthlyHistory.find((h) => h.month === m);
        return sum + (pt ? pt.revenue : 0);
      }, 0);
      const cashTotal = apps.reduce((sum, a) => {
        const pt = a.ledger.monthlyHistory.find((h) => h.month === m);
        return sum + (pt ? pt.operatingCashInflow : 0);
      }, 0);
      return {
        m,
        revenueL: Number((revTotal / 100000).toFixed(2)),
        cashFlowL: Number((cashTotal / 100000).toFixed(2)),
      };
    });
  }, [apps]);

  const leadApp = apps[0];
  const leadEval = leadApp ? assessmentsById[leadApp.id] : undefined;

  return (
    <>
      <PageHeader
        eyebrow="CREDIPULSE AI / COMMAND CENTER"
        title={`Good evening, ${reviewerName.split(' ')[0]}`}
        desc="AI-driven business underwriting, stress intelligence, and post-loan risk control."
        action="New Application"
        onAction={() => onNavigate('New Application')}
        secondaryAction="Portfolio Insights"
        onSecondaryAction={() => onNavigate('Portfolio Insights')}
      />

      <div className="metrics">
        <MetricCard
          label="Active Applications"
          value={String(apps.length).padStart(2, '0')}
          delta={`${awaitingCount} awaiting decision`}
          icon={ClipboardList}
        />
        <MetricCard
          label="Avg. Business Score"
          value={`${avgScore}/100`}
          delta="Computed from live financials"
          icon={Gauge}
        />
        <MetricCard
          label="Outstanding Portfolio"
          value={formatINRLakhs(totalExposure)}
          delta={`${activeLoans.length} monitored loans`}
          icon={ShieldCheck}
        />
        <MetricCard
          label="Early Warning Signals"
          value={String(openAlerts.length).padStart(2, '0')}
          delta={openAlerts.length > 0 ? 'Requires lender review' : 'All clear'}
          deltaTone={openAlerts.length > 0 ? 'negative' : 'positive'}
          icon={AlertCircle}
        />
      </div>

      <div className="columns">
        <section className="panel">
          <div className="sectiontop">
            <div>
              <label>PICK UP WHERE YOU LEFT OFF</label>
              <h2>Active Underwriting Dossier</h2>
            </div>
            <button type="button" className="link" onClick={() => onNavigate('Applications')}>
              View all <ArrowRight size={14} />
            </button>
          </div>

          {leadApp && leadEval && (
            <button
              type="button"
              className="continue"
              onClick={() => onOpenApp(leadApp, 'AI Evaluation')}
            >
              <span className="business-icon">
                <Building2 size={18} />
              </span>
              <span className="grow">
                <b>{leadApp.name}</b>
                <small>
                  {leadApp.id} · {leadApp.sector} · Requested {formatINR(leadApp.requestedAmount)}
                </small>
                <span className="progress">
                  <i style={{ width: `${leadEval.completenessPct}%` }} />
                </span>
                <small>
                  {leadEval.completenessPct}% dossier completeness · Score {leadEval.potentialScore}/100 · DSCR{' '}
                  {leadEval.dscr.toFixed(2)}x
                </small>
              </span>
              <StatusBadge value={leadApp.status} />
              <ChevronRight size={16} />
            </button>
          )}

          <div className="sectiontop recenthead">
            <h2>Recent Applications</h2>
            <button type="button" className="link" onClick={() => onNavigate('Applications')}>
              See all <ArrowRight size={14} />
            </button>
          </div>

          {apps.slice(1, 5).map((a) => {
            const ev = assessmentsById[a.id];
            return (
              <button
                type="button"
                className="recent"
                key={a.id}
                onClick={() => onOpenApp(a, 'Financial Analysis')}
              >
                <span className="fileicon">
                  <FileText size={15} />
                </span>
                <span className="grow">
                  <b>{a.name}</b>
                  <small>
                    {a.id} · Score {ev?.potentialScore ?? '—'} · DSCR {ev?.dscr.toFixed(2)}x · {a.updated}
                  </small>
                </span>
                <StatusBadge value={a.status} />
                <ChevronRight size={16} />
              </button>
            );
          })}
        </section>

        <div className="stack">
          <section className="panel">
            <div className="sectiontop">
              <h2>Needs Your Attention</h2>
              <span className="pill">{openAlerts.length + apps.filter((a) => assessmentsById[a.id]?.missingDocs.length > 0).length}</span>
            </div>
            {apps
              .filter((a) => assessmentsById[a.id]?.missingDocs.length > 0 || assessmentsById[a.id]?.riskTier === 'High')
              .slice(0, 3)
              .map((a) => {
                const ev = assessmentsById[a.id];
                const issue =
                  ev.missingDocs.length > 0
                    ? `${ev.missingDocs.length} missing doc (${ev.missingDocs[0].label})`
                    : `High risk score (${ev.potentialScore}/100 · DSCR ${ev.dscr}x)`;
                return (
                  <div className="attention" key={a.id}>
                    <AlertCircle size={17} />
                    <span className="grow">
                      <b>{a.name}</b>
                      <small>{issue}</small>
                    </span>
                    <button
                      type="button"
                      className="iconbutton"
                      aria-label={`Inspect ${a.name}`}
                      onClick={() => onOpenApp(a, ev.missingDocs.length > 0 ? 'Explainable AI' : 'Loan Decisions')}
                    >
                      <ArrowRight size={16} />
                    </button>
                  </div>
                );
              })}
            {openAlerts.slice(0, 2).map((al) => (
              <div className="attention danger" key={al.id}>
                <ShieldCheck size={17} />
                <span className="grow">
                  <b>{al.category}: {al.businessName}</b>
                  <small>{al.metricTrigger}</small>
                </span>
                <button
                  type="button"
                  className="iconbutton"
                  aria-label={`Open risk monitoring for ${al.businessName}`}
                  onClick={() => onNavigate('Risk Monitoring')}
                >
                  <ArrowRight size={16} />
                </button>
              </div>
            ))}
          </section>

          <section className="panel">
            <h2>Underwriting Quick Launch</h2>
            <button type="button" className="quick" onClick={() => onNavigate('New Application')}>
              <Plus size={16} />
              <span className="grow">
                <b>Smart Loan Application</b>
                <small>Upload docs, run OCR & verify completeness</small>
              </span>
              <ChevronRight size={16} />
            </button>
            <button type="button" className="quick" onClick={() => onNavigate('Loan Stress Testing')}>
              <FlaskConical size={16} />
              <span className="grow">
                <b>What-If Stress Simulator</b>
                <small>Test revenue drops & payment delays on Digital Twin</small>
              </span>
              <ChevronRight size={16} />
            </button>
            <button type="button" className="quick" onClick={() => onNavigate('Portfolio Insights')}>
              <ChartNoAxesCombined size={16} />
              <span className="grow">
                <b>Portfolio Intelligence</b>
                <small>Inspect sector exposure & default risk</small>
              </span>
              <ChevronRight size={16} />
            </button>
          </section>
        </div>
      </div>

      <section className="panel chartpanel">
        <div className="sectiontop">
          <div>
            <h2>Applicant Revenue & Operating Cash Trend (Aggregate)</h2>
            <p>Combined 6-month verified revenue vs operating cash inflow across current pipeline (₹ Lakhs)</p>
          </div>
          <span className="muted">Calculated from application ledgers</span>
        </div>
        <div className="chart">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={portfolioTrend}>
              <defs>
                <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3478e5" stopOpacity={0.22} />
                  <stop offset="100%" stopColor="#3478e5" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="cashFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#249b6b" stopOpacity={0.18} />
                  <stop offset="100%" stopColor="#249b6b" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#edf0f4" vertical={false} />
              <XAxis dataKey="m" axisLine={false} tickLine={false} />
              <YAxis axisLine={false} tickLine={false} tickFormatter={(v) => `₹${v}L`} />
              <Tooltip formatter={(val: number) => `₹${val}L`} />
              <Area
                name="Total Revenue (₹L)"
                dataKey="revenueL"
                stroke="#3478e5"
                fill="url(#revFill)"
                strokeWidth={2.5}
              />
              <Area
                name="Operating Cash Flow (₹L)"
                dataKey="cashFlowL"
                stroke="#249b6b"
                fill="url(#cashFill)"
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>
    </>
  );
}

export function ApplicationsPage({
  apps,
  assessmentsById,
  query,
  setQuery,
  filter,
  setFilter,
  onOpenApp,
  onNavigate,
}: {
  apps: LoanApplication[];
  assessmentsById: Record<string, ComputedAssessment>;
  query: string;
  setQuery: (v: string) => void;
  filter: string;
  setFilter: (v: string) => void;
  onOpenApp: (app: LoanApplication, page?: NavPage) => void;
  onNavigate: (p: NavPage) => void;
}) {
  const shown = useMemo(
    () =>
      apps.filter(
        (a) =>
          (a.name.toLowerCase().includes(query.toLowerCase()) ||
            a.id.toLowerCase().includes(query.toLowerCase()) ||
            a.sector.toLowerCase().includes(query.toLowerCase())) &&
          (filter === 'All statuses' || a.status === filter)
      ),
    [apps, query, filter]
  );

  return (
    <>
      <PageHeader
        eyebrow="WORKSPACE / PIPELINE"
        title="Loan Applications"
        desc="Select any business dossier to inspect financial ratios, OCR evidence, stress resilience, and decisioning."
        action="New Application"
        onAction={() => onNavigate('New Application')}
      />

      <section className="panel tablepanel">
        <div className="toolbar">
          <div className="searchbox">
            <Search size={16} aria-hidden="true" />
            <input
              aria-label="Search applications by business, ID, or sector"
              placeholder="Search business, ID, or sector..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <select
            aria-label="Filter by application status"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option>All statuses</option>
            {[
              'Under review',
              'Evaluation completed',
              'Pending documents',
              'Needs attention',
              'Approved recommendation',
              'Approved',
              'Rejected',
            ].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <button
            type="button"
            className="secondary"
            onClick={() => {
              setQuery('');
              setFilter('All statuses');
            }}
          >
            <Filter size={14} /> Reset
          </button>
        </div>

        <div className="table-wrapper" tabIndex={0} role="region" aria-label="Applications table">
          <table>
            <thead>
              <tr>
                <th scope="col">Business</th>
                <th scope="col">Application ID</th>
                <th scope="col">Requested</th>
                <th scope="col">Completeness</th>
                <th scope="col">Potential Score</th>
                <th scope="col">DSCR</th>
                <th scope="col">AI Recommendation</th>
                <th scope="col">Status</th>
                <th scope="col">Action</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((a) => {
                const ev = assessmentsById[a.id];
                return (
                  <tr key={a.id} onClick={() => onOpenApp(a, 'AI Evaluation')}>
                    <th scope="row">
                      <b>{a.name}</b>
                      <small>
                        {a.sector} · {a.cityState}
                      </small>
                    </th>
                    <td>{a.id}</td>
                    <td>{formatINR(a.requestedAmount)}</td>
                    <td>
                      <b>{ev.completenessPct}%</b>
                      <small>
                        {ev.verifiedDocsCount}/{ev.totalRequiredDocs} docs
                      </small>
                    </td>
                    <td>
                      <b>{ev.potentialScore}</b>
                      <small>{ev.riskTier} risk</small>
                    </td>
                    <td>
                      <b>{ev.dscr.toFixed(2)}x</b>
                      <small>EMI {formatINR(ev.proposedMonthlyEmi)}</small>
                    </td>
                    <td>
                      <StatusBadge value={ev.recommendation} />
                    </td>
                    <td>
                      <StatusBadge value={a.status} />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="link"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenApp(a, 'Financial Analysis');
                        }}
                      >
                        Analyze <ChevronRight size={14} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!shown.length && <div className="empty">No matching applications found.</div>}
        </div>
        <div className="tablefoot">
          <span>Showing {shown.length} of {apps.length} applications</span>
          <span>Live calculated scores & DSCR</span>
        </div>
      </section>
    </>
  );
}

const REQUIRED_DOCS: { type: DocType; label: string; hint: string }[] = [
  { type: 'bank_statement', label: 'Bank Statements (12M)', hint: 'PDF or CSV showing credits, debits & EMI NACH' },
  { type: 'gst_returns', label: 'GST Returns (GSTR-3B)', hint: '12-month taxable turnover & filing dates' },
  { type: 'itr', label: 'Income Tax Return (ITR)', hint: 'Latest AY acknowledgement & tax computation' },
  { type: 'balance_sheet', label: 'Balance Sheet & P&L', hint: 'Current assets, liabilities & net profit' },
];

export function NewApplicationPage({
  onCreateApplication,
  notify,
}: {
  onCreateApplication: (app: LoanApplication) => void;
  notify: (msg: string) => void;
}) {
  const [step, setStep] = useState(1);

  // Business profile
  const [name, setName] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [gstin, setGstin] = useState('');
  const [sector, setSector] = useState('Retail');
  const [cityState, setCityState] = useState('');
  const [businessAgeYears, setBusinessAgeYears] = useState('4');
  const [officeType, setOfficeType] = useState<LoanApplication['officeType']>('Leased');

  // Founder profile
  const [founderName, setFounderName] = useState('');
  const [founderExperienceYears, setFounderExperienceYears] = useState('6');
  const [founderDomainNotes, setFounderDomainNotes] = useState('');

  // Financial info (auto-populated by OCR or user-editable)
  const [annualRevenue, setAnnualRevenue] = useState('4800000');
  const [monthlyExpenses, setMonthlyExpenses] = useState('295000');
  const [netProfitAnnual, setNetProfitAnnual] = useState('760000');
  const [existingMonthlyDebt, setExistingMonthlyDebt] = useState('26000');
  const [currentAssets, setCurrentAssets] = useState('1450000');
  const [currentLiabilities, setCurrentLiabilities] = useState('920000');
  const [cashAndBank, setCashAndBank] = useState('520000');
  const [gstConsistency, setGstConsistency] = useState('94');

  // Loan request
  const [requestedAmount, setRequestedAmount] = useState('900000');
  const [loanPurpose, setLoanPurpose] = useState('Working capital & inventory expansion');
  const [tenureMonths, setTenureMonths] = useState('36');

  // Documents & OCR state
  const [docs, setDocs] = useState<UploadedDocument[]>(
    REQUIRED_DOCS.map((d, idx) => ({
      id: `new-doc-${idx}`,
      type: d.type,
      label: d.label,
      fileName: '',
      uploadedAt: '—',
      status: 'Missing',
      ocrConfidence: 0,
      extractedFields: {},
      sourceSummary: `Awaiting upload of ${d.label}.`,
    }))
  );
  const [ocrLog, setOcrLog] = useState<string[]>([]);

  const handleFileUpload = (docType: DocType, fileList: FileList | null, sampleName?: string) => {
    const fileName = sampleName || fileList?.[0]?.name;
    if (!fileName) return;

    const monthlyRev = Math.max(150000, Number(annualRevenue || 4800000) / 12);
    const ocr = simulateOcrExtraction(docType, fileName, monthlyRev);

    setDocs((prev) =>
      prev.map((d) =>
        d.type === docType
          ? {
              ...d,
              fileName,
              uploadedAt: 'Just now',
              status: 'OCR Extracted',
              ocrConfidence: ocr.confidence,
              extractedFields: ocr.extractedFields,
              sourceSummary: ocr.sourceSummary,
            }
          : d
      )
    );
    setOcrLog((prev) => [
      `[${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}] ${fileName} → Extracted (${ocr.confidence}% confidence)`,
      ...prev,
    ]);
    notify(`OCR extracted financial fields from ${fileName}`);
  };

  const handleAutoPopulateSample = () => {
    setName('NovaMed Supplies');
    setRegistrationNumber('UDYAM-TN-05-0083412');
    setGstin('33AABCN4920E1Z4');
    setSector('Healthcare');
    setCityState('Chennai, Tamil Nadu');
    setBusinessAgeYears('5');
    setFounderName('Ananya Krishnan');
    setFounderExperienceYears('8');
    setFounderDomainNotes('Medical consumables & clinic equipment distributor serving 45 diagnostic centers.');
    setAnnualRevenue('6240000');
    setMonthlyExpenses('382000');
    setNetProfitAnnual('1080000');
    setExistingMonthlyDebt('24000');
    setCurrentAssets('1820000');
    setCurrentLiabilities('980000');
    setCashAndBank('710000');
    setRequestedAmount('1100000');
    setLoanPurpose('Automated cold-chain diagnostic storage');
    setTenureMonths('36');
    notify('Sample business profile prefilled — upload or extract documents in Step 2');
  };

  const draftApp = useMemo<LoanApplication>(() => {
    const annRev = Math.max(100000, Number(annualRevenue || 0));
    const mRev = Math.round(annRev / 12);
    const mExp = Math.max(50000, Number(monthlyExpenses || Math.round(mRev * 0.75)));
    const debt = Math.max(0, Number(existingMonthlyDebt || 0));
    const netProfit = Number(netProfitAnnual || Math.round((mRev - mExp) * 12));
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthlyHistory = months.map((month, idx) => {
      const growthFactor = 0.88 + idx * 0.022;
      const rev = Math.round(mRev * growthFactor);
      const exp = Math.round(mExp * (0.94 + idx * 0.01));
      const cash = Math.max(25000, Math.round((rev - exp) * (idx % 2 === 0 ? 0.96 : 1.04)));
      return { month, revenue: rev, expenses: exp, operatingCashInflow: cash, debtService: debt };
    });

    return {
      id: 'CP-2026-NEW',
      name: name.trim() || 'Untitled Business',
      registrationNumber: registrationNumber.trim(),
      gstin: gstin.trim(),
      sector,
      cityState: cityState.trim(),
      businessAgeYears: Number(businessAgeYears || 0),
      officeType,
      founderName: founderName.trim(),
      founderExperienceYears: Number(founderExperienceYears || 0),
      founderDomainNotes,
      requestedAmount: Number(requestedAmount || 0),
      loanPurpose: loanPurpose.trim(),
      requestedTenureMonths: Number(tenureMonths || 36),
      status: docs.some((d) => d.status === 'Missing') ? 'Pending documents' : 'Evaluation completed',
      updated: 'Just now',
      workflowStage: 'Analysis',
      documents: docs,
      ledger: {
        annualRevenue: annRev,
        monthlyRevenueAvg: mRev,
        monthlyExpensesAvg: mExp,
        netProfitAnnual: netProfit,
        existingMonthlyDebt: debt,
        cashAndBankBalance: Number(cashAndBank || 300000),
        currentAssets: Number(currentAssets || 1000000),
        currentLiabilities: Number(currentLiabilities || 800000),
        accountsReceivable: Math.round(mRev * 0.7),
        receivableDays: 24,
        gstFilingConsistencyPct: Number(gstConsistency || 92),
        onTimeUtilityAndSupplierPct: 94,
        monthlyHistory,
      },
    };
  }, [
    name,
    registrationNumber,
    gstin,
    sector,
    cityState,
    businessAgeYears,
    officeType,
    founderName,
    founderExperienceYears,
    founderDomainNotes,
    requestedAmount,
    loanPurpose,
    tenureMonths,
    docs,
    annualRevenue,
    monthlyExpenses,
    netProfitAnnual,
    existingMonthlyDebt,
    currentAssets,
    currentLiabilities,
    cashAndBank,
    gstConsistency,
  ]);

  const liveAssessment = useMemo(() => assessApplication(draftApp), [draftApp]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const id = `CP-2026-${Math.floor(151 + Math.random() * 800)}`;
    const finalApp: LoanApplication = {
      ...draftApp,
      id,
      name: name.trim() || 'New MSME Applicant',
      status: liveAssessment.missingDocs.length > 0 ? 'Pending documents' : 'Evaluation completed',
      workflowStage: 'Analysis',
    };
    onCreateApplication(finalApp);
  };

  return (
    <>
      <PageHeader
        eyebrow="MODULE 01 / SMART LOAN APPLICATION"
        title="Smart Loan Application & OCR Ingestion"
        desc="Capture registration details, upload financial statements with automatic OCR extraction, and monitor real-time completeness."
        secondaryAction="Prefill Sample Applicant"
        onSecondaryAction={handleAutoPopulateSample}
      />

      <div className="formlayout">
        <form className="panel formpanel" onSubmit={handleSubmit}>
          <div className="steps" role="tablist" aria-label="Application steps">
            {[
              'Business Profile',
              'Documents & OCR',
              'Extracted Financials',
              'Loan Request',
              'Review & Launch AI',
            ].map((label, i) => (
              <button
                key={label}
                type="button"
                className={step === i + 1 ? 'current' : step > i + 1 ? 'done' : ''}
                onClick={() => setStep(i + 1)}
              >
                <i>{step > i + 1 ? '✓' : i + 1}</i>
                <small>{label}</small>
              </button>
            ))}
          </div>

          {step === 1 && (
            <div className="fields two">
              <label>
                Legal Business Name *
                <input
                  required
                  placeholder="e.g. NovaMed Supplies Pvt Ltd"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <label>
                Industry / Sector *
                <select value={sector} onChange={(e) => setSector(e.target.value)}>
                  <option>Retail</option>
                  <option>Manufacturing</option>
                  <option>FMCG</option>
                  <option>Food & Beverage</option>
                  <option>Healthcare</option>
                  <option>Technology</option>
                  <option>Services</option>
                </select>
              </label>
              <label>
                Udyam / Registration No.
                <input
                  placeholder="e.g. UDYAM-TN-05-0083412"
                  value={registrationNumber}
                  onChange={(e) => setRegistrationNumber(e.target.value)}
                />
              </label>
              <label>
                GSTIN
                <input
                  placeholder="e.g. 33AABCN4920E1Z4"
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value)}
                />
              </label>
              <label>
                City & State *
                <input
                  placeholder="e.g. Chennai, Tamil Nadu"
                  value={cityState}
                  onChange={(e) => setCityState(e.target.value)}
                />
              </label>
              <label>
                Business Age (Years) *
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={businessAgeYears}
                  onChange={(e) => setBusinessAgeYears(e.target.value)}
                />
              </label>
              <label>
                Founder / Primary Director *
                <input
                  placeholder="Full legal name"
                  value={founderName}
                  onChange={(e) => setFounderName(e.target.value)}
                />
              </label>
              <label>
                Founder Experience (Years)
                <input
                  type="number"
                  min="0"
                  value={founderExperienceYears}
                  onChange={(e) => setFounderExperienceYears(e.target.value)}
                />
              </label>
            </div>
          )}

          {step === 2 && (
            <div>
              <div className="notice positive">
                <Sparkles size={16} aria-hidden="true" />
                <div>
                  <b>Automatic Document OCR & Missing-Document Detection</b>
                  <p>
                    Upload PDF/XLSX/CSV files or click “Simulate OCR Upload” to extract turnover, net profit, debt EMI, and liquidity figures automatically.
                  </p>
                </div>
              </div>

              <div className="docgrid">
                {REQUIRED_DOCS.map((req) => {
                  const current = docs.find((d) => d.type === req.type)!;
                  const isMissing = current.status === 'Missing';
                  return (
                    <div key={req.type} className={`doccard ${isMissing ? 'missing' : 'uploaded'}`}>
                      <div className="doccardtop">
                        <span className="fileicon">
                          {isMissing ? <FileWarning size={16} /> : <FileCheck2 size={16} />}
                        </span>
                        <div className="grow">
                          <b>{req.label}</b>
                          <small>{req.hint}</small>
                        </div>
                        <StatusBadge value={current.status} />
                      </div>

                      {current.fileName && (
                        <div className="docfile">
                          <span>{current.fileName}</span>
                          <small>OCR {current.ocrConfidence}% confidence</small>
                        </div>
                      )}

                      <div className="docactions">
                        <label className="secondary filebtn">
                          <CloudUpload size={14} />
                          Upload file
                          <input
                            type="file"
                            hidden
                            onChange={(e) => handleFileUpload(req.type, e.target.files)}
                          />
                        </label>
                        <button
                          type="button"
                          className="link"
                          onClick={() =>
                            handleFileUpload(
                              req.type,
                              null,
                              `${(name || 'Applicant').replace(/\s+/g, '_')}_${req.type}.pdf`
                            )
                          }
                        >
                          Simulate OCR Upload
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {ocrLog.length > 0 && (
                <div className="ocrconsole">
                  <label className="eyebrow">OCR EXTRACTION LOG</label>
                  {ocrLog.map((line, i) => (
                    <div key={i}>{line}</div>
                  ))}
                </div>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="fields two">
              <label>
                Annual Revenue (₹)
                <input
                  type="number"
                  value={annualRevenue}
                  onChange={(e) => setAnnualRevenue(e.target.value)}
                />
              </label>
              <label>
                Avg. Monthly Operating Expenses (₹)
                <input
                  type="number"
                  value={monthlyExpenses}
                  onChange={(e) => setMonthlyExpenses(e.target.value)}
                />
              </label>
              <label>
                Annual Net Profit (₹)
                <input
                  type="number"
                  value={netProfitAnnual}
                  onChange={(e) => setNetProfitAnnual(e.target.value)}
                />
              </label>
              <label>
                Existing Monthly Debt EMIs (₹)
                <input
                  type="number"
                  value={existingMonthlyDebt}
                  onChange={(e) => setExistingMonthlyDebt(e.target.value)}
                />
              </label>
              <label>
                Current Assets (₹)
                <input
                  type="number"
                  value={currentAssets}
                  onChange={(e) => setCurrentAssets(e.target.value)}
                />
              </label>
              <label>
                Current Liabilities (₹)
                <input
                  type="number"
                  value={currentLiabilities}
                  onChange={(e) => setCurrentLiabilities(e.target.value)}
                />
              </label>
              <label>
                Cash & Bank Balance (₹)
                <input
                  type="number"
                  value={cashAndBank}
                  onChange={(e) => setCashAndBank(e.target.value)}
                />
              </label>
              <label>
                GST On-Time Filing Consistency (%)
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={gstConsistency}
                  onChange={(e) => setGstConsistency(e.target.value)}
                />
              </label>
            </div>
          )}

          {step === 4 && (
            <div className="fields two">
              <label>
                Requested Loan Amount (₹) *
                <input
                  type="number"
                  value={requestedAmount}
                  onChange={(e) => setRequestedAmount(e.target.value)}
                />
              </label>
              <label>
                Preferred Repayment Tenure (Months) *
                <select value={tenureMonths} onChange={(e) => setTenureMonths(e.target.value)}>
                  <option value="12">12 months</option>
                  <option value="24">24 months</option>
                  <option value="36">36 months</option>
                  <option value="48">48 months</option>
                  <option value="60">60 months</option>
                </select>
              </label>
              <label className="span2">
                Loan Purpose *
                <input
                  value={loanPurpose}
                  onChange={(e) => setLoanPurpose(e.target.value)}
                  placeholder="e.g. Machinery upgrade, inventory expansion"
                />
              </label>
              <label className="span2">
                Office / Premises Type
                <select
                  value={officeType}
                  onChange={(e) => setOfficeType(e.target.value as LoanApplication['officeType'])}
                >
                  <option value="Owned">Owned</option>
                  <option value="Leased">Leased</option>
                  <option value="Co-working">Co-working</option>
                  <option value="Virtual Office">Virtual Office</option>
                </select>
              </label>
            </div>
          )}

          {step === 5 && (
            <div className="review">
              <p>
                Business Name <b>{name || 'Not provided'}</b>
              </p>
              <p>
                Registration & GSTIN <b>{registrationNumber || 'Pending'} · {gstin || 'Pending'}</b>
              </p>
              <p>
                Annual Revenue / Net Profit <b>{formatINR(Number(annualRevenue || 0))} / {formatINR(Number(netProfitAnnual || 0))}</b>
              </p>
              <p>
                Requested Loan <b>{formatINR(Number(requestedAmount || 0))} for {tenureMonths} months</b>
              </p>
              <p>
                Preliminary AI Score <b>{liveAssessment.potentialScore}/100 ({liveAssessment.riskTier} Risk)</b>
              </p>
              <p>
                Estimated DSCR <b>{liveAssessment.dscr.toFixed(2)}x · EMI {formatINR(liveAssessment.proposedMonthlyEmi)}/mo</b>
              </p>
              {liveAssessment.missingDocs.length > 0 && (
                <div className="notice warning">
                  <AlertCircle size={16} aria-hidden="true" />
                  <div>
                    <b>Missing Documents Detected ({liveAssessment.missingDocs.length})</b>
                    <p>
                      {liveAssessment.missingDocs.map((d) => d.label).join(', ')} — application will be flagged as Pending Documents until uploaded.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="formactions">
            <button
              type="button"
              className="secondary"
              disabled={step === 1}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
            >
              Back
            </button>
            {step < 5 ? (
              <button
                type="button"
                className="primary"
                onClick={() => setStep((s) => Math.min(5, s + 1))}
              >
                Continue <ArrowRight size={15} />
              </button>
            ) : (
              <button type="submit" className="primary">
                Save & Launch AI Assessment <BrainCircuit size={15} />
              </button>
            )}
          </div>
        </form>

        <aside className="panel sideinfo">
          <span className="eyebrow">APPLICATION COMPLETENESS</span>
          <div className="big-number">
            {liveAssessment.completenessPct}
            <small>%</small>
          </div>
          <div className="progress">
            <i style={{ width: `${liveAssessment.completenessPct}%` }} />
          </div>
          <p className="muted" style={{ marginTop: 8 }}>
            {liveAssessment.verifiedDocsCount} of {liveAssessment.totalRequiredDocs} core documents verified
          </p>

          <hr />
          <h3>Missing Document Check</h3>
          {liveAssessment.missingDocs.length === 0 ? (
            <div className="notice positive">
              <CheckCircle2 size={15} aria-hidden="true" />
              <span>All 4 core financial documents uploaded.</span>
            </div>
          ) : (
            <ul className="missinglist">
              {liveAssessment.missingDocs.map((d) => (
                <li key={d.id}>
                  <FileWarning size={14} aria-hidden="true" /> {d.label}
                </li>
              ))}
            </ul>
          )}

          <hr />
          <h3>Live Preliminary Preview</h3>
          <div className="kvlist compact">
            <div className="kvrow">
              <span>Potential Score</span>
              <b>{liveAssessment.potentialScore}/100</b>
            </div>
            <div className="kvrow">
              <span>Net Margin</span>
              <b>{liveAssessment.netProfitMarginPct.toFixed(1)}%</b>
            </div>
            <div className="kvrow">
              <span>DSCR Coverage</span>
              <b>{liveAssessment.dscr.toFixed(2)}x</b>
            </div>
          </div>

          <div className="notice">
            <LockKeyhole size={14} aria-hidden="true" />
            <span>Every extracted metric feeds directly into Financial Analysis, Stress Testing, and Explainable AI.</span>
          </div>
        </aside>
      </div>
    </>
  );
}
