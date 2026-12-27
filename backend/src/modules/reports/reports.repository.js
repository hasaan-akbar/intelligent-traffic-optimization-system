import { getPool } from '../../config/database.js';

function parseJson(val, fallback = null) {
  if (val === null || val === undefined) return fallback;
  if (typeof val === 'object') return val;
  try {
    return JSON.parse(val);
  } catch {
    return fallback;
  }
}

export function normalizeReportRow(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    code: row.code,
    user_id: Number(row.user_id),
    experiment_id: row.experiment_id !== null ? Number(row.experiment_id) : null,
    video_id: row.video_id !== null ? Number(row.video_id) : null,
    name: row.name,
    report_type: row.report_type,
    format: row.format,
    status: row.status,
    file_size_bytes: row.file_size_bytes !== null ? Number(row.file_size_bytes) : null,
    download_url: row.status === 'Completed' ? `/api/reports/${row.id}/download` : null,
    summary_payload: parseJson(row.summary_payload_json, null),
    error_message: row.error_message,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export async function findByIdOrCodeRaw(idOrCode) {
  const isNumeric = /^\d+$/.test(String(idOrCode));
  const [rows] = await getPool().query(
    isNumeric
      ? 'SELECT * FROM reports WHERE id = ? LIMIT 1'
      : 'SELECT * FROM reports WHERE code = ? LIMIT 1',
    [isNumeric ? Number(idOrCode) : String(idOrCode)]
  );
  return rows[0] || null;
}

export async function createReportRecord({
  code,
  userId,
  experimentId = null,
  videoId = null,
  name,
  reportType,
  format,
}) {
  const [res] = await getPool().query(
    `INSERT INTO reports (code, user_id, experiment_id, video_id, name, report_type, format, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'Generating')`,
    [code, userId, experimentId, videoId, name, reportType, format]
  );
  return res.insertId;
}

export async function markReportCompleted(id, { filePath, fileSizeBytes, summaryPayload }) {
  await getPool().query(
    `UPDATE reports
     SET status = 'Completed', file_path = ?, file_size_bytes = ?, summary_payload_json = ?, error_message = NULL
     WHERE id = ?`,
    [filePath, fileSizeBytes, JSON.stringify(summaryPayload), id]
  );
  const raw = await findByIdOrCodeRaw(id);
  return normalizeReportRow(raw);
}

export async function markReportFailed(id, errorMessage) {
  await getPool().query(
    `UPDATE reports SET status = 'Failed', error_message = ? WHERE id = ?`,
    [String(errorMessage || 'Report generation failed').slice(0, 1000), id]
  );
}

export async function listReports({ userId = null, limit, offset, search, reportType, format, status }) {
  const where = [];
  const params = [];

  if (userId !== null) {
    where.push('user_id = ?');
    params.push(userId);
  }
  if (search) {
    where.push('(code LIKE ? OR name LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like);
  }
  if (reportType) {
    where.push('report_type = ?');
    params.push(reportType);
  }
  if (format) {
    where.push('format = ?');
    params.push(format);
  }
  if (status) {
    where.push('status = ?');
    params.push(status);
  }

  const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
  const summaryWhere = userId !== null ? 'WHERE user_id = ?' : '';
  const summaryParams = userId !== null ? [userId] : [];

  const pool = getPool();
  const [[[countRow]], [[summaryRow]], [rows]] = await Promise.all([
    pool.query(`SELECT COUNT(*) AS total FROM reports ${whereClause}`, params),
    pool.query(
      `SELECT COUNT(*) AS total,
              SUM(created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)) AS recent_7d,
              SUM(status = 'Completed') AS available_downloads,
              SUM(status = 'Completed' AND format = 'PDF') AS pdf_ready,
              SUM(status = 'Completed' AND format = 'CSV') AS csv_ready
       FROM reports ${summaryWhere}`,
      summaryParams
    ),
    pool.query(
      `SELECT * FROM reports ${whereClause} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    ),
  ]);

  return {
    items: rows.map(normalizeReportRow),
    total: Number(countRow.total),
    summary: {
      total: Number(summaryRow.total || 0),
      recent_7d: Number(summaryRow.recent_7d || 0),
      available_downloads: Number(summaryRow.available_downloads || 0),
      pdf_ready: Number(summaryRow.pdf_ready || 0),
      csv_ready: Number(summaryRow.csv_ready || 0),
    },
  };
}

export async function deleteReport(id) {
  await getPool().query('DELETE FROM reports WHERE id = ?', [id]);
}
