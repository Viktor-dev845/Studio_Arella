import { Router, Request, Response, NextFunction } from 'express';
import passport from '../middleware/passport';
import { upload, avatarUpload } from '../middleware/upload';
import { authenticate, optionalAuthenticate } from '../middleware/auth';
import { otpGuessLimiter, otpRequestLimiter, authLimiter, chatLimiter } from '../middleware/rateLimit';

// Auth
import { register, login, getMe, updateProfile, uploadAvatar, changePassword, deleteAccount, becomeScreenOwner, verifyEmail, resendVerification, forgotPassword, resetPassword, acceptTerms, markTourSeen, setup2FA, verifySetup2FA, disable2FA, verify2FALogin, getSessions, revokeSession, revokeAllOtherSessions, updateNotificationPreferences, updateDisplayPreferences } from '../controllers/authController';
import { getExchangeRates } from '../controllers/exchangeRateController';
import { googleCallback, googleOneTap } from '../controllers/googleAuthController';
import { submitLead, getLeads, deleteLead } from '../controllers/leadController';
import { subscribeNewsletter } from '../controllers/newsletterController';


// Features
import { getCampaigns, getCampaign, createCampaign, updateCampaign, deleteCampaign, fundCampaignWallet } from '../controllers/campaignController';
import {
  getBookings,
  getBookingSlots,
  createBooking,
  cancelBooking,
  extendBooking,
  reserveSlots
} from '../controllers/bookingController';
import { getAds, createAd, updateAd, deleteAd, getAdminReviewQueue, reviewAd } from '../controllers/adController';
import { getScreens, createScreen, updateScreen, deleteScreen } from '../controllers/screenController';
import { getBalance, getTransactions, getTotalRevenue } from '../controllers/financeController';
import { getDashboardStats, getHourlyAnalytics, getAdvertiserProofOfPlay } from '../controllers/analyticsController';
import { getPlatformStats, getAllUsers, getAllBookings, getAdminBookingDetails, updateAdminBookingStatus, deleteAdminBooking, getAllCampaigns, getCampaignDetails, getAllScreens, updateUserRole, getAllTransactions, getAllPodcastBookings, adjustUserCredits, updatePodcastBookingStatus, getUserDetails, deleteUser, getUserTransactions } from '../controllers/adminController';
import { getPlans, getBaseRate } from '../controllers/pricingController';
import { initializePayment, initializeCreditPayment, initializeCardLinking, verifyPayment, monnifyWebhook, devBypassPayment, payFromWallet, createReservedAccount, getSavedCards, deleteSavedCard, chargeCard, submitChargeOtp, chargeAuthorization, fundCampaignCharge, fundCampaignChargeAuthorization, topupCharge, topupChargeAuthorization, addCardVerification } from '../controllers/paymentController';
import { getNotifications, markRead, markAllRead, deleteNotification, getUnreadCount } from '../controllers/notificationController';
import { submitCreativeRequest, getMyCreativeRequests, getAllCreativeRequests, updateCreativeRequestStatus, sendCreativeRequestInvoice } from '../controllers/creativeController';
import { submitTicket, getMyTickets } from '../controllers/supportController';
import { getAvailability, reserveSlot, reserveSeries, paySeriesFromWallet, getMyBookings, extendPodcastBooking, cancelPodcastBooking } from '../controllers/podcastController';
import { createShow, getShow, getAllShows, getMyShows, createEpisode } from '../controllers/podcastShowController';
import { sendChatMessage } from '../controllers/chatController';
import { createReview } from '../controllers/reviewController';
import { getFavorites, addFavorite, removeFavorite } from '../controllers/favoriteController';
import { globalSearch } from '../controllers/searchController';
import { followUser, unfollowUser, getFollowers, getFollowing } from '../controllers/followController';
import { getBlogPosts, getBlogPost, likeBlogPost, unlikeBlogPost, shareBlogPost, createBlogPost, updateBlogPost, deleteBlogPost, getAllBlogPostsAdmin } from '../controllers/blogController';

// ── Creator Space Controllers ────────────────────────────────────────────────
import {
  getFeed,
  getTrending,
  getBookmarkedContent,
  getContentById,
  createContent,
  toggleLikeContent,
  toggleBookmark,
  getContentComments,
  addContentComment,
  purchasePremiumContent
} from '../controllers/creatorContentController';
import {
  getMembershipPlans,
  subscribeMembership,
  getMySubscriptions,
  cancelSubscription,
  getCreatorMembers
} from '../controllers/creatorMembershipController';
import {
  getLiveExperiences,
  getLiveExperienceById,
  joinLiveExperience,
  getLiveMessages,
  sendLiveMessage,
  likeLiveMessage
} from '../controllers/creatorLiveController';
import {
  getConversations,
  getConversationMessages,
  sendDirectMessage
} from '../controllers/creatorDirectMessageController';
import {
  getCreatorWallet,
  updateBankDetails,
  sendTip,
  requestPayout,
  getPayoutHistory,
  upgradeCreatorPro
} from '../controllers/creatorWalletController';

import pool from '../db/pool';

const router = Router();

// ── Podcast studio bookings (renting the physical studio) ─────────────────────
router.get('/podcasts/availability', getAvailability);
router.post('/podcasts/reserve', authenticate, reserveSlot);
router.post('/podcasts/reserve-series', authenticate, reserveSeries);
router.put('/podcasts/series/:seriesId/pay', authenticate, paySeriesFromWallet);
router.get('/podcasts/my-bookings', authenticate, getMyBookings);
router.put('/podcasts/:id/extend', authenticate, extendPodcastBooking);
router.put('/podcasts/:id/cancel', authenticate, cancelPodcastBooking);

// ── Reviews ───────────────────────────────────────────────────────────────────
router.post('/reviews', authenticate, createReview);

// ── Podcast content (shows a creator publishes + their episodes) ──────────────
router.post('/shows', authenticate, upload.fields([{ name: 'cover', maxCount: 1 }]), createShow);
router.get('/shows', getAllShows);
router.get('/shows/mine', authenticate, getMyShows);
router.get('/shows/:id', getShow);
router.post('/shows/:id/episodes', authenticate, upload.fields([{ name: 'cover', maxCount: 1 }, { name: 'audio', maxCount: 1 }]), createEpisode);

// ── Favorites (starred pages) ──────────────────────────────────────────────────
router.get('/favorites', authenticate, getFavorites);
router.post('/favorites', authenticate, addFavorite);
router.delete('/favorites', authenticate, removeFavorite);

router.get('/follows/followers', authenticate, getFollowers);
router.get('/follows/following', authenticate, getFollowing);
router.post('/follows/:userId', authenticate, followUser);
router.delete('/follows/:userId', authenticate, unfollowUser);

router.get('/blog/posts', optionalAuthenticate, getBlogPosts);
router.get('/blog/posts/admin', authenticate, getAllBlogPostsAdmin);
router.get('/blog/posts/:id', optionalAuthenticate, getBlogPost);
router.post('/blog/posts', authenticate, createBlogPost);
router.put('/blog/posts/:id', authenticate, updateBlogPost);
router.delete('/blog/posts/:id', authenticate, deleteBlogPost);
router.post('/blog/posts/:id/like', optionalAuthenticate, likeBlogPost);
router.delete('/blog/posts/:id/like', optionalAuthenticate, unlikeBlogPost);
router.post('/blog/posts/:id/share', optionalAuthenticate, shareBlogPost);

// ── Global search ────────────────────────────────────────────────────────────
router.get('/search', authenticate, globalSearch);

// ── Arella AI chat ──────────────────────────────────────────────────────────
router.post('/chat', authenticate, chatLimiter, sendChatMessage);

// ── Auth ──────────────────────────────────────────────────────────────────────
router.post('/auth/register', authLimiter, register);
router.post('/auth/login', authLimiter, login);
router.get('/auth/me', authenticate, getMe);
router.put('/auth/profile', authenticate, updateProfile);
router.put('/auth/avatar', authenticate, (req, res, next) => {
  // Multer throws outside the normal Express flow — no global error handler
  // exists in this app, so without catching it here a bad file (too large,
  // wrong type) would fall through to Express's default HTML error page
  // instead of the clean JSON error the frontend expects.
  avatarUpload.single('avatar')(req, res, (err: any) => {
    if (err) { res.status(400).json({ message: err.message || 'Upload failed' }); return; }
    next();
  });
}, uploadAvatar);
router.put('/auth/password', authenticate, changePassword);
router.delete('/auth/account', authenticate, deleteAccount);
router.post('/auth/become-screen-owner', authenticate, becomeScreenOwner);

router.post('/auth/2fa/setup', authenticate, setup2FA);
router.post('/auth/2fa/verify-setup', authenticate, verifySetup2FA);
router.post('/auth/2fa/disable', authenticate, disable2FA);
router.post('/auth/2fa/login-verify', verify2FALogin);

router.get('/auth/sessions', authenticate, getSessions);
router.delete('/auth/sessions/all', authenticate, revokeAllOtherSessions);
router.delete('/auth/sessions/:id', authenticate, revokeSession);

router.put('/auth/notification-preferences', authenticate, updateNotificationPreferences);
router.put('/auth/display-preferences', authenticate, updateDisplayPreferences);
router.get('/exchange-rates', authenticate, getExchangeRates);
router.post('/auth/verify-email', authenticate, otpGuessLimiter, verifyEmail);
router.post('/auth/resend-verification', otpRequestLimiter, resendVerification);
router.post('/auth/forgot-password', otpRequestLimiter, forgotPassword);
router.post('/auth/reset-password', otpGuessLimiter, resetPassword);
router.post('/auth/accept-terms', authenticate, acceptTerms);
router.post('/auth/tour-seen', authenticate, markTourSeen);

// ── Google OAuth ──────────────────────────────────────────────────────────────
router.get('/auth/google', passport.authenticate('google', { scope: ['profile', 'email'], prompt: 'select_account' }));
router.get('/auth/google/callback',
  passport.authenticate('google', { failureRedirect: '/auth/login', session: false }),
  googleCallback
);
// One Tap: verifies the credential JWT posted directly from the browser
router.post('/auth/google/one-tap', googleOneTap);

// ── Dashboard & analytics ─────────────────────────────────────────────────────
router.get('/dashboard/stats', authenticate, getDashboardStats);
router.get('/analytics/hourly', authenticate, getHourlyAnalytics);
router.get('/analytics/proof-of-play', authenticate, getAdvertiserProofOfPlay);

// ── Campaigns ─────────────────────────────────────────────────────────────────
router.get('/campaigns', authenticate, getCampaigns);
router.get('/campaigns/:id', authenticate, getCampaign);
router.post('/campaigns', authenticate, createCampaign);
router.put('/campaigns/:id', authenticate, updateCampaign);
router.delete('/campaigns/:id', authenticate, deleteCampaign);

// ── Bookings ──────────────────────────────────────────────────────────────────
router.get('/bookings/slots', getBookingSlots);
router.post('/bookings/reserve', authenticate, reserveSlots);
router.get('/bookings', authenticate, getBookings);
router.post('/bookings', authenticate, createBooking);
router.put('/bookings/:id/cancel', authenticate, cancelBooking);
router.put('/bookings/:id/extend', authenticate, extendBooking);

// ── Ads / Creatives ───────────────────────────────────────────────────────────
router.get('/ads', authenticate, getAds);
router.post('/ads', authenticate, upload.single('file'), createAd);
router.put('/ads/:id', authenticate, updateAd);
router.delete('/ads/:id', authenticate, deleteAd);

// Admin creative review
router.get('/ads/review-queue', authenticate, getAdminReviewQueue);
router.put('/ads/:id/review', authenticate, reviewAd);

// ── Screens ───────────────────────────────────────────────────────────────────
router.get('/screens', authenticate, getScreens);
router.post('/screens', authenticate, createScreen);
router.put('/screens/:id', authenticate, updateScreen);
router.delete('/screens/:id', authenticate, deleteScreen);

// ── Finances ──────────────────────────────────────────────────────────────────
router.get('/finances/balance', authenticate, getBalance);
router.get('/finances/transactions', authenticate, getTransactions);
router.get('/finances/revenue', authenticate, getTotalRevenue);

// ── Plans ─────────────────────────────────────────────────────────────────────
router.get('/pricing/plans', getPlans);
router.get('/pricing/rate', getBaseRate);

// ── Payments ──────────────────────────────────────────────────────────────────
router.post('/payments/initialize', authenticate, initializePayment);
router.post('/payments/dev-bypass', authenticate, devBypassPayment);
router.post('/payments/wallet', authenticate, payFromWallet);
router.post('/payments/initialize-credits', authenticate, initializeCreditPayment);
router.get('/payments/verify/:reference', authenticate, verifyPayment);
router.post('/payments/webhook/monnify', monnifyWebhook); // No auth — Monnify signs with HMAC
router.post('/payments/reserved-account', authenticate, createReservedAccount);
router.get('/payments/cards', authenticate, getSavedCards);
router.delete('/payments/cards/:id', authenticate, deleteSavedCard);
router.post('/payments/charge', authenticate, chargeCard);
router.post('/payments/charge/submit-otp', authenticate, submitChargeOtp);
router.post('/payments/charge-authorization', authenticate, chargeAuthorization);
router.post('/campaigns/:id/fund/wallet', authenticate, fundCampaignWallet);
router.post('/campaigns/:id/fund/charge', authenticate, fundCampaignCharge);
router.post('/campaigns/:id/fund/charge-authorization', authenticate, fundCampaignChargeAuthorization);
router.post('/payments/topup/charge', authenticate, topupCharge);
router.post('/payments/topup/charge-authorization', authenticate, topupChargeAuthorization);
router.post('/payments/cards/init-link', authenticate, initializeCardLinking);
router.post('/payments/cards/add', authenticate, addCardVerification);

// ── Creative requests ─────────────────────────────────────────────────────────
router.post('/creative-requests', authenticate, submitCreativeRequest);
router.get('/creative-requests/mine', authenticate, getMyCreativeRequests);
router.get('/creative-requests/all', authenticate, getAllCreativeRequests);
router.put('/creative-requests/:id/status', authenticate, updateCreativeRequestStatus);
router.post('/creative-requests/:id/invoice', authenticate, sendCreativeRequestInvoice);

router.post('/support/tickets', authenticate, submitTicket);
router.get('/support/tickets/mine', authenticate, getMyTickets);

// ── Notifications ────────────────────────────────────────────────────────────
router.get('/notifications', authenticate, getNotifications);
router.get('/notifications/unread', authenticate, getUnreadCount);
router.put('/notifications/read-all', authenticate, markAllRead);
router.put('/notifications/:id/read', authenticate, markRead);
router.delete('/notifications/:id', authenticate, deleteNotification);

// ── Admin ─────────────────────────────────────────────────────────────────────
router.get('/admin/stats', authenticate, getPlatformStats);
router.get('/admin/users', authenticate, getAllUsers);
router.get('/admin/users/:id', authenticate, getUserDetails);
router.delete('/admin/users/:id', authenticate, deleteUser);
router.get('/admin/users/:id/transactions', authenticate, getUserTransactions);
router.put('/admin/users/:id/role', authenticate, updateUserRole);
router.put('/admin/users/:id/credits', authenticate, adjustUserCredits);
router.get('/admin/bookings', authenticate, getAllBookings);
router.get('/admin/bookings/:id', authenticate, getAdminBookingDetails);
router.put('/admin/bookings/:id/status', authenticate, updateAdminBookingStatus);
router.delete('/admin/bookings/:id', authenticate, deleteAdminBooking);
router.get('/admin/podcasts', authenticate, getAllPodcastBookings);
router.put('/admin/podcasts/:id/status', authenticate, updatePodcastBookingStatus);
router.get('/admin/campaigns', authenticate, getAllCampaigns);
router.get('/admin/campaigns/:id', authenticate, getCampaignDetails);
router.get('/admin/screens', authenticate, getAllScreens);
router.get('/admin/transactions', authenticate, getAllTransactions);


// Ad Leads
router.post('/leads', submitLead);
router.get('/leads/admin', authenticate, getLeads);
router.delete('/leads/admin/:id', authenticate, deleteLead);

// Newsletter
router.post('/newsletter', subscribeNewsletter);

// ── Creator Space: Content & Feed ────────────────────────────────────────────
router.get('/content/feed', optionalAuthenticate, getFeed);
router.get('/content/trending', getTrending);
router.get('/content/bookmarks', authenticate, getBookmarkedContent);
router.get('/content/:id', optionalAuthenticate, getContentById);
router.post('/content', authenticate, createContent);
router.post('/content/:id/like', authenticate, toggleLikeContent);
router.post('/content/:id/bookmark', authenticate, toggleBookmark);
router.get('/content/:id/comments', optionalAuthenticate, getContentComments);
router.post('/content/:id/comments', authenticate, addContentComment);

router.post('/content/:id/purchase', authenticate, purchasePremiumContent);

// ── Creator Space: Memberships & Subscriptions ──────────────────────────────
router.get('/memberships/plans', optionalAuthenticate, getMembershipPlans);
router.get('/memberships/plans/:creatorId', optionalAuthenticate, getMembershipPlans);
router.post('/memberships/subscribe', authenticate, subscribeMembership);
router.get('/memberships/my-subscriptions', authenticate, getMySubscriptions);
router.post('/memberships/:id/cancel', authenticate, cancelSubscription);
router.get('/memberships/creator-members', authenticate, getCreatorMembers);

// ── Creator Space: Live Experiences / Stream Rooms ──────────────────────────
router.get('/live-experiences', optionalAuthenticate, getLiveExperiences);
router.get('/live-experiences/:id', optionalAuthenticate, getLiveExperienceById);
router.post('/live-experiences/:id/join', authenticate, joinLiveExperience);
router.get('/live-experiences/:id/messages', optionalAuthenticate, getLiveMessages);
router.post('/live-experiences/:id/messages', authenticate, sendLiveMessage);
router.post('/live-experiences/messages/:messageId/like', authenticate, likeLiveMessage);

// ── Creator Space: Direct Messages (1-on-1 Chat) ─────────────────────────────
router.get('/chats/conversations', optionalAuthenticate, getConversations);
router.get('/chats/:contactId/messages', optionalAuthenticate, getConversationMessages);
router.post('/chats/:contactId/messages', authenticate, sendDirectMessage);

// ── Creator Space: Wallet, Tips, Pro & Payouts ──────────────────────────────
router.get('/creator/wallet', authenticate, getCreatorWallet);
router.put('/creator/wallet/bank', authenticate, updateBankDetails);
router.post('/creator/tips', authenticate, sendTip);
router.post('/creator/payout', authenticate, requestPayout);
router.get('/creator/payouts', authenticate, getPayoutHistory);
router.post('/creator/pro/upgrade', authenticate, upgradeCreatorPro);

export default router;
