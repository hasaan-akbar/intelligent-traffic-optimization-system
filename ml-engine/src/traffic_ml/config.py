"""Shared configuration, paths and constants for the ``traffic_ml`` package.

Everything here describes the *real* SUMO network that exists in
``simulation/networks/four_way_intersection/intersection.net.xml``:
one traffic light ``C``, four incoming edges with two lanes each, and a
two-green-phase program (North-South, East-West).
"""

from __future__ import annotations

import json
import os
import shutil
from dataclasses import dataclass
from pathlib import Path

# --------------------------------------------------------------------------- #
# Project paths
# --------------------------------------------------------------------------- #
# config.py -> traffic_ml -> src -> ml-engine -> <project root>
# ITSOS_PROJECT_ROOT can override this if the package is not installed in
# editable mode.
PROJECT_ROOT: Path = Path(
    os.environ.get("ITSOS_PROJECT_ROOT", Path(__file__).resolve().parents[3])
).resolve()
SIMULATION_DIR: Path = PROJECT_ROOT / "simulation"
SUMO_CONFIG_DIR: Path = SIMULATION_DIR / "configs"
ARTIFACTS_DIR: Path = PROJECT_ROOT / "ml-engine" / "artifacts"
RESULTS_DIR: Path = PROJECT_ROOT / "datasets" / "processed"

SCENARIO_DIR: Path = SIMULATION_DIR / "scenarios"

#: Traffic-demand scenario name -> SUMO configuration file.
SCENARIO_CONFIGS: dict[str, Path] = {
    "low": SUMO_CONFIG_DIR / "low_traffic.sumocfg",
    "medium": SUMO_CONFIG_DIR / "medium_traffic.sumocfg",
    "high": SUMO_CONFIG_DIR / "high_traffic.sumocfg",
}

#: Benchmark scenarios (definition files in simulation/scenarios/).
EVAL_SCENARIO_FILES: dict[str, Path] = {
    "balanced": SCENARIO_DIR / "balanced_traffic.json",
    "rush_hour": SCENARIO_DIR / "rush_hour.json",
}

# --------------------------------------------------------------------------- #
# Network / traffic-light constants (taken from intersection.net.xml)
# --------------------------------------------------------------------------- #
TLS_ID: str = "C"
#: Fixed approach order used everywhere (queue vectors, state encoders, ...).
APPROACHES: tuple[str, ...] = ("north", "east", "south", "west")
INCOMING_EDGES: dict[str, str] = {
    "north": "N_C",
    "east": "E_C",
    "south": "S_C",
    "west": "W_C",
}
#: Edges leaving the junction (same order as APPROACHES).
OUTGOING_EDGES: dict[str, str] = {
    "north": "C_N",
    "east": "C_E",
    "south": "C_S",
    "west": "C_W",
}
SIGNAL_STATE_LENGTH: int = 20  # number of controlled links of junction C
#: Link indices in the traffic-light state string (5 links per incoming edge,
#: in the order N, E, S, W): North-South links vs East-West links.
NS_LINK_INDICES: tuple[int, ...] = (0, 1, 2, 3, 4, 10, 11, 12, 13, 14)
EW_LINK_INDICES: tuple[int, ...] = (5, 6, 7, 8, 9, 15, 16, 17, 18, 19)

PHASE_NS_GREEN: int = 0
PHASE_NS_YELLOW: int = 1
PHASE_EW_GREEN: int = 2
PHASE_EW_YELLOW: int = 3
GREEN_PHASES: tuple[int, ...] = (PHASE_NS_GREEN, PHASE_EW_GREEN)
YELLOW_PHASES: tuple[int, ...] = (PHASE_NS_YELLOW, PHASE_EW_YELLOW)
PHASE_NAMES: dict[int, str] = {
    PHASE_NS_GREEN: "NS_GREEN",
    PHASE_NS_YELLOW: "NS_YELLOW",
    PHASE_EW_GREEN: "EW_GREEN",
    PHASE_EW_YELLOW: "EW_YELLOW",
}
#: Approaches that are served (green or clearing) in each phase.
PHASE_APPROACHES: dict[int, tuple[str, ...]] = {
    PHASE_NS_GREEN: ("north", "south"),
    PHASE_NS_YELLOW: ("north", "south"),
    PHASE_EW_GREEN: ("east", "west"),
    PHASE_EW_YELLOW: ("east", "west"),
}
YELLOW_DURATION_S: int = 3
#: Green-time bounds used by every controller (ISR-04). PROVISIONAL: the SRS
#: leaves them open (OI-04/OI-08); they are re-confirmed in Step 4 (GA).
MIN_GREEN_S: int = 10
MAX_GREEN_S: int = 60
#: Green time of each phase in the network's own static program.
DEFAULT_GREEN_S: int = 42
#: A vehicle slower than this (m/s) counts as halting/waiting (SUMO's definition).
HALTING_SPEED_MS: float = 0.1

# --------------------------------------------------------------------------- #
# Simulation defaults
# --------------------------------------------------------------------------- #
DEFAULT_SEED: int = 42
DEFAULT_END_TIME_S: float = 3600.0
DEFAULT_STEP_LENGTH_S: float = 1.0
#: Seeds used for training/optimisation (GA fitness, RL episodes) ...
TRAIN_SEEDS: tuple[int, ...] = (1, 2, 3)
#: ... and different, unseen seeds used for the final comparison (Step 8).
EVAL_SEEDS: tuple[int, ...] = (101, 102, 103, 104, 105)

# --------------------------------------------------------------------------- #
# Genetic Algorithm (Step 4) — weights, bounds and training-time defaults.
# --------------------------------------------------------------------------- #
#: Fitness weights for F = -(GA_ALPHA_WAIT * avg_wait + GA_BETA_QUEUE * avg_queue).
#: Distinct from the RL reward weights (different symbols, OI-06): avg_wait is
#: roughly 2.5x larger in magnitude than avg_queue in our measured data, so
#: GA_BETA_QUEUE compensates to keep both terms comparably weighted.
GA_ALPHA_WAIT: float = 1.0
GA_BETA_QUEUE: float = 2.5
#: Shorter horizon used only while *training* (fitness evaluation); the final
#: best plan is still re-evaluated at the full DEFAULT_END_TIME_S on EVAL_SEEDS.
GA_TRAINING_END_TIME_S: float = 1200.0
GA_POPULATION_SIZE: int = 12
GA_GENERATIONS: int = 10

# --------------------------------------------------------------------------- #
# Computer Vision / Video Analysis (Phase 2)
# --------------------------------------------------------------------------- #
DETECTOR_MODELS_DIR: Path = ARTIFACTS_DIR / "detector_models"
VIDEO_OUTPUT_DIR: Path = RESULTS_DIR / "video_analysis"
DEFAULT_YOLO_MODEL: str = "yolo11n.pt"
#: Standard COCO class IDs for road vehicles.
YOLO_VEHICLE_CLASSES: dict[int, str] = {
    2: "car",
    3: "motorcycle",
    5: "bus",
    7: "truck",
}
DEFAULT_CV_CONFIDENCE: float = 0.25
DEFAULT_CV_IMG_SIZE: int = 640
#: Default per-frame vehicle count thresholds for LOW / MEDIUM / HIGH density.
DENSITY_LOW_MAX: int = 5
DENSITY_MEDIUM_MAX: int = 15

# --------------------------------------------------------------------------- #
# Reinforcement Learning — Tabular Q-Learning (Phase 3)
# --------------------------------------------------------------------------- #
RL_POLICIES_DIR: Path = ARTIFACTS_DIR / "rl_policies"
#: Upper inclusive bounds for discretizing axis queue lengths (vehicles).
#: Bins: 0 | 1..3 | 4..7 | 8..15 | >15 (5 levels per axis).
RL_QUEUE_BINS: tuple[int, ...] = (0, 3, 7, 15)
#: Upper exclusive bounds for discretizing elapsed phase green time (seconds).
#: Bins: <10 | 10..24 | 25..44 | >=45 (4 levels).
RL_ELAPSED_BINS: tuple[int, ...] = (10, 25, 45)
#: Reward weights for r_t = -(RL_ALPHA_QUEUE * Q_t + RL_BETA_WAIT * W_avg_t).
RL_ALPHA_QUEUE: float = 1.0
RL_BETA_WAIT: float = 0.5
RL_LEARNING_RATE: float = 0.1
RL_DISCOUNT_FACTOR: float = 0.95
RL_EPSILON_START: float = 1.0
RL_EPSILON_DECAY: float = 0.95
RL_EPSILON_MIN: float = 0.05
RL_TRAINING_END_TIME_S: float = 1200.0
RL_DECISION_INTERVAL_S: int = 5


def resolve_sumo_binary(gui: bool = False) -> str:
    """Return the path of the ``sumo`` / ``sumo-gui`` executable.

    Looks in ``$SUMO_HOME/bin`` first, then on ``PATH``.
    """
    name = "sumo-gui" if gui else "sumo"
    sumo_home = os.environ.get("SUMO_HOME")
    if sumo_home:
        for candidate in (
            Path(sumo_home) / "bin" / f"{name}.exe",
            Path(sumo_home) / "bin" / name,
        ):
            if candidate.is_file():
                return str(candidate)
    found = shutil.which(name)
    if found:
        return found
    raise FileNotFoundError(
        f"Could not find '{name}'. Set SUMO_HOME or add SUMO's bin folder to PATH."
    )


@dataclass(frozen=True)
class SumoRunConfig:
    """Everything that defines one reproducible SUMO run.

    Two runs with identical ``SumoRunConfig`` values are expected to produce
    identical results (fixed seed, fixed demand scale, fixed duration).
    """

    scenario: str = "low"
    seed: int = DEFAULT_SEED
    scale: float = 1.0
    end_time: float = DEFAULT_END_TIME_S
    step_length: float = DEFAULT_STEP_LENGTH_S
    gui: bool = False
    #: Re-route the ~25 % of vehicles whose generated route is a U-turn at the
    #: junction to a deterministic left/straight/right exit (see SumoSession).
    avoid_uturns: bool = True
    #: Extra raw SUMO options, e.g. ("--tripinfo-output", "trips.xml").
    extra_args: tuple[str, ...] = ()
    #: Extra demand per approach on top of ``scale`` (order N, E, S, W; each >= 1).
    #: A value of 2.5 adds 1.5 clones per vehicle (fractional part drawn from
    #: a seeded hash), which creates asymmetric "rush-hour" traffic.
    approach_multipliers: tuple[float, float, float, float] = (1.0, 1.0, 1.0, 1.0)

    def __post_init__(self) -> None:
        if self.scenario not in SCENARIO_CONFIGS:
            raise ValueError(
                f"Unknown scenario '{self.scenario}'. "
                f"Valid scenarios: {sorted(SCENARIO_CONFIGS)}"
            )
        if self.scale <= 0:
            raise ValueError("scale must be > 0")
        if self.end_time <= 0:
            raise ValueError("end_time must be > 0")
        if self.step_length <= 0:
            raise ValueError("step_length must be > 0")
        if len(self.approach_multipliers) != len(APPROACHES):
            raise ValueError("approach_multipliers needs one value per approach (N, E, S, W)")
        if any(m < 1.0 for m in self.approach_multipliers):
            raise ValueError("approach_multipliers must be >= 1.0")

    @property
    def sumocfg_path(self) -> Path:
        return SCENARIO_CONFIGS[self.scenario]

    def build_command(self, binary: str | None = None) -> list[str]:
        """Build the SUMO command line used by ``traci.start``."""
        exe = binary or resolve_sumo_binary(self.gui)
        cmd = [
            exe,
            "-c", str(self.sumocfg_path),
            "--seed", str(self.seed),
            "--scale", str(self.scale),
            "--end", str(self.end_time),
            "--step-length", str(self.step_length),
            "--no-step-log", "true",
            "--no-warnings", "true",
        ]
        if self.gui:
            cmd += ["--start", "true", "--quit-on-end", "true"]
        cmd += list(self.extra_args)
        return cmd


# --------------------------------------------------------------------------- #
# Benchmark scenarios
# --------------------------------------------------------------------------- #
@dataclass(frozen=True)
class ScenarioSpec:
    """A benchmark scenario as defined in ``simulation/scenarios/<name>.json``."""

    name: str
    description: str
    route_set: str  # "low" | "medium" | "high"
    scale: float
    approach_multipliers: tuple[float, ...]  # order N, E, S, W
    end_time: float


def load_scenario(name: str) -> ScenarioSpec:
    """Read and validate a benchmark scenario definition."""
    path = EVAL_SCENARIO_FILES.get(name)
    if path is None:
        raise ValueError(
            f"Unknown benchmark scenario '{name}'. Valid: {sorted(EVAL_SCENARIO_FILES)}"
        )
    data = json.loads(path.read_text(encoding="utf-8"))
    for key in ("name", "route_set", "scale"):
        if key not in data:
            raise ValueError(f"{path.name}: missing required key '{key}'")
    if data["name"] != name:
        raise ValueError(f"{path.name}: name '{data['name']}' does not match '{name}'")
    if data["route_set"] not in SCENARIO_CONFIGS:
        raise ValueError(f"{path.name}: unknown route_set '{data['route_set']}'")
    multipliers = data.get("approach_multipliers", {})
    unknown = set(multipliers) - set(APPROACHES)
    if unknown:
        raise ValueError(f"{path.name}: unknown approaches {sorted(unknown)}")
    return ScenarioSpec(
        name=name,
        description=str(data.get("description", "")),
        route_set=data["route_set"],
        scale=float(data["scale"]),
        approach_multipliers=tuple(float(multipliers.get(a, 1.0)) for a in APPROACHES),
        end_time=float(data.get("end_time", DEFAULT_END_TIME_S)),
    )


def scenario_run_config(
    name: str, seed: int, end_time: float | None = None
) -> SumoRunConfig:
    """Build the :class:`SumoRunConfig` of a benchmark scenario for one seed."""
    spec = load_scenario(name)
    return SumoRunConfig(
        scenario=spec.route_set,
        seed=seed,
        scale=spec.scale,
        end_time=end_time if end_time is not None else spec.end_time,
        approach_multipliers=tuple(spec.approach_multipliers),  # type: ignore[arg-type]
    )


def resolve_run_config(
    scenario_name: str,
    seed: int = DEFAULT_SEED,
    end_time: float | None = None,
) -> SumoRunConfig:
    """Build a :class:`SumoRunConfig` for either a raw route set or a benchmark scenario.

    Supports both ``SCENARIO_CONFIGS`` (``low``, ``medium``, ``high``) and
    ``EVAL_SCENARIO_FILES`` (``balanced``, ``rush_hour``) without duplicating
    scenario-definition logic.
    """
    if scenario_name in EVAL_SCENARIO_FILES:
        return scenario_run_config(scenario_name, seed=seed, end_time=end_time)
    if scenario_name in SCENARIO_CONFIGS:
        return SumoRunConfig(
            scenario=scenario_name,
            seed=seed,
            end_time=end_time if end_time is not None else DEFAULT_END_TIME_S,
        )
    valid = sorted(SCENARIO_CONFIGS) + sorted(EVAL_SCENARIO_FILES)
    raise ValueError(f"Unknown scenario '{scenario_name}'. Valid scenarios: {valid}")