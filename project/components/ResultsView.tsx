// components/ResultsView.tsx
import React, { useMemo, useState } from 'react';
import type { GeminiResponse, UserAnswers } from '../types';
import { generateExamPDF } from '../services/pdfGenerator';
import { examStorageService } from '../services/examStorageService';
import api from '../services/api';
import {
  AlertCircle, BarChart3, BookOpen, CheckCircle, Clock, Download,
  FileText, RefreshCw, Save, Target, TrendingUp, XCircle
} from 'lucide-react';
import '../styles/results.css';

interface Props {
  response: GeminiResponse;
  userAnswers: UserAnswers;
  userName?: string;
  onRestart: () => void;
  timeSpent?: number;
  examDuration?: number;
  savedExamId?: number | null;
}

type Tab = 'summary' | 'answers' | 'analysis';

const ResultsView: React.FC<Props> = ({ response, userAnswers, userName, onRestart, timeSpent = 0, examDuration = 30, savedExamId = null }) => {
  const { exam } = response;
  const [activeTab, setActiveTab] = useState<Tab>('summary');
  const [savedId, setSavedId] = useState<number | null>(savedExamId);
  const [isSaving, setIsSaving] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const results = useMemo(() => {
    let score = 0;
    let totalPoints = 0;
    let correctAnswersCount = 0;
    const weak = new Map<string, number>();
    const strong = new Map<string, number>();

    const questionAnalysis = exam.questions.map((q, index) => {
      totalPoints += q.points || 1;
      const userAnswer = userAnswers[q.q_id];
      let isCorrect = false;
      let userAnswerText = 'بدون پاسخ';
      let correctAnswerText = '';

      if (q.type === 'mcq' || q.type === 'tf') {
        const correctOpt = q.options?.find(o => o.is_correct);
        const selectedOpt = q.options?.find(o => o.id === userAnswer);
        correctAnswerText = correctOpt?.text || '';
        userAnswerText = selectedOpt?.text || 'بدون پاسخ';
        isCorrect = !!correctOpt && correctOpt.id === userAnswer;
      } else {
        correctAnswerText = q.correct_answer || '';
        userAnswerText = userAnswer?.toString() || 'بدون پاسخ';
        isCorrect = typeof userAnswer === 'string' && userAnswer.trim().toLowerCase() === (q.correct_answer || '').trim().toLowerCase();
      }

      if (isCorrect) {
        score += q.points || 1;
        correctAnswersCount += 1;
      }
      q.concept_tags?.forEach(tag => {
        if (isCorrect) strong.set(tag, (strong.get(tag) || 0) + 1);
        else weak.set(tag, (weak.get(tag) || 0) + 1);
      });

      return { ...q, index: index + 1, isCorrect, userAnswerText, correctAnswerText };
    });

    const wrongAnswersCount = exam.questions.length - correctAnswersCount;
    const scorePercentage = totalPoints ? Math.round((score / totalPoints) * 100) : 0;
    const performance = getPerformance(scorePercentage);
    const weakTopics = [...weak.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([topic, count]) => ({ topic, count }));
    const strongTopics = [...strong.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([topic, count]) => ({ topic, count }));
    const recommendations = buildRecommendations(scorePercentage, weakTopics);

    return { score, totalPoints, correctAnswersCount, wrongAnswersCount, scorePercentage, questionAnalysis, performance, weakTopics, strongTopics, recommendations };
  }, [exam, userAnswers]);

  const showMessage = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text });
    window.setTimeout(() => setMessage(null), 3500);
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      if (savedId) {
        const res = await api.post(`/exams/${savedId}/complete`, {
          userAnswers,
          timeSpent,
          results: {
            score: results.score,
            totalPoints: results.totalPoints,
            scorePercentage: results.scorePercentage,
            correctAnswersCount: results.correctAnswersCount,
            wrongAnswersCount: results.wrongAnswersCount,
            totalQuestions: exam.questions.length
          }
        });
        if (res.data?.success) showMessage('success', 'نتیجه آزمون ثبت شد');
        else showMessage('error', res.data?.message || 'ثبت نتیجه انجام نشد');
      } else {
        const saved = await examStorageService.saveExam(exam, userAnswers, {
          exam_type: exam.type || 'ترکیبی', difficulty: exam.difficulty || 'متوسط', num_questions: exam.questions.length,
          user_name: userName || 'کاربر', source_text: '', exam_duration: examDuration
        }, {
          score: results.score, totalPoints: results.totalPoints, scorePercentage: results.scorePercentage,
          correctAnswersCount: results.correctAnswersCount, wrongAnswersCount: results.wrongAnswersCount,
          examTitle: exam.title || 'آزمون', timeSpent
        });
        if (saved.success) { setSavedId(saved.examId || null); showMessage('success', 'نتیجه آزمون ذخیره شد'); }
        else showMessage('error', saved.message || 'ذخیره آزمون انجام نشد');
      }
    } catch (e: any) {
      showMessage('error', e.response?.data?.message || 'خطا در ذخیره نتیجه آزمون');
    } finally { setIsSaving(false); }
  };

  const handleDownloadPDF = async () => {
    setIsDownloading(true);
    try {
      await generateExamPDF({
        examTitle: exam.title,
        questions: exam.questions,
        userAnswers,
        score: results.score,
        totalPoints: results.totalPoints,
        correctAnswersCount: results.correctAnswersCount,
        scorePercentage: results.scorePercentage,
        userName,
        timeSpent,
        examDuration,
        questionAnalysis: results.questionAnalysis,
        strongTopics: results.strongTopics,
        weakTopics: results.weakTopics
      });
      showMessage('success', 'فایل PDF آماده شد');
    } catch (_) { showMessage('error', 'خطا در ساخت PDF'); }
    finally { setIsDownloading(false); }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return mins > 0 ? `${mins.toLocaleString('fa-IR')} دقیقه و ${secs.toLocaleString('fa-IR')} ثانیه` : `${secs.toLocaleString('fa-IR')} ثانیه`;
  };

  const circle = 2 * Math.PI * 54;
  const dash = (results.scorePercentage / 100) * circle;

  return (
    <div className="results-pro" dir="rtl">
      {message && <div className={`rp-toast ${message.type}`}>{message.type === 'success' ? <CheckCircle /> : <AlertCircle />}<span>{message.text}</span></div>}

      <section className="rp-hero">
        <div className="rp-hero-main">
          <span className="rp-kicker"><BarChart3 size={16} /> گزارش نتیجه آزمون</span>
          <h1>{results.performance.title}</h1>
          <p>{results.performance.message}</p>
          <div className="rp-meta"><span><BookOpen size={15} /> {exam.title || 'آزمون'}</span><span><Clock size={15} /> {formatTime(timeSpent)}</span><span><Target size={15} /> {results.score.toLocaleString('fa-IR')} از {results.totalPoints.toLocaleString('fa-IR')}</span></div>
        </div>
        <div className="rp-score-card" style={{ ['--score-color' as any]: results.performance.color }}>
          <svg viewBox="0 0 132 132"><circle cx="66" cy="66" r="54" /><circle cx="66" cy="66" r="54" strokeDasharray={`${dash} ${circle}`} /></svg>
          <div><strong>{results.scorePercentage.toLocaleString('fa-IR')}٪</strong><span>امتیاز نهایی</span></div>
        </div>
      </section>

      <section className="rp-stats">
        <Stat icon={<CheckCircle />} label="پاسخ صحیح" value={results.correctAnswersCount} color="#10b981" />
        <Stat icon={<XCircle />} label="پاسخ نادرست" value={results.wrongAnswersCount} color="#ef4444" />
        <Stat icon={<FileText />} label="تعداد سوال" value={exam.questions.length} color="#1e3a8a" />
        <Stat icon={<TrendingUp />} label="درصد موفقیت" value={`${results.scorePercentage}%`} color="#6a1be9" />
      </section>

      <section className="rp-tabs"><button className={activeTab === 'summary' ? 'active' : ''} onClick={() => setActiveTab('summary')}>خلاصه</button><button className={activeTab === 'answers' ? 'active' : ''} onClick={() => setActiveTab('answers')}>پاسخ‌ها</button><button className={activeTab === 'analysis' ? 'active' : ''} onClick={() => setActiveTab('analysis')}>تحلیل و پیشنهاد</button></section>

      {activeTab === 'summary' && <section className="rp-grid"><TopicCard title="نقاط قوت" items={results.strongTopics} empty="هنوز نقطه قوت مشخصی شناسایی نشده است" type="strong" /><TopicCard title="نیاز به تمرین" items={results.weakTopics} empty="موردی برای تمرین بیشتر شناسایی نشد" type="weak" /><div className="rp-panel wide"><h3>نمودار عملکرد</h3><div className="rp-progress"><i style={{ width: `${results.scorePercentage}%`, background: results.performance.color }} /></div><div className="rp-scale"><span>۰٪</span><span>۲۵٪</span><span>۵۰٪</span><span>۷۵٪</span><span>۱۰۰٪</span></div></div></section>}

      {activeTab === 'answers' && <section className="rp-answers">{results.questionAnalysis.map(q => <article key={q.q_id} className={`rp-answer ${q.isCorrect ? 'ok' : 'bad'}`}><div className="rp-answer-head"><strong>سوال {q.index.toLocaleString('fa-IR')}</strong><span>{q.isCorrect ? 'صحیح' : 'نادرست'}</span></div><p>{q.prompt}</p><div className="rp-compare"><div><small>پاسخ شما</small><b>{q.userAnswerText}</b></div>{!q.isCorrect && <div><small>پاسخ صحیح</small><b>{q.correctAnswerText}</b></div>}</div>{q.concept_tags?.length > 0 && <div className="rp-tags">{q.concept_tags.map((t, i) => <span key={i}>{t}</span>)}</div>}</article>)}</section>}

      {activeTab === 'analysis' && <section className="rp-analysis"><div className="rp-panel"><h3>ارزیابی سطح</h3><p>{results.performance.message}</p></div><div className="rp-panel"><h3>پیشنهادهای بعدی</h3><ul>{results.recommendations.map((r, i) => <li key={i}>{r}</li>)}</ul></div></section>}

      <section className="rp-actions"><button onClick={handleSave} disabled={isSaving || !!savedId}>{isSaving ? <RefreshCw className="spin" /> : <Save />} {savedId ? 'ذخیره شده' : 'ذخیره نتیجه'}</button><button onClick={handleDownloadPDF} disabled={isDownloading}>{isDownloading ? <RefreshCw className="spin" /> : <Download />} دانلود PDF</button><button className="secondary" onClick={onRestart}><RefreshCw /> آزمون جدید</button></section>

      <style>{styles}</style>
    </div>
  );
};

const Stat = ({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: any; color: string }) => <div className="rp-stat" style={{ ['--c' as any]: color }}><div>{icon}</div><strong>{String(value).toLocaleString()}</strong><span>{label}</span></div>;
const TopicCard = ({ title, items, empty, type }: { title: string; items: any[]; empty: string; type: 'strong' | 'weak' }) => <div className={`rp-panel ${type}`}><h3>{title}</h3>{items.length ? <ul>{items.map((x, i) => <li key={i}><span>{x.topic}</span><b>{x.count.toLocaleString('fa-IR')}</b></li>)}</ul> : <p>{empty}</p>}</div>;
function getPerformance(percent: number) { if (percent >= 90) return { title: 'عملکرد عالی', message: 'تسلط بسیار خوبی روی محتوای آزمون داشته‌اید.', color: '#10b981' }; if (percent >= 75) return { title: 'عملکرد خیلی خوب', message: 'نتیجه شما قوی است و با تمرین هدفمند بهتر هم می‌شود.', color: '#2563eb' }; if (percent >= 60) return { title: 'عملکرد قابل قبول', message: 'پایه خوبی دارید؛ چند مبحث نیاز به مرور بیشتر دارد.', color: '#6a1be9' }; if (percent >= 45) return { title: 'نیازمند مرور', message: 'برای رسیدن به نتیجه بهتر، مرور ساختاریافته پیشنهاد می‌شود.', color: '#f59e0b' }; return { title: 'نیازمند تمرین جدی', message: 'بهتر است مباحث پایه را دوباره مرور کرده و آزمون ساده‌تر بزنید.', color: '#ef4444' }; }
function buildRecommendations(percent: number, weakTopics: any[]) { const base = percent < 60 ? ['مرور دوباره متن منبع و نکته‌برداری از بخش‌های کلیدی', 'حل آزمون کوتاه‌تر با سطح ساده‌تر', 'بررسی پاسخ‌های نادرست و علت اشتباه'] : ['تمرین بیشتر روی سوالات زمان‌دار', 'افزایش تدریجی سطح دشواری', 'مرور سریع مباحثی که پاسخ نادرست داشتند']; if (weakTopics.length) base.push(`تمرکز ویژه روی مباحث: ${weakTopics.slice(0, 2).map(t => t.topic).join('، ')}`); return base; }

const styles = `
@keyframes spin{to{transform:rotate(360deg)}}@keyframes fade{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}.spin{animation:spin .8s linear infinite}.results-pro{max-width:1180px;margin:0 auto;padding:20px;direction:rtl;font-family:'Vazirmatn','IRANSans',sans-serif;color:#0f172a;animation:fade .35s ease}.rp-toast{position:fixed;bottom:18px;right:18px;z-index:1000;background:#fff;border-radius:18px;padding:13px 16px;box-shadow:0 18px 45px rgba(15,23,42,.16);display:flex;align-items:center;gap:10px;border-right:5px solid}.rp-toast.success{border-color:#10b981;color:#166534}.rp-toast.error{border-color:#ef4444;color:#991b1b}.rp-hero{display:grid;grid-template-columns:minmax(0,1fr) 260px;gap:20px;align-items:center;background:linear-gradient(135deg,#1e3a8a,#6a1be9);color:#fff;border-radius:34px;padding:30px;box-shadow:0 24px 58px rgba(30,58,138,.24);margin-bottom:16px}.rp-kicker{display:inline-flex;align-items:center;gap:8px;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.22);border-radius:999px;padding:7px 12px;font-size:.78rem;font-weight:900}.rp-hero h1{margin:14px 0 8px;font-size:2rem}.rp-hero p{margin:0;opacity:.88;line-height:1.9}.rp-meta{display:flex;gap:10px;flex-wrap:wrap;margin-top:16px}.rp-meta span{display:flex;align-items:center;gap:6px;background:rgba(255,255,255,.12);border-radius:999px;padding:7px 11px;font-size:.78rem}.rp-score-card{position:relative;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.18);border-radius:28px;height:220px;display:flex;align-items:center;justify-content:center}.rp-score-card svg{position:absolute;width:150px;height:150px;transform:rotate(-90deg)}.rp-score-card circle{fill:none;stroke:rgba(255,255,255,.22);stroke-width:10}.rp-score-card circle+circle{stroke:var(--score-color);stroke-linecap:round;transition:stroke-dasharray 1s ease}.rp-score-card div{text-align:center;z-index:1}.rp-score-card strong{display:block;font-size:2rem}.rp-score-card span{font-size:.8rem;opacity:.84}.rp-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-bottom:16px}.rp-stat,.rp-panel,.rp-answer{background:#fff;border:1px solid #e2e8f0;border-radius:24px;box-shadow:0 12px 32px rgba(15,23,42,.06)}.rp-stat{padding:16px}.rp-stat div{width:44px;height:44px;border-radius:15px;background:color-mix(in srgb,var(--c) 13%,white);color:var(--c);display:flex;align-items:center;justify-content:center}.rp-stat strong{display:block;margin-top:10px;font-size:1.35rem}.rp-stat span{color:#64748b;font-size:.78rem}.rp-tabs{display:flex;gap:8px;background:#fff;border:1px solid #e2e8f0;border-radius:22px;padding:8px;margin-bottom:16px}.rp-tabs button{flex:1;border:0;background:transparent;border-radius:16px;padding:12px;font-family:inherit;font-weight:900;color:#64748b;cursor:pointer}.rp-tabs button.active{background:linear-gradient(135deg,#1e3a8a,#6a1be9);color:#fff}.rp-grid,.rp-analysis{display:grid;grid-template-columns:1fr 1fr;gap:14px}.rp-panel{padding:18px}.rp-panel.wide{grid-column:1/-1}.rp-panel h3{margin:0 0 14px}.rp-panel ul{padding:0;margin:0;list-style:none;display:flex;flex-direction:column;gap:9px}.rp-panel li{display:flex;justify-content:space-between;gap:10px;background:#f8fafc;border-radius:14px;padding:10px}.rp-panel p,.rp-panel li,.rp-panel ul{line-height:1.8;color:#475569}.rp-panel.strong{border-right:4px solid #10b981}.rp-panel.weak{border-right:4px solid #f59e0b}.rp-progress{height:12px;background:#e2e8f0;border-radius:999px;overflow:hidden}.rp-progress i{display:block;height:100%;border-radius:inherit}.rp-scale{display:flex;justify-content:space-between;color:#94a3b8;font-size:.75rem;margin-top:8px}.rp-answers{display:flex;flex-direction:column;gap:12px}.rp-answer{padding:16px;border-right:4px solid}.rp-answer.ok{border-right-color:#10b981}.rp-answer.bad{border-right-color:#ef4444}.rp-answer-head{display:flex;justify-content:space-between;gap:10px}.rp-answer-head span{border-radius:999px;padding:4px 10px;font-size:.72rem;font-weight:900}.rp-answer.ok .rp-answer-head span{background:#dcfce7;color:#166534}.rp-answer.bad .rp-answer-head span{background:#fee2e2;color:#991b1b}.rp-answer p{line-height:1.9;color:#334155}.rp-compare{display:grid;grid-template-columns:1fr 1fr;gap:10px}.rp-compare div{background:#f8fafc;border-radius:16px;padding:12px}.rp-compare small{display:block;color:#94a3b8}.rp-compare b{display:block;margin-top:5px}.rp-tags{display:flex;gap:7px;flex-wrap:wrap;margin-top:10px}.rp-tags span{background:#eef2ff;color:#1e3a8a;border-radius:999px;padding:4px 10px;font-size:.72rem}.rp-actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:18px}.rp-actions button{border:0;border-radius:16px;padding:13px 18px;font-family:inherit;font-weight:950;display:flex;align-items:center;gap:8px;cursor:pointer;background:linear-gradient(135deg,#1e3a8a,#6a1be9);color:#fff}.rp-actions .secondary{background:#f1f5f9;color:#475569}.rp-actions button:disabled{opacity:.55;cursor:not-allowed}
@media(max-width:850px){.rp-hero{grid-template-columns:1fr}.rp-score-card{height:190px}.rp-stats,.rp-grid,.rp-analysis{grid-template-columns:1fr}.rp-compare{grid-template-columns:1fr}}@media(max-width:560px){.results-pro{padding:10px}.rp-hero{border-radius:24px;padding:22px}.rp-hero h1{font-size:1.45rem}.rp-tabs{display:grid;grid-template-columns:1fr}.rp-actions{flex-direction:column}.rp-actions button{justify-content:center}.rp-toast{left:10px;right:10px;bottom:10px}}
`;

export default ResultsView;
