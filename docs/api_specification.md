# REST API Specification
## Intelligent Traffic Signal Optimization System (ITSOS)

---

## Document Control

| Field | Details |
| :--- | :--- |
| **Project Title** | Intelligent Traffic Signal Optimization System (ITSOS) |
| **Document Title** | REST API Specification |
| **Document Version** | 1.0 |
| **API Implementation Status** | **Proposed API (Planned for Implementation)** — The FastAPI router modules (`backend/app/api/v1/*.py`) and Pydantic schema modules (`backend/app/schemas/*.py`) exist as empty placeholder files in the project skeleton. No endpoints are currently implemented in code. All 14 endpoints documented below are derived strictly from **Table 12 of the approved SRS** ([SRS.md Section 4.3](SRS.md#43-communication-interfaces)) and **Section 7 of the SDD** ([SDD.md Section 15](SDD.md#15-api-and-interface-design)). |
| **Authors** | Hasaan Akbar (`SP24-BSE-061`), Mansoor Ali Khan (`SP24-BSE-059`) |
| **Supervisor** | Mrs. Naima Javed |
| **Institution** | Department of Computer Science, COMSATS University, Islamabad |

### Related Documentation

- [Software Requirements Specification (SRS)](SRS.md)
- [Software Design Document (SDD)](SDD.md)
- [System Architecture Document](architecture.md)
- [Use Case Specification](use_cases.md)
- [Software Test Plan](test_plan.md)
- [Project Root README](../README.md)

---

## Table of Contents

1. [API Overview and Purpose](#1-api-overview-and-purpose)
2. [Implementation Status: Implemented vs. Proposed APIs](#2-implementation-status-implemented-vs-proposed-apis)
3. [API Architecture and Routing](#3-api-architecture-and-routing)
4. [Base URL and Environment Configuration](#4-base-url-and-environment-configuration)
5. [Authentication and Authorization](#5-authentication-and-authorization)
6. [Request and Response Formats, HTTP Methods, and Status Codes](#6-request-and-response-formats-http-methods-and-status-codes)
7. [Error Handling and Validation Rules](#7-error-handling-and-validation-rules)
8. [Data Models and DTO Schemas](#8-data-models-and-dto-schemas)
9. [Dependencies Between Endpoints](#9-dependencies-between-endpoints)
10. [Detailed Endpoint Specifications (Proposed API)](#10-detailed-endpoint-specifications-proposed-api)
    - [10.1 Register User (`POST /api/auth/register`)](#101-register-user)
    - [10.2 Authenticate User (`POST /api/auth/login`)](#102-authenticate-user)
    - [10.3 Retrieve Dashboard Summary (`GET /api/dashboard/summary`)](#103-retrieve-dashboard-summary)
    - [10.4 Upload Traffic Video (`POST /api/videos`)](#104-upload-traffic-video)
    - [10.5 Start Video Analysis (`POST /api/videos/{id}/analyze`)](#105-start-video-analysis)
    - [10.6 Retrieve Video Metadata and Analysis Status (`GET /api/videos/{id}`)](#106-retrieve-video-metadata-and-analysis-status)
    - [10.7 Create Intersection Configuration (`POST /api/intersections`)](#107-create-intersection-configuration)
    - [10.8 Create Simulation Experiment (`POST /api/experiments`)](#108-create-simulation-experiment)
    - [10.9 Start Simulation Job (`POST /api/experiments/{id}/run`)](#109-start-simulation-job)
    - [10.10 Start RL Training (`POST /api/experiments/{id}/train-rl`)](#1010-start-rl-training)
    - [10.11 Start GA Optimization (`POST /api/experiments/{id}/optimize-ga`)](#1011-start-ga-optimization)
    - [10.12 Retrieve Experiment Metrics (`GET /api/experiments/{id}/metrics`)](#1012-retrieve-experiment-metrics)
    - [10.13 Compare Selected Experiments (`GET /api/experiments/compare`)](#1013-compare-selected-experiments)
    - [10.14 Download Experiment Report (`GET /api/reports/{id}`)](#1014-download-experiment-report)
11. [API Security Considerations](#11-api-security-considerations)

---

## 1. API Overview and Purpose

The ITSOS Backend REST API (built with **Python** and **FastAPI**) serves as the communication and orchestration bridge between the **React + Vite Frontend** (`frontend/`) and the **Machine Learning, Computer Vision, and SUMO Simulation Engine** (`ml-engine/` and `simulation/`).

Its primary responsibilities ([SRS Table 3](SRS.md#21-product-perspective), [SDD Section 4.2](SDD.md#82-backend-api-backend)) are:

1. Authenticating and authorizing users (`FR-01`, `NFR-04`).
2. Validating incoming JSON payloads and uploaded MP4 video files (`FR-04`, `VPR-01`, `VPR-02`).
3. Managing intersection configurations and simulation experiment lifecycles (`FR-07`, `FR-11`).
4. Dispatching long-running operations—video analysis, SUMO simulations, RL training, and GA optimization—as asynchronous background jobs that return an identifier immediately rather than blocking HTTP requests (`SRS Section 4.3`, `NFR-09`).
5. Serving structured performance metrics, controller comparisons, and downloadable CSV/PDF reports (`FR-12`, `FR-14`, `FR-15`).

---

## 2. Implementation Status: Implemented vs. Proposed APIs

In accordance with strict engineering traceability:

- **Implemented Files (Structure Only):** The directory and file hierarchy under `backend/app/` (`main.py`, `dependencies.py`, `api/v1/*.py`, `schemas/*.py`, `services/*.py`, `repositories/*.py`, `models/*.py`, `workers/*.py`) has been created as empty (`0-byte`) placeholder files.
- **Implemented API Endpoints:** **0** (No executable route handlers exist yet).
- **Proposed / Planned API Endpoints:** **14** endpoints, matching **Table 12 of the approved SRS** ([SRS Section 4.3](SRS.md#43-communication-interfaces)). Every endpoint and DTO schema in this specification is explicitly labeled as **Proposed API**.

---

## 3. API Architecture and Routing

### Diagram 1: FastAPI Layered Request & Asynchronous Worker Flow

The diagram below illustrates how incoming HTTP requests from `frontend/src/services/apiClient.js` traverse the FastAPI router, Pydantic schema validation, service, repository, and background worker layers.

```mermaid
%%{init: {
  "flowchart": {
    "nodeSpacing": 50,
    "rankSpacing": 75,
    "curve": "linear",
    "htmlLabels": true
  },
  "theme": "neutral"
}}%%
flowchart LR
    Client["<b>React Frontend</b><br/>(frontend/src/services/)"]

    subgraph FastAPIServer["FastAPI Application (backend/app/)"]
        direction TB
        Router["<b>API Routers</b><br/>(app/api/v1/*.py)"]
        Schemas["<b>Pydantic DTOs</b><br/>(app/schemas/*.py)"]
        AuthDep["<b>Auth Dependency</b><br/>(app/dependencies.py)"]
        Services["<b>Domain Services</b><br/>(app/services/*.py)"]
        Repos["<b>Repositories</b><br/>(app/repositories/*.py)"]
    end

    subgraph AsyncExecution["Background Execution & Persistence"]
        direction TB
        Workers["<b>Background Workers</b><br/>(app/workers/*.py)"]
        MySQL[("<b>MySQL Database</b><br/>(SRS Table 14)")]
        Artifacts[("<b>Local File Store</b><br/>(Videos, Models, Reports)")]
    end

    Client <-->|"HTTP / JSON &<br/>Multipart Form"| Router
    Router --> Schemas
    Router --> AuthDep
    Router --> Services
    Services --> Repos
    Repos <--> MySQL
    Services -->|"Async Job Dispatch<br/>(202 Accepted)"| Workers
    Workers --> Repos
    Workers <--> Artifacts
```

**Explanation of API Architecture (Diagram 1):**
- **Synchronous Operations:** Authentication, dashboard summaries, metadata queries, and comparison queries execute synchronously via `Router -> Services -> Repos -> MySQL` and return `200 OK` or `201 Created`.
- **Asynchronous Operations (`SRS Section 4.3`, `NFR-09`):** Video analysis (`POST /api/videos/{id}/analyze`), simulation runs (`POST /api/experiments/{id}/run`), RL training (`POST /api/experiments/{id}/train-rl`), and GA optimization (`POST /api/experiments/{id}/optimize-ga`) enqueue a background task in `app/workers/` and immediately return an experiment/job identifier (`202 Accepted`).

### Endpoint-to-Module Mapping Table

*Note on Versioning:* `SRS Table 12` specifies canonical paths under `/api/...`, while `SDD Section 7.1` and the repository structure place router modules inside `backend/app/api/v1/`. In `backend/app/main.py`, the `v1` router is mounted at `/api` (or aliased at both `/api` and `/api/v1`) so that the exact `SRS Table 12` paths work seamlessly.

| # | SRS Group | HTTP Method & Canonical URL (`SRS Table 12`) | Router Module (`backend/app/api/v1/`) | Frontend Service (`frontend/src/services/`) | Execution Mode | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | Authentication | `POST /api/auth/register` | `auth.py` | `authApi.js` | Synchronous | **Proposed API** |
| **2** | Authentication | `POST /api/auth/login` | `auth.py` | `authApi.js` | Synchronous | **Proposed API** |
| **3** | Dashboard | `GET /api/dashboard/summary` | `dashboard.py` | `experimentApi.js` | Synchronous | **Proposed API** |
| **4** | Video | `POST /api/videos` | `videos.py` | `videoApi.js` | Synchronous Upload | **Proposed API** |
| **5** | Video | `POST /api/videos/{id}/analyze` | `videos.py` | `videoApi.js` | Async Worker Job | **Proposed API** |
| **6** | Video | `GET /api/videos/{id}` | `videos.py` | `videoApi.js` | Synchronous | **Proposed API** |
| **7** | Intersection & Simulation | `POST /api/intersections` | `intersections.py` | `simulationApi.js` | Synchronous | **Proposed API** |
| **8** | Intersection & Simulation | `POST /api/experiments` | `experiments.py` | `experimentApi.js` | Synchronous | **Proposed API** |
| **9** | Intersection & Simulation | `POST /api/experiments/{id}/run` | `simulations.py` | `simulationApi.js` | Async Worker Job | **Proposed API** |
| **10** | Machine Learning | `POST /api/experiments/{id}/train-rl` | `rl.py` | `experimentApi.js` | Async Worker Job | **Proposed API** |
| **11** | Machine Learning | `POST /api/experiments/{id}/optimize-ga` | `genetic_algorithm.py` | `experimentApi.js` | Async Worker Job | **Proposed API** |
| **12** | Results & Reporting | `GET /api/experiments/{id}/metrics` | `experiments.py` | `experimentApi.js` | Synchronous | **Proposed API** |
| **13** | Results & Reporting | `GET /api/experiments/compare` | `experiments.py` | `experimentApi.js` | Synchronous | **Proposed API** |
| **14** | Results & Reporting | `GET /api/reports/{id}` | `reports.py` | `reportApi.js` | Synchronous Stream | **Proposed API** |

---

## 4. Base URL and Environment Configuration

- **Local Development Base URL (Proposed):** `http://localhost:8000`
- **Canonical API Prefix (`SRS Table 12`):** `/api` (with `/api/v1` router mounting in `backend/app/api/v1/`)
- **Configuration Files:**
  - `backend/.env.example` and `backend/app/core/config.py`: Configure database connection URI (`MYSQL_URL`), authentication secret key (`SECRET_KEY`), local storage directory paths (`STORAGE_DIR`, `ARTIFACTS_DIR`), and SUMO binary path (`SUMO_HOME`).
  - `frontend/.env.example` and `frontend/src/services/apiClient.js`: Configure `VITE_API_BASE_URL=http://localhost:8000/api`.

---

## 5. Authentication and Authorization

Per `FR-01` and `NFR-04` (*"Passwords shall be stored using an appropriate password-hashing method, and protected endpoints shall require authorization"*):

1. **Public Endpoints:** `POST /api/auth/register` and `POST /api/auth/login` do not require an existing token.
2. **Protected Endpoints:** All remaining endpoints require an `Authorization: Bearer <access_token>` HTTP header validated by `backend/app/dependencies.py` and `backend/app/core/security.py` *(see SDD Appendix B item 2 regarding confirmation of authentication scope)*.
3. **User Roles (`SRS Table 4`, `Table 14`):** The `Users.role` attribute supports `Registered User`, `Researcher` *(see `OI-03`)*, and `Administrator` (`FR-16`).

---

## 6. Request and Response Formats, HTTP Methods, and Status Codes

- **Structured Data Format:** `application/json; charset=utf-8`
- **File Upload Format (`POST /api/videos`):** `multipart/form-data`
- **Report Export Formats (`GET /api/reports/{id}`):** `text/csv` or `application/pdf` (`FR-14`)
- **HTTP Methods Used:** `GET` (retrieval, status polling, comparison, report download) and `POST` (registration, login, resource creation, and background job triggering).

### Standard HTTP Status Codes

| Status Code | Meaning in ITSOS |
| :--- | :--- |
| `200 OK` | Synchronous `GET` or `POST /api/auth/login` succeeded. |
| `201 Created` | Resource (`User`, `Video`, `Intersection`, `Experiment`) successfully created in MySQL. |
| `202 Accepted` | Asynchronous background job (`analyze`, `run`, `train-rl`, `optimize-ga`) accepted and dispatched to worker (`SRS Section 4.3`). |
| `400 Bad Request` | Business or file validation error (e.g., unsupported video format, corrupt file, or incomparable experiments; `VPR-02`, `AT-02`). |
| `401 Unauthorized` | Missing, expired, or invalid authentication credentials/token (`NFR-04`). |
| `403 Forbidden` | Authenticated user lacks required role permissions (`FR-16`). |
| `404 Not Found` | Requested `video_id`, `intersection_id`, `experiment_id`, or `report_id` does not exist. |
| `422 Unprocessable Entity` | FastAPI/Pydantic schema validation error on request body or query parameters. |
| `500 Internal Server Error` | Unexpected server, database, or background worker failure (`NFR-03`). |

---

## 7. Error Handling and Validation Rules

All error responses follow a consistent JSON envelope (`NFR-03`, `VPR-02`):

```json
{
  "detail": "Unsupported video format. Only valid MP4 files are accepted.",
  "error_code": "INVALID_VIDEO_FORMAT",
  "status": "FAILED"
}
```

### Core Validation Rules (Grounded in SRS)

| Rule ID | Target Endpoint(s) | Validation Rule | SRS Reference |
| :--- | :--- | :--- | :--- |
| **VAL-01** | `POST /api/videos` | File must be in `.mp4` (`video/mp4`) format, non-corrupt, and within configured file-size and duration limits (`OI-05`). | `FR-04`, `VPR-01`, `VPR-02`, `AT-02` |
| **VAL-02** | `POST /api/intersections` | Intersection configuration must define valid four-way approaches (`north`, `south`, `east`, `west`) and non-conflicting signal phases. | `FR-07`, `ISR-01`, `ISR-02`, `ISR-04` |
| **VAL-03** | `POST /api/experiments` | `controller_type` must be one of `fixed_time`, `rl`, or `ga`; `scenario` must be a valid scenario (`low`, `medium`, `high`, or `rush_hour`; `OI-02`). | `ISR-03` (`Table 9`) |
| **VAL-04** | `POST /api/experiments/{id}/optimize-ga` | Candidate green durations and GA parameters (`population_size`, `generations`, `mutation_rate`) must respect minimum/maximum green bounds and clearance intervals (`OI-04`, `OI-08`). | `FR-10`, `ISR-04`, `SRS Section 6.5.3` |
| **VAL-05** | `GET /api/experiments/compare` | Selected experiments must have completed status and comparable simulation configurations (same intersection and traffic scenario; `OI-12`). | `FR-12`, `UC-05 Step 2` |

---

## 8. Data Models and DTO Schemas

The Pydantic schemas in `backend/app/schemas/` correspond directly to the logical database tables in `SRS Table 14` (`Users`, `Videos`, `Video Analysis`, `Intersections`, `Experiments`, `RL Models`, `GA Runs`, `Simulation Metrics`) and parameters in `SRS Table 9` and `Table 17`:

| Schema Module (`backend/app/schemas/`) | Proposed DTO Classes | Mapped Database Entities (`SRS Table 14`) | Fields (Strictly from SRS) |
| :--- | :--- | :--- | :--- |
| `auth.py` | `UserRegisterRequest`, `UserLoginRequest`, `AuthResponse`, `UserRead` | `Users` | `id`, `name`, `email`, `password` (request only), `role`, `access_token` |
| `video.py` | `VideoUploadResponse`, `VideoAnalyzeResponse`, `VideoStatusResponse` | `Videos`, `Video Analysis` | `id`, `user_id`, `file_path`, `status`, `duration`, `created_at`, `detector_version`, `vehicle_counts`, `traffic_level` |
| `intersection.py` | `IntersectionCreateRequest`, `IntersectionRead` | `Intersections` | `id`, `name`, `network_config_path`, `phase_config` |
| `experiment.py` | `ExperimentCreateRequest`, `SimulationRunRequest`, `RLTrainRequest`, `GAOptimizeRequest`, `ExperimentRead` | `Experiments`, `RL Models`, `GA Runs` | `id`, `user_id`, `intersection_id`, `controller_type`, `scenario`, `seed`, `status`, `algorithm`, `model_path`, `training_parameters`, `population_size`, `generations`, `mutation_rate`, `best_plan` |
| `metrics.py` | `SimulationMetricsRead`, `ExperimentComparisonResponse`, `DashboardSummaryResponse` | `Simulation Metrics` | `id`, `experiment_id`, `avg_waiting_time`, `avg_queue_length`, `throughput`, `total_delay` (plus `max_waiting_time`, `completion_rate` from `SRS Table 17`) |

---

## 9. Dependencies Between Endpoints

### Diagram 2: Endpoint Dependency and Workflow Graph

The following diagram illustrates the prerequisite ordering between the 14 REST API endpoints across user workflows.

```mermaid
%%{init: {
  "flowchart": {
    "nodeSpacing": 45,
    "rankSpacing": 70,
    "curve": "linear",
    "htmlLabels": true
  },
  "theme": "neutral"
}}%%
flowchart LR
    subgraph AuthFlow["1. Authentication"]
        E1["POST /api/auth/register"] --> E2["POST /api/auth/login"]
    end

    subgraph VideoFlow["2. Video Analysis (UC-01)"]
        E4["POST /api/videos"] --> E5["POST /api/videos/{id}/analyze"]
        E5 --> E6["GET /api/videos/{id}"]
    end

    subgraph SimAndMLFlow["3. Simulation, RL & GA (UC-02, UC-03, UC-04)"]
        E7["POST /api/intersections"] --> E8["POST /api/experiments"]
        E8 --> E9["POST /api/experiments/{id}/run"]
        E8 --> E10["POST /api/experiments/{id}/train-rl"]
        E8 --> E11["POST /api/experiments/{id}/optimize-ga"]
    end

    subgraph EvalFlow["4. Results, Dashboard & Reporting (UC-05)"]
        E12["GET /api/experiments/{id}/metrics"]
        E13["GET /api/experiments/compare"]
        E14["GET /api/reports/{id}"]
        E3["GET /api/dashboard/summary"]
    end

    E2 --> E3
    E2 --> E4
    E2 --> E7
    E6 -.->|"Observed Traffic Level<br/>Informs Scenario"| E8

    E9 --> E12
    E10 --> E12
    E11 --> E12
    E12 --> E13
    E12 --> E14
    E12 --> E3
```

**Explanation of Endpoint Dependencies (Diagram 2):**
1. `POST /api/auth/register` and `POST /api/auth/login` establish the authenticated user session required by protected endpoints.
2. In the **Video Analysis Workflow (`UC-01`)**, `POST /api/videos` must create a `video_id` before `POST /api/videos/{id}/analyze` starts frame processing and `GET /api/videos/{id}` retrieves counts and status.
3. In the **Simulation & ML Workflows (`UC-02`, `UC-03`, `UC-04`)**, `POST /api/intersections` provides an `intersection_id` used by `POST /api/experiments` to create an `experiment_id`. That `experiment_id` is then used to trigger `POST /api/experiments/{id}/run` (Fixed-Time or evaluation run), `POST /api/experiments/{id}/train-rl` (RL training), or `POST /api/experiments/{id}/optimize-ga` (GA optimization).
4. Once an experiment completes, `GET /api/experiments/{id}/metrics` retrieves its `Simulation Metrics`, `GET /api/experiments/compare` compares multiple completed experiments (`UC-05`), `GET /api/reports/{id}` exports CSV/PDF reports (`FR-14`), and `GET /api/dashboard/summary` aggregates summary statistics (`WP-01`).

---

## 10. Detailed Endpoint Specifications (Proposed API)

> **Important Note:** All 14 endpoints below are **Proposed APIs** derived directly from **SRS Table 12** ([SRS.md Section 4.3](SRS.md#43-communication-interfaces)).

---

### 10.1 Register User

1. **Endpoint Name:** Register User *(Proposed API)*
2. **HTTP Method:** `POST`
3. **Endpoint URL:** `/api/auth/register`
4. **Description:** Registers a new user account in the `Users` table with a securely hashed password (`FR-01`, `NFR-04`).
5. **Authentication Requirements:** None (Public endpoint).
6. **Request Headers:** `Content-Type: application/json`
7. **Path Parameters:** None.
8. **Query Parameters:** None.
9. **Request Body:**
   - `name` (`string`, required): Full name of the user.
   - `email` (`string`, required): Valid email address (unique in `Users.email`).
   - `password` (`string`, required): Plaintext password to be hashed into `Users.password_hash`.
   - `role` (`string`, optional): User class (`Registered User` by default; see `SRS Table 4`, `OI-03`).
10. **Successful Response (`201 Created`):** Returns created user profile (`id`, `name`, `email`, `role`).
11. **Error Responses:**
    - `400 Bad Request`: Email address is already registered.
    - `422 Unprocessable Entity`: Invalid email format or missing required fields.
12. **Example Request:**
    ```http
    POST /api/auth/register HTTP/1.1
    Host: localhost:8000
    Content-Type: application/json

    {
      "name": "Hasaan Akbar",
      "email": "hasaan@example.edu.pk",
      "password": "StrongPassword123!",
      "role": "Registered User"
    }
    ```
13. **Example Response (`201 Created`):**
    ```json
    {
      "id": 1,
      "name": "Hasaan Akbar",
      "email": "hasaan@example.edu.pk",
      "role": "Registered User"
    }
    ```

---

### 10.2 Authenticate User

1. **Endpoint Name:** Authenticate User *(Proposed API)*
2. **HTTP Method:** `POST`
3. **Endpoint URL:** `/api/auth/login`
4. **Description:** Authenticates a user using email and password credentials and returns an authorization token (`FR-01`, `NFR-04`).
5. **Authentication Requirements:** None (Public endpoint).
6. **Request Headers:** `Content-Type: application/json`
7. **Path Parameters:** None.
8. **Query Parameters:** None.
9. **Request Body:**
   - `email` (`string`, required): Registered email address.
   - `password` (`string`, required): User password.
10. **Successful Response (`200 OK`):** Returns authentication token and user summary (`id`, `name`, `email`, `role`).
11. **Error Responses:**
    - `401 Unauthorized`: Invalid email or password.
    - `422 Unprocessable Entity`: Malformed request body.
12. **Example Request:**
    ```http
    POST /api/auth/login HTTP/1.1
    Host: localhost:8000
    Content-Type: application/json

    {
      "email": "hasaan@example.edu.pk",
      "password": "StrongPassword123!"
    }
    ```
13. **Example Response (`200 OK`):**
    ```json
    {
      "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
      "token_type": "bearer",
      "user": {
        "id": 1,
        "name": "Hasaan Akbar",
        "email": "hasaan@example.edu.pk",
        "role": "Registered User"
      }
    }
    ```

---

### 10.3 Retrieve Dashboard Summary

1. **Endpoint Name:** Retrieve Dashboard Summary *(Proposed API)*
2. **HTTP Method:** `GET`
3. **Endpoint URL:** `/api/dashboard/summary`
4. **Description:** Retrieves summary data for the Dashboard page (`FR-02`, `WP-01`), including recent experiments, total processed videos, completed simulations, summary performance metrics, and the best-performing controller (`OI-12`).
5. **Authentication Requirements:** Bearer Token (`Registered User`, `Researcher`, or `Administrator`).
6. **Request Headers:** `Authorization: Bearer <access_token>`
7. **Path Parameters:** None.
8. **Query Parameters:**
   - `metric` (`string`, optional): Metric used to identify the best-performing controller (e.g., `avg_waiting_time`; see `WP-01`, `OI-12`).
9. **Request Body:** None.
10. **Successful Response (`200 OK`):** JSON summary containing counts of processed videos and completed simulations, best-performing controller info, and a list of recent experiments with their metrics.
11. **Error Responses:**
    - `401 Unauthorized`: Missing or invalid token.
12. **Example Request:**
    ```http
    GET /api/dashboard/summary?metric=avg_waiting_time HTTP/1.1
    Host: localhost:8000
    Authorization: Bearer <access_token>
    ```
13. **Example Response (`200 OK`):**
    ```json
    {
      "total_processed_videos": 4,
      "completed_simulations": 9,
      "best_performing_controller": {
        "controller_type": "rl",
        "experiment_id": 8,
        "scenario": "medium",
        "selected_metric": "avg_waiting_time",
        "metric_value": 18.4
      },
      "recent_experiments": [
        {
          "id": 8,
          "controller_type": "rl",
          "scenario": "medium",
          "seed": 42,
          "status": "COMPLETED",
          "avg_waiting_time": 18.4,
          "avg_queue_length": 6.2,
          "throughput": 412,
          "total_delay": 7580.8
        }
      ]
    }
    ```

---

### 10.4 Upload Traffic Video

1. **Endpoint Name:** Upload a Video *(Proposed API)*
2. **HTTP Method:** `POST`
3. **Endpoint URL:** `/api/videos`
4. **Description:** Uploads a supported MP4 traffic video file (or selects an available sample dataset video), validates file format, size, and integrity (`FR-03`, `FR-04`, `VPR-01`, `VPR-02`), stores the file in the local storage directory, and records metadata in the `Videos` table (`VPR-06`).
5. **Authentication Requirements:** Bearer Token (`Registered User`).
6. **Request Headers:**
   - `Authorization: Bearer <access_token>`
   - `Content-Type: multipart/form-data`
7. **Path Parameters:** None.
8. **Query Parameters:** None.
9. **Request Body (`multipart/form-data`):**
   - `file` (`binary`, optional if `sample_name` is provided): Uploaded `.mp4` traffic video file.
   - `sample_name` (`string`, optional if `file` is provided): Identifier of a preloaded sample clip from `datasets/samples/` (`FR-03`).
10. **Successful Response (`201 Created`):** Returns the created `Videos` record (`id`, `user_id`, `file_path`, `status`, `duration`, `created_at`; `AT-01`).
11. **Error Responses:**
    - `400 Bad Request`: Unsupported file format (non-MP4), corrupt video stream, or file size/duration exceeds allowed limits (`VPR-02`, `AT-02`).
    - `401 Unauthorized`: Missing or invalid token.
12. **Example Request:**
    ```http
    POST /api/videos HTTP/1.1
    Host: localhost:8000
    Authorization: Bearer <access_token>
    Content-Type: multipart/form-data; boundary=---ITSOSBoundary

    -----ITSOSBoundary
    Content-Disposition: form-data; name="file"; filename="intersection_clip_01.mp4"
    Content-Type: video/mp4

    <binary MP4 content>
    -----ITSOSBoundary--
    ```
13. **Example Response (`201 Created`):**
    ```json
    {
      "id": 12,
      "user_id": 1,
      "file_path": "datasets/raw/intersection_clip_01.mp4",
      "status": "PENDING",
      "duration": 45.0,
      "created_at": "2026-11-13T16:30:00Z"
    }
    ```

---

### 10.5 Start Video Analysis

1. **Endpoint Name:** Start Video Analysis *(Proposed API)*
2. **HTTP Method:** `POST`
3. **Endpoint URL:** `/api/videos/{id}/analyze`
4. **Description:** Starts an asynchronous background job (`video_worker.py`) to extract frames, detect/track vehicles, estimate vehicle counts, and estimate traffic density for the specified video (`FR-05`, `VPR-03`, `VPR-05`, `NFR-09`).
5. **Authentication Requirements:** Bearer Token (`Registered User`).
6. **Request Headers:**
   - `Authorization: Bearer <access_token>`
   - `Content-Type: application/json`
7. **Path Parameters:**
   - `id` (`integer`, required): Unique identifier of the uploaded video (`Videos.id`).
8. **Query Parameters:** None.
9. **Request Body (Optional configuration):**
   - `frame_sample_interval` (`integer`, optional): Frame extraction interval.
   - `detector_version` (`string`, optional): Detector model identifier (`SRS Table 14`).
10. **Successful Response (`202 Accepted`):** Returns job status (`PROCESSING`) and `video_id`.
11. **Error Responses:**
    - `404 Not Found`: Video ID does not exist.
    - `400 Bad Request`: Video is invalid or already being processed.
12. **Example Request:**
    ```http
    POST /api/videos/12/analyze HTTP/1.1
    Host: localhost:8000
    Authorization: Bearer <access_token>
    Content-Type: application/json

    {
      "frame_sample_interval": 5,
      "detector_version": "yolov8n"
    }
    ```
13. **Example Response (`202 Accepted`):**
    ```json
    {
      "video_id": 12,
      "status": "PROCESSING",
      "message": "Video analysis job started in background worker."
    }
    ```

---

### 10.6 Retrieve Video Metadata and Analysis Status

1. **Endpoint Name:** Retrieve Video Metadata and Analysis Status *(Proposed API)*
2. **HTTP Method:** `GET`
3. **Endpoint URL:** `/api/videos/{id}`
4. **Description:** Retrieves the metadata, current processing status (`VPR-03`), vehicle counts, estimated traffic density level, and annotated frame paths for a video (`FR-05`, `FR-06`, `VPR-04`, `WP-02`).
5. **Authentication Requirements:** Bearer Token (`Registered User`).
6. **Request Headers:** `Authorization: Bearer <access_token>`
7. **Path Parameters:**
   - `id` (`integer`, required): Unique identifier of the video (`Videos.id`).
8. **Query Parameters:** None.
9. **Request Body:** None.
10. **Successful Response (`200 OK`):** Combined record from `Videos` and `Video Analysis` (`SRS Table 14`).
11. **Error Responses:**
    - `404 Not Found`: Video ID does not exist.
12. **Example Request:**
    ```http
    GET /api/videos/12 HTTP/1.1
    Host: localhost:8000
    Authorization: Bearer <access_token>
    ```
13. **Example Response (`200 OK`):**
    ```json
    {
      "id": 12,
      "user_id": 1,
      "file_path": "datasets/raw/intersection_clip_01.mp4",
      "status": "COMPLETED",
      "duration": 45.0,
      "created_at": "2026-11-13T16:30:00Z",
      "analysis": {
        "id": 5,
        "video_id": 12,
        "detector_version": "yolov8n",
        "vehicle_counts": {
          "total": 68,
          "by_approach": {
            "north": 20,
            "south": 18,
            "east": 16,
            "west": 14
          },
          "by_class": {
            "car": 54,
            "bus": 4,
            "truck": 6,
            "motorcycle": 4
          }
        },
        "traffic_level": "medium",
        "annotated_frames": [
          "datasets/processed/video_12_frame_0005.jpg",
          "datasets/processed/video_12_frame_0050.jpg"
        ]
      }
    }
    ```

---

### 10.7 Create Intersection Configuration

1. **Endpoint Name:** Create an Intersection Configuration *(Proposed API)*
2. **HTTP Method:** `POST`
3. **Endpoint URL:** `/api/intersections`
4. **Description:** Creates and stores a four-way intersection configuration and its permitted signal phase timings in the `Intersections` table (`FR-07`, `ISR-01` to `ISR-04`, `SRS Table 14`).
5. **Authentication Requirements:** Bearer Token (`Registered User`).
6. **Request Headers:**
   - `Authorization: Bearer <access_token>`
   - `Content-Type: application/json`
7. **Path Parameters:** None.
8. **Query Parameters:** None.
9. **Request Body:**
   - `name` (`string`, required): Descriptive name of the intersection.
   - `network_config_path` (`string`, required): Path to the SUMO `.sumocfg` or `.net.xml` file (`simulation/networks/four_way_intersection/intersection.sumocfg`).
   - `phase_config` (`object`, required): Signal phase configuration including fixed-time green durations, minimum/maximum permitted green durations, and yellow/clearance intervals (`SRS Table 9`, `ISR-04`).
10. **Successful Response (`201 Created`):** Returns the saved `Intersections` entity (`id`, `name`, `network_config_path`, `phase_config`).
11. **Error Responses:**
    - `400 Bad Request`: Invalid phase transitions or conflicting green movements (`ISR-04`).
12. **Example Request:**
    ```http
    POST /api/intersections HTTP/1.1
    Host: localhost:8000
    Authorization: Bearer <access_token>
    Content-Type: application/json

    {
      "name": "Standard Four-Way Urban Intersection",
      "network_config_path": "simulation/networks/four_way_intersection/intersection.sumocfg",
      "phase_config": {
        "approaches": ["north", "south", "east", "west"],
        "fixed_green_durations": [30, 30, 30, 30],
        "min_green_duration": 10,
        "max_green_duration": 60,
        "yellow_interval": 3,
        "clearance_interval": 2
      }
    }
    ```
13. **Example Response (`201 Created`):**
    ```json
    {
      "id": 1,
      "name": "Standard Four-Way Urban Intersection",
      "network_config_path": "simulation/networks/four_way_intersection/intersection.sumocfg",
      "phase_config": {
        "approaches": ["north", "south", "east", "west"],
        "fixed_green_durations": [30, 30, 30, 30],
        "min_green_duration": 10,
        "max_green_duration": 60,
        "yellow_interval": 3,
        "clearance_interval": 2
      }
    }
    ```

---

### 10.8 Create Simulation Experiment

1. **Endpoint Name:** Create a Simulation Experiment *(Proposed API)*
2. **HTTP Method:** `POST`
3. **Endpoint URL:** `/api/experiments`
4. **Description:** Creates an experiment record in the `Experiments` table specifying the intersection, controller type (`fixed_time`, `rl`, or `ga`), traffic-demand scenario (`low`, `medium`, `high`, or `rush_hour`), and random seed (`FR-11`, `ISR-03`, `NFR-05`, `NFR-06`).
5. **Authentication Requirements:** Bearer Token (`Registered User` or `Researcher`).
6. **Request Headers:**
   - `Authorization: Bearer <access_token>`
   - `Content-Type: application/json`
7. **Path Parameters:** None.
8. **Query Parameters:** None.
9. **Request Body:**
   - `intersection_id` (`integer`, required): Foreign key to `Intersections.id`.
   - `controller_type` (`string`, required): One of `"fixed_time"`, `"rl"`, or `"ga"` (`SRS Table 9`).
   - `scenario` (`string`, required): Traffic demand level (`"low"`, `"medium"`, `"high"`, or `"rush_hour"`; see `OI-02`).
   - `seed` (`integer`, required): Random seed for reproducibility (`NFR-06`, `SRS Table 9`).
   - `simulation_duration` (`integer`, optional): Simulation horizon in seconds (`SRS Table 9`, `OI-04`).
   - `num_evaluation_runs` (`integer`, optional): Number of evaluation runs (`SRS Table 9`, `OI-04`).
10. **Successful Response (`201 Created`):** Returns the created `Experiments` record with `status: "CREATED"`.
11. **Error Responses:**
    - `404 Not Found`: Specified `intersection_id` does not exist.
    - `422 Unprocessable Entity`: Invalid `controller_type` or `scenario`.
12. **Example Request:**
    ```http
    POST /api/experiments HTTP/1.1
    Host: localhost:8000
    Authorization: Bearer <access_token>
    Content-Type: application/json

    {
      "intersection_id": 1,
      "controller_type": "fixed_time",
      "scenario": "medium",
      "seed": 42,
      "simulation_duration": 3600,
      "num_evaluation_runs": 1
    }
    ```
13. **Example Response (`201 Created`):**
    ```json
    {
      "id": 10,
      "user_id": 1,
      "intersection_id": 1,
      "controller_type": "fixed_time",
      "scenario": "medium",
      "seed": 42,
      "status": "CREATED"
    }
    ```

---

### 10.9 Start Simulation Job

1. **Endpoint Name:** Start a Simulation Job *(Proposed API)*
2. **HTTP Method:** `POST`
3. **Endpoint URL:** `/api/experiments/{id}/run`
4. **Description:** Dispatches an asynchronous SUMO simulation job (`simulation_worker.py`) for the specified experiment (`FR-08`, `FR-13`, `WP-03`, `NFR-09`).
5. **Authentication Requirements:** Bearer Token (`Registered User` or `Researcher`).
6. **Request Headers:** `Authorization: Bearer <access_token>`
7. **Path Parameters:**
   - `id` (`integer`, required): Unique identifier of the experiment (`Experiments.id`).
8. **Query Parameters:** None.
9. **Request Body:** Optional controller artifact override (e.g., `model_path` for an existing RL policy or `best_plan` for an existing GA chromosome when evaluating a pre-trained controller).
10. **Successful Response (`202 Accepted`):** Returns `experiment_id` and updated status `"RUNNING"`.
11. **Error Responses:**
    - `404 Not Found`: Experiment ID does not exist.
    - `400 Bad Request`: Invalid signal phase configuration or missing SUMO route file.
12. **Example Request:**
    ```http
    POST /api/experiments/10/run HTTP/1.1
    Host: localhost:8000
    Authorization: Bearer <access_token>
    ```
13. **Example Response (`202 Accepted`):**
    ```json
    {
      "experiment_id": 10,
      "status": "RUNNING",
      "message": "SUMO simulation job started in background worker."
    }
    ```

---

### 10.10 Start RL Training

1. **Endpoint Name:** Start RL Training *(Proposed API)*
2. **HTTP Method:** `POST`
3. **Endpoint URL:** `/api/experiments/{id}/train-rl`
4. **Description:** Starts an asynchronous background training job (`training_worker.py`) for the Reinforcement Learning controller (`FR-09`, `WP-04`, `UC-03`, `NFR-09`) and persists model metadata in the `RL Models` table (`SRS Table 14`).
5. **Authentication Requirements:** Bearer Token (`Registered User` or `Researcher`).
6. **Request Headers:**
   - `Authorization: Bearer <access_token>`
   - `Content-Type: application/json`
7. **Path Parameters:**
   - `id` (`integer`, required): Unique identifier of the RL experiment (`Experiments.id`).
8. **Query Parameters:** None.
9. **Request Body:**
   - `algorithm` (`string`, optional): Default `"tabular_q_learning"` (`SRS Section 6.4.1`).
   - `training_parameters` (`object`, required): Training configuration (`episodes`, `learning_rate`, `discount_factor`, `epsilon`, reward weights `alpha` and `beta`; see `SRS Section 6.4.4`, `OI-06`, `OI-07`).
10. **Successful Response (`202 Accepted`):** Returns `experiment_id`, `rl_model_id`, and status `"TRAINING"`.
11. **Error Responses:**
    - `404 Not Found`: Experiment ID does not exist.
    - `422 Unprocessable Entity`: Invalid training parameters.
12. **Example Request:**
    ```http
    POST /api/experiments/11/train-rl HTTP/1.1
    Host: localhost:8000
    Authorization: Bearer <access_token>
    Content-Type: application/json

    {
      "algorithm": "tabular_q_learning",
      "training_parameters": {
        "episodes": 50,
        "learning_rate": 0.1,
        "discount_factor": 0.95,
        "epsilon_start": 1.0,
        "epsilon_min": 0.05,
        "alpha_queue_weight": 0.5,
        "beta_wait_weight": 0.5
      }
    }
    ```
13. **Example Response (`202 Accepted`):**
    ```json
    {
      "experiment_id": 11,
      "rl_model_id": 3,
      "algorithm": "tabular_q_learning",
      "model_path": "ml-engine/artifacts/rl_policies/exp_11_q_table.pkl",
      "status": "TRAINING"
    }
    ```

---

### 10.11 Start GA Optimization

1. **Endpoint Name:** Start GA Optimization *(Proposed API)*
2. **HTTP Method:** `POST`
3. **Endpoint URL:** `/api/experiments/{id}/optimize-ga`
4. **Description:** Starts an asynchronous Genetic Algorithm optimization job (`training_worker.py`) to evolve candidate green-duration timing plans (`FR-10`, `WP-05`, `UC-04`, `NFR-09`) and records optimization details in the `GA Runs` table (`SRS Table 14`).
5. **Authentication Requirements:** Bearer Token (`Registered User` or `Researcher`).
6. **Request Headers:**
   - `Authorization: Bearer <access_token>`
   - `Content-Type: application/json`
7. **Path Parameters:**
   - `id` (`integer`, required): Unique identifier of the GA experiment (`Experiments.id`).
8. **Query Parameters:** None.
9. **Request Body (`SRS Table 14` & `WP-05`):**
   - `population_size` (`integer`, required): Number of candidate chromosomes per generation (`SRS Table 14`).
   - `generations` (`integer`, required): Maximum number of evolutionary generations (`SRS Table 14`).
   - `mutation_rate` (`number`, required): Probability of chromosome gene mutation (`SRS Table 14`).
   - `crossover_rate` (`number`, optional): Crossover probability (`OI-08`).
   - `alpha_wait_weight` (`number`, optional): Weight $\alpha$ on average waiting time $\bar{W}$ in $F = -(\alpha \bar{W} + \beta \bar{Q})$ (`SRS Section 6.5.4`, `OI-06`).
   - `beta_queue_weight` (`number`, optional): Weight $\beta$ on average queue length $\bar{Q}$ (`SRS Section 6.5.4`, `OI-06`).
10. **Successful Response (`202 Accepted`):** Returns `experiment_id`, `ga_run_id`, and status `"OPTIMIZING"`.
11. **Error Responses:**
    - `404 Not Found`: Experiment ID does not exist.
    - `422 Unprocessable Entity`: Invalid population size, generation limit, or mutation rate.
12. **Example Request:**
    ```http
    POST /api/experiments/12/optimize-ga HTTP/1.1
    Host: localhost:8000
    Authorization: Bearer <access_token>
    Content-Type: application/json

    {
      "population_size": 20,
      "generations": 15,
      "mutation_rate": 0.1,
      "crossover_rate": 0.8,
      "alpha_wait_weight": 0.6,
      "beta_queue_weight": 0.4
    }
    ```
13. **Example Response (`202 Accepted`):**
    ```json
    {
      "experiment_id": 12,
      "ga_run_id": 2,
      "population_size": 20,
      "generations": 15,
      "mutation_rate": 0.1,
      "status": "OPTIMIZING"
    }
    ```

---

### 10.12 Retrieve Experiment Metrics

1. **Endpoint Name:** Retrieve Experiment Metrics *(Proposed API)*
2. **HTTP Method:** `GET`
3. **Endpoint URL:** `/api/experiments/{id}/metrics`
4. **Description:** Retrieves the experiment configuration, current execution status, controller-specific artifacts (e.g., best GA timing plan or saved RL policy path), and measured traffic performance metrics from `Simulation Metrics` (`FR-11`, `FR-13`, `FR-15`, `SRS Table 14`, `SRS Table 17`).
5. **Authentication Requirements:** Bearer Token (`Registered User` or `Researcher`).
6. **Request Headers:** `Authorization: Bearer <access_token>`
7. **Path Parameters:**
   - `id` (`integer`, required): Unique identifier of the experiment (`Experiments.id`).
8. **Query Parameters:** None.
9. **Request Body:** None.
10. **Successful Response (`200 OK`):** Returns the `Experiments` metadata and associated `Simulation Metrics` (`avg_waiting_time`, `avg_queue_length`, `throughput`, `total_delay`, plus `max_waiting_time` and `completion_rate` from `SRS Table 17`).
11. **Error Responses:**
    - `404 Not Found`: Experiment ID does not exist.
12. **Example Request:**
    ```http
    GET /api/experiments/12/metrics HTTP/1.1
    Host: localhost:8000
    Authorization: Bearer <access_token>
    ```
13. **Example Response (`200 OK`):**
    ```json
    {
      "experiment": {
        "id": 12,
        "user_id": 1,
        "intersection_id": 1,
        "controller_type": "ga",
        "scenario": "medium",
        "seed": 42,
        "status": "COMPLETED"
      },
      "ga_details": {
        "population_size": 20,
        "generations": 15,
        "mutation_rate": 0.1,
        "best_plan": {
          "phase_1_green": 25,
          "phase_2_green": 35,
          "phase_3_green": 20,
          "phase_4_green": 30
        }
      },
      "metrics": {
        "id": 9,
        "experiment_id": 12,
        "avg_waiting_time": 21.3,
        "avg_queue_length": 7.4,
        "throughput": 398,
        "total_delay": 8477.4,
        "max_waiting_time": 64.0,
        "completion_rate": 0.94
      }
    }
    ```

---

### 10.13 Compare Selected Experiments

1. **Endpoint Name:** Compare Selected Experiments *(Proposed API)*
2. **HTTP Method:** `GET`
3. **Endpoint URL:** `/api/experiments/compare`
4. **Description:** Compares the performance metrics of selected experiments (e.g., Fixed-Time vs. RL vs. GA) after verifying that their configurations (intersection and scenario) are comparable (`FR-12`, `WP-06`, `UC-05`, `AT-07`).
5. **Authentication Requirements:** Bearer Token (`Registered User` or `Researcher`).
6. **Request Headers:** `Authorization: Bearer <access_token>`
7. **Path Parameters:** None.
8. **Query Parameters:**
   - `ids` (`string`, required): Comma-separated list of experiment IDs to compare (e.g., `?ids=10,11,12`).
9. **Request Body:** None.
10. **Successful Response (`200 OK`):** Returns comparability status and side-by-side metrics for each selected experiment.
11. **Error Responses:**
    - `400 Bad Request`: Selected experiments have incompatible scenarios/intersections (`UC-05 Step 2`, `OI-12`) or are not yet `COMPLETED`.
    - `404 Not Found`: One or more experiment IDs do not exist.
12. **Example Request:**
    ```http
    GET /api/experiments/compare?ids=10,11,12 HTTP/1.1
    Host: localhost:8000
    Authorization: Bearer <access_token>
    ```
13. **Example Response (`200 OK`):**
    ```json
    {
      "comparable": true,
      "intersection_id": 1,
      "scenario": "medium",
      "experiments": [
        {
          "experiment_id": 10,
          "controller_type": "fixed_time",
          "seed": 42,
          "avg_waiting_time": 34.8,
          "avg_queue_length": 12.1,
          "throughput": 350,
          "total_delay": 12180.0
        },
        {
          "experiment_id": 11,
          "controller_type": "rl",
          "seed": 42,
          "avg_waiting_time": 18.4,
          "avg_queue_length": 6.2,
          "throughput": 412,
          "total_delay": 7580.8
        },
        {
          "experiment_id": 12,
          "controller_type": "ga",
          "seed": 42,
          "avg_waiting_time": 21.3,
          "avg_queue_length": 7.4,
          "throughput": 398,
          "total_delay": 8477.4
        }
      ]
    }
    ```

---

### 10.14 Download Experiment Report

1. **Endpoint Name:** Download a Report *(Proposed API)*
2. **HTTP Method:** `GET`
3. **Endpoint URL:** `/api/reports/{id}`
4. **Description:** Exports experiment evaluation summaries and controller comparison results in **CSV** or **PDF** format (`FR-14`, `WP-06`, `UC-05`, `AT-09`).
5. **Authentication Requirements:** Bearer Token (`Registered User` or `Researcher`).
6. **Request Headers:** `Authorization: Bearer <access_token>`
7. **Path Parameters:**
   - `id` (`integer`, required): Experiment or comparison report identifier.
8. **Query Parameters:**
   - `format` (`string`, optional): Report file format, either `"csv"` or `"pdf"` (default `"pdf"`; `FR-14`, `OI-13`).
   - `compare_ids` (`string`, optional): Additional experiment IDs to include when exporting a multi-controller comparison report.
9. **Request Body:** None.
10. **Successful Response (`200 OK`):** Binary file stream (`application/pdf` or `text/csv`) with `Content-Disposition: attachment; filename="itsos_report_12.pdf"`.
11. **Error Responses:**
    - `404 Not Found`: Experiment/report ID does not exist.
    - `400 Bad Request`: Unsupported export format requested.
12. **Example Request:**
    ```http
    GET /api/reports/12?format=csv&compare_ids=10,11,12 HTTP/1.1
    Host: localhost:8000
    Authorization: Bearer <access_token>
    ```
13. **Example Response (`200 OK`, `text/csv`):**
    ```csv
    experiment_id,controller_type,scenario,seed,avg_waiting_time,avg_queue_length,throughput,total_delay
    10,fixed_time,medium,42,34.8,12.1,350,12180.0
    11,rl,medium,42,18.4,6.2,412,7580.8
    12,ga,medium,42,21.3,7.4,398,8477.4
    ```

---

## 11. API Security Considerations

1. **Password Storage (`NFR-04`):** `POST /api/auth/register` hashes passwords using `bcrypt`/`Argon2` in `backend/app/core/security.py` before saving to `Users.password_hash`.
2. **Endpoint Authorization (`NFR-04`):** Protected endpoints require a valid Bearer token inspected by `backend/app/dependencies.py`.
3. **File Upload Hardening (`VPR-01`, `VPR-02`):** `POST /api/videos` validates MIME type, file extension (`.mp4`), maximum byte size (`OI-05`), and video header integrity before saving to `datasets/raw/`.
4. **Input & Parameter Sanitization:** All path parameters, query parameters, and JSON bodies are strictly typed via Pydantic (`backend/app/schemas/`), preventing SQL injection and command injection when invoking SUMO or FFmpeg subprocesses.
5. **No Live Signal Actuation (`NFR-10`):** No API endpoint connects to or controls physical road-side traffic signal hardware.
