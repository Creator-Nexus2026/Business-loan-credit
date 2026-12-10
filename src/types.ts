export type NavPage =
  | 'Home'
  | 'Applications'
  | 'New Application'
  | 'AI Evaluation'
  | 'Financial Analysis'
  | 'Growth Forecast'
  | 'Loan Stress Testing'
  | 'Explainable AI'
  | 'Loan Decisions'
  | 'Risk Monitoring'
  | 'Audit Trail'
  | 'Lender Workspace'
  | 'Portfolio Insights'
  | 'Reports'
  | 'Settings';

export type DocType = 'bank_statement' | 'gst_returns' | 'itr' | 'balance_sheet';

export interface UploadedDocument {
  id: string;
  type: DocType;
  label: string;
  fileName: string;
  uploadedAt: string;
  status: 'Verified' | 'OCR Extracted' | 'Missing';
  ocrConfidence: number; // 0-100
  extractedFields: Record<string, string>;
  sourceSummary: string;
}

export interface MonthlyFinancial {
  month: string;
  revenue: number;
  expenses: number;
  operatingCashInflow: number;
  debtService: number;
}

export interface FinancialLedger {
  annualRevenue: number;
  monthlyRevenueAvg: number;
  monthlyExpensesAvg: number;
  netProfitAnnual: number;
  existingMonthlyDebt: number;
  cashAndBankBalance: number;
  currentAssets: number;
  currentLiabilities: number;
  accountsReceivable: number;
  receivableDays: number;
  gstFilingConsistencyPct: number;
  onTimeUtilityAndSupplierPct: number;
  monthlyHistory: MonthlyFinancial[];
}

export type ApplicationStatus =
  | 'Under review'
  | 'Evaluation completed'
  | 'Pending documents'
  | 'Needs attention'
  | 'Approved recommendation'
  | 'Approved'
  | 'Rejected';

export type WorkflowStage =
  | 'Application'
  | 'Documents'
  | 'Analysis'
  | 'Evaluation'
  | 'Stress Test'
  | 'Recommendation'
  | 'Human Review'
  | 'Monitoring';

export interface HumanDecisionRecord {
  outcome: 'Approved' | 'Approved with Conditions' | 'Manual Review Hold' | 'Rejected';
  decidedBy: string;
  decidedAt: string;
  approvedAmount: number;
  approvedTenureMonths: number;
  approvedRatePct: number;
  rationale: string;
}

export interface LoanApplication {
  id: string;
  name: string;
  registrationNumber: string;
  gstin: string;
  sector: string;
  cityState: string;
  businessAgeYears: number;
  officeType: 'Owned' | 'Leased' | 'Co-working' | 'Virtual Office';
  founderName: string;
  founderExperienceYears: number;
  founderDomainNotes: string;
  requestedAmount: number;
  loanPurpose: string;
  requestedTenureMonths: number;
  status: ApplicationStatus;
  updated: string;
  workflowStage: WorkflowStage;
  documents: UploadedDocument[];
  ledger: FinancialLedger;
  humanDecision?: HumanDecisionRecord;
}

export interface EvidenceMetric {
  id: string;
  label: string;
  valueDisplay: string;
  numericValue: number;
  unit: string;
  benchmark: string;
  health: 'strong' | 'moderate' | 'weak';
  formula: string;
  calculationSteps: string;
  sourceDoc: string;
  sourceDocType: DocType;
  sourceExcerpt: string;
}

export interface ScoreFactor {
  key: 'cashFlowStability' | 'revenueGrowth' | 'debtRepaymentCapacity' | 'businessStability' | 'financialHealth';
  label: string;
  score: number; // 0-100
  weightPct: number;
  summary: string;
}

export interface ExplainableContribution {
  id: string;
  factor: string;
  pointsImpact: number; // signed points relative to baseline 60
  direction: 'positive' | 'negative';
  plainExplanation: string;
  linkedMetricLabel: string;
  linkedMetricValue: string;
  calculation: string;
  sourceDocument: string;
  sourceDocType: DocType;
}

export interface ComputedAssessment {
  completenessPct: number;
  missingDocs: UploadedDocument[];
  verifiedDocsCount: number;
  totalRequiredDocs: number;
  metrics: EvidenceMetric[];
  revenueGrowthPct: number;
  netProfitMarginPct: number;
  dtiPct: number;
  dscr: number;
  currentRatio: number;
  cashFlowStabilityScore: number;
  potentialScore: number;
  riskTier: 'Low' | 'Moderate' | 'High';
  defaultProbabilityPct: number;
  factors: ScoreFactor[];
  baselineScore: number;
  contributions: ExplainableContribution[];
  plainSummary: string;
  missingInfoWarnings: string[];
  proposedMonthlyEmi: number;
  proposedInterestRatePct: number;
  maxSafeMonthlyEmi: number;
  suggestedLoanAmount: number;
  suggestedTenureMonths: number;
  recommendation: 'Recommended Approval' | 'Manual Review' | 'Recommended Rejection';
  recommendationReason: string;
  riskWarnings: string[];
}

export interface StressTestParams {
  revenueChangePct: number; // e.g., -20
  expenseChangePct: number; // e.g., +15
  paymentDelayDays: number; // e.g., 30
  loanAmount: number;
  tenureMonths: number;
  interestRatePct: number;
}

export interface StressTestResult {
  baselineMonthlyRevenue: number;
  stressedMonthlyRevenue: number;
  baselineMonthlyExpenses: number;
  stressedMonthlyExpenses: number;
  workingCapitalLockupMonthly: number;
  baselineNetCashFlow: number;
  stressedNetCashFlow: number;
  existingMonthlyDebt: number;
  proposedMonthlyEmi: number;
  totalMonthlyDebtService: number;
  baselineDscr: number;
  stressedDscr: number;
  monthlyBufferAfterDebt: number;
  canRepay: 'Repayment Resilient' | 'Tight Coverage' | 'Repayment Shortfall';
  breakEvenRevenueDropPct: number;
  stressedPotentialScore: number;
}

export interface ForecastPoint {
  month: string;
  horizonIndex: number;
  expectedRevenue: number;
  bestCaseRevenue: number;
  worstCaseRevenue: number;
  expectedCashFlow: number;
  bestCaseCashFlow: number;
  worstCaseCashFlow: number;
  requiredDebtService: number;
  expectedDscr: number;
}

export interface EarlyWarningAlert {
  id: string;
  loanId: string;
  businessName: string;
  category: 'Declining Revenue' | 'Increasing Debt' | 'Irregular Cash Flow' | 'Delayed Repayment' | 'Reduced Liquidity';
  severity: 'Critical' | 'Warning' | 'Watch';
  detectedAt: string;
  metricTrigger: string;
  recommendation: string;
  acknowledged: boolean;
}

export interface ActiveLoanRecord {
  loanId: string;
  applicationId: string;
  businessName: string;
  sector: string;
  disbursedAmount: number;
  outstandingPrincipal: number;
  monthlyEmi: number;
  tenureMonths: number;
  monthsPaid: number;
  interestRatePct: number;
  dpd: number; // days past due
  potentialScore: number;
  riskTier: 'Low' | 'Moderate' | 'High';
  revenueTrendPct: number;
  liquidityBufferMonths: number;
  repaymentStatus: 'On Track' | 'Watchlist' | 'Overdue';
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  applicationId: string;
  businessName: string;
  actor: string;
  action: string;
  documentsAnalyzed: string[];
  aiRecommendation: string;
  aiScore: number;
  topDrivers: string[];
  humanDecision: string;
  notes: string;
}
