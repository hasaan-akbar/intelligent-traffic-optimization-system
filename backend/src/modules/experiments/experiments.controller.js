import { sendAccepted, sendCreated, sendPaginated, sendSuccess } from '../../utils/response.js';
import * as experimentsService from './experiments.service.js';

export async function list(req, res, next) {
  try {
    const result = await experimentsService.listExperiments(req.user, req.query);
    return sendPaginated(res, result, 'Experiments retrieved');
  } catch (err) {
    return next(err);
  }
}

export async function create(req, res, next) {
  try {
    const data = await experimentsService.createExperiment(req.user, req.body);
    return sendCreated(res, data, 'Experiment created successfully');
  } catch (err) {
    return next(err);
  }
}

export async function getById(req, res, next) {
  try {
    const data = await experimentsService.getExperimentById(req.user, req.params.id);
    return sendSuccess(res, data, 'Experiment details retrieved');
  } catch (err) {
    return next(err);
  }
}

export async function update(req, res, next) {
  try {
    const data = await experimentsService.updateExperiment(req.user, req.params.id, req.body);
    return sendSuccess(res, data, 'Experiment updated successfully');
  } catch (err) {
    return next(err);
  }
}

export async function remove(req, res, next) {
  try {
    const data = await experimentsService.deleteExperiment(req.user, req.params.id);
    return sendSuccess(res, data, 'Experiment deleted successfully');
  } catch (err) {
    return next(err);
  }
}

export async function jobs(req, res, next) {
  try {
    const data = await experimentsService.getExperimentJobs(req.user, req.params.id);
    return sendSuccess(res, data, 'Experiment jobs retrieved');
  } catch (err) {
    return next(err);
  }
}

export async function results(req, res, next) {
  try {
    const data = await experimentsService.getExperimentResults(req.user, req.params.id);
    return sendSuccess(res, data, 'Experiment results retrieved');
  } catch (err) {
    return next(err);
  }
}

export async function compare(req, res, next) {
  try {
    const ids = req.query.ids
      ? String(req.query.ids)
          .split(',')
          .map((s) => Number.parseInt(s.trim(), 10))
          .filter((n) => Number.isInteger(n) && n > 0)
      : null;

    const data = await experimentsService.compareExperiments(req.user, {
      ids,
      intersectionId: req.query.intersection_id,
      scenario: req.query.scenario,
    });
    return sendSuccess(res, data, 'Experiment comparison retrieved');
  } catch (err) {
    return next(err);
  }
}

export async function compareById(req, res, next) {
  try {
    const data = await experimentsService.compareExperimentWithPeers(req.user, req.params.id);
    return sendSuccess(res, data, 'Experiment peer comparison retrieved');
  } catch (err) {
    return next(err);
  }
}

export async function run(req, res, next) {
  try {
    const data = await experimentsService.triggerExperimentRun(req.user, req.params.id, req.body);
    return sendAccepted(res, data, 'Experiment simulation job queued');
  } catch (err) {
    return next(err);
  }
}
