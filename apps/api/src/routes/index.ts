import fs from 'node:fs';
import { Router } from 'express';
import multer from 'multer';
import {
  demoLoginController,
  getCsrfController,
  googleAuthController,
  loginController,
  logoutAllController,
  logoutController,
  refreshController,
  registerController,
} from '../controllers/authController.js';
import {
  applyReferralController,
  deleteAccountController,
  exportUserDataController,
  getBadgesController,
  getCurrentUserController,
  getDashboardController,
  getLeaderboardController,
  getLedgerController,
  markNotificationsReadController,
  updateProfileController,
} from '../controllers/userController.js';
import {
  atsScoreController,
  coachChatSseController,
  createShareLinkController,
  finishInterviewController,
  generateQuestionsController,
  getActiveInterviewController,
  getInterviewReportController,
  getInterviewsController,
  getPublicSharedReportController,
  jdMatchController,
  pauseInterviewController,
  resumeInterviewController,
  revokeShareLinkController,
  rewriteAnswerController,
  studyPlanController,
  submitAnswerController,
  uploadResumeController,
} from '../controllers/interviewController.js';
import {
  createPaymentOrderController,
  downloadReceiptController,
  getPaymentHistoryController,
  getPlansController,
  paymentWebhookController,
  redeemPromoController,
  verifyPaymentController,
} from '../controllers/paymentController.js';
import { runCodeController } from '../controllers/codeController.js';
import { transcribeAudioController } from '../controllers/speechController.js';
import {
  adminAdjustCreditsController,
  adminCreatePromoController,
  adminDeleteKnowledgeController,
  adminGetSettingsController,
  adminListAuditLogsController,
  adminListKnowledgeController,
  adminListPaymentsController,
  adminListPromosController,
  adminListUsersController,
  adminLlmUsageController,
  adminMarkRefundController,
  adminOverviewController,
  adminReembedKnowledgeController,
  adminUpdateRoleController,
  adminUpdateSettingsController,
  adminUpsertKnowledgeController,
} from '../controllers/adminController.js';
import { isAuth, optionalAuth, requireAdmin } from '../middleware/auth.js';
import { aiLimiter, authLimiter, paymentLimiter, uploadLimiter } from '../middleware/rateLimit.js';
import { generateTempFilename, TEMP_UPLOAD_DIR } from '../services/resumeService.js';

const resumeStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(TEMP_UPLOAD_DIR, { recursive: true });
    cb(null, TEMP_UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    cb(null, generateTempFilename(file.originalname));
  },
});

const uploadResumeMiddleware = multer({
  storage: resumeStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
});

const uploadAudioMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

export const apiRouter = Router();

// ============================================================
// 11 BASELINE ENDPOINTS (Exact path & semantic compatibility)
// ============================================================
apiRouter.post('/auth/google', authLimiter, googleAuthController);
apiRouter.get('/auth/logout', logoutController);
apiRouter.get('/user/current-user', isAuth, getCurrentUserController);

apiRouter.post(
  '/interview/resume',
  isAuth,
  uploadLimiter,
  uploadResumeMiddleware.single('resume'),
  uploadResumeController,
);
apiRouter.post('/interview/generate-questions', isAuth, aiLimiter, generateQuestionsController);
apiRouter.post('/interview/submit-answer', isAuth, aiLimiter, submitAnswerController);
apiRouter.post('/interview/finish', isAuth, finishInterviewController);
apiRouter.get('/interview/get-interview', isAuth, getInterviewsController);
apiRouter.get('/interview/report/:id', isAuth, getInterviewReportController);

apiRouter.post('/payment/order', isAuth, paymentLimiter, createPaymentOrderController);
apiRouter.post('/payment/verify', isAuth, paymentLimiter, verifyPaymentController);
apiRouter.post('/payment/webhook', paymentWebhookController);

// ============================================================
// /api/v1 ADVANCED ENDPOINTS
// ============================================================
const v1 = Router();

// Auth & CSRF
v1.get('/auth/csrf', optionalAuth, getCsrfController);
v1.post('/auth/google', authLimiter, googleAuthController);
v1.post('/auth/register', authLimiter, registerController);
v1.post('/auth/login', authLimiter, loginController);
v1.post('/auth/demo', authLimiter, demoLoginController);
v1.post('/auth/refresh', authLimiter, refreshController);
v1.post('/auth/logout', logoutController);
v1.post('/auth/logout-all', isAuth, logoutAllController);

// User, Dashboard, Ledger, Badges, GDPR
v1.get('/user/current-user', isAuth, getCurrentUserController);
v1.patch('/user/profile', isAuth, updateProfileController);
v1.get('/user/export', isAuth, exportUserDataController);
v1.delete('/user/account', isAuth, deleteAccountController);
v1.get('/user/dashboard', isAuth, getDashboardController);
v1.get('/user/ledger', isAuth, getLedgerController);
v1.get('/user/badges', isAuth, getBadgesController);
v1.post('/user/notifications/read', isAuth, markNotificationsReadController);
v1.post('/user/referral/apply', isAuth, applyReferralController);
v1.get('/leaderboard', getLeaderboardController);

// Resume & Study Plan
v1.post(
  '/resume/upload',
  isAuth,
  uploadLimiter,
  uploadResumeMiddleware.single('resume'),
  uploadResumeController,
);
v1.post('/resume/ats-score', isAuth, aiLimiter, atsScoreController);
v1.post('/resume/jd-match', isAuth, aiLimiter, jdMatchController);
v1.post('/study-plan', isAuth, aiLimiter, studyPlanController);

// Interviews, Coach SSE, Rewrite, Share
v1.get('/interview/:id', isAuth, getActiveInterviewController);
v1.post('/interview/:id/pause', isAuth, pauseInterviewController);
v1.post('/interview/:id/resume', isAuth, resumeInterviewController);
v1.post('/interview/:id/coach-chat', isAuth, aiLimiter, coachChatSseController);
v1.post('/interview/:id/rewrite', isAuth, aiLimiter, rewriteAnswerController);
v1.post('/interview/:id/share', isAuth, createShareLinkController);
v1.delete('/interview/:id/share/:token', isAuth, revokeShareLinkController);
v1.get('/public/report/:token', getPublicSharedReportController);

// Coding & Speech
v1.post('/code/run', isAuth, aiLimiter, runCodeController);
v1.post('/code/submit', isAuth, aiLimiter, runCodeController);
v1.post(
  '/speech/transcribe',
  isAuth,
  aiLimiter,
  uploadAudioMiddleware.single('audio'),
  transcribeAudioController,
);

// Plans, Payments, Promos
v1.get('/plans', getPlansController);
v1.post('/payment/order', isAuth, paymentLimiter, createPaymentOrderController);
v1.post('/payment/verify', isAuth, paymentLimiter, verifyPaymentController);
v1.post('/payment/webhook', paymentWebhookController);
v1.get('/payment/history', isAuth, getPaymentHistoryController);
v1.get('/payment/receipt/:paymentId', isAuth, downloadReceiptController);
v1.post('/promo/redeem', isAuth, paymentLimiter, redeemPromoController);

// Admin Console (Role-protected)
const admin = Router();
admin.use(isAuth, requireAdmin);
admin.get('/overview', adminOverviewController);
admin.get('/users', adminListUsersController);
admin.patch('/users/:id/credits', adminAdjustCreditsController);
admin.patch('/users/:id/role', adminUpdateRoleController);
admin.get('/payments', adminListPaymentsController);
admin.post('/payments/:id/refund-mark', adminMarkRefundController);
admin.get('/settings', adminGetSettingsController);
admin.put('/settings', adminUpdateSettingsController);
admin.get('/knowledge', adminListKnowledgeController);
admin.post('/knowledge', adminUpsertKnowledgeController);
admin.delete('/knowledge/:id', adminDeleteKnowledgeController);
admin.post('/knowledge/reembed', adminReembedKnowledgeController);
admin.get('/promos', adminListPromosController);
admin.post('/promos', adminCreatePromoController);
admin.get('/audit-logs', adminListAuditLogsController);
admin.get('/llm-usage', adminLlmUsageController);

v1.use('/admin', admin);
apiRouter.use('/v1', v1);
