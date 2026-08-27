// services/advisorService.ts
import api from './api';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp?: Date;
}

export const sendMessageToAdvisor = async (
  message: string,
  userRole: string,
  history: ChatMessage[],
  userName?: string
): Promise<string> => {
  try {
    const response = await api.post('/advisor/chat', {
      message,
      userRole,
      history: history.map(h => ({ role: h.role, content: h.content })),
      userName
    });

    // بعد از پاسخ موفق، فعالیت مشاور را جداگانه برای دستاوردها ثبت کن.
    // اگر بک‌اندِ مشاور هم ثبت کرده باشد، سمت مدل از دوباره‌شماری جلوگیری می‌شود.
    const reply = response.data.reply;
    api.post('/gamification/advisor-activity', { message, reply }).catch(() => {
      api.post('/gamification/sync').catch(() => {});
    });
    
    return reply;
  } catch (error: any) {
    
    if (error.response?.status === 401) {
      return 'لطفاً ابتدا وارد حساب کاربری خود شوید. 🔐';
    }
    
    return 'متأسفانه در حال حاضر قادر به پاسخگویی نیستم. لطفاً چند دقیقه دیگر تلاش کنید. 🙏';
  }
};