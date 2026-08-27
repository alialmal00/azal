// src/components/AchievementsPage.tsx
import React, { useState, useEffect } from 'react';
import { FiAward, FiStar, FiZap, FiTarget, FiBookOpen, FiMessageSquare, FiUsers, FiCheck, FiLock } from 'react-icons/fi';
import { gamificationService, UserPoints, Badge } from '../services/gamificationService';

interface AchievementsPageProps {
  userId: number;
  userName: string;
  userRole?: 'student' | 'teacher' | 'university' | string;
}

const levelNames: Record<number, string> = {
  1: 'تازه‌کار', 2: 'آماتور', 3: 'نیمه‌حرفه‌ای', 4: 'حرفه‌ای',
  5: 'استاد', 6: 'استاد ارشد', 7: 'نابغه', 8: 'اسطوره', 9: 'افسانه‌ای', 10: 'خداوند',
};
const levelColors: Record<number, string> = {
  1: '#94a3b8', 2: '#3b82f6', 3: '#6366f1', 4: '#8b5cf6',
  5: '#a855f7', 6: '#c026d3', 7: '#e11d48', 8: '#f59e0b', 9: '#10b981', 10: '#f97316',
};
const AchievementsPage: React.FC<AchievementsPageProps> = ({ userId, userName, userRole = 'student' }) => {
  const [points, setPoints] = useState<UserPoints | null>(null);
  const [allBadges, setAllBadges] = useState<Badge[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    setLoading(true);
    // اول یک sync صریح می‌زنیم تا داده‌های آزمون، کلاس و مشاور از سابقه واقعی وارد دستاوردها شوند.
    const syncRes = await gamificationService.sync();
    if (syncRes.success && syncRes.data) setPoints(syncRes.data);

    const ptsRes = syncRes.success ? syncRes : await gamificationService.getUserPoints();
    if (ptsRes.success && ptsRes.data) setPoints(ptsRes.data);

    const badgesRes = await gamificationService.getAllBadges();
    if (badgesRes.success && badgesRes.data) setAllBadges(badgesRes.data);
    setLoading(false);
  };

  if (loading) {
    return (
      <div style={s.loading}>
        <div style={s.spinner} />
        <p style={{ color: '#64748b' }}>در حال بارگذاری...</p>
      </div>
    );
  }

  const level = points?.level || 1;
  const nextLevelExp = level * 100;
  const currentLevelExp = (level - 1) * 100;
  const exp = points?.experience || 0;
  const progress = ((exp - currentLevelExp) / 100) * 100;
  const lc = levelColors[level] || '#1e3a8a';
  const ln = levelNames[level] || `سطح ${level}`;
  const visibleBadges = allBadges.filter(b => {
    // نشان‌های ساخت کلاس فقط برای معلم/استاد معنا دارد. دانش‌آموز فقط از آزمون شخصی، آزمون کلاسی و مشاور امتیاز می‌گیرد.
    if (b.category === 'class' && userRole === 'student') return false;
    return true;
  });
  const earnedBadges = visibleBadges.filter(b => b.earned);
  const lockedBadges = visibleBadges.filter(b => !b.earned);
  const classStat = userRole === 'student'
    ? { label: 'آزمون کلاسی', val: '۱۰' }
    : { label: 'ساخت کلاس', val: '۳' };

  return (
    <div style={s.page}>
      {/* Header */}
      <div style={s.header}>
        <div style={s.headerPattern} />
        <div style={s.headerContent}>
          <div style={{ fontSize: '2.5rem', marginBottom: 8 }}>🏆</div>
          <h1 style={{ margin: '0 0 6px', fontSize: '1.5rem' }}>دستاوردهای من</h1>
          <p style={{ margin: 0, opacity: .8, fontSize: '.9rem' }}>{userName} عزیز، امتیازات و نشان‌های خود را ببینید</p>
        </div>
      </div>

      {/* Level Card */}
      <div style={s.levelCard}>
        <div style={s.lcMain}>
          <div style={s.lcLevel}>
            <div style={{ ...s.lcCircle, background: `linear-gradient(135deg, ${lc}, ${lc}dd)` }}>
              <span style={{ fontSize: '2rem', fontWeight: 800, color: '#fff' }}>{level}</span>
            </div>
            <div>
              <span style={{ fontSize: '1.3rem', fontWeight: 700, color: lc }}>{ln}</span>
              <span style={{ fontSize: '.75rem', color: '#94a3b8', display: 'block' }}>سطح فعلی شما</span>
            </div>
          </div>
          <div style={s.lcStats}>
            <div style={s.lcStat}>
              <FiStar size={18} color="#f59e0b" />
              <div>
                <span style={s.lcStatVal}>{points?.total_points?.toLocaleString('fa-IR') || '۰'}</span>
                <span style={s.lcStatLbl}>امتیاز کل</span>
              </div>
            </div>
            <div style={s.lcStat}>
              <FiZap size={18} color="#6366f1" />
              <div>
                <span style={s.lcStatVal}>{exp.toLocaleString('fa-IR')}</span>
                <span style={s.lcStatLbl}>تجربه</span>
              </div>
            </div>
            <div style={s.lcStat}>
              <FiAward size={18} color="#10b981" />
              <div>
                <span style={s.lcStatVal}>{earnedBadges.length.toLocaleString('fa-IR')}</span>
                <span style={s.lcStatLbl}>نشان کسب‌شده</span>
              </div>
            </div>
          </div>
        </div>
        {/* Progress Bar */}
        <div style={{ marginTop: 4 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '.75rem', color: '#64748b', marginBottom: 6 }}>
            <span>پیشرفت تا سطح بعد</span>
            <span>{exp} / {nextLevelExp}</span>
          </div>
          <div style={s.progBar}>
            <div style={{ ...s.progFill, width: `${Math.min(progress, 100)}%`, background: `linear-gradient(90deg, ${lc}, ${lc}cc)` }} />
          </div>
        </div>
      </div>

      {/* Quick Stats */}
      <div style={s.quickStats}>
        {[
          { icon: <FiTarget size={20} />, label: 'امتیاز هر آزمون', val: '۱۰' },
          { icon: <FiBookOpen size={20} />, label: 'امتیاز نمره بالا', val: '+۵' },
          { icon: <FiMessageSquare size={20} />, label: 'امتیاز مشاوره', val: '۲' },
          { icon: <FiUsers size={20} />, label: classStat.label, val: classStat.val },
        ].map((item, i) => (
          <div key={i} style={s.qsItem}>
            <div style={{ color: '#1e3a8a', marginBottom: 6 }}>{item.icon}</div>
            <span style={{ display: 'block', fontSize: '.7rem', color: '#64748b' }}>{item.label}</span>
            <strong style={{ color: '#1e3a8a', fontSize: '.9rem' }}>{item.val}</strong>
          </div>
        ))}
      </div>

      {/* Badges */}
      <div style={s.tabContent}>
          {/* Earned Badges */}
          {earnedBadges.length > 0 && (
            <div style={{ marginBottom: 24 }}>
              <h3 style={s.sectionTitle}><FiCheck size={18} color="#10b981" /> نشان‌های کسب‌شده</h3>
              <div style={s.badgesGrid}>
                {earnedBadges.map(b => (
                  <div key={b.id} style={s.badgeCard}>
                    <div style={s.badgeIcon}>{b.icon || '🏅'}</div>
                    <h4 style={{ margin: '8px 0 4px', fontSize: '.9rem', color: '#1e293b' }}>{b.title}</h4>
                    <p style={{ margin: '0 0 6px', fontSize: '.7rem', color: '#64748b' }}>{b.description || b.name}</p>
                    <span style={{ fontSize: '.6rem', color: '#10b981', fontWeight: 600 }}>
                      ✓ {b.earned_at ? new Date(b.earned_at).toLocaleDateString('fa-IR') : ''}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Locked Badges */}
          {lockedBadges.length > 0 && (
            <div>
              <h3 style={s.sectionTitle}><FiLock size={18} color="#94a3b8" /> نشان‌های قفل‌شده</h3>
              <div style={s.badgesGrid}>
                {lockedBadges.map(b => (
                  <div key={b.id} style={{ ...s.badgeCard, opacity: .5, filter: 'grayscale(60%)' }}>
                    <div style={s.badgeIcon}>{b.icon || '🏅'}</div>
                    <h4 style={{ margin: '8px 0 4px', fontSize: '.9rem', color: '#1e293b' }}>{b.title}</h4>
                    <p style={{ margin: 0, fontSize: '.7rem', color: '#64748b' }}>{b.description || b.name}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {visibleBadges.length === 0 && (
            <div style={s.empty}>
              <FiAward size={40} color="#94a3b8" />
              <p>هنوز نشانی تعریف نشده است</p>
            </div>
          )}
      </div>

    </div>
  );
};

// ============================================
// 🎨 استایل‌ها
// ============================================
const s: Record<string, React.CSSProperties> = {
  page: { direction: 'rtl', fontFamily: "'Vazirmatn','IRANSans',sans-serif", maxWidth: 900, margin: '0 auto', padding: 20, minHeight: '100vh' },
  loading: { textAlign: 'center', padding: 60 },
  spinner: { width: 40, height: 40, border: '3px solid #e2e8f0', borderTopColor: '#1e3a8a', borderRadius: '50%', animation: 'spin .8s linear infinite', margin: '0 auto 16px' },

  header: { background: 'linear-gradient(135deg,#1e3a8a,#6a1be9)', borderRadius: 24, padding: '28px 32px', marginBottom: 24, color: '#fff', position: 'relative' as const, overflow: 'hidden' },
  headerPattern: { position: 'absolute', inset: 0, opacity: .08, background: 'radial-gradient(circle at 20% 80%,#fff 0%,transparent 50%),radial-gradient(circle at 80% 20%,#fff 0%,transparent 50%)' },
  headerContent: { position: 'relative', zIndex: 1 },

  levelCard: { background: '#fff', borderRadius: 20, padding: 24, marginBottom: 24, boxShadow: '0 2px 12px rgba(0,0,0,.06)' },
  lcMain: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1.5rem', flexWrap: 'wrap' as const },
  lcLevel: { display: 'flex', alignItems: 'center', gap: 14 },
  lcCircle: { width: 72, height: 72, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, boxShadow: '0 4px 16px rgba(0,0,0,.15)' },
  lcStats: { display: 'flex', gap: '1.5rem', flexWrap: 'wrap' as const },
  lcStat: { display: 'flex', alignItems: 'center', gap: 10, color: '#1e3a8a' },
  lcStatVal: { fontSize: '1.1rem', fontWeight: 700, display: 'block' },
  lcStatLbl: { fontSize: '.7rem', color: '#64748b', display: 'block' },
  progBar: { height: 8, background: '#eef2ff', borderRadius: 8, overflow: 'hidden' },
  progFill: { height: '100%', borderRadius: 8, transition: 'width .6s' },

  quickStats: { display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 12, marginBottom: 24 },
  qsItem: { background: '#fff', borderRadius: 14, padding: 14, textAlign: 'center', boxShadow: '0 2px 8px rgba(0,0,0,.04)', transition: 'all .3s', cursor: 'default' },


  tabContent: { minHeight: 200 },
  sectionTitle: { display: 'flex', alignItems: 'center', gap: 8, margin: '0 0 14px', fontSize: '1rem', color: '#1e293b' },

  badgesGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 12 },
  badgeCard: { background: '#fff', borderRadius: 16, padding: 16, textAlign: 'center', boxShadow: '0 2px 8px rgba(0,0,0,.05)', transition: 'transform .2s', cursor: 'default' },
  badgeIcon: { fontSize: '2.5rem', marginBottom: 4 },


  empty: { textAlign: 'center', padding: '2rem 1rem', background: '#fff', borderRadius: 16, color: '#94a3b8' },
};

export default AchievementsPage;
