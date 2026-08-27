// src/components/student/StudentClasses.tsx
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FiLink, FiCheck, FiX, FiUsers, FiBookOpen, FiArrowRight,
  FiClock, FiUser, FiLogOut, FiHome, FiAlertCircle, FiCalendar,
  FiCopy, FiBarChart2, FiTrendingUp, FiAward, FiEye, FiFileText,
  FiPlus, FiSearch, FiRefreshCw, FiCheckCircle, FiLayers
} from 'react-icons/fi';
import { classService, Class } from '../../services/classService';
import { classExamService } from '../../services/classExamService';

interface StudentClassesProps {
  studentId: number;
  studentName: string;
  onJoinClass?: () => void;
}

interface Exam {
  id: number;
  title: string;
  description: string;
  exam_data: any;
  config: any;
  status: string;
  class_name: string;
  teacher_name: string;
  class_id: number;
  submission_status?: string;
  score?: number;
  score_percentage?: number;
}

interface ResultDetail {
  id: number;
  exam_title: string;
  class_name: string;
  score: number;
  total_points: number;
  score_percentage: number;
  submitted_at: string;
  answers?: any;
  exam_data?: any;
}

type TabKey = 'classes' | 'exams' | 'results';

const fa = (v: any) => String(v ?? 0).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
const scoreColor = (percentage = 0) => percentage >= 80 ? '#10b981' : percentage >= 60 ? '#3b82f6' : percentage >= 40 ? '#f59e0b' : '#ef4444';
const scoreLabel = (percentage = 0) => percentage >= 80 ? 'عالی' : percentage >= 60 ? 'خوب' : percentage >= 40 ? 'متوسط' : 'نیازمند تمرین';

const StudentClasses: React.FC<StudentClassesProps> = ({ studentName, onJoinClass }) => {
  const navigate = useNavigate();
  const [classCode, setClassCode] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [myClasses, setMyClasses] = useState<Class[]>([]);
  const [loadingClasses, setLoadingClasses] = useState(true);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState<number | null>(null);
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [selectedClass, setSelectedClass] = useState<Class | null>(null);
  const [classExams, setClassExams] = useState<Exam[]>([]);
  const [loadingExams, setLoadingExams] = useState(false);
  const [myResults, setMyResults] = useState<ResultDetail[]>([]);
  const [loadingResults, setLoadingResults] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>('classes');
  const [selectedResult, setSelectedResult] = useState<ResultDetail | null>(null);
  const [showAnswersModal, setShowAnswersModal] = useState(false);

  useEffect(() => {
    loadMyClasses();
    loadMyResults();
  }, []);

  const showMessage = (type: 'success' | 'error' | 'info', text: string, ms = 3500) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), ms);
  };

  const loadMyClasses = async () => {
    setLoadingClasses(true);
    try {
      const result = await classService.getMyClasses();
      if (result.success && result.classes) {
        setMyClasses(result.classes);
        const first = selectedClass && result.classes.find(c => c.id === selectedClass.id) ? selectedClass : result.classes[0] || null;
        setSelectedClass(first);
        if (first) await loadClassExams(first.id);
      } else {
        showMessage('error', result.message || 'خطا در دریافت کلاس‌ها');
      }
    } catch (_) {
      showMessage('error', 'خطا در ارتباط با سرور');
    } finally {
      setLoadingClasses(false);
    }
  };

  const loadClassExams = async (classId: number) => {
    setLoadingExams(true);
    try {
      const result = await classExamService.getMyExams(classId);
      if (result.success && result.exams) setClassExams(result.exams);
    } finally {
      setLoadingExams(false);
    }
  };

  const loadMyResults = async () => {
    setLoadingResults(true);
    try {
      const result = await classExamService.getMyResults();
      if (result.success && result.results) setMyResults(result.results);
    } finally {
      setLoadingResults(false);
    }
  };

  const handleSelectClass = async (cls: Class, tab: TabKey = 'exams') => {
    setSelectedClass(cls);
    setActiveTab(tab);
    await loadClassExams(cls.id);
  };

  const handleJoinClass = async () => {
    const cleanCode = classCode.trim().toUpperCase();
    if (!cleanCode) return showMessage('error', 'لطفاً کد کلاس را وارد کنید');
    setLoading(true);
    try {
      const result = await classService.joinClassByCode(cleanCode);
      if (result.success) {
        showMessage('success', result.message || 'با موفقیت به کلاس پیوستید');
        setClassCode('');
        setShowJoinModal(false);
        await loadMyClasses();
        await loadMyResults();
        if (onJoinClass) onJoinClass();
      } else showMessage('error', result.message || 'کد کلاس معتبر نیست');
    } catch (error: any) {
      showMessage('error', error?.response?.data?.message || 'خطا در ارتباط با سرور');
    } finally {
      setLoading(false);
    }
  };

  const confirmLeaveClass = async () => {
    if (!showLeaveConfirm) return;
    const classId = showLeaveConfirm;
    try {
      const result = await classService.leaveClass(classId);
      if (result.success) {
        showMessage('success', 'با موفقیت از کلاس خارج شدید');
        setShowLeaveConfirm(null);
        if (selectedClass?.id === classId) {
          setSelectedClass(null);
          setClassExams([]);
        }
        await loadMyClasses();
      } else showMessage('error', result.message || 'خطا در خروج از کلاس');
    } catch (_) {
      showMessage('error', 'خطا در ارتباط با سرور');
    }
  };

  const handleStartExam = (exam: Exam) => {
    if (exam.submission_status === 'completed') return showMessage('error', 'شما قبلاً در این آزمون شرکت کرده‌اید');
    if (!exam.exam_data || !exam.exam_data.questions) return showMessage('error', 'داده‌های آزمون ناقص است');
    navigate('/app/take-class-exam', {
      state: {
        examId: exam.id,
        examTitle: exam.title,
        examData: exam.exam_data,
        examConfig: exam.config,
        classId: exam.class_id,
        className: exam.class_name,
        timeLimit: exam.config?.exam_duration || 30
      }
    });
  };

  const copyClassCode = async (code: string) => {
    await navigator.clipboard.writeText(code);
    showMessage('success', 'کد کلاس کپی شد', 2200);
  };

  const filteredClasses = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return myClasses;
    return myClasses.filter(cls => [cls.name, cls.teacher_name, cls.subject, cls.grade_level, cls.class_code].some(v => String(v || '').toLowerCase().includes(q)));
  }, [myClasses, search]);

  const publishedExams = classExams.filter(e => e.status === 'published');
  const pendingExams = publishedExams.filter(e => e.submission_status !== 'completed');
  const avgScore = myResults.length ? Math.round(myResults.reduce((sum, r) => sum + (r.score_percentage || 0), 0) / myResults.length) : 0;
  const bestScore = myResults.length ? Math.max(...myResults.map(r => r.score_percentage || 0)) : 0;

  const isAnswerCorrect = (question: any, userAnswers: any = {}) => {
    const userAnswer = userAnswers[question.q_id];
    if (!userAnswer) return false;
    if (question.type === 'mcq' || question.type === 'tf') {
      const correct = question.options?.find((opt: any) => opt.is_correct);
      return correct?.id === userAnswer;
    }
    return typeof userAnswer === 'string' && typeof question.correct_answer === 'string' && userAnswer.trim().toLowerCase() === question.correct_answer.trim().toLowerCase();
  };

  const getUserAnswerText = (question: any, userAnswers: any = {}) => {
    const userAnswer = userAnswers[question.q_id];
    if (!userAnswer) return 'پاسخ داده نشده';
    if (question.type === 'mcq' || question.type === 'tf') return question.options?.find((opt: any) => opt.id === userAnswer)?.text || userAnswer;
    return userAnswer;
  };

  const getCorrectAnswerText = (question: any) => {
    if (question.type === 'mcq' || question.type === 'tf') return question.options?.find((opt: any) => opt.is_correct)?.text || 'پاسخ صحیح مشخص نشده';
    return question.correct_answer || 'پاسخ صحیح مشخص نشده';
  };

  return (
    <div className="student-classes-pro" dir="rtl">
      {message && <div className={`sc-toast ${message.type}`}>{message.type === 'success' ? <FiCheck /> : message.type === 'error' ? <FiX /> : <FiAlertCircle />}<span>{message.text}</span></div>}

      <section className="sc-hero">
        <div className="sc-hero-bg" />
        <div className="sc-hero-content">
          <div>
            <span className="sc-kicker"><FiLayers /> فضای کلاس‌ها</span>
            <h1>کلاس‌های من</h1>
            <p>{studentName} عزیز، کلاس‌ها، آزمون‌های کلاسی و نتایج خود را یکجا مدیریت کن.</p>
          </div>
          <button className="sc-join-main" onClick={() => setShowJoinModal(true)}><FiPlus /> پیوستن به کلاس</button>
        </div>
      </section>

      <section className="sc-stats-grid">
        {[
          { icon: <FiBookOpen />, label: 'کلاس‌های فعال', value: myClasses.length, color: '#6a1be9' },
          { icon: <FiFileText />, label: 'آزمون‌های در انتظار', value: pendingExams.length, color: '#3b82f6' },
          { icon: <FiTrendingUp />, label: 'میانگین نمره', value: `${fa(avgScore)}٪`, color: '#10b981' },
          { icon: <FiAward />, label: 'بهترین نمره', value: `${fa(bestScore)}٪`, color: '#f59e0b' }
        ].map((item, i) => <div className="sc-stat" key={i} style={{ '--c': item.color } as React.CSSProperties}><div>{item.icon}</div><strong>{fa(item.value)}</strong><span>{item.label}</span></div>)}
      </section>

      <section className="sc-tabs">
        <button className={activeTab === 'classes' ? 'active' : ''} onClick={() => setActiveTab('classes')}><FiUsers /> کلاس‌ها</button>
        <button className={activeTab === 'exams' ? 'active' : ''} onClick={() => setActiveTab('exams')}><FiFileText /> آزمون‌ها</button>
        <button className={activeTab === 'results' ? 'active' : ''} onClick={() => setActiveTab('results')}><FiBarChart2 /> نتایج</button>
      </section>

      {activeTab === 'classes' && (
        <section className="sc-content-card">
          <div className="sc-toolbar"><div className="sc-search"><FiSearch /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="جستجوی کلاس، معلم یا کد کلاس..." /></div><button onClick={loadMyClasses}><FiRefreshCw /> بروزرسانی</button></div>
          {loadingClasses ? <div className="sc-loading"><div className="sc-spinner" /><p>در حال بارگذاری کلاس‌ها...</p></div> : filteredClasses.length === 0 ? <EmptyState icon={<FiBookOpen />} title={search ? 'کلاسی پیدا نشد' : 'هنوز عضو کلاسی نیستید'} text={search ? 'عبارت جستجو را تغییر دهید.' : 'کد کلاس را از معلم خود دریافت کنید و وارد کلاس شوید.'} action={() => setShowJoinModal(true)} actionText="پیوستن به کلاس" /> : (
            <div className="sc-class-grid">
              {filteredClasses.map(cls => (
                <article className={`sc-class-card ${selectedClass?.id === cls.id ? 'selected' : ''}`} key={cls.id} onClick={() => handleSelectClass(cls, 'exams')}>
                  <div className="sc-class-top"><div className="sc-class-icon"><FiBookOpen /></div><button onClick={(e) => { e.stopPropagation(); copyClassCode(cls.class_code); }}><FiCopy /></button></div>
                  <h3>{cls.name}</h3>
                  <p>{cls.description || 'توضیحی برای این کلاس ثبت نشده است'}</p>
                  <div className="sc-tags"><span>{cls.subject || 'درس نامشخص'}</span><span>{cls.grade_level || 'پایه نامشخص'}</span></div>
                  <div className="sc-class-meta"><span><FiUser /> {cls.teacher_name || 'معلم'}</span><span><FiLink /> {cls.class_code}</span></div>
                  <div className="sc-card-actions"><button onClick={(e) => { e.stopPropagation(); handleSelectClass(cls, 'exams'); }}><FiEye /> آزمون‌ها</button><button className="danger" onClick={(e) => { e.stopPropagation(); setShowLeaveConfirm(cls.id); }}><FiLogOut /> خروج</button></div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === 'exams' && (
        <section className="sc-content-card">
          <div className="sc-section-head"><div><h2>آزمون‌های کلاس</h2><p>{selectedClass ? `کلاس ${selectedClass.name}` : 'برای نمایش آزمون‌ها یک کلاس انتخاب کنید'}</p></div>{selectedClass && <button onClick={() => loadClassExams(selectedClass.id)}><FiRefreshCw /> بروزرسانی</button>}</div>
          {!selectedClass ? <EmptyState icon={<FiFileText />} title="کلاسی انتخاب نشده" text="از تب کلاس‌ها، یک کلاس را انتخاب کنید." /> : loadingExams ? <div className="sc-loading"><div className="sc-spinner" /><p>در حال بارگذاری آزمون‌ها...</p></div> : publishedExams.length === 0 ? <EmptyState icon={<FiFileText />} title="آزمونی وجود ندارد" text="هنوز آزمونی برای این کلاس منتشر نشده است." /> : <div className="sc-exam-list">{publishedExams.map(exam => <ExamCard key={exam.id} exam={exam} onStart={() => handleStartExam(exam)} />)}</div>}
        </section>
      )}

      {activeTab === 'results' && (
        <section className="sc-content-card">
          <div className="sc-section-head"><div><h2>نتایج من</h2><p>کارنامه آزمون‌های کلاسی شما</p></div><button onClick={loadMyResults}><FiRefreshCw /> بروزرسانی</button></div>
          {loadingResults ? <div className="sc-loading"><div className="sc-spinner" /><p>در حال بارگذاری نتایج...</p></div> : myResults.length === 0 ? <EmptyState icon={<FiBarChart2 />} title="هنوز نتیجه‌ای ثبت نشده" text="پس از شرکت در آزمون‌ها، نتایج اینجا نمایش داده می‌شود." /> : (
            <div className="sc-results-list">
              {myResults.map(result => <ResultRow key={result.id} result={result} onView={() => { setSelectedResult(result); setShowAnswersModal(true); }} />)}
            </div>
          )}
        </section>
      )}

      {showJoinModal && <div className="sc-modal" onClick={() => setShowJoinModal(false)}><div className="sc-modal-card" onClick={e => e.stopPropagation()}><div className="sc-modal-head"><h3>پیوستن به کلاس</h3><button onClick={() => setShowJoinModal(false)}><FiX /></button></div><div className="sc-form"><label>کد کلاس<input value={classCode} onChange={e => setClassCode(e.target.value.toUpperCase())} maxLength={8} placeholder="مثال: A1B2C3D4" autoFocus /></label><p><FiAlertCircle /> کد کلاس را از معلم خود دریافت کنید.</p></div><div className="sc-modal-actions"><button onClick={() => setShowJoinModal(false)}>انصراف</button><button className="primary" onClick={handleJoinClass} disabled={loading}>{loading ? 'در حال پیوستن...' : 'پیوستن'}</button></div></div></div>}
      {showLeaveConfirm && <div className="sc-modal" onClick={() => setShowLeaveConfirm(null)}><div className="sc-modal-card sm" onClick={e => e.stopPropagation()}><div className="sc-modal-head"><h3>خروج از کلاس</h3><button onClick={() => setShowLeaveConfirm(null)}><FiX /></button></div><div className="sc-confirm"><FiLogOut /><p>آیا از خروج از این کلاس اطمینان دارید؟</p><span>پس از خروج، دسترسی شما به محتوای کلاس از بین می‌رود.</span></div><div className="sc-modal-actions"><button onClick={() => setShowLeaveConfirm(null)}>انصراف</button><button className="danger" onClick={confirmLeaveClass}>تأیید خروج</button></div></div></div>}
      {showAnswersModal && selectedResult && <AnswersModal result={selectedResult} onClose={() => setShowAnswersModal(false)} isCorrect={isAnswerCorrect} userAnswerText={getUserAnswerText} correctAnswerText={getCorrectAnswerText} />}

      <style>{styles}</style>
    </div>
  );
};

const EmptyState = ({ icon, title, text, action, actionText }: any) => <div className="sc-empty">{icon}<h3>{title}</h3><p>{text}</p>{action && <button onClick={action}>{actionText}</button>}</div>;

const ExamCard = ({ exam, onStart }: { exam: Exam; onStart: () => void }) => {
  const done = exam.submission_status === 'completed';
  return <article className="sc-exam-card"><div className="sc-exam-icon"><FiFileText /></div><div className="sc-exam-main"><h3>{exam.title}</h3><p>{exam.description || 'بدون توضیحات'}</p><div><span><FiUser /> {exam.teacher_name}</span><span><FiBookOpen /> {fa(exam.exam_data?.questions?.length || 0)} سوال</span></div></div><div className="sc-exam-status"><span className={done ? 'done' : 'pending'}>{done ? 'انجام شده' : 'در انتظار'}</span><button disabled={done} onClick={onStart}>{done ? 'پاسخ داده‌اید' : 'شروع آزمون'}<FiArrowRight /></button></div></article>;
};

const ResultRow = ({ result, onView }: { result: ResultDetail; onView: () => void }) => {
  const color = scoreColor(result.score_percentage);
  return <div className="sc-result-row"><div className="sc-result-score" style={{ '--c': color } as React.CSSProperties}>{fa(result.score_percentage)}٪</div><div className="sc-result-main"><strong>{result.exam_title}</strong><span>{result.class_name} · {new Date(result.submitted_at).toLocaleDateString('fa-IR')}</span></div><div className="sc-result-meta"><b>{fa(result.score)}/{fa(result.total_points)}</b><span style={{ color }}>{scoreLabel(result.score_percentage)}</span></div><button onClick={onView}><FiEye /> پاسخ‌ها</button></div>;
};

const AnswersModal = ({ result, onClose, isCorrect, userAnswerText, correctAnswerText }: any) => (
  <div className="sc-modal" onClick={onClose}><div className="sc-answers" onClick={e => e.stopPropagation()}><div className="sc-modal-head"><h3>پاسخ‌های آزمون</h3><button onClick={onClose}><FiX /></button></div><div className="sc-answer-summary"><span>{result.exam_title}</span><b style={{ color: scoreColor(result.score_percentage) }}>{fa(result.score_percentage)}٪</b></div><div className="sc-answer-list">{result.exam_data?.questions?.map((q: any, i: number) => { const ok = isCorrect(q, result.answers); return <div className={`sc-answer ${ok ? 'ok' : 'bad'}`} key={i}><div className="sc-answer-head"><b>سوال {fa(i + 1)}</b><span>{ok ? 'صحیح' : 'غلط'}</span></div><p>{q.prompt}</p><div><small>پاسخ شما:</small><strong>{userAnswerText(q, result.answers)}</strong></div>{!ok && <div><small>پاسخ صحیح:</small><strong>{correctAnswerText(q)}</strong></div>}</div>; })}</div></div></div>
);

const styles = `
.student-classes-pro{max-width:1180px;margin:0 auto;padding:18px;direction:rtl;font-family:'Vazirmatn','IRANSans',sans-serif;color:#0f172a}.sc-hero{position:relative;overflow:hidden;background:linear-gradient(135deg,#1e3a8a,#6a1be9);border-radius:30px;color:#fff;padding:28px;margin-bottom:16px;box-shadow:0 18px 45px rgba(30,58,138,.22)}.sc-hero-bg{position:absolute;inset:0;opacity:.13;background:radial-gradient(circle at 15% 80%,#fff 0,transparent 35%),radial-gradient(circle at 85% 20%,#fff 0,transparent 32%)}.sc-hero-content{position:relative;z-index:1;display:flex;align-items:center;justify-content:space-between;gap:20px}.sc-kicker{display:inline-flex;align-items:center;gap:8px;background:rgba(255,255,255,.15);border:1px solid rgba(255,255,255,.2);padding:6px 12px;border-radius:999px;font-size:.78rem}.sc-hero h1{margin:12px 0 8px;font-size:1.8rem;font-weight:900}.sc-hero p{margin:0;opacity:.86;line-height:1.8}.sc-join-main{border:0;background:#fff;color:#1e3a8a;border-radius:16px;padding:12px 18px;display:flex;align-items:center;gap:8px;font-family:inherit;font-weight:900;cursor:pointer;box-shadow:0 12px 28px rgba(0,0,0,.16)}.sc-stats-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-bottom:16px}.sc-stat{background:#fff;border:1px solid #e2e8f0;border-radius:22px;padding:16px;box-shadow:0 10px 28px rgba(15,23,42,.06);display:flex;flex-direction:column;gap:6px}.sc-stat div{width:44px;height:44px;border-radius:15px;background:color-mix(in srgb,var(--c) 13%,white);color:var(--c);display:flex;align-items:center;justify-content:center}.sc-stat strong{font-size:1.15rem}.sc-stat span{color:#64748b;font-size:.75rem}.sc-tabs{display:flex;gap:8px;background:#fff;border:1px solid #e2e8f0;border-radius:22px;padding:8px;margin-bottom:16px;box-shadow:0 10px 28px rgba(15,23,42,.05)}.sc-tabs button{flex:1;border:0;background:transparent;border-radius:16px;padding:12px;font-family:inherit;font-weight:900;color:#64748b;display:flex;align-items:center;justify-content:center;gap:8px;cursor:pointer}.sc-tabs button.active{background:linear-gradient(135deg,#1e3a8a,#6a1be9);color:#fff}.sc-content-card{background:#fff;border:1px solid #e2e8f0;border-radius:26px;padding:18px;box-shadow:0 12px 32px rgba(15,23,42,.06)}.sc-toolbar,.sc-section-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:16px}.sc-search{display:flex;align-items:center;gap:8px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:16px;padding:10px 12px;color:#64748b;flex:1}.sc-search input{border:0;outline:0;background:transparent;width:100%;font-family:inherit}.sc-toolbar button,.sc-section-head button{border:0;background:#eef2ff;color:#1e3a8a;border-radius:14px;padding:10px 14px;font-family:inherit;font-weight:900;display:flex;align-items:center;gap:7px;cursor:pointer}.sc-class-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:16px}.sc-class-card{border:1px solid #e2e8f0;border-radius:24px;padding:18px;background:#fff;box-shadow:0 10px 28px rgba(15,23,42,.05);cursor:pointer;transition:.25s}.sc-class-card:hover{transform:translateY(-4px)}.sc-class-card.selected{border-color:#6a1be9;background:linear-gradient(135deg,#fff,#f8f7ff)}.sc-class-top{display:flex;justify-content:space-between}.sc-class-icon{width:50px;height:50px;border-radius:17px;background:#eef2ff;color:#1e3a8a;display:flex;align-items:center;justify-content:center}.sc-class-top button{border:0;background:#f8fafc;border-radius:12px;width:38px;height:38px;color:#64748b}.sc-class-card h3{margin:14px 0 8px}.sc-class-card p{color:#64748b;font-size:.82rem;line-height:1.8;min-height:44px}.sc-tags{display:flex;gap:8px;flex-wrap:wrap}.sc-tags span{background:#f1f5f9;color:#475569;border-radius:999px;padding:5px 10px;font-size:.72rem}.sc-class-meta{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;color:#64748b;font-size:.75rem;margin:14px 0}.sc-class-meta span{display:flex;align-items:center;gap:5px}.sc-card-actions{display:grid;grid-template-columns:1fr 1fr;gap:10px;border-top:1px solid #f1f5f9;padding-top:14px}.sc-card-actions button{border:0;border-radius:14px;padding:10px;font-family:inherit;font-weight:900;display:flex;align-items:center;justify-content:center;gap:6px}.sc-card-actions button:first-child{background:#eef2ff;color:#1e3a8a}.sc-card-actions .danger{background:#fff1f2;color:#e11d48}.sc-exam-list,.sc-results-list{display:flex;flex-direction:column;gap:12px}.sc-exam-card,.sc-result-row{background:#f8fafc;border:1px solid #eef2ff;border-radius:20px;padding:14px;display:flex;align-items:center;gap:14px}.sc-exam-icon{width:52px;height:52px;border-radius:17px;background:#eef2ff;color:#1e3a8a;display:flex;align-items:center;justify-content:center;flex-shrink:0}.sc-exam-main{flex:1;min-width:0}.sc-exam-main h3{margin:0 0 5px}.sc-exam-main p{margin:0;color:#64748b;font-size:.8rem}.sc-exam-main div{display:flex;gap:14px;flex-wrap:wrap;margin-top:8px;color:#64748b;font-size:.74rem}.sc-exam-main span{display:flex;align-items:center;gap:5px}.sc-exam-status{display:flex;flex-direction:column;gap:8px;align-items:flex-end}.sc-exam-status span{border-radius:999px;padding:5px 10px;font-size:.72rem;font-weight:900}.sc-exam-status .done{background:#dcfce7;color:#166534}.sc-exam-status .pending{background:#fffbeb;color:#92400e}.sc-exam-status button{border:0;background:linear-gradient(135deg,#1e3a8a,#6a1be9);color:#fff;border-radius:14px;padding:10px 14px;font-family:inherit;font-weight:900;display:flex;gap:6px;align-items:center}.sc-exam-status button:disabled{background:#e2e8f0;color:#64748b}.sc-result-score{width:58px;height:58px;border-radius:18px;background:color-mix(in srgb,var(--c) 15%,white);color:var(--c);display:flex;align-items:center;justify-content:center;font-weight:900;flex-shrink:0}.sc-result-main{flex:1}.sc-result-main strong{display:block}.sc-result-main span{color:#64748b;font-size:.76rem}.sc-result-meta{display:flex;flex-direction:column;text-align:center}.sc-result-row button{border:0;background:#eef2ff;color:#1e3a8a;border-radius:14px;padding:10px 12px;font-family:inherit;font-weight:900;display:flex;align-items:center;gap:6px}.sc-empty{text-align:center;padding:55px 15px;color:#94a3b8}.sc-empty svg{font-size:4rem;margin-bottom:12px}.sc-empty h3{color:#334155}.sc-empty button{border:0;background:linear-gradient(135deg,#1e3a8a,#6a1be9);color:#fff;border-radius:999px;padding:11px 24px;font-family:inherit;font-weight:900}.sc-modal{position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:1000;display:flex;align-items:center;justify-content:center;padding:16px;backdrop-filter:blur(6px)}.sc-modal-card,.sc-answers{background:#fff;border-radius:26px;width:min(460px,100%);box-shadow:0 24px 70px rgba(15,23,42,.24);overflow:hidden}.sc-modal-card.sm{width:min(390px,100%)}.sc-answers{width:min(820px,100%);max-height:86vh;overflow:auto}.sc-modal-head{display:flex;align-items:center;justify-content:space-between;padding:16px 20px;border-bottom:1px solid #e2e8f0}.sc-modal-head h3{margin:0}.sc-modal-head button{border:0;background:#f8fafc;border-radius:12px;width:36px;height:36px}.sc-form{padding:18px}.sc-form label{display:flex;flex-direction:column;gap:7px;font-weight:900}.sc-form input{border:1px solid #e2e8f0;background:#f8fafc;border-radius:14px;padding:12px;font-family:inherit;letter-spacing:1px}.sc-form p{display:flex;gap:8px;align-items:center;background:#fffbeb;border:1px solid #fde68a;color:#92400e;border-radius:14px;padding:10px;font-size:.78rem}.sc-modal-actions{display:flex;gap:10px;padding:16px 18px;border-top:1px solid #e2e8f0}.sc-modal-actions button{flex:1;border:0;border-radius:14px;padding:11px;font-family:inherit;font-weight:900}.sc-modal-actions .primary{background:linear-gradient(135deg,#1e3a8a,#6a1be9);color:#fff}.sc-modal-actions .danger{background:#ef4444;color:#fff}.sc-confirm{text-align:center;padding:24px;color:#64748b}.sc-confirm svg{font-size:3rem;color:#ef4444}.sc-confirm p{color:#0f172a;font-weight:900}.sc-answer-summary{margin:16px;padding:14px;border-radius:18px;background:#f8fafc;display:flex;justify-content:space-between}.sc-answer-list{padding:0 16px 16px;display:flex;flex-direction:column;gap:12px}.sc-answer{border-right:4px solid;border-radius:16px;background:#f8fafc;padding:14px}.sc-answer.ok{border-color:#10b981}.sc-answer.bad{border-color:#ef4444}.sc-answer-head{display:flex;justify-content:space-between}.sc-answer-head span{font-size:.72rem;border-radius:999px;padding:4px 10px;background:#fff}.sc-answer p{line-height:1.8}.sc-answer small{display:block;color:#64748b}.sc-answer strong{display:block}.sc-toast{position:fixed;bottom:18px;right:18px;z-index:1100;background:#fff;border-radius:16px;padding:12px 18px;box-shadow:0 14px 35px rgba(15,23,42,.14);display:flex;align-items:center;gap:10px;border-right:5px solid;font-weight:800}.sc-toast.success{border-color:#10b981;color:#166534}.sc-toast.error{border-color:#ef4444;color:#991b1b}.sc-toast.info{border-color:#3b82f6;color:#1d4ed8}.sc-loading{text-align:center;padding:50px}.sc-spinner{width:42px;height:42px;border:4px solid #e2e8f0;border-top-color:#6a1be9;border-radius:50%;animation:spin .8s linear infinite;margin:0 auto 12px}@keyframes spin{to{transform:rotate(360deg)}}
@media(max-width:900px){.sc-stats-grid{grid-template-columns:repeat(2,1fr)}.sc-hero-content,.sc-toolbar,.sc-section-head{flex-direction:column;align-items:stretch}.sc-join-main,.sc-toolbar button,.sc-section-head button{justify-content:center}.sc-class-grid{grid-template-columns:repeat(auto-fill,minmax(270px,1fr))}}@media(max-width:560px){.student-classes-pro{padding:10px}.sc-hero{padding:20px;border-radius:22px}.sc-hero h1{font-size:1.35rem}.sc-stats-grid{grid-template-columns:1fr}.sc-tabs{display:grid;grid-template-columns:1fr}.sc-content-card{border-radius:20px;padding:14px}.sc-class-grid{grid-template-columns:1fr}.sc-card-actions{grid-template-columns:1fr}.sc-exam-card,.sc-result-row{align-items:flex-start;flex-direction:column}.sc-exam-status{align-items:stretch;width:100%}.sc-exam-status button,.sc-result-row button{width:100%;justify-content:center}.sc-result-score{width:100%;height:46px}.sc-modal-actions{flex-direction:column}.sc-toast{left:10px;right:10px;bottom:10px}.sc-answer-summary{flex-direction:column;gap:8px}}
`;

export default StudentClasses;
