import {
  AlertCircle,
  Captions,
  CheckCircle2,
  Cpu,
  Film,
  Image as ImageIcon,
  Info,
  X,
} from 'lucide-react';
import {
  formatDuration,
  formatFileSize,
  getResolutionTierLabel,
} from '../data/demoTracks';
import {
  AspectFitMode,
  MediaTrack,
  PlaybackSpeed,
  PlayerSettings,
  SubtitleSettings,
  SubtitleTrack,
} from '../types/media';

interface MediaInspectorModalProps {
  isOpen: boolean;
  track: MediaTrack | null;
  settings: PlayerSettings;
  playbackSpeed: PlaybackSpeed;
  aspectFit: AspectFitMode;
  subtitleTrack: SubtitleTrack | null;
  subtitleSettings: SubtitleSettings;
  onLoadSubtitleFile: () => void;
  onClose: () => void;
}

export function MediaInspectorModal({
  isOpen,
  track,
  settings,
  playbackSpeed,
  aspectFit,
  subtitleTrack,
  subtitleSettings,
  onLoadSubtitleFile,
  onClose,
}: MediaInspectorModalProps) {
  if (!isOpen) return null;

  const isImage = track?.mediaType === 'image';
  const capability =
    track?.playbackCapability ||
    (isImage
      ? 'Native Image Renderer'
      : track?.sourceType === 'demo'
      ? 'Hardware Accelerated'
      : settings.hardwareAcceleration
      ? 'Browser Native'
      : 'Browser Native');

  const isHdr = track ? !['SDR', 'sRGB'].includes(track.colorSpace) : false;
  const dimensionsText =
    track?.width && track?.height
      ? `${track.width.toLocaleString()} × ${track.height.toLocaleString()} (${track.resolution})`
      : track?.resolution || '—';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Real-Time Media Inspector"
    >
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/70"
        aria-hidden="true"
      />

      <div className="relative z-10 w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl crystal-glass-modal overflow-hidden pb-safe">
        {/* Mobile grab handle */}
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-white/25" aria-hidden="true" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.14]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#0EA5E9]/15 border border-[#38BDF8]/40 flex items-center justify-center shrink-0 shadow-[0_0_12px_rgba(14,165,233,0.22)]">
              <Info className="w-4 h-4 text-[#38BDF8]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-zinc-100 truncate">
                Media Inspector
              </h2>
              <p className="text-xs text-zinc-400 truncate">
                {isImage
                  ? 'Real-time photo dimensions, format & pipeline details'
                  : 'Real-time stream & uncapped 1K–64K+ pipeline telemetry'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close media inspector"
            className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.1] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        {!track ? (
          <div className="p-8 text-center">
            <div className="w-12 h-12 rounded-xl crystal-glass flex items-center justify-center mx-auto mb-3">
              <Film className="w-5 h-5 text-[#38BDF8]" />
            </div>
            <p className="text-sm font-medium text-zinc-200">No active media loaded</p>
            <p className="text-xs text-zinc-400 mt-1">
              Open a local video or photo file, or launch the demo reel to inspect properties.
            </p>
          </div>
        ) : (
          <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto cinema-scroll">
            {/* Active Playback Capability & Tier Banner */}
            <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl crystal-glass">
              <div className="flex items-center gap-2.5 min-w-0">
                {isImage ? (
                  <ImageIcon className="w-4 h-4 text-[#38BDF8] shrink-0" />
                ) : capability === 'Hardware Accelerated' ? (
                  <Cpu className="w-4 h-4 text-[#38BDF8] shrink-0" />
                ) : capability === 'Browser Native' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-sky-300 shrink-0" />
                )}
                <div className="min-w-0">
                  <p className="text-xs text-zinc-400">
                    {isImage ? 'Image Pipeline' : 'Playback Capability'}
                  </p>
                  <p className="text-sm font-medium text-zinc-100 truncate">{capability}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="px-2 py-0.5 rounded bg-[#0EA5E9]/20 border border-[#38BDF8]/50 font-mono text-xs font-bold text-sky-200 tabular-nums">
                  {track.resolution}
                </span>
                <span className="font-mono text-xs text-zinc-300 tabular-nums">
                  {isImage
                    ? `Photo · ${aspectFit === '16:9' ? '16:9' : aspectFit === 'fill' ? 'Fill' : 'Fit'}`
                    : `${playbackSpeed}x · ${aspectFit === '16:9' ? '16:9' : aspectFit === 'fill' ? 'Fill' : 'Fit'}`}
                </span>
              </div>
            </div>

            {/* Technical Metadata Grid */}
            <dl className="divide-y divide-white/[0.08] rounded-xl crystal-glass px-4">
              <InspectorRow
                label="File Name"
                value={track.fileName || track.title}
                mono
              />
              <InspectorRow
                label="Media Type"
                value={isImage ? 'Still Photo / Image' : 'Video Stream'}
              />
              <InspectorRow
                label="Resolution Tier"
                value={`${track.resolution} · ${getResolutionTierLabel(track.resolution)}`}
                accent
                mono
              />
              <InspectorRow
                label="Pixel Dimensions"
                value={dimensionsText}
                mono
              />
              <InspectorRow
                label="Aspect Ratio"
                value={track.aspectRatio || '16:9'}
                mono
              />
              {!isImage && (
                <InspectorRow
                  label="Frame Rate"
                  value={`${track.fps} fps`}
                  mono
                />
              )}
              <InspectorRow
                label={isImage ? 'Image Format & Container' : 'Video Codec & Container'}
                value={`${track.codec} · ${track.container || 'Media Container'}`}
                mono
              />
              <InspectorRow
                label={isImage ? 'Color Space' : 'Color Profile / HDR'}
                value={
                  isHdr
                    ? `${track.colorSpace} (${track.colorTransfer || 'BT.2020 / PQ'})`
                    : `${track.colorSpace} (${track.colorTransfer || 'BT.709 / sRGB'})`
                }
                accent={isHdr}
              />
              {!isImage && (
                <>
                  <InspectorRow
                    label="Bit Depth"
                    value={`${track.bitDepth}-bit`}
                    mono
                  />
                  <InspectorRow
                    label="Audio Channels"
                    value={track.audioChannels || 'Stereo (2.0)'}
                  />
                </>
              )}
              <InspectorRow
                label={isImage ? 'File Size' : 'Duration & Size'}
                value={
                  isImage
                    ? formatFileSize(track.sizeBytes) || 'Local Photo'
                    : track.sizeBytes
                    ? `${formatDuration(track.durationSeconds)} · ${formatFileSize(track.sizeBytes)}`
                    : formatDuration(track.durationSeconds)
                }
                mono
              />
            </dl>

            {/* Subtitle Track Section (Video mode) */}
            {!isImage && (
              <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl crystal-glass">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Captions className="w-4 h-4 text-[#38BDF8] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs text-zinc-400">Subtitles (.srt / .vtt)</p>
                    <p className="text-xs font-medium text-zinc-100 truncate">
                      {subtitleTrack
                        ? `${subtitleTrack.fileName} · ${subtitleTrack.cues.length} cues (${
                            subtitleSettings.enabled ? 'On' : 'Off'
                          })`
                        : 'No subtitle track loaded'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onLoadSubtitleFile}
                  className="min-h-[36px] px-3 rounded-lg bg-[#0EA5E9]/15 hover:bg-[#0EA5E9]/25 border border-[#38BDF8]/40 text-xs font-medium text-sky-200 whitespace-nowrap shrink-0 transition-colors"
                >
                  {subtitleTrack ? 'Replace' : 'Load .srt/.vtt'}
                </button>
              </div>
            )}

            {/* Desktop Shortcut Reference */}
            <div className="hidden sm:block pt-1">
              <p className="text-xs font-medium text-zinc-400 mb-2">Keyboard Shortcuts</p>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px] text-zinc-400">
                <ShortcutItem
                  keys="Space"
                  action={isImage ? 'Slideshow Play / Pause' : 'Play / Pause'}
                />
                <ShortcutItem
                  keys="← / →"
                  action={isImage ? 'Prev / Next Photo' : 'Seek -/+ 5s'}
                />
                <ShortcutItem keys="↑ / ↓" action="Volume" />
                <ShortcutItem keys="M" action="Mute / Unmute" />
                <ShortcutItem keys="F" action="Fullscreen" />
                <ShortcutItem keys="I" action="Media Inspector" />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function InspectorRow({
  label,
  value,
  mono = false,
  accent = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
  accent?: boolean;
}) {
  return (
    <div className="py-2.5 flex items-baseline justify-between gap-4">
      <dt className="text-xs text-zinc-400 shrink-0">{label}</dt>
      <dd
        className={`text-xs text-right truncate ${
          mono ? 'font-mono tabular-nums' : ''
        } ${accent ? 'text-sky-300 font-semibold' : 'text-zinc-100'}`}
        title={value}
      >
        {value}
      </dd>
    </div>
  );
}

function ShortcutItem({ keys, action }: { keys: string; action: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span>{action}</span>
      <kbd className="px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/[0.16] font-mono text-[10px] text-zinc-200">
        {keys}
      </kbd>
    </div>
  );
}
