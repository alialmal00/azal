import React, { useEffect, useMemo, useRef, useState } from 'react';
import api from '../../services/api';
import { FiDownload, FiCalendar, FiTrash2, FiRefreshCw, FiCreditCard, FiCheckCircle, FiXCircle, FiClock, FiFileText, FiPrinter, FiEye, FiX } from 'react-icons/fi';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

interface Payment {
  id: number | string;
  invoice_number?: string;
  plan_name: string;
  duration: string;
  amount: number;
  original_amount?: number;
  status: 'pending' | 'success' | 'failed' | string;
  created_at: string;
  paid_at: string | null;
  description: string;
  gateway_track_id?: string;
  ref_id?: string;
}

const formatPrice = (price: number) => new Intl.NumberFormat('fa-IR').format(price || 0);
const durationText = (duration: string) => duration === '1m' ? '۱ ماهه' : duration === '3m' ? '۳ ماهه' : duration === '9m' ? '۹ ماهه' : duration;
const statusInfo = (status: string) => {
  if (status === 'success') return { text: 'موفق', icon: <FiCheckCircle />, cls: 'success' };
  if (status === 'pending') return { text: 'در انتظار پرداخت', icon: <FiClock />, cls: 'pending' };
  return { text: 'ناموفق', icon: <FiXCircle />, cls: 'failed' };
};

const BillingPage: React.FC = () => {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<Payment | null>(null);
  const invoiceRef = useRef<HTMLDivElement>(null);

  useEffect(() => { loadData(); }, []);

  const showMessage = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 3500);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const response = await api.get('/subscription/billing');
      if (response.data.success) setPayments(response.data.data.payments || []);
    } catch (error: any) {
      showMessage('error', error.response?.data?.message || 'خطا در دریافت صورتحساب‌ها');
    } finally {
      setLoading(false);
    }
  };

  const stats = useMemo(() => {
    const successful = payments.filter(p => p.status === 'success');
    const pending = payments.filter(p => p.status === 'pending');
    return {
      totalPaid: successful.reduce((s, p) => s + Number(p.amount || 0), 0),
      successCount: successful.length,
      pendingCount: pending.length,
      totalCount: payments.length,
      lastPayment: successful[0]?.paid_at || successful[0]?.created_at || null
    };
  }, [payments]);

  const deleteInvoice = async (payment: Payment) => {
    if (!confirm('این صورتحساب از لیست شما حذف شود؟')) return;
    try {
      // در production برای جلوگیری از خطای 404/405 روی متد DELETE، حذف صورتحساب از مسیر POST انجام می‌شود.
      const res = await api.post(`/subscription/billing/${payment.id}/delete`);
      if (res.data.success) {
        setPayments(prev => prev.filter(p => String(p.id) !== String(payment.id)));
        showMessage('success', 'صورتحساب حذف شد');
      }
    } catch (error: any) {
      showMessage('error', error.response?.data?.message || 'خطا در حذف صورتحساب');
    }
  };

  const downloadInvoicePdf = async (payment: Payment) => {
    setSelectedInvoice(payment);
    setTimeout(async () => {
      if (!invoiceRef.current) return;
      try {
        const canvas = await html2canvas(invoiceRef.current, { scale: 2, backgroundColor: '#ffffff', logging: false });
        const imgData = canvas.toDataURL('image/png');
        const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
        const pageWidth = pdf.internal.pageSize.getWidth();
        const pageHeight = pdf.internal.pageSize.getHeight();
        const imgWidth = pageWidth - 20;
        const imgHeight = (canvas.height * imgWidth) / canvas.width;
        let heightLeft = imgHeight;
        let position = 10;
        pdf.addImage(imgData, 'PNG', 10, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
        while (heightLeft > 0) {
          position = heightLeft - imgHeight + 10;
          pdf.addPage();
          pdf.addImage(imgData, 'PNG', 10, position, imgWidth, imgHeight);
          heightLeft -= pageHeight;
        }
        pdf.save(`invoice-${payment.invoice_number || payment.id}.pdf`);
      } catch (_) {
        showMessage('error', 'خطا در ساخت PDF');
      }
    }, 100);
  };

  const printInvoice = (payment: Payment) => {
    setSelectedInvoice(payment);
    setTimeout(() => window.print(), 100);
  };

  if (loading) {
    return <div className="billing-loading"><div className="billing-spinner" /><p>در حال بارگذاری صورتحساب‌ها...</p><style>{styles}</style></div>;
  }

  return (
    <div className="billing-pro" dir="rtl">
      {message && <div className={`billing-toast ${message.type}`}>{message.type === 'success' ? <FiCheckCircle /> : <FiXCircle />} {message.text}</div>}

      <section className="billing-hero">
        <div className="billing-hero-bg" />
        <div className="billing-hero-content">
          <div>
            <span className="billing-kicker"><FiCreditCard /> امور مالی</span>
            <h1>صورتحساب‌ها و فاکتورها</h1>
            <p>تاریخچه پرداخت‌ها، وضعیت تراکنش‌ها و دانلود فاکتورهای خود را مدیریت کنید.</p>
          </div>
          <button onClick={loadData}><FiRefreshCw /> بروزرسانی</button>
        </div>
      </section>

      <section className="billing-stats">
        {[
          { icon: <FiCreditCard />, label: 'مجموع پرداخت موفق', value: `${formatPrice(stats.totalPaid)} تومان`, color: '#10b981' },
          { icon: <FiFileText />, label: 'تعداد فاکتورها', value: stats.totalCount, color: '#6a1be9' },
          { icon: <FiClock />, label: 'در انتظار پرداخت', value: stats.pendingCount, color: '#f59e0b' },
          { icon: <FiCalendar />, label: 'آخرین پرداخت', value: stats.lastPayment ? new Date(stats.lastPayment).toLocaleDateString('fa-IR') : '—', color: '#3b82f6' }
        ].map((s, i) => <div className="billing-stat" key={i} style={{ '--c': s.color } as React.CSSProperties}><div>{s.icon}</div><strong>{s.value}</strong><span>{s.label}</span></div>)}
      </section>

      <section className="billing-list-card">
        <div className="billing-list-head"><h2>تاریخچه صورتحساب‌ها</h2><span>{payments.length.toLocaleString('fa-IR')} مورد</span></div>
        {payments.length === 0 ? (
          <div className="billing-empty"><FiFileText /><h3>هنوز صورتحسابی ثبت نشده است</h3><p>پس از خرید اشتراک، فاکتورهای شما در این بخش نمایش داده می‌شود.</p></div>
        ) : (
          <div className="invoice-grid">
            {payments.map(payment => {
              const st = statusInfo(payment.status);
              return (
                <article className="invoice-card" key={payment.id}>
                  <div className="invoice-top"><span className={`invoice-status ${st.cls}`}>{st.icon}{st.text}</span><span className="invoice-no">{payment.invoice_number || `AZ-${payment.id}`}</span></div>
                  <h3>{payment.plan_name || payment.description || 'اشتراک آزمونیک'}</h3>
                  <div className="invoice-meta"><span><FiCalendar /> {new Date(payment.created_at).toLocaleDateString('fa-IR')}</span><span>{durationText(payment.duration)}</span></div>
                  <div className="invoice-amount"><strong>{formatPrice(payment.amount)}</strong><span>تومان</span></div>
                  <div className="invoice-ref"><span>کد پیگیری:</span><b>{payment.gateway_track_id || payment.ref_id || '—'}</b></div>
                  <div className="invoice-actions">
                    <button onClick={() => setSelectedInvoice(payment)}><FiEye /> مشاهده</button>
                    <button onClick={() => downloadInvoicePdf(payment)} disabled={payment.status !== 'success'}><FiDownload /> PDF</button>
                    <button onClick={() => printInvoice(payment)} disabled={payment.status !== 'success'}><FiPrinter /> چاپ</button>
                    <button className="danger" onClick={() => deleteInvoice(payment)}><FiTrash2 /> حذف</button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {selectedInvoice && <InvoicePreview refEl={invoiceRef} payment={selectedInvoice} onClose={() => setSelectedInvoice(null)} />}
      <style>{styles}</style>
    </div>
  );
};

const InvoicePreview = ({ payment, onClose, refEl }: { payment: Payment; onClose: () => void; refEl: React.RefObject<HTMLDivElement> }) => {
  const st = statusInfo(payment.status);
  return (
    <div className="invoice-modal" onClick={onClose}>
      <div className="invoice-paper-wrap" onClick={e => e.stopPropagation()}>
        <button className="invoice-close" onClick={onClose}><FiX /></button>
        <div className="invoice-paper" ref={refEl}>
          <div className="paper-head"><div><h2>فاکتور آزمونیک</h2><p>شماره: {payment.invoice_number || `AZ-${payment.id}`}</p></div><span className={`invoice-status ${st.cls}`}>{st.text}</span></div>
          <div className="paper-grid"><div><span>پلن</span><b>{payment.plan_name}</b></div><div><span>مدت</span><b>{durationText(payment.duration)}</b></div><div><span>تاریخ صدور</span><b>{new Date(payment.created_at).toLocaleDateString('fa-IR')}</b></div><div><span>تاریخ پرداخت</span><b>{payment.paid_at ? new Date(payment.paid_at).toLocaleDateString('fa-IR') : '—'}</b></div></div>
          <div className="paper-amount"><span>مبلغ نهایی</span><strong>{formatPrice(payment.amount)} تومان</strong></div>
          <div className="paper-ref"><span>کد پیگیری / مرجع</span><b>{payment.gateway_track_id || payment.ref_id || '—'}</b></div>
          <p className="paper-footer">این فاکتور به صورت الکترونیکی صادر شده و برای پیگیری پرداخت قابل استفاده است.</p>
        </div>
      </div>
    </div>
  );
};

const styles = `
.billing-pro{max-width:1180px;margin:0 auto;padding:20px;direction:rtl;font-family:'Vazirmatn','IRANSans',sans-serif;color:#0f172a}.billing-hero{position:relative;overflow:hidden;background:linear-gradient(135deg,#1e3a8a,#6a1be9);border-radius:30px;color:white;padding:28px;margin-bottom:16px;box-shadow:0 18px 45px rgba(30,58,138,.22)}.billing-hero-bg{position:absolute;inset:0;opacity:.13;background:radial-gradient(circle at 15% 80%,#fff 0,transparent 35%),radial-gradient(circle at 85% 20%,#fff 0,transparent 32%)}.billing-hero-content{position:relative;z-index:1;display:flex;justify-content:space-between;align-items:center;gap:20px}.billing-kicker{display:inline-flex;align-items:center;gap:8px;background:rgba(255,255,255,.15);border:1px solid rgba(255,255,255,.2);padding:6px 12px;border-radius:999px;font-size:.78rem}.billing-hero h1{margin:12px 0 8px;font-size:1.8rem;font-weight:900}.billing-hero p{margin:0;opacity:.86;line-height:1.8}.billing-hero button{border:0;background:#fff;color:#1e3a8a;border-radius:16px;padding:12px 18px;display:flex;align-items:center;gap:8px;font-family:inherit;font-weight:900;cursor:pointer}.billing-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-bottom:16px}.billing-stat{background:#fff;border:1px solid #e2e8f0;border-radius:22px;padding:16px;box-shadow:0 10px 28px rgba(15,23,42,.06)}.billing-stat div{width:44px;height:44px;border-radius:15px;background:color-mix(in srgb,var(--c) 13%,white);color:var(--c);display:flex;align-items:center;justify-content:center}.billing-stat strong{display:block;margin-top:10px;font-size:1.1rem}.billing-stat span{color:#64748b;font-size:.75rem}.billing-list-card{background:#fff;border:1px solid #e2e8f0;border-radius:26px;padding:18px;box-shadow:0 12px 32px rgba(15,23,42,.06)}.billing-list-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:16px}.billing-list-head h2{margin:0;font-size:1.1rem}.billing-list-head span{background:#f1f5f9;border-radius:999px;padding:4px 10px;color:#64748b;font-size:.75rem}.invoice-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:16px}.invoice-card{background:#fff;border:1px solid #e2e8f0;border-radius:22px;padding:16px;box-shadow:0 8px 22px rgba(15,23,42,.05)}.invoice-top{display:flex;justify-content:space-between;align-items:center;gap:8px}.invoice-status{display:inline-flex;align-items:center;gap:6px;border-radius:999px;padding:5px 10px;font-size:.72rem;font-weight:900}.invoice-status.success{background:#dcfce7;color:#166534}.invoice-status.pending{background:#fffbeb;color:#92400e}.invoice-status.failed{background:#fee2e2;color:#991b1b}.invoice-no{font-size:.72rem;color:#94a3b8}.invoice-card h3{margin:14px 0 10px}.invoice-meta{display:flex;justify-content:space-between;gap:8px;color:#64748b;font-size:.76rem}.invoice-meta span{display:flex;align-items:center;gap:5px}.invoice-amount{margin:16px 0;background:#f8fafc;border-radius:16px;padding:14px;text-align:center}.invoice-amount strong{font-size:1.35rem;color:#1e3a8a}.invoice-amount span{margin-right:5px;color:#64748b}.invoice-ref{display:flex;justify-content:space-between;font-size:.76rem;color:#64748b;margin-bottom:14px}.invoice-actions{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.invoice-actions button{border:0;border-radius:12px;padding:9px 5px;font-family:inherit;font-size:.72rem;font-weight:900;cursor:pointer;background:#eef2ff;color:#1e3a8a;display:flex;align-items:center;justify-content:center;gap:4px}.invoice-actions button:disabled{opacity:.35;cursor:not-allowed}.invoice-actions .danger{background:#fff1f2;color:#e11d48}.billing-empty,.billing-loading{text-align:center;padding:70px 20px;color:#94a3b8}.billing-empty svg{font-size:4rem;margin-bottom:12px}.billing-empty h3{color:#334155}.billing-spinner{width:44px;height:44px;border:4px solid #e2e8f0;border-top-color:#6a1be9;border-radius:50%;animation:spin .8s linear infinite;margin:0 auto 14px}.billing-toast{position:fixed;bottom:18px;right:18px;z-index:1100;background:#fff;border-radius:16px;padding:12px 18px;box-shadow:0 14px 35px rgba(15,23,42,.14);display:flex;gap:10px;align-items:center;border-right:5px solid;font-weight:800}.billing-toast.success{border-color:#10b981;color:#166534}.billing-toast.error{border-color:#ef4444;color:#991b1b}.invoice-modal{position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:1200;display:flex;align-items:center;justify-content:center;padding:16px;backdrop-filter:blur(6px)}.invoice-paper-wrap{position:relative;width:min(760px,100%)}.invoice-close{position:absolute;top:-14px;left:-14px;width:38px;height:38px;border:0;border-radius:14px;background:#fff;box-shadow:0 10px 25px rgba(0,0,0,.15);z-index:2}.invoice-paper{background:#fff;border-radius:24px;padding:28px;color:#0f172a}.paper-head{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #e2e8f0;padding-bottom:16px;margin-bottom:16px}.paper-head h2{margin:0;color:#1e3a8a}.paper-head p{margin:4px 0 0;color:#64748b}.paper-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:12px}.paper-grid div,.paper-ref{background:#f8fafc;border-radius:16px;padding:14px}.paper-grid span,.paper-ref span{display:block;color:#64748b;font-size:.75rem;margin-bottom:5px}.paper-amount{margin:16px 0;background:linear-gradient(135deg,#eef2ff,#f5f3ff);border-radius:18px;padding:18px;display:flex;justify-content:space-between;align-items:center}.paper-amount strong{font-size:1.5rem;color:#1e3a8a}.paper-footer{text-align:center;color:#64748b;font-size:.8rem;margin-top:20px}@keyframes spin{to{transform:rotate(360deg)}}@media print{body *{visibility:hidden}.invoice-paper,.invoice-paper *{visibility:visible}.invoice-paper{position:fixed;inset:0;border-radius:0;box-shadow:none}.invoice-close{display:none}}@media(max-width:900px){.billing-stats{grid-template-columns:repeat(2,1fr)}.billing-hero-content{flex-direction:column;align-items:stretch}.billing-hero button{justify-content:center}}@media(max-width:560px){.billing-pro{padding:10px}.billing-hero{padding:20px;border-radius:22px}.billing-hero h1{font-size:1.35rem}.billing-stats{grid-template-columns:1fr}.invoice-grid{grid-template-columns:1fr}.invoice-actions{grid-template-columns:1fr 1fr}.paper-grid{grid-template-columns:1fr}.paper-amount{flex-direction:column;gap:8px}.billing-toast{left:10px;right:10px;bottom:10px}.invoice-paper{padding:18px}}
`;

export default BillingPage;
