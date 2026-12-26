"""Traffic observations and episode performance metrics read from SUMO.

* ``TrafficMonitor`` turns raw TraCI queries into immutable ``TrafficSnapshot``
  objects (state for the RL agent, live monitoring, the backend).
* ``MetricsCollector`` accumulates the performance metrics of one simulation
  run (SRS Table 17 plus travel time and speed) with very few TraCI calls per
  step, so it is cheap enough to be used inside GA fitness evaluations.

Definitions
-----------
* **Queue length** of a lane/approach = number of *halting* vehicles
  (speed <= 0.1 m/s, SUMO's definition of "halting").
* **Waiting time** of a vehicle = total time it spent halting (s).
* **Delay** of a vehicle = SUMO's ``timeLoss``: time lost compared with
  driving at the maximum allowed speed (s).
* **Density** = vehicles per lane-kilometre on the incoming lanes.
"""

from __future__ import annotations

import argparse
import logging
from collections.abc import Mapping
from dataclasses import asdict, dataclass
from typing import Any

from traffic_ml.config import (
    APPROACHES,
    GREEN_PHASES,
    HALTING_SPEED_MS,
    INCOMING_EDGES,
    PHASE_APPROACHES,
    PHASE_NAMES,
    TLS_ID,
    SumoRunConfig,
)
from traffic_ml.controllers.base_controller import SumoSession, SumoSessionError

logger = logging.getLogger(__name__)


# --------------------------------------------------------------------------- #
# Snapshot data containers
# --------------------------------------------------------------------------- #
@dataclass(frozen=True)
class LaneObservation:
    lane_id: str
    length_m: float
    vehicle_count: int
    queue_length: int
    mean_speed: float | None  # m/s, None when the lane is empty
    waiting_time: float  # s, summed over vehicles on the lane
    occupancy_pct: float


@dataclass(frozen=True)
class ApproachObservation:
    name: str
    edge_id: str
    lanes: tuple[LaneObservation, ...]
    vehicle_count: int
    queue_length: int
    waiting_time: float
    mean_speed: float | None  # vehicle-weighted, None when empty
    density_veh_per_lane_km: float


@dataclass(frozen=True)
class SignalObservation:
    tls_id: str
    phase_index: int
    phase_name: str
    state: str  # red/yellow/green string, one character per link
    is_green: bool
    serving_approaches: tuple[str, ...]
    time_to_next_switch: float  # s
    phase_elapsed: float  # s, tracked by the monitor (see TrafficMonitor)


@dataclass(frozen=True)
class VehicleObservation:
    vehicle_id: str
    speed: float  # m/s
    waiting_time: float  # s, current stop duration
    accumulated_waiting_time: float  # s, SUMO's accumulated window
    position: tuple[float, float]
    lane_id: str
    edge_id: str
    lane_position: float
    approach: str | None  # None on internal / outgoing edges
    route: tuple[str, ...] | None = None


@dataclass(frozen=True)
class TrafficSnapshot:
    sim_time: float
    step: int
    active_vehicles: int  # all vehicles currently in the network
    departed_step: int
    arrived_step: int
    total_departed: int
    total_arrived: int
    approaches: Mapping[str, ApproachObservation]
    signal: SignalObservation
    vehicles: tuple[VehicleObservation, ...] = ()

    # ---- aggregates over the four incoming approaches ------------------- #
    @property
    def vehicles_on_approaches(self) -> int:
        return sum(a.vehicle_count for a in self.approaches.values())

    @property
    def total_queue_length(self) -> int:
        return sum(a.queue_length for a in self.approaches.values())

    @property
    def total_waiting_time(self) -> float:
        return sum(a.waiting_time for a in self.approaches.values())

    @property
    def mean_speed(self) -> float | None:
        n = self.vehicles_on_approaches
        if n == 0:
            return None
        return sum(
            (a.mean_speed or 0.0) * a.vehicle_count for a in self.approaches.values()
        ) / n

    def queue_vector(self) -> tuple[int, ...]:
        """Queue lengths in the fixed ``APPROACHES`` order (N, E, S, W)."""
        return tuple(self.approaches[a].queue_length for a in APPROACHES)

    def vehicle_count_vector(self) -> tuple[int, ...]:
        return tuple(self.approaches[a].vehicle_count for a in APPROACHES)

    def waiting_vector(self) -> tuple[float, ...]:
        return tuple(self.approaches[a].waiting_time for a in APPROACHES)

    def to_dict(self) -> dict[str, Any]:
        """JSON-friendly representation (for logging / the backend)."""
        return asdict(self)


# --------------------------------------------------------------------------- #
# Monitor
# --------------------------------------------------------------------------- #
class TrafficMonitor:
    """Reads traffic state from a running :class:`SumoSession`.

    Notes
    -----
    * ``total_departed`` / ``total_arrived`` and ``phase_elapsed`` are tracked
      by the monitor, so they are exact only if :meth:`observe` is called after
      every simulation step (or at least once per phase). Repeated calls in
      the same step are safe.
    * ``include_vehicles`` adds a per-vehicle list (costlier);
      ``include_routes`` additionally reads each vehicle's route.
    """

    def __init__(
        self,
        session: SumoSession,
        include_vehicles: bool = False,
        include_routes: bool = False,
        tls_id: str = TLS_ID,
    ) -> None:
        if not session.is_running:
            raise SumoSessionError("TrafficMonitor needs a running SumoSession.")
        self._session = session
        self._include_vehicles = include_vehicles
        self._include_routes = include_routes
        self._tls_id = tls_id

        conn = session.conn
        if tls_id not in conn.trafficlight.getIDList():
            raise ValueError(f"Traffic light '{tls_id}' not found in the network.")

        self._edge_to_approach = {edge: name for name, edge in INCOMING_EDGES.items()}
        self._lanes: dict[str, tuple[str, ...]] = {}
        self._lane_length: dict[str, float] = {}
        for name, edge in INCOMING_EDGES.items():
            n_lanes = conn.edge.getLaneNumber(edge)
            lane_ids = tuple(f"{edge}_{i}" for i in range(n_lanes))
            self._lanes[name] = lane_ids
            for lane_id in lane_ids:
                self._lane_length[lane_id] = float(conn.lane.getLength(lane_id))

        self._last_step = -1
        self._total_departed = 0
        self._total_arrived = 0
        self._last_phase: int | None = None
        self._phase_start = session.time

    # ------------------------------------------------------------------ #
    def observe(self) -> TrafficSnapshot:
        """Return the current traffic state as an immutable snapshot."""
        session = self._session
        if not session.is_running:
            raise SumoSessionError("SUMO session is not running.")
        conn = session.conn
        sim_time = session.time

        departed = int(conn.simulation.getDepartedNumber())
        arrived = int(conn.simulation.getArrivedNumber())
        if session.steps_done != self._last_step:
            self._total_departed += departed
            self._total_arrived += arrived
            self._last_step = session.steps_done

        approaches = {name: self._observe_approach(conn, name) for name in APPROACHES}
        signal = self._observe_signal(conn, sim_time)
        vehicles = self._observe_vehicles(conn) if self._include_vehicles else ()

        return TrafficSnapshot(
            sim_time=sim_time,
            step=session.steps_done,
            active_vehicles=int(conn.vehicle.getIDCount()),
            departed_step=departed,
            arrived_step=arrived,
            total_departed=self._total_departed,
            total_arrived=self._total_arrived,
            approaches=approaches,
            signal=signal,
            vehicles=vehicles,
        )

    # ------------------------------------------------------------------ #
    def _observe_approach(self, conn: Any, name: str) -> ApproachObservation:
        lanes = []
        for lane_id in self._lanes[name]:
            count = int(conn.lane.getLastStepVehicleNumber(lane_id))
            speed = float(conn.lane.getLastStepMeanSpeed(lane_id)) if count else None
            lanes.append(
                LaneObservation(
                    lane_id=lane_id,
                    length_m=self._lane_length[lane_id],
                    vehicle_count=count,
                    queue_length=int(conn.lane.getLastStepHaltingNumber(lane_id)),
                    mean_speed=speed,
                    waiting_time=float(conn.lane.getWaitingTime(lane_id)),
                    occupancy_pct=float(conn.lane.getLastStepOccupancy(lane_id)),
                )
            )
        return build_approach(name, INCOMING_EDGES[name], tuple(lanes))

    def _observe_signal(self, conn: Any, sim_time: float) -> SignalObservation:
        tls = self._tls_id
        phase = int(conn.trafficlight.getPhase(tls))
        if phase != self._last_phase:
            self._last_phase = phase
            self._phase_start = sim_time
        return SignalObservation(
            tls_id=tls,
            phase_index=phase,
            phase_name=PHASE_NAMES.get(phase, f"PHASE_{phase}"),
            state=str(conn.trafficlight.getRedYellowGreenState(tls)),
            is_green=phase in GREEN_PHASES,
            serving_approaches=PHASE_APPROACHES.get(phase, ()),
            time_to_next_switch=max(
                0.0, float(conn.trafficlight.getNextSwitch(tls)) - sim_time
            ),
            phase_elapsed=sim_time - self._phase_start,
        )

    def _observe_vehicles(self, conn: Any) -> tuple[VehicleObservation, ...]:
        out = []
        for vid in conn.vehicle.getIDList():
            edge = conn.vehicle.getRoadID(vid)
            route = tuple(conn.vehicle.getRoute(vid)) if self._include_routes else None
            x, y = conn.vehicle.getPosition(vid)
            out.append(
                VehicleObservation(
                    vehicle_id=vid,
                    speed=float(conn.vehicle.getSpeed(vid)),
                    waiting_time=float(conn.vehicle.getWaitingTime(vid)),
                    accumulated_waiting_time=float(
                        conn.vehicle.getAccumulatedWaitingTime(vid)
                    ),
                    position=(float(x), float(y)),
                    lane_id=conn.vehicle.getLaneID(vid),
                    edge_id=edge,
                    lane_position=float(conn.vehicle.getLanePosition(vid)),
                    approach=self._edge_to_approach.get(edge),
                    route=route,
                )
            )
        return tuple(out)


def build_approach(
    name: str, edge_id: str, lanes: tuple[LaneObservation, ...]
) -> ApproachObservation:
    """Aggregate lane observations into one approach observation (pure logic)."""
    count = sum(lane.vehicle_count for lane in lanes)
    length_km = sum(lane.length_m for lane in lanes) / 1000.0
    if count:
        mean_speed: float | None = (
            sum((lane.mean_speed or 0.0) * lane.vehicle_count for lane in lanes) / count
        )
    else:
        mean_speed = None
    return ApproachObservation(
        name=name,
        edge_id=edge_id,
        lanes=lanes,
        vehicle_count=count,
        queue_length=sum(lane.queue_length for lane in lanes),
        waiting_time=sum(lane.waiting_time for lane in lanes),
        mean_speed=mean_speed,
        density_veh_per_lane_km=count / length_km if length_km > 0 else 0.0,
    )


# --------------------------------------------------------------------------- #
# Episode performance metrics
# --------------------------------------------------------------------------- #
@dataclass
class VehicleRecord:
    """Per-vehicle bookkeeping of one run (times in seconds)."""

    depart_time: float
    arrival_time: float | None = None
    waiting_time: float = 0.0  # total time spent halting
    time_loss: float = 0.0  # SUMO timeLoss (last value seen)

    @property
    def completed(self) -> bool:
        return self.arrival_time is not None

    @property
    def travel_time(self) -> float | None:
        if self.arrival_time is None:
            return None
        return self.arrival_time - self.depart_time


@dataclass(frozen=True)
class EpisodeMetrics:
    """Performance of one simulation run.

    All vehicles that entered the network count (also those still driving at
    the end), so a controller cannot look good by leaving vehicles stuck.
    """

    duration_s: float
    vehicles_departed: int
    vehicles_completed: int
    avg_waiting_time: float  # s per vehicle (total halting time)
    avg_queue_length: float  # vehicles, time-average of the total over 4 approaches
    total_delay: float  # s, sum of time loss over all vehicles
    max_waiting_time: float  # s, most delayed single vehicle
    avg_travel_time: float | None  # s, completed vehicles only
    avg_speed: float | None  # m/s, over all vehicle-steps

    @property
    def throughput(self) -> int:
        """Vehicles that completed their trip during the run."""
        return self.vehicles_completed

    @property
    def completion_rate(self) -> float:
        """Completed / departed vehicles (0.0 if nothing departed)."""
        if self.vehicles_departed == 0:
            return 0.0
        return self.vehicles_completed / self.vehicles_departed

    def to_dict(self) -> dict[str, Any]:
        d = asdict(self)
        d["throughput"] = self.throughput
        d["completion_rate"] = self.completion_rate
        return d


class MetricsCollector:
    """Accumulates :class:`EpisodeMetrics` while a simulation runs.

    Call :meth:`update` once after every ``session.step()`` and
    :meth:`result` at the end. Per step it uses one vehicle-subscription
    read, the departed/arrived id lists and one halting-count call per
    incoming lane, which keeps a 3600-step run fast.
    """

    def __init__(self, session: SumoSession) -> None:
        if not session.is_running:
            raise SumoSessionError("MetricsCollector needs a running SumoSession.")
        self._session = session
        conn = session.conn
        self._queue_lanes = tuple(
            f"{edge}_{i}"
            for edge in INCOMING_EDGES.values()
            for i in range(conn.edge.getLaneNumber(edge))
        )
        self._records: dict[str, VehicleRecord] = {}
        self._steps = 0
        self._queue_sum = 0.0
        self._speed_sum = 0.0
        self._speed_count = 0

    @property
    def records(self) -> dict[str, VehicleRecord]:
        """Per-vehicle records (live view; copy it if you need a snapshot)."""
        return self._records

    def update(self) -> None:
        session = self._session
        conn = session.conn
        from traci import constants as tc  # lazy: SUMO-specific

        dt = session.run_config.step_length
        now = session.time

        for vid in conn.simulation.getDepartedIDList():
            self._records[vid] = VehicleRecord(depart_time=now - dt)
            conn.vehicle.subscribe(vid, (tc.VAR_SPEED, tc.VAR_TIMELOSS))

        for vid, data in conn.vehicle.getAllSubscriptionResults().items():
            rec = self._records.get(vid)
            if rec is None:
                continue
            speed = float(data[tc.VAR_SPEED])
            if speed <= HALTING_SPEED_MS:
                rec.waiting_time += dt
            rec.time_loss = float(data[tc.VAR_TIMELOSS])
            self._speed_sum += speed
            self._speed_count += 1

        for vid in conn.simulation.getArrivedIDList():
            rec = self._records.get(vid)
            if rec is not None:
                rec.arrival_time = now

        self._queue_sum += sum(
            int(conn.lane.getLastStepHaltingNumber(lane)) for lane in self._queue_lanes
        )
        self._steps += 1

    def result(self) -> EpisodeMetrics:
        recs = list(self._records.values())
        done = [r for r in recs if r.completed]
        n = len(recs)
        waits = [r.waiting_time for r in recs]
        return EpisodeMetrics(
            duration_s=self._session.time,
            vehicles_departed=n,
            vehicles_completed=len(done),
            avg_waiting_time=sum(waits) / n if n else 0.0,
            avg_queue_length=self._queue_sum / self._steps if self._steps else 0.0,
            total_delay=sum(r.time_loss for r in recs),
            max_waiting_time=max(waits) if waits else 0.0,
            avg_travel_time=(
                sum(r.travel_time for r in done) / len(done) if done else None  # type: ignore[misc]
            ),
            avg_speed=self._speed_sum / self._speed_count if self._speed_count else None,
        )


# --------------------------------------------------------------------------- #
# Command-line monitor:  python -m traffic_ml.evaluation.metrics --scenario medium
# --------------------------------------------------------------------------- #
def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Print live traffic state from SUMO.")
    parser.add_argument("--scenario", default="low", choices=["low", "medium", "high"])
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--scale", type=float, default=1.0)
    parser.add_argument("--steps", type=int, default=300)
    parser.add_argument("--every", type=int, default=30, help="print every N steps")
    args = parser.parse_args(argv)

    logging.basicConfig(level=logging.WARNING)
    cfg = SumoRunConfig(
        scenario=args.scenario, seed=args.seed, scale=args.scale, end_time=args.steps
    )
    print(f"scenario={cfg.scenario} seed={cfg.seed} scale={cfg.scale} steps={args.steps}")
    print(f"{'t':>5} {'active':>6} {'dep':>4} {'arr':>4} {'phase':<10} "
          f"{'queues N/E/S/W':<16} {'wait(s)':>8} {'speed':>6}")
    with SumoSession(cfg) as session:
        monitor = TrafficMonitor(session)
        while not session.is_finished:
            snap = monitor.observe()
            if snap.step % args.every == 0:
                q = "/".join(str(v) for v in snap.queue_vector())
                spd = "-" if snap.mean_speed is None else f"{snap.mean_speed:.1f}"
                print(f"{snap.sim_time:5.0f} {snap.active_vehicles:6d} "
                      f"{snap.total_departed:4d} {snap.total_arrived:4d} "
                      f"{snap.signal.phase_name:<10} {q:<16} "
                      f"{snap.total_waiting_time:8.1f} {spd:>6}")
            session.step()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())