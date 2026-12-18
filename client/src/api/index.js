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
  streak: (conversationId) =>
    api.get(`/conversations/${conversationId}/streak`).then((res) => res.data.data.streak),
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

export const aiApi = {
  chat: () => api.get('/ai/chat').then((res) => res.data.data),
  send: (message) => api.post('/ai/chat', { message }).then((res) => res.data.data),
  clear: () => api.delete('/ai/chat').then((res) => res.data.data),
};

export const communitiesApi = {
  meta: () => api.get('/communities/meta').then((res) => res.data.data),
  list: (params) => api.get('/communities', { params }).then((res) => res.data.data),
  mine: (params) => api.get('/communities', { params: { ...params, scope: 'mine' } }).then((res) => res.data.data),
  detail: (communityId) => api.get(`/communities/${communityId}`).then((res) => res.data.data),
  unread: () => api.get('/communities/unread').then((res) => res.data.data),
  create: (payload) => api.post('/communities', payload).then((res) => res.data.data),
  update: (communityId, payload) =>
    api.patch(`/communities/${communityId}`, payload).then((res) => res.data.data),
  uploadAvatar: (communityId, formData) =>
    api
      .post(`/communities/${communityId}/avatar`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 60000,
      })
      .then((res) => res.data.data),
  uploadCover: (communityId, formData) =>
    api
      .post(`/communities/${communityId}/cover`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 60000,
      })
      .then((res) => res.data.data),
  join: (communityId, message) =>
    api.post(`/communities/${communityId}/join`, { message }).then((res) => res.data.data),
  leave: (communityId) => api.post(`/communities/${communityId}/leave`).then((res) => res.data),
  stats: (communityId) => api.get(`/communities/${communityId}/stats`).then((res) => res.data.data),
  streak: (communityId) =>
    api.get(`/communities/${communityId}/streak`).then((res) => res.data.data.streak),
  updateStreak: (communityId, payload) =>
    api.patch(`/communities/${communityId}/streak`, payload).then((res) => res.data.data.streak),
  checkIn: (communityId) =>
    api.post(`/communities/${communityId}/streak/check-in`).then((res) => res.data.data),
  completeChallenge: (communityId) =>
    api.post(`/communities/${communityId}/streak/challenge`).then((res) => res.data.data),
  appreciate: (communityId, payload) =>
    api.post(`/communities/${communityId}/streak/appreciation`, payload).then((res) => res.data.data),
  members: (communityId, params) =>
    api.get(`/communities/${communityId}/members`, { params }).then((res) => res.data.data),
  updateMember: (communityId, userId, payload) =>
    api.patch(`/communities/${communityId}/members/${userId}`, payload).then((res) => res.data.data),
  removeMember: (communityId, userId, ban = false) =>
    api
      .delete(`/communities/${communityId}/members/${userId}`, { params: { ban } })
      .then((res) => res.data),
  transferOwnership: (communityId, userId) =>
    api.post(`/communities/${communityId}/transfer-ownership`, { userId }).then((res) => res.data),
  requests: (communityId, params) =>
    api.get(`/communities/${communityId}/requests`, { params }).then((res) => res.data.data),
  decideRequest: (communityId, requestId, action) =>
    api.patch(`/communities/${communityId}/requests/${requestId}`, { action }).then((res) => res.data.data),
  invitations: () => api.get('/communities/invitations').then((res) => res.data.data),
  respondInvitation: (invitationId, action) =>
    api.post(`/communities/invitations/${invitationId}/respond`, { action }).then((res) => res.data.data),
  sentInvitations: (communityId) =>
    api.get(`/communities/${communityId}/invitations`).then((res) => res.data.data),
  invite: (communityId, payload) =>
    api.post(`/communities/${communityId}/invitations`, payload).then((res) => res.data.data),
  revokeInvitation: (invitationId) =>
    api.delete(`/communities/invitations/${invitationId}`).then((res) => res.data),
  inviteCandidates: (communityId, params) =>
    api.get(`/communities/${communityId}/invite-candidates`, { params }).then((res) => res.data.data),
  gifts: (communityId, params) =>
    api.get(`/communities/${communityId}/gifts`, { params }).then((res) => res.data.data),
  messages: (communityId, params) =>
    api.get(`/communities/${communityId}/messages`, { params }).then((res) => res.data.data),
  sendMessage: (communityId, text) =>
    api.post(`/communities/${communityId}/messages`, { text }).then((res) => res.data.data),
  sendImage: (communityId, formData) =>
    api
      .post(`/communities/${communityId}/messages/image`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 60000,
      })
      .then((res) => res.data.data),
  deleteMessage: (communityId, messageId) =>
    api.delete(`/communities/${communityId}/messages/${messageId}`).then((res) => res.data),
  markRead: (communityId) => api.post(`/communities/${communityId}/read`).then((res) => res.data.data),
};

export const storiesApi = {
  meta: () => api.get('/stories/meta').then((res) => res.data.data),
  tray: () => api.get('/stories/tray').then((res) => res.data.data),
  audienceOptions: () => api.get('/stories/audience-options').then((res) => res.data.data),
  get: (storyId) => api.get(`/stories/${storyId}`).then((res) => res.data.data),
  create: (formData) =>
    api
      .post('/stories', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 90000,
      })
      .then((res) => res.data),
  view: (storyId) => api.post(`/stories/${storyId}/view`).then((res) => res.data.data),
  react: (storyId, emoji) =>
    api.post(`/stories/${storyId}/reactions`, { emoji }).then((res) => res.data),
  reply: (storyId, text) =>
    api.post(`/stories/${storyId}/replies`, { text }).then((res) => res.data),
  insights: (storyId) => api.get(`/stories/${storyId}/insights`).then((res) => res.data.data),
  remove: (storyId) => api.delete(`/stories/${storyId}`).then((res) => res.data),
};

export const notificationsApi = {
  list: (params) => api.get('/notifications', { params }).then((res) => res.data.data),
  unreadCount: () => api.get('/notifications/unread-count').then((res) => res.data.data),
  markRead: (id) => api.patch(`/notifications/${id}/read`).then((res) => res.data.data),
  markAllRead: () => api.patch('/notifications/read-all').then((res) => res.data),
};

export const walletApi = {
  overview: () => api.get('/wallet').then((res) => res.data.data),
  transactions: (params) => api.get('/wallet/transactions', { params }).then((res) => res.data.data),
  purchases: (params) => api.get('/wallet/purchases', { params }).then((res) => res.data.data),
  createPurchase: (packageKey) =>
    api.post('/wallet/purchases', { packageKey }).then((res) => res.data.data),
  verifyPurchase: (reference) =>
    api.get(`/wallet/purchases/${reference}/verify`).then((res) => res.data.data),
  completeSandbox: (reference) =>
    api.post(`/wallet/purchases/${reference}/sandbox-complete`).then((res) => res.data.data),
};

export const giftsApi = {
  catalog: () => api.get('/gifts/catalog').then((res) => res.data.data),
  recipients: (params) => api.get('/gifts/recipients', { params }).then((res) => res.data.data),
  summary: () => api.get('/gifts/summary').then((res) => res.data.data),
  sent: (params) => api.get('/gifts/sent', { params }).then((res) => res.data.data),
  received: (params) => api.get('/gifts/received', { params }).then((res) => res.data.data),
  send: (payload) => api.post('/gifts', payload).then((res) => res.data.data),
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
  gifts: () => api.get('/admin/gifts').then((res) => res.data.data),
  createGift: (payload) => api.post('/admin/gifts', payload).then((res) => res.data),
  updateGift: (giftId, payload) =>
    api.patch(`/admin/gifts/${giftId}`, payload).then((res) => res.data),
};
