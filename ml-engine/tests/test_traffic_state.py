"""Step 1 tests: SUMO session lifecycle and traffic-state extraction.

* Unit tests: pure logic, no SUMO needed.
* Integration tests: run a real SUMO simulation through TraCI and are skipped
  automatically when SUMO / traci are not available.
"""

from __future__ import annotations

import pytest

from traffic_ml.config import (
    APPROACHES,
    INCOMING_EDGES,
    SCENARIO_CONFIGS,
    SIGNAL_STATE_LENGTH,
    SumoRunConfig,
    resolve_sumo_binary,
)
from traffic_ml.controllers.base_controller import SumoSession, SumoSessionError
from traffic_ml.evaluation.metrics import (
    LaneObservation,
    TrafficMonitor,
    build_approach,
)


def _sumo_available() -> bool:
    try:
        import traci  # noqa: F401

        resolve_sumo_binary()
        return True
    except Exception:
        return False


requires_sumo = pytest.mark.skipif(not _sumo_available(), reason="SUMO/traci not available")


def run_and_observe(scenario="medium", steps=120, seed=42, scale=1.0, **monitor_kw):
    """Run a short simulation and return the snapshot taken before every step."""
    cfg = SumoRunConfig(scenario=scenario, seed=seed, scale=scale, end_time=steps)
    snaps = []
    with SumoSession(cfg) as session:
        monitor = TrafficMonitor(session, **monitor_kw)
        while not session.is_finished:
            snaps.append(monitor.observe())
            session.step()
    return snaps


# --------------------------------------------------------------------------- #
# Unit tests (no SUMO)
# --------------------------------------------------------------------------- #
def test_scenario_config_files_exist():
    for name, path in SCENARIO_CONFIGS.items():
        assert path.is_file(), f"{name}: missing {path}"


def test_build_command_contains_reproducibility_options():
    cfg = SumoRunConfig(scenario="high", seed=7, scale=2.5, end_time=600)
    cmd = cfg.build_command(binary="sumo")
    assert cmd[0] == "sumo"
    assert cmd[cmd.index("--seed") + 1] == "7"
    assert cmd[cmd.index("--scale") + 1] == "2.5"
    assert cmd[cmd.index("--end") + 1] == "600"
    assert cmd[cmd.index("-c") + 1].endswith("high_traffic.sumocfg")


@pytest.mark.parametrize(
    "kwargs",
    [{"scenario": "rush"}, {"scale": 0}, {"end_time": -1}, {"step_length": 0}],
)
def test_invalid_run_config_rejected(kwargs):
    with pytest.raises(ValueError):
        SumoRunConfig(**kwargs)


def test_session_requires_start_before_use():
    session = SumoSession(SumoRunConfig())
    assert not session.is_running
    with pytest.raises(SumoSessionError):
        session.step()
    session.close()  # closing a never-started session is harmless


def _lane(lane_id, count, queue, speed, wait, length=289.6):
    return LaneObservation(lane_id, length, count, queue, speed, wait, 0.0)


def test_build_approach_aggregation():
    lanes = (_lane("N_C_0", 4, 2, 2.0, 10.0), _lane("N_C_1", 1, 1, 8.0, 5.0))
    a = build_approach("north", "N_C", lanes)
    assert a.vehicle_count == 5
    assert a.queue_length == 3
    assert a.waiting_time == pytest.approx(15.0)
    assert a.mean_speed == pytest.approx((4 * 2.0 + 1 * 8.0) / 5)
    assert a.density_veh_per_lane_km == pytest.approx(5 / (2 * 289.6 / 1000))


def test_build_approach_empty():
    lanes = (_lane("N_C_0", 0, 0, None, 0.0), _lane("N_C_1", 0, 0, None, 0.0))
    a = build_approach("north", "N_C", lanes)
    assert a.vehicle_count == 0 and a.queue_length == 0
    assert a.mean_speed is None
    assert a.density_veh_per_lane_km == 0.0


# --------------------------------------------------------------------------- #
# Integration tests (real SUMO through TraCI)
# --------------------------------------------------------------------------- #
@requires_sumo
def test_session_lifecycle():
    session = SumoSession(SumoRunConfig(scenario="low", end_time=30))
    session.start()
    assert session.is_running and session.time == 0.0
    assert session.step(5) == 5
    assert session.time == 5.0
    session.close()
    session.close()  # idempotent
    assert not session.is_running
    with pytest.raises(SumoSessionError):
        session.step()


@requires_sumo
def test_session_stops_at_end_time():
    with SumoSession(SumoRunConfig(scenario="low", end_time=10)) as session:
        assert session.step(50) == 10
        assert session.is_finished
        assert session.step() == 0


@requires_sumo
def test_signal_program_matches_network():
    snaps = run_and_observe("low", steps=70)
    first = snaps[0].signal
    assert first.tls_id == "C"
    assert first.phase_index == 0
    assert first.state == "GGGggrrrrrGGGggrrrrr"
    assert len(first.state) == SIGNAL_STATE_LENGTH
    assert snaps[20].signal.phase_index == 0       # NS green (0-42 s)
    assert snaps[44].signal.phase_index == 1       # NS yellow (42-45 s)
    assert "y" in snaps[44].signal.state
    assert snaps[60].signal.phase_index == 2       # EW green (45-87 s)
    assert snaps[60].signal.serving_approaches == ("east", "west")


@requires_sumo
def test_vehicles_enter_and_invariants_hold():
    snaps = run_and_observe("medium", steps=240)
    assert snaps[-1].total_departed > 0
    for s in snaps:
        assert set(s.approaches) == set(APPROACHES)
        assert s.vehicles_on_approaches <= s.active_vehicles
        assert s.sim_time == s.step * 1.0
        for name, a in s.approaches.items():
            assert a.edge_id == INCOMING_EDGES[name]
            assert len(a.lanes) == 2
            assert 0 <= a.queue_length <= a.vehicle_count
            assert a.waiting_time >= 0.0
            assert a.density_veh_per_lane_km >= 0.0
        assert len(s.queue_vector()) == 4


@requires_sumo
def test_queues_build_up_under_heavy_demand():
    snaps = run_and_observe("high", steps=300, scale=3.0)
    assert max(s.total_queue_length for s in snaps) > 0


@requires_sumo
def test_vehicle_level_observations():
    snaps = run_and_observe("medium", steps=120, include_vehicles=True, include_routes=True)
    with_veh = [s for s in snaps if s.vehicles]
    assert with_veh, "expected vehicles in the network"
    v = with_veh[-1].vehicles[0]
    assert v.speed >= 0.0 and v.waiting_time >= 0.0
    assert len(v.position) == 2 and v.lane_id and v.edge_id
    assert v.route and v.route[0] in INCOMING_EDGES.values()
    assert len(with_veh[-1].vehicles) == with_veh[-1].active_vehicles


@requires_sumo
def test_same_seed_reproduces_identical_observations():
    a = run_and_observe("medium", steps=200, seed=11)
    b = run_and_observe("medium", steps=200, seed=11)
    assert a == b


@requires_sumo
def test_scale_increases_demand():
    base = run_and_observe("low", steps=300, scale=1.0)[-1].total_departed
    scaled = run_and_observe("low", steps=300, scale=3.0)[-1].total_departed
    assert scaled > base