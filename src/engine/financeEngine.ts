import {
  ComputedAssessment,
  DocType,
  EvidenceMetric,
  ExplainableContribution,
  ForecastPoint,
  LoanApplication,
  ScoreFactor,
  StressTestParams,
  StressTestResult,
} from '../types';

export function formatINR(amount: number): string {
  const rounded = Math.round(amount);
  const abs = Math.abs(rounded);
  const sign = rounded < 0 ? '-' : '';
  return `${sign}₹${abs.toLocaleString('en-IN')}`;
}

export function formatINRLakhs(amount: number): string {
  const lakhs = amount / 100000;
  if (Math.abs(lakhs) >= 100) {
    return `₹${(amount / 10000000).toFixed(2)} Cr`;
  }
  return `₹${lakhs.toFixed(2)}L`;
}

/** Standard reducing-balance monthly EMI calculation. */
export function calculateMonthlyEmi(principal: number, annualRatePct: number, tenureMonths: number): number {
  if (principal <= 0 || tenureMonths <= 0) return 0;
  const r = annualRatePct / 12 / 100;
  if (r <= 0) return principal / tenureMonths;
  const pow = Math.pow(1 + r, tenureMonths);
  return (principal * r * pow) / (pow - 1);
}

/** Inverse EMI formula: maximum principal supported by a target monthly EMI. */
export function maxPrincipalFromEmi(monthlyEmi: number, annualRatePct: number, tenureMonths: number): number {
  if (monthlyEmi <= 0 || tenureMonths <= 0) return 0;
  const r = annualRatePct / 12 / 100;
  if (r <= 0) return monthlyEmi * tenureMonths;
  const pow = Math.pow(1 + r, tenureMonths);
  return (monthlyEmi * (pow - 1)) / (r * pow);
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function findDocLabel(app: LoanApplication, type: DocType, fallback: string): string {
  const doc = app.documents.find((d) => d.type === type);
  if (!doc || doc.status === 'Missing') return `${fallback} (Estimated / Missing Upload)`;
  return `${doc.label} · ${doc.fileName}`;
}

export function computeCompleteness(app: LoanApplication): {
  completenessPct: number;
  missingDocs: LoanApplication['documents'];
  verifiedDocsCount: number;
  totalRequiredDocs: number;
} {
  const profileChecks = [
    Boolean(app.name.trim()),
    Boolean(app.registrationNumber.trim()),
    Boolean(app.gstin.trim()),
    Boolean(app.sector.trim()),
    Boolean(app.cityState.trim()),
    app.businessAgeYears > 0,
    Boolean(app.founderName.trim()),
    app.founderExperienceYears > 0,
    app.requestedAmount > 0,
    Boolean(app.loanPurpose.trim()),
    app.requestedTenureMonths > 0,
    app.ledger.annualRevenue > 0,
  ];
  const profileScore = profileChecks.filter(Boolean).length / profileChecks.length;
  const totalRequiredDocs = app.documents.length || 4;
  const verifiedDocsCount = app.documents.filter((d) => d.status !== 'Missing').length;
  const missingDocs = app.documents.filter((d) => d.status === 'Missing');
  const docScore = verifiedDocsCount / totalRequiredDocs;
  const completenessPct = Math.round((profileScore * 0.45 + docScore * 0.55) * 100);
  return { completenessPct, missingDocs, verifiedDocsCount, totalRequiredDocs };
}

export function assessApplication(app: LoanApplication): ComputedAssessment {
  const { ledger } = app;
  const { completenessPct, missingDocs, verifiedDocsCount, totalRequiredDocs } = computeCompleteness(app);

  const history = ledger.monthlyHistory;
  const nMonths = history.length || 1;
  const avgMonthlyRev =
    history.length > 0
      ? history.reduce((acc, m) => acc + m.revenue, 0) / nMonths
      : ledger.monthlyRevenueAvg;
  const avgMonthlyExp =
    history.length > 0
      ? history.reduce((acc, m) => acc + m.expenses, 0) / nMonths
      : ledger.monthlyExpensesAvg;
  const avgMonthlyCashInflow =
    history.length > 0
      ? history.reduce((acc, m) => acc + m.operatingCashInflow, 0) / nMonths
      : Math.max(0, avgMonthlyRev - avgMonthlyExp);

  // 1. Revenue growth trend (compare recent 3 months avg vs first 3 months avg)
  let revenueGrowthPct = 0;
  let firstWindowAvg = avgMonthlyRev;
  let recentWindowAvg = avgMonthlyRev;
  if (history.length >= 6) {
    const first3 = history.slice(0, 3);
    const last3 = history.slice(-3);
    firstWindowAvg = first3.reduce((s, x) => s + x.revenue, 0) / 3;
    recentWindowAvg = last3.reduce((s, x) => s + x.revenue, 0) / 3;
    revenueGrowthPct = firstWindowAvg > 0 ? ((recentWindowAvg - firstWindowAvg) / firstWindowAvg) * 100 : 0;
  }

  // 2. Net Profit Margin (%)
  const annualRev = ledger.annualRevenue > 0 ? ledger.annualRevenue : avgMonthlyRev * 12;
  const annualNetProfit =
    ledger.netProfitAnnual !== 0 ? ledger.netProfitAnnual : (avgMonthlyRev - avgMonthlyExp) * 12;
  const netProfitMarginPct = annualRev > 0 ? (annualNetProfit / annualRev) * 100 : 0;

  // 3. Cash flow stability (1 - Coefficient of Variation of monthly operating cash inflow)
  const cashMean = avgMonthlyCashInflow;
  const cashVariance =
    history.length > 1
      ? history.reduce((sum, m) => sum + Math.pow(m.operatingCashInflow - cashMean, 2), 0) / history.length
      : 0;
  const cashStdDev = Math.sqrt(cashVariance);
  const cashCv = cashMean > 0 ? cashStdDev / cashMean : 1;
  const positiveMonthsCount = history.filter((m) => m.operatingCashInflow > m.debtService).length;
  const cashFlowStabilityScore = Math.round(
    clamp((1 - cashCv * 1.15) * 82 + (positiveMonthsCount / nMonths) * 18, 18, 97)
  );

  // 4. Current Ratio
  const currentRatio =
    ledger.currentLiabilities > 0 ? ledger.currentAssets / ledger.currentLiabilities : 2.0;

  // 5. Existing Debt-to-Income (Monthly Debt / Monthly Operating Income) & Proposed Debt Service
  const monthlyOperatingIncome = Math.max(1, avgMonthlyCashInflow);
  const existingDtiPct = (ledger.existingMonthlyDebt / monthlyOperatingIncome) * 100;

  // Determine tentative risk-adjusted interest rate before final score refinement
  const preliminaryStrength =
    (netProfitMarginPct >= 14 ? 1 : 0) +
    (currentRatio >= 1.35 ? 1 : 0) +
    (cashFlowStabilityScore >= 72 ? 1 : 0) +
    (existingDtiPct <= 35 ? 1 : 0);

  const proposedInterestRatePct =
    preliminaryStrength >= 4
      ? 11.5
      : preliminaryStrength === 3
      ? 12.75
      : preliminaryStrength === 2
      ? 14.25
      : 16.5;

  const tenure = app.requestedTenureMonths || 36;
  const proposedMonthlyEmi = calculateMonthlyEmi(app.requestedAmount, proposedInterestRatePct, tenure);
  const totalMonthlyDebtService = ledger.existingMonthlyDebt + proposedMonthlyEmi;
  const dscr = totalMonthlyDebtService > 0 ? monthlyOperatingIncome / totalMonthlyDebtService : 0;
  const totalDtiPct = (totalMonthlyDebtService / monthlyOperatingIncome) * 100;

  // Sub-scores (0-100) for the 5 Business Potential Dimensions
  const revenueGrowthScore = Math.round(clamp(55 + revenueGrowthPct * 1.65, 20, 96));
  const debtRepaymentScore = Math.round(
    clamp(dscr * 44 - Math.max(0, totalDtiPct - 45) * 0.65, 15, 96)
  );
  const businessStabilityScore = Math.round(
    clamp(
      36 +
        Math.min(app.businessAgeYears, 10) * 3.4 +
        Math.min(app.founderExperienceYears, 12) * 1.5 +
        (ledger.gstFilingConsistencyPct - 75) * 0.45 -
        missingDocs.length * 4,
      20,
      96
    )
  );
  const financialHealthScore = Math.round(
    clamp(
      35 +
        clamp(netProfitMarginPct, -10, 30) * 1.45 +
        clamp((currentRatio - 0.8) * 22, 0, 26) +
        clamp((ledger.cashAndBankBalance / Math.max(1, totalMonthlyDebtService)) * 2.5, 0, 12),
      18,
      96
    )
  );

  const factors: ScoreFactor[] = [
    {
      key: 'cashFlowStability',
      label: 'Cash flow stability',
      score: cashFlowStabilityScore,
      weightPct: 25,
      summary: `CV ${(cashCv * 100).toFixed(1)}% across ${nMonths}M · ${positiveMonthsCount}/${nMonths} positive months`,
    },
    {
      key: 'revenueGrowth',
      label: 'Revenue growth',
      score: revenueGrowthScore,
      weightPct: 20,
      summary: `${revenueGrowthPct >= 0 ? '+' : ''}${revenueGrowthPct.toFixed(1)}% momentum (recent 3M vs baseline 3M)`,
    },
    {
      key: 'debtRepaymentCapacity',
      label: 'Debt repayment capacity',
      score: debtRepaymentScore,
      weightPct: 25,
      summary: `DSCR ${dscr.toFixed(2)}x including proposed EMI of ${formatINR(proposedMonthlyEmi)}/mo`,
    },
    {
      key: 'businessStability',
      label: 'Business stability',
      score: businessStabilityScore,
      weightPct: 15,
      summary: `${app.businessAgeYears} yrs vintage · ${ledger.gstFilingConsistencyPct}% GST compliance`,
    },
    {
      key: 'financialHealth',
      label: 'Financial health',
      score: financialHealthScore,
      weightPct: 15,
      summary: `${netProfitMarginPct.toFixed(1)}% net margin · ${currentRatio.toFixed(2)}x current ratio`,
    },
  ];

  const weightedScore = factors.reduce((sum, f) => sum + (f.score * f.weightPct) / 100, 0);
  const potentialScore = round1(clamp(weightedScore, 10, 98));
  const riskTier: 'Low' | 'Moderate' | 'High' =
    potentialScore >= 75 ? 'Low' : potentialScore >= 55 ? 'Moderate' : 'High';

  // Logistic mapping from potentialScore -> illustrative 12M default probability
  const defaultProbabilityPct = round1(clamp(Math.exp((52 - potentialScore) / 14) * 4.5, 0.8, 38.0));

  // Build Evidence-Linked Metrics (every metric shows exact calculation + source doc)
  const bankDoc = findDocLabel(app, 'bank_statement', 'Bank Statement (12M)');
  const gstDoc = findDocLabel(app, 'gst_returns', 'GST Returns (GSTR-3B)');
  const itrDoc = findDocLabel(app, 'itr', 'Income Tax Return (ITR)');
  const bsDoc = findDocLabel(app, 'balance_sheet', 'Balance Sheet & P&L');

  const metrics: EvidenceMetric[] = [
    {
      id: 'net_profit_margin',
      label: 'Net Profit Margin',
      valueDisplay: `${netProfitMarginPct.toFixed(1)}%`,
      numericValue: round1(netProfitMarginPct),
      unit: '%',
      benchmark: '≥ 12.0%',
      health: netProfitMarginPct >= 14 ? 'strong' : netProfitMarginPct >= 8 ? 'moderate' : 'weak',
      formula: '(Annual Net Profit ÷ Annual Revenue) × 100',
      calculationSteps: `(${formatINR(annualNetProfit)} ÷ ${formatINR(annualRev)}) × 100 = ${netProfitMarginPct.toFixed(2)}%`,
      sourceDoc: bsDoc,
      sourceDocType: 'balance_sheet',
      sourceExcerpt: `Audited P&L reported Revenue ${formatINR(annualRev)}, Operating & Admin Costs ${formatINR(annualRev - annualNetProfit)}, Net Profit ${formatINR(annualNetProfit)}.`,
    },
    {
      id: 'dscr',
      label: 'Debt Service Coverage (DSCR)',
      valueDisplay: `${dscr.toFixed(2)}x`,
      numericValue: Number(dscr.toFixed(2)),
      unit: 'x',
      benchmark: '≥ 1.35x',
      health: dscr >= 1.5 ? 'strong' : dscr >= 1.2 ? 'moderate' : 'weak',
      formula: 'Avg Monthly Operating Cash Inflow ÷ (Existing Debt + Proposed EMI)',
      calculationSteps: `${formatINR(avgMonthlyCashInflow)} ÷ (${formatINR(ledger.existingMonthlyDebt)} + ${formatINR(proposedMonthlyEmi)}) = ${dscr.toFixed(2)}x`,
      sourceDoc: bankDoc,
      sourceDocType: 'bank_statement',
      sourceExcerpt: `12M Bank inflow average ${formatINR(avgMonthlyCashInflow)}/mo after operating outflows; existing EMI debits ${formatINR(ledger.existingMonthlyDebt)}/mo.`,
    },
    {
      id: 'dti',
      label: 'Existing Debt-to-Income Ratio',
      valueDisplay: `${existingDtiPct.toFixed(1)}%`,
      numericValue: round1(existingDtiPct),
      unit: '%',
      benchmark: '≤ 35.0%',
      health: existingDtiPct <= 30 ? 'strong' : existingDtiPct <= 45 ? 'moderate' : 'weak',
      formula: '(Existing Monthly Debt ÷ Monthly Operating Cash Income) × 100',
      calculationSteps: `(${formatINR(ledger.existingMonthlyDebt)} ÷ ${formatINR(avgMonthlyCashInflow)}) × 100 = ${existingDtiPct.toFixed(1)}% (Post-loan: ${totalDtiPct.toFixed(1)}%)`,
      sourceDoc: bankDoc,
      sourceDocType: 'bank_statement',
      sourceExcerpt: `Recurring lender ECS/NACH debits totaling ${formatINR(ledger.existingMonthlyDebt)}/mo matched against ${formatINR(avgMonthlyCashInflow)}/mo operating surplus.`,
    },
    {
      id: 'cash_stability',
      label: 'Cash Flow Stability Index',
      valueDisplay: `${cashFlowStabilityScore}/100`,
      numericValue: cashFlowStabilityScore,
      unit: '/100',
      benchmark: '≥ 72/100',
      health: cashFlowStabilityScore >= 75 ? 'strong' : cashFlowStabilityScore >= 58 ? 'moderate' : 'weak',
      formula: '(1 − 1.15 × σ/μ) × 82 + (Positive Months ÷ Total Months) × 18',
      calculationSteps: `Mean μ = ${formatINR(cashMean)}, StdDev σ = ${formatINR(cashStdDev)} (CV ${(cashCv * 100).toFixed(1)}%), ${positiveMonthsCount}/${nMonths} covered months → ${cashFlowStabilityScore}/100`,
      sourceDoc: bankDoc,
      sourceDocType: 'bank_statement',
      sourceExcerpt: `Derived across ${nMonths} monthly closing operating cash snapshots from primary current account.`,
    },
    {
      id: 'current_ratio',
      label: 'Current Ratio (Liquidity)',
      valueDisplay: `${currentRatio.toFixed(2)}x`,
      numericValue: Number(currentRatio.toFixed(2)),
      unit: 'x',
      benchmark: '≥ 1.25x',
      health: currentRatio >= 1.4 ? 'strong' : currentRatio >= 1.1 ? 'moderate' : 'weak',
      formula: 'Current Assets ÷ Current Liabilities',
      calculationSteps: `${formatINR(ledger.currentAssets)} ÷ ${formatINR(ledger.currentLiabilities)} = ${currentRatio.toFixed(2)}x`,
      sourceDoc: bsDoc,
      sourceDocType: 'balance_sheet',
      sourceExcerpt: `Schedule of Current Assets (${formatINR(ledger.currentAssets)} incl. ${formatINR(ledger.cashAndBankBalance)} cash) vs Current Liabilities (${formatINR(ledger.currentLiabilities)}).`,
    },
    {
      id: 'revenue_momentum',
      label: 'Revenue Trend (Recent vs Base)',
      valueDisplay: `${revenueGrowthPct >= 0 ? '+' : ''}${revenueGrowthPct.toFixed(1)}%`,
      numericValue: round1(revenueGrowthPct),
      unit: '%',
      benchmark: '≥ +5.0%',
      health: revenueGrowthPct >= 6 ? 'strong' : revenueGrowthPct >= 0 ? 'moderate' : 'weak',
      formula: '((Recent 3M Avg Revenue − Base 3M Avg Revenue) ÷ Base 3M Avg) × 100',
      calculationSteps: `((${formatINR(recentWindowAvg)} − ${formatINR(firstWindowAvg)}) ÷ ${formatINR(firstWindowAvg)}) × 100 = ${revenueGrowthPct >= 0 ? '+' : ''}${revenueGrowthPct.toFixed(1)}%`,
      sourceDoc: gstDoc,
      sourceDocType: 'gst_returns',
      sourceExcerpt: `GSTR-3B taxable outward supplies reconciled with bank credits (${ledger.gstFilingConsistencyPct}% on-time filing rate).`,
    },
    {
      id: 'existing_debt',
      label: 'Existing Debt Obligations',
      valueDisplay: `${formatINR(ledger.existingMonthlyDebt)}/mo`,
      numericValue: ledger.existingMonthlyDebt,
      unit: '₹/mo',
      benchmark: `≤ ${formatINR(avgMonthlyCashInflow * 0.35)}`,
      health: existingDtiPct <= 30 ? 'strong' : existingDtiPct <= 45 ? 'moderate' : 'weak',
      formula: 'Sum of Active Term Loan EMIs + Working Capital Interest',
      calculationSteps: `${formatINR(ledger.existingMonthlyDebt)}/mo × 12 = ${formatINR(ledger.existingMonthlyDebt * 12)}/yr annual obligation`,
      sourceDoc: itrDoc,
      sourceDocType: 'itr',
      sourceExcerpt: `ITR Computation & Bank ECS schedule showing ${formatINR(ledger.existingMonthlyDebt * 12)} annual debt servicing.`,
    },
  ];

  // Explainable AI: decompose potentialScore relative to baselineScore = 60.0
  const baselineScore = 60.0;
  const rawDeltas = [
    {
      id: 'exp_cashflow',
      factor: 'Cash Flow Stability',
      raw: ((cashFlowStabilityScore - 60) * 25) / 100,
      plainExplanation:
        cashFlowStabilityScore >= 72
          ? `Consistent monthly cash inflows (${positiveMonthsCount}/${nMonths} months above debt needs) lower repayment disruption risk.`
          : `Monthly cash inflows fluctuate (CV ${(cashCv * 100).toFixed(1)}%), reducing predictability of monthly EMI coverage.`,
      linkedMetricLabel: 'Cash Flow Stability Index',
      linkedMetricValue: `${cashFlowStabilityScore}/100`,
      calculation: `(Score ${cashFlowStabilityScore} − 60 baseline) × 25% weight`,
      sourceDocument: bankDoc,
      sourceDocType: 'bank_statement' as DocType,
    },
    {
      id: 'exp_dscr',
      factor: 'Debt Repayment Capacity (DSCR)',
      raw: ((debtRepaymentScore - 60) * 25) / 100,
      plainExplanation:
        dscr >= 1.35
          ? `Operating cash surplus of ${formatINR(avgMonthlyCashInflow)}/mo comfortably covers existing debt + proposed EMI (${dscr.toFixed(2)}x).`
          : `Combined debt service of ${formatINR(totalMonthlyDebtService)}/mo leaves a narrow buffer (${dscr.toFixed(2)}x DSCR).`,
      linkedMetricLabel: 'Debt Service Coverage (DSCR)',
      linkedMetricValue: `${dscr.toFixed(2)}x`,
      calculation: `(Score ${debtRepaymentScore} − 60 baseline) × 25% weight`,
      sourceDocument: bankDoc,
      sourceDocType: 'bank_statement' as DocType,
    },
    {
      id: 'exp_growth',
      factor: 'Revenue Momentum & Scale',
      raw: ((revenueGrowthScore - 60) * 20) / 100,
      plainExplanation:
        revenueGrowthPct >= 5
          ? `Recent 3-month revenue grew ${revenueGrowthPct.toFixed(1)}% over the earlier baseline, supporting future repayment headroom.`
          : revenueGrowthPct >= 0
          ? `Revenue is flat (${revenueGrowthPct.toFixed(1)}%), indicating steady but non-expanding top-line capacity.`
          : `Recent revenue contracted by ${Math.abs(revenueGrowthPct).toFixed(1)}%, weakening future debt service cushion.`,
      linkedMetricLabel: 'Revenue Trend',
      linkedMetricValue: `${revenueGrowthPct >= 0 ? '+' : ''}${revenueGrowthPct.toFixed(1)}%`,
      calculation: `(Score ${revenueGrowthScore} − 60 baseline) × 20% weight`,
      sourceDocument: gstDoc,
      sourceDocType: 'gst_returns' as DocType,
    },
    {
      id: 'exp_health',
      factor: 'Profitability & Liquidity Health',
      raw: ((financialHealthScore - 60) * 15) / 100,
      plainExplanation:
        netProfitMarginPct >= 12 && currentRatio >= 1.25
          ? `Healthy ${netProfitMarginPct.toFixed(1)}% net margin and ${currentRatio.toFixed(2)}x current ratio provide balance-sheet resilience.`
          : `Net margin (${netProfitMarginPct.toFixed(1)}%) or liquidity (${currentRatio.toFixed(2)}x) sits below the preferred lending benchmark.`,
      linkedMetricLabel: 'Net Margin & Current Ratio',
      linkedMetricValue: `${netProfitMarginPct.toFixed(1)}% / ${currentRatio.toFixed(2)}x`,
      calculation: `(Score ${financialHealthScore} − 60 baseline) × 15% weight`,
      sourceDocument: bsDoc,
      sourceDocType: 'balance_sheet' as DocType,
    },
    {
      id: 'exp_stability',
      factor: 'Operating Vintage & Compliance',
      raw: ((businessStabilityScore - 60) * 15) / 100,
      plainExplanation:
        businessStabilityScore >= 65
          ? `${app.businessAgeYears} years of operations and ${ledger.gstFilingConsistencyPct}% GST compliance verify business durability.`
          : `Shorter operating history (${app.businessAgeYears} yrs) or ${missingDocs.length} missing verification documents limit certainty.`,
      linkedMetricLabel: 'Business Stability & Docs',
      linkedMetricValue: `${app.businessAgeYears} yrs · ${verifiedDocsCount}/${totalRequiredDocs} docs`,
      calculation: `(Score ${businessStabilityScore} − 60 baseline) × 15% weight`,
      sourceDocument: missingDocs.length > 0 ? `${missingDocs.map((d) => d.label).join(', ')} (Missing)` : itrDoc,
      sourceDocType: 'itr' as DocType,
    },
  ];

  const contributions: ExplainableContribution[] = rawDeltas
    .map((d) => ({
      id: d.id,
      factor: d.factor,
      pointsImpact: round1(d.raw),
      direction: (d.raw >= 0 ? 'positive' : 'negative') as 'positive' | 'negative',
      plainExplanation: d.plainExplanation,
      linkedMetricLabel: d.linkedMetricLabel,
      linkedMetricValue: d.linkedMetricValue,
      calculation: `${d.calculation} = ${d.raw >= 0 ? '+' : ''}${d.raw.toFixed(1)} pts`,
      sourceDocument: d.sourceDocument,
      sourceDocType: d.sourceDocType,
    }))
    .sort((a, b) => Math.abs(b.pointsImpact) - Math.abs(a.pointsImpact));

  // Repayment capacity & Suggested Loan Amount (target minimum 1.35x DSCR)
  const maxSafeTotalDebtService = avgMonthlyCashInflow / 1.35;
  const maxSafeMonthlyEmi = Math.max(0, maxSafeTotalDebtService - ledger.existingMonthlyDebt);
  const suggestedTenureMonths = dscr < 1.25 && tenure < 48 ? 48 : tenure;
  const maxSupportableLoan = Math.round(
    maxPrincipalFromEmi(maxSafeMonthlyEmi, proposedInterestRatePct, suggestedTenureMonths) / 25000
  ) * 25000;
  const suggestedLoanAmount = Math.max(
    0,
    Math.min(app.requestedAmount, maxSupportableLoan)
  );

  // Risk warnings & missing info warnings
  const riskWarnings: string[] = [];
  if (dscr < 1.25) riskWarnings.push(`Tight Debt Service Coverage (${dscr.toFixed(2)}x < 1.25x safety threshold).`);
  if (totalDtiPct > 55) riskWarnings.push(`Post-loan Debt-to-Income reaches ${totalDtiPct.toFixed(1)}%, leaving low cushion.`);
  if (currentRatio < 1.2) riskWarnings.push(`Current ratio (${currentRatio.toFixed(2)}x) signals tight short-term liquidity.`);
  if (ledger.receivableDays > 45) riskWarnings.push(`Elevated receivable cycle (${ledger.receivableDays} days) increases delay vulnerability.`);
  if (revenueGrowthPct < 0) riskWarnings.push(`Recent revenue declined ${Math.abs(revenueGrowthPct).toFixed(1)}%.`);

  const missingInfoWarnings = missingDocs.map(
    (d) => `${d.label} is not uploaded yet — reduces verification confidence and lowers stability score.`
  );
  if (ledger.gstFilingConsistencyPct < 90) {
    missingInfoWarnings.push(
      `GST filing consistency is ${ledger.gstFilingConsistencyPct}% — clarify delayed return periods before final sanction.`
    );
  }

  // Decision Engine recommendation
  let recommendation: ComputedAssessment['recommendation'] = 'Manual Review';
  let recommendationReason = '';
  if (potentialScore >= 75 && dscr >= 1.35 && missingDocs.length === 0) {
    recommendation = 'Recommended Approval';
    recommendationReason = `${app.name} scores ${potentialScore}/100 with ${dscr.toFixed(2)}x DSCR, complete verified documents, and strong repayment capacity up to ${formatINR(suggestedLoanAmount)}.`;
  } else if (potentialScore < 55 || dscr < 1.05) {
    recommendation = 'Recommended Rejection';
    recommendationReason = `Potential score (${potentialScore}/100) and stressed repayment coverage (${dscr.toFixed(2)}x DSCR) indicate high default vulnerability at requested terms.`;
  } else {
    recommendation = 'Manual Review';
    recommendationReason =
      missingDocs.length > 0
        ? `Score is ${potentialScore}/100, but ${missingDocs.length} required document(s) (${missingDocs.map((m) => m.label).join(', ')}) are missing for full underwriting clearance.`
        : `Score is ${potentialScore}/100 with moderate buffer (${dscr.toFixed(2)}x DSCR). Reviewer should inspect stress test resilience and consider ${formatINR(suggestedLoanAmount)} over ${suggestedTenureMonths} months.`;
  }

  const topPos = contributions.filter((c) => c.pointsImpact > 0).slice(0, 2).map((c) => c.factor);
  const topNeg = contributions.filter((c) => c.pointsImpact < 0).slice(0, 2).map((c) => c.factor);
  const plainSummary = `${app.name} received a Business Potential Score of ${potentialScore}/100 (${riskTier} Risk). ${
    topPos.length ? `Score was lifted primarily by ${topPos.join(' and ')}. ` : ''
  }${
    topNeg.length ? `Score was held back by ${topNeg.join(' and ')}. ` : ''
  }${
    missingDocs.length > 0
      ? `${missingDocs.length} supporting document(s) remain missing.`
      : 'All 4 core financial documents are verified.'
  }`;

  return {
    completenessPct,
    missingDocs,
    verifiedDocsCount,
    totalRequiredDocs,
    metrics,
    revenueGrowthPct: round1(revenueGrowthPct),
    netProfitMarginPct: round1(netProfitMarginPct),
    dtiPct: round1(existingDtiPct),
    dscr: Number(dscr.toFixed(2)),
    currentRatio: Number(currentRatio.toFixed(2)),
    cashFlowStabilityScore,
    potentialScore,
    riskTier,
    defaultProbabilityPct,
    factors,
    baselineScore,
    contributions,
    plainSummary,
    missingInfoWarnings,
    proposedMonthlyEmi: Math.round(proposedMonthlyEmi),
    proposedInterestRatePct,
    maxSafeMonthlyEmi: Math.round(maxSafeMonthlyEmi),
    suggestedLoanAmount,
    suggestedTenureMonths,
    recommendation,
    recommendationReason,
    riskWarnings,
  };
}

/** Module 07 + Distinguishing Features A & C: Business Financial Digital Twin Stress Test */
export function runStressSimulation(app: LoanApplication, params: StressTestParams): StressTestResult {
  const { ledger } = app;
  const history = ledger.monthlyHistory;
  const n = history.length || 1;
  const baseRev =
    history.length > 0
      ? history.reduce((s, m) => s + m.revenue, 0) / n
      : ledger.monthlyRevenueAvg;
  const baseExp =
    history.length > 0
      ? history.reduce((s, m) => s + m.expenses, 0) / n
      : ledger.monthlyExpensesAvg;
  const baseCashFlow =
    history.length > 0
      ? history.reduce((s, m) => s + m.operatingCashInflow, 0) / n
      : Math.max(0, baseRev - baseExp);

  const stressedRev = baseRev * (1 + params.revenueChangePct / 100);
  // Variable COGS (~50% of expenses) scales with revenue volume; fixed opex (~50%) scales with expenseChangePct
  const variableBaseExp = baseExp * 0.5;
  const fixedBaseExp = baseExp * 0.5;
  const stressedVariableExp = variableBaseExp * (1 + params.revenueChangePct / 100);
  const stressedFixedExp = fixedBaseExp * (1 + params.expenseChangePct / 100);
  const stressedExp = stressedVariableExp + stressedFixedExp;

  // Payment delay ties up working capital liquidity (~6% monthly cash drag per 30 days delayed)
  const workingCapitalLockupMonthly =
    params.paymentDelayDays > 0 ? stressedRev * (params.paymentDelayDays / 30) * 0.06 : 0;

  // Compute delta from baseline operating cash flow
  const revDelta = stressedRev - baseRev;
  const expDelta = stressedExp - baseExp;
  const stressedNetCashFlow = baseCashFlow + revDelta - expDelta - workingCapitalLockupMonthly;

  const proposedMonthlyEmi = calculateMonthlyEmi(
    params.loanAmount,
    params.interestRatePct,
    params.tenureMonths
  );
  const totalMonthlyDebtService = ledger.existingMonthlyDebt + proposedMonthlyEmi;

  const baselineDscr = totalMonthlyDebtService > 0 ? baseCashFlow / totalMonthlyDebtService : 0;
  const stressedDscr = totalMonthlyDebtService > 0 ? stressedNetCashFlow / totalMonthlyDebtService : 0;
  const monthlyBufferAfterDebt = stressedNetCashFlow - totalMonthlyDebtService;

  const canRepay: StressTestResult['canRepay'] =
    stressedDscr >= 1.2
      ? 'Repayment Resilient'
      : stressedDscr >= 1.0
      ? 'Tight Coverage'
      : 'Repayment Shortfall';

  // Break-even revenue drop (% drop from baseRev where contribution margin covers fixed expense shift + WC lockup + debt)
  const contributionRatio = baseRev > 0 ? Math.max(0.15, (baseRev - variableBaseExp) / baseRev) : 0.5;
  const fixedShift = stressedFixedExp - fixedBaseExp;
  const headroomAtZeroRevDrop =
    baseCashFlow - fixedShift - workingCapitalLockupMonthly - totalMonthlyDebtService;
  const breakEvenRevenueDropPct =
    baseRev > 0 ? round1(clamp((headroomAtZeroRevDrop / (baseRev * contributionRatio)) * 100, -100, 95)) : 0;

  // Approximate stressed score shift based on DSCR & cash delta
  const dscrDelta = stressedDscr - baselineDscr;
  const baseAssessment = assessApplication(app);
  const stressedPotentialScore = round1(
    clamp(baseAssessment.potentialScore + dscrDelta * 18, 10, 98)
  );

  return {
    baselineMonthlyRevenue: Math.round(baseRev),
    stressedMonthlyRevenue: Math.round(stressedRev),
    baselineMonthlyExpenses: Math.round(baseExp),
    stressedMonthlyExpenses: Math.round(stressedExp),
    workingCapitalLockupMonthly: Math.round(workingCapitalLockupMonthly),
    baselineNetCashFlow: Math.round(baseCashFlow),
    stressedNetCashFlow: Math.round(stressedNetCashFlow),
    existingMonthlyDebt: Math.round(ledger.existingMonthlyDebt),
    proposedMonthlyEmi: Math.round(proposedMonthlyEmi),
    totalMonthlyDebtService: Math.round(totalMonthlyDebtService),
    baselineDscr: Number(baselineDscr.toFixed(2)),
    stressedDscr: Number(stressedDscr.toFixed(2)),
    monthlyBufferAfterDebt: Math.round(monthlyBufferAfterDebt),
    canRepay,
    breakEvenRevenueDropPct,
    stressedPotentialScore,
  };
}

/** Module 06: 6-12 Month Growth Forecast (Expected, Best, Worst) */
export function buildGrowthForecast(app: LoanApplication, horizonMonths: 6 | 12): ForecastPoint[] {
  const assessment = assessApplication(app);
  const history = app.ledger.monthlyHistory;
  const lastMonth = history[history.length - 1];
  const startRev = lastMonth ? lastMonth.revenue : app.ledger.monthlyRevenueAvg;
  const marginRatio = clamp(assessment.netProfitMarginPct / 100, 0.03, 0.42);
  const totalDebt = app.ledger.existingMonthlyDebt + assessment.proposedMonthlyEmi;

  // Convert recent revenue momentum into bounded monthly compounding rate
  const expectedMonthlyGrowth = clamp(assessment.revenueGrowthPct / 100 / 6, -0.015, 0.032);
  const bestMonthlyGrowth = expectedMonthlyGrowth + 0.016;
  const worstMonthlyGrowth = expectedMonthlyGrowth - 0.022;

  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  // Start from Jan '27 (current date in context is Dec 2026)
  const points: ForecastPoint[] = [];

  for (let i = 1; i <= horizonMonths; i++) {
    const label = `${monthNames[(i - 1) % 12]} '${27 + Math.floor((i - 1) / 12)}`;
    const expectedRevenue = Math.round(startRev * Math.pow(1 + expectedMonthlyGrowth, i));
    const bestCaseRevenue = Math.round(startRev * Math.pow(1 + bestMonthlyGrowth, i));
    const worstCaseRevenue = Math.round(startRev * Math.pow(1 + worstMonthlyGrowth, i));

    const expectedCashFlow = Math.round(expectedRevenue * (marginRatio + 0.06));
    const bestCaseCashFlow = Math.round(bestCaseRevenue * (marginRatio + 0.09));
    const worstCaseCashFlow = Math.round(worstCaseRevenue * Math.max(0.04, marginRatio + 0.01));

    points.push({
      month: label,
      horizonIndex: i,
      expectedRevenue,
      bestCaseRevenue,
      worstCaseRevenue,
      expectedCashFlow,
      bestCaseCashFlow,
      worstCaseCashFlow,
      requiredDebtService: Math.round(totalDebt),
      expectedDscr: totalDebt > 0 ? Number((expectedCashFlow / totalDebt).toFixed(2)) : 0,
    });
  }

  return points;
}

/** Simulated OCR document parser for Smart Loan Application uploads */
export function simulateOcrExtraction(
  docType: DocType,
  fileName: string,
  baseMonthlyRev: number
): { extractedFields: Record<string, string>; sourceSummary: string; confidence: number } {
  const rev = Math.max(150000, baseMonthlyRev || 420000);
  const annual = rev * 12;
  switch (docType) {
    case 'bank_statement':
      return {
        confidence: 96,
        extractedFields: {
          'Avg Monthly Credits': formatINR(rev),
          'Avg Monthly Op Outflows': formatINR(rev * 0.68),
          'Detected Existing EMI': formatINR(Math.round(rev * 0.06)),
          'Closing Cash Balance': formatINR(Math.round(rev * 1.45)),
        },
        sourceSummary: `OCR extracted 12-month credit/debit ledger & NACH obligations from ${fileName}.`,
      };
    case 'gst_returns':
      return {
        confidence: 94,
        extractedFields: {
          '12M Taxable Turnover': formatINR(annual * 0.98),
          'Filing Consistency': '95% on-time (11/12 months)',
          'B2B vs B2C Mix': '42% B2B · 58% B2C',
        },
        sourceSummary: `OCR parsed GSTR-3B & GSTR-1 summary tables from ${fileName}.`,
      };
    case 'itr':
      return {
        confidence: 92,
        extractedFields: {
          'Declared Gross Turnover': formatINR(annual),
          'Declared Net Profit': formatINR(Math.round(annual * 0.16)),
          'Assessment Year': 'AY 2026-27 (Verified)',
        },
        sourceSummary: `OCR verified ITR-3/ITR-6 acknowledgement & tax computation in ${fileName}.`,
      };
    case 'balance_sheet':
      return {
        confidence: 91,
        extractedFields: {
          'Current Assets': formatINR(Math.round(annual * 0.28)),
          'Current Liabilities': formatINR(Math.round(annual * 0.17)),
          'Receivables Balance': formatINR(Math.round(rev * 0.85)),
        },
        sourceSummary: `OCR extracted Balance Sheet & P&L schedule line items from ${fileName}.`,
      };
  }
}
