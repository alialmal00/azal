// src/components/ProgressChart.tsx
import React, { useState, useEffect, useMemo } from 'react';
import {
  FiBarChart2, FiTrendingUp, FiAward, FiTarget, FiActivity,
  FiCheckCircle, FiClock, FiRefreshCw, FiFileText, FiArrowUp,
  FiArrowDown, FiMinus, FiPieChart, FiList
} from 'react-icons/fi';
import { examStorageService } from '../services/examStorageService';
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, AreaChart, Area, Cell, RadialBarChart,
  RadialBar, PolarAngleAxis
} from 'recharts';

interface ProgressChartProps {
  userId: number;
  userName: string;
  userRole: string;
}

const toFa = (value: number | string) => String(value).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
const clamp = (n: number, min = 0, max = 100) => Math.max(min, Math.min(max, n));
const scoreColor = (score: number) => score >= 80 ? '#10b981' : score >= 60 ? '#3b82f6' : score >= 40 ? '#f59e0b' : '#ef4444';
const scoreLabel = (score: number) => score >= 80 ? 'عالی' : score >= 60 ? 'خوب' : score >= 40 ? 'نیازمند تمرین' : 'نیازمند توجه';

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="pc-tooltip">
      <strong>{label}</strong>
      {payload.map((item: any, i: number) => (
        <div key={i} style={{ color: item.color }}>
          {item.name}: {toFa(item.value)}{item.name?.includes('درصد') || item.dataKey === 'score' ? '٪' : ''}
        </div>
      ))}
    </div>
  );
};

const ProgressChart: React.FC<ProgressChartProps> = ({ userName, userRole }) => {
  const [exams, setExams] = useState<any[]>([]);
  const [stats, setStats] = useState({
    totalExams: 0,
    avgScore: 0,
    bestScore: 0,
    worstScore: 0,
    totalQuestions: 0,
    totalCorrect: 0
  });
  const [loading, setLoading] = useState(true);
  const [activeView, setActiveView] = useState<'trend' | 'distribution'>('trend');

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [statsResult, examsResult] = await Promise.all([
        examStorageService.getUserStats(),
        examStorageService.getUserExams({ limit: 80 })
      ]);

      if (statsResult.success && statsResult.stats) {
        setStats({
          totalExams: statsResult.stats.totalExams || 0,
          avgScore: Math.round(statsResult.stats.averageScore || 0),
          bestScore: statsResult.stats.bestScore || 0,
          worstScore: statsResult.stats.worstScore || 0,
          totalQuestions: statsResult.stats.totalQuestions || 0,
          totalCorrect: statsResult.stats.totalCorrect || 0
        });
      }

      if (examsResult.success && examsResult.exams) {
        const completed = examsResult.exams
          .filter((e: any) => e.status === 'completed')
          .sort((a: any, b: any) => new Date(a.completed_at || a.created_at).getTime() - new Date(b.completed_at || b.created_at).getTime());
        setExams(completed);
      }
    } catch (_) {
      // بی‌اثر؛ حالت خالی نمایش داده می‌شود
    } finally {
      setLoading(false);
    }
  };

  const derived = useMemo(() => {
    const chartData = exams.map((exam, index) => ({
      index: index + 1,
      name: new Date(exam.completed_at || exam.created_at).toLocaleDateString('fa-IR', { month: 'short', day: 'numeric' }),
      fullDate: new Date(exam.completed_at || exam.created_at).toLocaleDateString('fa-IR'),
      score: exam.score_percentage || 0,
      rawScore: exam.score || 0,
      title: exam.exam_title || exam.title || `آزمون ${index + 1}`
    }));

    const lastFive = chartData.slice(-5);
    const previousFive = chartData.slice(-10, -5);
    const lastAvg = lastFive.length ? Math.round(lastFive.reduce((s, e) => s + e.score, 0) / lastFive.length) : 0;
    const prevAvg = previousFive.length ? Math.round(previousFive.reduce((s, e) => s + e.score, 0) / previousFive.length) : 0;
    const trend = lastFive.length && previousFive.length ? lastAvg - prevAvg : 0;

    const correctRate = stats.totalQuestions > 0 ? Math.round((stats.totalCorrect / stats.totalQuestions) * 100) : 0;
    const consistency = exams.length > 1
      ? Math.max(0, 100 - Math.round(Math.sqrt(exams.reduce((sum, e) => sum + Math.pow((e.score_percentage || 0) - stats.avgScore, 2), 0) / exams.length)))
      : 0;

    const scoreRanges = [
      { range: '۰ تا ۲۰', count: 0, color: '#ef4444' },
      { range: '۲۱ تا ۴۰', count: 0, color: '#f97316' },
      { range: '۴۱ تا ۶۰', count: 0, color: '#f59e0b' },
      { range: '۶۱ تا ۸۰', count: 0, color: '#3b82f6' },
      { range: '۸۱ تا ۱۰۰', count: 0, color: '#10b981' }
    ];

    exams.forEach(exam => {
      const score = exam.score_percentage || 0;
      if (score <= 20) scoreRanges[0].count++;
      else if (score <= 40) scoreRanges[1].count++;
      else if (score <= 60) scoreRanges[2].count++;
      else if (score <= 80) scoreRanges[3].count++;
      else scoreRanges[4].count++;
    });

    const recent = [...exams].reverse().slice(0, 6);
    return { chartData, scoreRanges, lastAvg, prevAvg, trend, correctRate, consistency, recent };
  }, [exams, stats]);

  const roleTitle = userRole === 'teacher' ? 'معلم' : userRole === 'university' ? 'دانشجو' : 'دانش‌آموز';

  if (loading) {
    return (
      <div className="pc-loading" dir="rtl">
        <div className="pc-loader" />
        <p>در حال آماده‌سازی گزارش پیشرفت...</p>
        <style>{loadingStyles}</style>
      </div>
    );
  }

  return (
    <div className="progress-pro" dir="rtl">
      <section className="pc-hero">
        <div className="pc-hero-glow" />
        <div className="pc-hero-content">
          <div className="pc-title-block">
            <span className="pc-kicker"><FiActivity /> گزارش عملکرد</span>
            <h1>نمودار پیشرفت {roleTitle}</h1>
            <p>{userName} عزیز، روند آزمون‌ها، کیفیت پاسخ‌ها و وضعیت عملکردت را یکجا ببین.</p>
          </div>
          <div className="pc-score-ring">
            <ResponsiveContainer width="100%" height={138}>
              <RadialBarChart innerRadius="74%" outerRadius="100%" data={[{ name: 'میانگین', value: clamp(stats.avgScore), fill: scoreColor(stats.avgScore) }]} startAngle={90} endAngle={-270}>
                <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
                <RadialBar dataKey="value" cornerRadius={18} background={{ fill: 'rgba(255,255,255,.18)' }} />
              </RadialBarChart>
            </ResponsiveContainer>
            <div className="pc-ring-center">
              <strong>{toFa(stats.avgScore)}٪</strong>
              <span>{scoreLabel(stats.avgScore)}</span>
            </div>
          </div>
        </div>
      </section>

      <section className="pc-stats">
        {[
          { icon: <FiFileText />, label: 'آزمون‌ها', value: toFa(stats.totalExams), color: '#6a1be9', hint: 'تعداد آزمون‌های تکمیل‌شده' },
          { icon: <FiTrendingUp />, label: 'میانگین', value: `${toFa(stats.avgScore)}٪`, color: '#3b82f6', hint: derived.trend > 0 ? `رشد ${toFa(derived.trend)}٪` : derived.trend < 0 ? `افت ${toFa(Math.abs(derived.trend))}٪` : 'بدون تغییر محسوس' },
          { icon: <FiAward />, label: 'بهترین نمره', value: `${toFa(stats.bestScore)}٪`, color: '#10b981', hint: 'بالاترین عملکرد ثبت‌شده' },
          { icon: <FiCheckCircle />, label: 'پاسخ صحیح', value: `${toFa(stats.totalCorrect)}/${toFa(stats.totalQuestions)}`, color: '#f59e0b', hint: `${toFa(derived.correctRate)}٪ دقت کلی` }
        ].map((item, i) => (
          <div className="pc-stat" key={i} style={{ '--c': item.color } as React.CSSProperties}>
            <div className="pc-stat-icon">{item.icon}</div>
            <div>
              <span>{item.label}</span>
              <strong>{item.value}</strong>
              <small>{item.hint}</small>
            </div>
          </div>
        ))}
      </section>

      {exams.length === 0 ? (
        <section className="pc-empty">
          <FiBarChart2 />
          <h3>هنوز داده‌ای برای نمایش وجود ندارد</h3>
          <p>پس از شرکت در آزمون‌ها، گزارش پیشرفت شما در این بخش ساخته می‌شود.</p>
          <button onClick={() => window.location.href = '/app'}>شروع اولین آزمون</button>
        </section>
      ) : (
        <>
          <section className="pc-insights">
            <div className="pc-insight-card primary">
              <div className="pc-insight-icon">{derived.trend > 0 ? <FiArrowUp /> : derived.trend < 0 ? <FiArrowDown /> : <FiMinus />}</div>
              <div>
                <span>روند اخیر</span>
                <strong>{derived.trend > 0 ? 'رو به رشد' : derived.trend < 0 ? 'نیازمند تمرکز' : 'پایدار'}</strong>
                <p>میانگین ۵ آزمون اخیر: {toFa(derived.lastAvg)}٪</p>
              </div>
            </div>
            <div className="pc-insight-card">
              <div className="pc-insight-icon"><FiTarget /></div>
              <div>
                <span>ثبات عملکرد</span>
                <strong>{toFa(derived.consistency)}٪</strong>
                <p>هرچه این عدد بالاتر باشد، عملکردت یکنواخت‌تر است.</p>
              </div>
            </div>
            <div className="pc-insight-card">
              <div className="pc-insight-icon"><FiClock /></div>
              <div>
                <span>آخرین فعالیت</span>
                <strong>{derived.recent[0] ? new Date(derived.recent[0].completed_at || derived.recent[0].created_at).toLocaleDateString('fa-IR') : '—'}</strong>
                <p>آخرین آزمون تکمیل‌شده در سیستم.</p>
              </div>
            </div>
          </section>

          <section className="pc-chart-shell">
            <div className="pc-chart-head">
              <div>
                <span className="pc-section-label"><FiPieChart /> نمودارها</span>
                <h2>{activeView === 'trend' ? 'روند نمرات در طول زمان' : 'توزیع نمرات'}</h2>
              </div>
              <div className="pc-switch">
                <button className={activeView === 'trend' ? 'active' : ''} onClick={() => setActiveView('trend')}><FiTrendingUp /> روند</button>
                <button className={activeView === 'distribution' ? 'active' : ''} onClick={() => setActiveView('distribution')}><FiBarChart2 /> توزیع</button>
                <button onClick={loadData} title="بروزرسانی"><FiRefreshCw /></button>
              </div>
            </div>

            <div className="pc-chart-area">
              {activeView === 'trend' ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={derived.chartData} margin={{ top: 16, right: 10, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="scoreGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#6a1be9" stopOpacity={0.35}/>
                        <stop offset="95%" stopColor="#6a1be9" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} width={34} />
                    <Tooltip content={<CustomTooltip />} />
                    <Area type="monotone" dataKey="score" name="درصد موفقیت" stroke="#6a1be9" strokeWidth={3} fill="url(#scoreGradient)" />
                    <Line type="monotone" dataKey="score" stroke="#1e3a8a" strokeWidth={2} dot={{ r: 4, fill: '#fff', stroke: '#1e3a8a', strokeWidth: 2 }} activeDot={{ r: 6 }} />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={derived.scoreRanges} margin={{ top: 16, right: 10, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#e2e8f0" />
                    <XAxis dataKey="range" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} width={34} />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar dataKey="count" name="تعداد آزمون" radius={[12, 12, 0, 0]}>
                      {derived.scoreRanges.map((entry, index) => <Cell key={index} fill={entry.color} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </section>

          <section className="pc-bottom-grid">
            <div className="pc-recent">
              <div className="pc-list-head"><FiList /><h3>آخرین آزمون‌ها</h3></div>
              {derived.recent.map((exam, i) => (
                <div className="pc-exam-row" key={exam.id || i}>
                  <div className="pc-exam-index">{toFa(i + 1)}</div>
                  <div className="pc-exam-main">
                    <strong>{exam.exam_title || exam.title || `آزمون ${i + 1}`}</strong>
                    <span>{new Date(exam.completed_at || exam.created_at).toLocaleDateString('fa-IR')}</span>
                  </div>
                  <div className="pc-score-pill" style={{ background: `${scoreColor(exam.score_percentage || 0)}18`, color: scoreColor(exam.score_percentage || 0) }}>
                    {toFa(exam.score_percentage || 0)}٪
                  </div>
                </div>
              ))}
            </div>

            <div className="pc-progress-card">
              <h3>وضعیت کلی</h3>
              <div className="pc-big-status" style={{ color: scoreColor(stats.avgScore) }}>{scoreLabel(stats.avgScore)}</div>
              <p>با ادامه تمرین و بررسی نتایج آزمون‌ها، مسیر پیشرفتت دقیق‌تر مشخص می‌شود.</p>
              <div className="pc-mini-bars">
                <div><span>دقت پاسخ‌ها</span><b>{toFa(derived.correctRate)}٪</b><i><em style={{ width: `${clamp(derived.correctRate)}%` }} /></i></div>
                <div><span>میانگین نمره</span><b>{toFa(stats.avgScore)}٪</b><i><em style={{ width: `${clamp(stats.avgScore)}%` }} /></i></div>
                <div><span>ثبات عملکرد</span><b>{toFa(derived.consistency)}٪</b><i><em style={{ width: `${clamp(derived.consistency)}%` }} /></i></div>
              </div>
            </div>
          </section>
        </>
      )}

      <style>{`
        .progress-pro{direction:rtl;max-width:1180px;margin:0 auto;padding:20px;min-height:100vh;font-family:'Vazirmatn','IRANSans',sans-serif;color:#0f172a}
        .pc-hero{position:relative;overflow:hidden;border-radius:30px;background:linear-gradient(135deg,#1e3a8a,#6a1be9);color:#fff;padding:28px;margin-bottom:18px;box-shadow:0 18px 45px rgba(30,58,138,.22)}
        .pc-hero-glow{position:absolute;inset:0;opacity:.14;background:radial-gradient(circle at 15% 80%,#fff 0,transparent 35%),radial-gradient(circle at 85% 20%,#fff 0,transparent 32%)}
        .pc-hero-content{position:relative;z-index:1;display:flex;align-items:center;justify-content:space-between;gap:20px}.pc-title-block{max-width:680px}.pc-kicker{display:inline-flex;align-items:center;gap:8px;background:rgba(255,255,255,.15);border:1px solid rgba(255,255,255,.2);padding:6px 12px;border-radius:999px;font-size:.78rem;margin-bottom:12px}.pc-title-block h1{margin:0 0 8px;font-size:1.8rem;font-weight:900}.pc-title-block p{margin:0;opacity:.86;line-height:1.9}.pc-score-ring{width:150px;height:150px;position:relative;flex-shrink:0}.pc-ring-center{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center}.pc-ring-center strong{font-size:1.9rem}.pc-ring-center span{font-size:.76rem;opacity:.85}.pc-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-bottom:16px}.pc-stat{background:#fff;border:1px solid #e2e8f0;border-radius:22px;padding:16px;display:flex;gap:12px;align-items:center;box-shadow:0 10px 28px rgba(15,23,42,.06);min-width:0}.pc-stat-icon{width:48px;height:48px;border-radius:16px;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb,var(--c) 13%,white);color:var(--c);flex-shrink:0}.pc-stat span{font-size:.72rem;color:#64748b}.pc-stat strong{display:block;font-size:1.25rem;color:#0f172a;margin:2px 0}.pc-stat small{display:block;font-size:.68rem;color:#94a3b8}.pc-insights{display:grid;grid-template-columns:1.2fr 1fr 1fr;gap:14px;margin-bottom:16px}.pc-insight-card{background:#fff;border:1px solid #e2e8f0;border-radius:22px;padding:18px;display:flex;gap:14px;box-shadow:0 10px 28px rgba(15,23,42,.05)}.pc-insight-card.primary{background:linear-gradient(135deg,#eef2ff,#f5f3ff)}.pc-insight-icon{width:46px;height:46px;border-radius:16px;background:#eef2ff;color:#1e3a8a;display:flex;align-items:center;justify-content:center;flex-shrink:0}.pc-insight-card span{font-size:.72rem;color:#64748b}.pc-insight-card strong{display:block;margin:3px 0;font-size:1.05rem}.pc-insight-card p{margin:0;color:#64748b;font-size:.78rem;line-height:1.8}.pc-chart-shell,.pc-recent,.pc-progress-card,.pc-empty{background:#fff;border:1px solid #e2e8f0;border-radius:26px;box-shadow:0 12px 32px rgba(15,23,42,.06)}.pc-chart-shell{padding:18px;margin-bottom:16px}.pc-chart-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px}.pc-section-label{display:inline-flex;align-items:center;gap:7px;color:#6a1be9;font-size:.75rem;font-weight:800}.pc-chart-head h2{margin:4px 0 0;font-size:1.15rem}.pc-switch{display:flex;gap:8px;align-items:center;background:#f8fafc;border:1px solid #e2e8f0;border-radius:16px;padding:6px}.pc-switch button{border:0;background:transparent;border-radius:12px;padding:8px 11px;display:flex;align-items:center;gap:6px;font-family:inherit;cursor:pointer;color:#64748b;font-weight:800}.pc-switch button.active{background:linear-gradient(135deg,#1e3a8a,#6a1be9);color:#fff}.pc-chart-area{height:390px;min-width:0}.pc-tooltip{background:#fff;border:1px solid #e2e8f0;border-radius:14px;padding:10px 12px;box-shadow:0 10px 30px rgba(15,23,42,.12);font-size:.78rem;direction:rtl}.pc-tooltip strong{display:block;margin-bottom:6px;color:#0f172a}.pc-bottom-grid{display:grid;grid-template-columns:1.2fr .8fr;gap:16px}.pc-recent,.pc-progress-card{padding:18px}.pc-list-head{display:flex;align-items:center;gap:8px;margin-bottom:14px}.pc-list-head h3,.pc-progress-card h3{margin:0;font-size:1rem}.pc-exam-row{display:flex;align-items:center;gap:12px;padding:11px 0;border-bottom:1px solid #f1f5f9}.pc-exam-row:last-child{border-bottom:0}.pc-exam-index{width:34px;height:34px;border-radius:12px;background:#eef2ff;color:#1e3a8a;display:flex;align-items:center;justify-content:center;font-weight:900;flex-shrink:0}.pc-exam-main{flex:1;min-width:0}.pc-exam-main strong{display:block;font-size:.85rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.pc-exam-main span{font-size:.7rem;color:#94a3b8}.pc-score-pill{padding:5px 10px;border-radius:999px;font-size:.78rem;font-weight:900;flex-shrink:0}.pc-big-status{font-size:1.7rem;font-weight:900;margin:14px 0 4px}.pc-progress-card p{color:#64748b;font-size:.82rem;line-height:1.9}.pc-mini-bars{display:flex;flex-direction:column;gap:12px;margin-top:18px}.pc-mini-bars div{display:grid;grid-template-columns:1fr auto;gap:8px;align-items:center}.pc-mini-bars span{font-size:.76rem;color:#64748b}.pc-mini-bars b{font-size:.78rem}.pc-mini-bars i{grid-column:1/-1;height:8px;border-radius:999px;background:#eef2ff;overflow:hidden}.pc-mini-bars em{display:block;height:100%;background:linear-gradient(90deg,#1e3a8a,#6a1be9);border-radius:inherit}.pc-empty{text-align:center;padding:70px 20px;color:#94a3b8}.pc-empty svg{font-size:4rem;margin-bottom:12px}.pc-empty h3{color:#334155}.pc-empty button{border:0;background:linear-gradient(135deg,#1e3a8a,#6a1be9);color:#fff;border-radius:999px;padding:11px 24px;font-family:inherit;font-weight:900;cursor:pointer;margin-top:12px}.pc-loading{text-align:center;padding:80px 20px;direction:rtl}.pc-loader{width:46px;height:46px;border-radius:50%;border:4px solid #e2e8f0;border-top-color:#6a1be9;animation:spin .8s linear infinite;margin:0 auto 14px}@keyframes spin{to{transform:rotate(360deg)}}
        @media(max-width:980px){.pc-hero-content{align-items:flex-start}.pc-stats{grid-template-columns:repeat(2,1fr)}.pc-insights{grid-template-columns:1fr}.pc-bottom-grid{grid-template-columns:1fr}.pc-chart-area{height:340px}}
        @media(max-width:640px){.progress-pro{padding:10px}.pc-hero{border-radius:22px;padding:20px}.pc-hero-content{flex-direction:column}.pc-title-block h1{font-size:1.35rem}.pc-title-block p{font-size:.82rem}.pc-score-ring{width:130px;height:130px;align-self:center}.pc-stats{grid-template-columns:1fr;gap:10px}.pc-stat{padding:13px;border-radius:18px}.pc-chart-shell,.pc-recent,.pc-progress-card{border-radius:20px;padding:14px}.pc-chart-head{flex-direction:column;align-items:stretch}.pc-switch{width:100%;justify-content:space-between}.pc-switch button{flex:1;justify-content:center;padding:8px 6px;font-size:.75rem}.pc-chart-area{height:300px}.pc-insight-card{padding:14px;border-radius:18px}.pc-exam-row{gap:9px}.pc-exam-index{width:30px;height:30px}.pc-score-pill{padding:4px 8px;font-size:.72rem}}
      `}</style>
    </div>
  );
};

const loadingStyles = `
  .pc-loading{text-align:center;padding:80px 20px;direction:rtl;font-family:'Vazirmatn','IRANSans',sans-serif;color:#64748b}
  .pc-loader{width:46px;height:46px;border-radius:50%;border:4px solid #e2e8f0;border-top-color:#6a1be9;animation:spin .8s linear infinite;margin:0 auto 14px}
  @keyframes spin{to{transform:rotate(360deg)}}
`;

export default ProgressChart;