import { Download, Share, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWA';

interface PWAInstallButtonProps {
  variant?: 'header' | 'panel';
}

export function PWAInstallButton({ variant = 'header' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  if (isInstalled) {
    if (variant === 'panel') {
      return (
        <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-400/30">
          <div>
            <p className="text-sm font-medium text-emerald-200">Installed as Standalone App</p>
            <p className="text-xs text-emerald-300/80">Offline cache and OS file handling active</p>
          </div>
        </div>
      );
    }
    return null;
  }

  if (isInstallable) {
    if (variant === 'panel') {
      return (
        <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#0EA5E9]/10 border border-[#38BDF8]/35 shadow-[0_0_20px_rgba(14,165,233,0.14)]">
          <div>
            <p className="text-sm font-medium text-sky-100">Install Desktop / Mobile App</p>
            <p className="text-xs text-sky-200/80">
              Launch standalone with offline support & file associations
            </p>
          </div>
          <button
            type="button"
            onClick={() => void install()}
            className="min-h-[40px] px-3.5 rounded-lg bg-[#0EA5E9] hover:bg-[#0284C7] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-[0_0_16px_rgba(14,165,233,0.4)] transition-all shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Install App</span>
          </button>
        </div>
      );
    }

    return (
      <button
        type="button"
        onClick={() => void install()}
        title="Install Universal Player — Carbon 01 as an app"
        className="inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-[38px] px-2.5 sm:px-3 rounded-lg bg-[#0EA5E9]/15 hover:bg-[#0EA5E9]/25 border border-[#38BDF8]/45 text-sky-200 text-xs font-semibold transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
      >
        <Download className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
        <span className="hidden md:inline">Install App</span>
      </button>
    );
  }

  if (isIOS || variant === 'panel') {
    return (
      <>
        {variant === 'panel' ? (
          <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl crystal-glass">
            <div>
              <p className="text-sm font-medium text-zinc-100">
                {isIOS ? 'Install on iPhone / iPad' : 'Install as Standalone App'}
              </p>
              <p className="text-xs text-zinc-400">
                {isIOS
                  ? 'Add to Home Screen via Safari Share menu'
                  : 'Use your browser menu to install for offline playback'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowGuideModal(true)}
              className="min-h-[38px] px-3 rounded-lg bg-[#0EA5E9]/15 hover:bg-[#0EA5E9]/25 border border-[#38BDF8]/40 text-xs font-medium text-sky-200 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
            >
              How to Install
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowGuideModal(true)}
            title="Install on iOS"
            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-[38px] px-2.5 rounded-lg crystal-glass hover:border-[#38BDF8]/45 text-zinc-200 text-xs font-medium transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
          >
            <Share className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
            <span className="hidden sm:inline">Install</span>
          </button>
        )}

        {showGuideModal && (
          <div
            className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Install Universal Player — Carbon 01"
          >
            <div
              onClick={() => setShowGuideModal(false)}
              className="absolute inset-0 bg-black/70"
              aria-hidden="true"
            />
            <div className="relative z-10 w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl crystal-glass-modal p-5 pb-safe">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h3 className="text-base font-semibold text-zinc-100">
                  {isIOS ? 'Install on iOS / iPadOS' : 'Install Universal Player — Carbon 01'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGuideModal(false)}
                  aria-label="Close install instructions"
                  className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.08]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {isIOS ? (
                <ol className="space-y-2 text-xs sm:text-sm text-zinc-300 leading-relaxed list-decimal list-inside">
                  <li>
                    Tap the <strong className="text-white">Share</strong> icon in the Safari toolbar.
                  </li>
                  <li>
                    Scroll down and select{' '}
                    <strong className="text-white">Add to Home Screen</strong>.
                  </li>
                  <li>
                    Tap <strong className="text-white">Add</strong> to launch in standalone mode.
                  </li>
                </ol>
              ) : (
                <ol className="space-y-2 text-xs sm:text-sm text-zinc-300 leading-relaxed list-decimal list-inside">
                  <li>
                    Open your browser menu (<strong className="text-white">⋮</strong> or{' '}
                    <strong className="text-white">⋯</strong>) or click the address-bar install icon.
                  </li>
                  <li>
                    Choose <strong className="text-white">Install Universal Player — Carbon 01</strong>.
                  </li>
                  <li>
                    Installed Windows & Android apps support offline launch and local file handling.
                  </li>
                </ol>
              )}
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl bg-[#0EA5E9] hover:bg-[#0284C7] text-white text-xs font-semibold shadow-[0_0_16px_rgba(14,165,233,0.35)] transition-colors"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
