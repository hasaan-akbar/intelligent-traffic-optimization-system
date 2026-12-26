import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DangerButton, PrimaryButton, SecondaryButton } from '../components/common/Button';
import { DataTable } from '../components/common/DataTable';
import { PageHeader } from '../components/common/PageHeader';
import { IllustrativeBadge, StatusBadge } from '../components/common/StatusBadge';
import { VideoPreview } from '../components/video/VideoPreview';
import { VideoUploader } from '../components/video/VideoUploader';
import { formatDuration, formatPercent } from '../utils/formatters';
import { SAMPLE_VIDEO_RECORDS } from '../utils/videoFixtures';

function TimelineTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded bg-surface-container-high border border-outline-variant p-2.5 shadow-surface-popover flex flex-col gap-1">
      <span className="font-mono text-mono-sm text-on-surface">{label}</span>
      {payload.map((entry) => (
        <span key={entry.dataKey} className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
          {entry.name}: <strong className="text-on-surface">{entry.value}</strong>
        </span>
      ))}
    </div>
  );
}

export default function VideoAnalysis() {
  const [history, setHistory] = useState(SAMPLE_VIDEO_RECORDS);
  const [activeVideo, setActiveVideo] = useState(SAMPLE_VIDEO_RECORDS[0]);
  const [uploadedObjectUrl, setUploadedObjectUrl] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(100);
  const [analysisStatus, setAnalysisStatus] = useState('COMPLETED');
  const [validationError, setValidationError] = useState('');
  const [actionBanner, setActionBanner] = useState(null);

  const analysisTimerRef = useRef(null);
  const resultsSectionRef = useRef(null);

  useEffect(() => {
    return () => {
      if (analysisTimerRef.current) clearInterval(analysisTimerRef.current);
      if (uploadedObjectUrl && typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(uploadedObjectUrl);
      }
    };
  }, [uploadedObjectUrl]);

  const stopDemoTimer = () => {
    if (analysisTimerRef.current) {
      clearInterval(analysisTimerRef.current);
      analysisTimerRef.current = null;
    }
  };

  const handleFileValidated = (file) => {
    stopDemoTimer();
    if (uploadedObjectUrl && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(uploadedObjectUrl);
    }

    const nextUrl =
      typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : null;
    setUploadedObjectUrl(nextUrl);

    const newRecord = {
      ...SAMPLE_VIDEO_RECORDS[0],
      id: `vid-local-${Date.now()}`,
      name: file.name,
      uploadDate: '2026-11-25',
      sizeBytes: file.size,
      status: 'READY',
      isSample: false,
    };

    setActiveVideo(newRecord);
    setUploadProgress(100);
    setAnalysisStatus('READY');
    setActionBanner({
      tone: 'primary',
      message: `Loaded local MP4 "${file.name}" for browser preview. Click Start Analysis to preview the CV workflow UI (no OpenCV/YOLO inference executed).`,
    });
  };

  const handleSelectSample = (sampleId) => {
    stopDemoTimer();
    const found = history.find((item) => item.id === sampleId);
    if (!found) return;
    if (uploadedObjectUrl && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(uploadedObjectUrl);
      setUploadedObjectUrl(null);
    }
    setValidationError('');
    setActiveVideo(found);
    setUploadProgress(100);
    setAnalysisStatus('COMPLETED');
    setActionBanner(null);
  };

  const handleStartAnalysis = () => {
    if (!activeVideo) return;
    stopDemoTimer();
    setAnalysisStatus('PROCESSING');
    setUploadProgress(20);
    setActionBanner({
      tone: 'warning',
      message: `Running illustrative UI analysis preview on ${activeVideo.name} (frontend demo state only — no backend computer vision executed).`,
    });

    let progress = 20;
    analysisTimerRef.current = setInterval(() => {
      progress += 25;
      if (progress >= 100) {
        stopDemoTimer();
        setUploadProgress(100);
        setAnalysisStatus('COMPLETED');
        setActionBanner({
          tone: 'success',
          message: `Illustrative preview analysis complete for ${activeVideo.name}. Sample counts and overlays are ready below.`,
        });
        setHistory((prev) => {
          const exists = prev.some((item) => item.id === activeVideo.id);
          const updated = { ...activeVideo, status: 'COMPLETED' };
          return exists
            ? prev.map((item) => (item.id === activeVideo.id ? updated : item))
            : [updated, ...prev];
        });
      } else {
        setUploadProgress(progress);
      }
    }, 350);
  };

  const handleCancelAnalysis = () => {
    stopDemoTimer();
    setAnalysisStatus('READY');
    setUploadProgress(100);
    setActionBanner({
      tone: 'neutral',
      message: `Cancelled preview analysis for ${activeVideo?.name || 'selected video'}.`,
    });
  };

  const handleViewResults = () => {
    resultsSectionRef.current?.scrollIntoView?.({ behavior: 'smooth' });
    setActionBanner({
      tone: 'primary',
      message: `Viewing illustrative sample counts and timeline for ${activeVideo.name}.`,
    });
  };

  const handleExportResults = () => {
    setActionBanner({
      tone: 'success',
      message: `Prepared illustrative CSV/JSON preview export for ${activeVideo.name} (frontend demo action — backend export connects via /api/reports).`,
    });
  };

  const m = activeVideo.metrics;
  const classChartData = useMemo(
    () => [
      { name: 'Cars', count: m.cars, color: '#2563EB' },
      { name: 'Moto', count: m.motorcycles, color: '#FBBF24' },
      { name: 'Trucks', count: m.trucks, color: '#F87171' },
      { name: 'Buses', count: m.buses, color: '#34D399' },
    ],
    [m]
  );

  const historyColumns = [
    { key: 'name', label: 'Video Name', mono: true, cellClassName: 'text-primary text-mono-sm' },
    { key: 'uploadDate', label: 'Upload Date', mono: true, cellClassName: 'text-on-surface-variant text-mono-sm' },
    {
      key: 'durationSeconds',
      label: 'Duration',
      mono: true,
      render: (row) => formatDuration(row.durationSeconds),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => (
        <StatusBadge
          status={row.status}
          label={row.isSample ? 'Completed (Sample)' : 'Completed (Preview)'}
          tone="success"
        />
      ),
    },
    {
      key: 'detected',
      label: 'Detected Vehicles',
      mono: true,
      render: (row) => row.metrics.total,
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (row) => (
        <button
          type="button"
          onClick={() => handleSelectSample(row.id)}
          className="font-label text-label-md text-primary hover:underline"
        >
          View Results
        </button>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Page Header + Action Controls */}
      <PageHeader
        title="Traffic Video Analysis"
        illustrative
        illustrativeLabel="Illustrative CV preview"
        description="Upload MP4 traffic videos or select sample clips to preview frame annotation and vehicle count workflows. Detections shown are illustrative sample overlays — no live OpenCV/YOLO inference has executed."
        actions={
          <>
            <PrimaryButton
              size="sm"
              icon="play_arrow"
              loading={analysisStatus === 'PROCESSING'}
              onClick={handleStartAnalysis}
            >
              {analysisStatus === 'PROCESSING' ? 'Analyzing…' : 'Start Analysis'}
            </PrimaryButton>
            <DangerButton
              size="sm"
              icon="cancel"
              disabled={analysisStatus !== 'PROCESSING'}
              onClick={handleCancelAnalysis}
            >
              Cancel Analysis
            </DangerButton>
            <SecondaryButton size="sm" icon="analytics" onClick={handleViewResults}>
              View Results
            </SecondaryButton>
            <SecondaryButton size="sm" icon="download" onClick={handleExportResults}>
              Export Results
            </SecondaryButton>
          </>
        }
      />

      {/* Action / Analysis Status Banner */}
      {actionBanner ? (
        <div
          role="status"
          aria-live="polite"
          className={`flex items-center justify-between gap-3 px-4 py-3 rounded-md border text-body-sm ${
            actionBanner.tone === 'success'
              ? 'bg-success-container/50 border-success/40 text-on-success-container'
              : actionBanner.tone === 'warning'
                ? 'bg-warning-container/40 border-warning/40 text-on-warning-container'
                : 'bg-surface-container-high border-outline-variant text-on-surface'
          }`}
        >
          <span>{actionBanner.message}</span>
          <button
            type="button"
            onClick={() => setActionBanner(null)}
            aria-label="Dismiss notification"
            className="text-current opacity-80 hover:opacity-100"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>
      ) : null}

      {/* SECTION 1 (Upload) + SECTION 2 & 3 (Video Preview & Detection Overlay) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4">
          <VideoUploader
            selectedVideo={activeVideo}
            uploadProgress={uploadProgress}
            analysisStatus={analysisStatus}
            validationError={validationError}
            onFileValidated={handleFileValidated}
            onValidationError={setValidationError}
            onSelectSample={handleSelectSample}
          />
        </div>

        <div className="lg:col-span-8">
          <VideoPreview
            videoName={activeVideo.name}
            videoUrl={uploadedObjectUrl}
            durationSeconds={activeVideo.durationSeconds}
            detections={activeVideo.detections}
          />
        </div>
      </section>

      {/* SECTION 4: ANALYSIS METRICS (6 Cards) */}
      <section
        ref={resultsSectionRef}
        aria-label="Detection Analysis Metrics"
        className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-4"
      >
        <article className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col gap-1">
          <span className="font-label text-label-sm text-on-surface-variant">Total Vehicles</span>
          <span className="font-headline text-headline-md text-on-surface tabular-nums">
            {m.total}
          </span>
          <span className="font-body text-body-sm text-outline">Illustrative count</span>
        </article>

        <article className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col gap-1">
          <span className="font-label text-label-sm text-primary">Cars</span>
          <span className="font-headline text-headline-md text-on-surface tabular-nums">
            {m.cars}
          </span>
          <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
            {formatPercent(m.cars / Math.max(1, m.total), { isFraction: true })}
          </span>
        </article>

        <article className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col gap-1">
          <span className="font-label text-label-sm text-warning">Motorcycles</span>
          <span className="font-headline text-headline-md text-on-surface tabular-nums">
            {m.motorcycles}
          </span>
          <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
            {formatPercent(m.motorcycles / Math.max(1, m.total), { isFraction: true })}
          </span>
        </article>

        <article className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col gap-1">
          <span className="font-label text-label-sm text-success">Buses</span>
          <span className="font-headline text-headline-md text-on-surface tabular-nums">
            {m.buses}
          </span>
          <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
            {formatPercent(m.buses / Math.max(1, m.total), { isFraction: true })}
          </span>
        </article>

        <article className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col gap-1">
          <span className="font-label text-label-sm text-error">Trucks</span>
          <span className="font-headline text-headline-md text-on-surface tabular-nums">
            {m.trucks}
          </span>
          <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
            {formatPercent(m.trucks / Math.max(1, m.total), { isFraction: true })}
          </span>
        </article>

        <article className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col gap-1">
          <span className="font-label text-label-sm text-on-surface-variant">
            Estimated Traffic Density
          </span>
          <span
            className={`font-headline text-headline-md ${
              m.densityLevel === 'High' ? 'text-error' : 'text-warning'
            }`}
          >
            {m.densityLevel}
          </span>
          <span className="font-mono text-mono-sm text-outline tabular-nums">
            {m.densityValue} veh/km
          </span>
        </article>
      </section>

      {/* SECTION 5: ANALYTICS CHARTS & MOVEMENT SUMMARY */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Vehicle Count Over Time & Density Timeline */}
        <article className="lg:col-span-7 bg-surface-container border border-outline-variant rounded-md p-5 flex flex-col gap-4">
          <header className="flex items-center justify-between gap-2 border-b border-outline-variant pb-3">
            <div>
              <h2 className="font-headline text-headline-sm text-on-surface">
                Vehicle Count &amp; Density Timeline
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Vehicle count over time and estimated traffic density per interval (Illustrative
                sample)
              </p>
            </div>
            <IllustrativeBadge label="Sample" />
          </header>

          <div
            className="bg-surface-container-low border border-outline-variant rounded p-4 h-52"
            role="img"
            aria-label="Line chart of vehicle count and traffic density over video timeline"
          >
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={activeVideo.timeline} margin={{ top: 6, right: 12, left: 0, bottom: 2 }}>
                <CartesianGrid stroke="#333C52" strokeDasharray="4 4" vertical={false} />
                <XAxis
                  dataKey="bin"
                  stroke="#8D90A0"
                  tick={{ fill: '#A3ABC4', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
                  tickLine={false}
                />
                <YAxis
                  stroke="#8D90A0"
                  tick={{ fill: '#8D90A0', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }}
                  tickLine={false}
                  axisLine={false}
                  width={34}
                />
                <Tooltip content={<TimelineTooltip />} />
                <Line
                  type="monotone"
                  dataKey="count"
                  name="Vehicle Count"
                  stroke="#2563EB"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: '#2563EB', strokeWidth: 0 }}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="density"
                  name="Density (veh/km)"
                  stroke="#FBBF24"
                  strokeWidth={2}
                  strokeDasharray="4 3"
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </article>

        {/* Class Distribution & Movement Summary */}
        <article className="lg:col-span-5 bg-surface-container border border-outline-variant rounded-md p-5 flex flex-col justify-between gap-4">
          <header className="border-b border-outline-variant pb-3">
            <h2 className="font-headline text-headline-sm text-on-surface">
              Class Distribution &amp; Movement
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Vehicle class distribution and directional movement summary
            </p>
          </header>

          <div
            className="w-full h-36"
            role="img"
            aria-label="Bar chart of vehicle class distribution"
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={classChartData}
                layout="vertical"
                margin={{ top: 2, right: 16, left: 0, bottom: 2 }}
              >
                <XAxis type="number" hide />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={56}
                  tick={{ fill: '#A3ABC4', fontSize: 12, fontFamily: 'Inter, sans-serif' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<TimelineTooltip />} cursor={{ fill: '#222A3D' }} />
                <Bar dataKey="count" name="Vehicles" radius={[0, 4, 4, 0]} barSize={16} isAnimationActive={false}>
                  {classChartData.map((item) => (
                    <Cell key={item.name} fill={item.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-3 border-t border-outline-variant font-mono text-mono-sm">
            <div className="p-2.5 rounded bg-surface-container-low border border-outline-variant">
              <span className="text-outline block">N/S Through</span>
              <span className="text-on-surface tabular-nums">
                {m.nsThroughCount} veh ({m.nsThroughPct}%)
              </span>
            </div>
            <div className="p-2.5 rounded bg-surface-container-low border border-outline-variant">
              <span className="text-outline block">E/W &amp; Turns</span>
              <span className="text-on-surface tabular-nums">
                {m.ewTurnsCount} veh ({m.ewTurnsPct}%)
              </span>
            </div>
          </div>
        </article>
      </section>

      {/* SECTION 6: ANALYSIS HISTORY TABLE */}
      <section aria-label="Video Analysis History">
        <DataTable
          title="Analysis History"
          subtitle="Illustrative records"
          columns={historyColumns}
          data={history}
        />
      </section>
    </div>
  );
}
