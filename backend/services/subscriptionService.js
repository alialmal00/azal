const logger = require('../utils/logger');
// services/subscriptionService.js
// ============================================
// 🏛️ سرویس مرکزی اشتراک (Single Source of Truth)
// --------------------------------------------
// تمام منطق Plan / Subscription / Entitlement / Usage
// فقط و فقط از این فایل عبور می‌کند.
//
// زنجیره: User → Subscription → Plan → Entitlements
//         → Features + Limits → Usage → Enforcement
//
// 📌 سیاست تغییر اشتراک:
//   - آزمون‌های ساخته شده قبلی همیشه قابل دسترسی‌اند
//   - فقط «ساخت آزمون جدید» محدود به پلن فعلی می‌شود
//   - کلاس‌های ساخته شده قبلی همیشه قابل دسترسی‌اند
//   - مشاور آموزشی: هنگام تغییر اشتراک ریست می‌شود (سهمیه جدید)
//   - upgrade: مصرف آزمون/کلاس حفظ، مشاور ریست
//   - downgrade: مصرف آزمون/کلاس حفظ (سقف جدید اعمال)، مشاور ریست
//   - renewal: مصرف آزمون/کلاس حفظ، مشاور ریست
//   - cancel: بازگشت به رایگان، مشاور ریست
// ============================================
const db = require('../config/db');

const ZIBAL_BASE_URL = process.env.ZIBAL_BASE_URL || 'https://gateway.zibal.ir';
const ZIBAL_MERCHANT = process.env.ZIBAL_MERCHANT;
const ZIBAL_API_KEY = process.env.ZIBAL_API_KEY;
const FRONTEND_URL = (process.env.FRONTEND_URL || 'https://azmoonik.ir').replace(/\/$/, '');
const API_PUBLIC_URL = (process.env.API_PUBLIC_URL || 'https://api.azmoonik.ir/api').replace(/\/$/, '');


// ============================================
// 📦 رجیستری قابلیت‌ها (Feature Keys استاندارد)
// ============================================
const FEATURES = {
    exam_generation: {
        kind: 'metered', planColumn: 'max_exams_month', usageColumn: 'exams_used',
        label: 'ساخت آزمون', unit: 'آزمون', resetPeriod: 'monthly'
    },
    exam_questions_per_exam: {
        kind: 'cap', planColumn: 'max_questions_exam',
        label: 'تعداد سوال در هر آزمون', unit: 'سوال', resetPeriod: 'none'
    },
    file_upload_size: {
        kind: 'cap', planColumn: 'max_file_size_mb',
        label: 'حجم فایل منبع', unit: 'مگابایت', resetPeriod: 'none'
    },
    class_create: {
        kind: 'metered', planColumn: 'max_classes', usageColumn: 'classes_used',
        label: 'ساخت کلاس', unit: 'کلاس', resetPeriod: 'monthly'
    },
    class_students_per_class: {
        kind: 'cap', planColumn: 'max_students_class',
        label: 'ظرفیت دانش‌آموز هر کلاس', unit: 'نفر', resetPeriod: 'none'
    },
    class_membership: {
        kind: 'cap', planColumn: null,
        label: 'عضویت در کلاس', unit: 'کلاس', resetPeriod: 'none'
    },
    advisor_chat: {
        kind: 'metered', planColumn: 'max_advisor_month', usageColumn: 'advisor_used',
        label: 'پیام مشاور آموزشی', unit: 'پیام', resetPeriod: 'monthly',
        resetOnPlanChange: true  // 📌 ریست هنگام تغییر اشتراک (ارتقا/تنزل/تمدید)
    },
    advisor_message_chars: {
        kind: 'cap', planColumn: 'max_advisor_chars',
        label: 'طول هر پیام مشاور', unit: 'کاراکتر', resetPeriod: 'none'
    },
    pdf_export: {
        kind: 'flag', planColumn: null,
        label: 'خروجی PDF', unit: null, resetPeriod: 'none'
    },
    // 📊 شمارنده‌های ردیابی (بدون سقف — فقط برای نمایش مصرف)
    class_exams_taken: {
        kind: 'metered', planColumn: null, usageColumn: 'class_exams_taken',
        label: 'آزمون‌های کلاسی', unit: 'آزمون', resetPeriod: 'monthly',
        isTrackingOnly: true  // بدون سقف — فقط ردیابی مصرف
    },
    class_questions_answered: {
        kind: 'metered', planColumn: null, usageColumn: 'class_questions_answered',
        label: 'سوالات کلاسی', unit: 'سوال', resetPeriod: 'monthly',
        isTrackingOnly: true
    },
    personal_exams_completed: {
        kind: 'metered', planColumn: null, usageColumn: 'personal_exams_completed',
        label: 'آزمون‌های شخصی', unit: 'آزمون', resetPeriod: 'monthly',
        isTrackingOnly: true
    },
    personal_questions_answered: {
        kind: 'metered', planColumn: null, usageColumn: 'personal_questions_answered',
        label: 'سوالات شخصی', unit: 'سوال', resetPeriod: 'monthly',
        isTrackingOnly: true
    },
};

const FEATURE_KEYS = Object.keys(FEATURES);

// ============================================
// 🧰 ابزار داخلی
// ============================================

// 📌 بررسی و اضافه کردن ستون‌های جدید (کش شده — فقط یک بار اجرا میشه)
let _newColumnsEnsured = false;
async function ensureNewColumns() {
    if (_newColumnsEnsured) return;
    try {
        const newColumns = [
            'class_exams_taken',
            'class_questions_answered',
            'personal_exams_completed',
            'personal_questions_answered',
        ];
        for (const col of newColumns) {
            await db.query(
                `ALTER TABLE usage_counters ADD COLUMN IF NOT EXISTS ${col} INTEGER NOT NULL DEFAULT 0`
            );
        }
        _newColumnsEnsured = true;
    } catch (e) {
        logger.warn('ensureNewColumns warning:', e.message);
        _newColumnsEnsured = true; // جلوگیری از تلاش مکرر
    }
}

let _planFeaturesTable = null;
async function planFeaturesTableExists() {
    if (_planFeaturesTable !== null) return _planFeaturesTable;
    try {
        const r = await db.query(`SELECT to_regclass('public.plan_features') AS t`);
        _planFeaturesTable = !!r.rows[0].t;
    } catch (e) {
        _planFeaturesTable = false;
    }
    return _planFeaturesTable;
}

function currentPeriod() {
    const now = new Date();
    return {
        start: new Date(now.getFullYear(), now.getMonth(), 1),
        end: new Date(now.getFullYear(), now.getMonth() + 1, 1),
    };
}

function toInt(v, fallback = 0) {
    const n = parseInt(v, 10);
    return Number.isFinite(n) ? n : fallback;
}

// ============================================
// 🔄 کش‌ها
// ============================================
let _lastExpireRun = 0;
const EXPIRE_INTERVAL_MS = 60 * 60 * 1000;
const _userExpireCache = new Map();
const USER_EXPIRE_MS = 5 * 60 * 1000;

const _entCache = new Map();
const ENT_CACHE_MS = 30 * 1000;

function invalidateEntitlementsCache(userId) {
    _entCache.delete(userId);
    _userExpireCache.delete(userId);
}


// ============================================
// 💳 ابزار پرداخت
// ============================================
let _paymentColumnsEnsured = false;
async function ensurePaymentColumns() {
    if (_paymentColumnsEnsured) return;
    const queries = [
        `CREATE TABLE IF NOT EXISTS payments (
            id SERIAL PRIMARY KEY,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            plan_id INTEGER NOT NULL REFERENCES plans(id),
            duration VARCHAR(10) NOT NULL,
            amount INTEGER NOT NULL DEFAULT 0,
            status VARCHAR(30) NOT NULL DEFAULT 'pending',
            description TEXT,
            ref_id VARCHAR(100),
            paid_at TIMESTAMP,
            created_at TIMESTAMP DEFAULT NOW()
        )`,
        `ALTER TABLE payments ADD COLUMN IF NOT EXISTS gateway VARCHAR(50) DEFAULT 'zibal'`,
        `ALTER TABLE payments ADD COLUMN IF NOT EXISTS gateway_track_id VARCHAR(100)`,
        `ALTER TABLE payments ADD COLUMN IF NOT EXISTS order_id VARCHAR(100)`,
        `ALTER TABLE payments ADD COLUMN IF NOT EXISTS callback_status VARCHAR(50)`,
        `ALTER TABLE payments ADD COLUMN IF NOT EXISTS discount_code VARCHAR(100)`,
        `ALTER TABLE payments ADD COLUMN IF NOT EXISTS discount_amount INTEGER DEFAULT 0`,
        `ALTER TABLE payments ADD COLUMN IF NOT EXISTS original_amount INTEGER`,
        `ALTER TABLE payments ADD COLUMN IF NOT EXISTS verified_at TIMESTAMP`,
        `ALTER TABLE payments ADD COLUMN IF NOT EXISTS failed_reason TEXT`,
        `CREATE INDEX IF NOT EXISTS idx_payments_track_id ON payments(gateway_track_id)`,
        `CREATE INDEX IF NOT EXISTS idx_payments_user_status ON payments(user_id, status)`,
        `ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS expires_at TIMESTAMP`,
        `ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS payment_id INTEGER`
    ];
    for (const q of queries) await db.query(q);
    _paymentColumnsEnsured = true;
}

function applyDiscount(amount) {
    return { finalAmount: amount, discountAmount: 0, discountCode: null, isFullDiscount: false };
}

async function zibalRequest(path, body) {
    if (!ZIBAL_MERCHANT) {
        const err = new Error('تنظیمات درگاه پرداخت در سرور کامل نیست');
        err.status = 500;
        throw err;
    }
    const response = await fetch(`${ZIBAL_BASE_URL}${path}`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            ...(ZIBAL_API_KEY ? { 'Authorization': `Bearer ${ZIBAL_API_KEY}` } : {})
        },
        body: JSON.stringify(body)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        const err = new Error(data.message || `خطای ارتباط با درگاه پرداخت (${response.status})`);
        err.status = 502;
        err.zibal = data;
        throw err;
    }
    return data;
}

async function createZibalPayment({ payment, user, amountToman }) {
    const amountRial = amountToman * 10;
    const orderId = `AZ-${payment.id}-${Date.now()}`;
    const callbackUrl = `${API_PUBLIC_URL}/subscription/zibal/callback`;
    const data = await zibalRequest('/v1/request', {
        merchant: ZIBAL_MERCHANT,
        amount: amountRial,
        callbackUrl,
        description: payment.description || 'خرید اشتراک آزمونیک',
        orderId,
        mobile: user?.phone || undefined,
        nationalCode: user?.national_id || undefined
    });
    if (data.result !== 100 || !data.trackId) {
        const err = new Error(data.message || `خطای ایجاد پرداخت: ${data.result}`);
        err.status = 502;
        err.zibal = data;
        throw err;
    }
    await db.query(
        `UPDATE payments SET gateway = 'zibal', gateway_track_id = $1, order_id = $2 WHERE id = $3`,
        [String(data.trackId), orderId, payment.id]
    );
    return {
        trackId: data.trackId,
        orderId,
        payment_url: `${ZIBAL_BASE_URL}/start/${data.trackId}`
    };
}

// ============================================
// 1) expireStaleSubscriptions
// ============================================
async function expireStaleSubscriptions(userId = null) {
    const now = Date.now();
    if (!userId && (now - _lastExpireRun) < EXPIRE_INTERVAL_MS) return;
    if (!userId) _lastExpireRun = now;

    if (userId) {
        const lastRun = _userExpireCache.get(userId) || 0;
        if ((now - lastRun) < USER_EXPIRE_MS) return;
        _userExpireCache.set(userId, now);
    }

    try {
        if (userId) {
            await db.query(
                `UPDATE subscriptions SET status = 'expired', updated_at = NOW()
                 WHERE user_id = $1 AND status = 'active' AND end_date < CURRENT_DATE`,
                [userId]
            );
        } else {
            await db.query(
                `UPDATE subscriptions SET status = 'expired', updated_at = NOW()
                 WHERE status = 'active' AND end_date < CURRENT_DATE`
            );
        }
    } catch (e) {
        logger.warn('expireStaleSubscriptions:', e.message);
    }
}

// ============================================
// 2) getSubscription
// ============================================
async function getSubscription(userId) {
    await expireStaleSubscriptions(userId);
    const r = await db.query(
        `SELECT
            s.id            AS subscription_id,
            s.user_id       AS user_id,
            s.plan_id       AS plan_id,
            s.duration      AS duration,
            s.start_date    AS start_date,
            s.end_date      AS end_date,
            s.status        AS status,
            s.created_at    AS created_at,
            p.name          AS plan_name,
            p.panel_type    AS panel_type
         FROM subscriptions s
         JOIN plans p ON p.id = s.plan_id
         WHERE s.user_id = $1 AND s.status = 'active' AND s.end_date >= CURRENT_DATE
         ORDER BY s.end_date DESC
         LIMIT 1`,
        [userId]
    );
    if (r.rows.length === 0) return null;
    const row = r.rows[0];
    return {
        id: row.subscription_id,
        user_id: row.user_id,
        plan_id: row.plan_id,
        plan_name: row.plan_name,
        panel_type: row.panel_type,
        duration: row.duration,
        start_date: row.start_date,
        end_date: row.end_date,
        status: row.status,
        created_at: row.created_at,
    };
}

// ============================================
// 3) getCurrentPlan
// ============================================
async function getFreePlanForRole(role) {
    const r = await db.query(
        `SELECT * FROM plans
         WHERE panel_type = $1 AND is_active = true
           AND (name = 'رایگان' OR is_default = true OR COALESCE(price_1m, 0) = 0)
         ORDER BY CASE WHEN name = 'رایگان' THEN 0 ELSE 1 END
         LIMIT 1`,
        [role]
    );
    return r.rows[0] || null;
}

async function getCurrentPlan(userId, role = null) {
    const subscription = await getSubscription(userId);
    if (subscription) {
        const p = await db.query('SELECT * FROM plans WHERE id = $1', [subscription.plan_id]);
        if (p.rows[0]) return { plan: p.rows[0], subscription, isFree: false };
    }

    const userRole = role || (await db.query('SELECT role FROM users WHERE id = $1', [userId])).rows[0]?.role || 'student';
    const historyR = await db.query('SELECT COUNT(*)::int AS count FROM subscriptions WHERE user_id = $1', [userId]);
    const hasAnySubscriptionHistory = toInt(historyR.rows[0]?.count) > 0;

    // پلن رایگان فقط برای حسابی فعال می‌شود که هیچ سابقه اشتراکی ندارد.
    if (!hasAnySubscriptionHistory) {
        const freePlan = await getFreePlanForRole(userRole);
        if (freePlan) {
            try { await ensureFreeSubscription(userId, userRole); } catch (e) { /* بی‌اثر */ }
            return { plan: freePlan, subscription: null, isFree: true };
        }
    }

    return { plan: null, subscription: null, isFree: false };
}

async function ensureFreeSubscription(userId, role) {
    const existing = await getSubscription(userId);
    if (existing) return existing;

    // قانون: پلن رایگان برای هر حساب فقط یک‌بار و فقط در نبود هرگونه سابقه اشتراک فعال می‌شود.
    const history = await db.query('SELECT COUNT(*)::int AS count FROM subscriptions WHERE user_id = $1', [userId]);
    if (toInt(history.rows[0]?.count) > 0) {
        logger.info(`Free plan skipped for user ${userId}: subscription history exists`);
        return null;
    }

    const freePlan = await getFreePlanForRole(role);
    if (!freePlan) return null;

    const r = await db.query(
        `INSERT INTO subscriptions (user_id, plan_id, duration, start_date, end_date, expires_at, status, created_at, updated_at)
         VALUES ($1, $2, '1m', CURRENT_DATE, CURRENT_DATE + INTERVAL '1 month', (CURRENT_DATE + INTERVAL '1 month')::timestamp, 'active', NOW(), NOW())
         RETURNING *`,
        [userId, freePlan.id]
    );
    logger.info(`Free plan ensured for user ${userId} (${role})`);
    return r.rows[0];
}

// ============================================
// 4) getFeatureLimits
// ============================================
async function getFeatureLimits(plan) {
    const limits = {};
    if (!plan || !plan.id) return limits;

    for (const key of FEATURE_KEYS) {
        const f = FEATURES[key];
        let limit = null;
        if (f.planColumn && plan[f.planColumn] !== undefined && plan[f.planColumn] !== null) {
            limit = f.kind === 'flag' ? null : toInt(plan[f.planColumn], null);
        }
        if (key === 'pdf_export') limit = null;
        limits[key] = {
            key, kind: f.kind, is_enabled: true, limit,
            label: f.label, unit: f.unit, reset_period: f.resetPeriod,
        };
    }

    if (await planFeaturesTableExists()) {
        try {
            const r = await db.query(
                'SELECT feature_key, is_enabled, limit_value, reset_period FROM plan_features WHERE plan_id = $1',
                [plan.id]
            );
            for (const row of r.rows) {
                if (!FEATURES[row.feature_key]) continue;
                const l = limits[row.feature_key];
                l.is_enabled = !!row.is_enabled;
                if (row.limit_value !== null && row.limit_value !== undefined) {
                    l.limit = toInt(row.limit_value, l.limit);
                }
                if (row.reset_period) l.reset_period = row.reset_period;
            }
        } catch (e) {
            logger.warn('plan_features read failed, using plans columns:', e.message);
        }
    }
    // دانش‌آموز در همه پلن‌ها می‌تواند تا سقف ۲۰ کلاس عضو شود؛
    // این مقدار باید بعد از plan_features هم تثبیت شود.
    if (limits.class_membership) {
        limits.class_membership.limit = 20;
        limits.class_membership.is_enabled = true;
    }
    return limits;
}

// ============================================
// 5) getUsage
// ============================================
async function getUsage(userId) {
    const { start, end } = currentPeriod();
    await ensureNewColumns();

    // مصرف پلن باید فقط از usage_counters دوره فعلی خوانده شود.
    // داده‌های تاریخی آزمون‌ها نباید سهمیه پلن جدید را مصرف‌شده نشان دهند.
    try {
        await db.query(
            `INSERT INTO usage_counters (user_id, period_start, period_end, exams_used, advisor_used, questions_used, classes_used, class_exams_taken, class_questions_answered, personal_exams_completed, personal_questions_answered)
             VALUES ($1, $2, $3, 0, 0, 0, 0, 0, 0, 0, 0)
             ON CONFLICT (user_id, period_start) DO NOTHING`,
            [userId, start, end]
        );
    } catch (_) {
        // اگر constraint موجود نبود
        await db.query(
            `INSERT INTO usage_counters (user_id, period_start, period_end, exams_used, advisor_used, questions_used, classes_used, class_exams_taken, class_questions_answered, personal_exams_completed, personal_questions_answered)
             SELECT $1, $2, $3, 0, 0, 0, 0, 0, 0, 0, 0
             WHERE NOT EXISTS (SELECT 1 FROM usage_counters WHERE user_id = $1 AND period_start = $2)`,
            [userId, start, end]
        );
    }

    const r = await db.query(
        `SELECT * FROM usage_counters
         WHERE user_id = $1 AND period_start = $2
         ORDER BY id ASC LIMIT 1`,
        [userId, start]
    );
    const row = r.rows[0] || {};
    return {
        id: row.id || null,
        user_id: userId,
        period_start: row.period_start || start,
        period_end: row.period_end || end,
        exams_used: toInt(row.exams_used),
        advisor_used: toInt(row.advisor_used),
        questions_used: toInt(row.questions_used),
        classes_used: toInt(row.classes_used),
        class_exams_taken: toInt(row.class_exams_taken),
        class_questions_answered: toInt(row.class_questions_answered),
        personal_exams_completed: toInt(row.personal_exams_completed),
        personal_questions_answered: toInt(row.personal_questions_answered),
    };
}

// ============================================
// 6) getEntitlements (کش ۳۰ ثانیه‌ای)
// ============================================
async function getEntitlements(userId, role = null) {
    const now = Date.now();
    const cached = _entCache.get(userId);
    if (cached && (now - cached.ts) < ENT_CACHE_MS) {
        return cached.data;
    }
    const { plan, subscription, isFree } = await getCurrentPlan(userId, role);
    const usage = await getUsage(userId);

    if (!plan) {
        return { plan: null, subscription: null, usage, features: {} };
    }

    const featureLimits = await getFeatureLimits(plan);
    const features = {};

    for (const key of FEATURE_KEYS) {
        const f = featureLimits[key];
        const used = f.kind === 'metered' ? usage[FEATURES[key].usageColumn] : null;
        const remaining = f.kind === 'metered' && f.limit !== null
            ? Math.max(0, f.limit - used)
            : null;
        features[key] = {
            ...f,
            used,
            remaining,
        };
    }

    const result = {
        plan: {
            id: plan.id,
            name: plan.name || 'رایگان',
            panel_type: plan.panel_type,
            is_free: isFree || plan.name === 'رایگان' || toInt(plan.price_1m) === 0,
            price_1m: toInt(plan.price_1m),
            price_3m: toInt(plan.price_3m),
            price_9m: toInt(plan.price_9m),
            description: plan.description || null,
        },
        subscription,
        usage: {
            exams_used: usage.exams_used,
            questions_used: usage.questions_used,
            advisor_used: usage.advisor_used,
            classes_used: usage.classes_used,
            class_exams_taken: usage.class_exams_taken,
            class_questions_answered: usage.class_questions_answered,
            personal_exams_completed: usage.personal_exams_completed,
            personal_questions_answered: usage.personal_questions_answered,
        },
        features,
    };
    _entCache.set(userId, { ts: Date.now(), data: result });
    return result;
}

// ============================================
// 7) checkLimit — بررسی خالص (بدون مصرف)
// ============================================
async function checkLimit(userId, featureKey, opts = {}) {
    const { amount = 1, capValue = null, limitOwner = null } = opts;
    const f = FEATURES[featureKey];
    if (!f) return { allowed: true, reason: 'unknown_feature' };

    const ownerId = limitOwner || userId;
    const ent = await getEntitlements(ownerId);

    if (opts.isAdmin) {
        return { allowed: true, unlimited: true, feature: ent.features[featureKey] };
    }

    if (!ent.plan) {
        return {
            allowed: false, reason: 'no_plan',
            message: 'هیچ پلنی برای نقش شما تعریف نشده است',
            redirect: '/dashboard/subscription',
        };
    }

    const feature = ent.features[featureKey];
    if (!feature) {
        return { allowed: true, feature: null };
    }

    if (!feature.is_enabled) {
        return {
            allowed: false, reason: 'feature_disabled', feature,
            message: `${feature.label} در پلن «${ent.plan.name}» فعال نیست. برای استفاده، اشتراک خود را تمدید یا ارتقا دهید.`,
            redirect: '/dashboard/subscription',
        };
    }

    switch (feature.kind) {
        case 'flag':
            return { allowed: true, feature };

        case 'cap': {
            if (feature.limit === null || feature.limit === undefined) {
                return { allowed: true, feature };
            }
            if (capValue !== null && capValue > feature.limit) {
                return {
                    allowed: false, reason: 'cap_exceeded', feature,
                    limit: feature.limit, requested: capValue,
                    message: `${feature.label} در پلن «${ent.plan.name}» حداکثر ${feature.limit} ${feature.unit || ''} است.`,
                    redirect: '/dashboard/subscription',
                };
            }
            return { allowed: true, feature, limit: feature.limit };
        }

        case 'metered':
        default: {
            const used = feature.used || 0;
            if (feature.limit === null || feature.limit === undefined) {
                return { allowed: true, feature, used, remaining: null };
            }
            if (used + amount > feature.limit) {
                const remaining = Math.max(0, feature.limit - used);
                return {
                    allowed: false, reason: 'limit_exceeded', feature,
                    used, limit: feature.limit, remaining,
                    message: `سقف ${feature.limit} ${f.unit} ${f.label} در این ماه کامل شده است. تا زمانی که اشتراک خود را تمدید یا ارتقا نکنید، امکان استفاده بیشتر از این بخش را ندارید.`,
                    redirect: '/dashboard/subscription',
                };
            }
            return {
                allowed: true, feature,
                used, limit: feature.limit,
                remaining: feature.limit - used - amount,
            };
        }
    }
}

// ============================================
// 8) checkFeature — بررسی ساده فعال/غیرفعال
// ============================================
async function checkFeature(userId, featureKey) {
    const ent = await getEntitlements(userId);
    if (!ent.plan) return { allowed: false, reason: 'no_plan' };
    const f = ent.features[featureKey];
    if (!f) return { allowed: true, reason: 'unknown_feature' };
    return { allowed: f.is_enabled, feature: f };
}

// ============================================
// 9) consumeMetered — بررسی + مصرف اتمیک
// ============================================
async function consumeMetered(userId, featureKey, amount = 1) {
    const f = FEATURES[featureKey];
    if (!f || f.kind !== 'metered') {
        return { allowed: true, skipped: true };
    }
    const column = f.usageColumn;
    const { start, end } = currentPeriod();

    // 📌 مطمئن بش ستون‌های جدید وجود دارن
    await ensureNewColumns();

    const client = await db.pool.connect();
    try {
        await client.query('BEGIN');

        try {
            await client.query(
                `INSERT INTO usage_counters (user_id, period_start, period_end, exams_used, advisor_used, questions_used, classes_used, class_exams_taken, class_questions_answered, personal_exams_completed, personal_questions_answered)
                 VALUES ($1, $2, $3, 0, 0, 0, 0, 0, 0, 0, 0)
                 ON CONFLICT (user_id, period_start) DO NOTHING`,
                [userId, start, end]
            );
        } catch (e) {
            // 📌 اگه INSERT با ستون‌های جدید شکست خورد، بدون اونا تلاش کن
            try {
                await client.query(
                    `INSERT INTO usage_counters (user_id, period_start, period_end, exams_used, advisor_used, questions_used, classes_used)
                     VALUES ($1, $2, $3, 0, 0, 0, 0)
                     ON CONFLICT (user_id, period_start) DO NOTHING`,
                    [userId, start, end]
                );
            } catch (e2) {
                await client.query(
                    `INSERT INTO usage_counters (user_id, period_start, period_end, exams_used, advisor_used, questions_used, classes_used)
                     SELECT $1, $2, $3, 0, 0, 0, 0
                     WHERE NOT EXISTS (SELECT 1 FROM usage_counters WHERE user_id = $1 AND period_start = $2)`,
                    [userId, start, end]
                );
            }
        }

        const locked = await client.query(
            `SELECT id, ${column} AS used FROM usage_counters
             WHERE user_id = $1 AND period_start = $2
             ORDER BY id ASC LIMIT 1 FOR UPDATE`,
            [userId, start]
        );

        if (locked.rows.length === 0) {
            await client.query('ROLLBACK');
            // 📌 اگه رکورد پیدا نشد، برای isTrackingOnly فقط skip کن
            if (f.isTrackingOnly) {
                return { allowed: true, skipped: true, reason: 'no_usage_row' };
            }
            return { allowed: true, skipped: true };
        }

        const { plan } = await getCurrentPlan(userId);
        const featureLimits = plan ? await getFeatureLimits(plan) : {};
        const feat = featureLimits[featureKey];
        const used = toInt(locked.rows[0]?.used);

        if (feat && feat.is_enabled === false) {
            await client.query('ROLLBACK');
            return {
                allowed: false, reason: 'feature_disabled',
                message: `${f.label} در پلن «${plan?.name || '—'}» فعال نیست.`,
                redirect: '/dashboard/subscription',
            };
        }
        if (feat && feat.limit !== null && feat.limit !== undefined && used + amount > feat.limit) {
            await client.query('ROLLBACK');
            return {
                allowed: false, reason: 'limit_exceeded',
                used, limit: feat.limit,
                remaining: Math.max(0, feat.limit - used),
                message: `سقف ${feat.limit} ${f.unit} ${f.label} در این ماه کامل شده است. تا زمانی که اشتراک خود را تمدید یا ارتقا نکنید، امکان استفاده بیشتر از این بخش را ندارید.`,
                redirect: '/dashboard/subscription',
            };
        }

        // 📌 سعی کن UPDATE رو انجام بدی، اگه ستون وجود نداره skip کن
        try {
            const upd = await client.query(
                `UPDATE usage_counters SET ${column} = ${column} + $1, updated_at = CURRENT_TIMESTAMP
                 WHERE id = $2 RETURNING *`,
                [amount, locked.rows[0].id]
            );
            await client.query('COMMIT');
            invalidateEntitlementsCache(userId);
            return { allowed: true, used: used + amount, usage: upd.rows[0] };
        } catch (updateErr) {
            await client.query('ROLLBACK');
            // 📌 اگه UPDATE شکست خورد (مثلاً ستون وجود نداره)، برای isTrackingOnly فقط لاگ بزن
            if (f.isTrackingOnly) {
                logger.warn(`⚠️ Tracking column '${column}' not found in DB. Skipping tracking for '${featureKey}'. Run migration!`);
                return { allowed: true, skipped: true, reason: 'column_missing' };
            }
            throw updateErr;
        }
    } catch (e) {
        try { await client.query('ROLLBACK'); } catch (_) { /* ignore */ }
        logger.error(`consumeMetered(${featureKey}) error:`, e.message);
        throw e;
    } finally {
        client.release();
    }
}

// ============================================
// 10) consumeExam — بررسی + مصرف اتمیک آزمون
// 📌 همچنین سقف سوال هر آزمون (cap) را بررسی می‌کند
// ============================================
async function consumeExam(userId, numQuestions = 0) {
    const { start, end } = currentPeriod();

    // 📌 مطمئن بش ستون‌های جدید وجود دارن
    await ensureNewColumns();

    const client = await db.pool.connect();
    try {
        await client.query('BEGIN');
        try {
            await client.query(
                `INSERT INTO usage_counters (user_id, period_start, period_end, exams_used, advisor_used, questions_used, classes_used, class_exams_taken, class_questions_answered, personal_exams_completed, personal_questions_answered)
                 VALUES ($1, $2, $3, 0, 0, 0, 0, 0, 0, 0, 0)
                 ON CONFLICT (user_id, period_start) DO NOTHING`,
                [userId, start, end]
            );
        } catch (e) {
            await client.query(
                `INSERT INTO usage_counters (user_id, period_start, period_end, exams_used, advisor_used, questions_used, classes_used, class_exams_taken, class_questions_answered, personal_exams_completed, personal_questions_answered)
                 SELECT $1, $2, $3, 0, 0, 0, 0, 0, 0, 0, 0
                 WHERE NOT EXISTS (SELECT 1 FROM usage_counters WHERE user_id = $1 AND period_start = $2)`,
                [userId, start, end]
            );
        }

        const locked = await client.query(
            `SELECT id, exams_used, questions_used FROM usage_counters
             WHERE user_id = $1 AND period_start = $2
             ORDER BY id ASC LIMIT 1 FOR UPDATE`,
            [userId, start]
        );

        const { plan } = await getCurrentPlan(userId);
        const featureLimits = plan ? await getFeatureLimits(plan) : {};

        // 🔒 بررسی ۱: سقف تعداد آزمون ماهانه (metered)
        const examFeat = featureLimits.exam_generation;
        const examsUsed = toInt(locked.rows[0]?.exams_used);

        if (examFeat && examFeat.is_enabled === false) {
            await client.query('ROLLBACK');
            return {
                allowed: false, reason: 'feature_disabled',
                message: 'ساخت آزمون در پلن شما فعال نیست. اشتراک خود را تمدید یا ارتقا دهید.',
                redirect: '/dashboard/subscription',
            };
        }

        if (examFeat && examFeat.limit !== null && examFeat.limit !== undefined && examsUsed + 1 > examFeat.limit) {
            await client.query('ROLLBACK');
            return {
                allowed: false, reason: 'limit_exceeded', feature: 'exam_generation',
                used: examsUsed, limit: examFeat.limit,
                remaining: Math.max(0, examFeat.limit - examsUsed),
                message: `سقف ${examFeat.limit} آزمون ماهانه شما کامل شده است. تا زمانی که اشتراک خود را تمدید یا ارتقا نکنید، امکان ساخت آزمون جدید را ندارید.`,
                redirect: '/dashboard/subscription',
            };
        }

        // 🔒 بررسی ۲: سقف تعداد سوال هر آزمون (cap) — 🐛 قبلاً چک نمی‌شد!
        const questionFeat = featureLimits.exam_questions_per_exam;
        if (questionFeat && questionFeat.limit !== null && questionFeat.limit !== undefined && numQuestions > questionFeat.limit) {
            await client.query('ROLLBACK');
            return {
                allowed: false, reason: 'cap_exceeded', feature: 'exam_questions_per_exam',
                limit: questionFeat.limit, requested: numQuestions,
                message: `حداکثر ${questionFeat.limit} سوال در هر آزمون مجاز است. شما ${numQuestions} سوال درخواست کرده‌اید.`,
                redirect: '/dashboard/subscription',
            };
        }

        const upd = await client.query(
            `UPDATE usage_counters
             SET exams_used = exams_used + 1,
                 questions_used = questions_used + $1,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $2
             RETURNING *`,
            [numQuestions, locked.rows[0].id]
        );

        await client.query('COMMIT');
        invalidateEntitlementsCache(userId);
        return { allowed: true, usage: upd.rows[0] };
    } catch (e) {
        try { await client.query('ROLLBACK'); } catch (_) { /* ignore */ }
        logger.error('consumeExam error:', e.message);
        throw e;
    } finally {
        client.release();
    }
}

// ============================================
// 11) decrementUsage — جبران مصرف
// ============================================
async function decrementUsage(userId, featureKey, amount = 1) {
    const f = FEATURES[featureKey];
    if (!f || f.kind !== 'metered') return;
    const { start } = currentPeriod();
    await db.query(
        `UPDATE usage_counters
         SET ${f.usageColumn} = GREATEST(0, ${f.usageColumn} - $1), updated_at = CURRENT_TIMESTAMP
         WHERE user_id = $2 AND period_start = $3`,
        [amount, userId, start]
    );
    invalidateEntitlementsCache(userId);
}

// ============================================
// 12) resetUsage — ریست مصرف (فقط برای ماه جدید)
// 📌 upgrade: مصرف فعلی حفظ می‌شود (صفر نمی‌شود)
// 📌 فقط برای ماه جدید (period_start جدید) رکورد صفر ایجاد می‌شود
// ============================================
async function resetUsage(userId) {
    const { start, end } = currentPeriod();

    // 📌 مطمئن بش ستون‌های جدید وجود دارن
    await ensureNewColumns();

    try {
        await db.query(
            `INSERT INTO usage_counters (user_id, period_start, period_end, exams_used, advisor_used, questions_used, classes_used, class_exams_taken, class_questions_answered, personal_exams_completed, personal_questions_answered)
             VALUES ($1, $2, $3, 0, 0, 0, 0, 0, 0, 0, 0)
             ON CONFLICT (user_id, period_start)
             DO UPDATE SET exams_used = 0, advisor_used = 0, questions_used = 0, classes_used = 0, class_exams_taken = 0, class_questions_answered = 0, personal_exams_completed = 0, personal_questions_answered = 0, updated_at = CURRENT_TIMESTAMP`,
            [userId, start, end]
        );
    } catch (e) {
        await db.query(
            `UPDATE usage_counters SET exams_used = 0, advisor_used = 0, questions_used = 0, classes_used = 0, class_exams_taken = 0, class_questions_answered = 0, personal_exams_completed = 0, personal_questions_answered = 0
             WHERE user_id = $1 AND period_start = $2`,
            [userId, start]
        );
    }
    invalidateEntitlementsCache(userId);
}

// ریست کامل مصرف دوره فعلی هنگام خرید/تمدید/ارتقای اشتراک
async function resetAllUsageOnSubscriptionChange(userId, client = null) {
    const query = client ? client.query.bind(client) : db.query.bind(db);
    const { start, end } = currentPeriod();
    await ensureNewColumns();
    try {
        await query(
            `INSERT INTO usage_counters (user_id, period_start, period_end, exams_used, advisor_used, questions_used, classes_used, class_exams_taken, class_questions_answered, personal_exams_completed, personal_questions_answered)
             VALUES ($1, $2, $3, 0, 0, 0, 0, 0, 0, 0, 0)
             ON CONFLICT (user_id, period_start)
             DO UPDATE SET
                exams_used = 0,
                advisor_used = 0,
                questions_used = 0,
                classes_used = 0,
                class_exams_taken = 0,
                class_questions_answered = 0,
                personal_exams_completed = 0,
                personal_questions_answered = 0,
                updated_at = CURRENT_TIMESTAMP`,
            [userId, start, end]
        );
    } catch (_) {
        await query(
            `UPDATE usage_counters SET
                exams_used = 0,
                advisor_used = 0,
                questions_used = 0,
                classes_used = 0,
                class_exams_taken = 0,
                class_questions_answered = 0,
                personal_exams_completed = 0,
                personal_questions_answered = 0,
                updated_at = CURRENT_TIMESTAMP
             WHERE user_id = $1 AND period_start = $2`,
            [userId, start]
        );
    }
    invalidateEntitlementsCache(userId);
}

// ============================================
// 12b) carryOverUsage — حفظ مصرف فعلی هنگام upgrade
// 📌 مصرف فعلی حفظ می‌شود، فقط سقف‌ها عوض می‌شوند
// ============================================
async function carryOverUsage(userId) {
    // مصرف فعلی حفظ می‌شود — فقط کش رو باطل کن تا سقف‌های جدید اعمال بشه
    invalidateEntitlementsCache(userId);
}

// ============================================
// 12c) resetFeatureUsage — ریست مصرف یک قابلیت خاص
// 📌 فقط ستون usage مربوطه صفر می‌شود
// ============================================
async function resetFeatureUsage(userId, featureKey) {
    const f = FEATURES[featureKey];
    if (!f || f.kind !== 'metered' || !f.usageColumn) return;
    const { start } = currentPeriod();
    await db.query(
        `UPDATE usage_counters SET ${f.usageColumn} = 0, updated_at = CURRENT_TIMESTAMP
         WHERE user_id = $1 AND period_start = $2`,
        [userId, start]
    );
    invalidateEntitlementsCache(userId);
}

// ============================================
// 12d) resetFeaturesOnPlanChange — ریست قابلیت‌هایی که هنگام تغییر اشتراک باید صفر شوند
// 📌 قابلیت‌هایی با resetOnPlanChange: true ریست می‌شوند
// 📌 مشاور آموزشی: ریست می‌شود (سهمیه جدید)
// 📌 آزمون و کلاس: حفظ می‌شوند (داده‌های قبلی)
// ============================================
async function resetFeaturesOnPlanChange(userId, client = null) {
    const query = client ? client.query.bind(client) : db.query.bind(db);
    const { start } = currentPeriod();
    for (const key of FEATURE_KEYS) {
        const f = FEATURES[key];
        if (f.resetOnPlanChange && f.kind === 'metered' && f.usageColumn) {
            await query(
                `UPDATE usage_counters SET ${f.usageColumn} = 0, updated_at = CURRENT_TIMESTAMP
                 WHERE user_id = $1 AND period_start = $2`,
                [userId, start]
            );
        }
    }
    invalidateEntitlementsCache(userId);
}

// ============================================
// 13) purchase / verify / cancel
// ============================================
const DURATIONS = {
    '1m': { interval: '1 month', label: '۱ ماهه', priceCol: 'price_1m' },
    '3m': { interval: '3 months', label: '۳ ماهه', priceCol: 'price_3m' },
    '9m': { interval: '9 months', label: '۹ ماهه', priceCol: 'price_9m' },
};

async function purchaseRequest(userId, userRole, planId, duration) {
    await ensurePaymentColumns();
    const d = DURATIONS[duration];
    if (!d) {
        const err = new Error('مدت زمان اشتراک نامعتبر است');
        err.status = 400;
        throw err;
    }

    const planR = await db.query('SELECT * FROM plans WHERE id = $1 AND is_active = true', [planId]);
    const plan = planR.rows[0];
    if (!plan) {
        const err = new Error('پلن مورد نظر یافت نشد');
        err.status = 404;
        throw err;
    }

    if (plan.panel_type && userRole && plan.panel_type !== userRole && userRole !== 'admin') {
        const err = new Error(`این پلن مخصوص پنل «${plan.panel_type}» است و با نقش شما سازگار نیست`);
        err.status = 403;
        throw err;
    }

    const originalAmount = toInt(plan[d.priceCol]); // تومان
    const isAdminPurchase = userRole === 'admin';

    if (originalAmount <= 0 && !isAdminPurchase) {
        const err = new Error('پلن رایگان به صورت خودکار برای کاربران بدون اشتراک فعال می‌شود و قابل خرید نیست. برای تمدید یا ارتقا، یکی از پلن‌های غیررایگان را انتخاب کنید.');
        err.status = 400;
        throw err;
    }

    const discount = applyDiscount(originalAmount);
    const finalAmount = isAdminPurchase ? 0 : discount.finalAmount;

    const userR = await db.query('SELECT id, name, phone, national_id FROM users WHERE id = $1', [userId]);
    const user = userR.rows[0] || {};

    const payR = await db.query(
        `INSERT INTO payments (user_id, plan_id, duration, amount, status, description, created_at,
                               gateway, discount_code, discount_amount, original_amount)
         VALUES ($1, $2, $3, $4, 'pending', $5, CURRENT_TIMESTAMP,
                 'zibal', $6, $7, $8)
         RETURNING *`,
        [
            userId,
            planId,
            duration,
            finalAmount,
            `${isAdminPurchase ? 'فعال‌سازی رایگان ادمین' : 'خرید اشتراک'} ${plan.name} - ${d.label}`,
            discount.discountCode,
            isAdminPurchase ? originalAmount : discount.discountAmount,
            originalAmount
        ]
    );
    let payment = payR.rows[0];

    // ادمین برای همه پنل‌ها و پلن‌ها پرداخت نمی‌کند؛ اشتراک انتخابی مستقیم فعال می‌شود.
    if (isAdminPurchase) {
        const verified = await verifyPayment(payment.id, userId, `ADMIN-FREE-${payment.id}-${Date.now()}`);
        return { payment: verified.payment, subscription: verified.subscription, simulated: false, adminFree: true };
    }

    const zibal = await createZibalPayment({ payment, user, amountToman: finalAmount });
    payment = { ...payment, gateway_track_id: String(zibal.trackId), order_id: zibal.orderId };
    return {
        payment,
        subscription: null,
        simulated: false,
        payment_url: zibal.payment_url,
        trackId: zibal.trackId
    };
}

// ============================================
// 14) verifyPayment — فعال‌سازی اشتراک
// 📌 آزمون‌ها و کلاس‌ها: مصرف فعلی حفظ می‌شود (صفر نمی‌شود!)
// 📌 مشاور آموزشی: ریست می‌شود (سهمیه کامل پلن جدید)
// 📌 آزمون‌های قبلی همیشه قابل دسترسی‌اند
// ============================================
async function verifyPayment(paymentId, userId, refId = null) {
    const client = await db.pool.connect();
    try {
        await client.query('BEGIN');

        const payR = await client.query(
            `SELECT * FROM payments WHERE id = $1 AND user_id = $2 FOR UPDATE`,
            [paymentId, userId]
        );
        const payment = payR.rows[0];
        if (!payment) {
            await client.query('ROLLBACK');
            const err = new Error('پرداخت یافت نشد');
            err.status = 404;
            throw err;
        }

        if (payment.status === 'success') {
            await client.query('COMMIT');
            const sub = await getSubscription(userId);
            return { payment, subscription: sub, already: true };
        }
        if (payment.status !== 'pending') {
            await client.query('ROLLBACK');
            const err = new Error('این پرداخت قابل تایید نیست');
            err.status = 400;
            throw err;
        }

        const d = DURATIONS[payment.duration] || DURATIONS['1m'];

        // ۱) ثبت موفقیت پرداخت
        await client.query(
            `UPDATE payments SET status = 'success', ref_id = $2, paid_at = COALESCE(paid_at, CURRENT_TIMESTAMP), verified_at = CURRENT_TIMESTAMP WHERE id = $1`,
            [paymentId, refId]
        );

        // ۲) محاسبه تمدید: اگر کاربر اشتراک فعال غیررایگان دارد و هنوز زمان باقی مانده،
        // زمان باقی‌مانده از دست نمی‌رود و پلن جدید از انتهای همان اشتراک شروع می‌شود.
        const activeSubR = await client.query(
            `SELECT s.*, p.price_1m, p.name AS plan_name
             FROM subscriptions s
             JOIN plans p ON p.id = s.plan_id
             WHERE s.user_id = $1 AND s.status = 'active' AND s.end_date >= CURRENT_DATE
             ORDER BY s.end_date DESC
             LIMIT 1
             FOR UPDATE`,
            [userId]
        );
        const activeSub = activeSubR.rows[0] || null;
        // همیشه $5 را با cast مشخص در query استفاده می‌کنیم؛ در غیر این صورت وقتی اشتراک فعال پولی وجود ندارد
        // و baseDateSql برابر CURRENT_DATE می‌شد، PostgreSQL نمی‌توانست type پارامتر بلااستفاده $5 را تشخیص دهد.
        const baseDateSql = `COALESCE(GREATEST($5::date, CURRENT_DATE), CURRENT_DATE)`;
        const baseDateParam = activeSub && Number(activeSub.price_1m || 0) > 0 ? activeSub.end_date : null;

        // ۳) انقضای اشتراک‌های قبلی
        await client.query(
            `UPDATE subscriptions SET status = 'expired', updated_at = NOW()
             WHERE user_id = $1 AND status = 'active'`,
            [userId]
        );

        // ۴) فعال‌سازی اشتراک جدید
        const subR = await client.query(
            `INSERT INTO subscriptions (user_id, plan_id, duration, start_date, end_date, expires_at, status, payment_id, created_at, updated_at)
             VALUES ($1, $2, $3, ${baseDateSql}, ${baseDateSql} + $4::interval, (${baseDateSql} + $4::interval)::timestamp, 'active', $6, NOW(), NOW())
             RETURNING *`,
            [userId, payment.plan_id, payment.duration, d.interval, baseDateParam, payment.id]
        );

        // ۴) 📌 مصرف فعلی حفظ می‌شود — فقط رکورد ماه جاری مطمئن بشه وجود داره
        // قبلاً اینجا صفر می‌کردیم (resetUsage) که باعث می‌شد upgrade هم مصرف رو صفر کنه!
        const { start, end } = currentPeriod();
        try {
            await client.query(
                `INSERT INTO usage_counters (user_id, period_start, period_end, exams_used, advisor_used, questions_used, classes_used, class_exams_taken, class_questions_answered, personal_exams_completed, personal_questions_answered)
                 VALUES ($1, $2, $3, 0, 0, 0, 0, 0, 0, 0, 0)
                 ON CONFLICT (user_id, period_start) DO NOTHING`,
                [userId, start, end]
            );
        } catch (e) {
            // table might not have the unique constraint
            try {
                await client.query(
                    `INSERT INTO usage_counters (user_id, period_start, period_end, exams_used, advisor_used, questions_used, classes_used, class_exams_taken, class_questions_answered, personal_exams_completed, personal_questions_answered)
                     SELECT $1, $2, $3, 0, 0, 0, 0, 0, 0, 0, 0
                     WHERE NOT EXISTS (SELECT 1 FROM usage_counters WHERE user_id = $1 AND period_start = $2)`,
                    [userId, start, end]
                );
            } catch (e2) { /* ignore */ }
        }

        // ۴b) خرید/تمدید اشتراک یعنی شروع سهمیه جدید: همه مصرف دوره فعلی صفر می‌شود.
        await resetAllUsageOnSubscriptionChange(userId, client);

        await client.query('COMMIT');
        invalidateEntitlementsCache(userId);
        logger.info(`Subscription activated: user=${userId} plan=${payment.plan_id} duration=${payment.duration} (usage preserved)`);

        return { payment: { ...payment, status: 'success', ref_id: refId }, subscription: subR.rows[0] };
    } catch (e) {
        try { await client.query('ROLLBACK'); } catch (_) { /* ignore */ }
        logger.error('verifyPayment error:', e.message);
        throw e;
    } finally {
        client.release();
    }
}

// ============================================
// 15) cancel — لغو اشتراک + بازگشت به رایگان
// 📌 آزمون/کلاس: مصرف فعلی حفظ می‌شود (downgrade نیست، لغو هست)
// 📌 مشاور آموزشی: ریست می‌شود (سهمیه کامل پلن رایگان)
// ============================================
async function cancelActiveSubscription(userId, userRole) {
    const client = await db.pool.connect();
    try {
        await client.query('BEGIN');
        const r = await client.query(
            `UPDATE subscriptions SET status = 'cancelled', updated_at = NOW()
             WHERE user_id = $1 AND status = 'active'
             RETURNING *`,
            [userId]
        );
        await client.query('COMMIT');
        invalidateEntitlementsCache(userId);

        if (r.rows.length === 0) return null;

        // بعد از لغو، پلن رایگان دوباره فعال نمی‌شود؛ کاربر باید اشتراک جدید بخرد.
        try { invalidateEntitlementsCache(userId); } catch (e) { /* بی‌اثر */ }

        return r.rows[0];
    } catch (e) {
        try { await client.query('ROLLBACK'); } catch (_) { /* ignore */ }
        throw e;
    } finally {
        client.release();
    }
}


// ============================================
// 15b) verifyZibalCallback — تایید callback زیبال بدون نیاز به JWT
// ============================================
async function verifyZibalCallback({ trackId, success, status, orderId }) {
    await ensurePaymentColumns();
    if (!trackId) {
        const err = new Error('شناسه پیگیری پرداخت ارسال نشده است');
        err.status = 400;
        throw err;
    }

    const payR = await db.query(
        `SELECT * FROM payments WHERE gateway = 'zibal' AND gateway_track_id = $1 ORDER BY id DESC LIMIT 1`,
        [String(trackId)]
    );
    const payment = payR.rows[0];
    if (!payment) {
        const err = new Error('پرداخت متناظر با تراکنش یافت نشد');
        err.status = 404;
        throw err;
    }

    await db.query(
        `UPDATE payments SET callback_status = $1 WHERE id = $2`,
        [String(status || success || ''), payment.id]
    );

    if (String(success) !== '1') {
        await db.query(`UPDATE payments SET status = 'failed', failed_reason = $1 WHERE id = $2`, [`callback_failed_${status || 'unknown'}`, payment.id]);
        return { success: false, payment: { ...payment, status: 'failed' }, reason: 'callback_failed' };
    }

    const data = await zibalRequest('/v1/verify', {
        merchant: ZIBAL_MERCHANT,
        trackId: Number(trackId)
    });

    if (data.result !== 100 && data.result !== 201) {
        await db.query(`UPDATE payments SET status = 'failed', failed_reason = $1 WHERE id = $2`, [data.message || `verify_${data.result}`, payment.id]);
        return { success: false, payment: { ...payment, status: 'failed' }, zibal: data };
    }

    const refId = data.refNumber ? String(data.refNumber) : String(trackId);
    const verified = await verifyPayment(payment.id, payment.user_id, refId);
    return { success: true, ...verified, zibal: data };
}

// ============================================
// 16) getLegacyLimitsPayload
// ============================================
async function getLegacyLimitsPayload(userId, userRole) {
    const ent = await getEntitlements(userId, userRole);
    if (!ent.plan) return null;

    const f = ent.features;
    const lim = (key) => f[key]?.limit ?? null;

    return {
        plan: {
            id: ent.plan.id,
            name: ent.plan.name,
            is_free: ent.plan.is_free,
            max_exams_month: lim('exam_generation'),
            max_questions_exam: lim('exam_questions_per_exam'),
            max_total_questions: (lim('exam_generation') || 0) * (lim('exam_questions_per_exam') || 0),
            max_file_size_mb: lim('file_upload_size'),
            max_classes: lim('class_create'),
            max_students_class: lim('class_students_per_class'),
            max_advisor_month: lim('advisor_chat'),
            max_advisor_chars: lim('advisor_message_chars'),
        },
        usage: ent.usage,
        limits: {
            exams_remaining: f.exam_generation?.remaining ?? null,
            questions_remaining: null,
            advisor_remaining: f.advisor_chat?.remaining ?? null,
            classes_remaining: f.class_create?.remaining ?? null,
        },
        features: ent.features,
        subscription: ent.subscription,
    };
}

module.exports = {
    FEATURES,
    FEATURE_KEYS,
    getSubscription,
    getCurrentPlan,
    getFreePlanForRole,
    getEntitlements,
    getFeatureLimits,
    getUsage,
    getRemainingUsage: getUsage,
    getLegacyLimitsPayload,
    checkFeature,
    checkLimit,
    validateSubscription: getSubscription,
    ensureFreeSubscription,
    consumeMetered,
    consumeExam,
    decrementUsage,
    resetUsage,
    resetAllUsageOnSubscriptionChange,
    carryOverUsage,
    resetFeatureUsage,
    resetFeaturesOnPlanChange,
    expireStaleSubscriptions,
    invalidateEntitlementsCache,
    purchaseRequest,
    verifyPayment,
    verifyZibalCallback,
    cancelActiveSubscription,
    DURATIONS,
};
