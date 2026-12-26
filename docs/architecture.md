# System Architecture Document
## Intelligent Traffic Signal Optimization System (ITSOS)

---

## Document Control

| Field | Details |
| :--- | :--- |
| **Project Title** | Intelligent Traffic Signal Optimization System (ITSOS) |
| **Document Title** | System Architecture Document |
| **Document Version** | 1.0 |
| **Document Status** | Proposed Architecture (Aligned with SRS v1.0 & SDD v1.0) |
| **Authors** | Hasaan Akbar (`SP24-BSE-061`), Mansoor Ali Khan (`SP24-BSE-059`) |
| **Supervisor** | Mrs. Naima Javed |
| **Institution** | Department of Computer Science, COMSATS University, Islamabad |
| **Implementation Status** | Repository directory & file skeleton created (`173` placeholder files across `62` directories); application, ML, simulation, and database logic are **Planned / Proposed**. |

### Related Documentation

- [Software Requirements Specification (SRS)](SRS.md)
- [Software Design Document (SDD)](SDD.md)
- [API Specification](api_specification.md)
- [Use Case Specification](use_cases.md)
- [Software Test Plan](test_plan.md)
- [Project Root README](../README.md)

---

## Table of Contents

1. [System Overview](#1-system-overview)
2. [Architectural Objectives](#2-architectural-objectives)
3. [Architectural Style](#3-architectural-style)
4. [System Context](#4-system-context)
5. [High-Level System Architecture](#5-high-level-system-architecture)
6. [Component Architecture and Module Responsibilities](#6-component-architecture-and-module-responsibilities)
7. [Data Flow Architecture](#7-data-flow-architecture)
8. [Machine Learning and Optimization Pipeline Architecture](#8-machine-learning-and-optimization-pipeline-architecture)
9. [Traffic Simulation Integration Architecture](#9-traffic-simulation-integration-architecture)
10. [Integration Between Components](#10-integration-between-components)
11. [Technology Stack and External Dependencies](#11-technology-stack-and-external-dependencies)
12. [Deployment Architecture](#12-deployment-architecture)
13. [Security Considerations](#13-security-considerations)
14. [Scalability, Reliability, and Maintainability Considerations](#14-scalability-reliability-and-maintainability-considerations)
15. [Architectural Decisions and Trade-Offs](#15-architectural-decisions-and-trade-offs)

---

## 1. System Overview

The **Intelligent Traffic Signal Optimization System (ITSOS)** is a web-based research, simulation, and machine learning platform designed to evaluate adaptive and evolutionary traffic signal control strategies at a simulated four-way urban road intersection.

Traditional fixed-time traffic controllers operate on static schedules that cannot adapt to fluctuating traffic volumes, resulting in avoidable waiting times and queue buildup. ITSOS addresses this problem by combining four core capabilities within a unified software architecture:

1. **Computer Vision Traffic Video Analysis:** Processes uploaded MP4 traffic videos or curated dataset clips (`datasets/`) using OpenCV, FFmpeg, and a pretrained object detector (such as Ultralytics YOLO) to extract frames, detect/track vehicles, count vehicles per approach, and estimate traffic density (`FR-03` to `FR-06`, `VPR-01` to `VPR-07`).
2. **Microscopic Traffic Simulation:** Models a configurable four-way intersection (`north`, `south`, `east`, `west` approaches) using **SUMO (Simulation of Urban MObility)** controlled at runtime via the **TraCI (Traffic Control Interface)** Python API (`FR-07`, `ISR-01` to `ISR-04`).
3. **Intelligent Signal Control and Optimization:** Implements and benchmarks three distinct signal controllers under identical simulation conditions (`FR-08` to `FR-10`):
   - **Fixed-Time Baseline Controller:** Executes predetermined green phase durations.
   - **Reinforcement Learning (RL) Controller:** Uses tabular Q-learning (with optional Deep Q-Network extension) to learn state-action policies that minimize queue length and waiting time.
   - **Genetic Algorithm (GA) Controller:** Evolves candidate green-duration chromosomes across generations using selection, crossover, mutation, and SUMO-based fitness evaluation.
4. **Web Management, Comparison, and Reporting:** Provides a React + Vite web application backed by a FastAPI server and MySQL database to manage experiments, monitor background simulation/training jobs, compare controller performance via Recharts visualizations, and export CSV/PDF reports (`FR-01`, `FR-02`, `FR-11` to `FR-16`).

---

## 2. Architectural Objectives

The architecture of ITSOS is governed by the following engineering and academic objectives derived from [SRS Section 1.3](SRS.md#13-project-objectives) and [SDD Section 1.3](SDD.md#4-design-goals):

1. **Strict Separation of Concerns (`NFR-07`):** Isolate the React user interface (`frontend/`), FastAPI orchestration layer (`backend/`), machine learning and computer vision engine (`ml-engine/`), SUMO simulation assets (`simulation/`), and relational schema (`database/`) into distinct, loosely coupled packages.
2. **Non-Blocking Asynchronous Execution (`NFR-09`):** Execute computationally intensive tasks—video frame processing, SUMO simulations, multi-episode RL training, and multi-generation GA optimization—within managed background workers (`backend/app/workers/`) rather than blocking HTTP request threads.
3. **Experimental Reproducibility (`NFR-05`, `NFR-06`):** Persist every experiment's exact configuration, controller version, traffic scenario, and random seed in MySQL (`Experiments` table) alongside file references to trained RL policies and GA timing plans.
4. **Signal Safety Enforcement (`ISR-04`, `NFR-10`):** Guarantee that all controllers (Fixed-Time, RL, and GA) enforce phase compatibility, minimum/maximum green bounds, and mandatory yellow/clearance intervals before applying phases in SUMO, while strictly isolating the system from live public-road hardware.
5. **Pluggable Controller Abstraction:** Provide a common abstract base controller (`ml-engine/src/traffic_ml/controllers/base_controller.py`) so that Fixed-Time, RL, and GA controllers interact with SUMO and the evaluation benchmark through an identical programmatic contract.

---

## 3. Architectural Style

ITSOS adopts a **Modular Layered Architecture** combined with an **Asynchronous Background Worker Pattern**:

- **Multi-Tier Layered Style:** Separates presentation (`frontend/`), application/API routing (`backend/app/api/`), domain services (`backend/app/services/`), data access repositories (`backend/app/repositories/`), and persistence (`MySQL` + local artifact storage).
- **Hexagonal / Strategy Pattern in the ML Engine:** The `ml-engine` package encapsulates domain algorithms (`video_analysis`, `reinforcement_learning`, `genetic_algorithm`, `evaluation`) behind a uniform `controllers` strategy interface (`base_controller.py`) that drives SUMO via TraCI.
- **Job-Oriented Asynchronous Processing:** Long-running operations follow an asynchronous command-and-poll pattern (`POST` returns an experiment/job ID; background workers execute the workload and update status in MySQL; `GET` endpoints retrieve progress and final metrics).

---

## 4. System Context

### Diagram 1: System Context Diagram

The System Context Diagram defines the boundary between the ITSOS platform, its three human actor classes, the external SUMO simulation runtime, and the underlying storage and reporting subsystems.

```mermaid
%%{init: {
  "flowchart": {
    "nodeSpacing": 65,
    "rankSpacing": 85,
    "curve": "linear",
    "htmlLabels": true
  },
  "theme": "neutral"
}}%%
flowchart LR
    subgraph Actors["Human Actors"]
        direction TB
        RegUser["<b>Registered User</b><br/>Video Upload, Simulation,<br/>Comparison & Reports"]
        Researcher["<b>Researcher</b><br/>RL Policy Training &<br/>GA Optimization"]
        Admin["<b>Administrator</b><br/>User & Sample Dataset<br/>Management"]
    end

    ITSOS["<b>ITSOS Platform</b><br/>React Web UI + FastAPI Backend +<br/>ML Engine & Background Workers"]

    subgraph ExternalSystems["External Runtime & Storage"]
        direction TB
        SUMO["<b>SUMO Simulator</b><br/>Microscopic Traffic Engine<br/>(Connected via TraCI)"]
        MySQL[("<b>MySQL Database</b><br/>Users, Videos, Experiments,<br/>Models & Metrics")]
        FileStore[("<b>Local Artifact Store</b><br/>Raw Videos, RL Policies,<br/>GA Plans & CSV/PDF Reports")]
    end

    RegUser <-->|"HTTPS / JSON &<br/>Multipart Upload"| ITSOS
    Researcher <-->|"HTTPS / JSON<br/>Training & GA Jobs"| ITSOS
    Admin <-->|"HTTPS / JSON<br/>Admin Controls"| ITSOS

    ITSOS <-->|"TraCI TCP Socket<br/>State & Signal Phases"| SUMO
    ITSOS <-->|"SQL Queries &<br/>Transactions"| MySQL
    ITSOS <-->|"File I/O<br/>Read / Write"| FileStore
```

**Explanation of Components and Flow (Diagram 1):**
- **Human Actors (`Left`):** Registered Users, Researchers, and Administrators access ITSOS exclusively through a desktop web browser (Chrome or Edge, `NFR-08`) without modifying source code (`NFR-01`).
- **ITSOS Platform (`Center`):** Acts as the central system boundary coordinating web interactions, REST API validation, asynchronous job scheduling, computer vision analysis, and intelligent controller execution.
- **External Runtime & Storage (`Right`):**
  - **SUMO Simulator:** Runs as an isolated OS process controlled via a local TraCI TCP connection.
  - **MySQL Database:** Stores relational metadata across 8 logical tables (`Table 14` of the SRS).
  - **Local Artifact Store:** Stores large binary files (`datasets/raw/`, `ml-engine/artifacts/rl_policies/`, `ml-engine/artifacts/ga_best_plans/`, and exported CSV/PDF reports) outside the relational database (`VPR-06`).

---

## 5. High-Level System Architecture

### Diagram 2: High-Level Layered Architecture Diagram

The High-Level Architecture Diagram illustrates the six logical layers of ITSOS (`Presentation`, `Application`, `Background Workers`, `Machine Learning & CV`, `Simulation`, and `Data & Storage`) and the directional dependencies between them.

```mermaid
%%{init: {
  "flowchart": {
    "nodeSpacing": 55,
    "rankSpacing": 75,
    "curve": "linear",
    "htmlLabels": true
  },
  "theme": "neutral"
}}%%
flowchart TB
    subgraph PresentationLayer["1. Presentation Layer (frontend/)"]
        direction LR
        ReactPages["React Pages & Layouts<br/>(Dashboard, Video, Sim, RL, GA, Reports)"]
        APIClient["REST API Services<br/>(apiClient, videoApi, simulationApi)"]
        RechartsUI["Visualizations<br/>(Recharts & Intersection View)"]
    end

    subgraph ApplicationLayer["2. Application Layer (backend/app/)"]
        direction LR
        FastAPIRouters["FastAPI v1 Routers<br/>(auth, videos, simulations, rl, ga, reports)"]
        DomainServices["Domain Services<br/>(video, simulation, rl, ga, report)"]
        Repositories["Data Repositories<br/>(user, video, experiment)"]
    end

    subgraph WorkerLayer["3. Asynchronous Worker Layer (backend/app/workers/)"]
        direction LR
        VideoWorker["Video Worker<br/>(video_worker.py)"]
        SimWorker["Simulation Worker<br/>(simulation_worker.py)"]
        TrainWorker["Training Worker<br/>(training_worker.py)"]
    end

    subgraph MLEngineLayer["4. Machine Learning & CV Layer (ml-engine/src/traffic_ml/)"]
        direction LR
        CVModule["Video Analysis<br/>(OpenCV, FFmpeg, Detector, Tracker)"]
        Controllers["Traffic Controllers<br/>(Fixed-Time, Q-Learning RL, GA Optimizer)"]
        EvalModule["Evaluation Engine<br/>(Metrics, Benchmark, Comparison, Reports)"]
    end

    subgraph SimulationLayer["5. Simulation Layer (simulation/)"]
        direction LR
        TraCIBridge["TraCI Interface"]
        SUMORuntime["SUMO Simulator<br/>(four_way_intersection & routes)"]
    end

    subgraph DataLayer["6. Persistence Layer (database/ & artifacts/)"]
        direction LR
        MySQLDB[("MySQL Relational DB<br/>(8 Core Tables)")]
        FileStorage[("Filesystem Artifacts<br/>(Videos, Policies, Plans, Reports)")]
    end

    ReactPages --> APIClient
    RechartsUI --> ReactPages
    APIClient -->|"REST JSON / Multipart"| FastAPIRouters
    FastAPIRouters --> DomainServices
    DomainServices --> Repositories
    Repositories --> MySQLDB

    DomainServices -->|"Dispatch Async Jobs"| VideoWorker
    DomainServices -->|"Dispatch Async Jobs"| SimWorker
    DomainServices -->|"Dispatch Async Jobs"| TrainWorker

    VideoWorker --> CVModule
    SimWorker --> Controllers
    TrainWorker --> Controllers
    SimWorker --> EvalModule
    TrainWorker --> EvalModule

    Controllers <-->|"State / Actions"| TraCIBridge
    TraCIBridge <--> SUMORuntime

    CVModule --> FileStorage
    Controllers --> FileStorage
    EvalModule --> FileStorage
    VideoWorker --> Repositories
    SimWorker --> Repositories
    TrainWorker --> Repositories
```

**Explanation of Layers and Relationships (Diagram 2):**
1. **Presentation Layer (`frontend/`):** Built with React, Vite, Tailwind CSS, and Recharts. Communicates exclusively with the FastAPI Application Layer through `frontend/src/services/apiClient.js`.
2. **Application Layer (`backend/app/`):** Exposes REST endpoints (`api/v1/`), validates payloads via Pydantic schemas (`schemas/`), enforces JWT/session security (`core/security.py`), orchestrates business logic (`services/`), and persists state via repositories (`repositories/`).
3. **Asynchronous Worker Layer (`backend/app/workers/`):** Decouples HTTP request handling from long-running jobs (`NFR-09`). `video_worker.py`, `simulation_worker.py`, and `training_worker.py` invoke the `ml-engine` modules and record results back through the repository layer.
4. **Machine Learning & CV Layer (`ml-engine/src/traffic_ml/`):** Pure Python package containing computer vision pipelines (`video_analysis/`), RL agent and state/reward definitions (`reinforcement_learning/`), GA evolutionary operators (`genetic_algorithm/`), controller strategies (`controllers/`), and metric/report calculators (`evaluation/`).
5. **Simulation Layer (`simulation/`):** Contains the SUMO four-way intersection network XML files (`networks/four_way_intersection/`), traffic demand route definitions (`routes/`), and scenario configurations (`scenarios/`).
6. **Persistence Layer (`database/` & `ml-engine/artifacts/`):** Combines MySQL for structured relational records and local directories for binary files (`VPR-06`).

---

## 6. Component Architecture and Module Responsibilities

### Diagram 3: Detailed Component Diagram

This diagram maps the logical software components directly to the repository packages across `frontend/`, `backend/`, `ml-engine/`, and `simulation/`.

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
    subgraph FrontendPkg["Frontend Package (frontend/src/)"]
        direction TB
        F_Pages["<b>pages/</b><br/>Dashboard, VideoAnalysis,<br/>Simulation, RLTraining,<br/>GAOptimization, Comparison, Reports"]
        F_Comp["<b>components/</b><br/>common, dashboard, video,<br/>simulation, results"]
        F_Hooks["<b>hooks/ & context/</b><br/>useAuth, useSimulation,<br/>useExperiments, AuthContext"]
        F_Svc["<b>services/</b><br/>apiClient, authApi, videoApi,<br/>simulationApi, experimentApi, reportApi"]
    end

    subgraph BackendPkg["Backend Package (backend/app/)"]
        direction TB
        B_API["<b>api/v1/</b><br/>auth, dashboard, videos,<br/>intersections, simulations,<br/>rl, genetic_algorithm,<br/>experiments, reports"]
        B_Svc["<b>services/</b><br/>auth_service, video_service,<br/>simulation_service, rl_service,<br/>ga_service, report_service"]
        B_Work["<b>workers/</b><br/>video_worker, simulation_worker,<br/>training_worker"]
        B_Repo["<b>repositories/ & models/</b><br/>user, video, intersection,<br/>experiment, simulation_metrics"]
    end

    subgraph MLEnginePkg["ML Engine Package (ml-engine/src/traffic_ml/)"]
        direction TB
        M_Video["<b>video_analysis/</b><br/>video_loader, frame_extractor,<br/>vehicle_detector, vehicle_tracker,<br/>vehicle_counter, density_estimator"]
        M_RL["<b>reinforcement_learning/</b><br/>state_encoder, action_space,<br/>reward_function, q_learning_agent,<br/>training, policy_manager"]
        M_GA["<b>genetic_algorithm/</b><br/>chromosome, population,<br/>fitness_function, selection,<br/>crossover, mutation, constraints, optimizer"]
        M_Ctrl["<b>controllers/</b><br/>base_controller, fixed_time_controller,<br/>rl_controller, ga_controller"]
        M_Eval["<b>evaluation/</b><br/>metrics, benchmark,<br/>comparison, report_generator"]
    end

    F_Pages --> F_Comp
    F_Pages --> F_Hooks
    F_Hooks --> F_Svc
    F_Svc -->|"HTTP / JSON"| B_API
    B_API --> B_Svc
    B_Svc --> B_Repo
    B_Svc --> B_Work

    B_Work --> M_Video
    B_Work --> M_RL
    B_Work --> M_GA
    B_Work --> M_Ctrl
    B_Work --> M_Eval
    M_RL --> M_Ctrl
    M_GA --> M_Ctrl
```

**Explanation of Components (Diagram 3):**
- **Frontend Package (`frontend/src/`):** Organizes UI into 11 top-level views (`pages/`), 5 modular component groups (`components/`), custom state hooks (`hooks/`), authentication context (`context/`), and 6 API service modules (`services/`).
- **Backend Package (`backend/app/`):** Separates HTTP transport (`api/v1/` and `schemas/`) from business orchestration (`services/`), background execution (`workers/`), and ORM persistence (`repositories/`, `models/`, `db/`).
- **ML Engine Package (`ml-engine/src/traffic_ml/`):** Houses five domain subpackages (`video_analysis`, `reinforcement_learning`, `genetic_algorithm`, `controllers`, `evaluation`) plus shared utilities (`utils/`) and CLI scripts (`ml-engine/scripts/`).

### Module Responsibility Reference Tables

#### Table 6.1: `ml-engine/` Module Responsibilities

| Subpackage / Directory | Files | Architectural Responsibility |
| :--- | :--- | :--- |
| `src/traffic_ml/` | `__init__.py`, `config.py` | Package initialization and centralized configuration for ML hyperparameters, file paths, and SUMO constants. |
| `src/traffic_ml/video_analysis/` | `video_loader.py`, `frame_extractor.py`, `vehicle_detector.py`, `vehicle_tracker.py`, `vehicle_counter.py`, `density_estimator.py`, `visualization.py` | Validates MP4 streams (`VPR-01`, `VPR-02`), samples frames via OpenCV/FFmpeg, executes vehicle detection and optional tracking, counts vehicles per approach/lane (`VPR-05`), estimates traffic density (`FR-05`), and renders bounding-box overlays (`FR-06`). |
| `src/traffic_ml/reinforcement_learning/` | `state_encoder.py`, `action_space.py`, `reward_function.py`, `q_learning_agent.py`, `training.py`, `evaluation.py`, `policy_manager.py` | Discretizes SUMO approach queues and phases into tabular states, enforces legal action spaces (`ISR-04`), computes $r_t = -(\alpha Q_t + \beta W_t)$, trains the Q-learning agent (`FR-09`), and serializes learned policies to `artifacts/rl_policies/`. |
| `src/traffic_ml/genetic_algorithm/` | `chromosome.py`, `population.py`, `fitness_function.py`, `selection.py`, `crossover.py`, `mutation.py`, `constraints.py`, `optimizer.py`, `evaluation.py` | Encodes phase green durations as chromosomes, validates cycle/green bounds (`constraints.py`), evaluates candidate plans in SUMO using $F = -(\alpha \bar{W} + \beta \bar{Q})$, executes evolutionary operators (`FR-10`), and saves optimal plans to `artifacts/ga_best_plans/`. |
| `src/traffic_ml/controllers/` | `base_controller.py`, `fixed_time_controller.py`, `rl_controller.py`, `ga_controller.py` | Defines the abstract traffic signal controller interface and concrete implementations for Fixed-Time (`FR-08`), RL (`FR-09`), and GA (`FR-10`) signal control. |
| `src/traffic_ml/evaluation/` | `metrics.py`, `benchmark.py`, `comparison.py`, `report_generator.py` | Computes waiting time, queue length, total delay, throughput, max waiting time, and completion rate (`SRS Table 17`); compares controllers across scenarios (`FR-12`); generates CSV and PDF reports (`FR-14`). |
| `src/traffic_ml/utils/` | `logging_config.py`, `random_seed.py`, `file_utils.py` | Configures structured logging, deterministic random seed fixing (`NFR-06`), and safe artifact file I/O. |
| `scripts/` | `analyze_video.py`, `train_rl.py`, `optimize_ga.py`, `evaluate_controller.py`, `compare_controllers.py` | Standalone CLI entry points for running ML/CV workflows and experiments outside the web interface. |
| `notebooks/` | `01_video_exploration.ipynb`, `02_vehicle_count_validation.ipynb`, `03_rl_experiments.ipynb`, `04_ga_experiments.ipynb` | Interactive Jupyter notebooks for exploratory data analysis, detector validation, and hyperparameter tuning. |

#### Table 6.2: `backend/` Module Responsibilities

| Subpackage / Directory | Files | Architectural Responsibility |
| :--- | :--- | :--- |
| `app/` | `main.py`, `dependencies.py` | FastAPI application factory, CORS middleware configuration, router mounting, and dependency injection providers (DB session, current authenticated user). |
| `app/api/v1/` | `auth.py`, `dashboard.py`, `videos.py`, `intersections.py`, `simulations.py`, `rl.py`, `genetic_algorithm.py`, `experiments.py`, `reports.py` | Versioned REST API route handlers corresponding to the 14 endpoints specified in `SRS Table 12`. |
| `app/schemas/` | `auth.py`, `video.py`, `intersection.py`, `experiment.py`, `metrics.py` | Pydantic request validation models and response Data Transfer Objects (DTOs). |
| `app/models/` | `user.py`, `video.py`, `intersection.py`, `experiment.py`, `simulation_metrics.py` | SQLAlchemy ORM entity models mapping to the relational database tables in `SRS Table 14`. |
| `app/services/` | `auth_service.py`, `video_service.py`, `simulation_service.py`, `rl_service.py`, `ga_service.py`, `report_service.py` | Business logic layer coordinating validation, repository calls, and background job dispatch. |
| `app/repositories/` | `user_repository.py`, `video_repository.py`, `experiment_repository.py` | Encapsulates CRUD queries and transactional persistence against MySQL. |
| `app/db/` | `session.py`, `base.py`, `migrations/` | Database engine creation, session management, declarative base registration, and schema migrations. |
| `app/core/` | `config.py`, `security.py`, `logging_config.py` | Environment variable loading (`.env`), password hashing and token verification (`NFR-04`), and server logging. |
| `app/workers/` | `video_worker.py`, `simulation_worker.py`, `training_worker.py` | Asynchronous background task runners (`NFR-09`) that invoke `ml-engine` and SUMO processes. |

#### Table 6.3: `frontend/`, `simulation/`, `datasets/`, and `database/` Responsibilities

| Component Directory | Key Subdirectories / Files | Architectural Responsibility |
| :--- | :--- | :--- |
| `frontend/` | `src/pages/`, `src/components/`, `src/layouts/`, `src/hooks/`, `src/services/`, `src/context/`, `src/utils/` | React + Vite SPA implementing `WP-01` through `WP-06` (`Dashboard`, `VideoAnalysis`, `Intersections`, `Simulation`, `RLTraining`, `GAOptimization`, `Experiments`, `Comparison`, `Reports`, `Login`, `Register`). |
| `simulation/` | `networks/four_way_intersection/`, `routes/`, `scenarios/` | SUMO road network (`intersection.net.xml`, `.nod.xml`, `.edg.xml`, `.con.xml`, `traffic_lights.add.xml`, `intersection.sumocfg`), vehicle route files (`low_traffic.rou.xml`, `medium_traffic.rou.xml`, `high_traffic.rou.xml`), and scenario JSONs (`rush_hour.json`, `balanced_traffic.json`). |
| `datasets/` | `manifests/dataset_sources.csv`, `samples/`, `raw/`, `processed/` | Dataset provenance registry (`dataset_sources.csv`), curated sample videos (`samples/`), git-ignored raw downloads (`raw/`), and extracted frame/annotation outputs (`processed/`). |
| `database/` | `schema.sql`, `seed.sql` | Relational DDL schema definition for the 8 MySQL tables (`schema.sql`) and initial seed data (`seed.sql`) for default intersection configurations and sample records. |

---

## 7. Data Flow Architecture

### Diagram 4: System Data Flow Diagram (DFD)

The Data Flow Diagram traces how raw inputs (traffic videos, intersection/scenario configs, and ML hyperparameters) flow through processing stages into persistent data stores and user-facing outputs.

```mermaid
%%{init: {
  "flowchart": {
    "nodeSpacing": 55,
    "rankSpacing": 80,
    "curve": "linear",
    "htmlLabels": true
  },
  "theme": "neutral"
}}%%
flowchart LR
    subgraph Inputs["System Inputs"]
        direction TB
        InVideo["Traffic Video File<br/>(MP4 Upload / Sample)"]
        InSimCfg["Simulation & Scenario<br/>Parameters (Table 9)"]
        InMLCfg["RL & GA Hyperparameters<br/>(Episodes, Pop Size, Seed)"]
    end

    subgraph Processes["Core Processing Stages"]
        direction TB
        P1["1. Video Validation &<br/>CV Analysis Pipeline"]
        P2["2. SUMO Simulation &<br/>TraCI Control Loop"]
        P3["3. RL Policy Training &<br/>GA Timing Evolution"]
        P4["4. Metric Calculation &<br/>Report Generation"]
    end

    subgraph DataStores["Data Stores"]
        direction TB
        DS_MySQL[("D1: MySQL Database<br/>(Metadata, Configs, Metrics)")]
        DS_Files[("D2: Local File Storage<br/>(Videos, Policies, Plans)")]
    end

    subgraph Outputs["User-Facing Outputs"]
        direction TB
        OutAnnot["Vehicle Counts, Density &<br/>Annotated Video Frames"]
        OutCharts["Controller Comparison<br/>Tables & Recharts"]
        OutReports["Exported Reports<br/>(CSV & PDF)"]
    end

    InVideo --> P1
    P1 -->|"Save Raw & Annotated"| DS_Files
    P1 -->|"Save Counts & Density"| DS_MySQL
    P1 --> OutAnnot

    InSimCfg --> P2
    InMLCfg --> P3
    P3 <-->|"Candidate Timings /<br/>Q-Learning Actions"| P2
    P3 -->|"Save Policy / Best Plan"| DS_Files
    P3 -->|"Save Model Metadata"| DS_MySQL

    P2 -->|"Raw TraCI Step Data"| P4
    P4 -->|"Store Experiment Metrics"| DS_MySQL
    DS_MySQL --> OutCharts
    P4 --> OutReports
```

**Explanation of Data Flows (Diagram 4):**
1. **Video Data Flow (`InVideo -> P1 -> D1/D2 -> OutAnnot`):** Uploaded MP4 videos are stored in `D2: Local File Storage`. `P1` extracts frames, runs vehicle detection/counting, writes annotated frames to `D2`, and writes structured counts and traffic density levels to `D1: MySQL Database` (`Videos` and `Video Analysis` tables).
2. **Optimization & Simulation Data Flow (`InSimCfg / InMLCfg -> P2 / P3 -> D1/D2`):** User-selected simulation parameters and RL/GA hyperparameters configure `P2` (SUMO simulation) and `P3` (RL/GA optimization). Learned Q-tables (`rl_policies/`) and best GA chromosomes (`ga_best_plans/`) are written to `D2`, while run metadata is recorded in `D1` (`Experiments`, `RL Models`, `GA Runs`).
3. **Evaluation & Reporting Data Flow (`P2 -> P4 -> D1 -> OutCharts / OutReports`):** Step-by-step vehicle waiting times, queue lengths, and throughput from SUMO are aggregated by `P4` into `D1` (`Simulation Metrics`) and rendered as interactive charts or downloadable CSV/PDF reports.

---

## 8. Machine Learning and Optimization Pipeline Architecture

### Diagram 5: Machine Learning & Optimization Pipeline Diagram

This diagram separates and illustrates the three intelligent processing pipelines inside `ml-engine/src/traffic_ml/`: (A) Computer Vision Video Analysis, (B) Tabular Q-Learning RL Pipeline, and (C) Genetic Algorithm Optimization Pipeline.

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
flowchart TB
    subgraph CVPipeline["A. Computer Vision Video Analysis Pipeline (video_analysis/)"]
        direction LR
        CV1["Video Loader<br/>(MP4 Validation)"] --> CV2["Frame Extractor<br/>(OpenCV / FFmpeg)"]
        CV2 --> CV3["Vehicle Detector<br/>(YOLO / Pretrained)"]
        CV3 --> CV4["Vehicle Tracker &<br/>Region Counter"]
        CV4 --> CV5["Density Estimator &<br/>Frame Visualizer"]
    end

    subgraph RLPipeline["B. Reinforcement Learning Pipeline (reinforcement_learning/)"]
        direction LR
        RL1["State Encoder<br/>(Discretized Queues & Phase)"] --> RL2["Q-Learning Agent<br/>(Epsilon-Greedy Selection)"]
        RL2 --> RL3["Action Space<br/>(Keep / Switch Phase)"]
        RL3 --> RL4["Reward Function<br/>r = -(alpha*Q + beta*W)"]
        RL4 --> RL5["Policy Manager<br/>(Q-Table Update & Save)"]
    end

    subgraph GAPipeline["C. Genetic Algorithm Pipeline (genetic_algorithm/)"]
        direction LR
        GA1["Population Init<br/>(Green-Time Chromosomes)"] --> GA2["Constraint Validator<br/>(Min/Max Green & Cycle)"]
        GA2 --> GA3["Fitness Evaluator<br/>F = -(alpha*W_bar + beta*Q_bar)"]
        GA3 --> GA4["Selection, Crossover<br/>& Mutation"]
        GA4 --> GA5["Best Plan Exporter<br/>(ga_best_plans/)"]
    end

    CV5 -.->|"Observed Traffic Demand<br/>Informs Scenario Config"| RLPipeline
    CV5 -.->|"Observed Traffic Demand<br/>Informs Scenario Config"| GAPipeline
```

**Explanation of Pipelines (Diagram 5):**
- **Pipeline A (Computer Vision):** Transforms raw MP4 video streams into structured vehicle counts and traffic-density estimates (`Table 16` of the SRS). As noted in SRS Section 6.1, video-derived estimates serve as empirical observations to inform simulation demand scenarios rather than direct real-time closed-loop control.
- **Pipeline B (Reinforcement Learning):** Implements closed-loop adaptive control where `state_encoder.py` discretizes approach queue lengths and elapsed phase time, `q_learning_agent.py` chooses legal phase actions (`action_space.py`), `reward_function.py` computes $r_t = -(\alpha Q_t + \beta W_t)$, and `policy_manager.py` persists the converged Q-table.
- **Pipeline C (Genetic Algorithm):** Searches for optimal phase green durations (`chromosome.py`), repairs or rejects constraint-violating candidates (`constraints.py`), evaluates each valid chromosome in SUMO to compute $F = -(\alpha \bar{W} + \beta \bar{Q})$ (`fitness_function.py`), and evolves the population (`selection.py`, `crossover.py`, `mutation.py`) over configured generations.

---

## 9. Traffic Simulation Integration Architecture

### Diagram 6: Traffic Simulation & TraCI Integration Diagram

This diagram details how the Python controller hierarchy (`base_controller.py` and its three subclasses) interacts with the SUMO simulation process via TraCI during a simulation run.

```mermaid
%%{init: {
  "flowchart": {
    "nodeSpacing": 55,
    "rankSpacing": 80,
    "curve": "linear",
    "htmlLabels": true
  },
  "theme": "neutral"
}}%%
flowchart LR
    subgraph ControllerHierarchy["Controller Strategy Layer (ml-engine/)"]
        direction TB
        FT["<b>FixedTimeController</b><br/>Predefined Phase Schedule"]
        RLC["<b>RLController</b><br/>Loaded Q-Learning Policy"]
        GAC["<b>GAController</b><br/>Optimized Green Timings"]
        Base["<b>BaseController</b><br/>Phase Safety & Clearance Guard<br/>(ISR-04 Enforcement)"]
    end

    subgraph TraCILayer["TraCI Runtime Bridge"]
        direction TB
        TraCI["<b>TraCI Python Client</b><br/>traci.trafficlight /<br/>traci.lane / traci.simulation"]
    end

    subgraph SUMOSim["SUMO Simulation Process (simulation/)"]
        direction TB
        Net["<b>Four-Way Intersection</b><br/>intersection.net.xml &<br/>traffic_lights.add.xml"]
        Routes["<b>Traffic Demand Routes</b><br/>low / medium / high_traffic.rou.xml"]
        SimStep["<b>Simulation Step Loop</b><br/>Vehicle Movement & Queueing"]
    end

    FT --> Base
    RLC --> Base
    GAC --> Base

    Base -->|"1. Set Permitted Phase<br/>(setRedYellowGreenState / Phase)"| TraCI
    TraCI -->|"2. Advance Step<br/>(simulationStep)"| SimStep
    Net --> SimStep
    Routes --> SimStep
    SimStep -->|"3. Read Queues, Waiting Time<br/>& Throughput"| TraCI
    TraCI -->|"4. Return State Observations<br/>& Step Metrics"| Base
```

**Explanation of Integration (Diagram 6):**
1. **Unified Controller Interface:** `FixedTimeController`, `RLController`, and `GAController` inherit from `BaseController`, which enforces `ISR-04` (preventing conflicting green movements and enforcing yellow/all-red clearance intervals).
2. **TraCI Command Loop:** At each control interval, `BaseController` issues phase commands via `traci.trafficlight`, advances the simulation via `traci.simulationStep()`, and queries approach queue lengths (`traci.lane.getLastStepHaltingNumber`) and waiting times (`traci.lane.getWaitingTime`).
3. **SUMO Network & Routes:** SUMO loads `simulation/networks/four_way_intersection/intersection.sumocfg`, which binds the four-way intersection geometry (`intersection.net.xml`) and signal program (`traffic_lights.add.xml`) with the selected demand route file (`low_traffic.rou.xml`, `medium_traffic.rou.xml`, or `high_traffic.rou.xml`).

---

## 10. Integration Between Components

| Source Component | Target Component | Protocol / Mechanism | Payload / Data Exchanged | Error Handling Strategy |
| :--- | :--- | :--- | :--- | :--- |
| **React Frontend (`frontend/`)** | **FastAPI Backend (`backend/`)** | HTTP/1.1 REST API (`JSON` & `multipart/form-data`) | Auth credentials, video files, simulation/RL/GA configs, experiment status & metrics. | HTTP `4xx`/`5xx` JSON error payloads rendered via `ErrorMessage.jsx` (`NFR-03`). |
| **FastAPI Services (`services/`)** | **Background Workers (`workers/`)** | In-process Python task runner or optional Celery/Redis queue (`NFR-09`) | Experiment ID, video ID, scenario config, random seed, hyperparameter dictionary. | Job exceptions caught by worker; status updated to `FAILED` in MySQL with error details. |
| **Background Workers (`workers/`)** | **ML Engine (`ml-engine/`)** | Direct Python package import (`traffic_ml.*`) | Typed config objects, file paths, metric dictionaries. | Structured Python exceptions logged via `logging_config.py` and propagated to worker status. |
| **ML Engine Controllers (`controllers/`)** | **SUMO Simulator (`simulation/`)** | TraCI over local TCP socket | Traffic light phase indices, lane queue counts, vehicle waiting times, simulation step commands. | Socket/process cleanup in `try/finally` blocks so crashed SUMO runs do not leave orphan processes (`SDD Section 7.2`). |
| **Backend Repositories (`repositories/`)** | **MySQL Database (`database/`)** | SQLAlchemy ORM / MySQL driver over TCP (`3306`) | Relational entities (`Users`, `Videos`, `Experiments`, `SimulationMetrics`, etc.). | Database transactions rolled back on failure; foreign-key integrity enforced (`NFR-05`). |

---

## 11. Technology Stack and External Dependencies

| Layer / Domain | Technology | Role in Architecture | Status / Notes |
| :--- | :--- | :--- | :--- |
| **Frontend Framework** | React + Vite | Single-Page Application (SPA) user interface (`WP-01` to `WP-06`). | Baseline technology (`SRS Table 5`). |
| **Frontend Styling & Charts** | Tailwind CSS, Recharts | Responsive layout styling and interactive performance comparison charts. | Baseline technology (`SRS Table 5`). |
| **Backend API Framework** | Python, FastAPI, Pydantic | REST API routing, request/response schema validation, and dependency injection. | Baseline technology (`SRS Table 5`). |
| **Relational Database** | MySQL | Persistent storage for users, video metadata, experiments, models, and metrics (`SRS Table 14`). | Baseline technology (`SRS Table 5`). |
| **Traffic Simulator** | SUMO + TraCI | Microscopic four-way intersection simulation and runtime Python signal control. | Baseline technology (`SRS Table 5`). |
| **Computer Vision** | OpenCV, FFmpeg, Ultralytics YOLO (or compatible detector) | Video validation, frame extraction, vehicle detection, optional tracking, and counting. | Detector model finalized after environment/licensing verification (`OI-16`). |
| **Reinforcement Learning** | Custom Python Tabular Q-Learning (Gymnasium / SUMO-RL optional) | Adaptive traffic signal control policy learning (`FR-09`). | Tabular Q-learning is baseline; DQN is optional extension (`SRS Section 6.4.1`). |
| **Genetic Algorithm** | Custom Python GA or DEAP | Evolutionary search for signal green-duration plans (`FR-10`). | Custom implementation or DEAP (`SRS Table 5`). |
| **Background Jobs** | Python Worker Process (Celery + Redis optional) | Asynchronous execution of video analysis, simulations, RL training, and GA optimization (`NFR-09`). | Simple worker process initially; Celery/Redis optional (`SDD Section 7.3`, `OI-16`). |
| **Reporting** | Pandas + PDF Generation Library | Exporting experiment summaries in CSV and formatted reports in PDF (`FR-14`). | PDF library to be selected (`OI-13`). |

---

## 12. Deployment Architecture

### Diagram 7: Deployment Architecture Diagram

The Deployment Diagram illustrates the runtime topology of ITSOS in a local academic development/evaluation environment (or containerized via the root `docker-compose.yml` in a later phase).

```mermaid
%%{init: {
  "flowchart": {
    "nodeSpacing": 60,
    "rankSpacing": 85,
    "curve": "linear",
    "htmlLabels": true
  },
  "theme": "neutral"
}}%%
flowchart LR
    subgraph ClientNode["Client Workstation"]
        Browser["<b>Web Browser</b><br/>Google Chrome / Microsoft Edge<br/>(React + Vite SPA Bundle)"]
    end

    subgraph AppHostNode["Application & ML Host Environment (Local OS / Docker)"]
        direction TB
        ViteDev["<b>Frontend Server</b><br/>Vite Dev / Static Server"]
        FastAPISrv["<b>FastAPI Web Server</b><br/>Uvicorn ASGI Process<br/>(backend/app/main.py)"]
        WorkerProc["<b>Background Worker Process</b><br/>(backend/app/workers/ +<br/>ml-engine/src/traffic_ml/)"]
        SUMOProc["<b>SUMO Headless / GUI Process</b><br/>sumo / sumo-gui Binary<br/>(simulation/networks/)"]
    end

    subgraph StorageNode["Data & Artifact Persistence"]
        direction TB
        MySQLSrv[("<b>MySQL Server</b><br/>Database: itsos_db<br/>(database/schema.sql)")]
        LocalDisk[("<b>Local Filesystem</b><br/>datasets/ &<br/>ml-engine/artifacts/")]
    end

    Browser <-->|"HTTP (Static Assets)"| ViteDev
    Browser <-->|"REST API (JSON / Multipart)"| FastAPISrv
    FastAPISrv <-->|"Job Dispatch & Status"| WorkerProc
    WorkerProc <-->|"TraCI Local Socket"| SUMOProc
    FastAPISrv <-->|"TCP Port 3306 (SQL)"| MySQLSrv
    WorkerProc <-->|"TCP Port 3306 (SQL)"| MySQLSrv
    FastAPISrv <-->|"Read / Write Files"| LocalDisk
    WorkerProc <-->|"Read / Write Artifacts"| LocalDisk
```

**Explanation of Deployment Nodes (Diagram 7):**
- **Client Workstation:** Runs Google Chrome or Microsoft Edge (`NFR-08`) rendering the React application.
- **Application & ML Host Environment:** Hosts the Vite frontend server, the Uvicorn/FastAPI HTTP server (`backend/app/main.py`), the Python background worker process executing `ml-engine` pipelines, and child `sumo` simulation processes spawned per experiment run.
- **Data & Artifact Persistence:** Hosts the MySQL database instance initialized with `database/schema.sql` and `database/seed.sql`, alongside local filesystem directories for videos (`datasets/`) and model artifacts (`ml-engine/artifacts/`).

---

## 13. Security Considerations

1. **Authentication and Password Security (`FR-01`, `NFR-04`):** User passwords are never stored in plaintext; `backend/app/core/security.py` hashes passwords using a cryptographic password-hashing algorithm (such as `bcrypt` or `Argon2`) before storing them in `Users.password_hash`. Protected endpoints require a valid authentication token via `backend/app/dependencies.py`.
2. **Role-Based Access Control (`FR-16`):** Administrative operations (managing user accounts and sample datasets) verify the authenticated user's `role` attribute (`Administrator` vs. `Registered User`).
3. **Upload Validation and Resource Protection (`FR-04`, `VPR-01`, `VPR-02`, `SDD Section 9`):** Uploaded video files are validated for file extension/MIME type (`MP4`), maximum file size limits (`OI-05`), and container integrity before invoking OpenCV/FFmpeg, preventing arbitrary file execution or disk exhaustion.
4. **Secret Management:** Database credentials, JWT signing keys, and environment paths are loaded from `.env` files (modeled by `.env.example`, `backend/.env.example`, and `frontend/.env.example`) and excluded from version control via `.gitignore`.
5. **Physical Traffic Safety Isolation (`NFR-10`):** The architecture has zero network or hardware interfaces to real-world traffic signal controllers; all signal actuation occurs exclusively within the sandboxed SUMO simulator process.

---

## 14. Scalability, Reliability, and Maintainability Considerations

- **Scalability via Background Workers (`NFR-09`):** Because SUMO simulations, multi-episode RL training, and multi-generation GA runs are CPU-bound and long-running, executing them inside `backend/app/workers/` prevents HTTP request timeouts and keeps dashboard navigation responsive (`NFR-02`, target `< 3 seconds`).
- **Reliability and Fault Isolation (`NFR-03`, `SDD Section 7.2`):** Each SUMO simulation and video analysis job executes in an isolated worker context. If SUMO or FFmpeg fails, the worker catches the error, cleans up temporary handles, records a `FAILED` status with diagnostic message in MySQL, and allows the user to retry the job from the UI.
- **Reproducibility (`NFR-05`, `NFR-06`):** Every metric record in `Simulation Metrics` is foreign-key linked to its parent `Experiment` record, which stores the exact `controller_type`, `scenario`, and `seed`. Fixing random seeds via `ml-engine/src/traffic_ml/utils/random_seed.py` ensures deterministic replay under identical software versions.
- **Maintainability (`NFR-07`):** The repository is strictly partitioned so changes to a React chart (`frontend/src/components/results/`) or a FastAPI schema (`backend/app/schemas/`) never require modifying core RL/GA algorithms in `ml-engine/src/traffic_ml/`.

---

## 15. Architectural Decisions and Trade-Offs

| Decision ID | Architectural Decision | Rationale | Trade-Offs |
| :--- | :--- | :--- | :--- |
| **AD-01** | **Tabular Q-Learning as Initial RL Baseline** (`SRS Section 2.5`, `6.4.1`) | Transparent, fast to train on CPU hardware, easy to inspect and debug for a single four-way intersection. | Requires state space discretization (`state_encoder.py`); cannot generalize to raw continuous high-dimensional state vectors without the optional DQN extension. |
| **AD-02** | **Decoupled Video Analysis vs. Closed-Loop SUMO Evaluation** (`SRS Section 5.1`, `6.1`) | Real traffic videos are static recordings that cannot respond to signal changes. Using videos for vehicle counting/density estimation and SUMO for closed-loop RL/GA control provides both real-world CV validation and repeatable signal optimization. | Video-derived counts inform scenario configuration rather than driving real-time hardware signals. |
| **AD-03** | **Hybrid Persistence: MySQL + Local Filesystem** (`SRS Section 5.4`, `VPR-06`) | Relational tables excel at structured queries and controller comparisons (`Simulation Metrics`), whereas storing MP4 videos and serialized policies on disk avoids database bloat. | Requires maintaining path consistency between MySQL records (`file_path`, `model_path`) and local directories. |
| **AD-04** | **Asynchronous Job Pattern for Simulation & Training** (`SRS Section 4.3`, `NFR-09`) | Prevents browser and HTTP gateway timeouts during multi-episode RL training or multi-generation GA evaluations. | Requires the frontend to poll job status endpoints (`GET /api/videos/{id}`, `GET /api/experiments/{id}/metrics`) until completion. |

