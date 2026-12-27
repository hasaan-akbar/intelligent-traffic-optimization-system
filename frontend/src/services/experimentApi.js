import { apiClient } from './apiClient';

export const experimentApi = {
  // Dashboard Analytics
  getDashboardOverview(query = {}) {
    return apiClient.get('/dashboard/overview', { query });
  },

  getDashboardSummary(query = {}) {
    return apiClient.get('/dashboard/summary', { query });
  },

  getDashboardStatistics(query = {}) {
    return apiClient.get('/dashboard/statistics', { query });
  },

  getDashboardRecentActivity(query = {}) {
    return apiClient.get('/dashboard/recent-activity', { query });
  },

  // Experiments CRUD & Execution
  listExperiments(query = {}) {
    return apiClient.get('/experiments', { query });
  },

  createExperiment(payload) {
    return apiClient.post('/experiments', payload);
  },

  getExperiment(idOrCode) {
    return apiClient.get(`/experiments/${encodeURIComponent(idOrCode)}`);
  },

  updateExperiment(idOrCode, payload) {
    return apiClient.patch(`/experiments/${encodeURIComponent(idOrCode)}`, payload);
  },

  deleteExperiment(idOrCode) {
    return apiClient.delete(`/experiments/${encodeURIComponent(idOrCode)}`);
  },

  runExperiment(idOrCode, payload = {}) {
    return apiClient.post(`/experiments/${encodeURIComponent(idOrCode)}/run`, payload);
  },

  getExperimentJobs(idOrCode) {
    return apiClient.get(`/experiments/${encodeURIComponent(idOrCode)}/jobs`);
  },

  getExperimentResults(idOrCode) {
    return apiClient.get(`/experiments/${encodeURIComponent(idOrCode)}/results`);
  },

  getExperimentMetrics(idOrCode) {
    return apiClient.get(`/experiments/${encodeURIComponent(idOrCode)}/metrics`);
  },

  compareExperimentById(idOrCode) {
    return apiClient.get(`/experiments/${encodeURIComponent(idOrCode)}/compare`);
  },

  compareExperiments(query = {}) {
    return apiClient.get('/experiments/compare', { query });
  },
};

export default experimentApi;
