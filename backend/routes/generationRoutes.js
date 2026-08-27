// routes/generationRoutes.js
const express = require('express');
const router = express.Router();
const { authMiddleware } = require('../middleware/auth');
const generationController = require('../controllers/generationController');

router.use(authMiddleware);
router.post('/exam', generationController.generateExam);

module.exports = router;
