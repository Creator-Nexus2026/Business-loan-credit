# CredPulse AI — Intelligent Business Loan Underwriting & Risk Platform

**CredPulse AI** is an AI-driven business loan assessment, decision-support, and risk intelligence platform built for MSME lending teams.

Instead of acting as a static application tracker, every score, ratio, forecast, stress test, and decision recommendation in CredPulse AI is computed in real time from underlying monthly financial ledgers and uploaded document evidence.

It is designed to answer three core underwriting questions:
1. **Can this business repay the loan?** — Measured through Debt Service Coverage Ratio (DSCR), Debt-to-Income (DTI), cash-flow stability, and reducing-balance EMI capacity.
2. **What could go wrong if the business's finances change?** — Tested using the interactive **Business Financial Digital Twin** and **What-If Loan Simulator**.
3. **Can the lender understand and justify the decision with real evidence?** — Delivered via **Evidence-Linked Explainable AI**, where every metric displays its exact formula, plugged-in values, and clickable source document.

---

## End-to-End Underwriting Workflow

Every application flows smoothly across an 8-stage pipeline accessible from the top **Active Underwriting Dossier** bar:

```text
1. Application  ──▶  2. Documents & OCR  ──▶  3. Financial Analysis  ──▶  4. AI Evaluation
                                                                                 │
8. Monitoring   ◀──  7. Human Decision   ◀──  6. Explainable AI      ◀──  5. Stress Testing
```

---

## Platform Modules & Navigation

The sidebar is organized around the real lending lifecycle:

### Workspace
- **Home**: Command center with live pipeline KPIs (white KPI cards on a dark slate workspace shell), active dossier resume card, attention alerts, quick actions, and aggregate revenue vs. operating cash flow chart.
- **Applications**: Searchable, filterable pipeline table displaying completeness %, Business Potential Score, DSCR, AI recommendation, and current status.
- **New Application (Module 01 — Smart Loan Application)**:
  - Guided 5-step intake capturing business registration (`Udyam` / `GSTIN`), industry, business vintage, founder profile, and loan terms.
  - Upload **Bank Statements (12M)**, **GST Returns (GSTR-3B)**, **Income Tax Return (ITR)**, and **Balance Sheet & P&L** with simulated OCR extraction.
  - Live **missing-document detection** and **application completeness percentage** (`45%` profile fields + `55%` verified documents).

### Intelligence
- **AI Evaluation (Module 03 — AI Business Potential Score)**:
  - Weighted 0–100 score across 5 dimensions:
    - **Cash Flow Stability** (`25%`)
    - **Debt Repayment Capacity** (`25%`)
    - **Revenue Growth** (`20%`)
    - **Business Stability** (`15%`)
    - **Financial Health** (`15%`)
  - Includes a 5-axis radar chart and an explicit reminder that scores are illustrative decision-support indicators, not automated credit approvals.
- **Financial Analysis (Module 02 — AI Financial Analysis)**:
  - 12-month revenue, operating expense, cash flow, and margin charts.
  - Evidence cards for **Net Profit Margin**, **DSCR**, **Existing DTI**, **Cash Flow Stability Index**, **Current Ratio**, **Revenue Trend**, and **Existing Debt Obligations**.
  - Every card displays the **formula**, **exact calculation with numbers**, and a clickable **Source Document** modal (`Inspect Source`).
- **Growth Forecast (Module 06 — Growth Forecast)**:
  - Toggleable **6-month / 12-month** outlook plotting **Best-Case**, **Expected**, and **Worst-Case** revenue and free cash flow against the required monthly debt service floor.
- **Loan Stress Testing (Module 07 — Business Financial Digital Twin & What-If Simulator)**:
  - One-click downside presets: **Revenue −20%**, **Operating Expenses +15%**, **Customer Payment Delay +30d**, and **Combined Severe Downturn**.
  - Interactive sliders for revenue shock, expense shock, payment delay days, loan amount, tenure (`12`–`60` months), and interest rate.
  - Real-time outputs: **Stressed DSCR**, **Stressed Score**, **Monthly Surplus / Shortfall**, **Break-Even Revenue Drop Tolerance %**, and repayment verdict (`Repayment Resilient`, `Tight Coverage`, or `Repayment Shortfall`).
- **Explainable AI (Module 04 — Evidence-Linked Explainable AI)**:
  - Plain-language explanation of why the business received its score relative to a `60.0` baseline.
  - Separates factors that **increased** vs. **reduced** the score, linking each driver to its exact calculation and clickable source document.
  - Lists missing documents and risk warnings that reduce verification confidence.

### Risk & Decisions
- **Loan Decisions (Module 05 — Loan Decision Engine)**:
  - Deterministic recommendation: **Recommended Approval**, **Manual Review**, or **Recommended Rejection**.
  - Computes **Suggested Safe Loan Amount** (capped at a `1.35x` DSCR policy floor), **Suggested Tenure**, **Risk-Tiered Interest Rate Scenarios**, and **Calculated EMI**.
  - Includes **Authorized Human Decision Sign-Off** (`Approved`, `Approved with Conditions`, `Manual Review Hold`, or `Rejected`), which updates application status, logs to the Audit Trail, and activates approved loans in Post-Loan Monitoring.
- **Risk Monitoring (Module 08 — Risk Monitoring & Early Warning)**:
  - Tracks disbursed loans for **Declining Revenue**, **Increasing Debt**, **Irregular Cash Flow**, **Delayed Repayment (DPD)**, and **Reduced Liquidity**.
  - Includes alert acknowledgement (logged to the Audit Trail) and a **Run Monthly Risk Pulse** button to simulate new telemetry warnings.
- **Audit Trail (Module 09 — Decision Audit Trail)**:
  - Immutable, searchable log capturing reviewer identity, timestamp, documents analyzed, AI score/recommendation, top drivers, human decision, and notes.

### Manage
- **Lender Workspace**: Underwriter priority queue sorted for fast review and stress-test jumps.
- **Portfolio Insights (Module 10 — Portfolio Intelligence)**:
  - Tracks **Total Disbursed Amount**, **Outstanding Principal**, **On-Time Repayment %**, **Industry-Wise Exposure**, **Risk Distribution**, and **Predicted Default Exposure**.
- **Reports (PDF Exports)**:
  - Generates formatted multi-page **PDF** reports client-side using `jspdf` and `jspdf-autotable`:
    1. **Credit, Stress Test & Explainable AI Memo (`{APP_ID}_credit_memo.pdf`)**
    2. **Complete Decision Audit Trail (`credpulse_audit_trail.pdf`)**
    3. **Portfolio Intelligence & Risk Report (`credpulse_portfolio_report.pdf`)**
- **Settings**: Switch active underwriter (`Mahathi M`, `Aarya K`, `Sam D`, `Jeffi T`, `Sreya N`, `Rathish R`), workspace mode, or reset local simulation data.

---

## Financial Calculation & Scoring Reference

All calculations are implemented in [`src/engine/financeEngine.ts`](src/engine/financeEngine.ts):

| Metric | Formula |
| :--- | :--- |
| **Net Profit Margin** | `(Annual Net Profit / Annual Revenue) × 100` |
| **DSCR** | `Avg Monthly Operating Cash Inflow / (Existing Monthly Debt + Proposed EMI)` |
| **Existing DTI** | `(Existing Monthly Debt / Avg Monthly Operating Cash Inflow) × 100` |
| **Current Ratio** | `Current Assets / Current Liabilities` |
| **Cash Flow Stability Index** | `(1 − 1.15 × σ/μ) × 82 + (Positive Months / Total Months) × 18` (clamped `18–97`) |
| **Monthly EMI** | `P × r × (1 + r)^n / ((1 + r)^n − 1)` (reducing balance) |
| **Digital Twin Stress Cash Flow** | Models ~50% variable COGS scaling with revenue, ~50% fixed opex scaling with expense shock, and working-capital drag from receivable delays |

---

## Demo Dataset & Team

The initial synthetic MSME portfolio includes 6 businesses and 6 underwriting team members:

| Application ID | Business Name | Founder | Sector | City |
| :--- | :--- | :--- | :--- | :--- |
| `CP-2026-0146` | **Rathish MedCare Diagnostics** | Rathish Kumar | Healthcare | Madurai |
| `CP-2026-0142` | **Ravi's Grocery Store** | Ravi Kumar Sundaram | Retail | Chennai |
| `CP-2026-0138` | **FreshMart Retail** | Aarya Krishnan | Retail | Coimbatore |
| `CP-2026-0131` | **GreenBasket Stores** | Sreya Nair | FMCG | Madurai |
| `CP-2026-0127` | **Jeffi Textiles & Exports** | Jeffi Thomas | Manufacturing | Tiruppur |
| `CP-2026-0119` | **Sam's Urban Brew Cafe** | Sam Daniel | Food & Beverage | Chennai |

---

## Project Structure

```text
Business-loan-credit/
├── .gitignore                        # Ignores dist/, PDFs, build info & Vite cache
├── index.html                        # App entry HTML & Google Fonts (Manrope, DM Sans)
├── package.json                      # Scripts & dependencies (React, Recharts, jsPDF, Lucide)
├── tsconfig.json                     # TypeScript compiler configuration
└── src/
    ├── main.tsx                      # React root mount
    ├── App.tsx                       # App shell, sidebar navigation, state & localStorage persistence
    ├── types.ts                      # TypeScript interfaces for loans, ledgers, XAI, alerts & audits
    ├── style.css                     # Dark workspace shell + crisp white KPI/card styling
    ├── components/
    │   └── SharedUI.tsx              # Header, KPI cards, 8-stage workflow bar & Evidence <dialog>
    ├── data/
    │   └── seedData.ts               # Synthetic MSME applications, active loans, alerts & audit logs
    ├── engine/
    │   ├── financeEngine.ts          # Financial ratios, scoring, XAI, forecasting & Digital Twin math
    │   └── pdfExport.ts              # Client-side PDF generators (Credit Memo, Audit Trail, Portfolio)
    └── pages/
        ├── HomeAndApplications.tsx   # Home dashboard, Applications table & Smart Loan Application
        ├── IntelligencePages.tsx     # AI Evaluation, Financial Analysis, Forecast, Stress Twin & XAI
        └── RiskAndManagePages.tsx    # Loan Decisions, Risk Monitoring, Audit Trail, Portfolio & Reports
```

---

## Tech Stack

- **Frontend**: React 18, TypeScript, Vite 6
- **Charts & Icons**: Recharts, Lucide React
- **PDF Generation**: `jspdf`, `jspdf-autotable`
- **State Persistence**: Browser `localStorage` (`credpulse_ai_state_v2`)

---

## Getting Started

```bash
# 1. Navigate to the project directory
cd Business-loan-credit

# 2. Install dependencies
npm install

# 3. Start the local development server
npm run dev

# 4. Type-check and build for production
npm run build
```

> **Disclaimer**: CredPulse AI uses synthetic demonstration data and illustrative credit scoring models for decision-support workflows. Final lending authority remains with an authorized human underwriter.
