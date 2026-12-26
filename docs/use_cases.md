# Use Case Specification Document
## Intelligent Traffic Signal Optimization System (ITSOS)

---

## Document Control

| Field | Details |
| :--- | :--- |
| **Project Title** | Intelligent Traffic Signal Optimization System (ITSOS) |
| **Document Title** | Use Case Specification Document |
| **Document Version** | 1.0 |
| **Status** | Aligned with Approved SRS v1.0 & SDD v1.0 |
| **Authors** | Hasaan Akbar (`SP24-BSE-061`), Mansoor Ali Khan (`SP24-BSE-059`) |
| **Supervisor** | Mrs. Naima Javed |
| **Institution** | Department of Computer Science, COMSATS University, Islamabad |
| **Authoritative References** | [SRS.md Section 8](SRS.md#8-use-case-descriptions), [SDD.md Section 6](SDD.md#6-system-overview) |

### Related Documentation

- [Software Requirements Specification (SRS)](SRS.md)
- [Software Design Document (SDD)](SDD.md)
- [System Architecture Document](architecture.md)
- [API Specification](api_specification.md)
- [Software Test Plan](test_plan.md)
- [Project Root README](../README.md)

---

## Table of Contents

1. [System Actors and Descriptions](#1-system-actors-and-descriptions)
2. [Use Case Overview](#2-use-case-overview)
3. [UML Use Case Diagrams](#3-uml-use-case-diagrams)
4. [Relationships Between Use Cases](#4-relationships-between-use-cases)
5. [Core Approved Use Case Specifications (`UC-01` to `UC-05`)](#5-core-approved-use-case-specifications-uc-01-to-uc-05)
   - [5.1 UC-01: Upload and Analyse a Traffic Video](#51-uc-01-upload-and-analyse-a-traffic-video)
   - [5.2 UC-02: Run a Traffic Simulation](#52-uc-02-run-a-traffic-simulation)
   - [5.3 UC-03: Train the Reinforcement Learning Controller](#53-uc-03-train-the-reinforcement-learning-controller)
   - [5.4 UC-04: Optimize Signal Timings Using GA](#54-uc-04-optimize-signal-timings-using-ga)
   - [5.5 UC-05: Compare Controllers and Export Results](#55-uc-05-compare-controllers-and-export-results)
6. [Supplementary Proposed Use Case Specifications (`UC-06` to `UC-09` — Closing OI-11)](#6-supplementary-proposed-use-case-specifications-uc-06-to-uc-09--closing-oi-11)
   - [6.1 UC-06: Register and Authenticate User (Proposed for FR-01)](#61-uc-06-register-and-authenticate-user-proposed-for-fr-01)
   - [6.2 UC-07: View System Dashboard and Summaries (Proposed for FR-02)](#62-uc-07-view-system-dashboard-and-summaries-proposed-for-fr-02)
   - [6.3 UC-08: Browse Experiment History (Proposed for FR-15)](#63-uc-08-browse-experiment-history-proposed-for-fr-15)
   - [6.4 UC-09: Manage Users and Sample Datasets (Proposed for FR-16)](#64-uc-09-manage-users-and-sample-datasets-proposed-for-fr-16)
7. [Global Business Rules Catalogue](#7-global-business-rules-catalogue)

---

## 1. System Actors and Descriptions

The actors interacting with ITSOS are defined in [SRS Section 2.3 (Table 4)](SRS.md#23-user-classes-and-characteristics) and [SRS Section 2.1 (Figure 1)](SRS.md#21-product-perspective):

| Actor Name | Actor Type | Description & Responsibilities | Related Requirements |
| :--- | :--- | :--- | :--- |
| **Registered User** | Primary Human Actor | A user who has registered and logged in via the web interface. Uploads and analyses traffic videos, configures intersections and traffic-demand scenarios, executes simulations, trains RL models, runs GA optimizations, reviews experiment history, compares controllers, and exports CSV/PDF reports. | `FR-01` to `FR-15`, `WP-01` to `WP-06` |
| **Researcher** | Primary Human Actor | Referred to in `UC-03` and `UC-04` as an alternative primary actor (*"Registered User or Researcher"*) focused on configuring and executing Reinforcement Learning training and Genetic Algorithm optimization experiments *(see Open Issue `OI-03`)*. | `FR-09`, `FR-10`, `FR-11`, `WP-04`, `WP-05` |
| **Administrator** | Primary Human Actor | Privileged user role responsible for managing user accounts and maintaining available sample datasets. | `FR-16` |
| **SUMO Simulator (via TraCI)** | Secondary System Actor | External microscopic traffic simulation engine invoked by the ITSOS background worker via the TraCI Python interface to simulate vehicle flows and execute traffic signal phase transitions. | `FR-07` to `FR-10`, `FR-13`, `ISR-01` to `ISR-04` |
| **Background Worker & ML Engine** | Internal Subsystem Actor | Asynchronous worker subsystem (`video_worker.py`, `simulation_worker.py`, `training_worker.py`) executing computer vision, SUMO simulation, RL training, and GA optimization jobs without blocking web requests. | `NFR-09`, `VPR-03` |

---

## 2. Use Case Overview

To maintain strict fidelity to the approved [SRS](SRS.md) while addressing the coverage gaps documented in `Appendix A` and `OI-11` of the SRS, the use cases are organized into two clearly distinguished groups:

1. **Core Approved SRS Use Cases (`UC-01` to `UC-05`):** Explicitly defined in [SRS Section 8](SRS.md#8-use-case-descriptions).
2. **Supplementary Proposed Use Cases (`UC-06` to `UC-09`):** Explicitly labeled as **Proposed** to provide complete behavioral specifications for `FR-01` (Registration & Login), `FR-02` (Dashboard), `FR-15` (Experiment History), and `FR-16` (Administration), which had no dedicated use case tables in the source SRS (`OI-11`).

| Use Case ID | 3-Digit Alias | Use Case Name | Primary Actor | Status / Source | Mapped Requirements |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **UC-01** | `UC-001` | Upload and Analyse a Traffic Video | Registered User | **Approved (SRS Sec. 8.1)** | `FR-03` to `FR-06`, `VPR-01` to `VPR-07`, `WP-02` |
| **UC-02** | `UC-002` | Run a Traffic Simulation | Registered User | **Approved (SRS Sec. 8.2)** | `FR-07`, `FR-08`, `FR-11`, `FR-13`, `ISR-01` to `ISR-04`, `WP-03` |
| **UC-03** | `UC-003` | Train the Reinforcement Learning Controller | Registered User or Researcher | **Approved (SRS Sec. 8.3)** | `FR-09`, `FR-11`, `NFR-09`, `WP-04` |
| **UC-04** | `UC-004` | Optimize Signal Timings Using GA | Registered User or Researcher | **Approved (SRS Sec. 8.4)** | `FR-10`, `FR-11`, `NFR-09`, `WP-05` |
| **UC-05** | `UC-005` | Compare Controllers and Export Results | Registered User | **Approved (SRS Sec. 8.5)** | `FR-12`, `FR-14`, `WP-06` |
| **UC-06** | `UC-006` | Register and Authenticate User | Registered User / Unregistered Visitor | **Proposed (Closes OI-11)** | `FR-01`, `NFR-04` |
| **UC-07** | `UC-007` | View System Dashboard and Summaries | Registered User | **Proposed (Closes OI-11)** | `FR-02`, `WP-01`, `NFR-02` |
| **UC-08** | `UC-008` | Browse Experiment History | Registered User | **Proposed (Closes OI-11)** | `FR-11`, `FR-15`, `NFR-05`, `NFR-06` |
| **UC-09** | `UC-009` | Manage Users and Sample Datasets | Administrator | **Proposed (Closes OI-11)** | `FR-16` |

---

## 3. UML Use Case Diagrams

### Diagram 1: Core & Supplementary UML Use Case Diagram

This diagram presents the human actors, secondary simulator actor, and use cases inside the ITSOS system boundary.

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
    subgraph PrimaryActors["Primary Human Actors"]
        direction TB
        RegUser["<b>Registered User</b>"]
        Researcher["<b>Researcher</b>"]
        Admin["<b>Administrator</b>"]
    end

    subgraph ITSOSBoundary["ITSOS System Boundary"]
        direction TB
        UC06(["UC-06: Register and<br/>Authenticate User (FR-01)"])
        UC07(["UC-07: View System Dashboard<br/>and Summaries (FR-02)"])
        UC01(["UC-01: Upload and Analyse<br/>a Traffic Video (FR-03..06)"])
        UC02(["UC-02: Run a Traffic<br/>Simulation (FR-07, FR-08, FR-13)"])
        UC03(["UC-03: Train the RL<br/>Controller (FR-09)"])
        UC04(["UC-04: Optimize Signal<br/>Timings Using GA (FR-10)"])
        UC05(["UC-05: Compare Controllers<br/>and Export Results (FR-12, FR-14)"])
        UC08(["UC-08: Browse Experiment<br/>History (FR-15)"])
        UC09(["UC-09: Manage Users and<br/>Sample Datasets (FR-16)"])
    end

    subgraph SecondaryActors["Secondary System Actors"]
        direction TB
        SUMO["<b>SUMO Simulator</b><br/>(via TraCI)"]
    end

    RegUser --> UC06
    RegUser --> UC07
    RegUser --> UC01
    RegUser --> UC02
    RegUser --> UC03
    RegUser --> UC04
    RegUser --> UC05
    RegUser --> UC08

    Researcher --> UC03
    Researcher --> UC04

    Admin --> UC06
    Admin --> UC09

    UC02 --> SUMO
    UC03 --> SUMO
    UC04 --> SUMO
```

**Explanation of Use Case Diagram (Diagram 1):**
- **Left Column (`Primary Human Actors`):** Shows the three actor roles (`Registered User`, `Researcher`, and `Administrator`) initiating interactions with the ITSOS web application.
- **Center Subgraph (`ITSOS System Boundary`):** Contains the five core SRS use cases (`UC-01` to `UC-05`) and the four supplementary use cases (`UC-06` to `UC-09`) covering all 16 functional requirements (`FR-01` to `FR-16`).
- **Right Column (`Secondary System Actors`):** Shows `SUMO Simulator (via TraCI)` participating as a secondary actor in `UC-02`, `UC-03`, and `UC-04`.

---

## 4. Relationships Between Use Cases

### Diagram 2: Use Case Functional Dependency & Relationship Diagram

This diagram models the `<<include>>`, `<<extend>>`, and functional data-flow dependencies connecting the use cases within the ITSOS platform (matching the functional dependencies illustrated on page 28 of the SRS PDF).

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
    UC06(["UC-06: Authenticate User"])

    subgraph CoreOperations["Core Traffic & ML Operations"]
        direction LR
        UC01(["UC-01: Upload & Analyse<br/>Traffic Video"])
        UC02(["UC-02: Run Traffic<br/>Simulation (Fixed-Time)"])
        UC03(["UC-03: Train RL<br/>Controller"])
        UC04(["UC-04: Optimize Signal<br/>Timings Using GA"])
    end

    UC08(["UC-08: Record & Browse<br/>Experiment History (FR-11, FR-15)"])
    UC05(["UC-05: Compare Controllers &<br/>Export CSV/PDF Report"])
    UC07(["UC-07: View Dashboard<br/>Summary"])

    UC01 -.->|"«include»"| UC06
    UC02 -.->|"«include»"| UC06
    UC03 -.->|"«include»"| UC06
    UC04 -.->|"«include»"| UC06
    UC05 -.->|"«include»"| UC06

    UC01 -.->|"Informs Scenario Demand"| UC02
    UC02 -.->|"«include» records results"| UC08
    UC03 -.->|"«include» records results"| UC08
    UC04 -.->|"«include» records results"| UC08

    UC05 -.->|"«requires» comparable runs"| UC02
    UC05 -.->|"«requires» comparable runs"| UC03
    UC05 -.->|"«requires» comparable runs"| UC04
    UC05 -.->|"«include» reads"| UC08
    UC07 -.->|"«include» summarizes"| UC08
```

**Explanation of Use Case Relationships (Diagram 2):**
1. **Authentication Prerequisite (`<<include>> UC-06`):** All protected use cases require an authenticated session (`NFR-04`).
2. **Experiment Recording (`<<include>> UC-08`):** `UC-02` (Simulation), `UC-03` (RL Training), and `UC-04` (GA Optimization) automatically persist their configurations, seeds, and `Simulation Metrics` into the Experiment History (`FR-11`, `NFR-05`, `NFR-06`).
3. **Controller Comparison Dependencies (`UC-05`):** `UC-05` requires completed experiment records from `UC-02`, `UC-03`, and/or `UC-04` stored in `UC-08` to verify comparability and generate side-by-side charts and CSV/PDF reports.

---

## 5. Core Approved Use Case Specifications (`UC-01` to `UC-05`)

---

### 5.1 UC-01: Upload and Analyse a Traffic Video

**Use Case ID:** `UC-01` (Alias: `UC-001`)

**Use Case Name:** Upload and Analyse a Traffic Video

**Primary Actor:** Registered User

**Secondary Actors:** Background Video Worker (`video_worker.py`), Pretrained Vehicle Detector (`video_analysis/`)

**Description:** Allows a logged-in user to upload a supported MP4 traffic video file (or select a preloaded sample video), validate the file, run background computer-vision frame extraction and vehicle detection/counting, and inspect vehicle counts, estimated traffic density, and annotated frames (`FR-03` to `FR-06`, `VPR-01` to `VPR-07`, `WP-02`).

**Preconditions:**
1. The user is logged in (`FR-01`) and has a supported MP4 traffic video file or access to available sample datasets (`FR-03`).
2. The OpenCV/FFmpeg runtime and pretrained vehicle detector model are configured.

**Trigger:** The user navigates to the **Video Analysis Page (`WP-02`)** and submits a video upload or selects a sample video for analysis.

**Main Flow:**
1. The user opens the Video Analysis page (`WP-02`).
2. The user uploads a supported MP4 video file (`POST /api/videos`).
3. The system validates the file format (`MP4`), file size, duration, and stream integrity (`FR-04`, `VPR-01`, `VPR-02`) and stores the video file on disk while saving metadata in the `Videos` table (`VPR-06`).
4. The user initiates analysis (`POST /api/videos/{id}/analyze`), and a background video-processing worker (`video_worker.py`) extracts selected video frames (`Table 16 Step 2`).
5. The vehicle detector (`vehicle_detector.py`) processes the extracted frames to identify vehicles, optionally tracking them across frames (`vehicle_tracker.py`), and estimates vehicle counts and traffic density (`vehicle_counter.py`, `density_estimator.py`).
6. The system stores the analysis results in the `Video Analysis` table and displays vehicle counts, estimated traffic density, annotated frames, and completion status (`GET /api/videos/{id}`, `FR-05`, `FR-06`, `VPR-03`, `VPR-04`).

**Alternative Flows:**
- **AF-01.1 (Select Preloaded Sample Dataset Video):** At Step 2, instead of uploading a local file, the user selects an available sample video from `datasets/samples/` (`FR-03`, `WP-02`). The flow resumes at Step 4.
- **AF-01.2 (Analysis Without Model Training):** Per `VPR-07`, the user reviews the video-analysis outputs purely as traffic observations without initiating RL training or GA optimization.

**Exception Flows:**
- **EF-01.1 (Unsupported, Corrupt, or Oversized File):** At Step 3, if the file is not in MP4 format, is corrupt, or exceeds size/duration limits, the system rejects the upload (`HTTP 400`), does not start a worker job, and displays a clear validation error message (`VPR-02`, `AT-02`).
- **EF-01.2 (Background Processing Failure):** At Steps 4–5, if frame extraction or vehicle detection fails unexpectedly, the worker updates `Videos.status` to `FAILED`, logs the error, displays an error message in the UI, and allows the user to retry (`NFR-03`, `VPR-03`).

**Postconditions:**
- **Success Postcondition:** Video metadata (`Videos`) and derived analysis results (`Video Analysis` counts, traffic level, and annotated frame paths) are stored separately from the original video file (`VPR-06`) and displayed on `WP-02` (`AT-01`, `AT-03`).
- **Failure Postcondition:** No corrupted analysis metrics are saved; the failure status and error reason are recorded and displayed (`NFR-03`).

**Business Rules:**
- `BR-01` (`VPR-01`, `VPR-02`): Only valid MP4 files within configured size and duration bounds (`OI-05`) are accepted as primary video uploads.
- `BR-02` (`VPR-06`): Video metadata and derived statistics must be stored in MySQL separately from the binary video files on disk.
- `BR-03` (`SRS Section 6.1`): Video-derived estimates are treated as empirical observations for scenario configuration, not as complete closed-loop intersection state ground truth.

---

### 5.2 UC-02: Run a Traffic Simulation

**Use Case ID:** `UC-02` (Alias: `UC-002`)

**Use Case Name:** Run a Traffic Simulation

**Primary Actor:** Registered User

**Secondary Actors:** SUMO Simulator (via TraCI), Simulation Worker (`simulation_worker.py`), Evaluation Engine (`evaluation/`)

**Description:** Allows a logged-in user to select a four-way intersection and traffic-demand scenario (`low`, `medium`, `high`, or `rush_hour`), select a signal controller (`Fixed-Time`, `RL`, or `GA`) and simulation settings (duration, random seed), execute the simulation in SUMO via TraCI, monitor progress, and store the resulting traffic metrics (`FR-07`, `FR-08`, `FR-11`, `FR-13`, `ISR-01` to `ISR-04`, `WP-03`).

**Preconditions:**
1. The user is logged in (`FR-01`).
2. A valid four-way intersection configuration (`simulation/networks/four_way_intersection/intersection.sumocfg`) and traffic-demand scenario routes (`simulation/routes/`) are available.
3. SUMO and TraCI are installed and accessible in the host environment.

**Trigger:** The user configures simulation parameters on the **Intersection Simulator Page (`WP-03`)** and clicks **Start Simulation**.

**Main Flow:**
1. The user selects the four-way intersection and traffic-demand scenario (`low`, `medium`, `high`, or `rush_hour`).
2. The user selects a controller (`Fixed-Time`, `Reinforcement Learning`, or `Genetic Algorithm`) and simulation settings (`simulation_duration`, `seed`, phase durations; `SRS Table 9`).
3. The system validates the configuration, including phase compatibility and clearance intervals (`ISR-04`), and creates an `Experiments` record (`POST /api/experiments`).
4. The system dispatches the simulation job (`POST /api/experiments/{id}/run`), and `simulation_worker.py` launches SUMO and interacts with the intersection via TraCI while streaming/updating current signal phases and queue states (`FR-13`).
5. Upon simulation completion, the evaluation engine (`metrics.py`) calculates average waiting time, average queue length, throughput, total delay, maximum waiting time, and completion rate (`SRS Table 17`).
6. The system stores the metrics in `Simulation Metrics` (`FR-11`), updates `Experiments.status` to `COMPLETED`, and displays the results (`GET /api/experiments/{id}/metrics`).

**Alternative Flows:**
- **AF-02.1 (Stop Running Simulation):** While the simulation is in `RUNNING` status on `WP-03`, the user clicks **Stop Simulation**. The worker cleanly terminates the SUMO process via TraCI and marks the experiment status as `STOPPED` / `CANCELLED`.

**Exception Flows:**
- **EF-02.1 (Invalid Signal Phase or Timing Configuration):** At Step 3, if the configured green durations or phase transitions violate `ISR-04` (conflicting green signals or missing clearance intervals), the system rejects the request (`HTTP 400`) and displays a validation error.
- **EF-02.2 (SUMO / TraCI Runtime Failure):** At Step 4, if the SUMO process crashes or the TraCI connection drops, `simulation_worker.py` cleans up the child process, sets `Experiments.status = "FAILED"`, records the error details, and enables retry in the UI (`NFR-03`).

**Postconditions:**
- **Success Postcondition:** Simulation metrics are stored in `Simulation Metrics`, linked to the exact `experiment_id`, `controller_type`, `scenario`, and `seed` (`NFR-05`, `NFR-06`), and are available for review and comparison (`AT-04`, `AT-08`, `AT-10`).
- **Failure Postcondition:** Any child SUMO process is terminated cleanly and the experiment is marked `FAILED`.

**Business Rules:**
- `BR-04` (`ISR-04`): Conflicting traffic movements must never receive simultaneous green signals; mandatory yellow and clearance intervals must be enforced on every phase transition.
- `BR-05` (`NFR-05`, `NFR-06`): Every simulation result must store its random seed and reference the exact experiment configuration that produced it.
- `BR-06` (`NFR-10`): Simulation controllers shall only interact with the SUMO simulator and never expose a live hardware signal interface.

---

### 5.3 UC-03: Train the Reinforcement Learning Controller

**Use Case ID:** `UC-03` (Alias: `UC-003`)

**Use Case Name:** Train the Reinforcement Learning Controller

**Primary Actor:** Registered User or Researcher *(see `OI-03`)*

**Secondary Actors:** SUMO Simulator (via TraCI), Training Worker (`training_worker.py`), RL Subsystem (`reinforcement_learning/`)

**Description:** Allows a user or researcher to configure Reinforcement Learning training hyperparameters (episodes, learning rate, discount factor, exploration rate, reward weights $\alpha$ and $\beta$), execute a background tabular Q-learning training job in SUMO, monitor episode rewards and training progress, and save the learned policy for evaluation (`FR-09`, `FR-11`, `NFR-09`, `WP-04`).

**Preconditions:**
1. The user or researcher is logged in.
2. The SUMO simulation environment (`four_way_intersection`) and RL configuration (`state_encoder.py`, `action_space.py`, `reward_function.py`) are available.

**Trigger:** The user configures training parameters on the **RL Training Page (`WP-04`)** and clicks **Start RL Training**.

**Main Flow:**
1. The user selects the target traffic scenario, random seed, and RL training parameters (number of episodes, learning rate, discount factor, exploration schedule, and reward weights $\alpha, \beta$; `WP-04`).
2. The system creates the experiment and starts a non-blocking background training job (`POST /api/experiments/{id}/train-rl`, `NFR-09`).
3. Across each training episode, the Q-learning agent (`q_learning_agent.py`) observes the discretized traffic state (`state_encoder.py`), selects a legal phase action (`action_space.py`), applies it in SUMO via TraCI, and receives step reward $r_t = -(\alpha Q_t + \beta W_t)$ (`reward_function.py`).
4. The system records training progress and episode reward/delay metrics (`WP-04`).
5. Upon completing the configured episodes, `policy_manager.py` serializes the trained Q-table policy to `ml-engine/artifacts/rl_policies/`, records metadata in `RL Models` and evaluation metrics in `Simulation Metrics` (`FR-11`), and marks the experiment `COMPLETED`.

**Alternative Flows:**
- **AF-03.1 (Evaluate Existing Trained Policy):** On `WP-04`, the user selects a previously saved RL policy from `RL Models` and triggers an evaluation simulation run (`UC-02`) on an unseen traffic scenario or seed (`SDD Section 4.5`).

**Exception Flows:**
- **EF-03.1 (Invalid Hyperparameters):** At Step 1, if episodes $\le 0$, learning rate $\notin (0, 1]$, or discount factor $\notin [0, 1]$, the API rejects the request (`HTTP 422`) with a validation message.
- **EF-03.2 (Training Job Failure):** If a SUMO simulation episode fails during training, `training_worker.py` terminates the SUMO instance, marks the experiment `FAILED`, and allows the user to retry (`NFR-03`).

**Postconditions:**
- **Success Postcondition:** A trained Q-learning policy artifact is saved on disk, registered in `RL Models`, linked to its `experiment_id`, and ready for evaluation and comparison (`AT-05`).
- **Failure Postcondition:** Incomplete training state is flagged as `FAILED` with diagnostic logs.

**Business Rules:**
- `BR-07` (`SRS Section 6.4.3`, `ISR-04`): All actions selected by the RL agent must comply with minimum/maximum green durations and yellow/clearance intervals.
- `BR-08` (`SRS Section 6.4.4`): Step reward is computed according to $r_t = -(\alpha Q_t + \beta W_t)$ with documented weights $\alpha, \beta$ (`OI-06`).
- `BR-09` (`NFR-09`): RL training must execute in a managed background worker rather than blocking HTTP requests.

---

### 5.4 UC-04: Optimize Signal Timings Using GA

**Use Case ID:** `UC-04` (Alias: `UC-004`)

**Use Case Name:** Optimize Signal Timings Using GA

**Primary Actor:** Registered User or Researcher *(see `OI-03`)*

**Secondary Actors:** SUMO Simulator (via TraCI), Training Worker (`training_worker.py`), GA Subsystem (`genetic_algorithm/`)

**Description:** Allows a user or researcher to configure Genetic Algorithm parameters (population size, generation limit, mutation rate, crossover rate, fitness weights) for a traffic scenario, evolve candidate green-duration chromosomes through SUMO simulation evaluations, monitor fitness progression, and save the best valid signal timing plan (`FR-10`, `FR-11`, `NFR-09`, `WP-05`).

**Preconditions:**
1. The user or researcher is logged in.
2. The SUMO simulation environment and GA constraint configuration (`constraints.py`) are available.

**Trigger:** The user configures GA optimization settings on the **GA Optimization Page (`WP-05`)** and clicks **Start Optimization**.

**Main Flow:**
1. The user selects the traffic scenario, random seed, and GA parameters (`population_size`, `generations`, `mutation_rate`, fitness weights $\alpha, \beta$; `WP-05`).
2. The system starts a background GA optimization job (`POST /api/experiments/{id}/optimize-ga`) and generates an initial population of candidate green-duration chromosomes (`population.py`), repairing or rejecting any candidate that violates phase timing constraints (`constraints.py`, `SRS Section 6.5.3`).
3. Each valid candidate chromosome is evaluated through a SUMO traffic simulation run (`fitness_function.py`) using fitness score $F = -(\alpha \bar{W} + \beta \bar{Q})$.
4. The optimizer (`optimizer.py`) ranks candidates by fitness, selects parents (`selection.py`), applies crossover (`crossover.py`) and mutation (`mutation.py`), and evolves the population over the configured number of generations while recording fitness progression (`WP-05`).
5. The system saves the best valid timing plan to `ml-engine/artifacts/ga_best_plans/`, records optimization metadata in `GA Runs` and performance metrics in `Simulation Metrics` (`FR-11`), and displays the best timing plan and fitness curve on `WP-05`.

**Alternative Flows:**
- **AF-04.1 (Cached Evaluation of Identical Chromosomes):** During Step 3, if an identical chromosome $[g_1, g_2, g_3, g_4]$ has already been evaluated under the same deterministic scenario and seed, the optimizer reuses the cached fitness score to reduce simulation runtime (`SRS Table 20`).

**Exception Flows:**
- **EF-04.1 (Constraint Violation / Out-of-Bounds GA Settings):** If `population_size`, `generations`, or `mutation_rate` are outside permitted bounds, the backend returns `HTTP 422` and displays an error message.
- **EF-04.2 (Simulation Failure During Candidate Evaluation):** If SUMO fails during generation evaluation, the worker aborts the run cleanly, marks the experiment `FAILED`, and allows retry (`NFR-03`).

**Postconditions:**
- **Success Postcondition:** The best valid green-duration timing plan (`best_plan`) and its fitness history and evaluation metrics are stored in `GA Runs` and `Simulation Metrics` (`AT-06`).
- **Failure Postcondition:** Experiment status is set to `FAILED` with error details logged.

**Business Rules:**
- `BR-10` (`SRS Section 6.5.2`, `6.5.3`): Candidate chromosomes encode phase green durations while yellow and clearance intervals remain strictly enforced safety constants (`ISR-04`).
- `BR-11` (`SRS Section 6.5.4`): Candidate fitness is evaluated using $F = -(\alpha \bar{W} + \beta \bar{Q})$ where higher (less negative) fitness is preferred.

---

### 5.5 UC-05: Compare Controllers and Export Results

**Use Case ID:** `UC-05` (Alias: `UC-005`)

**Use Case Name:** Compare Controllers and Export Results

**Primary Actor:** Registered User

**Secondary Actors:** Evaluation & Report Engine (`comparison.py`, `report_generator.py`, `report_service.py`)

**Description:** Allows a logged-in user to select completed experiments across Fixed-Time, Reinforcement Learning, and Genetic Algorithm controllers, verify that their simulation configurations are comparable, inspect side-by-side performance tables and Recharts visualizations, and export experiment summaries in CSV or PDF format (`FR-12`, `FR-14`, `WP-06`).

**Preconditions:**
1. The user is logged in.
2. Completed experiment results (e.g., from `UC-02`, `UC-03`, and `UC-04`) are stored in `Experiments` and `Simulation Metrics`.

**Trigger:** The user navigates to the **Results and Reports Page (`WP-06`)** (or `Comparison.jsx` / `Reports.jsx`), selects completed experiments, and requests comparison or report export.

**Main Flow:**
1. The user selects two or more completed experiments (such as Fixed-Time baseline, Q-learning RL, and GA controller runs).
2. The system checks whether their configurations (intersection, traffic-demand scenario, and simulation duration) are comparable (`GET /api/experiments/compare`, `OI-12`).
3. The system displays comparative metrics (`avg_waiting_time`, `avg_queue_length`, `throughput`, `total_delay`, `max_waiting_time`, `completion_rate`) in structured tables (`MetricsTable.jsx`) and charts (`ControllerComparison.jsx`, `PerformanceChart.jsx`).
4. The user clicks **Export CSV** or **Export PDF** (`GET /api/reports/{id}?format=csv|pdf`), and the system generates and downloads the requested summary or report (`FR-14`).

**Alternative Flows:**
- **AF-05.1 (Single-Experiment Report Export):** The user exports a CSV or PDF report for a single completed experiment without selecting multiple experiments.

**Exception Flows:**
- **EF-05.1 (Incomparable Experiment Configurations):** At Step 2, if the user selects experiments executed under different traffic scenarios (e.g., comparing a `low` demand Fixed-Time run against a `high` demand RL run), the system warns the user or blocks direct ranking until comparable runs are selected (`UC-05 Step 2`, `SDD Section 11`, `OI-12`).
- **EF-05.2 (Incomplete Experiment Selected):** If a selected experiment is still `RUNNING` or `FAILED`, the system notifies the user that only `COMPLETED` experiments with recorded metrics can be compared.

**Postconditions:**
- **Success Postcondition:** Side-by-side comparison tables and charts are displayed on `WP-06` (`AT-07`), and accurate CSV/PDF reports containing recorded experiment metrics are downloaded (`AT-09`).
- **Failure Postcondition:** If comparability fails, a clear explanation is displayed and no misleading comparison report is generated.

**Business Rules:**
- `BR-12` (`SRS Section 6.3`, `6.6`): Controller comparisons are valid only when evaluated under comparable traffic demand, intersection geometry, and simulation duration.
- `BR-13` (`FR-14`, `AT-09`): Exported CSV and PDF reports must reflect the exact metrics and experiment metadata stored in MySQL (`NFR-05`).

---

## 6. Supplementary Proposed Use Case Specifications (`UC-06` to `UC-09` — Closing OI-11)

> **Note:** As documented in `SRS Appendix A (Table 22)` and `Appendix B (OI-11)`, requirements `FR-01`, `FR-02`, `FR-15`, and `FR-16` had no dedicated use case tables in the original SRS. The four use cases below (`UC-06` to `UC-09`) are explicitly marked as **Proposed Supplementary Use Cases** to provide 100% requirement-to-use-case traceability.

---

### 6.1 UC-06: Register and Authenticate User (Proposed for FR-01)

**Use Case ID:** `UC-06` (Alias: `UC-006`) *(Proposed — Closes OI-11 for `FR-01`)*

**Use Case Name:** Register and Authenticate User

**Primary Actor:** Unregistered Visitor / Registered User

**Secondary Actors:** Authentication Service (`auth_service.py`, `security.py`)

**Description:** Allows a new user to create an account (`Register.jsx`) and an existing user to log in (`Login.jsx`) using valid credentials (`FR-01`, `NFR-04`).

**Preconditions:** The ITSOS web application and MySQL `Users` table are online.

**Trigger:** The user submits the Registration form or Login form.

**Main Flow:**
1. The user enters `name`, `email`, and `password` on the Registration page (`POST /api/auth/register`) or `email` and `password` on the Login page (`POST /api/auth/login`).
2. The system validates the input fields.
3. For registration, `security.py` hashes the password (`NFR-04`) and saves the new record in `Users`.
4. For login, `security.py` verifies the password against `Users.password_hash` and issues a signed authorization token.
5. The frontend stores the session state (`AuthContext.jsx`) and redirects the user to the Dashboard (`WP-01`).

**Alternative Flows:**
- **AF-06.1 (User Logout):** The logged-in user clicks Logout in `Navbar.jsx`, clearing the token and returning to `Login.jsx`.

**Exception Flows:**
- **EF-06.1 (Invalid Credentials or Duplicate Email):** The API returns `401 Unauthorized` (wrong password) or `400 Bad Request` (duplicate email), and `Login.jsx`/`Register.jsx` displays a clear error message.

**Postconditions:** The user is authenticated with a valid token and role context (`NFR-04`).

**Business Rules:** `BR-14` (`NFR-04`): Passwords must be hashed prior to storage; protected endpoints must verify authorization.

---

### 6.2 UC-07: View System Dashboard and Summaries (Proposed for FR-02)

**Use Case ID:** `UC-07` (Alias: `UC-007`) *(Proposed — Closes OI-11 for `FR-02`, `WP-01`)*

**Use Case Name:** View System Dashboard and Summaries

**Primary Actor:** Registered User

**Secondary Actors:** Dashboard API (`dashboard.py`)

**Description:** Displays an overview of recent experiments, total processed videos, completed simulations, summary performance metrics, and the best-performing controller (`FR-02`, `WP-01`).

**Preconditions:** The user is logged in.

**Trigger:** The user navigates to the **Dashboard Page (`WP-01`, `Dashboard.jsx`)**.

**Main Flow:**
1. The frontend requests `GET /api/dashboard/summary`.
2. The backend aggregates counts of processed videos (`Videos`), completed simulations (`Experiments`), recent experiment summaries (`Simulation Metrics`), and identifies the best-performing controller according to the selected metric (`WP-01`, `OI-12`).
3. The dashboard renders `MetricCard.jsx`, `RecentExperiments.jsx`, and `TrafficChart.jsx` within the target load time (`NFR-02`).

**Alternative Flows:**
- **AF-07.1 (Empty State):** If no experiments or videos exist yet, the dashboard displays zero counts and quick-start links to `VideoAnalysis.jsx` and `Simulation.jsx`.

**Exception Flows:**
- **EF-07.1 (API Fetch Error):** If the summary request fails, `ErrorMessage.jsx` displays an error notification with a retry button.

**Postconditions:** The user views up-to-date system summaries without modifying any data.

**Business Rules:** `BR-15` (`NFR-02`): Normal dashboard pages should load within 3 seconds under the agreed testing setup.

---

### 6.3 UC-08: Browse Experiment History (Proposed for FR-15)

**Use Case ID:** `UC-08` (Alias: `UC-008`) *(Proposed — Closes OI-11 for `FR-15`)*

**Use Case Name:** Browse Experiment History

**Primary Actor:** Registered User

**Secondary Actors:** Experiment Repository (`experiment_repository.py`)

**Description:** Allows a logged-in user to browse their previous simulation, RL training, and GA optimization experiments, inspect saved configurations and random seeds, and view historical metrics (`FR-11`, `FR-15`, `NFR-05`, `NFR-06`).

**Preconditions:** The user is logged in.

**Trigger:** The user opens the **Experiments Page (`Experiments.jsx`)**.

**Main Flow:**
1. The user navigates to `Experiments.jsx`.
2. The system retrieves the list of recorded experiments (`Experiments`) and their associated `Simulation Metrics`, `RL Models`, and `GA Runs`.
3. The user filters or selects a historical experiment (`GET /api/experiments/{id}/metrics`) to inspect its exact controller type, scenario, random seed, status, and performance metrics.

**Alternative Flows:**
- **AF-08.1 (Re-run / Reproduce Historical Experiment):** Using the stored `scenario`, `controller_type`, and `seed` (`NFR-06`), the user launches a repeat run (`UC-02`) to verify reproducibility (`AT-10`).

**Exception Flows:**
- **EF-08.1 (Experiment Record Not Found):** If a requested experiment ID does not exist, the system returns `404 Not Found` and displays an error message.

**Postconditions:** Historical experiment details and metrics are displayed accurately.

**Business Rules:** `BR-16` (`NFR-05`, `NFR-06`): Every historical result must remain linked to its experiment configuration, controller version, and random seed.

---

### 6.4 UC-09: Manage Users and Sample Datasets (Proposed for FR-16)

**Use Case ID:** `UC-09` (Alias: `UC-009`) *(Proposed — Closes OI-11 for `FR-16`)*

**Use Case Name:** Manage Users and Sample Datasets

**Primary Actor:** Administrator

**Secondary Actors:** User Repository (`user_repository.py`), Dataset Manifest (`datasets/manifests/dataset_sources.csv`)

**Description:** Allows an Administrator to manage registered user accounts and maintain the curated sample datasets available to users (`FR-16`).

**Preconditions:** The actor is logged in with `role = "Administrator"`.

**Trigger:** The Administrator accesses the administrative management controls.

**Main Flow:**
1. The Administrator views registered user accounts (`Users`) or registered sample datasets (`datasets/samples/` and `dataset_sources.csv`).
2. The Administrator updates a user account's status/role or registers/updates a verified sample traffic video clip after confirming dataset license compliance (`SRS Section 5.2`).
3. The system validates administrator permissions and persists the changes.

**Alternative Flows:**
- **AF-09.1 (Deactivate Sample Clip):** The Administrator removes a sample video reference if its external dataset license is not verified.

**Exception Flows:**
- **EF-09.1 (Unauthorized Role Access):** If a non-administrator attempts to invoke administrative actions, the backend returns `403 Forbidden` (`NFR-04`).

**Postconditions:** User accounts and sample dataset manifests are updated.

**Business Rules:** `BR-17` (`SRS Section 5.2`, `FR-16`): Only users with the `Administrator` role may manage user accounts and sample datasets, and all sample videos must comply with dataset licensing terms.

---

## 7. Global Business Rules Catalogue

| Rule ID | Rule Statement | Source Requirement |
| :--- | :--- | :--- |
| **BR-01** | Primary video uploads must be in `.mp4` format and pass size, duration, and stream integrity checks. | `FR-04`, `VPR-01`, `VPR-02` |
| **BR-02** | Video metadata and analysis statistics must be stored in MySQL separately from raw video files on disk. | `VPR-06` |
| **BR-03** | Video-derived vehicle counts and density estimates are treated as observations for scenario setup rather than closed-loop signal state. | `SRS Section 6.1` |
| **BR-04** | Signal controllers must never assign simultaneous green lights to conflicting traffic movements and must enforce yellow/clearance intervals. | `ISR-04`, `AT-08` |
| **BR-05** | Every evaluation result must reference the exact experiment configuration, controller version, and random seed that produced it. | `NFR-05`, `NFR-06`, `AT-10` |
| **BR-06** | The system must operate strictly in simulation and never expose a control interface to live public-road traffic signals. | `NFR-10` |
| **BR-07** | Long-running video analysis, simulation, RL training, and GA optimization tasks must execute asynchronously via background workers. | `NFR-09`, `SRS Section 4.3` |
| **BR-08** | Controller comparisons (`UC-05`) require experiments to share comparable intersection, scenario, and duration configurations. | `FR-12`, `SRS Section 6.3`, `UC-05` |

