"""Fixed-time baseline controller (FR-08).

Runs the classic cycle NS green -> NS yellow -> EW green -> EW yellow with
constant durations. With the defaults (42 s / 42 s) it reproduces the
network's own static program, so it is the reference the GA and RL controllers
are compared against.
"""

from __future__ import annotations

from traffic_ml.config import DEFAULT_GREEN_S, MAX_GREEN_S, MIN_GREEN_S
from traffic_ml.controllers.base_controller import (
    ACTION_KEEP,
    BaseController,
    SumoSession,
)


class FixedTimeController(BaseController):
    name = "fixed_time"
    enforce_max_green = False

    def __init__(
        self,
        session: SumoSession,
        green_ns: float = DEFAULT_GREEN_S,
        green_ew: float = DEFAULT_GREEN_S,
    ) -> None:
        super().__init__(session)
        for g in (green_ns, green_ew):
            if not MIN_GREEN_S <= g <= MAX_GREEN_S:
                raise ValueError(
                    f"Green time {g} outside [{MIN_GREEN_S}, {MAX_GREEN_S}] s."
                )
        self.green_ns = float(green_ns)
        self.green_ew = float(green_ew)

    def describe(self) -> dict[str, float]:
        return {"green_ns": self.green_ns, "green_ew": self.green_ew}

    def setup(self) -> None:
        super().setup()
        self.set_green_plan(self.green_ns, self.green_ew)

    def select_action(self, snapshot=None) -> int:
        return ACTION_KEEP  # the installed program does all the switching