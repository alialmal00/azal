// frontend/components/SupportTicket.tsx
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FiAlertCircle, FiCheckCircle, FiClock, FiCornerUpLeft, FiFileText, FiFlag,
  FiFolder, FiHelpCircle, FiLifeBuoy, FiMessageSquare, FiPhone, FiPlus,
  FiRefreshCw, FiSearch, FiSend, FiShield, FiUser, FiX
} from 'react-icons/fi';
import { ticketService, Ticket, TicketStats, Category } from '../services/ticketService';

interface SupportTicketProps { user: any }

type Notice = { type: 'success' | 'error'; text: string } | null;

const statusMap = {
  pending: { label: 'در انتظار پاسخ', color: '#f59e0b', bg: '#fffbeb' },
  answered: { label: 'پاسخ داده‌شده', color: '#16a34a', bg: '#f0fdf4' },
  closed: { label: 'بسته‌شده', color: '#64748b', bg: '#f1f5f9' },
};
const priorityMap = {
  low: { label: 'کم', color: '#16a34a', bg: '#f0fdf4' },
  medium: { label: 'متوسط', color: '#d97706', bg: '#fffbeb' },
  high: { label: 'بالا', color: '#ea580c', bg: '#fff7ed' },
  urgent: { label: 'فوری', color: '#dc2626', bg: '#fef2f2' },
};
const categoryFallback: Record<string, string> = {
  general: 'عمومی', technical: 'فنی', financial: 'مالی', educational: 'آموزشی', account: 'حساب کاربری'
};

const SupportTicket: React.FC<SupportTicketProps> = ({ user }) => {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [stats, setStats] = useState<TicketStats | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [showNewTicketForm, setShowNewTicketForm] = useState(false);
  const [activeFilter, setActiveFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [replyText, setReplyText] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const replyInputRef = useRef<HTMLTextAreaElement>(null);

  const [formData, setFormData] = useState({
    full_name: user?.name || '', phone: '', subject: '', message: '', category: 'general', priority: 'medium'
  });

  useEffect(() => { fetchData(); }, [activeFilter]);
  useEffect(() => { if (selectedTicket) replyInputRef.current?.focus(); }, [selectedTicket?.id]);

  const showNotice = (type: 'success' | 'error', text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => setNotice(null), 4500);
  };

  const fetchData = async () => {
    setRefreshing(true);
    try {
      const [ticketsRes, categoriesRes] = await Promise.all([
        ticketService.getMyTickets({ status: activeFilter === 'all' ? undefined : activeFilter }),
        ticketService.getCategories()
      ]);
      if (ticketsRes.success) {
        setTickets(ticketsRes.tickets || []);
        setStats(ticketsRes.stats || null);
        if (!selectedTicket && ticketsRes.tickets?.[0]) fetchTicketDetail(ticketsRes.tickets[0].id);
      } else showNotice('error', ticketsRes.message || 'خطا در دریافت تیکت‌ها');
      if (categoriesRes.success) setCategories(categoriesRes.categories || []);
    } catch (_) {
      showNotice('error', 'خطا در ارتباط با سرور');
    } finally {
      setRefreshing(false);
      setLoading(false);
    }
  };

  const fetchTicketDetail = async (ticketId: number) => {
    const result = await ticketService.getTicketById(ticketId);
    if (result.success && result.ticket) setSelectedTicket(result.ticket);
    else showNotice('error', result.message || 'خطا در دریافت جزئیات تیکت');
  };

  const handleSubmitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.subject.trim() || !formData.message.trim()) return showNotice('error', 'موضوع و متن پیام الزامی است');
    setSubmitting(true);
    try {
      const result = await ticketService.submitTicket({ ...formData, subject: formData.subject.trim(), message: formData.message.trim() });
      if (result.success) {
        showNotice('success', 'تیکت شما با موفقیت ثبت شد');
        setFormData(prev => ({ ...prev, subject: '', message: '', category: 'general', priority: 'medium' }));
        setShowNewTicketForm(false);
        await fetchData();
      } else showNotice('error', result.message || 'خطا در ثبت تیکت');
    } catch (_) { showNotice('error', 'خطا در ارتباط با سرور'); }
    finally { setSubmitting(false); }
  };

  const handleReply = async () => {
    if (!selectedTicket || !replyText.trim()) return showNotice('error', 'متن پاسخ را وارد کنید');
    setSubmitting(true);
    try {
      const result = await ticketService.addReply(selectedTicket.id, replyText.trim());
      if (result.success) {
        showNotice('success', 'پاسخ شما ثبت شد');
        setReplyText('');
        await fetchData();
        await fetchTicketDetail(selectedTicket.id);
      } else showNotice('error', result.message || 'خطا در ثبت پاسخ');
    } catch (_) { showNotice('error', 'خطا در ارتباط با سرور'); }
    finally { setSubmitting(false); }
  };

  const closeTicket = async () => {
    if (!selectedTicket || !confirm('تیکت بسته شود؟')) return;
    const result = await ticketService.closeTicket(selectedTicket.id);
    if (result.success) { showNotice('success', 'تیکت بسته شد'); await fetchData(); await fetchTicketDetail(selectedTicket.id); }
    else showNotice('error', result.message || 'خطا در بستن تیکت');
  };

  const reopenTicket = async () => {
    if (!selectedTicket) return;
    const result = await ticketService.reopenTicket(selectedTicket.id);
    if (result.success) { showNotice('success', 'تیکت دوباره باز شد'); await fetchData(); await fetchTicketDetail(selectedTicket.id); }
    else showNotice('error', result.message || 'خطا در باز کردن تیکت');
  };

  const filteredTickets = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return tickets;
    return tickets.filter(t => [t.subject, t.message, t.category].some(v => String(v || '').toLowerCase().includes(q)));
  }, [tickets, searchTerm]);

  const categoryName = (name: string) => categories.find(c => c.name === name)?.name_fa || categoryFallback[name] || name;
  const dateFa = (v: string) => new Date(v).toLocaleString('fa-IR');
  const timeAgo = (v: string) => {
    const min = Math.floor((Date.now() - new Date(v).getTime()) / 60000);
    if (min < 1) return 'لحظاتی پیش'; if (min < 60) return `${min.toLocaleString('fa-IR')} دقیقه پیش`;
    const h = Math.floor(min / 60); if (h < 24) return `${h.toLocaleString('fa-IR')} ساعت پیش`;
    return `${Math.floor(h / 24).toLocaleString('fa-IR')} روز پیش`;
  };

  if (loading) return <div className="support-loading" dir="rtl"><FiRefreshCw className="spin" /><p>در حال بارگذاری پشتیبانی...</p><style>{styles}</style></div>;

  return (
    <div className="support-pro" dir="rtl">
      {notice && <div className={`support-toast ${notice.type}`}>{notice.type === 'success' ? <FiCheckCircle /> : <FiAlertCircle />}<span>{notice.text}</span><button onClick={() => setNotice(null)}><FiX /></button></div>}

      <section className="support-hero">
        <div className="support-hero-bg" />
        <div className="support-hero-main">
          <span className="support-kicker"><FiLifeBuoy /> مرکز پشتیبانی</span>
          <h1>درخواستت را ثبت کن، پاسخ را همین‌جا پیگیری کن</h1>
          <p>برای مشکلات حساب، آزمون، کلاس، اشتراک و پرداخت، تیکت ثبت کن و مکالمه را در یک فضای منظم دنبال کن.</p>
        </div>
        <div className="support-hero-actions">
          <button onClick={() => setShowNewTicketForm(true)}><FiPlus /> تیکت جدید</button>
          <button className="ghost" onClick={fetchData} disabled={refreshing}><FiRefreshCw className={refreshing ? 'spin' : ''} /> بروزرسانی</button>
        </div>
      </section>

      <section className="support-stats">
        <StatCard label="کل تیکت‌ها" value={stats?.total || 0} icon={<FiFileText />} color="#1e3a8a" onClick={() => setActiveFilter('all')} active={activeFilter === 'all'} />
        <StatCard label="در انتظار پاسخ" value={stats?.pending || 0} icon={<FiClock />} color="#f59e0b" onClick={() => setActiveFilter('pending')} active={activeFilter === 'pending'} />
        <StatCard label="پاسخ داده‌شده" value={stats?.answered || 0} icon={<FiCheckCircle />} color="#10b981" onClick={() => setActiveFilter('answered')} active={activeFilter === 'answered'} />
        <StatCard label="بسته‌شده" value={stats?.closed || 0} icon={<FiShield />} color="#64748b" onClick={() => setActiveFilter('closed')} active={activeFilter === 'closed'} />
      </section>

      <section className="support-tools">
        <div className="support-search"><FiSearch /><input value={searchTerm} onChange={e => setSearchTerm(e.target.value)} placeholder="جستجو در موضوع یا متن تیکت‌ها..." /></div>
        <div className="support-filter-pills">
          {['all','pending','answered','closed'].map(f => <button key={f} className={activeFilter === f ? 'active' : ''} onClick={() => setActiveFilter(f)}>{f === 'all' ? 'همه' : statusMap[f as keyof typeof statusMap].label}</button>)}
        </div>
      </section>

      <section className="support-layout">
        <aside className="ticket-list-panel">
          <div className="panel-head"><h2>تیکت‌های من</h2><span>{filteredTickets.length.toLocaleString('fa-IR')}</span></div>
          <div className="ticket-list-scroll">
            {filteredTickets.length === 0 ? <EmptyTickets onNew={() => setShowNewTicketForm(true)} /> : filteredTickets.map(ticket => {
              const st = statusMap[ticket.status]; const pr = priorityMap[ticket.priority];
              return <button key={ticket.id} className={`ticket-row ${selectedTicket?.id === ticket.id ? 'active' : ''}`} onClick={() => fetchTicketDetail(ticket.id)}>
                <div className="ticket-row-top"><strong>{ticket.subject}</strong><span style={{ color: st.color, background: st.bg }}>{st.label}</span></div>
                <p>{ticket.message.slice(0, 95)}{ticket.message.length > 95 ? '...' : ''}</p>
                <div className="ticket-row-meta"><small><FiFolder /> {categoryName(ticket.category)}</small><small style={{ color: pr.color }}><FiFlag /> {pr.label}</small><small><FiClock /> {timeAgo(ticket.created_at)}</small></div>
              </button>;
            })}
          </div>
        </aside>

        <main className="ticket-conversation">
          {selectedTicket ? (
            <>
              <header className="conversation-head">
                <div>
                  <span className="ticket-id">تیکت #{selectedTicket.id}</span>
                  <h2>{selectedTicket.subject}</h2>
                  <div className="conversation-tags"><Badge map={statusMap} value={selectedTicket.status} /><Badge map={priorityMap} value={selectedTicket.priority} /><span><FiFolder /> {categoryName(selectedTicket.category)}</span></div>
                </div>
                <button className="close-mobile" onClick={() => setSelectedTicket(null)}><FiX /></button>
              </header>

              <div className="conversation-body">
                <MessageBubble admin={false} name={selectedTicket.full_name || user?.name || 'کاربر'} avatar={selectedTicket.user_avatar || user?.avatar} date={selectedTicket.created_at} message={selectedTicket.message} />
                {selectedTicket.replies?.map(reply => (
                  <MessageBubble
                    key={reply.id}
                    admin={reply.is_admin}
                    name={reply.display_name || reply.user_name || (reply.is_admin ? 'پشتیبانی' : 'کاربر')}
                    avatar={reply.user_avatar || reply.avatar || (!reply.is_admin ? (selectedTicket.user_avatar || user?.avatar) : undefined)}
                    date={reply.created_at}
                    message={reply.message}
                  />
                ))}
              </div>

              {selectedTicket.status === 'closed' ? (
                <div className="closed-box"><FiCheckCircle /><span>این تیکت بسته شده است.</span><button onClick={reopenTicket}><FiCornerUpLeft /> باز کردن دوباره</button></div>
              ) : (
                <div className="reply-box">
                  <textarea ref={replyInputRef} value={replyText} onChange={e => setReplyText(e.target.value)} placeholder="پاسخ یا توضیح تکمیلی خود را بنویسید..." />
                  <div className="reply-actions"><button className="send" disabled={submitting || !replyText.trim()} onClick={handleReply}>{submitting ? 'در حال ارسال...' : <><FiSend /> ارسال پاسخ</>}</button><button className="close" onClick={closeTicket}><FiX /> بستن تیکت</button></div>
                </div>
              )}
            </>
          ) : <div className="no-ticket"><FiMessageSquare /><h3>یک تیکت را انتخاب کنید</h3><p>جزئیات و مکالمه تیکت در این بخش نمایش داده می‌شود.</p><button onClick={() => setShowNewTicketForm(true)}><FiPlus /> تیکت جدید</button></div>}
        </main>
      </section>

      {showNewTicketForm && (
        <div className="support-modal" onClick={() => setShowNewTicketForm(false)}>
          <form className="new-ticket-card" onSubmit={handleSubmitTicket} onClick={e => e.stopPropagation()}>
            <button type="button" className="modal-close" onClick={() => setShowNewTicketForm(false)}><FiX /></button>
            <div className="modal-title"><div><FiHelpCircle /></div><h2>ثبت تیکت جدید</h2><p>موضوع را دقیق بنویس تا تیم پشتیبانی سریع‌تر بررسی کند.</p></div>
            <div className="form-grid"><Field icon={<FiUser />} label="نام کامل"><input name="full_name" value={formData.full_name} onChange={e => setFormData(p => ({ ...p, full_name: e.target.value }))} /></Field><Field icon={<FiPhone />} label="تلفن اختیاری"><input name="phone" value={formData.phone} onChange={e => setFormData(p => ({ ...p, phone: e.target.value }))} /></Field></div>
            <div className="form-grid"><Field icon={<FiFolder />} label="دسته‌بندی"><select value={formData.category} onChange={e => setFormData(p => ({ ...p, category: e.target.value }))}>{categories.map(c => <option key={c.id} value={c.name}>{c.name_fa}</option>)}</select></Field><Field icon={<FiFlag />} label="اولویت"><select value={formData.priority} onChange={e => setFormData(p => ({ ...p, priority: e.target.value }))}><option value="low">کم</option><option value="medium">متوسط</option><option value="high">بالا</option><option value="urgent">فوری</option></select></Field></div>
            <Field icon={<FiMessageSquare />} label="موضوع"><input required value={formData.subject} onChange={e => setFormData(p => ({ ...p, subject: e.target.value }))} placeholder="مثلاً مشکل در ساخت آزمون" /></Field>
            <Field icon={<FiFileText />} label="متن پیام"><textarea required rows={6} value={formData.message} onChange={e => setFormData(p => ({ ...p, message: e.target.value }))} placeholder="شرح کامل درخواست یا مشکل..." /></Field>
            <div className="modal-actions"><button type="button" className="cancel" onClick={() => setShowNewTicketForm(false)}>انصراف</button><button type="submit" className="submit" disabled={submitting}>{submitting ? 'در حال ارسال...' : <><FiSend /> ارسال تیکت</>}</button></div>
          </form>
        </div>
      )}

      <style>{styles}</style>
    </div>
  );
};

const StatCard: React.FC<{ label: string; value: number; icon: React.ReactNode; color: string; active: boolean; onClick: () => void }> = ({ label, value, icon, color, active, onClick }) => <button className={`support-stat ${active ? 'active' : ''}`} onClick={onClick} style={{ ['--c' as any]: color }}><div>{icon}</div><strong>{value.toLocaleString('fa-IR')}</strong><span>{label}</span></button>;
const Badge: React.FC<{ map: any; value: string }> = ({ map, value }) => { const b = map[value] || { label: value, color: '#64748b', bg: '#f1f5f9' }; return <span style={{ color: b.color, background: b.bg }}>{b.label}</span>; };
const MessageBubble: React.FC<{ admin: boolean; name: string; avatar?: string; date: string; message: string }> = ({ admin, name, avatar, date, message }) => (
  <div className={`msg ${admin ? 'admin' : 'user'}`}>
    <div className={`avatar ${avatar ? 'image' : ''} ${admin && !avatar ? 'support' : ''}`}>
      {avatar ? <img src={avatar} alt={name || (admin ? 'پشتیبانی' : 'کاربر')} /> : admin ? <FiLifeBuoy /> : (name?.charAt(0) || 'ک')}
    </div>
    <div className="msg-card"><div><strong>{name}</strong><small>{new Date(date).toLocaleString('fa-IR')}</small></div><p>{message}</p></div>
  </div>
);
const Field: React.FC<{ icon: React.ReactNode; label: string; children: React.ReactNode }> = ({ icon, label, children }) => <label className="field"><span>{icon}{label}</span>{children}</label>;
const EmptyTickets: React.FC<{ onNew: () => void }> = ({ onNew }) => <div className="empty-tickets"><FiMessageSquare /><h3>تیکتی یافت نشد</h3><p>اگر سوال یا مشکلی داری، یک تیکت جدید ثبت کن.</p><button onClick={onNew}><FiPlus /> ثبت تیکت</button></div>;

const styles = `
@keyframes spin{to{transform:rotate(360deg)}}@keyframes fade{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}.spin{animation:spin .8s linear infinite}.support-loading{min-height:420px;display:flex;align-items:center;justify-content:center;flex-direction:column;color:#64748b}.support-pro{max-width:1240px;margin:0 auto;padding:20px;direction:rtl;font-family:'Vazirmatn','IRANSans',sans-serif;color:#0f172a;animation:fade .35s ease}.support-toast{position:fixed;bottom:18px;right:18px;z-index:1200;background:#fff;border-radius:18px;padding:13px 16px;box-shadow:0 18px 45px rgba(15,23,42,.16);display:flex;align-items:center;gap:10px;border-right:5px solid}.support-toast.success{border-color:#10b981;color:#166534}.support-toast.error{border-color:#ef4444;color:#991b1b}.support-toast button{border:0;background:transparent;display:flex}.support-hero{position:relative;overflow:hidden;background:linear-gradient(135deg,#1e3a8a,#6a1be9);color:#fff;border-radius:34px;padding:30px;margin-bottom:16px;display:flex;align-items:flex-end;justify-content:space-between;gap:20px;box-shadow:0 24px 58px rgba(30,58,138,.24)}.support-hero-bg{position:absolute;inset:0;opacity:.15;background:radial-gradient(circle at 15% 80%,#fff 0,transparent 34%),radial-gradient(circle at 86% 18%,#fff 0,transparent 32%)}.support-hero-main,.support-hero-actions{position:relative;z-index:1}.support-kicker{display:inline-flex;align-items:center;gap:8px;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.22);border-radius:999px;padding:7px 12px;font-size:.8rem;font-weight:900}.support-hero h1{margin:14px 0 8px;font-size:1.9rem;line-height:1.45}.support-hero p{margin:0;opacity:.86;line-height:1.9;max-width:650px}.support-hero-actions{display:flex;gap:10px;flex-wrap:wrap}.support-hero-actions button,.empty-tickets button,.no-ticket button{border:0;background:#fff;color:#1e3a8a;border-radius:16px;padding:12px 18px;font-family:inherit;font-weight:950;display:flex;align-items:center;gap:8px;cursor:pointer}.support-hero-actions .ghost{background:rgba(255,255,255,.14);color:#fff;border:1px solid rgba(255,255,255,.24)}.support-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-bottom:16px}.support-stat{background:#fff;border:1px solid #e2e8f0;border-radius:24px;padding:16px;text-align:right;cursor:pointer;box-shadow:0 10px 28px rgba(15,23,42,.06);font-family:inherit}.support-stat.active{border-color:var(--c);box-shadow:0 0 0 3px color-mix(in srgb,var(--c) 12%,transparent)}.support-stat div{width:42px;height:42px;border-radius:15px;background:color-mix(in srgb,var(--c) 13%,white);color:var(--c);display:flex;align-items:center;justify-content:center}.support-stat strong{display:block;margin-top:10px;font-size:1.45rem}.support-stat span{display:block;color:#64748b;font-size:.78rem}.support-tools{display:flex;gap:12px;margin-bottom:16px;align-items:center}.support-search{flex:1;display:flex;align-items:center;gap:8px;background:#fff;border:1px solid #e2e8f0;border-radius:18px;padding:0 14px}.support-search input{border:0;outline:0;background:transparent;padding:14px 4px;width:100%;font-family:inherit}.support-filter-pills{display:flex;gap:8px;flex-wrap:wrap}.support-filter-pills button{border:0;background:#f1f5f9;color:#475569;border-radius:999px;padding:9px 13px;font-family:inherit;font-weight:900;cursor:pointer}.support-filter-pills .active{background:#1e3a8a;color:#fff}.support-layout{display:grid;grid-template-columns:390px minmax(0,1fr);gap:16px}.ticket-list-panel,.ticket-conversation{background:#fff;border:1px solid #e2e8f0;border-radius:28px;box-shadow:0 12px 32px rgba(15,23,42,.06);overflow:hidden}.panel-head{padding:16px 18px;border-bottom:1px solid #e2e8f0;display:flex;align-items:center;justify-content:space-between}.panel-head h2{margin:0;font-size:1rem}.panel-head span{background:#f1f5f9;color:#64748b;border-radius:999px;padding:4px 10px;font-size:.75rem;font-weight:900}.ticket-list-scroll{max-height:690px;overflow:auto}.ticket-row{width:100%;border:0;background:#fff;text-align:right;padding:16px 18px;border-bottom:1px solid #f1f5f9;font-family:inherit;cursor:pointer}.ticket-row:hover{background:#f8fafc}.ticket-row.active{background:#eef2ff;border-right:4px solid #1e3a8a}.ticket-row-top{display:flex;align-items:flex-start;justify-content:space-between;gap:8px}.ticket-row-top strong{font-size:.9rem}.ticket-row-top span,.conversation-tags span{border-radius:999px;padding:4px 9px;font-size:.68rem;font-weight:900;white-space:nowrap}.ticket-row p{margin:8px 0;color:#64748b;line-height:1.7;font-size:.78rem}.ticket-row-meta{display:flex;gap:10px;flex-wrap:wrap;color:#94a3b8}.ticket-row-meta small{display:flex;align-items:center;gap:4px}.empty-tickets,.no-ticket{text-align:center;color:#94a3b8;padding:60px 20px}.empty-tickets svg,.no-ticket svg{font-size:3.5rem}.empty-tickets h3,.no-ticket h3{color:#334155}.empty-tickets button,.no-ticket button{margin:14px auto 0;background:linear-gradient(135deg,#1e3a8a,#6a1be9);color:#fff}.ticket-conversation{min-height:690px;display:flex;flex-direction:column}.conversation-head{padding:20px;border-bottom:1px solid #e2e8f0;display:flex;justify-content:space-between;gap:14px}.ticket-id{color:#64748b;font-size:.75rem;font-weight:900}.conversation-head h2{margin:6px 0 12px}.conversation-tags{display:flex;gap:8px;flex-wrap:wrap}.close-mobile{display:none}.conversation-body{flex:1;padding:20px;overflow:auto;background:linear-gradient(180deg,#fff,#f8fafc)}.msg{display:flex;gap:10px;margin-bottom:16px;align-items:flex-start}.msg.admin{flex-direction:row-reverse}.avatar{width:42px;height:42px;border-radius:16px;background:linear-gradient(135deg,#1e3a8a,#6a1be9);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:950;flex:0 0 auto;overflow:hidden}.avatar.image{background:#e2e8f0}.avatar.image img{width:100%;height:100%;object-fit:cover;display:block}.avatar.support,.msg.admin .avatar{background:linear-gradient(135deg,#10b981,#0891b2)}.avatar.support svg{font-size:1.18rem}.msg-card{max-width:78%;background:#fff;border:1px solid #e2e8f0;border-radius:20px;padding:13px 15px;box-shadow:0 8px 20px rgba(15,23,42,.04)}.msg.admin .msg-card{background:#eff6ff;border-color:#bfdbfe}.msg-card div{display:flex;gap:10px;justify-content:space-between;align-items:center}.msg-card small{color:#94a3b8;font-size:.7rem}.msg-card p{margin:8px 0 0;white-space:pre-wrap;line-height:1.9;color:#334155}.reply-box{border-top:1px solid #e2e8f0;padding:16px;background:#fff}.reply-box textarea{width:100%;min-height:105px;border:1px solid #e2e8f0;border-radius:18px;padding:14px;font-family:inherit;resize:vertical;outline:0}.reply-box textarea:focus{border-color:#1e3a8a;box-shadow:0 0 0 3px rgba(30,58,138,.1)}.reply-actions{display:flex;gap:10px;margin-top:10px}.reply-actions button,.closed-box button,.modal-actions button{border:0;border-radius:16px;padding:12px 16px;font-family:inherit;font-weight:950;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px}.reply-actions .send,.modal-actions .submit{flex:2;background:linear-gradient(135deg,#1e3a8a,#6a1be9);color:#fff}.reply-actions .close{flex:1;background:#fff1f2;color:#e11d48}.closed-box{margin:16px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:20px;padding:16px;display:flex;align-items:center;justify-content:center;gap:10px;color:#64748b}.closed-box button{background:#1e3a8a;color:#fff}.support-modal{position:fixed;inset:0;background:rgba(15,23,42,.58);z-index:1100;display:flex;align-items:center;justify-content:center;padding:16px;backdrop-filter:blur(7px)}.new-ticket-card{position:relative;width:min(720px,100%);max-height:90vh;overflow:auto;background:#fff;border-radius:30px;padding:24px;box-shadow:0 24px 70px rgba(0,0,0,.22)}.modal-close{position:absolute;left:16px;top:16px;border:0;background:#f1f5f9;border-radius:12px;width:36px;height:36px;display:flex;align-items:center;justify-content:center}.modal-title{text-align:center;margin-bottom:18px}.modal-title div{width:58px;height:58px;border-radius:20px;background:linear-gradient(135deg,#1e3a8a,#6a1be9);color:#fff;display:flex;align-items:center;justify-content:center;margin:0 auto 10px;font-size:1.6rem}.modal-title h2{margin:0}.modal-title p{margin:5px 0 0;color:#64748b}.form-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}.field{display:flex;flex-direction:column;gap:7px;margin-bottom:12px}.field span{display:flex;align-items:center;gap:7px;font-weight:900;color:#334155;font-size:.82rem}.field input,.field select,.field textarea{border:1px solid #e2e8f0;border-radius:16px;padding:12px;font-family:inherit;outline:0}.field input:focus,.field select:focus,.field textarea:focus{border-color:#1e3a8a;box-shadow:0 0 0 3px rgba(30,58,138,.1)}.modal-actions{display:grid;grid-template-columns:1fr 1.4fr;gap:10px;margin-top:8px}.modal-actions .cancel{background:#f1f5f9;color:#475569}
@media(max-width:980px){.support-layout{grid-template-columns:1fr}.ticket-conversation{min-height:520px}.support-stats{grid-template-columns:repeat(2,1fr)}}@media(max-width:640px){.support-pro{padding:10px}.support-hero{border-radius:24px;flex-direction:column;align-items:stretch;padding:22px}.support-hero h1{font-size:1.38rem}.support-hero-actions button{justify-content:center}.support-tools{flex-direction:column;align-items:stretch}.support-filter-pills{display:grid;grid-template-columns:1fr 1fr}.support-stats,.form-grid,.modal-actions{grid-template-columns:1fr}.ticket-list-scroll{max-height:420px}.conversation-head{padding:16px}.msg-card{max-width:100%}.msg.admin{flex-direction:row}.reply-actions,.closed-box{flex-direction:column}.new-ticket-card{padding:20px}.support-toast{left:10px;right:10px;bottom:10px}.close-mobile{display:flex;border:0;background:#f1f5f9;border-radius:12px;width:34px;height:34px;align-items:center;justify-content:center}}
`;

export default SupportTicket;
