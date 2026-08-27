// src/components/SavedExamsList.tsx
import React, { useState, useEffect, useMemo } from 'react';
import {
  FiFileText, FiStar, FiTrash2, FiEye, FiBarChart2, FiCalendar,
  FiCheck, FiX, FiRefreshCw, FiSearch, FiAward, FiTarget,
  FiTrendingUp, FiClock, FiFilter, FiBookmark
} from 'react-icons/fi';
import { examStorageService, SavedExam } from '../services/examStorageService';
import { toPersianNumbers } from '../utils/persianUtils';

interface Props {
  onViewExam: (examId: number) => void;
  onRecreateExam: (config: any) => void;
}

type FilterType = 'all' | 'favorites' | 'recent';

const scoreColor = (score = 0) => {
  if (score >= 80) return '#10b981';
  if (score >= 60) return '#3b82f6';
  if (score >= 40) return '#f59e0b';
  return '#ef4444';
};

const scoreLabel = (score = 0) => {
  if (score >= 80) return 'عالی';
  if (score >= 60) return 'خوب';
  if (score >= 40) return 'متوسط';
  return 'نیازمند تمرین';
};

const typeLabel = (type = '') => type || 'ترکیبی';

const SavedExamsList: React.FC<Props> = ({ onViewExam }) => {
  const [exams, setExams] = useState<SavedExam[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterType>('all');
  const [query, setQuery] = useState('');
  const [stats, setStats] = useState<any>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    loadExams();
    loadStats();
  }, [filter]);

  const showMessage = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 3200);
  };

  const loadExams = async () => {
    setRefreshing(true);
    try {
      const result = await examStorageService.getUserExams({
        is_favorite: filter === 'favorites' ? true : undefined,
        limit: filter === 'recent' ? 12 : undefined
      });
      if (result.success && result.exams) setExams(result.exams);
    } catch (_) {
      showMessage('error', 'خطا در بارگذاری آزمون‌ها');
    } finally {
      setRefreshing(false);
      setLoading(false);
    }
  };

  const loadStats = async () => {
    try {
      const result = await examStorageService.getUserStats();
      if (result.success && result.stats) setStats(result.stats);
    } catch (_) {}
  };

  const handleToggleFavorite = async (examId: number, currentValue: boolean, e: React.MouseEvent) => {
    e.stopPropagation();
    const result = await examStorageService.updateExam(examId, { is_favorite: !currentValue });
    if (result.success) {
      setExams(prev => prev.map(exam => exam.id === examId ? { ...exam, is_favorite: !currentValue } : exam));
      showMessage('success', currentValue ? 'از علاقه‌مندی‌ها حذف شد' : 'به علاقه‌مندی‌ها اضافه شد');
    } else {
      showMessage('error', 'خطا در بروزرسانی علاقه‌مندی');
    }
  };

  const handleDeleteExam = async (examId: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('آیا از حذف این آزمون اطمینان دارید؟')) return;
    const result = await examStorageService.deleteExam(examId);
    if (result.success) {
      setExams(prev => prev.filter(exam => exam.id !== examId));
      showMessage('success', 'آزمون با موفقیت حذف شد');
      loadStats();
    } else {
      showMessage('error', 'خطا در حذف آزمون');
    }
  };

  const filteredExams = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return exams;
    return exams.filter(exam => [exam.exam_title, exam.exam_type, exam.difficulty, exam.notes].some(v => String(v || '').toLowerCase().includes(q)));
  }, [exams, query]);

  const localStats = useMemo(() => {
    const favCount = exams.filter(e => e.is_favorite).length;
    const completed = exams.filter(e => e.status === 'completed').length;
    const best = exams.length ? Math.max(...exams.map(e => e.score_percentage || 0)) : 0;
    return { favCount, completed, best };
  }, [exams]);

  if (loading) {
    return (
      <div className="se-loading" dir="rtl">
        <div className="se-spinner" />
        <p>در حال بارگذاری آزمون‌های ذخیره‌شده...</p>
        <style>{styles}</style>
      </div>
    );
  }

  return (
    <div className="saved-exams-pro" dir="rtl">
      {message && (
        <div className={`se-toast ${message.type}`}>
          {message.type === 'success' ? <FiCheck /> : <FiX />}
          <span>{message.text}</span>
        </div>
      )}

      <section className="se-hero">
        <div className="se-hero-pattern" />
        <div className="se-hero-content">
          <div>
            <span className="se-kicker"><FiBookmark /> آرشیو آزمون‌ها</span>
            <h1>آزمون‌های ذخیره‌شده</h1>
            <p>همه آزمون‌های تکمیل‌شده، نتایج، نمرات و علاقه‌مندی‌ها را اینجا مدیریت کنید.</p>
          </div>
          <button className="se-refresh" onClick={loadExams} disabled={refreshing}>
            <FiRefreshCw className={refreshing ? 'spin' : ''} /> بروزرسانی
          </button>
        </div>
      </section>

      <section className="se-stats-grid">
        {[
          { icon: <FiFileText />, label: 'کل آزمون‌ها', value: stats?.totalExams ?? exams.length, color: '#6a1be9' },
          { icon: <FiBarChart2 />, label: 'میانگین نمره', value: `${toPersianNumbers(Math.round(stats?.averageScore || 0))}٪`, color: '#3b82f6' },
          { icon: <FiAward />, label: 'بهترین نمره', value: `${toPersianNumbers(Math.round(stats?.bestScore || localStats.best || 0))}٪`, color: '#10b981' },
          { icon: <FiStar />, label: 'علاقه‌مندی‌ها', value: localStats.favCount, color: '#f59e0b' }
        ].map((item, i) => (
          <div className="se-stat" key={i} style={{ '--c': item.color } as React.CSSProperties}>
            <div className="se-stat-icon">{item.icon}</div>
            <div>
              <strong>{toPersianNumbers(item.value)}</strong>
              <span>{item.label}</span>
            </div>
          </div>
        ))}
      </section>

      <section className="se-toolbar">
        <div className="se-search">
          <FiSearch />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="جستجوی عنوان، نوع یا سطح آزمون..." />
        </div>
        <div className="se-filters">
          {[
            { key: 'all', label: 'همه', icon: <FiFilter /> },
            { key: 'favorites', label: 'علاقه‌مندی', icon: <FiStar /> },
            { key: 'recent', label: 'آخرین‌ها', icon: <FiClock /> }
          ].map(item => (
            <button key={item.key} className={filter === item.key ? 'active' : ''} onClick={() => setFilter(item.key as FilterType)}>
              {item.icon}{item.label}
            </button>
          ))}
        </div>
      </section>

      {filteredExams.length === 0 ? (
        <section className="se-empty">
          <FiFileText />
          <h3>{query ? 'آزمونی با این جستجو پیدا نشد' : 'هنوز آزمونی ذخیره نشده است'}</h3>
          <p>{query ? 'عبارت جستجو را تغییر دهید یا فیلترها را بردارید.' : 'پس از تکمیل آزمون، نتیجه آن در این بخش ذخیره و نمایش داده می‌شود.'}</p>
          {!query && <button onClick={() => window.location.href = '/app'}>شروع آزمون جدید</button>}
        </section>
      ) : (
        <section className="se-grid">
          {filteredExams.map(exam => {
            const pct = Math.round(exam.score_percentage || 0);
            const color = scoreColor(pct);
            return (
              <article className={`se-card ${exam.is_favorite ? 'favorite' : ''}`} key={exam.id} onClick={() => onViewExam(exam.id)}>
                <div className="se-card-top">
                  <span className="se-type">{typeLabel(exam.exam_type)}</span>
                  <button className={`se-fav ${exam.is_favorite ? 'active' : ''}`} onClick={(e) => handleToggleFavorite(exam.id, exam.is_favorite, e)} title="علاقه‌مندی">
                    <FiStar />
                  </button>
                </div>

                <h3>{exam.exam_title || 'آزمون بدون عنوان'}</h3>
                <div className="se-meta">
                  <span><FiCalendar /> {new Date(exam.created_at).toLocaleDateString('fa-IR')}</span>
                  <span className="se-difficulty">{exam.difficulty || 'متوسط'}</span>
                </div>

                <div className="se-score-block">
                  <div className="se-ring" style={{ '--p': `${pct * 3.6}deg`, '--c': color } as React.CSSProperties}>
                    <div><strong>{toPersianNumbers(pct)}٪</strong><small>{scoreLabel(pct)}</small></div>
                  </div>
                  <div className="se-score-details">
                    <div><span>صحیح</span><b className="ok">{toPersianNumbers(exam.correct_count || 0)}</b></div>
                    <div><span>غلط</span><b className="bad">{toPersianNumbers(exam.wrong_count || 0)}</b></div>
                    <div><span>امتیاز</span><b>{toPersianNumbers(exam.score || 0)}/{toPersianNumbers(exam.total_points || 0)}</b></div>
                  </div>
                </div>

                <div className="se-actions" onClick={(e) => e.stopPropagation()}>
                  <button className="view" onClick={() => onViewExam(exam.id)}><FiEye /> مشاهده</button>
                  <button className="delete" onClick={(e) => handleDeleteExam(exam.id, e)}><FiTrash2 /> حذف</button>
                </div>
              </article>
            );
          })}
        </section>
      )}

      <style>{styles}</style>
    </div>
  );
};

const styles = `
  .saved-exams-pro{max-width:1180px;margin:0 auto;padding:20px;direction:rtl;font-family:'Vazirmatn','IRANSans',sans-serif;color:#0f172a}.se-hero{position:relative;overflow:hidden;background:linear-gradient(135deg,#1e3a8a,#6a1be9);color:#fff;border-radius:30px;padding:28px;margin-bottom:16px;box-shadow:0 18px 44px rgba(30,58,138,.22)}.se-hero-pattern{position:absolute;inset:0;opacity:.12;background:radial-gradient(circle at 15% 80%,#fff 0,transparent 35%),radial-gradient(circle at 85% 20%,#fff 0,transparent 32%)}.se-hero-content{position:relative;z-index:1;display:flex;justify-content:space-between;align-items:center;gap:20px}.se-kicker{display:inline-flex;gap:8px;align-items:center;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.2);padding:6px 12px;border-radius:999px;font-size:.76rem}.se-hero h1{margin:12px 0 8px;font-size:1.8rem;font-weight:900}.se-hero p{margin:0;opacity:.86;line-height:1.8}.se-refresh{border:0;background:#fff;color:#1e3a8a;border-radius:16px;padding:12px 18px;display:flex;align-items:center;gap:8px;font-family:inherit;font-weight:900;cursor:pointer;box-shadow:0 12px 28px rgba(0,0,0,.16)}.spin{animation:spin .8s linear infinite}.se-stats-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-bottom:16px}.se-stat{background:#fff;border:1px solid #e2e8f0;border-radius:22px;padding:16px;display:flex;gap:12px;align-items:center;box-shadow:0 10px 28px rgba(15,23,42,.06)}.se-stat-icon{width:48px;height:48px;border-radius:16px;background:color-mix(in srgb,var(--c) 13%,white);color:var(--c);display:flex;align-items:center;justify-content:center;flex-shrink:0}.se-stat strong{display:block;font-size:1.25rem}.se-stat span{font-size:.75rem;color:#64748b}.se-toolbar{background:#fff;border:1px solid #e2e8f0;border-radius:22px;padding:12px;display:flex;gap:12px;justify-content:space-between;align-items:center;margin-bottom:16px;box-shadow:0 10px 28px rgba(15,23,42,.05)}.se-search{display:flex;align-items:center;gap:8px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:16px;padding:10px 12px;flex:1;color:#64748b}.se-search input{border:0;outline:0;background:transparent;width:100%;font-family:inherit}.se-filters{display:flex;gap:8px;flex-wrap:wrap}.se-filters button{border:0;background:#f8fafc;color:#64748b;border-radius:14px;padding:10px 13px;font-family:inherit;font-weight:800;display:flex;align-items:center;gap:6px;cursor:pointer}.se-filters button.active{background:linear-gradient(135deg,#1e3a8a,#6a1be9);color:#fff}.se-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(310px,1fr));gap:16px}.se-card{background:#fff;border:1px solid #e2e8f0;border-radius:24px;padding:18px;box-shadow:0 12px 32px rgba(15,23,42,.06);transition:.25s;cursor:pointer;position:relative;overflow:hidden}.se-card:hover{transform:translateY(-4px);box-shadow:0 18px 40px rgba(15,23,42,.1)}.se-card.favorite{border-color:#fbbf24}.se-card.favorite:before{content:'';position:absolute;top:0;right:0;left:0;height:4px;background:linear-gradient(90deg,#f59e0b,#fbbf24)}.se-card-top{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px}.se-type{background:#eef2ff;color:#1e3a8a;border-radius:999px;padding:5px 12px;font-size:.75rem;font-weight:900}.se-fav{border:0;background:#f8fafc;color:#94a3b8;border-radius:12px;width:38px;height:38px;display:flex;align-items:center;justify-content:center;cursor:pointer}.se-fav.active{color:#f59e0b;background:#fffbeb}.se-card h3{margin:0 0 10px;font-size:1rem;line-height:1.7;color:#0f172a}.se-meta{display:flex;justify-content:space-between;gap:8px;align-items:center;color:#64748b;font-size:.76rem;margin-bottom:14px;flex-wrap:wrap}.se-meta span{display:flex;align-items:center;gap:5px}.se-difficulty{background:#f1f5f9;border-radius:999px;padding:4px 10px}.se-score-block{display:flex;gap:16px;align-items:center;margin:16px 0}.se-ring{width:92px;height:92px;border-radius:50%;background:conic-gradient(var(--c) var(--p),#e2e8f0 0deg);display:flex;align-items:center;justify-content:center;flex-shrink:0}.se-ring>div{width:72px;height:72px;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center;flex-direction:column}.se-ring strong{font-size:1.05rem;color:var(--c)}.se-ring small{font-size:.62rem;color:#64748b}.se-score-details{flex:1;display:flex;flex-direction:column;gap:8px}.se-score-details div{display:flex;justify-content:space-between;background:#f8fafc;border-radius:12px;padding:7px 10px;font-size:.78rem}.se-score-details .ok{color:#10b981}.se-score-details .bad{color:#ef4444}.se-actions{display:grid;grid-template-columns:1fr 1fr;gap:10px;border-top:1px solid #f1f5f9;padding-top:14px}.se-actions button{border:0;border-radius:14px;padding:10px;font-family:inherit;font-weight:900;display:flex;align-items:center;justify-content:center;gap:7px;cursor:pointer}.se-actions .view{background:#eef2ff;color:#1e3a8a}.se-actions .delete{background:#fff1f2;color:#e11d48}.se-empty{background:#fff;border:1px solid #e2e8f0;border-radius:26px;text-align:center;padding:70px 20px;color:#94a3b8}.se-empty svg{font-size:4rem;margin-bottom:12px}.se-empty h3{color:#334155}.se-empty button{border:0;background:linear-gradient(135deg,#1e3a8a,#6a1be9);color:#fff;border-radius:999px;padding:11px 24px;font-family:inherit;font-weight:900;cursor:pointer}.se-toast{position:fixed;bottom:20px;right:20px;z-index:9999;background:#fff;border-radius:16px;padding:12px 18px;box-shadow:0 14px 35px rgba(15,23,42,.14);display:flex;align-items:center;gap:10px;font-weight:800;border-right:5px solid}.se-toast.success{border-color:#10b981;color:#166534}.se-toast.error{border-color:#ef4444;color:#991b1b}.se-loading{text-align:center;padding:80px 20px;direction:rtl}.se-spinner{width:44px;height:44px;border:4px solid #e2e8f0;border-top-color:#6a1be9;border-radius:50%;animation:spin .8s linear infinite;margin:0 auto 14px}@keyframes spin{to{transform:rotate(360deg)}}
  @media(max-width:900px){.se-hero-content{align-items:flex-start}.se-stats-grid{grid-template-columns:repeat(2,1fr)}.se-toolbar{flex-direction:column;align-items:stretch}.se-grid{grid-template-columns:repeat(auto-fill,minmax(280px,1fr))}}
  @media(max-width:560px){.saved-exams-pro{padding:10px}.se-hero{padding:20px;border-radius:22px}.se-hero-content{flex-direction:column}.se-hero h1{font-size:1.35rem}.se-refresh{width:100%;justify-content:center}.se-stats-grid{grid-template-columns:1fr}.se-grid{grid-template-columns:1fr}.se-score-block{align-items:flex-start}.se-toolbar{border-radius:18px}.se-filters{display:grid;grid-template-columns:1fr 1fr;gap:8px}.se-filters button{justify-content:center}.se-card{border-radius:20px;padding:15px}.se-toast{left:10px;right:10px;bottom:12px}}
`;

export default SavedExamsList;
