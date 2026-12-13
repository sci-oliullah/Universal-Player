import {
  FolderOpen,
  Info,
  ListVideo,
  PanelRightClose,
  PanelRightOpen,
  Settings,
} from 'lucide-react';
import { MediaTrack } from '../types/media';
import { PWAInstallButton } from './PWAInstallButton';

interface TopHeaderProps {
  activeTrack: MediaTrack | null;
  queueCount: number;
  isDesktopDrawerOpen: boolean;
  onToggleDesktopDrawer: () => void;
  onOpenMobileSheet: () => void;
  onOpenFilePicker: () => void;
  onOpenInspector: () => void;
  onOpenSettings: () => void;
}

export function TopHeader({
  activeTrack,
  queueCount,
  isDesktopDrawerOpen,
  onToggleDesktopDrawer,
  onOpenMobileSheet,
  onOpenFilePicker,
  onOpenInspector,
  onOpenSettings,
}: TopHeaderProps) {
  const isHdr = activeTrack
    ? !['SDR', 'sRGB'].includes(activeTrack.colorSpace)
    : true;

  return (
    <header className="sticky top-0 z-30 pt-safe w-full crystal-glass-header">
      <div className="min-h-[56px] sm:min-h-[62px] py-1.5 px-3 sm:px-5 px-safe flex items-center justify-between gap-2 sm:gap-3">
        {/* Left: Custom Brand Logo (Premium Blue), Carbon 01 Version Badge (Pink), & Attribution */}
        <div className="flex items-center gap-2.5 min-w-0 shrink-0">
          <div
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg crystal-glass border-[#0EA5E9]/45 flex items-center justify-center shrink-0 shadow-[0_0_16px_rgba(14,165,233,0.24)]"
            aria-hidden="true"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <rect
                x="2.75"
                y="4.75"
                width="18.5"
                height="14.5"
                rx="3"
                stroke="#38BDF8"
                strokeWidth="1.8"
              />
              <path d="M10 9.25L15.25 12L10 14.75V9.25Z" fill="#F8FAFC" />
            </svg>
          </div>

          <div className="min-w-0 flex flex-col justify-center">
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="text-sm sm:text-base font-extrabold tracking-tight text-[#38BDF8] leading-none">
                Universal Player
              </span>
              <span className="inline-flex items-center px-1.5 py-0.5 rounded border border-[#FF2E93]/55 bg-[#FF2E93]/15 text-[10px] sm:text-[11px] font-bold tracking-wide text-[#FF2E93] leading-none">
                Carbon 01
              </span>
            </div>
            <span className="text-[11px] sm:text-xs font-medium text-zinc-300/85 leading-tight mt-0.5 truncate">
              Founded by Oli Ullah
            </span>
          </div>
        </div>

        {/* Center: Clickable Media Format Status Pill -> Opens Media Inspector */}
        <button
          type="button"
          onClick={onOpenInspector}
          title="Inspect media stream details (I)"
          aria-label="Inspect active media format details"
          className="hidden xs:flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1.5 rounded-full crystal-glass hover:border-[#38BDF8]/50 hover:shadow-[0_0_16px_rgba(14,165,233,0.22)] font-mono text-[11px] sm:text-xs tabular-nums whitespace-nowrap shrink-0 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
        >
          <span className="px-1.5 py-0.5 rounded bg-[#0EA5E9]/20 border border-[#38BDF8]/45 text-[#38BDF8] font-bold leading-none">
            {activeTrack ? activeTrack.resolution : '64K'}
          </span>
          <span className="text-zinc-500" aria-hidden="true">
            •
          </span>
          <span className={isHdr ? 'text-sky-300 font-semibold' : 'text-zinc-300'}>
            {activeTrack
              ? activeTrack.mediaType === 'image'
                ? 'PHOTO'
                : activeTrack.colorSpace
              : 'HDR10'}
          </span>
          <span className="hidden md:inline text-zinc-500" aria-hidden="true">
            •
          </span>
          <span className="hidden md:inline text-zinc-200">
            {activeTrack ? activeTrack.codec : 'HEVC'}
          </span>
        </button>

        {/* Right: Actions */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          {/* Smart PWA Install Button */}
          <PWAInstallButton variant="header" />

          {/* Desktop Drawer Toggle */}
          <button
            type="button"
            onClick={onToggleDesktopDrawer}
            className="hidden lg:inline-flex items-center gap-2 h-9 px-3 rounded-lg text-xs font-medium text-zinc-200 hover:text-white crystal-glass hover:border-[#38BDF8]/45 transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
            aria-expanded={isDesktopDrawerOpen}
            aria-label={isDesktopDrawerOpen ? 'Collapse playlist drawer' : 'Expand playlist drawer'}
          >
            {isDesktopDrawerOpen ? (
              <PanelRightClose className="w-4 h-4 text-[#38BDF8]" />
            ) : (
              <PanelRightOpen className="w-4 h-4 text-[#38BDF8]" />
            )}
            <span>Queue</span>
            <span className="font-mono text-[11px] text-sky-300 tabular-nums">{queueCount}</span>
          </button>

          {/* Mobile/Tablet Queue Sheet Trigger */}
          <button
            type="button"
            onClick={onOpenMobileSheet}
            className="lg:hidden inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-2 rounded-lg text-xs font-medium text-zinc-200 hover:text-white hover:bg-white/[0.08] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
            aria-label={`Open playlist (${queueCount} items)`}
          >
            <ListVideo className="w-4 h-4 text-[#38BDF8]" />
            <span className="font-mono text-xs tabular-nums">{queueCount}</span>
          </button>

          {/* Open File Primary Button */}
          <button
            type="button"
            onClick={onOpenFilePicker}
            className="inline-flex items-center justify-center gap-2 min-h-[40px] sm:min-h-[38px] px-3 sm:px-4 rounded-lg bg-[#0EA5E9] hover:bg-[#0284C7] text-white text-xs sm:text-sm font-semibold shadow-[0_0_18px_rgba(14,165,233,0.38)] transition-all whitespace-nowrap shrink-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
          >
            <FolderOpen className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">Open File</span>
            <span className="sm:hidden">Open</span>
          </button>

          {/* Media Inspector Button */}
          <button
            type="button"
            onClick={onOpenInspector}
            className="hidden sm:inline-flex items-center justify-center min-h-[38px] min-w-[38px] rounded-lg text-zinc-200 hover:text-[#38BDF8] crystal-glass hover:border-[#38BDF8]/45 transition-all shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
            aria-label="Open media inspector"
            title="Media Inspector (I)"
          >
            <Info className="w-[18px] h-[18px]" />
          </button>

          {/* Settings Button */}
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] rounded-lg text-zinc-200 hover:text-[#38BDF8] crystal-glass hover:border-[#38BDF8]/45 transition-all shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
            aria-label="Open player settings"
            title="Settings"
          >
            <Settings className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
          </button>
        </div>
      </div>
    </header>
  );
}
