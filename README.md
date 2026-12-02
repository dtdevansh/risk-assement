# Borrower Early-Warning Risk Platform

## 1. Overview

The Borrower Early-Warning Risk Platform is a Next.js App Router application that ingests borrower loan activity, deterministically scores early-warning risk on the server across 7 behavioral and repayment indicators, classifies accounts (`Low`, `Watchlist`, `High Risk`, `Critical`, or `Not assessed`), raises alerts, recommends interventions, replays point-in-time risk trends, simulates "what-if" scenarios, summarizes portfolio exposure for managers, and explains results through grounded, concise, auditable Gemini or template-fallback narratives.

### Key Features
- **Role-Based Access Control (RBAC):** Custom `bcryptjs` + HS256 JWT (`ews_session`) authentication with `ADMIN`, `MANAGER`, `ANALYST`, and `BORROWER` roles enforced inside `src/services/`.
- **Deterministic Risk Engine (`v2.0.0`):** Seven indicators totaling 100 points, policy overrides (`OVR_NPA`, `OVR_SMA2`, `OVR_MANDATE`), data completeness confidence bands, review flags, alerts, and prioritized recommendations.
- **Point-in-Time Trend Replay:** Reconstructs historical scores using `buildPointInTimeRecord()` and caches `REPLAY` + `LIVE` snapshots in `RiskSnapshot`.
- **What-If Scenario Simulation:** Non-persisted counterfactual runs (`MISS_NEXT_EMI`, `PARTIAL_NEXT_EMI`, `INCOME_CHANGE`, `UTILIZATION_CHANGE`, `CLEAR_OVERDUE`) with indicator deltas and hypothetical narratives.
- **Portfolio Analytics:** Exposure at risk, category distribution, DPD/SMA buckets, month-over-month migration matrix, driver breakdown, analyst workload, and top exposure at risk.
- **Grounded, Auditable AI:** Closed-book fact sheets, strict Zod/JSON-Schema structured outputs (`gemini-3.8-flash`), 10-check grounding validator with 1 retry and deterministic template fallback, and append-only `AiAuditLog`.

---

## 2. Quick Start

```bash
npm install
cp .env.example .env
```

Edit `.env` and fill in:
- `DATABASE_URL="file:./dev.db"`
- `AUTH_SECRET` (≥ 32 random characters)
- `ADMIN_EMAIL` and `ADMIN_PASSWORD` (≥ 12 chars, at least one letter and one digit)
- `DEMO_USER_PASSWORD` (optional, ≥ 12 chars, required when `SEED_DEMO_DATA=true`)
- `GEMINI_API_KEY` (optional; without it, all AI endpoints use deterministic templates)
- `GEMINI_MODEL=gemini-3.8-flash` (default)

Initialize the database and start the server:

```bash
npm run setup
npm run dev
```

### Environment Variables

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `DATABASE_URL` | Yes | `file:./dev.db` | Prisma SQLite database URL (schema stays Postgres-compatible) |
| `AUTH_SECRET` | Yes | — | ≥ 32 chars; signs HS256 session JWTs |
| `SESSION_TTL_HOURS` | No | `8` | Session cookie lifetime in hours |
| `ADMIN_EMAIL` | Yes | `admin@example.com` | Seeded system admin email |
| `ADMIN_PASSWORD` | Yes | — | ≥ 12 chars (letter + digit); never logged |
| `ADMIN_NAME` | No | `System Admin` | Display name for seeded admin |
| `ADMIN_RESET_PASSWORD` | No | `false` | Set `true` to reset admin password on next seed/boot |
| `SEED_DEMO_DATA` | No | `true` | Seed demo manager, analysts, borrowers, and `data/borrowers.sample.json` |
| `DEMO_USER_PASSWORD` | If demo seeded | — | ≥ 12 chars shared password for demo accounts |
| `GEMINI_API_KEY` | No | — | Google Gemini API key; omit for offline template mode |
| `GEMINI_MODEL` | No | `gemini-3.8-flash` | Gemini model ID passed to `@google/genai` |
| `GEMINI_TIMEOUT_MS` | No | `15000` | Request timeout in milliseconds |

### Demo Accounts (when `SEED_DEMO_DATA=true`)

Passwords come from `ADMIN_PASSWORD` (for Admin) and `DEMO_USER_PASSWORD` (for all demo accounts):
- **Admin:** value of `ADMIN_EMAIL` (default `admin@example.com`)
- **Manager:** `manager@demo.local`
- **Analysts:** `analyst1@demo.local` (B101–B107, B123), `analyst2@demo.local` (B108–B112, B114)
- **Borrowers (linked):** `b101@demo.local` … `b114@demo.local`, `b123@demo.local`
- **Borrowers (unlinked):** `newcustomer1@demo.local`, `newcustomer2@demo.local`

---

## 3. System Flows

### (a) Authentication & Scoped Authorization
```mermaid
flowchart LR
  Login["POST /api/auth/login"] --> RateLimit["rateLimitHelpers (email/IP)"]
  RateLimit --> Verify["bcrypt verify + ensureAdminOnce"]
  Verify --> Cookie["Set httpOnly ews_session JWT"]
  Request["Incoming Request"] --> MW["middleware.ts (Origin CSRF + JWT + role prefix)"]
  MW --> Route["API Route Handler"]
  Route --> RequireActor["authService.requireActor() + DB sessionVersion check"]
  RequireActor --> Service["Service + authorizationService.borrowerScope()"]
```

### (b) Admin Onboarding & Assignment
```mermaid
flowchart LR
  CreateUser["POST /api/admin/users (BORROWER/ANALYST/MANAGER)"] --> TempPw["Show 16-char temp password once"]
  TempPw --> PickUser["UserPicker loads unlinked active BORROWER users"]
  PickUser --> CreateProfile["POST /api/admin/borrowers"]
  CreateProfile --> Assign["PUT /api/admin/borrowers/[id]/assignment"]
  Assign --> Ingest["POST /api/admin/ingest"]
```

### (c) Activity Ingestion & Risk Scoring
```mermaid
flowchart LR
  Payload["ActivityPayload[]"] --> Zod["borrowerSchema + validateActivityBusinessRules"]
  Zod --> Tx["Prisma transaction replace per provided array"]
  Tx --> Engine["indicatorService -> scoringService -> alertService + recommendationService"]
  Engine --> Snap["Persist LIVE RiskSnapshot + invalidate caches"]
```

### (d) Grounded AI Pipeline
```mermaid
flowchart LR
  FS["factSheetService (no PII)"] --> Cache{"Cache hit?"}
  Cache -- Yes --> ReturnCached["Return cached AiResponse + auditId"]
  Cache -- No --> HasKey{"GEMINI_API_KEY?"}
  HasKey -- No --> Template["templateHelpers -> validateAiOutput"]
  HasKey -- Yes --> Gemini["geminiClient (responseJsonSchema)"]
  Gemini --> Validate["groundingHelpers (10 checks)"]
  Validate -- Pass --> Audit["Write AiAuditLog"]
  Validate -- Fail --> Retry["1 Retry with failed check details"]
  Retry -- Pass --> Audit
  Retry -- Fail --> Template --> Audit
```

### (e) Analyst Query Routing
```mermaid
flowchart LR
  Q["POST /api/query"] --> Parse["Extract B### IDs + classifyQueryIntent"]
  Parse --> Scope["borrowerScope(actor)"]
  Scope -- Out of scope --> Refusal["404-equivalent refusal UNKNOWN_BORROWER + audit"]
  Scope -- WHAT_IF --> Sim["parseScenarioText -> simulationService -> SimulationResult"]
  Scope -- PREDICTION / Out-of-schema / NO_DATA --> Refusal2["Deterministic refusal + AiAuditLog"]
  Scope -- WHY_FLAGGED / TREND / STATUS / RECOMMENDATION / INDICATOR_DETAIL --> AI["QUERY_ANSWER pipeline"]
```

---

## 4. Roles & Permissions

| Capability | ADMIN | MANAGER | ANALYST | BORROWER |
|---|---|---|---|---|
| Create users, deactivate/reactivate, reset password | ✓ | – | – | – |
| Create borrower profile by picking an unlinked BORROWER user | ✓ | – | – | – |
| Assign / reassign / unassign analyst | ✓ | – | – | – |
| Ingest activity data & view admin action log | ✓ | – | – | – |
| Borrower list, assessment, alerts, trend, explanation, simulation, query | all | all (read-only) | assigned only | – |
| Portfolio summary, trend, narrative & AI audit log | ✓ | ✓ | – | – |
| Own borrower-facing explanation (`/me`) | – | – | – | own profile only |

**404 vs 403 Policy:**
- Role-disallowed features return **403** (`ForbiddenError`), e.g., `ANALYST` accessing `/api/portfolio/*` or `BORROWER` calling staff endpoints.
- Borrower IDs that do not exist or are outside an `ANALYST`'s assigned scope both return **404** (`"No record for <ID> is available to you."`) to prevent ID enumeration.

---

## 5. Folder Structure (`AGENTS.md` Compliant)

```text
├── prisma/                # Exception: schema.prisma & thin seed.ts
├── data/                  # Sample data JSON (not application code)
└── src/
    ├── middleware.ts      # Exception: edge JWT + CSRF + route prefix gating
    ├── app/               # Pages + API route handlers (src/app/api/)
    ├── components/        # Reusable UI components
    ├── hooks/             # Custom React fetch hooks
    ├── services/          # Server-only business logic & Prisma access
    │   └── helpers/       # Pure helpers, Zod schemas, session/password/grounding helpers
    └── types/             # Shared TypeScript interfaces & types
```

`src/lib/`, `src/utils/`, and `src/features/` are prohibited and do not exist. Every service module (except `services/helpers/sessionHelpers.ts`, which Edge middleware imports and depends only on `jose`) starts with `import "server-only";`.

---

## 6. Data Schema

### Prisma Models
- `User`: credentials (`passwordHash`), `role`, `isActive`, `mustChangePassword`, `sessionVersion`.
- `BorrowerProfile`: `borrowerId` (`B###`), `userId` (1:1), `assignedAnalystId`, `asOfDate`, `loanId`, `productType`, `sanctionedAmount`, `disbursementDate`, `tenureMonths`, `interestRatePct`, `emiAmount`, `outstandingBalance`, `dataHash`.
- `Installment`, `AutoDebitAttempt`, `Transaction`, `BalanceSnapshot`, `UtilizationSnapshot`: borrower activity arrays (`onDelete: Cascade`).
- `RiskSnapshot`: `LIVE` and `REPLAY` cached assessments keyed by `(borrowerId, asOfDate, source, configVersion, dataHash)`.
- `AiAuditLog` & `AdminAuditLog`: append-only audit logs.

### `ActivityPayload` Fields

| Field | Type | Required | Meaning |
|---|---|---|---|
| `borrowerId` | `string` | Yes | Existing borrower profile ID (`B###`) |
| `asOfDate` | `YYYY-MM-DD` | Yes | Evaluation cut-off date (`>= disbursementDate`) |
| `outstandingBalance` | `number` (int INR) | No | Updates current loan principal outstanding |
| `declaredMonthlyIncome` | `number` (int INR) | No | Updates declared monthly income |
| `repaymentSchedule` | `Installment[]` | No | Replaces installment schedule when present |
| `autoDebitAttempts` | `AutoDebitAttempt[]` | No | Replaces auto-debit history when present |
| `transactions` | `Transaction[]` | No | Replaces bank transactions when present |
| `balanceSnapshots` | `BalanceSnapshot[]` | No | Replaces monthly balance snapshots when present |
| `utilization` | `UtilizationSnapshot[]` | No | Replaces monthly credit utilization when present |

### Validation Rules
- Non-negative finite integers for amounts; `emiAmount > 0`; `asOfDate >= disbursementDate`.
- Unique `installmentNo`, `txnId`, and snapshot `month` within each payload.
- `paid` requires `amountPaid >= emiDue` and `paidDate`; `partial` requires `0 < amountPaid < emiDue`; `missed` requires `amountPaid = 0`; `pending` requires `dueDate > asOfDate`; `paidDate >= dueDate - 60 days`.
- `failed` auto-debit requires `failureReason`; `success` forbids `failureReason`.
- Records dated after `asOfDate` (except `pending` installments) are ignored and reported in `warnings`.

### Shortened `B123` Example
```json
{
  "borrowerId": "B123",
  "asOfDate": "2026-11-30",
  "outstandingBalance": 312400,
  "repaymentSchedule": [
    { "installmentNo": 17, "dueDate": "2026-10-05", "emiDue": 16600, "amountPaid": 16600, "paidDate": "2026-10-26", "status": "paid" },
    { "installmentNo": 18, "dueDate": "2026-11-05", "emiDue": 16600, "amountPaid": 8000, "paidDate": "2026-11-20", "status": "partial" }
  ]
}
```

---

## 7. Risk Indicators & Scoring (`RISK_CONFIG v2.0.0`)

### Indicators (Max 100 Points)

| Indicator | Max | Scoring Rule |
|---|---|---|
| `dpdLevel` | 20 | `0` → 0 · `1–15` → 5 · `16–30` → 10 · `31–60` → 15 · `≥ 61` → 20 |
| `dpdTrend` | 10 | OLS slope ≤ 0 → 0 · `(0, 3]` → 3 · `(3, 7]` → 6 · `> 7` or `consecutiveIncreases ≥ 3` → 10 (forced 0 if `currentDpd = 0` and last installment DPD = 0) |
| `autoDebitFailures` | 15 | 90-day window: `0` → 0 · `1` → 5 · `2` → 10 · `≥ 3` or `mandate_revoked` → 15 |
| `partialOrMissedPayments` | 15 | `3 × partial + 6 × missed` over last 6 due installments, capped at 15 |
| `incomeDecline` | 15 | Prior 3m vs recent 3m avg: `< 10%` → 0 · `10–<25%` → 5 · `25–<40%` → 10 · `≥ 40%` or `latestMonthIncome = 0` → 15 |
| `utilizationRise` | 15 | Level (`<50%` 0, `50–<75%` 4, `75–<90%` 7, `≥90%` 10) + 3m delta (`<10` 0, `10–<20` 3, `≥20` 5), capped at 15 |
| `balanceDecline` | 10 | Prior 3m vs recent 3m avg: `< 15%` → 0 · `15–<30%` → 4 · `30–<50%` → 7 · `≥ 50%` → 10 (floored at 7 if `latestBalance < EMI`) |

### Category Bands, Overrides, Confidence & Review Flags
- **Bands:** `0–24` Low · `25–49` Watchlist · `50–74` High Risk · `75–100` Critical.
- **Overrides (raise only):** `OVR_NPA` (`currentDpd > 90` → Critical), `OVR_SMA2` (`currentDpd ≥ 61` → High Risk), `OVR_MANDATE` (`mandate_revoked` in 90d and `currentDpd > 0` → High Risk).
- **Confidence:** `ok / (7 - not_applicable)` → High `≥ 85%`, Medium `60–84%`, Low `< 60%`.
- **Review flags:** `NO_DATA`, `MISSING_PAYMENT_DATA`, `INSUFFICIENT_HISTORY`, `LOW_CONFIDENCE`, `CONFLICTING_SIGNALS`, `OVERRIDE_APPLIED`.

---

## 8. Edge-Case Handling

| # | Case | Handling |
|---|---|---|
| E1 | No usable data (`NO_DATA`) | `assessmentStatus: "not_assessed"`, score/category `null`, `MANUAL_ANALYST_REVIEW` only, no AI call |
| E2 | Missing payment data | Score available indicators, `currentDpd: null` (rendered as `—`), `MISSING_PAYMENT_DATA` flag |
| E3 | Insufficient history (1–2 installments) | `dpdTrend: insufficient_data`, `INSUFFICIENT_HISTORY` flag, manual review |
| E4 | Short/gappy monthly window (< 2 of 3 months) | Indicator `insufficient_data` with month-level gap messages |
| E5 | Zero denominators | Returns `insufficient_data`, never `NaN` or `Infinity` |
| E6 | No revolving facility | `utilizationRise: not_applicable`, excluded from completeness denominator |
| E7 | Records dated after `asOfDate` | Ignored (except `pending` installments) and listed in `warnings` |
| E8 | Prepayment (`paidDate < dueDate`) | Installment DPD = `0` |
| E9 | Borrower user with no profile | `/me` shows support message; `/api/me/explanation` returns `404 PROFILE_NOT_LINKED` |
| E10 | Analyst with no assignments | `/dashboard` and `/alerts` show empty assignment state |
| E11 | Unassigned borrower | Visible to Admin/Manager with `Unassigned` badge; listed first on `/admin/assignments` |
| E12 | Empty database | Lists return `[]`; summaries return zeros; UI renders `EmptyState` |
| E13 | Unknown or out-of-scope borrower ID | Returns `404` with identical message; queries refuse with `UNKNOWN_BORROWER` |
| E14 | Replay before data exists | Point is `not_assessed`; chart renders a gap (`connectNulls={false}`) |
| E15 | Simulation on not-assessed borrower | Returns `409 NOT_ASSESSABLE` |

---

## 9. Risk Trend Over Time

`buildPointInTimeRecord(record, T)` filters installments to `dueDate ≤ T` (marking installments with `paidDate > T` as unpaid `missed` at `T`), filters auto-debits/transactions to `≤ T`, and filters snapshots to `month ≤ month(T)`. Replay runs for `months - 1` prior month-ends plus `asOfDate` (default 6, range 3–12), caching `REPLAY` rows in `RiskSnapshot`. Because the ledger stores only each installment's final paid state, partial payments made after `T` are treated as unpaid at `T`, and `outstandingBalance` uses current exposure.

---

## 10. Scenario Simulation

Supported scenarios (1–3 per request): `MISS_NEXT_EMI {count: 1–3}`, `PARTIAL_NEXT_EMI {paidPct: 1–99}`, `INCOME_CHANGE {pctChange: -100..100}`, `UTILIZATION_CHANGE {utilizationPct: 0..150}`, `CLEAR_OVERDUE`.
- `simAsOf` = last affected due date + `evaluateAfterDays` (default 30, 1–90) when installments are touched; otherwise last day of the month after baseline `asOfDate`.
- Projected months carry forward the last observed income (adjusted by `INCOME_CHANGE`), balance, and utilization (or `UTILIZATION_CHANGE`); untouched installments due by `simAsOf` are assumed paid on time.
- **Worked example (`B123`, `MISS_NEXT_EMI {count: 1}`):** `simAsOf = 2027-01-04`, score moves `70 High Risk → 79 Critical` (`dpdLevel 10→15`, `dpdTrend 10→10`, `autoDebitFailures 15→15`, `partialOrMissedPayments 3→9`, `incomeDecline 10→10`, `utilizationRise 12→10`, `balanceDecline 10→10`).

---

## 11. Portfolio Summary

Available to `ADMIN` and `MANAGER` via `/api/portfolio/summary`, `/api/portfolio/trend`, and `/api/portfolio/narrative`:
- **KPIs:** total borrowers, total exposure, exposure at risk (`High Risk` + `Critical`) and %, open alerts by severity, average score (scored only), not-assessed count & exposure, unassigned count, low-confidence count, as-of date range.
- **Breakdowns:** category distribution, DPD/SMA buckets, indicator top-reason/severe counts, month-over-month migration matrix vs previous month-end replay, product breakdown, analyst workload (plus Unassigned row), and top 10 exposure at risk.

---

## 12. AI: Grounded, Concise, Auditable

1. **AI never decides:** scores, categories, alerts, and actions are deterministic.
2. **Closed book:** only computed `Fact[]` sheets reach Gemini—never names, emails, user IDs, or raw transactions.
3. **Citations:** every item includes `factIds`.
4. **Verified before display:** 10 checks (`G_SCHEMA`, `G_FACT_IDS`, `G_NUMBERS`, `G_SUBJECT`, `G_CATEGORY`, `G_ACTIONS`, `G_FORBIDDEN`, `G_AUDIENCE_TERMS`, `G_HYPOTHETICAL`, `G_LENGTH`) with 1 retry then template fallback (`NO_API_KEY`, `LLM_ERROR`, `TIMEOUT`, `VALIDATION_FAILED`, `NO_DATA`, `NO_ALERT`, etc.).
5. **Concise limits:** `ANALYST_EXPLANATION` ≤ 150 words, `BORROWER_EXPLANATION` ≤ 130, `QUERY_ANSWER` ≤ 100, `SIMULATION_NARRATIVE` ≤ 110, `PORTFOLIO_NARRATIVE` ≤ 130 (`PROMPT_VERSION = "2.0.0"`).
6. **Gemini config:** model read from `GEMINI_MODEL` (`gemini-3.8-flash`), structured output via `responseMimeType: "application/json"` + `responseJsonSchema: z.toJSONSchema(...)`, no `temperature`/`topP`/`topK`.
7. **Borrower audience:** receives only status label (`On track`, `Needs attention`, `Action needed`, `Not enough information yet`), allowed steps, and date/reference ID.
8. **Audit log:** every non-cached generation writes an append-only `AiAuditLog` row inspectable at `/audit/[id]`.

---

## 13. API Reference

All routes set `runtime = "nodejs"` and `dynamic = "force-dynamic"`. Mutating `/api/*` requests require a same-host `Origin` header (CSRF check).

| Method & Path | Roles | Purpose |
|---|---|---|
| `POST /api/auth/login` | public | Authenticate and set `ews_session` cookie |
| `POST /api/auth/logout` | any | Clear `ews_session` cookie |
| `GET /api/auth/me` | any | Current actor summary |
| `POST /api/auth/change-password` | any | Update password & reissue session |
| `GET /api/admin/users` · `POST /api/admin/users` | ADMIN | List / create users |
| `PATCH /api/admin/users/[id]` | ADMIN | Activate, deactivate, reset password |
| `GET /api/admin/borrowers` · `POST /api/admin/borrowers` | ADMIN | List / create borrower profiles |
| `PUT /api/admin/borrowers/[id]/assignment` | ADMIN | Assign / unassign analyst |
| `POST /api/admin/ingest` | ADMIN | Ingest `ActivityPayload[]` |
| `GET /api/admin/actions` | ADMIN | Admin audit log |
| `GET /api/borrowers` | staff (scoped) | Filtered, sorted borrower list |
| `GET /api/borrowers/[id]` | staff (scoped) | Borrower detail + assessment |
| `GET /api/borrowers/[id]/explanation` | staff (scoped) | `ANALYST_EXPLANATION` |
| `GET /api/borrowers/[id]/trend` | staff (scoped) | Point-in-time `RiskTrend` |
| `POST /api/borrowers/[id]/simulate` | staff (scoped) | `SimulationResult` |
| `GET /api/alerts` | staff (scoped) | Scoped open alerts |
| `POST /api/query` | staff (scoped) | Analyst NL query + what-if routing |
| `GET /api/config/thresholds` | staff | `RISK_CONFIG` + AI limits |
| `GET /api/portfolio/summary` · `trend` · `narrative` | ADMIN, MANAGER | Portfolio analytics |
| `GET /api/me/explanation` | BORROWER | Self-view `BORROWER_EXPLANATION` |
| `GET /api/audit/ai` · `GET /api/audit/ai/[id]` | ADMIN, MANAGER | AI audit log & detail |

### Example `curl` Workflow (with cookie jar)

```bash
# 1. Login
curl -s -c cookies.txt -X POST http://localhost:3000/api/auth/login \
  -H "Origin: http://localhost:3000" -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"<ADMIN_PASSWORD>"}'

# 2. Borrowers & assessment
curl -s -b cookies.txt http://localhost:3000/api/borrowers/B123

# 3. Simulation & Query
curl -s -b cookies.txt -X POST http://localhost:3000/api/borrowers/B123/simulate \
  -H "Origin: http://localhost:3000" -H "Content-Type: application/json" \
  -d '{"scenarios":[{"type":"MISS_NEXT_EMI","count":1}]}'

curl -s -b cookies.txt -X POST http://localhost:3000/api/query \
  -H "Origin: http://localhost:3000" -H "Content-Type: application/json" \
  -d '{"question":"Why was borrower B123 flagged?"}'

# 4. Portfolio & Audit
curl -s -b cookies.txt http://localhost:3000/api/portfolio/summary
curl -s -b cookies.txt http://localhost:3000/api/audit/ai
```

---

## 14. Sample Scenarios & Expected Outcomes

| ID | Scenario | Category | Confidence | Alert | Primary Action | Notes |
|---|---|---|---|---|---|---|
| B101 | Clean payer | Low | High | none | none | Score 0 |
| B102 | One past 6-day late payment | Low | High | none | `SOFT_REMINDER` | `R_LOW_NUDGE` |
| B123 | Worked example (`dpdLevel 10, dpdTrend 10, autoDebit 15, partial 3, income 10, util 12, balance 10`) | High Risk | High | high | `PROACTIVE_CALL` | Score 70 (+ `PAYMENT_PLAN_OFFER`) |
| B104 | Utilization 35% → 88%, rest clean | Low | High | low | none | Score 12 |
| B105 | 95 DPD, multiple missed EMIs | Critical | High | critical | `RESTRUCTURING_REVIEW` | `OVR_NPA` |
| B106 | Mandate revoked, DPD 10 | High Risk | High | high | `PROACTIVE_CALL` | `OVR_MANDATE` (+ `MANUAL_ANALYST_REVIEW`) |
| B107 | 2 partial payments (DPD 56), mild income decline | Watchlist | High | medium | `SOFT_REMINDER` | Score 36 |
| B108 | Balance −55%, latest below EMI, rest clean | Low | High | low | none | Score 10 |
| B109 | Insufficient history (2 installments, no utilization) | Low | Low | none | `MANUAL_ANALYST_REVIEW` | `INSUFFICIENT_HISTORY`, `LOW_CONFIDENCE` |
| B110 | Many signals, DPD 45 | Critical | High | critical | `RESTRUCTURING_REVIEW` | Score 88, no overrides |
| B111 | DPD 0; income −45%, util 92% (+30pp), balance −60%, 2 failed auto-debits | High Risk | High | high | `PROACTIVE_CALL` | Score 50, `CONFLICTING_SIGNALS` |
| B112 | Recovering: DPD 30 → 15 → 0 | Low | High | none | `SOFT_REMINDER` | `dpdTrend` forced to 0 |
| B113 | No activity data | Not assessed | Low | none | `MANUAL_ANALYST_REVIEW` | `NO_DATA`, unassigned |
| B114 | Missing payment data | Watchlist | Low (57%) | medium | `MANUAL_ANALYST_REVIEW` | `MISSING_PAYMENT_DATA`, `LOW_CONFIDENCE`, score 27 |

---

## 15. Assumptions
- Amounts are INR whole integers.
- DPD uses the oldest-unpaid-installment convention without cross-installment payment allocation.
- SMA/NPA buckets follow RBI's 30/60/90-day classification as a heuristic, not regulatory reporting.
- "Declining balance" measures operating-account balances (`BalanceSnapshot`), not loan principal outstanding.
- Income is the sum of `credit` transactions categorized as `salary` or `business_income`.
- 3-vs-3-month windows require ≥ 2 months with data in each window.
- `asOfDate` is per-record and deterministic (`new Date()` is never used in scoring).
- Replay treats payments recorded after `T` as unpaid at `T` and uses current `outstandingBalance` for historical exposure.
- Simulation carries forward the last observed month and assumes untouched installments due by `simAsOf` are paid on time.
- Indicator weights and thresholds are expert-set starting points, **not statistically calibrated**.
- One analyst is assigned per borrower profile.
- Borrowers see a friendly status label, never numeric scores or internal risk categories.
- Query `LIST` and `COMPARE` intents run deterministically via templates; single-borrower analytical intents use the `QUERY_ANSWER` AI pipeline.

---

## 16. Limitations
- In-memory login rate limiting and assessment/AI caches (single-instance deployment only).
- SQLite for development (switch `datasource db` provider to `postgresql` in production).
- Payment ledger stores only the final state per installment, limiting point-in-time partial payment accuracy.
- No statistical model calibration or historical back-testing.
- LLM wording can still misplace emphasis even when every number is grounded; `G_NUMBERS` cannot catch an accurate number placed in a misleading clause.
- Template fallbacks are deterministic and grounded but less fluent than Gemini output.
- Temporary passwords are shown once on screen (no email delivery).
- No MFA or SSO.
- No automated audit-log retention policy or export.
- Audit logs record AI generations and admin actions, not page views.
- No automated test suite (verified via `lint`, `typecheck`, `build`, and manual checks).
- Gemini model names and SDK options evolve; keep `GEMINI_MODEL` current.

---

## 17. Trade-offs

| Decision | Chosen | Alternative | Why |
|---|---|---|---|
| Risk scoring | Deterministic rules | ML model | Full explainability without labelled default history |
| Role of LLM | Wording only over fact sheets | LLM scoring | Safety, determinism, and auditability |
| Output safety | Strict validator + template fallback | Free-form LLM text | Reliability over fluency |
| Response length | Hard word/item limits | Unbounded prose | Fast analyst scanning and consistent UI layout |
| Auth | Custom `bcryptjs` + `jose` JWT | Third-party auth library | Fewer moving parts and full control over session invalidation |
| Out-of-scope access | 404 for unknown & out-of-scope IDs | 403 on out-of-scope | Prevents borrower ID enumeration at cost of debuggability |
| User roles | Fixed at creation | Mutable role updates | Avoids stale profile/assignment links |
| Admin visibility | Admin sees all borrower/audit views | Strict operational-only admin | Operational simplicity over strict least privilege |
| Historical trend | Point-in-time replay | Daily cron backfill | Zero background scheduler, approximate history |
| Storage | SQLite + string enums/JSON | Postgres native enums | Zero-setup local development while staying Postgres-compatible |
| AI caching | On-request cache | Pre-generation on ingest | Lower token cost; first view incurs generation latency |
| Borrower UX | Status label + next steps | Numeric score + category | Avoids alarm and internal jargon at cost of score transparency |

---

## 18. Next Steps
- Switch Prisma datasource to PostgreSQL in production and move rate limiting/caches to Redis.
- Add a background re-scoring worker for batch ingestion.
- Add MFA/SSO and email delivery for temporary passwords.
- Calibrate indicator weights and cut-offs against historical portfolio outcomes.
- Replace the single-state `Installment` table with an append-only payment ledger for exact historical replay.
- Add CSV/JSON audit export and an automated test suite.
