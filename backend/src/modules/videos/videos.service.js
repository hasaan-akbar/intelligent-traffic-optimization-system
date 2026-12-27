import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { PATHS } from '../../config/paths.js';
import { cleanupUploadedFile, verifyMp4Signature } from '../../middleware/upload.middleware.js';
import { ApiError } from '../../utils/ApiError.js';
import { assertWritablePath, isPathInside } from '../../utils/fileGuard.js';
import { parsePagination } from '../../utils/pagination.js';
import { defaultMlEngineService } from '../ml-engine/mlEngine.service.js';
import * as videosRepo from './videos.repository.js';

function assertVideoReadAccess(user, rawVideo) {
  if (!rawVideo) {
    throw ApiError.notFound('Video record not found.', 'VIDEO_NOT_FOUND');
  }
  const isOwner = Number(rawVideo.user_id) === Number(user.id);
  const isSample = Boolean(rawVideo.is_sample);
  if (user.role !== 'admin' && !isOwner && !isSample) {
    throw ApiError.forbidden('You do not have permission to access this video.', 'FORBIDDEN');
  }
}

export async function listVideos(user, query) {
  const { page, limit, offset, sortBy, sortDir, search } = parsePagination(query, {
    defaultLimit: 20,
    maxLimit: 100,
    allowedSortFields: ['created_at', 'original_name', 'status'],
    defaultSortBy: 'created_at',
    defaultSortDir: 'desc',
  });

  let isSample;
  if (query.is_sample === 'true' || query.is_sample === '1') isSample = true;
  else if (query.is_sample === 'false' || query.is_sample === '0') isSample = false;

  const { items, total } = await videosRepo.listVideos({
    userId: user.role === 'admin' ? null : user.id,
    limit,
    offset,
    sortBy,
    sortDir,
    search,
    status: query.status,
    isSample,
  });

  return { items, page, limit, total };
}

export async function getVideoById(user, idOrCode) {
  const raw = await videosRepo.findByIdOrCodeRaw(idOrCode);
  assertVideoReadAccess(user, raw);
  const analyses = await videosRepo.listAnalysesForVideo(raw.id);
  return {
    ...videosRepo.normalizeVideoRow(raw),
    latest_analysis: analyses[0] || null,
    analyses_count: analyses.length,
  };
}

export async function uploadVideo(user, file, { isSample = false } = {}) {
  if (!file) {
    throw ApiError.badRequest('An MP4 video file is required in the "video" field.', 'VIDEO_REQUIRED');
  }

  if (isSample && user.role !== 'admin') {
    await cleanupUploadedFile(file.path);
    throw ApiError.forbidden('Only administrators can register sample videos.', 'FORBIDDEN');
  }

  try {
    const verifiedSize = await verifyMp4Signature(file.path);
    const cleanOriginalName = path.basename(file.originalname || 'traffic_video.mp4').slice(0, 255);

    const duplicate = await videosRepo.findDuplicateUpload(user.id, cleanOriginalName, verifiedSize);
    if (duplicate) {
      await cleanupUploadedFile(file.path);
      throw ApiError.conflict(
        'An identical video file with the same name and size has already been uploaded.',
        'DUPLICATE_VIDEO'
      );
    }

    const relPath = path.relative(PATHS.projectRoot, file.path).replace(/\\/g, '/');
    const code = `VID-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    return await videosRepo.createVideo({
      code,
      userId: user.id,
      originalName: cleanOriginalName,
      filePath: relPath,
      sizeBytes: verifiedSize,
      isSample,
    });
  } catch (err) {
    await cleanupUploadedFile(file.path);
    throw err;
  }
}

export async function analyzeVideo(user, idOrCode, params, mlService = defaultMlEngineService) {
  const raw = await videosRepo.findByIdOrCodeRaw(idOrCode);
  assertVideoReadAccess(user, raw);

  return mlService.submitTrafficAnalysis(user, {
    ...params,
    video_id: Number(raw.id),
    video_path: raw.file_path,
  });
}

export async function listAnalyses(user, idOrCode) {
  const raw = await videosRepo.findByIdOrCodeRaw(idOrCode);
  assertVideoReadAccess(user, raw);
  const items = await videosRepo.listAnalysesForVideo(raw.id);
  return { video_id: Number(raw.id), code: raw.code, analyses: items };
}

export async function getAnalysisById(user, idOrCode, analysisId) {
  const raw = await videosRepo.findByIdOrCodeRaw(idOrCode);
  assertVideoReadAccess(user, raw);
  const analysis = await videosRepo.findAnalysisById(raw.id, analysisId);
  if (!analysis) {
    throw ApiError.notFound('Video analysis record not found.', 'ANALYSIS_NOT_FOUND');
  }
  return analysis;
}

export async function deleteVideo(user, idOrCode) {
  const raw = await videosRepo.findByIdOrCodeRaw(idOrCode);
  if (!raw) {
    throw ApiError.notFound('Video record not found.', 'VIDEO_NOT_FOUND');
  }
  if (raw.is_sample && user.role !== 'admin') {
    throw ApiError.forbidden('Only administrators can delete sample videos.', 'FORBIDDEN');
  }
  if (user.role !== 'admin' && Number(raw.user_id) !== Number(user.id)) {
    throw ApiError.forbidden('You do not have permission to delete this video.', 'FORBIDDEN');
  }
  if (raw.status === 'PROCESSING') {
    throw ApiError.conflict('Cannot delete a video while analysis is in progress.', 'VIDEO_PROCESSING');
  }

  await videosRepo.deleteVideo(raw.id);

  // Only remove physical file if it resides inside writable backend/storage/ (never datasets/)
  const absPath = path.resolve(PATHS.projectRoot, raw.file_path);
  if (isPathInside(absPath, PATHS.storageRoot)) {
    const safePath = assertWritablePath(absPath);
    await fs.rm(safePath, { force: true }).catch(() => {});
  }

  return { deleted_id: Number(raw.id), code: raw.code };
}
