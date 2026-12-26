import { useState } from 'react';
import { formatFileSize } from '../../utils/formatters';
import { validateVideoFile } from '../../utils/validation';
import { SAMPLE_VIDEO_RECORDS, VEHICLE_CLASSES } from '../../utils/videoFixtures';
import { ErrorMessage } from '../common/ErrorMessage';
import { StatusBadge } from '../common/StatusBadge';

export function VideoUploader({
  selectedVideo,
  uploadProgress = 100,
  analysisStatus = 'READY',
  validationError = '',
  onFileValidated,
  onValidationError,
  onSelectSample,
}) {
  const [isDragging, setIsDragging] = useState(false);

  const processCandidateFile = (file) => {
    if (!file) return;
    const result = validateVideoFile(file);
    if (!result.valid) {
      if (onValidationError) onValidationError(result.error);
      return;
    }
    if (onValidationError) onValidationError('');
    if (onFileValidated) onFileValidated(file);
  };

  const handleInputChange = (event) => {
    const file = event.target.files?.[0];
    processCandidateFile(file);
    event.target.value = '';
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer?.files?.[0];
    processCandidateFile(file);
  };

  const statusTone =
    analysisStatus === 'FAILED'
      ? 'error'
      : analysisStatus === 'PROCESSING'
        ? 'warning'
        : 'success';

  const statusLabel =
    analysisStatus === 'PROCESSING'
      ? 'Processing'
      : analysisStatus === 'COMPLETED'
        ? 'Completed'
        : analysisStatus === 'FAILED'
          ? 'Failed'
          : 'Ready';

  return (
    <aside
      aria-label="Video Upload"
      className="bg-surface-container border border-outline-variant rounded-md p-5 flex flex-col gap-4"
    >
      <header className="border-b border-outline-variant pb-3 flex items-center justify-between gap-2">
        <h2 className="font-headline text-headline-sm text-on-surface">Upload Traffic Video</h2>
        <span className="font-mono text-mono-sm text-outline">CV Pipeline</span>
      </header>

      {/* Drag-and-drop Upload Area (VPR-01 MP4 enforcement) */}
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        data-testid="video-dropzone"
        className={`rounded-md border-2 border-dashed p-6 flex flex-col items-center text-center gap-3 transition-colors duration-state-change ${
          isDragging
            ? 'border-primary bg-primary-container/10'
            : 'border-outline-variant bg-surface-container-low hover:border-primary'
        }`}
      >
        <span className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface-container-high text-primary border border-outline-variant">
          <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
            cloud_upload
          </span>
        </span>
        <div className="flex flex-col gap-1">
          <span className="font-label text-label-lg text-on-surface">Drop traffic video here</span>
          <span className="font-body text-body-sm text-on-surface-variant">
            MP4 (.mp4) primary format · Max 500 MB (VPR-01)
          </span>
        </div>
        <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-surface-container-high text-on-surface border border-outline-variant hover:bg-surface-container-highest font-label text-label-md cursor-pointer transition-colors duration-state-change">
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            folder_open
          </span>
          <span>Browse Files</span>
          <input
            type="file"
            accept=".mp4,video/mp4"
            aria-label="Browse MP4 traffic video files"
            onChange={handleInputChange}
            className="sr-only"
          />
        </label>
      </div>

      {/* Validation Error Alert (VPR-02 / AT-02) */}
      {validationError ? (
        <ErrorMessage
          variant="banner"
          title="Video validation failed"
          message={validationError}
        />
      ) : null}

      {/* Sample Dataset Selector (SRS FR-03 / WP-02 / UC-01 AF-01.1) */}
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="sample-video-select"
          className="font-label text-label-sm text-on-surface-variant"
        >
          Or select an illustrative sample clip
        </label>
        <select
          id="sample-video-select"
          value={selectedVideo?.isSample ? selectedVideo.id : ''}
          onChange={(event) => {
            if (event.target.value && onSelectSample) {
              onSelectSample(event.target.value);
            }
          }}
          className="w-full px-3 py-2 rounded bg-surface-container-low border border-outline-variant font-mono text-mono-sm text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
        >
          {!selectedVideo?.isSample ? <option value="">Uploaded local file</option> : null}
          {SAMPLE_VIDEO_RECORDS.map((clip) => (
            <option key={clip.id} value={clip.id}>
              {clip.name} ({clip.metrics.densityLevel} sample)
            </option>
          ))}
        </select>
      </div>

      {/* Selected Video File & Upload Progress */}
      {selectedVideo ? (
        <div className="p-3.5 rounded bg-surface-container-low border border-outline-variant flex flex-col gap-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className="material-symbols-outlined text-[20px] text-primary shrink-0"
                aria-hidden="true"
              >
                movie
              </span>
              <div className="flex flex-col min-w-0">
                <span
                  data-testid="selected-video-name"
                  className="font-mono text-mono-sm text-on-surface truncate"
                >
                  {selectedVideo.name}
                </span>
                <span className="font-mono text-mono-sm text-outline tabular-nums">
                  {formatFileSize(selectedVideo.sizeBytes)} · {selectedVideo.resolution || 'MP4'} ·{' '}
                  {selectedVideo.fps || 30} fps
                </span>
              </div>
            </div>
            <StatusBadge tone={statusTone} label={statusLabel} />
          </div>

          <div className="flex flex-col gap-1">
            <div
              className="w-full h-1.5 rounded-full bg-surface-container-highest overflow-hidden"
              role="progressbar"
              aria-valuenow={uploadProgress}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Video upload and processing progress"
            >
              <div
                style={{ width: `${Math.min(100, Math.max(0, uploadProgress))}%` }}
                className={`h-full rounded-full transition-all duration-state-change ${
                  analysisStatus === 'PROCESSING' ? 'bg-primary-container' : 'bg-success'
                }`}
              />
            </div>
            <div className="flex items-center justify-between font-mono text-mono-sm text-on-surface-variant tabular-nums">
              <span>
                {analysisStatus === 'PROCESSING'
                  ? 'Running preview analysis…'
                  : uploadProgress < 100
                    ? 'Preparing video preview…'
                    : 'Upload ready'}
              </span>
              <span>{uploadProgress}%</span>
            </div>
          </div>
        </div>
      ) : null}

      {/* Supported Vehicle Classes Legend */}
      <div className="flex flex-col gap-2 pt-1">
        <span className="font-label text-label-sm text-on-surface-variant">
          Bounding Box Classes
        </span>
        <div className="flex flex-wrap gap-2 font-label text-label-sm">
          {VEHICLE_CLASSES.map((cls) => (
            <span key={cls.key} className={`px-2 py-0.5 rounded-sm ${cls.pillClass}`}>
              {cls.label}
            </span>
          ))}
        </div>
      </div>
    </aside>
  );
}

export default VideoUploader;
