"""Step 2 tests: metrics engine, phase control, fixed-time baseline, U-turns.

Unit tests need no SUMO. Integration tests run real SUMO through TraCI and are
skipped automatically when SUMO / traci are not available.
"""

from __future__ import annotations

import random
import xml.etree.ElementTree as ET
from itertools import groupby

import pytest

from traffic_ml.config import (
    INCOMING_EDGES,
    MAX_GREEN_S,
    MIN_GREEN_S,
    OUTGOING_EDGES,
    SumoRunConfig,
    resolve_sumo_binary,
)
from traffic_ml.controllers.base_controller import (
    ACTION_KEEP,
    ACTION_SWITCH,
    BaseController,
    SumoSession,
    has_conflicting_green,
)
from traffic_ml.controllers.fixed_time_controller import FixedTimeController
from traffic_ml.evaluation.benchmark import run_episode
from traffic_ml.evaluation.metrics import EpisodeMetrics, MetricsCollector, TrafficMonitor


def _sumo_available() -> bool:
    try:
        import traci  # noqa: F401

        resolve_sumo_binary()
        return True
    except Exception:
        return False


requires_sumo = pytest.mark.skipif(not _sumo_available(), reason="SUMO/traci not available")

NS_GREEN_STATE = "GGGggrrrrrGGGggrrrrr"
EW_GREEN_STATE = "rrrrrGGGggrrrrrGGGgg"
NS_YELLOW_STATE = "yyyyyrrrrryyyyyrrrrr"


def phase_runs(snaps):
    """[(phase_index, number_of_consecutive_snapshots), ...]"""
    return [(p, len(list(g))) for p, g in groupby(s.signal.phase_index for s in snaps)]


# --------------------------------------------------------------------------- #
# Unit tests (no SUMO)
# --------------------------------------------------------------------------- #
@pytest.mark.parametrize(
    "state, expected",
    [
        (NS_GREEN_STATE, False),
        (EW_GREEN_STATE, False),
        (NS_YELLOW_STATE, False),
        ("G" * 20, True),
        ("GrrrrrGrrrrrrrrrrrrr", True),  # one NS link and one EW link green
    ],
)
def test_conflicting_green_detection(state, expected):
    assert has_conflicting_green(state) is expected


@pytest.mark.parametrize("green_ns, green_ew", [(MIN_GREEN_S - 1, 42), (42, MAX_GREEN_S + 1)])
def test_fixed_time_rejects_out_of_bounds_green(green_ns, green_ew):
    with pytest.raises(ValueError):
        FixedTimeController(SumoSession(SumoRunConfig()), green_ns, green_ew)


def test_phase_transition_rules():
    ok = BaseController.validate_phase_transition
    assert ok(0, 0) and ok(0, 1) and ok(1, 2) and ok(2, 3) and ok(3, 0)
    assert not ok(0, 2)  # green -> other green without yellow
    assert not ok(0, 3)
    assert not ok(2, 0)
    assert not ok(1, 0)


def test_episode_metrics_derived_values():
    m = EpisodeMetrics(
        duration_s=100.0, vehicles_departed=10, vehicles_completed=8,
        avg_waiting_time=5.0, avg_queue_length=2.0, total_delay=90.0,
        max_waiting_time=20.0, avg_travel_time=40.0, avg_speed=6.0,
    )
    assert m.throughput == 8
    assert m.completion_rate == pytest.approx(0.8)
    d = m.to_dict()
    assert d["throughput"] == 8 and d["completion_rate"] == pytest.approx(0.8)
    empty = EpisodeMetrics(100.0, 0, 0, 0.0, 0.0, 0.0, 0.0, None, None)
    assert empty.completion_rate == 0.0


# --------------------------------------------------------------------------- #
# Integration tests (real SUMO through TraCI)
# --------------------------------------------------------------------------- #
@requires_sumo
def test_uturn_vehicles_are_rerouted():
    def observed_uturns(avoid):
        cfg = SumoRunConfig(scenario="medium", end_time=300, avoid_uturns=avoid)
        found, rerouted, failures = 0, 0, 0
        with SumoSession(cfg) as session:
            monitor = TrafficMonitor(session, include_vehicles=True, include_routes=True)
            while not session.is_finished:
                for v in monitor.observe().vehicles:
                    origin, dest = v.route
                    approach = next(a for a, e in INCOMING_EDGES.items() if e == origin)
                    if dest == OUTGOING_EDGES[approach]:
                        found += 1
                session.step()
            rerouted, failures = session.uturns_rerouted, session.reroute_failures
        return found, rerouted, failures

    found_off, rerouted_off, _ = observed_uturns(False)
    found_on, rerouted_on, failures_on = observed_uturns(True)
    assert found_off > 0 and rerouted_off == 0   # the generated demand does contain U-turns
    assert found_on == 0                          # ... and none is left after re-routing
    assert rerouted_on > 0 and failures_on == 0


@requires_sumo
def test_fixed_time_plan_is_applied():
    cfg = SumoRunConfig(scenario="low", end_time=200)
    snaps = []
    with SumoSession(cfg) as session:
        controller = FixedTimeController(session, green_ns=30, green_ew=50)
        controller.setup()
        monitor = TrafficMonitor(session)
        while not session.is_finished:
            snaps.append(monitor.observe())
            controller.control_step()
            session.step()
    runs = phase_runs(snaps)
    expected = [(0, 30), (1, 3), (2, 50), (3, 3), (0, 30)]
    assert [p for p, _ in runs[:5]] == [p for p, _ in expected]
    for (_, length), (_, want) in zip(runs[:5], expected):
        assert abs(length - want) <= 1, runs[:5]  # +-1 snapshot: reading granularity


@requires_sumo
def test_default_fixed_time_equals_network_program():
    def phases(with_controller):
        cfg = SumoRunConfig(scenario="low", end_time=200)
        seq = []
        with SumoSession(cfg) as session:
            controller = FixedTimeController(session) if with_controller else None
            if controller:
                controller.setup()
            monitor = TrafficMonitor(session)
            while not session.is_finished:
                seq.append(monitor.observe().signal.phase_index)
                if controller:
                    controller.control_step()
                session.step()
        return seq

    assert phases(True) == phases(False)


class _RandomSwitchController(BaseController):
    """Test double: asks for a phase switch at random, far more often than allowed."""

    name = "random_switch"

    def __init__(self, session, probability=0.2, seed=0):
        super().__init__(session)
        self._rng = random.Random(seed)
        self._p = probability

    def select_action(self, snapshot=None):
        return ACTION_SWITCH if self._rng.random() < self._p else ACTION_KEEP


@requires_sumo
def test_signal_safety_under_aggressive_switching():
    cfg = SumoRunConfig(scenario="high", scale=2.0, end_time=600)
    snaps = []
    with SumoSession(cfg) as session:
        controller = _RandomSwitchController(session)
        controller.setup()
        monitor = TrafficMonitor(session)
        while not session.is_finished:
            snaps.append(monitor.observe())
            controller.control_step()
            session.step()
        accepted, rejected = controller.accepted_switches, controller.rejected_switches

    # 1. no conflicting greens in any observed state
    assert not any(has_conflicting_green(s.signal.state) for s in snaps)
    # 2. only legal phase transitions (green -> yellow -> other green -> yellow ...)
    phases = [s.signal.phase_index for s in snaps]
    assert all(BaseController.validate_phase_transition(a, b) for a, b in zip(phases, phases[1:]))
    # 3. every yellow lasts ~3 s, every complete green lasts at least the minimum green
    runs = phase_runs(snaps)[1:-1]  # first/last runs are truncated by the run boundaries
    assert all(abs(n - 3) <= 1 for p, n in runs if p in (1, 3))
    greens = [n for p, n in runs if p in (0, 2)]
    assert greens and all(n >= MIN_GREEN_S - 1 for n in greens)
    # 4. the controller really did take control: greens shorter than the default 42 s
    assert min(greens) < 30
    assert accepted > 0 and rejected > 0


@requires_sumo
def test_metrics_match_sumo_tripinfo(tmp_path):
    trip_file = tmp_path / "tripinfo.xml"
    cfg = SumoRunConfig(
        scenario="medium", end_time=900, extra_args=("--tripinfo-output", str(trip_file))
    )
    queue_from_monitor = []
    with SumoSession(cfg) as session:
        controller = FixedTimeController(session)
        controller.setup()
        collector = MetricsCollector(session)
        monitor = TrafficMonitor(session)
        while not session.is_finished:
            queue_from_monitor.append(monitor.observe().total_queue_length)
            controller.control_step()
            session.step()
            collector.update()
        ours = {vid: r for vid, r in collector.records.items() if r.completed}
        metrics = collector.result()

    sumo = {t.get("id"): t for t in ET.parse(trip_file).getroot().iter("tripinfo")}
    assert set(ours) == set(sumo), "completed vehicles must be identical"
    assert len(ours) > 20

    def mean(values):
        values = list(values)
        return sum(values) / len(values)

    for label, mine, ref in [
        ("travel time", mean(r.travel_time for r in ours.values()),
         mean(float(t.get("duration")) for t in sumo.values())),
        ("waiting time", mean(r.waiting_time for r in ours.values()),
         mean(float(t.get("waitingTime")) for t in sumo.values())),
        ("time loss", mean(r.time_loss for r in ours.values()),
         mean(float(t.get("timeLoss")) for t in sumo.values())),
    ]:
        assert abs(mine - ref) <= max(1.5, 0.1 * ref), f"{label}: ours={mine} sumo={ref}"

    # the collector's queue is the same quantity the monitor reports (one step offset)
    assert metrics.avg_queue_length == pytest.approx(
        sum(queue_from_monitor[1:]) / (len(queue_from_monitor) - 1), abs=0.05
    )


@requires_sumo
def test_run_episode_is_deterministic_and_sane():
    cfg = SumoRunConfig(scenario="medium", end_time=600, seed=5)
    factory = lambda s: FixedTimeController(s)  # noqa: E731
    a, b = run_episode(cfg, factory), run_episode(cfg, factory)
    assert a.metrics == b.metrics
    m = a.metrics
    assert m.vehicles_departed > 0 and 0 <= m.vehicles_completed <= m.vehicles_departed
    assert 0.0 <= m.completion_rate <= 1.0
    assert (
        m.avg_waiting_time >= 0
        and m.total_delay >= 0
        and m.max_waiting_time >= m.avg_waiting_time
    )
    assert m.avg_speed is not None and m.avg_speed > 0
    assert a.uturns_rerouted > 0


@requires_sumo
def test_heavier_demand_gives_longer_queues():
    def avg_queue(scale):
        cfg = SumoRunConfig(scenario="high", scale=scale, end_time=600)
        return run_episode(cfg, lambda s: FixedTimeController(s)).metrics.avg_queue_length

    assert avg_queue(4.0) > avg_queue(1.0)