// src/pages/AboutPage.tsx
import React from 'react';
import { Link } from 'react-router-dom';
import { 
  FiUsers, FiAward, FiTarget, FiTrendingUp, FiCheckCircle,
  FiClock, FiBookOpen, FiStar, FiCalendar, FiMail, 
  FiMapPin, FiInstagram, FiGlobe,
  FiZap, FiShield, FiHeart, FiCode, FiCpu, FiPlayCircle
} from 'react-icons/fi';
import logoImg from '../assets/images/logo.png';

const AboutPage: React.FC = () => {
  const milestones = [
    { year: '۱۴۰۳', title: 'شروع پروژه', desc: 'ایده اولیه آزمونیک با هدف تحول در آموزش هوشمند شکل گرفت', icon: '🚀' },
    { year: '۱۴۰۳', title: 'توسعه اولیه', desc: 'طراحی و پیاده‌سازی نسخه اولیه با تمرکز بر تولید آزمون با هوش مصنوعی', icon: '🧪' },
    { year: '۱۴۰۴', title: 'عرضه عمومی', desc: 'آزمونیک به صورت رسمی منتشر شد و کاربران به سیستم پیوستند', icon: '📈' },
    { year: '۱۴۰۴', title: 'رشد و توسعه', desc: 'افزوده شدن مشاور هوشمند، مدیریت کلاس و امکانات پیشرفته', icon: '🎯' },
  ];

  const stats = [
    { value: '۱۰,۰۰۰+', label: 'کاربر فعال', icon: <FiUsers />, color: '#1e3a8a' },
    { value: '۵۰,۰۰۰+', label: 'آزمون برگزار شده', icon: <FiBookOpen />, color: '#6a1be9' },
    { value: '۹۸%', label: 'رضایت کاربران', icon: <FiHeart />, color: '#3b82f6' },
    { value: '۲۴/۷', label: 'مشاور هوشمند', icon: <FiCpu />, color: '#1e3a8a' }
  ];

  const values = [
    { icon: <FiHeart />, title: 'تعهد به کیفیت', desc: 'ارائه بهترین تجربه یادگیری با بالاترین استانداردهای آموزشی' },
    { icon: <FiZap />, title: 'نوآوری مداوم', desc: 'استفاده از جدیدترین فناوری‌های هوش مصنوعی در خدمت آموزش' },
    { icon: <FiShield />, title: 'امنیت و اعتماد', desc: 'حفاظت کامل از اطلاعات کاربران با بالاترین سطح امنیت' },
    { icon: <FiGlobe />, title: 'دسترسی همگانی', desc: 'یادگیری هوشمند برای همه، از ابتدایی تا دانشگاهی' }
  ];

  return (
    <div className="about-page">
      {/* ========== هدر ========== */}
      <header className="about-header">
        <div className="container">
          <div className="header-inner">
            <Link to="/" className="logo">
              <img src={logoImg} alt="آزمونیک" />
              <span>آزمونیک</span>
            </Link>
            <nav className="main-nav">
              <Link to="/">صفحه اصلی</Link>
              <Link to="/about" className="active">درباره ما</Link>
              <Link to="/blog">وبلاگ</Link>
              <Link to="/contact">تماس با ما</Link>
            </nav>
            <div className="auth-buttons">
              <Link to="/login" className="btn-outline">ورود</Link>
              <Link to="/register" className="btn-primary">ثبت نام</Link>
            </div>
          </div>
        </div>
      </header>

      {/* ========== Hero Section ========== */}
      <section className="about-hero">
        <div className="container">
          <div className="hero-grid">
            <div className="hero-content">
              <div className="hero-badge">✨ داستان ما</div>
              <h1>درباره <span className="gradient-text">آزمونیک</span></h1>
              <p className="hero-text">
                آزمونیک حاصل تلاش و اشتیاق یک نفر است. من علی آلمالم و با این باور عمیق که هر دانش‌آموزی شایسته بهترین ابزارهای یادگیری است، آزمونیک را از صفر ساختم — تا قدرت هوش مصنوعی در دسترس همه باشد.
              </p>
              <div className="hero-buttons">
                <Link to="/register" className="btn-primary-lg">
                  <FiPlayCircle /> شروع رایگان
                </Link>
                <Link to="/contact" className="btn-outline-lg">
                  <FiMail /> تماس با من
                </Link>
              </div>
            </div>
            <div className="hero-visual">
              <div className="founder-card">
                <div className="founder-avatar">ع</div>
                <h3>علی آلمال</h3>
                <p>بنیان‌گذار و توسعه‌دهنده</p>
                <div className="founder-links">
                  <a href="https://instagram.com/azmoonik_ir" target="_blank"><FiInstagram /></a>
                  <a href="mailto:almally927@gmail.com"><FiMail /></a>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="hero-wave">
          <svg viewBox="0 0 1440 120" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M0 60L60 55C120 50 240 40 360 45C480 50 600 70 720 75C840 80 960 70 1080 60C1200 50 1320 40 1380 35L1440 30V120H1380C1320 120 1200 120 1080 120H720C600 120 480 120 360 120H60L0 120V60Z" fill="white"/>
          </svg>
        </div>
      </section>

      {/* ========== آمار ========== */}
      <section className="stats-section">
        <div className="container">
          <div className="stats-grid">
            {stats.map((stat, idx) => (
              <div key={idx} className="stat-card" style={{ borderTopColor: stat.color }}>
                <div className="stat-icon" style={{ background: `${stat.color}15`, color: stat.color }}>
                  {stat.icon}
                </div>
                <div className="stat-value">{stat.value}</div>
                <div className="stat-label">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ========== داستان ========== */}
      <section className="story-section">
        <div className="container">
          <div className="section-header">
            <span className="section-badge">داستان آزمونیک</span>
            <h2>از یک <span className="gradient-text">ایده</span> تا یک پلتفرم</h2>
          </div>
          <div className="story-content">
            <div className="story-text">
              <p>
                همه چیز از یک سوال ساده شروع شد: <strong>چرا دانش‌آموزان باید ساعت‌ها برای ساخت آزمون تلاش کنند، وقتی هوش مصنوعی می‌تواند این کار را بهتر و سریع‌تر انجام دهد؟</strong>
              </p>
              <p>
                من علی آلمالم، توسعه‌دهنده و خالق آزمونیک. با علاقه‌ای عمیق به ترکیب فناوری و آموزش، تصمیم گرفتم پلتفرمی بسازم که هر دانش‌آموز، معلم و دانشجویی بتواند از قدرت هوش مصنوعی در مسیر تحصیل بهره‌مند شود.
              </p>
              <p>
                آزمونیک با تمرکز بر سه اصل <strong>سادگی</strong>، <strong>دقت</strong> و <strong>شخصی‌سازی</strong> طراحی شده. جزوه خود را آپلود کنید، در چند ثانیه آزمون استاندارد دریافت کنید، تصحیح خودکار و تحلیل دقیق نقاط ضعف. همین سادگی است که آزمونیک را متفاوت می‌کند.
              </p>
              <p>
                من به تنهایی این پلتفرم را طراحی، توسعه و مدیریت می‌کنم. هر خط کد، هر ویژگی و هر تصمیم با عشق و تعهد به کاربران آزمونیک گرفته شده. و این تازه آغاز راه است.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ========== ارزش‌ها ========== */}
      <section className="values-section">
        <div className="container">
          <div className="section-header">
            <span className="section-badge">ارزش‌های ما</span>
            <h2>چیزی که ما به آن <span className="gradient-text">باور داریم</span></h2>
          </div>
          <div className="values-grid">
            {values.map((item, idx) => (
              <div key={idx} className="value-card">
                <div className="value-icon">{item.icon}</div>
                <h3>{item.title}</h3>
                <p>{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ========== ماموریت و چشم‌انداز ========== */}
      <section className="mission-vision">
        <div className="container">
          <div className="mv-grid">
            <div className="mv-card mission">
              <div className="mv-icon">🎯</div>
              <h3>ماموریت ما</h3>
              <p>دموکراتیزه کردن آموزش هوشمند. هر دانش‌آموز و معلمی، فارغ از موقعیت جغرافیایی یا اقتصادی، باید بتواند از بهترین ابزارهای یادگیری بهره‌مند شود.</p>
            </div>
            <div className="mv-card vision">
              <div className="mv-icon">🔭</div>
              <h3>چشم‌انداز ما</h3>
              <p>تبدیل شدن به مرجع اصلی تولید آزمون هوشمند در ایران و ایجاد تحول در روش‌های یادگیری و ارزیابی تحصیلی با بهره‌گیری از هوش مصنوعی.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ========== Milestones ========== */}
      <section className="milestones-section">
        <div className="container">
          <div className="section-header">
            <span className="section-badge">مسیر رشد</span>
            <h2>گام‌های <span className="gradient-text">پیشرفت</span></h2>
          </div>
          <div className="timeline">
            {milestones.map((item, idx) => (
              <div key={idx} className="timeline-item">
                <div className="timeline-marker">
                  <span className="marker-icon">{item.icon}</span>
                  {idx < milestones.length - 1 && <div className="timeline-line"></div>}
                </div>
                <div className="timeline-content">
                  <div className="timeline-year">{item.year}</div>
                  <h4>{item.title}</h4>
                  <p>{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ========== فناوری ========== */}
      <section className="tech-section">
        <div className="container">
          <div className="section-header">
            <span className="section-badge">فناوری</span>
            <h2>تحت <span className="gradient-text">پشتیبانی</span> هوش مصنوعی</h2>
          </div>
          <div className="tech-grid">
            <div className="tech-card">
              <FiCpu size={32} />
              <h3>مدل‌های زبانی پیشرفته</h3>
              <p>استفاده از جدیدترین مدل‌های هوش مصنوعی برای تولید سوالات استاندارد و متنوع</p>
            </div>
            <div className="tech-card">
              <FiCode size={32} />
              <h3>الگوریتم‌های تحلیلی</h3>
              <p>تحلیل دقیق نقاط قوت و ضعف با الگوریتم‌های یادگیری ماشین سفارشی</p>
            </div>
            <div className="tech-card">
              <FiShield size={32} />
              <h3>امنیت داده‌ها</h3>
              <p>رمزنگاری پیشرفته و ذخیره‌سازی امن اطلاعات در سرورهای اختصاصی</p>
            </div>
          </div>
        </div>
      </section>

      {/* ========== CTA ========== */}
      <section className="cta-section">
        <div className="container">
          <div className="cta-content">
            <h2>آماده شروع یادگیری هوشمند هستید؟</h2>
            <p>به جمع هزاران دانش‌آموز و معلم بپیوندید</p>
            <Link to="/register" className="btn-cta">
              <FiPlayCircle /> شروع رایگان
            </Link>
          </div>
        </div>
      </section>

      {/* ========== Footer ========== */}
      <footer className="about-footer">
        <div className="container">
          <div className="footer-top">
            <div className="footer-brand">
              <div className="footer-logo"><img src={logoImg} alt="آزمونیک" /><span>آزمونیک</span></div>
              <p>پلتفرم هوشمند تولید آزمون و تحلیل عملکرد تحصیلی</p>
              <div className="footer-social"><a href="https://instagram.com/azmoonik_ir" target="_blank"><FiInstagram /></a></div>
            </div>
            <div className="footer-links-col">
              <h5>دسترسی سریع</h5>
              <Link to="/">صفحه اصلی</Link>
              <Link to="/about">درباره ما</Link>
              <Link to="/blog">وبلاگ</Link>
              <Link to="/contact">تماس با ما</Link>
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
        .about-page{direction:rtl;font-family:'Vazirmatn','IRANSans',sans-serif;overflow-x:hidden;background:#f8fafc}
        .container{max-width:1280px;margin:0 auto;padding:0 2rem}

        /* Header */
        .about-header{position:fixed;top:0;left:0;right:0;background:rgba(255,255,255,.95);backdrop-filter:blur(20px);z-index:1000;padding:1rem 0;border-bottom:1px solid rgba(0,0,0,.05)}
        .header-inner{display:flex;justify-content:space-between;align-items:center}
        .logo{display:flex;align-items:center;gap:.75rem;text-decoration:none}
        .logo img{height:45px;width:auto}
        .logo span{font-size:1.5rem;font-weight:800;background:linear-gradient(135deg,#1e3a8a,#6a1be9);-webkit-background-clip:text;background-clip:text;color:transparent}
        .main-nav{display:flex;gap:2rem;align-items:center}
        .main-nav a{text-decoration:none;color:#4b5563;font-weight:500;transition:all .3s;position:relative}
        .main-nav a::after{content:'';position:absolute;bottom:-4px;right:0;width:0;height:2px;background:linear-gradient(135deg,#1e3a8a,#6a1be9);transition:width .3s}
        .main-nav a:hover::after,.main-nav a.active::after{width:100%}
        .main-nav a:hover{color:#1e3a8a}
        .main-nav a.active{color:#1e3a8a}
        .auth-buttons{display:flex;gap:1rem}
        .btn-outline{padding:.6rem 1.5rem;border-radius:2rem;text-decoration:none;font-weight:600;border:2px solid #1e3a8a;color:#1e3a8a;transition:all .3s}
        .btn-outline:hover{background:#1e3a8a;color:white}
        .btn-primary{padding:.6rem 1.5rem;border-radius:2rem;text-decoration:none;font-weight:600;background:linear-gradient(135deg,#1e3a8a,#6a1be9);color:white;transition:all .3s}
        .btn-primary:hover{transform:translateY(-2px);box-shadow:0 8px 25px rgba(30,58,138,.3)}

        /* Hero */
        .about-hero{padding:140px 0 80px;background:linear-gradient(135deg,#0f172a,#1e293b,#0f172a);position:relative;overflow:hidden}
        .about-hero::before{content:'';position:absolute;top:-50%;right:-50%;width:200%;height:200%;background:radial-gradient(circle at 30% 50%,rgba(30,58,138,.15),transparent 60%);animation:rotate 30s linear infinite}
        @keyframes rotate{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
        .hero-grid{display:grid;grid-template-columns:1fr 1fr;gap:4rem;align-items:center;position:relative;z-index:1}
        .hero-badge{display:inline-block;background:rgba(30,58,138,.2);color:#a5b4fc;padding:.4rem 1.2rem;border-radius:2rem;font-size:.85rem;margin-bottom:1.5rem}
        .hero-content h1{font-size:3.5rem;font-weight:800;color:white;margin-bottom:1rem;line-height:1.2}
        .gradient-text{background:linear-gradient(135deg,#60a5fa,#a78bfa);-webkit-background-clip:text;background-clip:text;color:transparent}
        .hero-text{color:#94a3b8;font-size:1.1rem;line-height:1.8;margin-bottom:2rem}
        .hero-buttons{display:flex;gap:1rem;flex-wrap:wrap}
        .btn-primary-lg{padding:.9rem 2.5rem;border-radius:3rem;background:linear-gradient(135deg,#1e3a8a,#6a1be9);color:white;text-decoration:none;font-weight:600;display:inline-flex;align-items:center;gap:.5rem;transition:all .3s}
        .btn-primary-lg:hover{transform:translateY(-3px);box-shadow:0 10px 30px rgba(30,58,138,.3)}
        .btn-outline-lg{padding:.9rem 2.5rem;border-radius:3rem;border:2px solid rgba(255,255,255,.3);color:white;text-decoration:none;font-weight:600;display:inline-flex;align-items:center;gap:.5rem;transition:all .3s}
        .btn-outline-lg:hover{border-color:#1e3a8a;background:rgba(30,58,138,.1)}

        /* Founder Card */
        .hero-visual{display:flex;justify-content:center;align-items:center}
        .founder-card{background:rgba(255,255,255,.05);backdrop-filter:blur(20px);border:1px solid rgba(255,255,255,.1);border-radius:24px;padding:3rem;text-align:center;max-width:320px;transition:all .3s}
        .founder-card:hover{transform:translateY(-8px);box-shadow:0 20px 60px rgba(30,58,138,.2)}
        .founder-avatar{width:100px;height:100px;border-radius:50%;background:linear-gradient(135deg,#1e3a8a,#6a1be9);display:flex;align-items:center;justify-content:center;font-size:2.5rem;font-weight:800;color:white;margin:0 auto 1.5rem}
        .founder-card h3{color:white;font-size:1.3rem;margin-bottom:.25rem}
        .founder-card p{color:#94a3b8;font-size:.9rem;margin-bottom:1rem}
        .founder-links{display:flex;justify-content:center;gap:1rem}
        .founder-links a{color:#94a3b8;font-size:1.3rem;transition:all .3s}
        .founder-links a:hover{color:#a5b4fc;transform:translateY(-3px)}

        .hero-wave{position:absolute;bottom:-2px;left:0;right:0}
        .hero-wave svg{width:100%;display:block}

        /* Stats */
        .stats-section{padding:4rem 0;background:white}
        .stats-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:2rem}
        .stat-card{text-align:center;padding:2rem;background:white;border-radius:24px;border-top:4px solid;transition:all .3s;box-shadow:0 4px 20px rgba(0,0,0,.05)}
        .stat-card:hover{transform:translateY(-8px);box-shadow:0 20px 60px rgba(0,0,0,.1)}
        .stat-icon{width:60px;height:60px;border-radius:16px;display:flex;align-items:center;justify-content:center;margin:0 auto 1rem;font-size:1.5rem}
        .stat-value{font-size:2.5rem;font-weight:800;color:#1e293b}
        .stat-label{color:#64748b;font-size:.9rem}

        /* Story */
        .story-section{padding:4rem 0;background:#f8fafc}
        .section-header{text-align:center;margin-bottom:3rem}
        .section-badge{display:inline-block;background:linear-gradient(135deg,#eef2ff,#ede9fe);color:#1e3a8a;padding:.3rem 1.2rem;border-radius:2rem;font-size:.85rem;margin-bottom:1rem}
        .section-header h2{font-size:2.5rem;font-weight:700;color:#1e293b}
        .story-content{max-width:800px;margin:0 auto}
        .story-text{background:white;padding:2.5rem;border-radius:24px;box-shadow:0 4px 20px rgba(0,0,0,.05)}
        .story-text p{color:#475569;line-height:2;font-size:1rem;margin-bottom:1.25rem}
        .story-text p:last-child{margin-bottom:0}
        .story-text strong{color:#1e3a8a}

        /* Values */
        .values-section{padding:4rem 0;background:white}
        .values-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:2rem}
        .value-card{text-align:center;padding:2rem;background:white;border-radius:24px;transition:all .3s;box-shadow:0 4px 20px rgba(0,0,0,.05)}
        .value-card:hover{transform:translateY(-8px);box-shadow:0 20px 60px rgba(0,0,0,.1)}
        .value-icon{width:70px;height:70px;background:linear-gradient(135deg,#eef2ff,#c7d2fe);border-radius:20px;display:flex;align-items:center;justify-content:center;margin:0 auto 1rem;font-size:2rem;color:#1e3a8a}
        .value-card h3{color:#1e293b;margin-bottom:.5rem}
        .value-card p{color:#64748b;line-height:1.7}

        /* Mission Vision */
        .mission-vision{padding:4rem 0;background:#f8fafc}
        .mv-grid{display:grid;grid-template-columns:1fr 1fr;gap:2rem}
        .mv-card{padding:3rem;border-radius:24px;text-align:center;transition:all .3s}
        .mv-card:hover{transform:translateY(-4px);box-shadow:0 20px 60px rgba(0,0,0,.1)}
        .mv-card.mission{background:linear-gradient(135deg,#eff6ff,#dbeafe);border:1px solid #bfdbfe}
        .mv-card.vision{background:linear-gradient(135deg,#f5f3ff,#ede9fe);border:1px solid #ddd6fe}
        .mv-icon{font-size:3rem;margin-bottom:1rem}
        .mv-card h3{color:#1e293b;margin-bottom:.5rem}
        .mv-card p{color:#475569;line-height:1.8}

        /* Milestones */
        .milestones-section{padding:4rem 0;background:white}
        .timeline{position:relative;max-width:600px;margin:0 auto}
        .timeline::before{content:'';position:absolute;right:24px;top:0;bottom:0;width:2px;background:linear-gradient(180deg,#1e3a8a,#6a1be9)}
        .timeline-item{display:flex;gap:1.5rem;padding:1rem 0;position:relative}
        .timeline-marker{display:flex;flex-direction:column;align-items:center;flex-shrink:0}
        .marker-icon{font-size:1.5rem;width:50px;height:50px;background:white;border-radius:50%;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 12px rgba(0,0,0,.1);z-index:1}
        .timeline-line{width:2px;flex:1;background:linear-gradient(180deg,#1e3a8a,#6a1be9);min-height:20px}
        .timeline-content{background:white;padding:1.5rem;border-radius:16px;box-shadow:0 4px 20px rgba(0,0,0,.05);width:100%}
        .timeline-year{color:#1e3a8a;font-weight:700;font-size:.9rem}
        .timeline-content h4{color:#1e293b;margin:.25rem 0}
        .timeline-content p{color:#64748b;font-size:.85rem;margin:0}

        /* Tech */
        .tech-section{padding:4rem 0;background:#f8fafc}
        .tech-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:2rem}
        .tech-card{text-align:center;padding:2.5rem;background:white;border-radius:24px;transition:all .3s;box-shadow:0 4px 20px rgba(0,0,0,.05)}
        .tech-card:hover{transform:translateY(-8px);box-shadow:0 20px 60px rgba(0,0,0,.1)}
        .tech-card svg{color:#1e3a8a;margin-bottom:1rem}
        .tech-card h3{color:#1e293b;margin-bottom:.5rem;font-size:1.1rem}
        .tech-card p{color:#64748b;line-height:1.7;font-size:.9rem}

        /* CTA */
        .cta-section{padding:4rem 0;background:linear-gradient(135deg,#1e293b,#0f172a);text-align:center;color:white}
        .cta-content h2{font-size:2.5rem;margin-bottom:1rem}
        .cta-content p{color:#94a3b8;margin-bottom:2rem}
        .btn-cta{display:inline-flex;align-items:center;gap:.75rem;padding:1rem 3rem;background:linear-gradient(135deg,#1e3a8a,#6a1be9);color:white;border-radius:3rem;text-decoration:none;font-weight:600;transition:all .3s}
        .btn-cta:hover{transform:translateY(-3px);box-shadow:0 10px 30px rgba(30,58,138,.3)}

        /* Footer */
        .about-footer{background:#0f172a;color:#e2e8f0;padding:3rem 0 1.5rem}
        .footer-top{display:grid;grid-template-columns:2fr 1fr 1fr 1.5fr;gap:2rem;margin-bottom:2rem}
        .footer-brand{display:flex;flex-direction:column;gap:.5rem}
        .footer-logo{display:flex;align-items:center;gap:.75rem}
        .footer-logo img{height:40px;width:auto;filter:brightness(0) invert(1)}
        .footer-logo span{font-size:1.3rem;font-weight:700;color:white}
        .footer-brand p{color:#94a3b8;font-size:.82rem;line-height:1.7}
        .footer-social{display:flex;gap:.5rem;margin-top:.5rem}
        .footer-social a{color:#94a3b8;font-size:1.2rem;transition:all .3s}
        .footer-social a:hover{color:#a5b4fc;transform:translateY(-2px)}
        .footer-links-col{display:flex;flex-direction:column;gap:.35rem}
        .footer-links-col h5{color:white;font-size:.9rem;margin-bottom:.5rem}
        .footer-links-col a{color:#94a3b8;text-decoration:none;font-size:.82rem;transition:all .3s;display:block}
        .footer-links-col a:hover{color:#a5b4fc}
        .fci{display:flex;align-items:center;gap:.5rem;color:#94a3b8;font-size:.82rem;margin-bottom:.35rem}
        .fci svg{color:#818cf8;flex-shrink:0}
        .fci a{color:#94a3b8;text-decoration:none;display:inline}
        .fci a:hover{color:#a5b4fc}
        .footer-bottom{text-align:center;padding-top:1.5rem;border-top:1px solid rgba(255,255,255,.08)}
        .footer-bottom p{color:#64748b;font-size:.8rem}

        @media(max-width:1024px){.hero-grid{grid-template-columns:1fr;text-align:center;gap:2rem}.hero-content h1{font-size:2.8rem}.hero-buttons{justify-content:center}.stats-grid{grid-template-columns:repeat(2,1fr)}.values-grid{grid-template-columns:repeat(2,1fr)}.mv-grid{grid-template-columns:1fr}.tech-grid{grid-template-columns:1fr}.footer-top{grid-template-columns:1fr 1fr}}
        @media(max-width:768px){.container{padding:0 1rem}.main-nav{display:none}.hero-content h1{font-size:2rem}.stats-grid,.values-grid{grid-template-columns:1fr}.footer-top{grid-template-columns:1fr;text-align:center}.founder-card{max-width:100%}}
      `}</style>
    </div>
  );
};

export default AboutPage;
