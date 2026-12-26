# Intelligent Traffic Signal Optimization System (ITSOS)

*A Web-Based Machine Learning Application for Traffic Simulation and Signal Optimization Using Reinforcement Learning and Genetic Algorithms*

---

## Table of Contents

1. [Project Title](#1-project-title)
2. [Project Overview](#2-project-overview)
3. [Problem Statement](#3-problem-statement)
4. [Project Objectives](#4-project-objectives)
5. [Proposed Solution](#5-proposed-solution)
6. [Key Features](#6-key-features)
7. [System Architecture Overview](#7-system-architecture-overview)
8. [Machine Learning and Optimization Approach](#8-machine-learning-and-optimization-approach)
9. [SUMO Traffic Simulation Integration](#9-sumo-traffic-simulation-integration)
10. [Technology Stack](#10-technology-stack)
11. [Project Directory Structure](#11-project-directory-structure)
12. [Installation Prerequisites](#12-installation-prerequisites)
13. [Environment Setup](#13-environment-setup)
14. [Installation Instructions](#14-installation-instructions)
15. [Configuration](#15-configuration)
16. [How to Run the Project](#16-how-to-run-the-project)
17. [How to Run the Simulation](#17-how-to-run-the-simulation)
18. [How to Execute the ML / Optimization Pipeline](#18-how-to-execute-the-ml--optimization-pipeline)
19. [Testing Instructions](#19-testing-instructions)
20. [Sample Results](#20-sample-results)
21. [Documentation Index](#21-documentation-index)
22. [Team Members and Academic Supervision](#22-team-members-and-academic-supervision)
23. [Project Status](#23-project-status)
24. [Future Enhancements](#24-future-enhancements)
25. [License and Dataset Usage Terms](#25-license-and-dataset-usage-terms)

---

## 1. Project Title

**Intelligent Traffic Signal Optimization System (ITSOS)**  
*BS Software Engineering — 6th Semester Project*  
*Department of Computer Science, COMSATS University, Islamabad*

---

## 2. Project Overview

The **Intelligent Traffic Signal Optimization System (ITSOS)** is a web-based research, simulation, and machine learning platform designed to analyze urban traffic conditions and evaluate intelligent traffic signal timing strategies at a simulated four-way road intersection.

ITSOS integrates **Computer Vision** (for traffic video vehicle counting and density estimation), **SUMO (Simulation of Urban MObility)** via **TraCI** (for microscopic intersection simulation), **Reinforcement Learning (Tabular Q-Learning)**, and **Genetic Algorithms (GA)** with a **FastAPI** backend, **MySQL** relational database, and **React + Vite** web dashboard. The system enables users and researchers to upload traffic videos, configure traffic-demand scenarios, train and optimize signal controllers, and rigorously benchmark adaptive/evolutionary strategies against a conventional **Fixed-Time Baseline Controller**.

---

## 3. Problem Statement

Traditional urban traffic signals rely on predefined, static timing schedules regardless of actual traffic demand across competing approaches. Under fluctuating or asymmetric traffic volumes, static schedules cause unnecessary vehicle waiting times, long approach queues, increased total delay, and inefficient green-time utilization.

Evaluating adaptive signal controllers directly on live public roads is unsafe and impractical for academic research. Therefore, a controlled, reproducible software environment is required to observe traffic patterns from video data, simulate microscopic intersection dynamics, train intelligent controllers, and compare their performance using objective traffic engineering metrics.

---

## 4. Project Objectives

As defined in [SRS Section 1.3](docs/SRS.md#13-project-objectives), the primary objectives of ITSOS are:

1. To analyze traffic videos and estimate vehicle counts and traffic density.
2. To develop a configurable traffic simulation of a four-way intersection in SUMO.
3. To implement a Fixed-Time traffic signal controller as a baseline reference.
4. To implement a Reinforcement Learning-based adaptive traffic signal controller (Tabular Q-Learning).
5. To implement a Genetic Algorithm-based signal timing optimizer.
6. To compare the performance of all three controllers under identical traffic scenarios and random seeds.
7. To develop a React-based web dashboard for simulation management, monitoring, and visualization.
8. To generate structured evaluation reports in CSV and PDF formats.
9. To maintain complete experiment history and support reproducible evaluations.
10. To identify which controller performs best under different simulated traffic conditions (`low`, `medium`, `high`, and `rush_hour`).

---

## 5. Proposed Solution

ITSOS provides an end-to-end, modular platform consisting of four integrated pillars:

1. **Empirical Traffic Video Observation (`ml-engine/src/traffic_ml/video_analysis/`):** Extracts frames from uploaded MP4 videos using OpenCV and FFmpeg, detects and counts vehicles using a pretrained object detector (e.g., Ultralytics YOLO), and estimates traffic density levels to inform simulation scenario selection.
2. **Microscopic Four-Way Intersection Simulation (`simulation/`):** Models a four-way urban intersection (`north`, `south`, `east`, `west` approaches) in SUMO, coupled to Python controllers via TraCI while enforcing strict phase compatibility and yellow/all-red clearance intervals (`ISR-04`).
3. **Multi-Controller Optimization Engine (`ml-engine/src/traffic_ml/`):**
   - **Fixed-Time Controller:** Reference baseline with static green durations.
   - **Reinforcement Learning Controller:** Tabular Q-learning agent that observes discretized approach queues and active phases, selects legal phase actions, and maximizes reward $r_t = -(\alpha Q_t + \beta W_t)$.
   - **Genetic Algorithm Controller:** Evolutionary optimizer that searches for optimal green-duration chromosomes $[g_1, g_2, g_3, g_4]$ using SUMO fitness evaluations $F = -(\alpha \bar{W} + \beta \bar{Q})$.
4. **Web Management & Reporting Suite (`frontend/` & `backend/`):** A React + Vite SPA communicating with a FastAPI REST server, asynchronous background workers, and MySQL database to manage runs, compare controllers with Recharts, and export CSV/PDF reports.

---

## 6. Key Features

- **User Registration & Authentication (`FR-01`, `NFR-04`):** Secure account registration and token-based login.
- **Interactive Dashboard (`FR-02`, `WP-01`):** Summary cards for processed videos, completed simulations, recent experiments, and best-performing controller identification.
- **Traffic Video Upload & Computer Vision Analysis (`FR-03` to `FR-06`, `WP-02`):** MP4 validation, background frame extraction, vehicle detection/counting, traffic density estimation, and annotated frame preview.
- **Configurable Four-Way Intersection Simulator (`FR-07`, `FR-13`, `WP-03`):** Selection of low, medium, high, and rush-hour demand scenarios, random seeds, and live phase/queue monitoring.
- **Tabular Q-Learning RL Training (`FR-09`, `WP-04`):** Configurable episode training, reward tracking, and policy persistence (`ml-engine/artifacts/rl_policies/`).
- **Genetic Algorithm Signal Optimization (`FR-10`, `WP-05`):** Configurable population size, generation limits, mutation rate, fitness progression tracking, and best timing plan storage (`ml-engine/artifacts/ga_best_plans/`).
- **Multi-Controller Comparison & CSV/PDF Reporting (`FR-11`, `FR-12`, `FR-14`, `FR-15`, `WP-06`):** Side-by-side comparison of Average Waiting Time, Average Queue Length, Total Delay, Throughput, Maximum Waiting Time, and Completion Rate, with one-click CSV and PDF export.

---

## 7. System Architecture Overview

ITSOS follows a **6-Layer Modular Architecture** with asynchronous background workers for long-running simulation, training, and video-processing tasks. For the complete architectural specification, see [docs/architecture.md](docs/architecture.md).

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
flowchart LR
    Browser["<b>React + Vite Frontend</b><br/>(frontend/)<br/>Pages WP-01..WP-06"]
    API["<b>FastAPI Backend</b><br/>(backend/app/)<br/>14 REST Endpoints"]
    Workers["<b>Background Workers</b><br/>(backend/app/workers/)<br/>Video, Sim & Training"]
    MLEngine["<b>ML & CV Engine</b><br/>(ml-engine/src/traffic_ml/)<br/>CV, Q-Learning, GA, Eval"]
    SUMO["<b>SUMO Simulator</b><br/>(simulation/)<br/>TraCI Control Interface"]
    Storage[("<b>MySQL & Local Store</b><br/>(database/ & artifacts/)<br/>Metadata, Videos, Models")]

    Browser <-->|"REST JSON / Multipart"| API
    API <-->|"SQL / ORM"| Storage
    API -->|"Async Job Dispatch"| Workers
    Workers --> MLEngine
    MLEngine <-->|"TraCI Socket"| SUMO
    Workers --> Storage
    MLEngine --> Storage
```

**Architecture Summary:**
- **Presentation Layer (`frontend/`):** React, Vite, Tailwind CSS, and Recharts.
- **Application Layer (`backend/app/`):** FastAPI routers, Pydantic schemas, domain services, and SQLAlchemy repositories.
- **Worker Layer (`backend/app/workers/`):** Non-blocking background execution of video analysis, SUMO simulations, RL training, and GA optimization (`NFR-09`).
- **ML & CV Engine (`ml-engine/`):** Modular Python package implementing computer vision, tabular Q-learning, genetic algorithms, traffic controllers, and evaluation metrics.
- **Simulation Layer (`simulation/`):** SUMO four-way intersection network and traffic demand route configurations accessed via TraCI.
- **Data Layer (`database/`, `datasets/`, `ml-engine/artifacts/`):** MySQL relational database (`8` core tables) paired with local filesystem storage for large binary artifacts.

---

## 8. Machine Learning and Optimization Approach

1. **Computer Vision Video Analysis (`ml-engine/src/traffic_ml/video_analysis/`):**
   - Samples frames from uploaded MP4 videos via OpenCV/FFmpeg (`frame_extractor.py`).
   - Runs a pretrained object detector (`vehicle_detector.py`) and optional multi-object tracker (`vehicle_tracker.py`).
   - Estimates approach vehicle counts (`vehicle_counter.py`) and traffic density levels (`density_estimator.py`) to guide simulation scenario configuration (`SRS Section 6.1`).
2. **Reinforcement Learning Controller (`ml-engine/src/traffic_ml/reinforcement_learning/`):**
   - Uses **Tabular Q-Learning** (`q_learning_agent.py`) over a discretized state representation (`state_encoder.py`) encoding approach queue lengths, active signal phase, and elapsed phase duration.
   - Selects legal signal phase actions (`action_space.py`) that respect minimum/maximum green durations and yellow/clearance intervals (`ISR-04`).
   - Optimizes the step reward function (`reward_function.py`):
     $$r_t = -(\alpha Q_t + \beta W_t)$$
     where $Q_t$ is total queue length and $W_t$ is total waiting time at time step $t$.
3. **Genetic Algorithm Optimizer (`ml-engine/src/traffic_ml/genetic_algorithm/`):**
   - Encodes candidate green durations for the four intersection phases as a chromosome $C = [g_1, g_2, g_3, g_4]$ (`chromosome.py`).
   - Validates and repairs/rejects candidates against phase timing bounds (`constraints.py`).
   - Evaluates each candidate in SUMO (`fitness_function.py`) using fitness score:
     $$F = -(\alpha \bar{W} + \beta \bar{Q})$$
     where $\bar{W}$ is average waiting time and $\bar{Q}$ is average queue length, evolving populations via selection, crossover, and mutation (`optimizer.py`).

---

## 9. SUMO Traffic Simulation Integration

The microscopic traffic simulation environment resides in `simulation/`:

- **Intersection Network (`simulation/networks/four_way_intersection/`):** Models a four-way urban road intersection (`north`, `south`, `east`, `west` approaches) via `intersection.nod.xml`, `intersection.edg.xml`, `intersection.con.xml`, `traffic_lights.add.xml`, `intersection.net.xml`, and `intersection.sumocfg`.
- **Traffic Demand Scenarios (`simulation/routes/` & `simulation/scenarios/`):** Provides repeatable low (`low_traffic.rou.xml`), medium (`medium_traffic.rou.xml`), high (`high_traffic.rou.xml`), balanced (`balanced_traffic.json`), and rush-hour (`rush_hour.json`) traffic flows.
- **TraCI Runtime Control:** Python controllers (`base_controller.py`, `fixed_time_controller.py`, `rl_controller.py`, `ga_controller.py`) connect to SUMO over TraCI to observe lane queues/waiting times and actuate signal phases safely (`ISR-04`).

---

## 10. Technology Stack

| Category | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React, Vite, Tailwind CSS, Recharts | Web UI (`WP-01` to `WP-06`), responsive styling, and interactive performance charts. |
| **Backend API** | Python, FastAPI, Pydantic, SQLAlchemy | REST API endpoints (`SRS Table 12`), schema validation, and ORM persistence. |
| **Database** | MySQL | Relational storage for users, videos, intersections, experiments, models, and metrics (`SRS Table 14`). |
| **Traffic Simulator** | Eclipse SUMO & TraCI | Microscopic four-way road network simulation and Python runtime signal control. |
| **Computer Vision** | OpenCV, FFmpeg, Ultralytics YOLO (or compatible detector) | Video frame extraction, vehicle detection, optional tracking, and counting. |
| **Reinforcement Learning** | Python Tabular Q-Learning (Gymnasium / SUMO-RL optional) | Adaptive traffic signal control policy learning. |
| **Genetic Algorithm** | Custom Python GA or DEAP | Evolutionary search for signal green-duration plans. |
| **Background Workers** | Python Worker Process (Celery + Redis optional) | Asynchronous execution of long-running simulation, training, and CV jobs (`NFR-09`). |
| **Reporting & Testing** | Pandas, PDF Library, `pytest` | CSV/PDF experiment report export and automated testing. |

---

## 11. Project Directory Structure

The repository strictly follows the approved architectural directory tree (`62` directories and `173` placeholder files):

```text
Intelligent-Traffic-Signal-Optimization/
│
├── ml-engine/                      # Machine Learning and optimization
│   ├── src/
│   │   └── traffic_ml/
│   │       ├── __init__.py
│   │       ├── config.py
│   │       ├── video_analysis/     # video_loader, frame_extractor, vehicle_detector, tracker, counter, density, visualization
│   │       ├── reinforcement_learning/ # state_encoder, action_space, reward_function, q_learning_agent, training, evaluation, policy_manager
│   │       ├── genetic_algorithm/  # chromosome, population, fitness_function, selection, crossover, mutation, constraints, optimizer, evaluation
│   │       ├── controllers/        # base_controller, fixed_time_controller, rl_controller, ga_controller
│   │       ├── evaluation/         # metrics, benchmark, comparison, report_generator
│   │       └── utils/              # logging_config, random_seed, file_utils
│   ├── scripts/                    # analyze_video.py, train_rl.py, optimize_ga.py, evaluate_controller.py, compare_controllers.py
│   ├── notebooks/                  # 01_video_exploration, 02_vehicle_count_validation, 03_rl_experiments, 04_ga_experiments
│   ├── artifacts/                  # rl_policies/, detector_models/, ga_best_plans/
│   ├── tests/
│   ├── pyproject.toml
│   └── README.md
│
├── backend/                        # FastAPI web server
│   ├── app/
│   │   ├── api/v1/                 # auth, dashboard, videos, intersections, simulations, rl, genetic_algorithm, experiments, reports
│   │   ├── schemas/                # auth, video, intersection, experiment, metrics
│   │   ├── models/                 # user, video, intersection, experiment, simulation_metrics
│   │   ├── services/               # auth_service, video_service, simulation_service, rl_service, ga_service, report_service
│   │   ├── repositories/           # user_repository, video_repository, experiment_repository
│   │   ├── db/                     # session.py, base.py, migrations/
│   │   ├── core/                   # config.py, security.py, logging_config.py
│   │   └── workers/                # video_worker.py, simulation_worker.py, training_worker.py
│   ├── tests/
│   ├── .env.example
│   ├── requirements.txt
│   └── README.md
│
├── frontend/                       # React web application (Vite)
│   ├── public/                     # favicon.svg, images/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/             # common/, dashboard/, video/, simulation/, results/
│   │   ├── pages/                  # Login, Register, Dashboard, VideoAnalysis, Intersections, Simulation, RLTraining, GAOptimization, Experiments, Comparison, Reports
│   │   ├── layouts/                # AuthLayout.jsx, DashboardLayout.jsx
│   │   ├── hooks/                  # useAuth.js, useExperiments.js, useSimulation.js
│   │   ├── services/               # apiClient.js, authApi.js, videoApi.js, simulationApi.js, experimentApi.js, reportApi.js
│   │   ├── context/                # AuthContext.jsx
│   │   ├── utils/                  # formatters.js, validation.js
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── .env.example
│   ├── package.json
│   ├── vite.config.js
│   └── README.md
│
├── simulation/                     # SUMO simulation files
│   ├── networks/four_way_intersection/ # intersection.net.xml, .sumocfg, .nod.xml, .edg.xml, .con.xml, traffic_lights.add.xml
│   ├── routes/                     # low_traffic.rou.xml, medium_traffic.rou.xml, high_traffic.rou.xml
│   ├── scenarios/                  # rush_hour.json, balanced_traffic.json
│   └── README.md
│
├── datasets/                       # manifests/dataset_sources.csv, samples/, raw/, processed/
├── database/                       # schema.sql, seed.sql
├── tests/                          # integration/, end_to_end/, performance/
├── docs/                           # SRS.md, SDD.md, architecture.md, api_specification.md, use_cases.md, test_plan.md, and source DOCX/PDF files
├── .gitignore
├── .env.example
├── README.md
└── docker-compose.yml
```

---

## 12. Installation Prerequisites

Before setting up and running the components (as they are implemented across Phases 2–5), ensure the following prerequisites are installed on the development machine:

1. **Python:** Python `3.10+` with `pip` and `venv` *(exact version to be pinned in `ml-engine/pyproject.toml` during Phase 2)*.
2. **Node.js:** Node.js `18+` and `npm` (for building and serving the React + Vite frontend).
3. **Eclipse SUMO:** SUMO traffic simulator (`sumo` and `sumo-gui` binaries) installed and added to the system `PATH`, with the `SUMO_HOME` environment variable set (`https://sumo.dlr.de/docs/Installing/index.html`).
4. **MySQL Server:** MySQL `8.x` running locally or accessible via TCP port `3306`.
5. **FFmpeg:** Installed and available on the system `PATH` for video preprocessing and frame extraction.
6. **Web Browser:** Current desktop version of **Google Chrome** or **Microsoft Edge** (`NFR-08`).

---

## 13. Environment Setup

> **Current Implementation Note:** In the current project milestone (**Phase 1 Complete**), the configuration files (`.env.example`, `backend/.env.example`, `frontend/.env.example`, `backend/requirements.txt`, `ml-engine/pyproject.toml`, `frontend/package.json`) exist as empty (`0-byte`) placeholder files. The commands below document the planned environment setup workflow for Phases 2–5.

1. **Clone the Repository and Enter the Project Root:**
   ```powershell
   cd "d:\My Items\mydocx\6th semester\All Labs\ML Fundamentals Lab\Project\Intelligent-Traffic-Signal-Optimization"
   ```
2. **Create and Activate a Python Virtual Environment:**
   ```powershell
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   ```
3. **Verify `SUMO_HOME` Environment Variable:**
   ```powershell
   echo $env:SUMO_HOME
   sumo --version
   ```

---

## 14. Installation Instructions

*(Planned commands once dependencies are populated in `backend/requirements.txt`, `ml-engine/pyproject.toml`, and `frontend/package.json` in Phases 2–5)*:

1. **Install ML Engine Package (Editable Mode):**
   ```powershell
   pip install -e ./ml-engine
   ```
2. **Install FastAPI Backend Dependencies:**
   ```powershell
   pip install -r ./backend/requirements.txt
   ```
3. **Install React Frontend Dependencies:**
   ```powershell
   cd ./frontend
   npm install
   cd ..
   ```
4. **Initialize MySQL Database Schema and Seed Data:**
   ```powershell
   mysql -u root -p < ./database/schema.sql
   mysql -u root -p < ./database/seed.sql
   ```

---

## 15. Configuration

Copy the environment template files once populated:

```powershell
Copy-Item .env.example .env
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env
```

Key environment variables to configure (per [docs/api_specification.md Section 4](docs/api_specification.md#4-base-url-and-environment-configuration)):
- `MYSQL_URL`: MySQL connection string for the 8 core tables in `database/schema.sql`.
- `SECRET_KEY`: Cryptographic signing key for authentication tokens (`NFR-04`).
- `SUMO_HOME`: Path to local Eclipse SUMO installation.
- `VITE_API_BASE_URL`: Backend REST API base URL (e.g., `http://localhost:8000/api`).

---

## 16. How to Run the Project

*(Planned execution commands for Phase 5 integration)*:

1. **Start the FastAPI Backend Server (`backend/app/main.py`):**
   ```powershell
   uvicorn backend.app.main:app --reload --host 0.0.0.0 --port 8000
   ```
2. **Start the Background Worker Process (`backend/app/workers/`):**
   *(Exact worker entry command pending confirmation under Open Issue `OI-16` — Python worker vs. Celery/Redis).*
3. **Start the React + Vite Development Server (`frontend/`):**
   ```powershell
   cd ./frontend
   npm run dev
   ```

---

## 17. How to Run the Simulation

Once `simulation/networks/four_way_intersection/intersection.sumocfg` and the route files in `simulation/routes/` are populated in **Phase 3**:

- **Headless SUMO Execution:**
  ```powershell
  sumo -c simulation/networks/four_way_intersection/intersection.sumocfg
  ```
- **Visual GUI SUMO Execution:**
  ```powershell
  sumo-gui -c simulation/networks/four_way_intersection/intersection.sumocfg
  ```

---

## 18. How to Execute the ML / Optimization Pipeline

The `ml-engine/scripts/` directory defines five standalone CLI scripts (currently placeholder files, to be implemented in Phases 2–4):

1. **Analyze a Traffic Video (`UC-01`):**
   ```powershell
   python ml-engine/scripts/analyze_video.py
   ```
2. **Train the Tabular Q-Learning RL Controller (`UC-03`):**
   ```powershell
   python ml-engine/scripts/train_rl.py
   ```
3. **Optimize Signal Timings with the Genetic Algorithm (`UC-04`):**
   ```powershell
   python ml-engine/scripts/optimize_ga.py
   ```
4. **Evaluate a Single Controller in SUMO (`UC-02`):**
   ```powershell
   python ml-engine/scripts/evaluate_controller.py
   ```
5. **Compare All Three Controllers Across Scenarios (`UC-05`):**
   ```powershell
   python ml-engine/scripts/compare_controllers.py
   ```

---

## 19. Testing Instructions

For the complete test strategy, acceptance test suite (`AT-01` to `AT-10`), and planned test cases, see [docs/test_plan.md](docs/test_plan.md).

*(Planned test execution commands once `ml-engine/tests/`, `backend/tests/`, and `tests/` are implemented)*:

```powershell
# Run ML Engine unit tests
pytest ml-engine/tests/

# Run Backend API and service unit tests
pytest backend/tests/

# Run Integration, End-to-End, and Performance tests
pytest tests/
```

---

## 20. Sample Results

> **No Fabricated Results:** In accordance with strict academic and engineering integrity ([SRS Section 9.2](docs/SRS.md#92-research-success-criteria) and [Test Plan Section 22](docs/test_plan.md#22-expected-results-and-baseline-vs-intelligent-comparison-protocol)), no experimental metrics or congestion reduction percentages are claimed prior to executing the simulations. Actual experimental benchmarks comparing the **Fixed-Time Controller**, **Tabular Q-Learning RL Controller**, and **Genetic Algorithm Controller** across `low`, `medium`, and `high` traffic scenarios will be recorded and published here during **Phase 5 and Phase 6**.

---

## 21. Documentation Index

All project documentation is located in the `docs/` directory and is cross-referenced for full traceability:

### Markdown Documentation Suite

- **[Software Requirements Specification (SRS)](docs/SRS.md)** — Complete IEEE-style requirements (`FR-01` to `FR-16`, `VPR-01` to `VPR-07`, `ISR-01` to `ISR-04`, `WP-01` to `WP-06`, `NFR-01` to `NFR-10`), data entities, ML formulations, traceability matrix, and open issues (`OI-01` to `OI-16`).
- **[Software Design Document (SDD)](docs/SDD.md)** — Detailed architectural, component, class (`UML Class Diagrams`), database (`ERD`), algorithmic (`Activity Diagrams`), and interaction (`UML Sequence Diagrams`) design.
- **[System Architecture Document](docs/architecture.md)** — System context, 6-layer architecture, module responsibility tables, data flow (`DFD`), ML pipeline, TraCI simulation integration, and deployment diagrams.
- **[REST API Specification](docs/api_specification.md)** — Comprehensive specification for all 14 proposed REST API endpoints (`SRS Table 12`), DTO schemas, validation rules, and example requests/responses.
- **[Use Case Specification](docs/use_cases.md)** — Actor catalog, UML use case diagrams, and detailed 12-field specifications for `UC-01` through `UC-05` plus supplementary proposed use cases `UC-06` through `UC-09`.
- **[Software Test Plan (STP)](docs/test_plan.md)** — Multi-level testing strategy, CV & traffic evaluation metrics, executed structural verification (`TV-STRUCT-01`), formal acceptance tests (`AT-01` to `AT-10`), and supplementary test cases (`TC-*`).

### Original Authoritative Source Documents (Preserved in `docs/`)

- **[Original SRS Word Document](docs/SP24-BSE-061,059%20%5BHasaan%20Akbar,%20Mansoor%20Ali%20Khan%29%20%28ITSOS_SRS%29.docx)**
- **[Original SRS PDF Document](docs/SP24-BSE-061,059%20%5BHasaan%20Akbar,%20Mansoor%20Ali%20Khan%29%20%28ITSOS_SRS%29.pdf)**
- **[Original SDD Word Document](docs/ITSOS_Software_Design_Document.docx)**

---

## 22. Team Members and Academic Supervision

| Role | Name | Registration / Details |
| :--- | :--- | :--- |
| **Team Member 1** | **Hasaan Akbar** | `SP24-BSE-061` |
| **Team Member 2** | **Mansoor Ali Khan** | `SP24-BSE-059` |
| **Project Supervisor** | **Mrs. Naima Javed** | Course Instructor / Supervisor |
| **Department & University** | **Department of Computer Science** | COMSATS University, Islamabad |

---

## 23. Project Status

The project follows the 6-phase incremental development plan defined in [SRS Section 12.1 (Table 21)](docs/SRS.md#121-development-phases):

| Phase | Milestone Description | Current Status |
| :--- | :--- | :--- |
| **Phase 1** | **Project Structure & Documentation Suite** (Directory skeleton of `62` directories & `173` placeholder files; complete SRS, SDD, Architecture, API, Use Cases, and Test Plan documentation) | **Completed** |
| **Phase 2** | **Video Analysis Module** (Video upload, frame extraction, vehicle detection, counting, and validation) | **Planned (Next Phase)** |
| **Phase 3** | **SUMO Simulator & Fixed-Time Baseline Controller** (Four-way intersection, signal phases, low/medium/high scenarios, baseline metrics) | **Planned** |
| **Phase 4** | **Reinforcement Learning & Genetic Algorithm Controllers** (Tabular Q-learning, GA optimization, constraint validation, simulation evaluation) | **Planned** |
| **Phase 5** | **Full-Stack Integration & Evaluation** (FastAPI backend, MySQL persistence, React frontend, controller comparison charts, CSV/PDF reports) | **Planned** |
| **Phase 6** | **System Acceptance Testing & Final Demonstration** (`AT-01` to `AT-10` execution, defect resolution, final report) | **Planned** |

---

## 24. Future Enhancements

- **Deep Q-Network (DQN) Controller:** Extend tabular Q-learning to handle continuous, high-dimensional traffic state vectors (`SRS Section 11.2`).
- **Multi-Intersection Arterial Grid:** Expand from a single four-way intersection to coordinated green-wave corridors.
- **Distributed Celery + Redis Worker Queue:** Parallelize multi-generation GA candidate evaluations across worker processes.
- **Turn-Movement Trajectory Analysis:** Incorporate multi-object tracking (`vehicle_tracker.py`) for lane-specific turning ratios.

---

## 25. License and Dataset Usage Terms

- **Repository License:** No open-source software license file is currently defined for this academic semester project repository. All rights remain with the authors and COMSATS University, Islamabad unless a license is explicitly added.
- **External Dataset & Model Licensing ([SRS Section 5.2](docs/SRS.md#52-use-of-publicly-available-videos)):** Any third-party traffic datasets (such as AI City Challenge or BDD100K) and pretrained object detection models (such as Ultralytics YOLO) used during experimentation must strictly follow their respective academic and redistribution licenses.
