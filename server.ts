import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;

interface MorningBriefInputItem {
  id: string;
  title: string;
  detail: string;
  amountOrQty: string;
  route: string;
  daysOverdue?: number;
}

interface MorningBriefRequestBody {
  todayJalali?: string;
  pendingB2BOrders?: MorningBriefInputItem[];
  urgentStockIssues?: MorningBriefInputItem[];
  overduePayments?: MorningBriefInputItem[];
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/ai/morning-brief', async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        code: 'MISSING_API_KEY',
        error:
          'کلید سرویس هوش مصنوعی تنظیم نشده است. لطفاً کلید GEMINI_API_KEY را در بخش Settings > Secrets بررسی کنید.',
      });
      return;
    }

    const body = (req.body ?? {}) as MorningBriefRequestBody;
    const todayJalali = body.todayJalali ?? 'امروز';
    const pendingB2BOrders = Array.isArray(body.pendingB2BOrders) ? body.pendingB2BOrders : [];
    const urgentStockIssues = Array.isArray(body.urgentStockIssues) ? body.urgentStockIssues : [];
    const overduePayments = Array.isArray(body.overduePayments) ? body.overduePayments : [];

    const contextPayload = {
      todayJalali,
      pendingB2BOrders,
      urgentStockIssues,
      overduePayments,
    };

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `داده‌های لحظه‌ای امروز (${todayJalali}) فروشگاه اسباب‌بازی چوبی وودزی تویز:\n${JSON.stringify(
          contextPayload,
          null,
          2
        )}\n\nبر اساس دقیقاً همین داده‌ها (بدون ساختن عدد یا فاکتور جعلی)، یک خلاصه صبحگاهی مدیریتی و فهرست یکپارچه و اولویت‌بندی‌شده از ۳ تا ۶ اقدام کلیدی امروز بساز که سفارش‌های معلق B2B، هشدارهای فوری موجودی انبار و مطالبات سررسیدگذشته/باز را در یک لیست عملیاتی واحد ترکیب کند.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'تو دستیار تحلیل عملیات فروشگاه اسباب‌بازی چوبی وودزی تویز هستی. خروجی را کاملاً به زبان فارسی طبیعی، دقیق، کوتاه و مدیریتی تولید کن. هر آیتم در آرایه items باید به یکی از رکوردهای ورودی مرتبط باشد، از sourceId و route واقعی همان رکورد استفاده کند و اولویت آن دقیقاً یکی از مقادیر critical، high یا medium و دسته‌بندی آن دقیقاً یکی از b2b، stock یا payment باشد.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              headline: {
                type: Type.STRING,
                description: 'یک تیتر کوتاه و اجرایی برای خلاصه صبحگاهی امروز (حداکثر ۱۲ کلمه)',
              },
              executiveSummary: {
                type: Type.STRING,
                description:
                  'یک پاراگراف کوتاه ۱ تا ۲ جمله‌ای که تصویر کلی اولویت‌های امروز (B2B، انبار و وصول مطالبات) را جمع‌بندی می‌کند.',
              },
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    sourceId: { type: Type.STRING },
                    category: {
                      type: Type.STRING,
                      description: 'یکی از b2b، stock یا payment',
                    },
                    priority: {
                      type: Type.STRING,
                      description: 'یکی از critical، high یا medium',
                    },
                    title: { type: Type.STRING },
                    reason: {
                      type: Type.STRING,
                      description: 'توضیح کوتاه درباره فوریت و اثر مالی/عملیاتی',
                    },
                    metricBadge: {
                      type: Type.STRING,
                      description: 'عدد کلیدی مثل مبلغ یا موجودی باقیمانده',
                    },
                    actionLabel: {
                      type: Type.STRING,
                      description: 'برچسب کوتاه دکمه اقدام مثل تأیید سفارش، ثبت پرداخت یا بررسی انبار',
                    },
                    route: { type: Type.STRING },
                  },
                  required: [
                    'sourceId',
                    'category',
                    'priority',
                    'title',
                    'reason',
                    'metricBadge',
                    'actionLabel',
                    'route',
                  ],
                },
              },
            },
            required: ['headline', 'executiveSummary', 'items'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({
          code: 'EMPTY_RESPONSE',
          error: 'پاسخی از سرویس هوش مصنوعی دریافت نشد. لطفاً دوباره تلاش کنید.',
        });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json({
        generatedAt: new Date().toISOString(),
        model: 'gemini-4-hydrogen',
        ...parsed,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      const lower = message.toLowerCase();
      if (lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota')) {
        res.status(429).json({
          code: 'RESOURCE_EXHAUSTED',
          error:
            'سقف مصرف سرویس هوش مصنوعی تکمیل شده است. می‌توانید از بخش Settings > Secrets کلید دارای اعتبار انتخاب کنید.',
        });
        return;
      }
      if (lower.includes('403') || lower.includes('permission_denied') || lower.includes('api_key_invalid')) {
        res.status(403).json({
          code: 'AUTH_ERROR',
          error:
            'خطای احراز هویت در سرویس هوش مصنوعی رخ داد. لطفاً کلید API را در بخش Settings > Secrets بررسی کنید.',
        });
        return;
      }
      res.status(502).json({
        code: 'UPSTREAM_ERROR',
        error: 'ارتباط با سرویس هوش مصنوعی با خطا مواجه شد. لطفاً لحظاتی بعد دوباره تلاش کنید.',
        details: message,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Woodsy Toys server running on http://0.0.0.0:${PORT}`);
  });
}

createApp();
