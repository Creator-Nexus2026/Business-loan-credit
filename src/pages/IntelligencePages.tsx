import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Eye,
  FileSearch,
  FlaskConical,
  Gauge,
  Info,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ComputedAssessment,
  DocType,
  LoanApplication,
  NavPage,
  StressTestParams,
} from '../types';
import {
  buildGrowthForecast,
  formatINR,
  formatINRLakhs,
  runStressSimulation,
} from '../engine/financeEngine';
import { MetricCard, PageHeader, StatusBadge } from '../components/SharedUI';

export function AIEvaluationPage({
  app,
  assessment,
  onNavigate,
}: {
  app: LoanApplication;
  assessment: ComputedAssessment;
  onNavigate: (p: NavPage) => void;
}) {
  const radarData = assessment.factors.map((f) => ({
    subject: f.label.replace(' capacity', '').replace(' stability', ''),
    score: f.score,
  }));

  return (
    <>
      <PageHeader
        eyebrow="MODULE 03 / AI BUSINESS POTENTIAL SCORE"
        title={`AI Evaluation — ${app.name}`}
        desc="Multi-factor creditworthiness assessment computed dynamically from verified financial ratios and business stability."
        action="Why This Score? (Explainable AI)"
        onAction={() => onNavigate('Explainable AI')}
        secondaryAction="Run Stress Test"
        onSecondaryAction={() => onNavigate('Loan Stress Testing')}
      />

      <div className="evalgrid">
        <section className="panel scorepanel">
          <span className="eyebrow">BUSINESS POTENTIAL SCORE</span>
          <div
            className="scorecircle"
            style={{
              borderTopColor:
                assessment.potentialScore >= 75
                  ? '#249b6b'
                  : assessment.potentialScore >= 55
                  ? '#3478e5'
                  : '#cf514c',
              borderRightColor:
                assessment.potentialScore >= 75
                  ? '#249b6b'
                  : assessment.potentialScore >= 55
                  ? '#3478e5'
                  : '#cf514c',
            }}
          >
            <b>{assessment.potentialScore}</b>
            <small>out of 100</small>
          </div>
          <StatusBadge value={`${assessment.riskTier} risk`} />
          <div className="kvlist compact" style={{ marginTop: 14, textAlign: 'left' }}>
            <div className="kvrow">
              <span>Illustrative 12M PD</span>
              <b>{assessment.defaultProbabilityPct}%</b>
            </div>
            <div className="kvrow">
              <span>Dossier Completeness</span>
              <b>{assessment.completenessPct}%</b>
            </div>
            <div className="kvrow">
              <span>AI Recommendation</span>
              <b>{assessment.recommendation}</b>
            </div>
          </div>
          <p className="muted" style={{ marginTop: 12 }}>
            Illustrative decision-support score only — not an automated lending decision.
          </p>
        </section>

        <section className="panel">
          <div className="sectiontop">
            <div>
              <h2>Multi-Factor Business Assessment</h2>
              <p>Five weighted dimensions calculated directly from {app.name}’s ledger & filings</p>
            </div>
            <button type="button" className="link" onClick={() => onNavigate('Financial Analysis')}>
              Inspect source calculations <ArrowRight size={14} />
            </button>
          </div>

          {assessment.factors.map((f) => (
            <div className="factor" key={f.key}>
              <div>
                <b>{f.label}</b>
                <small>{f.weightPct}% weight · {f.summary}</small>
                <strong>{f.score}/100</strong>
              </div>
              <div className="bar">
                <i
                  className={f.score >= 72 ? 'positive' : f.score < 55 ? 'negative' : ''}
                  style={{ width: `${f.score}%` }}
                />
              </div>
            </div>
          ))}
        </section>
      </div>

      <div className="columns">
        <section className="panel">
          <h2>5-Dimension Risk & Potential Profile</h2>
          <p className="muted">Balanced view across cash flow, growth, debt capacity, vintage, and balance sheet</p>
          <div className="radar">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData}>
                <PolarGrid stroke="#e4e9f0" />
                <PolarAngleAxis dataKey="subject" tick={{ fontSize: 11, fill: '#526075' }} />
                <Radar
                  name="Score"
                  dataKey="score"
                  stroke="#286bd6"
                  fill="#286bd6"
                  fillOpacity={0.2}
                />
                <Tooltip />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="panel">
          <h2>Executive Underwriting Summary</h2>
          <p className="muted" style={{ marginBottom: 12 }}>
            {assessment.plainSummary}
          </p>
          {assessment.contributions.slice(0, 3).map((c) => (
            <div className="summary" key={c.id}>
              {c.direction === 'positive' ? (
                <CheckCircle2 size={17} color="#249b6b" />
              ) : (
                <AlertCircle size={17} color="#cf514c" />
              )}
              <span>
                <b>
                  {c.factor} ({c.pointsImpact >= 0 ? '+' : ''}
                  {c.pointsImpact.toFixed(1)} pts)
                </b>
                <small>{c.plainExplanation}</small>
              </span>
            </div>
          ))}
          <div className="actionpair">
            <button
              type="button"
              className="secondary full"
              onClick={() => onNavigate('Loan Stress Testing')}
            >
              Simulate Adverse Stress <FlaskConical size={15} />
            </button>
            <button
              type="button"
              className="primary full"
              onClick={() => onNavigate('Loan Decisions')}
            >
              Open Loan Decision Engine <ArrowRight size={15} />
            </button>
          </div>
        </section>
      </div>
    </>
  );
}

export function FinancialAnalysisPage({
  app,
  assessment,
  onInspectEvidence,
  onNavigate,
}: {
  app: LoanApplication;
  assessment: ComputedAssessment;
  onInspectEvidence: (docType: DocType, title: string, body: string) => void;
  onNavigate: (p: NavPage) => void;
}) {
  const chartData = useMemo(
    () =>
      app.ledger.monthlyHistory.map((m) => ({
        month: m.month,
        revenue: Math.round(m.revenue / 1000),
        expenses: Math.round(m.expenses / 1000),
        cashFlow: Math.round(m.operatingCashInflow / 1000),
        marginPct: m.revenue > 0 ? Number((((m.revenue - m.expenses) / m.revenue) * 100).toFixed(1)) : 0,
      })),
    [app]
  );

  return (
    <>
      <PageHeader
        eyebrow="MODULE 02 / AI FINANCIAL ANALYSIS"
        title={`Financial Analysis — ${app.name}`}
        desc="Every ratio displays its exact formula, real calculation from ledger inputs, and clickable source document evidence."
        action="Proceed to AI Evaluation"
        onAction={() => onNavigate('AI Evaluation')}
      />

      <div className="metrics">
        <MetricCard
          label="Annual Revenue"
          value={formatINRLakhs(app.ledger.annualRevenue)}
          delta={`${assessment.revenueGrowthPct >= 0 ? '+' : ''}${assessment.revenueGrowthPct}% recent momentum`}
          deltaTone={assessment.revenueGrowthPct >= 0 ? 'positive' : 'negative'}
          icon={TrendingUp}
        />
        <MetricCard
          label="Net Profit Margin"
          value={`${assessment.netProfitMarginPct.toFixed(1)}%`}
          delta={`${formatINR(app.ledger.netProfitAnnual)} annual net profit`}
          deltaTone={assessment.netProfitMarginPct >= 10 ? 'positive' : 'negative'}
          icon={BarChart3}
        />
        <MetricCard
          label="Current Ratio"
          value={`${assessment.currentRatio.toFixed(2)}x`}
          delta={`Assets ${formatINRLakhs(app.ledger.currentAssets)} / Liab ${formatINRLakhs(app.ledger.currentLiabilities)}`}
          deltaTone={assessment.currentRatio >= 1.25 ? 'positive' : 'negative'}
          icon={Wallet}
        />
        <MetricCard
          label="Existing Monthly Debt"
          value={formatINR(app.ledger.existingMonthlyDebt)}
          delta={`Existing DTI ${assessment.dtiPct.toFixed(1)}% · DSCR ${assessment.dscr.toFixed(2)}x`}
          deltaTone={assessment.dscr >= 1.35 ? 'positive' : 'negative'}
          icon={Gauge}
        />
      </div>

      <div className="columns">
        <section className="panel">
          <div className="sectiontop">
            <div>
              <h2>Monthly Revenue vs Operating Expenses (₹ Thousands)</h2>
              <p>12-month historical trend reconciled from Bank Statements & GSTR-3B</p>
            </div>
          </div>
          <div className="chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <CartesianGrid stroke="#edf0f4" vertical={false} />
                <XAxis dataKey="month" axisLine={false} tickLine={false} />
                <YAxis axisLine={false} tickLine={false} tickFormatter={(v) => `₹${v}k`} />
                <Tooltip formatter={(val: number) => `₹${val}k`} />
                <Legend />
                <Area
                  name="Revenue (₹k)"
                  dataKey="revenue"
                  stroke="#286bd6"
                  fill="#286bd6"
                  fillOpacity={0.14}
                  strokeWidth={2.2}
                />
                <Area
                  name="Operating Expenses (₹k)"
                  dataKey="expenses"
                  stroke="#e5a72f"
                  fill="#e5a72f"
                  fillOpacity={0.1}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="panel">
          <div className="sectiontop">
            <div>
              <h2>Cash Flow & Operating Margin Trend</h2>
              <p>Monthly net operating cash inflow (₹k) & operating margin (%)</p>
            </div>
          </div>
          <div className="chart">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData}>
                <CartesianGrid stroke="#edf0f4" vertical={false} />
                <XAxis dataKey="month" axisLine={false} tickLine={false} />
                <YAxis yAxisId="left" axisLine={false} tickLine={false} tickFormatter={(v) => `₹${v}k`} />
                <YAxis yAxisId="right" orientation="right" axisLine={false} tickLine={false} tickFormatter={(v) => `${v}%`} />
                <Tooltip />
                <Legend />
                <Bar yAxisId="left" name="Operating Cash (₹k)" dataKey="cashFlow" fill="#249b6b" radius={[4, 4, 0, 0]} />
                <Line yAxisId="right" name="Operating Margin %" dataKey="marginPct" stroke="#286bd6" strokeWidth={2} dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <section className="panel">
        <div className="sectiontop">
          <div>
            <h2>Evidence-Backed Financial Ratios & Calculations</h2>
            <p>
              Full auditability: inspect the exact formula, plugged-in values, and source document behind every ratio.
            </p>
          </div>
        </div>

        <div className="ratiogrid">
          {assessment.metrics.map((m) => (
            <article key={m.id} className="ratiocard">
              <div className="ratiotop">
                <div>
                  <span className="eyebrow">METRIC</span>
                  <h3>{m.label}</h3>
                </div>
                <div className="ratioval">
                  <strong>{m.valueDisplay}</strong>
                  <StatusBadge
                    value={m.health === 'strong' ? 'Healthy' : m.health === 'moderate' ? 'Moderate' : 'Risk Flag'}
                  />
                </div>
              </div>

              <div className="calcbox">
                <div>
                  <label>Formula</label>
                  <code>{m.formula}</code>
                </div>
                <div>
                  <label>Actual Calculation</label>
                  <code>{m.calculationSteps}</code>
                </div>
                <div className="benchrow">
                  <span>Policy Benchmark: <b>{m.benchmark}</b></span>
                </div>
              </div>

              <div className="sourcefoot">
                <span className="docpill">
                  <FileSearch size={13} aria-hidden="true" />
                  {m.sourceDoc}
                </span>
                <button
                  type="button"
                  className="link"
                  onClick={() => onInspectEvidence(m.sourceDocType, `${m.label}: ${m.valueDisplay}`, m.sourceExcerpt)}
                >
                  Inspect Source <Eye size={13} />
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}

export function GrowthForecastPage({
  app,
  assessment,
  onNavigate,
}: {
  app: LoanApplication;
  assessment: ComputedAssessment;
  onNavigate: (p: NavPage) => void;
}) {
  const [horizon, setHorizon] = useState<6 | 12>(12);
  const forecast = useMemo(() => buildGrowthForecast(app, horizon), [app, horizon]);

  const endPoint = forecast[forecast.length - 1];
  const avgExpectedCash = Math.round(
    forecast.reduce((s, p) => s + p.expectedCashFlow, 0) / forecast.length
  );
  const totalDebtNeeded = endPoint?.requiredDebtService ?? 0;

  return (
    <>
      <PageHeader
        eyebrow="MODULE 06 / GROWTH FORECAST"
        title={`6–12 Month Growth & Repayment Forecast — ${app.name}`}
        desc="Best-case, expected, and worst-case revenue and future cash-flow projections compared against required debt servicing."
        action="Stress Test Scenarios"
        onAction={() => onNavigate('Loan Stress Testing')}
      />

      <div className="toolbarcard panel">
        <div className="toolbarinner">
          <div>
            <b>Forecast Horizon</b>
            <p className="muted">Toggle between 6-month near-term and 12-month annual outlook</p>
          </div>
          <div className="segcontrol" role="group" aria-label="Forecast horizon">
            <button
              type="button"
              className={horizon === 6 ? 'active' : ''}
              onClick={() => setHorizon(6)}
            >
              6 Months
            </button>
            <button
              type="button"
              className={horizon === 12 ? 'active' : ''}
              onClick={() => setHorizon(12)}
            >
              12 Months
            </button>
          </div>
        </div>
      </div>

      <div className="metrics">
        <MetricCard
          label={`Expected Monthly Rev (M${horizon})`}
          value={formatINR(endPoint.expectedRevenue)}
          delta={`Best: ${formatINR(endPoint.bestCaseRevenue)} · Worst: ${formatINR(endPoint.worstCaseRevenue)}`}
          icon={TrendingUp}
        />
        <MetricCard
          label="Avg. Projected Cash Flow"
          value={`${formatINR(avgExpectedCash)}/mo`}
          delta={`Required Debt Service: ${formatINR(totalDebtNeeded)}/mo`}
          deltaTone={avgExpectedCash > totalDebtNeeded * 1.25 ? 'positive' : 'negative'}
          icon={Wallet}
        />
        <MetricCard
          label={`Month ${horizon} Expected DSCR`}
          value={`${endPoint.expectedDscr.toFixed(2)}x`}
          delta={endPoint.expectedDscr >= 1.3 ? 'Comfortable coverage' : 'Monitor margin cushion'}
          deltaTone={endPoint.expectedDscr >= 1.3 ? 'positive' : 'negative'}
          icon={Gauge}
        />
        <MetricCard
          label="Worst-Case Cash Flow (End)"
          value={`${formatINR(endPoint.worstCaseCashFlow)}/mo`}
          delta={
            endPoint.worstCaseCashFlow >= totalDebtNeeded
              ? 'Covers EMI even in downside'
              : `Shortfall ${formatINR(totalDebtNeeded - endPoint.worstCaseCashFlow)}/mo`
          }
          deltaTone={endPoint.worstCaseCashFlow >= totalDebtNeeded ? 'positive' : 'negative'}
          icon={TrendingDown}
        />
      </div>

      <div className="columns">
        <section className="panel">
          <h2>Revenue Scenarios: Best, Expected & Worst Case</h2>
          <p className="muted">Driven by historical {assessment.revenueGrowthPct}% momentum & sector volatility band</p>
          <div className="chart tall">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={forecast}>
                <CartesianGrid stroke="#edf0f4" vertical={false} />
                <XAxis dataKey="month" axisLine={false} tickLine={false} />
                <YAxis axisLine={false} tickLine={false} tickFormatter={(v) => `₹${(v / 100000).toFixed(1)}L`} />
                <Tooltip formatter={(val: number) => formatINR(val)} />
                <Legend />
                <Line name="Best Case Revenue" dataKey="bestCaseRevenue" stroke="#249b6b" strokeWidth={2} strokeDasharray="4 4" dot={false} />
                <Line name="Expected Revenue" dataKey="expectedRevenue" stroke="#286bd6" strokeWidth={2.8} />
                <Line name="Worst Case Revenue" dataKey="worstCaseRevenue" stroke="#cf514c" strokeWidth={2} strokeDasharray="4 4" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="panel">
          <h2>Projected Free Cash Flow vs Required EMI + Existing Debt</h2>
          <p className="muted">Dashed line shows total monthly debt obligation ({formatINR(totalDebtNeeded)}/mo)</p>
          <div className="chart tall">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={forecast}>
                <CartesianGrid stroke="#edf0f4" vertical={false} />
                <XAxis dataKey="month" axisLine={false} tickLine={false} />
                <YAxis axisLine={false} tickLine={false} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
                <Tooltip formatter={(val: number) => formatINR(val)} />
                <Legend />
                <ReferenceLine
                  y={totalDebtNeeded}
                  stroke="#cf514c"
                  strokeDasharray="5 5"
                  label={{ value: 'Debt Service Floor', position: 'insideTopRight', fill: '#cf514c', fontSize: 10 }}
                />
                <Area name="Best Cash Flow" dataKey="bestCaseCashFlow" stroke="#249b6b" fill="#249b6b" fillOpacity={0.08} />
                <Area name="Expected Cash Flow" dataKey="expectedCashFlow" stroke="#286bd6" fill="#286bd6" fillOpacity={0.16} strokeWidth={2.5} />
                <Area name="Worst Cash Flow" dataKey="worstCaseCashFlow" stroke="#e5a72f" fill="#e5a72f" fillOpacity={0.08} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
    </>
  );
}

export function LoanStressTestingPage({
  app,
  assessment,
  onNavigate,
}: {
  app: LoanApplication;
  assessment: ComputedAssessment;
  onNavigate: (p: NavPage) => void;
}) {
  const [params, setParams] = useState<StressTestParams>({
    revenueChangePct: -20,
    expenseChangePct: 0,
    paymentDelayDays: 0,
    loanAmount: app.requestedAmount,
    tenureMonths: app.requestedTenureMonths,
    interestRatePct: assessment.proposedInterestRatePct,
  });

  useEffect(() => {
    setParams({
      revenueChangePct: -20,
      expenseChangePct: 0,
      paymentDelayDays: 0,
      loanAmount: app.requestedAmount,
      tenureMonths: app.requestedTenureMonths,
      interestRatePct: assessment.proposedInterestRatePct,
    });
  }, [app.id, app.requestedAmount, app.requestedTenureMonths, assessment.proposedInterestRatePct]);

  const result = useMemo(() => runStressSimulation(app, params), [app, params]);

  const applyPreset = (preset: 'rev20' | 'exp15' | 'delay30' | 'combined' | 'baseline') => {
    const baseLoan = {
      loanAmount: params.loanAmount,
      tenureMonths: params.tenureMonths,
      interestRatePct: params.interestRatePct,
    };
    if (preset === 'baseline') setParams({ ...baseLoan, revenueChangePct: 0, expenseChangePct: 0, paymentDelayDays: 0 });
    if (preset === 'rev20') setParams({ ...baseLoan, revenueChangePct: -20, expenseChangePct: 0, paymentDelayDays: 0 });
    if (preset === 'exp15') setParams({ ...baseLoan, revenueChangePct: 0, expenseChangePct: 15, paymentDelayDays: 0 });
    if (preset === 'delay30') setParams({ ...baseLoan, revenueChangePct: 0, expenseChangePct: 0, paymentDelayDays: 30 });
    if (preset === 'combined') setParams({ ...baseLoan, revenueChangePct: -20, expenseChangePct: 15, paymentDelayDays: 30 });
  };

  const comparisonData = [
    {
      scenario: 'Baseline',
      'Operating Cash Flow': result.baselineNetCashFlow,
      'Total Debt Service': result.totalMonthlyDebtService,
    },
    {
      scenario: 'Stressed Twin',
      'Operating Cash Flow': Math.max(0, result.stressedNetCashFlow),
      'Total Debt Service': result.totalMonthlyDebtService,
    },
  ];

  return (
    <>
      <PageHeader
        eyebrow="MODULE 07 & DIGITAL TWIN / WHAT-IF LOAN SIMULATOR"
        title={`Loan Stress Testing & Financial Digital Twin — ${app.name}`}
        desc="Simulate adverse financial shocks and adjust loan terms live to test whether the business can still repay."
        action="Proceed to Loan Decision"
        onAction={() => onNavigate('Loan Decisions')}
      />

      <section className="panel presetbar">
        <div className="presethead">
          <div>
            <b>One-Click Shock Presets</b>
            <p className="muted">Test standard underwriting downside scenarios immediately</p>
          </div>
          <div className="presetbtns">
            <button type="button" className="secondary" onClick={() => applyPreset('rev20')}>
              Revenue −20%
            </button>
            <button type="button" className="secondary" onClick={() => applyPreset('exp15')}>
              Operating Expenses +15%
            </button>
            <button type="button" className="secondary" onClick={() => applyPreset('delay30')}>
              Customer Payment Delay +30d
            </button>
            <button type="button" className="secondary dangerbtn" onClick={() => applyPreset('combined')}>
              Combined Severe Downturn
            </button>
            <button type="button" className="link" onClick={() => applyPreset('baseline')}>
              <RotateCcw size={13} /> Reset Baseline
            </button>
          </div>
        </div>
      </section>

      <div className="decisionbanner panel">
        <div className="verdictleft">
          <span className="eyebrow">CAN THIS BUSINESS STILL REPAY UNDER THIS SCENARIO?</span>
          <div className="verdicttitle">
            <h2>{result.canRepay}</h2>
            <StatusBadge value={result.canRepay} />
          </div>
          <p className="muted">
            Stressed monthly operating cash flow is <b>{formatINR(result.stressedNetCashFlow)}</b> against total debt obligations of{' '}
            <b>{formatINR(result.totalMonthlyDebtService)}/mo</b> (Net buffer:{' '}
            <b style={{ color: result.monthlyBufferAfterDebt >= 0 ? '#249b6b' : '#cf514c' }}>
              {formatINR(result.monthlyBufferAfterDebt)}/mo
            </b>
            ). Break-even revenue drop tolerance: <b>{result.breakEvenRevenueDropPct}%</b>.
          </p>
        </div>
        <div className="verdictmetrics">
          <div>
            <small>Stressed DSCR</small>
            <strong style={{ color: result.stressedDscr >= 1.2 ? '#249b6b' : result.stressedDscr >= 1.0 ? '#b7791f' : '#cf514c' }}>
              {result.stressedDscr.toFixed(2)}x
            </strong>
            <small>Baseline: {result.baselineDscr.toFixed(2)}x</small>
          </div>
          <div>
            <small>Stressed Score</small>
            <strong>{result.stressedPotentialScore}</strong>
            <small>Baseline: {assessment.potentialScore}</small>
          </div>
        </div>
      </div>

      <div className="columns">
        <section className="panel">
          <h2>Digital Twin Controls (What-If Parameters)</h2>
          <p className="muted">Adjust business shocks and loan structuring terms in real time</p>

          <div className="slidergroup">
            <div className="sliderrow">
              <div className="sliderhead">
                <label htmlFor="s-rev">Revenue Change (%)</label>
                <b>{params.revenueChangePct >= 0 ? `+${params.revenueChangePct}` : params.revenueChangePct}%</b>
              </div>
              <input
                id="s-rev"
                type="range"
                min={-50}
                max={30}
                step={5}
                value={params.revenueChangePct}
                onChange={(e) => setParams({ ...params, revenueChangePct: Number(e.target.value) })}
              />
              <small className="muted">
                Monthly Revenue: {formatINR(result.baselineMonthlyRevenue)} → {formatINR(result.stressedMonthlyRevenue)}
              </small>
            </div>

            <div className="sliderrow">
              <div className="sliderhead">
                <label htmlFor="s-exp">Operating Expenses Change (%)</label>
                <b>{params.expenseChangePct >= 0 ? `+${params.expenseChangePct}` : params.expenseChangePct}%</b>
              </div>
              <input
                id="s-exp"
                type="range"
                min={-15}
                max={40}
                step={5}
                value={params.expenseChangePct}
                onChange={(e) => setParams({ ...params, expenseChangePct: Number(e.target.value) })}
              />
              <small className="muted">
                Monthly Opex: {formatINR(result.baselineMonthlyExpenses)} → {formatINR(result.stressedMonthlyExpenses)}
              </small>
            </div>

            <div className="sliderrow">
              <div className="sliderhead">
                <label htmlFor="s-delay">Customer Payment Delay (Days)</label>
                <b>+{params.paymentDelayDays} days</b>
              </div>
              <input
                id="s-delay"
                type="range"
                min={0}
                max={60}
                step={5}
                value={params.paymentDelayDays}
                onChange={(e) => setParams({ ...params, paymentDelayDays: Number(e.target.value) })}
              />
              <small className="muted">
                Working capital cash lockup: {formatINR(result.workingCapitalLockupMonthly)}/mo
              </small>
            </div>

            <hr />

            <div className="sliderrow">
              <div className="sliderhead">
                <label htmlFor="s-amt">Proposed Loan Amount</label>
                <b>{formatINR(params.loanAmount)}</b>
              </div>
              <input
                id="s-amt"
                type="range"
                min={200000}
                max={2500000}
                step={50000}
                value={params.loanAmount}
                onChange={(e) => setParams({ ...params, loanAmount: Number(e.target.value) })}
              />
            </div>

            <div className="fields two" style={{ margin: '10px 0 0' }}>
              <label>
                Repayment Duration
                <select
                  value={params.tenureMonths}
                  onChange={(e) => setParams({ ...params, tenureMonths: Number(e.target.value) })}
                >
                  <option value={12}>12 months</option>
                  <option value={24}>24 months</option>
                  <option value={36}>36 months</option>
                  <option value={48}>48 months</option>
                  <option value={60}>60 months</option>
                </select>
              </label>
              <label>
                Interest Rate (% p.a.)
                <input
                  type="number"
                  step="0.25"
                  min={8}
                  max={24}
                  value={params.interestRatePct}
                  onChange={(e) => setParams({ ...params, interestRatePct: Number(e.target.value) })}
                />
              </label>
            </div>
          </div>
        </section>

        <section className="panel">
          <h2>Repayment Capacity: Baseline vs Stressed Twin</h2>
          <p className="muted">
            Proposed EMI: {formatINR(result.proposedMonthlyEmi)}/mo + Existing Debt: {formatINR(result.existingMonthlyDebt)}/mo = {formatINR(result.totalMonthlyDebtService)}/mo
          </p>
          <div className="chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparisonData}>
                <CartesianGrid stroke="#edf0f4" vertical={false} />
                <XAxis dataKey="scenario" axisLine={false} tickLine={false} />
                <YAxis axisLine={false} tickLine={false} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
                <Tooltip formatter={(val: number) => formatINR(val)} />
                <Legend />
                <Bar dataKey="Operating Cash Flow" fill="#286bd6" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Total Debt Service" fill="#cf514c" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="kvlist" style={{ marginTop: 14 }}>
            <div className="kvrow">
              <span>Baseline Monthly Operating Cash</span>
              <b>{formatINR(result.baselineNetCashFlow)}</b>
            </div>
            <div className="kvrow">
              <span>Stressed Monthly Operating Cash</span>
              <b>{formatINR(result.stressedNetCashFlow)}</b>
            </div>
            <div className="kvrow">
              <span>Total Required Monthly Debt Service</span>
              <b>{formatINR(result.totalMonthlyDebtService)}</b>
            </div>
            <div className="kvrow">
              <span>Net Monthly Surplus / (Shortfall)</span>
              <b style={{ color: result.monthlyBufferAfterDebt >= 0 ? '#249b6b' : '#cf514c' }}>
                {formatINR(result.monthlyBufferAfterDebt)}
              </b>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}

export function ExplainableAIPage({
  app,
  assessment,
  onInspectEvidence,
  onNavigate,
}: {
  app: LoanApplication;
  assessment: ComputedAssessment;
  onInspectEvidence: (docType: DocType, title: string, body: string) => void;
  onNavigate: (p: NavPage) => void;
}) {
  const positiveDrivers = assessment.contributions.filter((c) => c.pointsImpact >= 0);
  const negativeDrivers = assessment.contributions.filter((c) => c.pointsImpact < 0);

  return (
    <>
      <PageHeader
        eyebrow="MODULE 04 & EVIDENCE-LINKED AI / EXPLAINABLE AI"
        title={`Why Did ${app.name} Score ${assessment.potentialScore}/100?`}
        desc="Plain-language underwriting narrative with every positive and negative driver linked to its exact calculation and source document."
        action="Open Loan Decision Engine"
        onAction={() => onNavigate('Loan Decisions')}
      />

      <div className="columns">
        <section className="panel">
          <span className="eyebrow">PLAIN-LANGUAGE EXPLANATION</span>
          <div className="big-number">
            {assessment.potentialScore}
            <small>/100</small>
          </div>
          <StatusBadge value={`${assessment.riskTier} Risk · ${assessment.recommendation}`} />
          <p style={{ marginTop: 14, fontSize: 12, lineHeight: 1.6, color: '#29364b' }}>
            {assessment.plainSummary}
          </p>
          <hr />
          <div className="kvlist compact">
            <div className="kvrow">
              <span>Model Baseline Score</span>
              <b>{assessment.baselineScore.toFixed(1)} pts</b>
            </div>
            <div className="kvrow">
              <span>Net Feature Adjustments</span>
              <b>
                {assessment.potentialScore - assessment.baselineScore >= 0 ? '+' : ''}
                {(assessment.potentialScore - assessment.baselineScore).toFixed(1)} pts
              </b>
            </div>
            <div className="kvrow">
              <span>Final Business Potential Score</span>
              <b>{assessment.potentialScore} / 100</b>
            </div>
          </div>
        </section>

        <section className="panel">
          <h2>What Information Is Missing or Needs Clarification?</h2>
          {assessment.missingInfoWarnings.length === 0 ? (
            <div className="notice positive">
              <CheckCircle2 size={16} aria-hidden="true" />
              <div>
                <b>Complete Evidence Dossier</b>
                <p>All 4 core financial documents (Bank Statement, GST, ITR, Balance Sheet) are uploaded and verified.</p>
              </div>
            </div>
          ) : (
            <div className="stack">
              {assessment.missingInfoWarnings.map((w, i) => (
                <div className="notice warning" key={i}>
                  <ShieldAlert size={16} aria-hidden="true" />
                  <span>{w}</span>
                </div>
              ))}
            </div>
          )}

          {assessment.riskWarnings.length > 0 && (
            <>
              <h3 style={{ marginTop: 16 }}>Active Risk Warnings</h3>
              {assessment.riskWarnings.map((rw, idx) => (
                <div className="notice danger" key={idx}>
                  <AlertCircle size={15} aria-hidden="true" />
                  <span>{rw}</span>
                </div>
              ))}
            </>
          )}
        </section>
      </div>

      <section className="panel">
        <div className="sectiontop">
          <div>
            <h2>Evidence-Linked Factor Attribution (SHAP-Style)</h2>
            <p>Click any source document pill to inspect the underlying OCR line items and verification notes.</p>
          </div>
        </div>

        <div className="columns" style={{ marginBottom: 0 }}>
          <div>
            <h3 className="grouphead positive">
              <TrendingUp size={15} /> Factors That Increased the Score ({positiveDrivers.length})
            </h3>
            {positiveDrivers.length === 0 && <p className="muted">No positive factor adjustments above baseline.</p>}
            {positiveDrivers.map((c) => (
              <div className="contribution carded" key={c.id}>
                <div>
                  <b>{c.factor}</b>
                  <strong className="positive">+{c.pointsImpact.toFixed(1)} pts</strong>
                </div>
                <div className="bar">
                  <i className="positive" style={{ width: `${Math.min(100, (Math.abs(c.pointsImpact) / 10) * 100)}%` }} />
                </div>
                <p className="xaidetail">{c.plainExplanation}</p>
                <div className="evidencelinks">
                  <span>
                    Metric: <b>{c.linkedMetricLabel} = {c.linkedMetricValue}</b>
                  </span>
                  <span>
                    Calc: <code>{c.calculation}</code>
                  </span>
                </div>
                <button
                  type="button"
                  className="docpill clickable"
                  onClick={() => onInspectEvidence(c.sourceDocType, c.factor, c.plainExplanation)}
                >
                  <FileSearch size={13} /> {c.sourceDocument}
                </button>
              </div>
            ))}
          </div>

          <div>
            <h3 className="grouphead negative">
              <TrendingDown size={15} /> Factors That Reduced the Score ({negativeDrivers.length})
            </h3>
            {negativeDrivers.length === 0 && <p className="muted">All 5 dimensions scored at or above baseline.</p>}
            {negativeDrivers.map((c) => (
              <div className="contribution carded" key={c.id}>
                <div>
                  <b>{c.factor}</b>
                  <strong className="negative">{c.pointsImpact.toFixed(1)} pts</strong>
                </div>
                <div className="bar">
                  <i className="negative" style={{ width: `${Math.min(100, (Math.abs(c.pointsImpact) / 10) * 100)}%` }} />
                </div>
                <p className="xaidetail">{c.plainExplanation}</p>
                <div className="evidencelinks">
                  <span>
                    Metric: <b>{c.linkedMetricLabel} = {c.linkedMetricValue}</b>
                  </span>
                  <span>
                    Calc: <code>{c.calculation}</code>
                  </span>
                </div>
                <button
                  type="button"
                  className="docpill clickable"
                  onClick={() => onInspectEvidence(c.sourceDocType, c.factor, c.plainExplanation)}
                >
                  <FileSearch size={13} /> {c.sourceDocument}
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="notice" style={{ marginTop: 16 }}>
          <Info size={15} aria-hidden="true" />
          <span>
            SHAP-style attributions describe how each verified metric shifted the score relative to a 60.0 baseline. Final credit authority always remains with an authorized human reviewer.
          </span>
        </div>
      </section>
    </>
  );
}
