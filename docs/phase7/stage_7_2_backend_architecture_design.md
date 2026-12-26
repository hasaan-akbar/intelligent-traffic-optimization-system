# Phase 7 — Stage 7.2: Backend Architecture & Database Design

**Project:** Intelligent Traffic Signal Optimization System (ITSOS)  
**Target Stack:** Node.js `v24.21.0` · Express.js (ES Modules) · MySQL `8.x` · Python `3.13` ML Engine (`child_process.spawn`)  
**API Prefix & Port:** `/api` on `PORT=8000` (matching `frontend/.env.example` and `SRS Table 12`)  
**Status:** Design Specification Only — No application code, SQL files, migrations, or packages created in Stage 7.2.

---

## 1. Final Backend Architecture

### 1.1 High-Level Layered Architecture

The ITSOS backend adopts a **Strict Layered Modular Architecture** (`NFR-07`) with an embedded **Asynchronous ML Job Runner** (`NFR-09`) that executes the existing verified Python ML Engine CLI scripts in isolated child processes without modifying any Python, SUMO, or React code.

```mermaid
flowchart TB
    Frontend["React 18 + Vite Frontend<br/>(frontend/ — Unchanged)<br/>VITE_API_BASE_URL=http://localhost:8000/api"]

    subgraph ExpressApp["Node.js + Express.js Backend (backend/src/)"]
        direction TB
        MW["Global Middleware<br/>Helmet · CORS · Request Logger · Rate Limiter · JSON Parser"]
        Routes["Feature Routers (/api/*)<br/>Auth · Users · Dashboard · Videos · Intersections<br/>Experiments · RL · GA · Reports · Jobs"]
        AuthVal["Route Middleware<br/>JWT Auth · RBAC Guard · Zod Validator · Multer Upload"]
        Controllers["Controllers<br/>HTTP Parse → Service Call → Envelope Format"]
        Services["Domain Services<br/>Business Rules · Ownership · Immutability (NFR-05)"]
        Repos["Repositories<br/>Parameterized mysql2/promise SQL Queries"]
        MLRunner["ML Engine Bridge (src/ml/)<br/>JobManager · PythonRunner (spawn, shell:false) · 5 CLI Adapters"]
        ErrMW["Centralized Error Handler<br/>Structured JSON Envelope"]
    end

    subgraph Persistence["Persistence & External Execution"]
        direction LR
        MySQL[("MySQL 8.x Database<br/>11 Normalized Tables")]
        Storage[("Backend Local Storage<br/>backend/storage/<br/>uploads/ · jobs/ · reports/")]
        PyEngine["Python 3.13 ML Engine<br/>5 Verified CLI Scripts<br/>+ Eclipse SUMO / TraCI + YOLO11n"]
        Preserved[("Preserved Phase 1–6 Artifacts<br/>READ-ONLY<br/>ml-engine/artifacts/ · datasets/processed/")]
    end

    Frontend <-->|"REST JSON / Multipart / Streams"| MW
    MW --> Routes --> AuthVal --> Controllers --> Services
    Services --> Repos <--> MySQL
    Services -->|"202 Accepted (Async Jobs)"| MLRunner
    MLRunner -->|"Sync Job State & Logs"| Repos
    MLRunner -->|"child_process.spawn"| PyEngine
    PyEngine -->|"Write Unique Job JSON/MP4/CSV/PDF"| Storage
    PyEngine -.->|"Read-Only Weights/Policies"| Preserved
    Services --> Storage
    Controllers -.->|"next(err)"| ErrMW
```

### 1.2 Architectural Decisions (Defaults Adopted)

| Decision Area | Adopted Default | Rationale |
| :--- | :--- | :--- |
| **Legacy FastAPI Placeholders** | **Option B:** Leave `backend/app/` and its 39 empty (`0-byte`) placeholder files untouched; build the Express application under `backend/src/`. | Zero destructive changes, preserves repository structure history, clean separation from new ESM codebase. |
| **Module System** | Native ES Modules (`"type": "module"` in `backend/package.json`). | Modern Node.js `v24.21.0` standard; aligns with React frontend ESM conventions. |
| **Database Driver** | `mysql2/promise` with parameterized prepared statements and connection pooling (no heavy ORM). | Full control over MySQL 8.x constraints, composite indexes, transactions, and zero ORM abstraction overhead. |
| **Validation Library** | `zod` schema validation middleware. | Declarative, composable schemas matching `frontend/src/utils/validation.js` and `VAL-01`–`VAL-05`. |
| **Async Job Execution** | In-process `JobManager` backed by MySQL `background_jobs` table + bounded concurrency queue (`MAX_CONCURRENT_JOBS`). | Satisfies `NFR-09` without requiring external Redis/Celery infrastructure in academic/local deployment, while remaining crash-recoverable via MySQL state. |
| **Scenario Compatibility** | Support all 5 scenarios (`low`, `medium`, `high`, `balanced`, `rush_hour`) in MySQL; **never silently map** `medium` to `balanced`. Reject unsupported scenarios per CLI script with HTTP `400`. | Preserves scientific integrity (`NFR-05`, `NFR-06`) and avoids silently altering experimental demand profiles. |

---

## 2. Complete Folder & Module Structure

`backend/app/` remains untouched (0-byte placeholders). All Node.js + Express code resides under `backend/src/`:

```text
backend/
├── app/                          # UNTOUCHED legacy 0-byte FastAPI placeholders (Option B)
├── package.json                  # ESM config, scripts, dependencies (Stage 7.3)
├── .env.example                  # Environment template (Stage 7.3)
├── README.md                     # Setup & API guide (Stage 7.8)
├── storage/                      # Runtime writable storage (gitignored, created at startup)
│   ├── uploads/videos/           # User-uploaded raw MP4 files (VPR-06)
│   ├── jobs/<job_uuid>/          # Isolated per-job ML Engine output directories
│   └── reports/                  # Generated CSV & PDF reports
├── tests/                        # Vitest + Supertest suite (Stage 7.7)
└── src/
    ├── server.js                 # Process entrypoint, DB check, orphan job recovery, graceful shutdown
    ├── app.js                    # Express app factory (middleware, routes, 404, error handler)
    ├── config/
    │   ├── env.js                # Zod-validated environment configuration
    │   ├── database.js           # mysql2/promise connection pool + health check + transaction helper
    │   └── paths.js              # Resolved repo root, ML scripts, storage dirs, read-only guards
    ├── middleware/
    │   ├── auth.middleware.js    # JWT verification (requireAuth) + RBAC (requireRole)
    │   ├── validate.middleware.js# Zod validator for req.body, req.query, req.params
    │   ├── upload.middleware.js  # Multer MP4 disk storage, MIME/extension/size limits (VAL-01)
    │   ├── rateLimit.middleware.js# Auth endpoint brute-force protection
    │   └── error.middleware.js   # 404 handler + centralized ApiError / MySQL / Multer error formatter
    ├── ml/
    │   ├── pythonRunner.js       # Safe child_process.spawn (shell:false, timeout, ring buffer, kill)
    │   ├── jobManager.js         # Concurrency queue, PID tracking, MySQL status sync, cancellation
    │   └── adapters/
    │       ├── videoAdapter.js   # analyze_video.py CLI builder & summary JSON parser
    │       ├── gaAdapter.js      # optimize_ga.py CLI builder & plan/history JSON parser
    │       ├── rlAdapter.js      # train_rl.py CLI builder & policy/history JSON parser
    │       ├── evalAdapter.js    # evaluate_controller.py CLI builder & metrics JSON parser
    │       └── compareAdapter.js # compare_controllers.py CLI builder & evaluation JSON parser
    ├── utils/
    │   ├── ApiError.js           # Typed operational error class (status, error_code, detail)
    │   ├── response.js           # Standard sendSuccess / sendAccepted / sendPaginated helpers
    │   ├── logger.js             # Structured JSON/console logger
    │   ├── pagination.js         # Query parser for page, limit, sort_by, sort_dir, search
    │   ├── csvBuilder.js         # RFC-4180 CSV serializer for reports & comparisons
    │   ├── pdfBuilder.js         # PDFKit report generator (FR-14)
    │   └── fileGuard.js          # Path traversal prevention & read-only artifact protection
    └── modules/
        ├── health/               # health.routes.js, health.controller.js
        ├── auth/                 # auth.{routes,controller,service,repository,schema}.js
        ├── users/                # users.{routes,controller,service,repository,schema}.js
        ├── dashboard/            # dashboard.{routes,controller,service,repository,schema}.js
        ├── videos/               # videos.{routes,controller,service,repository,schema}.js
        ├── intersections/        # intersections.{routes,controller,service,repository,schema}.js
        ├── experiments/          # experiments.{routes,controller,service,repository,schema}.js
        ├── rl/                   # rl.{routes,controller,service,repository,schema}.js
        ├── ga/                   # ga.{routes,controller,service,repository,schema}.js
        ├── reports/              # reports.{routes,controller,service,repository,schema}.js
        └── jobs/                 # jobs.{routes,controller,service,repository,schema}.js
```

### 2.1 Module Responsibility & Dependency Matrix

| Module | Primary Responsibility | Routes & Controllers | Services & Repositories | Validation Schemas | MySQL Tables Used | Module / Service Dependencies |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`health`** | Verify Express, MySQL pool, Python executable, and storage writability | `GET /api/health` | None (uses `config/database.js` & `fs.access`) | None | Pool `SELECT 1` | `config/database`, `config/paths` |
| **`auth`** | Registration, login, JWT issuance, current user profile, logout (`FR-01`, `NFR-04`) | `auth.routes.js`, `auth.controller.js` | `auth.service.js`, `auth.repository.js` | `registerSchema`, `loginSchema` | `users` | `bcryptjs`, `jsonwebtoken`, `config/env` |
| **`users`** | Admin user listing, role/status governance, deletion (`FR-16`) | `users.routes.js`, `users.controller.js` | `users.service.js`, `users.repository.js` | `listUsersQuerySchema`, `updateUserSchema` | `users` | `middleware/auth` (`admin` only) |
| **`dashboard`** | Aggregated KPIs by range (`1h/24h/7d`), best controller, benchmarks, recent runs & activity (`FR-02`, `WP-01`) | `dashboard.routes.js`, `dashboard.controller.js` | `dashboard.service.js`, `dashboard.repository.js` | `dashboardQuerySchema` | `intersections`, `experiments`, `simulation_metrics`, `videos`, `background_jobs`, `experiment_logs` | Read-only aggregation across domain tables |
| **`videos`** | MP4 upload/validation, sample video management, CV job dispatch, status/results, annotated artifact streaming (`FR-03`–`06`, `VPR-01`–`07`) | `videos.routes.js`, `videos.controller.js` | `videos.service.js`, `videos.repository.js` | `listVideosQuerySchema`, `analyzeVideoSchema`, `createSampleVideoSchema` | `videos`, `video_analyses`, `background_jobs` | `middleware/upload`, `ml/jobManager`, `ml/adapters/videoAdapter`, `utils/fileGuard` |
| **`intersections`** | 4-way intersection CRUD, phase/approach JSON validation (`FR-07`, `ISR-01`–`04`, `VAL-02`) | `intersections.routes.js`, `intersections.controller.js` | `intersections.service.js`, `intersections.repository.js` | `createIntersectionSchema`, `updateIntersectionSchema`, `listIntersectionsQuerySchema` | `intersections`, `experiments` (FK delete check) | `config/paths` |
| **`experiments`** | Experiment registry CRUD, `NFR-05` immutability, simulation execution, metrics, logs, controller comparison & 3-way benchmark (`FR-08`, `11`–`13`, `15`, `VAL-03`, `VAL-05`) | `experiments.routes.js`, `experiments.controller.js` | `experiments.service.js`, `experiments.repository.js` | `createExperimentSchema`, `updateExperimentSchema`, `runSimulationSchema`, `compareQuerySchema`, `benchmarkSchema` | `experiments`, `intersections`, `simulation_metrics`, `experiment_logs`, `background_jobs`, `rl_models`, `ga_runs` | `ml/jobManager`, `ml/adapters/evalAdapter`, `ml/adapters/compareAdapter` |
| **`rl`** | Trigger RL training, list saved policies (including seeded Phase 5 policies), trigger policy evaluation (`FR-09`, `WP-04`) | `rl.routes.js`, `rl.controller.js` | `rl.service.js`, `rl.repository.js` | `trainRlSchema`, `evaluatePolicySchema`, `listPoliciesQuerySchema` | `rl_models`, `experiments`, `experiment_logs`, `background_jobs` | `experiments.repository`, `ml/jobManager`, `ml/adapters/rlAdapter`, `ml/adapters/evalAdapter` |
| **`ga`** | Trigger GA optimization, list GA runs & evolved timing plans (`FR-10`, `WP-05`) | `ga.routes.js`, `ga.controller.js` | `ga.service.js`, `ga.repository.js` | `optimizeGaSchema`, `listGaRunsQuerySchema` | `ga_runs`, `experiments`, `experiment_logs`, `background_jobs` | `experiments.repository`, `ml/jobManager`, `ml/adapters/gaAdapter` |
| **`reports`** | Generate CSV/PDF reports, list/filter history, preview metadata, stream downloads, retry failed (`FR-14`, `WP-06`) | `reports.routes.js`, `reports.controller.js` | `reports.service.js`, `reports.repository.js` | `createReportSchema`, `listReportsQuerySchema` | `reports`, `experiments`, `simulation_metrics`, `videos`, `video_analyses`, `ga_runs`, `rl_models` | `utils/csvBuilder`, `utils/pdfBuilder`, `utils/fileGuard` |
| **`jobs`** | Unified background job status polling, listing, and process cancellation (`NFR-09`) | `jobs.routes.js`, `jobs.controller.js` | `jobs.service.js`, `jobs.repository.js` | `listJobsQuerySchema` | `background_jobs` | `ml/jobManager` |

---

## 3. Middleware & Request Lifecycle

### 3.1 Request Execution Flow

Every HTTP request traverses a deterministic, 6-stage pipeline:

```text
Incoming HTTP Request
  1. Global Security & Parsing Middleware
     (helmet → cors → requestId & logger → express.json / urlencoded)
  2. Router Matching (/api/<module>/...)
  3. Route-Level Guards
     (rateLimiter [auth only] → requireAuth → requireRole → uploadMiddleware [videos only] → validate(zodSchema))
  4. Controller (asyncHandler wrapper)
     - Extracts validated params/query/body + req.user
     - Invokes Domain Service
     - Formats response via sendSuccess / sendAccepted / stream
  5. Domain Service
     - Enforces business rules (ownership, NFR-05 immutability, VAL-01..05, scenario/algorithm compatibility)
     - Coordinates Repositories (with MySQL transactions where multi-table writes occur)
     - Dispatches async jobs to JobManager (returns 202 immediately)
  6. Repository / ML Runner
     - Repository executes parameterized mysql2/promise SQL queries
     - JobManager spawns Python CLI in background, persists results on completion
  7. Centralized Error Middleware (on any thrown/forwarded error)
     - Normalizes ApiError, ZodError, MulterError, MySQL error codes (ER_DUP_ENTRY, ER_NO_REFERENCED_ROW_2, ER_ROW_IS_REFERENCED_2)
     - Responds with standard error JSON envelope (never leaks stack traces in production)
```

### 3.2 Core Infrastructure Specifications
- **Express Initialization (`src/app.js` & `src/server.js`):** `app.js` exports a pure `createApp()` factory (enabling isolated Supertest testing without binding a port). `server.js` validates environment variables via `config/env.js`, tests MySQL connectivity, marks any stale `RUNNING`/`QUEUED` jobs from a prior crash as `FAILED` (crash recovery), ensures `backend/storage/{uploads/videos,jobs,reports}` exist, and starts listening on `PORT` (`8000`).
- **Environment Validation (`src/config/env.js`):** Uses Zod to validate at startup: `NODE_ENV`, `PORT` (default `8000`), `DB_HOST`, `DB_PORT` (default `3306`), `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_POOL_LIMIT` (default `10`), `JWT_SECRET` (min 32 chars), `JWT_EXPIRES_IN` (default `24h`), `JWT_REMEMBER_EXPIRES_IN` (default `7d`), `FRONTEND_ORIGIN` (default `http://localhost:5173`), `PYTHON_EXECUTABLE`, `PROJECT_ROOT`, `STORAGE_DIR`, `MAX_CONCURRENT_JOBS` (default `2`), `JOB_TIMEOUT_MS` (default `1800000` / 30 min). Missing critical variables cause immediate fail-fast exit with a clear message.
- **MySQL Connection Pooling (`src/config/database.js`):** Uses `mysql2/promise.createPool({ host, port, user, password, database, waitForConnections: true, connectionLimit, queueLimit: 0, timezone: 'Z', decimalNumbers: true })` plus a `withTransaction(async (conn) => ...)` helper for atomic multi-table operations.
- **Security Middleware:**
  - `helmet()` for HTTP security headers (`X-Content-Type-Options`, `X-Frame-Options`, etc.).
  - `cors({ origin: env.FRONTEND_ORIGIN, credentials: true, methods: ['GET','POST','PUT','PATCH','DELETE','OPTIONS'], allowedHeaders: ['Content-Type','Authorization'] })`.
  - `express.json({ limit: '2mb' })` to prevent payload DoS.
  - `express-rate-limit` on `/api/auth/login` and `/api/auth/register` (e.g., 20 requests / 15 min per IP).
- **Graceful Shutdown (`src/server.js`):** Traps `SIGINT` and `SIGTERM`: stops accepting new HTTP connections, cancels/terminates any active Python child processes cleanly (`SIGTERM` → grace period → `SIGKILL`), updates interrupted `background_jobs` rows to `FAILED` (`Server shutdown`), closes the MySQL pool, and exits cleanly.

---

## 4. Complete REST API Contract

### 4.1 Standard Envelopes & Conventions

**Synchronous Success (`200 OK` / `201 Created`):**
```json
{
  "success": true,
  "message": "Request completed successfully",
  "data": {}
}
```

**Asynchronous Job Accepted (`202 Accepted` — `SRS Section 4.3`, `NFR-09`):**
```json
{
  "success": true,
  "message": "Background job queued for execution",
  "data": {
    "job_id": "7f9c2d10-8e4b-4b2a-9f1e-123456789abc",
    "job_type": "simulation",
    "reference_id": 208,
    "status": "QUEUED",
    "poll_url": "/api/jobs/7f9c2d10-8e4b-4b2a-9f1e-123456789abc"
  }
}
```

**Error Response (`4xx` / `5xx`):**
```json
{
  "success": false,
  "detail": "Human-readable error explanation",
  "error_code": "VALIDATION_ERROR",
  "status": 400
}
```
*(When Zod field validation fails, an optional `errors: { field: "message" }` map may be included alongside `detail` for form field highlighting.)*

**Pagination, Sorting, Filtering & Search Conventions (All List Endpoints):**
- Query params: `page` (int ≥ 1, default `1`), `limit` (int `1..100`, default `20`), `search` (trimmed string), `sort_by` (whitelisted column enum per endpoint), `sort_dir` (`asc` | `desc`, default `desc`).
- Response `data` shape for paginated lists:
```json
{
  "items": [],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 42,
    "total_pages": 3
  },
  "summary": {}
}
```

### 4.2 Complete Endpoint Specification Matrix

> **Auth Legend:** `Public` = no token; `Any Auth` = `registered_user | researcher | admin`; `Admin` = `admin` only.  
> **Ownership Rule:** On `PUT`/`DELETE`/`POST cancel` for user-owned resources (`videos`, `experiments`, `reports`), non-admin users may only mutate their own records (`403 FORBIDDEN` otherwise).

#### A. System Health

| # | Method & URL | Auth / Role | Mode | Params / Body & Validation | Success (`Status`) | Error Codes | MySQL Tables |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `GET /api/health` | Public | Sync | None | `200`: `{ status: "ok", uptime_s, db: "connected", python_available: true, timestamp }` | `503 SERVICE_UNAVAILABLE` (DB down) | Pool check |

#### B. Authentication (`FR-01`, `NFR-04`)

| # | Method & URL | Auth / Role | Mode | Params / Body & Validation | Success (`Status`) | Error Codes | MySQL Tables |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 2 | `POST /api/auth/register` | Public | Sync | Body: `{ name (min 2), email (valid email), password (min 8, ≥1 digit or symbol) }`. Self-registration always assigns `registered_user`. | `201`: `{ user: { id, name, email, role, is_active, created_at }, access_token, token_type: "Bearer", expires_in }` | `400 VALIDATION_ERROR`, `409 EMAIL_ALREADY_EXISTS`, `429 RATE_LIMITED` | `users` |
| 3 | `POST /api/auth/login` | Public | Sync | Body: `{ email (valid email), password (min 8), remember?: boolean }` | `200`: `{ user: { id, name, email, role }, access_token, token_type: "Bearer", expires_in }` | `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS`, `403 ACCOUNT_DISABLED`, `429 RATE_LIMITED` | `users` |
| 4 | `GET /api/auth/me` | Any Auth | Sync | Header: `Authorization: Bearer <token>` | `200`: `{ id, name, email, role, is_active, created_at }` | `401 UNAUTHORIZED` | `users` |
| 5 | `POST /api/auth/logout` | Any Auth | Sync | Header: `Authorization: Bearer <token>` | `200`: `{ logged_out: true }` (stateless JWT client discard) | `401 UNAUTHORIZED` | None |

#### C. Users / Administration (`FR-16`)

| # | Method & URL | Auth / Role | Mode | Params / Body & Validation | Success (`Status`) | Error Codes | MySQL Tables |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 6 | `GET /api/users` | Admin | Sync | Query: `page`, `limit`, `search`, `role`, `is_active`, `sort_by (created_at\|name\|email\|role)` | `200`: Paginated users (never includes `password_hash`) | `401`, `403 FORBIDDEN` | `users` |
| 7 | `PATCH /api/users/:id` | Admin | Sync | Params: `id` (int). Body: `{ role?: 'registered_user'\|'researcher'\|'admin', is_active?: boolean, name?: string }`. Admin cannot demote/deactivate self. | `200`: Updated user object | `400`, `401`, `403`, `404 USER_NOT_FOUND` | `users` |
| 8 | `DELETE /api/users/:id` | Admin | Sync | Params: `id` (int). Cannot delete self. | `200`: `{ deleted_id }` | `400 CANNOT_DELETE_SELF`, `401`, `403`, `404`, `409 RESOURCE_IN_USE` | `users` |

#### D. Dashboard (`FR-02`, `WP-01`)

| # | Method & URL | Auth / Role | Mode | Params / Body & Validation | Success (`Status`) | Error Codes | MySQL Tables |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 9 | `GET /api/dashboard/summary` | Any Auth | Sync | Query: `range` (`1h`\|`24h`\|`7d`\|`30d`\|`all`, default `24h`), `metric` (`avg_waiting_time`\|`avg_queue_length`\|`throughput`\|`total_delay`, default `avg_waiting_time`) | `200`: `{ range, kpis: { total_intersections, active_simulations, avg_waiting_time, flow_efficiency }, summary: { processed_videos, completed_simulations, best_controller, best_metric }, controller_benchmarks: [{ controller_type, avg_waiting_time, avg_queue_length, throughput, run_count }], intersections_overview: [...], recent_experiments: [...], recent_activity: [...] }` | `400 VALIDATION_ERROR`, `401` | `intersections`, `experiments`, `simulation_metrics`, `videos`, `background_jobs`, `experiment_logs` |

#### E. Videos & Computer Vision (`FR-03`–`06`, `VPR-01`–`07`, `WP-02`)

| # | Method & URL | Auth / Role | Mode | Params / Body & Validation | Success (`Status`) | Error Codes | MySQL Tables |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 10 | `GET /api/videos` | Any Auth | Sync | Query: `page`, `limit`, `search`, `status`, `is_sample (true\|false)`, `sort_by (created_at\|original_name\|status)` | `200`: Paginated list of videos joined with latest `video_analyses` summary | `401` | `videos`, `video_analyses` |
| 11 | `POST /api/videos` | Any Auth | Sync | `multipart/form-data`: field `video` (required `.mp4`, MIME `video/mp4`, `0 < size <= 500 MB`, `VAL-01`); optional `is_sample` (boolean, `admin` only). | `201`: `{ id, code, original_name, size_bytes, status: "READY", is_sample, created_at }` | `400 INVALID_VIDEO_FORMAT` / `EMPTY_VIDEO_FILE`, `401`, `403` (non-admin sample), `413 FILE_TOO_LARGE` | `videos` |
| 12 | `GET /api/videos/:id` | Any Auth | Sync | Params: `id` (int or code `VID-...`) | `200`: Full video metadata + `analysis` object (exact `analyze_video.py` counts, density, artifact paths) + `latest_job` | `401`, `404 VIDEO_NOT_FOUND` | `videos`, `video_analyses`, `background_jobs` |
| 13 | `POST /api/videos/:id/analyze` | Any Auth | **Async (`202`)** | Params: `id`. Body (optional): `{ confidence (0.05..1, def 0.25), img_size (320\|480\|640\|960, def 640), frame_skip (int 1..30, def 2), max_frames (int 1..10000, def 120), disable_tracking (bool, def false), low_max (int ≥ 1, def 5), medium_max (int > low_max, def 15), line?: "x1,y1,x2,y2" }` | `202`: Standard async envelope (`job_type: "video_analysis"`) | `400 VALIDATION_ERROR`, `401`, `404 VIDEO_NOT_FOUND`, `409 JOB_ALREADY_RUNNING` | `videos`, `background_jobs` |
| 14 | `POST /api/videos/:id/cancel` | Any Auth | Sync | Params: `id`. Cancels active `QUEUED`/`RUNNING` analysis job for this video. | `200`: `{ video_id, job_id, status: "CANCELLED" }` | `401`, `403`, `404`, `409 NO_ACTIVE_JOB` | `videos`, `background_jobs` |
| 15 | `GET /api/videos/:id/artifact` | Any Auth | Stream | Params: `id`. Query: `type` (`annotated_video`\|`summary_json`\|`original`, default `annotated_video`). | `200` / `206` (Range support for MP4) binary stream (`video/mp4` or `application/json`) | `400`, `401`, `404 ARTIFACT_NOT_FOUND` | `videos`, `video_analyses` |
| 16 | `DELETE /api/videos/:id` | Any Auth (Owner/Admin) | Sync | Params: `id`. Blocks if `PROCESSING`. Deletes DB record + uploaded/job files (never deletes read-only `datasets/` samples). | `200`: `{ deleted_id }` | `401`, `403`, `404`, `409 VIDEO_PROCESSING` | `videos`, `video_analyses` |

#### F. Intersections (`FR-07`, `ISR-01`–`04`, `VAL-02`)

| # | Method & URL | Auth / Role | Mode | Params / Body & Validation | Success (`Status`) | Error Codes | MySQL Tables |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 17 | `GET /api/intersections` | Any Auth | Sync | Query: `page`, `limit`, `search`, `status (Active\|Congested\|Inactive)`, `density (Low\|Moderate\|High)`, `sort_by (code\|name\|updated_at)` | `200`: Paginated intersections + `summary: { total, active, congested, inactive, project_sumo_count }` | `401` | `intersections` |
| 18 | `GET /api/intersections/:id` | Any Auth | Sync | Params: `id` (int or code `INT-001`) | `200`: Full intersection record with `phase_config` and `approaches_config` | `401`, `404 INTERSECTION_NOT_FOUND` | `intersections` |
| 19 | `POST /api/intersections` | Any Auth | Sync | Body: `{ name (min 3), description?, network_config_path (ends with .sumocfg or .net.xml), tls_id?, approaches_count (4), controller_type ('fixed_time'\|'ga'\|'rl'\|null), status ('Active'\|'Congested'\|'Inactive'), density ('Low'\|'Moderate'\|'High'), speed_limit?, phase_config (VAL-02), approaches_config (4 N/S/E/W approaches) }` | `201`: Created intersection object | `400 VALIDATION_ERROR`, `401` | `intersections` |
| 20 | `PUT /api/intersections/:id` | Any Auth | Sync | Params: `id`. Body: Same schema as `POST` (partial or full). | `200`: Updated intersection object | `400`, `401`, `403`, `404` | `intersections` |
| 21 | `DELETE /api/intersections/:id` | Any Auth (Owner/Admin) | Sync | Params: `id`. Rejects if `is_project_sumo = true` or referenced by any experiment (`NFR-05`). | `200`: `{ deleted_id }` | `401`, `403`, `404`, `409 INTERSECTION_IN_USE` | `intersections`, `experiments` |

#### G. Experiments & Simulation Execution (`FR-08`, `11`, `13`, `15`, `VAL-03`, `WP-03`)

| # | Method & URL | Auth / Role | Mode | Params / Body & Validation | Success (`Status`) | Error Codes | MySQL Tables |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 22 | `GET /api/experiments` | Any Auth | Sync | Query: `page`, `limit`, `search`, `controller_type`, `scenario`, `status`, `intersection_id`, `date_range (24h\|7d\|30d\|all)`, `sort_by (created_at\|code\|name\|status)` | `200`: Paginated experiments + `summary: { total, running, completed, failed, pending }` | `401` | `experiments`, `simulation_metrics` |
| 23 | `POST /api/experiments` | Any Auth | Sync | Body: `{ name (min 2), description?, intersection_id (FK), controller_type ('fixed_time'\|'rl'\|'ga'), scenario ('low'\|'medium'\|'high'\|'balanced'\|'rush_hour'), sumo_cfg?, seed (int), seeds? (int[]), simulation_duration (int 60..86400, def 3600), controller_params (JSON object) }` | `201`: Created experiment (`status: "PENDING"`) | `400 VALIDATION_ERROR`, `401`, `404 INTERSECTION_NOT_FOUND` | `experiments`, `experiment_logs` |
| 24 | `GET /api/experiments/:id` | Any Auth | Sync | Params: `id` (int or code `EXP-...`) | `200`: Full experiment + aggregated `metrics`, seed-level `seed_metrics`, `rl_model` / `ga_run` (if any), `logs`, `latest_job` | `401`, `404 EXPERIMENT_NOT_FOUND` | `experiments`, `simulation_metrics`, `experiment_logs`, `rl_models`, `ga_runs`, `background_jobs` |
| 25 | `PUT /api/experiments/:id` | Any Auth (Owner/Admin) | Sync | Params: `id`. Body: editable fields. **Enforces `NFR-05`:** rejects if status is `RUNNING` or `COMPLETED`. | `200`: Updated experiment | `400`, `401`, `403`, `404`, `409 EXPERIMENT_IMMUTABLE` | `experiments`, `experiment_logs` |
| 26 | `DELETE /api/experiments/:id` | Any Auth (Owner/Admin) | Sync | Params: `id`. Rejects if `RUNNING`. | `200`: `{ deleted_id }` | `401`, `403`, `404`, `409 EXPERIMENT_RUNNING` | `experiments` (cascades metrics/logs) |
| 27 | `POST /api/experiments/:id/run` | Any Auth | **Async (`202`)** | Params: `id`. Body (optional overrides): `{ seeds?: int[], end_time?: number (60..86400), green_ns?: number (10..60), green_ew?: number (10..60), ga_plan_path?: string, rl_policy_path?: string }`. **C-02 Check:** `evaluate_controller.py` only supports `balanced` and `rush_hour`; returns `400 UNSUPPORTED_SCENARIO` otherwise. | `202`: Standard async envelope (`job_type: "simulation"`) | `400 UNSUPPORTED_SCENARIO` / `MISSING_POLICY_ARTIFACT`, `401`, `404`, `409 JOB_ALREADY_RUNNING` | `experiments`, `background_jobs`, `experiment_logs` |
| 28 | `POST /api/experiments/:id/cancel` | Any Auth (Owner/Admin) | Sync | Params: `id`. Terminates active simulation/RL/GA child process. | `200`: `{ experiment_id, job_id, status: "CANCELLED" }` | `401`, `403`, `404`, `409 NO_ACTIVE_JOB` | `experiments`, `background_jobs`, `experiment_logs` |
| 29 | `GET /api/experiments/:id/metrics` | Any Auth | Sync | Params: `id` | `200`: `{ experiment_id, controller_type, scenario, status, aggregate: { avg_waiting_time, avg_queue_length, total_delay, throughput, max_waiting_time, completion_rate, avg_travel_time, avg_speed_ms, avg_speed_kmh }, seeds: [...] }` | `401`, `404` | `experiments`, `simulation_metrics` |

#### H. Genetic Algorithm Optimization (`FR-10`, `WP-05`, `VAL-04`)

| # | Method & URL | Auth / Role | Mode | Params / Body & Validation | Success (`Status`) | Error Codes | MySQL Tables |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 30 | `POST /api/experiments/:id/optimize-ga` | Any Auth | **Async (`202`)** | Params: `id` (experiment must have `controller_type = 'ga'`). Body: `{ population_size (4..500, def 12), generations (1..1000, def 10), mutation_rate (0..1, def 0.15), crossover_rate (0..1, def 0.8), mutation_sigma (>0, def 5.0), elitism (int ≥0, def 2), tournament_k (int ≥2, def 3), seeds?: int[], end_time?: number (60..86400), seed?: int }`. Supports all 5 scenarios (`optimize_ga.py`). | `202`: Standard async envelope (`job_type: "ga_optimization"`) | `400 VALIDATION_ERROR` / `INVALID_CONTROLLER_TYPE`, `401`, `404`, `409 JOB_ALREADY_RUNNING` | `experiments`, `ga_runs`, `background_jobs`, `experiment_logs` |
| 31 | `GET /api/ga/runs` | Any Auth | Sync | Query: `page`, `limit`, `scenario`, `status`, `search` | `200`: Paginated GA runs with `best_plan` (`g_ns`, `g_ew`, `yellow: 3`, `total_cycle`), `best_fitness`, `fitness_history`, and linked experiment info | `401` | `ga_runs`, `experiments` |

#### I. Reinforcement Learning Training (`FR-09`, `WP-04`)

| # | Method & URL | Auth / Role | Mode | Params / Body & Validation | Success (`Status`) | Error Codes | MySQL Tables |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 32 | `POST /api/experiments/:id/train-rl` | Any Auth | **Async (`202`)** | Params: `id` (experiment must have `controller_type = 'rl'`). Body: `{ algorithm ('tabular_q_learning' ONLY — rejects 'dqn' with 400 per C-04), episodes (1..10000, def 20), alpha (0..1], gamma [0..1], epsilon [0..1], epsilon_decay (0..1], min_epsilon [0..epsilon], decision_interval (int 1..60, def 5), seeds?: int[], end_time?: number (60..86400), seed?: int, resume_policy_id?: int, evaluate_after?: boolean }`. Supports all 5 scenarios (`train_rl.py`). | `202`: Standard async envelope (`job_type: "rl_training"`) | `400 UNSUPPORTED_ALGORITHM` / `VALIDATION_ERROR`, `401`, `404`, `409 JOB_ALREADY_RUNNING` | `experiments`, `rl_models`, `background_jobs`, `experiment_logs` |
| 33 | `GET /api/rl/policies` | Any Auth | Sync | Query: `page`, `limit`, `scenario`, `status`, `search` | `200`: Paginated trained RL policies (includes seeded Phase 5 policies `rl_balanced.json` & `rl_rush_hour.json`) with `best_reward`, `episodes`, `training_history`, `model_path` | `401` | `rl_models`, `experiments` |
| 34 | `POST /api/rl/policies/:id/evaluate` | Any Auth | **Async (`202`)** | Params: `id` (policy ID). Body: `{ scenario ('balanced'\|'rush_hour'), seeds?: int[], end_time?: number }`. Creates linked evaluation experiment & runs `evaluate_controller.py --controller rl --policy <path>`. | `202`: Standard async envelope (`job_type: "simulation"`) | `400 UNSUPPORTED_SCENARIO`, `401`, `404 POLICY_NOT_FOUND` | `rl_models`, `experiments`, `background_jobs` |

#### J. Controller Comparison & Benchmark (`FR-12`, `VAL-05`, `WP-06`)

| # | Method & URL | Auth / Role | Mode | Params / Body & Validation | Success (`Status`) | Error Codes | MySQL Tables |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 35 | `GET /api/experiments/compare` | Any Auth | Sync | Query: `ids=1,2,3` (comma-separated ≥2 experiment IDs) OR `intersection_id` + `scenario`. **Enforces `VAL-05`:** all selected experiments must be `COMPLETED` and share identical `intersection_id` and `scenario`. | `200`: `{ comparable: true, intersection_id, scenario, experiments: [...], metrics_comparison: [...], deltas_vs_baseline: {...}, best_by_metric: {...} }` | `400 INCOMPARABLE_EXPERIMENTS` / `MIN_TWO_EXPERIMENTS`, `401`, `404` | `experiments`, `simulation_metrics` |
| 36 | `POST /api/experiments/benchmark` | Any Auth | **Async (`202`)** | Body: `{ scenarios: ('balanced'\|'rush_hour')[], controllers: ('fixed_time'\|'ga'\|'rl')[], seeds?: int[], end_time?: number (60..86400), ga_balanced_plan?: string, ga_rush_hour_plan?: string, rl_balanced_policy?: string, rl_rush_hour_policy?: string }`. Dispatches `compare_controllers.py` into a unique job output directory. | `202`: Standard async envelope (`job_type: "benchmark"`) | `400 UNSUPPORTED_SCENARIO` / `VALIDATION_ERROR`, `401` | `background_jobs` |

#### K. Reports & Export (`FR-14`, `WP-06`, `AT-09`)

| # | Method & URL | Auth / Role | Mode | Params / Body & Validation | Success (`Status`) | Error Codes | MySQL Tables |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 37 | `GET /api/reports` | Any Auth | Sync | Query: `page`, `limit`, `search`, `report_type`, `format (PDF\|CSV)`, `status` | `200`: Paginated reports + `summary: { total, recent_7d, available_downloads, pdf_ready, csv_ready }` | `401` | `reports`, `experiments` |
| 38 | `POST /api/reports` | Any Auth | Sync | Body: `{ name (min 3), report_type ('simulation'\|'video_analysis'\|'ga_optimization'\|'rl_training'\|'controller_comparison'), format ('PDF'\|'CSV'), experiment_id?: int, video_id?: int, compare_experiment_ids?: int[] }`. Generates file in `backend/storage/reports/` via `csvBuilder`/`pdfBuilder`. | `201`: Created report metadata + `summary_payload` for preview | `400 VALIDATION_ERROR`, `401`, `404`, `500 REPORT_GENERATION_FAILED` | `reports`, `experiments`, `simulation_metrics`, `videos`, `video_analyses` |
| 39 | `GET /api/reports/:id` | Any Auth | Sync / Stream | Params: `id` (int or code `RPT-...`). Query: `download=true` (optional — streams binary directly for `SRS Table 12` compatibility). | `200`: Report metadata + preview payload (or binary stream if `download=true`) | `401`, `404 REPORT_NOT_FOUND` | `reports` |
| 40 | `GET /api/reports/:id/download` | Any Auth | Stream | Params: `id`. Requires `status = 'Completed'`. | `200`: Binary stream (`text/csv` or `application/pdf`, `Content-Disposition: attachment`) | `400 REPORT_NOT_READY`, `401`, `404` | `reports` |
| 41 | `POST /api/reports/:id/retry` | Any Auth (Owner/Admin) | Sync | Params: `id`. Re-runs generation for `Failed` reports (`NFR-03`). | `200`: Updated report (`status: "Completed"`) | `400 REPORT_NOT_FAILED`, `401`, `403`, `404` | `reports` |
| 42 | `DELETE /api/reports/:id` | Any Auth (Owner/Admin) | Sync | Params: `id`. Removes DB row and generated report file in `backend/storage/reports/`. | `200`: `{ deleted_id }` | `401`, `403`, `404` | `reports` |

#### L. Background Jobs (`NFR-09`)

| # | Method & URL | Auth / Role | Mode | Params / Body & Validation | Success (`Status`) | Error Codes | MySQL Tables |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 43 | `GET /api/jobs` | Any Auth | Sync | Query: `page`, `limit`, `status`, `job_type` (non-admin sees own jobs; admin sees all) | `200`: Paginated jobs list | `401` | `background_jobs` |
| 44 | `GET /api/jobs/:id` | Any Auth | Sync | Params: `id` (UUID). Polling endpoint for async jobs. | `200`: `{ id, job_type, reference_id, status, progress_pct, started_at, completed_at, error_message, result_summary }` | `401`, `403`, `404 JOB_NOT_FOUND` | `background_jobs` |
| 45 | `POST /api/jobs/:id/cancel` | Any Auth (Owner/Admin) | Sync | Params: `id` (UUID). Cancels `QUEUED` or terminates `RUNNING` process. | `200`: `{ id, status: "CANCELLED" }` | `401`, `403`, `404`, `409 JOB_NOT_CANCELLABLE` | `background_jobs` |

---

## 5. Key Request & Response Schemas (JSON Contracts)

### 5.1 Register & Login (`POST /api/auth/register`, `POST /api/auth/login`)
```json
// POST /api/auth/register Request
{
  "name": "Dr. Elena Rostova",
  "email": "e.rostova@itsos-lab.edu",
  "password": "TrafficLab2026!"
}

// 201 Created Response
{
  "success": true,
  "message": "Account created successfully",
  "data": {
    "user": {
      "id": 3,
      "name": "Dr. Elena Rostova",
      "email": "e.rostova@itsos-lab.edu",
      "role": "registered_user",
      "is_active": true,
      "created_at": "2026-12-26T17:30:00.000Z"
    },
    "access_token": "<jwt>",
    "token_type": "Bearer",
    "expires_in": "24h"
  }
}
```

### 5.2 Create Experiment (`POST /api/experiments`)
```json
// Request
{
  "name": "GA Rush-Hour Seed 42 Evaluation",
  "description": "Evaluating GA timing plan under asymmetric rush-hour surge.",
  "intersection_id": 1,
  "controller_type": "ga",
  "scenario": "rush_hour",
  "sumo_cfg": "simulation/networks/four_way_intersection/intersection.sumocfg",
  "seed": 42,
  "seeds": [101, 102, 103],
  "simulation_duration": 3600,
  "controller_params": {
    "population_size": 12,
    "generations": 10,
    "mutation_rate": 0.15,
    "crossover_rate": 0.8
  }
}
```

### 5.3 Experiment Metrics (`GET /api/experiments/:id/metrics`)
```json
{
  "success": true,
  "message": "Experiment metrics retrieved",
  "data": {
    "experiment_id": 12,
    "code": "EXP-212",
    "controller_type": "ga",
    "scenario": "rush_hour",
    "status": "COMPLETED",
    "aggregate": {
      "seed_count": 3,
      "avg_waiting_time": 9.08,
      "avg_queue_length": 6.18,
      "total_delay": 54381.28,
      "throughput": 2519,
      "max_waiting_time": 78.6,
      "completion_rate": 0.9805,
      "avg_travel_time": 66.12,
      "avg_speed_ms": 9.02,
      "avg_speed_kmh": 32.47
    },
    "seeds": [
      {
        "seed": 101,
        "avg_waiting_time": 8.95,
        "avg_queue_length": 6.05,
        "total_delay": 53100.4,
        "throughput": 2524,
        "max_waiting_time": 76.0,
        "completion_rate": 0.981,
        "avg_travel_time": 65.8,
        "avg_speed_ms": 9.05,
        "vehicles_departed": 2573,
        "vehicles_completed": 2524,
        "wall_time_s": 14.2
      }
    ]
  }
}
```

### 5.4 Video Status & Analysis (`GET /api/videos/:id`)
```json
{
  "success": true,
  "message": "Video details retrieved",
  "data": {
    "id": 1,
    "code": "VID-001",
    "original_name": "counting_example_cam_5_1min.mp4",
    "size_bytes": 12450816,
    "duration_seconds": 60.0,
    "fps": 10.0,
    "resolution": "1280x960",
    "status": "COMPLETED",
    "is_sample": true,
    "analysis": {
      "detector_version": "yolo11n.pt",
      "confidence_threshold": 0.25,
      "frames_processed": 60,
      "avg_vehicles_per_frame": 14.683,
      "min_vehicles_per_frame": 8,
      "max_vehicles_per_frame": 20,
      "total_frame_detections": 881,
      "unique_tracked_vehicles": 84,
      "detections_by_class": { "car": 879, "motorcycle": 0, "bus": 0, "truck": 2 },
      "unique_vehicles_by_class": { "car": 83, "motorcycle": 0, "bus": 0, "truck": 1 },
      "traffic_level": "MEDIUM",
      "density_score": 14.683,
      "wall_time_s": 42.421,
      "annotated_video_url": "/api/videos/1/artifact?type=annotated_video",
      "summary_json_url": "/api/videos/1/artifact?type=summary_json",
      "unavailable_metrics": ["timeline_bins", "directional_turn_split", "van_class"]
    }
  }
}
```

---

## 6. MySQL 8.x Database Design (11 Normalized Tables)

Engine: `InnoDB` · Charset: `utf8mb4` · Collation: `utf8mb4_unicode_ci`.  
No unnecessary extra tables are introduced beyond the 11 entities identified in Stage 7.1 (the 8 canonical `SRS Table 14` entities + `reports`, `background_jobs`, and `experiment_logs`).

### 6.1 `users`
| Column | MySQL Type | Null | Default | Constraints & Notes |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | NO | `AUTO_INCREMENT` | `PRIMARY KEY` |
| `name` | `VARCHAR(120)` | NO | — | `CHECK (CHAR_LENGTH(TRIM(name)) >= 2)` |
| `email` | `VARCHAR(255)` | NO | — | `UNIQUE KEY uq_users_email` |
| `password_hash` | `VARCHAR(255)` | NO | — | bcrypt hash (never returned in API) |
| `role` | `ENUM('registered_user','researcher','admin')` | NO | `'registered_user'` | `SRS Table 4`, `FR-16`, `OI-03` |
| `is_active` | `TINYINT(1)` | NO | `1` | Account enable/disable flag |
| `created_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP` | — |
| `updated_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP` | — |

### 6.2 `videos`
| Column | MySQL Type | Null | Default | Constraints & Notes |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | NO | `AUTO_INCREMENT` | `PRIMARY KEY` |
| `code` | `VARCHAR(32)` | NO | — | `UNIQUE KEY uq_videos_code` (e.g. `VID-001`) |
| `user_id` | `BIGINT UNSIGNED` | NO | — | `FK → users(id) ON DELETE RESTRICT ON UPDATE CASCADE` |
| `original_name` | `VARCHAR(255)` | NO | — | Original filename |
| `file_path` | `VARCHAR(512)` | NO | — | Relative path to MP4 (`VPR-06` metadata separated from file) |
| `mime_type` | `VARCHAR(64)` | NO | `'video/mp4'` | `VPR-01` |
| `size_bytes` | `BIGINT UNSIGNED` | NO | — | `CHECK (size_bytes > 0)` |
| `duration_seconds` | `DECIMAL(10,2)` | YES | `NULL` | Populated on analysis or probe |
| `fps` | `DECIMAL(6,2)` | YES | `NULL` | Frames per second |
| `resolution` | `VARCHAR(32)` | YES | `NULL` | e.g. `1280x960` |
| `status` | `ENUM('READY','PROCESSING','COMPLETED','FAILED','CANCELLED')` | NO | `'READY'` | `VPR-03` |
| `is_sample` | `TINYINT(1)` | NO | `0` | `1` for admin-managed sample datasets (`FR-03`, `FR-16`) |
| `error_message` | `TEXT` | YES | `NULL` | Captured failure reason (`NFR-03`) |
| `created_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP` | — |
| `updated_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP` | — |

### 6.3 `video_analyses`
| Column | MySQL Type | Null | Default | Constraints & Notes |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | NO | `AUTO_INCREMENT` | `PRIMARY KEY` |
| `video_id` | `BIGINT UNSIGNED` | NO | — | `FK → videos(id) ON DELETE CASCADE ON UPDATE CASCADE` |
| `detector_version` | `VARCHAR(120)` | NO | `'yolo11n.pt'` | Detector weights used |
| `confidence_threshold` | `DECIMAL(4,3)` | NO | `0.250` | `CHECK (confidence_threshold > 0 AND confidence_threshold <= 1)` |
| `img_size` | `INT UNSIGNED` | NO | `640` | YOLO inference resolution |
| `frame_skip` | `INT UNSIGNED` | NO | `1` | Sample stride |
| `frames_processed` | `INT UNSIGNED` | NO | `0` | From `counts.frames_processed` |
| `avg_vehicles_per_frame` | `DECIMAL(8,3)` | NO | `0.000` | From `counts.avg_vehicles_per_frame` |
| `min_vehicles_per_frame` | `INT UNSIGNED` | NO | `0` | From `counts.min_vehicles_per_frame` |
| `max_vehicles_per_frame` | `INT UNSIGNED` | NO | `0` | From `counts.max_vehicles_per_frame` |
| `total_frame_detections` | `INT UNSIGNED` | NO | `0` | From `counts.total_frame_detections` |
| `unique_tracked_vehicles` | `INT UNSIGNED` | YES | `NULL` | Null if tracking disabled |
| `vehicle_counts_json` | `JSON` | NO | — | `{ detections_by_class, unique_vehicles_by_class, line_crossing_count }` |
| `traffic_level` | `ENUM('LOW','MEDIUM','HIGH')` | NO | — | From `density.level` |
| `density_score` | `DECIMAL(8,3)` | NO | `0.000` | From `density.vehicle_count` |
| `annotated_video_path` | `VARCHAR(512)` | YES | `NULL` | Path to annotated `.mp4` |
| `summary_json_path` | `VARCHAR(512)` | NO | — | Path to summary `.json` |
| `wall_time_s` | `DECIMAL(10,3)` | YES | `NULL` | Execution duration |
| `created_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP` | — |

### 6.4 `intersections`
| Column | MySQL Type | Null | Default | Constraints & Notes |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | NO | `AUTO_INCREMENT` | `PRIMARY KEY` |
| `code` | `VARCHAR(32)` | NO | — | `UNIQUE KEY uq_intersections_code` (e.g. `INT-001`) |
| `name` | `VARCHAR(150)` | NO | — | `CHECK (CHAR_LENGTH(TRIM(name)) >= 3)` |
| `description` | `TEXT` | YES | `NULL` | — |
| `network_config_path` | `VARCHAR(512)` | NO | — | Path to `.sumocfg` or `.net.xml` |
| `net_file` | `VARCHAR(255)` | NO | — | Basename (e.g. `intersection.net.xml`) |
| `tls_id` | `VARCHAR(64)` | NO | `'C'` | Real SUMO TLS ID (`C`) or UI label |
| `approaches_count` | `TINYINT UNSIGNED` | NO | `4` | `CHECK (approaches_count = 4)` (`ISR-01`) |
| `controller_type` | `ENUM('fixed_time','ga','rl')` | YES | `'fixed_time'` | Active/default controller |
| `status` | `ENUM('Active','Congested','Inactive')` | NO | `'Active'` | Operational status |
| `density` | `ENUM('Low','Moderate','High')` | NO | `'Moderate'` | Profile density |
| `speed_limit` | `VARCHAR(64)` | YES | `'13.89 m/s (50 km/h)'` | Display speed limit |
| `is_project_sumo` | `TINYINT(1)` | NO | `0` | `1` for canonical repo SUMO intersection (`INT-001`, protected from delete) |
| `phase_config_json` | `JSON` | NO | — | Flexible UI phase definitions (kept separate from SUMO XML per `C-03`) |
| `approaches_config_json` | `JSON` | NO | — | 4 approaches (`north`, `south`, `east`, `west`) with edge IDs, lanes, lengths |
| `created_by` | `BIGINT UNSIGNED` | YES | `NULL` | `FK → users(id) ON DELETE SET NULL ON UPDATE CASCADE` |
| `created_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP` | — |
| `updated_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP` | — |

### 6.5 `experiments`
| Column | MySQL Type | Null | Default | Constraints & Notes |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | NO | `AUTO_INCREMENT` | `PRIMARY KEY` |
| `code` | `VARCHAR(32)` | NO | — | `UNIQUE KEY uq_experiments_code` (e.g. `EXP-208`) |
| `user_id` | `BIGINT UNSIGNED` | NO | — | `FK → users(id) ON DELETE RESTRICT ON UPDATE CASCADE` |
| `intersection_id` | `BIGINT UNSIGNED` | NO | — | `FK → intersections(id) ON DELETE RESTRICT ON UPDATE CASCADE` (`NFR-05`) |
| `name` | `VARCHAR(180)` | NO | — | Experiment title |
| `description` | `TEXT` | YES | `NULL` | — |
| `controller_type` | `ENUM('fixed_time','rl','ga')` | NO | — | `VAL-03` |
| `scenario` | `ENUM('low','medium','high','balanced','rush_hour')` | NO | — | All 5 scenarios (`C-02`) |
| `sumo_cfg` | `VARCHAR(512)` | NO | — | Referenced SUMO config path |
| `seed` | `INT` | NO | `42` | Primary random seed (`NFR-06`) |
| `seeds_json` | `JSON` | YES | `NULL` | Multi-seed array e.g. `[101, 102, 103]` |
| `simulation_duration` | `INT UNSIGNED` | NO | `3600` | `CHECK (simulation_duration BETWEEN 60 AND 86400)` |
| `controller_params_json` | `JSON` | NO | — | Complete immutable parameter snapshot (`NFR-05`, `NFR-06`) |
| `controller_artifact` | `VARCHAR(512)` | YES | `NULL` | Linked GA plan or RL policy path |
| `status` | `ENUM('PENDING','RUNNING','COMPLETED','FAILED','CANCELLED')` | NO | `'PENDING'` | `RUNNING`/`COMPLETED` immutable via service guard |
| `error_message` | `TEXT` | YES | `NULL` | Failure details (`NFR-03`) |
| `started_at` | `TIMESTAMP` | YES | `NULL` | — |
| `completed_at` | `TIMESTAMP` | YES | `NULL` | — |
| `created_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP` | — |
| `updated_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP` | — |

### 6.6 `rl_models`
| Column | MySQL Type | Null | Default | Constraints & Notes |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | NO | `AUTO_INCREMENT` | `PRIMARY KEY` |
| `code` | `VARCHAR(32)` | NO | — | `UNIQUE KEY uq_rl_models_code` (e.g. `POL-001`) |
| `experiment_id` | `BIGINT UNSIGNED` | YES | `NULL` | `FK → experiments(id) ON DELETE SET NULL ON UPDATE CASCADE` (nullable for pre-existing Phase 5 seeded policies) |
| `policy_name` | `VARCHAR(180)` | NO | — | e.g. `rl_rush_hour.json` |
| `algorithm` | `ENUM('tabular_q_learning')` | NO | `'tabular_q_learning'` | Enforces verified ML Engine algorithm (`C-04`) |
| `scenario` | `ENUM('low','medium','high','balanced','rush_hour')` | NO | — | Training scenario |
| `model_path` | `VARCHAR(512)` | NO | — | Path to `.json` policy file |
| `history_json_path` | `VARCHAR(512)` | YES | `NULL` | Path to `--history-out` JSON |
| `episodes` | `INT UNSIGNED` | NO | — | `CHECK (episodes >= 1)` |
| `best_episode` | `INT UNSIGNED` | YES | `NULL` | From `train_rl.py` output |
| `best_reward` | `DECIMAL(14,4)` | YES | `NULL` | Best episodic reward |
| `num_states` | `INT UNSIGNED` | YES | `NULL` | Visited Q-table states |
| `training_parameters_json` | `JSON` | NO | — | `{ alpha, gamma, epsilon, epsilon_decay, min_epsilon, decision_interval, seeds, end_time }` |
| `training_history_json` | `JSON` | YES | `NULL` | Per-episode reward/wait/queue array for charting |
| `is_pretrained_artifact` | `TINYINT(1)` | NO | `0` | `1` for Phase 5 read-only artifacts |
| `status` | `ENUM('TRAINING','READY','ARCHIVED','FAILED')` | NO | `'READY'` | — |
| `created_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP` | — |

### 6.7 `ga_runs`
| Column | MySQL Type | Null | Default | Constraints & Notes |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | NO | `AUTO_INCREMENT` | `PRIMARY KEY` |
| `code` | `VARCHAR(32)` | NO | — | `UNIQUE KEY uq_ga_runs_code` (e.g. `GA-001`) |
| `experiment_id` | `BIGINT UNSIGNED` | YES | `NULL` | `FK → experiments(id) ON DELETE SET NULL ON UPDATE CASCADE` (nullable for seeded Phase 5 plans) |
| `scenario` | `ENUM('low','medium','high','balanced','rush_hour')` | NO | — | Optimization scenario |
| `population_size` | `INT UNSIGNED` | NO | — | `CHECK (population_size BETWEEN 4 AND 500)` |
| `generations` | `INT UNSIGNED` | NO | — | `CHECK (generations BETWEEN 1 AND 1000)` |
| `mutation_rate` | `DECIMAL(5,4)` | NO | — | `CHECK (mutation_rate >= 0 AND mutation_rate <= 1)` |
| `crossover_rate` | `DECIMAL(5,4)` | NO | `0.8000` | `CHECK (crossover_rate >= 0 AND crossover_rate <= 1)` |
| `elitism_count` | `INT UNSIGNED` | NO | `2` | From `optimize_ga.py` |
| `tournament_k` | `INT UNSIGNED` | NO | `3` | From `optimize_ga.py` |
| `best_g_ns` | `INT UNSIGNED` | YES | `NULL` | `CHECK (best_g_ns IS NULL OR best_g_ns BETWEEN 10 AND 60)` (`ISR-04`) |
| `best_g_ew` | `INT UNSIGNED` | YES | `NULL` | `CHECK (best_g_ew IS NULL OR best_g_ew BETWEEN 10 AND 60)` (`ISR-04`) |
| `best_fitness` | `DECIMAL(14,6)` | YES | `NULL` | Best fitness score $F = -(1.0 \cdot \bar{W} + 2.5 \cdot \bar{Q})$ |
| `best_plan_json` | `JSON` | YES | `NULL` | Full plan JSON from `--out` |
| `plan_path` | `VARCHAR(512)` | YES | `NULL` | Path to saved GA plan JSON |
| `history_json_path` | `VARCHAR(512)` | YES | `NULL` | Path to `--history-out` JSON |
| `fitness_history_json` | `JSON` | YES | `NULL` | Per-generation `[{ generation, best_fitness, mean_fitness }]` |
| `is_pretrained_artifact` | `TINYINT(1)` | NO | `0` | `1` for Phase 5 read-only plans |
| `status` | `ENUM('RUNNING','COMPLETED','FAILED')` | NO | `'COMPLETED'` | — |
| `created_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP` | — |

### 6.8 `simulation_metrics`
| Column | MySQL Type | Null | Default | Constraints & Notes |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | NO | `AUTO_INCREMENT` | `PRIMARY KEY` |
| `experiment_id` | `BIGINT UNSIGNED` | NO | — | `FK → experiments(id) ON DELETE CASCADE ON UPDATE CASCADE` |
| `seed` | `INT` | NO | — | Individual evaluation seed (`UNIQUE (experiment_id, seed)`) |
| `avg_waiting_time` | `DECIMAL(10,4)` | NO | — | Seconds/vehicle (`SRS Table 17`) |
| `avg_queue_length` | `DECIMAL(10,4)` | NO | — | Vehicles (`SRS Table 17`) |
| `total_delay` | `DECIMAL(14,4)` | NO | — | Total vehicle delay seconds (`SRS Table 17`) |
| `throughput` | `INT UNSIGNED` | NO | — | Vehicles served (`SRS Table 17`) |
| `max_waiting_time` | `DECIMAL(10,4)` | NO | — | Seconds (`SRS Table 17`) |
| `completion_rate` | `DECIMAL(6,5)` | NO | — | Fraction `0.00000..1.00000` (`SRS Table 17`) |
| `avg_travel_time` | `DECIMAL(10,4)` | YES | `NULL` | Seconds (`evaluate_controller.py`) |
| `avg_speed` | `DECIMAL(8,4)` | YES | `NULL` | `m/s` as reported by SUMO (`avg_speed_kmh` computed in API as `avg_speed * 3.6`) |
| `vehicles_departed` | `INT UNSIGNED` | YES | `NULL` | — |
| `vehicles_completed` | `INT UNSIGNED` | YES | `NULL` | — |
| `vehicles_pending` | `INT UNSIGNED` | YES | `NULL` | — |
| `rejected_switches` | `INT UNSIGNED` | YES | `0` | `ISR-04` safety audit count |
| `wall_time_s` | `DECIMAL(10,3)` | YES | `NULL` | Episode runtime |
| `raw_json` | `JSON` | YES | `NULL` | Complete raw episode row for reproducibility |
| `created_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP` | — |

### 6.9 `reports`
| Column | MySQL Type | Null | Default | Constraints & Notes |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | NO | `AUTO_INCREMENT` | `PRIMARY KEY` |
| `code` | `VARCHAR(32)` | NO | — | `UNIQUE KEY uq_reports_code` (e.g. `RPT-2026-001`) |
| `user_id` | `BIGINT UNSIGNED` | NO | — | `FK → users(id) ON DELETE RESTRICT ON UPDATE CASCADE` |
| `experiment_id` | `BIGINT UNSIGNED` | YES | `NULL` | `FK → experiments(id) ON DELETE SET NULL ON UPDATE CASCADE` |
| `video_id` | `BIGINT UNSIGNED` | YES | `NULL` | `FK → videos(id) ON DELETE SET NULL ON UPDATE CASCADE` (for `video_analysis` reports) |
| `name` | `VARCHAR(180)` | NO | — | `CHECK (CHAR_LENGTH(TRIM(name)) >= 3)` |
| `report_type` | `ENUM('simulation','video_analysis','ga_optimization','rl_training','controller_comparison')` | NO | — | Matches `Reports.jsx` |
| `format` | `ENUM('PDF','CSV')` | NO | — | `FR-14` |
| `status` | `ENUM('Generating','Completed','Failed')` | NO | `'Generating'` | — |
| `file_path` | `VARCHAR(512)` | YES | `NULL` | Relative path in `backend/storage/reports/` |
| `file_size_bytes` | `BIGINT UNSIGNED` | YES | `NULL` | — |
| `summary_payload_json` | `JSON` | YES | `NULL` | Structured preview data (metrics, comparison rows, executive summary) |
| `error_message` | `TEXT` | YES | `NULL` | Failure details for `NFR-03` retry |
| `created_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP` | — |
| `updated_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP` | — |

### 6.10 `background_jobs`
| Column | MySQL Type | Null | Default | Constraints & Notes |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `CHAR(36)` | NO | — | `PRIMARY KEY` (UUID v4) |
| `user_id` | `BIGINT UNSIGNED` | NO | — | `FK → users(id) ON DELETE RESTRICT ON UPDATE CASCADE` |
| `job_type` | `ENUM('video_analysis','simulation','rl_training','ga_optimization','benchmark')` | NO | — | — |
| `experiment_id` | `BIGINT UNSIGNED` | YES | `NULL` | `FK → experiments(id) ON DELETE SET NULL ON UPDATE CASCADE` |
| `video_id` | `BIGINT UNSIGNED` | YES | `NULL` | `FK → videos(id) ON DELETE SET NULL ON UPDATE CASCADE` |
| `status` | `ENUM('QUEUED','RUNNING','COMPLETED','FAILED','CANCELLED')` | NO | `'QUEUED'` | `NFR-09` |
| `progress_pct` | `TINYINT UNSIGNED` | NO | `0` | `CHECK (progress_pct BETWEEN 0 AND 100)` |
| `pid` | `INT UNSIGNED` | YES | `NULL` | OS child process ID while `RUNNING` |
| `output_dir` | `VARCHAR(512)` | NO | — | Unique `backend/storage/jobs/<id>` directory |
| `command_summary` | `VARCHAR(512)` | NO | — | Sanitized script + args summary (no secrets) |
| `result_json_path` | `VARCHAR(512)` | YES | `NULL` | Primary JSON artifact produced by CLI |
| `exit_code` | `INT` | YES | `NULL` | `0` = success, `2` = CLI error, etc. |
| `error_message` | `TEXT` | YES | `NULL` | Captured `stderr` tail or timeout reason |
| `started_at` | `TIMESTAMP` | YES | `NULL` | — |
| `completed_at` | `TIMESTAMP` | YES | `NULL` | — |
| `created_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP` | — |

### 6.11 `experiment_logs`
| Column | MySQL Type | Null | Default | Constraints & Notes |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `BIGINT UNSIGNED` | NO | `AUTO_INCREMENT` | `PRIMARY KEY` |
| `experiment_id` | `BIGINT UNSIGNED` | NO | — | `FK → experiments(id) ON DELETE CASCADE ON UPDATE CASCADE` |
| `level` | `ENUM('INFO','WARN','ERROR','DONE','TRAIN')` | NO | `'INFO'` | Matches `Experiments.jsx` & `RLTraining.jsx` log levels |
| `message` | `TEXT` | NO | — | Chronological log line |
| `logged_at` | `TIMESTAMP` | NO | `CURRENT_TIMESTAMP` | — |

---

## 7. Database Relationships & Entity-Relationship Diagram (ERD)

```mermaid
erDiagram
    USERS ||--o{ VIDEOS : "uploads"
    USERS ||--o{ INTERSECTIONS : "configures"
    USERS ||--o{ EXPERIMENTS : "owns"
    USERS ||--o{ REPORTS : "generates"
    USERS ||--o{ BACKGROUND_JOBS : "submits"

    VIDEOS ||--o{ VIDEO_ANALYSES : "produces"
    VIDEOS ||--o{ REPORTS : "referenced_by"
    VIDEOS ||--o{ BACKGROUND_JOBS : "processed_by"

    INTERSECTIONS ||--o{ EXPERIMENTS : "tested_in"

    EXPERIMENTS ||--o{ SIMULATION_METRICS : "records_seed_metrics"
    EXPERIMENTS ||--o{ EXPERIMENT_LOGS : "emits"
    EXPERIMENTS ||--o| RL_MODELS : "trains"
    EXPERIMENTS ||--o| GA_RUNS : "evolves"
    EXPERIMENTS ||--o{ REPORTS : "summarized_in"
    EXPERIMENTS ||--o{ BACKGROUND_JOBS : "executed_by"

    USERS {
        bigint id PK
        varchar email UK
        enum role
        tinyint is_active
    }
    VIDEOS {
        bigint id PK
        varchar code UK
        bigint user_id FK
        enum status
        tinyint is_sample
    }
    VIDEO_ANALYSES {
        bigint id PK
        bigint video_id FK
        enum traffic_level
        decimal avg_vehicles_per_frame
    }
    INTERSECTIONS {
        bigint id PK
        varchar code UK
        bigint created_by FK
        enum status
        tinyint is_project_sumo
    }
    EXPERIMENTS {
        bigint id PK
        varchar code UK
        bigint user_id FK
        bigint intersection_id FK
        enum controller_type
        enum scenario
        int seed
        enum status
    }
    RL_MODELS {
        bigint id PK
        varchar code UK
        bigint experiment_id FK
        varchar model_path
        decimal best_reward
    }
    GA_RUNS {
        bigint id PK
        varchar code UK
        bigint experiment_id FK
        int best_g_ns
        int best_g_ew
        decimal best_fitness
    }
    SIMULATION_METRICS {
        bigint id PK
        bigint experiment_id FK
        int seed
        decimal avg_waiting_time
        decimal avg_queue_length
        int throughput
    }
    REPORTS {
        bigint id PK
        varchar code UK
        bigint user_id FK
        bigint experiment_id FK
        bigint video_id FK
        enum format
        enum status
    }
    BACKGROUND_JOBS {
        char36 id PK
        bigint user_id FK
        bigint experiment_id FK
        bigint video_id FK
        enum job_type
        enum status
    }
    EXPERIMENT_LOGS {
        bigint id PK
        bigint experiment_id FK
        enum level
        timestamp logged_at
    }
```

### 7.1 Relationship Cardinality & Deletion Semantics
- **One-to-Many (`1:N`):**
  - `users → videos / experiments / reports / background_jobs`: `ON DELETE RESTRICT` so historical research provenance cannot be orphaned accidentally; admins deactivate accounts (`is_active = 0`) instead of hard-deleting users with history.
  - `intersections → experiments`: `ON DELETE RESTRICT` (`NFR-05`) so an intersection referenced by any completed experiment cannot be deleted.
  - `experiments → simulation_metrics / experiment_logs`: `ON DELETE CASCADE` (seed metrics and logs belong exclusively to their parent experiment).
  - `videos → video_analyses`: `ON DELETE CASCADE` (allows re-analysis history while cleaning up if a user-uploaded video is deleted).
- **Optional One-to-One / One-to-Many (`0..1` / `0..N`):**
  - `experiments → rl_models` and `experiments → ga_runs`: `experiment_id` is nullable (`ON DELETE SET NULL`) so pre-existing Phase 5 trained policies (`rl_balanced.json`, `rl_rush_hour.json`) and GA plans (`ga_balanced_val.json`, `ga_rush_hour_val.json`, `ga_high.json`) can be seeded cleanly and preserved even if a draft experiment is removed.
  - `reports → experiment_id / video_id` and `background_jobs → experiment_id / video_id`: Explicit typed nullable foreign keys (`ON DELETE SET NULL`) instead of an unconstrained polymorphic `reference_id`, guaranteeing MySQL referential integrity.
- **Reproducibility Preservation (`NFR-05`, `NFR-06`):**
  - `experiments` rows in `RUNNING` or `COMPLETED` status are strictly immutable at the service layer (`409 EXPERIMENT_IMMUTABLE`).
  - `intersections` with `is_project_sumo = 1` and `rl_models`/`ga_runs` with `is_pretrained_artifact = 1` are protected from deletion.

---

## 8. Indexing & Database Integrity Strategy

### 8.1 Composite & Operational Indexes

All indexes are designed directly for the query patterns observed in `Dashboard.jsx`, `Experiments.jsx`, `Intersections.jsx`, `VideoAnalysis.jsx`, `Reports.jsx`, `Comparison.jsx`, and `JobManager` polling (`NFR-02`):

| Table | Index Name | Columns | Query Pattern Accelerated |
| :--- | :--- | :--- | :--- |
| `users` | `uq_users_email` | `(email)` | Login lookup, duplicate registration check |
| `users` | `idx_users_role_active` | `(role, is_active)` | Admin user filtering (`FR-16`) |
| `videos` | `idx_videos_user_created` | `(user_id, created_at DESC)` | User video history pagination |
| `videos` | `idx_videos_status_sample` | `(status, is_sample, created_at DESC)` | Dashboard processed count & sample video listing |
| `video_analyses` | `idx_video_analyses_video_created` | `(video_id, created_at DESC)` | Latest analysis lookup per video |
| `intersections` | `idx_intersections_status_density` | `(status, density)` | `Intersections.jsx` filter bar + KPI counts |
| `experiments` | `idx_experiments_status_created` | `(status, created_at DESC)` | Dashboard active/completed counts & recent runs |
| `experiments` | `idx_experiments_user_created` | `(user_id, created_at DESC)` | `Experiments.jsx` user registry pagination |
| `experiments` | `idx_experiments_compare` | `(intersection_id, scenario, status, controller_type)` | `Comparison.jsx` comparable-bundle lookup (`VAL-05`) |
| `experiments` | `idx_experiments_ctrl_scen` | `(controller_type, scenario, status)` | Dashboard controller benchmark aggregation |
| `simulation_metrics` | `uq_sim_metrics_exp_seed` | `(experiment_id, seed)` | Prevents duplicate seed rows; fast per-experiment aggregate |
| `rl_models` | `idx_rl_models_scen_status` | `(scenario, status, created_at DESC)` | `RLTraining.jsx` trained policies table |
| `ga_runs` | `idx_ga_runs_scen_status` | `(scenario, status, created_at DESC)` | `GAOptimization.jsx` optimization history table |
| `reports` | `idx_reports_user_created` | `(user_id, created_at DESC)` | `Reports.jsx` history pagination |
| `reports` | `idx_reports_type_format_status` | `(report_type, format, status)` | `Reports.jsx` filter bar & summary KPI cards |
| `background_jobs` | `idx_jobs_status_created` | `(status, created_at ASC)` | Job queue worker & crash-recovery scan (`QUEUED`/`RUNNING`) |
| `background_jobs` | `idx_jobs_exp_status` | `(experiment_id, status)` | Prevent duplicate concurrent runs per experiment |
| `background_jobs` | `idx_jobs_video_status` | `(video_id, status)` | Prevent duplicate concurrent analysis per video |
| `experiment_logs` | `idx_exp_logs_exp_logged` | `(experiment_id, logged_at ASC)` | Chronological log streaming in `Experiments.jsx` |

### 8.2 Relational vs. JSON Column Discipline
- **Relational columns** are used for all queryable, sortable, filterable, or aggregatable attributes (`controller_type`, `scenario`, `seed`, `status`, `avg_waiting_time`, `avg_queue_length`, `total_delay`, `throughput`, `max_waiting_time`, `completion_rate`, `best_g_ns`, `best_g_ew`, `best_fitness`, `best_reward`, `traffic_level`, `frames_processed`).
- **JSON columns** are strictly limited to inherently semi-structured or variable-length snapshots: `controller_params_json`, `seeds_json`, `phase_config_json`, `approaches_config_json`, `vehicle_counts_json`, `training_history_json`, `fitness_history_json`, `summary_payload_json`, and `raw_json`.

---

## 9. Authentication & Role-Based Access Control (RBAC) Design

### 9.1 Password Security (`NFR-04`)
- Hashing: `bcryptjs` with `saltRounds = 12` (async `bcrypt.hash` / `bcrypt.compare`).
- Registration validation mirrors `frontend/src/utils/validation.js`: minimum 8 characters and at least one digit or symbol (`[\d]|[^A-Za-z0-9]`).
- `password_hash` is excluded from all `SELECT` projections outside `auth.repository.findByEmailWithHash()`.

### 9.2 JWT Issuance & Verification
- Algorithm: `HS256` signed with `env.JWT_SECRET`.
- Payload claims: `{ sub: user.id, email: user.email, role: user.role }` (minimal claims; never embed sensitive data).
- Expiry: `24h` default (`JWT_EXPIRES_IN`), extended to `7d` (`JWT_REMEMBER_EXPIRES_IN`) when `remember: true` is passed to `POST /api/auth/login`.
- `requireAuth` middleware extracts `Authorization: Bearer <token>`, verifies signature/expiry, confirms user exists and `is_active === 1` in MySQL, and attaches `req.user = { id, name, email, role }`.

### 9.3 Role & Ownership Matrix

| Capability | `registered_user` | `researcher` | `admin` |
| :--- | :---: | :---: | :---: |
| Register / Login / `/api/auth/me` | Yes | Yes | Yes |
| Dashboard, Read Intersections/Videos/Experiments/Policies/GA Runs | Yes | Yes | Yes |
| Upload Video, Run CV Analysis, Create/Run/Compare Experiments, Train RL, Optimize GA, Generate Reports | Yes | Yes | Yes |
| Edit/Delete Own Resources (subject to `NFR-05` immutability) | Yes | Yes | Yes |
| Edit/Delete Other Users' Resources | No (`403`) | No (`403`) | Yes |
| Manage Users (`GET/PATCH/DELETE /api/users`) (`FR-16`) | No (`403`) | No (`403`) | Yes |
| Upload/Delete Sample Videos (`is_sample = true`) (`FR-16`) | No (`403`) | No (`403`) | Yes |

---

## 10. Python ML Engine Integration Architecture

### 10.1 Safe Subprocess Runner (`backend/src/ml/pythonRunner.js`)
- **Executable:** Resolved strictly from `env.PYTHON_EXECUTABLE` (e.g., `.\.venv\Scripts\python.exe`), verified via `fs.access` at startup.
- **Working Directory:** Always `env.PROJECT_ROOT` with `ITSOS_PROJECT_ROOT` injected in `child.env`.
- **Spawn Security:** Always `child_process.spawn(pythonExe, argsArray, { cwd: projectRoot, shell: false, windowsHide: true })`. **Never** uses `exec` or `shell: true`, preventing command injection.
- **Strict Argument Whitelisting:** Each of the 5 adapters constructs an explicit `string[]` from Zod-validated primitives; arbitrary raw CLI flags are never accepted from HTTP clients.
- **Output Capture:** Streams `stdout` and `stderr` into bounded ring buffers (e.g., last 200 lines) and appends progress milestones to `experiment_logs`. **Structured results are NEVER scraped from `stdout`**—the adapter reads and parses the explicit JSON output file after exit code `0`.
- **Timeout & Cancellation:** Enforces `env.JOB_TIMEOUT_MS` (default 30 min; configurable per job type). On timeout or user cancel, sends `SIGTERM` (on Windows: `child.kill()` / `taskkill /PID <pid> /T /F` fallback if child spawns SUMO), cleans up handle, and marks job `CANCELLED` or `FAILED`.
- **Exit Code Handling:**
  - `0`: Read & validate expected JSON output file → persist to MySQL → mark `COMPLETED`.
  - `2`: Known ML Engine validation / missing file / overwrite refusal → extract `stderr` reason → mark `FAILED` with clean user-facing error message.
  - Other / Signal: Unexpected runtime/SUMO crash → capture `stderr` tail → mark `FAILED`.

### 10.2 Five Verified CLI Adapters (`backend/src/ml/adapters/`)

Every job receives an isolated directory `jobDir = backend/storage/jobs/<job_uuid>/` so **zero Phase 1–6 artifacts are ever touched or overwritten**.

| Adapter | Script | Exact Whitelisted Arguments Passed | JSON Result File Parsed |
| :--- | :--- | :--- | :--- |
| `videoAdapter.js` | `ml-engine/scripts/analyze_video.py` | `--video <absPath>`, `--model yolo11n.pt`, `--confidence`, `--img-size`, `--frame-skip`, `--max-frames`, `--output <jobDir>/annotated.mp4`, `--summary-out <jobDir>/summary.json`, `--device auto`, optional `--disable-tracking`, `--line`, `--low-max`, `--medium-max` | `<jobDir>/summary.json` → inserts `video_analyses` & updates `videos` (`duration_seconds`, `fps`, `resolution`, `COMPLETED`) |
| `gaAdapter.js` | `ml-engine/scripts/optimize_ga.py` | `--scenario <low\|medium\|high\|balanced\|rush_hour>`, `--population`, `--generations`, `--end`, `--seeds <s1> <s2>...`, `--seed`, `--crossover-rate`, `--mutation-rate`, `--mutation-sigma`, `--elitism`, `--tournament-k`, `--out <jobDir>/ga_plan.json`, `--history-out <jobDir>/ga_history.json` | `<jobDir>/ga_plan.json` + `<jobDir>/ga_history.json` → updates `ga_runs` (`best_g_ns`, `best_g_ew`, `best_fitness`, `fitness_history_json`) & `experiments` |
| `rlAdapter.js` | `ml-engine/scripts/train_rl.py` | `--scenario <low\|medium\|high\|balanced\|rush_hour>`, `--episodes`, `--seeds <s1>...`, `--end`, `--seed`, `--alpha`, `--gamma`, `--epsilon`, `--epsilon-decay`, `--min-epsilon`, `--decision-interval`, `--policy-out <jobDir>/rl_policy.json`, `--history-out <jobDir>/rl_history.json`, `--overwrite`, optional `--resume <safePath>`, `--evaluate`, `--eval-seeds`, `--eval-end` | `<jobDir>/rl_policy.json` + `<jobDir>/rl_history.json` → updates `rl_models` (`best_episode`, `best_reward`, `num_states`, `training_history_json`) & `experiments` |
| `evalAdapter.js` | `ml-engine/scripts/evaluate_controller.py` | `--controller <fixed_time\|ga\|rl>`, `--scenario <balanced\|rush_hour>`, `--seeds <s1>...`, `--end`, `--green-ns`, `--green-ew`, optional `--ga-plan <safePath>` (req for `ga`), `--policy <safePath>` (req for `rl`), `--out <jobDir>/eval.csv`, `--json-out <jobDir>/eval.json`, `--overwrite` | `<jobDir>/eval.json` → inserts per-seed rows into `simulation_metrics` & marks `experiments` `COMPLETED` |
| `compareAdapter.js` | `ml-engine/scripts/compare_controllers.py` | `--scenarios <balanced\|rush_hour>...`, `--controllers <fixed_time\|ga\|rl>...`, `--seeds <s1>...`, `--end`, optional `--ga-balanced`, `--ga-rush-hour`, `--rl-balanced`, `--rl-rush-hour`, `--out-dir <jobDir>` | `<jobDir>/phase5_evaluation_summary.json` → stored in `background_jobs.result_json_path` (with CSVs, PNGs, PDF preserved in `<jobDir>`) |

---

## 11. Background Job Lifecycle (`NFR-09`)

```mermaid
stateDiagram-v2
    [*] --> QUEUED : POST async endpoint (HTTP 202)
    QUEUED --> RUNNING : Worker slot acquired (concurrency <= MAX_CONCURRENT_JOBS)
    QUEUED --> CANCELLED : POST /api/jobs/:id/cancel
    RUNNING --> COMPLETED : Exit code 0 + JSON parsed + MySQL committed
    RUNNING --> FAILED : Exit code != 0 / Timeout / JSON error / Server crash recovery
    RUNNING --> CANCELLED : POST /api/jobs/:id/cancel (process terminated)
```

- **Concurrency Control:** `JobManager` maintains an in-memory FIFO queue and `activeProcesses: Map<jobId, ChildProcess>` capped at `env.MAX_CONCURRENT_JOBS` (default `2`, protecting CPU/SUMO/YOLO resources).
- **Duplicate Job Guard:** Before enqueueing, services check `background_jobs` for an existing `QUEUED` or `RUNNING` job targeting the same `experiment_id` or `video_id`; if found, return `409 JOB_ALREADY_RUNNING`.
- **Polling Contract:** Clients poll `GET /api/jobs/:id` (or `GET /api/experiments/:id` / `GET /api/videos/:id`), receiving `status`, `progress_pct`, `started_at`, `completed_at`, and `error_message`.
- **Crash & Orphan Recovery:** On server startup (`server.js`), `JobManager.recoverStaleJobs()` updates any leftover `QUEUED` or `RUNNING` rows in `background_jobs` (and linked `videos`/`experiments`) to `FAILED` with `error_message = "Job interrupted by server restart. Please retry."` (`NFR-03`).

---

## 12. File Storage & Artifact Protection Strategy

### 12.1 Writable Storage Layout (`backend/storage/`)
- `backend/storage/uploads/videos/<uuid>.mp4`: Raw user-uploaded MP4 videos (`VPR-06`).
- `backend/storage/jobs/<job_uuid>/`: Isolated output directory for every ML Engine run (`annotated.mp4`, `summary.json`, `ga_plan.json`, `ga_history.json`, `rl_policy.json`, `rl_history.json`, `eval.csv`, `eval.json`, or benchmark outputs).
- `backend/storage/reports/<report_code>.{csv,pdf}`: Generated downloadable reports (`FR-14`).

### 12.2 Read-Only Protection of Phase 1–6 Artifacts (`utils/fileGuard.js`)
- `fileGuard.assertWritablePath(targetPath)` verifies that every resolved write/delete path lies strictly inside `backend/storage/` (after `path.resolve()`). Any attempt to write or delete inside `ml-engine/`, `simulation/`, `datasets/`, or `frontend/` throws a `403` / `500` security error.
- `fileGuard.assertReadableArtifact(targetPath)` restricts file reads/streams to whitelisted roots (`backend/storage/`, `ml-engine/artifacts/`, `datasets/processed/`, `datasets/raw/`), preventing `../` path traversal.
- Note on `optimize_ga.py` and `train_rl.py` side-effect CSVs: those scripts also write a convenience CSV to `datasets/processed/{ga_fitness_history,rl_training_history}_<scenario>.csv`. In Stage 7.5 testing, we will test with isolated temp paths/mocks and note this behavior clearly so Phase 5 artifacts in `datasets/processed/phase5/` remain 100% untouched.

---

## 13. Resolution of Stage 7.1 Architectural Conflicts (`C-01`–`C-09`)

| ID | Conflict | Finalized Stage 7.2 Resolution |
| :--- | :--- | :--- |
| **C-01** | **Backend Stack (SRS FastAPI vs. Phase 7 Express)** | Implement Node.js + Express.js (ESM) + MySQL 8.x under `backend/src/` on port `8000` with `/api` prefix. Leave empty `backend/app/` FastAPI placeholders untouched (**Option B**). |
| **C-02** | **Scenario Enum Mismatch** | MySQL `ENUM` supports all 5 scenarios: `low`, `medium`, `high`, `balanced`, `rush_hour`. **No silent mapping** of `medium` → `balanced`. `optimize_ga.py` and `train_rl.py` accept all 5; `evaluate_controller.py` and `compare_controllers.py` validate strictly against `['balanced', 'rush_hour']` and return HTTP `400` (`UNSUPPORTED_SCENARIO`, detailing supported scenarios) for `low`/`medium`/`high`. |
| **C-03** | **SUMO Topology & 4-Phase UI vs. 2-Green-Phase ML Engine** | `intersections.phase_config_json` stores flexible UI phase definitions separately from SUMO XML. ML adapters (`gaAdapter`, `evalAdapter`) strictly enforce verified SUMO bounds (`MIN_GREEN_S = 10`, `MAX_GREEN_S = 60`, `YELLOW = 3 s`, 2-gene `[g_ns, g_ew]`) and never pretend the UI's 4-phase schema maps 1:1 to SUMO's 2-green-phase TLS `C`. |
| **C-04** | **RL Agent Type (`dqn`), Reward Weights & `.pkl` vs. `.json`** | `POST /api/experiments/:id/train-rl` only accepts `algorithm: "tabular_q_learning"`; submitting `"dqn"` returns HTTP `400` (`UNSUPPORTED_ALGORITHM`: *"DQN is not implemented in the ML Engine; only tabular_q_learning is supported"*). Policies are stored as `.json`. Requested `alpha`/`beta` reward weights are recorded in `training_parameters_json` with explicit response note that `train_rl.py` uses fixed `config.py` weights (`RL_ALPHA_QUEUE = 1.0`, `RL_BETA_WAIT = 0.5`). |
| **C-05** | **GA Selection Strategy & Fitness Function Options** | `optimize_ga.py` only supports Tournament Selection (`--tournament-k`) and $F = -(1.0 \cdot \bar{W} + 2.5 \cdot \bar{Q})$. If unsupported `selection_strategy` (`roulette`, `rank_elitism`) or `fitness_function` (`throughput_priority`, `balanced_delay`) is requested, return HTTP `400` (`UNSUPPORTED_GA_OPTION`) rather than silently ignoring the user's selection. |
| **C-06** | **Live Pause/Resume & Live TraCI Telemetry** | Expose `Start` (`202 Accepted`), `Status Polling` (`GET /api/jobs/:id`), `Cancel` (`POST .../cancel`), and `Retry` (`POST .../run` or `POST /api/reports/:id/retry`). Explicitly document in API contract that interactive Pause/Resume, speed multiplier, and live step-by-step TraCI lane telemetry are unsupported by the batch CLI architecture. |
| **C-07** | **Video Analysis Unavailable UI Metrics** | Persist and return exact JSON output from `analyze_video.py` (`counts`, `density`, `outputs`, `wall_time_s`). Never fabricate `timeline_bins`, directional `N/S vs E/W` turn splits, or `van` counts; include `unavailable_metrics` metadata in API response. |
| **C-08** | **Empty `frontend/src/services/*.js`** | Do **not** modify any frontend files during Phase 7. Provide complete frontend-to-backend integration guide in Stage 7.8. |
| **C-09** | **Local MySQL Availability** | Defer MySQL Server installation, service startup, and credential configuration to Stage 7.3. Pre-Stage 7.3 verification checklist is included in Section 15. |

---

## 14. Security & Reliability Considerations

- **SQL Injection Prevention:** 100% parameterized queries (`?` placeholders via `mysql2/promise`); dynamic `ORDER BY` columns strictly mapped through a hardcoded allowlist object.
- **Command Injection Prevention:** `child_process.spawn` with `shell: false`, fixed script paths from `config/paths.js`, and Zod-validated numeric/enum CLI arguments.
- **File Upload Security (`VAL-01`):** Multer checks `.mp4` extension, `video/mp4` MIME type, and 500 MB ceiling, plus magic-byte (`ftyp` box) header check on saved file to reject renamed non-MP4 files; filenames randomized via UUID on disk.
- **Path Traversal Prevention:** `fileGuard.js` canonicalizes and verifies root prefixes before any `fs` read/write/stream/delete.
- **Reliability (`NFR-03`, `NFR-09`):** Atomic MySQL transactions for multi-table updates, bounded concurrency queue, per-job timeouts, startup crash recovery for stale jobs, and graceful `SIGINT`/`SIGTERM` shutdown.

---

## 15. Stage 7.3 Implementation Plan (Backend Foundation & MySQL Setup)

### Pre-Stage 7.3 MySQL Verification Checklist (`C-09`)
Before executing database migrations in Stage 7.3, we will verify:
1. MySQL 8.x Server is installed and running locally (check Windows service `MySQL80` / `MySQL` or port `3306`).
2. Local `backend/.env` is configured by the user (or verified against local MySQL credentials) from `backend/.env.example`.
3. Target database (e.g., `itsos_db`) is created and reachable via `mysql2/promise`.

### Stage 7.3 Execution Steps
1. Initialize `backend/package.json` (`"type": "module"`) and install core runtime & dev dependencies (`express`, `mysql2`, `dotenv`, `zod`, `helmet`, `cors`, `express-rate-limit`, `bcryptjs`, `jsonwebtoken`, `multer`, `pdfkit`, `vitest`, `supertest`).
2. Create `backend/.env.example` with all validated configuration keys (`PORT=8000`, `DB_*`, `JWT_*`, `PYTHON_EXECUTABLE`, `PROJECT_ROOT`, `STORAGE_DIR`, `MAX_CONCURRENT_JOBS`, `JOB_TIMEOUT_MS`).
3. Implement `database/schema.sql`, `database/migrations/001_initial_schema.sql`, and `database/seed.sql` (seeding default `admin` and `registered_user` accounts, canonical `INT-001` SUMO intersection, and read-only metadata entries for existing Phase 5 GA plans, RL policies, and sample video).
4. Implement core Express foundation: `src/config/{env,database,paths}.js`, `src/utils/{ApiError,response,logger,pagination,fileGuard}.js`, `src/middleware/{validate,error,rateLimit}.middleware.js`, `src/modules/health/*`, `src/app.js`, and `src/server.js`.
5. Run schema migration, seed script, and smoke tests verifying `GET /api/health`, MySQL pool connectivity, error envelope formatting, and zero regressions in `ml-engine` or `frontend`.

---

## 16. Exact Files Expected to Be Created or Modified in Stage 7.3

*Zero frontend files (`frontend/**`), zero ML Engine files (`ml-engine/**`, `simulation/**`, `datasets/**`), and zero legacy `backend/app/**` placeholders will be modified.*

### Files to Modify (Populating Existing 0-Byte Placeholders)
1. `database/schema.sql` — Complete MySQL 8.x DDL for all 11 tables, constraints, and indexes.
2. `database/seed.sql` — Idempotent seed data (default accounts, `INT-001`, Phase 5 read-only artifact metadata).
3. `backend/.env.example` — Node.js/Express/MySQL/Python environment template.

### New Files to Create
4. `database/migrations/001_initial_schema.sql` — Versioned initial schema migration matching `database/schema.sql`.
5. `backend/package.json` — ES Modules package manifest and npm scripts (`start`, `dev`, `test`, `db:migrate`, `db:seed`).
6. `backend/src/server.js` — Server startup, DB health check, graceful shutdown.
7. `backend/src/app.js` — Express application factory.
8. `backend/src/config/env.js` — Zod environment validator.
9. `backend/src/config/database.js` — `mysql2/promise` pool and transaction helper.
10. `backend/src/config/paths.js` — Repository, ML scripts, and storage path resolution.
11. `backend/src/middleware/validate.middleware.js` — Zod request validation middleware.
12. `backend/src/middleware/error.middleware.js` — 404 and centralized error handler.
13. `backend/src/middleware/rateLimit.middleware.js` — Rate limiting middleware.
14. `backend/src/utils/ApiError.js` — Structured operational error class.
15. `backend/src/utils/response.js` — Standard `{ success, message, data }` response helpers.
16. `backend/src/utils/logger.js` — Structured logger.
17. `backend/src/utils/pagination.js` — Pagination, sorting, and filtering helper.
18. `backend/src/utils/fileGuard.js` — Path traversal and read-only artifact guard.
19. `backend/src/modules/health/health.routes.js` — `GET /api/health` route.
20. `backend/src/modules/health/health.controller.js` — Health check controller.
21. `backend/scripts/runMigrations.js` — Node.js MySQL migration & seed runner (works even when `mysql` CLI is not on `PATH`).
22. `backend/tests/health.test.js` — Stage 7.3 foundation & error-envelope verification tests.
