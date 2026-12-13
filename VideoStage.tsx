import {
  AlertTriangle,
  AudioWaveform,
  Captions,
  Download,
  Film,
  Info,
  Link2,
  Maximize,
  Maximize2,
  Minimize,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { formatDuration } from '../data/demoTracks';
import {
  AspectFitMode,
  AudioEqBands,
  AudioProfileId,
  AudioSettings,
  HdrToneMappingMode,
  MediaTrack,
  PlaybackCapabilityStatus,
  PlaybackSpeed,
  SlideshowIntervalSeconds,
  SubtitleFontSize,
  SubtitleSettings,
  SubtitleTrack,
  VisualAdjustments,
} from '../types/media';
import {
  AUDIO_PROFILES,
  EQ_BAND_META,
  studioAudioEngine,
} from '../utils/audioEngine';
import { computeCombinedVideoFilter, findActiveSubtitleCue } from '../utils/subtitles';
import { PhotoStudio } from './PhotoStudio';

export interface VideoStageHandle {
  toggleFullscreen: () => void;
  seekTo: (time: number) => void;
}

interface VideoStageProps {
  activeTrack: MediaTrack | null;
  isPlaying: boolean;
  currentTime: number;
  volume: number;
  isMuted: boolean;
  playbackSpeed: PlaybackSpeed;
  aspectFit: AspectFitMode;
  slideshowIntervalSeconds: SlideshowIntervalSeconds;
  hasPrev: boolean;
  hasNext: boolean;
  hdrToneMapping: HdrToneMappingMode;
  visualAdjustments: VisualAdjustments;
  audioSettings: AudioSettings;
  cinemaAmbientGlow: boolean;
  subtitleTrack: SubtitleTrack | null;
  subtitleSettings: SubtitleSettings;
  hudFeedback: string | null;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onTimeUpdate: (time: number) => void;
  onDurationResolved: (
    trackId: string,
    duration: number,
    width?: number,
    height?: number,
    capability?: PlaybackCapabilityStatus
  ) => void;
  onEnded: () => void;
  onPrev: () => void;
  onNext: () => void;
  onToggleMute: () => void;
  onVolumeChange: (volume: number) => void;
  onChangePlaybackSpeed: (speed: PlaybackSpeed) => void;
  onCycleAspectFit: () => void;
  onChangeSlideshowInterval: (seconds: SlideshowIntervalSeconds) => void;
  onChangeToneMapping: (mode: HdrToneMappingMode) => void;
  onChangeVisualAdjustments: (patch: Partial<VisualAdjustments>) => void;
  onResetVisualAdjustments: () => void;
  onChangeAudioProfile: (profileId: AudioProfileId) => void;
  onChangeAudioBand: (band: keyof AudioEqBands, db: number) => void;
  onUpdateAudioSettings: (patch: Partial<AudioSettings>) => void;
  onResetAudioSettings: () => void;
  onLoadSubtitleFile: () => void;
  onUpdateSubtitleSettings: (patch: Partial<SubtitleSettings>) => void;
  onClearSubtitleTrack: () => void;
  onRelinkTrack: (trackId: string) => void;
  onRemoveTrack: (trackId: string) => void;
  onOpenInspector: () => void;
  onOpenFilePicker: () => void;
  onLoadDemo: () => void;
  onClearStage: () => void;
  onFilesDropped: (files: FileList) => void;
  onNotify: (message: string) => void;
}

const SPEED_OPTIONS: PlaybackSpeed[] = [0.5, 1, 1.25, 1.5, 2];

const TONE_MAP_PRESETS: { value: HdrToneMappingMode; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'vivid', label: 'Vivid HDR' },
  { value: 'cinema-soft', label: 'Cinema Soft' },
  { value: 'reference', label: 'Reference' },
];

const SUBTITLE_SIZES: { value: SubtitleFontSize; label: string }[] = [
  { value: 'small', label: 'Small' },
  { value: 'medium', label: 'Medium' },
  { value: 'large', label: 'Large' },
];

export const VideoStage = forwardRef<VideoStageHandle, VideoStageProps>(function VideoStage(
  {
    activeTrack,
    isPlaying,
    currentTime,
    volume,
    isMuted,
    playbackSpeed,
    aspectFit,
    slideshowIntervalSeconds,
    hasPrev,
    hasNext,
    hdrToneMapping,
    visualAdjustments,
    audioSettings,
    cinemaAmbientGlow,
    subtitleTrack,
    subtitleSettings,
    hudFeedback,
    onTogglePlay,
    onSeek,
    onTimeUpdate,
    onDurationResolved,
    onEnded,
    onPrev,
    onNext,
    onToggleMute,
    onVolumeChange,
    onChangePlaybackSpeed,
    onCycleAspectFit,
    onChangeSlideshowInterval,
    onChangeToneMapping,
    onChangeVisualAdjustments,
    onResetVisualAdjustments,
    onChangeAudioProfile,
    onChangeAudioBand,
    onUpdateAudioSettings,
    onResetAudioSettings,
    onLoadSubtitleFile,
    onUpdateSubtitleSettings,
    onClearSubtitleTrack,
    onRelinkTrack,
    onRemoveTrack,
    onOpenInspector,
    onOpenFilePicker,
    onLoadDemo,
    onClearStage,
    onFilesDropped,
    onNotify,
  },
  ref
) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const scrubTrackRef = useRef<HTMLDivElement | null>(null);

  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hudVisible, setHudVisible] = useState(true);
  const [isHoveringHud, setIsHoveringHud] = useState(false);
  const [openPopover, setOpenPopover] = useState<
    'speed' | 'subtitles' | 'visual' | 'audio' | null
  >(null);
  const [videoDecodeWarning, setVideoDecodeWarning] = useState(false);
  const [bufferedPercent, setBufferedPercent] = useState(0);
  const [hoverSeek, setHoverSeek] = useState<{ time: number; percent: number } | null>(null);
  const [isMiniPipOpen, setIsMiniPipOpen] = useState(false);
  const [isNativePip, setIsNativePip] = useState(false);
  const [touchRipple, setTouchRipple] = useState<{
    side: 'left' | 'right';
    label: string;
    key: number;
  } | null>(null);

  const hideHudTimerRef = useRef<number | null>(null);
  const lastPointerTypeRef = useRef<string>('mouse');
  const lastTapRef = useRef<{ time: number; side: 'left' | 'right' | 'center' }>({
    time: 0,
    side: 'center',
  });
  const singleTapTimerRef = useRef<number | null>(null);
  const rippleTimerRef = useRef<number | null>(null);

  const isImageTrack = activeTrack?.mediaType === 'image';
  const duration = activeTrack?.durationSeconds || 0;
  const progressPercent =
    duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  const effectiveBufferedPercent =
    activeTrack?.sourceType === 'demo'
      ? Math.min(100, progressPercent + 18)
      : bufferedPercent;

  const combinedFilter = useMemo(
    () =>
      computeCombinedVideoFilter(
        hdrToneMapping,
        visualAdjustments.brightness,
        visualAdjustments.contrast,
        visualAdjustments.saturation
      ),
    [hdrToneMapping, visualAdjustments]
  );

  const activeSubtitleCue = useMemo(() => {
    if (isImageTrack || !subtitleTrack || !subtitleSettings.enabled) return null;
    return findActiveSubtitleCue(
      subtitleTrack.cues,
      currentTime,
      subtitleSettings.offsetSeconds
    );
  }, [isImageTrack, subtitleTrack, subtitleSettings.enabled, subtitleSettings.offsetSeconds, currentTime]);

  const mediaFitClass =
    aspectFit === 'fill'
      ? 'object-cover'
      : aspectFit === '16:9'
      ? 'object-fill'
      : 'object-contain';

  const handleToggleFullscreen = useCallback(async () => {
    const el = stageRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen may be restricted in embedded preview frames
    }
  }, []);

  const seekAbsolute = useCallback(
    (nextTime: number) => {
      const clamped = Math.max(0, Math.min(duration || 0, nextTime));
      onSeek(clamped);
      if (
        !isImageTrack &&
        videoRef.current &&
        activeTrack?.sourceType === 'local' &&
        !activeTrack.needsRelink
      ) {
        videoRef.current.currentTime = clamped;
      }
    },
    [activeTrack?.needsRelink, activeTrack?.sourceType, duration, isImageTrack, onSeek]
  );

  useImperativeHandle(
    ref,
    () => ({
      toggleFullscreen: handleToggleFullscreen,
      seekTo: seekAbsolute,
    }),
    [handleToggleFullscreen, seekAbsolute]
  );

  // Sync real HTML5 video element play/pause, volume, playbackRate & Studio Audio Engine
  useEffect(() => {
    const video = videoRef.current;
    if (
      !video ||
      !activeTrack ||
      isImageTrack ||
      activeTrack.sourceType !== 'local' ||
      activeTrack.needsRelink
    ) {
      return;
    }

    video.muted = isMuted;
    video.volume = volume;
    video.playbackRate = playbackSpeed;

    if (isPlaying) {
      studioAudioEngine.attachElement(video, audioSettings);
      void studioAudioEngine.resume();
      video.play().catch(() => {
        // Autoplay or unsupported stream fallback
      });
    } else {
      video.pause();
    }
  }, [activeTrack, isImageTrack, isPlaying, isMuted, volume, playbackSpeed, audioSettings]);

  // Real-time update for Web Audio API EQ / Pre-Amp / Balance
  useEffect(() => {
    if (videoRef.current && !isImageTrack && activeTrack?.sourceType === 'local') {
      studioAudioEngine.applySettings(videoRef.current, audioSettings);
    }
  }, [audioSettings, isImageTrack, activeTrack?.sourceType]);

  // Reset per-track local state
  useEffect(() => {
    setVideoDecodeWarning(false);
    setBufferedPercent(0);
    setOpenPopover(null);
  }, [activeTrack?.id]);

  // Track native fullscreen & native PiP changes
  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    const handleLeavePip = () => {
      setIsNativePip(false);
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    const video = videoRef.current;
    video?.addEventListener('leavepictureinpicture', handleLeavePip);

    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      video?.removeEventListener('leavepictureinpicture', handleLeavePip);
    };
  }, [activeTrack?.id]);

  // Auto-hide HUD during active playback
  const revealHudTemporarily = useCallback(() => {
    setHudVisible(true);
    if (hideHudTimerRef.current) {
      window.clearTimeout(hideHudTimerRef.current);
    }
    if (isPlaying && !isHoveringHud && !openPopover) {
      hideHudTimerRef.current = window.setTimeout(() => {
        setHudVisible(false);
      }, 2600);
    }
  }, [isPlaying, isHoveringHud, openPopover]);

  useEffect(() => {
    if (!isPlaying || isHoveringHud || openPopover) {
      setHudVisible(true);
      if (hideHudTimerRef.current) window.clearTimeout(hideHudTimerRef.current);
    } else {
      revealHudTemporarily();
    }
    return () => {
      if (hideHudTimerRef.current) window.clearTimeout(hideHudTimerRef.current);
    };
  }, [isPlaying, isHoveringHud, openPopover, activeTrack?.id, revealHudTemporarily]);

  useEffect(() => {
    if (hudFeedback) {
      revealHudTemporarily();
    }
  }, [hudFeedback, revealHudTemporarily]);

  const updateBufferedProgress = () => {
    const video = videoRef.current;
    if (!video || !video.duration || video.buffered.length === 0) return;
    const end = video.buffered.end(video.buffered.length - 1);
    setBufferedPercent(Math.min(100, (end / video.duration) * 100));
  };

  const triggerTouchRipple = (side: 'left' | 'right', label: string) => {
    setTouchRipple({ side, label, key: Date.now() });
    if (rippleTimerRef.current) window.clearTimeout(rippleTimerRef.current);
    rippleTimerRef.current = window.setTimeout(() => {
      setTouchRipple(null);
    }, 650);
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activeTrack || activeTrack.needsRelink || isImageTrack) return;
    lastPointerTypeRef.current = e.pointerType;

    if (e.pointerType === 'touch') {
      const rect = e.currentTarget.getBoundingClientRect();
      const ratio = (e.clientX - rect.left) / rect.width;
      const side: 'left' | 'right' | 'center' =
        ratio < 0.42 ? 'left' : ratio > 0.58 ? 'right' : 'center';

      const now = Date.now();
      const isDoubleTap =
        now - lastTapRef.current.time < 270 && lastTapRef.current.side === side && side !== 'center';

      if (isDoubleTap) {
        if (singleTapTimerRef.current) {
          window.clearTimeout(singleTapTimerRef.current);
          singleTapTimerRef.current = null;
        }
        lastTapRef.current = { time: 0, side: 'center' };
        const delta = side === 'left' ? -10 : 10;
        seekAbsolute(currentTime + delta);
        triggerTouchRipple(side, side === 'left' ? '-10s' : '+10s');
      } else {
        lastTapRef.current = { time: now, side };
        if (singleTapTimerRef.current) window.clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = window.setTimeout(() => {
          if (openPopover) {
            setOpenPopover(null);
            return;
          }
          setHudVisible((prev) => {
            const next = !prev;
            if (next && isPlaying) {
              if (hideHudTimerRef.current) window.clearTimeout(hideHudTimerRef.current);
              hideHudTimerRef.current = window.setTimeout(() => setHudVisible(false), 2600);
            }
            return next;
          });
        }, 250);
      }
      return;
    }

    if (e.button === 0) {
      if (openPopover) {
        setOpenPopover(null);
      } else {
        onTogglePlay();
      }
    }
  };

  const handleTogglePictureInPicture = async () => {
    if (!activeTrack || activeTrack.needsRelink || isImageTrack) return;

    if (
      activeTrack.sourceType === 'local' &&
      videoRef.current &&
      !videoDecodeWarning &&
      document.pictureInPictureEnabled
    ) {
      try {
        if (document.pictureInPictureElement) {
          await document.exitPictureInPicture();
          setIsNativePip(false);
        } else {
          await videoRef.current.requestPictureInPicture();
          setIsNativePip(true);
        }
        return;
      } catch {
        // Fallback to in-app floating mini-PiP
      }
    }

    setIsMiniPipOpen((prev) => !prev);
  };

  const handleScrubHover = (clientX: number) => {
    const el = scrubTrackRef.current;
    if (!el || duration <= 0) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    setHoverSeek({
      time: ratio * duration,
      percent: ratio * 100,
    });
  };

  const handleSeekInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    seekAbsolute(Number(e.target.value));
  };

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(true);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDraggingOver) setIsDraggingOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsDraggingOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFilesDropped(e.dataTransfer.files);
    }
  };

  const aspectFitLabel = aspectFit === '16:9' ? '16:9' : aspectFit === 'fill' ? 'Fill' : 'Fit';
  const isRelinkRequired =
    Boolean(activeTrack) &&
    activeTrack?.sourceType === 'local' &&
    (Boolean(activeTrack.needsRelink) || !activeTrack.srcUrl);

  const subtitleFontClass =
    subtitleSettings.fontSize === 'large'
      ? 'text-sm sm:text-xl leading-snug'
      : subtitleSettings.fontSize === 'small'
      ? 'text-[11px] sm:text-sm leading-snug'
      : 'text-xs sm:text-base leading-snug';

  const isVisualCustomized =
    hdrToneMapping !== 'auto' ||
    visualAdjustments.brightness !== 100 ||
    visualAdjustments.contrast !== 100 ||
    visualAdjustments.saturation !== 100;

  const isAudioCustomized =
    audioSettings.profile !== 'standard' ||
    audioSettings.preAmpPercent !== 100 ||
    audioSettings.balance !== 0 ||
    Object.values(audioSettings.bands).some((db) => db !== 0);

  return (
    <div className="relative w-full">
      {/* Subtle Premium Blue stage aura without CSS blur */}
      {cinemaAmbientGlow && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-3 sm:-inset-6 opacity-70 transition-opacity duration-500"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(14, 165, 233, 0.14) 0%, rgba(37, 99, 235, 0.06) 45%, transparent 72%)',
          }}
        />
      )}

      {/* Adaptive Media Stage (Zero-blur crisp specular border) */}
      <div
        ref={stageRef}
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onMouseMove={revealHudTemporarily}
        onMouseLeave={() => {
          if (isPlaying && !openPopover) {
            setHudVisible(false);
          }
        }}
        className={`relative w-full ${
          isImageTrack && !isRelinkRequired ? '' : 'aspect-video'
        } rounded-xl sm:rounded-2xl overflow-hidden bg-[#050508] border transition-colors shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_20px_50px_rgba(0,0,0,0.65)] ${
          isDraggingOver
            ? 'border-[#38BDF8] ring-2 ring-[#0EA5E9]/40'
            : 'border-white/[0.16]'
        }`}
      >
        {/* Empty / Drag-and-Drop State */}
        {!activeTrack && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-5 sm:p-8 text-center bg-[radial-gradient(ellipse_at_center,rgba(14,165,233,0.1)_0%,rgba(8,8,12,0.98)_72%)]">
            <button
              type="button"
              onClick={onOpenFilePicker}
              className="group flex flex-col items-center max-w-md focus-visible:outline-none"
            >
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl crystal-glass group-hover:border-[#38BDF8]/60 group-hover:bg-[#0EA5E9]/15 flex items-center justify-center mb-4 transition-all">
                <Upload className="w-6 h-6 sm:w-7 sm:h-7 text-zinc-200 group-hover:text-[#38BDF8] transition-colors" />
              </div>
              <h2 className="text-base sm:text-xl font-semibold tracking-tight text-zinc-100 text-balance">
                Drop 1K–64K+ videos, photos, or subtitles here
              </h2>
              <p className="mt-1.5 text-xs sm:text-sm text-zinc-400 max-w-sm leading-relaxed">
                Open MP4, MKV, WebM, MOV, AVI, JPG, PNG, WebP, AVIF, HEIC, or .srt / .vtt files directly onto the stage.
              </p>
            </button>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onOpenFilePicker}
                className="min-h-[44px] px-5 rounded-xl bg-[#0EA5E9] hover:bg-[#0284C7] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 shadow-[0_0_20px_rgba(14,165,233,0.4)] transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
              >
                <Upload className="w-4 h-4" />
                <span>Open Media File</span>
              </button>
              <button
                type="button"
                onClick={onLoadDemo}
                className="min-h-[44px] px-5 rounded-xl crystal-glass hover:border-[#38BDF8]/50 text-zinc-100 text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
              >
                <Sparkles className="w-4 h-4 text-[#38BDF8]" />
                <span>Launch Demo Reel</span>
              </button>
            </div>
          </div>
        )}

        {/* Revoked Blob URL / Re-link File Prompt after Reload */}
        {activeTrack && isRelinkRequired && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center p-5 sm:p-8 text-center bg-[#08080D]/95">
            {activeTrack.posterUrl && (
              <img
                src={activeTrack.posterUrl}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover opacity-20"
              />
            )}
            <div className="relative z-10 max-w-md flex flex-col items-center p-6 rounded-2xl crystal-glass-modal">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-[#0EA5E9]/15 border border-[#38BDF8]/45 flex items-center justify-center mb-3.5 shadow-[0_0_16px_rgba(14,165,233,0.25)]">
                <Link2 className="w-6 h-6 text-[#38BDF8]" />
              </div>
              <h2 className="text-base sm:text-lg font-semibold text-zinc-100">
                Re-link local media file
              </h2>
              <p className="mt-1.5 text-xs sm:text-sm text-zinc-300 leading-relaxed">
                Browser security expires local file links after a page reload. Select{' '}
                <span className="font-mono text-sky-300">{activeTrack.fileName || activeTrack.title}</span>{' '}
                to resume viewing.
              </p>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onRelinkTrack(activeTrack.id)}
                  className="min-h-[44px] px-5 rounded-xl bg-[#0EA5E9] hover:bg-[#0284C7] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 shadow-[0_0_16px_rgba(14,165,233,0.4)] transition-colors"
                >
                  <Link2 className="w-4 h-4" />
                  <span>Re-link File</span>
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveTrack(activeTrack.id)}
                  className="min-h-[44px] px-4 rounded-xl crystal-glass hover:border-white/30 text-zinc-200 text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Remove</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Dedicated Photo Studio Mode (when active track is a Photo/Image) */}
        {activeTrack && !isRelinkRequired && isImageTrack && (
          <PhotoStudio
            track={activeTrack}
            isPlaying={isPlaying}
            currentTime={currentTime}
            slideshowIntervalSeconds={slideshowIntervalSeconds}
            hasPrev={hasPrev}
            hasNext={hasNext}
            isFullscreen={isFullscreen}
            hudFeedback={hudFeedback}
            onTogglePlay={onTogglePlay}
            onSeek={onSeek}
            onPrev={onPrev}
            onNext={onNext}
            onChangeSlideshowInterval={onChangeSlideshowInterval}
            onToggleFullscreen={handleToggleFullscreen}
            onOpenInspector={onOpenInspector}
            onClearStage={onClearStage}
            onOpenFilePicker={onOpenFilePicker}
            onDurationResolved={onDurationResolved}
            onNotify={onNotify}
          />
        )}

        {/* Active Video Playback Stage */}
        {activeTrack && !isRelinkRequired && !isImageTrack && (
          <>
            <div
              onPointerUp={handleStagePointerUp}
              onDoubleClick={() => {
                if (lastPointerTypeRef.current !== 'touch') {
                  handleToggleFullscreen();
                }
              }}
              className="relative w-full h-full bg-black select-none cursor-pointer"
            >
              {activeTrack.sourceType === 'local' && activeTrack.srcUrl && !videoDecodeWarning ? (
                <video
                  ref={videoRef}
                  key={activeTrack.id}
                  src={activeTrack.srcUrl}
                  poster={activeTrack.posterUrl}
                  playsInline
                  onPlay={(e) => {
                    studioAudioEngine.attachElement(e.currentTarget, audioSettings);
                    void studioAudioEngine.resume();
                  }}
                  onTimeUpdate={(e) => {
                    onTimeUpdate(e.currentTarget.currentTime);
                    updateBufferedProgress();
                  }}
                  onProgress={updateBufferedProgress}
                  onLoadedMetadata={(e) => {
                    const v = e.currentTarget;
                    v.playbackRate = playbackSpeed;
                    studioAudioEngine.attachElement(v, audioSettings);
                    if (
                      currentTime > 0 &&
                      Number.isFinite(v.duration) &&
                      currentTime < v.duration - 1
                    ) {
                      v.currentTime = currentTime;
                    }
                    onDurationResolved(
                      activeTrack.id,
                      Number.isFinite(v.duration) ? v.duration : 0,
                      v.videoWidth || undefined,
                      v.videoHeight || undefined,
                      'Browser Native'
                    );
                  }}
                  onEnded={onEnded}
                  onError={() => {
                    setVideoDecodeWarning(true);
                    onDurationResolved(
                      activeTrack.id,
                      activeTrack.durationSeconds,
                      activeTrack.width,
                      activeTrack.height,
                      'Fallback Preview'
                    );
                  }}
                  style={{ filter: combinedFilter }}
                  className={`w-full h-full bg-black transition-all duration-200 ${mediaFitClass}`}
                />
              ) : videoDecodeWarning ? (
                /* Graceful Codec / Container Decode Error Guidance */
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="relative w-full h-full flex flex-col items-center justify-center p-5 sm:p-8 text-center bg-[#08080D]"
                >
                  <div className="w-12 h-12 rounded-2xl bg-[#0EA5E9]/15 border border-[#38BDF8]/40 flex items-center justify-center mb-3">
                    <AlertTriangle className="w-6 h-6 text-[#38BDF8]" />
                  </div>
                  <h3 className="text-sm sm:text-base font-semibold text-zinc-100">
                    Unsupported stream codec or container
                  </h3>
                  <p className="mt-1.5 text-xs text-zinc-400 max-w-md leading-relaxed">
                    This browser cannot natively decode{' '}
                    <span className="font-mono text-sky-300">
                      {activeTrack.codec} · {activeTrack.container || 'Video Container'}
                    </span>
                    . Try an MP4, WebM, or MOV file with browser-supported codecs, or save a copy for a native desktop player.
                  </p>

                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={onOpenFilePicker}
                      className="min-h-[40px] px-4 rounded-xl bg-[#0EA5E9] hover:bg-[#0284C7] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Open Compatible File</span>
                    </button>

                    {activeTrack.srcUrl && (
                      <a
                        href={activeTrack.srcUrl}
                        download={activeTrack.fileName || `${activeTrack.title}.mp4`}
                        className="min-h-[40px] px-3.5 rounded-xl crystal-glass hover:border-[#38BDF8]/50 text-zinc-100 text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
                      >
                        <Download className="w-3.5 h-3.5 text-[#38BDF8]" />
                        <span>Save Copy</span>
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={onOpenInspector}
                      className="min-h-[40px] px-3.5 rounded-xl crystal-glass hover:border-white/30 text-zinc-300 text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Info className="w-3.5 h-3.5 text-[#38BDF8]" />
                      <span>Inspect</span>
                    </button>
                  </div>
                </div>
              ) : (
                /* Demo Mode Cinema Renderer */
                <div className="relative w-full h-full overflow-hidden bg-black">
                  {activeTrack.posterUrl ? (
                    <img
                      src={activeTrack.posterUrl}
                      alt={activeTrack.title}
                      referrerPolicy="no-referrer"
                      style={{ filter: combinedFilter }}
                      className={`w-full h-full ${mediaFitClass} ${
                        isPlaying ? 'animate-demo-pan' : 'animate-demo-pan-paused'
                      }`}
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-zinc-900 via-[#0C0C14] to-black p-6 text-center">
                      <Film className="w-10 h-10 text-[#38BDF8] mb-3" />
                      <p className="text-sm font-medium text-zinc-200">{activeTrack.title}</p>
                    </div>
                  )}

                  {!isPlaying && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25">
                      <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full crystal-glass border-[#38BDF8]/55 flex items-center justify-center text-white shadow-[0_0_28px_rgba(14,165,233,0.4)]">
                        <Play className="w-6 h-6 sm:w-7 sm:h-7 fill-[#38BDF8] text-[#38BDF8] translate-x-0.5" />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Live Subtitle Overlay */}
              {activeSubtitleCue && (
                <div
                  aria-live="polite"
                  className={`pointer-events-none absolute inset-x-4 sm:inset-x-10 flex justify-center text-center transition-[bottom] duration-200 ${
                    hudVisible ? 'bottom-16 sm:bottom-20' : 'bottom-4 sm:bottom-7'
                  }`}
                >
                  <div className="max-w-2xl px-3.5 py-1.5 rounded-lg bg-[rgba(10,10,14,0.72)] border border-white/[0.16] shadow-lg">
                    {activeSubtitleCue.text.split('\n').map((line, i) => (
                      <p
                        key={i}
                        className={`text-white font-medium tracking-wide drop-shadow ${subtitleFontClass}`}
                      >
                        {line}
                      </p>
                    ))}
                  </div>
                </div>
              )}

              {/* Double-Tap Left/Right Seek Ripple Feedback */}
              {touchRipple && (
                <div
                  key={touchRipple.key}
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-y-0 w-[42%] flex flex-col items-center justify-center bg-[#0EA5E9]/15 animate-pulse ${
                    touchRipple.side === 'left'
                      ? 'left-0 rounded-r-full'
                      : 'right-0 rounded-l-full'
                  }`}
                >
                  <div className="w-12 h-12 rounded-full crystal-glass border-[#38BDF8]/60 flex items-center justify-center text-white mb-1.5">
                    {touchRipple.side === 'left' ? (
                      <RotateCcw className="w-5 h-5 text-[#38BDF8]" />
                    ) : (
                      <RotateCw className="w-5 h-5 text-[#38BDF8]" />
                    )}
                  </div>
                  <span className="font-mono text-xs font-semibold text-white tabular-nums">
                    {touchRipple.label}
                  </span>
                </div>
              )}

              {/* Keyboard / Action Feedback Pill */}
              {hudFeedback && (
                <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-20 px-3 py-1.5 rounded-lg crystal-glass-modal border-[#38BDF8]/50 font-mono text-xs font-medium text-sky-200 tabular-nums shadow-lg">
                  {hudFeedback}
                </div>
              )}
            </div>

            {/* Top Overlay Strip */}
            <div
              className={`pointer-events-none absolute inset-x-0 top-0 p-3 sm:p-4 bg-gradient-to-b from-black/80 via-black/35 to-transparent flex items-start justify-between gap-3 transition-opacity duration-200 ${
                hudVisible ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[11px] font-mono text-zinc-200/90 tabular-nums">
                  <span className="px-1.5 py-0.5 rounded bg-[#0EA5E9]/25 border border-[#38BDF8]/55 text-sky-200 font-bold leading-none">
                    {activeTrack.resolution}
                  </span>
                  <span>
                    {activeTrack.sourceType === 'demo' ? 'DEMO REEL' : 'LOCAL VIDEO'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {activeTrack.fps} fps · {activeTrack.bitDepth}-bit
                  </span>
                </div>
                <h2 className="text-sm sm:text-base font-semibold text-white truncate mt-0.5">
                  {activeTrack.title}
                </h2>
              </div>

              <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenInspector();
                  }}
                  className="min-h-[36px] px-2.5 rounded-lg crystal-glass hover:border-[#38BDF8]/60 text-zinc-100 hover:text-white text-xs font-medium inline-flex items-center gap-1.5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
                  title="Media Inspector (I)"
                  aria-label="Open Media Inspector"
                >
                  <Info className="w-3.5 h-3.5 text-[#38BDF8]" />
                  <span className="hidden sm:inline">Inspector</span>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onClearStage();
                  }}
                  className="min-h-[36px] min-w-[36px] px-2.5 rounded-lg crystal-glass hover:border-[#38BDF8]/60 text-zinc-100 hover:text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
                  title="Close active media and show dropzone"
                  aria-label="Close Stage"
                >
                  <X className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">Close</span>
                </button>
              </div>
            </div>

            {/* Bottom Overlay Precision HUD */}
            <div
              onClick={(e) => e.stopPropagation()}
              onMouseEnter={() => setIsHoveringHud(true)}
              onMouseLeave={() => setIsHoveringHud(false)}
              className={`absolute inset-x-0 bottom-0 pt-10 pb-2 sm:pb-3 px-2.5 sm:px-4 bg-gradient-to-t from-black/90 via-black/55 to-transparent transition-opacity duration-200 ${
                hudVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
            >
              {/* Timeline Progress Bar */}
              <div
                ref={scrubTrackRef}
                onMouseMove={(e) => handleScrubHover(e.clientX)}
                onMouseLeave={() => setHoverSeek(null)}
                onTouchMove={(e) => {
                  if (e.touches[0]) handleScrubHover(e.touches[0].clientX);
                }}
                onTouchEnd={() => setHoverSeek(null)}
                className="relative flex items-center group py-2 cursor-pointer"
              >
                {hoverSeek && (
                  <div
                    className="pointer-events-none absolute -top-7 -translate-x-1/2 px-2 py-0.5 rounded crystal-glass-modal font-mono text-[11px] font-medium text-sky-200 tabular-nums whitespace-nowrap"
                    style={{
                      left: `${Math.min(96, Math.max(4, hoverSeek.percent))}%`,
                    }}
                  >
                    {formatDuration(hoverSeek.time)}
                  </div>
                )}

                <div className="relative w-full h-1.5 group-hover:h-2 transition-all rounded-full bg-white/20 overflow-hidden">
                  <div
                    className="absolute inset-y-0 left-0 bg-white/30 transition-[width] duration-200"
                    style={{ width: `${effectiveBufferedPercent}%` }}
                  />
                  <div
                    className="relative h-full bg-[#0EA5E9] shadow-[0_0_12px_rgba(14,165,233,0.75)] transition-[width] duration-75"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>

                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute w-3.5 h-3.5 -ml-[7px] rounded-full bg-[#38BDF8] shadow-[0_0_12px_rgba(56,189,248,0.9)] ring-2 ring-sky-200 opacity-0 group-hover:opacity-100 transition-opacity"
                  style={{ left: `${progressPercent}%` }}
                />

                <input
                  type="range"
                  min={0}
                  max={duration || 100}
                  step={0.1}
                  value={Math.min(currentTime, duration || 100)}
                  onChange={handleSeekInput}
                  aria-label="Seek timeline"
                  className="absolute inset-0 w-full h-7 -top-1 opacity-0 cursor-pointer"
                />
              </div>

              {/* Control Row */}
              <div className="flex items-center justify-between gap-1 sm:gap-2">
                {/* Left Transport + Volume + Timecode */}
                <div className="flex items-center gap-0.5 sm:gap-1 min-w-0">
                  <button
                    type="button"
                    onClick={onPrev}
                    disabled={!hasPrev}
                    aria-label="Previous media"
                    title="Previous item"
                    className="hidden md:inline-flex min-h-[36px] min-w-[36px] rounded-lg items-center justify-center text-zinc-200 hover:text-[#38BDF8] hover:bg-white/10 disabled:opacity-30 disabled:pointer-events-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
                  >
                    <SkipBack className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => seekAbsolute(currentTime - 10)}
                    aria-label="Rewind 10 seconds"
                    title="Rewind 10s"
                    className="min-h-[38px] min-w-[34px] sm:min-h-[36px] sm:min-w-[36px] rounded-lg inline-flex items-center justify-center text-zinc-200 hover:text-[#38BDF8] hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={onTogglePlay}
                    aria-label={isPlaying ? 'Pause' : 'Play'}
                    title="Play / Pause (Space)"
                    className="min-h-[38px] min-w-[38px] sm:min-h-[36px] sm:min-w-[36px] rounded-lg bg-[#0EA5E9] hover:bg-[#0284C7] text-white shadow-[0_0_16px_rgba(14,165,233,0.45)] flex items-center justify-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
                  >
                    {isPlaying ? (
                      <Pause className="w-4 h-4 fill-white" />
                    ) : (
                      <Play className="w-4 h-4 fill-white translate-x-0.5" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => seekAbsolute(currentTime + 10)}
                    aria-label="Forward 10 seconds"
                    title="Forward 10s"
                    className="min-h-[38px] min-w-[34px] sm:min-h-[36px] sm:min-w-[36px] rounded-lg inline-flex items-center justify-center text-zinc-200 hover:text-[#38BDF8] hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
                  >
                    <RotateCw className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={onNext}
                    disabled={!hasNext}
                    aria-label="Next media"
                    title="Next item"
                    className="hidden md:inline-flex min-h-[36px] min-w-[36px] rounded-lg items-center justify-center text-zinc-200 hover:text-[#38BDF8] hover:bg-white/10 disabled:opacity-30 disabled:pointer-events-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>

                  <div className="hidden sm:flex items-center gap-1.5 ml-0.5">
                    <button
                      type="button"
                      onClick={onToggleMute}
                      aria-label={isMuted ? 'Unmute (M)' : 'Mute (M)'}
                      title={isMuted ? 'Unmute (M)' : 'Mute (M)'}
                      className="min-h-[36px] min-w-[36px] rounded-lg inline-flex items-center justify-center text-zinc-200 hover:text-[#38BDF8] hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
                    >
                      {isMuted || volume === 0 ? (
                        <VolumeX className="w-4 h-4 text-zinc-400" />
                      ) : (
                        <Volume2 className="w-4 h-4" />
                      )}
                    </button>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.02}
                      value={isMuted ? 0 : volume}
                      onChange={(e) => onVolumeChange(Number(e.target.value))}
                      aria-label="Volume level"
                      className="w-14 md:w-20 h-1 accent-[#0EA5E9] cursor-pointer"
                    />
                  </div>

                  <div className="ml-1 sm:ml-2 font-mono text-[11px] sm:text-xs text-zinc-100 tabular-nums whitespace-nowrap">
                    <span>{formatDuration(currentTime)}</span>
                    <span className="text-zinc-500 mx-1">/</span>
                    <span className="text-zinc-300">{formatDuration(duration)}</span>
                  </div>
                </div>

                {/* Right Precision Controls */}
                <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
                  {/* Studio Audio / 5-Band EQ Popover */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenPopover((p) => (p === 'audio' ? null : 'audio'))
                      }
                      aria-label="Studio Audio and Equalizer"
                      aria-expanded={openPopover === 'audio'}
                      title="Studio Audio & 5-Band EQ"
                      className={`min-h-[38px] min-w-[36px] sm:min-h-[34px] sm:min-w-[34px] rounded-lg flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9] ${
                        isAudioCustomized
                          ? 'text-[#38BDF8] bg-[#0EA5E9]/20 border border-[#38BDF8]/45'
                          : openPopover === 'audio'
                          ? 'text-white bg-white/15'
                          : 'text-zinc-200 hover:text-[#38BDF8] hover:bg-white/10'
                      }`}
                    >
                      <AudioWaveform className="w-4 h-4" />
                    </button>

                    {openPopover === 'audio' && (
                      <div
                        role="dialog"
                        aria-label="Studio Audio and Equalizer"
                        className="absolute bottom-full right-0 mb-2 w-72 sm:w-80 p-3.5 rounded-xl crystal-glass-modal z-30 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <span className="text-xs font-semibold text-zinc-100 block">
                              Studio Audio & EQ
                            </span>
                            <span className="text-[10px] text-zinc-400">
                              {studioAudioEngine.isFallbackActive()
                                ? 'Native fallback active'
                                : 'Web Audio DSP + Soft Limiter'}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={onResetAudioSettings}
                            className="px-2 py-0.5 rounded bg-white/[0.06] hover:bg-[#0EA5E9]/20 text-[11px] font-medium text-sky-200 transition-colors"
                          >
                            Reset
                          </button>
                        </div>

                        {/* Sound Profiles */}
                        <div>
                          <span className="block text-[11px] text-zinc-400 mb-1.5">
                            Sound Profile
                          </span>
                          <div className="grid grid-cols-2 gap-1">
                            {AUDIO_PROFILES.map((prof) => {
                              const selected = audioSettings.profile === prof.id;
                              return (
                                <button
                                  key={prof.id}
                                  type="button"
                                  onClick={() => onChangeAudioProfile(prof.id)}
                                  className={`px-2 py-1.5 rounded-lg text-left border transition-colors ${
                                    selected
                                      ? 'bg-[#0EA5E9]/20 text-sky-100 border-[#38BDF8]/55'
                                      : 'bg-white/[0.04] text-zinc-400 border-white/[0.12] hover:text-zinc-100'
                                  }`}
                                >
                                  <span className="block text-[11px] font-medium leading-tight">
                                    {prof.label}
                                  </span>
                                  <span className="block text-[9px] opacity-75">
                                    {prof.desc}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* 5-Band Graphic EQ */}
                        <div>
                          <span className="block text-[11px] text-zinc-400 mb-1.5">
                            5-Band Equalizer (-12dB to +12dB)
                          </span>
                          <div className="space-y-1.5">
                            {EQ_BAND_META.map((band) => {
                              const db = audioSettings.bands[band.key];
                              return (
                                <div key={band.key} className="flex items-center gap-2">
                                  <span className="w-11 font-mono text-[10px] text-zinc-300 tabular-nums shrink-0">
                                    {band.label}
                                  </span>
                                  <input
                                    type="range"
                                    min={-12}
                                    max={12}
                                    step={1}
                                    value={db}
                                    onChange={(e) =>
                                      onChangeAudioBand(band.key, Number(e.target.value))
                                    }
                                    aria-label={`${band.label} equalizer band`}
                                    className="flex-1 h-1.5 accent-[#0EA5E9] cursor-pointer"
                                  />
                                  <span className="w-10 text-right font-mono text-[10px] text-sky-300 tabular-nums shrink-0">
                                    {db > 0 ? `+${db}` : db}dB
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* Pre-Amp Gain & Stereo Balance */}
                        <div className="space-y-2 border-t border-white/[0.1] pt-2.5">
                          <div>
                            <div className="flex items-center justify-between text-[11px] mb-1">
                              <span className="text-zinc-400">Pre-Amp / Boost</span>
                              <span className="font-mono text-sky-300 tabular-nums">
                                {audioSettings.preAmpPercent}%
                              </span>
                            </div>
                            <input
                              type="range"
                              min={50}
                              max={150}
                              step={5}
                              value={audioSettings.preAmpPercent}
                              onChange={(e) =>
                                onUpdateAudioSettings({
                                  preAmpPercent: Number(e.target.value),
                                })
                              }
                              aria-label="Audio Pre-Amp gain percentage"
                              className="w-full h-1.5 accent-[#0EA5E9] cursor-pointer"
                            />
                          </div>

                          <div>
                            <div className="flex items-center justify-between text-[11px] mb-1">
                              <span className="text-zinc-400">Stereo Balance</span>
                              <span className="font-mono text-sky-300 tabular-nums">
                                {audioSettings.balance === 0
                                  ? 'Center'
                                  : audioSettings.balance < 0
                                  ? `L ${Math.abs(audioSettings.balance)}`
                                  : `R ${audioSettings.balance}`}
                              </span>
                            </div>
                            <input
                              type="range"
                              min={-100}
                              max={100}
                              step={5}
                              value={audioSettings.balance}
                              onChange={(e) =>
                                onUpdateAudioSettings({
                                  balance: Number(e.target.value),
                                })
                              }
                              aria-label="Stereo audio balance"
                              className="w-full h-1.5 accent-[#0EA5E9] cursor-pointer"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Subtitles (.srt / .vtt) Popover */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenPopover((p) => (p === 'subtitles' ? null : 'subtitles'))
                      }
                      aria-label="Subtitle controls"
                      aria-expanded={openPopover === 'subtitles'}
                      title="Subtitles (.srt / .vtt)"
                      className={`min-h-[38px] min-w-[36px] sm:min-h-[34px] sm:min-w-[34px] rounded-lg flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9] ${
                        subtitleTrack && subtitleSettings.enabled
                          ? 'text-[#38BDF8] bg-[#0EA5E9]/20 border border-[#38BDF8]/45'
                          : openPopover === 'subtitles'
                          ? 'text-white bg-white/15'
                          : 'text-zinc-200 hover:text-[#38BDF8] hover:bg-white/10'
                      }`}
                    >
                      <Captions className="w-4 h-4" />
                    </button>

                    {openPopover === 'subtitles' && (
                      <div
                        role="dialog"
                        aria-label="Subtitle settings"
                        className="absolute bottom-full right-0 mb-2 w-64 sm:w-72 p-3.5 rounded-xl crystal-glass-modal z-30 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-zinc-100">
                            Subtitles (.srt / .vtt)
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateSubtitleSettings({ enabled: !subtitleSettings.enabled })
                            }
                            className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
                              subtitleSettings.enabled
                                ? 'bg-[#0EA5E9]/20 text-sky-200 border border-[#38BDF8]/50'
                                : 'bg-white/[0.06] text-zinc-400 border border-white/[0.12]'
                            }`}
                          >
                            {subtitleSettings.enabled ? 'On' : 'Off'}
                          </button>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={onLoadSubtitleFile}
                            className="flex-1 min-h-[34px] px-2.5 rounded-lg crystal-glass hover:border-[#38BDF8]/50 text-xs font-medium text-zinc-100 truncate transition-colors"
                          >
                            {subtitleTrack ? 'Replace File' : 'Load .srt / .vtt'}
                          </button>
                          {subtitleTrack && (
                            <button
                              type="button"
                              onClick={onClearSubtitleTrack}
                              aria-label="Remove subtitle track"
                              title="Clear subtitle"
                              className="min-h-[34px] min-w-[34px] rounded-lg bg-white/[0.05] hover:bg-[#0EA5E9]/20 text-zinc-400 hover:text-[#38BDF8] flex items-center justify-center transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        {subtitleTrack && (
                          <p className="text-[11px] font-mono text-zinc-300 truncate">
                            {subtitleTrack.fileName} · {subtitleTrack.cues.length} cues
                          </p>
                        )}

                        <div>
                          <span className="block text-[11px] text-zinc-400 mb-1.5">Font Size</span>
                          <div className="grid grid-cols-3 gap-1 p-0.5 rounded-lg crystal-glass">
                            {SUBTITLE_SIZES.map((sz) => (
                              <button
                                key={sz.value}
                                type="button"
                                onClick={() =>
                                  onUpdateSubtitleSettings({ fontSize: sz.value })
                                }
                                className={`py-1 rounded-md text-[11px] font-medium transition-colors ${
                                  subtitleSettings.fontSize === sz.value
                                    ? 'bg-[#0EA5E9]/25 text-sky-200 border border-[#38BDF8]/45'
                                    : 'text-zinc-400 hover:text-zinc-200'
                                }`}
                              >
                                {sz.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <div className="flex items-center justify-between text-[11px] mb-1.5">
                            <span className="text-zinc-400">Sync Offset</span>
                            <span className="font-mono text-sky-300 tabular-nums">
                              {subtitleSettings.offsetSeconds > 0 ? '+' : ''}
                              {subtitleSettings.offsetSeconds.toFixed(1)}s
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateSubtitleSettings({
                                  offsetSeconds: Math.max(
                                    -2,
                                    Number((subtitleSettings.offsetSeconds - 0.5).toFixed(1))
                                  ),
                                })
                              }
                              className="flex-1 py-1 rounded-lg bg-white/[0.06] hover:bg-[#0EA5E9]/20 font-mono text-xs text-zinc-200 transition-colors"
                            >
                              -0.5s
                            </button>
                            <button
                              type="button"
                              onClick={() => onUpdateSubtitleSettings({ offsetSeconds: 0 })}
                              className="px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] font-mono text-[11px] text-zinc-300 hover:text-white transition-colors"
                            >
                              0s
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateSubtitleSettings({
                                  offsetSeconds: Math.min(
                                    2,
                                    Number((subtitleSettings.offsetSeconds + 0.5).toFixed(1))
                                  ),
                                })
                              }
                              className="flex-1 py-1 rounded-lg bg-white/[0.06] hover:bg-[#0EA5E9]/20 font-mono text-xs text-zinc-200 transition-colors"
                            >
                              +0.5s
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Visual / Color & Tone-Mapping Popover */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenPopover((p) => (p === 'visual' ? null : 'visual'))
                      }
                      aria-label="Visual and color controls"
                      aria-expanded={openPopover === 'visual'}
                      title="Visual / Color & Tone-Mapping"
                      className={`min-h-[38px] min-w-[36px] sm:min-h-[34px] sm:min-w-[34px] rounded-lg flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9] ${
                        isVisualCustomized
                          ? 'text-[#38BDF8] bg-[#0EA5E9]/20 border border-[#38BDF8]/45'
                          : openPopover === 'visual'
                          ? 'text-white bg-white/15'
                          : 'text-zinc-200 hover:text-[#38BDF8] hover:bg-white/10'
                      }`}
                    >
                      <SlidersHorizontal className="w-4 h-4" />
                    </button>

                    {openPopover === 'visual' && (
                      <div
                        role="dialog"
                        aria-label="Visual and color adjustments"
                        className="absolute bottom-full right-0 mb-2 w-68 sm:w-72 p-3.5 rounded-xl crystal-glass-modal z-30 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-zinc-100">
                            Visual & Tone-Map
                          </span>
                          <button
                            type="button"
                            onClick={onResetVisualAdjustments}
                            className="px-2 py-0.5 rounded bg-white/[0.06] hover:bg-[#0EA5E9]/20 text-[11px] font-medium text-sky-200 transition-colors"
                          >
                            Reset
                          </button>
                        </div>

                        <div>
                          <span className="block text-[11px] text-zinc-400 mb-1.5">
                            Tone-Map Mode
                          </span>
                          <div className="grid grid-cols-2 gap-1">
                            {TONE_MAP_PRESETS.map((preset) => (
                              <button
                                key={preset.value}
                                type="button"
                                onClick={() => onChangeToneMapping(preset.value)}
                                className={`px-2 py-1.5 rounded-lg text-[11px] font-medium border transition-colors ${
                                  hdrToneMapping === preset.value
                                    ? 'bg-[#0EA5E9]/20 text-sky-200 border-[#38BDF8]/55'
                                    : 'bg-white/[0.04] text-zinc-400 border-white/[0.12] hover:text-zinc-100'
                                }`}
                              >
                                {preset.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <VisualSlider
                          label="Brightness"
                          value={visualAdjustments.brightness}
                          min={60}
                          max={140}
                          onChange={(val) => onChangeVisualAdjustments({ brightness: val })}
                        />
                        <VisualSlider
                          label="Contrast"
                          value={visualAdjustments.contrast}
                          min={60}
                          max={140}
                          onChange={(val) => onChangeVisualAdjustments({ contrast: val })}
                        />
                        <VisualSlider
                          label="Saturation"
                          value={visualAdjustments.saturation}
                          min={0}
                          max={160}
                          onChange={(val) => onChangeVisualAdjustments({ saturation: val })}
                        />
                      </div>
                    )}
                  </div>

                  {/* Playback Speed Selector */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setOpenPopover((p) => (p === 'speed' ? null : 'speed'))}
                      aria-label={`Playback speed ${playbackSpeed}x`}
                      aria-expanded={openPopover === 'speed'}
                      title="Playback Speed"
                      className="min-h-[38px] sm:min-h-[34px] px-1.5 sm:px-2 rounded-lg text-[11px] sm:text-xs font-mono font-medium text-zinc-200 hover:text-[#38BDF8] hover:bg-white/10 transition-colors tabular-nums whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
                    >
                      {playbackSpeed}x
                    </button>

                    {openPopover === 'speed' && (
                      <div
                        role="menu"
                        aria-label="Select playback speed"
                        className="absolute bottom-full right-0 mb-2 py-1 w-24 rounded-xl crystal-glass-modal z-30"
                      >
                        {SPEED_OPTIONS.map((spd) => (
                          <button
                            key={spd}
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              onChangePlaybackSpeed(spd);
                              setOpenPopover(null);
                            }}
                            className={`w-full px-3 py-1.5 text-left font-mono text-xs tabular-nums flex items-center justify-between transition-colors ${
                              playbackSpeed === spd
                                ? 'text-sky-300 bg-[#0EA5E9]/18 font-semibold'
                                : 'text-zinc-200 hover:bg-white/[0.08]'
                            }`}
                          >
                            <span>{spd}x</span>
                            {playbackSpeed === spd && <span className="text-[10px] text-[#38BDF8]">●</span>}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Aspect Ratio / Fit Toggle */}
                  <button
                    type="button"
                    onClick={onCycleAspectFit}
                    aria-label={`Aspect fit mode: ${aspectFitLabel}`}
                    title={`Aspect Fit: ${aspectFitLabel}`}
                    className="min-h-[38px] sm:min-h-[34px] px-1.5 sm:px-2 rounded-lg text-[11px] sm:text-xs font-medium text-zinc-200 hover:text-[#38BDF8] hover:bg-white/10 inline-flex items-center gap-1 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
                  >
                    <Maximize2 className="w-3.5 h-3.5 hidden sm:inline text-zinc-400" />
                    <span>{aspectFitLabel}</span>
                  </button>

                  {/* Picture-in-Picture Toggle */}
                  <button
                    type="button"
                    onClick={handleTogglePictureInPicture}
                    aria-label="Toggle Picture-in-Picture"
                    title="Picture-in-Picture"
                    className={`hidden xs:inline-flex min-h-[38px] min-w-[36px] sm:min-h-[34px] sm:min-w-[34px] rounded-lg items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9] ${
                      isNativePip || isMiniPipOpen
                        ? 'text-[#38BDF8] bg-[#0EA5E9]/20 border border-[#38BDF8]/45'
                        : 'text-zinc-200 hover:text-[#38BDF8] hover:bg-white/10'
                    }`}
                  >
                    <PictureInPicture2 className="w-4 h-4" />
                  </button>

                  {/* Fullscreen Toggle */}
                  <button
                    type="button"
                    onClick={handleToggleFullscreen}
                    aria-label={isFullscreen ? 'Exit fullscreen (F)' : 'Enter fullscreen (F)'}
                    title="Fullscreen (F)"
                    className="min-h-[38px] min-w-[36px] sm:min-h-[34px] sm:min-w-[34px] rounded-lg flex items-center justify-center text-zinc-200 hover:text-[#38BDF8] hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
                  >
                    {isFullscreen ? (
                      <Minimize className="w-4 h-4" />
                    ) : (
                      <Maximize className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          </>
        )}

        {/* Drag-and-Drop Overlay (Zero-blur) */}
        {isDraggingOver && (
          <div className="pointer-events-none absolute inset-0 z-20 bg-[rgba(10,10,14,0.72)] flex flex-col items-center justify-center p-6 text-center border-2 border-dashed border-[#38BDF8] rounded-xl sm:rounded-2xl">
            <Upload className="w-8 h-8 text-[#38BDF8] mb-2.5" />
            <p className="text-sm sm:text-base font-semibold text-white">
              Drop videos (1K–64K+), photos, or subtitle (.srt / .vtt) files
            </p>
            <p className="text-xs text-zinc-300 mt-1">
              Media items queue immediately; subtitles attach directly to video playback
            </p>
          </div>
        )}
      </div>

      {/* Floating In-App Mini-PiP Window */}
      {isMiniPipOpen && activeTrack && !isRelinkRequired && !isImageTrack && (
        <div
          role="region"
          aria-label="Picture-in-Picture preview"
          className="fixed bottom-16 lg:bottom-5 right-3 sm:right-5 z-40 w-64 sm:w-72 aspect-video rounded-xl overflow-hidden bg-black border border-[#38BDF8]/45 shadow-[0_12px_36px_rgba(0,0,0,0.75)]"
        >
          {activeTrack.posterUrl ? (
            <img
              src={activeTrack.posterUrl}
              alt={activeTrack.title}
              referrerPolicy="no-referrer"
              style={{ filter: combinedFilter }}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-zinc-900">
              <Film className="w-6 h-6 text-[#38BDF8]" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-black/60 flex flex-col justify-between p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-zinc-100 truncate">
                {activeTrack.title}
              </span>
              <button
                type="button"
                onClick={() => setIsMiniPipOpen(false)}
                aria-label="Close Picture-in-Picture"
                className="w-6 h-6 rounded-md bg-black/60 hover:bg-[#0EA5E9]/35 text-zinc-200 flex items-center justify-center shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] text-zinc-300 tabular-nums">
                {formatDuration(currentTime)} / {formatDuration(duration)}
              </span>
              <button
                type="button"
                onClick={onTogglePlay}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="w-7 h-7 rounded-md bg-[#0EA5E9] hover:bg-[#0284C7] text-white flex items-center justify-center"
              >
                {isPlaying ? (
                  <Pause className="w-3.5 h-3.5 fill-white" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-white translate-x-[1px]" />
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});

function VisualSlider({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <div>
      <div className="flex items-center justify-between text-[11px] mb-1">
        <span className="text-zinc-400">{label}</span>
        <span className="font-mono text-sky-300 tabular-nums">{value}%</span>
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
