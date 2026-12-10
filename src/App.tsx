import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Bell,
  BellRing,
  BrainCircuit,
  Building2,
  ChartNoAxesCombined,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  FlaskConical,
  Folder,
  History,
  Landmark,
  LayoutDashboard,
  LineChart,
  Menu,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  ActiveLoanRecord,
  AuditLogEntry,
  ComputedAssessment,
  DocType,
  EarlyWarningAlert,
  HumanDecisionRecord,
  LoanApplication,
  NavPage,
  UploadedDocument,
} from './types';
import {
  SEED_ACTIVE_LOANS,
  SEED_ALERTS,
  SEED_APPLICATIONS,
  SEED_AUDIT_LOGS,
} from './data/seedData';
import { assessApplication, formatINR } from './engine/financeEngine';
import {
  exportAuditTrailPdf,
  exportCreditMemoPdf,
  exportPortfolioReportPdf,
} from './engine/pdfExport';
import { ActiveBusinessBar, BrandLogo, EvidenceDialog } from './components/SharedUI';
import { ApplicationsPage, HomePage, NewApplicationPage } from './pages/HomeAndApplications';
import {
  AIEvaluationPage,
  ExplainableAIPage,
  FinancialAnalysisPage,
  GrowthForecastPage,
  LoanStressTestingPage,
} from './pages/IntelligencePages';
import {
  AuditTrailPage,
  LenderWorkspacePage,
  LoanDecisionsPage,
  PortfolioInsightsPage,
  ReportsPage,
  RiskMonitoringPage,
  SettingsPage,
} from './pages/RiskAndManagePages';

const STORAGE_KEY = 'credpulse_ai_state_v2';

const NAV_GROUPS: {
  label: string;
  items: { id: NavPage; icon: React.ComponentType<{ size?: number | string }> }[];
}[] = [
  {
    label: 'WORKSPACE',
    items: [
      { id: 'Home', icon: LayoutDashboard },
      { id: 'Applications', icon: ClipboardList },
      { id: 'New Application', icon: Plus },
    ],
  },
  {
    label: 'INTELLIGENCE',
    items: [
      { id: 'AI Evaluation', icon: BrainCircuit },
      { id: 'Financial Analysis', icon: LineChart },
      { id: 'Growth Forecast', icon: TrendingUp },
      { id: 'Loan Stress Testing', icon: FlaskConical },
      { id: 'Explainable AI', icon: Activity },
    ],
  },
  {
    label: 'RISK & DECISIONS',
    items: [
      { id: 'Loan Decisions', icon: ShieldCheck },
      { id: 'Risk Monitoring', icon: BellRing },
      { id: 'Audit Trail', icon: History },
    ],
  },
  {
    label: 'MANAGE',
    items: [
      { id: 'Lender Workspace', icon: Building2 },
      { id: 'Portfolio Insights', icon: ChartNoAxesCombined },
      { id: 'Reports', icon: Folder },
      { id: 'Settings', icon: Settings },
    ],
  },
];

const DOSSIER_PAGES: NavPage[] = [
  'AI Evaluation',
  'Financial Analysis',
  'Growth Forecast',
  'Loan Stress Testing',
  'Explainable AI',
  'Loan Decisions',
];

export default function App() {
  const [page, setPage] = useState<NavPage>('Home');
  const [mobileOpen, setMobileOpen] = useState(false);

  const [apps, setApps] = useState<LoanApplication[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.apps) && parsed.apps.length) return parsed.apps;
      }
    } catch {
      /* fallback to seed */
    }
    return SEED_APPLICATIONS;
  });

  const [activeLoans, setActiveLoans] = useState<ActiveLoanRecord[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.activeLoans)) return parsed.activeLoans;
      }
    } catch {
      /* fallback to seed */
    }
    return SEED_ACTIVE_LOANS;
  });

  const [alerts, setAlerts] = useState<EarlyWarningAlert[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.alerts)) return parsed.alerts;
      }
    } catch {
      /* fallback to seed */
    }
    return SEED_ALERTS;
  });

  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.auditLogs)) return parsed.auditLogs;
      }
    } catch {
      /* fallback to seed */
    }
    return SEED_AUDIT_LOGS;
  });

  const [selectedAppId, setSelectedAppId] = useState<string>(apps[0]?.id || SEED_APPLICATIONS[0].id);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('All statuses');
  const [role, setRole] = useState('Senior Underwriter (Lender)');
  const [reviewerName, setReviewerName] = useState('Mahathi M');
  const [toast, setToast] = useState('');

  const [evidenceState, setEvidenceState] = useState<{
    doc: UploadedDocument | null;
    title: string;
    body: string;
  }>({ doc: null, title: '', body: '' });

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ apps, activeLoans, alerts, auditLogs })
      );
    } catch {
      /* ignore quota */
    }
  }, [apps, activeLoans, alerts, auditLogs]);

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 2800);
  };

  const assessmentsById = useMemo<Record<string, ComputedAssessment>>(() => {
    const map: Record<string, ComputedAssessment> = {};
    apps.forEach((a) => {
      map[a.id] = assessApplication(a);
    });
    return map;
  }, [apps]);

  const selectedApp = useMemo(
    () => apps.find((a) => a.id === selectedAppId) || apps[0],
    [apps, selectedAppId]
  );

  const selectedAssessment = assessmentsById[selectedApp.id];

  const navigate = (nextPage: NavPage) => {
    setPage(nextPage);
    setMobileOpen(false);
  };

  const openApp = (app: LoanApplication, targetPage: NavPage = 'AI Evaluation') => {
    setSelectedAppId(app.id);
    navigate(targetPage);
  };

  const inspectEvidence = (docType: DocType, title: string, body: string) => {
    const found =
      selectedApp.documents.find((d) => d.type === docType) || selectedApp.documents[0];
    setEvidenceState({ doc: found, title, body });
  };

  const handleCreateApplication = (newApp: LoanApplication) => {
    const assessment = assessApplication(newApp);
    setApps((prev) => [newApp, ...prev]);
    setSelectedAppId(newApp.id);

    const newLog: AuditLogEntry = {
      id: `AUD-${Math.floor(4100 + Math.random() * 800)}`,
      timestamp: new Date().toLocaleString('en-IN', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
      applicationId: newApp.id,
      businessName: newApp.name,
      actor: `${reviewerName} (${role})`,
      action: 'Application Created & OCR Analysed',
      documentsAnalyzed: newApp.documents
        .filter((d) => d.status !== 'Missing')
        .map((d) => d.fileName),
      aiRecommendation: assessment.recommendation,
      aiScore: assessment.potentialScore,
      topDrivers: assessment.contributions
        .slice(0, 2)
        .map((c) => `${c.factor} (${c.pointsImpact >= 0 ? '+' : ''}${c.pointsImpact})`),
      humanDecision: 'Awaiting Review',
      notes: `Completeness ${assessment.completenessPct}%. ${assessment.missingDocs.length} missing document(s).`,
    };
    setAuditLogs((prev) => [newLog, ...prev]);
    notify(`Application ${newApp.id} saved — opening AI Financial Analysis`);
    navigate('Financial Analysis');
  };

  const handleCommitDecision = (appId: string, decision: HumanDecisionRecord) => {
    const target = apps.find((a) => a.id === appId);
    if (!target) return;
    const assessment = assessmentsById[appId];

    const nextStatus =
      decision.outcome === 'Approved' || decision.outcome === 'Approved with Conditions'
        ? 'Approved'
        : decision.outcome === 'Rejected'
        ? 'Rejected'
        : 'Under review';

    setApps((prev) =>
      prev.map((a) =>
        a.id === appId
          ? {
              ...a,
              status: nextStatus,
              updated: 'Just now',
              workflowStage:
                nextStatus === 'Approved' ? 'Monitoring' : 'Human Review',
              humanDecision: decision,
            }
          : a
      )
    );

    if (nextStatus === 'Approved') {
      setActiveLoans((prev) => {
        if (prev.some((l) => l.applicationId === appId)) return prev;
        const newLoan: ActiveLoanRecord = {
          loanId: `LN-2026-${Math.floor(900 + Math.random() * 99)}`,
          applicationId: appId,
          businessName: target.name,
          sector: target.sector,
          disbursedAmount: decision.approvedAmount,
          outstandingPrincipal: decision.approvedAmount,
          monthlyEmi: Math.round(
            (decision.approvedAmount * (decision.approvedRatePct / 1200)) /
              (1 - Math.pow(1 + decision.approvedRatePct / 1200, -decision.approvedTenureMonths))
          ),
          tenureMonths: decision.approvedTenureMonths,
          monthsPaid: 0,
          interestRatePct: decision.approvedRatePct,
          dpd: 0,
          potentialScore: assessment.potentialScore,
          riskTier: assessment.riskTier,
          revenueTrendPct: assessment.revenueGrowthPct,
          liquidityBufferMonths: Number(
            (
              target.ledger.cashAndBankBalance /
              Math.max(1, assessment.proposedMonthlyEmi)
            ).toFixed(1)
          ),
          repaymentStatus: 'On Track',
        };
        return [newLoan, ...prev];
      });
    }

    const logEntry: AuditLogEntry = {
      id: `AUD-${Math.floor(4100 + Math.random() * 900)}`,
      timestamp: decision.decidedAt,
      applicationId: target.id,
      businessName: target.name,
      actor: decision.decidedBy,
      action: `Final Human Decision: ${decision.outcome}`,
      documentsAnalyzed: target.documents
        .filter((d) => d.status !== 'Missing')
        .map((d) => d.fileName),
      aiRecommendation: assessment.recommendation,
      aiScore: assessment.potentialScore,
      topDrivers: assessment.contributions
        .slice(0, 2)
        .map((c) => `${c.factor} (${c.pointsImpact >= 0 ? '+' : ''}${c.pointsImpact})`),
      humanDecision:
        decision.outcome === 'Rejected'
          ? 'Rejected'
          : `${decision.outcome} (${formatINR(decision.approvedAmount)} @ ${decision.approvedRatePct}% / ${decision.approvedTenureMonths}M)`,
      notes: decision.rationale,
    };

    setAuditLogs((prev) => [logEntry, ...prev]);
    notify(`Decision recorded & logged to Audit Trail for ${target.name}`);
  };

  const handleAcknowledgeAlert = (alertId: string) => {
    const targetAlert = alerts.find((a) => a.id === alertId);
    setAlerts((prev) =>
      prev.map((a) => (a.id === alertId ? { ...a, acknowledged: true } : a))
    );
    if (targetAlert) {
      setAuditLogs((prev) => [
        {
          id: `AUD-${Math.floor(4100 + Math.random() * 900)}`,
          timestamp: 'Just now',
          applicationId: targetAlert.loanId,
          businessName: targetAlert.businessName,
          actor: reviewerName,
          action: `Early Warning Acknowledged (${targetAlert.category})`,
          documentsAnalyzed: ['Monthly Telemetry Refresh'],
          aiRecommendation: targetAlert.severity,
          aiScore: 0,
          topDrivers: [targetAlert.metricTrigger],
          humanDecision: 'Monitoring Action Assigned',
          notes: targetAlert.recommendation,
        },
        ...prev,
      ]);
      notify(`Acknowledged ${targetAlert.category} alert for ${targetAlert.businessName}`);
    }
  };

  const handleSimulateRiskPulse = () => {
    const candidate = activeLoans.find((l) => l.repaymentStatus === 'On Track') || activeLoans[0];
    if (!candidate) return;
    const newAlert: EarlyWarningAlert = {
      id: `ALT-${Math.floor(920 + Math.random() * 75)}`,
      loanId: candidate.loanId,
      businessName: candidate.businessName,
      category: 'Irregular Cash Flow',
      severity: 'Warning',
      detectedAt: 'Just now',
      metricTrigger: 'Weekly UPI inflow variance increased +28% vs 90-day moving average',
      recommendation: 'Verify seasonal stock cycle and confirm upcoming EMI NACH balance.',
      acknowledged: false,
    };
    setAlerts((prev) => [newAlert, ...prev]);
    setActiveLoans((prev) =>
      prev.map((l) =>
        l.loanId === candidate.loanId
          ? { ...l, repaymentStatus: 'Watchlist', liquidityBufferMonths: Math.max(1.1, l.liquidityBufferMonths - 0.8) }
          : l
      )
    );
    notify(`Risk pulse detected new cash-flow variance on ${candidate.businessName}`);
  };

  const handleDownloadMemo = (app: LoanApplication, assessment: ComputedAssessment) => {
    exportCreditMemoPdf(app, assessment);
    notify(`Downloaded PDF Credit Memo for ${app.name}`);
  };

  const handleExportAudit = () => {
    exportAuditTrailPdf(auditLogs);
    notify('Exported Decision Audit Trail PDF');
  };

  const handleExportPortfolio = () => {
    exportPortfolioReportPdf(apps, activeLoans, alerts, assessmentsById);
    notify('Exported Portfolio Intelligence & Risk PDF');
  };

  const handleResetDemo = () => {
    localStorage.removeItem(STORAGE_KEY);
    setApps(SEED_APPLICATIONS);
    setActiveLoans(SEED_ACTIVE_LOANS);
    setAlerts(SEED_ALERTS);
    setAuditLogs(SEED_AUDIT_LOGS);
    setSelectedAppId(SEED_APPLICATIONS[0].id);
    notify('Reset workspace to clean synthetic MSME dataset');
  };

  const unackedAlerts = alerts.filter((a) => !a.acknowledged).length;

  const renderPage = () => {
    switch (page) {
      case 'Home':
        return (
          <HomePage
            apps={apps}
            activeLoans={activeLoans}
            alerts={alerts}
            assessmentsById={assessmentsById}
            reviewerName={reviewerName}
            onOpenApp={openApp}
            onNavigate={navigate}
          />
        );
      case 'Applications':
        return (
          <ApplicationsPage
            apps={apps}
            assessmentsById={assessmentsById}
            query={query}
            setQuery={setQuery}
            filter={filter}
            setFilter={setFilter}
            onOpenApp={openApp}
            onNavigate={navigate}
          />
        );
      case 'New Application':
        return (
          <NewApplicationPage
            onCreateApplication={handleCreateApplication}
            notify={notify}
          />
        );
      case 'AI Evaluation':
        return (
          <AIEvaluationPage
            app={selectedApp}
            assessment={selectedAssessment}
            onNavigate={navigate}
          />
        );
      case 'Financial Analysis':
        return (
          <FinancialAnalysisPage
            app={selectedApp}
            assessment={selectedAssessment}
            onInspectEvidence={inspectEvidence}
            onNavigate={navigate}
          />
        );
      case 'Growth Forecast':
        return (
          <GrowthForecastPage
            app={selectedApp}
            assessment={selectedAssessment}
            onNavigate={navigate}
          />
        );
      case 'Loan Stress Testing':
        return (
          <LoanStressTestingPage
            app={selectedApp}
            assessment={selectedAssessment}
            onNavigate={navigate}
          />
        );
      case 'Explainable AI':
        return (
          <ExplainableAIPage
            app={selectedApp}
            assessment={selectedAssessment}
            onInspectEvidence={inspectEvidence}
            onNavigate={navigate}
          />
        );
      case 'Loan Decisions':
        return (
          <LoanDecisionsPage
            app={selectedApp}
            assessment={selectedAssessment}
            reviewerName={reviewerName}
            onCommitDecision={handleCommitDecision}
            onNavigate={navigate}
          />
        );
      case 'Risk Monitoring':
        return (
          <RiskMonitoringPage
            activeLoans={activeLoans}
            alerts={alerts}
            onAcknowledgeAlert={handleAcknowledgeAlert}
            onSimulateRiskPulse={handleSimulateRiskPulse}
          />
        );
      case 'Audit Trail':
        return <AuditTrailPage logs={auditLogs} onExportAudit={handleExportAudit} />;
      case 'Lender Workspace':
        return (
          <LenderWorkspacePage
            apps={apps}
            assessmentsById={assessmentsById}
            onOpenApp={openApp}
          />
        );
      case 'Portfolio Insights':
        return (
          <PortfolioInsightsPage
            apps={apps}
            activeLoans={activeLoans}
            assessmentsById={assessmentsById}
          />
        );
      case 'Reports':
        return (
          <ReportsPage
            apps={apps}
            selectedApp={selectedApp}
            assessmentsById={assessmentsById}
            onSelectApp={(id) => setSelectedAppId(id)}
            onDownloadMemo={handleDownloadMemo}
            onExportAudit={handleExportAudit}
            onExportPortfolio={handleExportPortfolio}
          />
        );
      case 'Settings':
        return (
          <SettingsPage
            role={role}
            setRole={setRole}
            reviewerName={reviewerName}
            setReviewerName={setReviewerName}
            onResetDemo={handleResetDemo}
          />
        );
    }
  };

  return (
    <div className="shell">
      <aside className={`sidebar ${mobileOpen ? 'show' : ''}`} aria-label="Sidebar navigation">
        <div className="brandrow">
          <BrandLogo />
          <button
            type="button"
            className="mobileclose"
            aria-label="Close menu"
            onClick={() => setMobileOpen(false)}
          >
            <X size={18} />
          </button>
        </div>

        <button
          type="button"
          className="workspace"
          onClick={() => navigate('Settings')}
        >
          <span>
            <Landmark size={16} />
          </span>
          <div>
            <b>{role}</b>
            <small>CredPulse AI Underwriting</small>
          </div>
          <ChevronRight size={14} />
        </button>

        <nav aria-label="Primary">
          {NAV_GROUPS.map((group) => (
            <div className="navgroup" key={group.label}>
              <label>{group.label}</label>
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={page === item.id ? 'active' : ''}
                    onClick={() => navigate(item.id)}
                  >
                    <Icon size={16} />
                    <span>{item.id}</span>
                    {item.id === 'Applications' && <em>{apps.length}</em>}
                    {item.id === 'Risk Monitoring' && unackedAlerts > 0 && (
                      <em className="alertbadge">{unackedAlerts}</em>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="user">
          <span>
            {reviewerName
              .split(' ')
              .map((w) => w[0])
              .join('')
              .slice(0, 2)
              .toUpperCase()}
          </span>
          <div>
            <b>{reviewerName}</b>
            <small>{role}</small>
          </div>
        </div>
      </aside>

      {mobileOpen && (
        <div
          className="scrim"
          aria-hidden="true"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <div className="main">
        <header className="topbar">
          <button
            type="button"
            className="hamb"
            aria-label="Open navigation menu"
            onClick={() => setMobileOpen(true)}
          >
            <Menu size={19} />
          </button>

          <div className="crumb">
            <span>CredPulse AI</span>
            <ChevronRight size={13} aria-hidden="true" />
            <b>{page}</b>
          </div>

          <div className="topright">
            <div className="topsearch">
              <Search size={14} aria-hidden="true" />
              <input
                aria-label="Search applications"
                placeholder="Search applications..."
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (page !== 'Applications') setPage('Applications');
                }}
              />
            </div>

            <button
              type="button"
              className="bell"
              aria-label={`Risk notifications (${unackedAlerts} unread)`}
              onClick={() => navigate('Risk Monitoring')}
            >
              <Bell size={18} />
              {unackedAlerts > 0 && <i aria-hidden="true" />}
            </button>

            <span className="topavatar" title={reviewerName}>
              {reviewerName
                .split(' ')
                .map((w) => w[0])
                .join('')
                .slice(0, 2)
                .toUpperCase()}
            </span>
          </div>
        </header>

        <main className="content">
          {DOSSIER_PAGES.includes(page) && (
            <ActiveBusinessBar
              apps={apps}
              selected={selectedApp}
              assessment={selectedAssessment}
              currentPage={page}
              onSelectApp={(id) => setSelectedAppId(id)}
              onNavigate={navigate}
            />
          )}
          {renderPage()}
        </main>

        <footer>
          <span>© 2026 CredPulse AI · Risk & Underwriting Intelligence</span>
          <span>
            <i aria-hidden="true" /> Live calculation engine · Synthetic MSME dataset
          </span>
          <span>Explainable AI · Audit Ready</span>
        </footer>
      </div>

      <EvidenceDialog
        doc={evidenceState.doc}
        highlightTitle={evidenceState.title}
        highlightBody={evidenceState.body}
        onClose={() => setEvidenceState({ doc: null, title: '', body: '' })}
      />

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <CheckCircle2 size={16} aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
