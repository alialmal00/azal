// src/pages/Landing.tsx
import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  FiUpload, FiSettings, FiCheckCircle, FiBarChart2, FiUsers, FiMail,
  FiFileText, FiTarget, FiAward, FiClock, FiShield,
  FiInstagram, FiMapPin, FiSend, FiPlayCircle, FiHome, FiMessageSquare,
  FiDownload, FiZap, FiStar, FiBookOpen, FiCpu,
  FiChevronDown, FiCreditCard, FiCheck,
  FiSmartphone, FiLock, FiUser, FiMenu, FiX,
  FiExternalLink, FiFile, FiGlobe, FiEdit3, FiPhone
} from 'react-icons/fi';
import logoImg from '../assets/images/logo.png';
import api from '../services/api';

/* ── Color tokens based on logo (blue-purple gradient) ──
   Logo dominant colors: #0a0d82 (dark navy) → #0748c8 (medium blue) → #6a1be9 (purple) → #0d83e6 (bright blue)
   Primary:   #1e3a8a (indigo-800)
   Gradient:  #1e3a8a → #6a1be9
   Light bg:  #eef2ff (indigo-50)
   Accent:    #3b82f6 (blue-500)
*/

const Landing = () => {
  const [activeSection, setActiveSection] = useState('home');
  const [showLoader, setShowLoader] = useState(true);
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [activeRole, setActiveRole] = useState<'student' | 'teacher' | 'university'>('student');
  const [mobileMenu, setMobileMenu] = useState(false);
  const [contactForm, setContactForm] = useState({ name: '', email: '', message: '' });
  const [contactStatus, setContactStatus] = useState<{ type: 'success' | 'error' | null; text: string }>({ type: null, text: '' });
  const [contactLoading, setContactLoading] = useState(false);

  const homeRef = useRef<HTMLDivElement>(null);
  const featuresRef = useRef<HTMLDivElement>(null);
  const howRef = useRef<HTMLDivElement>(null);
  const pricingRef = useRef<HTMLDivElement>(null);
  const faqRef = useRef<HTMLDivElement>(null);
  const contactRef = useRef<HTMLDivElement>(null);

  const handleLandingContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactStatus({ type: null, text: '' });
    if (!contactForm.name.trim() || !contactForm.email.trim() || !contactForm.message.trim()) {
      setContactStatus({ type: 'error', text: 'نام، ایمیل و پیام را کامل وارد کنید.' });
      return;
    }
    setContactLoading(true);
    try {
      const res = await api.post('/contact/submit', {
        name: contactForm.name.trim(),
        email: contactForm.email.trim(),
        subject: 'پیام از صفحه اصلی',
        message: contactForm.message.trim()
      });
      if (res.data?.success) {
        setContactStatus({ type: 'success', text: 'پیام شما با موفقیت ثبت شد. در اولین فرصت بررسی می‌شود.' });
        setContactForm({ name: '', email: '', message: '' });
      } else {
        setContactStatus({ type: 'error', text: res.data?.message || 'ارسال پیام انجام نشد.' });
      }
    } catch (error: any) {
      setContactStatus({ type: 'error', text: error.response?.data?.message || 'خطا در ارتباط با سرور. لطفاً دوباره تلاش کنید.' });
    } finally {
      setContactLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(() => setShowLoader(false), 1200);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      const scrollY = window.scrollY + 100;
      const sections = [
        { id: 'home', ref: homeRef },
        { id: 'features', ref: featuresRef },
        { id: 'how', ref: howRef },
        { id: 'pricing', ref: pricingRef },
        { id: 'faq', ref: faqRef },
        { id: 'contact', ref: contactRef },
      ];
      let active = 'home';
      for (const s of sections) {
        if (s.ref?.current) {
          const el = s.ref.current;
          if (scrollY >= el.offsetTop - 100 && scrollY < el.offsetTop + el.offsetHeight - 100) { active = s.id; break; }
        }
      }
      setActiveSection(active);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollTo = (ref: React.RefObject<HTMLDivElement>) => {
    if (ref.current) {
      window.scrollTo({ top: ref.current.getBoundingClientRect().top + window.pageYOffset - 70, behavior: 'smooth' });
      setMobileMenu(false);
    }
  };

  if (showLoader) {
    return (
      <div style={{
        position: 'fixed', inset: 0, background: 'linear-gradient(135deg, #1e3a8a, #6a1be9)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999,
        animation: 'fadeOut .5s ease forwards .8s'
      }}>
        <style>{`@keyframes fadeOut{to{opacity:0;visibility:hidden}} @keyframes scaleIn{from{opacity:0;transform:scale(.5)}to{opacity:1;transform:scale(1)}} @keyframes pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.05)}} @keyframes spin{to{transform:rotate(360deg)}}`}</style>
        <div style={{ textAlign: 'center', animation: 'scaleIn .6s ease-out' }}>
          <div style={{ width: 80, height: 80, margin: '0 auto 16px', borderRadius: 20, background: 'rgba(255,255,255,.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', animation: 'pulse 2s ease-in-out infinite' }}>
            <img src={logoImg} alt="آزمونیک" style={{ width: 56, height: 56, objectFit: 'contain', filter: 'brightness(0) invert(1)' }} />
          </div>
          <div style={{ color: '#fff', fontSize: '1.4rem', fontWeight: 800, marginBottom: 12 }}>آزمونیک</div>
          <div style={{ width: 40, height: 40, border: '3px solid rgba(255,255,255,.3)', borderTopColor: '#fff', borderRadius: '50%', animation: 'spin .8s linear infinite', margin: '0 auto' }}></div>
        </div>
      </div>
    );
  }

  const navItems = [
    { id: 'home', label: 'خانه', icon: <FiHome size={18} />, ref: homeRef },
    { id: 'features', label: 'امکانات', icon: <FiTarget size={18} />, ref: featuresRef },
    { id: 'how', label: 'نحوه کار', icon: <FiZap size={18} />, ref: howRef },
    { id: 'pricing', label: 'قیمت‌ها', icon: <FiCreditCard size={18} />, ref: pricingRef },
    { id: 'faq', label: 'سوالات', icon: <FiHelpCircle size={18} />, ref: faqRef },
    { id: 'contact', label: 'تماس', icon: <FiMail size={18} />, ref: contactRef },
  ];

  const features = [
    { icon: <FiUpload />, title: 'پردازش منابع آموزشی', desc: 'فایل PDF، جزوه یا متن درسی خود را آپلود کنید. محتوا به صورت خودکار پردازش می‌شود.' },
    { icon: <FiCpu />, title: 'ساخت آزمون استاندارد', desc: 'از محتوای شما سوالات تستی، صحیح‌غلط، تشریحی و جاخالی استاندارد تولید می‌شود.' },
    { icon: <FiSettings />, title: 'تنظیمات پیشرفته آزمون', desc: 'سطح دشواری، تعداد سوالات، زمان آزمون و نوع سوالات را به دلخواه تنظیم کنید.' },
    { icon: <FiCheckCircle />, title: 'تصحیح خودکار پاسخ‌ها', desc: 'پاسخ‌ها به صورت خودکار تصحیح و نمره، درصد و تحلیل دقیق عملکرد نمایش داده می‌شود.' },
    { icon: <FiBarChart2 />, title: 'تحلیل دقیق عملکرد', desc: 'نقاط قوت و ضعف شما شناسایی شده و گزارش کامل از پیشرفت تحصیلی ارائه می‌شود.' },
    { icon: <FiMessageSquare />, title: 'مشاور آموزشی آنلاین', desc: 'مشاور آموزشی همیشه آنلاین، آماده پاسخگویی به سوالات درسی و رفع اشکال فوری.' },
    { icon: <FiUsers />, title: 'مدیریت کلاس', desc: 'ایجاد کلاس، دعوت دانش‌آموزان با کد، برگزاری آزمون کلاسی و پیگیری پیشرفت.' },
    { icon: <FiDownload />, title: 'کارنامه PDF حرفه‌ای', desc: 'دریافت کارنامه کامل و گزارش پیشرفت در قالب PDF حرفه‌ای و قابل چاپ.' },
    { icon: <FiClock />, title: 'آزمون‌های زمان‌دار', desc: 'تنظیم زمان مشخص برای هر آزمون و تمرین مدیریت زمان در شرایط واقعی امتحان.' },
    { icon: <FiAward />, title: 'سطح، نشان و امتیاز', desc: 'با پیشرفت در یادگیری سطح بالاتر بروید و نشان‌های افتخار دریافت کنید.' },
    { icon: <FiShield />, title: 'حریم خصوصی کامل', desc: 'اطلاعات شما کاملاً محرمانه است. هیچ رتبه‌بندی عمومی یا نمایش داده‌های شخصی وجود ندارد.' },
    { icon: <FiSmartphone />, title: 'طراحی واکنش‌گرا', desc: 'استفاده راحت از موبایل، تبلت و کامپیوتر. سازگار با تمام دستگاه‌ها.' },
  ];

  const steps = [
    { icon: <FiUpload />, num: '۱', title: 'آپلود منبع', desc: 'فایل PDF یا متن درسی خود را آپلود کنید' },
    { icon: <FiSettings />, num: '۲', title: 'تنظیم آزمون', desc: 'سطح، تعداد سوال و نوع آزمون را مشخص کنید' },
    { icon: <FiCpu />, num: '۳', title: 'ساخت سریع', desc: 'در چند ثانیه آزمون استاندارد ساخته می‌شود' },
    { icon: <FiCheckCircle />, num: '۴', title: 'تصحیح و تحلیل', desc: 'تصحیح خودکار و تحلیل دقیق نقاط ضعف' },
  ];

  const plansByRole = {
    student: {
      title: '📚 پنل دانش‌آموز',
      subtitle: 'آزمون شخصی از جزوه · عضویت تا ۲۰ کلاس معلم · مشاور آموزشی',
      plans: [
        {
          name: 'رایگان', tag: 'شروع بدون هزینه', price: 0,
          prices: { '1m': 0, '3m': 0, '9m': 0 },
          items: [
            { text: '۵ آزمون شخصی در ماه', limit: true },
            { text: '۱۰ سوال در هر آزمون', limit: true },
            { text: '۵ مگابایت حجم فایل', limit: true },
            { text: 'عضویت تا سقف ۲۰ کلاس معلم', limit: true },
            { text: '۲۰ پیام مشاور · ۵۰۰ کاراکتر', limit: true },
            { text: 'آزمون‌های کلاسی معلم رایگان', free: true },
          ]
        },
        {
          name: 'پایه', tag: 'شروع مطالعه هدفمند', price: 99000, featured: false,
          prices: { '1m': 99000, '3m': 267000, '9m': 730000 },
          items: [
            { text: '۵ آزمون شخصی در ماه', limit: true },
            { text: '۱۵ سوال در هر آزمون', limit: true },
            { text: '۳ مگابایت حجم فایل', limit: true },
            { text: 'عضویت تا سقف ۲۰ کلاس معلم', limit: true },
            { text: '۲۰ پیام مشاور · ۵۰۰ کاراکتر', limit: true },
            { text: 'آزمون‌های کلاسی معلم رایگان', free: true },
          ]
        },
        {
          name: 'استاندارد', tag: 'انتخاب اکثر دانش‌آموزان', price: 299000, featured: true,
          prices: { '1m': 299000, '3m': 807000, '9m': 2199000 },
          items: [
            { text: '۱۵ آزمون شخصی در ماه', limit: true },
            { text: '۳۰ سوال در هر آزمون', limit: true },
            { text: '۱۰ مگابایت حجم فایل', limit: true },
            { text: 'عضویت تا سقف ۲۰ کلاس معلم', limit: true },
            { text: '۸۰ پیام مشاور · ۱,۰۰۰ کاراکتر', limit: true },
            { text: 'آزمون‌های کلاسی معلم رایگان', free: true },
          ]
        },
        {
          name: 'حرفه‌ای', tag: 'رتبه‌برهای کنکور', price: 399000, featured: false,
          prices: { '1m': 399000, '3m': 1077000, '9m': 2945000 },
          items: [
            { text: '۳۰ آزمون شخصی در ماه', limit: true },
            { text: '۴۰ سوال در هر آزمون', limit: true },
            { text: '۱۵ مگابایت حجم فایل', limit: true },
            { text: 'عضویت تا سقف ۲۰ کلاس معلم', limit: true },
            { text: '۱۵۰ پیام مشاور · ۱,۵۰۰ کاراکتر', limit: true },
            { text: 'آزمون‌های کلاسی معلم رایگان', free: true },
          ]
        },
      ]
    },
    teacher: {
      title: '🎓 پنل معلم',
      subtitle: 'تشکیل کلاس · تولید آزمون از فایل · تصحیح رایگان دانش‌آموزان',
      plans: [
        {
          name: 'رایگان', tag: 'شروع بدون هزینه', price: 0,
          prices: { '1m': 0, '3m': 0, '9m': 0 },
          items: [
            { text: '۳ آزمون در ماه', limit: true },
            { text: '۱۰ سوال در هر آزمون', limit: true },
            { text: '۵ مگابایت حجم فایل', limit: true },
            { text: '۱ کلاس · ۱۰ دانش‌آموز', limit: true },
            { text: '۲۰ پیام مشاور · ۵۰۰ کاراکتر', limit: true },
            { text: 'تصحیح کلاسی رایگان و بدون سقف', free: true },
          ]
        },
        {
          name: 'پایه', tag: 'ورود به تدریس هدفمند', price: 349000, featured: false,
          prices: { '1m': 349000, '3m': 942000, '9m': 2575000 },
          items: [
            { text: '۵ آزمون در ماه', limit: true },
            { text: '۱۵ سوال در هر آزمون', limit: true },
            { text: '۵ مگابایت حجم فایل', limit: true },
            { text: '۱ کلاس · ۱۵ دانش‌آموز', limit: true },
            { text: '۳۰ پیام مشاور · ۵۰۰ کاراکتر', limit: true },
            { text: 'تصحیح کلاسی رایگان و بدون سقف', free: true },
          ]
        },
        {
          name: 'استاندارد', tag: 'انتخاب اکثر معلمان', price: 699000, featured: true,
          prices: { '1m': 699000, '3m': 1890000, '9m': 5150000 },
          items: [
            { text: '۱۵ آزمون در ماه', limit: true },
            { text: '۳۰ سوال در هر آزمون', limit: true },
            { text: '۱۵ مگابایت حجم فایل', limit: true },
            { text: '۵ کلاس · ۴۰ دانش‌آموز', limit: true },
            { text: '۱۰۰ پیام مشاور · ۱,۰۰۰ کاراکتر', limit: true },
            { text: 'تصحیح کلاسی رایگان و بدون سقف', free: true },
          ]
        },
        {
          name: 'حرفه‌ای', tag: 'معلمان پرمشغله و موسسات', price: 1099000, featured: false,
          prices: { '1m': 1099000, '3m': 2967000, '9m': 8109000 },
          items: [
            { text: '۳۰ آزمون در ماه', limit: true },
            { text: '۵۰ سوال در هر آزمون', limit: true },
            { text: '۳۰ مگابایت حجم فایل', limit: true },
            { text: '۱۰ کلاس · ۸۰ دانش‌آموز', limit: true },
            { text: '۲۰۰ پیام مشاور · ۲,۰۰۰ کاراکتر', limit: true },
            { text: 'تصحیح کلاسی رایگان و بدون سقف', free: true },
          ]
        },
      ]
    },
    university: {
      title: '🎓 پنل دانشجو',
      subtitle: 'آزمون شخصی از جزوه دانشگاهی · شبیه‌ساز پایان‌ترم',
      plans: [
        {
          name: 'رایگان', tag: 'شروع بدون هزینه', price: 0,
          prices: { '1m': 0, '3m': 0, '9m': 0 },
          items: [
            { text: '۳ آزمون شخصی در ماه', limit: true },
            { text: '۱۰ سوال در هر آزمون', limit: true },
            { text: '۵ مگابایت حجم فایل', limit: true },
            { text: '۲۰ پیام مشاور · ۵۰۰ کاراکتر', limit: true },
            { text: 'PDF کارنامه + ذخیره آزمون', free: true },
          ]
        },
        {
          name: 'پایه', tag: 'ورود به دانشگاه', price: 99000, featured: false,
          prices: { '1m': 99000, '3m': 267000, '9m': 730000 },
          items: [
            { text: '۵ آزمون شخصی در ماه', limit: true },
            { text: '۱۵ سوال در هر آزمون', limit: true },
            { text: '۳ مگابایت حجم فایل', limit: true },
            { text: '۲۰ پیام مشاور · ۵۰۰ کاراکتر', limit: true },
            { text: 'PDF کارنامه + ذخیره آزمون', free: true },
          ]
        },
        {
          name: 'استاندارد', tag: 'ارزان‌تر از فرم‌افزار حرفه‌ای', price: 199000, featured: true,
          prices: { '1m': 199000, '3m': 537000, '9m': 1469000 },
          items: [
            { text: '۱۵ آزمون شخصی در ماه', limit: true },
            { text: '۳۰ سوال در هر آزمون', limit: true },
            { text: '۱۵ مگابایت حجم فایل', limit: true },
            { text: '۱۰۰ پیام مشاور · ۱,۵۰۰ کاراکتر', limit: true },
            { text: 'PDF کارنامه + ذخیره آزمون', free: true },
          ]
        },
        {
          name: 'حرفه‌ای', tag: 'شبیه‌ساز امتحان پایان‌ترم', price: 299000, featured: false,
          prices: { '1m': 299000, '3m': 807000, '9m': 2199000 },
          items: [
            { text: '۲۵ آزمون شخصی در ماه', limit: true },
            { text: '۴۰ سوال در هر آزمون', limit: true },
            { text: '۲۵ مگابایت حجم فایل', limit: true },
            { text: '۲۰۰ پیام مشاور · ۲,۰۰۰ کاراکتر', limit: true },
            { text: 'PDF کارنامه + ذخیره آزمون', free: true },
          ]
        },
      ]
    },
  };

  const faqs = [
    { q: 'آزمونیک چیست؟', a: 'آزمونیک یک پلتفرم پیشرفته تولید آزمون است که از جزوه شما آزمون‌های استاندارد و شخصی‌سازی‌شده می‌سازد. تصحیح خودکار، تحلیل دقیق و مشاور آموزشی آنلاین از امکانات آن است.' },
    { q: 'آیا برای تمام مقاطع مناسب است؟', a: 'بله! از ابتدایی تا دانشگاهی. سطح دشواری، نوع سوالات و مباحث بر اساس مقطع تنظیم می‌شود.' },
    { q: 'آیا داده‌های من امن هستند؟', a: 'بله. تمام داده‌ها رمزنگاری شده و اطلاعات شخصی شما به دیگران نمایش داده نمی‌شود.' },
    { q: 'آیا می‌توانم اشتراک را ارتقا دهم؟', a: 'بله، در هر زمان. سهمیه‌های جدید بلافاصله فعال و داده‌های قبلی حفظ می‌شوند.' },
    { q: 'آزمون‌های کلاسی معلم برای دانش‌آموز رایگان است؟', a: 'بله! آزمون‌هایی که معلم در کلاس برگزار می‌کند برای دانش‌آموزان کاملاً رایگان و بدون محدودیت است.' },
    { q: 'مشاور آموزشی چگونه کار می‌کند؟', a: 'مشاور آموزشی ۲۴ ساعته آنلاین است و بر اساس نقش شما شخصی‌سازی شده. به سوالات درسی پاسخ می‌دهد و روش‌های مطالعه پیشنهاد می‌کند.' },
  ];

  const formatPrice = (p: number) => p === 0 ? 'رایگان' : new Intl.NumberFormat('fa-IR').format(p);

  const currentRolePlans = plansByRole[activeRole];

  // ── Footer links data ──
  const footerLinks = {
    quickAccess: [
      { label: 'ورود', href: '/login', internal: true },
      { label: 'ثبت‌نام', href: '/register', internal: true },
      { label: 'امکانات', href: '#features', internal: false, scroll: featuresRef },
      { label: 'قیمت‌ها', href: '#pricing', internal: false, scroll: pricingRef },
      { label: 'تماس با ما', href: '#contact', internal: false, scroll: contactRef },
    ],
    products: [
      { label: 'ساخت آزمون', href: '/register', internal: true },
      { label: 'مشاور آموزشی', href: '/register', internal: true },
      { label: 'مدیریت کلاس', href: '/register', internal: true },
      { label: 'تحلیل عملکرد', href: '/register', internal: true },
      { label: 'کارنامه PDF', href: '/register', internal: true },
    ],
    pages: [
      { label: 'قوانین و مقررات', href: 'https://azmoonik.ir/terms', icon: <FiFile size={12} /> },
      { label: 'حریم خصوصی', href: 'https://azmoonik.ir/privacy', icon: <FiShield size={12} /> },
      { label: 'سوالات متداول', href: 'https://azmoonik.ir/faq', icon: <FiHelpCircle size={12} /> },
      { label: 'درباره ما', href: 'https://azmoonik.ir/about', icon: <FiGlobe size={12} /> },
      { label: 'وبلاگ', href: 'https://azmoonik.ir/blog', icon: <FiEdit3 size={12} /> },
      { label: 'تماس با ما', href: 'https://azmoonik.ir/contact', icon: <FiMail size={12} /> },
    ],
  };

  return (
    <div className="landing">
      {/* ========== HEADER ========== */}
      <header className="header">
        <div className="header-inner">
          <div className="logo" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
            <img src={logoImg} alt="آزمونیک" className="logo-img" />
            <span>آزمونـیک</span>
          </div>
          <nav className="nav desktop">
            {navItems.map(n => (
              <div key={n.id} className={`nav-item ${activeSection === n.id ? 'active' : ''}`}
                onClick={() => n.id === 'home' ? window.scrollTo({ top: 0, behavior: 'smooth' }) : scrollTo(n.ref)}>
                <div className="nav-icon-wrap">{n.icon}</div>
                <span>{n.label}</span>
                {activeSection === n.id && <div className="nav-dot" />}
              </div>
            ))}
          </nav>
          <div className="auth-box">
            <Link to="/login" className="auth-btn login">ورود</Link>
            <Link to="/register" className="auth-btn register">ثبت‌نام رایگان</Link>
          </div>
          <button className="mobile-menu-btn" onClick={() => setMobileMenu(!mobileMenu)}>
            {mobileMenu ? <FiX size={24} /> : <FiMenu size={24} />}
          </button>
        </div>
        {mobileMenu && (
          <div className="mobile-menu">
            {navItems.map(n => (
              <div key={n.id} className={`mm-item ${activeSection === n.id ? 'active' : ''}`}
                onClick={() => n.id === 'home' ? (window.scrollTo({ top: 0, behavior: 'smooth' }), setMobileMenu(false)) : scrollTo(n.ref)}>
                {n.icon}<span>{n.label}</span>
              </div>
            ))}
            <div className="mm-auth">
              <Link to="/login" className="auth-btn login">ورود</Link>
              <Link to="/register" className="auth-btn register">ثبت‌نام رایگان</Link>
            </div>
          </div>
        )}
      </header>

      {/* ========== HERO ========== */}
      <section ref={homeRef} className="hero">
        <div className="hero-shapes">
          <div className="hs hs1" />
          <div className="hs hs2" />
          <div className="hs hs3" />
        </div>
        <div className="container hero-inner">
          <div className="hero-text">
            <h1>جزوه بده، <span className="gt">آزمون استاندارد</span> تحویل بگیر</h1>
            <p>آزمونیک از جزوه شما آزمون‌های شخصی‌سازی‌شده می‌سازد. تصحیح خودکار، تحلیل دقیق نقاط ضعف و مشاور آموزشی آنلاین.</p>
            <div className="hero-btns">
              <Link to="/register" className="btn-hero-p"><FiPlayCircle /> شروع رایگان</Link>
              <a className="btn-hero-s" onClick={() => scrollTo(howRef)}><FiZap /> نحوه کار</a>
            </div>
          </div>
          <div className="hero-visual">
            <div className="hc hc1"><FiFileText size={18} /><span>آزمون ریاضی</span><span className="hc-badge g">۹۵٪</span></div>
            <div className="hc hc2"><FiMessageSquare size={18} /><span>مشاور آموزشی</span><span className="hc-badge b">آنلاین</span></div>
            <div className="hc hc3"><FiAward size={18} /><span>سطح: پیشرفته</span><span className="hc-badge p">⭐</span></div>
            <img src="/assets/images/hero31.png" alt="داشبورد آزمونیک" className="hero-img" />
          </div>
        </div>
        <div className="hero-wave"><svg viewBox="0 0 1440 320"><path fill="#fff" d="M0,96L48,112C96,128,192,160,288,160C384,160,480,128,576,122.7C672,117,768,139,864,154.7C960,171,1056,181,1152,165.3C1248,149,1344,107,1392,85.3L1440,64L1440,320L0,320Z" /></svg></div>
      </section>

      {/* ========== FEATURES ========== */}
      <section ref={featuresRef} className="features">
        <div className="container">
          <div className="sh"><h2>امکانات <span className="gt">آزمونیک</span></h2><p>همه چیز برای موفقیت تحصیلی</p></div>
          <div className="fg">
            {features.map((f, i) => (
              <div key={i} className="fc"><div className="fc-i">{f.icon}</div><h3>{f.title}</h3><p>{f.desc}</p></div>
            ))}
          </div>
        </div>
      </section>

      {/* ========== HOW IT WORKS ========== */}
      <section ref={howRef} className="how">
        <div className="container">
          <div className="sh"><h2>نحوه <span className="gt">کار</span></h2><p>۴ مرحله ساده تا آزمون استاندارد</p></div>
          <div className="sg">
            {steps.map((s, i) => (
              <div key={i} className="sc"><div className="sn">{s.num}</div><div className="sc-i">{s.icon}</div><h3>{s.title}</h3><p>{s.desc}</p></div>
            ))}
          </div>
        </div>
      </section>

      {/* ========== PRICING ========== */}
      <section ref={pricingRef} className="pricing">
        <div className="container">
          <div className="sh"><h2>پلن‌های <span className="gt">اشتراک</span></h2><p>پلن مناسب خود را انتخاب کنید</p></div>
          <div className="role-tabs">
            {([
              { id: 'student' as const, label: '📚 دانش‌آموز', icon: <FiUser /> },
              { id: 'teacher' as const, label: '🎓 معلم', icon: <FiUsers /> },
              { id: 'university' as const, label: '🎓 دانشجو', icon: <FiBookOpen /> },
            ]).map(r => (
              <button key={r.id} className={`rt ${activeRole === r.id ? 'active' : ''}`} onClick={() => setActiveRole(r.id)}>
                {r.label}
              </button>
            ))}
          </div>
          <div className="rt-sub">{currentRolePlans.subtitle}</div>
          <div className="pg">
            {currentRolePlans.plans.map((p, i) => (
              <div key={i} className={`pc ${p.featured ? 'featured' : ''} ${p.price === 0 ? 'free' : ''}`}>
                {p.featured && <div className="ft">⭐ پیشنهادی</div>}
                <h3>{p.name}</h3>
                <div className="pt">{p.tag}</div>
                <div className="pp">
                  <span className={`pa ${p.price === 0 ? 'free-price' : ''}`}>{formatPrice(p.price)}</span>
                  {p.price > 0 && <span className="pu">تومان / ماه</span>}
                </div>
                {p.price > 0 && (
                  <div className="ps">
                    <span>۳ ماهه: <b>{formatPrice(p.prices['3m'])}</b></span>
                    <span>۹ ماهه: <b>{formatPrice(p.prices['9m'])}</b></span>
                  </div>
                )}
                <ul className="pi">
                  {p.items.map((item, j) => (
                    <li key={j} className={item.free ? 'free-item' : ''}>
                      <FiCheck size={14} />
                      <span>{item.text}</span>
                    </li>
                  ))}
                </ul>
                <Link to="/register" className={`pcta ${p.featured ? 'primary' : p.price === 0 ? 'free-btn' : 'outline'}`}>
                  {p.price === 0 ? 'شروع رایگان' : 'خرید اشتراک'}
                </Link>
              </div>
            ))}
          </div>
          <div className="pn"><FiShield size={14} /><span>پرداخت امن · تخفیف ۳ ماهه: ۱۰٪ · تخفیف ۹ ماهه: ۱۸٪</span></div>
        </div>
      </section>

      {/* ========== FAQ ========== */}
      <section ref={faqRef} className="faq">
        <div className="container">
          <div className="sh"><h2>سوالات <span className="gt">متداول</span></h2><p>پاسخ سوالات رایج</p></div>
          <div className="fl">
            {faqs.map((f, i) => (
              <div key={i} className={`fi ${openFaq === i ? 'open' : ''}`}>
                <div className="fq" onClick={() => setOpenFaq(openFaq === i ? null : i)}><span>{f.q}</span><FiChevronDown className="fa" /></div>
                {openFaq === i && <div className="fa2">{f.a}</div>}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ========== CONTACT ========== */}
      <section ref={contactRef} className="contact">
        <div className="container">
          <div className="sh"><h2>در <span className="gt">تماس</span> باشید</h2><p>سوال یا پیشنهادی دارید؟</p></div>
          <form className="cf" onSubmit={handleLandingContactSubmit}>
            <input type="text" placeholder="نام و نام خانوادگی" value={contactForm.name} onChange={e => setContactForm(prev => ({ ...prev, name: e.target.value }))} disabled={contactLoading} />
            <input type="email" placeholder="آدرس ایمیل" value={contactForm.email} onChange={e => setContactForm(prev => ({ ...prev, email: e.target.value }))} disabled={contactLoading} />
            <textarea placeholder="پیام شما..." rows={5} value={contactForm.message} onChange={e => setContactForm(prev => ({ ...prev, message: e.target.value }))} disabled={contactLoading}></textarea>
            {contactStatus.type && <div className={`contact-status ${contactStatus.type}`}>{contactStatus.text}</div>}
            <button type="submit" className="btn-sub" disabled={contactLoading}><FiSend /> {contactLoading ? 'در حال ارسال...' : 'ارسال پیام'}</button>
          </form>
        </div>
      </section>

      {/* ========== FOOTER ========== */}
      <footer className="footer">
        <div className="container">
          <div className="footer-top">
            {/* Brand Column */}
            <div className="footer-brand">
              <div className="footer-logo">
                <img src={logoImg} alt="آزمونیک" />
                <span>آزمونـیک</span>
              </div>
              <p className="footer-desc">
                آزمونیک حاصل تلاش و اشتیاق یک نفر است. علی آلمال، خالق آزمونیک، با هدف تحول در یادگیری هدفمند، این پلتفرم را از صفر ساخت تا هر دانش‌آموز و معلمی بتواند از ابزارهای آموزشی کاربردی در مسیر تحصیل بهره‌مند شود.
              </p>
              <div className="footer-social">
                <a href="https://instagram.com/azmoonik_ir" target="_blank" className="social-btn">
                  <FiInstagram size={18} />
                </a>
              </div>
              <div className="footer-enamad">
                <a referrerPolicy="origin" target="_blank" href="https://trustseal.enamad.ir/?id=768395&Code=QpiVDJwZsaV1HFSvg77DEbyDomWuPrqv">
                  <img referrerPolicy="origin" src="https://trustseal.enamad.ir/logo.aspx?id=768395&Code=QpiVDJwZsaV1HFSvg77DEbyDomWuPrqv" alt="اینماد" style={{ cursor: 'pointer' }} />
                </a>
              </div>
            </div>

            {/* Links Columns */}
            <div className="footer-links-col">
              <h5>دسترسی سریع</h5>
              <ul>
                {footerLinks.quickAccess.map((l, i) => (
                  <li key={i}>
                    {l.internal ? (
                      <Link to={l.href}>{l.label}</Link>
                    ) : (
                      <a onClick={() => l.scroll && scrollTo(l.scroll as React.RefObject<HTMLDivElement>)}>{l.label}</a>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            <div className="footer-links-col">
              <h5>محصولات</h5>
              <ul>
                {footerLinks.products.map((l, i) => (
                  <li key={i}><Link to={l.href}>{l.label}</Link></li>
                ))}
              </ul>
            </div>

            <div className="footer-links-col">
              <h5>صفحات</h5>
              <ul>
                {footerLinks.pages.map((l, i) => (
                  <li key={i}>
                    <a href={l.href} target="_blank">
                      <span className="page-icon">{l.icon}</span>
                      {l.label}
                      <FiExternalLink size={10} className="ext-icon" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div className="footer-links-col">
              <h5>ارتباط با ما</h5>
              <ul className="contact-list">
                <li>
                  <FiMail size={14} className="contact-icon" />
                  <a href="mailto:almally927@gmail.com">almally927@gmail.com</a>
                </li>
                <li>
                  <FiMapPin size={14} className="contact-icon" />
                  <span>یزد، پارک علم و فناوری یزد</span>
                </li>
                <li>
                  <FiInstagram size={14} className="contact-icon" />
                  <a href="https://instagram.com/azmoonik_ir" target="_blank">@azmoonik_ir</a>
                </li>
              </ul>
            </div>
          </div>

          {/* Bottom Bar */}
          <div className="footer-bottom">
            <div className="footer-bottom-line" />
            <div className="footer-bottom-content">
              <p>© ۱۴۰۴ آزمونیک — ساخته شده با ❤️ توسط علی آلمال</p>
              <div className="footer-bottom-links">
                <a href="https://azmoonik.ir/terms" target="_blank">قوانین</a>
                <span>·</span>
                <a href="https://azmoonik.ir/privacy" target="_blank">حریم خصوصی</a>
                <span>·</span>
                <a href="https://azmoonik.ir/about" target="_blank">درباره ما</a>
              </div>
            </div>
          </div>
        </div>
      </footer>

      {/* ========== MOBILE BOTTOM NAV ========== */}
      <div className="bnav">
        {navItems.slice(0, 4).map(n => (
          <div key={n.id} className={`bni ${activeSection === n.id ? 'active' : ''}`}
            onClick={() => n.id === 'home' ? window.scrollTo({ top: 0, behavior: 'smooth' }) : scrollTo(n.ref)}>
            {n.icon}<span>{n.label}</span>
          </div>
        ))}
      </div>

      {/* ========== STYLES ========== */}
      <style>{`
        *{margin:0;padding:0;box-sizing:border-box}
        .landing{direction:rtl;font-family:'Vazirmatn','IRANSans',sans-serif;overflow-x:hidden;background:#fff}
        .container{max-width:1200px;margin:0 auto;padding:0 1.5rem}
        .gt{background:linear-gradient(135deg,#1e3a8a,#6a1be9);-webkit-background-clip:text;background-clip:text;color:transparent}
        .sh{text-align:center;margin-bottom:2.5rem}
        .sh h2{font-size:2.2rem;font-weight:800;color:#0f172a;margin-bottom:.4rem}
        .sh p{color:#64748b;font-size:1rem}

        /* HEADER */
        .header{position:fixed;top:0;left:0;right:0;background:rgba(255,255,255,.95);backdrop-filter:blur(20px);z-index:1000;padding:.5rem 0;border-bottom:1px solid rgba(0,0,0,.06);transition:all .3s}
        .header-inner{max-width:1200px;margin:0 auto;padding:0 1.5rem;display:flex;justify-content:space-between;align-items:center}
        .logo{display:flex;align-items:center;gap:8px;cursor:pointer}
        .logo .logo-img{height:40px;width:auto}
        .logo span{font-size:1.4rem;font-weight:800;background:linear-gradient(90deg,#1e3a8a,#6a1be9);-webkit-background-clip:text;background-clip:text;color:transparent}
        .nav{display:flex;gap:.2rem;align-items:center}
        .nav-item{display:flex;flex-direction:column;align-items:center;padding:.35rem .65rem;border-radius:10px;cursor:pointer;transition:all .3s;color:#94a3b8;position:relative;min-width:52px}
        .nav-item:hover{background:rgba(30,58,138,.06);color:#1e3a8a}
        .nav-item.active{color:#1e3a8a}
        .nav-icon-wrap{display:flex;align-items:center;justify-content:center;width:30px;height:30px;margin-bottom:2px;border-radius:8px;transition:all .3s}
        .nav-item.active .nav-icon-wrap{background:rgba(30,58,138,.1)}
        .nav-item span{font-size:.6rem;font-weight:500}
        .nav-dot{position:absolute;bottom:-2px;left:50%;transform:translateX(-50%);width:18px;height:3px;background:linear-gradient(90deg,#1e3a8a,#6a1be9);border-radius:3px}
        .auth-box{display:flex;gap:.4rem;align-items:center}
        .auth-btn{padding:.4rem 1rem;font-size:.82rem;font-weight:600;border-radius:40px;display:inline-flex;align-items:center;gap:5px;cursor:pointer;text-decoration:none;transition:all .3s;border:none;font-family:inherit}
        .login{background:transparent;color:#475569}
        .login:hover{color:#1e3a8a}
        .register{background:linear-gradient(135deg,#1e3a8a,#6a1be9);color:#fff;box-shadow:0 2px 10px rgba(30,58,138,.25)}
        .register:hover{transform:translateY(-2px);box-shadow:0 6px 20px rgba(30,58,138,.35)}
        .mobile-menu-btn{display:none;background:none;border:none;color:#0f172a;cursor:pointer}
        .mobile-menu{display:none;padding:1rem;border-top:1px solid #f1f5f9}
        .mm-item{display:flex;align-items:center;gap:.75rem;padding:.75rem 1rem;border-radius:10px;cursor:pointer;color:#475569;font-weight:500;transition:all .2s}
        .mm-item:hover,.mm-item.active{background:rgba(30,58,138,.06);color:#1e3a8a}
        .mm-auth{display:flex;gap:.5rem;margin-top:.75rem;padding-top:.75rem;border-top:1px solid #f1f5f9}
        .desktop{display:flex}
        @media(max-width:768px){.desktop{display:none!important}.mobile-menu-btn{display:block}.auth-box{display:none}.mobile-menu{display:block}.header-inner{flex-wrap:wrap}}

        /* HERO */
        .hero{padding:110px 0 70px;background:linear-gradient(135deg,#eef2ff,#e0e7ff,#eef2ff);position:relative;overflow:hidden}
        .hero-shapes{position:absolute;inset:0;pointer-events:none;overflow:hidden}
        .hs{position:absolute;border-radius:50%;opacity:.08}
        .hs1{width:400px;height:400px;background:#1e3a8a;top:-120px;right:-100px;animation:float 8s ease-in-out infinite}
        .hs2{width:300px;height:300px;background:#6a1be9;bottom:-80px;left:-80px;animation:float 10s ease-in-out infinite reverse}
        .hs3{width:180px;height:180px;background:#3b82f6;top:40%;left:50%;animation:float 6s ease-in-out infinite}
        @keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(-25px)}}
        .hero-inner{display:flex;align-items:center;gap:3rem;position:relative;z-index:1}
        .hero-text{flex:1}
        .hero-text h1{font-size:2.8rem;font-weight:900;line-height:1.15;margin-bottom:1rem;color:#0f172a}
        .hero-text p{font-size:1.05rem;color:#475569;line-height:1.8;margin-bottom:1.5rem;max-width:520px}
        .hero-btns{display:flex;gap:1rem;flex-wrap:wrap}
        .btn-hero-p{display:inline-flex;align-items:center;gap:.5rem;padding:.85rem 2rem;border-radius:3rem;background:linear-gradient(135deg,#1e3a8a,#6a1be9);color:#fff;font-weight:700;font-size:1rem;text-decoration:none;transition:all .3s;box-shadow:0 4px 15px rgba(30,58,138,.3)}
        .btn-hero-p:hover{transform:translateY(-3px);box-shadow:0 10px 30px rgba(30,58,138,.4)}
        .btn-hero-s{display:inline-flex;align-items:center;gap:.5rem;padding:.85rem 2rem;border-radius:3rem;background:#fff;color:#1e3a8a;font-weight:700;font-size:1rem;text-decoration:none;border:2px solid #1e3a8a;cursor:pointer;transition:all .3s}
        .btn-hero-s:hover{background:#1e3a8a;color:#fff}
        .hero-visual{flex:1;position:relative;display:flex;justify-content:center}
        .hero-img{max-width:100%;border-radius:20px;box-shadow:0 25px 60px rgba(0,0,0,.1);position:relative;z-index:1}
        .hc{position:absolute;background:#fff;padding:.5rem .9rem;border-radius:12px;box-shadow:0 8px 30px rgba(0,0,0,.1);display:flex;align-items:center;gap:.4rem;font-size:.75rem;font-weight:600;z-index:2;animation:cardFloat 3s ease-in-out infinite}
        .hc1{top:15%;right:5%;animation-delay:0s}
        .hc2{bottom:30%;left:5%;animation-delay:1s}
        .hc3{bottom:10%;right:15%;animation-delay:2s}
        @keyframes cardFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}
        .hc-badge{padding:2px 7px;border-radius:20px;font-size:.65rem}
        .hc-badge.g{background:#d1fae5;color:#065f46}
        .hc-badge.b{background:#dbeafe;color:#1e40af}
        .hc-badge.p{background:#ede9fe;color:#5b21b6}
        .hero-wave{position:absolute;bottom:-2px;left:0;right:0;width:100%;line-height:0}
        .hero-wave svg{width:100%;height:auto;display:block}
        @media(max-width:992px){.hero-inner{flex-direction:column;text-align:center}.hero-text p{max-width:100%;margin:0 auto 1.5rem}.hero-btns{justify-content:center}.hero-text h1{font-size:2.3rem}}
        @media(max-width:768px){.hero{padding:100px 0 60px}.hero-text h1{font-size:2rem}.btn-hero-p,.btn-hero-s{width:100%;justify-content:center}.hc{display:none}}

        /* FEATURES */
        .features{padding:4rem 0;background:#fff}
        .fg{display:grid;grid-template-columns:repeat(4,1fr);gap:1.25rem}
        .fc{padding:1.5rem;border-radius:16px;border:1px solid #e2e8f0;text-align:center;transition:all .4s;background:#fff}
        .fc:hover{transform:translateY(-5px);box-shadow:0 12px 35px rgba(0,0,0,.06);border-color:#1e3a8a33}
        .fc-i{width:52px;height:52px;border-radius:14px;background:linear-gradient(135deg,#eef2ff,#c7d2fe);display:flex;align-items:center;justify-content:center;margin:0 auto .8rem;color:#1e3a8a;font-size:1.3rem}
        .fc h3{font-size:.92rem;font-weight:700;color:#0f172a;margin-bottom:.4rem}
        .fc p{font-size:.8rem;color:#64748b;line-height:1.6}
        @media(max-width:992px){.fg{grid-template-columns:repeat(2,1fr)}}
        @media(max-width:768px){.fg{grid-template-columns:1fr}.sh h2{font-size:1.8rem}}

        /* HOW */
        .how{padding:4rem 0;background:#f8fafc}
        .sg{display:grid;grid-template-columns:repeat(4,1fr);gap:1.5rem}
        .sc{text-align:center;padding:2rem 1.5rem;background:#fff;border-radius:16px;border:1px solid #e2e8f0;position:relative;transition:all .3s}
        .sc:hover{transform:translateY(-4px);box-shadow:0 10px 30px rgba(0,0,0,.06)}
        .sn{position:absolute;top:-14px;left:50%;transform:translateX(-50%);width:30px;height:30px;background:linear-gradient(135deg,#1e3a8a,#6a1be9);color:#fff;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:.85rem}
        .sc-i{font-size:1.8rem;color:#1e3a8a;margin:.8rem 0 .5rem}
        .sc h3{font-size:.92rem;font-weight:700;color:#0f172a;margin-bottom:.3rem}
        .sc p{font-size:.8rem;color:#64748b;line-height:1.6}
        @media(max-width:992px){.sg{grid-template-columns:repeat(2,1fr)}}
        @media(max-width:768px){.sg{grid-template-columns:1fr}}

        /* PRICING */
        .pricing{padding:4rem 0;background:#fff}
        .role-tabs{display:flex;justify-content:center;gap:.5rem;margin-bottom:.75rem}
        .rt{padding:.6rem 1.5rem;border-radius:12px;border:2px solid #e2e8f0;background:#fff;font-size:.92rem;font-weight:600;cursor:pointer;transition:all .3s;font-family:inherit}
        .rt.active{background:linear-gradient(135deg,#1e3a8a,#6a1be9);color:#fff;border-color:transparent;box-shadow:0 4px 15px rgba(30,58,138,.3)}
        .rt-sub{text-align:center;color:#64748b;font-size:.85rem;margin-bottom:2rem}
        .pg{display:grid;grid-template-columns:repeat(4,1fr);gap:1rem}
        .pc{background:#fff;padding:1.5rem 1.25rem;border-radius:16px;border:2px solid #e2e8f0;text-align:center;transition:all .4s;position:relative}
        .pc:hover{transform:translateY(-4px);box-shadow:0 12px 35px rgba(0,0,0,.06)}
        .pc.featured{border-color:#1e3a8a;background:#eef2ff;box-shadow:0 8px 30px rgba(30,58,138,.1)}
        .pc.free{border-color:#818cf8;background:#f5f3ff}
        .ft{position:absolute;top:-12px;left:50%;transform:translateX(-50%);background:linear-gradient(135deg,#1e3a8a,#6a1be9);color:#fff;padding:4px 14px;border-radius:20px;font-size:.7rem;font-weight:700;white-space:nowrap}
        .pc h3{font-size:1.15rem;font-weight:800;color:#1e3a8a}
        .pt{font-size:.75rem;color:#94a3b8;margin-bottom:.75rem}
        .pp{margin-bottom:.4rem}
        .pa{font-size:1.8rem;font-weight:800;color:#0f172a;display:block}
        .pa.free-price{background:linear-gradient(135deg,#1e3a8a,#6a1be9);-webkit-background-clip:text;background-clip:text;color:transparent}
        .pu{font-size:.75rem;color:#94a3b8}
        .ps{display:flex;justify-content:center;gap:1rem;font-size:.7rem;color:#64748b;margin-bottom:1rem}
        .ps b{color:#1e3a8a}
        .pi{list-style:none;padding:0;margin-bottom:1rem;text-align:right;border-top:1px dashed #e2e8f0;padding-top:.75rem}
        .pi li{display:flex;align-items:center;gap:6px;padding:.3rem 0;font-size:.78rem;color:#334155}
        .pi li svg{color:#1e3a8a;flex-shrink:0}
        .pi li.free-item{color:#6a1be9;font-weight:600}
        .pi li.free-item svg{color:#6a1be9}
        .pcta{display:block;width:100%;padding:.6rem;border-radius:2rem;font-weight:600;font-size:.82rem;text-decoration:none;text-align:center;transition:all .3s;font-family:inherit}
        .pcta.primary{background:linear-gradient(135deg,#1e3a8a,#6a1be9);color:#fff;border:none}
        .pcta.primary:hover{box-shadow:0 6px 20px rgba(30,58,138,.3);transform:translateY(-2px)}
        .pcta.outline{background:transparent;border:2px solid #1e3a8a;color:#1e3a8a}
        .pcta.outline:hover{background:#1e3a8a;color:#fff}
        .pcta.free-btn{background:linear-gradient(135deg,#1e3a8a,#6a1be9);color:#fff;border:none}
        .pcta.free-btn:hover{box-shadow:0 6px 20px rgba(30,58,138,.3);transform:translateY(-2px)}
        .pn{display:flex;align-items:center;justify-content:center;gap:.5rem;margin-top:2rem;color:#64748b;font-size:.78rem}
        .pn svg{color:#1e3a8a;flex-shrink:0}
        @media(max-width:1200px){.pg{grid-template-columns:repeat(2,1fr)}}
        @media(max-width:768px){.pg{grid-template-columns:1fr}.role-tabs{flex-wrap:wrap}.rt{padding:.5rem 1rem;font-size:.82rem}}

        /* FAQ */
        .faq{padding:4rem 0;background:#f8fafc}
        .fl{max-width:800px;margin:0 auto}
        .fi{border:1px solid #e2e8f0;border-radius:14px;margin-bottom:.75rem;overflow:hidden;transition:all .3s;background:#fff}
        .fi.open{border-color:#1e3a8a;box-shadow:0 2px 12px rgba(30,58,138,.08)}
        .fq{display:flex;justify-content:space-between;align-items:center;padding:1rem 1.5rem;cursor:pointer;font-weight:600;color:#1f2937;font-size:.9rem}
        .fq:hover{color:#1e3a8a}
        .fa{transition:transform .3s;flex-shrink:0;margin-right:1rem}
        .fi.open .fa{transform:rotate(180deg)}
        .fa2{padding:0 1.5rem 1rem;color:#64748b;font-size:.85rem;line-height:1.7}

        /* CONTACT */
        .contact{padding:4rem 0;background:#fff}.contact-status{border-radius:14px;padding:.85rem 1rem;font-size:.86rem;font-weight:800;line-height:1.8}.contact-status.success{background:#dcfce7;color:#166534;border:1px solid #bbf7d0}.contact-status.error{background:#fee2e2;color:#991b1b;border:1px solid #fecaca}.btn-sub:disabled{opacity:.65;cursor:not-allowed}
        .cf{max-width:600px;margin:0 auto;display:flex;flex-direction:column;gap:1rem}
        .cf input,.cf textarea{padding:.75rem 1rem;border:2px solid #e2e8f0;border-radius:12px;font-size:1rem;font-family:inherit;transition:all .3s}
        .cf input:focus,.cf textarea:focus{outline:none;border-color:#1e3a8a;box-shadow:0 0 0 3px rgba(30,58,138,.1)}
        .cf textarea{resize:vertical}
        .btn-sub{padding:.85rem;border-radius:12px;background:linear-gradient(135deg,#1e3a8a,#6a1be9);color:#fff;border:none;font-size:1rem;font-weight:600;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:.5rem;transition:all .3s;font-family:inherit}
        .btn-sub:hover{transform:translateY(-2px);box-shadow:0 8px 25px rgba(30,58,138,.3)}

        /* ========== FOOTER ========== */
        .footer{background:#0f172a;color:#e2e8f0;padding:3.5rem 0 0}
        .footer-top{display:grid;grid-template-columns:2fr 1fr 1fr 1.2fr 1.3fr;gap:2.5rem;padding-bottom:2.5rem}
        
        /* Brand */
        .footer-brand{display:flex;flex-direction:column;gap:.75rem}
        .footer-logo{display:flex;align-items:center;gap:10px}
        .footer-logo img{height:36px;width:auto;filter:brightness(0) invert(1)}
        .footer-logo span{font-size:1.3rem;font-weight:800;color:#fff}
        .footer-desc{color:#94a3b8;font-size:.82rem;line-height:1.85;max-width:320px}
        .footer-social{display:flex;gap:.5rem}
        .social-btn{display:flex;align-items:center;justify-content:center;width:40px;height:40px;background:rgba(255,255,255,.06);border-radius:12px;color:#94a3b8;transition:all .3s;text-decoration:none;border:1px solid rgba(255,255,255,.08)}
        .social-btn:hover{background:linear-gradient(135deg,#e1306c,#fd1d1d);color:#fff;border-color:transparent;transform:translateY(-3px);box-shadow:0 6px 20px rgba(225,48,108,.3)}
        .footer-enamad{margin-top:.5rem}
        .footer-enamad img{height:80px;width:auto;border-radius:8px;opacity:.85;transition:opacity .3s}
        .footer-enamad img:hover{opacity:1}

        /* Links columns */
        .footer-links-col{display:flex;flex-direction:column;gap:.5rem}
        .footer-links-col h5{font-size:.9rem;color:#fff;margin-bottom:.25rem;font-weight:700;position:relative;padding-bottom:.5rem}
        .footer-links-col h5::after{content:'';position:absolute;bottom:0;right:0;width:24px;height:2px;background:linear-gradient(90deg,#1e3a8a,#6a1be9);border-radius:2px}
        .footer-links-col ul{list-style:none;padding:0;margin:0;display:flex;flex-direction:column;gap:.35rem}
        .footer-links-col ul li{display:flex;align-items:center}
        .footer-links-col ul li a,.footer-links-col ul li span{color:#94a3b8;text-decoration:none;font-size:.82rem;transition:all .3s;cursor:pointer;display:flex;align-items:center;gap:6px}
        .footer-links-col ul li a:hover,.footer-links-col ul li span:hover{color:#a5b4fc;transform:translateX(-3px)}
        
        /* Page links with icons */
        .page-icon{display:flex;align-items:center;color:#6366f1;opacity:.6;transition:all .3s}
        .footer-links-col ul li a:hover .page-icon{opacity:1}
        .ext-icon{opacity:0;transition:all .3s;margin-right:auto;color:#6366f1}
        .footer-links-col ul li a:hover .ext-icon{opacity:.7}
        
        /* Contact list */
        .contact-list li{display:flex;align-items:center;gap:.5rem;color:#94a3b8;font-size:.82rem}
        .contact-icon{color:#818cf8;flex-shrink:0}
        .contact-list li a{color:#94a3b8;text-decoration:none;display:inline}
        .contact-list li a:hover{color:#a5b4fc}

        /* Bottom bar */
        .footer-bottom{padding-bottom:1.5rem}
        .footer-bottom-line{height:1px;background:linear-gradient(90deg,transparent,rgba(255,255,255,.1),transparent);margin-bottom:1.25rem}
        .footer-bottom-content{display:flex;justify-content:space-between;align-items:center}
        .footer-bottom-content p{color:#64748b;font-size:.78rem}
        .footer-bottom-links{display:flex;align-items:center;gap:.5rem}
        .footer-bottom-links a{color:#64748b;text-decoration:none;font-size:.78rem;transition:color .3s}
        .footer-bottom-links a:hover{color:#a5b4fc}
        .footer-bottom-links span{color:#334155;font-size:.6rem}

        @media(max-width:992px){
          .footer-top{grid-template-columns:1fr 1fr}
          .footer-brand{grid-column:1/-1}
        }
        @media(max-width:768px){
          .footer-top{grid-template-columns:1fr;text-align:center}
          .footer-desc{max-width:100%;margin:0 auto}
          .footer-logo{justify-content:center}
          .footer-social{justify-content:center}
          .footer-enamad{display:flex;justify-content:center}
          .footer-links-col ul li{justify-content:center}
          .footer-links-col h5::after{right:50%;transform:translateX(50%)}
          .contact-list li{justify-content:center}
          .footer-bottom-content{flex-direction:column;gap:.5rem}
        }

        /* BOTTOM NAV */
        .bnav{position:fixed;bottom:0;left:0;right:0;background:rgba(255,255,255,.97);backdrop-filter:blur(20px);border-top:1px solid rgba(0,0,0,.06);padding:6px 10px;z-index:1000;display:none;border-radius:18px 18px 0 0;box-shadow:0 -4px 20px rgba(0,0,0,.05)}
        @media(max-width:768px){.bnav{display:flex;justify-content:space-around}body{padding-bottom:60px}}
        .bni{display:flex;flex-direction:column;align-items:center;padding:4px 6px;border-radius:10px;cursor:pointer;color:#94a3b8;font-size:.6rem;gap:2px;transition:all .3s}
        .bni.active{color:#1e3a8a;font-weight:600}
      `}</style>
    </div>
  );
};

// FiHelpCircle doesn't exist in react-icons/fi, custom SVG
const FiHelpCircle = ({ size = 18 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" /><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" /><line x1="12" y1="17" x2="12.01" y2="17" />
  </svg>
);

export default Landing;
