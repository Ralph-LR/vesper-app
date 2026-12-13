import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ShieldCheck, X } from 'lucide-react';

export type LegalDocType = 'privacy' | 'terms' | null;

interface LegalModalProps {
  docType: LegalDocType;
  onClose: () => void;
}

export const LegalModal: React.FC<LegalModalProps> = ({ docType, onClose }) => {
  useEffect(() => {
    if (!docType) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [docType, onClose]);

  return (
    <AnimatePresence>
      {docType && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={
            docType === 'privacy'
              ? 'Политика конфиденциальности (152-ФЗ)'
              : 'Пользовательское соглашение VesperX'
          }
          className="fixed inset-0 z-[130] flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/80 backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex max-h-[84vh] w-full max-w-[640px] flex-col overflow-hidden rounded-3xl border border-white/[0.1] bg-[#0A0A0E]/96 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_32px_90px_rgba(0,0,0,0.92)] backdrop-blur-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] px-6 py-4">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="h-4.5 w-4.5 text-neutral-300" />
                <h2 className="font-display text-[16.5px] font-semibold text-white">
                  {docType === 'privacy'
                    ? 'Политика конфиденциальности (152-ФЗ)'
                    : 'Пользовательское соглашение VesperX'}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Закрыть документ"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.04] text-neutral-400 transition-colors hover:bg-white/[0.1] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5 text-[13.5px] leading-relaxed text-neutral-300">
              {docType === 'privacy' ? (
                <>
                  <p>
                    Настоящая Политика конфиденциальности регулирует порядок обработки и защиты персональных данных пользователей платформы <strong className="text-white">VesperX</strong> в соответствии с Федеральным законом РФ № 152-ФЗ «О персональных данных».
                  </p>
                  <div>
                    <h3 className="font-display text-[14.5px] font-semibold text-white">
                      1. Состав обрабатываемых данных
                    </h3>
                    <p className="mt-1 text-neutral-400">
                      При регистрации и использовании VesperX обрабатываются только данные, которые пользователь указывает добровольно: имя, публичный псевдоним (@username), адрес электронной почты, город, специализация, загружаемые изображения профиля, а также публикуемые кейсы, статьи, скрипты и сообщения в чатах.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-display text-[14.5px] font-semibold text-white">
                      2. Цели обработки
                    </h3>
                    <p className="mt-1 text-neutral-400">
                      Данные используются исключительно для аутентификации аккаунта, отображения публичного профиля участника, синхронизации сделок, чатов, друзей и публикаций в облачном хранилище. VesperX не продаёт и не передаёт персональные данные третьим лицам в рекламных целях.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-display text-[14.5px] font-semibold text-white">
                      3. Права субъекта персональных данных
                    </h3>
                    <p className="mt-1 text-neutral-400">
                      Пользователь вправе в любой момент изменить данные профиля в разделе «Настройки», отозвать согласие на обработку персональных данных или запросить удаление аккаунта через раздел «Поддержка VesperX».
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <p>
                    Используя платформу <strong className="text-white">VesperX</strong>, вы принимаете условия настоящего Пользовательского соглашения.
                  </p>
                  <div>
                    <h3 className="font-display text-[14.5px] font-semibold text-white">
                      1. Открытый доступ Early Access
                    </h3>
                    <p className="mt-1 text-neutral-400">
                      На этапе Early Access все ключевые инструменты платформы — поиск по базе локального бизнеса, «Волна», скрипты, CRM-канбан, калькулятор КП, чаты, статьи и кейсы — предоставляются бесплатно и без искусственных ограничений.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-display text-[14.5px] font-semibold text-white">
                      2. Правила комьюнити и деловой этики
                    </h3>
                    <p className="mt-1 text-neutral-400">
                      Участники обязуются соблюдать деловую этику при общении с компаниями из открытых каталогов и в чатах VesperX, не распространять спам, вредоносные ссылки и контент, нарушающий законодательство РФ.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-display text-[14.5px] font-semibold text-white">
                      3. Ответственность за публикации
                    </h3>
                    <p className="mt-1 text-neutral-400">
                      Автор самостоятельно несёт ответственность за достоверность публикуемых кейсов, скриптов, статей и вложений. Администрация платформы оставляет за собой право модерировать материалы, нарушающие правила сервиса.
                    </p>
                  </div>
                </>
              )}
            </div>

            <div className="flex justify-end border-t border-white/[0.06] px-6 py-3.5">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-white px-4 py-2 text-[13px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98]"
              >
                Понятно
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
