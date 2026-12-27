import { apiClient } from './apiClient';

export const authApi = {
  register({ name, email, password }) {
    return apiClient.post(
      '/auth/register',
      { name, email, password },
      { skipAuth: true }
    );
  },

  login({ email, password, remember = false }) {
    return apiClient.post(
      '/auth/login',
      { email, password, remember },
      { skipAuth: true }
    );
  },

  logout() {
    return apiClient.post('/auth/logout', {});
  },

  getMe() {
    return apiClient.get('/auth/me');
  },

  getProfile() {
    return apiClient.get('/users/profile');
  },

  updateProfile(payload) {
    return apiClient.patch('/users/profile', payload);
  },

  changePassword({ current_password, new_password }) {
    return apiClient.patch('/users/change-password', {
      current_password,
      new_password,
    });
  },

  listUsers(query = {}) {
    return apiClient.get('/users', { query });
  },

  updateUserStatus(id, isActive) {
    return apiClient.patch(`/users/${id}/status`, { is_active: Boolean(isActive) });
  },
};

export default authApi;
