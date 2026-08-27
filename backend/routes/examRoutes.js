const express = require('express');
const router = express.Router();
const examController = require('../controllers/examController');
const { authMiddleware } = require('../middleware/auth');

router.use(authMiddleware);

// 🔹 شروع آزمون — بررسی + مصرف اتمیک داخل کنترلر (consumeExam)
//    میدلور checkLimits/checkExamLimit حذف شد چون consumeExam خودش بررسی و مصرف می‌کند
router.post('/start', examController.startExam);
router.post('/:id/complete', examController.completeExam);
router.get('/stats', examController.getUserStats);
router.post('/save', examController.saveExam);
router.get('/', examController.getUserExams);
router.get('/:id', examController.getExamById);
router.put('/:id', examController.updateExam);
router.delete('/:id', examController.deleteExam);

module.exports = router;