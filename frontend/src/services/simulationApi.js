import { apiClient } from './apiClient';

export const simulationApi = {
  // System & ML Engine Health
  getSystemHealth() {
    return apiClient.get('/health', { skipAuth: true });
  },

  getMlHealth() {
    return apiClient.get('/ml/health');
  },

  getMlCapabilities() {
    return apiClient.get('/ml/capabilities');
  },

  // Intersections
  listIntersections(query = {}) {
    return apiClient.get('/intersections', { query });
  },

  getIntersection(idOrCode) {
    return apiClient.get(`/intersections/${encodeURIComponent(idOrCode)}`);
  },

  createIntersection(payload) {
    return apiClient.post('/intersections', payload);
  },

  updateIntersection(idOrCode, payload) {
    return apiClient.patch(`/intersections/${encodeURIComponent(idOrCode)}`, payload);
  },

  updateIntersectionStatus(idOrCode, status) {
    return apiClient.patch(`/intersections/${encodeURIComponent(idOrCode)}/status`, { status });
  },

  deleteIntersection(idOrCode) {
    return apiClient.delete(`/intersections/${encodeURIComponent(idOrCode)}`);
  },

  getIntersectionExperiments(idOrCode) {
    return apiClient.get(`/intersections/${encodeURIComponent(idOrCode)}/experiments`);
  },

  getIntersectionMetrics(idOrCode) {
    return apiClient.get(`/intersections/${encodeURIComponent(idOrCode)}/metrics`);
  },

  // ML Engine Jobs & Execution
  submitGaOptimization(payload) {
    return apiClient.post('/ml/optimization/ga', payload);
  },

  submitRlOptimization(payload) {
    return apiClient.post('/ml/optimization/rl', payload);
  },

  submitControllerEvaluation(payload) {
    return apiClient.post('/ml/evaluation/controller', payload);
  },

  submitControllerComparison(payload) {
    return apiClient.post('/ml/evaluation/compare', payload);
  },

  listJobs(query = {}) {
    return apiClient.get('/ml/jobs', { query });
  },

  getJob(jobId) {
    return apiClient.get(`/ml/jobs/${encodeURIComponent(jobId)}`);
  },

  cancelJob(jobId) {
    return apiClient.post(`/ml/jobs/${encodeURIComponent(jobId)}/cancel`, {});
  },

  // Optimization Results (GA / RL / Comparison)
  listGaRuns(query = {}) {
    return apiClient.get('/optimization/ga', { query });
  },

  getGaRun(idOrCode) {
    return apiClient.get(`/optimization/ga/${encodeURIComponent(idOrCode)}`);
  },

  listRlModels(query = {}) {
    return apiClient.get('/optimization/rl', { query });
  },

  getRlModel(idOrCode) {
    return apiClient.get(`/optimization/rl/${encodeURIComponent(idOrCode)}`);
  },

  compareOptimization(query = {}) {
    return apiClient.get('/optimization/compare', { query });
  },
};

export default simulationApi;
