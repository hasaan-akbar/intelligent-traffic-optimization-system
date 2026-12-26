import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DangerButton, PrimaryButton, SecondaryButton } from '../components/common/Button';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { EmptyState } from '../components/common/EmptyState';
import { FormField, getInputClasses } from '../components/common/FormField';
import { PageHeader } from '../components/common/PageHeader';
import { SearchInput } from '../components/common/SearchInput';
import { IllustrativeBadge, StatusBadge } from '../components/common/StatusBadge';
import { PerformanceChart } from '../components/results/PerformanceChart';
import { useExperiments } from '../hooks/useExperiments';
import {
  DEFAULT_CONTROLLER_PARAMS_JSON,
  EXPERIMENTS_REFERENCE_DATE,
  EXPERIMENT_CONTROLLER_OPTIONS,
  EXPERIMENT_INTERSECTIONS,
  EXPERIMENT_SCENARIO_OPTIONS,
  EXPERIMENT_STATUS_OPTIONS,
} from '../utils/experimentsFixtures';
import {
  formatControllerLabel,
  formatNumber,
  formatScenarioLabel,
} from '../utils/formatters';
import { validateSimulationParams } from '../utils/validation';

const PAGE_SIZE = 5;

const STATUS_BADGE_MAP = {
  COMPLETED: { label: 'Completed', tone: 'success' },
  RUNNING: { label: 'Running', tone: 'primary' },
  PENDING: { label: 'Pending', tone: 'warning' },
  FAILED: { label: 'Failed', tone: 'error' },
};

const LOG_LEVEL_CLASS = {
  INFO: 'text-primary',
  DONE: 'text-success',
  WARN: 'text-warning',
  ERROR: 'text-error',
};

function daysBetween(dateStrA, dateStrB) {
  const a = new Date(`${dateStrA}T00:00:00Z`);
  const b = new Date(`${dateStrB}T00:00:00Z`);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return 0;
  return Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
}

function isEditableExperiment(exp) {
  // Per SRS NFR-05 & NFR-06, completed or actively running experiments are immutable
  return exp?.status === 'PENDING' || exp?.status === 'FAILED';
}

function createInitialFormState(experiment = null) {
  if (experiment) {
    return {
      name: experiment.name,
      description: experiment.description || '',
      intersection_id: experiment.intersection_id,
      scenario: experiment.scenario,
      controller_type: experiment.controller_type,
      sumo_cfg: experiment.sumo_cfg,
      seed: String(experiment.seed),
      simulation_duration: String(experiment.simulation_duration),
      controller_params_json: JSON.stringify(experiment.controller_params || {}, null, 2),
    };
  }
  return {
    name: '',
    description: '',
    intersection_id: EXPERIMENT_INTERSECTIONS[0].id,
    scenario: 'medium',
    controller_type: 'rl',
    sumo_cfg: EXPERIMENT_INTERSECTIONS[0].sumoCfg,
    seed: '42',
    simulation_duration: '3600',
    controller_params_json: DEFAULT_CONTROLLER_PARAMS_JSON.rl,
  };
}

function validateExperimentForm(form) {
  const errors = {};
  if (!String(form.name || '').trim()) {
    errors.name = 'Experiment name is required.';
  }
  if (!String(form.sumo_cfg || '').trim()) {
    errors.sumo_cfg = 'SUMO configuration file is required.';
  }

  const simCheck = validateSimulationParams({
    controller_type: form.controller_type,
    scenario: form.scenario,
    seed: form.seed === '' ? '' : Number(form.seed),
    simulation_duration: form.simulation_duration === '' ? '' : Number(form.simulation_duration),
  });

  if (simCheck.errors.controller_type) errors.controller_type = simCheck.errors.controller_type;
  if (simCheck.errors.scenario) errors.scenario = simCheck.errors.scenario;
  if (simCheck.errors.seed) errors.seed = simCheck.errors.seed;
  if (simCheck.errors.simulation_duration) {
    errors.simulation_duration = simCheck.errors.simulation_duration;
  }

  let parsedParams = null;
  try {
    const parsed = JSON.parse(form.controller_params_json || '{}');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      errors.controller_params_json = 'Controller parameters must be a valid JSON object.';
    } else {
      parsedParams = parsed;
    }
  } catch {
    errors.controller_params_json = 'Enter valid JSON syntax for controller parameters.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    parsedParams,
  };
}

function ExperimentFormModal({ open, editingExperiment, onClose, onSubmit }) {
  const [form, setForm] = useState(() => createInitialFormState(editingExperiment));
  const [errors, setErrors] = useState({});
  const [paramsTouched, setParamsTouched] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(createInitialFormState(editingExperiment));
    setErrors({});
    setParamsTouched(Boolean(editingExperiment));
  }, [open, editingExperiment]);

  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const isEditing = Boolean(editingExperiment);

  const handleChange = (field, value) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      if (field === 'intersection_id') {
        const found = EXPERIMENT_INTERSECTIONS.find((i) => i.id === value);
        if (found) next.sumo_cfg = found.sumoCfg;
      }
      if (field === 'controller_type' && !paramsTouched) {
        next.controller_params_json = DEFAULT_CONTROLLER_PARAMS_JSON[value] || '{}';
      }
      return next;
    });
    if (field === 'controller_params_json') {
      setParamsTouched(true);
    }
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const copy = { ...prev };
      delete copy[field];
      return copy;
    });
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const result = validateExperimentForm(form);
    setErrors(result.errors);
    if (!result.valid) return;

    onSubmit({
      name: form.name,
      description: form.description,
      intersection_id: form.intersection_id,
      scenario: form.scenario,
      controller_type: form.controller_type,
      sumo_cfg: form.sumo_cfg.trim(),
      seed: Number(form.seed),
      simulation_duration: Number(form.simulation_duration),
      controller_params: result.parsedParams,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-surface/80 overflow-y-auto"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="exp-modal-title"
        className="w-full max-w-xl rounded-lg bg-surface-container-high text-on-surface border border-outline-variant overflow-hidden shadow-surface-modal my-auto"
      >
        <header className="px-6 py-4 border-b border-outline-variant flex items-start justify-between gap-4">
          <div className="flex flex-col gap-0.5">
            <h2 id="exp-modal-title" className="font-headline text-headline-sm text-on-surface">
              {isEditing ? `Edit Experiment · ${editingExperiment.id}` : 'Create Experiment'}
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Configure reproducible traffic demand, seed, and SRS controller parameters.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close experiment dialog"
            className="inline-flex items-center justify-center w-8 h-8 rounded text-on-surface-variant hover:text-on-surface hover:bg-surface-container-highest"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </header>

        <form onSubmit={handleSubmit} noValidate className="px-6 py-5 flex flex-col gap-4">
          <FormField id="exp-form-name" label="Experiment Name" required error={errors.name}>
            <input
              id="exp-form-name"
              type="text"
              value={form.name}
              onChange={(e) => handleChange('name', e.target.value)}
              placeholder="e.g., Q-Learning vs Fixed-Time Seed 42"
              className={getInputClasses(Boolean(errors.name))}
            />
          </FormField>

          <FormField id="exp-form-description" label="Description">
            <textarea
              id="exp-form-description"
              rows={2}
              value={form.description}
              onChange={(e) => handleChange('description', e.target.value)}
              placeholder="Objective, demand profile, and evaluation notes…"
              className={getInputClasses(false)}
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField id="exp-form-intersection" label="Intersection">
              <select
                id="exp-form-intersection"
                value={form.intersection_id}
                onChange={(e) => handleChange('intersection_id', e.target.value)}
                className={getInputClasses(false)}
              >
                {EXPERIMENT_INTERSECTIONS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField id="exp-form-scenario" label="Traffic Scenario" error={errors.scenario}>
              <select
                id="exp-form-scenario"
                value={form.scenario}
                onChange={(e) => handleChange('scenario', e.target.value)}
                className={getInputClasses(Boolean(errors.scenario))}
              >
                {EXPERIMENT_SCENARIO_OPTIONS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField
              id="exp-form-controller"
              label="Controller Type"
              error={errors.controller_type}
            >
              <select
                id="exp-form-controller"
                value={form.controller_type}
                onChange={(e) => handleChange('controller_type', e.target.value)}
                className={getInputClasses(Boolean(errors.controller_type))}
              >
                {EXPERIMENT_CONTROLLER_OPTIONS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField
              id="exp-form-sumo-cfg"
              label="Simulation Configuration"
              required
              error={errors.sumo_cfg}
            >
              <input
                id="exp-form-sumo-cfg"
                type="text"
                value={form.sumo_cfg}
                onChange={(e) => handleChange('sumo_cfg', e.target.value)}
                className={`${getInputClasses(Boolean(errors.sumo_cfg))} font-mono text-mono-sm`}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField
              id="exp-form-seed"
              label="Random Seed"
              required
              error={errors.seed}
              hint="Integer seed stored for reproducibility (NFR-06)."
            >
              <input
                id="exp-form-seed"
                type="number"
                value={form.seed}
                onChange={(e) => handleChange('seed', e.target.value)}
                className={`${getInputClasses(Boolean(errors.seed))} font-mono text-mono-sm tabular-nums`}
              />
            </FormField>

            <FormField
              id="exp-form-duration"
              label="Simulation Duration (s)"
              required
              error={errors.simulation_duration}
            >
              <input
                id="exp-form-duration"
                type="number"
                value={form.simulation_duration}
                onChange={(e) => handleChange('simulation_duration', e.target.value)}
                className={`${getInputClasses(Boolean(errors.simulation_duration))} font-mono text-mono-sm tabular-nums`}
              />
            </FormField>
          </div>

          <FormField
            id="exp-form-params"
            label="Controller Parameters (JSON)"
            error={errors.controller_params_json}
          >
            <textarea
              id="exp-form-params"
              rows={3}
              value={form.controller_params_json}
              onChange={(e) => handleChange('controller_params_json', e.target.value)}
              className={`${getInputClasses(Boolean(errors.controller_params_json))} font-mono text-mono-sm`}
            />
          </FormField>

          <footer className="pt-4 border-t border-outline-variant flex items-center justify-end gap-3">
            <SecondaryButton onClick={onClose}>Cancel</SecondaryButton>
            <PrimaryButton type="submit">
              {isEditing ? 'Save Changes' : 'Create Experiment'}
            </PrimaryButton>
          </footer>
        </form>
      </div>
    </div>
  );
}

function ExperimentDetailsView({ experiment, onBack, onEdit, onDelete, onCompare }) {
  const statusMeta = STATUS_BADGE_MAP[experiment.status] || { label: experiment.status, tone: 'neutral' };
  const editable = isEditableExperiment(experiment);

  const formattedConfigJson = JSON.stringify(
    {
      experiment_id: experiment.id,
      intersection_id: experiment.intersection_id,
      sumo_cfg: experiment.sumo_cfg,
      scenario: experiment.scenario,
      seed: experiment.seed,
      simulation_duration_s: experiment.simulation_duration,
      controller_type: experiment.controller_type,
      controller_artifact: experiment.controllerArtifact,
      controller_params: experiment.controller_params,
    },
    null,
    2
  );

  return (
    <div className="flex flex-col gap-6" aria-label="Experiment Details View">
      {/* Contextual Top Actions Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <SecondaryButton icon="arrow_back" onClick={onBack}>
            Back to Experiments
          </SecondaryButton>
          <span className="font-mono text-mono-sm text-outline">
            Experiments / <span className="text-primary">{experiment.id}</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {editable ? (
            <SecondaryButton icon="edit" onClick={() => onEdit(experiment)}>
              Edit Configuration
            </SecondaryButton>
          ) : (
            <span className="px-2.5 py-1.5 rounded bg-surface-container-low border border-outline-variant font-label text-label-sm text-outline">
              Immutable provenance (NFR-05)
            </span>
          )}
          {experiment.status === 'COMPLETED' ? (
            <PrimaryButton icon="compare_arrows" onClick={onCompare}>
              Compare
            </PrimaryButton>
          ) : null}
          <DangerButton icon="delete" onClick={() => onDelete(experiment)}>
            Delete
          </DangerButton>
        </div>
      </div>

      {/* Experiment Information & Associated Controller Header Card */}
      <section
        aria-label="Experiment Information"
        className="bg-surface-container border border-outline-variant rounded-md p-5 grid grid-cols-1 md:grid-cols-4 gap-5"
      >
        <div className="md:col-span-2 flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-mono-md text-primary">{experiment.id}</span>
            <h2 className="font-headline text-headline-md text-on-surface">{experiment.name}</h2>
            <StatusBadge tone={statusMeta.tone} label={statusMeta.label} />
            <IllustrativeBadge label="Illustrative record" />
          </div>
          <p className="font-body text-body-sm text-on-surface-variant">
            {experiment.description || 'No description recorded for this experiment.'}
          </p>
        </div>

        <div className="flex flex-col gap-1 border-t md:border-t-0 md:border-l border-outline-variant pt-3 md:pt-0 md:pl-5">
          <span className="font-label text-label-sm text-on-surface-variant">
            Associated Controller
          </span>
          <span className="font-title text-title-md text-on-surface">
            {formatControllerLabel(experiment.controller_type)}
          </span>
          <span className="font-mono text-mono-sm text-primary">
            {experiment.controllerArtifact}
          </span>
        </div>

        <div className="flex flex-col gap-1 border-t md:border-t-0 md:border-l border-outline-variant pt-3 md:pt-0 md:pl-5">
          <span className="font-label text-label-sm text-on-surface-variant">Reproducibility</span>
          <span className="font-mono text-mono-md text-on-surface tabular-nums">
            Seed: {experiment.seed} · {formatNumber(experiment.simulation_duration)} s
          </span>
          <span className="font-mono text-mono-sm text-outline">
            {experiment.intersection_id} · {formatScenarioLabel(experiment.scenario)} ·{' '}
            {experiment.created_date}
          </span>
        </div>
      </section>

      {/* Performance Metrics Strip */}
      <section aria-label="Performance Metrics" className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <article className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col gap-1">
          <span className="font-label text-label-sm text-on-surface-variant">
            Avg. Waiting Time
          </span>
          <span className="font-headline text-headline-md text-on-surface tabular-nums">
            {experiment.metrics ? `${experiment.metrics.avgWaitingTimeSec.toFixed(1)} s` : '—'}
          </span>
          <span className="font-body text-body-sm text-outline">
            {experiment.metrics ? 'Illustrative result' : 'Not available'}
          </span>
        </article>

        <article className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col gap-1">
          <span className="font-label text-label-sm text-on-surface-variant">
            Avg. Queue Length
          </span>
          <span className="font-headline text-headline-md text-on-surface tabular-nums">
            {experiment.metrics ? `${experiment.metrics.avgQueueVeh.toFixed(1)} veh` : '—'}
          </span>
          <span className="font-body text-body-sm text-outline">
            {experiment.metrics ? 'Illustrative result' : 'Not available'}
          </span>
        </article>

        <article className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col gap-1">
          <span className="font-label text-label-sm text-on-surface-variant">
            Vehicle Throughput
          </span>
          <span className="font-headline text-headline-md text-on-surface tabular-nums">
            {experiment.metrics ? `${formatNumber(experiment.metrics.throughputVph)} v/h` : '—'}
          </span>
          <span className="font-body text-body-sm text-outline">
            {experiment.metrics ? 'Illustrative result' : 'Not available'}
          </span>
        </article>

        <article className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col gap-1">
          <span className="font-label text-label-sm text-on-surface-variant">Flow Efficiency</span>
          <span className="font-headline text-headline-md text-success tabular-nums">
            {experiment.metrics ? `${experiment.metrics.flowEfficiencyPct.toFixed(1)}%` : '—'}
          </span>
          <span className="font-body text-body-sm text-outline">
            {experiment.metrics ? 'Illustrative result' : 'Not available'}
          </span>
        </article>
      </section>

      {/* Simulation Results Chart + Configuration Parameters */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 flex flex-col">
          <PerformanceChart
            title="Simulation Results — Delay & Queue"
            subtitle={`${formatNumber(experiment.simulation_duration)} s SUMO run · ${experiment.sumo_cfg}`}
            illustrative
            illustrativeLabel="Sample telemetry"
            data={experiment.telemetry || []}
            xKey="label"
            heightClass="h-48"
            emptyTitle="No simulation telemetry recorded"
            emptyDescription="Telemetry plots populate once an experiment reaches the running or completed state."
            ariaLabel={`${experiment.id} simulation delay and queue telemetry chart`}
            valueFormatter={(val, key) =>
              key === 'avgWaitSec' ? `${Number(val).toFixed(1)} s` : `${Number(val).toFixed(1)} veh`
            }
            series={[
              {
                dataKey: 'avgWaitSec',
                name: 'Avg. Waiting Time (s)',
                color: '#2563EB',
                strokeWidth: 2.5,
              },
              {
                dataKey: 'avgQueueVeh',
                name: 'Avg. Queue Length (veh)',
                color: '#34D399',
                strokeWidth: 2,
              },
            ]}
            className="flex-1"
          />
        </div>

        <article
          aria-label="Configuration Parameters"
          className="lg:col-span-5 bg-surface-container border border-outline-variant rounded-md p-5 flex flex-col gap-4"
        >
          <header className="border-b border-outline-variant pb-3">
            <h2 className="font-headline text-headline-sm text-on-surface">
              Configuration Parameters
            </h2>
          </header>
          <pre className="flex-1 p-3.5 rounded bg-surface-container-lowest border border-outline-variant font-mono text-mono-sm text-on-surface overflow-x-auto leading-relaxed">
            {formattedConfigJson}
          </pre>
        </article>
      </section>

      {/* Execution Timeline + Execution Logs */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <article
          aria-label="Execution Timeline"
          className="lg:col-span-5 bg-surface-container border border-outline-variant rounded-md p-5 flex flex-col gap-4"
        >
          <header className="border-b border-outline-variant pb-3">
            <h2 className="font-headline text-headline-sm text-on-surface">Execution Timeline</h2>
          </header>
          <ol className="flex flex-col gap-3 font-body text-body-sm">
            {(experiment.timeline || []).map((item) => {
              const toneClass =
                item.tone === 'success'
                  ? 'text-success font-medium'
                  : item.tone === 'error'
                    ? 'text-error font-medium'
                    : item.tone === 'primary'
                      ? 'text-primary font-medium'
                      : item.tone === 'warning'
                        ? 'text-warning font-medium'
                        : 'text-on-surface';
              return (
                <li key={item.step} className="flex items-center justify-between gap-2">
                  <span className={toneClass}>{item.step}</span>
                  <span className="font-mono text-mono-sm text-outline tabular-nums">
                    {item.time}
                  </span>
                </li>
              );
            })}
          </ol>
        </article>

        <article
          aria-label="Execution Logs"
          className="lg:col-span-7 bg-surface-container border border-outline-variant rounded-md overflow-hidden flex flex-col"
        >
          <header className="px-5 py-3.5 border-b border-outline-variant bg-surface-container-low">
            <h2 className="font-headline text-headline-sm text-on-surface">Execution Logs</h2>
          </header>
          <div
            role="log"
            aria-label="Experiment execution log entries"
            className="flex-1 p-4 bg-surface-container-lowest font-mono text-mono-sm text-on-surface-variant flex flex-col gap-1.5 overflow-y-auto max-h-56"
          >
            {(experiment.logs || []).map((entry, idx) => (
              <div key={`${entry.timestamp}-${idx}`}>
                <span className="text-outline">[{entry.timestamp}]</span>{' '}
                <span className={LOG_LEVEL_CLASS[entry.level] || 'text-primary'}>
                  {entry.level}
                </span>{' '}
                <span>{entry.message}</span>
              </div>
            ))}
          </div>
        </article>
      </section>
    </div>
  );
}

export default function Experiments() {
  const navigate = useNavigate();
  const { experiments, createExperiment, updateExperiment, deleteExperiment } = useExperiments();

  const [searchQuery, setSearchQuery] = useState('');
  const [controllerFilter, setControllerFilter] = useState('all');
  const [scenarioFilter, setScenarioFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateRange, setDateRange] = useState('all');
  const [sortBy, setSortBy] = useState('date_desc');
  const [currentPage, setCurrentPage] = useState(1);

  const [selectedId, setSelectedId] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingExperiment, setEditingExperiment] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [feedbackBanner, setFeedbackBanner] = useState('');

  const selectedExperiment = useMemo(
    () => experiments.find((item) => item.id === selectedId) || null,
    [experiments, selectedId]
  );

  // Summary metrics
  const summary = useMemo(() => {
    return experiments.reduce(
      (acc, item) => {
        acc.total += 1;
        if (item.status === 'RUNNING') acc.running += 1;
        if (item.status === 'COMPLETED') acc.completed += 1;
        if (item.status === 'FAILED') acc.failed += 1;
        return acc;
      },
      { total: 0, running: 0, completed: 0, failed: 0 }
    );
  }, [experiments]);

  // Filtering + Sorting
  const filteredExperiments = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const filtered = experiments.filter((item) => {
      if (query) {
        const matchId = item.id.toLowerCase().includes(query);
        const matchName = item.name.toLowerCase().includes(query);
        if (!matchId && !matchName) return false;
      }
      if (controllerFilter !== 'all' && item.controller_type !== controllerFilter) return false;
      if (scenarioFilter !== 'all' && item.scenario !== scenarioFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (dateRange !== 'all') {
        const diffDays = daysBetween(item.created_date, EXPERIMENTS_REFERENCE_DATE);
        if (dateRange === '24h' && diffDays > 1) return false;
        if (dateRange === '7d' && diffDays > 7) return false;
        if (dateRange === '30d' && diffDays > 30) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'date_asc') {
        return a.created_date.localeCompare(b.created_date) || a.id.localeCompare(b.id);
      }
      if (sortBy === 'id_asc') {
        return a.id.localeCompare(b.id);
      }
      if (sortBy === 'name_asc') {
        return a.name.localeCompare(b.name);
      }
      if (sortBy === 'status_asc') {
        return a.status.localeCompare(b.status);
      }
      // default date_desc
      return b.created_date.localeCompare(a.created_date) || b.id.localeCompare(a.id);
    });
  }, [
    controllerFilter,
    dateRange,
    experiments,
    scenarioFilter,
    searchQuery,
    sortBy,
    statusFilter,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredExperiments.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedExperiments = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredExperiments.slice(start, start + PAGE_SIZE);
  }, [filteredExperiments, safePage]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    controllerFilter !== 'all' ||
    scenarioFilter !== 'all' ||
    statusFilter !== 'all' ||
    dateRange !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setControllerFilter('all');
    setScenarioFilter('all');
    setStatusFilter('all');
    setDateRange('all');
    setCurrentPage(1);
  };

  const openCreateModal = () => {
    setEditingExperiment(null);
    setModalOpen(true);
  };

  const openEditModal = (exp) => {
    if (!isEditableExperiment(exp)) return;
    setEditingExperiment(exp);
    setModalOpen(true);
  };

  const handleSaveExperiment = (payload) => {
    if (editingExperiment) {
      const updated = updateExperiment(editingExperiment.id, payload);
      setFeedbackBanner(
        updated
          ? `Updated ${updated.id} (${updated.name}) in the active frontend session.`
          : 'Completed or running experiments cannot be modified (SRS NFR-05).'
      );
    } else {
      const created = createExperiment(payload);
      setCurrentPage(1);
      setFeedbackBanner(
        `Created experiment ${created.id} (${created.name}) in local demo state.`
      );
    }
    setModalOpen(false);
    setEditingExperiment(null);
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    const removedId = deleteTarget.id;
    deleteExperiment(removedId);
    if (selectedId === removedId) {
      setSelectedId(null);
    }
    setDeleteTarget(null);
    setFeedbackBanner(`Deleted experiment ${removedId} from the active demo session.`);
  };

  // If viewing Experiment Details (Section 6)
  if (selectedExperiment) {
    return (
      <>
        <ExperimentDetailsView
          experiment={selectedExperiment}
          onBack={() => setSelectedId(null)}
          onEdit={openEditModal}
          onDelete={(exp) => setDeleteTarget(exp)}
          onCompare={() => navigate('/comparison')}
        />
        <ExperimentFormModal
          open={modalOpen}
          editingExperiment={editingExperiment}
          onClose={() => {
            setModalOpen(false);
            setEditingExperiment(null);
          }}
          onSubmit={handleSaveExperiment}
        />
        <ConfirmDialog
          open={Boolean(deleteTarget)}
          title="Delete experiment?"
          description={
            deleteTarget
              ? `Remove ${deleteTarget.id} (${deleteTarget.name}) from this frontend demo session?`
              : ''
          }
          confirmLabel="Delete Experiment"
          variant="danger"
          onConfirm={handleConfirmDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      </>
    );
  }

  const startIdx = filteredExperiments.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const endIdx = Math.min(filteredExperiments.length, safePage * PAGE_SIZE);

  return (
    <div className="flex flex-col gap-6">
      {/* SECTION 1: PAGE HEADER */}
      <PageHeader
        title="Experiments"
        description="Create, monitor, and evaluate traffic signal optimization experiments with reproducible seeds, scenarios, and controller provenance (FR-11, FR-15, NFR-05, NFR-06)."
        badge={<IllustrativeBadge label="Illustrative registry" />}
        actions={
          <PrimaryButton icon="add" onClick={openCreateModal}>
            Create Experiment
          </PrimaryButton>
        }
      />

      {/* Session Action Feedback Banner */}
      {feedbackBanner ? (
        <div
          role="status"
          className="bg-surface-container border border-primary/40 rounded-md px-4 py-3 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 text-body-sm text-on-surface">
            <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
              check_circle
            </span>
            <span>{feedbackBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackBanner('')}
            aria-label="Dismiss feedback"
            className="text-on-surface-variant hover:text-on-surface"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>
      ) : null}

      {/* SECTION 2: SUMMARY CARDS */}
      <section
        aria-label="Experiment Summary Metrics"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch"
      >
        <article className="h-full bg-surface-container border border-outline-variant rounded-md p-5 flex flex-col justify-between gap-3">
          <header className="flex items-start justify-between gap-2">
            <h3 className="font-label text-label-md text-on-surface-variant">Total Experiments</h3>
            <span className="inline-flex items-center justify-center w-8 h-8 rounded bg-surface-container-high text-primary border border-outline-variant">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                science
              </span>
            </span>
          </header>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-headline text-headline-lg text-on-surface tabular-nums">
              {summary.total}
            </span>
            <span className="font-body text-body-sm text-outline">Session registry</span>
          </div>
        </article>

        <article className="h-full bg-surface-container border border-outline-variant rounded-md p-5 flex flex-col justify-between gap-3">
          <header className="flex items-start justify-between gap-2">
            <h3 className="font-label text-label-md text-on-surface-variant">
              Running Experiments
            </h3>
            <span className="inline-flex items-center justify-center w-8 h-8 rounded bg-surface-container-high text-primary border border-outline-variant">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                play_circle
              </span>
            </span>
          </header>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-headline text-headline-lg text-on-surface tabular-nums">
              {summary.running}
            </span>
            <StatusBadge tone="primary" label="In progress" />
          </div>
        </article>

        <article className="h-full bg-surface-container border border-outline-variant rounded-md p-5 flex flex-col justify-between gap-3">
          <header className="flex items-start justify-between gap-2">
            <h3 className="font-label text-label-md text-on-surface-variant">
              Completed Experiments
            </h3>
            <span className="inline-flex items-center justify-center w-8 h-8 rounded bg-surface-container-high text-success border border-outline-variant">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                check_circle
              </span>
            </span>
          </header>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-headline text-headline-lg text-on-surface tabular-nums">
              {summary.completed}
            </span>
            <StatusBadge tone="success" label="Comparable" />
          </div>
        </article>

        <article className="h-full bg-surface-container border border-outline-variant rounded-md p-5 flex flex-col justify-between gap-3">
          <header className="flex items-start justify-between gap-2">
            <h3 className="font-label text-label-md text-on-surface-variant">Failed Experiments</h3>
            <span className="inline-flex items-center justify-center w-8 h-8 rounded bg-surface-container-high text-error border border-outline-variant">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                error
              </span>
            </span>
          </header>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-headline text-headline-lg text-on-surface tabular-nums">
              {summary.failed}
            </span>
            <StatusBadge tone="error" label="Check logs" />
          </div>
        </article>
      </section>

      {/* SECTION 3 & 4: SEARCH, FILTERS, SORTING, PAGINATION & EXPERIMENT TABLE */}
      <section
        aria-label="Experiment Registry"
        className="bg-surface-container border border-outline-variant rounded-md overflow-hidden"
      >
        {/* Filter & Sort Toolbar */}
        <div className="p-4 border-b border-outline-variant bg-surface-container-low flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="w-full sm:w-56">
              <SearchInput
                id="exp-search"
                value={searchQuery}
                onChange={(eventOrValue) => {
                  const nextVal =
                    typeof eventOrValue === 'string'
                      ? eventOrValue
                      : eventOrValue?.target?.value ?? '';
                  setSearchQuery(nextVal);
                  setCurrentPage(1);
                }}
                placeholder="Search ID or name…"
                ariaLabel="Search experiments by ID or name"
              />
            </div>

            <select
              aria-label="Filter by controller type"
              value={controllerFilter}
              onChange={(e) => {
                setControllerFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="px-3 py-2 rounded bg-surface-container border border-outline-variant text-body-sm text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            >
              <option value="all">All controllers</option>
              {EXPERIMENT_CONTROLLER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by traffic scenario"
              value={scenarioFilter}
              onChange={(e) => {
                setScenarioFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="px-3 py-2 rounded bg-surface-container border border-outline-variant text-body-sm text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            >
              <option value="all">All scenarios</option>
              {EXPERIMENT_SCENARIO_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="px-3 py-2 rounded bg-surface-container border border-outline-variant text-body-sm text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            >
              <option value="all">All statuses</option>
              {EXPERIMENT_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by date range"
              value={dateRange}
              onChange={(e) => {
                setDateRange(e.target.value);
                setCurrentPage(1);
              }}
              className="px-3 py-2 rounded bg-surface-container border border-outline-variant text-body-sm text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            >
              <option value="all">All dates</option>
              <option value="30d">Last 30 days</option>
              <option value="7d">Last 7 days</option>
              <option value="24h">Last 24 hours</option>
            </select>

            <select
              aria-label="Sort experiments"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="px-3 py-2 rounded bg-surface-container border border-outline-variant text-body-sm text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            >
              <option value="date_desc">Sort: Newest First</option>
              <option value="date_asc">Sort: Oldest First</option>
              <option value="id_asc">Sort: ID (Ascending)</option>
              <option value="name_asc">Sort: Name (A–Z)</option>
              <option value="status_asc">Sort: Status</option>
            </select>

            {hasActiveFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                className="px-2.5 py-2 rounded font-label text-label-sm text-primary hover:bg-surface-container-high transition-colors duration-state-change"
              >
                Reset filters
              </button>
            ) : null}
          </div>

          <div className="flex items-center justify-between gap-2 text-body-sm text-on-surface-variant">
            <span className="tabular-nums">
              Showing {startIdx}–{endIdx} of {filteredExperiments.length} experiments
            </span>
            <span className="font-label text-label-sm text-outline">
              Completed &amp; running records are provenance-locked (NFR-05)
            </span>
          </div>
        </div>

        {/* Table or EmptyState */}
        {paginatedExperiments.length === 0 ? (
          <EmptyState
            icon="science"
            title="No matching experiments"
            description="Adjust your search query or filters, or create a new traffic optimization experiment."
            action={
              hasActiveFilters ? (
                <SecondaryButton onClick={resetFilters}>Reset Filters</SecondaryButton>
              ) : (
                <PrimaryButton icon="add" onClick={openCreateModal}>
                  Create Experiment
                </PrimaryButton>
              )
            }
            className="border-0 rounded-none"
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th
                    scope="col"
                    className="px-4 py-3 font-label text-label-md text-on-surface-variant whitespace-nowrap"
                  >
                    Experiment ID
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 font-label text-label-md text-on-surface-variant whitespace-nowrap"
                  >
                    Experiment Name
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 font-label text-label-md text-on-surface-variant whitespace-nowrap"
                  >
                    Controller Type
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 font-label text-label-md text-on-surface-variant whitespace-nowrap"
                  >
                    Traffic Scenario
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 font-label text-label-md text-on-surface-variant whitespace-nowrap"
                  >
                    Intersection
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 font-label text-label-md text-on-surface-variant whitespace-nowrap"
                  >
                    Execution Status
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 font-label text-label-md text-on-surface-variant whitespace-nowrap"
                  >
                    Created Date
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 font-label text-label-md text-on-surface-variant text-right whitespace-nowrap"
                  >
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {paginatedExperiments.map((exp) => {
                  const statusMeta = STATUS_BADGE_MAP[exp.status] || {
                    label: exp.status,
                    tone: 'neutral',
                  };
                  const editable = isEditableExperiment(exp);

                  return (
                    <tr
                      key={exp.id}
                      className="hover:bg-surface-container-high transition-colors duration-state-change"
                    >
                      <td className="px-4 py-3.5 font-mono text-mono-sm text-primary tabular-nums whitespace-nowrap">
                        {exp.id}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-col">
                          <span className="font-body text-body-md text-on-surface">{exp.name}</span>
                          <span className="font-mono text-mono-sm text-outline">
                            Seed {exp.seed} · {formatNumber(exp.simulation_duration)} s
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-body text-body-sm text-on-surface-variant whitespace-nowrap">
                        {formatControllerLabel(exp.controller_type)}
                      </td>
                      <td className="px-4 py-3.5 font-body text-body-sm text-on-surface-variant whitespace-nowrap">
                        {formatScenarioLabel(exp.scenario)}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-mono-sm text-on-surface whitespace-nowrap">
                        {exp.intersection_id}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <StatusBadge tone={statusMeta.tone} label={statusMeta.label} />
                      </td>
                      <td className="px-4 py-3.5 font-mono text-mono-sm text-on-surface-variant tabular-nums whitespace-nowrap">
                        {exp.created_date}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedId(exp.id)}
                            aria-label={`View details for ${exp.id}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-surface-container-high text-on-surface border border-outline-variant hover:border-primary font-label text-label-sm transition-colors duration-state-change"
                          >
                            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                              visibility
                            </span>
                            <span>View Details</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(exp)}
                            disabled={!editable}
                            title={
                              editable
                                ? `Edit ${exp.id}`
                                : 'Completed and running experiments are locked for provenance (NFR-05)'
                            }
                            aria-label={`Edit ${exp.id}`}
                            className="inline-flex items-center justify-center w-8 h-8 rounded bg-surface-container-high text-on-surface-variant border border-outline-variant hover:text-on-surface hover:border-primary disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-state-change"
                          >
                            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                              edit
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(exp)}
                            aria-label={`Delete ${exp.id}`}
                            className="inline-flex items-center justify-center w-8 h-8 rounded bg-surface-container-high text-on-surface-variant border border-outline-variant hover:text-error hover:border-error/60 transition-colors duration-state-change"
                          >
                            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                              delete
                            </span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        <footer className="px-4 py-3 border-t border-outline-variant bg-surface-container-low flex flex-wrap items-center justify-between gap-3">
          <span className="font-label text-label-sm text-on-surface-variant tabular-nums">
            Page {safePage} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <SecondaryButton
              size="sm"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </SecondaryButton>
            <SecondaryButton
              size="sm"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </SecondaryButton>
          </div>
        </footer>
      </section>

      {/* SECTION 5: CREATE / EDIT MODAL */}
      <ExperimentFormModal
        open={modalOpen}
        editingExperiment={editingExperiment}
        onClose={() => {
          setModalOpen(false);
          setEditingExperiment(null);
        }}
        onSubmit={handleSaveExperiment}
      />

      {/* DELETE CONFIRMATION DIALOG */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete experiment?"
        description={
          deleteTarget
            ? `Are you sure you want to remove ${deleteTarget.id} (${deleteTarget.name}) from this frontend demo session?`
            : ''
        }
        confirmLabel="Delete Experiment"
        variant="danger"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
