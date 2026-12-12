import React, { useState } from 'react';
import { Download, PlusSquare, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'full';
  onNotify?: (message: string) => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'full',
  onNotify,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  if (isInstalled) return null;

  if (variant === 'compact' && !isInstallable && !isIOS) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted && onNotify) {
        onNotify('Vesper установлен как приложение');
      }
      return;
    }
    setShowGuideModal(true);
  };

  return (
    <>
      {variant === 'compact' ? (
        <button
          type="button"
          onClick={handleClick}
          title="Установить Vesper как приложение"
          className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/[0.12] bg-white/[0.06] px-3 text-[12px] font-medium text-neutral-200 transition-all hover:border-white/[0.22] hover:bg-white/[0.12] hover:text-white active:scale-[0.98]"
        >
          <Download className="h-3.5 w-3.5 text-white/80" />
          <span className="hidden xl:inline">Установить</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/[0.12] bg-white/[0.06] px-4 text-[13px] font-medium text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.1)] transition-all hover:border-white/[0.22] hover:bg-white/[0.12] active:scale-[0.98]"
        >
          <Smartphone className="h-4 w-4 text-neutral-300" />
          <span>Установить приложение (PWA)</span>
        </button>
      )}

      {showGuideModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Установка приложения Vesper"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 px-4 backdrop-blur-md"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            className="w-full max-w-[420px] rounded-3xl border border-white/[0.12] bg-[#0D0D10]/95 p-6 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.1),0_32px_90px_rgba(0,0,0,0.9)] backdrop-blur-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-[17px] font-semibold text-white">
                  Установить Vesper на устройство
                </h3>
                <p className="mt-1 text-[13px] text-neutral-400">
                  Быстрый запуск в отдельном окне и доступ к сохранённым сделкам без интернета.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                aria-label="Закрыть"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-400 hover:bg-white/[0.08] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-5 space-y-3 text-[13.5px] text-neutral-200">
                <li className="flex items-start gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] p-3">
                  <Share className="mt-0.5 h-4 w-4 shrink-0 text-white" />
                  <span>
                    Нажмите кнопку <strong>«Поделиться»</strong> в нижней панели Safari.
                  </span>
                </li>
                <li className="flex items-start gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] p-3">
                  <PlusSquare className="mt-0.5 h-4 w-4 shrink-0 text-white" />
                  <span>
                    Выберите <strong>«На экран „Домой“»</strong> и нажмите «Добавить».
                  </span>
                </li>
              </ol>
            ) : (
              <div className="mt-5 space-y-3 text-[13.5px] text-neutral-200">
                <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-3.5 leading-relaxed">
                  Откройте Vesper в новой вкладке Chrome, Edge или Яндекс Браузера и нажмите значок{' '}
                  <strong className="text-white">«Установить приложение»</strong> в правой части адресной строки.
                </div>
                <p className="text-[12px] text-neutral-400">
                  На iPhone и iPad используйте меню Safari «Поделиться → На экран „Домой“».
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="mt-5 inline-flex h-10 w-full items-center justify-center rounded-xl bg-white text-[13.5px] font-semibold text-black transition-colors hover:bg-neutral-200 active:scale-[0.98]"
            >
              Понятно
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-5 left-5 z-50 flex items-center gap-2 rounded-xl border border-white/[0.14] bg-[#0D0D10]/95 px-3.5 py-2 text-[12.5px] font-medium text-neutral-200 shadow-[0_14px_32px_rgba(0,0,0,0.8)] backdrop-blur-2xl"
    >
      <WifiOff className="h-4 w-4 shrink-0 text-amber-400" />
      <span>Нет сети · База и сделки работают офлайн</span>
    </div>
  );
};
