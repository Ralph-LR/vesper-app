import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { VesperLogo } from './VesperLogo';

export type LegalDocType = 'privacy' | 'terms' | 'pdn' | null;

interface LegalModalProps {
  docType: LegalDocType;
  onClose: () => void;
}

const DOC_TITLES: Record<Exclude<LegalDocType, null>, string> = {
  privacy: 'Политика конфиденциальности',
  terms: 'Пользовательское соглашение VesperX',
  pdn: 'Обработка персональных данных (152-ФЗ)',
};

export const LegalModal: React.FC<LegalModalProps> = ({ docType, onClose }) => {
  useEffect(() => {
    if (!docType) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [docType, onClose]);

  const title = docType ? DOC_TITLES[docType] : '';

  return (
    <AnimatePresence>
      {docType && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title}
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
                <VesperLogo size="xs" />
                <h2 className="font-display text-[16.5px] font-semibold text-white">
                  {title}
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
              {docType === 'privacy' && (
                <>
                  <p>
                    Настоящая Политика конфиденциальности регулирует порядок сбора, хранения, обработки и защиты персональных данных пользователей платформы <strong className="text-white">VesperX</strong> в соответствии с Федеральным законом РФ от 27.07.2006 № 152-ФЗ «О персональных данных».
                  </p>
                  <div>
                    <h3 className="font-display text-[14.5px] font-semibold text-white">
                      1. Состав обрабатываемых данных
                    </h3>
                    <p className="mt-1 text-neutral-400">
                      При регистрации и использовании VesperX обрабатываются только данные, которые пользователь предоставляет добровольно: имя, адрес электронной почты, публичный псевдоним (@username), город, специализация, загружаемые изображения профиля, а также публикуемые кейсы, статьи, скрипты и сообщения.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-display text-[14.5px] font-semibold text-white">
                      2. Цели обработки и защита данных
                    </h3>
                    <p className="mt-1 text-neutral-400">
                      Данные используются исключительно для аутентификации аккаунта, отображения публичного профиля участника и синхронизации рабочего пространства (избранных компаний, CRM-сделок и публикаций). VesperX не продаёт и не передаёт персональные данные третьим лицам в рекламных целях.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-display text-[14.5px] font-semibold text-white">
                      3. Хранение и права пользователя
                    </h3>
                    <p className="mt-1 text-neutral-400">
                      Пользователь вправе в любой момент обновить данные в разделе «Настройки», запросить выгрузку или полное удаление аккаунта и связанных персональных данных через раздел «Поддержка VesperX».
                    </p>
                  </div>
                </>
              )}

              {docType === 'terms' && (
                <>
                  <p>
                    Регистрируясь и используя платформу <strong className="text-white">VesperX</strong>, вы подтверждаете согласие с условиями настоящего Пользовательского соглашения.
                  </p>
                  <div>
                    <h3 className="font-display text-[14.5px] font-semibold text-white">
                      1. Открытый доступ Early Access
                    </h3>
                    <p className="mt-1 text-neutral-400">
                      На этапе Early Access ключевые инструменты платформы — поиск локального бизнеса РФ, скрипты, CRM-канбан, калькулятор КП, личные сообщения и приватные группы, документы и кейсы — предоставляются на открытых условиях без скрытых списаний.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-display text-[14.5px] font-semibold text-white">
                      2. Правила комьюнити и деловой этики
                    </h3>
                    <p className="mt-1 text-neutral-400">
                      Участники обязуются соблюдать деловую этику при взаимодействии с представителями компаний из открытых каталогов и в личных сообщениях VesperX, не распространять массовый спам, вредоносные ссылки и материалы, нарушающие законодательство РФ.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-display text-[14.5px] font-semibold text-white">
                      3. Ответственность за публикации и аккаунт
                    </h3>
                    <p className="mt-1 text-neutral-400">
                      Пользователь самостоятельно отвечает за сохранность пароля и достоверность публикуемых кейсов, скриптов и статей. Администрация VesperX оставляет за собой право ограничивать доступ к материалам, нарушающим правила сервиса.
                    </p>
                  </div>
                </>
              )}

              {docType === 'pdn' && (
                <>
                  <p>
                    Настоящее Согласие на обработку персональных данных оформлено в соответствии с требованиями Федерального закона РФ от 27.07.2006 № 152-ФЗ «О персональных данных» при создании учётной записи на платформе <strong className="text-white">VesperX</strong>.
                  </p>
                  <div>
                    <h3 className="font-display text-[14.5px] font-semibold text-white">
                      1. Перечень персональных данных
                    </h3>
                    <p className="mt-1 text-neutral-400">
                      Субъект персональных данных предоставляет согласие на обработку следующих сведений: имя (или псевдоним), адрес электронной почты (Email), а также дополнительных данных, добровольно добавляемых пользователем в настройках профиля (город, специализация, ссылки на портфолио и контакты).
                    </p>
                  </div>
                  <div>
                    <h3 className="font-display text-[14.5px] font-semibold text-white">
                      2. Действия с персональными данными и цели
                    </h3>
                    <p className="mt-1 text-neutral-400">
                      Обработка включает сбор, запись, систематизацию, хранение, уточнение (обновление, изменение), использование, обезличивание, блокирование и удаление данных с использованием средств автоматизации исключительно для предоставления доступа к сервису VesperX и технической поддержки пользователей.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-display text-[14.5px] font-semibold text-white">
                      3. Срок действия и порядок отзыва согласия
                    </h3>
                    <p className="mt-1 text-neutral-400">
                      Согласие действует с момента регистрации до достижения целей обработки либо до момента его отзыва пользователем. Отзыв согласия осуществляется путём направления обращения в службу поддержки платформы или удаления учётной записи.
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
                Закрыть
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
