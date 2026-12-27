import { useCallback, useEffect, useMemo, useState } from 'react';
import { PrimaryButton, SecondaryButton } from '../components/common/Button';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { DataTable } from '../components/common/DataTable';
import { ErrorMessage } from '../components/common/ErrorMessage';
import { FormField, getInputClasses } from '../components/common/FormField';
import { PageHeader } from '../components/common/PageHeader';
import { SearchInput } from '../components/common/SearchInput';
import { IllustrativeBadge, StatusBadge } from '../components/common/StatusBadge';
import { MetricCard } from '../components/dashboard/MetricCard';
import { IntersectionView } from '../components/simulation/IntersectionView';
import { TrafficLight } from '../components/simulation/TrafficLight';
import { useAuth } from '../hooks/useAuth';
import { simulationApi } from '../services/simulationApi';
import { formatControllerLabel } from '../utils/formatters';
import {
  DEFAULT_FOUR_WAY_APPROACHES,
  DEFAULT_FOUR_WAY_PHASES,
  INITIAL_INTERSECTIONS,
  OPERATIONAL_STATUS_OPTIONS,
  SIGNAL_CONFIG_OPTIONS,
  TRAFFIC_DENSITY_OPTIONS,
} from '../utils/intersectionsFixtures';

const PAGE_SIZE = 3;

const EMPTY_FORM = {
  name: '',
  description: '',
  networkConfigPath: '',
  approachesCount: '4',
  controllerType: 'fixed_time',
  status: 'Active',
  density: 'Moderate',
};

function validateIntersectionForm(values) {
  const errors = {};
  const trimmedName = String(values.name || '').trim();
  const trimmedPath = String(values.networkConfigPath || '').trim();

  if (!trimmedName) {
    errors.name = 'Intersection name is required.';
  } else if (trimmedName.length < 3) {
    errors.name = 'Intersection name must be at least 3 characters.';
  }

  if (!trimmedPath) {
    errors.networkConfigPath = 'SUMO network configuration file or path is required.';
  } else if (!/\.(sumocfg|net\.xml)$/i.test(trimmedPath)) {
    errors.networkConfigPath = 'Provide a valid .sumocfg or .net.xml configuration path.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

function IntersectionFormModal({ open, editingItem, onClose, onSave }) {
  const [formValues, setFormValues] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!open) return;
    if (editingItem) {
      setFormValues({
        name: editingItem.name || '',
        description: editingItem.description || '',
        networkConfigPath: editingItem.networkConfigPath || editingItem.netFile || '',
        approachesCount: String(editingItem.approachesCount || 4),
        controllerType: editingItem.controllerType || 'fixed_time',
        status: editingItem.status || 'Active',
        density: editingItem.density || 'Moderate',
      });
    } else {
      setFormValues(EMPTY_FORM);
    }
    setErrors({});
  }, [open, editingItem]);

  useEffect(() => {
    if (!open) return undefined;
    const handleKey = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleFieldChange = (field, value) => {
    setFormValues((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const result = validateIntersectionForm(formValues);
    setErrors(result.errors);
    if (!result.valid) return;

    onSave({
      ...formValues,
      name: formValues.name.trim(),
      description: formValues.description.trim(),
      networkConfigPath: formValues.networkConfigPath.trim(),
      approachesCount: Number(formValues.approachesCount) || 4,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-surface/80"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="intersection-modal-title"
        className="w-full max-w-lg rounded-lg bg-surface-container-high text-on-surface border border-outline-variant overflow-hidden shadow-surface-modal"
      >
        <header className="px-6 py-4 border-b border-outline-variant flex items-start justify-between gap-4">
          <div className="flex flex-col gap-0.5">
            <h2 id="intersection-modal-title" className="font-headline text-headline-sm text-on-surface">
              {editingItem ? 'Edit intersection' : 'Add intersection'}
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Register a SUMO network configuration and initial signal phase controller (frontend
              preview state).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="inline-flex items-center justify-center w-8 h-8 rounded text-on-surface-variant hover:text-on-surface hover:bg-surface-container-highest"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </header>

        <form onSubmit={handleSubmit} className="px-6 py-5 flex flex-col gap-4" noValidate>
          <FormField id="modal-int-name" label="Intersection Name" required error={errors.name}>
            <input
              id="modal-int-name"
              type="text"
              required
              value={formValues.name}
              onChange={(e) => handleFieldChange('name', e.target.value)}
              placeholder="e.g., Four-Way SUMO Network"
              aria-invalid={errors.name ? 'true' : 'false'}
              className={getInputClasses({ hasError: Boolean(errors.name) })}
            />
          </FormField>

          <FormField id="modal-int-desc" label="Description">
            <textarea
              id="modal-int-desc"
              rows={2}
              value={formValues.description}
              onChange={(e) => handleFieldChange('description', e.target.value)}
              placeholder="Four-way signalized junction with North, South, East, and West approaches…"
              className={getInputClasses({})}
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField
              id="modal-int-net"
              label="SUMO Network Configuration"
              required
              error={errors.networkConfigPath}
            >
              <input
                id="modal-int-net"
                type="text"
                required
                value={formValues.networkConfigPath}
                onChange={(e) => handleFieldChange('networkConfigPath', e.target.value)}
                placeholder="intersection.sumocfg"
                aria-invalid={errors.networkConfigPath ? 'true' : 'false'}
                className={getInputClasses({
                  hasError: Boolean(errors.networkConfigPath),
                  mono: true,
                })}
              />
            </FormField>

            <FormField id="modal-int-approaches" label="Number of Approaches">
              <select
                id="modal-int-approaches"
                value={formValues.approachesCount}
                onChange={(e) => handleFieldChange('approachesCount', e.target.value)}
                className={getInputClasses({})}
              >
                <option value="4">4 Approaches (N/S/E/W)</option>
              </select>
            </FormField>
          </div>

          <FormField id="modal-int-signal" label="Signal Configuration">
            <select
              id="modal-int-signal"
              value={formValues.controllerType}
              onChange={(e) => handleFieldChange('controllerType', e.target.value)}
              className={getInputClasses({})}
            >
              {SIGNAL_CONFIG_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField id="modal-int-status" label="Operational Status">
              <select
                id="modal-int-status"
                value={formValues.status}
                onChange={(e) => handleFieldChange('status', e.target.value)}
                className={getInputClasses({})}
              >
                {OPERATIONAL_STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField id="modal-int-density" label="Traffic Density">
              <select
                id="modal-int-density"
                value={formValues.density}
                onChange={(e) => handleFieldChange('density', e.target.value)}
                className={getInputClasses({})}
              >
                {TRAFFIC_DENSITY_OPTIONS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <footer className="pt-4 mt-2 border-t border-outline-variant flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-2 rounded text-on-surface-variant hover:text-on-surface hover:bg-surface-container-highest font-label text-label-lg transition-colors duration-state-change"
            >
              Cancel
            </button>
            <PrimaryButton type="submit">Save intersection</PrimaryButton>
          </footer>
        </form>
      </div>
    </div>
  );
}

function IntersectionDetailsView({ intersection, onBack, onEdit }) {
  const [previewPhase, setPreviewPhase] = useState('ns');

  const totalCycleSeconds = useMemo(() => {
    return (intersection.phases || []).reduce(
      (sum, p) => sum + p.greenSeconds + p.yellowSeconds + (p.clearanceSeconds || 0),
      0
    );
  }, [intersection.phases]);

  const totalLanes = useMemo(() => {
    return (intersection.approaches || []).reduce((sum, a) => sum + a.lanes, 0);
  }, [intersection.approaches]);

  const nsLightState = previewPhase === 'ns' ? 'green' : 'red';
  const ewLightState = previewPhase === 'ew' ? 'green' : 'red';

  return (
    <div className="flex flex-col gap-6">
      {/* Contextual Top Detail Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <SecondaryButton size="sm" icon="arrow_back" onClick={onBack}>
            Back to Intersections
          </SecondaryButton>
          <div className="flex items-center gap-1.5 text-label-sm text-on-surface-variant">
            <span>Intersections</span>
            <span className="text-outline" aria-hidden="true">
              /
            </span>
            <span className="font-mono text-primary">{intersection.id}</span>
          </div>
        </div>

        <PrimaryButton size="sm" icon="tune" onClick={() => onEdit(intersection)}>
          Edit configuration
        </PrimaryButton>
      </div>

      {/* Intersection Overview Header Card */}
      <section
        aria-label="Intersection Information"
        className="bg-surface-container border border-outline-variant rounded-md p-5 grid grid-cols-1 md:grid-cols-4 gap-5"
      >
        <div className="md:col-span-2 flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-mono-md text-primary">{intersection.id}</span>
            <h2 className="font-headline text-headline-md text-on-surface">{intersection.name}</h2>
            <StatusBadge status={intersection.status} label={intersection.status} showDot />
            {intersection.isProjectSumo ? (
              <StatusBadge tone="primary" label="Project SUMO" />
            ) : (
              <IllustrativeBadge label="Illustrative" />
            )}
          </div>
          <p className="font-body text-body-sm text-on-surface-variant">
            {intersection.description || 'Four-way signalized intersection configuration.'}
          </p>
        </div>

        <div className="flex flex-col gap-1 border-t md:border-t-0 md:border-l border-outline-variant pt-3 md:pt-0 md:pl-5">
          <span className="font-label text-label-sm text-on-surface-variant">
            Active Controller
          </span>
          <span className="font-title text-title-md text-on-surface">
            {formatControllerLabel(intersection.controllerType)}
          </span>
          <span className="font-mono text-mono-sm text-outline tabular-nums">
            Cycle: {totalCycleSeconds} s · TLS ID: {intersection.tlsId}
          </span>
        </div>

        <div className="flex flex-col gap-1 border-t md:border-t-0 md:border-l border-outline-variant pt-3 md:pt-0 md:pl-5">
          <span className="font-label text-label-sm text-on-surface-variant">
            SUMO Network File
          </span>
          <span className="font-mono text-mono-md text-on-surface truncate">
            {intersection.netFile}
          </span>
          <span className="font-body text-body-sm text-outline tabular-nums">
            {intersection.approachesCount} Approaches · {totalLanes} Lanes
          </span>
        </div>
      </section>

      {/* Four-Way Schematic & Traffic Signal Representation */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <article className="lg:col-span-7 bg-surface-container border border-outline-variant rounded-md p-5 flex flex-col gap-4">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant pb-3">
            <div className="flex flex-col gap-0.5">
              <h3 className="font-headline text-headline-sm text-on-surface">
                Four-Way Intersection Schematic
              </h3>
              <p className="font-body text-body-sm text-on-surface-variant">
                North, South, East &amp; West approaches with signal phase visualization
              </p>
            </div>

            <div
              className="inline-flex rounded bg-surface-container-low border border-outline-variant p-0.5"
              role="group"
              aria-label="Inspect signal phase"
            >
              <button
                type="button"
                aria-pressed={previewPhase === 'ns'}
                onClick={() => setPreviewPhase('ns')}
                className={`px-2.5 py-1 rounded-sm font-label text-label-sm transition-colors duration-state-change ${
                  previewPhase === 'ns'
                    ? 'bg-primary-container text-on-primary-container'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                N/S Green
              </button>
              <button
                type="button"
                aria-pressed={previewPhase === 'ew'}
                onClick={() => setPreviewPhase('ew')}
                className={`px-2.5 py-1 rounded-sm font-label text-label-sm transition-colors duration-state-change ${
                  previewPhase === 'ew'
                    ? 'bg-primary-container text-on-primary-container'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                E/W Green
              </button>
            </div>
          </header>

          <IntersectionView activePhase={previewPhase} />

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-outline-variant">
            <TrafficLight state={nsLightState} label="North / South" />
            <TrafficLight state={ewLightState} label="East / West" />
          </div>
        </article>

        <div className="lg:col-span-5 flex flex-col gap-6">
          <article className="bg-surface-container border border-outline-variant rounded-md p-5 flex flex-col gap-4">
            <header className="border-b border-outline-variant pb-3">
              <h3 className="font-headline text-headline-sm text-on-surface">
                Signal Phase Representation
              </h3>
              <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
                4-Phase plan ({totalCycleSeconds} s cycle including clearance intervals)
              </p>
            </header>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="border-b border-outline-variant">
                  <tr>
                    <th className="py-2 font-label text-label-sm text-on-surface-variant">Phase</th>
                    <th className="py-2 font-label text-label-sm text-on-surface-variant">
                      Movements
                    </th>
                    <th className="py-2 font-label text-label-sm text-on-surface-variant text-right">
                      Green / Yellow
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant font-mono text-mono-sm">
                  {(intersection.phases || []).map((phase) => (
                    <tr key={phase.id}>
                      <td className="py-2.5 text-primary">{phase.id}</td>
                      <td className="py-2.5 font-body text-body-sm text-on-surface">
                        {phase.movements}
                      </td>
                      <td className="py-2.5 text-right text-on-surface tabular-nums">
                        {phase.greenSeconds} s / {phase.yellowSeconds} s
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>

          <article className="bg-surface-container border border-outline-variant rounded-md p-5 flex flex-col gap-3">
            <header className="border-b border-outline-variant pb-3">
              <h3 className="font-headline text-headline-sm text-on-surface">
                Connected SUMO Network
              </h3>
            </header>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-body-sm">
              <div className="flex flex-col sm:col-span-2">
                <dt className="text-on-surface-variant">Configuration Reference</dt>
                <dd className="font-mono text-mono-sm text-on-surface break-all">
                  {intersection.networkConfigPath}
                </dd>
              </div>
              <div className="flex flex-col">
                <dt className="text-on-surface-variant">Junction Type</dt>
                <dd className="font-mono text-mono-sm text-on-surface">
                  traffic_light ({intersection.tlsId})
                </dd>
              </div>
              <div className="flex flex-col">
                <dt className="text-on-surface-variant">Speed Limit</dt>
                <dd className="font-mono text-mono-sm text-on-surface tabular-nums">
                  {intersection.speedLimit}
                </dd>
              </div>
            </dl>
          </article>
        </div>
      </section>

      {/* Approach & Lane Configuration Table */}
      <section aria-label="Approach and Lane Details">
        <DataTable
          title="Approach & Lane Configuration"
          columns={[
            { key: 'direction', label: 'Approach', cellClassName: 'font-label font-medium' },
            { key: 'edgeId', label: 'Incoming Edge ID', mono: true, cellClassName: 'text-primary' },
            { key: 'lanes', label: 'Lanes', mono: true },
            {
              key: 'allocation',
              label: 'Lane Allocation',
              cellClassName: 'text-on-surface-variant text-body-sm',
            },
            {
              key: 'lengthMeters',
              label: 'Approach Length',
              mono: true,
              render: (row) => `${row.lengthMeters} m`,
            },
          ]}
          data={intersection.approaches || []}
          rowKey="edgeId"
        />
      </section>
    </div>
  );
}

function mapApiIntersection(row) {
  return {
    dbId: row.id,
    id: row.code,
    name: row.name,
    description: row.description || '',
    networkConfigPath: row.network_config_path,
    netFile: row.net_file,
    tlsId: row.tls_id || 'C',
    approachesCount: row.approaches_count || 4,
    density: row.density || 'Moderate',
    controllerType: row.controller_type || 'fixed_time',
    status: row.status || 'Active',
    lastUpdated: row.updated_at ? String(row.updated_at).replace('T', ' ').slice(0, 16) : '—',
    isProjectSumo: Boolean(row.is_project_sumo),
    isIllustrative: false,
    speedLimit: row.speed_limit || '13.89 m/s (50 km/h)',
    phases: Array.isArray(row.phase_config) && row.phase_config.length > 0 ? row.phase_config : DEFAULT_FOUR_WAY_PHASES,
    approaches: Array.isArray(row.approaches_config) && row.approaches_config.length > 0 ? row.approaches_config : DEFAULT_FOUR_WAY_APPROACHES,
  };
}

export default function Intersections() {
  const auth = useAuth();
  const isLive = Boolean(auth?.isLiveMode && auth?.isAuthenticated);

  const [intersections, setIntersections] = useState(() => (isLive ? [] : INITIAL_INTERSECTIONS));
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [densityFilter, setDensityFilter] = useState('all');
  const [sortBy, setSortBy] = useState('id');
  const [sortDirection, setSortDirection] = useState('asc');
  const [currentPage, setCurrentPage] = useState(1);
  const [apiLoading, setApiLoading] = useState(false);
  const [apiError, setApiError] = useState('');

  const [selectedId, setSelectedId] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadLiveIntersections = useCallback(async () => {
    if (!isLive) return;
    setApiLoading(true);
    setApiError('');
    try {
      const data = await simulationApi.listIntersections({ limit: 100 });
      setIntersections((data?.items || []).map(mapApiIntersection));
    } catch (err) {
      setApiError(err?.detail || err?.message || 'Unable to load intersections from the backend.');
    } finally {
      setApiLoading(false);
    }
  }, [isLive]);

  useEffect(() => {
    if (isLive) {
      loadLiveIntersections();
    }
  }, [isLive, loadLiveIntersections]);

  const selectedIntersection = useMemo(
    () => intersections.find((item) => item.id === selectedId) || null,
    [intersections, selectedId]
  );

  const summary = useMemo(() => {
    const total = intersections.length;
    const active = intersections.filter((i) => i.status === 'Active').length;
    const congested = intersections.filter((i) => i.status === 'Congested').length;
    const inactive = intersections.filter((i) => i.status === 'Inactive').length;
    const projectSumoCount = intersections.filter((i) => i.isProjectSumo).length;
    const sampleCount = total - projectSumoCount;
    return { total, active, congested, inactive, projectSumoCount, sampleCount };
  }, [intersections]);

  const filteredAndSorted = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    const filtered = intersections.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (densityFilter !== 'all' && item.density !== densityFilter) return false;
      if (!query) return true;
      return (
        item.id.toLowerCase().includes(query) ||
        item.name.toLowerCase().includes(query) ||
        item.netFile.toLowerCase().includes(query)
      );
    });

    const sorted = [...filtered].sort((a, b) => {
      const aVal = String(a[sortBy] || '').toLowerCase();
      const bVal = String(b[sortBy] || '').toLowerCase();
      if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });

    return sorted;
  }, [intersections, searchTerm, statusFilter, densityFilter, sortBy, sortDirection]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredAndSorted.slice(start, start + PAGE_SIZE);
  }, [filteredAndSorted, safePage]);

  const handleSort = (columnKey) => {
    if (sortBy === columnKey) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(columnKey);
      setSortDirection('asc');
    }
    setCurrentPage(1);
  };

  const handleOpenAdd = () => {
    setEditingItem(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (item) => {
    setEditingItem(item);
    setModalOpen(true);
  };

  const handleSaveIntersection = async (payload) => {
    const fileName = payload.networkConfigPath.split(/[\\/]/).pop() || payload.networkConfigPath;

    if (isLive) {
      setApiError('');
      try {
        if (editingItem) {
          const updated = await simulationApi.updateIntersection(editingItem.dbId || editingItem.id, {
            name: payload.name,
            description: payload.description,
            network_config_path: payload.networkConfigPath,
            net_file: fileName,
            controller_type: payload.controllerType,
            status: payload.status,
            density: payload.density,
          });
          setIntersections((prev) =>
            prev.map((item) => (item.id === editingItem.id ? mapApiIntersection(updated) : item))
          );
        } else {
          const code = `INT-${String(Date.now()).slice(-4)}`;
          const created = await simulationApi.createIntersection({
            code,
            name: payload.name,
            description: payload.description,
            network_config_path: payload.networkConfigPath,
            net_file: fileName,
            controller_type: payload.controllerType,
            status: payload.status,
            density: payload.density,
            phase_config: DEFAULT_FOUR_WAY_PHASES,
            approaches_config: DEFAULT_FOUR_WAY_APPROACHES,
          });
          setIntersections((prev) => [mapApiIntersection(created), ...prev]);
        }
        setModalOpen(false);
        setEditingItem(null);
      } catch (err) {
        setApiError(err?.detail || err?.message || 'Unable to save intersection.');
      }
      return;
    }

    const nowLabel = '2026-11-25 12:00';
    if (editingItem) {
      setIntersections((prev) =>
        prev.map((item) =>
          item.id === editingItem.id
            ? {
                ...item,
                name: payload.name,
                description: payload.description,
                networkConfigPath: payload.networkConfigPath,
                netFile: fileName,
                approachesCount: payload.approachesCount,
                controllerType: payload.controllerType,
                status: payload.status,
                density: payload.density,
                lastUpdated: nowLabel,
              }
            : item
        )
      );
    } else {
      const nextNum = intersections.length + 120;
      const newRecord = {
        id: `SMP-${nextNum}`,
        name: payload.name,
        description: payload.description,
        networkConfigPath: payload.networkConfigPath,
        netFile: fileName,
        tlsId: `J${intersections.length}`,
        approachesCount: payload.approachesCount,
        density: payload.density,
        controllerType: payload.controllerType,
        status: payload.status,
        lastUpdated: nowLabel,
        isProjectSumo: false,
        isIllustrative: true,
        speedLimit: '13.89 m/s (50 km/h)',
        phases: DEFAULT_FOUR_WAY_PHASES,
        approaches: DEFAULT_FOUR_WAY_APPROACHES,
      };
      setIntersections((prev) => [...prev, newRecord]);
    }

    setModalOpen(false);
    setEditingItem(null);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    if (isLive) {
      setApiError('');
      try {
        await simulationApi.deleteIntersection(deleteTarget.dbId || deleteTarget.id);
        setIntersections((prev) => prev.filter((item) => item.id !== deleteTarget.id));
        if (selectedId === deleteTarget.id) setSelectedId(null);
      } catch (err) {
        setApiError(err?.detail || err?.message || 'Unable to delete intersection.');
      } finally {
        setDeleteTarget(null);
      }
      return;
    }
    setIntersections((prev) => prev.filter((item) => item.id !== deleteTarget.id));
    if (selectedId === deleteTarget.id) {
      setSelectedId(null);
    }
    setDeleteTarget(null);
  };

  const handleResetFilters = () => {
    setSearchTerm('');
    setStatusFilter('all');
    setDensityFilter('all');
    setCurrentPage(1);
  };

  const columns = [
    {
      key: 'id',
      label: 'ID',
      sortable: true,
      mono: true,
      render: (row) => (
        <span className={row.isProjectSumo ? 'text-primary font-medium' : 'text-on-surface-variant'}>
          {row.id}
        </span>
      ),
    },
    {
      key: 'name',
      label: 'Intersection Name',
      sortable: true,
      render: (row) => (
        <div className="flex flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-body text-body-md text-on-surface font-medium">{row.name}</span>
            {row.isProjectSumo ? (
              <StatusBadge tone="primary" label="Project SUMO" />
            ) : (
              <StatusBadge tone="neutral" label="Illustrative" />
            )}
          </div>
          <span className="font-mono text-mono-sm text-outline">
            {row.netFile} · TLS {row.tlsId}
          </span>
        </div>
      ),
    },
    {
      key: 'approachesCount',
      label: 'Approaches',
      mono: true,
      render: (row) => `${row.approachesCount} (N/S/E/W)`,
    },
    {
      key: 'density',
      label: 'Traffic Density',
      render: (row) => (
        <StatusBadge
          status={row.density}
          label={row.density}
          tone={
            row.density === 'High' ? 'error' : row.density === 'Moderate' ? 'warning' : 'success'
          }
        />
      ),
    },
    {
      key: 'controllerType',
      label: 'Current Controller',
      render: (row) => (
        <span className="font-body text-body-sm text-on-surface-variant">
          {formatControllerLabel(row.controllerType)}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <StatusBadge status={row.status} label={row.status} showDot />,
    },
    {
      key: 'lastUpdated',
      label: 'Last Updated',
      sortable: true,
      mono: true,
      cellClassName: 'text-mono-sm text-on-surface-variant',
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (row) => (
        <div className="flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedId(row.id)}
            aria-label={`View details for ${row.id}`}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-surface-container-high text-on-surface border border-outline-variant hover:border-primary font-label text-label-sm transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              visibility
            </span>
            <span>Details</span>
          </button>
          <button
            type="button"
            onClick={() => handleOpenEdit(row)}
            aria-label={`Edit ${row.id}`}
            title="Edit"
            className="inline-flex items-center justify-center w-8 h-8 rounded text-on-surface-variant hover:text-on-surface hover:bg-surface-container-highest transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              edit
            </span>
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget(row)}
            aria-label={`Delete ${row.id}`}
            title="Delete"
            className="inline-flex items-center justify-center w-8 h-8 rounded text-on-surface-variant hover:text-error hover:bg-error-container/40 transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              delete
            </span>
          </button>
        </div>
      ),
    },
  ];

  const hasActiveFilters =
    Boolean(searchTerm.trim()) || statusFilter !== 'all' || densityFilter !== 'all';

  return (
    <>
      {selectedIntersection ? (
        <IntersectionDetailsView
          intersection={selectedIntersection}
          onBack={() => setSelectedId(null)}
          onEdit={handleOpenEdit}
        />
      ) : (
        <div className="flex flex-col gap-6">
          {/* Page Header */}
          <PageHeader
            title="Intersections"
            description="Manage and monitor configured traffic intersections. Includes the repository SUMO four-way intersection network alongside illustrative sample scenarios."
            actions={
              <PrimaryButton icon="add" onClick={handleOpenAdd}>
                Add intersection
              </PrimaryButton>
            }
          />

          {apiError ? (
            <ErrorMessage
              variant="banner"
              title="Intersection API error"
              message={apiError}
              onRetry={isLive ? loadLiveIntersections : undefined}
            />
          ) : null}

          {/* 4 Summary Cards */}
          <section
            aria-label="Intersection Summary Metrics"
            className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch"
          >
            <MetricCard
              title="Total Intersections"
              subtitle={`${summary.projectSumoCount} Project SUMO + ${summary.sampleCount} Sample`}
              value={String(summary.total)}
              icon="hub"
              iconTone="primary"
            />
            <MetricCard
              title="Active Intersections"
              subtitle="Operational networks"
              value={String(summary.active)}
              icon="check_circle"
              iconTone="success"
              badge={{ label: 'Operational', tone: 'success' }}
            />
            <MetricCard
              title="Congested Intersections"
              subtitle="High queue demand"
              value={String(summary.congested)}
              icon="warning"
              iconTone="error"
              badge={{ label: 'Sample scenario', tone: 'error' }}
            />
            <MetricCard
              title="Inactive Intersections"
              subtitle="Standby configurations"
              value={String(summary.inactive)}
              icon="pause_circle"
              iconTone="neutral"
              badge={{ label: 'Standby', tone: 'neutral' }}
            />
          </section>

          {/* Search, Filters & Table */}
          <section aria-label="Configured Intersections Table">
            <DataTable
              columns={columns}
              data={paginatedRows}
              loading={apiLoading}
              sortBy={sortBy}
              sortDirection={sortDirection}
              onSort={handleSort}
              emptyTitle={hasActiveFilters ? 'No matching intersections' : 'No intersections configured'}
              emptyDescription={
                hasActiveFilters
                  ? 'No intersections match your current search or filter criteria.'
                  : 'Add a four-way SUMO intersection configuration to begin running simulations.'
              }
              emptyActionLabel={hasActiveFilters ? 'Reset filters' : 'Add intersection'}
              onEmptyAction={hasActiveFilters ? handleResetFilters : handleOpenAdd}
              toolbar={
                <div className="flex flex-wrap items-center justify-between gap-3 w-full">
                  <div className="flex flex-wrap items-center gap-3">
                    <SearchInput
                      id="table-search"
                      value={searchTerm}
                      onChange={(e) => {
                        setSearchTerm(e.target.value);
                        setCurrentPage(1);
                      }}
                      placeholder="Search by name or ID…"
                      ariaLabel="Search by intersection name or ID"
                      size="sm"
                      className="w-full sm:w-64"
                    />

                    <select
                      id="status-filter"
                      aria-label="Filter by operational status"
                      value={statusFilter}
                      onChange={(e) => {
                        setStatusFilter(e.target.value);
                        setCurrentPage(1);
                      }}
                      className="px-3 py-1.5 rounded bg-surface-container border border-outline-variant text-body-sm text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                    >
                      <option value="all">All statuses</option>
                      {OPERATIONAL_STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>

                    <select
                      id="density-filter"
                      aria-label="Filter by traffic density"
                      value={densityFilter}
                      onChange={(e) => {
                        setDensityFilter(e.target.value);
                        setCurrentPage(1);
                      }}
                      className="px-3 py-1.5 rounded bg-surface-container border border-outline-variant text-body-sm text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                    >
                      <option value="all">All densities</option>
                      {TRAFFIC_DENSITY_OPTIONS.map((d) => (
                        <option key={d} value={d}>
                          {d} density
                        </option>
                      ))}
                    </select>
                  </div>

                  <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                    Showing {paginatedRows.length} of {filteredAndSorted.length} records
                  </span>
                </div>
              }
              footer={
                <>
                  <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                    Page {safePage} of {totalPages}
                  </span>
                  <div className="flex items-center gap-2">
                    <SecondaryButton
                      size="sm"
                      disabled={safePage <= 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    >
                      Prev
                    </SecondaryButton>
                    <SecondaryButton
                      size="sm"
                      disabled={safePage >= totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    >
                      Next
                    </SecondaryButton>
                  </div>
                </>
              }
            />
          </section>
        </div>
      )}

      {/* Add / Edit Intersection Modal */}
      <IntersectionFormModal
        open={modalOpen}
        editingItem={editingItem}
        onClose={() => {
          setModalOpen(false);
          setEditingItem(null);
        }}
        onSave={handleSaveIntersection}
      />

      {/* Delete Confirmation Alert Modal */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove intersection?"
        description={
          deleteTarget ? (
            <p className="font-body text-body-md text-on-surface-variant">
              Removing{' '}
              <span className="font-mono text-mono-md text-on-surface">{deleteTarget.id}</span> (
              {deleteTarget.name}) will remove it from the frontend preview list.
            </p>
          ) : null
        }
        confirmLabel="Delete"
        cancelLabel="Cancel"
        variant="danger"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}
