// src/components/teacher/ClassManager.tsx
import React, { useEffect, useMemo, useState } from 'react';
import {
  FiPlus, FiUsers, FiCopy, FiTrash2, FiUserPlus, FiCheck, FiX,
  FiBookOpen, FiBarChart2, FiLink, FiCalendar, FiSearch, FiRefreshCw,
  FiFileText, FiTrendingUp, FiShield, FiGrid, FiAlertCircle
} from 'react-icons/fi';
import { classService, Class, ClassMember } from '../../services/classService';
import ClassExamManager from './ClassExamManager';
import ClassProgress from './ClassProgress';

interface ClassManagerProps {
  teacherId: number;
  teacherName: string;
  userRole?: string;
  limits?: {
    maxClasses: number;
    maxStudentsPerClass: number;
    classesCount: number;
  };
}

type TabKey = 'students' | 'exams' | 'stats';

const roleText = (role: string) => role === 'university' ? 'استاد / دانشجو' : role === 'teacher' ? 'معلم' : 'کاربر';
const fa = (v: any) => String(v ?? 0).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);

const ClassManager: React.FC<ClassManagerProps> = ({ teacherId, teacherName, userRole = 'teacher', limits }) => {
  const [classes, setClasses] = useState<Class[]>([]);
  const [selectedClass, setSelectedClass] = useState<Class | null>(null);
  const [members, setMembers] = useState<ClassMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>('students');
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [showAddStudent, setShowAddStudent] = useState(false);
  const [studentIdentifier, setStudentIdentifier] = useState('');
  const [creating, setCreating] = useState(false);
  const [newClass, setNewClass] = useState({ name: '', subject: '', grade_level: '', description: '' });

  const maxClasses = limits?.maxClasses ?? 1;
  const maxStudents = limits?.maxStudentsPerClass ?? 2;
  const canCreate = classes.length < maxClasses;

  const students = members.filter(m => m.role === 'student');
  const teachers = members.filter(m => m.role === 'teacher');

  const filteredClasses = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return classes;
    return classes.filter(cls => [cls.name, cls.subject, cls.grade_level, cls.class_code].some(v => String(v || '').toLowerCase().includes(q)));
  }, [classes, search]);

  const showMessage = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 3500);
  };

  useEffect(() => { loadClasses(); }, []);

  const loadClasses = async () => {
    setRefreshing(true);
    try {
      const result = await classService.getMyClasses();
      if (result.success && result.classes) {
        setClasses(result.classes);
        const current = selectedClass && result.classes.find(c => c.id === selectedClass.id) ? selectedClass : result.classes[0] || null;
        setSelectedClass(current);
        if (current) await loadMembers(current.id);
      } else {
        showMessage('error', result.message || 'خطا در دریافت کلاس‌ها');
      }
    } catch (_) {
      showMessage('error', 'خطا در ارتباط با سرور');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const loadMembers = async (classId: number) => {
    const result = await classService.getClassMembers(classId);
    if (result.success && result.members) setMembers(result.members);
  };

  const selectClass = async (cls: Class, tab: TabKey = 'students') => {
    setSelectedClass(cls);
    setActiveTab(tab);
    await loadMembers(cls.id);
  };

  const copyCode = async (code: string) => {
    await navigator.clipboard.writeText(code);
    showMessage('success', 'کد کلاس کپی شد');
  };

  const createClass = async () => {
    if (!canCreate) return showMessage('error', `سقف ${fa(maxClasses)} کلاس در پلن شما کامل شده است`);
    if (!newClass.name.trim()) return showMessage('error', 'نام کلاس الزامی است');
    setCreating(true);
    try {
      const result = await classService.createClass(newClass);
      if (result.success) {
        setShowCreate(false);
        setNewClass({ name: '', subject: '', grade_level: '', description: '' });
        showMessage('success', 'کلاس با موفقیت ایجاد شد');
        await loadClasses();
      } else showMessage('error', result.message || 'خطا در ایجاد کلاس');
    } finally { setCreating(false); }
  };

  const addStudent = async () => {
    if (!selectedClass) return;
    if (!studentIdentifier.trim()) return showMessage('error', 'ایمیل یا شماره موبایل دانش‌آموز را وارد کنید');
    if (students.length >= maxStudents) return showMessage('error', `ظرفیت کلاس کامل است (${fa(students.length)}/${fa(maxStudents)})`);
    const result = await classService.addStudentToClass(selectedClass.id, studentIdentifier.trim());
    if (result.success) {
      showMessage('success', 'دانش‌آموز با موفقیت اضافه شد');
      setStudentIdentifier('');
      setShowAddStudent(false);
      await loadMembers(selectedClass.id);
    } else showMessage('error', result.message || 'خطا در افزودن دانش‌آموز');
  };

  const removeMember = async (member: ClassMember) => {
    if (!selectedClass) return;
    if (!confirm(`آیا از حذف ${member.name || 'این کاربر'} از کلاس مطمئن هستید؟`)) return;
    const result = await classService.removeMember(selectedClass.id, member.user_id);
    if (result.success) {
      showMessage('success', 'عضو از کلاس حذف شد');
      await loadMembers(selectedClass.id);
    } else showMessage('error', result.message || 'خطا در حذف عضو');
  };

  const deleteClass = async () => {
    if (!selectedClass) return;
    if (!confirm(`کلاس «${selectedClass.name}» حذف شود؟`)) return;
    const result = await classService.deleteClass?.(selectedClass.id);
    if (result?.success) {
      showMessage('success', 'کلاس حذف شد');
      setSelectedClass(null);
      await loadClasses();
    } else showMessage('error', result?.message || 'خطا در حذف کلاس');
  };

  if (loading) {
    return <div className="cm-loading" dir="rtl"><div className="cm-spinner" /><p>در حال بارگذاری کلاس‌ها...</p><style>{styles}</style></div>;
  }

  return (
    <div className="class-manager-pro" dir="rtl">
      {message && <div className={`cm-toast ${message.type}`}>{message.type === 'success' ? <FiCheck /> : <FiX />}<span>{message.text}</span></div>}

      <section className="cm-hero">
        <div className="cm-hero-bg" />
        <div className="cm-hero-content">
          <div>
            <span className="cm-kicker"><FiShield /> پنل {roleText(userRole)}</span>
            <h1>مدیریت کلاس‌ها</h1>
            <p>{teacherName} عزیز، کلاس‌ها، دانش‌آموزان، آزمون‌ها و گزارش پیشرفت را یکجا مدیریت کنید.</p>
          </div>
          <button className="cm-create" onClick={() => setShowCreate(true)} disabled={!canCreate}><FiPlus /> {canCreate ? 'کلاس جدید' : 'سقف کلاس‌ها کامل است'}</button>
        </div>
      </section>

      <section className="cm-stats">
        {[
          { icon: <FiGrid />, label: 'کلاس‌ها', value: `${fa(classes.length)} / ${fa(maxClasses)}`, color: '#6a1be9' },
          { icon: <FiUsers />, label: 'دانش‌آموزان کلاس', value: fa(students.length), color: '#3b82f6' },
          { icon: <FiFileText />, label: 'تب فعال', value: activeTab === 'students' ? 'اعضا' : activeTab === 'exams' ? 'آزمون‌ها' : 'آمار', color: '#10b981' },
          { icon: <FiTrendingUp />, label: 'ظرفیت', value: `${fa(students.length)} / ${fa(maxStudents)}`, color: '#f59e0b' }
        ].map((item, i) => <div className="cm-stat" key={i} style={{ '--c': item.color } as React.CSSProperties}><div>{item.icon}</div><strong>{item.value}</strong><span>{item.label}</span></div>)}
      </section>

      <section className="cm-layout">
        <aside className="cm-sidebar">
          <div className="cm-side-head"><h3>کلاس‌های من</h3><button onClick={loadClasses}><FiRefreshCw className={refreshing ? 'spin' : ''} /></button></div>
          <div className="cm-search"><FiSearch /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="جستجوی کلاس یا کد..." /></div>
          <div className="cm-class-list">
            {filteredClasses.length === 0 ? <div className="cm-empty-mini"><FiBookOpen /><p>کلاسی پیدا نشد</p></div> : filteredClasses.map(cls => (
              <button key={cls.id} className={`cm-class-item ${selectedClass?.id === cls.id ? 'active' : ''}`} onClick={() => selectClass(cls)}>
                <div className="cm-class-icon"><FiBookOpen /></div>
                <div className="cm-class-info"><strong>{cls.name}</strong><span>{cls.subject || 'بدون درس'} · {cls.grade_level || 'بدون پایه'}</span><small><FiLink /> {cls.class_code}</small></div>
                <span className="cm-copy" onClick={(e) => { e.stopPropagation(); copyCode(cls.class_code); }}><FiCopy /></span>
              </button>
            ))}
          </div>
        </aside>

        <main className="cm-detail">
          {!selectedClass ? (
            <div className="cm-empty"><FiBookOpen /><h3>کلاسی انتخاب نشده</h3><p>از ستون سمت راست یک کلاس را انتخاب کنید یا کلاس جدید بسازید.</p></div>
          ) : (
            <>
              <div className="cm-detail-head">
                <div><h2>{selectedClass.name}</h2><p>{selectedClass.description || 'توضیحی برای این کلاس ثبت نشده است'}</p><div className="cm-tags"><span>{selectedClass.subject || 'درس نامشخص'}</span><span>{selectedClass.grade_level || 'پایه نامشخص'}</span><span><FiLink /> {selectedClass.class_code}</span></div></div>
                <div className="cm-head-actions"><button onClick={() => copyCode(selectedClass.class_code)}><FiCopy /> کپی کد</button><button className="danger" onClick={deleteClass}><FiTrash2 /> حذف</button></div>
              </div>

              <div className="cm-tabs">
                <button className={activeTab === 'students' ? 'active' : ''} onClick={() => setActiveTab('students')}><FiUsers /> اعضا ({fa(students.length)})</button>
                <button className={activeTab === 'exams' ? 'active' : ''} onClick={() => setActiveTab('exams')}><FiFileText /> آزمون‌ها</button>
                <button className={activeTab === 'stats' ? 'active' : ''} onClick={() => setActiveTab('stats')}><FiBarChart2 /> آمار</button>
              </div>

              {activeTab === 'students' && (
                <div className="cm-panel">
                  <div className="cm-panel-head"><h3>دانش‌آموزان و معلمان</h3><button onClick={() => setShowAddStudent(true)}><FiUserPlus /> افزودن دانش‌آموز</button></div>
                  {students.length === 0 ? <div className="cm-empty small"><FiUsers /><p>هنوز دانش‌آموزی در این کلاس عضو نشده است.</p></div> : <div className="cm-member-list">{students.map(m => <div className="cm-member" key={m.id}><div className="cm-avatar">{m.avatar || m.avatar_url ? <img src={m.avatar || m.avatar_url} alt={m.name} /> : (m.name?.charAt(0) || '؟')}</div><div><strong>{m.name}</strong><span>{m.email || m.phone || 'اطلاعات تماس ثبت نشده'}</span><small><FiCalendar /> {m.joined_at ? new Date(m.joined_at).toLocaleDateString('fa-IR') : '—'}</small></div><button onClick={() => removeMember(m)}><FiTrash2 /> حذف</button></div>)}</div>}
                  {teachers.length > 0 && <div className="cm-teachers"><h4>معلمان کلاس</h4>{teachers.map(t => <div className="cm-member teacher" key={t.id}><div className="cm-avatar purple">{t.avatar || t.avatar_url ? <img src={t.avatar || t.avatar_url} alt={t.name} /> : (t.name?.charAt(0) || '؟')}</div><div><strong>{t.name}</strong><span>{t.email || t.phone || 'معلم کلاس'}</span></div></div>)}</div>}
                </div>
              )}

              {activeTab === 'exams' && <div className="cm-embed"><ClassExamManager classId={selectedClass.id} className={selectedClass.name} teacherId={teacherId} teacherName={teacherName} /></div>}
              {activeTab === 'stats' && <div className="cm-embed"><ClassProgress classId={selectedClass.id} className={selectedClass.name} teacherId={teacherId} /></div>}
            </>
          )}
        </main>
      </section>

      {showCreate && <div className="cm-modal" onClick={() => setShowCreate(false)}><div className="cm-modal-card" onClick={e => e.stopPropagation()}><div className="cm-modal-head"><h3>ایجاد کلاس جدید</h3><button onClick={() => setShowCreate(false)}><FiX /></button></div><div className="cm-form"><label>نام کلاس<input value={newClass.name} onChange={e => setNewClass(v => ({ ...v, name: e.target.value }))} placeholder="مثلاً ریاضی دوازدهم" /></label><label>درس<input value={newClass.subject} onChange={e => setNewClass(v => ({ ...v, subject: e.target.value }))} placeholder="ریاضی، فیزیک، زبان..." /></label><label>پایه<input value={newClass.grade_level} onChange={e => setNewClass(v => ({ ...v, grade_level: e.target.value }))} placeholder="دهم، یازدهم، دوازدهم..." /></label><label className="full">توضیحات<textarea value={newClass.description} onChange={e => setNewClass(v => ({ ...v, description: e.target.value }))} rows={3} /></label></div><div className="cm-modal-actions"><button onClick={() => setShowCreate(false)}>انصراف</button><button className="primary" onClick={createClass} disabled={creating}>{creating ? 'در حال ایجاد...' : 'ایجاد کلاس'}</button></div></div></div>}
      {showAddStudent && <div className="cm-modal" onClick={() => setShowAddStudent(false)}><div className="cm-modal-card sm" onClick={e => e.stopPropagation()}><div className="cm-modal-head"><h3>افزودن دانش‌آموز</h3><button onClick={() => setShowAddStudent(false)}><FiX /></button></div><div className="cm-form"><label>ایمیل یا شماره موبایل<input value={studentIdentifier} onChange={e => setStudentIdentifier(e.target.value)} placeholder="example@email.com یا 09123456789" /></label><p className="cm-help"><FiAlertCircle /> دانش‌آموز باید قبلاً در آزمونیک ثبت‌نام کرده باشد.</p></div><div className="cm-modal-actions"><button onClick={() => setShowAddStudent(false)}>انصراف</button><button className="primary" onClick={addStudent}>افزودن</button></div></div></div>}

      <style>{styles}</style>
    </div>
  );
};

const styles = `
.class-manager-pro{max-width:1240px;margin:0 auto;padding:18px;direction:rtl;font-family:'Vazirmatn','IRANSans',sans-serif;color:#0f172a}.cm-hero{position:relative;overflow:hidden;background:linear-gradient(135deg,#1e3a8a,#6a1be9);border-radius:30px;color:#fff;padding:28px;margin-bottom:16px;box-shadow:0 18px 45px rgba(30,58,138,.22)}.cm-hero-bg{position:absolute;inset:0;opacity:.13;background:radial-gradient(circle at 15% 80%,#fff 0,transparent 35%),radial-gradient(circle at 85% 20%,#fff 0,transparent 32%)}.cm-hero-content{position:relative;z-index:1;display:flex;align-items:center;justify-content:space-between;gap:20px}.cm-kicker{display:inline-flex;align-items:center;gap:8px;background:rgba(255,255,255,.15);border:1px solid rgba(255,255,255,.2);padding:6px 12px;border-radius:999px;font-size:.78rem}.cm-hero h1{margin:12px 0 8px;font-size:1.8rem;font-weight:900}.cm-hero p{margin:0;opacity:.86;line-height:1.8}.cm-create{border:0;background:#fff;color:#1e3a8a;border-radius:16px;padding:12px 18px;display:flex;align-items:center;gap:8px;font-family:inherit;font-weight:900;cursor:pointer;box-shadow:0 12px 28px rgba(0,0,0,.16)}.cm-create:disabled{opacity:.65;cursor:not-allowed}.cm-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-bottom:16px}.cm-stat{background:#fff;border:1px solid #e2e8f0;border-radius:22px;padding:16px;box-shadow:0 10px 28px rgba(15,23,42,.06);display:flex;flex-direction:column;gap:6px}.cm-stat div{width:44px;height:44px;border-radius:15px;background:color-mix(in srgb,var(--c) 13%,white);color:var(--c);display:flex;align-items:center;justify-content:center}.cm-stat strong{font-size:1.15rem}.cm-stat span{color:#64748b;font-size:.75rem}.cm-layout{display:grid;grid-template-columns:330px 1fr;gap:16px}.cm-sidebar,.cm-detail{background:#fff;border:1px solid #e2e8f0;border-radius:26px;box-shadow:0 12px 32px rgba(15,23,42,.06);overflow:hidden}.cm-side-head{display:flex;justify-content:space-between;align-items:center;padding:16px;background:linear-gradient(135deg,#f8fafc,#eef2ff);border-bottom:1px solid #e2e8f0}.cm-side-head h3{margin:0}.cm-side-head button{border:0;background:#fff;color:#1e3a8a;width:36px;height:36px;border-radius:12px;display:flex;align-items:center;justify-content:center;cursor:pointer}.spin{animation:spin .8s linear infinite}.cm-search{margin:12px;display:flex;align-items:center;gap:8px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:16px;padding:10px 12px;color:#64748b}.cm-search input{border:0;outline:0;background:transparent;width:100%;font-family:inherit}.cm-class-list{padding:0 10px 12px;max-height:650px;overflow:auto}.cm-class-item{width:100%;border:1px solid #eef2ff;background:#fff;border-radius:18px;padding:12px;margin:8px 0;display:flex;align-items:center;gap:10px;text-align:right;cursor:pointer;font-family:inherit}.cm-class-item.active{background:linear-gradient(135deg,#eef2ff,#f5f3ff);border-color:#c7d2fe}.cm-class-icon,.cm-avatar{width:42px;height:42px;border-radius:14px;background:#eef2ff;color:#1e3a8a;display:flex;align-items:center;justify-content:center;flex-shrink:0;font-weight:900;overflow:hidden}.cm-avatar img{width:100%;height:100%;object-fit:cover}.cm-avatar.purple{background:#ede9fe;color:#6d28d9}.cm-class-info{flex:1;min-width:0}.cm-class-info strong{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.cm-class-info span,.cm-class-info small{display:flex;align-items:center;gap:5px;color:#64748b;font-size:.72rem;margin-top:3px}.cm-copy{width:34px;height:34px;border-radius:12px;background:#f8fafc;display:flex;align-items:center;justify-content:center;color:#64748b}.cm-detail{padding:18px}.cm-detail-head{background:linear-gradient(135deg,#f8fafc,#eef2ff);border:1px solid #e2e8f0;border-radius:22px;padding:18px;display:flex;justify-content:space-between;gap:18px;align-items:flex-start;margin-bottom:14px}.cm-detail-head h2{margin:0 0 6px}.cm-detail-head p{margin:0;color:#64748b;line-height:1.8}.cm-tags{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.cm-tags span{background:#fff;border:1px solid #e2e8f0;border-radius:999px;padding:5px 10px;font-size:.72rem;color:#475569;display:flex;align-items:center;gap:5px}.cm-head-actions{display:flex;gap:8px;flex-wrap:wrap}.cm-head-actions button,.cm-panel-head button{border:0;border-radius:14px;padding:10px 12px;background:#1e3a8a;color:#fff;font-family:inherit;font-weight:800;display:flex;align-items:center;gap:7px;cursor:pointer}.cm-head-actions .danger{background:#fff1f2;color:#e11d48}.cm-tabs{display:flex;gap:8px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:18px;padding:7px;margin-bottom:14px}.cm-tabs button{flex:1;border:0;background:transparent;border-radius:14px;padding:11px;font-family:inherit;font-weight:900;color:#64748b;display:flex;align-items:center;justify-content:center;gap:7px;cursor:pointer}.cm-tabs button.active{background:linear-gradient(135deg,#1e3a8a,#6a1be9);color:#fff}.cm-panel{border:1px solid #e2e8f0;border-radius:22px;padding:16px}.cm-panel-head{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:14px}.cm-panel-head h3{margin:0}.cm-member-list,.cm-teachers{display:flex;flex-direction:column;gap:10px}.cm-member{display:flex;align-items:center;gap:12px;background:#f8fafc;border:1px solid #eef2ff;border-radius:18px;padding:12px}.cm-member>div:nth-child(2){flex:1;min-width:0}.cm-member strong{display:block}.cm-member span,.cm-member small{display:flex;align-items:center;gap:5px;color:#64748b;font-size:.74rem;margin-top:3px}.cm-member button{border:0;background:#fff1f2;color:#e11d48;border-radius:12px;padding:8px 11px;font-family:inherit;font-weight:800;display:flex;align-items:center;gap:6px;cursor:pointer}.cm-teachers{margin-top:18px}.cm-teachers h4{margin:0 0 6px}.cm-embed{min-width:0}.cm-empty,.cm-empty-mini{text-align:center;color:#94a3b8;padding:50px 16px}.cm-empty svg,.cm-empty-mini svg{font-size:3rem;margin-bottom:10px}.cm-empty.small{padding:34px 16px}.cm-modal{position:fixed;inset:0;background:rgba(15,23,42,.55);backdrop-filter:blur(6px);z-index:1000;display:flex;align-items:center;justify-content:center;padding:16px}.cm-modal-card{background:#fff;border-radius:26px;width:min(560px,100%);box-shadow:0 24px 70px rgba(15,23,42,.24);overflow:hidden}.cm-modal-card.sm{width:min(430px,100%)}.cm-modal-head{display:flex;justify-content:space-between;align-items:center;padding:16px 20px;border-bottom:1px solid #e2e8f0}.cm-modal-head h3{margin:0}.cm-modal-head button{border:0;background:#f8fafc;border-radius:12px;width:36px;height:36px}.cm-form{padding:18px;display:grid;grid-template-columns:1fr 1fr;gap:14px}.cm-form label{display:flex;flex-direction:column;gap:7px;font-weight:800;color:#334155;font-size:.85rem}.cm-form input,.cm-form textarea{border:1px solid #e2e8f0;border-radius:14px;padding:11px 12px;font-family:inherit;background:#f8fafc}.cm-form .full{grid-column:1/-1}.cm-help{grid-column:1/-1;color:#92400e;background:#fffbeb;border:1px solid #fde68a;border-radius:14px;padding:10px;margin:0;font-size:.78rem;display:flex;gap:8px;align-items:center}.cm-modal-actions{display:flex;gap:10px;padding:16px 18px;border-top:1px solid #e2e8f0}.cm-modal-actions button{flex:1;border:0;border-radius:14px;padding:11px;font-family:inherit;font-weight:900;cursor:pointer}.cm-modal-actions .primary{background:linear-gradient(135deg,#1e3a8a,#6a1be9);color:#fff}.cm-toast{position:fixed;bottom:18px;right:18px;z-index:1100;background:#fff;border-radius:16px;padding:12px 18px;box-shadow:0 14px 35px rgba(15,23,42,.14);display:flex;align-items:center;gap:10px;border-right:5px solid;font-weight:800}.cm-toast.success{border-color:#10b981;color:#166534}.cm-toast.error{border-color:#ef4444;color:#991b1b}.cm-loading{text-align:center;padding:70px 20px;direction:rtl}.cm-spinner{width:44px;height:44px;border:4px solid #e2e8f0;border-top-color:#6a1be9;border-radius:50%;animation:spin .8s linear infinite;margin:0 auto 14px}@keyframes spin{to{transform:rotate(360deg)}}
@media(max-width:1040px){.cm-layout{grid-template-columns:1fr}.cm-class-list{max-height:360px}.cm-stats{grid-template-columns:repeat(2,1fr)}}@media(max-width:640px){.class-manager-pro{padding:10px}.cm-hero{padding:20px;border-radius:22px}.cm-hero-content,.cm-detail-head,.cm-panel-head{flex-direction:column;align-items:stretch}.cm-hero h1{font-size:1.35rem}.cm-create,.cm-head-actions button,.cm-panel-head button{width:100%;justify-content:center}.cm-stats{grid-template-columns:1fr}.cm-detail{padding:12px;border-radius:20px}.cm-tabs{display:grid;grid-template-columns:1fr}.cm-member{align-items:flex-start}.cm-member button{align-self:center}.cm-form{grid-template-columns:1fr}.cm-modal-actions{flex-direction:column}.cm-toast{left:10px;right:10px;bottom:10px}.cm-sidebar{border-radius:20px}.cm-detail-head{border-radius:18px}}
`;

export default ClassManager;
