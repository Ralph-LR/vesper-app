import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const TONE_GUIDANCE: Record<string, string> = {
  short:
    'Сверхкороткий тон (3–4 лаконичных предложения, без воды, высокий отклик в WhatsApp/Telegram/MAX, один понятный вопрос в конце).',
  expert:
    'Экспертный деловой тон: конкретика по потере заявок, мобильной конверсии или рекламе, аргумент через бизнес-выгоду и предложение короткого разбора.',
  soft:
    'Мягкий уважительный тон: тёплое наблюдение про сильный рейтинг и отзывы, деликатная идея улучшения без критики и ненавязчивый финал.',
};

function createGeminiClient(apiKey: string) {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '8mb' }));

  // 1. AI Deal Assistant Offer Refiner
  app.post('/api/ai/offer', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        error:
          'Ключ GEMINI_API_KEY не задан в панели Settings > Secrets. Используйте встроенный быстрый генератор или добавьте ключ.',
      });
      return;
    }

    const {
      business,
      tone = 'expert',
      senderName = 'Алексей',
      senderRole = 'веб-дизайнер и разработчик',
      portfolioUrl = '',
      currentDraft = '',
    } = req.body ?? {};

    if (!business || typeof business.name !== 'string' || !business.name.trim()) {
      res.status(400).json({ error: 'Не переданы данные компании.' });
      return;
    }

    const safeTone = TONE_GUIDANCE[tone] ? tone : 'expert';

    try {
      const ai = createGeminiClient(apiKey);

      const prompt = [
        `Ты — B2B-ассистент по продажам веб-разработки и дизайна на платформе Vesper.`,
        `Проанализируй компанию и улучши персональный оффер на русском языке для WhatsApp, Telegram или MAX.`,
        ``,
        `Данные бизнеса:`,
        `- Название: ${business.name}`,
        `- Город и район: ${business.city}${business.district ? `, ${business.district}` : ''}`,
        `- Ниша: ${business.nicheLabel}`,
        `- Рейтинг и отзывы: ${business.rating} (${business.reviewCount} отзывов)`,
        `- Статус сайта: ${business.statusLabel}${business.currentUrl ? ` (${business.currentUrl})` : ''}`,
        `- Суть задачи: ${business.taskSummary}`,
        `- Ориентир чека: ${business.estimatedCheck}`,
        ``,
        `Данные отправителя:`,
        `- Имя: ${senderName}`,
        `- Роль: ${senderRole}`,
        portfolioUrl ? `- Портфолио: ${portfolioUrl}` : '',
        ``,
        `Требуемый тон: ${TONE_GUIDANCE[safeTone]}`,
        currentDraft ? `Текущий черновик для усиления:\n${currentDraft}` : '',
        ``,
        `Правила:`,
        `1. Поле growthPoint — 2–3 ёмких предложения простыми словами, почему именно этому бизнесу выгодно обновить или запустить сайт прямо сейчас и как это окупит чек.`,
        `2. Поле offerText — живое, естественное сообщение от человека человеку без канцелярита, спам-шаблонов и эмодзи. Если указано портфолио, вплети его органично только при уместности.`,
      ]
        .filter(Boolean)
        .join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              growthPoint: {
                type: Type.STRING,
                description: 'Short, concrete growth point breakdown in Russian (2-3 sentences).',
              },
              offerText: {
                type: Type.STRING,
                description: 'Personalized outreach message in Russian.',
              },
            },
            required: ['growthPoint', 'offerText'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      const parsed = JSON.parse(rawText) as { growthPoint?: string; offerText?: string };

      if (!parsed.growthPoint || !parsed.offerText) {
        res.status(502).json({ error: 'ИИ вернул неполный ответ. Попробуйте ещё раз.' });
        return;
      }

      res.json({
        growthPoint: parsed.growthPoint.trim(),
        offerText: parsed.offerText.trim(),
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Ошибка обращения к Gemini API';
      res.status(500).json({
        error: `Не удалось усилить оффер через ИИ: ${message}`,
      });
    }
  });

  // 2. Multimodal Support Messenger Endpoint (text + optional image screenshot / file metadata)
  app.post('/api/ai/support', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        error:
          'Ключ GEMINI_API_KEY не задан в Settings > Secrets — сообщение сохранено локально в истории чата.',
      });
      return;
    }

    const { message = '', attachments = [], history = [], userName = 'Пользователь' } = req.body ?? {};
    if (!String(message).trim() && (!Array.isArray(attachments) || attachments.length === 0)) {
      res.status(400).json({ error: 'Введите сообщение или прикрепите файл.' });
      return;
    }

    try {
      const ai = createGeminiClient(apiKey);

      const historyText = Array.isArray(history)
        ? history
            .slice(-6)
            .map(
              (m: { role?: string; text?: string }) =>
                `${m.role === 'user' ? userName : 'Поддержка Vesper'}: ${m.text ?? ''}`
            )
            .join('\n')
        : '';

      const filesSummary = Array.isArray(attachments)
        ? attachments
            .map(
              (a: { name?: string; sizeLabel?: string; isImage?: boolean }) =>
                `${a.isImage ? 'Изображение' : 'Файл'}: ${a.name ?? 'вложение'} (${a.sizeLabel ?? ''})`
            )
            .join(', ')
        : '';

      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

      if (Array.isArray(attachments)) {
        for (const att of attachments) {
          if (
            att &&
            att.isImage &&
            typeof att.dataUrl === 'string' &&
            att.dataUrl.startsWith('data:image/')
          ) {
            const match = att.dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
            if (match) {
              parts.push({
                inlineData: {
                  mimeType: match[1],
                  data: match[2],
                },
              });
            }
          }
        }
      }

      const promptText = [
        historyText ? `Предыдущий контекст чата:\n${historyText}\n` : '',
        filesSummary ? `Пользователь прикрепил: ${filesSummary}` : '',
        `Новое сообщение от ${userName}: ${String(message).trim() || '(отправил вложение без текста)'}`,
      ]
        .filter(Boolean)
        .join('\n');

      parts.push({ text: promptText });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
          systemInstruction:
            'Ты — заботливая, компетентная команда поддержки B2B-платформы Vesper для веб-разработчиков и дизайнеров в России. Отвечай по делу, дружелюбно, на русском языке, кратко (3–5 предложений). Помогай с вопросами по базе компаний в 12 городах РФ, отправкой офферов в WhatsApp/Telegram/MAX, разбором присланных скриншотов сайтов или переписок с клиентами, проверкой сданных проектов в Портфолио (+300 XP) и экспортом CSV. Не используй канцелярит и лишние эмодзи.',
        },
      });

      const replyText = (response.text ?? '').trim();
      if (!replyText) {
        res.status(502).json({ error: 'Поддержка не смогла сформировать ответ, попробуйте ещё раз.' });
        return;
      }

      res.json({ reply: replyText });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Ошибка Gemini API';
      res.status(500).json({ error: `Ошибка ответа поддержки: ${msg}` });
    }
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: { server: httpServer },
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Vesper server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
