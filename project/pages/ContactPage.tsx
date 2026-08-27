// src/pages/ContactPage.tsx
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  FiMail, FiMapPin, FiSend, FiMessageSquare, 
  FiUser, FiCheckCircle, FiAlertCircle,
  FiInstagram, FiClock
} from 'react-icons/fi';
import logoImg from '../assets/images/logo.png';
import api from '../services/api';

const ContactPage: React.FC = () => {
  const [formData, setFormData] = useState({ name: '', email: '', subject: '', message: '' });
  const [status, setStatus] = useState<{ type: 'success' | 'error' | null; message: string }>({ type: null, message: '' });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setStatus({ type: null, message: '' });
    try {
      const res = await api.post('/contact/submit', formData);
      if (res.data?.success) {
        setStatus({ type: 'success', message: 'پیام شما با موفقیت ارسال شد. به زودی بررسی می‌شود.' });
        setFormData({ name: '', email: '', subject: '', message: '' });
      } else {
        setStatus({ type: 'error', message: res.data?.message || 'ارسال پیام انجام نشد.' });
      }
    } catch (error: any) {
      setStatus({ type: 'error', message: error.response?.data?.message || 'خطا در ارتباط با سرور. لطفاً دوباره تلاش کنید.' });
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  return (
    <div className="contact-page">
      <header className="contact-header">
        <div className="container">
          <div className="header-inner">
            <Link to="/" className="logo">
              <img src={logoImg} alt="آزمونیک" />
              <span>آزمونیک</span>
            </Link>
            <nav className="main-nav">
              <Link to="/">صفحه اصلی</Link>
              <Link to="/about">درباره ما</Link>
              <Link to="/blog">وبلاگ</Link>
              <Link to="/contact" className="active">تماس با ما</Link>
            </nav>
            <div className="auth-buttons">
              <Link to="/login" className="btn-outline">ورود</Link>
              <Link to="/register" className="btn-primary">ثبت نام</Link>
            </div>
          </div>
        </div>
      </header>

      <section className="contact-hero">
        <div className="container">
          <h1>📬 در <span className="gradient-text">تماس</span> باشید</h1>
          <p>سوال، پیشنهاد یا انتقادی دارید؟ خوشحال می‌شوم از شما بشنوم</p>
        </div>
      </section>

      <section className="contact-info-section">
        <div className="container">
          <div className="contact-info-grid">
            <div className="info-card">
              <div className="info-icon blue"><FiMail /></div>
              <h4>ایمیل</h4>
              <p>almally927@gmail.com</p>
              <span>پاسخگویی سریع</span>
            </div>
            <div className="info-card">
              <div className="info-icon purple"><FiMapPin /></div>
              <h4>آدرس</h4>
              <p>یزد، پارک علم و فناوری یزد</p>
              <span>دفتر مرکزی</span>
            </div>
            <div className="info-card">
              <div className="info-icon indigo"><FiInstagram /></div>
              <h4>اینستاگرام</h4>
              <p>@azmoonik_ir</p>
              <span>آخرین اخبار و آموزش‌ها</span>
            </div>
            <div className="info-card">
              <div className="info-icon violet"><FiClock /></div>
              <h4>پشتیبانی</h4>
              <p>مشاور آموزشی ۲۴/۷</p>
              <span>همیشه آنلاین</span>
            </div>
          </div>
        </div>
      </section>

      <section className="contact-form-section">
        <div className="container">
          <div className="contact-form-wrapper">
            <div className="form-header">
              <h2>ارسال پیام</h2>
              <p>ما در اسرع وقت به پیام شما پاسخ خواهیم داد</p>
            </div>

            {status.type && (
              <div className={`status-message ${status.type}`}>
                {status.type === 'success' ? <FiCheckCircle /> : <FiAlertCircle />}
                {status.message}
              </div>
            )}

            <form onSubmit={handleSubmit} className="contact-form">
              <div className="form-row">
                <div className="form-group">
                  <label><FiUser /> نام و نام خانوادگی</label>
                  <input type="text" name="name" value={formData.name} onChange={handleChange} placeholder="نام خود را وارد کنید" required />
                </div>
                <div className="form-group">
                  <label><FiMail /> ایمیل</label>
                  <input type="email" name="email" value={formData.email} onChange={handleChange} placeholder="example@email.com" required />
                </div>
              </div>
              <div className="form-group">
                <label><FiMessageSquare /> موضوع</label>
                <input type="text" name="subject" value={formData.subject} onChange={handleChange} placeholder="موضوع پیام" />
              </div>
              <div className="form-group">
                <label>پیام</label>
                <textarea name="message" value={formData.message} onChange={handleChange} placeholder="پیام خود را وارد کنید..." rows={6} required />
              </div>
              <button type="submit" className="submit-btn" disabled={loading}>
                {loading ? 'در حال ارسال...' : <><FiSend /> ارسال پیام</>}
              </button>
            </form>
          </div>
        </div>
      </section>

      <section className="map-section">
        <div className="container">
          <div className="map-placeholder">
            <FiMapPin size={48} />
            <h3>ما اینجا هستیم</h3>
            <p>یزد، پارک علم و فناوری یزد</p>
          </div>
        </div>
      </section>

      <footer className="contact-footer">
        <div className="container">
          <div className="footer-top">
            <div className="footer-brand">
              <div className="footer-logo"><img src={logoImg} alt="آزمونیک" /><span>آزمونیک</span></div>
              <p>پلتفرم پیشرفته تولید آزمون و تحلیل عملکرد تحصیلی</p>
              <div className="footer-social"><a href="https://instagram.com/azmoonik_ir" target="_blank"><FiInstagram /></a></div>
            </div>
            <div className="footer-links-col">
              <h5>دسترسی سریع</h5>
              <Link to="/">صفحه اصلی</Link><Link to="/about">درباره ما</Link><Link to="/blog">وبلاگ</Link><Link to="/contact">تماس با ما</Link>
            </div>
            <div className="footer-links-col">
              <h5>صفحات</h5>
              <a href="https://azmoonik.ir/terms" target="_blank">قوانین و مقررات</a>
              <a href="https://azmoonik.ir/privacy" target="_blank">حریم خصوصی</a>
              <a href="https://azmoonik.ir/faq" target="_blank">سوالات متداول</a>
            </div>
            <div className="footer-links-col">
              <h5>ارتباط با ما</h5>
              <div className="fci"><FiMail /> almally927@gmail.com</div>
              <div className="fci"><FiMapPin /> یزد، پارک علم و فناوری یزد</div>
              <div className="fci"><FiInstagram /> <a href="https://instagram.com/azmoonik_ir" target="_blank">@azmoonik_ir</a></div>
            </div>
          </div>
          <div className="footer-bottom"><p>© ۱۴۰۴ آزمونیک — ساخته شده با ❤️ توسط علی آلمال</p></div>
        </div>
      </footer>

      <style>{`
        .contact-page{direction:rtl;font-family:'Vazirmatn','IRANSans',sans-serif;background:#f8fafc}
        .container{max-width:1280px;margin:0 auto;padding:0 2rem}

        .contact-header{position:fixed;top:0;left:0;right:0;background:rgba(255,255,255,.95);backdrop-filter:blur(20px);z-index:1000;padding:1rem 0;border-bottom:1px solid rgba(0,0,0,.05)}
        .header-inner{display:flex;justify-content:space-between;align-items:center}
        .logo{display:flex;align-items:center;gap:.75rem;text-decoration:none}
        .logo img{height:45px;width:auto}
        .logo span{font-size:1.5rem;font-weight:800;background:linear-gradient(135deg,#1e3a8a,#6a1be9);-webkit-background-clip:text;background-clip:text;color:transparent}
        .main-nav{display:flex;gap:2rem;align-items:center}
        .main-nav a{text-decoration:none;color:#4b5563;font-weight:500;transition:all .3s;position:relative}
        .main-nav a::after{content:'';position:absolute;bottom:-4px;right:0;width:0;height:2px;background:linear-gradient(135deg,#1e3a8a,#6a1be9);transition:width .3s}
        .main-nav a:hover::after,.main-nav a.active::after{width:100%}
        .main-nav a:hover{color:#1e3a8a}.main-nav a.active{color:#1e3a8a}
        .auth-buttons{display:flex;gap:1rem}
        .btn-outline{padding:.6rem 1.5rem;border-radius:2rem;text-decoration:none;font-weight:600;border:2px solid #1e3a8a;color:#1e3a8a;transition:all .3s}
        .btn-outline:hover{background:#1e3a8a;color:white}
        .btn-primary{padding:.6rem 1.5rem;border-radius:2rem;text-decoration:none;font-weight:600;background:linear-gradient(135deg,#1e3a8a,#6a1be9);color:white;transition:all .3s}
        .btn-primary:hover{transform:translateY(-2px);box-shadow:0 8px 25px rgba(30,58,138,.3)}

        .contact-hero{padding:130px 0 60px;background:linear-gradient(135deg,#1e293b,#0f172a);color:white;text-align:center}
        .contact-hero h1{font-size:2.5rem;margin-bottom:1rem}
        .gradient-text{background:linear-gradient(135deg,#60a5fa,#a78bfa);-webkit-background-clip:text;background-clip:text;color:transparent}
        .contact-hero p{color:#94a3b8}

        .contact-info-section{padding:4rem 0}
        .contact-info-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:2rem}
        .info-card{text-align:center;padding:2rem;background:white;border-radius:20px;transition:all .3s;box-shadow:0 4px 20px rgba(0,0,0,.05)}
        .info-card:hover{transform:translateY(-4px);box-shadow:0 20px 50px rgba(0,0,0,.1)}
        .info-icon{width:60px;height:60px;border-radius:16px;display:flex;align-items:center;justify-content:center;margin:0 auto 1rem;font-size:1.5rem}
        .info-icon.blue{background:#dbeafe;color:#1e3a8a}.info-icon.purple{background:#ede9fe;color:#6a1be9}
        .info-icon.indigo{background:#e0e7ff;color:#1e3a8a}.info-icon.violet{background:#f5f3ff;color:#6a1be9}
        .info-card h4{color:#1e293b;margin-bottom:.5rem}.info-card p{color:#475569;font-weight:600}.info-card span{color:#94a3b8;font-size:.85rem}

        .contact-form-section{padding:2rem 0 4rem}
        .contact-form-wrapper{max-width:700px;margin:0 auto;background:white;padding:3rem;border-radius:24px;box-shadow:0 4px 20px rgba(0,0,0,.05)}
        .form-header{text-align:center;margin-bottom:2rem}
        .form-header h2{font-size:1.8rem;color:#1e293b;margin-bottom:.5rem}.form-header p{color:#64748b}
        .status-message{display:flex;align-items:center;gap:.75rem;padding:1rem 1.5rem;border-radius:12px;margin-bottom:1.5rem;font-weight:500}
        .status-message.success{background:#d1fae5;color:#065f46}.status-message.error{background:#fee2e2;color:#991b1b}
        .contact-form{display:flex;flex-direction:column;gap:1.5rem}
        .form-row{display:grid;grid-template-columns:1fr 1fr;gap:1.5rem}
        .form-group{display:flex;flex-direction:column;gap:.5rem}
        .form-group label{font-weight:600;color:#334155;display:flex;align-items:center;gap:.5rem;font-size:.9rem}
        .form-group input,.form-group textarea{padding:.75rem 1rem;border:2px solid #e2e8f0;border-radius:12px;font-size:1rem;transition:all .3s;font-family:inherit}
        .form-group input:focus,.form-group textarea:focus{outline:none;border-color:#1e3a8a;box-shadow:0 0 0 3px rgba(30,58,138,.1)}
        .form-group textarea{resize:vertical}
        .submit-btn{padding:1rem;background:linear-gradient(135deg,#1e3a8a,#6a1be9);color:white;border:none;border-radius:14px;font-size:1.1rem;font-weight:600;cursor:pointer;transition:all .3s;display:flex;align-items:center;justify-content:center;gap:.75rem;font-family:inherit}
        .submit-btn:hover:not(:disabled){transform:translateY(-2px);box-shadow:0 8px 25px rgba(30,58,138,.3)}
        .submit-btn:disabled{opacity:.6;cursor:not-allowed}

        .map-section{padding:2rem 0 4rem}
        .map-placeholder{background:white;border-radius:24px;padding:4rem;text-align:center;box-shadow:0 4px 20px rgba(0,0,0,.05);border:2px dashed #e2e8f0}
        .map-placeholder svg{color:#1e3a8a;margin-bottom:1rem}.map-placeholder h3{color:#1e293b;margin-bottom:.5rem}.map-placeholder p{color:#64748b}

        .contact-footer{background:#0f172a;color:#e2e8f0;padding:3rem 0 1.5rem}
        .footer-top{display:grid;grid-template-columns:2fr 1fr 1fr 1.5fr;gap:2rem;margin-bottom:2rem}
        .footer-brand{display:flex;flex-direction:column;gap:.5rem}
        .footer-logo{display:flex;align-items:center;gap:.75rem}
        .footer-logo img{height:40px;width:auto;filter:brightness(0) invert(1)}.footer-logo span{font-size:1.3rem;font-weight:700;color:white}
        .footer-brand p{color:#94a3b8;font-size:.82rem;line-height:1.7}
        .footer-social{display:flex;gap:.5rem;margin-top:.5rem}.footer-social a{color:#94a3b8;font-size:1.2rem;transition:all .3s}.footer-social a:hover{color:#a5b4fc;transform:translateY(-2px)}
        .footer-links-col{display:flex;flex-direction:column;gap:.35rem}
        .footer-links-col h5{color:white;font-size:.9rem;margin-bottom:.5rem}
        .footer-links-col a{color:#94a3b8;text-decoration:none;font-size:.82rem;transition:all .3s;display:block}.footer-links-col a:hover{color:#a5b4fc}
        .fci{display:flex;align-items:center;gap:.5rem;color:#94a3b8;font-size:.82rem;margin-bottom:.35rem}
        .fci svg{color:#818cf8;flex-shrink:0}.fci a{color:#94a3b8;text-decoration:none;display:inline}.fci a:hover{color:#a5b4fc}
        .footer-bottom{text-align:center;padding-top:1.5rem;border-top:1px solid rgba(255,255,255,.08)}.footer-bottom p{color:#64748b;font-size:.8rem}

        @media(max-width:1024px){.contact-info-grid{grid-template-columns:repeat(2,1fr)}.footer-top{grid-template-columns:1fr 1fr}}
        @media(max-width:768px){.container{padding:0 1rem}.main-nav{display:none}.form-row{grid-template-columns:1fr}.contact-info-grid{grid-template-columns:1fr}.contact-form-wrapper{padding:1.5rem}.footer-top{grid-template-columns:1fr;text-align:center}}
      `}</style>
    </div>
  );
};

export default ContactPage;
