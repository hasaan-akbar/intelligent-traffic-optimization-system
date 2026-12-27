import { sendCreated, sendPaginated, sendSuccess } from '../../utils/response.js';
import * as intersectionsService from './intersections.service.js';

export async function list(req, res, next) {
  try {
    const result = await intersectionsService.listIntersections(req.query);
    return sendPaginated(res, result, 'Intersections retrieved');
  } catch (err) {
    return next(err);
  }
}

export async function getById(req, res, next) {
  try {
    const data = await intersectionsService.getIntersectionById(req.params.id);
    return sendSuccess(res, data, 'Intersection details retrieved');
  } catch (err) {
    return next(err);
  }
}

export async function create(req, res, next) {
  try {
    const data = await intersectionsService.createIntersection(req.user, req.body);
    return sendCreated(res, data, 'Intersection created successfully');
  } catch (err) {
    return next(err);
  }
}

export async function update(req, res, next) {
  try {
    const data = await intersectionsService.updateIntersection(req.user, req.params.id, req.body);
    return sendSuccess(res, data, 'Intersection updated successfully');
  } catch (err) {
    return next(err);
  }
}

export async function updateStatus(req, res, next) {
  try {
    const data = await intersectionsService.updateIntersectionStatus(
      req.user,
      req.params.id,
      req.body
    );
    return sendSuccess(res, data, 'Intersection status updated');
  } catch (err) {
    return next(err);
  }
}

export async function remove(req, res, next) {
  try {
    const data = await intersectionsService.deleteIntersection(req.user, req.params.id);
    return sendSuccess(res, data, 'Intersection deleted successfully');
  } catch (err) {
    return next(err);
  }
}

export async function listExperiments(req, res, next) {
  try {
    const result = await intersectionsService.getIntersectionExperiments(
      req.user,
      req.params.id,
      req.query
    );
    return sendPaginated(res, result, 'Intersection experiments retrieved');
  } catch (err) {
    return next(err);
  }
}

export async function listMetrics(req, res, next) {
  try {
    const data = await intersectionsService.getIntersectionMetrics(req.user, req.params.id);
    return sendSuccess(res, data, 'Intersection simulation metrics retrieved');
  } catch (err) {
    return next(err);
  }
}
