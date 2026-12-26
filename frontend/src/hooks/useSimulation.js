import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatControllerLabel } from '../utils/formatters';
import {
  buildIllustrativeLanes,
  DEFAULT_SIMULATION_CONFIG,
  DENSITY_PROFILES,
  SIMULATION_INTERSECTIONS,
  SIMULATION_SPEEDS,
} from '../utils/simulationFixtures';
import { validateSimulationParams } from '../utils/validation';

const PHASE_SEQUENCE = ['ns', 'ns_yellow', 'ew', 'ew_yellow'];

function formatLogTimestamp(stepSeconds = 0) {
  const baseSecs = 7 * 3600 + 60 + Math.floor(stepSeconds);
  const hh = String(Math.floor(baseSecs / 3600) % 24).padStart(2, '0');
  const mm = String(Math.floor((baseSecs % 3600) / 60)).padStart(2, '0');
  const ss = String(baseSecs % 60).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

function buildInitialLogs(config) {
  return [
    {
      id: 'log-1',
      time: formatLogTimestamp(2),
      level: 'INFO',
      message: `Loaded SUMO network reference ${config.sumoConfig}`,
    },
    {
      id: 'log-2',
      time: formatLogTimestamp(4),
      level: 'INFO',
      message: `Selected controller: ${formatControllerLabel(config.controllerType)} (Seed ${config.seed})`,
    },
    {
      id: 'log-3',
      time: formatLogTimestamp(5),
      level: 'READY',
      message:
        'Frontend preview is idle. Click Start Simulation to inspect illustrative state transitions (no live SUMO/TraCI execution).',
    },
  ];
}

export function useSimulation(initialConfig = DEFAULT_SIMULATION_CONFIG) {
  const [config, setConfig] = useState(initialConfig);
  const [configErrors, setConfigErrors] = useState({});
  const [status, setStatus] = useState('idle'); // idle | running | paused | completed | failed
  const [speed, setSpeed] = useState('1.0x');
  const [phaseIndex, setPhaseIndex] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [tickCount, setTickCount] = useState(0);
  const [logs, setLogs] = useState(() => buildInitialLogs(initialConfig));

  const activePhase = PHASE_SEQUENCE[phaseIndex % PHASE_SEQUENCE.length];

  const appendLog = useCallback((level, message, stepSeconds) => {
    setLogs((prev) => [
      ...prev.slice(-24),
      {
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        time: formatLogTimestamp(stepSeconds),
        level,
        message,
      },
    ]);
  }, []);

  const updateConfig = useCallback((patch) => {
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      if (patch.intersectionId) {
        const found = SIMULATION_INTERSECTIONS.find((item) => item.id === patch.intersectionId);
        if (found) next.sumoConfig = found.sumoConfig;
      }
      return next;
    });
    setConfigErrors({});
  }, []);

  const validateCurrentConfig = useCallback(() => {
    const errors = {};
    if (!String(config.name || '').trim()) {
      errors.name = 'Simulation name is required.';
    }
    if (!String(config.sumoConfig || '').trim()) {
      errors.sumoConfig = 'SUMO configuration file path is required.';
    }

    const baseValidation = validateSimulationParams({
      controller_type: config.controllerType,
      scenario: config.scenario,
      seed: Number(config.seed),
      simulation_duration: Number(config.duration),
    });

    const merged = { ...baseValidation.errors, ...errors };
    setConfigErrors(merged);
    return Object.keys(merged).length === 0;
  }, [config]);

  const startSimulation = useCallback(() => {
    if (!validateCurrentConfig()) return false;
    setElapsedSeconds((prev) => (prev === 0 || status === 'completed' || status === 'failed' ? 1122 : prev));
    setPhaseIndex(0);
    setStatus('running');
    appendLog(
      'INFO',
      `Started illustrative preview "${config.name}" with ${formatControllerLabel(config.controllerType)} (demo mode — no SUMO process spawned).`,
      1122
    );
    return true;
  }, [validateCurrentConfig, status, appendLog, config.name, config.controllerType]);

  const pauseSimulation = useCallback(() => {
    if (status !== 'running') return;
    setStatus('paused');
    appendLog('WARN', `Preview paused at step ${elapsedSeconds}. Click Resume to continue.`, elapsedSeconds);
  }, [status, elapsedSeconds, appendLog]);

  const resumeSimulation = useCallback(() => {
    if (status !== 'paused') return;
    setStatus('running');
    appendLog('INFO', `Resumed illustrative preview at ${speed}.`, elapsedSeconds);
  }, [status, speed, elapsedSeconds, appendLog]);

  const stopSimulation = useCallback(() => {
    if (status !== 'running' && status !== 'paused') return;
    setElapsedSeconds(Number(config.duration) || 3600);
    setStatus('completed');
    appendLog('INFO', 'Illustrative preview stopped and marked Completed.', Number(config.duration) || 3600);
  }, [status, config.duration, appendLog]);

  const resetSimulation = useCallback(() => {
    setStatus('idle');
    setElapsedSeconds(0);
    setPhaseIndex(0);
    setTickCount(0);
    setLogs(buildInitialLogs(config));
  }, [config]);

  const setPreviewState = useCallback(
    (nextState) => {
      const durationSecs = Number(config.duration) || 3600;
      setStatus(nextState);

      if (nextState === 'idle') {
        setElapsedSeconds(0);
        setPhaseIndex(0);
        setTickCount(0);
        setLogs(buildInitialLogs(config));
      } else if (nextState === 'running') {
        setElapsedSeconds((prev) => (prev === 0 || prev >= durationSecs ? 1122 : prev));
        appendLog('INFO', 'Switched preview state to Running (illustrative demo telemetry).', 1122);
      } else if (nextState === 'paused') {
        setElapsedSeconds((prev) => (prev === 0 ? 1122 : prev));
        appendLog('WARN', 'Switched preview state to Paused at step 1,122.', 1122);
      } else if (nextState === 'completed') {
        setElapsedSeconds(durationSecs);
        appendLog('INFO', `Preview completed (${durationSecs} s). Sample metrics ready for review.`, durationSecs);
      } else if (nextState === 'failed') {
        setElapsedSeconds(0);
        appendLog(
          'ERROR',
          `Preview worker failure simulated: Unable to reach SUMO/TraCI socket for ${config.sumoConfig}.`,
          0
        );
      }
    },
    [config, appendLog]
  );

  // Lightweight illustrative timer active strictly in frontend preview mode while running
  useEffect(() => {
    if (status !== 'running') return undefined;
    const speedObj = SIMULATION_SPEEDS.find((item) => item.value === speed) || SIMULATION_SPEEDS[1];
    const intervalMs = Math.max(250, Math.round(1200 / speedObj.multiplier));
    const durationSecs = Number(config.duration) || 3600;

    const timer = setInterval(() => {
      setTickCount((prev) => prev + 1);
      setElapsedSeconds((prev) => {
        const next = prev + Math.max(5, Math.round(10 * speedObj.multiplier));
        if (next >= durationSecs) {
          setStatus('completed');
          return durationSecs;
        }
        return next;
      });
      setPhaseIndex((prev) => (prev + 1) % PHASE_SEQUENCE.length);
    }, intervalMs);

    return () => clearInterval(timer);
  }, [status, speed, config.duration]);

  const lanes = useMemo(
    () => buildIllustrativeLanes(activePhase, config.density, status),
    [activePhase, config.density, status]
  );

  const metrics = useMemo(() => {
    const durationSecs = Number(config.duration) || 3600;
    const profile = DENSITY_PROFILES[config.density] || DENSITY_PROFILES.medium;

    if (status === 'idle' || status === 'failed') {
      return {
        elapsedSeconds: 0,
        durationSeconds: durationSecs,
        totalVehicles: 0,
        activeVehicles: 0,
        avgWaitTime: 0,
        avgSpeed: 0,
        queueLength: 0,
        throughput: 0,
      };
    }

    if (status === 'completed') {
      return {
        elapsedSeconds: durationSecs,
        durationSeconds: durationSecs,
        totalVehicles: profile.throughputBase,
        activeVehicles: 0,
        avgWaitTime: Number((profile.waitBase + 1.4).toFixed(1)),
        avgSpeed: Number((profile.speedBase + 1.3).toFixed(1)),
        queueLength: 0,
        throughput: profile.throughputBase,
      };
    }

    const totalQueue = lanes.reduce((sum, l) => sum + l.queue, 0);
    const activeVehicles = lanes.reduce((sum, l) => sum + l.vehicles, 0);
    const progressRatio = Math.min(1, elapsedSeconds / Math.max(1, durationSecs));
    const totalVehicles = Math.max(activeVehicles, Math.round(profile.throughputBase * progressRatio));

    return {
      elapsedSeconds,
      durationSeconds: durationSecs,
      totalVehicles,
      activeVehicles,
      avgWaitTime: profile.waitBase,
      avgSpeed: profile.speedBase,
      queueLength: totalQueue,
      throughput: profile.throughputBase,
    };
  }, [status, config.duration, config.density, lanes, elapsedSeconds]);

  return {
    config,
    configErrors,
    status,
    speed,
    activePhase,
    tickCount,
    lanes,
    metrics,
    logs,
    updateConfig,
    setSpeed,
    startSimulation,
    pauseSimulation,
    resumeSimulation,
    stopSimulation,
    resetSimulation,
    setPreviewState,
  };
}

export default useSimulation;
