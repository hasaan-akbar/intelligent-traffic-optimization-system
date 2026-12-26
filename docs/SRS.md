# Software Requirements Specification (SRS)
## Intelligent Traffic Signal Optimization System (ITSOS)

*A Web-Based Machine Learning Application for Traffic Simulation and Signal Optimization Using Reinforcement Learning and Genetic Algorithms*

---

## Document Control

### Document Information

| Field | Details |
| :--- | :--- |
| **Project Title** | Intelligent Traffic Signal Optimization System |
| **Project Abbreviation** | ITSOS |
| **Document Title** | Software Requirements Specification (SRS) |
| **Document Version** | 1.0 |
| **Document Status** | Proposed for Academic Approval |
| **Project Type** | Web-Based Machine Learning Application |
| **Academic Level** | BS Software Engineering — 6th Semester Project *(see OI-15)* |
| **Authors** | Hasaan Akbar (`SP24-BSE-061`), Mansoor Ali Khan (`SP24-BSE-059`) |
| **Supervisor** | Mrs. Naima Javed |
| **Department & Institution** | Department of Computer Science, COMSATS University, Islamabad |
| **Core Techniques** | Reinforcement Learning (RL) and Genetic Algorithms (GA) |
| **Input Data** | Traffic Videos, Vehicle Counts, and Simulated Traffic |
| **Authoritative Sources** | [SP24-BSE-061,059 (ITSOS_SRS).docx](SP24-BSE-061,059%20%5BHasaan%20Akbar,%20Mansoor%20Ali%20Khan%29%20%28ITSOS_SRS%29.docx), [SP24-BSE-061,059 (ITSOS_SRS).pdf](SP24-BSE-061,059%20%5BHasaan%20Akbar,%20Mansoor%20Ali%20Khan%29%20%28ITSOS_SRS%29.pdf) |

### Related Documentation

- [System Architecture](architecture.md)
- [Software Design Document (SDD)](SDD.md)
- [API Specification](api_specification.md)
- [Use Case Specification](use_cases.md)
- [Software Test Plan](test_plan.md)
- [Project Root README](../README.md)

---

## Table of Contents

1. [Introduction](#1-introduction)
   - [1.1 Purpose](#11-purpose)
   - [1.2 Problem Statement](#12-problem-statement)
   - [1.3 Project Objectives](#13-project-objectives)
   - [1.4 Project Scope](#14-project-scope)
   - [1.5 Intended Audience](#15-intended-audience)
   - [1.6 Definitions, Acronyms, and Abbreviations](#16-definitions-acronyms-and-abbreviations)
   - [1.7 Document Conventions](#17-document-conventions)
   - [1.8 References](#18-references)
2. [Overall Description](#2-overall-description)
   - [2.1 Product Perspective](#21-product-perspective)
   - [2.2 Product Functions](#22-product-functions)
   - [2.3 User Classes and Characteristics](#23-user-classes-and-characteristics)
   - [2.4 Operating Environment](#24-operating-environment)
   - [2.5 Design and Implementation Constraints, Assumptions, and Dependencies](#25-design-and-implementation-constraints-assumptions-and-dependencies)
3. [System Features and Functional Requirements](#3-system-features-and-functional-requirements)
   - [3.1 Core Functional Requirements](#31-core-functional-requirements)
   - [3.2 Video Processing Requirements](#32-video-processing-requirements)
   - [3.3 Intersection Simulation Requirements](#33-intersection-simulation-requirements)
   - [3.4 Web Application Page Requirements](#34-web-application-page-requirements)
4. [External Interface Requirements](#4-external-interface-requirements)
   - [4.1 User Interface](#41-user-interface)
   - [4.2 Software Interfaces](#42-software-interfaces)
   - [4.3 Communication Interfaces](#43-communication-interfaces)
5. [Data Requirements](#5-data-requirements)
   - [5.1 Data Sources and Datasets](#51-data-sources-and-datasets)
   - [5.2 Use of Publicly Available Videos](#52-use-of-publicly-available-videos)
   - [5.3 Video Acquisition Plan](#53-video-acquisition-plan)
   - [5.4 Data Entities](#54-data-entities)
   - [5.5 Input and Output Data](#55-input-and-output-data)
   - [5.6 Data Storage and Integrity](#56-data-storage-and-integrity)
6. [Machine Learning and Optimization Requirements](#6-machine-learning-and-optimization-requirements)
   - [6.1 Traffic Video Analysis](#61-traffic-video-analysis)
   - [6.2 SUMO Simulation and TraCI](#62-sumo-simulation-and-traci)
   - [6.3 Fixed-Time Baseline Controller](#63-fixed-time-baseline-controller)
   - [6.4 Reinforcement Learning Controller](#64-reinforcement-learning-controller)
   - [6.5 Genetic Algorithm Controller](#65-genetic-algorithm-controller)
   - [6.6 Controller Comparison Strategy](#66-controller-comparison-strategy)
   - [6.7 Performance Evaluation](#67-performance-evaluation)
7. [Non-Functional Requirements](#7-non-functional-requirements)
8. [Use-Case Descriptions](#8-use-case-descriptions)
   - [8.1 UC-01: Upload and Analyse a Traffic Video](#81-uc-01-upload-and-analyse-a-traffic-video)
   - [8.2 UC-02: Run a Traffic Simulation](#82-uc-02-run-a-traffic-simulation)
   - [8.3 UC-03: Train the Reinforcement Learning Controller](#83-uc-03-train-the-reinforcement-learning-controller)
   - [8.4 UC-04: Optimize Signal Timings Using GA](#84-uc-04-optimize-signal-timings-using-ga)
   - [8.5 UC-05: Compare Controllers and Export Results](#85-uc-05-compare-controllers-and-export-results)
   - [8.6 Core Operational Workflows](#86-core-operational-workflows)
9. [Acceptance Criteria and Success Metrics](#9-acceptance-criteria-and-success-metrics)
   - [9.1 Proposed Acceptance Tests](#91-proposed-acceptance-tests)
   - [9.2 Research Success Criteria](#92-research-success-criteria)
10. [Constraints, Assumptions, Dependencies, and Risks](#10-constraints-assumptions-dependencies-and-risks)
    - [10.1 Constraints](#101-constraints)
    - [10.2 Assumptions](#102-assumptions)
    - [10.3 Dependencies](#103-dependencies)
    - [10.4 Risks and Mitigation](#104-risks-and-mitigation)
11. [Project Scope Exclusions and Optional Items](#11-project-scope-exclusions-and-optional-items)
    - [11.1 Excluded Features](#111-excluded-features)
    - [11.2 Optional Items](#112-optional-items)
12. [Development Phases and Project Deliverables](#12-development-phases-and-project-deliverables)
    - [12.1 Development Phases](#121-development-phases)
    - [12.2 Project Deliverables](#122-project-deliverables)
13. [References](#13-references)
- [Appendix A. Requirements Traceability Matrix](#appendix-a-requirements-traceability-matrix)
- [Appendix B. Open Issues and Items for Review](#appendix-b-open-issues-and-items-for-review)

---

## 1. Introduction

### 1.1 Purpose

The purpose of this Software Requirements Specification (SRS) is to define the functional requirements, non-functional requirements, system architecture, data sources, machine learning techniques, interfaces, constraints, and testing criteria for the **Intelligent Traffic Signal Optimization System (ITSOS)**.

The system will provide a web-based platform that analyzes traffic conditions and evaluates intelligent traffic signal timing strategies in a simulated road intersection. It will enable users to analyze traffic videos, configure traffic scenarios, run simulations, optimize signal timings, and compare the performance of different traffic signal controllers.

### 1.2 Problem Statement

Traditional traffic signals often follow predefined timing schedules regardless of the actual traffic volume on different roads. This can cause unnecessary vehicle waiting, long queues, increased delays, and inefficient utilization of green-light time.

The proposed system will use traffic observations and a traffic simulation environment to evaluate adaptive traffic signal control strategies. Reinforcement Learning (RL) will learn signal-control decisions through interaction with the simulation, while Genetic Algorithms (GA) will search for effective signal timing configurations.

The system will compare these approaches with a conventional fixed-time controller using measurable performance indicators such as average waiting time, queue length, total delay, and vehicle throughput.

The initial system will operate in a simulated environment and will not directly control traffic signals on public roads.

### 1.3 Project Objectives

The main objectives of ITSOS are:

1. To analyze traffic videos and estimate vehicle counts and traffic density.
2. To develop a configurable traffic simulation of a four-way intersection.
3. To implement a fixed-time traffic signal controller as a baseline.
4. To implement a Reinforcement Learning-based adaptive traffic signal controller.
5. To implement a Genetic Algorithm-based signal timing optimizer.
6. To compare the performance of all controllers under identical traffic scenarios.
7. To develop a web-based dashboard for simulation management and visualization.
8. To generate reports containing traffic performance metrics.
9. To maintain experiment history and support reproducible evaluations.
10. To identify which controller performs better under different simulated traffic conditions.

### 1.4 Project Scope

#### 1.4.1 Included Features

The initial version will include:

- User registration and login.
- Traffic video upload and analysis.
- Vehicle detection and counting.
- Traffic density estimation.
- Four-way intersection simulation.
- Fixed-time signal control.
- Reinforcement Learning-based signal control.
- Genetic Algorithm-based signal timing optimization.
- Simulation management and monitoring.
- Performance comparison using charts and tables.
- Experiment history.
- CSV and PDF report generation.

#### 1.4.2 Academic Experimentation

The system will support different traffic-demand scenarios, including low, medium, high, and rush-hour traffic *(see Open Issue OI-02)*. Experiments will be performed using the same simulation conditions wherever possible to ensure fair comparisons.

#### 1.4.3 Excluded Features

Features that are excluded from the initial version are listed in [Section 11.1](#111-excluded-features).

### 1.5 Intended Audience

This document is intended for the course instructor and evaluators who review the project proposal, and for the project team members who design, implement, test, and document ITSOS.

### 1.6 Definitions, Acronyms, and Abbreviations

**Table 1: Definitions, acronyms, and abbreviations**

| Term | Definition |
| :--- | :--- |
| **AT** | Acceptance Test (identifier prefix used in Section 9). |
| **API** | Application Programming Interface. |
| **Celery / Redis** | A distributed task queue and an in-memory data store, optionally used for background jobs. |
| **DEAP** | A Python library for evolutionary computation, an optional basis for the Genetic Algorithm. |
| **DQN** | Deep Q-Network, a possible Reinforcement Learning extension. |
| **FFmpeg** | A multimedia framework used for video preprocessing and frame extraction. |
| **FR / NFR** | Functional Requirement / Non-Functional Requirement. |
| **GA** | Genetic Algorithm, used to search for effective traffic signal timing plans. |
| **Gymnasium** | A Python library providing a standard interface for Reinforcement Learning environments. |
| **ITSOS** | Intelligent Traffic Signal Optimization System. |
| **MySQL** | The relational database used to store structured application data. |
| **OpenCV** | A computer-vision library used for video-frame processing. |
| **RL** | Reinforcement Learning: learning a signal-control policy through interaction with the simulation. |
| **SRS** | Software Requirements Specification. |
| **SUMO** | Simulation of Urban MObility, the traffic simulator used by ITSOS. |
| **TraCI** | Traffic Control Interface, which allows external programs to interact with a running SUMO simulation. |
| **UC** | Use Case. |
| **YOLO** | You Only Look Once, a family of object detectors (Ultralytics YOLO is the proposed detector). |

### 1.7 Document Conventions

Requirements are identified by unique, consistent identifiers. The prefixes used in this document are shown in Table 2. Note that while the standard format is `FR-01` (or `FR-001` in three-digit notation), the two-digit numbering from the approved source SRS (`FR-01` through `FR-16`, `NFR-01` through `NFR-10`, etc.) is preserved as the primary key across all project documents, with three-digit aliases (`FR-001`, `NFR-001`) noted in the traceability matrix for cross-reference compatibility.

The keyword **"shall"** denotes a mandatory requirement, **"should"** a recommended requirement, and **"may"** an optional feature or choice. Items marked **"To Be Defined"** are collected in [Appendix B](#appendix-b-open-issues-and-items-for-review).

**Table 2: Identifier prefixes**

| Prefix | 3-Digit Alias | Meaning | Location |
| :--- | :--- | :--- | :--- |
| `FR-nn` | `FR-0nn` | Core functional requirement | [Section 3.1](#31-core-functional-requirements) |
| `VPR-nn` | `VPR-0nn` | Video processing requirement | [Section 3.2](#32-video-processing-requirements) |
| `ISR-nn` | `ISR-0nn` | Intersection simulation requirement | [Section 3.3](#33-intersection-simulation-requirements) |
| `WP-nn` | `WP-0nn` | Web application page requirement | [Section 3.4](#34-web-application-page-requirements) |
| `NFR-nn` | `NFR-0nn` | Non-functional requirement | [Section 7](#7-non-functional-requirements) |
| `UC-nn` | `UC-0nn` | Use case | [Section 8](#8-use-case-descriptions) |
| `AT-nn` | `AT-0nn` | Acceptance test | [Section 9](#9-acceptance-criteria-and-success-metrics) |
| `OI-nn` | `OI-0nn` | Open issue / item for review | [Appendix B](#appendix-b-open-issues-and-items-for-review) |

### 1.8 References

References are listed in [Section 13](#13-references) and cited in the text using numbered brackets, for example `[1]`.

---

## 2. Overall Description

### 2.1 Product Perspective

ITSOS is a new, self-contained, web-based machine learning application. It uses a layered architecture consisting of a frontend, backend API, video-analysis module, machine learning controllers, simulation engine, evaluation engine, and database. The system interacts with the SUMO simulator through TraCI and with video files supplied by users or taken from sample datasets.

#### Figure 1: ITSOS System Context Diagram

The following diagram illustrates the external actors, external simulator, and storage boundaries interacting with the central ITSOS platform.

```mermaid
%%{init: {
  "flowchart": {
    "nodeSpacing": 60,
    "rankSpacing": 80,
    "curve": "linear",
    "htmlLabels": true
  },
  "theme": "neutral"
}}%%
flowchart TB
    subgraph ExternalActors["External Users & Simulator"]
        direction LR
        User["Registered User / Researcher<br/>(Chrome / Edge)"]
        Admin["Administrator"]
        SUMO["SUMO Simulator<br/>(via TraCI)"]
    end

    ITSOS["<b>ITSOS Platform</b><br/>Web Application, FastAPI Backend,<br/>ML Controllers & Evaluation Engine"]

    subgraph DataAndOutputs["Input Sources, Persistence & Outputs"]
        direction LR
        Videos["Traffic Videos<br/>(Uploads / Samples)"]
        DB["MySQL Database &<br/>Local File Storage"]
        Reports["Generated Reports<br/>(CSV & PDF)"]
    end

    User <-->|"HTTP Requests /<br/>Visual Results"| ITSOS
    Admin <-->|"Manage Users &<br/>Sample Datasets"| ITSOS
    ITSOS <-->|"Signal Control /<br/>Traffic State"| SUMO

    Videos -->|"Video Input"| ITSOS
    ITSOS <-->|"Store / Retrieve<br/>Metadata & Artifacts"| DB
    ITSOS -->|"Export Summaries"| Reports
```

**Explanation of Components and Relationships (Figure 1):**
- **Registered User / Researcher:** Interacts with the ITSOS platform over HTTP via desktop browsers (Google Chrome or Microsoft Edge) to upload videos, configure simulations, train RL/GA models, and inspect results.
- **Administrator:** Manages user accounts and sample datasets (`FR-16`).
- **SUMO Simulator (via TraCI):** Executes microscopic road traffic simulations, sending vehicle state observations to ITSOS and receiving permitted traffic signal phase commands over the TraCI TCP socket.
- **Traffic Videos:** Uploaded MP4 files or curated sample datasets (`datasets/`) provided as input to the video analysis module.
- **MySQL Database & Local File Storage:** Persists structured entity records in MySQL and large binary artifacts (raw videos, RL policies, GA timing plans) on the local filesystem.
- **Generated Reports:** Structured CSV summaries and formatted PDF evaluation reports exported by the system.

**Table 3: Architectural layers and responsibilities**

| Layer | Technology | Responsibilities |
| :--- | :--- | :--- |
| **Presentation Layer** | React | Dashboard and experiment summaries; video upload and analysis; intersection simulation controls; Reinforcement Learning training; Genetic Algorithm optimization; performance charts and reports. |
| **Application Layer** | Python and FastAPI | Authentication and authorization; API requests and response validation; experiment management; video-analysis requests; simulation execution requests; training and optimization jobs; experiment status and result retrieval. |
| **Video Analysis Module** | OpenCV, FFmpeg, and a compatible vehicle detector | Extracts video frames, detects vehicles, estimates counts, and produces traffic statistics. |
| **Machine Learning Controller Module** | Python | Reinforcement Learning agent; Q-learning implementation; Genetic Algorithm optimizer; signal timing constraints; controller evaluation logic. |
| **Simulation Engine** | SUMO, integrated through TraCI | Models vehicles, traffic routes, intersection lanes, and traffic signals. TraCI allows Python controllers to observe simulated traffic conditions and modify permitted signal behaviour during a simulation. |
| **Evaluation Engine** | Python | Calculates traffic metrics, compares controllers, prepares charts, and generates experiment reports. |
| **Data Layer** | MySQL | Stores user accounts, video metadata, intersection configurations, experiment settings, and evaluation summaries. Large video files and trained model files may be stored separately in a configured local storage directory. |

### 2.2 Product Functions

At a high level, ITSOS provides the following groups of functions:

- **Video analysis:** upload and validation of traffic videos, vehicle detection and counting, traffic-density estimation, and visualization of annotated frames (`FR-03` to `FR-06`).
- **Traffic simulation:** configuration of a four-way intersection and traffic-demand scenarios, and monitoring of simulation runs (`FR-07`, `FR-13`).
- **Signal control and optimization:** fixed-time baseline, Reinforcement Learning controller, and Genetic Algorithm timing optimization (`FR-08` to `FR-10`).
- **Evaluation and reporting:** storage of experiments, controller comparison, CSV and PDF export, and experiment history (`FR-11`, `FR-12`, `FR-14`, `FR-15`).
- **Account and system management:** registration, login, dashboard, and administration (`FR-01`, `FR-02`, `FR-16`).

### 2.3 User Classes and Characteristics

**Table 4: User classes**

| User Class | Description |
| :--- | :--- |
| **Registered User** | A user who has registered and logged in. Uploads and analyses videos, configures and runs simulations, reviews results, compares controllers, and exports reports (`FR-01` to `FR-15`). |
| **Researcher** | Referred to in `UC-03` and `UC-04` as an alternative primary actor ("Registered User or Researcher") for RL training and GA optimization. The SRS does not define this class further *(see OI-03)*. |
| **Administrator** | Manages user accounts and sample datasets (`FR-16`). |

Users are expected to operate the dashboard and experiment workflow without editing source code (`NFR-01`).

### 2.4 Operating Environment

- The web application shall support current desktop versions of Google Chrome and Microsoft Edge (`NFR-08`).
- The backend runs on Python and FastAPI, with MySQL for structured data and a configured local storage directory for large files.
- SUMO and TraCI must be installed and configured in the development environment *(see [Section 10.2](#102-assumptions))*.
- Video processing and model training depend on the available hardware resources *(see [Section 10.1](#101-constraints))*.

### 2.5 Design and Implementation Constraints, Assumptions, and Dependencies

The following technologies are proposed for implementation. The exact detector and RL implementation will be finalized after dataset, hardware, and feasibility testing.

**Table 5: Proposed technology stack**

| Component | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React and Vite | Building the web interface. |
| **Styling** | Tailwind CSS | Responsive page layouts and components. |
| **Charts** | Recharts | Traffic metrics and controller comparisons. |
| **Backend API** | Python and FastAPI | Application logic and REST endpoints. |
| **Database** | MySQL | User accounts, experiment metadata, and evaluation summaries. |
| **Traffic Simulator** | SUMO | Road networks, vehicles, and traffic simulation. |
| **Simulation Integration** | TraCI | Reading simulated traffic state and controlling permitted signal phases. |
| **Video Processing** | OpenCV and FFmpeg | Frame extraction and preprocessing. |
| **Vehicle Detection** | Ultralytics YOLO or another compatible detector | Vehicle detection, subject to model and dataset licensing. |
| **Reinforcement Learning** | Python, Gymnasium where suitable, and a custom Q-learning implementation | RL controller. |
| **Genetic Algorithm** | A custom Python implementation or the DEAP library | Signal timing optimization. |
| **Background Jobs** | A worker process, optionally using Celery and Redis | Long-running tasks. |
| **Reporting** | Pandas and a PDF-generation library | Structured experiment reports. |

**Baseline technology decisions:** For the initial implementation of ITSOS, SUMO is used as the primary traffic simulation environment, tabular Q-learning as the initial Reinforcement Learning method, and Genetic Algorithms as the second optimization method. React and FastAPI provide the web application, while MySQL stores structured application and experiment data.

Project constraints, assumptions, dependencies, and risks are specified in [Section 10](#10-constraints-assumptions-dependencies-and-risks).

---

## 3. System Features and Functional Requirements

Functional requirements describe the operations and features that the system must provide.

### 3.1 Core Functional Requirements

**Table 6: Core functional requirements**

| ID | 3-Digit Alias | Feature | Requirement |
| :--- | :--- | :--- | :--- |
| **FR-01** | `FR-001` | User Registration and Login | The system shall allow users to register and log in using valid credentials. |
| **FR-02** | `FR-002` | Dashboard | The system shall provide a dashboard displaying recent experiments, processed videos, completed simulations, and performance summaries. |
| **FR-03** | `FR-003` | Video Upload | The system shall allow users to upload supported traffic-video files or select available sample datasets. |
| **FR-04** | `FR-004` | Video Validation | The system shall validate video format, file size, duration, and processing status. |
| **FR-05** | `FR-005` | Vehicle Detection and Counting | The system shall process selected video frames to estimate vehicle counts. |
| **FR-06** | `FR-006` | Traffic Visualization | The system shall display detected vehicles, annotated frames, and traffic statistics where supported. |
| **FR-07** | `FR-007` | Intersection Configuration | The system shall allow users to configure an intersection and its traffic-demand scenarios. |
| **FR-08** | `FR-008` | Fixed-Time Controller | The system shall execute a fixed-time traffic signal controller as the baseline approach. |
| **FR-09** | `FR-009` | Reinforcement Learning Controller | The system shall train and evaluate a Reinforcement Learning-based traffic signal controller. |
| **FR-10** | `FR-010` | Genetic Algorithm Optimization | The system shall optimize permitted signal timing parameters using a Genetic Algorithm. |
| **FR-11** | `FR-011` | Experiment Storage | The system shall store simulation settings, controller information, and evaluation results for each experiment. |
| **FR-12** | `FR-012` | Controller Comparison | The system shall compare controller performance using tables and charts. |
| **FR-13** | `FR-013` | Simulation Monitoring | The system shall display the current simulated signal phase and available traffic conditions. |
| **FR-14** | `FR-014` | Report Export | The system shall export experiment summaries in CSV format and reports in PDF format. |
| **FR-15** | `FR-015` | Experiment History | The system shall allow users to browse their previous experiments and results. |
| **FR-16** | `FR-016` | Administration | Administrators shall be able to manage user accounts and sample datasets. |

### 3.2 Video Processing Requirements

The system shall satisfy the following video processing requirements:

**Table 7: Video processing requirements**

| ID | 3-Digit Alias | Requirement |
| :--- | :--- | :--- |
| **VPR-01** | `VPR-001` | Support MP4 as the primary video format. |
| **VPR-02** | `VPR-002` | Reject unsupported, corrupt, or excessively large files with a clear error message. |
| **VPR-03** | `VPR-003` | Display video-processing progress and completion or failure status. |
| **VPR-04** | `VPR-004` | Allow users to inspect selected processed frames. |
| **VPR-05** | `VPR-005` | Estimate vehicle counts for configured regions or lanes where feasible. |
| **VPR-06** | `VPR-006` | Store video metadata and derived statistics separately from original video files. |
| **VPR-07** | `VPR-007` | Allow video analysis without requiring every uploaded video to be used for model training. |

### 3.3 Intersection Simulation Requirements

**Table 8: Intersection simulation requirements**

| ID | 3-Digit Alias | Requirement |
| :--- | :--- | :--- |
| **ISR-01** | `ISR-001` | The initial simulation shall contain one four-way intersection with north, south, east, and west approaches. |
| **ISR-02** | `ISR-002` | Each approach may contain one or more incoming lanes, configurable vehicle demand, and compatible signal phases. |
| **ISR-03** | `ISR-003` | Users shall be able to configure the parameters listed in Table 9. |
| **ISR-04** | `ISR-004` | The signal controller shall preserve valid phase transitions. Conflicting traffic movements must not receive incompatible green signals simultaneously. |

**Table 9: Configurable simulation parameters (ISR-03)**

| Parameter | Valid Values / Range |
| :--- | :--- |
| **Traffic demand** | Low, medium, or high *(see OI-02 regarding rush-hour traffic)*. |
| **Simulation duration** | To Be Defined *(OI-04)*. |
| **Random seed** | To Be Defined *(OI-04)*. |
| **Fixed-time green duration** | To Be Defined *(OI-04)*. |
| **Minimum and maximum permitted green duration** | To Be Defined *(OI-04)*. |
| **Yellow and clearance intervals** | To Be Defined *(OI-04)*. |
| **Controller type** | Fixed-time, Reinforcement Learning, or Genetic Algorithm. |
| **Number of evaluation runs** | To Be Defined *(OI-04)*. |

### 3.4 Web Application Page Requirements

The web application provides the following pages. Each page allows the listed operations.

**Table 10: Web application pages**

| ID | Page | The page shall allow users to: |
| :--- | :--- | :--- |
| **WP-01** | Dashboard | - View recent experiments.<br/>- View the total number of processed videos.<br/>- View completed simulations.<br/>- View summary performance metrics.<br/>- View the best-performing controller among the recorded experiments. The system shall identify the best-performing controller according to the selected metric and evaluation conditions *(see OI-12)*. |
| **WP-02** | Video Analysis Page | - Upload traffic videos.<br/>- Select available sample videos.<br/>- View annotated frames.<br/>- Inspect vehicle counts.<br/>- View estimated traffic density.<br/>- Monitor processing status. |
| **WP-03** | Intersection Simulator Page | - Configure traffic demand.<br/>- Select a controller.<br/>- Set simulation parameters.<br/>- Start and stop supported simulation jobs.<br/>- View simulated signal phases and vehicle queues. |
| **WP-04** | RL Training Page | - Configure training episodes and learning parameters.<br/>- Start an RL training job.<br/>- Monitor rewards and training progress.<br/>- Save and evaluate trained policies. |
| **WP-05** | GA Optimization Page | - Configure population size.<br/>- Set mutation rate and generation limits.<br/>- Start the optimization process.<br/>- View fitness progression.<br/>- Inspect the best timing plan. |
| **WP-06** | Results and Reports Page | - Compare waiting time and queue length.<br/>- Review throughput and total delay.<br/>- Inspect experiment configurations.<br/>- View charts and tables.<br/>- Export results in CSV and PDF formats. |

---

## 4. External Interface Requirements

### 4.1 User Interface

The user interface is a React-based web application built with Vite, styled with Tailwind CSS, and using Recharts for traffic metrics and controller comparison charts. The pages and their operations are specified in [Section 3.4](#34-web-application-page-requirements). The user interface shall:

- Be usable without requiring users to edit source code (`NFR-01`).
- Display a clear error message when an unsupported, corrupt, or excessively large video is rejected (`VPR-02`) and when a video-processing or simulation job fails (`NFR-03`).
- Display video-processing progress and completion or failure status (`VPR-03`).
- Be supported on current desktop versions of Google Chrome and Microsoft Edge (`NFR-08`).

### 4.2 Software Interfaces

**Table 11: Software interfaces**

| Interface | Role in ITSOS | Notes |
| :--- | :--- | :--- |
| **SUMO** | Traffic simulator for road networks, vehicles, and signals. | Primary simulation environment. |
| **TraCI** | Reads simulated traffic state and controls permitted signal phases from Python. | Integration interface for SUMO. |
| **OpenCV and FFmpeg** | Frame extraction and preprocessing of traffic videos. | Used by the video-analysis module. |
| **Vehicle detector** | Detects vehicles in extracted frames. | Ultralytics YOLO or another compatible detector, subject to model and dataset licensing. |
| **MySQL** | Stores structured application and experiment data. | Large files are stored outside the database. |
| **Local storage directory** | Stores video files and trained model files. | Paths and metadata are recorded in the database. |
| **Gymnasium** | Reinforcement Learning environment interface. | Used where suitable. |
| **DEAP** | Genetic Algorithm library. | Optional; a custom Python implementation is the alternative. |
| **Celery and Redis** | Background job processing. | Optional implementation of the background worker (`NFR-09`). |
| **Pandas and PDF library** | Structured experiment reports (CSV and PDF). | PDF library to be selected *(OI-13)*. |

### 4.3 Communication Interfaces

The backend provides REST API endpoints for authentication, video processing, simulation management, training, optimization, and reporting. Long-running operations shall be managed as background jobs. The API should return a job or experiment identifier rather than keeping an HTTP request open for the entire training or simulation process.

**Table 12: REST API endpoints**

| Group | Method and Endpoint | Purpose |
| :--- | :--- | :--- |
| **Authentication** | `POST /api/auth/register` | Register a user. |
| **Authentication** | `POST /api/auth/login` | Authenticate a user. |
| **Dashboard** | `GET /api/dashboard/summary` | Retrieve dashboard summaries. |
| **Video** | `POST /api/videos` | Upload a video. |
| **Video** | `POST /api/videos/{id}/analyze` | Start video analysis. |
| **Video** | `GET /api/videos/{id}` | Retrieve video metadata and analysis status. |
| **Intersection and Simulation** | `POST /api/intersections` | Create an intersection configuration. |
| **Intersection and Simulation** | `POST /api/experiments` | Create a simulation experiment. |
| **Intersection and Simulation** | `POST /api/experiments/{id}/run` | Start a simulation job. |
| **Machine Learning** | `POST /api/experiments/{id}/train-rl` | Start RL training. |
| **Machine Learning** | `POST /api/experiments/{id}/optimize-ga` | Start GA optimization. |
| **Results and Reporting** | `GET /api/experiments/{id}/metrics` | Retrieve experiment metrics. |
| **Results and Reporting** | `GET /api/experiments/compare` | Compare selected experiments. |
| **Results and Reporting** | `GET /api/reports/{id}` | Download a report. |

---

## 5. Data Requirements

### 5.1 Data Sources and Datasets

Real traffic videos and simulated traffic serve different purposes. Real traffic videos are used to demonstrate vehicle detection, vehicle counting, and traffic-volume estimation. Simulated traffic is used to train and evaluate the Reinforcement Learning and Genetic Algorithm controllers because the simulator provides controlled access to vehicle queues, waiting times, signal states, and vehicle arrivals.

**Table 13: Recommended dataset sources**

| Dataset | Description | Source and Notes |
| :--- | :--- | :--- |
| **AI City Challenge (2021 Track 1)** | Research datasets related to traffic-camera video analysis and vehicle counting; a potential starting point for the video-analysis module. | https://www.aicitychallenge.org/2021-data-and-evaluation/ `[3]`<br/>Dataset access, availability, and usage terms must be checked before selecting the dataset. |
| **BDD100K** | A large-scale driving dataset of 100,000 driving video clips covering different road, lighting, and weather conditions. May be useful for vehicle detection experiments, although not every clip represents a fixed traffic-light intersection. | https://github.com/bdd100k/bdd100k `[4]`<br/>The dataset's licence and usage restrictions must be followed. |
| **AI City Challenge (2019)** | Urban intersection and highway videos recorded using multiple cameras. May support vehicle tracking and traffic-scene analysis. | https://www.aicitychallenge.org/2019-data-sets/ `[8]` |

### 5.2 Use of Publicly Available Videos

Publicly accessible traffic videos may be used only after verifying their applicable usage terms. Public availability does not automatically grant permission to download, modify, or redistribute a video. The project may also use original recorded footage or videos for which appropriate permission has been obtained.

### 5.3 Video Acquisition Plan

The initial data acquisition plan is as follows. These quantities are proposed starting points rather than guaranteed dataset availability:

- **Primary source:** AI City Challenge vehicle-counting dataset.
- **Backup source:** BDD100K, if suitable intersection clips are available.
- **Initial sample:** approximately 5–10 short clips, subject to dataset access and licensing.
- **Processing method:** extract and process selected video frames.
- **Expected outputs:** vehicle counts, supported vehicle-class counts, and estimated traffic density.
- **Ground truth:** dataset annotations where available; otherwise, manual vehicle counts on a small validation sample.

### 5.4 Data Entities

MySQL stores structured application data. Large video files and trained model files may be stored separately, with their paths and metadata recorded in the database. The following logical tables are proposed; data types, indexes, relationships, and constraints will be finalized during database design.

**Table 14: Proposed logical database tables**

| Table | Purpose | Proposed Fields |
| :--- | :--- | :--- |
| **Users** | Stores user account information. | `id`, `name`, `email`, `password_hash`, `role` |
| **Videos** | Stores uploaded video metadata. | `id`, `user_id`, `file_path`, `status`, `duration`, `created_at` |
| **Video Analysis** | Stores video-analysis results. | `id`, `video_id`, `detector_version`, `vehicle_counts`, `traffic_level` |
| **Intersections** | Stores intersection configurations. | `id`, `name`, `network_config_path`, `phase_config` |
| **Experiments** | Stores simulation and controller experiment details. | `id`, `user_id`, `intersection_id`, `controller_type`, `scenario`, `seed`, `status` |
| **RL Models** | Stores trained RL model metadata. | `id`, `experiment_id`, `algorithm`, `model_path`, `training_parameters` |
| **GA Runs** | Stores Genetic Algorithm optimization details. | `id`, `experiment_id`, `population_size`, `generations`, `mutation_rate`, `best_plan` |
| **Simulation Metrics** | Stores traffic performance results. | `id`, `experiment_id`, `avg_waiting_time`, `avg_queue_length`, `throughput`, `total_delay` |

### 5.5 Input and Output Data

**Table 15: Principal input and output data**

| Category | Data |
| :--- | :--- |
| **Input** | - Traffic videos (uploaded or selected from sample datasets).<br/>- Intersection configurations and traffic-demand scenarios.<br/>- Simulation parameters (Table 9) and controller selection.<br/>- RL training parameters and GA parameters (population size, mutation rate, generation limit). |
| **Output** | - Vehicle counts, supported vehicle-class counts, annotated frames, and estimated traffic density.<br/>- Simulation metrics (waiting time, queue length, throughput, total delay, and other metrics in Section 6.7).<br/>- Trained RL policies, and the best GA timing plan with its fitness history.<br/>- Controller comparison tables and charts; CSV summaries and PDF reports. |

### 5.6 Data Storage and Integrity

Video metadata and derived statistics shall be stored separately from original video files (`VPR-06`). Every evaluation result shall reference the exact experiment configuration that produced it (`NFR-05`). This supports experiment tracking, result verification, and reproducibility (`NFR-06`).

---

## 6. Machine Learning and Optimization Requirements

### 6.1 Traffic Video Analysis

The video-analysis workflow consists of the following steps:

**Table 16: Video analysis workflow**

| Step | Name | Description |
| :--- | :--- | :--- |
| **1** | Traffic Video Input | The user uploads a supported video or selects an available sample. |
| **2** | Frame Extraction | OpenCV or FFmpeg extracts selected frames. |
| **3** | Vehicle Detection | A compatible pretrained object detector identifies vehicles. |
| **4** | Vehicle Tracking | An optional tracking component follows detected vehicles across frames. |
| **5** | Vehicle Counting | The system estimates vehicle counts in configured regions or lanes where feasible. |
| **6** | Traffic Statistics | The system calculates traffic counts and estimates traffic density. |
| **7** | Scenario Configuration | The derived traffic estimates can be used to configure or compare simulation scenarios. |

A video alone does not provide the exact future arrival rate, complete waiting-time information for every vehicle, or the actual traffic-signal phase. Therefore, video-derived estimates will be used as observations for simulation configuration rather than being treated as complete real-time intersection state information.

### 6.2 SUMO Simulation and TraCI

SUMO is the traffic simulator and models vehicles, traffic routes, intersection lanes, and traffic signals. TraCI enables Python controllers to observe simulated traffic conditions and modify permitted signal behaviour during a simulation. The simulation requirements are specified in [Section 3.3](#33-intersection-simulation-requirements). Controllers shall be evaluated under comparable traffic demand, simulation duration, and random seeds.

### 6.3 Fixed-Time Baseline Controller

The fixed-time controller uses predefined signal-cycle durations and green times. It serves as the reference approach for evaluating the RL and GA controllers. All controllers should be tested under comparable traffic demand, simulation duration, and random seeds.

### 6.4 Reinforcement Learning Controller

#### 6.4.1 Overview

Reinforcement Learning (RL) is used to learn adaptive signal-control decisions through interaction with the traffic simulation. The agent observes the simulated traffic state, selects an action, and receives a reward based on the resulting traffic conditions. The initial implementation will use tabular Q-learning for a small, discretized state space. Deep Q-Network (DQN) may be considered as an extension if time and computational resources permit.

#### 6.4.2 State Representation

The RL agent may observe the following information:

- Queue length on each incoming approach.
- Estimated vehicle waiting time.
- Current signal phase.
- Time elapsed in the current phase.
- Optional traffic-flow estimates.

#### 6.4.3 Action Space

The available actions may include:

- Continue the current green phase, subject to its maximum duration.
- Switch to the next permitted phase after the required clearance interval.
- Select from a limited set of permitted green-time extensions.

All actions must comply with the configured signal-phase constraints.

#### 6.4.4 Reward Function

The proposed reward function is:

$$r_t = -(\alpha Q_t + \beta W_t)$$

where $r_t$ is the reward, $Q_t$ is the total queue length, and $W_t$ is the total or aggregated waiting time, each at time step $t$; and $\alpha$ and $\beta$ are weights selected and documented during experimentation. The negative reward encourages the agent to reduce queue length and waiting time *(see OI-06)*.

#### 6.4.5 Expected Output

The RL controller will produce a learned policy that selects signal actions based on simulated traffic conditions. Its performance will be measured experimentally rather than assumed to be better than the baseline.

### 6.5 Genetic Algorithm Controller

#### 6.5.1 Overview

The Genetic Algorithm (GA) searches for effective traffic signal timing plans through selection, crossover, mutation, and fitness evaluation.

#### 6.5.2 Chromosome Representation

Each candidate chromosome may encode green durations for the permitted traffic-signal phases. For example, an illustrative candidate could contain the following green durations: Phase 1: 25 seconds; Phase 2: 35 seconds; Phase 3: 20 seconds; Phase 4: 30 seconds. These values are examples only and are not final signal timings. Yellow and clearance intervals are handled separately.

#### 6.5.3 Optimization Process

The system shall:

1. Generate a population of candidate timing plans.
2. Reject or repair candidates that violate timing constraints.
3. Evaluate valid candidates through traffic simulation.
4. Rank candidates using a fitness function.
5. Select parents for reproduction.
6. Apply crossover and mutation operations.
7. Repeat the process for a configured number of generations.
8. Store the best candidate and its evaluation metrics.

#### 6.5.4 Fitness Function

The proposed fitness function is:

$$F = -(\alpha \bar{W} + \beta \bar{Q})$$

where $F$ is the fitness score; $\bar{W}$ is the average vehicle waiting time; $\bar{Q}$ is the average queue length; and $\alpha$ and $\beta$ are selected weighting factors. Higher fitness is preferred because it corresponds to lower waiting time and queue length under this formulation *(see OI-06 regarding distinct symbol notation)*.

### 6.6 Controller Comparison Strategy

The system compares three approaches:

1. **Fixed-Time Controller:** provides reference performance.
2. **Q-learning Controller:** learns adaptive signal-control decisions.
3. **Genetic Algorithm Controller:** searches for effective signal timing plans.

Experiments will cover multiple traffic-demand scenarios and random seeds where feasible. The number of GA candidates and generations will be bounded to keep computational requirements manageable.

### 6.7 Performance Evaluation

#### 6.7.1 Traffic Performance Metrics

**Table 17: Traffic performance metrics**

| Metric | Definition | Preferred |
| :--- | :--- | :--- |
| **Average Waiting Time** | The average time vehicles spend waiting. | Lower |
| **Average Queue Length** | The average number of queued vehicles. | Lower |
| **Total Delay** | The aggregate delay accumulated by vehicles. | Lower |
| **Throughput** | The number of vehicles served during the simulation period. | Higher |
| **Maximum Waiting Time** | The waiting time of the most delayed vehicle. | Lower |
| **Completion Rate** | The fraction of generated vehicles that complete their routes within the observation period. | Higher |

#### 6.7.2 Video Detection Metrics

Where suitable annotated ground truth is available, the system will evaluate vehicle detection using precision, recall, F1-score, vehicle-count error against dataset-provided or manually verified counts, and processing time per video or frame. These metrics help assess the quality and computational cost of the video-analysis module. Numeric thresholds are To Be Defined *(OI-10)*.

---

## 7. Non-Functional Requirements

Non-functional requirements define the quality attributes and operational constraints of the system.

**Table 18: Non-functional requirements**

| ID | 3-Digit Alias | Category | Requirement | Level |
| :--- | :--- | :--- | :--- | :--- |
| **NFR-01** | `NFR-001` | Usability | The dashboard and experiment workflow shall be usable without requiring users to edit source code. | Mandatory |
| **NFR-02** | `NFR-002` | Performance | Normal dashboard pages should load within three seconds under the agreed testing setup, excluding long-running video-processing, training, and simulation jobs. | Recommended |
| **NFR-03** | `NFR-003` | Reliability | Failed video-processing or simulation jobs shall display an appropriate error message and support retry where feasible. | Mandatory |
| **NFR-04** | `NFR-004` | Security | Passwords shall be stored using an appropriate password-hashing method, and protected endpoints shall require authorization. | Mandatory |
| **NFR-05** | `NFR-005` | Data Integrity | Every result shall be linked to the experiment configuration and controller version that produced it. | Mandatory |
| **NFR-06** | `NFR-006` | Reproducibility | The system shall store random seeds and relevant experiment parameters. | Mandatory |
| **NFR-07** | `NFR-007` | Maintainability | Video analysis, simulation, Reinforcement Learning, Genetic Algorithm, and API logic shall be organized into separate modules. | Mandatory |
| **NFR-08** | `NFR-008` | Compatibility | The web application shall support current desktop versions of Google Chrome and Microsoft Edge. | Mandatory |
| **NFR-09** | `NFR-009` | Scalability | Long-running simulation and training tasks shall run through a managed background worker rather than blocking web requests. | Mandatory |
| **NFR-10** | `NFR-010` | Safety | The system shall not expose a control interface to live public-road traffic signals. | Mandatory |

*Note: These are proposed targets. Performance claims must be verified on the team's actual hardware. The "Level" column reflects the keyword used in the source SRS ("shall" = Mandatory; "should" = Recommended).*

---

## 8. Use-Case Descriptions

#### Figure 2: High-Level Use-Case Diagram

The diagram below shows the high-level use cases for ITSOS. The administrative capability (`FR-16`) is included for completeness alongside the five core use cases (`UC-01` through `UC-05`). Detailed specifications for all use cases are provided in [docs/use_cases.md](use_cases.md).

```mermaid
%%{init: {
  "flowchart": {
    "nodeSpacing": 45,
    "rankSpacing": 90,
    "curve": "linear",
    "htmlLabels": true
  },
  "theme": "neutral"
}}%%
flowchart LR
    subgraph Actors["System Actors"]
        direction TB
        RegUser["<b>Registered User</b>"]
        Researcher["<b>Researcher</b>"]
        Admin["<b>Administrator</b>"]
    end

    subgraph ITSOSBoundary["ITSOS System Boundary"]
        direction TB
        UC01(["UC-01: Upload and Analyse<br/>a Traffic Video"])
        UC02(["UC-02: Run a Traffic<br/>Simulation"])
        UC03(["UC-03: Train the RL<br/>Controller"])
        UC04(["UC-04: Optimize Signal<br/>Timings Using GA"])
        UC05(["UC-05: Compare Controllers<br/>and Export Results"])
        AdminFunc(["Administration (FR-16):<br/>Manage Users and Datasets"])
    end

    RegUser --> UC01
    RegUser --> UC02
    RegUser --> UC03
    RegUser --> UC04
    RegUser --> UC05

    Researcher --> UC03
    Researcher --> UC04

    Admin --> AdminFunc
```

**Explanation of Components and Relationships (Figure 2):**
- **Registered User:** Primary actor capable of executing all five core analytical and simulation use cases (`UC-01` to `UC-05`).
- **Researcher:** Specialized actor role identified for advanced optimization workflows (`UC-03` RL training and `UC-04` GA optimization).
- **Administrator:** System management actor responsible for user account governance and sample dataset management (`FR-16`).

### 8.1 UC-01: Upload and Analyse a Traffic Video

| Field | Description |
| :--- | :--- |
| **Primary Actor** | Registered User |
| **Precondition** | The user is logged in and has a supported video file. |
| **Main Flow** | 1. The user opens the Video Analysis page.<br/>2. The user uploads a supported video.<br/>3. The system validates the file.<br/>4. A video-processing worker extracts selected frames.<br/>5. The vehicle detector processes the frames.<br/>6. The system displays vehicle counts, annotated frames, and processing status. |
| **Postcondition** | Video metadata and available analysis results are stored. |
| **Related Requirements** | `FR-03` to `FR-06`; `VPR-01` to `VPR-07`; `WP-02`. |

### 8.2 UC-02: Run a Traffic Simulation

| Field | Description |
| :--- | :--- |
| **Primary Actor** | Registered User |
| **Precondition** | A valid intersection and traffic scenario are available. |
| **Main Flow** | 1. The user selects the intersection and traffic-demand scenario.<br/>2. The user selects a controller and simulation settings.<br/>3. The system validates the configuration.<br/>4. SUMO executes the simulation.<br/>5. The evaluation engine calculates traffic metrics.<br/>6. The system stores the results and experiment status. |
| **Postcondition** | Simulation results are available for review. |
| **Related Requirements** | `FR-07`, `FR-08`, `FR-11`, `FR-13`; `ISR-01` to `ISR-04`; `WP-03`. |

### 8.3 UC-03: Train the Reinforcement Learning Controller

| Field | Description |
| :--- | :--- |
| **Primary Actor** | Registered User or Researcher |
| **Precondition** | The simulation environment and RL configuration are available. |
| **Main Flow** | 1. The user selects training parameters.<br/>2. The system starts a background training job.<br/>3. The agent interacts with the simulation and receives rewards.<br/>4. The system records training progress and episode metrics.<br/>5. The trained policy is saved for evaluation. |
| **Postcondition** | A trained policy is available for testing. |
| **Related Requirements** | `FR-09`, `FR-11`; `NFR-09`; `WP-04`. |

### 8.4 UC-04: Optimize Signal Timings Using GA

| Field | Description |
| :--- | :--- |
| **Primary Actor** | Registered User or Researcher |
| **Precondition** | The simulation environment and GA configuration are available. |
| **Main Flow** | 1. The user selects the traffic scenario and GA parameters.<br/>2. The system generates candidate timing plans.<br/>3. Candidates are evaluated through simulation.<br/>4. The algorithm evolves candidates over successive generations.<br/>5. The system saves the best valid timing plan and its metrics. |
| **Postcondition** | The best candidate is available for comparison. |
| **Related Requirements** | `FR-10`, `FR-11`; `NFR-09`; `WP-05`. |

### 8.5 UC-05: Compare Controllers and Export Results

| Field | Description |
| :--- | :--- |
| **Primary Actor** | Registered User |
| **Precondition** | Completed experiment results are available. |
| **Main Flow** | 1. The user selects completed experiments.<br/>2. The system checks whether their configurations are comparable.<br/>3. The system displays metrics in charts and tables.<br/>4. The user exports a CSV summary or PDF report. |
| **Postcondition** | The comparison is displayed and the requested report is generated. |
| **Related Requirements** | `FR-12`, `FR-14`; `WP-06`. |

### 8.6 Core Operational Workflows

#### Figure 3: Simulation and Controller Execution Workflow

This activity diagram illustrates the end-to-end control flow when a user configures and runs a traffic simulation under Fixed-Time, Reinforcement Learning, or Genetic Algorithm control.

```mermaid
%%{init: {
  "flowchart": {
    "nodeSpacing": 50,
    "rankSpacing": 65,
    "curve": "linear",
    "htmlLabels": true
  },
  "theme": "neutral"
}}%%
flowchart TB
    Start(["User Starts Workflow"]) --> SelectScenario["Select Intersection &<br/>Traffic Scenario"]
    SelectScenario --> SelectCtrl["Select Controller"]
    SelectCtrl --> CtrlChoice{"Controller Type?"}

    CtrlChoice -->|"Fixed-Time"| LoadFT["Load Predefined<br/>Timing Plan"]
    CtrlChoice -->|"Reinforcement Learning"| LoadRL["Load Trained<br/>Q-Learning Policy"]
    CtrlChoice -->|"Genetic Algorithm"| GenGA["Generate & Evaluate<br/>Timing Candidates"]

    LoadFT --> Validate["Validate Signal Phases &<br/>Timing Constraints"]
    LoadRL --> Validate
    GenGA --> Validate

    Validate --> StartSUMO["Start SUMO Simulation"]
    StartSUMO --> TraCI["Controller Interacts<br/>Through TraCI"]
    TraCI --> Collect["Collect Traffic Metrics"]
    Collect --> Save["Save Configuration & Results"]
    Save --> Display["Display Metrics & Comparison"]
    Display --> Finish(["User Reviews Results"])
```

**Explanation of Workflow (Figure 3):**
1. The user selects an intersection network (`four_way_intersection`) and traffic-demand scenario (`low`, `medium`, `high`, or `rush_hour`).
2. Depending on the selected controller type, the system loads predefined fixed timings, loads a trained Q-learning policy, or generates/evaluates GA timing candidates.
3. All timing configurations pass through strict phase and safety constraint validation (`ISR-04`) before invoking SUMO via TraCI, collecting performance metrics, persisting results in MySQL, and rendering comparison charts.

#### Figure 4: Traffic Video Analysis Workflow

This activity diagram depicts the validation and computer-vision processing flow for uploaded traffic videos.

```mermaid
%%{init: {
  "flowchart": {
    "nodeSpacing": 55,
    "rankSpacing": 65,
    "curve": "linear",
    "htmlLabels": true
  },
  "theme": "neutral"
}}%%
flowchart TB
    UserStart(["User Initiates Upload"]) --> Upload["Upload Traffic Video"]
    Upload --> CheckValid{"File Valid?<br/>(Format, Size, Integrity)"}

    CheckValid -->|"No"| ShowErr["Display Clear<br/>Validation Error"]
    CheckValid -->|"Yes"| StoreJob["Store Video File &<br/>Create Analysis Job"]

    StoreJob --> Extract["Extract Video Frames<br/>(OpenCV / FFmpeg)"]
    Extract --> Detect["Detect Vehicles<br/>(Pretrained Detector)"]
    Detect --> Track["Track Vehicles Across Frames<br/>(Where Supported)"]
    Track --> Count["Estimate Vehicle Counts &<br/>Traffic Density"]
    Count --> SaveMeta["Save Analysis Metadata &<br/>Annotated Outputs"]
    SaveMeta --> RenderUI["Display Charts &<br/>Annotated Output"]
    RenderUI --> UserEnd(["User Reviews Analysis"])
```

**Explanation of Workflow (Figure 4):**
1. Uploaded video files are validated for format (`MP4`), file size, and stream integrity (`FR-04`, `VPR-01`, `VPR-02`).
2. Invalid files immediately return a descriptive error (`AT-02`). Valid files are stored on disk and queued for background processing.
3. The video worker extracts frames, runs object detection and optional multi-object tracking, computes vehicle counts and density levels, and stores structured metadata in MySQL for UI visualization.

---

## 9. Acceptance Criteria and Success Metrics

### 9.1 Proposed Acceptance Tests

**Table 19: Acceptance tests**

| ID | Test | Pass Condition | Related Requirements |
| :--- | :--- | :--- | :--- |
| **AT-01** | Supported Video Upload | The video is accepted and assigned a processing status. | `FR-03` |
| **AT-02** | Invalid Video Upload | An unsupported or corrupt file is rejected with a clear error message. | `FR-04`, `VPR-02` |
| **AT-03** | Video Analysis | Vehicle counts and processing status are displayed for a suitable sample video. | `FR-05`, `FR-06` |
| **AT-04** | Fixed-Time Simulation | The simulation completes and baseline metrics are stored. | `FR-08`, `FR-11` |
| **AT-05** | RL Training | Training completes and the saved policy can be loaded for evaluation. | `FR-09` |
| **AT-06** | GA Optimization | A valid timing plan and fitness history are saved. | `FR-10` |
| **AT-07** | Controller Comparison | Results from all three controllers are displayed with relevant metrics and configuration details. | `FR-12` |
| **AT-08** | Signal Safety Constraints | No conflicting green movements occur in the defined simulation scenarios. | `ISR-04` |
| **AT-09** | Report Export | CSV and PDF reports contain the recorded experiment metrics. | `FR-14` |
| **AT-10** | Reproducibility | The stored configuration and random seed allow a run to be repeated under the same software setup. | `NFR-05`, `NFR-06` |

*Note: Requirements without a dedicated acceptance test in the original SRS are listed in [Appendix A](#appendix-a-requirements-traceability-matrix) and `OI-11`, and are covered by supplementary test cases in [docs/test_plan.md](test_plan.md).*

### 9.2 Research Success Criteria

The project will be considered successful if the following criteria are met. No specific percentage reduction in congestion will be promised before the experiments are conducted.

1. All three controllers execute within the same simulation environment.
2. Their performance is measured using a documented experimental protocol.
3. The RL controller produces valid actions and the GA produces feasible timing schedules.
4. Experiments can be reproduced and their results explained.
5. The final report identifies which controller performs best under the tested traffic conditions.

---

## 10. Constraints, Assumptions, Dependencies, and Risks

### 10.1 Constraints

- The initial implementation will focus on one four-way intersection.
- Video processing and model training will depend on available hardware resources.
- The project will use a simulation environment rather than live traffic infrastructure.
- Dataset access and licensing may limit the choice of video samples.
- The number of GA candidates and training episodes may need to be limited.

### 10.2 Assumptions

- Suitable traffic videos or sample datasets can be obtained legally.
- SUMO can be installed and configured on the development environment.
- The team can implement the required Python, web, and database components.
- Traffic controllers can be evaluated using comparable simulation conditions.

### 10.3 Dependencies

- SUMO and TraCI for simulation and signal interaction.
- Access to datasets whose licences and usage terms permit the intended use ([Section 5.1](#51-data-sources-and-datasets)).
- A compatible vehicle detector, subject to model and dataset licensing ([Section 4.2](#42-software-interfaces)).
- Hardware resources adequate for video processing and model training.

### 10.4 Risks and Mitigation

**Table 20: Risks and mitigation**

| Risk | Mitigation |
| :--- | :--- |
| **Dataset is too large.** | Start with short clips and selected frames rather than downloading unnecessary data. |
| **Videos do not contain useful intersection views.** | Inspect sample clips before finalizing the dataset. |
| **Vehicle counting is inaccurate.** | Use suitable camera views, annotated samples, and manual validation. |
| **RL training takes too long.** | Start with a single intersection and tabular Q-learning. |
| **GA requires too many simulation runs.** | Limit population size and generations, and cache repeated evaluations where valid. |
| **RL performs well only in one scenario.** | Evaluate different traffic-demand levels and random seeds. |
| **Signal timing creates invalid transitions.** | Enforce phase compatibility and clearance intervals. |
| **Dataset licensing prevents redistribution.** | Document the source, follow its licence, and distribute only permitted materials. |
| **Results vary across machines.** | Record software versions, random seeds, and experiment configurations. |
| **Simulation results do not transfer directly to real roads.** | Clearly state that conclusions apply to the tested simulation scenarios. |

---

## 11. Project Scope Exclusions and Optional Items

### 11.1 Excluded Features

The initial version will not include:

- Direct connection to real traffic-light hardware.
- Deployment on public roads.
- Automatic control of real-world traffic intersections.
- Emergency-service priority integration.
- Guarantees of real-world traffic safety or performance.

### 11.2 Optional Items

The following items are optional or subject to later selection in the source SRS:

- Deep Q-Network (DQN) as an extension to tabular Q-learning, if time and computational resources permit.
- A vehicle-tracking component across frames (workflow step 4).
- Traffic-flow estimates as an optional element of the RL state.
- Celery and Redis for the background worker; DEAP or a custom implementation for the Genetic Algorithm; Gymnasium where suitable.

---

## 12. Development Phases and Project Deliverables

### 12.1 Development Phases

The project will be implemented incrementally to establish a working system before adding all advanced features.

**Table 21: Development phases**

| Phase | Activities |
| :--- | :--- |
| **Phase 1: Requirements and Feasibility** | - Finalize the SRS.<br/>- Identify suitable datasets and verify their licences.<br/>- Install and test SUMO.<br/>- Build a basic four-way intersection. |
| **Phase 2: Video Analysis** | - Implement video upload.<br/>- Extract frames.<br/>- Integrate vehicle detection.<br/>- Develop vehicle-count visualization.<br/>- Validate counts on suitable sample data. |
| **Phase 3: Simulator and Baseline Controller** | - Configure traffic-signal phases.<br/>- Implement the fixed-time controller.<br/>- Generate low-, medium-, and high-traffic scenarios.<br/>- Calculate and store baseline metrics. |
| **Phase 4: Reinforcement Learning and Genetic Algorithm** | - Implement tabular Q-learning.<br/>- Define the state, action, and reward functions.<br/>- Implement GA timing optimization.<br/>- Validate signal timing constraints.<br/>- Evaluate both methods in simulation. |
| **Phase 5: Integration and Evaluation** | - Connect the backend with the simulation and ML modules.<br/>- Integrate the frontend with backend APIs.<br/>- Develop controller comparison charts.<br/>- Generate experiment reports. |
| **Phase 6: Testing and Documentation** | - Execute acceptance tests.<br/>- Fix identified defects.<br/>- Prepare experiment logs and evaluation results.<br/>- Document limitations.<br/>- Prepare the final report and demonstration. |

### 12.2 Project Deliverables

The final project submission will include:

1. Approved Software Requirements Specification.
2. Software design and architecture diagrams.
3. Entity Relationship Diagram (ERD) and database schema.
4. React-based web application.
5. Python backend and API documentation.
6. Configured SUMO intersection and traffic scenarios.
7. Working fixed-time controller.
8. Working Reinforcement Learning controller.
9. Working Genetic Algorithm optimizer.
10. Video-analysis module with documented dataset sources.
11. Experiment logs and controller comparison charts.
12. Evaluation reports.
13. Test cases and test results.
14. Setup guide and user manual.
15. Final project report.
16. Project presentation and live demonstration.

---

## 13. References

The following sources provide technical documentation and research background for the project. Incomplete entries are flagged for verification in [Appendix B](#appendix-b-open-issues-and-items-for-review) (`OI-14`).

- **[1]** SUMO Official Documentation. Traffic simulation, traffic-light configuration, and simulation tools. Available: https://sumo.dlr.de/docs/index.html
- **[2]** SUMO TraCI Traffic-Light Tutorial. Official tutorial demonstrating how an external controller can interact with a simulated intersection. Available: https://sumo.dlr.de/userdoc/Tutorials/TraCI4Traffic_Lights.html
- **[3]** AI City Challenge — 2021 Dataset. Traffic-camera data and vehicle-counting evaluation information. Available: https://www.aicitychallenge.org/2021-data-and-evaluation/
- **[4]** BDD100K Dataset. Driving videos, annotations, and dataset information. Available: https://github.com/bdd100k/bdd100k
- **[5]** Deep Reinforcement Learning for Traffic Signal Control: A Review. *IEEE Access*, 2020. Research background on RL-based traffic signal control. DOI: `10.1109/ACCESS.2020.3034141`
- **[6]** Advances in Reinforcement Learning for Traffic Signal Control: A Review of Recent Progress. Research discussion of state design, reward functions, and traffic-signal evaluation. DOI: `10.1093/iti/liaf009`
- **[7]** SUMO-RL. Open-source reference implementation for Reinforcement Learning in SUMO. Available: https://github.com/LucasAlegre/sumo-rl
- **[8]** AI City Challenge — 2019 Dataset. Urban intersection and highway videos recorded using multiple cameras (source URL taken from Section 2.2.3 of the original SRS). Available: https://www.aicitychallenge.org/2019-data-sets/

---

## Appendix A. Requirements Traceability Matrix

The matrix below preserves the exact traceability from Table 22 of the approved SRS and extends it with cross-references to the Software Design Document ([docs/SDD.md](SDD.md)), API Specification ([docs/api_specification.md](api_specification.md)), Supplementary Use Cases ([docs/use_cases.md](use_cases.md)), and Test Plan ([docs/test_plan.md](test_plan.md)).

**Table 22: Requirements traceability matrix**

| Requirement ID | 3-Digit Alias | SRS Use Case(s) | Supplementary Use Case | Design Component (`SDD.md`) | API Endpoint (`api_specification.md`) | Acceptance / Planned Test(s) | SRS Coverage Note |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **FR-01** | `FR-001` | — | `UC-06` *(Proposed)* | `backend/app/services/auth_service.py`, `frontend/src/pages/Login.jsx` | `POST /api/auth/register`, `POST /api/auth/login` | `TC-FUNC-01`, `TC-FUNC-02` | No use case or acceptance test defined in original SRS (`OI-11`). |
| **FR-02** | `FR-002` | — | `UC-07` *(Proposed)* | `backend/app/api/v1/dashboard.py`, `frontend/src/pages/Dashboard.jsx` | `GET /api/dashboard/summary` | `TC-FUNC-03` | No use case or acceptance test defined in original SRS (`OI-11`). |
| **FR-03** | `FR-003` | `UC-01` | — | `backend/app/services/video_service.py`, `frontend/src/components/video/VideoUploader.jsx` | `POST /api/videos` | `AT-01`, `TC-FUNC-04` | Covered. |
| **FR-04** | `FR-004` | `UC-01` | — | `backend/app/services/video_service.py`, `ml-engine/src/traffic_ml/video_analysis/video_loader.py` | `POST /api/videos` | `AT-02`, `TC-FUNC-05` | Covered. |
| **FR-05** | `FR-005` | `UC-01` | — | `ml-engine/src/traffic_ml/video_analysis/vehicle_detector.py`, `vehicle_counter.py` | `POST /api/videos/{id}/analyze` | `AT-03`, `TC-ML-01` | Covered. |
| **FR-06** | `FR-006` | `UC-01` | — | `ml-engine/src/traffic_ml/video_analysis/visualization.py`, `frontend/src/pages/VideoAnalysis.jsx` | `GET /api/videos/{id}` | `AT-03`, `TC-FUNC-06` | Covered. |
| **FR-07** | `FR-007` | `UC-02` | — | `backend/app/api/v1/intersections.py`, `simulation/networks/four_way_intersection/` | `POST /api/intersections` | `TC-SIM-01` | No dedicated acceptance test in original SRS (`OI-11`). |
| **FR-08** | `FR-008` | `UC-02` | — | `ml-engine/src/traffic_ml/controllers/fixed_time_controller.py` | `POST /api/experiments/{id}/run` | `AT-04`, `TC-SIM-02` | Covered. |
| **FR-09** | `FR-009` | `UC-03` | — | `ml-engine/src/traffic_ml/reinforcement_learning/q_learning_agent.py`, `rl_controller.py` | `POST /api/experiments/{id}/train-rl` | `AT-05`, `TC-ML-02` | Covered. |
| **FR-10** | `FR-010` | `UC-04` | — | `ml-engine/src/traffic_ml/genetic_algorithm/optimizer.py`, `ga_controller.py` | `POST /api/experiments/{id}/optimize-ga` | `AT-06`, `TC-ML-03` | Covered. |
| **FR-11** | `FR-011` | `UC-02`, `UC-03`, `UC-04` | — | `backend/app/repositories/experiment_repository.py`, `database/schema.sql` | `POST /api/experiments`, `GET /api/experiments/{id}/metrics` | `AT-04`, `TC-INT-01` | Partially covered in SRS (fixed-time results only). |
| **FR-12** | `FR-012` | `UC-05` | — | `ml-engine/src/traffic_ml/evaluation/comparison.py`, `frontend/src/pages/Comparison.jsx` | `GET /api/experiments/compare` | `AT-07`, `TC-FUNC-07` | Covered. |
| **FR-13** | `FR-013` | `UC-02` | — | `backend/app/services/simulation_service.py`, `frontend/src/pages/Simulation.jsx` | `GET /api/experiments/{id}/metrics` | `TC-SIM-03` | No dedicated acceptance test in original SRS (`OI-11`). |
| **FR-14** | `FR-014` | `UC-05` | — | `ml-engine/src/traffic_ml/evaluation/report_generator.py`, `backend/app/services/report_service.py` | `GET /api/reports/{id}` | `AT-09`, `TC-FUNC-08` | Covered. |
| **FR-15** | `FR-015` | — | `UC-08` *(Proposed)* | `backend/app/api/v1/experiments.py`, `frontend/src/pages/Experiments.jsx` | `GET /api/experiments/{id}/metrics` | `TC-FUNC-09` | No use case or acceptance test defined in original SRS (`OI-11`). |
| **FR-16** | `FR-016` | — | `UC-09` *(Proposed)* | `backend/app/repositories/user_repository.py`, `datasets/manifests/dataset_sources.csv` | Admin management interface | `TC-FUNC-10` | No use case or acceptance test defined in original SRS (`OI-11`). |
| **ISR-04** | `ISR-004` | `UC-02` | — | `ml-engine/src/traffic_ml/genetic_algorithm/constraints.py`, `simulation/networks/four_way_intersection/traffic_lights.add.xml` | `POST /api/experiments/{id}/run` | `AT-08`, `TC-SIM-04` | Covered. |
| **NFR-05, NFR-06** | `NFR-005`, `NFR-006` | `UC-02` | — | `ml-engine/src/traffic_ml/utils/random_seed.py`, `backend/app/models/experiment.py` | `POST /api/experiments` | `AT-10`, `TC-NFR-01` | Covered. |

---

## Appendix B. Open Issues and Items for Review

The following items require review or a decision from the project team or instructor. None has been resolved silently; the source SRS wording has been preserved wherever a conflict or gap exists.

**Table 23: Open issues and items for review**

| ID | Topic | Description / Decision Required |
| :--- | :--- | :--- |
| **OI-01** | Title page details | University, department, course, instructor, team members, and IDs were populated on the cover page (`Hasaan Akbar SP24-BSE-061`, `Mansoor Ali Khan SP24-BSE-059`, `Mrs. Naima Javed`, `COMSATS University, Islamabad`). Confirm final cover formatting if required. |
| **OI-02** | Traffic-demand levels | Section 1.4.2 lists low, medium, high, and rush-hour scenarios (and `simulation/scenarios/rush_hour.json` exists in the repository structure), whereas `ISR-03` and Phase 3 list only low, medium, and high. Confirm whether rush-hour is a required fourth scenario. |
| **OI-03** | Researcher role | `UC-03` and `UC-04` name "Researcher" as a possible actor, but no such user class or role value is defined elsewhere. Confirm whether it is a distinct role in the `Users.role` column or synonymous with Registered User. |
| **OI-04** | Simulation parameter values | Valid ranges and defaults for simulation duration, random seed, green durations, yellow and clearance intervals, and number of evaluation runs are not specified (Table 9). |
| **OI-05** | Video validation limits | Maximum file size, maximum duration, and any supported format other than MP4 are not specified (`FR-04`, `VPR-01`, `VPR-02`). |
| **OI-06** | Weights $\alpha$ and $\beta$ | The symbols $\alpha$ and $\beta$ are reused with different meanings: in the RL reward $\alpha$ weights queue length and $\beta$ weights waiting time, whereas in the GA fitness $\alpha$ weights waiting time and $\beta$ weights queue length. Values are not specified. Distinct symbols (e.g., $\alpha_r, \beta_r$ vs. $\alpha_g, \beta_g$) are suggested, subject to approval. |
| **OI-07** | RL design details | State variables, action set, and discretization are stated as "may". Q-learning hyperparameters (learning rate, discount factor, exploration strategy) and training length are not specified. |
| **OI-08** | GA design details | Population size, number of generations, selection method, crossover and mutation rates, timing bounds, and whether invalid candidates are rejected or repaired are not specified. |
| **OI-09** | NFR-02 test setup | `NFR-02` uses "should" and refers to an "agreed testing setup" that is not defined, and no reference hardware is given. |
| **OI-10** | Detection acceptance thresholds | No numeric targets are given for precision, recall, F1-score, count error, or processing time; `AT-03` only requires that counts and status are displayed. |
| **OI-11** | Test coverage gaps | `FR-01`, `FR-02`, `FR-07`, `FR-13`, `FR-15`, and `FR-16` have no dedicated acceptance test in the original SRS, and `FR-01`, `FR-02`, `FR-15`, and `FR-16` have no use case in Table 22. `NFR-01` to `NFR-04` and `NFR-07` to `NFR-09` also have no acceptance test in Table 19. Supplementary use cases (`UC-06` to `UC-09`) and test cases (`TC-*`) have been proposed in `use_cases.md` and `test_plan.md` to close these gaps. |
| **OI-12** | Best-performing controller | The default "selected metric" for the dashboard and the rules for deciding that experiment configurations are "comparable" (`UC-05`, step 2) are not defined. |
| **OI-13** | Report contents | The structure and content of the PDF and CSV reports, and the PDF-generation library, are not specified. |
| **OI-14** | References and licences | Reference `[5]` lacks author names and `[6]` lacks authors and publication details; both DOIs, and all URLs and access dates, should be verified. Reference `[8]` was added from Section 2.2.3 of the SRS because it was not in the original list. Dataset licences must be verified before selection. |
| **OI-15** | Academic level | The source SRS Document Control states "Semester Project"; the title page uses "6th Semester Project" from the supplied project brief. Please confirm. |
| **OI-16** | Pending technology decisions | The final detector and RL implementation are to be decided after feasibility testing. Celery and Redis are optional, while `NFR-09` requires a managed background worker; confirm the intended approach. |
