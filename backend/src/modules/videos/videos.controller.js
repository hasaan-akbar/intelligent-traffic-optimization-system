import { sendAccepted, sendCreated, sendPaginated, sendSuccess } from '../../utils/response.js';
import * as videosService from './videos.service.js';

export async function list(req, res, next) {
  try {
    const result = await videosService.listVideos(req.user, req.query);
    return sendPaginated(res, result, 'Videos retrieved');
  } catch (err) {
    return next(err);
  }
}

export async function getById(req, res, next) {
  try {
    const data = await videosService.getVideoById(req.user, req.params.id);
    return sendSuccess(res, data, 'Video details retrieved');
  } catch (err) {
    return next(err);
  }
}

export async function upload(req, res, next) {
  try {
    const isSample = req.body?.is_sample === 'true' || req.body?.is_sample === true;
    const data = await videosService.uploadVideo(req.user, req.file, { isSample });
    return sendCreated(res, data, 'Video uploaded successfully');
  } catch (err) {
    return next(err);
  }
}

export async function analyze(req, res, next) {
  try {
    const data = await videosService.analyzeVideo(req.user, req.params.id, req.body);
    return sendAccepted(res, data, 'Video analysis job queued');
  } catch (err) {
    return next(err);
  }
}

export async function listAnalyses(req, res, next) {
  try {
    const data = await videosService.listAnalyses(req.user, req.params.id);
    return sendSuccess(res, data, 'Video analysis history retrieved');
  } catch (err) {
    return next(err);
  }
}

export async function getAnalysis(req, res, next) {
  try {
    const data = await videosService.getAnalysisById(
      req.user,
      req.params.id,
      req.params.analysisId
    );
    return sendSuccess(res, data, 'Video analysis details retrieved');
  } catch (err) {
    return next(err);
  }
}

export async function remove(req, res, next) {
  try {
    const data = await videosService.deleteVideo(req.user, req.params.id);
    return sendSuccess(res, data, 'Video deleted successfully');
  } catch (err) {
    return next(err);
  }
}
