// routes/authRoutes.js
const express = require('express');
const router = express.Router();

const authController = require('../controllers/authController');
const profileController = require('../controllers/profileController');
const { authMiddleware } = require('../middleware/auth');

// =============================================
// 🔓 مسیرهای عمومی احراز هویت
// =============================================
router.post('/register', authController.register);
router.post('/verify', authController.verifyCode);
router.post('/resend-verification', authController.resendVerification);
router.post('/login', authController.login);
router.post('/forgot-password', authController.forgotPassword);
router.post('/reset-password', authController.resetPassword);

// =============================================
// 🔒 مسیرهای نیازمند ورود
// =============================================
router.get('/me', authMiddleware, authController.getMe);
router.post('/logout', authController.logout);

// =============================================
// 👤 مسیرهای مستقل پروفایل زیر auth
// =============================================
router.get('/profile', authMiddleware, (req, res, next) => {
  Promise.resolve(profileController.getProfile(req, res, next)).catch(next);
});

router.post('/profile', authMiddleware, (req, res, next) => {
  Promise.resolve(profileController.updateProfile(req, res, next)).catch(next);
});

router.put('/profile', authMiddleware, (req, res, next) => {
  Promise.resolve(profileController.updateProfile(req, res, next)).catch(next);
});

router.patch('/profile', authMiddleware, (req, res, next) => {
  Promise.resolve(profileController.updateProfile(req, res, next)).catch(next);
});

router.post('/profile/password', authMiddleware, (req, res, next) => {
  Promise.resolve(profileController.changePassword(req, res, next)).catch(next);
});

router.put('/profile/password', authMiddleware, (req, res, next) => {
  Promise.resolve(profileController.changePassword(req, res, next)).catch(next);
});

router.patch('/profile/password', authMiddleware, (req, res, next) => {
  Promise.resolve(profileController.changePassword(req, res, next)).catch(next);
});

// مسیر قدیمی تغییر رمز برای سازگاری
router.post('/change-password', authMiddleware, (req, res, next) => {
  Promise.resolve(profileController.changePassword(req, res, next)).catch(next);
});

router.put('/change-password', authMiddleware, (req, res, next) => {
  Promise.resolve(profileController.changePassword(req, res, next)).catch(next);
});

// =============================================
// 🎭 انتخاب نقش فقط برای انتخاب نقش
// =============================================
router.post('/select-role', authMiddleware, authController.selectRole);

module.exports = router;
