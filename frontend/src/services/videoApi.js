import { apiClient } from './apiClient';

export const videoApi = {
  listVideos(query = {}) {
    return apiClient.get('/videos', { query });
  },

  getVideo(idOrCode) {
    return apiClient.get(`/videos/${encodeURIComponent(idOrCode)}`);
  },

  uploadVideo(file, { isSample = false, onProgress } = {}) {
    const formData = new FormData();
    formData.append('video', file);
    if (isSample) {
      formData.append('is_sample', 'true');
    }
    return apiClient.upload('/videos', formData, { onProgress });
  },

  deleteVideo(idOrCode) {
    return apiClient.delete(`/videos/${encodeURIComponent(idOrCode)}`);
  },

  analyzeVideo(idOrCode, params = {}) {
    return apiClient.post(`/videos/${encodeURIComponent(idOrCode)}/analyze`, params);
  },

  listAnalyses(idOrCode) {
    return apiClient.get(`/videos/${encodeURIComponent(idOrCode)}/analyses`);
  },

  getAnalysis(idOrCode, analysisId) {
    return apiClient.get(
      `/videos/${encodeURIComponent(idOrCode)}/analyses/${encodeURIComponent(analysisId)}`
    );
  },
};

export default videoApi;
