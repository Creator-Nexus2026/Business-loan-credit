import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  BellRing,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Download,
  Eye,
  FileText,
  Filter,
  Gauge,
  History,
  Landmark,
  LockKeyhole,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ActiveLoanRecord,
  AuditLogEntry,
  ComputedAssessment,
  EarlyWarningAlert,
  HumanDecisionRecord,
  LoanApplication,
  NavPage,
} from '../types';
import { calculateMonthlyEmi, formatINR, formatINRLakhs } from '../engine/financeEngine';
import { MetricCard, PageHeader, StatusBadge } from '../components/SharedUI';

export function LoanDecisionsPage({
  app,
  assessment,
  reviewerName,
  onCommitDecision,
  onNavigate,
}: {
  app: LoanApplication;
  assessment: ComputedAssessment;
  reviewerName: string;
  onCommitDecision: (appId: string, decision: HumanDecisionRecord) => void;
  onNavigate: (p: NavPage) => void;
}) {
  const [outcome, setOutcome] = useState<HumanDecisionRecord['outcome']>(
    assessment.recommendation === 'Recommended Approval'
      ? 'Approved'
      : assessment.recommendation === 'Recommended Rejection'
      ? 'Rejected'
      : 'Manual Review Hold'
  );
  const [approvedAmount, setApprovedAmount] = useState(
    String(assessment.suggestedLoanAmount || app.requestedAmount)
  );
  const [approvedTenure, setApprovedTenure] = useState(String(assessment.suggestedTenureMonths));
  const [approvedRate, setApprovedRate] = useState(String(assessment.proposedInterestRatePct));
  const [rationale, setRationale] = useState(app.humanDecision?.rationale || '');

  const customEmi = useMemo(
    () =>
      Math.round(
        calculateMonthlyEmi(
          Number(approvedAmount || 0),
          Number(approvedRate || 12),
          Number(approvedTenure || 36)
        )
      ),
    [approvedAmount, approvedRate, approvedTenure]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCommitDecision(app.id, {
      outcome,
      decidedBy: reviewerName,
      decidedAt: new Date().toLocaleString('en-IN', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
      approvedAmount: outcome === 'Rejected' ? 0 : Number(approvedAmount || 0),
      approvedTenureMonths: Number(approvedTenure || 36),
      approvedRatePct: Number(approvedRate || 12),
      rationale:
        rationale.trim() ||
        `Verified against ${assessment.verifiedDocsCount}/${assessment.totalRequiredDocs} documents and ${assessment.dscr.toFixed(2)}x DSCR.`,
    });
  };

  return (
    <>
      <PageHeader
        eyebrow="MODULE 05 / LOAN DECISION ENGINE"
        title={`Loan Decision & Human Verification — ${app.name}`}
        desc="Review the AI decision-support recommendation, repayment terms, and commit the authorized human lending decision."
        secondaryAction="Inspect Explainable AI"
        onSecondaryAction={() => onNavigate('Explainable AI')}
        action="View Audit Trail"
        onAction={() => onNavigate('Audit Trail')}
      />

      <section
        className={`decision ${
          assessment.recommendation === 'Recommended Approval'
            ? 'rec-approve'
            : assessment.recommendation === 'Recommended Rejection'
            ? 'rec-reject'
            : 'rec-review'
        }`}
      >
        <div>
          <span className="eyebrow">AI DECISION ENGINE RECOMMENDATION</span>
          <h2>{assessment.recommendation}</h2>
          <p>{assessment.recommendationReason}</p>
        </div>
        <div className="decisionright">
          <b>
            {assessment.potentialScore}
            <small>/100 Potential Score</small>
          </b>
          <StatusBadge value={assessment.riskTier + ' Risk'} />
        </div>
      </section>

      <div className="metrics">
        <MetricCard
          label="Requested Amount"
          value={formatINR(app.requestedAmount)}
          delta={`${app.requestedTenureMonths}M requested tenure`}
          icon={Wallet}
        />
        <MetricCard
          label="Suggested Safe Amount"
          value={formatINR(assessment.suggestedLoanAmount)}
          delta={`Max safe EMI: ${formatINR(assessment.maxSafeMonthlyEmi)}/mo (1.35x DSCR)`}
          icon={Landmark}
        />
        <MetricCard
          label="Suggested Tenure & Rate"
          value={`${assessment.suggestedTenureMonths}M @ ${assessment.proposedInterestRatePct}%`}
          delta={`Est. EMI ${formatINR(assessment.proposedMonthlyEmi)}/mo`}
          icon={Gauge}
        />
        <MetricCard
          label="Interest-Rate Scenarios"
          value={`${(assessment.proposedInterestRatePct - 0.75).toFixed(2)}%–${(
            assessment.proposedInterestRatePct + 1.25
          ).toFixed(2)}%`}
          delta="Risk-tiered p.a. reducing balance"
          icon={Activity}
        />
      </div>

      <div className="columns">
        <section className="panel">
          <h2>Risk Warnings & Underwriting Guardrails</h2>
          {assessment.riskWarnings.length === 0 && assessment.missingInfoWarnings.length === 0 ? (
            <div className="notice positive">
              <CheckCircle2 size={16} />
              <span>All key coverage, liquidity, and document completeness checks passed.</span>
            </div>
          ) : (
            <div className="stack">
              {assessment.riskWarnings.map((w, i) => (
                <div className="notice danger" key={`rw-${i}`}>
                  <AlertCircle size={15} />
                  <span>{w}</span>
                </div>
              ))}
              {assessment.missingInfoWarnings.map((mw, i) => (
                <div className="notice warning" key={`mw-${i}`}>
                  <ShieldAlert size={15} />
                  <span>{mw}</span>
                </div>
              ))}
            </div>
          )}

          <h3 style={{ marginTop: 18 }}>Interest-Rate & Tenure Sensitivity</h3>
          <div className="kvlist">
            {[11.5, 13.0, 14.5, 16.5].map((rate) => {
              const emi = Math.round(
                calculateMonthlyEmi(
                  Number(approvedAmount || app.requestedAmount),
                  rate,
                  Number(approvedTenure || 36)
                )
              );
              return (
                <div className="kvrow" key={rate}>
                  <span>
                    {rate.toFixed(2)}% p.a. ({approvedTenure}M)
                  </span>
                  <b>{formatINR(emi)}/mo EMI</b>
                </div>
              );
            })}
          </div>
        </section>

        <section className="panel">
          <h2>Authorized Human Decision Sign-Off</h2>
          <p className="muted">
            Final lending authority always remains with an authorized underwriter. Submitting updates the application, logs to the Audit Trail, and activates monitoring if approved.
          </p>

          {app.humanDecision && (
            <div className="notice positive" style={{ marginTop: 12 }}>
              <ClipboardCheck size={16} />
              <div>
                <b>
                  Last Recorded Decision: {app.humanDecision.outcome} by {app.humanDecision.decidedBy}
                </b>
                <p>
                  {app.humanDecision.decidedAt} · {app.humanDecision.rationale}
                </p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="fields" style={{ marginTop: 14 }}>
            <label>
              Final Decision Outcome *
              <select
                value={outcome}
                onChange={(e) => setOutcome(e.target.value as HumanDecisionRecord['outcome'])}
              >
                <option value="Approved">Approved</option>
                <option value="Approved with Conditions">Approved with Conditions</option>
                <option value="Manual Review Hold">Manual Review Hold</option>
                <option value="Rejected">Rejected</option>
              </select>
            </label>

            <div className="fields two" style={{ margin: 0 }}>
              <label>
                Sanctioned Amount (₹)
                <input
                  type="number"
                  disabled={outcome === 'Rejected'}
                  value={approvedAmount}
                  onChange={(e) => setApprovedAmount(e.target.value)}
                />
              </label>
              <label>
                Tenure (Months)
                <select
                  disabled={outcome === 'Rejected'}
                  value={approvedTenure}
                  onChange={(e) => setApprovedTenure(e.target.value)}
                >
                  <option value="12">12 months</option>
                  <option value="24">24 months</option>
                  <option value="36">36 months</option>
                  <option value="48">48 months</option>
                  <option value="60">60 months</option>
                </select>
              </label>
            </div>

            <div className="fields two" style={{ margin: 0 }}>
              <label>
                Interest Rate (% p.a.)
                <input
                  type="number"
                  step="0.25"
                  disabled={outcome === 'Rejected'}
                  value={approvedRate}
                  onChange={(e) => setApprovedRate(e.target.value)}
                />
              </label>
              <div className="emipreview">
                <span className="eyebrow">CALCULATED EMI</span>
                <b>{outcome === 'Rejected' ? '₹0/mo' : `${formatINR(customEmi)}/mo`}</b>
              </div>
            </div>

            <label>
              Underwriter Rationale & Covenants *
              <textarea
                required
                placeholder="Document your verification findings, conditions, or override reason..."
                value={rationale}
                onChange={(e) => setRationale(e.target.value)}
              />
            </label>

            <button type="submit" className="primary full">
              Record Final Human Decision & Log to Audit Trail
            </button>
          </form>
        </section>
      </div>
    </>
  );
}

export function RiskMonitoringPage({
  activeLoans,
  alerts,
  onAcknowledgeAlert,
  onSimulateRiskPulse,
}: {
  activeLoans: ActiveLoanRecord[];
  alerts: EarlyWarningAlert[];
  onAcknowledgeAlert: (alertId: string) => void;
  onSimulateRiskPulse: () => void;
}) {
  const openCount = alerts.filter((a) => !a.acknowledged).length;
  const watchlistLoans = activeLoans.filter((l) => l.repaymentStatus !== 'On Track').length;
  const onTimePct = activeLoans.length
    ? Math.round((activeLoans.filter((l) => l.dpd === 0).length / activeLoans.length) * 100)
    : 100;

  return (
    <>
      <PageHeader
        eyebrow="MODULE 08 / POST-LOAN RISK MONITORING & EARLY WARNING"
        title="Risk Monitoring & Early Warning System"
        desc="Periodic surveillance of disbursed business loans for revenue drops, debt stacking, irregular cash flow, and repayment delays."
        action="Run Monthly Risk Pulse"
        onAction={onSimulateRiskPulse}
      />

      <div className="metrics">
        <MetricCard
          label="Monitored Active Loans"
          value={String(activeLoans.length).padStart(2, '0')}
          delta={`${onTimePct}% zero-DPD on time`}
          icon={ShieldCheck}
        />
        <MetricCard
          label="Active Early Warnings"
          value={String(openCount).padStart(2, '0')}
          delta={`${alerts.length} total signals detected`}
          deltaTone={openCount > 0 ? 'negative' : 'positive'}
          icon={BellRing}
        />
        <MetricCard
          label="Watchlist / Overdue Loans"
          value={String(watchlistLoans).padStart(2, '0')}
          delta="Auto-flagged by telemetry rules"
          deltaTone={watchlistLoans > 0 ? 'negative' : 'positive'}
          icon={AlertCircle}
        />
        <MetricCard
          label="Outstanding Principal"
          value={formatINRLakhs(activeLoans.reduce((s, l) => s + l.outstandingPrincipal, 0))}
          delta="Across monitored book"
          icon={Wallet}
        />
      </div>

      <div className="columns">
        <section className="panel">
          <div className="sectiontop">
            <div>
              <h2>Early-Warning Notification Feed</h2>
              <p>Automated triggers across revenue, debt, cash volatility, DPD, and liquidity buffer</p>
            </div>
            <span className="pill">{openCount} unacknowledged</span>
          </div>

          <div className="stack">
            {alerts.map((al) => (
              <article
                key={al.id}
                className={`alertcard ${al.severity.toLowerCase()} ${al.acknowledged ? 'acked' : ''}`}
              >
                <div className="alerttop">
                  <StatusBadge value={al.severity} />
                  <b>
                    {al.category} · {al.businessName}
                  </b>
                  <small className="muted" style={{ marginLeft: 'auto' }}>
                    {al.detectedAt}
                  </small>
                </div>
                <p className="alerttrigger">{al.metricTrigger}</p>
                <p className="muted">Recommended action: {al.recommendation}</p>
                <div className="alertfoot">
                  <span className="muted">Loan ID: {al.loanId}</span>
                  {al.acknowledged ? (
                    <span className="ackedlabel">
                      <CheckCircle2 size={13} /> Acknowledged
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => onAcknowledgeAlert(al.id)}
                    >
                      Acknowledge & Log Action
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="panel tablepanel">
          <div className="toolbar">
            <div>
              <h2 style={{ margin: 0 }}>Post-Loan Surveillance Ledger</h2>
              <p className="muted" style={{ margin: '2px 0 0' }}>
                Live monthly health check across active borrowers
              </p>
            </div>
          </div>
          <div className="table-wrapper" tabIndex={0} role="region" aria-label="Active monitored loans">
            <table>
              <thead>
                <tr>
                  <th scope="col">Business</th>
                  <th scope="col">Outstanding</th>
                  <th scope="col">Rev Trend</th>
                  <th scope="col">Liquidity Buffer</th>
                  <th scope="col">DPD</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {activeLoans.map((l) => (
                  <tr key={l.loanId}>
                    <th scope="row">
                      <b>{l.businessName}</b>
                      <small>
                        {l.loanId} · {l.sector}
                      </small>
                    </th>
                    <td>
                      <b>{formatINR(l.outstandingPrincipal)}</b>
                      <small>EMI {formatINR(l.monthlyEmi)}</small>
                    </td>
                    <td>
                      <b style={{ color: l.revenueTrendPct >= 0 ? '#249b6b' : '#cf514c' }}>
                        {l.revenueTrendPct >= 0 ? '+' : ''}
                        {l.revenueTrendPct}%
                      </b>
                    </td>
                    <td>{l.liquidityBufferMonths.toFixed(1)}x EMI</td>
                    <td>
                      <b style={{ color: l.dpd > 0 ? '#cf514c' : '#249b6b' }}>{l.dpd} days</b>
                    </td>
                    <td>
                      <StatusBadge value={l.repaymentStatus} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
}

export function AuditTrailPage({
  logs,
  onExportAudit,
}: {
  logs: AuditLogEntry[];
  onExportAudit: () => void;
}) {
  const [search, setSearch] = useState('');
  const filtered = useMemo(
    () =>
      logs.filter(
        (l) =>
          l.businessName.toLowerCase().includes(search.toLowerCase()) ||
          l.applicationId.toLowerCase().includes(search.toLowerCase()) ||
          l.actor.toLowerCase().includes(search.toLowerCase()) ||
          l.humanDecision.toLowerCase().includes(search.toLowerCase())
      ),
    [logs, search]
  );

  return (
    <>
      <PageHeader
        eyebrow="MODULE 09 / DECISION AUDIT TRAIL"
        title="Decision Audit Trail"
        desc="Immutable record of reviewers, analyzed documents, AI recommendations, score drivers, and final human decisions."
        action="Export Audit Log (PDF)"
        onAction={onExportAudit}
      />

      <section className="panel tablepanel">
        <div className="toolbar">
          <div className="searchbox">
            <Search size={15} />
            <input
              aria-label="Search audit trail"
              placeholder="Search business, reviewer, ID, or decision..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <span className="muted" style={{ marginLeft: 'auto' }}>
            Showing {filtered.length} recorded events
          </span>
        </div>

        <div className="table-wrapper" tabIndex={0} role="region" aria-label="Decision audit log">
          <table>
            <thead>
              <tr>
                <th scope="col">Timestamp & Reviewer</th>
                <th scope="col">Application</th>
                <th scope="col">Documents Analyzed</th>
                <th scope="col">AI Output & Drivers</th>
                <th scope="col">Human Decision</th>
                <th scope="col">Notes</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((entry) => (
                <tr key={entry.id}>
                  <th scope="row">
                    <b>{entry.actor}</b>
                    <small>
                      {entry.timestamp} · {entry.id}
                    </small>
                  </th>
                  <td>
                    <b>{entry.businessName}</b>
                    <small>{entry.applicationId}</small>
                  </td>
                  <td>
                    <b>{entry.documentsAnalyzed.length} documents</b>
                    <small>{entry.documentsAnalyzed.slice(0, 2).join(', ')}</small>
                  </td>
                  <td>
                    <StatusBadge value={entry.aiRecommendation} />
                    <small>
                      Score {entry.aiScore}/100 · {entry.topDrivers.join(', ')}
                    </small>
                  </td>
                  <td>
                    <b>{entry.humanDecision}</b>
                    <small>{entry.action}</small>
                  </td>
                  <td style={{ maxWidth: 260 }}>{entry.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

export function LenderWorkspacePage({
  apps,
  assessmentsById,
  onOpenApp,
}: {
  apps: LoanApplication[];
  assessmentsById: Record<string, ComputedAssessment>;
  onOpenApp: (app: LoanApplication, page: NavPage) => void;
}) {
  const needsAttention = apps.filter(
    (a) => assessmentsById[a.id].missingDocs.length > 0 || assessmentsById[a.id].recommendation !== 'Recommended Approval'
  );

  return (
    <>
      <PageHeader
        eyebrow="MANAGE / LENDER WORKSPACE"
        title="Underwriter Priority Queue"
        desc="Applications ordered by review urgency, missing evidence, and stress vulnerability."
      />

      <div className="metrics">
        <MetricCard label="Open Pipeline" value={String(apps.length).padStart(2, '0')} delta="Live dossiers" icon={ClipboardCheck} />
        <MetricCard
          label="Manual Review / Attention"
          value={String(needsAttention.length).padStart(2, '0')}
          delta="Requires underwriter verification"
          deltaTone={needsAttention.length > 0 ? 'negative' : 'positive'}
          icon={Eye}
        />
        <MetricCard
          label="Ready for Approval"
          value={String(apps.filter((a) => assessmentsById[a.id].recommendation === 'Recommended Approval').length).padStart(2, '0')}
          delta="Meets DSCR & completeness policy"
          icon={ShieldCheck}
        />
        <MetricCard
          label="Total Requested Volume"
          value={formatINRLakhs(apps.reduce((s, a) => s + a.requestedAmount, 0))}
          delta="Across active queue"
          icon={Wallet}
        />
      </div>

      <section className="panel tablepanel">
        <div className="toolbar">
          <h2 style={{ margin: 0 }}>Underwriting Queue</h2>
        </div>
        <div className="table-wrapper" tabIndex={0} role="region" aria-label="Underwriter queue">
          <table>
            <thead>
              <tr>
                <th scope="col">Business</th>
                <th scope="col">Requested</th>
                <th scope="col">Score</th>
                <th scope="col">DSCR</th>
                <th scope="col">Completeness</th>
                <th scope="col">AI Recommendation</th>
                <th scope="col">Quick Jump</th>
              </tr>
            </thead>
            <tbody>
              {apps.map((a) => {
                const ev = assessmentsById[a.id];
                return (
                  <tr key={a.id} onClick={() => onOpenApp(a, 'Loan Decisions')}>
                    <th scope="row">
                      <b>{a.name}</b>
                      <small>{a.id} · {a.sector}</small>
                    </th>
                    <td>{formatINR(a.requestedAmount)}</td>
                    <td><b>{ev.potentialScore}</b></td>
                    <td>{ev.dscr.toFixed(2)}x</td>
                    <td>{ev.completenessPct}%</td>
                    <td><StatusBadge value={ev.recommendation} /></td>
                    <td>
                      <button
                        type="button"
                        className="link"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenApp(a, 'Loan Stress Testing');
                        }}
                      >
                        Stress Test <ChevronRight size={14} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

export function PortfolioInsightsPage({
  apps,
  activeLoans,
  assessmentsById,
}: {
  apps: LoanApplication[];
  activeLoans: ActiveLoanRecord[];
  assessmentsById: Record<string, ComputedAssessment>;
}) {
  const totalDisbursed = activeLoans.reduce((s, l) => s + l.disbursedAmount, 0);
  const totalOutstanding = activeLoans.reduce((s, l) => s + l.outstandingPrincipal, 0);
  const repaymentOnTimePct = activeLoans.length
    ? Math.round((activeLoans.filter((l) => l.dpd === 0).length / activeLoans.length) * 100)
    : 100;

  // Predicted default exposure (₹ expected loss across active book + pending weighted pipeline)
  const predictedDefaultExposure = useMemo(() => {
    return activeLoans.reduce((sum, loan) => {
      const pd = Math.max(0.01, Math.min(0.45, Math.exp((52 - loan.potentialScore) / 14) * 0.045));
      return sum + loan.outstandingPrincipal * pd;
    }, 0);
  }, [activeLoans]);

  const riskDist = useMemo(() => {
    const all = [
      ...apps.map((a) => assessmentsById[a.id].riskTier),
      ...activeLoans.map((l) => l.riskTier),
    ];
    const counts = { Low: 0, Moderate: 0, High: 0 };
    all.forEach((r) => counts[r]++);
    return [
      { name: 'Low Risk', value: counts.Low, color: '#249b6b' },
      { name: 'Moderate Risk', value: counts.Moderate, color: '#e5a72f' },
      { name: 'High Risk', value: counts.High, color: '#cf514c' },
    ];
  }, [apps, activeLoans, assessmentsById]);

  const industryExposure = useMemo(() => {
    const map: Record<string, { sector: string; outstandingL: number; pipelineL: number }> = {};
    activeLoans.forEach((l) => {
      if (!map[l.sector]) map[l.sector] = { sector: l.sector, outstandingL: 0, pipelineL: 0 };
      map[l.sector].outstandingL += l.outstandingPrincipal / 100000;
    });
    apps.forEach((a) => {
      if (!map[a.sector]) map[a.sector] = { sector: a.sector, outstandingL: 0, pipelineL: 0 };
      map[a.sector].pipelineL += a.requestedAmount / 100000;
    });
    return Object.values(map).map((x) => ({
      sector: x.sector,
      'Active Outstanding (₹L)': Number(x.outstandingL.toFixed(2)),
      'Pending Pipeline (₹L)': Number(x.pipelineL.toFixed(2)),
    }));
  }, [apps, activeLoans]);

  return (
    <>
      <PageHeader
        eyebrow="MODULE 10 / PORTFOLIO INTELLIGENCE"
        title="Portfolio Intelligence & Exposure Analytics"
        desc="Disbursement volume, repayment health, industry concentration, and score-weighted default exposure."
      />

      <div className="metrics">
        <MetricCard
          label="Total Disbursed Amount"
          value={formatINRLakhs(totalDisbursed)}
          delta={`${activeLoans.length} active loans`}
          icon={Landmark}
        />
        <MetricCard
          label="Outstanding Principal"
          value={formatINRLakhs(totalOutstanding)}
          delta={`${Math.round((totalOutstanding / Math.max(1, totalDisbursed)) * 100)}% of disbursed`}
          icon={Wallet}
        />
        <MetricCard
          label="Repayment Performance"
          value={`${repaymentOnTimePct}% On-Time`}
          delta={`${activeLoans.filter((l) => l.dpd > 0).length} loan(s) with DPD > 0`}
          deltaTone={repaymentOnTimePct >= 75 ? 'positive' : 'negative'}
          icon={CheckCircle2}
        />
        <MetricCard
          label="Predicted Default Exposure"
          value={formatINR(predictedDefaultExposure)}
          delta={`${((predictedDefaultExposure / Math.max(1, totalOutstanding)) * 100).toFixed(2)}% expected loss rate`}
          deltaTone="negative"
          icon={ShieldAlert}
        />
      </div>

      <div className="columns">
        <section className="panel">
          <h2>Industry-Wise Credit Exposure (₹ Lakhs)</h2>
          <p className="muted">Active disbursed book vs pending underwriting pipeline by sector</p>
          <div className="chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={industryExposure}>
                <CartesianGrid stroke="#edf0f4" vertical={false} />
                <XAxis dataKey="sector" axisLine={false} tickLine={false} />
                <YAxis axisLine={false} tickLine={false} tickFormatter={(v) => `₹${v}L`} />
                <Tooltip formatter={(val: number) => `₹${val}L`} />
                <Legend />
                <Bar dataKey="Active Outstanding (₹L)" fill="#286bd6" radius={[5, 5, 0, 0]} />
                <Bar dataKey="Pending Pipeline (₹L)" fill="#8fb6f5" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="panel">
          <h2>Portfolio Risk Distribution</h2>
          <p className="muted">Combined distribution across active loans & applications</p>
          <div className="pie">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={riskDist} dataKey="value" innerRadius={55} outerRadius={82} paddingAngle={3}>
                  {riskDist.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="kvlist compact">
            {riskDist.map((r) => (
              <div className="kvrow" key={r.name}>
                <span>{r.name}</span>
                <b>{r.value} dossiers</b>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}

export function ReportsPage({
  apps,
  selectedApp,
  assessmentsById,
  onSelectApp,
  onDownloadMemo,
  onExportAudit,
  onExportPortfolio,
}: {
  apps: LoanApplication[];
  selectedApp: LoanApplication;
  assessmentsById: Record<string, ComputedAssessment>;
  onSelectApp: (id: string) => void;
  onDownloadMemo: (app: LoanApplication, assessment: ComputedAssessment) => void;
  onExportAudit: () => void;
  onExportPortfolio: () => void;
}) {
  const assessment = assessmentsById[selectedApp.id];

  return (
    <>
      <PageHeader
        eyebrow="MANAGE / REPORTS & PDF EXPORTS"
        title="Credit Memos & Compliance Reports (PDF)"
        desc="Download formatted PDF underwriting memos containing ratio calculations, Explainable AI drivers, stress tests, portfolio surveillance, and audit trails."
      />

      <section className="panel toolbarcard">
        <div className="toolbarinner">
          <div>
            <b>Select Business for Credit Memo PDF</b>
            <p className="muted">Includes multi-factor score, evidence calculations, XAI, and stress test table</p>
          </div>
          <select
            aria-label="Select business for credit memo PDF"
            value={selectedApp.id}
            onChange={(e) => onSelectApp(e.target.value)}
          >
            {apps.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.id})
              </option>
            ))}
          </select>
        </div>
      </section>

      <section className="panel">
        <div className="report">
          <FileText size={18} />
          <span className="grow">
            <b>{selectedApp.name} — Full Credit, Stress Test & Explainable AI Memo</b>
            <small>
              Score {assessment.potentialScore}/100 · DSCR {assessment.dscr.toFixed(2)}x · {assessment.recommendation}
            </small>
          </span>
          <button
            type="button"
            className="primary"
            onClick={() => onDownloadMemo(selectedApp, assessment)}
          >
            <Download size={14} /> Download Credit Memo (.pdf)
          </button>
        </div>

        <div className="report">
          <History size={18} />
          <span className="grow">
            <b>Complete Decision Audit Trail Report</b>
            <small>Includes reviewers, analyzed documents, AI recommendations, and human decisions</small>
          </span>
          <button type="button" className="secondary" onClick={onExportAudit}>
            <Download size={14} /> Export Audit Trail (.pdf)
          </button>
        </div>

        <div className="report">
          <ShieldCheck size={18} />
          <span className="grow">
            <b>Portfolio Intelligence & Risk Surveillance Report</b>
            <small>Disbursed volume, outstanding book, repayment DPD status, and predicted default exposure</small>
          </span>
          <button type="button" className="secondary" onClick={onExportPortfolio}>
            <Download size={14} /> Download Portfolio Report (.pdf)
          </button>
        </div>
      </section>
    </>
  );
}

export function SettingsPage({
  role,
  setRole,
  reviewerName,
  setReviewerName,
  onResetDemo,
}: {
  role: string;
  setRole: (v: string) => void;
  reviewerName: string;
  setReviewerName: (v: string) => void;
  onResetDemo: () => void;
}) {
  return (
    <>
      <PageHeader
        eyebrow="MANAGE / SETTINGS"
        title="Workspace & Reviewer Settings"
        desc="Configure active underwriter identity, workspace mode, and local simulation state."
      />
      <section className="panel settings">
        <h2>Underwriter Profile</h2>
        <div className="fields">
          <label>
            Quick-Select Team Reviewer
            <select
              value={
                ['Mahathi M', 'Aarya K', 'Sam D', 'Jeffi T', 'Sreya N', 'Rathish R'].includes(reviewerName)
                  ? reviewerName
                  : ''
              }
              onChange={(e) => {
                if (e.target.value) setReviewerName(e.target.value);
              }}
            >
              <option value="Mahathi M">Mahathi M</option>
              <option value="Aarya K">Aarya K</option>
              <option value="Sam D">Sam D</option>
              <option value="Jeffi T">Jeffi T</option>
              <option value="Sreya N">Sreya N</option>
              <option value="Rathish R">Rathish R</option>
              <option value="">Custom Reviewer...</option>
            </select>
          </label>
          <label>
            Authorized Reviewer Name
            <input value={reviewerName} onChange={(e) => setReviewerName(e.target.value)} />
          </label>
          <label>
            Workspace Mode
            <select value={role} onChange={(e) => setRole(e.target.value)}>
              <option>Senior Underwriter (Lender)</option>
              <option>Credit Committee Chair</option>
              <option>Risk Monitoring Analyst</option>
            </select>
          </label>
        </div>
        <div className="notice">
          <LockKeyhole size={15} />
          <span>
            All changes and new applications persist in your browser’s local storage during demonstration.
          </span>
        </div>
        <button type="button" className="secondary" onClick={onResetDemo}>
          <RotateCcw size={14} /> Reset Synthetic Demo Dataset
        </button>
      </section>
    </>
  );
}
