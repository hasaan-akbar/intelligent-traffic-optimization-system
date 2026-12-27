import fs from 'node:fs';
import { sendCreated, sendPaginated, sendSuccess } from '../../utils/response.js';
import * as reportsService from './reports.service.js';

export async function list(req, res, next) {
  try {
    const result = await reportsService.listReports(req.user, req.query);
    return sendPaginated(res, result, 'Reports retrieved');
  } catch (err) {
    return next(err);
  }
}

export async function create(req, res, next) {
  try {
    const data = await reportsService.generateReport(req.user, req.body);
    return sendCreated(res, data, 'Report generated successfully');
  } catch (err) {
    return next(err);
  }
}

export async function getById(req, res, next) {
  try {
    const data = await reportsService.getReportById(req.user, req.params.id);
    return sendSuccess(res, data, 'Report details retrieved');
  } catch (err) {
    return next(err);
  }
}

export async function download(req, res, next) {
  try {
    const { absPath, contentType, downloadFilename } =
      await reportsService.resolveReportDownload(req.user, req.params.id);
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${downloadFilename}"`);
    const stream = fs.createReadStream(absPath);
    stream.on('error', next);
    return stream.pipe(res);
  } catch (err) {
    return next(err);
  }
}

export async function remove(req, res, next) {
  try {
    const data = await reportsService.deleteReport(req.user, req.params.id);
    return sendSuccess(res, data, 'Report deleted successfully');
  } catch (err) {
    return next(err);
  }
}
