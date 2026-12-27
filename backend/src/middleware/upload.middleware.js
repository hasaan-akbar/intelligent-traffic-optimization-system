import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import multer from 'multer';
import { PATHS } from '../config/paths.js';
import { ApiError } from '../utils/ApiError.js';
import { assertWritablePath } from '../utils/fileGuard.js';

export const MAX_VIDEO_SIZE_BYTES = 500 * 1024 * 1024; // 500 MB (VAL-01)
const ALLOWED_MIME_TYPES = new Set(['video/mp4']);

const storage = multer.diskStorage({
  destination: async (_req, _file, cb) => {
    try {
      await fs.mkdir(PATHS.uploadsVideosDir, { recursive: true });
      cb(null, PATHS.uploadsVideosDir);
    } catch (err) {
      cb(err);
    }
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeExt = ext === '.mp4' ? '.mp4' : '.bin';
    cb(null, `${crypto.randomUUID()}${safeExt}`);
  },
});

function fileFilter(_req, file, cb) {
  const original = String(file.originalname || '').toLowerCase();
  const mime = String(file.mimetype || '').toLowerCase();

  if (!original.endsWith('.mp4')) {
    return cb(
      ApiError.badRequest(
        'Unsupported video format. Only valid MP4 (.mp4) files are accepted.',
        'INVALID_VIDEO_FORMAT'
      )
    );
  }

  if (mime && !ALLOWED_MIME_TYPES.has(mime)) {
    return cb(
      ApiError.badRequest(
        'Unsupported MIME type. Only video/mp4 files are accepted.',
        'INVALID_VIDEO_MIME'
      )
    );
  }

  return cb(null, true);
}

export const videoUploadMiddleware = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_VIDEO_SIZE_BYTES,
    files: 1,
  },
}).single('video');

/**
 * Verifies MP4 container magic signature ('ftyp' at byte offset 4..8) and non-empty size.
 */
export async function verifyMp4Signature(filePath) {
  const safePath = assertWritablePath(filePath);
  const stat = await fs.stat(safePath);
  if (stat.size <= 0) {
    throw ApiError.badRequest('Uploaded MP4 file is empty (0 bytes).', 'EMPTY_VIDEO_FILE');
  }
  const fh = await fs.open(safePath, 'r');
  try {
    const buf = Buffer.alloc(12);
    const { bytesRead } = await fh.read(buf, 0, 12, 0);
    if (bytesRead < 8 || buf.subarray(4, 8).toString('ascii') !== 'ftyp') {
      throw ApiError.badRequest(
        'File signature does not match a valid MP4 container.',
        'CORRUPT_VIDEO_FILE'
      );
    }
  } finally {
    await fh.close();
  }
  return stat.size;
}

export async function cleanupUploadedFile(filePath) {
  if (!filePath) return;
  try {
    const safe = assertWritablePath(filePath);
    await fs.rm(safe, { force: true });
  } catch {
    // ignore cleanup errors
  }
}
