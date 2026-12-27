import { sendPaginated, sendSuccess } from '../../utils/response.js';
import * as optService from './optimization.service.js';

export async function listGa(req, res, next) {
  try {
    const result = await optService.listGaRuns(req.user, req.query);
    return sendPaginated(res, result, 'GA optimization runs retrieved');
  } catch (err) {
    return next(err);
  }
}

export async function getGa(req, res, next) {
  try {
    const data = await optService.getGaRunDetails(req.user, req.params.id);
    return sendSuccess(res, data, 'GA optimization run details retrieved');
  } catch (err) {
    return next(err);
  }
}

export async function listRl(req, res, next) {
  try {
    const result = await optService.listRlModels(req.user, req.query);
    return sendPaginated(res, result, 'RL models retrieved');
  } catch (err) {
    return next(err);
  }
}

export async function getRl(req, res, next) {
  try {
    const data = await optService.getRlModelDetails(req.user, req.params.id);
    return sendSuccess(res, data, 'RL model details retrieved');
  } catch (err) {
    return next(err);
  }
}

export async function compare(req, res, next) {
  try {
    const data = await optService.compareControllers(req.user, req.query);
    return sendSuccess(res, data, 'Controller comparison retrieved');
  } catch (err) {
    return next(err);
  }
}
