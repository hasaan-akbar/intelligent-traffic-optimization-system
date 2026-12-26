import { useCallback, useEffect, useState } from 'react';
import {
  EXPERIMENTS_REFERENCE_DATE,
  INITIAL_EXPERIMENTS_FIXTURES,
} from '../utils/experimentsFixtures';

/**
 * Frontend-only session store for ITSOS experiments.
 * Keeps created, edited, and deleted experiments consistent across views
 * during the active browser session without any backend/database calls.
 */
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

export function useExperiments() {
  const [experiments, setExperiments] = useState(() => sessionExperiments);

  useEffect(() => {
    const handleUpdate = (next) => setExperiments(next);
    listeners.add(handleUpdate);
    setExperiments(sessionExperiments);
    return () => {
      listeners.delete(handleUpdate);
    };
  }, []);

  const createExperiment = useCallback((payload) => {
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
  }, []);

  const updateExperiment = useCallback((id, payload) => {
    let updated = null;
    sessionExperiments = sessionExperiments.map((item) => {
      if (item.id !== id) return item;
      // Enforce SRS NFR-05: Completed and Running experiments preserve immutable provenance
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
  }, []);

  const deleteExperiment = useCallback((id) => {
    sessionExperiments = sessionExperiments.filter((item) => item.id !== id);
    notifyListeners();
  }, []);

  const getExperimentById = useCallback(
    (id) => experiments.find((item) => item.id === id) || null,
    [experiments]
  );

  return {
    experiments,
    createExperiment,
    updateExperiment,
    deleteExperiment,
    getExperimentById,
    resetExperiments: resetExperimentsStore,
  };
}

export default useExperiments;
