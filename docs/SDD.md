# Software Design Document (SDD)
## Intelligent Traffic Signal Optimization System (ITSOS)

---

## Document Control

| Field | Details |
| :--- | :--- |
| **Document Title** | Software Design Document (SDD) |
| **Project Title** | Intelligent Traffic Signal Optimization System (ITSOS) |
| **Version** | 1.0 |
| **Status** | Draft for Review (Aligned with Approved SRS v1.0 & Original SDD DOCX v1.0) |
| **Date** | 13 November 2026 |
| **Authors** | Hasaan Akbar (`SP24-BSE-061`), Mansoor Ali Khan (`SP24-BSE-059`) |
| **Supervisor** | Mrs. Naima Javed |
| **Institution** | Department of Computer Science, COMSATS University, Islamabad |
| **Authoritative Reference** | [ITSOS_Software_Design_Document.docx](ITSOS_Software_Design_Document.docx), [SRS.md](SRS.md) |
| **Implementation Status** | Complete project directory and module file structure created (`173` placeholder files across `62` directories). Class, function, API, and database implementations described herein represent the **Proposed Design Blueprint** for Phases 2–6. |

### Related Documentation

- [Software Requirements Specification (SRS)](SRS.md)
- [System Architecture Document](architecture.md)
- [API Specification](api_specification.md)
- [Use Case Specification](use_cases.md)
- [Software Test Plan](test_plan.md)
- [Project Root README](../README.md)

---

## Table of Contents

1. [Introduction](#1-introduction)
2. [Purpose](#2-purpose)
3. [Scope](#3-scope)
4. [Design Goals](#4-design-goals)
5. [Design Constraints](#5-design-constraints)
6. [System Overview](#6-system-overview)
7. [Architectural Design](#7-architectural-design)
8. [System Components](#8-system-components)
9. [Module-Level Design and Class Diagrams](#9-module-level-design-and-class-diagrams)
10. [Data Design](#10-data-design)
11. [Database Design and Entity-Relationship Model](#11-database-design-and-entity-relationship-model)
12. [Machine Learning Model Design](#12-machine-learning-model-design)
13. [Algorithm Design and Behavioral Workflows](#13-algorithm-design-and-behavioral-workflows)
14. [Traffic Simulation Integration](#14-traffic-simulation-integration)
15. [API and Interface Design](#15-api-and-interface-design)
16. [Error Handling Design](#16-error-handling-design)
17. [Security Design](#17-security-design)
18. [Performance Considerations](#18-performance-considerations)
19. [Deployment Design](#19-deployment-design)
20. [Design Decisions and Trade-Offs](#20-design-decisions-and-trade-offs)
21. [Future Enhancements](#21-future-enhancements)
- [Appendix A — Design Notes](#appendix-a--design-notes)
- [Appendix B — Items to Confirm Before Final Submission](#appendix-b--items-to-confirm-before-final-submission)

---

## 1. Introduction

The **Intelligent Traffic Signal Optimization System (ITSOS)** is a web-based machine learning and traffic simulation platform designed to evaluate adaptive and evolutionary signal-timing strategies at a simulated four-way urban road intersection. This Software Design Document (SDD) translates the requirements specified in the [Software Requirements Specification (SRS)](SRS.md) into an IEEE-compliant architectural, component, class, database, and algorithmic blueprint.

---

## 2. Purpose

This document describes the software architecture, components, classes, interfaces, relational data model, machine learning pipelines, and operational workflows of ITSOS. It provides a complete technical blueprint for implementing, integrating, and testing the system across its six planned development phases (`SRS Table 21`).

---

## 3. Scope

ITSOS encompasses four primary subsystems operating in a closed experimental environment:

1. **React + Vite Web Frontend (`frontend/`):** Provides interactive pages (`WP-01` to `WP-06`) for dashboard summaries, video upload and inspection, intersection configuration, SUMO simulation control, RL training, GA optimization, controller comparison, and CSV/PDF report export.
2. **FastAPI Application Backend (`backend/`):** Exposes REST endpoints (`SRS Table 12`), validates requests using Pydantic schemas, manages MySQL persistence via SQLAlchemy repositories, and dispatches long-running jobs to background workers (`NFR-09`).
3. **Machine Learning & Computer Vision Engine (`ml-engine/`):** Implements MP4 video frame extraction and vehicle detection/counting (`video_analysis/`), tabular Q-learning (`reinforcement_learning/`), Genetic Algorithm optimization (`genetic_algorithm/`), signal controllers (`controllers/`), and performance evaluation (`evaluation/`).
4. **SUMO Traffic Simulation Environment (`simulation/`):** Models a four-way road intersection (`north`, `south`, `east`, `west` approaches) with configurable traffic-demand scenarios (`low`, `medium`, `high`, and `rush_hour`) controlled via TraCI.

**Out of Scope:** Direct connection to physical road-side traffic signal controllers, deployment on public roads, emergency-vehicle preemption, and unverified guarantees of real-world traffic safety (`SRS Section 11.1`, `NFR-10`).

---

## 4. Design Goals

Derived from [SDD DOCX Section 1.3](ITSOS_Software_Design_Document.docx) and [SRS Section 7](SRS.md#7-non-functional-requirements):

1. **Modularity and Maintainability (`NFR-07`):** Develop a modular architecture that cleanly separates UI components, REST API handlers, background workers, ML/CV algorithms, and SUMO simulation configurations.
2. **Microscopic Intersection Realism (`ISR-01` to `ISR-04`):** Simulate a four-way intersection in SUMO while strictly enforcing valid signal phase transitions, minimum/maximum green durations, and yellow/all-red clearance intervals.
3. **Repeatable Scientific Evaluation (`NFR-05`, `NFR-06`):** Measure traffic performance using reproducible experiments with stored random seeds, scenario parameters, and controller versions.
4. **Multi-Strategy Signal Control (`FR-08` to `FR-10`):** Support Fixed-Time (baseline), Reinforcement Learning (Q-learning), and Genetic Algorithm (GA) control strategies through a unified controller interface.
5. **Empirical Video Observation (`FR-03` to `FR-06`):** Analyze uploaded traffic videos to estimate vehicle counts and traffic density without blocking web requests.
6. **Accessible Web Workflow (`NFR-01`, `NFR-08`):** Provide a responsive web interface operable in Google Chrome and Microsoft Edge without editing source code.
7. **Historical Traceability (`FR-11`, `FR-15`):** Preserve experiment configurations, model artifacts, and evaluation summaries for historical browsing and multi-controller comparison.

---

## 5. Design Constraints

1. **Single Four-Way Intersection Scope (`ISR-01`):** The initial design targets a single isolated four-way intersection (`simulation/networks/four_way_intersection/`).
2. **Hardware Resource Boundaries (`SRS Section 10.1`):** Video frame processing, RL training episodes, and GA population/generation sizes must be bounded so experiments complete within reasonable academic workstation CPU/GPU limits.
3. **Simulation-Only Actuation (`NFR-10`):** All traffic signal phase changes are restricted to the SUMO simulator via TraCI.
4. **Dataset and Model Licensing (`SRS Section 5.2`, `10.1`):** Pretrained vehicle detectors (e.g., Ultralytics YOLO) and traffic datasets (AI City Challenge, BDD100K) must comply with their respective academic licenses.
5. **Asynchronous Long-Running Tasks (`NFR-09`):** HTTP endpoints must not block during full video analysis, SUMO simulation runs, RL training, or GA optimization.

---

## 6. System Overview

### Diagram 1: UML Use Case Diagram

The following UML Use Case Diagram models the user-facing functional capabilities of ITSOS across its three actor roles (`Registered User`, `Researcher`, and `Administrator`) and shows the `<<include>>` and `<<extend>>` relationships among core operations.

```mermaid
%%{init: {
  "flowchart": {
    "nodeSpacing": 45,
    "rankSpacing": 85,
    "curve": "linear",
    "htmlLabels": true
  },
  "theme": "neutral"
}}%%
flowchart LR
    subgraph Actors["Actors"]
        direction TB
        User["<b>Registered User</b>"]
        Res["<b>Researcher</b>"]
        Adm["<b>Administrator</b>"]
    end

    subgraph SystemBoundary["ITSOS Platform"]
        direction TB
        UC_Auth(["Authenticate & View Dashboard<br/>(FR-01, FR-02)"])
        UC01(["UC-01: Upload & Analyse<br/>Traffic Video (FR-03..06)"])
        UC02(["UC-02: Run Traffic<br/>Simulation (FR-07, FR-08, FR-13)"])
        UC03(["UC-03: Train RL<br/>Controller (FR-09)"])
        UC04(["UC-04: Optimize Signal<br/>Timings Using GA (FR-10)"])
        UC05(["UC-05: Compare Controllers &<br/>Export Results (FR-12, FR-14)"])
        UC_Hist(["Persist & Browse Experiment<br/>History (FR-11, FR-15)"])
        UC_Admin(["Manage Users & Sample<br/>Datasets (FR-16)"])
    end

    User --> UC_Auth
    User --> UC01
    User --> UC02
    User --> UC03
    User --> UC04
    User --> UC05
    User --> UC_Hist

    Res --> UC03
    Res --> UC04

    Adm --> UC_Admin

    UC02 -.->|"«include»"| UC_Hist
    UC03 -.->|"«include»"| UC_Hist
    UC04 -.->|"«include»"| UC_Hist
    UC05 -.->|"«include»"| UC_Hist
```

**Explanation of Use Case Diagram (Diagram 1):**
- **Registered User:** Interacts with authentication, dashboard summaries, video upload/analysis (`UC-01`), simulation execution (`UC-02`), RL training (`UC-03`), GA optimization (`UC-04`), controller comparison/export (`UC-05`), and experiment history (`FR-15`).
- **Researcher:** Focuses on training RL policies (`UC-03`) and running GA optimizations (`UC-04`) *(see `OI-03`)*.
- **Administrator:** Manages user accounts and sample datasets (`FR-16`).
- **Shared Inclusion (`<<include>>`):** `UC-02`, `UC-03`, and `UC-04` all record their configurations and metrics into the Experiment History (`FR-11`), which `UC-05` subsequently queries to compare controllers and export reports.

---

## 7. Architectural Design

ITSOS employs a **6-Layer Modular Architecture**:

1. **Presentation Layer (`frontend/`):** React, Vite, Tailwind CSS, and Recharts.
2. **Application Layer (`backend/app/`):** FastAPI REST routers (`api/v1/`), Pydantic schemas (`schemas/`), domain services (`services/`), and repositories (`repositories/`).
3. **Background Worker Layer (`backend/app/workers/`):** Asynchronous task runners (`video_worker.py`, `simulation_worker.py`, `training_worker.py`).
4. **Machine Learning Layer (`ml-engine/src/traffic_ml/`):** Tabular Q-learning (`reinforcement_learning/`), traffic-state encoding, GA optimization (`genetic_algorithm/`), controllers (`controllers/`), and evaluation logic (`evaluation/`).
5. **Video Analysis Layer (`ml-engine/src/traffic_ml/video_analysis/`):** OpenCV, FFmpeg, and a compatible pretrained vehicle detector and tracker.
6. **Simulation & Data Layer (`simulation/`, `database/`, `datasets/`):** SUMO and TraCI for road-network simulation and traffic-light control; MySQL for structured metadata and results; local filesystem storage for uploaded videos, generated outputs, and model artifacts.

### Diagram 2: UML Component Diagram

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
flowchart TB
    subgraph UI_Layer["Presentation Components (frontend/)"]
        direction LR
        UI_Dash["«component»<br/><b>Dashboard & Reports UI</b>"]
        UI_Vid["«component»<br/><b>Video Analysis UI</b>"]
        UI_Sim["«component»<br/><b>Simulation, RL & GA UI</b>"]
    end

    subgraph API_Layer["Application & Worker Components (backend/)"]
        direction LR
        API_Gateway["«component»<br/><b>FastAPI v1 Routers</b>"]
        Svc_Orch["«component»<br/><b>Domain Services &<br/>Experiment Manager</b>"]
        Workers["«component»<br/><b>Background Workers</b><br/>(Video, Sim, Training)"]
        Repo_Layer["«component»<br/><b>SQLAlchemy Repositories</b>"]
    end

    subgraph ML_Layer["ML, CV & Simulation Components (ml-engine/ & simulation/)"]
        direction LR
        CV_Comp["«component»<br/><b>Video Analysis Pipeline</b><br/>(OpenCV, FFmpeg, Detector)"]
        Ctrl_Comp["«component»<br/><b>Controller Engine</b><br/>(Fixed-Time, Q-Learning, GA)"]
        Eval_Comp["«component»<br/><b>Evaluation & Report Engine</b>"]
        SUMO_Comp["«component»<br/><b>SUMO + TraCI Simulator</b>"]
    end

    subgraph Data_Layer["Persistence Components (database/ & artifacts/)"]
        direction LR
        MySQL_Comp[("«database»<br/><b>MySQL Relational DB</b>")]
        FS_Comp[("«storage»<br/><b>Local File & Artifact Store</b>")]
    end

    UI_Dash --> API_Gateway
    UI_Vid --> API_Gateway
    UI_Sim --> API_Gateway

    API_Gateway --> Svc_Orch
    Svc_Orch --> Repo_Layer
    Svc_Orch --> Workers
    Repo_Layer --> MySQL_Comp

    Workers --> CV_Comp
    Workers --> Ctrl_Comp
    Workers --> Eval_Comp
    Workers --> Repo_Layer

    Ctrl_Comp <-->|"TraCI"| SUMO_Comp
    SUMO_Comp --> Eval_Comp

    CV_Comp --> FS_Comp
    Ctrl_Comp --> FS_Comp
    Eval_Comp --> FS_Comp
```

**Explanation of Component Diagram (Diagram 2):**
- Presentation components communicate exclusively with `FastAPI v1 Routers` over REST.
- `Domain Services & Experiment Manager` coordinate synchronous database queries via `SQLAlchemy Repositories` and dispatch asynchronous workloads to `Background Workers`.
- `Background Workers` invoke the `Video Analysis Pipeline`, `Controller Engine` (which drives `SUMO + TraCI Simulator`), and `Evaluation & Report Engine`, persisting binary outputs to `Local File & Artifact Store` and structured metrics to `MySQL Relational DB`.

---

## 8. System Components

### 8.1 Frontend (`frontend/`)
Provides the user interface for viewing experiment summaries (`Dashboard.jsx`), uploading and reviewing traffic videos (`VideoAnalysis.jsx`), configuring intersections and traffic scenarios (`Intersections.jsx`, `Simulation.jsx`), starting RL training (`RLTraining.jsx`) and GA optimization (`GAOptimization.jsx`) runs, monitoring experiment status (`Experiments.jsx`), comparing traffic metrics (`Comparison.jsx`), and exporting reports (`Reports.jsx`).

### 8.2 Backend API (`backend/`)
FastAPI validates incoming requests (`schemas/`), manages intersections and experiments (`services/`), coordinates simulation and ML tasks (`workers/`), stores experiment metadata and results (`repositories/`), provides metrics and reports to the frontend, and returns meaningful errors when jobs fail (`NFR-03`).

### 8.3 Simulation Engine (`simulation/`)
SUMO represents the road network (`four_way_intersection/`), vehicles, routes (`routes/`), traffic demand (`scenarios/`), and traffic-light behavior (`traffic_lights.add.xml`). TraCI allows the application to read simulation states and change signal phases when permitted (`ISR-04`).

### 8.4 Fixed-Time Controller (`ml-engine/src/traffic_ml/controllers/fixed_time_controller.py`)
Uses predetermined signal timings (`Phase 1..4` green durations plus yellow/all-red clearance intervals). Establishes the baseline against which RL and GA approaches are evaluated (`FR-08`).

### 8.5 Reinforcement Learning Controller (`ml-engine/src/traffic_ml/reinforcement_learning/`)
Uses tabular Q-learning (`q_learning_agent.py`, `rl_controller.py`) to learn adaptive signal-control policies (`FR-09`). Encodes discrete queue/phase states (`state_encoder.py`), selects legal phase actions (`action_space.py`), computes step rewards (`reward_function.py`), and saves learned policies (`policy_manager.py`).

### 8.6 Genetic Algorithm Optimizer (`ml-engine/src/traffic_ml/genetic_algorithm/`)
Searches for optimal traffic-signal green timing plans (`FR-10`). Represents candidate timing plans as chromosomes (`chromosome.py`), enforces phase safety and cycle bounds (`constraints.py`), evaluates candidates in SUMO (`fitness_function.py`), and applies selection (`selection.py`), crossover (`crossover.py`), and mutation (`mutation.py`).

### 8.7 Video Analysis Module (`ml-engine/src/traffic_ml/video_analysis/`)
Validates and processes uploaded MP4 videos (`video_loader.py`), samples frames (`frame_extractor.py`), detects (`vehicle_detector.py`) and tracks (`vehicle_tracker.py`) vehicles, estimates vehicle counts (`vehicle_counter.py`) and traffic density (`density_estimator.py`), and generates annotated visual outputs (`visualization.py`).

### 8.8 Evaluation Module (`ml-engine/src/traffic_ml/evaluation/`)
Calculates average vehicle waiting time, average queue length, total delay, vehicle throughput, maximum waiting time, and completion rate (`metrics.py`), orchestrates multi-seed benchmarks (`benchmark.py`), compares controllers (`comparison.py`), and generates CSV and PDF reports (`report_generator.py`).

---

## 9. Module-Level Design and Class Diagrams

To maintain high visual clarity and prevent diagram crowding, the UML Class Design is partitioned into two focused diagrams:
- **Diagram 3A:** Backend Domain Services, Repositories, and ORM Entities (`backend/app/`).
- **Diagram 3B:** ML Engine Controllers, RL, GA, Video Analysis, and Evaluation Classes (`ml-engine/src/traffic_ml/`).

### Diagram 3A: Backend Domain & ORM UML Class Diagram

```mermaid
%%{init: {
  "theme": "neutral"
}}%%
classDiagram
    direction TB

    class User {
        +int id
        +str name
        +str email
        +str password_hash
        +str role
    }

    class Video {
        +int id
        +int user_id
        +str file_path
        +str status
        +float duration
        +datetime created_at
    }

    class Intersection {
        +int id
        +str name
        +str network_config_path
        +dict phase_config
    }

    class Experiment {
        +int id
        +int user_id
        +int intersection_id
        +str controller_type
        +str scenario
        +int seed
        +str status
    }

    class SimulationMetrics {
        +int id
        +int experiment_id
        +float avg_waiting_time
        +float avg_queue_length
        +int throughput
        +float total_delay
    }

    class UserRepository {
        +create_user(user_data) User
        +get_by_email(email) User
        +get_by_id(id) User
    }

    class VideoRepository {
        +create_video(video_data) Video
        +update_status(video_id, status) Video
        +save_analysis(video_id, counts, level) dict
        +get_video_with_analysis(video_id) Video
    }

    class ExperimentRepository {
        +create_experiment(exp_data) Experiment
        +update_status(exp_id, status) Experiment
        +save_metrics(exp_id, metrics_data) SimulationMetrics
        +get_experiment_metrics(exp_id) SimulationMetrics
        +list_comparable_experiments(ids) List~Experiment~
    }

    class SimulationService {
        +create_intersection(schema) Intersection
        +create_experiment(schema) Experiment
        +trigger_simulation(exp_id) dict
    }

    class VideoService {
        +upload_and_validate(file, user_id) Video
        +trigger_analysis(video_id) dict
        +get_video_status(video_id) dict
    }

    class RLService {
        +start_rl_training(exp_id, params) dict
    }

    class GAService {
        +start_ga_optimization(exp_id, params) dict
    }

    class ReportService {
        +compare_experiments(exp_ids) dict
        +generate_report(exp_id, format) FileResponse
    }

    User "1" --> "0..*" Video : uploads
    User "1" --> "0..*" Experiment : runs
    Intersection "1" --> "0..*" Experiment : configures
    Experiment "1" --> "0..1" SimulationMetrics : produces

    UserRepository ..> User : manages
    VideoRepository ..> Video : manages
    ExperimentRepository ..> Experiment : manages
    ExperimentRepository ..> SimulationMetrics : manages

    VideoService --> VideoRepository : uses
    SimulationService --> ExperimentRepository : uses
    RLService --> ExperimentRepository : uses
    GAService --> ExperimentRepository : uses
    ReportService --> ExperimentRepository : uses
```

**Explanation of Backend Classes (Diagram 3A):**
- **ORM Models (`backend/app/models/`):** `User`, `Video`, `Intersection`, `Experiment`, and `SimulationMetrics` map directly to the relational entities defined in `SRS Table 14` and `SDD Section 6`.
- **Repositories (`backend/app/repositories/`):** `UserRepository`, `VideoRepository`, and `ExperimentRepository` abstract all SQLAlchemy session operations from the business layer.
- **Services (`backend/app/services/`):** `VideoService`, `SimulationService`, `RLService`, `GAService`, and `ReportService` enforce domain rules (e.g., checking comparability of experiments in `ReportService.compare_experiments` before comparison) and dispatch tasks to `backend/app/workers/`.

### Diagram 3B: ML Engine Controllers, RL, GA & CV UML Class Diagram

```mermaid
%%{init: {
  "theme": "neutral"
}}%%
classDiagram
    direction TB

    class BaseController {
        <<abstract>>
        +str intersection_id
        +dict phase_constraints
        +select_action(state)* int
        +validate_phase_transition(current_phase, next_phase) bool
        +apply_action(traci_conn, action) void
    }

    class FixedTimeController {
        +dict green_durations
        +int yellow_duration
        +select_action(state) int
    }

    class RLController {
        +QLearningAgent agent
        +StateEncoder encoder
        +select_action(state) int
    }

    class GAController {
        +Chromosome best_chromosome
        +select_action(state) int
    }

    class StateEncoder {
        +List~int~ queue_bins
        +encode(raw_traffic_state) tuple
    }

    class ActionSpace {
        +int num_phases
        +int min_green
        +int max_green
        +get_legal_actions(phase, elapsed) List~int~
    }

    class RewardFunction {
        +float alpha
        +float beta
        +compute(total_queue, total_wait) float
    }

    class QLearningAgent {
        +dict q_table
        +float lr
        +float gamma
        +float epsilon
        +choose_action(state, legal_actions) int
        +update(state, action, reward, next_state) void
    }

    class Chromosome {
        +List~int~ green_durations
        +float fitness
    }

    class GAOptimizer {
        +int population_size
        +int generations
        +float mutation_rate
        +evolve(sumo_evaluator) Chromosome
    }

    class VideoAnalyzer {
        +VideoLoader loader
        +FrameExtractor extractor
        +VehicleDetector detector
        +VehicleCounter counter
        +DensityEstimator density
        +run_pipeline(video_path) dict
    }

    class EvaluationEngine {
        +calculate_metrics(step_logs) dict
        +compare_controllers(results_list) DataFrame
        +export_csv(df, path) str
        +export_pdf(summary, path) str
    }

    BaseController <|-- FixedTimeController
    BaseController <|-- RLController
    BaseController <|-- GAController

    RLController --> QLearningAgent : delegates
    RLController --> StateEncoder : encodes state
    QLearningAgent --> ActionSpace : constrains actions
    QLearningAgent --> RewardFunction : evaluates step

    GAController --> Chromosome : executes plan
    GAOptimizer --> Chromosome : evolves

    EvaluationEngine ..> BaseController : benchmarks
```

**Explanation of ML Engine Classes (Diagram 3B):**
- **`BaseController` Hierarchy (`controllers/`):** Implements the Template Method and Strategy patterns. Every controller must implement `select_action(state)` while inheriting `validate_phase_transition()` and `apply_action()` from `BaseController` so that `ISR-04` safety constraints are never bypassed.
- **RL Subsystem (`reinforcement_learning/`):** `StateEncoder` maps continuous SUMO approach queues into discrete state tuples; `ActionSpace` filters actions that violate minimum/maximum green durations; `RewardFunction` computes $r_t = -(\alpha Q_t + \beta W_t)$; `QLearningAgent` updates the tabular Q-values.
- **GA Subsystem (`genetic_algorithm/`):** `GAOptimizer` manages a population of `Chromosome` instances, validating each candidate against `constraints.py` and evaluating fitness $F = -(\alpha \bar{W} + \beta \bar{Q})$ in SUMO.
- **Video Analysis (`video_analysis/`) & Evaluation (`evaluation/`):** `VideoAnalyzer` coordinates frame extraction, vehicle detection, counting, and density estimation; `EvaluationEngine` aggregates step logs into the 6 traffic metrics (`SRS Table 17`) and exports CSV/PDF reports.

---

## 10. Data Design

### Diagram 4: Data Flow Diagram (Level-1)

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
flowchart TB
    User(["Registered User / Researcher"])

    subgraph WebAndAPI["FastAPI Validation & Orchestration"]
        P_Auth["1.0 Authenticate &<br/>Authorize Request"]
        P_VidVal["2.0 Validate Video &<br/>Create Analysis Job"]
        P_ExpCfg["3.0 Validate Experiment &<br/>Create Worker Job"]
    end

    subgraph AsyncWorkers["Background Execution & ML"]
        P_CV["4.0 Execute CV Pipeline<br/>(Extract, Detect, Count)"]
        P_Sim["5.0 Execute SUMO + TraCI<br/>(Fixed / RL / GA)"]
        P_Eval["6.0 Compute Metrics &<br/>Generate CSV / PDF"]
    end

    subgraph Persistence["Storage Layer"]
        DB_MySQL[("MySQL Database<br/>(8 Relational Tables)")]
        FS_Store[("Filesystem Storage<br/>(Videos, Policies, Plans, Reports)")]
    end

    User -->|"Credentials / Token"| P_Auth
    P_Auth <--> DB_MySQL

    User -->|"MP4 File Upload"| P_VidVal
    P_VidVal -->|"Save Raw MP4"| FS_Store
    P_VidVal -->|"Insert Video Record"| DB_MySQL
    P_VidVal -->|"Dispatch"| P_CV
    P_CV -->|"Write Annotated Frames"| FS_Store
    P_CV -->|"Save Counts & Density"| DB_MySQL

    User -->|"Scenario, Seed, Controller"| P_ExpCfg
    P_ExpCfg -->|"Insert Experiment"| DB_MySQL
    P_ExpCfg -->|"Dispatch"| P_Sim
    P_Sim <-->|"Read/Write RL Policy & GA Plan"| FS_Store
    P_Sim -->|"Step Trajectories"| P_Eval
    P_Eval -->|"Save SimulationMetrics"| DB_MySQL
    P_Eval -->|"Write CSV / PDF"| FS_Store
```

**Explanation of Data Design (Diagram 4):**
- **Separation of Metadata and Blobs (`VPR-06`, `SDD Section 6`):** Relational metadata, experiment configurations, random seeds, and summary metrics are stored in MySQL, whereas large binary files (uploaded MP4 videos, annotated frame outputs, serialized Q-tables in `ml-engine/artifacts/rl_policies/`, GA plans in `ml-engine/artifacts/ga_best_plans/`, and generated PDF/CSV reports) are stored on disk with their paths recorded in MySQL.

---

## 11. Database Design and Entity-Relationship Model

### Diagram 5: Entity-Relationship Diagram (ERD)

The Entity-Relationship Diagram below models all 8 logical tables specified in [SRS Section 5.4 (Table 14)](SRS.md#54-data-entities) and [SDD DOCX Section 6](ITSOS_Software_Design_Document.docx).

```mermaid
%%{init: {
  "theme": "neutral"
}}%%
erDiagram
    USERS ||--o{ VIDEOS : "uploads"
    USERS ||--o{ EXPERIMENTS : "creates"
    VIDEOS ||--o| VIDEO_ANALYSIS : "produces"
    INTERSECTIONS ||--o{ EXPERIMENTS : "configures"
    EXPERIMENTS ||--o| RL_MODELS : "trains"
    EXPERIMENTS ||--o| GA_RUNS : "optimizes"
    EXPERIMENTS ||--o| SIMULATION_METRICS : "records"

    USERS {
        int id PK
        string name
        string email UK
        string password_hash
        string role
    }

    VIDEOS {
        int id PK
        int user_id FK
        string file_path
        string status
        float duration
        datetime created_at
    }

    VIDEO_ANALYSIS {
        int id PK
        int video_id FK
        string detector_version
        json vehicle_counts
        string traffic_level
    }

    INTERSECTIONS {
        int id PK
        string name
        string network_config_path
        json phase_config
    }

    EXPERIMENTS {
        int id PK
        int user_id FK
        int intersection_id FK
        string controller_type
        string scenario
        int seed
        string status
    }

    RL_MODELS {
        int id PK
        int experiment_id FK
        string algorithm
        string model_path
        json training_parameters
    }

    GA_RUNS {
        int id PK
        int experiment_id FK
        int population_size
        int generations
        float mutation_rate
        json best_plan
    }

    SIMULATION_METRICS {
        int id PK
        int experiment_id FK
        float avg_waiting_time
        float avg_queue_length
        int throughput
        float total_delay
    }
```

**Explanation of Database Entities and Relationships (Diagram 5):**

| Logical Table (`SRS Table 14`) | ORM Module (`backend/app/models/`) | Primary Key | Foreign Keys | Description & Field Notes |
| :--- | :--- | :--- | :--- | :--- |
| **`Users`** | `user.py` | `id` | — | Stores `name`, `email` (unique), `password_hash` (`NFR-04`), and `role` (`Registered User`, `Researcher`, `Administrator`; see `OI-03`). |
| **`Videos`** | `video.py` | `id` | `user_id -> Users.id` | Stores uploaded video metadata: `file_path`, processing `status` (`PENDING`, `PROCESSING`, `COMPLETED`, `FAILED`), `duration`, and `created_at`. |
| **`Video Analysis`** | `video.py` | `id` | `video_id -> Videos.id` | Stores `detector_version`, JSON/structured `vehicle_counts`, and estimated `traffic_level` (`Low`, `Medium`, `High`). |
| **`Intersections`** | `intersection.py` | `id` | — | Stores `name`, SUMO `network_config_path` (`simulation/networks/four_way_intersection/intersection.sumocfg`), and `phase_config` JSON. |
| **`Experiments`** | `experiment.py` | `id` | `user_id -> Users.id`, `intersection_id -> Intersections.id` | Central provenance table (`NFR-05`, `NFR-06`) storing `controller_type` (`fixed_time`, `rl`, `ga`), `scenario` (`low`, `medium`, `high`, `rush_hour`), random `seed`, and job `status`. |
| **`RL Models`** | `experiment.py` | `id` | `experiment_id -> Experiments.id` | Stores `algorithm` (`tabular_q_learning`), serialized `model_path` (`ml-engine/artifacts/rl_policies/`), and `training_parameters` JSON. |
| **`GA Runs`** | `experiment.py` | `id` | `experiment_id -> Experiments.id` | Stores `population_size`, `generations`, `mutation_rate`, and `best_plan` JSON (`ml-engine/artifacts/ga_best_plans/`). |
| **`Simulation Metrics`** | `simulation_metrics.py` | `id` | `experiment_id -> Experiments.id` | Stores measured traffic outcomes: `avg_waiting_time`, `avg_queue_length`, `throughput`, and `total_delay` (plus optional extended metrics from `SRS Table 17`: `max_waiting_time`, `completion_rate`). |

---

## 12. Machine Learning Model Design

### 12.1 Computer Vision Vehicle Detection & Density Estimation (`video_analysis/`)
- **Input:** MP4 traffic video stream (`VPR-01`).
- **Frame Sampling (`frame_extractor.py`):** Samples frames at a configurable interval (e.g., every $k$-th frame or target FPS) via OpenCV/FFmpeg to balance accuracy and processing speed.
- **Object Detection (`vehicle_detector.py`):** Applies a compatible pretrained object detector (Ultralytics YOLO is proposed in `SRS Table 5`, filtering for vehicle classes: car, bus, truck, motorcycle).
- **Multi-Object Tracking (`vehicle_tracker.py`):** Optional tracking step (`SRS Table 16, Step 4`) associating detections across frames to prevent double-counting stationary vehicles.
- **Counting & Density (`vehicle_counter.py`, `density_estimator.py`):** Counts vehicles within configured approach/lane regions (`VPR-05`) and classifies density into discrete traffic levels (`low`, `medium`, `high`) to inform simulation scenario selection.

### 12.2 Reinforcement Learning Controller Model (`reinforcement_learning/`)
- **Algorithm:** Tabular Q-Learning (`SRS Section 6.4.1`), with optional Deep Q-Network (DQN) extension if time and hardware permit.
- **State Space ($S$):** Discretized tuple rendered by `state_encoder.py` containing:
  1. Discretized queue-length bucket $(q_N, q_S, q_E, q_W)$ for each of the four incoming approaches.
  2. Current active green signal phase index $p \in \{0, 1, 2, 3\}$.
  3. Discretized elapsed time in current phase (or optional waiting time / flow category; `SRS Section 6.4.2`, `OI-07`).
- **Action Space ($A$):** Managed by `action_space.py`:
  - `Action 0 (Keep Phase):` Continue current green phase if elapsed time $< t_{\max}$.
  - `Action 1 (Switch Phase):` Transition to the next permitted green phase if elapsed time $\ge t_{\min}$, inserting the mandatory yellow and all-red clearance intervals (`ISR-04`).
- **Reward Function ($R$):** Implemented in `reward_function.py` (`SRS Section 6.4.4`):
  $$r_t = -(\alpha Q_t + \beta W_t)$$
  where $Q_t$ is total queue length at step $t$, $W_t$ is total/aggregated waiting time at step $t$, and $\alpha, \beta > 0$ are weighting constants documented per experiment (`OI-06`).
- **Bellman Q-Table Update (`q_learning_agent.py`):**
  $$Q(s_t, a_t) \leftarrow Q(s_t, a_t) + \eta \left[ r_t + \gamma \max_{a' \in A_{\text{legal}}(s_{t+1})} Q(s_{t+1}, a') - Q(s_t, a_t) \right]$$
  where $\eta$ is the learning rate and $\gamma$ is the discount factor.

### 12.3 Genetic Algorithm Signal Timing Model (`genetic_algorithm/`)
- **Chromosome Representation (`chromosome.py`):** Fixed-length integer/float vector encoding the green phase durations (in seconds) for the four permitted intersection phases:
  $$C = [g_1, g_2, g_3, g_4]$$
  For example, $[25, 35, 20, 30]$ seconds (`SRS Section 6.5.2`). Yellow and clearance intervals are held fixed as safety constants outside the chromosome.
- **Constraint Enforcement (`constraints.py`):** Every candidate chromosome must satisfy:
  $$g_{\min} \le g_i \le g_{\max} \quad \forall i \in \{1..4\}, \qquad C_{\min} \le \sum_{i=1}^{4} (g_i + y_i + r_{\text{clear},i}) \le C_{\max}$$
  Candidates violating bounds are repaired (clamped to $[g_{\min}, g_{\max}]$) or rejected (`SRS Section 6.5.3`, `OI-08`).
- **Fitness Function (`fitness_function.py`):** Evaluates each valid chromosome in SUMO and computes (`SRS Section 6.5.4`):
  $$F(C) = -(\alpha \bar{W} + \beta \bar{Q})$$
  where $\bar{W}$ is average vehicle waiting time and $\bar{Q}$ is average queue length across the simulation run (`OI-06`).

---

## 13. Algorithm Design and Behavioral Workflows

### Diagram 6: Activity Diagram — RL Training and GA Optimization Loops

This diagram contrasts the iterative control loop of Tabular Q-Learning (`training.py`) with the evolutionary generation loop of the Genetic Algorithm (`optimizer.py`).

```mermaid
%%{init: {
  "flowchart": {
    "nodeSpacing": 45,
    "rankSpacing": 65,
    "curve": "linear",
    "htmlLabels": true
  },
  "theme": "neutral"
}}%%
flowchart TB
    subgraph RL_Flow["A. Tabular Q-Learning Training Loop (training.py)"]
        direction TB
        RL_Start(["Start RL Training"]) --> RL_Init["Initialize Q-Table &<br/>Load SUMO Scenario"]
        RL_Init --> RL_Ep["Start Episode & Reset SUMO"]
        RL_Ep --> RL_Obs["Observe & Discretize<br/>Traffic State s_t"]
        RL_Obs --> RL_Act["Select Legal Action a_t<br/>(Epsilon-Greedy)"]
        RL_Act --> RL_Step["Apply Action via TraCI &<br/>Advance Simulation"]
        RL_Step --> RL_Rew["Observe s_{t+1} & Compute<br/>r_t = -(alpha*Q_t + beta*W_t)"]
        RL_Rew --> RL_Upd["Update Q(s_t, a_t)"]
        RL_Upd --> RL_Done{"Episode<br/>Complete?"}
        RL_Done -->|"No"| RL_Obs
        RL_Done -->|"Yes"| RL_MoreEp{"More<br/>Episodes?"}
        RL_MoreEp -->|"Yes"| RL_Ep
        RL_MoreEp -->|"No"| RL_Save(["Save Policy to<br/>artifacts/rl_policies/"])
    end

    subgraph GA_Flow["B. Genetic Algorithm Optimization Loop (optimizer.py)"]
        direction TB
        GA_Start(["Start GA Optimization"]) --> GA_Init["Generate Initial Population<br/>of Chromosomes [g1,g2,g3,g4]"]
        GA_Init --> GA_Val["Enforce Phase & Cycle<br/>Constraints (constraints.py)"]
        GA_Val --> GA_Sim["Evaluate Each Candidate<br/>in SUMO Simulation"]
        GA_Sim --> GA_Fit["Calculate Fitness Score<br/>F = -(alpha*W_bar + beta*Q_bar)"]
        GA_Fit --> GA_Stop{"Generation Limit<br/>Reached?"}
        GA_Stop -->|"No"| GA_Ops["Select Parents, Apply<br/>Crossover & Mutation"]
        GA_Ops --> GA_Val
        GA_Stop -->|"Yes"| GA_Save(["Save Best Plan to<br/>artifacts/ga_best_plans/"])
    end
```

**Explanation of Algorithmic Workflows (Diagram 6):**
- **Flow A (RL Training):** Executes an inner step-level interaction loop with SUMO via TraCI for each episode, updating $Q(s_t, a_t)$ after every decision interval, and an outer episode loop that decays exploration rate $\epsilon$ and saves the final policy artifact (`SDD Section 5.2`).
- **Flow B (GA Optimization):** Executes a population-based generational loop where each candidate chromosome $[g_1, g_2, g_3, g_4]$ is validated against timing bounds, evaluated over a complete SUMO simulation run to obtain $\bar{W}$ and $\bar{Q}$, ranked by fitness $F$, and evolved via selection, crossover, and mutation (`SDD Section 5.3`).

### Sequence Diagrams for Core System Interactions

To keep lifelines and message arrows completely legible, the system interactions are separated into three dedicated UML Sequence Diagrams.

#### Diagram 7A: Sequence Diagram — Traffic Video Upload and Analysis (`UC-01`)

```mermaid
%%{init: {
  "sequence": {
    "actorMargin": 60,
    "messageMargin": 35,
    "boxMargin": 10
  },
  "theme": "neutral"
}}%%
sequenceDiagram
    autonumber
    actor User as Registered User
    participant UI as React Frontend<br/>(VideoAnalysis.jsx)
    participant API as FastAPI Backend<br/>(videos.py / video_service.py)
    participant DB as MySQL Database<br/>(Videos & VideoAnalysis)
    participant Worker as Video Worker<br/>(video_worker.py)
    participant CV as CV Pipeline<br/>(video_analysis/)

    User->>UI: Select MP4 video & click Upload
    UI->>API: POST /api/videos (multipart/form-data)
    API->>API: Validate format (MP4), size & integrity (VPR-01, VPR-02)
    alt Invalid Video File
        API-->>UI: 400 Bad Request (Clear validation error)
        UI-->>User: Display error banner (AT-02)
    else Valid Video File
        API->>DB: INSERT Video (status="PENDING", file_path)
        DB-->>API: video_id
        API-->>UI: 201 Created {id: video_id, status: "PENDING"}
        UI->>API: POST /api/videos/{id}/analyze
        API->>DB: UPDATE Video SET status="PROCESSING"
        API->>Worker: Dispatch async analysis job (video_id)
        API-->>UI: 202 Accepted {job_id, status: "PROCESSING"}
        Worker->>CV: run_pipeline(file_path)
        CV->>CV: Extract frames -> Detect -> Track -> Count & Density
        CV-->>Worker: {vehicle_counts, traffic_level, annotated_frames}
        Worker->>DB: INSERT VideoAnalysis & UPDATE Video status="COMPLETED"
        UI->>API: GET /api/videos/{id}
        API->>DB: SELECT Video & VideoAnalysis
        API-->>UI: 200 OK {status: "COMPLETED", counts, density, frames}
        UI-->>User: Render annotated frames & traffic statistics (AT-03)
    end
```

**Explanation of Sequence Diagram 7A:**
- Demonstrates synchronous file validation (`VPR-01`, `VPR-02`) followed by non-blocking background frame extraction and vehicle detection (`NFR-09`).

#### Diagram 7B: Sequence Diagram — Traffic Simulation Execution (`UC-02`)

```mermaid
%%{init: {
  "sequence": {
    "actorMargin": 55,
    "messageMargin": 35,
    "boxMargin": 10
  },
  "theme": "neutral"
}}%%
sequenceDiagram
    autonumber
    actor User as Registered User
    participant UI as React Frontend<br/>(Simulation.jsx)
    participant API as FastAPI Backend<br/>(experiments.py / simulation_service.py)
    participant DB as MySQL Database<br/>(Experiments & Metrics)
    participant Worker as Simulation Worker<br/>(simulation_worker.py)
    participant Ctrl as Signal Controller<br/>(FixedTime / RL / GA)
    participant SUMO as SUMO Simulator<br/>(via TraCI)

    User->>UI: Configure scenario, controller, seed & click Run
    UI->>API: POST /api/experiments (intersection_id, controller_type, scenario, seed)
    API->>DB: INSERT Experiment (status="CREATED")
    DB-->>API: experiment_id
    API-->>UI: 201 Created {experiment_id}
    UI->>API: POST /api/experiments/{id}/run
    API->>DB: UPDATE Experiment SET status="RUNNING"
    API->>Worker: Dispatch simulation job (experiment_id)
    API-->>UI: 202 Accepted {experiment_id, status: "RUNNING"}

    Worker->>Ctrl: Initialize controller & validate phase constraints (ISR-04)
    Worker->>SUMO: Launch SUMO with intersection.sumocfg & seed
    loop Every Simulation Step (t = 1 .. T)
        SUMO-->>Ctrl: Read approach queues & waiting times via TraCI
        Ctrl->>Ctrl: select_action(state) & enforce clearance intervals
        Ctrl->>SUMO: Apply permitted signal phase via TraCI
        SUMO->>SUMO: simulationStep()
    end
    SUMO-->>Worker: Simulation completed (raw step logs)
    Worker->>Worker: Calculate waiting time, queue length, throughput, delay
    Worker->>DB: INSERT SimulationMetrics & UPDATE Experiment status="COMPLETED"

    UI->>API: GET /api/experiments/{id}/metrics
    API->>DB: SELECT Experiment & SimulationMetrics
    API-->>UI: 200 OK {metrics, configuration}
    UI-->>User: Display simulation results & charts (AT-04)
```

**Explanation of Sequence Diagram 7B:**
- Illustrates how `POST /api/experiments` and `POST /api/experiments/{id}/run` initiate an asynchronous SUMO simulation loop controlled via TraCI, guaranteeing `ISR-04` phase safety at every time step and storing reproducible metrics linked to `experiment_id` (`NFR-05`, `NFR-06`).

#### Diagram 7C: Sequence Diagram — RL Training, GA Optimization & Controller Comparison (`UC-03`, `UC-04`, `UC-05`)

```mermaid
%%{init: {
  "sequence": {
    "actorMargin": 55,
    "messageMargin": 35,
    "boxMargin": 10
  },
  "theme": "neutral"
}}%%
sequenceDiagram
    autonumber
    actor Res as User / Researcher
    participant UI as React Frontend<br/>(RL / GA / Comparison Pages)
    participant API as FastAPI Backend<br/>(rl.py / ga.py / reports.py)
    participant Worker as Training Worker<br/>(training_worker.py)
    participant ML as ML Engine<br/>(RL Trainer / GA Optimizer)
    participant DB as MySQL & Artifact Store

    Res->>UI: Configure RL episodes or GA parameters
    alt RL Training (UC-03)
        UI->>API: POST /api/experiments/{id}/train-rl
        API->>Worker: Dispatch RL training job
        API-->>UI: 202 Accepted {status: "TRAINING_RL"}
        Worker->>ML: train_rl(scenario, episodes, alpha, beta, seed)
        ML->>DB: Save policy to artifacts/rl_policies/ & insert RLModels
        Worker->>DB: Save evaluation metrics to SimulationMetrics
    else GA Optimization (UC-04)
        UI->>API: POST /api/experiments/{id}/optimize-ga
        API->>Worker: Dispatch GA optimization job
        API-->>UI: 202 Accepted {status: "OPTIMIZING_GA"}
        Worker->>ML: optimize_ga(scenario, pop_size, generations, mutation_rate, seed)
        ML->>DB: Save best plan to artifacts/ga_best_plans/ & insert GARuns
        Worker->>DB: Save evaluation metrics to SimulationMetrics
    end

    Res->>UI: Select Fixed-Time, RL & GA experiments to compare (UC-05)
    UI->>API: GET /api/experiments/compare?ids=1,2,3
    API->>DB: Fetch experiments & verify comparable scenario/duration
    API-->>UI: 200 OK {comparison_table, chart_series}
    Res->>UI: Click Export Report (CSV / PDF)
    UI->>API: GET /api/reports/{id}?format=pdf
    API-->>UI: 200 OK (application/pdf or text/csv stream)
```

**Explanation of Sequence Diagram 7C:**
- Shows how `UC-03` (RL training) and `UC-04` (GA optimization) execute asynchronously through `training_worker.py`, persist model artifacts and metrics, and feed directly into `UC-05` (`GET /api/experiments/compare` and `GET /api/reports/{id}`).

---

## 14. Traffic Simulation Integration

The SUMO simulation assets reside in `simulation/`:

- **Intersection Network (`simulation/networks/four_way_intersection/`):**
  - `intersection.nod.xml`: Defines the central four-way junction node and boundary nodes (`North`, `South`, `East`, `West`).
  - `intersection.edg.xml`: Defines incoming and outgoing road edges per approach (`ISR-01`, `ISR-02`).
  - `intersection.con.xml`: Defines lane-to-lane turning connections across the junction.
  - `traffic_lights.add.xml`: Defines the traffic light logic (`tlLogic`) with compatible non-conflicting green phases and mandatory yellow/all-red clearance phases (`ISR-04`).
  - `intersection.net.xml`: Compiled SUMO road network generated from nodes, edges, connections, and traffic lights.
  - `intersection.sumocfg`: Master SUMO configuration binding the network and route files.
- **Traffic Demand Routes (`simulation/routes/`):**
  - `low_traffic.rou.xml`, `medium_traffic.rou.xml`, `high_traffic.rou.xml`: Define vehicle arrival flows across the four approaches.
- **Scenario Definitions (`simulation/scenarios/`):**
  - `balanced_traffic.json`, `rush_hour.json`: High-level scenario parameter files mapping demand profiles and simulation settings.

---

## 15. API and Interface Design

The complete endpoint-by-endpoint specification, request/response schemas, status codes, and validation rules are documented in [docs/api_specification.md](api_specification.md). Below is the architectural summary of the 14 REST endpoints defined in `SRS Table 12`:

| Group | HTTP Method & Path | Backend Router Module (`backend/app/api/v1/`) | Service Module (`backend/app/services/`) |
| :--- | :--- | :--- | :--- |
| **Authentication** | `POST /api/auth/register` | `auth.py` | `auth_service.py` |
| **Authentication** | `POST /api/auth/login` | `auth.py` | `auth_service.py` |
| **Dashboard** | `GET /api/dashboard/summary` | `dashboard.py` | `simulation_service.py` |
| **Video** | `POST /api/videos` | `videos.py` | `video_service.py` |
| **Video** | `POST /api/videos/{id}/analyze` | `videos.py` | `video_service.py` |
| **Video** | `GET /api/videos/{id}` | `videos.py` | `video_service.py` |
| **Intersection & Sim** | `POST /api/intersections` | `intersections.py` | `simulation_service.py` |
| **Intersection & Sim** | `POST /api/experiments` | `experiments.py` | `simulation_service.py` |
| **Intersection & Sim** | `POST /api/experiments/{id}/run` | `simulations.py` | `simulation_service.py` |
| **Machine Learning** | `POST /api/experiments/{id}/train-rl` | `rl.py` | `rl_service.py` |
| **Machine Learning** | `POST /api/experiments/{id}/optimize-ga` | `genetic_algorithm.py` | `ga_service.py` |
| **Results & Reporting** | `GET /api/experiments/{id}/metrics` | `experiments.py` | `simulation_service.py` |
| **Results & Reporting** | `GET /api/experiments/compare` | `experiments.py` | `report_service.py` |
| **Results & Reporting** | `GET /api/reports/{id}` | `reports.py` | `report_service.py` |

---

## 16. Error Handling Design

To satisfy `NFR-03` (*"Failed video-processing or simulation jobs shall display an appropriate error message and support retry where feasible"*) and `VPR-02`:

1. **Synchronous API Validation Errors (`HTTP 400 / 422`):** FastAPI and Pydantic validate all incoming JSON payloads and uploaded file headers before job creation. Unsupported video formats, oversized files, or out-of-range GA/RL parameters return a structured JSON error payload (`{"detail": "...", "error_code": "..."}`) rendered by `frontend/src/components/common/ErrorMessage.jsx`.
2. **Asynchronous Worker Fault Isolation:** Each background worker (`video_worker.py`, `simulation_worker.py`, `training_worker.py`) wraps execution in a structured `try / except / finally` block:
   - On exception (e.g., corrupt video stream in FFmpeg or TraCI socket disconnect), the `finally` block terminates any child SUMO/FFmpeg process cleanly (`SDD Section 7.2`).
   - The worker updates `Videos.status` or `Experiments.status` to `FAILED` in MySQL and logs the traceback via `logging_config.py`.
   - The frontend polls the status endpoint, displays the failure reason, and enables a **Retry** action button (`NFR-03`).

---

## 17. Security Design

1. **Password Hashing (`NFR-04`):** `backend/app/core/security.py` hashes user passwords before persistence (`Users.password_hash`) and verifies credentials during `POST /api/auth/login`.
2. **Token-Based Endpoint Protection (`NFR-04`):** `backend/app/dependencies.py` validates bearer tokens on protected endpoints and injects the authenticated `User` context.
3. **File Upload Sanitization (`VPR-01`, `VPR-02`):** Uploaded filenames are sanitized and replaced with UUID-based storage paths via `ml-engine/src/traffic_ml/utils/file_utils.py`, preventing path-traversal attacks.
4. **Simulation Sandbox (`NFR-10`):** SUMO runs locally with no external network interfaces, ensuring complete isolation from real-world traffic infrastructure.

---

## 18. Performance Considerations

1. **Dashboard Responsiveness (`NFR-02`):** `GET /api/dashboard/summary` queries indexed summary columns in MySQL so normal dashboard pages load within the recommended 3-second target.
2. **Worker Offloading (`NFR-09`):** All CPU-intensive tasks (video frame detection, SUMO runs, RL episodes, GA generations) run asynchronously outside the HTTP request/response cycle.
3. **Bounded Search Spaces (`SRS Section 6.6`, `Table 20`):**
   - Video analysis samples frames at a configurable interval rather than processing every redundant frame of high-FPS footage.
   - RL uses a compact discretized state space (`tabular Q-learning`) for fast convergence on a single intersection.
   - GA bounds population size and generation count, and caches repeated chromosome evaluations where valid (`SRS Table 20`).

---

## 19. Deployment Design

As illustrated in [Architecture Diagram 7](architecture.md#12-deployment-architecture), the system is designed for deployment on a standard development/evaluation workstation (or via `docker-compose.yml` in a later phase):

- **Frontend Container / Process:** Node.js + Vite serving the React SPA.
- **Backend Container / Process:** Python + Uvicorn serving FastAPI (`backend/app/main.py`).
- **Worker Container / Process:** Python background worker executing `backend/app/workers/` with local access to the `sumo` binary, FFmpeg, `datasets/`, and `ml-engine/artifacts/`.
- **Database Container / Process:** MySQL 8.x initialized with `database/schema.sql` and `database/seed.sql`.

---

## 20. Design Decisions and Trade-Offs

1. **Initial Implementation Order (`SDD DOCX Section 12`):**
   The system is designed to be built incrementally in 10 verifiable steps:
   1. Install and verify SUMO and TraCI.
   2. Build the four-way intersection and traffic-light program.
   3. Create traffic routes and at least one repeatable demand scenario.
   4. Run the fixed-time baseline and save metrics.
   5. Add the RL controller.
   6. Add GA timing optimization.
   7. Implement video analysis.
   8. Build the FastAPI backend and persistence.
   9. Build the React frontend.
   10. Integrate, test, and document the complete system.
2. **Design Limitations (`SDD DOCX Section 13`):**
   - The initial implementation targets a single simulated four-way intersection.
   - Real-world traffic videos vary in camera angle, lighting, occlusion, and vehicle density; therefore, video-derived estimates are treated as empirical observations rather than exact closed-loop ground truth.
   - The system reports measured experimental outcomes rather than assuming that RL or GA always outperforms fixed-time control.

---

## 21. Future Enhancements

Derived from [SRS Section 11.2](SRS.md#112-optional-items):

1. **Deep Q-Network (DQN) Extension:** Extend `reinforcement_learning/` with a neural-network Q-function approximator to handle continuous, high-dimensional traffic state representations.
2. **Multi-Intersection Corridor Control:** Expand `simulation/networks/` from an isolated four-way intersection to a coordinated multi-intersection arterial grid.
3. **Distributed Celery + Redis Task Queue:** Upgrade the initial Python background worker to a distributed Celery + Redis worker cluster for parallel GA candidate evaluations.
4. **Advanced Multi-Object Tracking:** Integrate ByteTrack or DeepSORT in `vehicle_tracker.py` for lane-specific turning-movement counts.

---

## Appendix A — Design Notes

*(Preserved from `ITSOS_Software_Design_Document.docx`)*

The main use-case diagram ([Diagram 1](#diagram-1-uml-use-case-diagram)) identifies user-facing capabilities. The simulation and video-analysis workflow diagrams ([SRS Figure 3](SRS.md#figure-3-simulation-and-controller-execution-workflow), [SRS Figure 4](SRS.md#figure-4-traffic-video-analysis-workflow), and [Diagram 6](#diagram-6-activity-diagram--rl-training-and-ga-optimization-loops)) show the sequence of major processing activities. Detailed textual use-case specifications are maintained in [docs/use_cases.md](use_cases.md) with identifiers, actors, preconditions, triggers, main flows, alternative flows, exception flows, postconditions, and business rules.

---

## Appendix B — Items to Confirm Before Final Submission

*(Preserved and cross-referenced with `ITSOS_Software_Design_Document.docx` and `SRS Appendix B`)*

1. Confirm final cover page details (populated with `Hasaan Akbar SP24-BSE-061`, `Mansoor Ali Khan SP24-BSE-059`, `Mrs. Naima Javed`, `COMSATS University, Islamabad`; `OI-01`, `OI-15`).
2. Confirm whether authentication (`FR-01`, `NFR-04`) is fully enabled in the initial implementation milestone or staged after core simulation verification.
3. Finalize the pretrained vehicle detector model after environment and licensing testing (`OI-16`).
4. Finalize the Q-learning state discretization bins, legal action set, and reward weights $\alpha, \beta$ (`OI-06`, `OI-07`).
5. Finalize the GA fitness formula weights and green/cycle timing bounds (`OI-04`, `OI-06`, `OI-08`).
6. Confirm whether a dedicated Celery/Redis background-job queue is needed beyond a standard Python worker process (`OI-16`).
7. Review all diagrams against the final implemented SUMO phase plan (`traffic_lights.add.xml`) and implemented application features during Phase 6.

