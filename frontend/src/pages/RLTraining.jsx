import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DangerButton, PrimaryButton, SecondaryButton } from '../components/common/Button';
import { DataTable } from '../components/common/DataTable';
import { ErrorMessage } from '../components/common/ErrorMessage';
import { FormField, getInputClasses } from '../components/common/FormField';
import { PageHeader } from '../components/common/PageHeader';
import { IllustrativeBadge, StatusBadge } from '../components/common/StatusBadge';
import { PerformanceChart } from '../components/results/PerformanceChart';
import { useAuth } from '../hooks/useAuth';
import { simulationApi } from '../services/simulationApi';
import { formatNumber, formatScenarioLabel } from '../utils/formatters';
import {
  RL_AGENT_TYPES,
  RL_DEFAULT_CONFIG,
  RL_DEFAULT_PERFORMANCE,
  RL_INITIAL_LOGS,
  RL_INTERSECTIONS,
  RL_PREVIEW_STATES,
  RL_REWARD_PRESETS,
  RL_SCENARIOS,
  RL_TRAINED_POLICIES,
  RL_TRAINING_CURVE_SAMPLE,
} from '../utils/rlFixtures';
import { validateRLParams, VALIDATION_DEFAULTS } from '../utils/validation';

const LOG_LEVEL_CLASS = {
  INFO: 'text-primary',
  READY: 'text-warning',
  TRAIN: 'text-primary',
  WARN: 'text-warning',
  SUCCESS: 'text-success',
  ERROR: 'text-error',
};

function formatNowTime() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

function validateRlForm(config) {
  const errors = {};
  if (!String(config.trainingName || '').trim()) {
    errors.trainingName = 'Training name is required.';
  }

  const rlCheck = validateRLParams({
    episodes: Number(config.episodes),
    learning_rate: Number(config.learningRate),
    discount_factor: Number(config.discountFactor),
    epsilon_start: Number(config.explorationRate),
    epsilon_min: 0,
    alpha_queue_weight: Number(config.alphaQueueWeight),
    beta_wait_weight: Number(config.betaWaitWeight),
  });

  if (rlCheck.errors.episodes) errors.episodes = rlCheck.errors.episodes;
  if (rlCheck.errors.learning_rate) errors.learningRate = rlCheck.errors.learning_rate;
  if (rlCheck.errors.discount_factor) errors.discountFactor = rlCheck.errors.discount_factor;
  if (rlCheck.errors.epsilon_start) {
    errors.explorationRate = 'Exploration rate (epsilon) must be in the range [0, 1].';
  }
  if (rlCheck.errors.alpha_queue_weight) errors.alphaQueueWeight = rlCheck.errors.alpha_queue_weight;
  if (rlCheck.errors.beta_wait_weight) errors.betaWaitWeight = rlCheck.errors.beta_wait_weight;

  const alphaVal = Number(config.alphaQueueWeight);
  const betaVal = Number(config.betaWaitWeight);
  if (
    !errors.alphaQueueWeight &&
    !errors.betaWaitWeight &&
    !Number.isNaN(alphaVal) &&
    !Number.isNaN(betaVal) &&
    alphaVal === 0 &&
    betaVal === 0
  ) {
    errors.alphaQueueWeight = 'At least one reward weight (α or β) must be greater than 0.';
  }

  const maxSteps = Number(config.maxStepsPerEpisode);
  if (
    !Number.isInteger(maxSteps) ||
    maxSteps < VALIDATION_DEFAULTS.minSimulationDuration ||
    maxSteps > VALIDATION_DEFAULTS.maxSimulationDuration
  ) {
    errors.maxStepsPerEpisode = `Max steps must be an integer between ${VALIDATION_DEFAULTS.minSimulationDuration} and ${VALIDATION_DEFAULTS.maxSimulationDuration}.`;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export default function RLTraining() {
  const auth = useAuth();
  const isLive = Boolean(auth?.isLiveMode && auth?.isAuthenticated);

  const [config, setConfig] = useState(RL_DEFAULT_CONFIG);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('idle');
  const [currentEpisode, setCurrentEpisode] = useState(0);
  const [activePolicyId, setActivePolicyId] = useState(RL_TRAINED_POLICIES[0].id);
  const [evaluatedMetrics, setEvaluatedMetrics] = useState(RL_DEFAULT_PERFORMANCE);
  const [liveModels, setLiveModels] = useState([]);
  const [apiError, setApiError] = useState('');
  const pollRef = useRef(null);

  const loadLiveRlModels = useCallback(async () => {
    if (!isLive) return;
    setApiError('');
    try {
      const data = await simulationApi.listRlModels({ limit: 50 });
      setLiveModels(data?.items || []);
    } catch (err) {
      setApiError(err?.detail || err?.message || 'Unable to load RL policy models.');
    }
  }, [isLive]);

  useEffect(() => {
    if (isLive) loadLiveRlModels();
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [isLive, loadLiveRlModels]);
  const [logs, setLogs] = useState(RL_INITIAL_LOGS);
  const logCounterRef = useRef(RL_INITIAL_LOGS.length + 1);

  const totalEpisodes = useMemo(() => {
    const parsed = Number(config.episodes);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : RL_DEFAULT_CONFIG.episodes;
  }, [config.episodes]);

  const appendLog = (level, message) => {
    const id = `log-${logCounterRef.current}`;
    logCounterRef.current += 1;
    setLogs((prev) => [
      ...prev.slice(-24),
      {
        id,
        timestamp: formatNowTime(),
        level,
        message,
      },
    ]);
  };

  // Lightweight frontend-only demo timer when actively in "training" state
  useEffect(() => {
    if (status !== 'training') return undefined;
    const timer = window.setInterval(() => {
      setCurrentEpisode((prev) => {
        const next = Math.min(totalEpisodes, prev + Math.max(1, Math.round(totalEpisodes * 0.04)));
        if (next >= totalEpisodes) {
          setStatus('completed');
          const id = `log-${logCounterRef.current}`;
          logCounterRef.current += 1;
          setLogs((prevLogs) => [
            ...prevLogs.slice(-24),
            {
              id,
              timestamp: formatNowTime(),
              level: 'SUCCESS',
              message: `Demo training finished ${totalEpisodes}/${totalEpisodes} episodes (illustrative policy preview ready).`,
            },
          ]);
        }
        return next;
      });
    }, 1200);
    return () => window.clearInterval(timer);
  }, [status, totalEpisodes]);

  const previewMeta = RL_PREVIEW_STATES[status] || RL_PREVIEW_STATES.idle;

  const progressPct = useMemo(() => {
    if (status === 'idle') return 0;
    if (status === 'completed') return 100;
    return Math.min(100, Math.max(0, Math.round((currentEpisode / totalEpisodes) * 100)));
  }, [status, currentEpisode, totalEpisodes]);

  const activePolicy = useMemo(
    () => RL_TRAINED_POLICIES.find((p) => p.id === activePolicyId) || RL_TRAINED_POLICIES[0],
    [activePolicyId]
  );

  // Build illustrative chart data scaled to current totalEpisodes & progress
  const chartSeriesData = useMemo(() => {
    const offset = activePolicy?.curveOffset || 0;
    const scaled = RL_TRAINING_CURVE_SAMPLE.map((pt, idx) => {
      const scaledEp =
        idx === 0
          ? 1
          : Math.max(
              1,
              Math.round((pt.episode / 200) * totalEpisodes)
            );
      return {
        episode: scaledEp,
        label: `Ep ${scaledEp}`,
        episodeReward: Number((pt.episodeReward + offset).toFixed(1)),
        averageReward: Number((pt.averageReward + offset).toFixed(1)),
        durationSteps: Math.min(
          Number(config.maxStepsPerEpisode) || 3600,
          pt.durationSteps
        ),
        avgWaitSec: Number(Math.max(12, pt.avgWaitSec - offset * 0.12).toFixed(1)),
      };
    });

    if (status === 'idle' || status === 'completed') {
      return scaled;
    }

    const cutoff = Math.max(1, currentEpisode);
    const sliced = scaled.filter((pt) => pt.episode <= cutoff);
    return sliced.length >= 2 ? sliced : scaled.slice(0, 2);
  }, [activePolicy, config.maxStepsPerEpisode, currentEpisode, status, totalEpisodes]);

  // Compute live reward summary cards from state + active curve
  const rewardSummary = useMemo(() => {
    if (status === 'idle') {
      return { current: '—', best: '—', avg: '—' };
    }
    if (status === 'failed') {
      return {
        current: RL_PREVIEW_STATES.failed.currentReward.toFixed(1),
        best: RL_PREVIEW_STATES.failed.bestReward.toFixed(1),
        avg: RL_PREVIEW_STATES.failed.avgReward.toFixed(1),
      };
    }
    const latest = chartSeriesData[chartSeriesData.length - 1];
    const bestVal = Math.max(...chartSeriesData.map((pt) => pt.episodeReward));
    const avgVal =
      chartSeriesData.reduce((acc, pt) => acc + pt.averageReward, 0) / chartSeriesData.length;
    return {
      current: latest ? latest.episodeReward.toFixed(1) : '—',
      best: Number.isFinite(bestVal) ? bestVal.toFixed(1) : '—',
      avg: Number.isFinite(avgVal) ? avgVal.toFixed(1) : '—',
    };
  }, [chartSeriesData, status]);

  const handleFieldChange = (field, value) => {
    setConfig((prev) => {
      const next = { ...prev, [field]: value };
      if (field === 'rewardPreset') {
        const preset = RL_REWARD_PRESETS.find((item) => item.value === value);
        if (preset && preset.alpha !== null && preset.beta !== null) {
          next.alphaQueueWeight = preset.alpha;
          next.betaWaitWeight = preset.beta;
        }
      }
      if (field === 'alphaQueueWeight' || field === 'betaWaitWeight') {
        next.rewardPreset = 'custom';
      }
      return next;
    });

    setErrors((prev) => {
      if (!prev[field] && !(field === 'rewardPreset' && (prev.alphaQueueWeight || prev.betaWaitWeight))) {
        return prev;
      }
      const nextErrors = { ...prev };
      delete nextErrors[field];
      if (field === 'rewardPreset') {
        delete nextErrors.alphaQueueWeight;
        delete nextErrors.betaWaitWeight;
      }
      return nextErrors;
    });
  };

  const applyPreviewState = (nextKey) => {
    const target = RL_PREVIEW_STATES[nextKey] || RL_PREVIEW_STATES.idle;
    const ep = Math.round(target.episodeFraction * totalEpisodes);
    setStatus(target.key);
    setCurrentEpisode(ep);
    setErrors({});

    if (target.key === 'idle') {
      appendLog('READY', 'Switched preview to Idle state. Ready to configure and start demo.');
    } else if (target.key === 'training') {
      appendLog(
        'TRAIN',
        `Previewing active training at episode ${ep}/${totalEpisodes} (${config.trainingName}).`
      );
    } else if (target.key === 'paused') {
      appendLog('WARN', `Training paused at episode ${ep}/${totalEpisodes}. Checkpoint held in memory.`);
    } else if (target.key === 'completed') {
      appendLog(
        'SUCCESS',
        `Previewing completed training (${totalEpisodes} episodes, illustrative best reward ${target.bestReward}).`
      );
    } else if (target.key === 'failed') {
      appendLog('ERROR', `TraCI worker error at episode ${ep}/${totalEpisodes}: socket connection lost.`);
    }
  };

  const handleStartTraining = async () => {
    const result = validateRlForm(config);
    setErrors(result.errors);
    if (!result.valid) {
      appendLog('WARN', 'Configuration validation failed. Fix highlighted RL hyperparameters before starting.');
      return;
    }

    if (isLive) {
      setApiError('');
      setStatus('training');
      try {
        const job = await simulationApi.submitRlOptimization({
          scenario: config.scenario || 'balanced',
          algorithm: config.agentType === 'dqn' ? 'dqn' : 'tabular_q_learning',
          episodes: Number(config.episodes) || 20,
          alpha: Number(config.learningRate) || 0.1,
          gamma: Number(config.discountFactor) || 0.95,
          epsilon: Number(config.explorationRate) || 1.0,
          end_time: Number(config.maxStepsPerEpisode) || 1200,
        });
        appendLog('TRAIN', `Submitted live RL training job ${job.job_id} (${job.status}).`);
        if (pollRef.current) clearInterval(pollRef.current);
        pollRef.current = setInterval(async () => {
          try {
            const jobState = await simulationApi.getJob(job.job_id);
            if (jobState.status === 'COMPLETED') {
              clearInterval(pollRef.current);
              setStatus('completed');
              setCurrentEpisode(totalEpisodes);
              appendLog('SUCCESS', `Live RL training job ${job.job_id} completed.`);
              await loadLiveRlModels();
            } else if (jobState.status === 'FAILED' || jobState.status === 'CANCELLED') {
              clearInterval(pollRef.current);
              setStatus('failed');
              const msg = jobState.error_message || `RL training job ${jobState.status.toLowerCase()}.`;
              setApiError(msg);
              appendLog('ERROR', msg);
            }
          } catch (pollErr) {
            clearInterval(pollRef.current);
            setStatus('failed');
            setApiError(pollErr?.detail || pollErr?.message || 'Failed to poll RL job status.');
          }
        }, 3000);
      } catch (err) {
        setStatus('failed');
        const msg = err?.detail || err?.message || 'Unable to submit RL training job.';
        setApiError(msg);
        appendLog('ERROR', msg);
      }
      return;
    }

    const startEp = Math.max(1, Math.round(totalEpisodes * 0.64));
    const agentLabel =
      RL_AGENT_TYPES.find((a) => a.value === config.agentType)?.shortLabel || 'Tabular Q-Learning';
    const intersection = RL_INTERSECTIONS.find((i) => i.id === config.intersectionId);

    setStatus('training');
    setCurrentEpisode(startEp);
    appendLog(
      'TRAIN',
      `Started ${agentLabel} demo "${config.trainingName}" on ${intersection?.id || config.intersectionId} (${formatScenarioLabel(config.scenario)}, α=${config.learningRate}, γ=${config.discountFactor}, ε=${config.explorationRate}).`
    );
  };

  const handlePauseTraining = () => {
    if (status !== 'training') return;
    setStatus('paused');
    appendLog('WARN', `Paused "${config.trainingName}" at episode ${currentEpisode}/${totalEpisodes}.`);
  };

  const handleResumeTraining = () => {
    if (status !== 'paused') return;
    setStatus('training');
    appendLog('TRAIN', `Resumed "${config.trainingName}" from episode ${currentEpisode}/${totalEpisodes}.`);
  };

  const handleStopTraining = () => {
    if (status !== 'training' && status !== 'paused') return;
    setStatus('completed');
    appendLog(
      'SUCCESS',
      `Stopped "${config.trainingName}" at episode ${currentEpisode}/${totalEpisodes}. Recorded illustrative checkpoint summary.`
    );
  };

  const handleReset = () => {
    setStatus('idle');
    setCurrentEpisode(0);
    setErrors({});
    setActivePolicyId(RL_TRAINED_POLICIES[0].id);
    setEvaluatedMetrics(RL_DEFAULT_PERFORMANCE);
    appendLog('READY', 'Reset RL training session to Idle state.');
  };

  const handleEvaluatePolicy = (policy) => {
    setActivePolicyId(policy.id);
    setEvaluatedMetrics({
      policyName: policy.policyName,
      ...policy.metrics,
    });
    appendLog(
      'INFO',
      `Loaded illustrative policy ${policy.policyName} (${policy.agentType}, ${policy.episodes} ep, best reward ${policy.bestReward.toFixed(1)}) into performance summary.`
    );
  };

  const policyColumns = [
    {
      key: 'policyName',
      label: 'Policy Name',
      render: (row) => (
        <div className="flex flex-col">
          <span className="font-mono text-mono-sm text-primary">{row.policyName}</span>
          <span className="font-body text-body-sm text-outline">
            {row.agentType} · {row.intersectionId}
          </span>
        </div>
      ),
    },
    {
      key: 'episodes',
      label: 'Training Episodes',
      align: 'right',
      render: (row) => <span className="font-mono text-mono-sm tabular-nums">{row.episodes}</span>,
    },
    {
      key: 'bestReward',
      label: 'Best Reward',
      align: 'right',
      render: (row) => (
        <span className="font-mono text-mono-sm text-success tabular-nums">
          {Number(row.bestReward).toFixed(1)}
        </span>
      ),
    },
    {
      key: 'trainingDate',
      label: 'Training Date',
      render: (row) => (
        <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
          {row.trainingDate}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Policy Status',
      render: (row) => <StatusBadge tone={row.statusTone} label={row.status} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (row) => {
        const isActive = row.id === activePolicyId;
        return (
          <button
            type="button"
            onClick={() => handleEvaluatePolicy(row)}
            className={`font-label text-label-md transition-colors duration-state-change ${
              isActive
                ? 'text-success font-semibold'
                : 'text-primary hover:underline'
            }`}
            aria-label={`Evaluate ${row.policyName}`}
          >
            {isActive ? 'Evaluating' : 'Evaluate'}
          </button>
        );
      },
    },
  ];

  const isRunning = status === 'training';
  const isPaused = status === 'paused';
  const hasValidationErrors = Object.keys(errors).length > 0;
  const rewardFormulaPreview = `r_t = -(${Number(config.alphaQueueWeight || 0).toFixed(2)}·Q_t + ${Number(config.betaWaitWeight || 0).toFixed(2)}·W_t)`;

  return (
    <div className="flex flex-col gap-6">
      {/* Page Header */}
      <PageHeader
        title="Reinforcement Learning Training"
        description="Configure Tabular Q-Learning hyperparameters and reward weights, monitor episodic convergence, and inspect illustrative policy evaluations (WP-04, FR-09)."
        badge={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone={previewMeta.tone} label={previewMeta.badgeLabel} dot />
            <IllustrativeBadge label="Frontend demo" />
          </div>
        }
        actions={
          <div className="flex items-center gap-2 shrink-0">
            <label
              htmlFor="rl-state-select"
              className="font-label text-label-sm text-on-surface-variant whitespace-nowrap"
            >
              Preview state:
            </label>
            <select
              id="rl-state-select"
              value={status}
              onChange={(e) => applyPreviewState(e.target.value)}
              className="px-3 py-1.5 rounded bg-surface-container border border-outline-variant font-label text-label-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            >
              {Object.values(RL_PREVIEW_STATES).map((item) => (
                <option key={item.key} value={item.key}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
        }
      />

      {/* SECTION 2: TRAINING CONTROLS */}
      <section
        aria-label="Training Controls"
        className="bg-surface-container border border-outline-variant rounded-md px-5 py-3.5 flex flex-wrap items-center justify-between gap-4"
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <PrimaryButton
            icon="play_arrow"
            onClick={handleStartTraining}
            disabled={isRunning || isPaused}
          >
            Start Training
          </PrimaryButton>
          <SecondaryButton
            icon="pause"
            onClick={handlePauseTraining}
            disabled={!isRunning}
          >
            Pause
          </SecondaryButton>
          <SecondaryButton
            icon="play_circle"
            onClick={handleResumeTraining}
            disabled={!isPaused}
          >
            Resume
          </SecondaryButton>
          <DangerButton
            icon="stop"
            onClick={handleStopTraining}
            disabled={!isRunning && !isPaused}
          >
            Stop
          </DangerButton>
          <SecondaryButton
            icon="restart_alt"
            onClick={handleReset}
          >
            Reset
          </SecondaryButton>
        </div>
        <span className="font-mono text-mono-sm text-outline">
          Tabular Q-Learning · SUMO TraCI / Gymnasium (Demo)
        </span>
      </section>

      {/* Failed Worker Banner (NFR-03) */}
      {status === 'failed' ? (
        <ErrorMessage
          title="RL Training Worker Failed"
          message={RL_PREVIEW_STATES.failed.errorMessage}
          onRetry={handleStartTraining}
          retryLabel="Retry Training"
        />
      ) : null}

      {/* Validation Alert Banner */}
      {hasValidationErrors ? (
        <ErrorMessage
          title="Invalid RL Training Configuration"
          message="Please review and correct the highlighted hyperparameters in the Training Configuration form before starting."
        />
      ) : null}

      {/* SECTION 3: TRAINING STATUS (7 Indicators) */}
      <section
        aria-label="Training Status"
        className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-3"
      >
        <article className="bg-surface-container border border-outline-variant rounded-md p-3.5 flex flex-col gap-1">
          <span className="font-label text-label-sm text-on-surface-variant">Current Episode</span>
          <span className="font-mono text-mono-md text-on-surface tabular-nums">
            {currentEpisode}
          </span>
        </article>

        <article className="bg-surface-container border border-outline-variant rounded-md p-3.5 flex flex-col gap-1">
          <span className="font-label text-label-sm text-on-surface-variant">Total Episodes</span>
          <span className="font-mono text-mono-md text-on-surface tabular-nums">
            {totalEpisodes}
          </span>
        </article>

        <article className="bg-surface-container border border-outline-variant rounded-md p-3.5 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-sm text-on-surface-variant">Training Progress</span>
            <span className="font-mono text-mono-sm text-primary tabular-nums">{progressPct}%</span>
          </div>
          <div
            className="w-full h-1.5 rounded-full bg-surface-container-highest overflow-hidden"
            role="progressbar"
            aria-label="Training progress"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className={`h-full transition-all duration-state-change ${
                status === 'failed'
                  ? 'bg-error'
                  : status === 'completed'
                    ? 'bg-success'
                    : 'bg-primary-container'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </article>

        <article className="bg-surface-container border border-outline-variant rounded-md p-3.5 flex flex-col gap-1">
          <span className="font-label text-label-sm text-on-surface-variant">Current Reward</span>
          <span className="font-mono text-mono-md text-on-surface tabular-nums">
            {rewardSummary.current}
          </span>
        </article>

        <article className="bg-surface-container border border-outline-variant rounded-md p-3.5 flex flex-col gap-1">
          <span className="font-label text-label-sm text-on-surface-variant">Best Reward</span>
          <span className="font-mono text-mono-md text-success tabular-nums">
            {rewardSummary.best}
          </span>
        </article>

        <article className="bg-surface-container border border-outline-variant rounded-md p-3.5 flex flex-col gap-1">
          <span className="font-label text-label-sm text-on-surface-variant">Average Reward</span>
          <span className="font-mono text-mono-md text-on-surface tabular-nums">
            {rewardSummary.avg}
          </span>
        </article>

        <article className="bg-surface-container border border-outline-variant rounded-md p-3.5 flex flex-col gap-1">
          <span className="font-label text-label-sm text-on-surface-variant">Training Status</span>
          <span className="font-label text-label-md text-on-surface">{previewMeta.statusCell}</span>
        </article>
      </section>

      {/* Primary Split: Training Configuration (4 cols) + Analytics & Agent Performance (8 cols) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* SECTION 1: TRAINING CONFIGURATION */}
        <aside
          aria-label="Training Configuration"
          className="lg:col-span-4 bg-surface-container border border-outline-variant rounded-md p-5 flex flex-col gap-4"
        >
          <header className="border-b border-outline-variant pb-3 flex flex-col gap-0.5">
            <h2 className="font-headline text-headline-sm text-on-surface">
              Training Configuration
            </h2>
            <p className="font-body text-body-sm text-outline">
              SRS Tabular Q-Learning hyperparameters &amp; MDP reward weights
            </p>
          </header>

          <form
            className="flex flex-col gap-3.5"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              handleStartTraining();
            }}
          >
            <FormField
              id="rl-training-name"
              label="Training Name"
              required
              error={errors.trainingName}
            >
              <input
                id="rl-training-name"
                type="text"
                value={config.trainingName}
                onChange={(e) => handleFieldChange('trainingName', e.target.value)}
                disabled={isRunning}
                className={`${getInputClasses(Boolean(errors.trainingName))} font-mono text-mono-sm`}
              />
            </FormField>

            <FormField id="rl-intersection" label="Intersection">
              <select
                id="rl-intersection"
                value={config.intersectionId}
                onChange={(e) => handleFieldChange('intersectionId', e.target.value)}
                disabled={isRunning}
                className={getInputClasses(false)}
              >
                {RL_INTERSECTIONS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField id="rl-scenario" label="Traffic Scenario">
              <select
                id="rl-scenario"
                value={config.scenario}
                onChange={(e) => handleFieldChange('scenario', e.target.value)}
                disabled={isRunning}
                className={getInputClasses(false)}
              >
                {RL_SCENARIOS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField
              id="rl-agent-type"
              label="Agent Type"
              hint="SRS Section 6.4 specifies Tabular Q-Learning as primary, with DQN as optional extension."
            >
              <select
                id="rl-agent-type"
                value={config.agentType}
                onChange={(e) => handleFieldChange('agentType', e.target.value)}
                disabled={isRunning}
                className={getInputClasses(false)}
              >
                {RL_AGENT_TYPES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </FormField>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <FormField
                id="rl-learning-rate"
                label="Learning Rate"
                error={errors.learningRate}
              >
                <input
                  id="rl-learning-rate"
                  type="number"
                  step="0.01"
                  value={config.learningRate}
                  onChange={(e) => handleFieldChange('learningRate', e.target.value)}
                  disabled={isRunning}
                  className={`${getInputClasses(Boolean(errors.learningRate))} font-mono text-mono-sm tabular-nums`}
                />
              </FormField>

              <FormField
                id="rl-discount-factor"
                label="Discount Factor (Gamma)"
                error={errors.discountFactor}
              >
                <input
                  id="rl-discount-factor"
                  type="number"
                  step="0.01"
                  value={config.discountFactor}
                  onChange={(e) => handleFieldChange('discountFactor', e.target.value)}
                  disabled={isRunning}
                  className={`${getInputClasses(Boolean(errors.discountFactor))} font-mono text-mono-sm tabular-nums`}
                />
              </FormField>

              <FormField
                id="rl-exploration-rate"
                label="Exploration Rate (Epsilon)"
                error={errors.explorationRate}
              >
                <input
                  id="rl-exploration-rate"
                  type="number"
                  step="0.01"
                  value={config.explorationRate}
                  onChange={(e) => handleFieldChange('explorationRate', e.target.value)}
                  disabled={isRunning}
                  className={`${getInputClasses(Boolean(errors.explorationRate))} font-mono text-mono-sm tabular-nums`}
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField
                id="rl-episodes"
                label="Number of Episodes"
                error={errors.episodes}
              >
                <input
                  id="rl-episodes"
                  type="number"
                  value={config.episodes}
                  onChange={(e) => handleFieldChange('episodes', e.target.value)}
                  disabled={isRunning}
                  className={`${getInputClasses(Boolean(errors.episodes))} font-mono text-mono-sm tabular-nums`}
                />
              </FormField>

              <FormField
                id="rl-max-steps"
                label="Maximum Steps per Episode"
                error={errors.maxStepsPerEpisode}
              >
                <input
                  id="rl-max-steps"
                  type="number"
                  value={config.maxStepsPerEpisode}
                  onChange={(e) => handleFieldChange('maxStepsPerEpisode', e.target.value)}
                  disabled={isRunning}
                  className={`${getInputClasses(Boolean(errors.maxStepsPerEpisode))} font-mono text-mono-sm tabular-nums`}
                />
              </FormField>
            </div>

            <FormField
              id="rl-reward-preset"
              label="Reward Function Configuration"
              hint="SRS Eq. 6.4.4 penalizes total queue length Q_t and waiting time W_t."
            >
              <select
                id="rl-reward-preset"
                value={config.rewardPreset}
                onChange={(e) => handleFieldChange('rewardPreset', e.target.value)}
                disabled={isRunning}
                className={getInputClasses(false)}
              >
                {RL_REWARD_PRESETS.map((preset) => (
                  <option key={preset.value} value={preset.value}>
                    {preset.label}
                  </option>
                ))}
              </select>
            </FormField>

            <div className="grid grid-cols-2 gap-3">
              <FormField
                id="rl-alpha-weight"
                label="Queue Weight (α)"
                error={errors.alphaQueueWeight}
              >
                <input
                  id="rl-alpha-weight"
                  type="number"
                  step="0.05"
                  value={config.alphaQueueWeight}
                  onChange={(e) => handleFieldChange('alphaQueueWeight', e.target.value)}
                  disabled={isRunning}
                  className={`${getInputClasses(Boolean(errors.alphaQueueWeight))} font-mono text-mono-sm tabular-nums`}
                />
              </FormField>

              <FormField
                id="rl-beta-weight"
                label="Wait Weight (β)"
                error={errors.betaWaitWeight}
              >
                <input
                  id="rl-beta-weight"
                  type="number"
                  step="0.05"
                  value={config.betaWaitWeight}
                  onChange={(e) => handleFieldChange('betaWaitWeight', e.target.value)}
                  disabled={isRunning}
                  className={`${getInputClasses(Boolean(errors.betaWaitWeight))} font-mono text-mono-sm tabular-nums`}
                />
              </FormField>
            </div>

            <div className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 flex items-center justify-between gap-2">
              <span className="font-label text-label-sm text-on-surface-variant">Active formula</span>
              <span className="font-mono text-mono-sm text-primary">{rewardFormulaPreview}</span>
            </div>
          </form>
        </aside>

        {/* Right Column: SECTION 4 (Training Analytics) + SECTION 5 (Agent Performance) */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          {/* SECTION 4: TRAINING ANALYTICS */}
          <section aria-label="Training Analytics" className="flex flex-col gap-4">
            <PerformanceChart
              title="Episode Reward & Convergence"
              subtitle="Episodic cumulative reward vs. rolling average reward convergence (r_t = -(α·Q_t + β·W_t))"
              illustrative
              illustrativeLabel="Illustrative curve"
              data={chartSeriesData}
              xKey="label"
              heightClass="h-52"
              ariaLabel="Reinforcement learning episode reward and average reward convergence chart"
              valueFormatter={(val) => `${Number(val).toFixed(1)}`}
              series={[
                {
                  dataKey: 'episodeReward',
                  name: 'Episode Reward',
                  color: '#2563EB',
                  strokeWidth: 2,
                },
                {
                  dataKey: 'averageReward',
                  name: 'Average Reward',
                  color: '#34D399',
                  strokeWidth: 2.5,
                },
              ]}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <PerformanceChart
                title="Episode Duration"
                subtitle="Simulated steps per episode"
                illustrative
                illustrativeLabel="Sample"
                data={chartSeriesData}
                xKey="label"
                heightClass="h-36"
                ariaLabel="Episode duration in steps chart"
                valueFormatter={(val) => `${formatNumber(val)} steps`}
                series={[
                  {
                    dataKey: 'durationSteps',
                    name: 'Steps',
                    color: '#B4C5FF',
                    strokeWidth: 2,
                  },
                ]}
              />

              <PerformanceChart
                title="Average Waiting Time"
                subtitle="Mean vehicle delay across episodes (s)"
                illustrative
                illustrativeLabel="Sample"
                data={chartSeriesData}
                xKey="label"
                heightClass="h-36"
                ariaLabel="Average waiting time per episode chart"
                valueFormatter={(val) => `${Number(val).toFixed(1)} s`}
                series={[
                  {
                    dataKey: 'avgWaitSec',
                    name: 'Avg. Wait (s)',
                    color: '#FBBF24',
                    strokeWidth: 2,
                  },
                ]}
              />
            </div>
          </section>

          {/* SECTION 5: AGENT PERFORMANCE */}
          <section aria-label="Agent Performance" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="font-headline text-headline-sm text-on-surface">
                  Agent Performance
                </h2>
                <IllustrativeBadge label="Sample policy eval" />
              </div>
              <span className="font-mono text-mono-sm text-on-surface-variant">
                Policy: <span className="text-primary">{evaluatedMetrics.policyName}</span>
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <article className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col gap-1">
                <span className="font-label text-label-sm text-on-surface-variant">
                  Vehicle Waiting Time
                </span>
                <span className="font-headline text-headline-md text-on-surface tabular-nums">
                  {evaluatedMetrics.waitingTimeSec.toFixed(1)} s
                </span>
                <span className="font-body text-body-sm text-outline">Sample policy eval</span>
              </article>

              <article className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col gap-1">
                <span className="font-label text-label-sm text-on-surface-variant">
                  Average Queue Length
                </span>
                <span className="font-headline text-headline-md text-on-surface tabular-nums">
                  {evaluatedMetrics.avgQueueVeh.toFixed(1)} veh
                </span>
                <span className="font-body text-body-sm text-outline">Sample policy eval</span>
              </article>

              <article className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col gap-1">
                <span className="font-label text-label-sm text-on-surface-variant">
                  Vehicle Throughput
                </span>
                <span className="font-headline text-headline-md text-on-surface tabular-nums">
                  {formatNumber(evaluatedMetrics.throughputVph)} v/h
                </span>
                <span className="font-body text-body-sm text-outline">Sample policy eval</span>
              </article>

              <article className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col gap-1">
                <span className="font-label text-label-sm text-on-surface-variant">
                  Traffic Flow Efficiency
                </span>
                <span className="font-headline text-headline-md text-success tabular-nums">
                  {evaluatedMetrics.flowEfficiencyPct.toFixed(1)}%
                </span>
                <span className="font-body text-body-sm text-outline">Sample policy eval</span>
              </article>
            </div>
          </section>
        </div>
      </section>

      {/* Bottom Split: SECTION 6 (Trained Policies) + SECTION 7 (Execution Logs) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* SECTION 6: TRAINED POLICIES */}
        <div aria-label="Trained Policies" className="lg:col-span-7 flex flex-col">
          <DataTable
            title="Trained Policies"
            subtitle="Illustrative checkpoints · Backend model persistence integrates in the ML phase"
            columns={policyColumns}
            data={RL_TRAINED_POLICIES}
            emptyTitle="No trained policies"
            emptyDescription="Completed RL training runs will appear here."
          />
        </div>

        {/* SECTION 7: EXECUTION LOGS */}
        <article
          aria-label="Execution Logs"
          className="lg:col-span-5 bg-surface-container border border-outline-variant rounded-md overflow-hidden flex flex-col"
        >
          <header className="px-5 py-3.5 border-b border-outline-variant bg-surface-container-low flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                terminal
              </span>
              <h2 className="font-headline text-headline-sm text-on-surface">Execution Logs</h2>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-mono text-mono-sm text-outline">RL Worker (Demo)</span>
              <button
                type="button"
                onClick={() => setLogs([])}
                className="font-label text-label-sm text-on-surface-variant hover:text-on-surface transition-colors duration-state-change"
                aria-label="Clear execution logs"
              >
                Clear
              </button>
            </div>
          </header>

          <div
            role="log"
            aria-live="polite"
            aria-label="RL training execution log entries"
            className="flex-1 p-4 bg-surface-container-lowest font-mono text-mono-sm text-on-surface-variant flex flex-col gap-2 overflow-y-auto max-h-64 min-h-[12rem]"
          >
            {logs.length === 0 ? (
              <p className="text-outline">No log entries yet. Use the training controls to emit demo events.</p>
            ) : (
              logs.map((entry) => (
                <div key={entry.id} className="leading-relaxed">
                  <span className="text-outline">[{entry.timestamp}]</span>{' '}
                  <span className={LOG_LEVEL_CLASS[entry.level] || 'text-primary'}>
                    {entry.level}
                  </span>{' '}
                  <span className="text-on-surface-variant">{entry.message}</span>
                </div>
              ))
            )}
          </div>
        </article>
      </section>
    </div>
  );
}
