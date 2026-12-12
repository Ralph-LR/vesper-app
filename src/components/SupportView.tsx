import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  FileText,
  ImagePlus,
  Loader2,
  Paperclip,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { SupportAttachment, SupportMessage, UserProfile } from '../types';

interface SupportViewProps {
  messages: SupportMessage[];
  profile: UserProfile;
  onAppendMessage: (msg: SupportMessage) => void;
  onClearMessages: () => void;
  onNotify: (message: string) => void;
}

const QUICK_PROMPTS = [
  'Как выбрать самый горячий лид в базе?',
  'Проверь структуру моего первого сообщения клиенту',
  'Как подтвердить сданный сайт и получить +300 XP?',
];

const MAX_FILE_BYTES = 3 * 1024 * 1024;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

function formatMessageTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('ru-RU', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export const SupportView: React.FC<SupportViewProps> = ({
  messages,
  profile,
  onAppendMessage,
  onClearMessages,
  onNotify,
}) => {
  const [draft, setDraft] = useState('');
  const [pendingAttachments, setPendingAttachments] = useState<SupportAttachment[]>([]);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, sending]);

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;

    const files = Array.from(fileList).slice(0, 4 - pendingAttachments.length);
    if (files.length === 0) {
      onNotify('Можно прикрепить не более 4 файлов к одному сообщению');
      return;
    }

    const loaded: SupportAttachment[] = [];

    for (const file of files) {
      if (file.size > MAX_FILE_BYTES) {
        onNotify(`Файл «${file.name}» больше 3 МБ — сожмите или выберите меньший файл`);
        continue;
      }

      const isImage = file.type.startsWith('image/');
      let dataUrl: string | undefined;

      try {
        dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result ?? ''));
          reader.onerror = () => reject(new Error('read_error'));
          reader.readAsDataURL(file);
        });
      } catch {
        dataUrl = undefined;
      }

      loaded.push({
        id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: file.name,
        sizeLabel: formatBytes(file.size),
        mimeType: file.type || 'application/octet-stream',
        isImage,
        dataUrl,
      });
    }

    if (loaded.length > 0) {
      setPendingAttachments((prev) => [...prev, ...loaded].slice(0, 4));
    }
  };

  const handleSend = async (overrideText?: string) => {
    const textToSend = (overrideText ?? draft).trim();
    const attachmentsToSend = overrideText ? [] : pendingAttachments;

    if ((!textToSend && attachmentsToSend.length === 0) || sending) return;

    const userMsg: SupportMessage = {
      id: `msg-u-${Date.now()}`,
      role: 'user',
      text: textToSend,
      createdAt: new Date().toISOString(),
      attachments: attachmentsToSend.length > 0 ? attachmentsToSend : undefined,
    };

    onAppendMessage(userMsg);
    if (!overrideText) {
      setDraft('');
      setPendingAttachments([]);
    }
    setErrorMsg(null);
    setSending(true);

    try {
      const response = await fetch('/api/ai/support', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: textToSend,
          attachments: attachmentsToSend,
          history: messages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
          userName: profile.name.trim().split(/\s+/)[0] || 'Пользователь',
        }),
      });

      const data = (await response.json()) as { reply?: string; error?: string };

      if (!response.ok || !data.reply) {
        throw new Error(data.error || 'Не удалось получить ответ от поддержки.');
      }

      const replyMsg: SupportMessage = {
        id: `msg-s-${Date.now()}`,
        role: 'support',
        text: data.reply,
        createdAt: new Date().toISOString(),
      };
      onAppendMessage(replyMsg);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Ошибка соединения с сервером.';
      setErrorMsg(message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mx-auto max-w-[940px] px-4 pb-16 pt-8 sm:px-6 lg:px-8">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-3 border-b border-white/[0.08] pb-6 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-[26px] font-bold tracking-[-0.02em] text-white sm:text-[28px]">
            Поддержка Vesper
          </h1>
          <p className="mt-1 text-[14px] text-neutral-400">
            Отправляйте вопросы, скриншоты сайтов клиентов или файлы КП — поможем разобрать сделку и усилить подачу.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            onClearMessages();
            setErrorMsg(null);
            onNotify('История чата очищена');
          }}
          className="inline-flex h-9 items-center gap-1.5 self-start rounded-xl border border-white/[0.1] bg-white/[0.05] px-3.5 text-[12.5px] font-medium text-neutral-300 transition-colors hover:border-white/[0.18] hover:bg-white/[0.1] hover:text-white active:scale-[0.98] sm:self-auto"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Очистить чат
        </button>
      </div>

      {/* Centered Wide Apple Dark Glass Messenger */}
      <section
        aria-label="Чат поддержки Vesper"
        className="mt-6 flex h-[650px] flex-col overflow-hidden rounded-3xl border border-white/[0.09] bg-white/[0.03] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.09),0_28px_70px_-30px_rgba(0,0,0,0.9)] backdrop-blur-2xl"
      >
        {/* Messenger Header */}
        <div className="flex items-center justify-between border-b border-white/[0.07] bg-white/[0.02] px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.12] bg-white/[0.06] text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12)]">
              <Sparkles className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="font-display text-[15.5px] font-semibold text-white">
                Команда поддержки Vesper
              </h2>
              <p className="text-[12px] text-neutral-400">
                Отвечает в реальном времени · принимает скриншоты и файлы
              </p>
            </div>
          </div>
          <span className="hidden font-mono text-[11.5px] text-neutral-500 sm:inline-block">
            История сохраняется локально
          </span>
        </div>

        {/* Scrollable Messages */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[82%] rounded-2xl px-4 py-3 text-[13.5px] leading-[1.6] ${
                    isUser
                      ? 'rounded-br-md bg-white text-black shadow-[0_6px_24px_rgba(0,0,0,0.45)]'
                      : 'rounded-bl-md border border-white/[0.09] bg-white/[0.05] text-neutral-100 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]'
                  }`}
                >
                  {msg.attachments && msg.attachments.length > 0 && (
                    <div className="mb-2.5 flex flex-wrap gap-2">
                      {msg.attachments.map((att) =>
                        att.isImage && att.dataUrl ? (
                          <button
                            key={att.id}
                            type="button"
                            onClick={() => setLightboxSrc(att.dataUrl!)}
                            className="group relative overflow-hidden rounded-xl border border-white/15 bg-black/30"
                          >
                            <img
                              src={att.dataUrl}
                              alt={att.name}
                              className="h-28 w-40 object-cover transition-transform duration-200 group-hover:scale-105"
                            />
                            <span className="absolute bottom-1 left-1 rounded-md bg-black/75 px-1.5 py-0.5 text-[10px] text-white backdrop-blur-sm">
                              {att.name}
                            </span>
                          </button>
                        ) : (
                          <div
                            key={att.id}
                            className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-[12px] ${
                              isUser
                                ? 'border-black/15 bg-black/[0.07] text-black'
                                : 'border-white/[0.1] bg-black/40 text-neutral-200'
                            }`}
                          >
                            <FileText className="h-4 w-4 shrink-0 opacity-75" />
                            <div className="min-w-0">
                              <p className="max-w-[160px] truncate font-medium">{att.name}</p>
                              <p className="text-[10.5px] opacity-70">{att.sizeLabel}</p>
                            </div>
                            {att.dataUrl && (
                              <a
                                href={att.dataUrl}
                                download={att.name}
                                aria-label={`Скачать ${att.name}`}
                                className="ml-1 rounded-md p-1 hover:bg-black/10"
                              >
                                <Download className="h-3.5 w-3.5" />
                              </a>
                            )}
                          </div>
                        )
                      )}
                    </div>
                  )}

                  {msg.text && <p className="whitespace-pre-wrap">{msg.text}</p>}
                </div>
                <span className="mt-1 px-1 font-mono text-[10.5px] text-neutral-500">
                  {isUser ? profile.name.split(/\s+/)[0] : 'Поддержка Vesper'} ·{' '}
                  {formatMessageTime(msg.createdAt)}
                </span>
              </div>
            );
          })}

          {sending && (
            <div className="flex items-start">
              <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-md border border-white/[0.09] bg-white/[0.05] px-4 py-3 text-[13px] text-neutral-300">
                <Loader2 className="h-4 w-4 animate-spin text-white" />
                <span>Поддержка изучает ваш запрос...</span>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-[12.5px] text-rose-200">
              {errorMsg}
            </div>
          )}

          <div ref={chatEndRef} />
        </div>

        {/* Quick Prompts */}
        <div className="flex items-center gap-2 overflow-x-auto border-t border-white/[0.07] bg-white/[0.015] px-4 py-2.5 no-scrollbar">
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={sending}
              onClick={() => handleSend(q)}
              className="shrink-0 rounded-lg border border-white/[0.09] bg-white/[0.04] px-2.5 py-1 text-[11.5px] text-neutral-300 transition-colors hover:border-white/[0.2] hover:bg-white/[0.09] hover:text-white active:scale-[0.98] disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>

        {/* Pending Attachments Preview */}
        {pendingAttachments.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.08] bg-black/40 px-4 py-2.5">
            {pendingAttachments.map((att) => (
              <div
                key={att.id}
                className="inline-flex items-center gap-2 rounded-xl border border-white/[0.12] bg-white/[0.06] px-2.5 py-1.5 text-[12px] text-neutral-100"
              >
                {att.isImage && att.dataUrl ? (
                  <img
                    src={att.dataUrl}
                    alt={att.name}
                    className="h-7 w-7 rounded-md object-cover"
                  />
                ) : (
                  <FileText className="h-4 w-4 text-neutral-300" />
                )}
                <span className="max-w-[140px] truncate">{att.name}</span>
                <span className="font-mono text-[10.5px] text-neutral-400">
                  {att.sizeLabel}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setPendingAttachments((prev) => prev.filter((item) => item.id !== att.id))
                  }
                  aria-label="Убрать вложение"
                  className="rounded-md p-0.5 text-neutral-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Composer */}
        <div className="border-t border-white/[0.08] bg-black/50 p-3.5">
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              void handleFilesSelected(e.target.files);
              e.target.value = '';
            }}
          />
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.doc,.docx,.txt,.csv,.zip,.png,.jpg,.jpeg,.webp"
            multiple
            className="hidden"
            onChange={(e) => {
              void handleFilesSelected(e.target.files);
              e.target.value = '';
            }}
          />

          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              title="Прикрепить скриншот или фото"
              aria-label="Прикрепить скриншот или фото"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.05] text-neutral-300 transition-colors hover:border-white/[0.2] hover:bg-white/[0.1] hover:text-white active:scale-[0.96]"
            >
              <ImagePlus className="h-4.5 w-4.5" />
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Прикрепить файл (PDF, DOCX, CSV)"
              aria-label="Прикрепить файл"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.05] text-neutral-300 transition-colors hover:border-white/[0.2] hover:bg-white/[0.1] hover:text-white active:scale-[0.96]"
            >
              <Paperclip className="h-4.5 w-4.5" />
            </button>

            <textarea
              rows={1}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSend();
                }
              }}
              placeholder="Напишите вопрос или прикрепите скриншот сайта клиента..."
              className="max-h-28 min-h-[40px] flex-1 resize-none rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 py-2.5 text-[13.5px] text-white placeholder:text-neutral-500 focus:border-white/30 focus:bg-white/[0.06] focus:outline-none"
            />

            <button
              type="button"
              disabled={sending || (!draft.trim() && pendingAttachments.length === 0)}
              onClick={() => void handleSend()}
              aria-label="Отправить сообщение"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-white px-4 text-[13px] font-semibold text-black transition-all hover:bg-neutral-200 active:scale-[0.97] disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">Отправить</span>
            </button>
          </div>
        </div>
      </section>

      {/* Image Lightbox Modal */}
      {lightboxSrc && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxSrc(null)}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
        >
          <button
            type="button"
            onClick={() => setLightboxSrc(null)}
            aria-label="Закрыть просмотр"
            className="absolute right-5 top-5 flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/60 text-white hover:bg-white/15"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={lightboxSrc}
            alt="Просмотр вложения"
            className="max-h-[85vh] max-w-[92vw] rounded-2xl border border-white/15 object-contain shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
};
