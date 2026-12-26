"""Unit tests for signal safety, MIN_GREEN, MAX_GREEN, and yellow transitions."""

from __future__ import annotations

from dataclasses import dataclass

import pytest

from traffic_ml.config import (
    MAX_GREEN_S,
    MIN_GREEN_S,
    PHASE_EW_GREEN,
    PHASE_EW_YELLOW,
    PHASE_NS_GREEN,
    PHASE_NS_YELLOW,
    SumoRunConfig,
)
from traffic_ml.controllers.base_controller import (
    ACTION_KEEP,
    ACTION_SWITCH,
    BaseController,
    SumoSession,
    has_conflicting_green,
)
from traffic_ml.controllers.fixed_time_controller import FixedTimeController


@dataclass
class _FakePhase:
    duration: float
    state: str


@dataclass
class _FakeLogic:
    phases: list[_FakePhase]


class _FakeTrafficLightAPI:
    def __init__(self, phases: list[_FakePhase] | None = None) -> None:
        self._phases = phases or [
            _FakePhase(42.0, "GGGggrrrrrGGGggrrrrr"),
            _FakePhase(3.0, "yyyyyrrrrryyyyyrrrrr"),
            _FakePhase(42.0, "rrrrrGGGggrrrrrGGGgg"),
            _FakePhase(3.0, "rrrrryyyyyrrrrryyyyy"),
        ]
        self.phase = PHASE_NS_GREEN
        self.set_phase_calls: list[int] = []

    def getAllProgramLogics(self, tls_id: str) -> list[_FakeLogic]:
        return [_FakeLogic(self._phases)]

    def getPhase(self, tls_id: str) -> int:
        return self.phase

    def setPhase(self, tls_id: str, phase: int) -> None:
        self.phase = phase
        self.set_phase_calls.append(phase)

    def setProgramLogic(self, tls_id: str, logic: _FakeLogic) -> None:
        self._phases = logic.phases

    def setPhaseDuration(self, tls_id: str, duration: float) -> None:
        pass


class _FakeConn:
    def __init__(self, phases: list[_FakePhase] | None = None) -> None:
        self.trafficlight = _FakeTrafficLightAPI(phases)


class _FakeSession:
    """Minimal in-memory SumoSession test double for pure safety unit tests."""

    def __init__(self, phases: list[_FakePhase] | None = None) -> None:
        self.conn = _FakeConn(phases)
        self.time = 0.0
        self.is_running = True


class _StubDynamicController(BaseController):
    name = "stub_dynamic"

    def __init__(self, session: _FakeSession, action: int = ACTION_KEEP) -> None:
        super().__init__(session)  # type: ignore[arg-type]
        self.next_action = action

    def select_action(self, snapshot=None) -> int:
        return self.next_action


def test_switch_before_min_green_is_rejected() -> None:
    session = _FakeSession()
    ctrl = _StubDynamicController(session, action=ACTION_SWITCH)
    ctrl.setup()

    session.time = float(MIN_GREEN_S - 1)
    ctrl.control_step()

    assert session.conn.trafficlight.phase == PHASE_NS_GREEN
    assert ctrl.rejected_switches == 1
    assert ctrl.accepted_switches == 0
    assert ctrl.forced_switches == 0


def test_valid_switch_after_min_green_transitions_to_yellow() -> None:
    session = _FakeSession()
    ctrl = _StubDynamicController(session, action=ACTION_SWITCH)
    ctrl.setup()

    session.time = float(MIN_GREEN_S)
    ctrl.control_step()

    assert session.conn.trafficlight.phase == PHASE_NS_YELLOW
    assert ctrl.accepted_switches == 1
    assert ctrl.rejected_switches == 0
    assert ctrl.forced_switches == 0


def test_keep_before_max_green_holds_current_green() -> None:
    session = _FakeSession()
    ctrl = _StubDynamicController(session, action=ACTION_KEEP)
    ctrl.setup()

    session.time = float(MAX_GREEN_S - 1)
    ctrl.control_step()

    assert session.conn.trafficlight.phase == PHASE_NS_GREEN
    assert ctrl.forced_switches == 0
    assert ctrl.accepted_switches == 0


def test_keep_at_max_green_forces_legal_yellow_transition() -> None:
    session = _FakeSession()
    ctrl = _StubDynamicController(session, action=ACTION_KEEP)
    ctrl.setup()

    session.time = float(MAX_GREEN_S)
    ctrl.control_step()

    # Must move to NS yellow (never jump straight to EW green).
    assert session.conn.trafficlight.phase == PHASE_NS_YELLOW
    assert ctrl.forced_switches == 1
    assert ctrl.accepted_switches == 0
    assert ctrl.rejected_switches == 0


def test_max_green_forced_switch_also_applies_on_ew_green() -> None:
    session = _FakeSession()
    ctrl = _StubDynamicController(session, action=ACTION_KEEP)
    ctrl.setup()

    # Simulate SUMO entering EW green at t=20.
    session.conn.trafficlight.phase = PHASE_EW_GREEN
    session.time = 20.0
    ctrl.control_step()
    assert session.conn.trafficlight.phase == PHASE_EW_GREEN
    assert ctrl.forced_switches == 0

    # At t = 20 + MAX_GREEN_S, KEEP must force transition to EW yellow.
    session.time = 20.0 + float(MAX_GREEN_S)
    ctrl.control_step()
    assert session.conn.trafficlight.phase == PHASE_EW_YELLOW
    assert ctrl.forced_switches == 1


def test_yellow_phase_ignores_keep_and_switch() -> None:
    session = _FakeSession()
    ctrl = _StubDynamicController(session, action=ACTION_SWITCH)
    ctrl.setup()

    session.conn.trafficlight.phase = PHASE_NS_YELLOW
    session.time = 15.0
    ctrl.control_step()
    ctrl.next_action = ACTION_KEEP
    session.time = 15.0 + float(MAX_GREEN_S)
    ctrl.control_step()

    assert session.conn.trafficlight.phase == PHASE_NS_YELLOW
    assert ctrl.accepted_switches == 0
    assert ctrl.rejected_switches == 0
    assert ctrl.forced_switches == 0


def test_setup_rejects_conflicting_green_program() -> None:
    bad_phases = [
        _FakePhase(42.0, "G" * 20),
        _FakePhase(3.0, "yyyyyrrrrryyyyyrrrrr"),
        _FakePhase(42.0, "rrrrrGGGggrrrrrGGGgg"),
        _FakePhase(3.0, "rrrrryyyyyrrrrryyyyy"),
    ]
    session = _FakeSession(phases=bad_phases)
    ctrl = _StubDynamicController(session)
    with pytest.raises(ValueError, match="conflicting greens"):
        ctrl.setup()


def test_fixed_time_controller_disables_dynamic_max_green_override() -> None:
    session = _FakeSession()
    ctrl = FixedTimeController(session, green_ns=MAX_GREEN_S, green_ew=MAX_GREEN_S)  # type: ignore[arg-type]
    ctrl.setup()

    session.time = float(MAX_GREEN_S)
    ctrl.control_step()

    assert ctrl.enforce_max_green is False
    assert ctrl.forced_switches == 0
    assert session.conn.trafficlight.phase == PHASE_NS_GREEN


def test_legal_phase_validation_and_conflicting_green_invariants() -> None:
    assert BaseController.validate_phase_transition(PHASE_NS_GREEN, PHASE_NS_YELLOW)
    assert BaseController.validate_phase_transition(PHASE_NS_YELLOW, PHASE_EW_GREEN)
    assert BaseController.validate_phase_transition(PHASE_EW_GREEN, PHASE_EW_YELLOW)
    assert BaseController.validate_phase_transition(PHASE_EW_YELLOW, PHASE_NS_GREEN)
    assert not BaseController.validate_phase_transition(PHASE_NS_GREEN, PHASE_EW_GREEN)
    assert not BaseController.validate_phase_transition(PHASE_EW_GREEN, PHASE_NS_GREEN)
    assert has_conflicting_green("GrrrrrGrrrrrrrrrrrrr")
    assert not has_conflicting_green("GGGggrrrrrGGGggrrrrr")
    assert FixedTimeController(SumoSession(SumoRunConfig())).enforce_max_green is False
