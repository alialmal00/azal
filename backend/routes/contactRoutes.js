// routes/contactRoutes.js
const express = require('express');
const router = express.Router();
const contactController = require('../controllers/contactController');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');

// ارسال پیام جدید عمومی است
router.post('/submit', contactController.submitContact);

// مسیرهای مشاهده و مدیریت پیام‌ها فقط برای ادمین
router.use(authMiddleware);
router.use(adminMiddleware);

router.get('/stats', contactController.getMessageStats);
router.get('/', contactController.getMessages);
router.get('/:id', contactController.getMessageById);
router.put('/:id/read', contactController.markAsRead);
router.delete('/:id', contactController.deleteMessage);

module.exports = router;
