import { useCallback, useEffect, useRef, useState } from 'react';
import { experimentApi } from '../services/experimentApi';
import { simulationApi } from '../services/simulationApi';
import {
  EXPERIMENTS_REFERENCE_DATE,
  INITIAL_EXPERIMENTS_FIXTURES,
} from '../utils/experimentsFixtures';
import { useAuth } from './useAuth';

let sessionExperiments = INITIAL_EXPERIMENTS_FIXTURES.map((item) => ({ ...item }));
const listeners = new Set();

function notifyListeners() {
  listeners.forEach((listener) => listener(sessionExperiments));
}

function getNextExperimentId(items) {
  const maxNum = items.reduce((max, item) => {
    const match = String(item.id || '').match(/EXP-(\d+)/i);
    const num = match ? Number(match[1]) : 0;
    return Math.max(max, num);
  }, 200);
  return `EXP-${maxNum + 1}`;
}

export function resetExperimentsStore() {
  sessionExperiments = INITIAL_EXPERIMENTS_FIXTURES.map((item) => ({ ...item }));
  notifyListeners();
}

function mapApiExperiment(row) {
  return {
    dbId: row.id,
    id: row.code || String(row.id),
    name: row.name,
    description: row.description || '',
    controller_type: row.controller_type,
    controllerArtifact: row.controller_artifact || 'default',
    scenario: row.scenario,
    intersection_id: row.intersection_code || String(row.intersection_id),
    intersectionDbId: row.intersection_id,
    status: row.status,
    created_date: row.created_at ? String(row.created_at).slice(0, 10) : EXPERIMENTS_REFERENCE_DATE,
    sumo_cfg: row.sumo_cfg,
    seed: Number(row.seed ?? 42),
    seeds: row.seeds || [Number(row.seed ?? 42)],
    simulation_duration: Number(row.simulation_duration ?? 3600),
    controller_params: row.controller_params || {},
    metrics: row.metrics || null,
    telemetry: [],
    timeline: [],
    logs: Array.isArray(row.logs)
      ? row.logs.map((l) => ({
          timestamp: l.logged_at ? String(l.logged_at).slice(11, 19) : '00:00:00',
          level: l.level || 'INFO',
          message: l.message,
        }))
      : [],
  };
}

export function useExperiments() {
  const auth = useAuth();
  const isLive = Boolean(auth?.isLiveMode && auth?.isAuthenticated);

  const [experiments, setExperiments] = useState(() => (isLive ? [] : sessionExperiments));
  const [intersections, setIntersections] = useState([]);
  const [apiLoading, setApiLoading] = useState(false);
  const [apiError, setApiError] = useState('');
  const intersectionsRef = useRef([]);

  const refreshExperiments = useCallback(async () => {
    if (!isLive) return;
    setApiLoading(true);
    setApiError('');
    try {
      const [expData, intData] = await Promise.all([
        experimentApi.listExperiments({ limit: 100 }),
        simulationApi.listIntersections({ limit: 100 }),
      ]);
      const intItems = intData?.items || [];
      intersectionsRef.current = intItems;
      setIntersections(intItems);
      setExperiments((expData?.items || []).map(mapApiExperiment));
    } catch (err) {
      setApiError(err?.detail || err?.message || 'Unable to load experiments from the backend.');
    } finally {
      setApiLoading(false);
    }
  }, [isLive]);

  useEffect(() => {
    if (isLive) {
      refreshExperiments();
      return undefined;
    }
    const handleUpdate = (next) => setExperiments(next);
    listeners.add(handleUpdate);
    setExperiments(sessionExperiments);
    return () => {
      listeners.delete(handleUpdate);
    };
  }, [isLive, refreshExperiments]);

  const resolveNumericIntersectionId = useCallback((rawIdOrCode) => {
    if (typeof rawIdOrCode === 'number' && Number.isInteger(rawIdOrCode) && rawIdOrCode > 0) {
      return rawIdOrCode;
    }
    if (/^\d+$/.test(String(rawIdOrCode || ''))) {
      return Number(rawIdOrCode);
    }
    const match = intersectionsRef.current.find(
      (i) => String(i.code).toUpperCase() === String(rawIdOrCode || '').toUpperCase()
    );
    if (match) return Number(match.id);
    return intersectionsRef.current[0] ? Number(intersectionsRef.current[0].id) : 1;
  }, []);

  const createExperiment = useCallback(
    (payload) => {
      if (isLive) {
        setApiError('');
        const numericIntId = resolveNumericIntersectionId(payload.intersection_id);
        const body = {
          name: payload.name.trim(),
          description: String(payload.description || '').trim() || undefined,
          intersection_id: numericIntId,
          controller_type: payload.controller_type,
          scenario: payload.scenario,
          seed: Number(payload.seed ?? 42),
          seeds: [Number(payload.seed ?? 42)],
          simulation_duration: Number(payload.simulation_duration ?? 3600),
          controller_params: payload.controller_params || {},
        };
        return experimentApi
          .createExperiment(body)
          .then((created) => {
            const mapped = mapApiExperiment(created);
            setExperiments((prev) => [mapped, ...prev]);
            return mapped;
          })
          .catch((err) => {
            setApiError(err?.detail || err?.message || 'Unable to create experiment.');
            throw err;
          });
      }

      const nextId = getNextExperimentId(sessionExperiments);
      const artifactByController = {
        fixed_time: 'fixed_custom_plan.json',
        ga: 'ga_pending_search.json',
        rl: 'qtable_pending_policy.pkl',
      };

      const newExperiment = {
        id: nextId,
        name: payload.name.trim(),
        description: String(payload.description || '').trim(),
        controller_type: payload.controller_type,
        controllerArtifact: artifactByController[payload.controller_type] || 'controller_cfg.json',
        scenario: payload.scenario,
        intersection_id: payload.intersection_id,
        status: 'PENDING',
        created_date: EXPERIMENTS_REFERENCE_DATE,
        sumo_cfg: payload.sumo_cfg,
        seed: Number(payload.seed),
        simulation_duration: Number(payload.simulation_duration),
        controller_params: payload.controller_params,
        metrics: null,
        telemetry: [],
        timeline: [{ step: '1. Queued & Seed Locked', time: 'Just now', tone: 'warning' }],
        logs: [
          {
            timestamp: '00:00:00',
            level: 'INFO',
            message: `Experiment ${nextId} created in frontend demo session (seed=${payload.seed}, duration=${payload.simulation_duration}s)`,
          },
        ],
      };

      sessionExperiments = [newExperiment, ...sessionExperiments];
      notifyListeners();
      return newExperiment;
    },
    [isLive, resolveNumericIntersectionId]
  );

  const updateExperiment = useCallback(
    (id, payload) => {
      if (isLive) {
        setApiError('');
        const target = experiments.find((e) => e.id === id || e.dbId === id);
        if (!target) return null;
        return experimentApi
          .updateExperiment(target.dbId || target.id, {
            name: payload.name?.trim(),
            description: payload.description !== undefined ? String(payload.description).trim() : undefined,
            intersection_id: payload.intersection_id
              ? resolveNumericIntersectionId(payload.intersection_id)
              : undefined,
            controller_type: payload.controller_type,
            scenario: payload.scenario,
            seed: payload.seed !== undefined ? Number(payload.seed) : undefined,
            simulation_duration:
              payload.simulation_duration !== undefined
                ? Number(payload.simulation_duration)
                : undefined,
            controller_params: payload.controller_params,
          })
          .then((updated) => {
            const mapped = mapApiExperiment(updated);
            setExperiments((prev) => prev.map((e) => (e.id === target.id ? mapped : e)));
            return mapped;
          })
          .catch((err) => {
            setApiError(err?.detail || err?.message || 'Unable to update experiment.');
            throw err;
          });
      }

      let updated = null;
      sessionExperiments = sessionExperiments.map((item) => {
        if (item.id !== id) return item;
        if (item.status === 'COMPLETED' || item.status === 'RUNNING') {
          return item;
        }
        updated = {
          ...item,
          name: payload.name.trim(),
          description: String(payload.description || '').trim(),
          controller_type: payload.controller_type,
          scenario: payload.scenario,
          intersection_id: payload.intersection_id,
          sumo_cfg: payload.sumo_cfg,
          seed: Number(payload.seed),
          simulation_duration: Number(payload.simulation_duration),
          controller_params: payload.controller_params,
          logs: [
            ...item.logs,
            {
              timestamp: '00:00:01',
              level: 'INFO',
              message: `Updated editable configuration for ${id} (seed=${payload.seed})`,
            },
          ],
        };
        return updated;
      });
      notifyListeners();
      return updated;
    },
    [isLive, experiments, resolveNumericIntersectionId]
  );

  const deleteExperiment = useCallback(
    (id) => {
      if (isLive) {
        setApiError('');
        const target = experiments.find((e) => e.id === id || e.dbId === id);
        if (!target) return null;
        return experimentApi
          .deleteExperiment(target.dbId || target.id)
          .then(() => {
            setExperiments((prev) => prev.filter((item) => item.id !== target.id));
          })
          .catch((err) => {
            setApiError(err?.detail || err?.message || 'Unable to delete experiment.');
            throw err;
          });
      }
      sessionExperiments = sessionExperiments.filter((item) => item.id !== id);
      notifyListeners();
      return undefined;
    },
    [isLive, experiments]
  );

  const runExperiment = useCallback(
    async (id, opts = {}) => {
      if (!isLive) return null;
      setApiError('');
      const target = experiments.find((e) => e.id === id || e.dbId === id);
      if (!target) return null;
      try {
        const job = await experimentApi.runExperiment(target.dbId || target.id, opts);
        await refreshExperiments();
        return job;
      } catch (err) {
        setApiError(err?.detail || err?.message || 'Unable to run experiment.');
        throw err;
      }
    },
    [isLive, experiments, refreshExperiments]
  );

  const getExperimentById = useCallback(
    (id) => experiments.find((item) => item.id === id || item.dbId === id) || null,
    [experiments]
  );

  return {
    experiments,
    intersections,
    apiLoading,
    apiError,
    isLive,
    createExperiment,
    updateExperiment,
    deleteExperiment,
    runExperiment,
    refreshExperiments,
    getExperimentById,
    resetExperiments: resetExperimentsStore,
  };
}

export default useExperiments;
