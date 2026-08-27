// services/geminiService.ts
// ساخت آزمون فقط از طریق بک‌اند انجام می‌شود تا کلیدهای سرویس و کنترل سهمیه در مرورگر افشا یا دور زده نشوند.
import type { ExamConfig, GeminiResponse } from '../types';
import api from './api';

export const generateExam = async (
  config: ExamConfig,
  opts?: { skipAutoSave?: boolean }
): Promise<GeminiResponse> => {
  if (!config.source_text || config.source_text.trim().length < 10) {
    throw new Error('لطفاً متن منبع را وارد کنید (حداقل ۱۰ کاراکتر)');
  }

  try {
    const generationRes = await api.post('/generation/exam', config);
    if (!generationRes.data?.success || !generationRes.data?.data) {
      throw new Error(generationRes.data?.message || 'خطا در ساخت آزمون. لطفاً دوباره تلاش کنید.');
    }

    const data = generationRes.data.data as GeminiResponse;

    // ذخیره و مصرف سهمیه برای آزمون شخصی فقط در بک‌اند و به‌صورت اتمیک انجام می‌شود.
    // برای آزمون کلاسی، ذخیره و مصرف سهمیه در /class-exams/exam/create انجام می‌شود.
    if (!opts?.skipAutoSave) {
      const saveRes = await api.post('/exams/start', {
        examData: data.exam,
        config,
      });
      if (saveRes.data?.success && saveRes.data?.data?.examId) {
        data.savedExamId = saveRes.data.data.examId;
      }
    }

    return data;
  } catch (error: any) {
    const status = error?.response?.status;
    const serverMessage = error?.response?.data?.message;
    if (status === 429 || status === 403) {
      throw new Error(serverMessage || 'سقف سهمیه شما کامل شده است. اشتراک خود را تمدید یا ارتقا دهید.');
    }
    throw new Error(serverMessage || error.message || 'خطا در ساخت آزمون. لطفاً دوباره تلاش کنید.');
  }
};

export default { generateExam };
