import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { simulationApi } from '../services/simulationApi';
import { formatControllerLabel } from '../utils/formatters';
import { useAuth } from './useAuth';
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
  const auth = useAuth();
  const isLive = Boolean(auth?.isLiveMode && auth?.isAuthenticated);
  const [config, setConfig] = useState(initialConfig);
  const [configErrors, setConfigErrors] = useState({});
  const [status, setStatus] = useState('idle'); // idle | running | paused | completed | failed
  const [speed, setSpeed] = useState('1.0x');
  const [phaseIndex, setPhaseIndex] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [tickCount, setTickCount] = useState(0);
  const [logs, setLogs] = useState(() => buildInitialLogs(initialConfig));
  const [liveResultMetrics, setLiveResultMetrics] = useState(null);
  const [liveError, setLiveError] = useState('');
  const [activeJobId, setActiveJobId] = useState(null);
  const [availableGaPlans, setAvailableGaPlans] = useState([]);
  const [availableRlModels, setAvailableRlModels] = useState([]);
  const pollRef = useRef(null);

  useEffect(() => {
    if (!isLive) return undefined;
    let active = true;
    Promise.allSettled([
      simulationApi.listGaRuns({ status: 'COMPLETED', limit: 20 }),
      simulationApi.listRlModels({ status: 'READY', limit: 20 }),
    ]).then(([gaRes, rlRes]) => {
      if (!active) return;
      if (gaRes.status === 'fulfilled') setAvailableGaPlans(gaRes.value?.items || []);
      if (rlRes.status === 'fulfilled') setAvailableRlModels(rlRes.value?.items || []);
    });
    return () => {
      active = false;
    };
  }, [isLive]);

  useEffect(() => {
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, []);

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

  const startSimulation = useCallback(async () => {
    if (!validateCurrentConfig()) return false;

    if (isLive) {
      if (status === 'running' && activeJobId) return false;
      setLiveResultMetrics(null);
      setLiveError('');
      setStatus('running');
      const evalScenario = config.scenario === 'rush_hour' ? 'rush_hour' : 'balanced';
      const payload = {
        controller: config.controllerType || 'fixed_time',
        scenario: evalScenario,
        seeds: [Number(config.seed) || 101],
        end_time: Number(config.duration) || 600,
      };

      if (payload.controller === 'ga') {
        const matchedGa = availableGaPlans.find(
          (p) => p.scenario === evalScenario && p.plan_path
        );
        if (matchedGa?.plan_path) {
          payload.ga_plan_path = matchedGa.plan_path;
          appendLog(
            'INFO',
            `Resolved GA plan ${matchedGa.code} (${matchedGa.plan_path}, g_ns=${matchedGa.best_plan?.g_ns ?? '?'}s, g_ew=${matchedGa.best_plan?.g_ew ?? '?'}s).`,
            0
          );
        }
      } else if (payload.controller === 'rl') {
        const matchedRl = availableRlModels.find(
          (m) => m.scenario === evalScenario && m.model_path
        );
        if (matchedRl?.model_path) {
          payload.rl_policy_path = matchedRl.model_path;
          appendLog('INFO', `Resolved RL policy ${matchedRl.code} (${matchedRl.model_path}).`, 0);
        }
      }

      appendLog(
        'INFO',
        `Submitting live SUMO evaluation job (controller=${payload.controller}, scenario=${evalScenario}, duration=${payload.end_time}s)…`,
        0
      );
      try {
        const job = await simulationApi.submitControllerEvaluation(payload);
        setActiveJobId(job.job_id);
        appendLog('INFO', `Background SUMO job ${job.job_id} queued (${job.status}).`, 0);

        if (pollRef.current) clearInterval(pollRef.current);
        let sawRunning = false;
        pollRef.current = setInterval(async () => {
          try {
            const jobState = await simulationApi.getJob(job.job_id);
            if (jobState.status === 'RUNNING' && !sawRunning) {
              sawRunning = true;
              appendLog('INFO', `SUMO / TraCI job ${job.job_id} is RUNNING…`, 0);
            } else if (jobState.status === 'COMPLETED') {
              clearInterval(pollRef.current);
              setActiveJobId(null);
              const ep = jobState.result?.episodes?.[0] || null;
              if (ep) {
                setLiveResultMetrics({
                  elapsedSeconds: Number(payload.end_time),
                  durationSeconds: Number(payload.end_time),
                  totalVehicles: Number(ep.vehicles_departed ?? ep.throughput ?? 0),
                  activeVehicles: Number(ep.vehicles_pending ?? 0),
                  avgWaitTime: Number(ep.avg_waiting_time ?? 0),
                  avgSpeed: Number(((ep.avg_speed ?? 0) * 3.6).toFixed(1)),
                  queueLength: Number(ep.avg_queue_length ?? 0),
                  throughput: Number(ep.throughput ?? 0),
                });
                appendLog(
                  'INFO',
                  `SUMO job ${job.job_id} COMPLETED: avg_wait=${Number(ep.avg_waiting_time).toFixed(2)}s, avg_queue=${Number(ep.avg_queue_length).toFixed(2)}, throughput=${ep.throughput} veh.`,
                  Number(payload.end_time)
                );
              } else {
                appendLog('INFO', `Live SUMO job ${job.job_id} completed.`, Number(payload.end_time));
              }
              setElapsedSeconds(Number(payload.end_time));
              setStatus('completed');
            } else if (jobState.status === 'FAILED' || jobState.status === 'CANCELLED') {
              clearInterval(pollRef.current);
              setActiveJobId(null);
              const errMsg = jobState.error_message || `SUMO job ${jobState.status.toLowerCase()}.`;
              setLiveError(errMsg);
              setStatus('failed');
              appendLog('ERROR', errMsg, 0);
            }
          } catch (pollErr) {
            clearInterval(pollRef.current);
            setActiveJobId(null);
            const errMsg = pollErr?.detail || pollErr?.message || 'Failed to poll SUMO job.';
            setLiveError(errMsg);
            setStatus('failed');
            appendLog('ERROR', errMsg, 0);
          }
        }, 2500);
        return true;
      } catch (err) {
        const errMsg = err?.detail || err?.message || 'Unable to start SUMO simulation job.';
        setLiveError(errMsg);
        setStatus('failed');
        appendLog('ERROR', errMsg, 0);
        return false;
      }
    }

    setElapsedSeconds((prev) => (prev === 0 || status === 'completed' || status === 'failed' ? 1122 : prev));
    setPhaseIndex(0);
    setStatus('running');
    appendLog(
      'INFO',
      `Started illustrative preview "${config.name}" with ${formatControllerLabel(config.controllerType)} (demo mode — no SUMO process spawned).`,
      1122
    );
    return true;
  }, [
    isLive,
    activeJobId,
    availableGaPlans,
    availableRlModels,
    validateCurrentConfig,
    status,
    appendLog,
    config.name,
    config.controllerType,
    config.scenario,
    config.seed,
    config.duration,
  ]);

  const pauseSimulation = useCallback(() => {
    if (status !== 'running') return;
    if (isLive) {
      appendLog(
        'WARN',
        'Live pause/resume is not supported by batch SUMO CLI execution (C-06). Use Stop to cancel the job.',
        elapsedSeconds
      );
      return;
    }
    setStatus('paused');
    appendLog('WARN', `Preview paused at step ${elapsedSeconds}. Click Resume to continue.`, elapsedSeconds);
  }, [isLive, status, elapsedSeconds, appendLog]);

  const resumeSimulation = useCallback(() => {
    if (status !== 'paused') return;
    setStatus('running');
    appendLog('INFO', `Resumed illustrative preview at ${speed}.`, elapsedSeconds);
  }, [status, speed, elapsedSeconds, appendLog]);

  const stopSimulation = useCallback(async () => {
    if (status !== 'running' && status !== 'paused') return;
    if (isLive && activeJobId) {
      if (pollRef.current) clearInterval(pollRef.current);
      try {
        await simulationApi.cancelJob(activeJobId);
      } catch {
        // ignore
      }
      setStatus('idle');
      setActiveJobId(null);
      appendLog('WARN', `Cancelled live SUMO job ${activeJobId}.`, 0);
      return;
    }
    setElapsedSeconds(Number(config.duration) || 3600);
    setStatus('completed');
    appendLog('INFO', 'Illustrative preview stopped and marked Completed.', Number(config.duration) || 3600);
  }, [isLive, activeJobId, status, config.duration, appendLog]);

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
    if (isLive || status !== 'running') return undefined;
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
    if (isLive && liveResultMetrics) {
      return liveResultMetrics;
    }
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
    isLive,
    liveError,
    activeJobId,
    availableGaPlans,
    availableRlModels,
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
