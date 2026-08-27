const logger = require('../utils/logger');
// controllers/adminController.js
const db = require('../config/db');
const subscriptionService = require('../services/subscriptionService');

const isAdminRole = (role) => String(role || '').toLowerCase() === 'admin';

const getActiveAdminCount = async (client = db) => {
  const r = await client.query(`SELECT COUNT(*)::int AS count FROM users WHERE role = 'admin' AND is_active = true`);
  return Number(r.rows[0]?.count || 0);
};

const getUserBasic = async (id, client = db) => {
  const r = await client.query(`SELECT id, role, is_active, name, phone FROM users WHERE id = $1`, [id]);
  return r.rows[0] || null;
};

const assertCanChangeAdminSafety = async ({ actorId, targetId, nextRole = null, nextActive = null }, client = db) => {
  const actor = Number(actorId);
  const target = Number(targetId);
  const user = await getUserBasic(target, client);
  if (!user) {
    const err = new Error('کاربر یافت نشد');
    err.status = 404;
    throw err;
  }

  if (actor === target && nextRole !== null && !isAdminRole(nextRole)) {
    const err = new Error('ادمین نمی‌تواند نقش خودش را از ادمین خارج کند');
    err.status = 400;
    throw err;
  }
  if (actor === target && nextActive === false) {
    const err = new Error('ادمین نمی‌تواند حساب خودش را غیرفعال کند');
    err.status = 400;
    throw err;
  }

  const demotingAdmin = isAdminRole(user.role) && nextRole !== null && !isAdminRole(nextRole);
  const deactivatingAdmin = isAdminRole(user.role) && nextActive === false;
  if (demotingAdmin || deactivatingAdmin) {
    const adminCount = await getActiveAdminCount(client);
    if (adminCount <= 1) {
      const err = new Error('امکان حذف، غیرفعال‌سازی یا تغییر نقش آخرین ادمین فعال وجود ندارد');
      err.status = 400;
      throw err;
    }
  }
  return user;
};

// ========== آمار داشبورد ==========
const getDashboardStats = async (req, res) => {
  try {
    logger.info('📊 Fetching admin dashboard stats...');

    const usersStats = await db.query(`
      SELECT 
        COUNT(*) as total_users,
        COUNT(CASE WHEN role = 'student' THEN 1 END) as total_students,
        COUNT(CASE WHEN role = 'teacher' THEN 1 END) as total_teachers,
        COUNT(CASE WHEN role = 'university' THEN 1 END) as total_university,
        COUNT(CASE WHEN role = 'admin' THEN 1 END) as total_admins,
        COUNT(CASE WHEN is_active = true THEN 1 END) as active_users,
        COUNT(CASE WHEN DATE(created_at) = CURRENT_DATE THEN 1 END) as new_users_today
      FROM users WHERE id > 0
    `);

    const messagesStats = await db.query(`
      SELECT 
        COUNT(*) as total_messages,
        COUNT(CASE WHEN is_read = false THEN 1 END) as unread_messages
      FROM contact_messages
    `);

    const examsStats = await db.query(`
      SELECT 
        COUNT(*) as total_exams,
        COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_exams,
        COALESCE(AVG(score_percentage), 0) as avg_score
      FROM saved_exams
    `);

    const monthlyProgress = await db.query(`
      SELECT 
        TO_CHAR(DATE_TRUNC('month', created_at), 'YYYY-MM') as month,
        COUNT(*) as new_users
      FROM users
      WHERE created_at >= DATE_TRUNC('year', CURRENT_DATE) - INTERVAL '1 year' AND id > 0
      GROUP BY DATE_TRUNC('month', created_at)
      ORDER BY month DESC
      LIMIT 12
    `);

    const roleDistribution = await db.query(`
      SELECT 
        role,
        COUNT(*) as count,
        ROUND(COUNT(*) * 100.0 / SUM(COUNT(*)) OVER(), 2) as percentage
      FROM users WHERE id > 0
      GROUP BY role
    `);

    const topUsers = await db.query(`
      SELECT 
        u.id, u.name, u.email, u.role,
        COUNT(s.id) as exam_count,
        COALESCE(AVG(s.score_percentage), 0) as avg_score,
        COALESCE(SUM(s.score_percentage), 0) as total_score
      FROM users u
      LEFT JOIN saved_exams s ON u.id = s.user_id AND s.status = 'completed'
      WHERE u.id > 0
      GROUP BY u.id, u.name, u.email, u.role
      ORDER BY exam_count DESC
      LIMIT 10
    `);

    res.json({
      success: true,
      data: {
        overview: {
          users: usersStats.rows[0] || {},
          messages: messagesStats.rows[0] || {},
          exams: examsStats.rows[0] || {}
        },
        progress: {
          monthly: monthlyProgress.rows
        },
        distribution: roleDistribution.rows,
        topUsers: topUsers.rows
      }
    });

  } catch (error) {
    logger.error('Dashboard stats error:', error);
    res.status(500).json({
      success: false,
      message: 'خطا در دریافت آمار داشبورد: ' + error.message
    });
  }
};

// ========== دریافت لیست کاربران ==========
const getUsers = async (req, res) => {
  try {
    // لیست کاربران عمداً خلاصه است. اطلاعات کامل پروفایل فقط از GET /admin/users/:id
    // و بعد از re-auth ادمین برگردانده می‌شود.
    const result = await db.query(`
      SELECT 
        u.id, u.name, u.role, u.is_active, u.is_verified, u.created_at, u.last_login,
        u.role_selected, u.phone, u.avatar, u.profile_completed,
        (SELECT COUNT(*) FROM saved_exams se WHERE se.user_id = u.id) as exam_count,
        (SELECT COALESCE(AVG(score_percentage), 0) FROM saved_exams se WHERE se.user_id = u.id AND se.status = 'completed') as avg_score,
        (SELECT COUNT(*) FROM classes c WHERE c.teacher_id = u.id) as classes_count,
        (SELECT COUNT(*) FROM tickets t WHERE t.user_id = u.id) as tickets_count
      FROM users u 
      WHERE u.id > 0
      ORDER BY u.created_at DESC
    `);
    
    res.json({
      success: true,
      data: { users: result.rows }
    });
  } catch (error) {
    logger.error('Get users error:', error);
    res.status(500).json({
      success: false,
      message: 'خطا در دریافت کاربران: ' + error.message
    });
  }
};

// ========== دریافت یک کاربر ==========
const getUserById = async (req, res) => {
  try {
    const { id } = req.params;
    
    const result = await db.query(`
      SELECT 
        u.id, u.name, u.email, u.role, u.is_active, u.is_verified, u.created_at, u.updated_at, u.last_login,
        u.role_selected, u.phone, u.avatar, u.national_id, u.birth_date, u.gender, u.parent_phone,
        u.education_level, u.grade, u.field_of_study, u.school_name, u.university_name,
        u.province, u.city, u.address, u.postal_code, u.bio, u.profile_completed, u.profile_completed_at,
        (SELECT COUNT(*) FROM saved_exams se WHERE se.user_id = u.id) as exam_count,
        (SELECT COALESCE(AVG(score_percentage), 0) FROM saved_exams se WHERE se.user_id = u.id AND se.status = 'completed') as avg_score,
        (SELECT COUNT(*) FROM classes c WHERE c.teacher_id = u.id) as classes_count,
        (SELECT COUNT(*) FROM class_members cm WHERE cm.user_id = u.id AND cm.status = 'active') as class_memberships_count,
        (SELECT COUNT(*) FROM tickets t WHERE t.user_id = u.id) as tickets_count,
        (SELECT COUNT(*) FROM payments p WHERE p.user_id = u.id AND p.status = 'success') as successful_payments_count,
        (SELECT COALESCE(SUM(p.amount), 0) FROM payments p WHERE p.user_id = u.id AND p.status = 'success') as total_paid_amount,
        (SELECT json_build_object('id', s.id, 'status', s.status, 'start_date', s.start_date, 'end_date', s.end_date, 'duration', s.duration, 'plan_name', pl.name)
         FROM subscriptions s LEFT JOIN plans pl ON pl.id = s.plan_id
         WHERE s.user_id = u.id
         ORDER BY s.created_at DESC
         LIMIT 1) as latest_subscription
      FROM users u
      WHERE u.id = $1
    `, [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'کاربر یافت نشد'
      });
    }
    
    res.json({
      success: true,
      data: { user: result.rows[0] }
    });
  } catch (error) {
    logger.error('Get user error:', error);
    res.status(500).json({
      success: false,
      message: 'خطا در دریافت کاربر'
    });
  }
};

// ========== تغییر وضعیت کاربر ==========
const updateUserStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const nextActive = req.body?.is_active === true;

    await assertCanChangeAdminSafety({ actorId: req.user.id, targetId: id, nextActive });
    
    const result = await db.query(
      'UPDATE users SET is_active = $1, updated_at = NOW() WHERE id = $2 RETURNING id, is_active',
      [nextActive, id]
    );
    if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'کاربر یافت نشد' });
    
    res.json({
      success: true,
      message: 'وضعیت کاربر با موفقیت تغییر کرد'
    });
  } catch (error) {
    logger.error('Update user status error:', error.message || error);
    res.status(error.status || 500).json({
      success: false,
      message: error.status ? error.message : 'خطا در تغییر وضعیت کاربر'
    });
  }
};

// ========== تغییر نقش کاربر ==========
const updateUserRole = async (req, res) => {
  try {
    const { id } = req.params;
    const { role } = req.body;
    
    const validRoles = ['student', 'teacher', 'university', 'admin'];
    if (!validRoles.includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'نقش نامعتبر است'
      });
    }

    await assertCanChangeAdminSafety({ actorId: req.user.id, targetId: id, nextRole: role });
    
    const result = await db.query(
      'UPDATE users SET role = $1, role_selected = true, updated_at = NOW() WHERE id = $2 RETURNING id, role',
      [role, id]
    );
    if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'کاربر یافت نشد' });
    
    res.json({
      success: true,
      message: 'نقش کاربر با موفقیت تغییر کرد'
    });
  } catch (error) {
    logger.error('Update user role error:', error.message || error);
    res.status(error.status || 500).json({
      success: false,
      message: error.status ? error.message : 'خطا در تغییر نقش کاربر'
    });
  }
};

// ========== حذف کاربر ==========
const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    
    if (parseInt(id, 10) === req.user.id) {
      return res.status(400).json({
        success: false,
        message: 'نمی‌توانید حساب کاربری خود را حذف کنید'
      });
    }

    await assertCanChangeAdminSafety({ actorId: req.user.id, targetId: id, nextActive: false });
    
    const result = await db.query('DELETE FROM users WHERE id = $1 RETURNING id', [id]);
    if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'کاربر یافت نشد' });
    
    res.json({
      success: true,
      message: 'کاربر با موفقیت حذف شد'
    });
  } catch (error) {
    logger.error('Delete user error:', error.message || error);
    res.status(error.status || 500).json({
      success: false,
      message: error.status ? error.message : 'خطا در حذف کاربر'
    });
  }
};

// ========== دریافت پیام‌ها ==========
const getMessages = async (req, res) => {
  try {
    const result = await db.query(`
      SELECT id, name, email, subject, message, is_read, created_at
      FROM contact_messages
      ORDER BY created_at DESC
    `);
    
    res.json({
      success: true,
      data: { messages: result.rows }
    });
  } catch (error) {
    logger.error('Get messages error:', error);
    res.status(500).json({
      success: false,
      message: 'خطا در دریافت پیام‌ها'
    });
  }
};

// ========== علامت زدن پیام به عنوان خوانده شده ==========
const markMessageAsRead = async (req, res) => {
  try {
    const { id } = req.params;
    await db.query(
      'UPDATE contact_messages SET is_read = true, read_at = NOW() WHERE id = $1',
      [id]
    );
    
    res.json({
      success: true,
      message: 'پیام به عنوان خوانده شده علامت زده شد'
    });
  } catch (error) {
    logger.error('Mark message as read error:', error);
    res.status(500).json({
      success: false,
      message: 'خطا در بروزرسانی پیام'
    });
  }
};

// ========== حذف پیام ==========
const deleteMessage = async (req, res) => {
  try {
    const { id } = req.params;
    await db.query('DELETE FROM contact_messages WHERE id = $1', [id]);
    
    res.json({
      success: true,
      message: 'پیام با موفقیت حذف شد'
    });
  } catch (error) {
    logger.error('Delete message error:', error);
    res.status(500).json({
      success: false,
      message: 'خطا در حذف پیام'
    });
  }
};

// ========== دریافت تیکت‌ها ==========
const getTickets = async (req, res) => {
  try {
    const result = await db.query(`
      SELECT
        t.*,
        u.name as user_name,
        u.email as user_email,
        u.phone as user_phone,
        u.avatar as user_avatar,
        COALESCE((
          SELECT json_agg(
            json_build_object(
              'id', tr.id,
              'ticket_id', tr.ticket_id,
              'user_id', tr.user_id,
              'message', tr.message,
              'is_admin', tr.is_admin,
              'created_at', tr.created_at,
              'user_name', ru.name,
              'user_role', ru.role,
              'user_avatar', ru.avatar,
              'display_name', CASE
                WHEN tr.is_admin = true THEN 'پشتیبانی آزمونیک'
                ELSE COALESCE(ru.name, 'کاربر')
              END
            ) ORDER BY tr.created_at ASC
          )
          FROM ticket_replies tr
          LEFT JOIN users ru ON ru.id = tr.user_id
          WHERE tr.ticket_id = t.id
        ), '[]'::json) as replies
      FROM tickets t
      LEFT JOIN users u ON t.user_id = u.id
      ORDER BY t.created_at DESC
    `);
    
    res.json({
      success: true,
      data: { tickets: result.rows }
    });
  } catch (error) {
    logger.error('Get tickets error:', error);
    res.status(500).json({
      success: false,
      message: 'خطا در دریافت تیکت‌ها'
    });
  }
};

// ========== پاسخ ادمین به تیکت ==========
const replyTicket = async (req, res) => {
  try {
    const ticketId = parseInt(req.params.id, 10);
    const adminId = req.user.id;
    const message = String(req.body?.message || '').trim();
    if (!ticketId) return res.status(400).json({ success: false, message: 'شناسه تیکت نامعتبر است' });
    if (!message) return res.status(400).json({ success: false, message: 'متن پاسخ الزامی است' });

    const ticket = await db.query('SELECT id, status FROM tickets WHERE id = $1', [ticketId]);
    if (ticket.rows.length === 0) return res.status(404).json({ success: false, message: 'تیکت یافت نشد' });

    const reply = await db.query(
      `INSERT INTO ticket_replies (ticket_id, user_id, message, is_admin, created_at)
       VALUES ($1, $2, $3, true, NOW())
       RETURNING id, ticket_id, user_id, message, is_admin, created_at`,
      [ticketId, adminId, message]
    );
    await db.query(
      `UPDATE tickets SET status = 'answered', answered_at = NOW(), updated_at = NOW() WHERE id = $1`,
      [ticketId]
    );
    const adminUser = await db.query('SELECT name, role, avatar FROM users WHERE id = $1', [adminId]);
    res.json({
      success: true,
      message: 'پاسخ با موفقیت ثبت شد',
      data: {
        reply: {
          ...reply.rows[0],
          user_name: adminUser.rows[0]?.name || 'ادمین',
          user_role: adminUser.rows[0]?.role || 'admin',
          user_avatar: adminUser.rows[0]?.avatar || null,
          display_name: 'پشتیبانی آزمونیک'
        }
      }
    });
  } catch (error) {
    logger.error('Admin reply ticket error:', error);
    res.status(500).json({ success: false, message: 'خطا در ثبت پاسخ تیکت' });
  }
};

// ========== تغییر وضعیت تیکت ==========
const updateTicketStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const validStatuses = ['pending', 'answered', 'closed'];
    if (!validStatuses.includes(status)) return res.status(400).json({ success: false, message: 'وضعیت تیکت نامعتبر است' });
    
    await db.query(
      `UPDATE tickets SET status = $1,
        answered_at = CASE WHEN $1 = 'answered' THEN COALESCE(answered_at, NOW()) ELSE answered_at END,
        closed_at = CASE WHEN $1 = 'closed' THEN COALESCE(closed_at, NOW()) ELSE NULL END,
        updated_at = NOW()
       WHERE id = $2`,
      [status, id]
    );
    
    res.json({
      success: true,
      message: 'وضعیت تیکت با موفقیت تغییر کرد'
    });
  } catch (error) {
    logger.error('Update ticket status error:', error);
    res.status(500).json({
      success: false,
      message: 'خطا در تغییر وضعیت تیکت'
    });
  }
};

// ========== حذف تیکت ==========
const deleteTicket = async (req, res) => {
  try {
    const { id } = req.params;
    await db.query('DELETE FROM ticket_replies WHERE ticket_id = $1', [id]);
    await db.query('DELETE FROM tickets WHERE id = $1', [id]);
    
    res.json({
      success: true,
      message: 'تیکت با موفقیت حذف شد'
    });
  } catch (error) {
    logger.error('Delete ticket error:', error);
    res.status(500).json({
      success: false,
      message: 'خطا در حذف تیکت'
    });
  }
};

// ========== دریافت اشتراک‌های کاربران ==========
const getAllSubscriptions = async (req, res) => {
  try {
    const result = await db.query(`
      SELECT s.*, u.name as user_name, u.email as user_email, p.name as plan_name
      FROM subscriptions s
      JOIN users u ON s.user_id = u.id
      JOIN plans p ON s.plan_id = p.id
      ORDER BY s.created_at DESC
    `);
    
    res.json({
      success: true,
      data: { subscriptions: result.rows }
    });
  } catch (error) {
    logger.error('Get subscriptions error:', error);
    res.status(500).json({
      success: false,
      message: 'خطا در دریافت اشتراک‌ها'
    });
  }
};

// ========== دریافت آمار آزمون‌ها ==========
const getExamStats = async (req, res) => {
  try {
    const result = await db.query(`
      SELECT 
        DATE(created_at) as date,
        COUNT(*) as count,
        AVG(score_percentage) as avg_score
      FROM saved_exams
      WHERE created_at >= CURRENT_DATE - INTERVAL '30 days'
      GROUP BY DATE(created_at)
      ORDER BY date DESC
    `);
    
    res.json({
      success: true,
      data: { stats: result.rows }
    });
  } catch (error) {
    logger.error('Get exam stats error:', error);
    res.status(500).json({
      success: false,
      message: 'خطا در دریافت آمار آزمون‌ها'
    });
  }
};

// ========== دریافت آمار فعالیت ==========
const getActivityStats = async (req, res) => {
  try {
    const result = await db.query(`
      SELECT 
        DATE(created_at) as date,
        COUNT(DISTINCT user_id) as active_users,
        COUNT(*) as total_activities
      FROM saved_exams
      WHERE created_at >= CURRENT_DATE - INTERVAL '30 days'
      GROUP BY DATE(created_at)
      ORDER BY date DESC
    `);
    
    res.json({
      success: true,
      data: { dailyActivity: result.rows }
    });
  } catch (error) {
    logger.error('Get activity stats error:', error);
    res.status(500).json({
      success: false,
      message: 'خطا در دریافت آمار فعالیت‌ها'
    });
  }
};


// ========== دریافت همه آزمون‌ها ==========
const getAllExams = async (req, res) => {
  try {
    const result = await db.query(`
      SELECT se.id, se.user_id, u.name AS user_name, u.phone AS user_phone, u.email AS user_email,
             se.exam_title, se.exam_type, se.difficulty, se.score, se.total_points,
             se.score_percentage, se.correct_count, se.wrong_count, se.status,
             se.created_at, se.completed_at
      FROM saved_exams se
      LEFT JOIN users u ON u.id = se.user_id
      ORDER BY se.created_at DESC
      LIMIT 1000
    `);
    res.json({ success: true, data: { exams: result.rows } });
  } catch (error) {
    logger.error('Get all exams error:', error);
    res.status(500).json({ success: false, message: 'خطا در دریافت آزمون‌ها: ' + error.message });
  }
};

// ========== دریافت همه کلاس‌ها ==========
const getAllClasses = async (req, res) => {
  try {
    const result = await db.query(`
      SELECT c.*, u.name AS teacher_name, u.phone AS teacher_phone, u.email AS teacher_email,
             (SELECT COUNT(*) FROM class_members cm WHERE cm.class_id = c.id AND cm.status = 'active') AS members_count,
             (SELECT COUNT(*) FROM class_exams ce WHERE ce.class_id = c.id) AS exams_count
      FROM classes c
      LEFT JOIN users u ON u.id = c.teacher_id
      ORDER BY c.created_at DESC
      LIMIT 1000
    `);
    res.json({ success: true, data: { classes: result.rows } });
  } catch (error) {
    logger.error('Get all classes error:', error);
    res.status(500).json({ success: false, message: 'خطا در دریافت کلاس‌ها: ' + error.message });
  }
};

// ========== دریافت پرداخت‌ها ==========
const getAllPayments = async (req, res) => {
  try {
    const exists = await db.query(`SELECT to_regclass('public.payments') AS table_name`);
    if (!exists.rows[0].table_name) return res.json({ success: true, data: { payments: [] } });
    const result = await db.query(`
      SELECT p.*, u.name AS user_name, u.phone AS user_phone, u.email AS user_email, pl.name AS plan_name
      FROM payments p
      LEFT JOIN users u ON u.id = p.user_id
      LEFT JOIN plans pl ON pl.id = p.plan_id
      ORDER BY p.created_at DESC
      LIMIT 1000
    `);
    res.json({ success: true, data: { payments: result.rows } });
  } catch (error) {
    logger.error('Get payments error:', error);
    res.status(500).json({ success: false, message: 'خطا در دریافت پرداخت‌ها: ' + error.message });
  }
};

// ========== بروزرسانی کامل اطلاعات کاربر توسط ادمین ==========
const updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const allowed = ['name','email','phone','role','is_active','national_id','birth_date','gender','parent_phone','education_level','grade','field_of_study','school_name','university_name','province','city','address','postal_code','bio','profile_completed'];

    if (Object.prototype.hasOwnProperty.call(req.body, 'role')) {
      const validRoles = ['student', 'teacher', 'university', 'admin'];
      if (!validRoles.includes(req.body.role)) return res.status(400).json({ success: false, message: 'نقش نامعتبر است' });
      await assertCanChangeAdminSafety({ actorId: req.user.id, targetId: id, nextRole: req.body.role });
    }
    if (Object.prototype.hasOwnProperty.call(req.body, 'is_active')) {
      await assertCanChangeAdminSafety({ actorId: req.user.id, targetId: id, nextActive: req.body.is_active === true });
    }

    const fields = [];
    const values = [];
    for (const key of allowed) {
      if (Object.prototype.hasOwnProperty.call(req.body, key)) {
        values.push(req.body[key]);
        fields.push(`${key} = $${values.length}`);
      }
    }
    if (fields.length === 0) return res.status(400).json({ success: false, message: 'هیچ فیلدی برای بروزرسانی ارسال نشده است' });
    values.push(id);
    const result = await db.query(`UPDATE users SET ${fields.join(', ')}, updated_at = NOW() WHERE id = $${values.length} RETURNING *`, values);
    if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'کاربر یافت نشد' });
    res.json({ success: true, message: 'اطلاعات کاربر بروزرسانی شد', data: { user: result.rows[0] } });
  } catch (error) {
    logger.error('Update user full error:', error.message || error);
    res.status(error.status || 500).json({ success: false, message: error.status ? error.message : 'خطا در بروزرسانی کاربر' });
  }
};

const csvEscape = (value) => {
  if (value === null || value === undefined) return '';
  const s = String(value).replace(/"/g, '""');
  return /[",\n\r]/.test(s) ? `"${s}"` : s;
};
const sendCsv = (res, filename, rows) => {
  if (!rows || rows.length === 0) {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.send('\ufeff');
  }
  const headers = Object.keys(rows[0]);
  const csv = [headers.join(','), ...rows.map(r => headers.map(h => csvEscape(r[h])).join(','))].join('\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send('\ufeff' + csv);
};

// ========== خروجی CSV ==========
const exportCsv = async (req, res) => {
  try {
    const { type } = req.params;
    const exportLimit = Math.min(20000, Math.max(1, parseInt(process.env.ADMIN_EXPORT_MAX_ROWS || '5000', 10)));
    let rows = [];
    if (type === 'users') {
      const r = await db.query(`
        SELECT
          u.id,
          u.name,
          u.phone,
          u.email,
          u.role,
          u.is_active,
          u.is_verified,
          u.role_selected,
          u.avatar,
          u.national_id,
          u.birth_date,
          u.gender,
          u.parent_phone,
          u.education_level,
          u.grade,
          u.field_of_study,
          u.school_name,
          u.university_name,
          u.province,
          u.city,
          u.address,
          u.postal_code,
          u.bio,
          u.profile_completed,
          u.profile_completed_at,
          u.created_at,
          u.updated_at,
          u.last_login,
          (SELECT COUNT(*) FROM saved_exams se WHERE se.user_id = u.id) as exam_count,
          (SELECT COALESCE(AVG(score_percentage), 0) FROM saved_exams se WHERE se.user_id = u.id AND se.status = 'completed') as avg_score,
          (SELECT COUNT(*) FROM classes c WHERE c.teacher_id = u.id) as classes_count,
          (SELECT COUNT(*) FROM class_members cm WHERE cm.user_id = u.id AND cm.status = 'active') as class_memberships_count,
          (SELECT COUNT(*) FROM tickets t WHERE t.user_id = u.id) as tickets_count,
          (SELECT COUNT(*) FROM payments p WHERE p.user_id = u.id AND p.status = 'success') as successful_payments_count,
          (SELECT COALESCE(SUM(p.amount), 0) FROM payments p WHERE p.user_id = u.id AND p.status = 'success') as total_paid_amount,
          (SELECT pl.name FROM subscriptions s LEFT JOIN plans pl ON pl.id = s.plan_id WHERE s.user_id = u.id ORDER BY s.created_at DESC LIMIT 1) as latest_plan_name,
          (SELECT s.status FROM subscriptions s WHERE s.user_id = u.id ORDER BY s.created_at DESC LIMIT 1) as latest_subscription_status,
          (SELECT s.end_date FROM subscriptions s WHERE s.user_id = u.id ORDER BY s.created_at DESC LIMIT 1) as latest_subscription_end_date
        FROM users u
        WHERE u.id > 0
        ORDER BY u.id
        LIMIT $1
      `, [exportLimit]);
      rows = r.rows;
    } else if (type === 'exams') {
      const r = await db.query(`SELECT se.id, se.user_id, u.name user_name, u.phone user_phone, se.exam_title, se.exam_type, se.difficulty, se.score_percentage, se.status, se.created_at, se.completed_at FROM saved_exams se LEFT JOIN users u ON u.id=se.user_id ORDER BY se.created_at DESC LIMIT $1`, [exportLimit]);
      rows = r.rows;
    } else if (type === 'classes') {
      const r = await db.query(`SELECT c.id, c.name, c.subject, c.grade_level, c.class_code, c.status, c.teacher_id, u.name teacher_name, u.phone teacher_phone, c.created_at FROM classes c LEFT JOIN users u ON u.id=c.teacher_id ORDER BY c.created_at DESC LIMIT $1`, [exportLimit]);
      rows = r.rows;
    } else if (type === 'subscriptions') {
      const r = await db.query(`SELECT s.*, u.name user_name, u.phone user_phone, p.name plan_name FROM subscriptions s LEFT JOIN users u ON u.id=s.user_id LEFT JOIN plans p ON p.id=s.plan_id ORDER BY s.created_at DESC LIMIT $1`, [exportLimit]);
      rows = r.rows;
    } else {
      return res.status(400).json({ success: false, message: 'نوع خروجی نامعتبر است' });
    }
    res.setHeader('X-Export-Row-Limit', String(exportLimit));
    res.setHeader('X-Export-Row-Count', String(rows.length));
    sendCsv(res, `${type}-${Date.now()}.csv`, rows);
  } catch (error) {
    logger.error('Export CSV error:', error);
    res.status(500).json({ success: false, message: 'خطا در خروجی CSV: ' + error.message });
  }
};

// ========== ابزار تست اشتراک و سهمیه برای ادمین ==========
const getCurrentPeriodDates = () => {
  const now = new Date();
  return {
    start: new Date(now.getFullYear(), now.getMonth(), 1),
    end: new Date(now.getFullYear(), now.getMonth() + 1, 1),
  };
};

const ensureUsageRowForAdmin = async (userId) => {
  const { start, end } = getCurrentPeriodDates();
  await db.query(
    `INSERT INTO usage_counters (user_id, period_start, period_end, exams_used, advisor_used, questions_used, classes_used, class_exams_taken, class_questions_answered, personal_exams_completed, personal_questions_answered)
     VALUES ($1, $2, $3, 0, 0, 0, 0, 0, 0, 0, 0)
     ON CONFLICT (user_id, period_start) DO NOTHING`,
    [userId, start, end]
  );
  return { start, end };
};

const getAdminTestingSubscription = async (req, res) => {
  try {
    const ent = await subscriptionService.getEntitlements(req.user.id, req.user.role);
    res.json({
      success: true,
      data: {
        entitlements: ent,
        test_features: [
          { key: 'exam_generation', label: 'سقف ساخت آزمون ماهانه', usage_column: 'exams_used' },
          { key: 'advisor_chat', label: 'سقف پیام مشاور', usage_column: 'advisor_used' },
          { key: 'class_create', label: 'سقف ساخت کلاس', usage_column: 'classes_used' }
        ],
        notes: [
          'با پر کردن مصرف یک قابلیت تا سقف پلن، می‌توانید پیام محدودیت همان قابلیت را تست کنید.',
          'برای تست سقف تعداد سوال در هر آزمون، کافی است در فرم ساخت آزمون عددی بیشتر از سقف پلن وارد کنید.',
          'بعد از خرید/تمدید/ارتقا، مصرف دوره فعلی باید صفر شود.'
        ]
      }
    });
  } catch (error) {
    logger.error('Admin testing subscription error:', error.message);
    res.status(500).json({ success: false, message: 'خطا در دریافت اطلاعات تست اشتراک' });
  }
};

const fillAdminTestingUsage = async (req, res) => {
  try {
    const feature = String(req.body?.feature || '').trim();
    const allowed = ['exam_generation', 'advisor_chat', 'class_create', 'all'];
    if (!allowed.includes(feature)) return res.status(400).json({ success: false, message: 'قابلیت تست نامعتبر است' });

    const ent = await subscriptionService.getEntitlements(req.user.id, req.user.role);
    if (!ent.plan) return res.status(400).json({ success: false, message: 'برای تست سهمیه، ابتدا یک پلن را برای ادمین فعال کنید' });

    const { start } = await ensureUsageRowForAdmin(req.user.id);
    const updates = [];
    const params = [req.user.id, start];
    const setFeature = (key, column) => {
      const f = ent.features?.[key];
      if (f && f.limit !== null && f.limit !== undefined) {
        params.push(Number(f.limit) || 0);
        updates.push(`${column} = $${params.length}`);
      }
    };

    if (feature === 'all' || feature === 'exam_generation') setFeature('exam_generation', 'exams_used');
    if (feature === 'all' || feature === 'advisor_chat') setFeature('advisor_chat', 'advisor_used');
    if (feature === 'all' || feature === 'class_create') setFeature('class_create', 'classes_used');

    // برای نمایش بهتر مصرف سوالات در UI تست، اگر سقف آزمون و سوال هر آزمون مشخص است questions_used هم پر می‌شود.
    if (feature === 'all' || feature === 'exam_generation') {
      const examLimit = ent.features?.exam_generation?.limit;
      const qLimit = ent.features?.exam_questions_per_exam?.limit;
      if (examLimit !== null && examLimit !== undefined && qLimit !== null && qLimit !== undefined) {
        params.push((Number(examLimit) || 0) * (Number(qLimit) || 0));
        updates.push(`questions_used = $${params.length}`);
      }
    }

    if (updates.length === 0) return res.status(400).json({ success: false, message: 'این قابلیت سقف قابل پر کردن ندارد یا پلن فعلی نامحدود است' });

    const result = await db.query(
      `UPDATE usage_counters SET ${updates.join(', ')}, updated_at = NOW()
       WHERE user_id = $1 AND period_start = $2
       RETURNING *`,
      params
    );
    subscriptionService.invalidateEntitlementsCache(req.user.id);
    const fresh = await subscriptionService.getEntitlements(req.user.id, req.user.role);
    res.json({ success: true, message: 'مصرف تستی تا سقف پلن پر شد', data: { usage: result.rows[0], entitlements: fresh } });
  } catch (error) {
    logger.error('Admin fill testing usage error:', error.message);
    res.status(500).json({ success: false, message: 'خطا در پر کردن مصرف تستی' });
  }
};

const resetAdminTestingUsage = async (req, res) => {
  try {
    const { start } = await ensureUsageRowForAdmin(req.user.id);
    const result = await db.query(
      `UPDATE usage_counters
       SET exams_used = 0, advisor_used = 0, questions_used = 0, classes_used = 0,
           class_exams_taken = 0, class_questions_answered = 0,
           personal_exams_completed = 0, personal_questions_answered = 0,
           updated_at = NOW()
       WHERE user_id = $1 AND period_start = $2
       RETURNING *`,
      [req.user.id, start]
    );
    subscriptionService.invalidateEntitlementsCache(req.user.id);
    const fresh = await subscriptionService.getEntitlements(req.user.id, req.user.role);
    res.json({ success: true, message: 'مصرف تستی ادمین صفر شد', data: { usage: result.rows[0], entitlements: fresh } });
  } catch (error) {
    logger.error('Admin reset testing usage error:', error.message);
    res.status(500).json({ success: false, message: 'خطا در صفر کردن مصرف تستی' });
  }
};

// ========== سلامت سیستم برای داشبورد ادمین ==========
const getSystemHealth = async (req, res) => {
  try {
    const started = Date.now();
    const dbPing = await db.query('SELECT NOW() AS now');
    const counts = {};
    const tables = ['users', 'saved_exams', 'classes', 'tickets', 'payments', 'subscriptions'];
    for (const table of tables) {
      try {
        const exists = await db.query(`SELECT to_regclass($1) AS name`, [`public.${table}`]);
        if (exists.rows[0]?.name) {
          const r = await db.query(`SELECT COUNT(*)::int AS count FROM ${table}`);
          counts[table] = r.rows[0].count;
        }
      } catch (_) { counts[table] = null; }
    }
    const mem = process.memoryUsage();
    res.json({
      success: true,
      data: {
        status: 'OK',
        pid: process.pid,
        uptime_seconds: Math.round(process.uptime()),
        node_env: process.env.NODE_ENV || 'development',
        port: process.env.PORT || 5001,
        cwd: process.cwd(),
        db: { ok: true, latency_ms: Date.now() - started, now: dbPing.rows[0]?.now },
        memory: {
          rss_mb: Math.round(mem.rss / 1024 / 1024),
          heap_used_mb: Math.round(mem.heapUsed / 1024 / 1024),
          heap_total_mb: Math.round(mem.heapTotal / 1024 / 1024),
        },
        counts,
        limits: {
          global: process.env.RATE_LIMIT_GLOBAL_MAX || '900',
          auth: process.env.RATE_LIMIT_AUTH_MAX || '40',
          admin: process.env.ADMIN_RATE_LIMIT_MAX || '260',
          expensive: process.env.RATE_LIMIT_EXPENSIVE_MAX || '30',
          concurrency: process.env.MAX_EXPENSIVE_CONCURRENCY || '80',
        }
      }
    });
  } catch (error) {
    logger.error('Admin system health error:', error);
    res.status(500).json({ success: false, message: 'خطا در دریافت سلامت سیستم' });
  }
};

// ========== لاگ امنیتی عملیات ادمین ==========
const getAdminAuditLogs = async (req, res) => {
  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS admin_audit_logs (
        id SERIAL PRIMARY KEY,
        admin_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        action VARCHAR(120) NOT NULL,
        method VARCHAR(12) NOT NULL,
        path TEXT NOT NULL,
        target_id VARCHAR(80),
        ip_address VARCHAR(80),
        user_agent TEXT,
        status_code INTEGER,
        request_id VARCHAR(120),
        metadata JSONB DEFAULT '{}'::jsonb,
        created_at TIMESTAMP DEFAULT NOW()
      )
    `);
    const limit = Math.min(200, Math.max(1, parseInt(req.query.limit || '80', 10)));
    const result = await db.query(
      `SELECT l.*, u.name AS admin_name, u.phone AS admin_phone
       FROM admin_audit_logs l
       LEFT JOIN users u ON u.id = l.admin_id
       ORDER BY l.created_at DESC
       LIMIT $1`,
      [limit]
    );
    res.json({ success: true, data: { logs: result.rows } });
  } catch (error) {
    logger.error('Admin audit logs error:', error);
    res.status(500).json({ success: false, message: 'خطا در دریافت لاگ امنیتی' });
  }
};

module.exports = {
  getDashboardStats,
  getAdminTestingSubscription,
  fillAdminTestingUsage,
  resetAdminTestingUsage,
  getSystemHealth,
  getAdminAuditLogs,
  getUsers,
  getUserById,
  updateUserStatus,
  updateUserRole,
  deleteUser,
  getMessages,
  markMessageAsRead,
  deleteMessage,
  getTickets,
  replyTicket,
  updateTicketStatus,
  deleteTicket,
  getAllSubscriptions,
  getAllExams,
  getAllClasses,
  getAllPayments,
  updateUser,
  exportCsv,
  getExamStats,
  getActivityStats
};