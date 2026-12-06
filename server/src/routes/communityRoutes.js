import express from 'express';
import {
  createCommunity,
  decideJoinRequest,
  deleteMessage,
  getCommunity,
  getCommunityMeta,
  getCommunityStats,
  getJoinRequests,
  getMembers,
  getMessageImage,
  getMessages,
  getMyInvitations,
  getSentInvitations,
  getUnreadSummary,
  inviteCandidates,
  inviteMember,
  joinCommunity,
  leaveCommunity,
  listCommunities,
  markCommunityRead,
  removeMember,
  respondInvitation,
  revokeInvitation,
  sendImageMessage,
  sendMessage,
  transferOwnership,
  updateCommunity,
  updateMember,
  uploadCommunityAvatar,
  uploadCommunityCover,
} from '../controllers/communityController.js';
import { authenticate, authenticateMedia, requireOnboarding } from '../middleware/auth.js';
import { messageLimiter, uploadLimiter } from '../middleware/rateLimits.js';
import { uploadCommunityImage } from '../middleware/upload.js';

const router = express.Router();

// Community chat images are private to members. This route accepts the access
// token in the query string because an <img> element cannot set an auth header.
router.get('/:communityId/messages/:messageId/image', authenticateMedia, requireOnboarding, getMessageImage);

router.use(authenticate, requireOnboarding);

router.get('/meta', getCommunityMeta);
router.get('/unread', getUnreadSummary);
router.get('/invitations', getMyInvitations);
router.post('/invitations/:invitationId/respond', respondInvitation);
router.delete('/invitations/:invitationId', revokeInvitation);

router.get('/', listCommunities);
router.post('/', createCommunity);

router.get('/:communityId', getCommunity);
router.patch('/:communityId', updateCommunity);
router.post('/:communityId/avatar', uploadLimiter, uploadCommunityImage, uploadCommunityAvatar);
router.post('/:communityId/cover', uploadLimiter, uploadCommunityImage, uploadCommunityCover);

router.post('/:communityId/join', joinCommunity);
router.post('/:communityId/leave', leaveCommunity);
router.get('/:communityId/stats', getCommunityStats);

router.get('/:communityId/members', getMembers);
router.patch('/:communityId/members/:userId', updateMember);
router.delete('/:communityId/members/:userId', removeMember);
router.post('/:communityId/transfer-ownership', transferOwnership);

router.get('/:communityId/requests', getJoinRequests);
router.patch('/:communityId/requests/:requestId', decideJoinRequest);

router.get('/:communityId/invitations', getSentInvitations);
router.post('/:communityId/invitations', inviteMember);
router.get('/:communityId/invite-candidates', inviteCandidates);
router.delete('/:communityId/invitations/:invitationId', revokeInvitation);

router.get('/:communityId/messages', getMessages);
router.post('/:communityId/messages', messageLimiter, sendMessage);
router.post(
  '/:communityId/messages/image',
  uploadLimiter,
  messageLimiter,
  uploadCommunityImage,
  sendImageMessage
);
router.delete('/:communityId/messages/:messageId', deleteMessage);
router.post('/:communityId/read', markCommunityRead);

export default router;
