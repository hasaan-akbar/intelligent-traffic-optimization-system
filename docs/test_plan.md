# Software Test Plan (STP)
## Intelligent Traffic Signal Optimization System (ITSOS)

---

## Document Control

| Field | Details |
| :--- | :--- |
| **Project Title** | Intelligent Traffic Signal Optimization System (ITSOS) |
| **Document Title** | Software Test Plan (STP) |
| **Document Version** | 1.0 |
| **Test Execution Status** | **Planned Test Suite (No Fabricated Results)** — Repository structural verification (`TV-STRUCT-01`) has been **Executed and Passed** (`62` directories and `173` placeholder files verified). All unit, integration, API, simulation, ML, and acceptance tests (`AT-01` to `AT-10`, `TC-*`) are **Planned** and awaiting Phase 2–6 code implementation. |
| **Authors** | Hasaan Akbar (`SP24-BSE-061`), Mansoor Ali Khan (`SP24-BSE-059`) |
| **Supervisor** | Mrs. Naima Javed |
| **Institution** | Department of Computer Science, COMSATS University, Islamabad |
| **Authoritative References** | [SRS.md Section 6.7 & Section 9](SRS.md#9-acceptance-criteria-and-success-metrics), [SDD.md Section 11](SDD.md) |

### Related Documentation

- [Software Requirements Specification (SRS)](SRS.md)
- [Software Design Document (SDD)](SDD.md)
- [System Architecture Document](architecture.md)
- [API Specification](api_specification.md)
- [Use Case Specification](use_cases.md)
- [Project Root README](../README.md)

---

## Table of Contents

1. [Introduction](#1-introduction)
2. [Testing Objectives](#2-testing-objectives)
3. [Testing Scope](#3-testing-scope)
4. [Features to be Tested](#4-features-to-be-tested)
5. [Features Not to be Tested](#5-features-not-to-be-tested)
6. [Testing Strategy and Test Levels Diagram](#6-testing-strategy-and-test-levels-diagram)
7. [Unit Testing](#7-unit-testing)
8. [Integration Testing](#8-integration-testing)
9. [System Testing](#9-system-testing)
10. [Functional Testing](#10-functional-testing)
11. [Non-Functional Testing](#11-non-functional-testing)
12. [Machine Learning and Optimization Model Testing](#12-machine-learning-and-optimization-model-testing)
13. [Simulation Testing](#13-simulation-testing)
14. [API Testing](#14-api-testing)
15. [Performance Testing](#15-performance-testing)
16. [Test Environment](#16-test-environment)
17. [Test Tools](#17-test-tools)
18. [Test Data](#18-test-data)
19. [Entry Criteria](#19-entry-criteria)
20. [Exit Criteria](#20-exit-criteria)
21. [Test Cases Catalogue (Planned vs. Executed)](#21-test-cases-catalogue-planned-vs-executed)
22. [Expected Results and Baseline vs. Intelligent Comparison Protocol](#22-expected-results-and-baseline-vs-intelligent-comparison-protocol)
23. [Defect Management](#23-defect-management)
24. [Risk Assessment and Testing Mitigations](#24-risk-assessment-and-testing-mitigations)

---

## 1. Introduction

This **Software Test Plan (STP)** defines the verification, validation, and experimental evaluation framework for the **Intelligent Traffic Signal Optimization System (ITSOS)**. It aligns directly with the functional requirements (`FR-01` to `FR-16`), video processing requirements (`VPR-01` to `VPR-07`), intersection simulation requirements (`ISR-01` to `ISR-04`), web page requirements (`WP-01` to `WP-06`), non-functional requirements (`NFR-01` to `NFR-10`), acceptance tests (`AT-01` to `AT-10`), and testing strategy specified in the approved [SRS](SRS.md) and [SDD](SDD.md).

> **Strict Integrity Statement:** Because the project is currently at the completed directory-and-file structure stage (`Phase 1`), **no functional, ML, or simulation test results have been fabricated**. Section 21 explicitly separates the **Executed Structural Verification (`TV-STRUCT-01`)** from the **Planned Test Cases (`AT-01` to `AT-10` and `TC-*`)**.

---

## 2. Testing Objectives

1. **Verify Requirement Compliance:** Confirm that every mandatory requirement (`FR-01` to `FR-16`, `VPR-01` to `VPR-07`, `ISR-01` to `ISR-04`, `WP-01` to `WP-06`, `NFR-01` to `NFR-10`) is satisfied and traceable to one or more verifiable test cases.
2. **Enforce Signal Safety Invariants (`ISR-04`, `AT-08`):** Verify that no controller (Fixed-Time, Q-Learning RL, or GA) ever assigns simultaneous green lights to conflicting traffic movements or bypasses mandatory yellow/clearance intervals.
3. **Validate Computer Vision Video Analysis (`SRS Section 6.7.2`, `AT-03`):** Evaluate vehicle detection and counting accuracy using Precision, Recall, F1-score, Vehicle-Count Error, and frame processing time against annotated or manually counted validation clips.
4. **Benchmark Intelligent Controllers Against Baseline (`SRS Section 6.6`, `6.7.1`, `AT-07`):** Conduct controlled, multi-seed experimental comparisons between the **Fixed-Time Baseline Controller**, **Tabular Q-Learning RL Controller**, and **Genetic Algorithm (GA) Controller** under identical SUMO traffic-demand scenarios.
5. **Guarantee Experimental Reproducibility (`NFR-05`, `NFR-06`, `AT-10`):** Verify that re-running an experiment with the stored configuration and random seed produces reproducible simulation results.
6. **Verify Fault Handling and Non-Blocking Execution (`NFR-03`, `NFR-09`, `AT-02`):** Confirm that corrupt/unsupported files and failed jobs return clear error messages without crashing the server or blocking HTTP threads.

---

## 3. Testing Scope

The testing scope covers four repository test locations and all six architectural layers:

- **ML Engine Unit & Component Tests (`ml-engine/tests/`):** State encoding, action space constraints, reward calculation, Q-table updates, GA chromosome bounds, crossover/mutation operators, vehicle counting logic, and metric calculations.
- **Backend API & Service Tests (`backend/tests/`):** Pydantic schema validation, authentication/hashing (`security.py`), SQLAlchemy repository persistence, and the 14 REST API endpoints (`SRS Table 12`).
- **System Integration, End-to-End, and Performance Tests (`tests/integration/`, `tests/end_to_end/`, `tests/performance/`):** Full workflow integration across React UI, FastAPI, background workers, MySQL, SUMO/TraCI, and CSV/PDF report generation.
- **Formal Acceptance Tests (`AT-01` to `AT-10`):** The 10 acceptance criteria defined in [SRS Section 9.1 (Table 19)](SRS.md#91-proposed-acceptance-tests), supplemented by test cases closing Open Issue `OI-11`.

---

## 4. Features to be Tested

1. **User Authentication and Authorization (`FR-01`, `NFR-04`):** User registration, password hashing, login token issuance, and protected route enforcement.
2. **Dashboard Summaries (`FR-02`, `WP-01`):** Aggregation of processed videos, completed simulations, recent experiments, and best-performing controller identification.
3. **Traffic Video Upload, Validation, and CV Analysis (`FR-03` to `FR-06`, `VPR-01` to `VPR-07`, `WP-02`):** MP4 validation, rejection of invalid/corrupt files, frame extraction, vehicle detection, vehicle counting, density estimation, and annotated frame visualization.
4. **SUMO Four-Way Intersection Simulation (`FR-07`, `FR-08`, `FR-13`, `ISR-01` to `ISR-04`, `WP-03`):** Network loading (`four_way_intersection`), traffic demand scenarios (`low`, `medium`, `high`, `rush_hour`), TraCI state reading, phase safety enforcement, and Fixed-Time baseline execution.
5. **Reinforcement Learning Training and Evaluation (`FR-09`, `WP-04`):** Tabular Q-learning training loop, state discretization, reward calculation $r_t = -(\alpha Q_t + \beta W_t)$, policy serialization (`rl_policies/`), and policy evaluation.
6. **Genetic Algorithm Timing Optimization (`FR-10`, `WP-05`):** Population generation, timing constraint enforcement, SUMO fitness evaluation $F = -(\alpha \bar{W} + \beta \bar{Q})$, selection/crossover/mutation, and saving `ga_best_plans/`.
7. **Experiment Persistence, Comparison, and Reporting (`FR-11`, `FR-12`, `FR-14`, `FR-15`, `WP-06`):** MySQL storage of configurations and seeds, comparability verification, side-by-side table/chart comparison, and CSV/PDF export.
8. **System Administration (`FR-16`):** Managing user accounts and sample datasets.

---

## 5. Features Not to be Tested

Per [SRS Section 11.1](SRS.md#111-excluded-features):

1. Direct electrical or network integration with physical road-side traffic signal controllers.
2. Live public-road traffic deployment or real-world safety certification.
3. Emergency-service vehicle preemption hardware.
4. Internal implementation correctness of third-party binaries (SUMO core C++ engine, MySQL server engine, FFmpeg binary, or Chrome/Edge browser rendering engine) beyond their integration interfaces.

---

## 6. Testing Strategy and Test Levels Diagram

### Diagram 1: Multi-Level Testing & Evaluation Strategy

The diagram below illustrates the progression from Unit Testing in `ml-engine/tests/` and `backend/tests/` through Integration, Simulation/ML Benchmarking, and End-to-End Acceptance Testing (`AT-01` to `AT-10`).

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
    subgraph L1["Level 1: Unit Tests"]
        direction TB
        U1["<b>ML Engine Unit Tests</b><br/>(ml-engine/tests/)<br/>State, Reward, GA Bounds, Metrics"]
        U2["<b>Backend Unit Tests</b><br/>(backend/tests/)<br/>Schemas, Auth Hashing, Services"]
    end

    subgraph L2["Level 2: Integration Tests"]
        direction TB
        I1["<b>API + MySQL + Worker</b><br/>(tests/integration/)<br/>14 REST Endpoints & DB Persistence"]
        I2["<b>Controller + TraCI + SUMO</b><br/>(tests/integration/)<br/>Phase Safety (ISR-04) & Step Loop"]
    end

    subgraph L3["Level 3: ML & Simulation Evaluation"]
        direction TB
        M1["<b>CV Detection Validation</b><br/>Precision, Recall, F1 &<br/>Vehicle-Count Error"]
        M2["<b>Controller Benchmark</b><br/>Fixed-Time vs. RL vs. GA<br/>(Waiting Time, Queue, Throughput)"]
    end

    subgraph L4["Level 4: System & Acceptance Tests"]
        direction TB
        A1["<b>End-to-End UI + API</b><br/>(tests/end_to_end/)<br/>WP-01..WP-06 Workflows"]
        A2["<b>SRS Acceptance Suite</b><br/>(AT-01 to AT-10)<br/>Reproducibility & Report Export"]
    end

    U1 --> I2
    U2 --> I1
    I1 --> A1
    I2 --> M2
    U1 --> M1
    M1 --> A2
    M2 --> A2
    A1 --> A2
```

**Explanation of Testing Strategy (Diagram 1):**
- **Level 1 (Unit Testing):** Verifies pure functions and classes in isolation (deterministic math, constraint validators, schema validators) without launching SUMO or MySQL.
- **Level 2 (Integration Testing):** Verifies component boundaries—FastAPI routers with MySQL repositories and background workers, and Python controllers with SUMO via TraCI.
- **Level 3 (ML & Simulation Evaluation):** Evaluates empirical quality metrics (CV detection metrics and multi-scenario traffic signal control benchmarks).
- **Level 4 (System & Acceptance Testing):** Executes full user journeys (`UC-01` to `UC-05`) and verifies `AT-01` through `AT-10`.

---

## 7. Unit Testing

Unit tests reside in `ml-engine/tests/` and `backend/tests/` and are executed via `pytest` (`SDD Section 10`, `11`):

1. **RL State Encoding & Reward (`ml-engine/src/traffic_ml/reinforcement_learning/`):**
   - Verify `state_encoder.py` maps boundary queue lengths ($0$, medium, saturated) to deterministic discrete state tuples.
   - Verify `reward_function.py` accurately computes $r_t = -(\alpha Q_t + \beta W_t)$ for known inputs $(\alpha, \beta, Q_t, W_t)$.
   - Verify `action_space.py` masks out phase-switch actions when elapsed phase time $< t_{\min}$ and forces a switch when elapsed time $\ge t_{\max}$.
2. **GA Constraints & Operators (`ml-engine/src/traffic_ml/genetic_algorithm/`):**
   - Verify `constraints.py` rejects or repairs chromosomes $[g_1, g_2, g_3, g_4]$ that violate minimum/maximum green bounds or total cycle limits.
   - Verify `fitness_function.py` computes $F = -(\alpha \bar{W} + \beta \bar{Q})$ accurately.
   - Verify `crossover.py` and `mutation.py` preserve chromosome length and valid gene types.
3. **Evaluation Metrics (`ml-engine/src/traffic_ml/evaluation/metrics.py`):**
   - Verify mathematical calculation of `avg_waiting_time`, `avg_queue_length`, `total_delay`, `throughput`, `max_waiting_time`, and `completion_rate` on synthetic trajectory logs.
4. **Backend Validation & Security (`backend/tests/`):**
   - Verify `security.py` password hashing and verification (`NFR-04`).
   - Verify Pydantic schemas (`backend/app/schemas/`) reject malformed requests (`422`).

---

## 8. Integration Testing

Integration tests reside in `tests/integration/` and verify interactions between coupled subsystems:

1. **FastAPI + MySQL Repository Integration:** Verify that creating users, videos, intersections, experiments, RL models, GA runs, and simulation metrics persists foreign-key relationships accurately across all 8 tables (`SRS Table 14`, `NFR-05`).
2. **API + Background Worker Integration:** Verify that `POST /api/videos/{id}/analyze`, `POST /api/experiments/{id}/run`, `POST /api/experiments/{id}/train-rl`, and `POST /api/experiments/{id}/optimize-ga` return `202 Accepted` immediately while updating database job status from `PENDING`/`RUNNING` to `COMPLETED` or `FAILED` (`NFR-09`).
3. **Python Controller + TraCI + SUMO Integration:** Verify that `FixedTimeController`, `RLController`, and `GAController` connect to SUMO over TraCI, step through `intersection.sumocfg`, read approach queues, apply signal phase transitions without conflicting green movements (`ISR-04`), and close the TraCI socket cleanly on exit.

---

## 9. System Testing

System tests reside in `tests/end_to_end/` and validate the complete integrated application across the React UI (`WP-01` to `WP-06`), FastAPI backend, MySQL database, local artifact storage, ML engine, and SUMO simulator:

- End-to-end execution of all core use cases (`UC-01` through `UC-05`) and supplementary use cases (`UC-06` through `UC-09`).
- Cross-browser verification on current desktop versions of **Google Chrome** and **Microsoft Edge** (`NFR-08`).

---

## 10. Functional Testing

Functional testing verifies each requirement group in [SRS Section 3](SRS.md#3-system-features-and-functional-requirements):

- **Authentication & Administration (`FR-01`, `FR-16`):** Registration, login, unauthorized access rejection, and admin user/sample management.
- **Dashboard (`FR-02`, `WP-01`):** Summary counters, recent experiment table, and best-controller card.
- **Video Processing (`FR-03` to `FR-06`, `VPR-01` to `VPR-07`, `WP-02`):** Valid MP4 upload (`AT-01`), corrupt/non-MP4 rejection (`AT-02`), progress display (`VPR-03`), frame inspection (`VPR-04`), lane/region vehicle counts (`VPR-05`), separate metadata storage (`VPR-06`), and standalone analysis without mandatory RL training (`VPR-07`).
- **Simulation & Controllers (`FR-07` to `FR-10`, `FR-13`, `ISR-01` to `ISR-04`, `WP-03` to `WP-05`):** Four-way intersection configuration, Fixed-Time baseline (`AT-04`), RL policy training (`AT-05`), and GA timing optimization (`AT-06`).
- **Comparison, History & Reporting (`FR-11`, `FR-12`, `FR-14`, `FR-15`, `WP-06`):** Multi-controller table/chart comparison (`AT-07`) and CSV/PDF export (`AT-09`).

---

## 11. Non-Functional Testing

| NFR ID | Category | Verification Method | Target Criteria |
| :--- | :--- | :--- | :--- |
| **NFR-01** | Usability | Execute all workflows (`UC-01` to `UC-05`) strictly through the React UI. | 100% of user operations completed via browser UI without editing source code. |
| **NFR-02** | Performance | Measure page load and API response time of `WP-01` (`Dashboard.jsx` & `GET /api/dashboard/summary`). | Normal dashboard pages load within $\le 3\text{ seconds}$ on the agreed test setup (`OI-09`). |
| **NFR-03** | Reliability | Inject corrupt video files and simulated SUMO/TraCI failures. | Clear error message displayed in UI; job marked `FAILED`; retry option functional. |
| **NFR-04** | Security | Inspect `Users.password_hash` in MySQL; call protected endpoints without Bearer token. | Passwords stored as cryptographic hashes; unauthenticated requests return `401 Unauthorized`. |
| **NFR-05** | Data Integrity | Query `Simulation Metrics`, `RL Models`, and `GA Runs` foreign keys in MySQL. | Every result record references a valid `experiment_id` and controller configuration. |
| **NFR-06** | Reproducibility | Re-run a completed experiment with the identical `scenario`, `controller_type`, and `seed` (`AT-10`). | Repeated run reproduces identical deterministic traffic metrics under the same software setup. |
| **NFR-07** | Maintainability | Architectural inspection of `frontend/`, `backend/`, `ml-engine/`, and `simulation/`. | Strict module boundaries preserved with no circular dependencies. |
| **NFR-08** | Compatibility | Execute UI test suite on desktop **Google Chrome** and **Microsoft Edge**. | All 6 pages (`WP-01` to `WP-06`) render and function properly in both browsers. |
| **NFR-09** | Scalability | Trigger a long RL training job and concurrently request `GET /api/dashboard/summary`. | Dashboard API responds immediately while training runs in `training_worker.py`. |
| **NFR-10** | Safety | Inspect network sockets and hardware interfaces across the codebase. | Zero external connections to live public-road traffic signal hardware. |

---

## 12. Machine Learning and Optimization Model Testing

In accordance with [SRS Section 6.7](SRS.md#67-performance-evaluation), evaluation metrics are divided into **Traffic Performance Metrics** (for evaluating Fixed-Time, RL, and GA signal controllers in SUMO) and **Video Detection Metrics** (for evaluating the computer vision module on annotated video clips).

### 12.1 Traffic Signal Control Performance Metrics (`SRS Section 6.7.1`, `Table 17`)

*Note: Classification metrics such as Accuracy/Precision/Recall do not apply to RL/GA signal controllers; instead, RL and GA controllers are evaluated using microscopic traffic flow metrics in SUMO:*

| Metric | Mathematical / Operational Definition | Preferred Direction | Applicable Controllers |
| :--- | :--- | :--- | :--- |
| **Average Waiting Time ($\bar{W}$)** | Mean cumulative time (seconds) vehicles spend halted or below threshold speed approaching the intersection. | **Lower** | Fixed-Time, RL, GA |
| **Average Queue Length ($\bar{Q}$)** | Mean number of queued (halted) vehicles across incoming approaches per simulation step. | **Lower** | Fixed-Time, RL, GA |
| **Total Delay ($D_{\text{total}}$)** | Aggregate time loss (seconds) accumulated by all vehicles relative to free-flow travel time. | **Lower** | Fixed-Time, RL, GA |
| **Vehicle Throughput ($T_{\text{put}}$)** | Total number of vehicles that successfully clear the intersection during the simulation period. | **Higher** | Fixed-Time, RL, GA |
| **Maximum Waiting Time ($W_{\max}$)** | Waiting time (seconds) experienced by the single most delayed vehicle (measures starvation prevention). | **Lower** | Fixed-Time, RL, GA |
| **Completion Rate ($R_{\text{comp}}$)** | Fraction of generated vehicles that complete their routes within the simulation observation period. | **Higher** | Fixed-Time, RL, GA |

### 12.2 Computer Vision Video Detection Metrics (`SRS Section 6.7.2`)

Where annotated ground truth (from AI City Challenge / BDD100K annotations or manual vehicle counts on a validation sample of 5–10 clips; `SRS Section 5.3`) is available, the video analysis module is evaluated using:

1. **Precision ($P$):** $P = \frac{TP}{TP + FP}$ (fraction of detected vehicle bounding boxes that are true vehicles).
2. **Recall ($R$):** $R = \frac{TP}{TP + FN}$ (fraction of actual vehicles in the frame that are detected).
3. **F1-Score ($F_1$):** $F_1 = \frac{2 \cdot P \cdot R}{P + R}$ (harmonic mean of Precision and Recall).
4. **Vehicle-Count Error (MAE / MAPE):** Absolute and percentage difference between estimated vehicle counts (`vehicle_counter.py`) and ground-truth manual/annotated counts per clip or approach.
5. **Processing Time:** Mean execution time (milliseconds per frame and seconds per video clip) to assess computational cost (`OI-10`).

---

## 13. Simulation Testing

Simulation testing (`SDD Section 11`) verifies the SUMO intersection model (`simulation/`) independently before and during controller attachment:

1. **Network Geometry & Connectivity Verification:** Load `intersection.net.xml` and verify that all four approaches (`north`, `south`, `east`, `west`) and lane turning connections (`intersection.con.xml`) are valid and free of deadlocks (`ISR-01`, `ISR-02`).
2. **Signal Program Safety Verification (`AT-08`, `ISR-04`):** Inspect `traffic_lights.add.xml` and runtime TraCI phase transitions to confirm that conflicting approaches never receive simultaneous green signals and that yellow/all-red clearance intervals are always respected.
3. **Demand Scenario Verification:** Execute `low_traffic.rou.xml`, `medium_traffic.rou.xml`, `high_traffic.rou.xml`, and `rush_hour.json` independently under the Fixed-Time controller to confirm monotonic increases in vehicle arrivals and queue demand.

---

## 14. API Testing

API testing (`backend/tests/`) uses `pytest` and FastAPI's `TestClient` / `httpx` to test all 14 REST endpoints (`SRS Table 12`):

- Verify HTTP status codes (`200`, `201`, `202`, `400`, `401`, `403`, `404`, `422`).
- Verify request/response JSON schemas match `backend/app/schemas/`.
- Verify multipart file upload handling on `POST /api/videos` with valid MP4s, non-MP4 files (`.txt`, `.avi`), and corrupted headers.
- Verify query parameter filtering on `GET /api/experiments/compare` and `GET /api/reports/{id}`.

---

## 15. Performance Testing

Performance tests (`tests/performance/`) evaluate:

1. **Dashboard Load Latency (`NFR-02`):** Measure end-to-end load time of `WP-01` (`Dashboard.jsx` + `GET /api/dashboard/summary`) to verify the $\le 3\text{ seconds}$ target (`OI-09`).
2. **Non-Blocking API Concurrency (`NFR-09`):** Measure API response latency of synchronous `GET` endpoints while `video_worker.py` or `training_worker.py` is actively running a CPU-bound job.
3. **Video Frame Throughput (`SRS Section 6.7.2`):** Record frames-per-second (FPS) processing rate of `video_analysis/` across 5–10 short MP4 clips.
4. **Simulation & Optimization Runtime (`SRS Table 20`):** Measure wall-clock time per SUMO simulation episode (RL) and per generation (GA) to select practical episode/generation bounds.

---

## 16. Test Environment

| Component | Required Configuration | Notes / Reference |
| :--- | :--- | :--- |
| **Operating System** | Windows 10/11 or Linux (Ubuntu 22.04+) | Local development & evaluation host. |
| **Web Browsers** | Desktop **Google Chrome** (latest) and **Microsoft Edge** (latest) | Mandatory per `NFR-08`. |
| **Python Runtime** | Python 3.10+ with virtual environment (`venv`) | Hosts `backend/` and `ml-engine/`. |
| **Node.js Runtime** | Node.js 18+ with `npm` / `Vite` | Hosts `frontend/`. |
| **Traffic Simulator** | Eclipse SUMO (`sumo`, `sumo-gui`) + `traci` Python package | `SUMO_HOME` environment variable configured (`SRS Section 2.4`). |
| **Database Server** | MySQL 8.x (`database/schema.sql`, `database/seed.sql`) | Stores relational entities (`SRS Table 14`). |
| **Multimedia Tools** | OpenCV (`opencv-python`) and FFmpeg | Required for `video_analysis/` (`SRS Table 11`). |

---

## 17. Test Tools

| Tool | Purpose |
| :--- | :--- |
| **`pytest` & `pytest-cov`** | Unit, integration, and functional testing for `ml-engine/` and `backend/` (`SDD Section 10`). |
| **FastAPI `TestClient` / `httpx`** | Automated REST API endpoint testing for the 14 endpoints in `SRS Table 12`. |
| **SUMO / TraCI CLI (`sumo`)** | Headless deterministic simulation execution and signal phase verification. |
| **Chrome / Edge DevTools** | UI inspection, network timing verification (`NFR-02`), and cross-browser testing (`NFR-08`). |
| **Jupyter Notebooks (`ml-engine/notebooks/`)** | Interactive validation of video exploration (`01`), vehicle count validation (`02`), RL experiments (`03`), and GA experiments (`04`). |

---

## 18. Test Data

1. **Traffic Video Test Data (`datasets/`):**
   - **Valid Sample Clips (`datasets/samples/`):** 5–10 short MP4 intersection clips sourced from AI City Challenge or BDD100K (subject to license verification; `SRS Section 5.3`).
   - **Ground-Truth Count Annotations:** Dataset annotations or manually verified vehicle counts on the validation sample (`SRS Section 5.3`).
   - **Negative Test Files:** A non-MP4 file (`.txt` / `.png`), a zero-byte/corrupt `.mp4` file, and an oversized file exceeding the configured limit (`AT-02`, `VPR-02`).
2. **SUMO Simulation Test Data (`simulation/`):**
   - **Intersection Network:** `simulation/networks/four_way_intersection/intersection.sumocfg`.
   - **Demand Scenarios:** `low_traffic.rou.xml`, `medium_traffic.rou.xml`, `high_traffic.rou.xml`, `balanced_traffic.json`, and `rush_hour.json`.
   - **Fixed Random Seeds:** Predefined integer seeds (e.g., `seed = 42, 100, 2026`) for multi-seed reproducibility testing (`AT-10`, `NFR-06`).

---

## 19. Entry Criteria

1. **Unit & Component Testing Entry Criteria:** Target Python module (`ml-engine/` or `backend/`) is implemented and imports cleanly in the virtual environment.
2. **Simulation & ML Testing Entry Criteria:** SUMO and TraCI are installed, `intersection.net.xml` and `traffic_lights.add.xml` load without warnings in SUMO, and route files (`low`, `medium`, `high`) generate valid vehicle flows.
3. **System & Acceptance Testing Entry Criteria:** MySQL schema (`database/schema.sql`) is initialized, FastAPI backend and background workers are running, and React frontend builds and connects to the API.

---

## 20. Exit Criteria

1. All 10 formal SRS Acceptance Tests (`AT-01` through `AT-10`) and supplementary functional/NFR test cases pass with zero critical or high-severity defects.
2. Zero signal safety violations (`ISR-04`, `AT-08`) occur across any Fixed-Time, RL, or GA simulation run.
3. All five Research Success Criteria ([SRS Section 9.2](SRS.md#92-research-success-criteria)) are met:
   - All three controllers execute within the same SUMO environment.
   - Performance is measured using the documented protocol.
   - RL produces valid actions and GA produces feasible timing schedules.
   - Experiments are reproducible using stored configurations and random seeds (`AT-10`).
   - Final comparison reports identify which controller performs best under each tested traffic scenario.

---

## 21. Test Cases Catalogue (Planned vs. Executed)

### 21.1 Executed Structural Verification Test (`Phase 1`)

| Test ID | Test Name | Description | Expected Result | Actual Result | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **TV-STRUCT-01** | Project Directory & File Structure Verification | Verify that all `62` directories and `173` placeholder files specified in the architecture tree exist with exact names, extensions, capitalization, and hierarchy. | `62` directories and `173` specified files exist with `0` missing directories and `0` missing files. | `62` directories and `173` specified files verified via automated script. | **EXECUTED — PASSED** |

### 21.2 Formal SRS Acceptance Tests (`AT-01` to `AT-10` — Planned)

*(Preserved from [SRS Section 9.1, Table 19](SRS.md#91-proposed-acceptance-tests))*

| Test ID | Test Name | Related Requirements | Test Procedure (Summary) | Expected Result (Pass Condition) | Execution Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **AT-01** | Supported Video Upload | `FR-03`, `VPR-01` | Upload a valid `.mp4` traffic video via `WP-02` (`POST /api/videos`). | The video is accepted (`201 Created`), stored on disk, and assigned a `PENDING` / `PROCESSING` status in `Videos`. | **PLANNED** *(Pending Implementation)* |
| **AT-02** | Invalid Video Upload | `FR-04`, `VPR-02` | Attempt to upload an unsupported format (e.g., `.txt`/`.exe`) or corrupt `.mp4` file via `WP-02`. | The file is rejected (`400 Bad Request`) with a clear error message displayed in the UI. | **PLANNED** *(Pending Implementation)* |
| **AT-03** | Video Analysis | `FR-05`, `FR-06`, `VPR-03` to `VPR-06` | Run video analysis (`POST /api/videos/{id}/analyze`) on a suitable sample intersection video and view `WP-02`. | Vehicle counts, estimated traffic density, annotated frames, and `COMPLETED` status are displayed. | **PLANNED** *(Pending Implementation)* |
| **AT-04** | Fixed-Time Simulation | `FR-08`, `FR-11` | Configure and run a Fixed-Time baseline experiment (`POST /api/experiments/{id}/run`) on `four_way_intersection`. | The SUMO simulation completes (`COMPLETED`) and baseline metrics (`avg_waiting_time`, `avg_queue_length`, `throughput`, `total_delay`) are stored in `Simulation Metrics`. | **PLANNED** *(Pending Implementation)* |
| **AT-05** | RL Training | `FR-09`, `WP-04` | Configure and execute an RL training job (`POST /api/experiments/{id}/train-rl`) for the Q-learning controller. | Training completes, the policy is saved in `ml-engine/artifacts/rl_policies/`, registered in `RL Models`, and can be loaded for evaluation in SUMO. | **PLANNED** *(Pending Implementation)* |
| **AT-06** | GA Optimization | `FR-10`, `WP-05` | Configure and execute a GA optimization job (`POST /api/experiments/{id}/optimize-ga`). | Optimization completes, and a valid green-duration timing plan (`best_plan`) and fitness history are saved in `GA Runs` and `ga_best_plans/`. | **PLANNED** *(Pending Implementation)* |
| **AT-07** | Controller Comparison | `FR-12`, `WP-06` | Select completed Fixed-Time, RL, and GA experiments for the same scenario on `WP-06` (`GET /api/experiments/compare`). | Results from all three controllers are displayed side-by-side in tables and Recharts visualizations with relevant metrics and configuration details. | **PLANNED** *(Pending Implementation)* |
| **AT-08** | Signal Safety Constraints | `ISR-04` | Execute Fixed-Time, RL, and GA controllers across defined scenarios while monitoring phase transitions (`BaseController.validate_phase_transition`). | Zero conflicting green movements occur at any simulation step, and mandatory yellow/clearance intervals are enforced on every transition. | **PLANNED** *(Pending Implementation)* |
| **AT-09** | Report Export | `FR-14`, `WP-06` | Export an experiment summary in CSV format and an evaluation report in PDF format (`GET /api/reports/{id}?format=csv|pdf`). | Both CSV and PDF files download cleanly and contain the exact recorded experiment metrics and configuration metadata. | **PLANNED** *(Pending Implementation)* |
| **AT-10** | Reproducibility | `NFR-05`, `NFR-06` | Re-execute a previously completed simulation experiment using its stored `scenario`, `controller_type`, and random `seed`. | The repeated run completes and produces identical traffic metrics under the same software setup. | **PLANNED** *(Pending Implementation)* |

### 21.3 Supplementary Planned Test Cases (`TC-*` — Closing Open Issue OI-11)

To address `OI-11` (*"FR-01, FR-02, FR-07, FR-13, FR-15, and FR-16 have no dedicated acceptance test... NFR-01 to NFR-04, NFR-07 to NFR-09 also have no acceptance test"*), the following supplementary test cases are defined:

| Test ID | Category | Target Requirement(s) | Test Description | Expected Result | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **TC-FUNC-01** | Functional / Auth | `FR-01`, `NFR-04` | Register a new user via `POST /api/auth/register` and inspect `Users.password_hash`. | User created (`201`); password stored as a cryptographic hash, never plaintext. | **PLANNED** |
| **TC-FUNC-02** | Functional / Auth | `FR-01`, `NFR-04` | Log in with valid credentials (`POST /api/auth/login`), then call a protected endpoint with and without the Bearer token. | Valid token returns `200 OK`; missing/invalid token returns `401 Unauthorized`. | **PLANNED** |
| **TC-FUNC-03** | Functional / UI | `FR-02`, `WP-01`, `NFR-02` | Open Dashboard (`WP-01`) after recording videos and simulations. | Displays recent experiments, total processed videos, completed simulations, best-performing controller, and loads within $\le 3\text{s}$. | **PLANNED** |
| **TC-FUNC-09** | Functional / History | `FR-15`, `NFR-05` | Open Experiment History (`Experiments.jsx`) and inspect previous runs. | Lists all user experiments with accurate status, scenario, seed, and linked metrics. | **PLANNED** |
| **TC-FUNC-10** | Functional / Admin | `FR-16` | Log in as `Administrator` to manage users and sample datasets; attempt the same as a non-admin user. | Administrator actions succeed; non-admin receives `403 Forbidden`. | **PLANNED** |
| **TC-SIM-01** | Simulation | `FR-07`, `ISR-01` to `ISR-03` | Configure a four-way intersection and switch between `low`, `medium`, `high`, and `rush_hour` scenarios (`POST /api/intersections`, `WP-03`). | Configuration is validated and saved; SUMO loads the corresponding route file accurately. | **PLANNED** |
| **TC-SIM-03** | Simulation / UI | `FR-13`, `WP-03` | Monitor an active simulation on `Simulation.jsx` (`WP-03`). | UI displays the current simulated signal phase (`TrafficLight.jsx`) and approach queues (`LaneQueue.jsx`). | **PLANNED** |
| **TC-ML-01** | ML / CV Validation | `FR-05`, `SRS Sec. 6.7.2` | Evaluate `vehicle_detector.py` and `vehicle_counter.py` on the validation sample with ground-truth counts. | Computes Precision, Recall, F1-score, Vehicle-Count Error, and frame processing latency (`02_vehicle_count_validation.ipynb`). | **PLANNED** |
| **TC-ML-02** | ML / RL Unit | `FR-09`, `SRS Sec. 6.4` | Unit-test `state_encoder.py`, `action_space.py`, `reward_function.py`, and `q_learning_agent.py`. | Discretized states, legal action masks, rewards $r_t = -(\alpha Q_t + \beta W_t)$, and Q-table updates match analytical values. | **PLANNED** |
| **TC-ML-03** | ML / GA Unit | `FR-10`, `SRS Sec. 6.5` | Unit-test `chromosome.py`, `constraints.py`, `fitness_function.py`, `crossover.py`, and `mutation.py`. | Out-of-bound green times are repaired/rejected; fitness $F = -(\alpha \bar{W} + \beta \bar{Q})$ is computed accurately. | **PLANNED** |
| **TC-NFR-01** | Non-Functional | `NFR-01`, `NFR-03`, `NFR-08`, `NFR-09`, `NFR-10` | Verify UI-only operation on Chrome & Edge, worker non-blocking behavior, job retry on failure, and absence of live traffic interfaces. | All non-functional quality gates in Section 11 pass. | **PLANNED** |

---

## 22. Expected Results and Baseline vs. Intelligent Comparison Protocol

Per [SRS Section 6.6](SRS.md#66-controller-comparison-strategy) and [Section 9.2](SRS.md#92-research-success-criteria), no arbitrary percentage reduction in congestion is claimed prior to running experiments. Instead, the comparison testing between the **Fixed-Time Baseline Controller**, **Q-Learning RL Controller**, and **Genetic Algorithm (GA) Controller** follows a rigorous scientific protocol:

1. **Identical Scenario Matrix:** Each of the three controllers (`fixed_time`, `rl`, `ga`) must be evaluated on the exact same SUMO intersection (`four_way_intersection`) across each traffic-demand scenario (`low`, `medium`, `high`, and `rush_hour` if confirmed under `OI-02`).
2. **Paired Random Seeds:** For each scenario, all three controllers are evaluated across the same set of fixed random seeds (e.g., $S = \{s_1, s_2, \dots, s_k\}$) and identical simulation duration $T$ (`SRS Section 6.3`).
3. **Comparative Evaluation Table Structure (To Be Populated During Phase 5–6 Execution):**

| Traffic Scenario | Controller Strategy | Random Seed(s) | Avg Waiting Time $\bar{W}$ (s) | Avg Queue Length $\bar{Q}$ (veh) | Total Delay $D_{\text{total}}$ (s) | Throughput $T_{\text{put}}$ (veh) | Max Waiting Time $W_{\max}$ (s) | Completion Rate $R_{\text{comp}}$ (%) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Low Traffic** | Fixed-Time (Baseline) | *Pending Run* | *TBD* | *TBD* | *TBD* | *TBD* | *TBD* | *TBD* |
| **Low Traffic** | Tabular Q-Learning (RL) | *Pending Run* | *TBD* | *TBD* | *TBD* | *TBD* | *TBD* | *TBD* |
| **Low Traffic** | Genetic Algorithm (GA) | *Pending Run* | *TBD* | *TBD* | *TBD* | *TBD* | *TBD* | *TBD* |
| **Medium Traffic** | Fixed-Time (Baseline) | *Pending Run* | *TBD* | *TBD* | *TBD* | *TBD* | *TBD* | *TBD* |
| **Medium Traffic** | Tabular Q-Learning (RL) | *Pending Run* | *TBD* | *TBD* | *TBD* | *TBD* | *TBD* | *TBD* |
| **Medium Traffic** | Genetic Algorithm (GA) | *Pending Run* | *TBD* | *TBD* | *TBD* | *TBD* | *TBD* | *TBD* |
| **High Traffic** | Fixed-Time (Baseline) | *Pending Run* | *TBD* | *TBD* | *TBD* | *TBD* | *TBD* | *TBD* |
| **High Traffic** | Tabular Q-Learning (RL) | *Pending Run* | *TBD* | *TBD* | *TBD* | *TBD* | *TBD* | *TBD* |
| **High Traffic** | Genetic Algorithm (GA) | *Pending Run* | *TBD* | *TBD* | *TBD* | *TBD* | *TBD* | *TBD* |

---

## 23. Defect Management

During Phases 2–6 (`SRS Table 21`), defects discovered during unit, integration, simulation, or acceptance testing will be tracked using the following lifecycle and severity classification:

1. **Defect Lifecycle:** `NEW` $\rightarrow$ `ASSIGNED` $\rightarrow$ `IN_PROGRESS` $\rightarrow$ `FIXED` $\rightarrow$ `VERIFIED_CLOSED` (or `REOPENED` if regression testing fails).
2. **Severity Levels:**
   - **S1 — Critical (Blocker):** Signal safety constraint violation (`ISR-04` / conflicting green phases), unhandled server crash, or database corruption. Must be fixed immediately before any further testing.
   - **S2 — Major:** Core functional requirement (`FR-01` to `FR-16`) or acceptance test (`AT-01` to `AT-10`) failure, or inaccurate metric calculation.
   - **S3 — Moderate:** Non-critical UI layout defect, missing validation message on edge-case input, or performance target deviation (`NFR-02`).
   - **S4 — Minor / Cosmetic:** Formatting, chart label alignment, or documentation typo.

---

## 24. Risk Assessment and Testing Mitigations

Grounded in [SRS Section 10.4 (Table 20)](SRS.md#104-risks-and-mitigation):

| Risk | Impact on Testing | Testing & Engineering Mitigation |
| :--- | :--- | :--- |
| **Signal timing creates invalid or unsafe phase transitions.** | Critical safety failure (`AT-08`, `ISR-04`). | Unit-test `BaseController.validate_phase_transition` and `constraints.py` exhaustively before running SUMO integration tests. |
| **RL training or GA optimization takes excessive time.** | Delays execution of `AT-05`, `AT-06`, and `AT-07`. | Start with a single four-way intersection, compact state discretization, bounded GA population/generations, and cached fitness evaluations (`SRS Table 20`). |
| **Vehicle counting is inaccurate on certain video angles.** | Degrades CV validation metrics (`TC-ML-01`). | Inspect sample clips prior to dataset finalization; use suitable overhead intersection camera views and manual ground-truth counts on 5–10 short clips. |
| **Results vary across machines or runs.** | Threatens `AT-10` (`NFR-06` Reproducibility). | Enforce deterministic seeding in `random_seed.py` and SUMO (`--seed`), and record software versions and experiment configurations in MySQL. |
| **RL overfits to a single traffic demand level.** | Poor generalization in `AT-07`. | Evaluate trained RL policies across multiple demand levels (`low`, `medium`, `high`) and multiple unseen random seeds. |

