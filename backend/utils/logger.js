// utils/logger.js
// ============================================
// 📝 لاگر ساده — فقط در محیط توسعه لاگ می‌کند
// ============================================

const isDev = process.env.NODE_ENV !== 'production';

const logger = {
    info(...args) {
        if (isDev) console.log(...args);
    },
    warn(...args) {
        if (isDev) console.warn(...args);
    },
    error(...args) {
        // خطاها همیشه لاگ می‌شوند
        console.error(...args);
    },
    debug(...args) {
        if (isDev) console.log('[DEBUG]', ...args);
    },
};

module.exports = logger;
