import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { EmptyState } from '../components/common/EmptyState';
import { ErrorMessage } from '../components/common/ErrorMessage';
import { Loader } from '../components/common/Loader';
import { PageHeader } from '../components/common/PageHeader';
import { IllustrativeBadge, StatusBadge } from '../components/common/StatusBadge';
import { VideoPreview } from '../components/video/VideoPreview';
import { VideoUploader } from '../components/video/VideoUploader';
import { useAuth } from '../hooks/useAuth';
import { simulationApi } from '../services/simulationApi';
import { videoApi } from '../services/videoApi';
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

const EMPTY_VIDEO_METRICS = {
  total: 0,
  cars: 0,
  motorcycles: 0,
  buses: 0,
  trucks: 0,
  densityLevel: 'N/A',
  densityValue: 0,
  nsThroughCount: 0,
  nsThroughPct: 0,
  ewTurnsCount: 0,
  ewTurnsPct: 0,
};

function mapApiVideo(row, analysis = null) {
  if (!row) return null;
  const countsObj = analysis?.vehicle_counts?.detections_by_class || {};
  const cars = Number(countsObj.car || 0);
  const motorcycles = Number(countsObj.motorcycle || 0);
  const buses = Number(countsObj.bus || 0);
  const trucks = Number(countsObj.truck || 0);
  const totalDetections = analysis?.total_frame_detections ?? 0;
  const totalVehicles = analysis
    ? Number(analysis.unique_tracked_vehicles ?? totalDetections ?? cars + motorcycles + buses + trucks)
    : 0;
  const rawLevel = analysis?.traffic_level || null;
  const densityLevel =
    rawLevel === 'HIGH'
      ? 'High'
      : rawLevel === 'MEDIUM'
        ? 'Moderate'
        : rawLevel === 'LOW'
          ? 'Low'
          : 'N/A';

  return {
    dbId: row.id,
    id: row.code || String(row.id),
    name: row.original_name || 'Untitled video',
    uploadDate: row.created_at ? String(row.created_at).slice(0, 10) : '—',
    durationSeconds: Number(row.duration_seconds ?? 0),
    fps: Number(row.fps ?? 0),
    resolution: row.resolution || '—',
    sizeBytes: Number(row.size_bytes ?? 0),
    status: row.status || 'READY',
    isSample: Boolean(row.is_sample),
    errorMessage: row.error_message || null,
    hasAnalysis: Boolean(analysis),
    metrics: analysis
      ? {
          total: totalVehicles,
          cars,
          motorcycles,
          buses,
          trucks,
          densityLevel,
          densityValue: Number(analysis.density_score ?? analysis.avg_vehicles_per_frame ?? 0),
          nsThroughCount: 0,
          nsThroughPct: 0,
          ewTurnsCount: 0,
          ewTurnsPct: 0,
        }
      : { ...EMPTY_VIDEO_METRICS },
    summary: analysis
      ? {
          totalVehicles,
          avgVehiclesPerFrame: Number(analysis.avg_vehicles_per_frame ?? 0),
          trafficDensity: rawLevel || 'LOW',
          confidence: Number(analysis.confidence_threshold ?? 0.25),
          framesProcessed: Number(analysis.frames_processed ?? 0),
          vehicleClasses: Object.entries(countsObj).map(([cls, count]) => ({
            type: cls,
            count: Number(count),
            color: '#60A5FA',
          })),
        }
      : {
          totalVehicles: 0,
          avgVehiclesPerFrame: 0,
          trafficDensity: 'N/A',
          confidence: 0,
          framesProcessed: 0,
          vehicleClasses: [],
        },
    timeline: [],
    directionalCounts: [],
    detections: [],
  };
}

export default function VideoAnalysis({ pollIntervalMs = 2500 } = {}) {
  const auth = useAuth();
  const isLive = Boolean(auth?.isLiveMode && auth?.isAuthenticated);

  const [history, setHistory] = useState(() => (isLive ? [] : SAMPLE_VIDEO_RECORDS));
  const [activeVideo, setActiveVideo] = useState(() => (isLive ? null : SAMPLE_VIDEO_RECORDS[0]));
  const [uploadedObjectUrl, setUploadedObjectUrl] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(() => (isLive ? 0 : 100));
  const [analysisStatus, setAnalysisStatus] = useState(() => (isLive ? 'READY' : 'COMPLETED'));
  const [validationError, setValidationError] = useState('');
  const [actionBanner, setActionBanner] = useState(null);
  const [apiError, setApiError] = useState('');
  const [isLoadingVideos, setIsLoadingVideos] = useState(false);
  const [activeJobId, setActiveJobId] = useState(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const analysisTimerRef = useRef(null);
  const pollInFlightRef = useRef(false);
  const isMountedRef = useRef(true);
  const resultsSectionRef = useRef(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const loadLiveVideos = useCallback(async () => {
    if (!isLive) return;
    setIsLoadingVideos(true);
    setApiError('');
    try {
      const data = await videoApi.listVideos({ limit: 50 });
      const items = Array.isArray(data?.items) ? data.items : [];
      const mapped = items.map((v) => mapApiVideo(v)).filter(Boolean);
      setHistory(mapped);
      if (mapped.length > 0) {
        let initial = mapped[0];
        if (initial.dbId) {
          try {
            const detail = await videoApi.getVideo(initial.dbId);
            if (detail) {
              initial = mapApiVideo(detail, detail.latest_analysis || null) || initial;
            }
          } catch {
            // Keep list metadata if detail lookup fails
          }
        }
        setActiveVideo((prev) => (prev && prev.dbId ? prev : initial));
        setAnalysisStatus(initial.status || 'READY');
      } else {
        setActiveVideo(null);
        setAnalysisStatus('READY');
      }
    } catch (err) {
      setApiError(err?.detail || err?.message || 'Unable to load videos from the backend.');
    } finally {
      setIsLoadingVideos(false);
    }
  }, [isLive]);

  useEffect(() => {
    if (isLive) {
      loadLiveVideos();
    }
  }, [isLive, loadLiveVideos]);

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

  const handleFileValidated = async (file) => {
    stopDemoTimer();
    if (uploadedObjectUrl && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(uploadedObjectUrl);
    }

    const nextUrl =
      typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : null;
    setUploadedObjectUrl(nextUrl);

    if (isLive) {
      setValidationError('');
      setApiError('');
      setUploadProgress(0);
      setAnalysisStatus('UPLOADING');
      try {
        const created = await videoApi.uploadVideo(file, {
          onProgress: (pct) => setUploadProgress(pct),
        });
        const mapped = mapApiVideo(created);
        setActiveVideo(mapped);
        setHistory((prev) => [mapped, ...prev]);
        setUploadProgress(100);
        setAnalysisStatus(mapped.status || 'READY');
        setActionBanner({
          tone: 'success',
          message: `Uploaded "${mapped.name}" (${mapped.id}) to the ITSOS backend. Click Start Analysis to run YOLOv11 vehicle detection.`,
        });
      } catch (err) {
        setUploadProgress(0);
        setAnalysisStatus('FAILED');
        setValidationError(err?.detail || err?.message || 'Video upload failed.');
      }
      return;
    }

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

  const handleSelectSample = async (sampleId) => {
    stopDemoTimer();
    const found = history.find((item) => item.id === sampleId);
    if (!found) return;
    if (uploadedObjectUrl && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(uploadedObjectUrl);
      setUploadedObjectUrl(null);
    }
    setValidationError('');
    setActionBanner(null);

    if (isLive && found.dbId) {
      try {
        const detail = await videoApi.getVideo(found.dbId);
        const mapped = mapApiVideo(detail, detail.latest_analysis || null);
        setActiveVideo(mapped);
        setAnalysisStatus(mapped.status);
        setUploadProgress(100);
      } catch (err) {
        setApiError(err?.detail || err?.message || 'Unable to load video details.');
      }
      return;
    }

    setActiveVideo(found);
    setUploadProgress(100);
    setAnalysisStatus('COMPLETED');
  };

  const handleStartAnalysis = async () => {
    if (!activeVideo) return;
    if (isLive && (analysisStatus === 'PROCESSING' || activeJobId)) return;
    stopDemoTimer();

    if (isLive && activeVideo.dbId) {
      setApiError('');
      setAnalysisStatus('PROCESSING');
      setUploadProgress(15);
      setActionBanner({
        tone: 'warning',
        message: `Submitting YOLOv11 analysis job for ${activeVideo.name}…`,
      });
      try {
        const job = await videoApi.analyzeVideo(activeVideo.dbId, {
          confidence: 0.25,
          frame_skip: 2,
        });
        if (!isMountedRef.current) return;
        setActiveJobId(job.job_id);
        setActionBanner({
          tone: 'warning',
          message: `Background job ${job.job_id} queued (${job.status}). Polling backend for completion…`,
        });

        const targetVideoDbId = activeVideo.dbId;
        stopDemoTimer();
        analysisTimerRef.current = setInterval(async () => {
          if (pollInFlightRef.current) return;
          pollInFlightRef.current = true;
          try {
            const jobState = await simulationApi.getJob(job.job_id);
            if (!isMountedRef.current) return;
            setUploadProgress(jobState.progress_pct || 10);

            if (jobState.status === 'QUEUED') {
              setActionBanner({
                tone: 'warning',
                message: `Background job ${job.job_id} queued (QUEUED). Waiting for ML Engine worker…`,
              });
            } else if (jobState.status === 'RUNNING') {
              setActionBanner({
                tone: 'warning',
                message: `Background job ${job.job_id} is RUNNING on the ML Engine (CPU-based YOLOv11 inference may take several minutes for long videos)…`,
              });
            } else if (jobState.status === 'COMPLETED') {
              stopDemoTimer();
              setActiveJobId(null);
              const detail = await videoApi.getVideo(targetVideoDbId);
              if (!isMountedRef.current) return;
              const mapped = mapApiVideo(detail, detail?.latest_analysis || null);
              if (mapped) {
                setActiveVideo(mapped);
                setHistory((prev) => prev.map((v) => (v.dbId === mapped.dbId ? mapped : v)));
                setActionBanner({
                  tone: 'success',
                  message: `Analysis complete for ${mapped.name}. Density: ${mapped.summary.trafficDensity}.`,
                });
              }
              setUploadProgress(100);
              setAnalysisStatus('COMPLETED');
            } else if (jobState.status === 'FAILED') {
              stopDemoTimer();
              setActiveJobId(null);
              setAnalysisStatus('FAILED');
              setApiError(jobState.error_message || 'Video analysis job failed.');
            } else if (jobState.status === 'CANCELLED') {
              stopDemoTimer();
              setActiveJobId(null);
              setAnalysisStatus('CANCELLED');
              setActionBanner({
                tone: 'neutral',
                message: `Background job ${job.job_id} was cancelled.`,
              });
            }
          } catch (pollErr) {
            if (!isMountedRef.current) return;
            stopDemoTimer();
            setActiveJobId(null);
            setAnalysisStatus('FAILED');
            setApiError(pollErr?.detail || pollErr?.message || 'Failed to poll analysis job status.');
          } finally {
            pollInFlightRef.current = false;
          }
        }, pollIntervalMs);
      } catch (err) {
        if (!isMountedRef.current) return;
        setActiveJobId(null);
        setAnalysisStatus('FAILED');
        setApiError(err?.detail || err?.message || 'Unable to start video analysis job.');
      }
      return;
    }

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

  const handleCancelAnalysis = async () => {
    if (isLive && activeJobId) {
      if (isCancelling) return;
      setIsCancelling(true);
      setApiError('');
      try {
        await simulationApi.cancelJob(activeJobId);
        if (!isMountedRef.current) return;
        stopDemoTimer();
        const cancelledId = activeJobId;
        setActiveJobId(null);
        setAnalysisStatus('CANCELLED');
        setActionBanner({
          tone: 'neutral',
          message: `Cancelled background analysis job ${cancelledId}.`,
        });
      } catch (err) {
        if (!isMountedRef.current) return;
        if (err?.status === 409 || err?.errorCode === 'JOB_NOT_CANCELLABLE') {
          stopDemoTimer();
          const targetJobId = activeJobId;
          setActiveJobId(null);
          try {
            const jobState = await simulationApi.getJob(targetJobId);
            if (!isMountedRef.current) return;
            if (jobState?.status === 'COMPLETED' && activeVideo?.dbId) {
              const detail = await videoApi.getVideo(activeVideo.dbId);
              const mapped = mapApiVideo(detail, detail?.latest_analysis || null);
              if (mapped) {
                setActiveVideo(mapped);
                setHistory((prev) => prev.map((v) => (v.dbId === mapped.dbId ? mapped : v)));
              }
              setUploadProgress(100);
              setAnalysisStatus('COMPLETED');
              setActionBanner({
                tone: 'success',
                message: `Job ${targetJobId} had already completed before cancellation. Loaded final results.`,
              });
            } else {
              setAnalysisStatus(jobState?.status || 'FAILED');
              setActionBanner({
                tone: 'neutral',
                message: err?.detail || `Job ${targetJobId} is already in a terminal state.`,
              });
            }
          } catch {
            setAnalysisStatus('COMPLETED');
            setActionBanner({
              tone: 'neutral',
              message: err?.detail || 'Job has already finished and could not be cancelled.',
            });
          }
        } else {
          setApiError(err?.detail || err?.message || 'Unable to cancel analysis job. Polling continues.');
        }
      } finally {
        if (isMountedRef.current) setIsCancelling(false);
      }
      return;
    }

    stopDemoTimer();
    setAnalysisStatus('READY');
    setUploadProgress(100);
    setActionBanner({
      tone: 'neutral',
      message: `Cancelled preview analysis for ${activeVideo?.name || 'selected video'}.`,
    });
  };

  const handleViewResults = () => {
    if (!activeVideo) return;
    resultsSectionRef.current?.scrollIntoView?.({ behavior: 'smooth' });
    setActionBanner({
      tone: 'primary',
      message: isLive
        ? `Viewing analysis metrics for ${activeVideo.name}.`
        : `Viewing illustrative sample counts and timeline for ${activeVideo.name}.`,
    });
  };

  const handleExportResults = () => {
    if (!activeVideo) return;
    setActionBanner({
      tone: 'success',
      message: isLive
        ? `Use the Reports page to export official CSV or PDF reports for ${activeVideo.name}.`
        : `Prepared illustrative CSV/JSON preview export for ${activeVideo.name} (frontend demo action — backend export connects via /api/reports).`,
    });
  };

  const m = activeVideo?.metrics ?? EMPTY_VIDEO_METRICS;
  const timelineData = Array.isArray(activeVideo?.timeline) ? activeVideo.timeline : [];
  const detectionsList = Array.isArray(activeVideo?.detections) ? activeVideo.detections : [];
  const classChartData = useMemo(
    () => [
      { name: 'Cars', count: m.cars ?? 0, color: '#2563EB' },
      { name: 'Moto', count: m.motorcycles ?? 0, color: '#FBBF24' },
      { name: 'Trucks', count: m.trucks ?? 0, color: '#F87171' },
      { name: 'Buses', count: m.buses ?? 0, color: '#34D399' },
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
      render: (row) => formatDuration(row?.durationSeconds ?? 0),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => (
        <StatusBadge
          status={row?.status || 'READY'}
          label={
            isLive
              ? row?.status || 'READY'
              : row?.isSample
                ? 'Completed (Sample)'
                : 'Completed (Preview)'
          }
          tone={
            row?.status === 'FAILED'
              ? 'error'
              : row?.status === 'PROCESSING'
                ? 'warning'
                : 'success'
          }
        />
      ),
    },
    {
      key: 'detected',
      label: 'Detected Vehicles',
      mono: true,
      render: (row) => row?.metrics?.total ?? 0,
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
        illustrative={!isLive}
        illustrativeLabel="Illustrative CV preview"
        description={
          isLive
            ? 'Upload MP4 traffic videos to run YOLOv11 vehicle detection and traffic density estimation on the ITSOS backend.'
            : 'Upload MP4 traffic videos or select sample clips to preview frame annotation and vehicle count workflows. Detections shown are illustrative sample overlays — no live OpenCV/YOLO inference has executed.'
        }
        actions={
          <>
            <PrimaryButton
              size="sm"
              icon="play_arrow"
              disabled={!activeVideo}
              loading={analysisStatus === 'PROCESSING'}
              onClick={handleStartAnalysis}
            >
              {analysisStatus === 'PROCESSING' ? 'Analyzing…' : 'Start Analysis'}
            </PrimaryButton>
            <DangerButton
              size="sm"
              icon="cancel"
              disabled={analysisStatus !== 'PROCESSING' || isCancelling}
              onClick={handleCancelAnalysis}
            >
              {isCancelling ? 'Cancelling…' : 'Cancel Analysis'}
            </DangerButton>
            <SecondaryButton size="sm" icon="analytics" disabled={!activeVideo} onClick={handleViewResults}>
              View Results
            </SecondaryButton>
            <SecondaryButton size="sm" icon="download" disabled={!activeVideo} onClick={handleExportResults}>
              Export Results
            </SecondaryButton>
          </>
        }
      />

      {/* API Error Banner */}
      {apiError ? (
        <ErrorMessage
          variant="banner"
          title="Video Analysis API error"
          message={apiError}
          onRetry={isLive ? loadLiveVideos : undefined}
        />
      ) : null}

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
          {isLive && isLoadingVideos ? (
            <div className="bg-surface-container border border-outline-variant rounded-md p-10 flex items-center justify-center min-h-[280px]">
              <Loader label="Loading uploaded traffic videos…" />
            </div>
          ) : isLive && !activeVideo ? (
            <EmptyState
              icon="videocam"
              title="No traffic videos uploaded yet"
              description="Upload an MP4 traffic clip using the panel on the left to run YOLOv11 vehicle detection and traffic density analysis."
            />
          ) : (
            <VideoPreview
              videoName={activeVideo?.name || 'No video selected'}
              videoUrl={uploadedObjectUrl}
              durationSeconds={activeVideo?.durationSeconds ?? 0}
              detections={detectionsList}
            />
          )}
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
            {timelineData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-body-sm text-on-surface-variant text-center px-4">
                No per-interval timeline data available yet. Upload and analyze a video to inspect aggregate vehicle counts and density.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={timelineData} margin={{ top: 6, right: 12, left: 0, bottom: 2 }}>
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
            )}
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
          subtitle={isLive ? 'Uploaded videos' : 'Illustrative records'}
          loading={isLoadingVideos}
          emptyTitle="No analyzed videos yet"
          emptyDescription="Upload an MP4 traffic video above to populate your analysis history."
          columns={historyColumns}
          data={history}
        />
      </section>
    </div>
  );
}
