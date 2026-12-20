# LogLens v2 — Full-Stack Error Observability, Alerting & Triage Platform

[![CI](https://github.com/piyushaa20/loglens/actions/workflows/ci.yml/badge.svg)](https://github.com/piyushaa20/loglens/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

**LogLens** is a production-styled **MERN** error monitoring and triage platform inspired by Sentry. Services ingest structured error payloads using **SHA-256 hashed project API keys**; LogLens normalizes dynamic tokens, groups duplicate errors by deterministic fingerprint, correlates errors to **releases**, evaluates automated **alert rules** with cooldown deduplication, detects **regressions**, and pushes live updates to the React dashboard over **Server-Sent Events (SSE)**.

---

## Why This Project Stands Out

| Capability | How It Works |
|---|---|
| **Dual Auth Architecture** | Dashboard uses `JWT` Bearer tokens (`bcryptjs`-hashed passwords); external SDK ingestion (`POST /api/ingest`) uses rotatable per-project `x-api-key` headers stored only as **SHA-256 hashes** in MongoDB. |
| **Multi-Project Workspaces** | Full tenant isolation — every query checks ownership against `req.user._id`, preventing cross-user access to projects, issues, events, or alerts. |
| **Deterministic Fingerprinting** | Replaces IPs, UUIDs, MongoDB ObjectIds, emails, ISO timestamps, query strings, and numeric durations (`5000ms` → `<num>ms`) before SHA-256 hashing. Includes a side-by-side **Fingerprint Comparator** in the UI. |
| **Automatic Regression Detection** | If a `resolved` issue receives a newer matching event, LogLens automatically reopens it, increments `regressionCount`, logs an audit entry, and triggers regression alert rules. |
| **Real-Time Live Stream (SSE)** | Uses native HTTP Server-Sent Events (`/api/stream`) with 20s heartbeats to push new issues, regressions, and firing alerts live—with toast notifications and a pulsing `LIVE` indicator. |
| **Alert Rules Engine** | Supports `new_issue`, `regression`, and `threshold` (≥ N events in M minutes) rules, severity filters, cooldown deduplication to stop alert storms, Acknowledge/Resolve workflow, and optional HTTP webhook dispatch with `AbortController` timeouts. |
| **Release Tracking** | Correlates ingested events with `release` tags (e.g. `v2.4.1`) so teams see which deployment introduced spikes or critical errors. |
| **Bulk Triage & Safe Export** | Multi-select bulk Resolve / Investigate / Ignore / Reopen / Delete, plus filtered **CSV / JSON export** with RFC-4180 quoting and spreadsheet **formula-injection sanitization**. |
| **Developer UX** | Global `Ctrl+K` Command Palette, `7d / 14d / 30d` timeframe selector, one-click Demo Workspace login, and copyable Express.js error-capture middleware snippet. |

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 18, Vite 6, React Router 6, Recharts, Lucide Icons, native `EventSource` (SSE) |
| **Backend** | Node.js (ESM), Express 5, Zod, Helmet, CORS, Morgan, `bcryptjs`, `jsonwebtoken`, `express-rate-limit` |
| **Database** | MongoDB, Mongoose 8 (compound unique indexes & aggregation pipelines) |
| **Testing** | Node.js built-in test runner (`node:test`), `node:assert/strict`, Supertest |

---

## Architecture

```mermaid
flowchart LR
    SDK["External Apps / Express Middleware"] -->|"POST /api/ingest (x-api-key)"| API["Express 5 API (:5000)"]
    UI["React Dashboard (:5173)"] -->|"REST API (Bearer JWT)"| API
    API -->|"SSE /api/stream"| UI
    API --> Limiter["Rate Limiters + Helmet + Zod"]
    Limiter --> Ingest["Ingest Service + SHA-256 Fingerprinter"]
    Ingest --> Alerts["Alert Rules Engine (cooldown + webhook)"]
    Ingest --> DB[("MongoDB")]
    Alerts --> DB
    Alerts --> Hub["SSE Stream Hub"]
    Ingest --> Hub
    Hub --> UI
```

---

## Project Structure

```text
LogLens/
├── package.json
├── server/
│   ├── .env.example
│   └── src/
│       ├── index.js                  # DB connect, HTTP server, graceful SIGINT/SIGTERM shutdown
│       ├── app.js                    # Express app factory (exported for Supertest)
│       ├── config/env.js             # Environment configuration loader
│       ├── models/
│       │   ├── User.js               # Accounts (passwordHash excluded by default)
│       │   ├── Project.js            # Workspaces + hashed API key metadata
│       │   ├── Issue.js              # Grouped issues + release tags + notes + audit log
│       │   ├── ErrorEvent.js         # Individual raw occurrences
│       │   ├── AlertRule.js          # Automated alert conditions & cooldowns
│       │   └── AlertEvent.js         # Triggered alert history
│       ├── utils/
│       │   ├── fingerprint.js        # Normalization + SHA-256 hashing
│       │   ├── apiKey.js             # API key generator + SHA-256 hashing
│       │   ├── csv.js                # RFC-4180 + formula-injection safe CSV serializer
│       │   └── AppError.js           # Operational error class
│       ├── middleware/
│       │   ├── auth.js               # JWT (requireAuth) + API key (requireApiKey)
│       │   ├── validate.js           # Zod schema validation middleware
│       │   ├── rateLimiter.js        # Per-route express-rate-limit guards
│       │   └── errorHandler.js       # 404 + global JSON error handler
│       ├── services/
│       │   ├── ingestService.js      # Grouping, severity escalation, regression reopen
│       │   ├── alertService.js       # Rule evaluation, cooldown, webhook dispatch
│       │   ├── streamHub.js          # In-memory SSE pub/sub hub
│       │   └── sampleData.js         # Multi-release sample dataset
│       ├── controllers/              # auth, project, ingest, issue, stats, alert
│       ├── routes/                   # auth, project, ingest, issue, stats, alert, stream
│       ├── scripts/seed.js           # Creates demo user, 2 projects, rules, issues & alerts
│       └── tests/                    # fingerprint.test.js, csv.test.js, api.test.js
└── client/
    └── src/
        ├── context/AuthContext.jsx   # JWT session, project scope, SSE stream & toasts
        ├── api/client.js             # Fetch wrapper + blob download helper
        ├── components/               # Sidebar, CommandPalette (Ctrl+K), Charts, Badges, States
        └── pages/
            ├── AuthPage.jsx          # Login, Sign Up & 1-click Demo Workspace
            ├── OverviewPage.jsx      # KPIs, 7/14/30d trends, severity, services, environments
            ├── IssuesPage.jsx        # Multi-filter search, bulk triage, CSV/JSON export
            ├── IssueDetailPage.jsx   # Signature, stack trace, events, notes & audit timeline
            ├── ReleasesPage.jsx      # Release error comparison & critical event breakdown
            ├── AlertsPage.jsx        # Alert history, acknowledge/resolve, rule builder
            ├── ProjectsPage.jsx      # Workspace CRUD, API key rotation & Express SDK snippet
            └── IngestPage.jsx        # Simulator, sample seeder & Fingerprint Comparator
```

---

## Setup & Running Locally

### Prerequisites

- **Node.js** v18+ (tested on v24.16.0)
- **MongoDB** running locally (`mongodb://127.0.0.1:27017`) or MongoDB Atlas

### 1. Install Dependencies

```bash
npm run install:all
```

### 2. Environment Variables

Copy `server/.env.example` to `server/.env` and set a strong `JWT_SECRET`:

```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/loglens
CLIENT_ORIGIN=http://localhost:5173
NODE_ENV=development
JWT_SECRET=replace-with-a-strong-random-secret
JWT_EXPIRES_IN=7d
```

### 3. Seed the Demo Workspace

```bash
npm run seed
```

Demo credentials created by the seed script:

- **Email:** `demo@loglens.dev`
- **Password:** `LogLens123!`
- **Core Platform API Key:** `ll_demo_core_platform_key_2026_loglens`
- **Checkout Web API Key:** `ll_demo_checkout_web_key_2026_loglens`

### 4. Start Backend & Frontend

```bash
# Terminal 1 — Backend API (http://localhost:5000)
npm run dev:server

# Terminal 2 — React UI (http://localhost:5173)
npm run dev:client
```

Open **`http://localhost:5173`** and click **Enter Demo Workspace**!

---

## Key API Endpoints

| Area | Method & Endpoint | Auth |
|---|---|---|
| Health | `GET /api/health` | Public |
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` | Public / JWT |
| Projects | `GET /api/projects`, `POST /api/projects`, `POST /api/projects/:id/rotate-key`, `DELETE /api/projects/:id` | JWT |
| External Ingest | `POST /api/ingest`, `POST /api/ingest/batch` | `x-api-key` |
| Ingest Lab | `POST /api/ingest/simulate`, `POST /api/ingest/sample`, `POST /api/ingest/fingerprint-preview` | JWT |
| Real-Time Stream | `GET /api/stream?token=<jwt>` | JWT (SSE) |
| Analytics | `GET /api/stats?projectId=&days=7\|14\|30` | JWT |
| Issues | `GET /api/issues`, `GET /api/issues/export?format=csv\|json`, `POST /api/issues/bulk`, `GET/PATCH/DELETE /api/issues/:id` | JWT |
| Alerts | `GET/POST /api/alerts/rules`, `PATCH/DELETE /api/alerts/rules/:id`, `GET /api/alerts/events`, `PATCH /api/alerts/events/:id` | JWT |

### Test External Ingestion via `curl`

```bash
curl -X POST http://localhost:5000/api/ingest \
  -H "Content-Type: application/json" \
  -H "x-api-key: ll_demo_core_platform_key_2026_loglens" \
  -d '{
    "service": "payment-worker",
    "environment": "production",
    "release": "v2.4.1",
    "severity": "critical",
    "errorType": "ConnectionTimeoutError",
    "message": "Timeout connecting to postgres host 10.0.55.12:5432 after 5000ms"
  }'
```

*(If your React dashboard is open, you should see a live toast notification over SSE.)*

---

## Testing & Verification

Run all unit and integration tests:

```bash
npm test
```

**17/17 tests passing — 0 failures.**

The test suite covers:

- `src/tests/fingerprint.test.js` — dynamic token normalization (`<ip>`, `<uuid>`, `<id>`, `<timestamp>`, `<email>`, `<query>`, `<num>ms`), grouping equivalence, and isolation by service/type.
- `src/tests/csv.test.js` — CSV quoting and spreadsheet formula-injection neutralization.
- `src/tests/api.test.js` — unauthenticated `401` enforcement, registration/login/JWT, API key rotation invalidation, ingest validation, duplicate grouping, severity escalation, release tagging, regression auto-reopen, audit log, multi-tenant isolation, threshold alert cooldown and acknowledgment, fingerprint comparator, bulk triage, CSV export, stats aggregations, and cascading deletes.

### Bug Caught & Fixed During Testing

During v1 unit testing, `\b\d+(?:\.\d+)?\b` failed to normalize numeric durations like `5000ms` versus `3000ms` because there is no word boundary between `0` and `m`. Switching to `/(?<![a-z0-9_])\d+(?:\.\d+)?(?=[a-z]*\b)/gi` resolved all five failing assertions and ensured timeout errors group cleanly regardless of latency value.

### Production Build

```bash
npm run build:client
```

---

## Security & Design Decisions

- **Hashed API Keys:** Raw `ll_...` keys are shown **only once** at creation/rotation; MongoDB stores only the SHA-256 hash and short prefix.
- **Tenant Isolation:** Issue, event, rule, and alert queries are scoped by project IDs owned by `req.user._id`.
- **Safe Search & CSV Export:** Search queries escape regex metacharacters to reduce ReDoS risk; CSV exports neutralize leading `=`, `+`, `-`, `@`, tab, and carriage-return characters against formula injection.
- **Rate Limiting & Hardening:** Route-specific `express-rate-limit` guards, `helmet`, strict CORS origins, `256kb` payload cap, and centralized JSON error envelopes.
- **Graceful Webhook Timeouts:** Outbound alert webhooks use `AbortController` with a 3s timeout so slow receivers do not indefinitely stall ingestion.

---

## Known Limitations & Roadmap

- **In-memory SSE Hub:** The current hub supports a single Node instance. Multi-instance horizontal scaling would require shared pub/sub infrastructure such as Redis Pub/Sub.
- **No Event Retention TTL:** Production deployments should add a MongoDB TTL index on `ErrorEvent.timestamp` (e.g. 30 or 90 days) to bound storage.
- **No Team RBAC Invites:** Each workspace currently belongs to a single owner account; adding `ProjectMember` roles (`admin`, `developer`, `viewer`) is a natural next step.
- **UTC Chart Buckets:** Daily trend charts group timestamps in UTC.

---

## Screenshots & Demo

### Login & Demo Workspace

![Login](docs/auth.png)

### Live Overview Dashboard

![Overview](docs/overview.png)

### Issues & Bulk Triage

![Issues](docs/issues.png)

### Alerts & Rules Engine

![Alerts](docs/alerts.png)

### Releases Impact Chart

![Releases](docs/releases.png)

### Projects & API Keys

![Projects](docs/projects.png)

### Ingest Lab & Fingerprint Comparator

![Ingest Lab](docs/ingest.png)

---

## AI-Assisted Development Experience (Code0 VS Code Extension)

I used the **[Code0 VS Code Extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0)** to analyze five important areas of LogLens. The analysis helped me understand the existing implementation, trace execution flows, review security considerations, and identify potential edge cases. The five tasks were analysis-only; no source code modifications were made as part of these Code0 tasks.

### Task 1: Error Fingerprinting & Normalization

**Files analyzed:** `server/src/utils/fingerprint.js`

- Analyzed how dynamic values such as timestamps, UUIDs, MongoDB ObjectIds, IP addresses, emails, query strings, and standalone numbers are normalized before fingerprint generation.
- Traced how the normalized service, error type, and message are combined into a signature and hashed using SHA-256, producing a shortened fingerprint.
- Reviewed examples such as dynamic IDs and timeout values to understand how similar errors are grouped.
- Identified potential edge cases: the IPv4 pattern does not validate each octet, and unescaped separators in the signature could theoretically create ambiguous combinations.

![Code0 Task 1 - Fingerprinting](docs/code0task-1.png)

### Task 2: Dual Authentication & API Key Hashing

**Files analyzed:** `server/src/middleware/auth.js`, `server/src/utils/apiKey.js`, `server/src/models/Project.js`

- Traced JWT authentication for dashboard users, including token verification, expiration handling, and user lookup.
- Analyzed project API-key authentication for external ingestion, including key generation, SHA-256 hashing, database lookup, and last-used timestamp updates.
- Reviewed key rotation and how replacing the stored hash invalidates the previous API key.
- Identified security considerations involving fallback JWT secrets, query-string tokens used by SSE, token revocation, and API-key validation.

![Code0 Task 2 - Authentication](docs/code0task-2.png)

### Task 3: Alert Rules Engine & Cooldown Deduplication

**File analyzed:** `server/src/services/alertService.js`

- Traced how enabled alert rules are evaluated for `new_issue`, `regression`, and `threshold` conditions.
- Reviewed severity filtering, event counting within a time window, and cooldown checks using `lastTriggeredAt`.
- Analyzed alert event creation, webhook dispatch, SSE notifications, and acknowledgment/resolution behavior.
- Identified potential edge cases involving concurrent ingestion, rule-wide cooldown behavior, future-dated events, and non-transactional persistence.

![Code0 Task 3 - Alert Engine](docs/code0task-3.png)

### Task 4: SSE Live Stream Hub & React Integration

**Files analyzed:** `server/src/services/streamHub.js`, `client/src/context/AuthContext.jsx`

- Traced how the backend maintains multiple SSE connections using a user-to-response map.
- Reviewed stream setup, response headers, 20-second heartbeat messages, event publishing, and disconnect cleanup.
- Analyzed how React creates an `EventSource`, listens for `connected`, `ingest`, and `alert` events, and refreshes dashboard data.
- Identified scalability and reliability considerations involving in-memory connections, missed events during disconnection, JWT expiration during reconnection, and connection cleanup.

![Code0 Task 4 - SSE Integration](docs/code0task-4.png)

### Task 5: Bulk Triage, CSV Injection Safety & Tests

**Files analyzed:** `server/src/utils/csv.js`, `server/src/tests/api.test.js`

- Reviewed bulk issue ID validation, project ownership checks, status updates, and deletion behavior.
- Traced CSV and JSON export filtering, sorting, and the 1,000-issue export limit.
- Analyzed CSV formula-injection protection for values beginning with formula-triggering characters and CSV quoting for commas, quotes, and newlines.
- Reviewed automated tests covering CSV sanitization, CSV quoting, bulk triage, CSV export, and multi-tenant isolation.
- Identified potential edge cases involving mixed valid and invalid IDs, non-transactional bulk deletion, and formula values with leading whitespace.

![Code0 Task 5 - Bulk Triage and CSV Safety](docs/code0task-5.png)

### Independent Testing & Verification

After the Code0 analysis, I ran the backend automated test suite using `npm test`.

**Result: 17/17 tests passed, with 0 failures.**

The tests cover authentication, API-key rotation, event ingestion, fingerprint normalization, duplicate grouping, regression detection, alert cooldowns, tenant isolation, bulk triage, CSV export, and other API behaviors.

Code0 was used as an analysis assistant. The potential risks and edge cases documented above are analysis findings and were not all independently reproduced as defects. The five Code0 tasks did not modify the source code.

---

## Live Deployment

- **Frontend:** [https://loglens-six.vercel.app/](https://loglens-six.vercel.app/)
- **Backend API:** [https://loglens-api-0brs.onrender.com/](https://loglens-api-0brs.onrender.com/)
- **Health Check:** [https://loglens-api-0brs.onrender.com/api/health](https://loglens-api-0brs.onrender.com/api/health)

---

## License

This project is licensed under the [MIT License](LICENSE).
