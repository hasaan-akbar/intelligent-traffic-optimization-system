# ITSOS ML Engine (`traffic-ml`)

Machine Learning, Computer Vision, Traffic Control, and Benchmarking Engine for the **Intelligent Traffic Signal Optimization System (ITSOS)**.

---

## 1. Overview & Architecture

`traffic-ml` is a standalone, modular Python 3.13 package that drives microscopic four-way intersection simulations in **Eclipse SUMO (via TraCI)** and analyzes traffic video footage using **OpenCV + Ultralytics YOLO11n**.

```text
ml-engine/
├── pyproject.toml                 # Package metadata, optional extras, pytest & ruff config
├── artifacts/
│   ├── detector_models/           # Pretrained YOLO weights (yolo11n.pt)
│   ├── ga_best_plans/             # Saved GA timing plans (JSON)
│   └── rl_policies/               # Saved tabular Q-Learning policies (JSON)
├── scripts/                       # 5 backend-ready CLI entry points
│   ├── analyze_video.py           # CV: detection, tracking, counting, density, annotation
│   ├── optimize_ga.py             # GA: evolutionary [g_ns, g_ew] signal optimization
│   ├── train_rl.py                # RL: tabular Q-Learning training & optional evaluation
│   ├── evaluate_controller.py     # Benchmark one controller (fixed_time | ga | rl)
│   └── compare_controllers.py     # Full 3-controller benchmark, stats, charts & PDF report
├── src/traffic_ml/
│   ├── config.py                  # Shared paths, SUMO network constants, scenario loader
│   ├── controllers/               # BaseController (ISR-04 safety), Fixed-Time, GA, RL
│   ├── genetic_algorithm/         # Chromosome, constraints, operators, fitness, optimizer
│   ├── reinforcement_learning/    # StateEncoder, ActionSpace, Reward, Q-Agent, PolicyManager
│   ├── video_analysis/            # VideoLoader, FrameExtractor, YOLO, IoUTracker, Counter, Density
│   ├── evaluation/                # MetricsCollector, Benchmark, Statistical Comparison, PDF Report
│   └── utils/                     # file_utils, logging_config, random_seed
└── tests/                         # Unit + SUMO/TraCI integration tests (pytest)
```

---

## 2. Installation & Prerequisites

- **Python:** `3.13.x` (`requires-python = ">=3.13,<3.14"`)
- **Eclipse SUMO:** `1.28.0` with `SUMO_HOME` set and `%SUMO_HOME%\bin` on `PATH`
- **Install editable package (from project root):**
  ```powershell
  pip install -e "ml-engine[vision,rl,sumo,dev]"
  ```

---

## 3. Core Modules

- **Controllers (`traffic_ml.controllers`):**
  - `BaseController` + `SumoSession`: Unified TraCI lifecycle, deterministic U-turn rerouting, seeded approach demand cloning, and centralized ISR-04 safety enforcement (`MIN_GREEN_S = 10 s`, `MAX_GREEN_S = 60 s`, 3 s yellow clearance, conflicting-green rejection).
  - `FixedTimeController`: Static `42 s / 42 s` baseline.
  - `GAController`: Applies validated `[g_ns, g_ew]` plans via `GAController.from_plan_file()`.
  - `RLController`: Inference-only (`explore=False`) adaptive controller backed by frozen Q-tables.
- **Genetic Algorithm (`traffic_ml.genetic_algorithm`):** Evolves `[g_ns, g_ew]` green durations under $F = -(1.0 \cdot \bar{W} + 2.5 \cdot \bar{Q})$ with tournament selection, uniform crossover, Gaussian mutation, elitism, fitness caching, and isolated seeded RNG.
- **Reinforcement Learning (`traffic_ml.reinforcement_learning`):** Tabular Q-Learning over discrete 4-tuple states `(ns_queue_bin, ew_queue_bin, phase_index, elapsed_bin)` with binary actions (`KEEP`, `SWITCH`), reward $r_t = -(\alpha Q_t + \beta \bar{W}_t)$, and validated JSON policy persistence.
- **Computer Vision (`traffic_ml.video_analysis`):** Streaming frame extraction (`OpenCV`), YOLO11n vehicle detection (`car`, `motorcycle`, `bus`, `truck`), Hungarian IoU tracking (`IoUTracker`), per-frame/unique/line-crossing counting, `LOW`/`MEDIUM`/`HIGH` density estimation, and annotated MP4/JSON export.
- **Evaluation & Reporting (`traffic_ml.evaluation`):** Per-vehicle `MetricsCollector`, multi-seed `benchmark.py`, paired statistical analysis (`comparison.py`: sample std `ddof=1`, paired t-test, 95% CI, Cohen's $d$), 9 Matplotlib PNG charts, and multi-page PDF report (`report_generator.py`).

---

## 4. CLI Entry Points & Exact Commands

All commands are designed to run from the repository root using the project virtual environment (`$PythonExe = ".\.venv\Scripts\python.exe"`):

### A. Computer Vision Video Analysis
```powershell
& $PythonExe ml-engine\scripts\analyze_video.py `
  --video path\to\traffic.mp4 --model yolo11n.pt --confidence 0.25 `
  --img-size 640 --frame-skip 2 --max-frames 60 `
  --output datasets\processed\video_analysis\clip_annotated.mp4 `
  --summary-out datasets\processed\video_analysis\clip_summary.json
```

### B. Genetic Algorithm Optimization
```powershell
& $PythonExe ml-engine\scripts\optimize_ga.py `
  --scenario rush_hour --population 8 --generations 6 --seeds 1 2 --end 900 --seed 42 `
  --out ml-engine\artifacts\ga_best_plans\ga_rush_hour_val.json `
  --history-out datasets\processed\ga_history_rush_hour.json
```

### C. Reinforcement Learning Training
```powershell
& $PythonExe ml-engine\scripts\train_rl.py `
  --scenario rush_hour --episodes 6 --seeds 1 2 3 --end 600 --seed 42 `
  --policy-out ml-engine\artifacts\rl_policies\rl_rush_hour.json `
  --history-out datasets\processed\rl_history_rush_hour.json --overwrite
```

### D. Single-Controller Evaluation
```powershell
& $PythonExe ml-engine\scripts\evaluate_controller.py `
  --controller rl --policy ml-engine\artifacts\rl_policies\rl_rush_hour.json `
  --scenario rush_hour --seeds 101 102 103 --end 600 `
  --out datasets\processed\eval_rl.csv --json-out datasets\processed\eval_rl.json --overwrite
```

### E. Full 3-Controller Benchmark & PDF Report
```powershell
& $PythonExe ml-engine\scripts\compare_controllers.py `
  --scenarios balanced rush_hour --controllers fixed_time ga rl `
  --seeds 101 102 103 104 105 --end 3600 --out-dir datasets\processed\phase5 --resume
```

---

## 5. Backend Integration Contract (Phase 7 Express.js Readiness)

- **Exit Codes:** `0` = success; `2` = validation / missing file / overwrite refusal / CLI error (human-readable reason printed to `stderr`).
- **Machine-Readable JSON Outputs (never scrape `stdout`):**
  - `analyze_video.py --summary-out`: `{video, config, counts, density, outputs, wall_time_s}`
  - `optimize_ga.py --out` / `--history-out`: plan `{scenario, g_ns, g_ew, fitness, ...}` and history `{scenario, seed, best_plan, plan_path, history_csv_path, history: [...]}`
  - `train_rl.py --policy-out` / `--history-out`: policy `{schema_version, algorithm, state_encoder, agent_config, metadata, q_table}` and history `{scenario, episodes, best_episode, best_reward, policy_path, history: [...]}`
  - `evaluate_controller.py --json-out`: `{controller, scenarios, seeds, end_time, csv_path, episodes: [...], summary: {...}}`
  - `compare_controllers.py --out-dir`: `phase5_experiment_metadata.json` + `phase5_evaluation_summary.json` + CSVs + PNGs + PDF.

---

## 6. Verified Phase 5 Benchmark Findings (`3600 s`, Unseen Seeds `101–105`)

| Scenario | Fixed-Time (`42/42`) Avg Wait | GA Avg Wait | RL (6-ep) Avg Wait | Key Takeaway |
| :--- | :---: | :---: | :---: | :--- |
| **`balanced`** | `21.75 ± 0.96 s` | **`20.19 ± 0.51 s`** (`-7.2%`) | `25.35 ± 1.85 s` (`+16.5%`) | GA lowest wait/queue; 6-ep RL undertrained on dense symmetric traffic |
| **`rush_hour`** | `48.97 ± 3.90 s` | **`9.08 ± 0.23 s`** (`-81.5%`) | `13.88 ± 1.54 s` (`-71.7%`) | Both GA & RL strongly outperform Fixed-Time (`p < 0.0001`) |

Full artifacts: `datasets/processed/phase5/phase5_final_evaluation_report.pdf`.

---

## 7. Testing & Linting

```powershell
& $PythonExe -m ruff check ml-engine
& $PythonExe -m pytest ml-engine\tests -q
& $PythonExe -m pytest ml-engine\tests --cov=traffic_ml --cov-report=term-missing
```

---

## 8. Known Limitations
- Current RL policies (`rl_balanced.json`, `rl_rush_hour.json`) were trained for 6 episodes (`600 s`); longer training (30–50 episodes at `1200 s`) is recommended for deeper tabular convergence.
- PyTorch in `.venv` is CPU-only (`~1.4 FPS` at `640 px` for YOLO11n).
- Simulation covers a single 4-way intersection (`intersection.net.xml`); CV outputs are not yet coupled to live SUMO control.
