import { sendAccepted, sendPaginated, sendSuccess } from '../../utils/response.js';
import { defaultMlEngineService } from './mlEngine.service.js';

export function createMlEngineController(service = defaultMlEngineService) {
  return {
    async health(req, res, next) {
      try {
        const force = req.query.force === 'true';
        const status = await service.getHealth({ force });
        if (!status.ready) {
          return res.status(503).json({
            success: false,
            detail: status.error || 'Python ML Engine runtime is not ready',
            error_code: 'ML_RUNTIME_UNAVAILABLE',
            status: 503,
            data: status,
          });
        }
        return sendSuccess(res, status, 'Python ML Engine runtime is ready', 200);
      } catch (err) {
        return next(err);
      }
    },

    capabilities(_req, res) {
      return sendSuccess(res, service.getCapabilities(), 'ML Engine capabilities retrieved', 200);
    },

    async analyzeTraffic(req, res, next) {
      try {
        const data = await service.submitTrafficAnalysis(req.user, req.body);
        return sendAccepted(res, data, 'Traffic video analysis job queued');
      } catch (err) {
        return next(err);
      }
    },

    async optimizeGa(req, res, next) {
      try {
        const data = await service.submitGaOptimization(req.user, req.body);
        return sendAccepted(res, data, 'Genetic Algorithm optimization job queued');
      } catch (err) {
        return next(err);
      }
    },

    async optimizeRl(req, res, next) {
      try {
        const data = await service.submitRlOptimization(req.user, req.body);
        return sendAccepted(res, data, 'Reinforcement Learning training job queued');
      } catch (err) {
        return next(err);
      }
    },

    async evaluateController(req, res, next) {
      try {
        const data = await service.submitControllerEvaluation(req.user, req.body);
        return sendAccepted(res, data, 'Controller evaluation job queued');
      } catch (err) {
        return next(err);
      }
    },

    async compareControllers(req, res, next) {
      try {
        const data = await service.submitControllerComparison(req.user, req.body);
        return sendAccepted(res, data, 'Controller comparison benchmark job queued');
      } catch (err) {
        return next(err);
      }
    },

    async listJobs(req, res, next) {
      try {
        const result = await service.listJobs(req.user, req.query);
        return sendPaginated(res, result, 'ML background jobs retrieved');
      } catch (err) {
        return next(err);
      }
    },

    async getJob(req, res, next) {
      try {
        const data = await service.getJobById(req.user, req.params.id);
        return sendSuccess(res, data, 'ML background job status retrieved', 200);
      } catch (err) {
        return next(err);
      }
    },

    async cancelJob(req, res, next) {
      try {
        const data = await service.cancelJob(req.user, req.params.id);
        return sendSuccess(res, data, 'ML background job cancelled', 200);
      } catch (err) {
        return next(err);
      }
    },
  };
}
