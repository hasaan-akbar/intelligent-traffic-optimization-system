"""GA-optimized fixed-plan controller (Step 5).

Installs the best [g_ns, g_ew] plan found by the GA optimizer and never
switches on its own — same runtime behaviour as FixedTimeController, kept
as a distinct class only so results/reports can tell the source apart.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any

from traffic_ml.config import MAX_GREEN_S, MIN_GREEN_S
from traffic_ml.controllers.base_controller import SumoSession
from traffic_ml.controllers.fixed_time_controller import FixedTimeController
from traffic_ml.utils.file_utils import read_json


def _validate_green_value(name: str, value: Any) -> float:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError(f"GA plan field '{name}' must be a number, got {value!r}.")
    numeric = float(value)
    if not MIN_GREEN_S <= numeric <= MAX_GREEN_S:
        raise ValueError(
            f"GA plan field '{name}'={numeric} outside [{MIN_GREEN_S}, {MAX_GREEN_S}] s."
        )
    return numeric


def load_ga_plan(path: str | Path) -> dict[str, Any]:
    """Load and validate a saved GA plan JSON artifact."""
    raw = read_json(path)
    if not isinstance(raw, dict):
        raise ValueError(f"GA plan in {path} must be a JSON object.")
    for required in ("g_ns", "g_ew"):
        if required not in raw:
            raise ValueError(f"GA plan in {path} is missing required field '{required}'.")

    g_ns = _validate_green_value("g_ns", raw["g_ns"])
    g_ew = _validate_green_value("g_ew", raw["g_ew"])

    pop_size = raw.get("population_size")
    if pop_size is not None and (
        isinstance(pop_size, bool) or not isinstance(pop_size, int) or pop_size < 1
    ):
        raise ValueError(
            f"GA plan field 'population_size' must be a positive int, got {pop_size!r}."
        )

    generations = raw.get("generations")
    if generations is not None and (
        isinstance(generations, bool) or not isinstance(generations, int) or generations < 0
    ):
        raise ValueError(
            f"GA plan field 'generations' must be a non-negative int, got {generations!r}."
        )

    fitness = raw.get("fitness")
    if fitness is not None and (isinstance(fitness, bool) or not isinstance(fitness, (int, float))):
        raise ValueError(f"GA plan field 'fitness' must be a number or null, got {fitness!r}.")

    plan = dict(raw)
    plan["g_ns"] = g_ns
    plan["g_ew"] = g_ew
    plan["fitness"] = float(fitness) if fitness is not None else None
    return plan


class GAController(FixedTimeController):
    name = "ga"

    def __init__(
        self,
        session: SumoSession,
        green_ns: float,
        green_ew: float,
        population_size: int | None = None,
        generations: int | None = None,
        fitness: float | None = None,
    ) -> None:
        super().__init__(session, green_ns=green_ns, green_ew=green_ew)
        self.population_size = population_size
        self.generations = generations
        self.fitness = fitness

    @classmethod
    def from_plan_file(cls, session: SumoSession, path: str | Path) -> GAController:
        """Instantiate a ``GAController`` from a saved GA plan JSON artifact."""
        plan = load_ga_plan(path)
        return cls(
            session,
            green_ns=plan["g_ns"],
            green_ew=plan["g_ew"],
            population_size=plan.get("population_size"),
            generations=plan.get("generations"),
            fitness=plan.get("fitness"),
        )

    def describe(self) -> dict[str, Any]:
        d = super().describe()
        d.update(
            source="ga_optimizer",
            population_size=self.population_size,
            generations=self.generations,
            fitness=self.fitness,
        )
        return d