import fs from 'node:fs/promises';
import path from 'node:path';
import { ApiError } from '../../../utils/ApiError.js';
import { assertReadableArtifact, assertWritablePath } from '../../../utils/fileGuard.js';

export function buildVideoAnalysisCommand(params, jobDir) {
  const safeVideoPath = assertReadableArtifact(params.video_path);
  const annotatedOut = assertWritablePath(path.join(jobDir, 'annotated.mp4'));
  const summaryOut = assertWritablePath(path.join(jobDir, 'summary.json'));

  const args = [
    '--video',
    safeVideoPath,
    '--model',
    params.model || 'yolo11n.pt',
    '--confidence',
    String(params.confidence ?? 0.25),
    '--img-size',
    String(params.img_size ?? 640),
    '--frame-skip',
    String(params.frame_skip ?? 2),
    '--output',
    annotatedOut,
    '--summary-out',
    summaryOut,
    '--device',
    params.device || 'auto',
    '--low-max',
    String(params.low_max ?? 5),
    '--medium-max',
    String(params.medium_max ?? 15),
  ];

  if (params.max_frames !== undefined && params.max_frames !== null) {
    args.push('--max-frames', String(params.max_frames));
  }
  if (params.disable_tracking) {
    args.push('--disable-tracking');
  }
  if (params.line) {
    args.push('--line', String(params.line));
  }

  return {
    scriptKey: 'analyzeVideo',
    args,
    resultJsonPath: summaryOut,
    annotatedVideoPath: annotatedOut,
    commandSummary: `analyze_video.py --confidence ${params.confidence ?? 0.25} --frame-skip ${params.frame_skip ?? 2}`,
  };
}

export async function parseVideoAnalysisResult(resultJsonPath) {
  let raw;
  try {
    raw = await fs.readFile(resultJsonPath, 'utf8');
  } catch {
    throw new ApiError(500, 'Video analysis summary JSON artifact was not generated', 'MISSING_ML_ARTIFACT');
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new ApiError(500, 'Video analysis summary JSON artifact is malformed', 'INVALID_ML_OUTPUT');
  }

  if (!parsed?.counts || !parsed?.density || !parsed?.outputs) {
    throw new ApiError(500, 'Video analysis JSON is missing required contract fields', 'INVALID_ML_OUTPUT');
  }

  return parsed;
}
