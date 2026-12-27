import { getPool } from '../../config/database.js';

const SORT_MAP = {
  created_at: 'v.created_at',
  original_name: 'v.original_name',
  status: 'v.status',
};

function parseJson(val, fallback = {}) {
  if (val === null || val === undefined) return fallback;
  if (typeof val === 'object') return val;
  try {
    return JSON.parse(val);
  } catch {
    return fallback;
  }
}

export function normalizeVideoRow(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    code: row.code,
    user_id: Number(row.user_id),
    original_name: row.original_name,
    mime_type: row.mime_type,
    size_bytes: Number(row.size_bytes),
    duration_seconds: row.duration_seconds !== null ? Number(row.duration_seconds) : null,
    fps: row.fps !== null ? Number(row.fps) : null,
    resolution: row.resolution,
    status: row.status,
    is_sample: Boolean(row.is_sample),
    error_message: row.error_message,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export function normalizeAnalysisRow(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    video_id: Number(row.video_id),
    detector_version: row.detector_version,
    confidence_threshold: Number(row.confidence_threshold),
    img_size: Number(row.img_size),
    frame_skip: Number(row.frame_skip),
    frames_processed: Number(row.frames_processed),
    avg_vehicles_per_frame: Number(row.avg_vehicles_per_frame),
    min_vehicles_per_frame: Number(row.min_vehicles_per_frame),
    max_vehicles_per_frame: Number(row.max_vehicles_per_frame),
    total_frame_detections: Number(row.total_frame_detections),
    unique_tracked_vehicles:
      row.unique_tracked_vehicles !== null ? Number(row.unique_tracked_vehicles) : null,
    vehicle_counts: parseJson(row.vehicle_counts_json, {}),
    traffic_level: row.traffic_level,
    density_score: Number(row.density_score),
    has_annotated_video: Boolean(row.annotated_video_path),
    wall_time_s: row.wall_time_s !== null ? Number(row.wall_time_s) : null,
    created_at: row.created_at,
  };
}

export async function findByIdOrCodeRaw(idOrCode) {
  const isNumeric = /^\d+$/.test(String(idOrCode));
  const [rows] = await getPool().query(
    isNumeric
      ? 'SELECT * FROM videos WHERE id = ? LIMIT 1'
      : 'SELECT * FROM videos WHERE code = ? LIMIT 1',
    [isNumeric ? Number(idOrCode) : String(idOrCode)]
  );
  return rows[0] || null;
}

export async function findDuplicateUpload(userId, originalName, sizeBytes) {
  const [rows] = await getPool().query(
    'SELECT * FROM videos WHERE user_id = ? AND original_name = ? AND size_bytes = ? LIMIT 1',
    [userId, originalName, sizeBytes]
  );
  return rows[0] || null;
}

export async function createVideo({ code, userId, originalName, filePath, sizeBytes, isSample = false }) {
  const [res] = await getPool().query(
    `INSERT INTO videos (code, user_id, original_name, file_path, mime_type, size_bytes, status, is_sample)
     VALUES (?, ?, ?, ?, 'video/mp4', ?, 'READY', ?)`,
    [code, userId, originalName, filePath, sizeBytes, isSample ? 1 : 0]
  );
  const raw = await findByIdOrCodeRaw(res.insertId);
  return normalizeVideoRow(raw);
}

export async function listVideos({ userId = null, limit, offset, sortBy, sortDir, search, status, isSample }) {
  const where = [];
  const params = [];

  if (userId !== null) {
    where.push('(v.user_id = ? OR v.is_sample = 1)');
    params.push(userId);
  }
  if (search) {
    where.push('(v.original_name LIKE ? OR v.code LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like);
  }
  if (status) {
    where.push('v.status = ?');
    params.push(status);
  }
  if (isSample !== undefined) {
    where.push('v.is_sample = ?');
    params.push(isSample ? 1 : 0);
  }

  const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  const sortCol = SORT_MAP[sortBy] || 'v.created_at';
  const dir = sortDir === 'asc' ? 'ASC' : 'DESC';

  const pool = getPool();
  const [[[countRow]], [rows]] = await Promise.all([
    pool.query(`SELECT COUNT(*) AS total FROM videos v ${whereClause}`, params),
    pool.query(
      `SELECT v.* FROM videos v ${whereClause} ORDER BY ${sortCol} ${dir}, v.id DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    ),
  ]);

  return {
    items: rows.map(normalizeVideoRow),
    total: Number(countRow.total),
  };
}

export async function listAnalysesForVideo(videoId) {
  const [rows] = await getPool().query(
    'SELECT * FROM video_analyses WHERE video_id = ? ORDER BY created_at DESC',
    [videoId]
  );
  return rows.map(normalizeAnalysisRow);
}

export async function findAnalysisById(videoId, analysisId) {
  const [rows] = await getPool().query(
    'SELECT * FROM video_analyses WHERE video_id = ? AND id = ? LIMIT 1',
    [videoId, analysisId]
  );
  return normalizeAnalysisRow(rows[0]);
}

export async function deleteVideo(id) {
  await getPool().query('DELETE FROM videos WHERE id = ?', [id]);
}
