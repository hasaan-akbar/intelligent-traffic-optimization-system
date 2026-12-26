"""SUMO session lifecycle and traffic-signal phase control.

* ``SumoSession`` owns exactly one SUMO process and its TraCI connection. It is
  the single place where SUMO is started, stepped and closed, and where the
  U-turn routes of the demand files are neutralised (identically for every
  controller).
* ``BaseController`` is the common contract of the Fixed-Time, GA and RL
  controllers. Controllers can only choose among the phases that already exist
  in the network's traffic-light program and may only move along
  green -> yellow -> next green, so conflicting greens cannot be produced
  (ISR-04).
"""

from __future__ import annotations

import hashlib
import itertools
import logging
import os
import zlib
from abc import ABC, abstractmethod
from typing import TYPE_CHECKING, Any

from traffic_ml.config import (
    APPROACHES,
    EW_LINK_INDICES,
    GREEN_PHASES,
    INCOMING_EDGES,
    MAX_GREEN_S,
    MIN_GREEN_S,
    NS_LINK_INDICES,
    OUTGOING_EDGES,
    PHASE_EW_GREEN,
    PHASE_NS_GREEN,
    SIGNAL_STATE_LENGTH,
    TLS_ID,
    SumoRunConfig,
)

if TYPE_CHECKING:  # avoid a runtime import cycle with evaluation.metrics
    from traffic_ml.evaluation.metrics import TrafficSnapshot

logger = logging.getLogger(__name__)

_EDGE_TO_APPROACH = {edge: name for name, edge in INCOMING_EDGES.items()}


class SumoSessionError(RuntimeError):
    """Raised when a SUMO/TraCI session cannot be started or is misused."""


class SumoSession:
    """One SUMO process + one TraCI connection.

    Usage::

        with SumoSession(SumoRunConfig(scenario="medium", seed=7)) as session:
            while not session.is_finished:
                session.step()
    """

    _counter = itertools.count()

    def __init__(self, run_config: SumoRunConfig, binary: str | None = None) -> None:
        self._run_config = run_config
        self._binary = binary
        self._label = f"itsos_{os.getpid()}_{next(self._counter)}"
        self._traci: Any = None
        self._conn: Any = None
        self._running = False
        self._start_time = 0.0
        self._steps_done = 0
        self._uturns_rerouted = 0
        self._reroute_failures = 0
        self._clone_ids: set[str] = set()
        self._clone_routes: set[str] = set()
        self._clones_added = 0
        self._clone_failures = 0
        self._shape = run_config.avoid_uturns or any(
            m > 1.0 for m in run_config.approach_multipliers
        )
        self._multiplier_by_approach = dict(
            zip(APPROACHES, run_config.approach_multipliers)
        )

    # ------------------------------------------------------------------ #
    # Properties
    # ------------------------------------------------------------------ #
    @property
    def run_config(self) -> SumoRunConfig:
        return self._run_config

    @property
    def is_running(self) -> bool:
        return self._running

    @property
    def conn(self) -> Any:
        """The TraCI connection object (raises if the session is not running)."""
        self._require_running()
        return self._conn

    @property
    def steps_done(self) -> int:
        return self._steps_done

    @property
    def time(self) -> float:
        """Current simulation time in seconds (tracked locally, no TraCI call)."""
        return self._start_time + self._steps_done * self._run_config.step_length

    @property
    def is_finished(self) -> bool:
        """True once the configured end time has been reached."""
        return self.time >= self._run_config.end_time - 1e-9

    @property
    def uturns_rerouted(self) -> int:
        """Number of U-turn vehicles re-routed so far."""
        return self._uturns_rerouted

    @property
    def reroute_failures(self) -> int:
        """Number of U-turn re-routes that SUMO rejected (should stay 0)."""
        return self._reroute_failures

    @property
    def clones_added(self) -> int:
        """Extra vehicles inserted to create asymmetric (rush-hour) demand."""
        return self._clones_added

    @property
    def clone_failures(self) -> int:
        """Clone insertions that SUMO rejected (should stay 0)."""
        return self._clone_failures

    # ------------------------------------------------------------------ #
    # Lifecycle
    # ------------------------------------------------------------------ #
    def start(self) -> None:
        """Launch SUMO and connect through TraCI."""
        if self._running:
            raise SumoSessionError("Session is already running.")
        import traci  # lazy: keeps pure-logic modules importable without SUMO

        cmd = self._run_config.build_command(self._binary)
        logger.info("Starting SUMO (%s): %s", self._label, " ".join(cmd))
        try:
            traci.start(cmd, label=self._label)
            self._traci = traci
            self._conn = traci.getConnection(self._label)
            self._start_time = float(self._conn.simulation.getTime())
        except Exception as exc:
            self._running = True  # let _close_connection run its cleanup
            self._traci = traci
            self._close_connection()
            raise SumoSessionError(f"Failed to start SUMO: {exc}") from exc
        self._steps_done = 0
        self._uturns_rerouted = 0
        self._reroute_failures = 0
        self._clone_ids = set()
        self._clone_routes = set()
        self._clones_added = 0
        self._clone_failures = 0
        self._running = True

    def step(self, n: int = 1) -> int:
        """Advance the simulation by ``n`` steps; returns steps actually made.

        Stops early (without error) when the configured end time is reached.
        """
        self._require_running()
        if n < 1:
            raise ValueError("n must be >= 1")
        done = 0
        for _ in range(n):
            if self.is_finished:
                break
            try:
                self._conn.simulationStep()
            except Exception as exc:
                self._close_connection()
                raise SumoSessionError(f"SUMO step failed: {exc}") from exc
            self._steps_done += 1
            done += 1
            if self._shape:
                self._shape_demand()
        return done

    def close(self) -> None:
        """Close TraCI and terminate SUMO. Safe to call more than once."""
        if self._running:
            self._close_connection()

    def _close_connection(self) -> None:
        try:
            self._traci.switch(self._label)
            self._traci.close()
        except Exception as exc:  # already closed / never connected
            logger.debug("TraCI close ignored: %s", exc)
        finally:
            self._running = False
            self._conn = None
            logger.info("SUMO session %s closed", self._label)

    def _require_running(self) -> None:
        if not self._running:
            raise SumoSessionError("SUMO session is not running.")

    # ------------------------------------------------------------------ #
    # Demand shaping
    # ------------------------------------------------------------------ #
    def _shape_demand(self) -> None:
        """Apply the controller-independent demand rules to new vehicles.

        1. **U-turns** (``avoid_uturns``): ``randomTrips`` produced routes such
           as ``S_C C_S`` (turn around inside the junction) for about a quarter
           of the vehicles. They are re-routed to one of the three other exits,
           chosen deterministically from the vehicle id, so total demand is
           unchanged.
        2. **Approach multipliers**: for approaches with a multiplier m > 1,
           every new vehicle gets ``m - 1`` clones (the fractional part is
           decided by a hash of seed and vehicle id), giving asymmetric
           rush-hour traffic.

        Both rules depend only on the seed and the vehicle id, never on the
        controller, so every controller faces exactly the same demand.
        """
        conn = self._conn
        for vid in conn.simulation.getDepartedIDList():
            if vid in self._clone_ids:
                continue
            route = conn.vehicle.getRoute(vid)
            if len(route) != 2:
                continue
            origin, dest = route[0], route[1]
            approach = _EDGE_TO_APPROACH.get(origin)
            if approach is None:
                continue
            if self._run_config.avoid_uturns and dest == OUTGOING_EDGES[approach]:
                options = [e for e in OUTGOING_EDGES.values() if e != dest]
                new_dest = options[zlib.crc32(vid.encode()) % len(options)]
                try:
                    conn.vehicle.setRoute(vid, [origin, new_dest])
                    self._uturns_rerouted += 1
                    dest = new_dest
                except Exception as exc:
                    self._reroute_failures += 1
                    logger.warning("Could not re-route U-turn vehicle %s: %s", vid, exc)
            self._add_clones(vid, approach, origin, dest)

    def _add_clones(self, vid: str, approach: str, origin: str, dest: str) -> None:
        extra = self._multiplier_by_approach[approach] - 1.0
        if extra <= 0:
            return
        n_clones = int(extra)
        if demand_uniform(self._run_config.seed, vid) < extra - n_clones:
            n_clones += 1
        if n_clones == 0:
            return
        conn = self._conn
        route_id = f"clone_{origin}_{dest}"
        try:
            if route_id not in self._clone_routes:
                conn.route.add(route_id, [origin, dest])
                self._clone_routes.add(route_id)
            type_id = conn.vehicle.getTypeID(vid)
            for k in range(n_clones):
                clone_id = f"{vid}_c{k}"
                conn.vehicle.add(clone_id, route_id, typeID=type_id)
                self._clone_ids.add(clone_id)
                self._clones_added += 1
        except Exception as exc:
            self._clone_failures += 1
            logger.warning("Could not add clone of vehicle %s: %s", vid, exc)

    # ------------------------------------------------------------------ #
    # Context manager
    # ------------------------------------------------------------------ #
    def __enter__(self) -> SumoSession:
        self.start()
        return self

    def __exit__(self, exc_type, exc, tb) -> None:
        self.close()


def demand_uniform(seed: int, key: str) -> float:
    """Deterministic pseudo-random number in [0, 1) from a seed and a vehicle id."""
    digest = hashlib.md5(f"{seed}:{key}".encode()).digest()
    return int.from_bytes(digest[:4], "big") / 2**32


# --------------------------------------------------------------------------- #
# Signal safety helpers
# --------------------------------------------------------------------------- #
def has_conflicting_green(state: str) -> bool:
    """True if North-South and East-West links are green at the same time."""
    green = "Gg"
    ns = any(state[i] in green for i in NS_LINK_INDICES)
    ew = any(state[i] in green for i in EW_LINK_INDICES)
    return ns and ew


#: Legal phase order of the 2-phase program: NS green -> NS yellow -> EW green
#: -> EW yellow -> NS green.
_NEXT_PHASE = {0: 1, 1: 2, 2: 3, 3: 0}

ACTION_KEEP = 0
ACTION_SWITCH = 1


class BaseController(ABC):
    """Common contract of every traffic-signal controller.

    Per simulation step the benchmark/trainer calls :meth:`control_step`
    *before* ``session.step()``. A controller either installs a fixed timing
    plan once in :meth:`setup` (Fixed-Time, GA) and always answers
    ``ACTION_KEEP``, or decides every step whether to ``ACTION_SWITCH`` to the
    next phase (RL).
    """

    name = "base"
    #: Set True when :meth:`select_action` needs a ``TrafficSnapshot``.
    requires_observation = False
    #: Enforce MAX_GREEN_S by forcing a legal yellow transition for dynamic
    #: controllers. Fixed-plan controllers (which bound green durations via
    #: ``set_green_plan``) disable this so SUMO's static program drives switches.
    enforce_max_green = True

    def __init__(self, session: SumoSession) -> None:
        self._session = session
        self._tls = TLS_ID
        self._last_phase: int | None = None
        self._phase_started = 0.0
        self.accepted_switches = 0
        self.rejected_switches = 0
        self.forced_switches = 0

    def describe(self) -> dict[str, Any]:
        """Controller parameters to record with every result (JSON-serialisable)."""
        return {}

    # ---- lifecycle ------------------------------------------------------ #
    def setup(self) -> None:
        """Validate the network's signal program; subclasses extend this."""
        conn = self._session.conn
        logics = conn.trafficlight.getAllProgramLogics(self._tls)
        if not logics:
            raise SumoSessionError(f"No program logic found for '{self._tls}'.")
        phases = logics[0].phases
        if len(phases) != len(_NEXT_PHASE):
            raise ValueError(f"Expected {len(_NEXT_PHASE)} phases, found {len(phases)}.")
        for i, phase in enumerate(phases):
            if len(phase.state) != SIGNAL_STATE_LENGTH:
                raise ValueError(f"Phase {i} has an unexpected state length.")
            if has_conflicting_green(phase.state):
                raise ValueError(f"Phase {i} has conflicting greens: {phase.state}")
        self._last_phase = int(conn.trafficlight.getPhase(self._tls))
        self._phase_started = self._session.time

    # ---- per-step control ------------------------------------------------ #
    @abstractmethod
    def select_action(self, snapshot: TrafficSnapshot | None) -> int:
        """Return ``ACTION_KEEP`` or ``ACTION_SWITCH``."""

    def control_step(self, snapshot: TrafficSnapshot | None = None) -> int:
        """Track the phase, choose an action and apply it (call before step())."""
        self._track_phase()
        action = self.select_action(snapshot)
        self.apply_action(action)
        return action

    def apply_action(self, action: int) -> None:
        if action not in (ACTION_KEEP, ACTION_SWITCH):
            raise ValueError(f"Unknown action {action!r}")
        phase = self._last_phase
        if phase not in GREEN_PHASES:
            return  # already clearing (yellow): nothing to do
        if action == ACTION_KEEP:
            if self.enforce_max_green and self.phase_elapsed >= MAX_GREEN_S - 1e-9:
                self._transition_to_next_phase(phase, forced=True)
            return
        if self.phase_elapsed < MIN_GREEN_S - 1e-9:
            self.rejected_switches += 1
            return
        self._transition_to_next_phase(phase, forced=False)

    def _transition_to_next_phase(self, phase: int, *, forced: bool) -> None:
        nxt = _NEXT_PHASE[phase]
        if not self.validate_phase_transition(phase, nxt):  # defensive
            self.rejected_switches += 1
            return
        self._session.conn.trafficlight.setPhase(self._tls, nxt)
        if forced:
            self.forced_switches += 1
        else:
            self.accepted_switches += 1

    # ---- phase helpers ---------------------------------------------------- #
    @staticmethod
    def validate_phase_transition(current: int, nxt: int) -> bool:
        """Only 'stay' or the next phase of the cycle is a legal transition."""
        return current == nxt or _NEXT_PHASE.get(current) == nxt

    @property
    def phase_elapsed(self) -> float:
        """Seconds spent in the current phase (exact if control_step runs every step)."""
        return self._session.time - self._phase_started

    def _track_phase(self) -> None:
        phase = int(self._session.conn.trafficlight.getPhase(self._tls))
        if phase != self._last_phase:
            self._last_phase = phase
            self._phase_started = self._session.time

    def set_green_plan(self, green_ns: float, green_ew: float) -> None:
        """Install new green durations for the NS and EW phases.

        Yellow durations are kept as defined in the network. Raises
        ``ValueError`` if a green time is outside [MIN_GREEN_S, MAX_GREEN_S].
        """
        for g in (green_ns, green_ew):
            if not MIN_GREEN_S <= g <= MAX_GREEN_S:
                raise ValueError(
                    f"Green time {g} outside [{MIN_GREEN_S}, {MAX_GREEN_S}] s."
                )
        conn = self._session.conn
        logic = conn.trafficlight.getAllProgramLogics(self._tls)[0]
        logic.phases[PHASE_NS_GREEN].duration = float(green_ns)
        logic.phases[PHASE_EW_GREEN].duration = float(green_ew)
        conn.trafficlight.setProgramLogic(self._tls, logic)
        conn.trafficlight.setPhase(self._tls, PHASE_NS_GREEN)
        conn.trafficlight.setPhaseDuration(self._tls, float(green_ns))
        self._last_phase = PHASE_NS_GREEN
        self._phase_started = self._session.time