import { sendSuccess } from '../../utils/response.js';
import * as dashboardService from './dashboard.service.js';

export async function overview(req, res, next) {
  try {
    const data = await dashboardService.getOverview(req.user, req.query);
    return sendSuccess(res, data, 'Dashboard overview retrieved', 200);
  } catch (err) {
    return next(err);
  }
}

export async function statistics(req, res, next) {
  try {
    const data = await dashboardService.getStatistics(req.user, req.query);
    return sendSuccess(res, data, 'Dashboard statistics retrieved', 200);
  } catch (err) {
    return next(err);
  }
}

export async function recentActivity(req, res, next) {
  try {
    const data = await dashboardService.getRecentActivity(req.user, req.query);
    return sendSuccess(res, data, 'Recent activity retrieved', 200);
  } catch (err) {
    return next(err);
  }
}
