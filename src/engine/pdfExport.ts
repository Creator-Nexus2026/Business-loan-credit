import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  ActiveLoanRecord,
  AuditLogEntry,
  ComputedAssessment,
  EarlyWarningAlert,
  LoanApplication,
} from '../types';
import { formatINR, formatINRLakhs, runStressSimulation } from './financeEngine';

/**
 * Standard Helvetica Type1 fonts in jsPDF do not include Unicode glyphs like ₹, ÷, −, →, ·.
 * Normalize symbols to crisp ASCII equivalents so PDF output has zero mojibake.
 */
function pdfSafe(text: string): string {
  return text
    .replace(/₹/g, 'Rs. ')
    .replace(/÷/g, '/')
    .replace(/×/g, 'x')
    .replace(/−/g, '-')
    .replace(/–|—/g, '-')
    .replace(/→/g, '->')
    .replace(/≥/g, '>=')
    .replace(/≤/g, '<=')
    .replace(/·/g, '|')
    .replace(/’|‘/g, "'")
    .replace(/“|”/g, '"')
    .replace(/σ/g, 'sigma')
    .replace(/μ/g, 'mu')
    .replace(/✓/g, '[OK]');
}

function addPageFooters(doc: jsPDF, subtitle: string) {
  const pageCount = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setDrawColor(232, 237, 242);
    doc.line(14, pageHeight - 13, pageWidth - 14, pageHeight - 13);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(130, 140, 155);
    doc.text(pdfSafe(subtitle), 14, pageHeight - 8);
    doc.text(`Page ${i} of ${pageCount}`, pageWidth - 14, pageHeight - 8, { align: 'right' });
  }
}

export function exportCreditMemoPdf(app: LoanApplication, assessment: ComputedAssessment) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header Banner
  doc.setFillColor(40, 107, 214);
  doc.rect(0, 0, pageWidth, 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('CredPulse AI - Underwriting & Explainable AI Memo', 14, 12);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    pdfSafe(`Application: ${app.id} | Generated: ${new Date().toLocaleString('en-IN')}`),
    14,
    19
  );

  // Applicant Overview
  let y = 34;
  doc.setTextColor(29, 41, 61);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(pdfSafe(`${app.name} (${app.sector} | ${app.cityState})`), 14, y);
  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(95, 109, 130);
  doc.text(
    pdfSafe(
      `GSTIN: ${app.gstin || 'Pending'} | Reg: ${app.registrationNumber || 'Pending'} | Vintage: ${app.businessAgeYears} yrs | Founder: ${app.founderName || 'N/A'} (${app.founderExperienceYears} yrs exp)`
    ),
    14,
    y
  );
  y += 5;
  doc.text(
    pdfSafe(
      `Loan Request: ${formatINR(app.requestedAmount)} for ${app.requestedTenureMonths} months | Purpose: ${app.loanPurpose}`
    ),
    14,
    y
  );

  // Summary Box
  y += 6;
  doc.setFillColor(244, 248, 255);
  doc.setDrawColor(214, 228, 251);
  doc.roundedRect(14, y, pageWidth - 28, 24, 2, 2, 'FD');

  doc.setTextColor(40, 107, 214);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('AI DECISION RECOMMENDATION', 18, y + 6);
  doc.setFontSize(13);
  doc.setTextColor(29, 41, 61);
  doc.text(
    pdfSafe(`${assessment.recommendation} | Score: ${assessment.potentialScore}/100 (${assessment.riskTier} Risk)`),
    18,
    y + 13
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(70, 85, 107);
  doc.text(
    pdfSafe(
      `Suggested Safe Amount: ${formatINR(assessment.suggestedLoanAmount)} | Tenure: ${assessment.suggestedTenureMonths}M @ ${assessment.proposedInterestRatePct}% p.a. | Est. EMI: ${formatINR(assessment.proposedMonthlyEmi)}/mo | DSCR: ${assessment.dscr.toFixed(2)}x`
    ),
    18,
    y + 19.5
  );

  // Plain-language explanation
  y += 31;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(29, 41, 61);
  doc.text('Executive Rationale', 14, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(65, 78, 98);
  const summaryLines = doc.splitTextToSize(pdfSafe(assessment.plainSummary), pageWidth - 28);
  doc.text(summaryLines, 14, y);
  y += summaryLines.length * 4.5 + 4;

  // 1. Multi-factor score breakdown
  autoTable(doc, {
    startY: y,
    head: [['Assessment Dimension', 'Weight', 'Score', 'Key Signal']],
    body: assessment.factors.map((f) => [
      pdfSafe(f.label),
      `${f.weightPct}%`,
      `${f.score}/100`,
      pdfSafe(f.summary),
    ]),
    theme: 'grid',
    headStyles: { fillColor: [40, 107, 214], fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5, textColor: [35, 48, 68] },
    margin: { left: 14, right: 14 },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;

  // 2. Evidence-Backed Financial Metrics
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(29, 41, 61);
  doc.text('Financial Analysis - Actual Calculations & Source Evidence', 14, y);

  autoTable(doc, {
    startY: y + 3,
    head: [['Metric', 'Value', 'Benchmark', 'Calculation', 'Source Document']],
    body: assessment.metrics.map((m) => [
      pdfSafe(m.label),
      pdfSafe(m.valueDisplay),
      pdfSafe(m.benchmark),
      pdfSafe(`${m.formula}\n${m.calculationSteps}`),
      pdfSafe(m.sourceDoc),
    ]),
    theme: 'grid',
    headStyles: { fillColor: [29, 41, 61], fontSize: 8 },
    bodyStyles: { fontSize: 7.8, textColor: [40, 52, 70] },
    columnStyles: {
      0: { cellWidth: 32 },
      1: { cellWidth: 22, fontStyle: 'bold' },
      2: { cellWidth: 22 },
      3: { cellWidth: 66 },
      4: { cellWidth: 40 },
    },
    margin: { left: 14, right: 14 },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;

  // 3. Explainable AI Contributions
  if (y > 235) {
    doc.addPage();
    y = 18;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(29, 41, 61);
  doc.text('Explainable AI - Factor Contributions (Baseline 60.0)', 14, y);

  autoTable(doc, {
    startY: y + 3,
    head: [['Factor', 'Impact', 'Explanation', 'Evidence & Source']],
    body: assessment.contributions.map((c) => [
      pdfSafe(c.factor),
      `${c.pointsImpact >= 0 ? '+' : ''}${c.pointsImpact.toFixed(1)} pts`,
      pdfSafe(c.plainExplanation),
      pdfSafe(`${c.linkedMetricLabel}: ${c.linkedMetricValue}\n${c.sourceDocument}`),
    ]),
    theme: 'grid',
    headStyles: { fillColor: [36, 155, 107], fontSize: 8 },
    bodyStyles: { fontSize: 7.8, textColor: [40, 52, 70] },
    margin: { left: 14, right: 14 },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;

  // 4. Stress Testing Scenarios (Digital Twin)
  if (y > 230) {
    doc.addPage();
    y = 18;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(29, 41, 61);
  doc.text('Loan Stress Testing - Business Financial Digital Twin', 14, y);

  const scenarios = [
    { name: 'Baseline', rev: 0, exp: 0, delay: 0 },
    { name: 'Revenue -20%', rev: -20, exp: 0, delay: 0 },
    { name: 'Operating Expenses +15%', rev: 0, exp: 15, delay: 0 },
    { name: 'Customer Payment Delay +30d', rev: 0, exp: 0, delay: 30 },
    { name: 'Combined Downturn (-20% rev, +15% exp, +30d)', rev: -20, exp: 15, delay: 30 },
  ].map((s) => {
    const r = runStressSimulation(app, {
      revenueChangePct: s.rev,
      expenseChangePct: s.exp,
      paymentDelayDays: s.delay,
      loanAmount: app.requestedAmount,
      tenureMonths: app.requestedTenureMonths,
      interestRatePct: assessment.proposedInterestRatePct,
    });
    return [
      pdfSafe(s.name),
      pdfSafe(formatINR(r.stressedNetCashFlow)),
      pdfSafe(formatINR(r.totalMonthlyDebtService)),
      `${r.stressedDscr.toFixed(2)}x`,
      pdfSafe(r.canRepay),
    ];
  });

  autoTable(doc, {
    startY: y + 3,
    head: [['Scenario', 'Stressed Cash Flow/mo', 'Total Debt Service/mo', 'Stressed DSCR', 'Repayment Verdict']],
    body: scenarios,
    theme: 'grid',
    headStyles: { fillColor: [40, 107, 214], fontSize: 8 },
    bodyStyles: { fontSize: 8, textColor: [40, 52, 70] },
    margin: { left: 14, right: 14 },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;

  // 5. Missing Info & Human Decision
  if (y > 240) {
    doc.addPage();
    y = 18;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(29, 41, 61);
  doc.text('Document Completeness & Human Decision Record', 14, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(70, 85, 107);

  const missingLine =
    assessment.missingDocs.length > 0
      ? `Missing Documents (${assessment.missingDocs.length}): ${assessment.missingDocs.map((d) => d.label).join(', ')}`
      : 'Document Completeness: 100% (All 4 core financial documents verified)';
  doc.text(pdfSafe(missingLine), 14, y);
  y += 5;

  const humanLine = app.humanDecision
    ? `Human Decision: ${app.humanDecision.outcome} by ${app.humanDecision.decidedBy} on ${app.humanDecision.decidedAt} | Sanctioned: ${formatINR(app.humanDecision.approvedAmount)} @ ${app.humanDecision.approvedRatePct}% / ${app.humanDecision.approvedTenureMonths}M | Rationale: ${app.humanDecision.rationale}`
    : 'Human Decision: Pending authorized underwriter sign-off.';
  const humanWrapped = doc.splitTextToSize(pdfSafe(humanLine), pageWidth - 28);
  doc.text(humanWrapped, 14, y);

  addPageFooters(
    doc,
    'CredPulse AI | Illustrative decision-support memo. Final credit authority remains with an authorized human reviewer.'
  );
  doc.save(`${app.id}_credit_memo.pdf`);
}

export function exportAuditTrailPdf(logs: AuditLogEntry[]) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(29, 41, 61);
  doc.rect(0, 0, pageWidth, 22, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('CredPulse AI - Decision Audit Trail Report', 14, 10.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    pdfSafe(`Total Events: ${logs.length} | Exported: ${new Date().toLocaleString('en-IN')}`),
    14,
    17
  );

  autoTable(doc, {
    startY: 28,
    head: [
      [
        'Audit ID & Timestamp',
        'Reviewer / Actor',
        'Business & App ID',
        'Documents Analyzed',
        'AI Score & Rec',
        'Human Decision',
        'Notes',
      ],
    ],
    body: logs.map((l) => [
      pdfSafe(`${l.id}\n${l.timestamp}`),
      pdfSafe(l.actor),
      pdfSafe(`${l.businessName}\n${l.applicationId}`),
      pdfSafe(l.documentsAnalyzed.join(', ') || 'None'),
      pdfSafe(`${l.aiRecommendation}\nScore: ${l.aiScore}/100`),
      pdfSafe(`${l.humanDecision}\n(${l.action})`),
      pdfSafe(l.notes),
    ]),
    theme: 'grid',
    headStyles: { fillColor: [40, 107, 214], fontSize: 8 },
    bodyStyles: { fontSize: 7.5, textColor: [35, 48, 68] },
    margin: { left: 14, right: 14 },
  });

  addPageFooters(doc, 'CredPulse AI | Immutable Underwriting & Monitoring Audit Trail');
  doc.save('credpulse_audit_trail.pdf');
}

export function exportPortfolioReportPdf(
  apps: LoanApplication[],
  activeLoans: ActiveLoanRecord[],
  alerts: EarlyWarningAlert[],
  assessmentsById: Record<string, ComputedAssessment>
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(40, 107, 214);
  doc.rect(0, 0, pageWidth, 24, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('CredPulse AI - Portfolio Intelligence & Risk Report', 14, 11);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(pdfSafe(`Generated: ${new Date().toLocaleString('en-IN')}`), 14, 18);

  const totalDisbursed = activeLoans.reduce((s, l) => s + l.disbursedAmount, 0);
  const totalOutstanding = activeLoans.reduce((s, l) => s + l.outstandingPrincipal, 0);
  const predictedDefaultExposure = activeLoans.reduce((sum, loan) => {
    const pd = Math.max(0.01, Math.min(0.45, Math.exp((52 - loan.potentialScore) / 14) * 0.045));
    return sum + loan.outstandingPrincipal * pd;
  }, 0);
  const onTimePct = activeLoans.length
    ? Math.round((activeLoans.filter((l) => l.dpd === 0).length / activeLoans.length) * 100)
    : 100;

  let y = 32;
  doc.setTextColor(29, 41, 61);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Portfolio Summary Metrics', 14, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    head: [['Metric', 'Value']],
    body: [
      ['Total Disbursed Amount', pdfSafe(formatINRLakhs(totalDisbursed))],
      ['Outstanding Principal', pdfSafe(formatINRLakhs(totalOutstanding))],
      ['Repayment Performance', `${onTimePct}% Zero-DPD On Time`],
      ['Predicted Default Exposure', pdfSafe(formatINR(predictedDefaultExposure))],
      ['Active Monitored Loans', `${activeLoans.length}`],
      ['Underwriting Pipeline Applications', `${apps.length}`],
      ['Open Early Warning Signals', `${alerts.filter((a) => !a.acknowledged).length}`],
    ],
    theme: 'grid',
    headStyles: { fillColor: [29, 41, 61], fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5 },
    margin: { left: 14, right: 14 },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Active Loan Surveillance Book', 14, y);

  autoTable(doc, {
    startY: y + 3,
    head: [['Loan ID', 'Business', 'Sector', 'Outstanding', 'Rev Trend', 'DPD', 'Status']],
    body: activeLoans.map((l) => [
      l.loanId,
      pdfSafe(l.businessName),
      pdfSafe(l.sector),
      pdfSafe(formatINR(l.outstandingPrincipal)),
      `${l.revenueTrendPct >= 0 ? '+' : ''}${l.revenueTrendPct}%`,
      `${l.dpd}d`,
      pdfSafe(l.repaymentStatus),
    ]),
    theme: 'grid',
    headStyles: { fillColor: [40, 107, 214], fontSize: 8 },
    bodyStyles: { fontSize: 8 },
    margin: { left: 14, right: 14 },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  if (y > 230) {
    doc.addPage();
    y = 18;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Underwriting Pipeline Summary', 14, y);

  autoTable(doc, {
    startY: y + 3,
    head: [['App ID', 'Business', 'Requested', 'Score', 'DSCR', 'AI Recommendation', 'Status']],
    body: apps.map((a) => {
      const ev = assessmentsById[a.id];
      return [
        a.id,
        pdfSafe(a.name),
        pdfSafe(formatINR(a.requestedAmount)),
        `${ev.potentialScore}/100`,
        `${ev.dscr.toFixed(2)}x`,
        pdfSafe(ev.recommendation),
        pdfSafe(a.status),
      ];
    }),
    theme: 'grid',
    headStyles: { fillColor: [36, 155, 107], fontSize: 8 },
    bodyStyles: { fontSize: 7.8 },
    margin: { left: 14, right: 14 },
  });

  addPageFooters(doc, 'CredPulse AI | Portfolio Intelligence & Risk Surveillance Report');
  doc.save('credpulse_portfolio_report.pdf');
}
