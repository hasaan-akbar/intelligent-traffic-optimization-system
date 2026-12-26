/**
 * ITSOS Video Analysis Illustrative Sample Fixtures
 *
 * Strictly frontend-only illustrative data for UI demonstration prior to
 * OpenCV / FFmpeg / vehicle-detector backend integration.
 * No real computer vision inference or vehicle tracking is executed here.
 */

export const VEHICLE_CLASSES = [
  {
    key: 'car',
    label: 'Car',
    borderClass: 'border-primary-container',
    tagClass: 'bg-primary-container text-on-primary-container',
    pillClass: 'bg-primary-container/30 text-primary border border-primary/40',
    color: '#2563EB',
  },
  {
    key: 'motorcycle',
    label: 'Motorcycle',
    borderClass: 'border-warning',
    tagClass: 'bg-warning text-on-warning',
    pillClass: 'bg-warning-container text-on-warning-container',
    color: '#FBBF24',
  },
  {
    key: 'bus',
    label: 'Bus',
    borderClass: 'border-success',
    tagClass: 'bg-success text-on-success',
    pillClass: 'bg-success-container text-on-success-container',
    color: '#34D399',
  },
  {
    key: 'truck',
    label: 'Truck',
    borderClass: 'border-error',
    tagClass: 'bg-error text-on-error',
    pillClass: 'bg-error-container text-on-error-container',
    color: '#F87171',
  },
  {
    key: 'van',
    label: 'Other / Van',
    borderClass: 'border-primary',
    tagClass: 'bg-primary text-on-primary',
    pillClass: 'bg-surface-container-high text-on-surface-variant border border-outline-variant',
    color: '#B4C5FF',
  },
];

export const SAMPLE_VIDEO_RECORDS = [
  {
    id: 'vid-001',
    name: 'INT-001_north_cam.mp4',
    uploadDate: '2026-11-25',
    sizeBytes: Math.round(142.8 * 1024 * 1024),
    resolution: '1920x1080',
    fps: 30,
    durationSeconds: 195,
    status: 'COMPLETED',
    isSample: true,
    metrics: {
      total: 148,
      cars: 104,
      motorcycles: 18,
      buses: 9,
      trucks: 17,
      densityLevel: 'Moderate',
      densityValue: 38,
      nsThroughCount: 86,
      nsThroughPct: 58,
      ewTurnsCount: 62,
      ewTurnsPct: 42,
    },
    timeline: [
      { bin: '00:00', count: 14, density: 28 },
      { bin: '00:30', count: 19, density: 33 },
      { bin: '01:00', count: 24, density: 41 },
      { bin: '01:30', count: 28, density: 46 },
      { bin: '02:00', count: 22, density: 39 },
      { bin: '02:30', count: 31, density: 50 },
      { bin: '03:00', count: 25, density: 42 },
      { bin: '03:15', count: 20, density: 36 },
    ],
    detections: [
      { id: '#14', category: 'car', label: 'Car #14', confidence: 0.94, left: 22, top: 44, width: 11, height: 13 },
      { id: '#03', category: 'bus', label: 'Bus #03', confidence: 0.91, left: 46, top: 30, width: 16, height: 22 },
      { id: '#21', category: 'truck', label: 'Truck #21', confidence: 0.89, left: 64, top: 54, width: 14, height: 18 },
      { id: '#08', category: 'motorcycle', label: 'Moto #08', confidence: 0.87, left: 36, top: 64, width: 6, height: 9 },
      { id: '#19', category: 'van', label: 'Van #19', confidence: 0.9, left: 14, top: 68, width: 10, height: 12 },
    ],
  },
  {
    id: 'vid-002',
    name: 'corridor_west_am_02.mp4',
    uploadDate: '2026-11-24',
    sizeBytes: Math.round(218.4 * 1024 * 1024),
    resolution: '1920x1080',
    fps: 30,
    durationSeconds: 340,
    status: 'COMPLETED',
    isSample: true,
    metrics: {
      total: 312,
      cars: 218,
      motorcycles: 42,
      buses: 19,
      trucks: 33,
      densityLevel: 'High',
      densityValue: 64,
      nsThroughCount: 190,
      nsThroughPct: 61,
      ewTurnsCount: 122,
      ewTurnsPct: 39,
    },
    timeline: [
      { bin: '00:00', count: 28, density: 48 },
      { bin: '01:00', count: 38, density: 58 },
      { bin: '02:00', count: 47, density: 69 },
      { bin: '03:00', count: 52, density: 74 },
      { bin: '04:00', count: 44, density: 65 },
      { bin: '05:00', count: 39, density: 60 },
      { bin: '05:40', count: 34, density: 54 },
    ],
    detections: [
      { id: '#41', category: 'car', label: 'Car #41', confidence: 0.96, left: 18, top: 36, width: 11, height: 13 },
      { id: '#44', category: 'car', label: 'Car #44', confidence: 0.93, left: 33, top: 48, width: 11, height: 13 },
      { id: '#12', category: 'bus', label: 'Bus #12', confidence: 0.92, left: 52, top: 26, width: 16, height: 22 },
      { id: '#29', category: 'truck', label: 'Truck #29', confidence: 0.9, left: 69, top: 52, width: 14, height: 18 },
      { id: '#15', category: 'motorcycle', label: 'Moto #15', confidence: 0.86, left: 45, top: 68, width: 6, height: 9 },
    ],
  },
];
