import api from './client';

export const authApi = {
  config: () => api.get('/auth/config').then((res) => res.data.data),
  requestOtp: (payload) => api.post('/auth/request-otp', payload).then((res) => res.data),
  verifyOtp: (payload) => api.post('/auth/verify-otp', payload).then((res) => res.data),
  register: (formData, registrationToken) =>
    api
      .post('/auth/register', formData, {
        headers: {
          Authorization: `Bearer ${registrationToken}`,
          'Content-Type': 'multipart/form-data',
        },
        timeout: 60000,
      })
      .then((res) => res.data),
  me: () => api.get('/auth/me').then((res) => res.data.data),
  logout: () => api.post('/auth/logout').then((res) => res.data),
  logoutAll: () => api.post('/auth/logout-all').then((res) => res.data),
};

export const profileApi = {
  me: () => api.get('/profile/me').then((res) => res.data.data),
  update: (payload) => api.patch('/profile/me', payload).then((res) => res.data),
  updatePreferences: (payload) => api.patch('/profile/preferences', payload).then((res) => res.data),
  uploadPhotos: (formData) =>
    api
      .post('/profile/photos', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 60000,
      })
      .then((res) => res.data),
  deletePhoto: (photoId) => api.delete(`/profile/photos/${photoId}`).then((res) => res.data),
  setPrimaryPhoto: (photoId) => api.patch(`/profile/photos/${photoId}/primary`).then((res) => res.data),
  boost: () => api.post('/profile/boost').then((res) => res.data),
  requestVerification: () => api.post('/profile/verification/request').then((res) => res.data),
  member: (userId) => api.get(`/members/${userId}`).then((res) => res.data.data),
};

export const discoveryApi = {
  feed: (params) => api.get('/discovery', { params }).then((res) => res.data.data),
  summary: () => api.get('/discovery/summary').then((res) => res.data.data),
};

export const likesApi = {
  received: () => api.get('/likes/received').then((res) => res.data.data),
  sent: () => api.get('/likes/sent').then((res) => res.data.data),
  counts: () => api.get('/likes/counts').then((res) => res.data.data),
  act: (userId, type) => api.post(`/likes/${userId}`, { type }).then((res) => res.data),
};

export const matchesApi = {
  list: () => api.get('/matches').then((res) => res.data.data),
  count: () => api.get('/matches/count').then((res) => res.data.data),
  unmatch: (matchId) => api.delete(`/matches/${matchId}`).then((res) => res.data),
};

export const conversationsApi = {
  list: () => api.get('/conversations').then((res) => res.data.data),
  get: (conversationId) => api.get(`/conversations/${conversationId}`).then((res) => res.data.data),
  messages: (conversationId, params) =>
    api.get(`/conversations/${conversationId}/messages`, { params }).then((res) => res.data.data),
  send: (conversationId, text) =>
    api.post(`/conversations/${conversationId}/messages`, { text }).then((res) => res.data.data),
  sendImage: (conversationId, formData) =>
    api
      .post(`/conversations/${conversationId}/images`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 60000,
      })
      .then((res) => res.data.data),
  markRead: (conversationId) =>
    api.post(`/conversations/${conversationId}/read`).then((res) => res.data.data),
  unreadCount: () => api.get('/conversations/unread-count').then((res) => res.data.data),
};

export const notificationsApi = {
  list: (params) => api.get('/notifications', { params }).then((res) => res.data.data),
  unreadCount: () => api.get('/notifications/unread-count').then((res) => res.data.data),
  markRead: (id) => api.patch(`/notifications/${id}/read`).then((res) => res.data.data),
  markAllRead: () => api.patch('/notifications/read-all').then((res) => res.data),
};

export const blocksApi = {
  list: () => api.get('/blocks').then((res) => res.data.data),
  block: (userId, reason) => api.post(`/blocks/${userId}`, { reason }).then((res) => res.data),
  unblock: (userId) => api.delete(`/blocks/${userId}`).then((res) => res.data),
};

export const reportsApi = {
  create: (payload) => api.post('/reports', payload).then((res) => res.data),
  mine: () => api.get('/reports/mine').then((res) => res.data.data),
};

export const subscriptionsApi = {
  plans: () => api.get('/subscriptions/plans').then((res) => res.data.data),
  me: () => api.get('/subscriptions/me').then((res) => res.data.data),
  interest: (plan) => api.post('/subscriptions/interest', { plan }).then((res) => res.data),
  checkout: () => api.post('/subscriptions/checkout').then((res) => res.data),
};

export const accountApi = {
  delete: (confirmation) => api.delete('/account', { data: { confirmation } }).then((res) => res.data),
};

export const adminApi = {
  stats: () => api.get('/admin/stats').then((res) => res.data.data),
  users: (params) => api.get('/admin/users', { params }).then((res) => res.data.data),
  user: (userId) => api.get(`/admin/users/${userId}`).then((res) => res.data.data),
  updateStatus: (userId, payload) =>
    api.patch(`/admin/users/${userId}/status`, payload).then((res) => res.data),
  updateVerification: (userId, status) =>
    api.patch(`/admin/users/${userId}/verification`, { status }).then((res) => res.data),
  updatePlan: (userId, payload) =>
    api.patch(`/admin/users/${userId}/plan`, payload).then((res) => res.data),
  reports: (params) => api.get('/admin/reports', { params }).then((res) => res.data.data),
  updateReport: (reportId, payload) =>
    api.patch(`/admin/reports/${reportId}`, payload).then((res) => res.data),
  photos: (params) => api.get('/admin/photos', { params }).then((res) => res.data.data),
  photoQueueCount: () => api.get('/admin/photos/queue-count').then((res) => res.data.data),
  reviewPhoto: (userId, photoId, status) =>
    api.patch(`/admin/photos/${userId}/${photoId}`, { status }).then((res) => res.data),
};
