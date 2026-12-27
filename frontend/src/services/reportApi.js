import { apiClient } from './apiClient';

export const reportApi = {
  listReports(query = {}) {
    return apiClient.get('/reports', { query });
  },

  generateReport(payload) {
    return apiClient.post('/reports', payload);
  },

  getReport(idOrCode) {
    return apiClient.get(`/reports/${encodeURIComponent(idOrCode)}`);
  },

  downloadReport(idOrCode) {
    return apiClient.download(`/reports/${encodeURIComponent(idOrCode)}/download`);
  },

  deleteReport(idOrCode) {
    return apiClient.delete(`/reports/${encodeURIComponent(idOrCode)}`);
  },

  triggerBrowserDownload({ blob, filename }) {
    const objectUrl = window.URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = filename || 'itsos_report';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.URL.revokeObjectURL(objectUrl);
  },
};

export default reportApi;
