import {
  AudioWaveform,
  Film,
  Image as ImageIcon,
  Info,
  Keyboard,
  Layers,
  Maximize2,
  RotateCcw,
  Sliders,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import React, { useState } from 'react';
import {
  HdrToneMappingMode,
  PlayerSettings,
  SlideshowIntervalSeconds,
  SubtitleFontSize,
  SubtitleSettings,
  VisualAdjustments,
} from '../types/media';
import { AUDIO_PROFILES } from '../utils/audioEngine';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsModalProps {
  isOpen: boolean;
  settings: PlayerSettings;
  subtitleSettings: SubtitleSettings;
  onUpdateSettings: (next: Partial<PlayerSettings>) => void;
  onUpdateVisualAdjustments: (patch: Partial<VisualAdjustments>) => void;
  onResetVisualAdjustments: () => void;
  onResetAudioSettings: () => void;
  onUpdateSubtitleSettings: (patch: Partial<SubtitleSettings>) => void;
  onResetDemoQueue: () => void;
  onResetAllAppData: () => void;
  onClose: () => void;
}

type SettingsTab = 'general' | 'visual' | 'controls' | 'about';

const TONE_MODES: { value: HdrToneMappingMode; label: string; desc: string }[] = [
  { value: 'auto', label: 'Auto', desc: 'Balanced' },
  { value: 'vivid', label: 'Vivid HDR', desc: 'High Contrast' },
  { value: 'cinema-soft', label: 'Cinema Soft', desc: 'Filmic Warm' },
  { value: 'reference', label: 'Reference', desc: 'D65 Studio' },
];

const SUBTITLE_SIZES: { value: SubtitleFontSize; label: string }[] = [
  { value: 'small', label: 'Small' },
  { value: 'medium', label: 'Medium' },
  { value: 'large', label: 'Large' },
];

const SLIDESHOW_INTERVALS: SlideshowIntervalSeconds[] = [3, 5, 8, 12, 15];

export function SettingsModal({
  isOpen,
  settings,
  subtitleSettings,
  onUpdateSettings,
  onUpdateVisualAdjustments,
  onResetVisualAdjustments,
  onResetAudioSettings,
  onUpdateSubtitleSettings,
  onResetDemoQueue,
  onResetAllAppData,
  onClose,
}: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>('general');
  const [confirmResetAll, setConfirmResetAll] = useState(false);

  if (!isOpen) return null;

  const activeAudioProfile =
    AUDIO_PROFILES.find((p) => p.id === settings.audioSettings.profile) || AUDIO_PROFILES[0];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Player Settings"
    >
      {/* Backdrop */}
      <div
        onClick={() => {
          setConfirmResetAll(false);
          onClose();
        }}
        className="absolute inset-0 bg-black/70"
        aria-hidden="true"
      />

      {/* Dialog / Bottom Sheet */}
      <div className="relative z-10 w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl crystal-glass-modal overflow-hidden pb-safe">
        {/* Mobile grab handle */}
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-white/25" aria-hidden="true" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.14]">
          <div>
            <h2 className="text-base font-semibold text-zinc-100">Settings</h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Playback, Studio Audio, tone-mapping, shortcuts, and offline preferences
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setConfirmResetAll(false);
              onClose();
            }}
            aria-label="Close settings"
            className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.1] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Section Tabs */}
        <div className="px-5 pt-3 pb-2 border-b border-white/[0.1] flex items-center gap-1.5 overflow-x-auto">
          <TabButton
            active={activeTab === 'general'}
            onClick={() => setActiveTab('general')}
            label="General"
          />
          <TabButton
            active={activeTab === 'visual'}
            onClick={() => setActiveTab('visual')}
            label="Audio & Visual"
            icon={<Sliders className="w-3.5 h-3.5" />}
          />
          <TabButton
            active={activeTab === 'controls'}
            onClick={() => setActiveTab('controls')}
            label="Shortcuts & Touch"
            icon={<Keyboard className="w-3.5 h-3.5" />}
          />
          <TabButton
            active={activeTab === 'about'}
            onClick={() => setActiveTab('about')}
            label="About"
            icon={<Info className="w-3.5 h-3.5" />}
          />
        </div>

        {/* Body */}
        <div className="p-5 space-y-5 max-h-[65vh] overflow-y-auto cinema-scroll">
          {activeTab === 'general' && (
            <>
              {/* Install App Banner / Status */}
              <PWAInstallButton variant="panel" />

              {/* Default Volume Slider */}
              <div className="p-3.5 rounded-xl crystal-glass">
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="font-medium text-zinc-200">Default Volume</span>
                  <span className="font-mono text-sky-300 tabular-nums">
                    {settings.defaultVolume}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={settings.defaultVolume}
                  onChange={(e) =>
                    onUpdateSettings({ defaultVolume: Number(e.target.value) })
                  }
                  aria-label="Default volume percentage"
                  className="w-full h-1.5 accent-[#0EA5E9] cursor-pointer"
                />
              </div>

              {/* Photo Slideshow Interval */}
              <div className="p-3.5 rounded-xl crystal-glass">
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="font-medium text-zinc-200">Photo Slideshow Interval</span>
                  <span className="font-mono text-sky-300 tabular-nums">
                    {settings.slideshowIntervalSeconds}s per photo
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {SLIDESHOW_INTERVALS.map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => onUpdateSettings({ slideshowIntervalSeconds: sec })}
                      className={`min-h-[36px] rounded-lg font-mono text-xs font-medium transition-colors ${
                        settings.slideshowIntervalSeconds === sec
                          ? 'bg-[#0EA5E9]/20 text-sky-200 border border-[#38BDF8]/55'
                          : 'bg-white/[0.04] text-zinc-400 hover:text-zinc-100 border border-white/[0.1]'
                      }`}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>
              </div>

              {/* Toggle Rows */}
              <div className="space-y-2 border-t border-white/[0.1] pt-3">
                <ToggleRow
                  label="Auto-Play Next in Queue"
                  description="Advance automatically when a video or slideshow interval finishes"
                  checked={settings.autoPlayNext}
                  onChange={(val) => onUpdateSettings({ autoPlayNext: val })}
                />

                <ToggleRow
                  label="Resume Playback Position"
                  description="Remember your video timestamp across sessions and reloads"
                  checked={settings.resumePosition}
                  onChange={(val) => onUpdateSettings({ resumePosition: val })}
                />

                <ToggleRow
                  label="Cinema Ambient Glow"
                  description="Soft radial stage aura behind the 16:9 viewport"
                  checked={settings.cinemaAmbientGlow}
                  onChange={(val) => onUpdateSettings({ cinemaAmbientGlow: val })}
                />

                <ToggleRow
                  label="Hardware Media Decoding"
                  description="Prefer GPU-accelerated 10/12-bit pipeline for 1K–64K+ streams"
                  checked={settings.hardwareAcceleration}
                  onChange={(val) => onUpdateSettings({ hardwareAcceleration: val })}
                />
              </div>
            </>
          )}

          {activeTab === 'visual' && (
            <>
              {/* Studio Audio Profile Summary */}
              <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl crystal-glass">
                <div className="flex items-center gap-2.5 min-w-0">
                  <AudioWaveform className="w-4 h-4 text-[#38BDF8] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-zinc-100">
                      Studio Audio Engine · {activeAudioProfile.label}
                    </p>
                    <p className="text-[11px] font-mono text-sky-300/90 tabular-nums truncate">
                      Pre-Amp {settings.audioSettings.preAmpPercent}% · Balance{' '}
                      {settings.audioSettings.balance === 0
                        ? 'Center'
                        : settings.audioSettings.balance < 0
                        ? `L${Math.abs(settings.audioSettings.balance)}`
                        : `R${settings.audioSettings.balance}`}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onResetAudioSettings}
                  className="min-h-[34px] px-2.5 rounded-lg bg-[#0EA5E9]/15 hover:bg-[#0EA5E9]/25 border border-[#38BDF8]/40 text-xs font-medium text-sky-200 whitespace-nowrap shrink-0 transition-colors"
                >
                  Reset Audio
                </button>
              </div>

              {/* HDR Tone Mapping Selector */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-medium text-zinc-300">
                    HDR Tone Mapping Profile
                  </label>
                  <button
                    type="button"
                    onClick={onResetVisualAdjustments}
                    className="text-xs text-[#38BDF8] hover:text-sky-200 transition-colors"
                  >
                    Reset Visuals
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl crystal-glass">
                  {TONE_MODES.map((mode) => {
                    const selected = settings.hdrToneMapping === mode.value;
                    return (
                      <button
                        key={mode.value}
                        type="button"
                        onClick={() => onUpdateSettings({ hdrToneMapping: mode.value })}
                        className={`min-h-[44px] px-2.5 py-2 rounded-lg text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9] ${
                          selected
                            ? 'bg-[#0EA5E9]/20 text-sky-200 border border-[#38BDF8]/55 shadow-[0_0_12px_rgba(14,165,233,0.2)]'
                            : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] border border-transparent'
                        }`}
                      >
                        <span className="block text-xs font-semibold">{mode.label}</span>
                        <span className="block text-[10px] opacity-75 mt-0.5">{mode.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Color Adjustments */}
              <div className="space-y-3 p-3.5 rounded-xl crystal-glass">
                <RangeRow
                  label="Brightness"
                  value={settings.visualAdjustments.brightness}
                  min={60}
                  max={140}
                  unit="%"
                  onChange={(v) => onUpdateVisualAdjustments({ brightness: v })}
                />
                <RangeRow
                  label="Contrast"
                  value={settings.visualAdjustments.contrast}
                  min={60}
                  max={140}
                  unit="%"
                  onChange={(v) => onUpdateVisualAdjustments({ contrast: v })}
                />
                <RangeRow
                  label="Saturation"
                  value={settings.visualAdjustments.saturation}
                  min={0}
                  max={160}
                  unit="%"
                  onChange={(v) => onUpdateVisualAdjustments({ saturation: v })}
                />
              </div>

              {/* Subtitle Defaults */}
              <div className="border-t border-white/[0.1] pt-4 space-y-3">
                <ToggleRow
                  label="Show Subtitles When Loaded"
                  description="Automatically display cues for .srt and .vtt files"
                  checked={subtitleSettings.enabled}
                  onChange={(val) => onUpdateSubtitleSettings({ enabled: val })}
                />

                <div>
                  <span className="block text-xs font-medium text-zinc-300 mb-2">
                    Default Subtitle Size
                  </span>
                  <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl crystal-glass">
                    {SUBTITLE_SIZES.map((sz) => (
                      <button
                        key={sz.value}
                        type="button"
                        onClick={() => onUpdateSubtitleSettings({ fontSize: sz.value })}
                        className={`min-h-[38px] rounded-lg text-xs font-medium transition-colors ${
                          subtitleSettings.fontSize === sz.value
                            ? 'bg-[#0EA5E9]/20 text-sky-200 border border-[#38BDF8]/50'
                            : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                        }`}
                      >
                        {sz.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}

          {activeTab === 'controls' && (
            <div className="space-y-5">
              {/* Desktop Keyboard Shortcuts */}
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200 mb-2.5">
                  <Keyboard className="w-4 h-4 text-[#38BDF8]" />
                  <span>Windows / Desktop Keyboard Shortcuts</span>
                </div>
                <div className="divide-y divide-white/[0.08] rounded-xl crystal-glass px-3.5">
                  <ShortcutRow action="Play / Pause / Slideshow" keys="Space" />
                  <ShortcutRow action="Seek ±5s (Video) / Prev & Next (Photo)" keys="← / →" />
                  <ShortcutRow action="Volume Up / Down" keys="↑ / ↓" />
                  <ShortcutRow action="Mute / Unmute" keys="M" />
                  <ShortcutRow action="Toggle Fullscreen" keys="F" />
                  <ShortcutRow action="Open Real-Time Media Inspector" keys="I" />
                  <ShortcutRow action="Toggle Playlist Drawer" keys="P" />
                  <ShortcutRow action="Close Modals / Sheets" keys="Esc" />
                </div>
              </div>

              {/* Mobile Touch Gestures */}
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200 mb-2.5">
                  <Smartphone className="w-4 h-4 text-[#38BDF8]" />
                  <span>Android / Touch Gestures</span>
                </div>
                <div className="divide-y divide-white/[0.08] rounded-xl crystal-glass px-3.5">
                  <ShortcutRow action="Show / Hide Playback HUD" keys="Single Tap" />
                  <ShortcutRow action="Rewind 10s (Video) / Prev (Photo)" keys="Double Tap Left" />
                  <ShortcutRow action="Forward 10s (Video) / Next (Photo)" keys="Double Tap Right" />
                  <ShortcutRow action="Pan Photo (When Zoomed > 100%)" keys="Drag Stage" />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'about' && (
            <div className="space-y-4">
              {/* Creator & Version Identity Card */}
              <div className="p-4 rounded-xl crystal-glass space-y-3.5">
                <div className="flex items-center gap-3">
                  <div
                    className="w-11 h-11 rounded-xl crystal-glass border-[#0EA5E9]/45 flex items-center justify-center shrink-0 shadow-[0_0_16px_rgba(14,165,233,0.24)]"
                    aria-hidden="true"
                  >
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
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

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-base font-extrabold tracking-tight text-[#38BDF8] leading-none">
                        Universal Player
                      </span>
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded border border-[#FF2E93]/55 bg-[#FF2E93]/15 text-[10px] font-bold tracking-wide text-[#FF2E93] leading-none">
                        Carbon 01
                      </span>
                    </div>
                    <p className="text-xs font-medium text-zinc-200 mt-1">
                      Founded by Oli Ullah
                    </p>
                  </div>
                </div>

                <dl className="divide-y divide-white/[0.08] border-t border-white/[0.1] pt-1 text-xs">
                  <div className="py-2 flex items-center justify-between gap-3">
                    <dt className="text-zinc-400">Creator &amp; Designer</dt>
                    <dd className="font-medium text-sky-200">Oli Ullah</dd>
                  </div>
                  <div className="py-2 flex items-center justify-between gap-3">
                    <dt className="text-zinc-400">Architecture</dt>
                    <dd className="font-mono text-[11px] text-zinc-200 text-right">
                      Windows · Android · Web PWA
                    </dd>
                  </div>
                </dl>

                <p className="text-xs text-zinc-300 leading-relaxed border-t border-white/[0.08] pt-3">
                  Built as a zero-blur transparent glass media studio and installable Progressive Web App with local-first privacy, OS file association support, and adaptive desktop/touch ergonomics.
                </p>
              </div>

              {/* What This App Does / Capabilities Summary */}
              <div>
                <h3 className="text-xs font-semibold text-zinc-200 mb-2">
                  What This App Does &amp; Core Capabilities
                </h3>
                <div className="divide-y divide-white/[0.08] rounded-xl crystal-glass px-3.5">
                  <CapabilityRow
                    icon={<Film className="w-4 h-4 text-[#38BDF8]" />}
                    title="Universal Video & Media Playback"
                    description="Plays wide-ranging video formats (including HEVC/4K HDR and beyond) with precision scrubbing, speed control, PiP, fullscreen, keyboard shortcuts, and mobile touch gestures."
                  />
                  <CapabilityRow
                    icon={<Maximize2 className="w-4 h-4 text-[#38BDF8]" />}
                    title="Ultra-High Resolution Awareness (1K–64K+)"
                    description="Detects and displays resolution tiers dynamically from 1K up to 8K, 16K, 32K, 64K, and custom dimensions, paired with a real-time Media Inspector."
                  />
                  <CapabilityRow
                    icon={<ImageIcon className="w-4 h-4 text-[#38BDF8]" />}
                    title="Dedicated Photo Studio & Editor"
                    description="Opens images in a tailored editing stage with crop, rotate/flip, tone & color sliders, studio presets, original comparison, and export."
                  />
                  <CapabilityRow
                    icon={<AudioWaveform className="w-4 h-4 text-[#38BDF8]" />}
                    title="Studio Audio & Subtitles"
                    description="Includes 5-band EQ, audio profiles, volume boost, and .srt / .vtt subtitle loading with timing sync."
                  />
                  <CapabilityRow
                    icon={<Layers className="w-4 h-4 text-[#38BDF8]" />}
                    title="Cross-Platform PWA & Persistence"
                    description="Installable on Windows and Android with offline shell caching and saved preferences/queue state."
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Maintenance Bar */}
        <div className="px-5 py-3.5 bg-[rgba(10,10,14,0.45)] border-t border-white/[0.14] flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              onResetDemoQueue();
              onClose();
            }}
            className="min-h-[38px] px-3 rounded-lg crystal-glass hover:border-[#38BDF8]/45 text-xs font-medium text-zinc-100 inline-flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span>Restore Demo Queue</span>
          </button>

          {!confirmResetAll ? (
            <button
              type="button"
              onClick={() => setConfirmResetAll(true)}
              className="min-h-[38px] px-3 rounded-lg bg-[#0EA5E9]/12 hover:bg-[#0EA5E9]/22 border border-[#38BDF8]/35 text-xs font-medium text-sky-200 inline-flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
            >
              <Trash2 className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span>Reset All App Data</span>
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setConfirmResetAll(false)}
                className="min-h-[38px] px-2.5 rounded-lg bg-white/[0.06] text-xs text-zinc-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetAllAppData();
                  setConfirmResetAll(false);
                  onClose();
                }}
                className="min-h-[38px] px-3 rounded-lg bg-[#0EA5E9] hover:bg-[#0284C7] text-xs font-semibold text-white transition-colors"
              >
                Confirm Reset
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  label,
  icon,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  icon?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-[36px] px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9] ${
        active
          ? 'bg-[#0EA5E9]/20 text-sky-200 border border-[#38BDF8]/50 shadow-[0_0_12px_rgba(14,165,233,0.2)]'
          : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] border border-transparent'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="w-full min-h-[48px] flex items-center justify-between gap-4 text-left py-1.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
    >
      <div className="min-w-0">
        <p className="text-sm font-medium text-zinc-200">{label}</p>
        <p className="text-xs text-zinc-400">{description}</p>
      </div>
      <span
        className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border transition-colors ${
          checked
            ? 'bg-[#0EA5E9] border-sky-300 shadow-[0_0_12px_rgba(14,165,233,0.45)]'
            : 'bg-white/[0.08] border-white/[0.16]'
        }`}
      >
        <span
          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform mt-[1px] ${
            checked ? 'translate-x-[21px]' : 'translate-x-[1px]'
          }`}
        />
      </span>
    </button>
  );
}

function RangeRow({
  label,
  value,
  min,
  max,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  onChange: (next: number) => void;
}) {
  return (
    <div>
      <div className="flex items-center justify-between text-xs mb-1">
        <span className="text-zinc-300">{label}</span>
        <span className="font-mono text-sky-300 tabular-nums">
          {value}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label={label}
        className="w-full h-1.5 accent-[#0EA5E9] cursor-pointer"
      />
    </div>
  );
}

function ShortcutRow({ action, keys }: { action: string; keys: string }) {
  return (
    <div className="py-2.5 flex items-center justify-between gap-3 text-xs">
      <span className="text-zinc-300">{action}</span>
      <kbd className="px-2 py-0.5 rounded-md bg-white/[0.07] border border-white/[0.16] font-mono text-[11px] text-zinc-100 whitespace-nowrap shrink-0">
        {keys}
      </kbd>
    </div>
  );
}

function CapabilityRow({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="py-3 flex items-start gap-3">
      <div className="w-7 h-7 rounded-lg bg-[#0EA5E9]/12 border border-[#38BDF8]/30 flex items-center justify-center shrink-0 mt-0.5">
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-xs font-semibold text-zinc-100">{title}</p>
        <p className="text-xs text-zinc-400 leading-relaxed mt-0.5">{description}</p>
      </div>
    </div>
  );
}
