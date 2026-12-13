import {
  Check,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Crop,
  Download,
  Eye,
  FlipHorizontal2,
  FlipVertical2,
  Image as ImageIcon,
  Info,
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  MediaTrack,
  PlaybackCapabilityStatus,
  PhotoCropAspect,
  PhotoEditState,
  PhotoPresetId,
  SlideshowIntervalSeconds,
} from '../types/media';
import {
  buildPhotoCssFilter,
  CROP_ASPECT_OPTIONS,
  DEFAULT_PHOTO_EDITS,
  exportEditedPhoto,
  isPhotoEdited,
  PHOTO_PRESETS,
} from '../utils/photoExport';

interface PhotoStudioProps {
  track: MediaTrack;
  isPlaying: boolean;
  currentTime: number;
  slideshowIntervalSeconds: SlideshowIntervalSeconds;
  hasPrev: boolean;
  hasNext: boolean;
  isFullscreen: boolean;
  hudFeedback: string | null;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onPrev: () => void;
  onNext: () => void;
  onChangeSlideshowInterval: (seconds: SlideshowIntervalSeconds) => void;
  onToggleFullscreen: () => void;
  onOpenInspector: () => void;
  onClearStage: () => void;
  onOpenFilePicker: () => void;
  onDurationResolved: (
    trackId: string,
    duration: number,
    width?: number,
    height?: number,
    capability?: PlaybackCapabilityStatus
  ) => void;
  onNotify: (message: string) => void;
}

type StudioTab = 'presets' | 'adjust' | 'transform' | 'export';

const SLIDESHOW_OPTIONS: SlideshowIntervalSeconds[] = [3, 5, 8, 12, 15];

export function PhotoStudio({
  track,
  isPlaying,
  currentTime,
  slideshowIntervalSeconds,
  hasPrev,
  hasNext,
  isFullscreen,
  hudFeedback,
  onTogglePlay,
  onSeek,
  onPrev,
  onNext,
  onChangeSlideshowInterval,
  onToggleFullscreen,
  onOpenInspector,
  onClearStage,
  onOpenFilePicker,
  onDurationResolved,
  onNotify,
}: PhotoStudioProps) {
  const sharpenFilterId = useId().replace(/:/g, '_');

  const [editsByTrack, setEditsByTrack] = useState<Record<string, PhotoEditState>>({});
  const [activeTab, setActiveTab] = useState<StudioTab>('adjust');
  const [studioDeckOpen, setStudioDeckOpen] = useState<boolean>(true);
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isComparingOriginal, setIsComparingOriginal] = useState<boolean>(false);
  const [exportFormat, setExportFormat] = useState<'png' | 'jpeg'>('png');
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [imageDecodeWarning, setImageDecodeWarning] = useState<boolean>(false);
  const [slideshowMenuOpen, setSlideshowMenuOpen] = useState<boolean>(false);
  const [touchRipple, setTouchRipple] = useState<{
    side: 'left' | 'right';
    label: string;
    key: number;
  } | null>(null);

  const lastTapRef = useRef<{ time: number; side: 'left' | 'right' | 'center' }>({
    time: 0,
    side: 'center',
  });
  const rippleTimerRef = useRef<number | null>(null);
  const panDragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({ active: false, moved: false, startX: 0, startY: 0, origX: 0, origY: 0 });

  const edits: PhotoEditState = editsByTrack[track.id] || DEFAULT_PHOTO_EDITS;
  const hasEdits = useMemo(() => isPhotoEdited(edits), [edits]);

  const updateEdits = useCallback(
    (patch: Partial<PhotoEditState>) => {
      setEditsByTrack((prev) => ({
        ...prev,
        [track.id]: {
          ...(prev[track.id] || DEFAULT_PHOTO_EDITS),
          ...patch,
        },
      }));
    },
    [track.id]
  );

  const handleResetEdits = useCallback(() => {
    setEditsByTrack((prev) => ({
      ...prev,
      [track.id]: { ...DEFAULT_PHOTO_EDITS },
    }));
    onNotify('Photo edits reset');
  }, [track.id, onNotify]);

  const handleApplyPreset = useCallback(
    (presetId: PhotoPresetId) => {
      const preset = PHOTO_PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      updateEdits({
        preset: presetId,
        ...preset.patch,
      });
      onNotify(`Preset: ${preset.label}`);
    },
    [updateEdits, onNotify]
  );

  // Reset transient zoom/pan/error when switching photos
  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setImageDecodeWarning(false);
    setIsComparingOriginal(false);
    setSlideshowMenuOpen(false);
  }, [track.id]);

  // SVG convolution matrix kernel for real-time Sharpness preview
  const sharpenKernel = useMemo(() => {
    const s = (edits.sharpness / 100) * 0.75;
    const center = (1 + 4 * s).toFixed(3);
    const edge = (-s).toFixed(3);
    return `0 ${edge} 0 ${edge} ${center} ${edge} 0 ${edge} 0`;
  }, [edits.sharpness]);

  const activeFilter = useMemo(() => {
    if (isComparingOriginal) return 'none';
    return buildPhotoCssFilter(edits, edits.sharpness > 0 ? sharpenFilterId : undefined);
  }, [isComparingOriginal, edits, sharpenFilterId]);

  const activeCropSpec = useMemo(
    () => CROP_ASPECT_OPTIONS.find((c) => c.id === edits.cropAspect),
    [edits.cropAspect]
  );

  const slideshowProgress =
    slideshowIntervalSeconds > 0
      ? Math.min(100, Math.max(0, (currentTime / slideshowIntervalSeconds) * 100))
      : 0;

  const adjustZoom = useCallback((delta: number) => {
    setZoom((prev) => {
      const next = Math.min(4, Math.max(0.25, Number((prev + delta).toFixed(2))));
      if (Math.abs(next - 1) < 0.01) {
        setPan({ x: 0, y: 0 });
        return 1;
      }
      return next;
    });
  }, []);

  const resetZoomPan = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const handleWheelZoom = (e: React.WheelEvent<HTMLDivElement>) => {
    if (imageDecodeWarning) return;
    e.preventDefault();
    const step = e.deltaY < 0 ? 0.15 : -0.15;
    adjustZoom(step);
  };

  const triggerTouchRipple = (side: 'left' | 'right', label: string) => {
    setTouchRipple({ side, label, key: Date.now() });
    if (rippleTimerRef.current) window.clearTimeout(rippleTimerRef.current);
    rippleTimerRef.current = window.setTimeout(() => {
      setTouchRipple(null);
    }, 650);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || imageDecodeWarning) return;
    if (zoom > 1 || pan.x !== 0 || pan.y !== 0) {
      panDragRef.current = {
        active: true,
        moved: false,
        startX: e.clientX,
        startY: e.clientY,
        origX: pan.x,
        origY: pan.y,
      };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!panDragRef.current.active) return;
    const dx = e.clientX - panDragRef.current.startX;
    const dy = e.clientY - panDragRef.current.startY;
    if (Math.hypot(dx, dy) > 4) {
      panDragRef.current.moved = true;
    }
    setPan({
      x: panDragRef.current.origX + dx,
      y: panDragRef.current.origY + dy,
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const wasPanning = panDragRef.current.moved;
    panDragRef.current.active = false;
    panDragRef.current.moved = false;
    if (wasPanning || imageDecodeWarning) return;

    if (e.pointerType === 'touch') {
      const rect = e.currentTarget.getBoundingClientRect();
      const ratio = (e.clientX - rect.left) / rect.width;
      const side: 'left' | 'right' | 'center' =
        ratio < 0.38 ? 'left' : ratio > 0.62 ? 'right' : 'center';
      const now = Date.now();
      const isDoubleTap =
        now - lastTapRef.current.time < 280 &&
        lastTapRef.current.side === side &&
        side !== 'center';

      if (isDoubleTap) {
        lastTapRef.current = { time: 0, side: 'center' };
        if (side === 'left' && hasPrev) {
          onPrev();
          triggerTouchRipple('left', 'Prev Photo');
        } else if (side === 'right' && hasNext) {
          onNext();
          triggerTouchRipple('right', 'Next Photo');
        }
      } else {
        lastTapRef.current = { time: now, side };
      }
    }
  };

  const handleExport = async () => {
    if (!track.srcUrl || isExporting) return;
    setIsExporting(true);
    try {
      await exportEditedPhoto(
        track.srcUrl,
        edits,
        exportFormat,
        track.fileName || track.title
      );
      onNotify(`Exported ${exportFormat.toUpperCase()}`);
    } catch {
      onNotify('Export failed — check file access');
    } finally {
      setIsExporting(false);
    }
  };

  const transformCss = isComparingOriginal
    ? `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`
    : `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom}) rotate(${
        edits.rotate90 + edits.freeRotate
      }deg) scaleX(${edits.flipH ? -1 : 1}) scaleY(${edits.flipV ? -1 : 1})`;

  return (
    <div className={`relative flex flex-col w-full ${isFullscreen ? 'h-full' : ''}`}>
      {/* Hidden SVG Sharpen Convolution Filter */}
      <svg className="hidden" aria-hidden="true">
        <defs>
          <filter id={sharpenFilterId} colorInterpolationFilters="sRGB">
            <feConvolveMatrix
              order="3"
              kernelMatrix={sharpenKernel}
              preserveAlpha="true"
            />
          </filter>
        </defs>
      </svg>

      {/* Photo Viewport Canvas */}
      <div
        onWheel={handleWheelZoom}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onDoubleClick={() => {
          if (zoom !== 1 || pan.x !== 0 || pan.y !== 0) {
            resetZoomPan();
          } else {
            onToggleFullscreen();
          }
        }}
        className={`relative w-full overflow-hidden bg-[#040407] select-none flex items-center justify-center ${
          isFullscreen
            ? 'flex-1 min-h-0'
            : 'aspect-[4/3] sm:aspect-video min-h-[260px] sm:min-h-[380px]'
        } ${zoom > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'}`}
      >
        {!imageDecodeWarning && track.srcUrl ? (
          <div
            className="relative flex items-center justify-center overflow-hidden transition-all duration-150"
            style={
              !isComparingOriginal && activeCropSpec?.ratio
                ? {
                    aspectRatio: `${activeCropSpec.ratio}`,
                    height: activeCropSpec.ratio < 1 ? '92%' : undefined,
                    width: activeCropSpec.ratio >= 1 ? 'min(92%, 100%)' : undefined,
                    maxHeight: '94%',
                    maxWidth: '94%',
                    boxShadow: '0 0 0 9999px rgba(4, 4, 7, 0.72)',
                    border: '1px solid rgba(56, 189, 248, 0.5)',
                  }
                : {
                    width: '100%',
                    height: '100%',
                  }
            }
          >
            <img
              key={track.id}
              src={track.srcUrl}
              alt={track.title}
              draggable={false}
              referrerPolicy="no-referrer"
              onLoad={(e) => {
                const img = e.currentTarget;
                onDurationResolved(
                  track.id,
                  0,
                  img.naturalWidth || undefined,
                  img.naturalHeight || undefined,
                  'Native Image Renderer'
                );
              }}
              onError={() => {
                setImageDecodeWarning(true);
                onDurationResolved(
                  track.id,
                  0,
                  track.width,
                  track.height,
                  'Fallback Preview'
                );
              }}
              style={{
                filter: activeFilter,
                transform: transformCss,
              }}
              className="w-full h-full object-contain transition-transform duration-150"
            />

            {/* Cool Warmth Screen Tint Overlay (matches canvas export) */}
            {!isComparingOriginal && edits.warmth < -2 && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 mix-blend-screen"
                style={{
                  backgroundColor: `rgba(56, 189, 248, ${(
                    (Math.abs(edits.warmth) / 100) *
                    0.14
                  ).toFixed(3)})`,
                }}
              />
            )}

            {/* Live Vignette Overlay */}
            {!isComparingOriginal && edits.vignette > 0 && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background: `radial-gradient(circle at center, rgba(0,0,0,0) ${Math.max(
                    22,
                    50 - edits.vignette * 0.22
                  )}%, rgba(0,0,0,${Math.min(0.82, (edits.vignette / 100) * 0.78).toFixed(
                    3
                  )}) 100%)`,
                }}
              />
            )}
          </div>
        ) : (
          /* Graceful Unsupported Image Codec Guidance */
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full h-full flex flex-col items-center justify-center p-5 sm:p-8 text-center bg-[#08080D]"
          >
            <div className="w-12 h-12 rounded-2xl bg-[#0EA5E9]/15 border border-[#0EA5E9]/40 flex items-center justify-center mb-3">
              <ImageIcon className="w-6 h-6 text-[#38BDF8]" />
            </div>
            <h3 className="text-sm sm:text-base font-semibold text-zinc-100">
              Unsupported image format in this browser
            </h3>
            <p className="mt-1.5 text-xs text-zinc-400 max-w-md leading-relaxed">
              This browser cannot natively decode{' '}
              <span className="font-mono text-sky-300">
                {track.codec} · {track.container || 'Image'}
              </span>
              . Try JPG, PNG, WebP, AVIF, GIF, or SVG, or save a copy to open natively.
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
              {track.srcUrl && (
                <a
                  href={track.srcUrl}
                  download={track.fileName || track.title}
                  className="min-h-[40px] px-3.5 rounded-xl crystal-glass hover:border-[#0EA5E9]/50 text-zinc-100 text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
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
        )}

        {/* Prev / Next Floating Chevrons */}
        {hasPrev && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onPrev();
            }}
            aria-label="Previous photo"
            title="Previous photo (←)"
            className="absolute left-3 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full crystal-glass hover:border-[#0EA5E9]/60 flex items-center justify-center text-white transition-all"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}
        {hasNext && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onNext();
            }}
            aria-label="Next photo"
            title="Next photo (→)"
            className="absolute right-3 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full crystal-glass hover:border-[#0EA5E9]/60 flex items-center justify-center text-white transition-all"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}

        {/* Double-tap Nav Ripple */}
        {touchRipple && (
          <div
            key={touchRipple.key}
            aria-hidden="true"
            className={`pointer-events-none absolute inset-y-0 w-[38%] flex flex-col items-center justify-center bg-[#0EA5E9]/15 animate-pulse ${
              touchRipple.side === 'left'
                ? 'left-0 rounded-r-full'
                : 'right-0 rounded-l-full'
            }`}
          >
            <span className="font-mono text-xs font-semibold text-sky-100">
              {touchRipple.label}
            </span>
          </div>
        )}

        {/* Top Photo Studio Overlay Strip */}
        <div className="pointer-events-none absolute inset-x-0 top-0 p-3 sm:p-4 bg-gradient-to-b from-black/80 via-black/35 to-transparent flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono text-zinc-200/90 tabular-nums">
              <span className="px-1.5 py-0.5 rounded bg-[#0EA5E9]/25 border border-[#38BDF8]/55 text-sky-200 font-bold leading-none">
                {track.resolution}
              </span>
              <span>PHOTO STUDIO · {track.codec}</span>
              {zoom !== 1 && (
                <span className="text-sky-300 font-semibold">
                  · {Math.round(zoom * 100)}%
                </span>
              )}
              {hasEdits && !isComparingOriginal && (
                <span className="px-1.5 py-0.5 rounded bg-[#0EA5E9]/20 border border-[#38BDF8]/40 text-sky-200 text-[10px] font-semibold leading-none">
                  EDITED
                </span>
              )}
              {isComparingOriginal && (
                <span className="px-1.5 py-0.5 rounded bg-white/15 border border-white/40 text-white text-[10px] font-semibold leading-none">
                  ORIGINAL
                </span>
              )}
            </div>
            <h2 className="text-sm sm:text-base font-semibold text-white truncate mt-0.5">
              {track.title}
            </h2>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
            {/* Hold to Compare Original */}
            {hasEdits && (
              <button
                type="button"
                onPointerDown={() => setIsComparingOriginal(true)}
                onPointerUp={() => setIsComparingOriginal(false)}
                onPointerLeave={() => setIsComparingOriginal(false)}
                onPointerCancel={() => setIsComparingOriginal(false)}
                onKeyDown={(e) => {
                  if (e.key === ' ' || e.key === 'Enter') setIsComparingOriginal(true);
                }}
                onKeyUp={() => setIsComparingOriginal(false)}
                title="Hold to compare original photo"
                className={`min-h-[36px] px-2.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-all select-none ${
                  isComparingOriginal
                    ? 'bg-[#0EA5E9] text-white border border-sky-300'
                    : 'crystal-glass hover:border-[#38BDF8]/60 text-zinc-100'
                }`}
              >
                <Columns2 className="w-3.5 h-3.5 text-[#38BDF8]" />
                <span className="hidden md:inline">Hold Compare</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setStudioDeckOpen((o) => !o)}
              title={studioDeckOpen ? 'Hide Studio Editor' : 'Show Studio Editor'}
              className={`min-h-[36px] px-2.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-all ${
                studioDeckOpen
                  ? 'bg-[#0EA5E9]/20 border border-[#38BDF8]/55 text-sky-200'
                  : 'crystal-glass hover:border-[#38BDF8]/55 text-zinc-100'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span className="hidden sm:inline">Studio</span>
            </button>

            <button
              type="button"
              onClick={onOpenInspector}
              className="min-h-[36px] px-2.5 rounded-lg crystal-glass hover:border-[#38BDF8]/60 text-zinc-100 hover:text-white text-xs font-medium inline-flex items-center gap-1.5 transition-all"
              title="Media Inspector (I)"
              aria-label="Open Media Inspector"
            >
              <Info className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span className="hidden md:inline">Inspector</span>
            </button>

            <button
              type="button"
              onClick={onToggleFullscreen}
              className="min-h-[36px] min-w-[36px] rounded-lg crystal-glass hover:border-[#38BDF8]/60 text-zinc-100 hover:text-white flex items-center justify-center transition-all"
              title="Fullscreen (F)"
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            >
              {isFullscreen ? (
                <Minimize className="w-3.5 h-3.5" />
              ) : (
                <Maximize className="w-3.5 h-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={onClearStage}
              className="min-h-[36px] min-w-[36px] rounded-lg crystal-glass hover:border-[#38BDF8]/60 text-zinc-100 hover:text-white flex items-center justify-center transition-all"
              title="Close active photo"
              aria-label="Close Stage"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Slideshow Progress Strip when Slideshow is Running */}
        {isPlaying && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-white/10">
            <div
              className="h-full bg-[#0EA5E9] shadow-[0_0_10px_rgba(14,165,233,0.75)] transition-[width] duration-150"
              style={{ width: `${slideshowProgress}%` }}
            />
          </div>
        )}

        {/* HUD Feedback Pill */}
        {hudFeedback && (
          <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-20 px-3 py-1.5 rounded-lg crystal-glass-modal border-[#38BDF8]/50 font-mono text-xs font-medium text-sky-200 tabular-nums shadow-lg">
            {hudFeedback}
          </div>
        )}
      </div>

      {/* Dedicated Photo Studio Controls & Editing Deck */}
      {studioDeckOpen && !imageDecodeWarning && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="border-t border-white/[0.14] bg-[rgba(10,10,14,0.68)] px-3 sm:px-4 py-3 space-y-3"
        >
          {/* Studio Navigation + Zoom + Mode Tabs Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Left: Slideshow + Zoom */}
            <div className="flex items-center gap-1 flex-wrap">
              <button
                type="button"
                onClick={onTogglePlay}
                title={isPlaying ? 'Pause Slideshow (Space)' : 'Play Slideshow (Space)'}
                className="min-h-[36px] px-2.5 rounded-lg bg-[#0EA5E9] hover:bg-[#0284C7] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-[0_0_14px_rgba(14,165,233,0.38)] transition-colors"
              >
                {isPlaying ? (
                  <Pause className="w-3.5 h-3.5 fill-white" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-white translate-x-[0.5px]" />
                )}
                <span className="hidden xs:inline">
                  {isPlaying ? 'Pause' : 'Slideshow'}
                </span>
              </button>

              {/* Slideshow Interval Selector */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setSlideshowMenuOpen((o) => !o)}
                  title="Slideshow interval"
                  className="min-h-[36px] px-2 rounded-lg crystal-glass hover:border-[#38BDF8]/50 font-mono text-xs text-sky-200 tabular-nums"
                >
                  {slideshowIntervalSeconds}s
                </button>
                {slideshowMenuOpen && (
                  <div className="absolute bottom-full left-0 mb-1.5 py-1 w-24 rounded-xl crystal-glass-modal z-30">
                    {SLIDESHOW_OPTIONS.map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => {
                          onChangeSlideshowInterval(sec);
                          setSlideshowMenuOpen(false);
                        }}
                        className={`w-full px-3 py-1.5 text-left font-mono text-xs tabular-nums flex items-center justify-between ${
                          slideshowIntervalSeconds === sec
                            ? 'text-sky-300 bg-[#0EA5E9]/20 font-semibold'
                            : 'text-zinc-200 hover:bg-white/[0.08]'
                        }`}
                      >
                        <span>{sec}s</span>
                        {slideshowIntervalSeconds === sec && (
                          <span className="text-[10px] text-[#38BDF8]">●</span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="h-5 w-px bg-white/[0.12] mx-0.5 hidden sm:block" />

              {/* Zoom Controls (25% - 400%) */}
              <button
                type="button"
                onClick={() => adjustZoom(-0.25)}
                disabled={zoom <= 0.25}
                aria-label="Zoom out"
                title="Zoom out (-25%)"
                className="min-h-[36px] min-w-[34px] rounded-lg crystal-glass hover:border-[#38BDF8]/50 flex items-center justify-center text-zinc-200 disabled:opacity-30"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={resetZoomPan}
                title="Reset Zoom to 100%"
                className="min-h-[36px] px-2 rounded-lg crystal-glass hover:border-[#38BDF8]/50 font-mono text-xs text-sky-200 tabular-nums"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                onClick={() => adjustZoom(0.25)}
                disabled={zoom >= 4}
                aria-label="Zoom in"
                title="Zoom in (+25%)"
                className="min-h-[36px] min-w-[34px] rounded-lg crystal-glass hover:border-[#38BDF8]/50 flex items-center justify-center text-zinc-200 disabled:opacity-30"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Center/Right: Studio Editor Mode Tabs */}
            <div className="flex items-center gap-1 overflow-x-auto">
              <StudioTabBtn
                active={activeTab === 'presets'}
                onClick={() => setActiveTab('presets')}
                icon={<Sparkles className="w-3.5 h-3.5" />}
                label="Presets"
              />
              <StudioTabBtn
                active={activeTab === 'adjust'}
                onClick={() => setActiveTab('adjust')}
                icon={<SlidersHorizontal className="w-3.5 h-3.5" />}
                label="Adjust"
              />
              <StudioTabBtn
                active={activeTab === 'transform'}
                onClick={() => setActiveTab('transform')}
                icon={<Crop className="w-3.5 h-3.5" />}
                label="Transform"
              />
              <StudioTabBtn
                active={activeTab === 'export'}
                onClick={() => setActiveTab('export')}
                icon={<Download className="w-3.5 h-3.5" />}
                label="Export"
              />

              {hasEdits && (
                <button
                  type="button"
                  onClick={handleResetEdits}
                  title="Reset all photo edits"
                  className="min-h-[36px] px-2.5 rounded-lg bg-white/[0.06] hover:bg-[#0EA5E9]/20 border border-white/[0.14] text-xs font-medium text-sky-200 inline-flex items-center gap-1 transition-colors shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Reset</span>
                </button>
              )}
            </div>
          </div>

          {/* Active Tool Panel */}
          {activeTab === 'presets' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
              {PHOTO_PRESETS.map((preset) => {
                const selected = edits.preset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleApplyPreset(preset.id)}
                    className={`min-h-[42px] px-2.5 py-2 rounded-xl text-xs font-medium flex items-center justify-between gap-1.5 border transition-all ${
                      selected
                        ? 'bg-[#0EA5E9]/20 border-[#38BDF8]/65 text-sky-100 shadow-[0_0_14px_rgba(14,165,233,0.22)]'
                        : 'bg-white/[0.04] border-white/[0.12] text-zinc-300 hover:text-white hover:border-white/25'
                    }`}
                  >
                    <span className="truncate">{preset.label}</span>
                    {selected && <Check className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}

          {activeTab === 'adjust' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-2.5">
              <PhotoSlider
                label="Brightness"
                value={edits.brightness}
                min={50}
                max={150}
                unit="%"
                onChange={(v) => updateEdits({ brightness: v })}
              />
              <PhotoSlider
                label="Contrast"
                value={edits.contrast}
                min={50}
                max={150}
                unit="%"
                onChange={(v) => updateEdits({ contrast: v })}
              />
              <PhotoSlider
                label="Saturation"
                value={edits.saturation}
                min={0}
                max={200}
                unit="%"
                onChange={(v) => updateEdits({ saturation: v })}
              />
              <PhotoSlider
                label="Exposure"
                value={edits.exposure}
                min={-100}
                max={100}
                showSigned
                onChange={(v) => updateEdits({ exposure: v })}
              />
              <PhotoSlider
                label="Sharpness"
                value={edits.sharpness}
                min={0}
                max={100}
                unit="%"
                onChange={(v) => updateEdits({ sharpness: v })}
              />
              <PhotoSlider
                label="Warmth"
                value={edits.warmth}
                min={-100}
                max={100}
                showSigned
                onChange={(v) => updateEdits({ warmth: v })}
              />
              <PhotoSlider
                label="Vignette"
                value={edits.vignette}
                min={0}
                max={100}
                unit="%"
                onChange={(v) => updateEdits({ vignette: v })}
              />
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() =>
                    updateEdits({
                      preset: 'original',
                      brightness: 100,
                      contrast: 100,
                      saturation: 100,
                      exposure: 0,
                      sharpness: 0,
                      warmth: 0,
                      vignette: 0,
                    })
                  }
                  className="w-full min-h-[36px] rounded-xl crystal-glass hover:border-[#38BDF8]/55 text-xs font-medium text-sky-200 inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#38BDF8]" />
                  <span>Reset Tone</span>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'transform' && (
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              {/* Rotate & Flip Actions */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    updateEdits({ rotate90: (edits.rotate90 + 270) % 360 })
                  }
                  className="min-h-[38px] px-3 rounded-xl crystal-glass hover:border-[#38BDF8]/55 text-xs font-medium text-zinc-100 inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#38BDF8]" />
                  <span>-90°</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateEdits({ rotate90: (edits.rotate90 + 90) % 360 })
                  }
                  className="min-h-[38px] px-3 rounded-xl crystal-glass hover:border-[#38BDF8]/55 text-xs font-medium text-zinc-100 inline-flex items-center gap-1.5"
                >
                  <RotateCw className="w-3.5 h-3.5 text-[#38BDF8]" />
                  <span>+90°</span>
                </button>
                <button
                  type="button"
                  onClick={() => updateEdits({ flipH: !edits.flipH })}
                  className={`min-h-[38px] px-3 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 border transition-colors ${
                    edits.flipH
                      ? 'bg-[#0EA5E9]/20 border-[#38BDF8]/60 text-sky-200'
                      : 'crystal-glass text-zinc-200 hover:border-[#38BDF8]/50'
                  }`}
                >
                  <FlipHorizontal2 className="w-3.5 h-3.5 text-[#38BDF8]" />
                  <span>Flip H</span>
                </button>
                <button
                  type="button"
                  onClick={() => updateEdits({ flipV: !edits.flipV })}
                  className={`min-h-[38px] px-3 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 border transition-colors ${
                    edits.flipV
                      ? 'bg-[#0EA5E9]/20 border-[#38BDF8]/60 text-sky-200'
                      : 'crystal-glass text-zinc-200 hover:border-[#38BDF8]/50'
                  }`}
                >
                  <FlipVertical2 className="w-3.5 h-3.5 text-[#38BDF8]" />
                  <span>Flip V</span>
                </button>
              </div>

              {/* Free Straighten Rotation */}
              <div className="flex-1 max-w-xs">
                <PhotoSlider
                  label="Straighten"
                  value={edits.freeRotate}
                  min={-45}
                  max={45}
                  unit="°"
                  showSigned
                  onChange={(v) => updateEdits({ freeRotate: v })}
                />
              </div>

              {/* Crop Aspect Presets */}
              <div className="flex flex-wrap items-center gap-1">
                {CROP_ASPECT_OPTIONS.map((crop) => {
                  const selected = edits.cropAspect === crop.id;
                  return (
                    <button
                      key={crop.id}
                      type="button"
                      onClick={() => updateEdits({ cropAspect: crop.id as PhotoCropAspect })}
                      className={`min-h-[36px] px-2.5 rounded-lg font-mono text-xs font-medium border transition-colors ${
                        selected
                          ? 'bg-[#0EA5E9]/20 border-[#38BDF8]/60 text-sky-200'
                          : 'bg-white/[0.04] border-white/[0.12] text-zinc-400 hover:text-white'
                      }`}
                    >
                      {crop.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'export' && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs text-zinc-400">Output Format:</span>
                <div className="inline-flex p-0.5 rounded-lg crystal-glass">
                  <button
                    type="button"
                    onClick={() => setExportFormat('png')}
                    className={`px-3 py-1 rounded-md font-mono text-xs font-medium transition-colors ${
                      exportFormat === 'png'
                        ? 'bg-[#0EA5E9]/25 text-sky-200 border border-[#38BDF8]/50'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    PNG Lossless
                  </button>
                  <button
                    type="button"
                    onClick={() => setExportFormat('jpeg')}
                    className={`px-3 py-1 rounded-md font-mono text-xs font-medium transition-colors ${
                      exportFormat === 'jpeg'
                        ? 'bg-[#0EA5E9]/25 text-sky-200 border border-[#38BDF8]/50'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    JPEG 94%
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onPointerDown={() => setIsComparingOriginal(true)}
                  onPointerUp={() => setIsComparingOriginal(false)}
                  onPointerLeave={() => setIsComparingOriginal(false)}
                  className="min-h-[40px] px-3.5 rounded-xl crystal-glass hover:border-[#38BDF8]/55 text-xs font-medium text-zinc-100 inline-flex items-center gap-1.5"
                >
                  <Eye className="w-3.5 h-3.5 text-[#38BDF8]" />
                  <span>Hold Original</span>
                </button>

                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() => void handleExport()}
                  className="min-h-[40px] px-4 rounded-xl bg-[#0EA5E9] hover:bg-[#0284C7] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-[0_0_18px_rgba(14,165,233,0.4)] transition-all"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>
                    {isExporting
                      ? 'Rendering...'
                      : `Export Edited ${exportFormat.toUpperCase()}`}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function StudioTabBtn({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-[36px] px-2.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 border transition-colors ${
        active
          ? 'bg-[#0EA5E9]/20 border-[#38BDF8]/55 text-sky-100'
          : 'bg-white/[0.04] border-white/[0.1] text-zinc-300 hover:text-white'
      }`}
    >
      <span className={active ? 'text-[#38BDF8]' : 'text-zinc-400'}>{icon}</span>
      <span>{label}</span>
    </button>
  );
}

function PhotoSlider({
  label,
  value,
  min,
  max,
  unit = '',
  showSigned = false,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  unit?: string;
  showSigned?: boolean;
  onChange: (value: number) => void;
}) {
  const display = `${showSigned && value > 0 ? '+' : ''}${value}${unit}`;
  return (
    <div>
      <div className="flex items-center justify-between text-[11px] mb-1">
        <span className="text-zinc-300">{label}</span>
        <span className="font-mono text-sky-300 tabular-nums">{display}</span>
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
