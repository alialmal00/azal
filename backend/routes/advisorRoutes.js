const express = require('express');
const router = express.Router();
const { authMiddleware } = require('../middleware/auth');
const advisorController = require('../controllers/advisorController');

router.use(authMiddleware);

// 🔹 بررسی + مصرف اتمیک داخل کنترلر (consumeMetered)
//    میدلور checkLimits/checkAdvisorLimit حذف شد چون consumeMetered خودش بررسی و مصرف می‌کند
router.post('/chat', advisorController.chat);

module.exports = router;