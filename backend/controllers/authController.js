// controllers/authController.js
const db = require('../config/db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const SmsService = require('../services/smsService');
const logger = require('../utils/logger');

// =============================================
// 🔑 توابع کمکی
// =============================================
const getJwtSecret = () => {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 32) return process.env.JWT_SECRET;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET قوی و حداقل ۳۲ کاراکتری در سرور تنظیم نشده است');
  }
  return process.env.JWT_SECRET || 'dev_only_change_this_secret_please_32_chars';
};

const generateToken = (user) => {
  return jwt.sign(
    { id: user.id, phone: user.phone, role: user.role || 'student' },
    getJwtSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || '30m' }
  );
};

const setTokenCookie = (res, token) => {
  const isProduction = process.env.NODE_ENV === 'production';
  res.cookie('token', token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    maxAge: 30 * 60 * 1000,
    path: '/',
  });
};

const clearTokenCookie = (res) => {
  const isProduction = process.env.NODE_ENV === 'production';
  res.clearCookie('token', { path: '/', httpOnly: true, secure: isProduction, sameSite: 'lax' });
};

const generateCode = () => {
  const n = crypto.randomInt ? crypto.randomInt(100000, 1000000) : Math.floor(100000 + Math.random() * 900000);
  return String(n);
};

const CODE_EXPIRY_MINUTES = 15;


// =============================================
// 👤 ستون‌های تکمیلی پروفایل (auto-migration سبک)
// =============================================
let _profileColumnsEnsured = false;
const ensureProfileColumns = async () => {
  if (_profileColumnsEnsured) return;
  try {
    const columns = [
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS email VARCHAR(255)`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar TEXT`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS national_id VARCHAR(20)`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS birth_date DATE`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS gender VARCHAR(20)`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS parent_phone VARCHAR(20)`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS address TEXT`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS postal_code VARCHAR(20)`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS education_level VARCHAR(50)`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS grade VARCHAR(50)`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS field_of_study VARCHAR(120)`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS school_name VARCHAR(200)`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS university_name VARCHAR(200)`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS province VARCHAR(100)`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS city VARCHAR(100)`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS bio TEXT`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS profile_completed BOOLEAN DEFAULT false`,
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS profile_completed_at TIMESTAMP`
    ];
    for (const q of columns) await db.query(q);
    _profileColumnsEnsured = true;
  } catch (e) {
    logger.warn('ensureProfileColumns warning:', e.message);
    _profileColumnsEnsured = true;
  }
};

const hasValue = (v) => v !== undefined && v !== null && String(v).trim() !== '';
const normalizePhone = (v) => String(v || '').replace(/\s|-/g, '');
const isValidNationalId = (v) => /^\d{10}$/.test(String(v || '').trim());
const isValidIranPhone = (v) => /^09\d{9}$/.test(normalizePhone(v));
const safeText = (v, max = 120) => String(v || '').trim().replace(/[<>]/g, '').slice(0, max);

const computeProfileCompleted = (data = {}) => {
  const commonRequired = ['name', 'phone', 'national_id', 'birth_date', 'gender', 'province', 'city'];
  for (const key of commonRequired) {
    if (!hasValue(data[key])) return false;
  }
  if (!isValidNationalId(data.national_id)) return false;

  if (data.role === 'student') {
    if (!hasValue(data.education_level) || !hasValue(data.grade) || !hasValue(data.school_name)) return false;
    if (data.education_level === 'high_school' && !hasValue(data.field_of_study)) return false;
    if (hasValue(data.parent_phone) && !isValidIranPhone(data.parent_phone)) return false;
    return true;
  }
  if (data.role === 'university') {
    return !!(hasValue(data.grade) && hasValue(data.field_of_study) && hasValue(data.university_name));
  }
  if (data.role === 'teacher') {
    return !!(hasValue(data.field_of_study) && hasValue(data.school_name));
  }
  return true;
};

// =============================================
// 🎁 فعال‌سازی خودکار پلن رایگان
// =============================================
const activateFreePlan = async (userId, role) => {
  try {
    // پلن رایگان برای هر حساب فقط یک‌بار فعال می‌شود.
    const anySub = await db.query(
      `SELECT COUNT(*)::int AS count FROM subscriptions WHERE user_id = $1`,
      [userId]
    );
    if (parseInt(anySub.rows[0]?.count || 0, 10) > 0) {
      logger.info(`ℹ️  User ${userId} already has subscription history; free plan skipped`);
      return;
    }

    // پیدا کردن پلن رایگان
    const freePlan = await db.query(
      `SELECT id FROM plans WHERE panel_type = $1 AND name = 'رایگان' AND is_active = true`,
      [role]
    );

    if (freePlan.rows.length === 0) {
      logger.warn(`No free plan found for role: ${role}`);
      return;
    }

    // ایجاد اشتراک رایگان
    await db.query(
      `INSERT INTO subscriptions (user_id, plan_id, duration, start_date, end_date, expires_at, status, created_at, updated_at)
       VALUES ($1, $2, '1m', CURRENT_DATE, CURRENT_DATE + INTERVAL '1 month', (CURRENT_DATE + INTERVAL '1 month')::timestamp, 'active', NOW(), NOW())`,
      [userId, freePlan.rows[0].id]
    );

    logger.info(`✅ Free plan activated for user ${userId} (role: ${role})`);
  } catch (error) {
    logger.error('Error activating free plan:', error.message);
    // خطای پلن نباید جلوی کار اصلی رو بگیره
  }
};

// =============================================
// 📝 ثبت‌نام
// =============================================
const register = async (req, res) => {
  try {
    const { name, phone, password, agreeTerms } = req.body;
    logger.info('📝 Register request:', { name, phone });

    if (!agreeTerms) {
      return res.status(400).json({
        success: false,
        message: 'لطفاً با قوانین و حریم خصوصی موافقت کنید'
      });
    }

    if (!phone) {
      return res.status(400).json({
        success: false,
        message: 'شماره موبایل الزامی است'
      });
    }

    const cleanPhone = normalizePhone(phone);
    const cleanName = safeText(name, 80);
    if (!isValidIranPhone(cleanPhone)) {
      return res.status(400).json({
        success: false,
        message: 'شماره موبایل باید با 09 شروع شود و 11 رقم باشد'
      });
    }
    if (!cleanName || cleanName.length < 2) {
      return res.status(400).json({ success: false, message: 'نام باید حداقل ۲ کاراکتر باشد' });
    }

    if (!password || password.length < 8 || password.length > 128) {
      return res.status(400).json({
        success: false,
        message: 'رمز عبور باید حداقل ۸ کاراکتر باشد'
      });
    }

    const existingUser = await db.query(
      'SELECT id, name, phone, is_verified, is_active FROM users WHERE phone = $1',
      [cleanPhone]
    );

    if (existingUser.rows.length > 0) {
      const user = existingUser.rows[0];
      if (user.is_verified) {
        return res.status(400).json({
          success: false,
          message: '❌ این شماره موبایل قبلاً ثبت‌نام و تأیید شده است. لطفاً وارد شوید.',
          redirect: '/login'
        });
      }
      logger.info(`🗑️  Removing unverified user: ${cleanPhone}`);
      await db.query('DELETE FROM users WHERE id = $1', [user.id]);
      await db.query('DELETE FROM verification_codes WHERE phone = $1', [cleanPhone]);
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = await db.query(
      `INSERT INTO users (name, phone, password, role, role_selected, is_active, is_verified, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
       RETURNING id, name, phone, role, role_selected, is_active, is_verified`,
      [cleanName, cleanPhone, hashedPassword, 'student', false, true, false]
    );

    logger.info(`✅ New user created with ID: ${newUser.rows[0].id} (unverified)`);

    const code = generateCode();
    await db.query(
      `INSERT INTO verification_codes (phone, code, expires_at, created_at)
       VALUES ($1, $2, NOW() + INTERVAL '${CODE_EXPIRY_MINUTES} minutes', NOW())`,
      [cleanPhone, code]
    );

    const smsResult = await SmsService.sendVerificationCode(cleanPhone, code);
    logger.info(`Verification code sent to ${cleanPhone}`);
    logger.debug('SMS Result:', smsResult.success ? 'success' : 'failed');

    res.status(200).json({
      success: true,
      message: smsResult.success
        ? '✅ کد تأیید به شماره موبایل شما ارسال شد. لطفاً کد را وارد کنید.'
        : '⚠️ ثبت‌نام انجام شد اما ارسال کد تأیید با مشکل مواجه شد. لطفاً از گزینه "ارسال مجدد کد" استفاده کنید.',
      data: {
        phone: cleanPhone,
        testCode: process.env.NODE_ENV === 'development' ? code : undefined,
        smsSent: smsResult.success,
        expiresIn: CODE_EXPIRY_MINUTES
      }
    });
  } catch (error) {
    logger.error('Register error:', error);
    res.status(500).json({
      success: false,
      message: 'خطا در ثبت‌نام. لطفاً کمی بعد دوباره تلاش کنید'
    });
  }
};

// =============================================
// ✅ تأیید کد
// =============================================
const verifyCode = async (req, res) => {
  try {
    const { phone, code } = req.body;
    logger.info('Verifying code for:', phone);

    if (!phone || !code) {
      return res.status(400).json({
        success: false,
        message: 'شماره موبایل و کد تأیید الزامی است'
      });
    }

    const cleanPhone = normalizePhone(phone);
    const cleanCode = code.trim();

    const verification = await db.query(
      `SELECT * FROM verification_codes
       WHERE phone = $1 AND code = $2
       AND expires_at > NOW()
       AND is_used = false
       ORDER BY created_at DESC
       LIMIT 1`,
      [cleanPhone, cleanCode]
    );

    if (verification.rows.length === 0) {
      const expiredCheck = await db.query(
        `SELECT * FROM verification_codes
         WHERE phone = $1 AND code = $2
         AND is_used = false
         ORDER BY created_at DESC
         LIMIT 1`,
        [cleanPhone, cleanCode]
      );
      if (expiredCheck.rows.length > 0) {
        return res.status(400).json({
          success: false,
          message: '❌ کد تأیید منقضی شده است. لطفاً از گزینه "ارسال مجدد کد" استفاده کنید.'
        });
      }
      return res.status(400).json({
        success: false,
        message: '❌ کد تأیید نامعتبر است. لطفاً دوباره تلاش کنید.'
      });
    }

    const user = await db.query(
      `UPDATE users
       SET is_verified = true, updated_at = NOW()
       WHERE phone = $1
       RETURNING id, name, phone, role, role_selected, is_active, is_verified`,
      [cleanPhone]
    );

    if (user.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: '❌ کاربر یافت نشد. لطفاً دوباره ثبت‌نام کنید.'
      });
    }

    await db.query(
      'UPDATE verification_codes SET is_used = true, used_at = NOW() WHERE id = $1',
      [verification.rows[0].id]
    );

    // 🎁 فعال‌سازی پلن رایگان پس از تأیید
    await activateFreePlan(user.rows[0].id, user.rows[0].role || 'student');

    const token = generateToken(user.rows[0]);
    setTokenCookie(res, token);

    logger.info(`User verified: ${cleanPhone}`);

    res.json({
      success: true,
      message: '✅ حساب کاربری شما با موفقیت تأیید شد',
      data: {
        user: {
          id: user.rows[0].id,
          name: user.rows[0].name,
          phone: user.rows[0].phone,
          role: user.rows[0].role,
          role_selected: user.rows[0].role_selected || false,
          is_verified: true
        }
      }
    });
  } catch (error) {
    logger.error('Verify code error:', error);
    res.status(500).json({
      success: false,
      message: 'خطا در تأیید کد. لطفاً کمی بعد دوباره تلاش کنید'
    });
  }
};

// =============================================
// 🔄 ارسال مجدد کد
// =============================================
const resendVerification = async (req, res) => {
  try {
    const { phone } = req.body;
    logger.info('Resend verification for:', phone);

    if (!phone) {
      return res.status(400).json({
        success: false,
        message: 'شماره موبایل الزامی است'
      });
    }

    const cleanPhone = normalizePhone(phone);

    const user = await db.query(
      'SELECT id, name, phone, is_verified FROM users WHERE phone = $1',
      [cleanPhone]
    );

    if (user.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: '❌ کاربری با این شماره موبایل یافت نشد. لطفاً ثبت‌نام کنید.'
      });
    }

    if (user.rows[0].is_verified) {
      return res.status(400).json({
        success: false,
        message: '✅ حساب کاربری شما قبلاً تأیید شده است. لطفاً وارد شوید.'
      });
    }

    const attempts = await db.query(
      `SELECT COUNT(*) as count FROM verification_codes
       WHERE phone = $1 AND created_at > NOW() - INTERVAL '1 hour'`,
      [cleanPhone]
    );

    if (parseInt(attempts.rows[0].count) >= 5) {
      return res.status(429).json({
        success: false,
        message: '⏳ تعداد درخواست‌های شما زیاد شده است. لطفاً ۱ ساعت بعد تلاش کنید.'
      });
    }

    await db.query(
      'DELETE FROM verification_codes WHERE phone = $1 AND is_used = false',
      [cleanPhone]
    );

    const code = generateCode();
    await db.query(
      `INSERT INTO verification_codes (phone, code, expires_at, created_at)
       VALUES ($1, $2, NOW() + INTERVAL '${CODE_EXPIRY_MINUTES} minutes', NOW())`,
      [cleanPhone, code]
    );

    const smsResult = await SmsService.sendVerificationCode(cleanPhone, code);
    logger.info(`Verification code resent to ${cleanPhone}`);

    res.json({
      success: true,
      message: smsResult.success
        ? '✅ کد تأیید مجدداً با موفقیت ارسال شد'
        : '⚠️ خطا در ارسال کد تأیید. لطفاً دوباره تلاش کنید.',
      data: {
        testCode: process.env.NODE_ENV === 'development' ? code : undefined,
        expiresIn: CODE_EXPIRY_MINUTES
      }
    });
  } catch (error) {
    logger.error('Resend verification error:', error);
    res.status(500).json({
      success: false,
      message: 'خطا در ارسال مجدد کد. لطفاً کمی بعد دوباره تلاش کنید'
    });
  }
};

// =============================================
// 🔐 ورود
// =============================================
const login = async (req, res) => {
  try {
    await ensureProfileColumns();
    const { phone, password } = req.body;
    logger.info('Login request:', phone);

    if (!phone || !password) {
      return res.status(400).json({
        success: false,
        message: 'شماره موبایل و رمز عبور الزامی است'
      });
    }

    const cleanPhone = normalizePhone(phone);
    if (!isValidIranPhone(cleanPhone) || String(password).length > 128) {
      return res.status(401).json({ success: false, message: '❌ شماره موبایل یا رمز عبور اشتباه است' });
    }

    const userResult = await db.query(
      'SELECT * FROM users WHERE phone = $1',
      [cleanPhone]
    );

    if (userResult.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: '❌ شماره موبایل یا رمز عبور اشتباه است'
      });
    }

    const user = userResult.rows[0];

    if (!user.is_active) {
      return res.status(403).json({
        success: false,
        message: '⛔ حساب کاربری شما غیرفعال شده است'
      });
    }

    if (!user.is_verified) {
      try {
        await db.query(
          'DELETE FROM verification_codes WHERE phone = $1 AND is_used = false',
          [cleanPhone]
        );
        const code = generateCode();
        await db.query(
          `INSERT INTO verification_codes (phone, code, expires_at, created_at)
           VALUES ($1, $2, NOW() + INTERVAL '${CODE_EXPIRY_MINUTES} minutes', NOW())`,
          [cleanPhone, code]
        );
        const smsResult = await SmsService.sendVerificationCode(cleanPhone, code);
        logger.debug(`SMS Result for ${cleanPhone}:`, smsResult.success ? 'success' : 'failed');

        if (!smsResult.success) {
          logger.warn(`SMS failed for ${cleanPhone}: ${smsResult.message}`);
        }

        return res.status(403).json({
          success: false,
          message: '⚠️ حساب کاربری شما تأیید نشده است. کد تأیید جدید به شماره موبایل شما ارسال شد.',
          requiresVerification: true,
          redirect: '/verify',
          data: {
            phone: cleanPhone,
            testCode: process.env.NODE_ENV === 'development' ? code : undefined,
            smsSent: smsResult.success,
            expiresIn: CODE_EXPIRY_MINUTES
          }
        });
      } catch (smsError) {
        logger.error('Error in verification flow:', smsError);
        return res.status(403).json({
          success: false,
          message: '⚠️ حساب کاربری شما تأیید نشده است. لطفاً از گزینه "ارسال مجدد کد" استفاده کنید.',
          requiresVerification: true,
          redirect: '/verify',
          data: { phone: cleanPhone }
        });
      }
    }

    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      return res.status(401).json({
        success: false,
        message: '❌ شماره موبایل یا رمز عبور اشتباه است'
      });
    }

    await db.query('UPDATE users SET last_login = NOW() WHERE id = $1', [user.id]);

    const token = generateToken(user);
    setTokenCookie(res, token);

    res.json({
      success: true,
      message: '✅ ورود موفقیت‌آمیز بود',
      data: {
        user: {
          id: user.id,
          name: user.name,
          phone: user.phone,
          email: user.email,
          role: user.role,
          role_selected: user.role_selected || false,
          avatar: user.avatar,
          national_id: user.national_id,
          birth_date: user.birth_date,
          gender: user.gender,
          parent_phone: user.parent_phone,
          education_level: user.education_level,
          grade: user.grade,
          field_of_study: user.field_of_study,
          school_name: user.school_name,
          university_name: user.university_name,
          province: user.province,
          city: user.city,
          address: user.address,
          postal_code: user.postal_code,
          bio: user.bio,
          profile_completed: user.profile_completed || false,
          is_verified: user.is_verified || false
        }
      }
    });
  } catch (error) {
    logger.error('Login error:', error);
    res.status(500).json({
      success: false,
      message: 'خطا در ورود. لطفاً کمی بعد دوباره تلاش کنید'
    });
  }
};

// =============================================
// 🔑 فراموشی رمز عبور
// =============================================
const forgotPassword = async (req, res) => {
  try {
    const { phone } = req.body;
    logger.info('Forgot password for:', phone);

    if (!phone) {
      return res.status(400).json({
        success: false,
        message: 'شماره موبایل الزامی است'
      });
    }

    const cleanPhone = normalizePhone(phone);

    const user = await db.query(
      'SELECT id, name, phone, is_verified FROM users WHERE phone = $1',
      [cleanPhone]
    );

    if (user.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: '❌ کاربری با این شماره موبایل یافت نشد'
      });
    }

    if (!user.rows[0].is_verified) {
      return res.status(400).json({
        success: false,
        message: '⚠️ حساب کاربری شما تأیید نشده است. ابتدا ثبت‌نام خود را تکمیل کنید.',
        redirect: '/verify'
      });
    }

    const attempts = await db.query(
      `SELECT COUNT(*) as count FROM password_resets
       WHERE phone = $1 AND created_at > NOW() - INTERVAL '1 hour'`,
      [cleanPhone]
    );

    if (parseInt(attempts.rows[0].count) >= 5) {
      return res.status(429).json({
        success: false,
        message: '⏳ تعداد درخواست‌های شما زیاد شده است. لطفاً ۱ ساعت بعد تلاش کنید.'
      });
    }

    await db.query(
      'DELETE FROM password_resets WHERE phone = $1 AND is_used = false',
      [cleanPhone]
    );

    const code = generateCode();
    await db.query(
      `INSERT INTO password_resets (phone, code, expires_at, created_at)
       VALUES ($1, $2, NOW() + INTERVAL '${CODE_EXPIRY_MINUTES} minutes', NOW())`,
      [cleanPhone, code]
    );

    const smsResult = await SmsService.sendResetCode(cleanPhone, code);
    logger.info(`Password reset code sent to ${cleanPhone}`);

    res.json({
      success: true,
      message: smsResult.success
        ? '✅ کد بازیابی رمز عبور به شماره موبایل شما ارسال شد'
        : '⚠️ خطا در ارسال کد بازیابی. لطفاً دوباره تلاش کنید.',
      data: {
        testCode: process.env.NODE_ENV === 'development' ? code : undefined,
        expiresIn: CODE_EXPIRY_MINUTES
      }
    });
  } catch (error) {
    logger.error('Forgot password error:', error);
    res.status(500).json({
      success: false,
      message: 'خطا در ارسال کد بازیابی. لطفاً کمی بعد دوباره تلاش کنید'
    });
  }
};

// =============================================
// 🔓 بازیابی رمز عبور
// =============================================
const resetPassword = async (req, res) => {
  try {
    const { phone, code, newPassword } = req.body;
    logger.info('Reset password for:', phone);

    if (!phone || !code || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'شماره موبایل، کد بازیابی و رمز عبور جدید الزامی است'
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'رمز عبور جدید باید حداقل ۸ کاراکتر باشد'
      });
    }

    const cleanPhone = normalizePhone(phone);
    const cleanCode = code.trim();

    const reset = await db.query(
      `SELECT * FROM password_resets
       WHERE phone = $1 AND code = $2
       AND expires_at > NOW()
       AND is_used = false
       ORDER BY created_at DESC
       LIMIT 1`,
      [cleanPhone, cleanCode]
    );

    if (reset.rows.length === 0) {
      const expiredCheck = await db.query(
        `SELECT * FROM password_resets
         WHERE phone = $1 AND code = $2
         AND is_used = false
         ORDER BY created_at DESC
         LIMIT 1`,
        [cleanPhone, cleanCode]
      );
      if (expiredCheck.rows.length > 0) {
        return res.status(400).json({
          success: false,
          message: '❌ کد بازیابی منقضی شده است. لطفاً دوباره درخواست کنید.'
        });
      }
      return res.status(400).json({
        success: false,
        message: '❌ کد بازیابی نامعتبر است.'
      });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);

    await db.query(
      'UPDATE users SET password = $1, updated_at = NOW() WHERE phone = $2',
      [hashedPassword, cleanPhone]
    );

    await db.query(
      'UPDATE password_resets SET is_used = true, used_at = NOW() WHERE id = $1',
      [reset.rows[0].id]
    );

    logger.info(`Password reset for: ${cleanPhone}`);

    res.json({
      success: true,
      message: '✅ رمز عبور شما با موفقیت تغییر کرد'
    });
  } catch (error) {
    logger.error('Reset password error:', error);
    res.status(500).json({
      success: false,
      message: 'خطا در تغییر رمز عبور. لطفاً کمی بعد دوباره تلاش کنید'
    });
  }
};

// =============================================
// 👤 دریافت اطلاعات کاربر
// =============================================
const getMe = async (req, res) => {
  try {
    await ensureProfileColumns();
    const userId = req.user.id;
    const userResult = await db.query(
      `SELECT id, name, phone, email, role, role_selected, avatar, is_active, is_verified, last_login, created_at,
              national_id, birth_date, gender, parent_phone, education_level, grade, field_of_study, school_name, university_name, province, city, address, postal_code, bio, profile_completed, profile_completed_at
       FROM users
       WHERE id = $1`,
      [userId]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'کاربر یافت نشد'
      });
    }

    res.json({
      success: true,
      data: { user: userResult.rows[0] }
    });
  } catch (error) {
    logger.error('Get me error:', error);
    res.status(500).json({
      success: false,
      message: 'خطا در دریافت اطلاعات کاربر'
    });
  }
};

// =============================================
// ✏️ به‌روزرسانی پروفایل
// =============================================
const updateProfile = async (req, res) => {
  try {
    await ensureProfileColumns();
    const userId = req.user.id;
    const {
      name, email, avatar, national_id, birth_date, gender, parent_phone, education_level, grade, field_of_study,
      school_name, university_name, province, city, address, postal_code, bio
    } = req.body;

    if (!name || String(name).trim().length < 2) {
      return res.status(400).json({ success: false, message: 'نام و نام خانوادگی معتبر وارد کنید' });
    }

    const cleanEmail = email ? String(email).trim().toLowerCase() : null;
    if (cleanEmail && !/^\S+@\S+\.\S+$/.test(cleanEmail)) {
      return res.status(400).json({ success: false, message: 'ایمیل وارد شده معتبر نیست' });
    }
    if (national_id && !isValidNationalId(national_id)) {
      return res.status(400).json({ success: false, message: 'کد ملی باید ۱۰ رقم باشد' });
    }
    if (parent_phone && !isValidIranPhone(parent_phone)) {
      return res.status(400).json({ success: false, message: 'شماره ولی/همراه باید با 09 شروع شود و 11 رقم باشد' });
    }

    const current = await db.query('SELECT phone, role FROM users WHERE id = $1', [userId]);
    if (current.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'کاربر یافت نشد' });
    }

    const role = current.rows[0].role || req.user.role || 'student';
    const profileData = {
      name: String(name).trim(),
      phone: current.rows[0].phone,
      role,
      national_id: national_id ? String(national_id).trim() : null,
      birth_date: birth_date || null,
      gender: gender || null,
      parent_phone: parent_phone ? String(parent_phone).trim() : null,
      education_level: education_level || null,
      grade: grade || null,
      field_of_study: field_of_study || null,
      school_name: school_name || null,
      university_name: university_name || null,
      province: province || null,
      city: city || null,
      address: address || null,
      postal_code: postal_code || null,
      bio: bio || null,
    };
    const completed = computeProfileCompleted(profileData);

    const result = await db.query(
      `UPDATE users SET
          name = $1,
          email = $2,
          avatar = COALESCE($3, avatar),
          national_id = $4,
          birth_date = $5,
          gender = $6,
          parent_phone = $7,
          education_level = $8,
          grade = $9,
          field_of_study = $10,
          school_name = $11,
          university_name = $12,
          province = $13,
          city = $14,
          address = $15,
          postal_code = $16,
          bio = $17,
          profile_completed = $18,
          profile_completed_at = CASE WHEN $18 = true THEN COALESCE(profile_completed_at, NOW()) ELSE NULL END,
          updated_at = NOW()
       WHERE id = $19
       RETURNING id, name, phone, email, role, role_selected, avatar, is_active, is_verified, created_at,
                 national_id, birth_date, gender, parent_phone, education_level, grade, field_of_study, school_name, university_name, province, city, address, postal_code, bio, profile_completed, profile_completed_at`,
      [
        profileData.name,
        cleanEmail,
        avatar || null,
        profileData.national_id,
        profileData.birth_date,
        profileData.gender,
        profileData.parent_phone,
        profileData.education_level,
        profileData.grade,
        profileData.field_of_study,
        profileData.school_name,
        profileData.university_name,
        profileData.province,
        profileData.city,
        profileData.address,
        profileData.postal_code,
        profileData.bio,
        completed,
        userId
      ]
    );

    res.json({
      success: true,
      message: completed ? 'پروفایل شما کامل و ذخیره شد' : 'اطلاعات ذخیره شد؛ برای تکمیل پروفایل فیلدهای پیشنهادی را کامل کنید',
      data: { user: result.rows[0] }
    });
  } catch (error) {
    logger.error('Update profile error:', error);
    res.status(500).json({ success: false, message: 'خطا در به‌روزرسانی پروفایل. لطفاً کمی بعد دوباره تلاش کنید' });
  }
};

// =============================================
// 🔐 تغییر رمز عبور
// =============================================
const changePassword = async (req, res) => {
  try {
    const userId = req.user.id;
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: 'رمز فعلی و رمز جدید الزامی است' });
    }
    if (String(newPassword).length < 8) {
      return res.status(400).json({ success: false, message: 'رمز عبور جدید باید حداقل ۸ کاراکتر باشد' });
    }

    const result = await db.query('SELECT password FROM users WHERE id = $1', [userId]);
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'کاربر یافت نشد' });
    }

    const isValid = await bcrypt.compare(currentPassword, result.rows[0].password);
    if (!isValid) {
      return res.status(400).json({ success: false, message: 'رمز عبور فعلی اشتباه است' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);
    await db.query('UPDATE users SET password = $1, updated_at = NOW() WHERE id = $2', [hashedPassword, userId]);

    res.json({ success: true, message: 'رمز عبور با موفقیت تغییر کرد' });
  } catch (error) {
    logger.error('Change password error:', error);
    res.status(500).json({ success: false, message: 'خطا در تغییر رمز عبور. لطفاً کمی بعد دوباره تلاش کنید' });
  }
};

// =============================================
// 🚪 خروج
// =============================================
const logout = async (req, res) => {
  clearTokenCookie(res);
  res.json({
    success: true,
    message: 'با موفقیت خارج شدید'
  });
};

// =============================================
// 🎭 انتخاب نقش + فعال‌سازی پلن رایگان
// =============================================
const selectRole = async (req, res) => {
  try {
    const { role } = req.body;
    const userId = req.user.id;

    const validRoles = ['student', 'teacher', 'university'];
    if (!validRoles.includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'نقش نامعتبر است'
      });
    }

    const updatedUser = await db.query(
      `UPDATE users
       SET role = $1, role_selected = true, updated_at = NOW()
       WHERE id = $2
       RETURNING id, name, phone, email, role, role_selected, avatar, is_active, is_verified, created_at,
                 national_id, birth_date, gender, parent_phone, education_level, grade,
                 field_of_study, school_name, university_name, province, city, address,
                 postal_code, bio, profile_completed, profile_completed_at`,
      [role, userId]
    );

    if (updatedUser.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'کاربر یافت نشد'
      });
    }

    const user = updatedUser.rows[0];

    // 🎁 فعال‌سازی پلن رایگان برای نقش جدید
    await activateFreePlan(userId, role);

    const newToken = generateToken(user);
    setTokenCookie(res, newToken);

    res.json({
      success: true,
      message: 'نقش کاربری با موفقیت انتخاب شد',
      data: { user }
    });
  } catch (error) {
    logger.error('Select role error:', error);
    res.status(500).json({
      success: false,
      message: 'خطا در انتخاب نقش. لطفاً کمی بعد دوباره تلاش کنید'
    });
  }
};

// =============================================
// 📤 صادر کردن
// =============================================
module.exports = {
  register,
  verifyCode,
  resendVerification,
  login,
  forgotPassword,
  resetPassword,
  getMe,
  updateProfile,
  changePassword,
  logout,
  selectRole
};