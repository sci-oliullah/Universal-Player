import {
  ArrowDown,
  ArrowUp,
  Film,
  GripVertical,
  Image as ImageIcon,
  PanelRightClose,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import React, { useState } from 'react';
import { formatDuration } from '../data/demoTracks';
import { MediaTrack } from '../types/media';

interface PlaylistPanelProps {
  tracks: MediaTrack[];
  activeTrackId: string | null;
  isPlaying: boolean;
  isDesktopOpen: boolean;
  isMobileSheetOpen: boolean;
  onSelectTrack: (trackId: string) => void;
  onRemoveTrack: (trackId: string) => void;
  onMoveTrack: (fromIndex: number, toIndex: number) => void;
  onAddFiles: () => void;
  onRestoreDemo: () => void;
  onCollapseDesktop: () => void;
  onCloseMobileSheet: () => void;
}

interface PlaylistRowProps {
  track: MediaTrack;
  index: number;
  total: number;
  isActive: boolean;
  isPlaying: boolean;
  onSelect: () => void;
  onRemove: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDragStart: (index: number) => void;
  onDragOver: (e: React.DragEvent, index: number) => void;
  onDropItem: (index: number) => void;
  isDragTarget: boolean;
}

function PlaylistRow({
  track,
  index,
  total,
  isActive,
  isPlaying,
  onSelect,
  onRemove,
  onMoveUp,
  onMoveDown,
  onDragStart,
  onDragOver,
  onDropItem,
  isDragTarget,
}: PlaylistRowProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const isImage = track.mediaType === 'image';

  return (
    <div
      draggable
      onDragStart={() => onDragStart(index)}
      onDragOver={(e) => onDragOver(e, index)}
      onDrop={() => onDropItem(index)}
      className={`group relative flex items-center gap-3 p-2.5 rounded-xl border transition-all ${
        isDragTarget
          ? 'border-[#38BDF8]/80 bg-[#0EA5E9]/15 shadow-[0_0_16px_rgba(14,165,233,0.22)]'
          : isActive
          ? 'border-[#38BDF8]/60 bg-[#0EA5E9]/[0.12] shadow-[0_0_20px_rgba(14,165,233,0.18)]'
          : 'border-white/[0.12] bg-[rgba(10,10,14,0.35)] hover:bg-[rgba(255,255,255,0.06)] hover:border-white/[0.22]'
      }`}
    >
      {/* Drag Handle (Desktop) */}
      <div
        className="hidden sm:flex items-center justify-center text-zinc-500 group-hover:text-zinc-300 cursor-grab active:cursor-grabbing shrink-0"
        aria-hidden="true"
      >
        <GripVertical className="w-4 h-4" />
      </div>

      {/* Clickable Main Track Area */}
      <button
        type="button"
        onClick={onSelect}
        className="flex items-center gap-3 min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9] rounded-lg"
      >
        {/* 16:9 Thumbnail Placeholder / Poster */}
        <div className="relative w-24 sm:w-[104px] aspect-video rounded-lg overflow-hidden bg-[#0E1017] border border-white/[0.16] shrink-0 flex items-center justify-center">
          {track.posterUrl && !imgFailed ? (
            <img
              src={track.posterUrl}
              alt={track.title}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-zinc-900 via-[#101018] to-black flex items-center justify-center">
              {isImage ? (
                <ImageIcon className="w-5 h-5 text-zinc-500" />
              ) : (
                <Film className="w-5 h-5 text-zinc-500" />
              )}
            </div>
          )}

          {/* Active Track Indicator Overlay */}
          {isActive && (
            <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
              <div className="w-7 h-7 rounded-full bg-[#0EA5E9] text-white flex items-center justify-center shadow-[0_0_12px_rgba(14,165,233,0.75)]">
                {isImage && !isPlaying ? (
                  <ImageIcon className="w-3.5 h-3.5" />
                ) : isPlaying ? (
                  <Pause className="w-3.5 h-3.5 fill-white" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-white translate-x-[1px]" />
                )}
              </div>
            </div>
          )}

          {/* Duration / Photo Overlay */}
          <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/80 border border-white/10 font-mono text-[10px] font-medium text-zinc-100 tabular-nums leading-none">
            {isImage ? 'PHOTO' : formatDuration(track.durationSeconds)}
          </span>
        </div>

        {/* Metadata */}
        <div className="min-w-0 flex-1">
          <p
            className={`text-sm font-semibold truncate ${
              isActive ? 'text-sky-300' : 'text-zinc-100'
            }`}
          >
            {track.title}
          </p>

          <div className="mt-1 flex items-center gap-1.5 text-[11px] font-mono tabular-nums">
            <span
              className={`px-1.5 py-0.5 rounded border font-bold leading-none ${
                isActive
                  ? 'bg-[#0EA5E9]/25 border-[#38BDF8]/60 text-sky-200'
                  : 'bg-[#0EA5E9]/12 border-[#38BDF8]/35 text-sky-300'
              }`}
            >
              {track.resolution}
            </span>
            <span className="text-zinc-300 truncate">
              {isImage ? `Photo · ${track.codec}` : `${track.colorSpace} · ${track.codec}`}
            </span>
          </div>

          <p
            className={`mt-1 text-[11px] truncate ${
              track.needsRelink
                ? 'text-sky-300'
                : isActive
                ? 'text-sky-200/90'
                : 'text-zinc-400'
            }`}
          >
            {track.needsRelink
              ? 'Session expired · Tap to re-link file'
              : isActive
              ? isImage
                ? isPlaying
                  ? 'Slideshow Active'
                  : 'Photo Studio'
                : isPlaying
                ? 'Now Playing'
                : 'Paused'
              : track.subtitle}
          </p>
        </div>
      </button>

      {/* Reorder & Remove Controls */}
      <div className="flex flex-col sm:flex-row items-center gap-0.5 shrink-0">
        <button
          type="button"
          onClick={onMoveUp}
          disabled={index === 0}
          aria-label={`Move ${track.title} up`}
          title="Move up"
          className="min-h-[36px] min-w-[36px] sm:min-h-[30px] sm:min-w-[30px] rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.1] disabled:opacity-25 disabled:pointer-events-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
        >
          <ArrowUp className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={onMoveDown}
          disabled={index === total - 1}
          aria-label={`Move ${track.title} down`}
          title="Move down"
          className="min-h-[36px] min-w-[36px] sm:min-h-[30px] sm:min-w-[30px] rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.1] disabled:opacity-25 disabled:pointer-events-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
        >
          <ArrowDown className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${track.title} from queue`}
          title="Remove"
          className="min-h-[36px] min-w-[36px] sm:min-h-[30px] sm:min-w-[30px] rounded-lg flex items-center justify-center text-zinc-400 hover:text-[#38BDF8] hover:bg-[#0EA5E9]/15 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

function PlaylistContent({
  tracks,
  activeTrackId,
  isPlaying,
  onSelectTrack,
  onRemoveTrack,
  onMoveTrack,
  onAddFiles,
  onRestoreDemo,
  headerRightAction,
}: {
  tracks: MediaTrack[];
  activeTrackId: string | null;
  isPlaying: boolean;
  onSelectTrack: (trackId: string) => void;
  onRemoveTrack: (trackId: string) => void;
  onMoveTrack: (fromIndex: number, toIndex: number) => void;
  onAddFiles: () => void;
  onRestoreDemo: () => void;
  headerRightAction?: React.ReactNode;
}) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const handleDragStart = (index: number) => {
    setDragIndex(index);
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (dragOverIndex !== index) {
      setDragOverIndex(index);
    }
  };

  const handleDropItem = (targetIndex: number) => {
    if (dragIndex !== null && dragIndex !== targetIndex) {
      onMoveTrack(dragIndex, targetIndex);
    }
    setDragIndex(null);
    setDragOverIndex(null);
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 px-4 py-3.5 border-b border-white/[0.14] shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="text-sm font-semibold text-zinc-100 whitespace-nowrap">Media Queue</h2>
          <span className="font-mono text-xs text-sky-300 tabular-nums">({tracks.length})</span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onAddFiles}
            className="min-h-[36px] px-3 rounded-lg crystal-glass hover:border-[#38BDF8]/50 text-xs font-medium text-zinc-100 inline-flex items-center gap-1.5 transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
          >
            <Plus className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span>Add</span>
          </button>
          {headerRightAction}
        </div>
      </div>

      {/* List or Empty State */}
      {tracks.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center min-h-[220px]">
          <div className="w-11 h-11 rounded-xl crystal-glass flex items-center justify-center mb-3">
            <Film className="w-5 h-5 text-[#38BDF8]" />
          </div>
          <p className="text-sm font-medium text-zinc-200">Your queue is empty</p>
          <p className="mt-1 text-xs text-zinc-400 max-w-[240px] leading-relaxed">
            Add local videos (1K–64K+) or photos in any format, or load the built-in reference reels.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={onAddFiles}
              className="min-h-[40px] px-3.5 rounded-lg bg-[#0EA5E9] hover:bg-[#0284C7] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-[0_0_14px_rgba(14,165,233,0.35)] transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Media</span>
            </button>
            <button
              type="button"
              onClick={onRestoreDemo}
              className="min-h-[40px] px-3.5 rounded-lg crystal-glass hover:border-[#38BDF8]/45 text-zinc-200 text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span>Load Demo</span>
            </button>
          </div>
        </div>
      ) : (
        <div
          className="flex-1 overflow-y-auto cinema-scroll p-3 space-y-2"
          onDragEnd={() => {
            setDragIndex(null);
            setDragOverIndex(null);
          }}
        >
          {tracks.map((track, idx) => (
            <PlaylistRow
              key={track.id}
              track={track}
              index={idx}
              total={tracks.length}
              isActive={track.id === activeTrackId}
              isPlaying={track.id === activeTrackId && isPlaying}
              onSelect={() => onSelectTrack(track.id)}
              onRemove={() => onRemoveTrack(track.id)}
              onMoveUp={() => onMoveTrack(idx, idx - 1)}
              onMoveDown={() => onMoveTrack(idx, idx + 1)}
              onDragStart={handleDragStart}
              onDragOver={handleDragOver}
              onDropItem={handleDropItem}
              isDragTarget={dragOverIndex === idx && dragIndex !== idx}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function PlaylistPanel({
  tracks,
  activeTrackId,
  isPlaying,
  isDesktopOpen,
  isMobileSheetOpen,
  onSelectTrack,
  onRemoveTrack,
  onMoveTrack,
  onAddFiles,
  onRestoreDemo,
  onCollapseDesktop,
  onCloseMobileSheet,
}: PlaylistPanelProps) {
  return (
    <>
      {/* 1. Desktop Collapsible Right-Side Drawer */}
      <aside
        aria-label="Media queue drawer"
        className={`hidden lg:flex flex-col shrink-0 bg-[rgba(10,10,14,0.44)] border-l border-white/[0.16] shadow-[inset_1px_0_0_rgba(255,255,255,0.08)] transition-all duration-200 overflow-hidden ${
          isDesktopOpen ? 'w-[360px] xl:w-[390px] opacity-100' : 'w-0 border-l-0 opacity-0 pointer-events-none'
        }`}
      >
        <div className="w-[360px] xl:w-[390px] h-full flex flex-col">
          <PlaylistContent
            tracks={tracks}
            activeTrackId={activeTrackId}
            isPlaying={isPlaying}
            onSelectTrack={onSelectTrack}
            onRemoveTrack={onRemoveTrack}
            onMoveTrack={onMoveTrack}
            onAddFiles={onAddFiles}
            onRestoreDemo={onRestoreDemo}
            headerRightAction={
              <button
                type="button"
                onClick={onCollapseDesktop}
                aria-label="Collapse playlist drawer"
                title="Collapse drawer"
                className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.1] transition-colors"
              >
                <PanelRightClose className="w-4 h-4" />
              </button>
            }
          />
        </div>
      </aside>

      {/* 2. Mobile / Tablet Inline Playlist Section */}
      <section
        aria-label="Up next queue"
        className="lg:hidden mt-4 rounded-2xl crystal-glass-panel overflow-hidden"
      >
        <PlaylistContent
          tracks={tracks}
          activeTrackId={activeTrackId}
          isPlaying={isPlaying}
          onSelectTrack={onSelectTrack}
          onRemoveTrack={onRemoveTrack}
          onMoveTrack={onMoveTrack}
          onAddFiles={onAddFiles}
          onRestoreDemo={onRestoreDemo}
        />
      </section>

      {/* 3. Mobile / Tablet Slide-Up Bottom Sheet */}
      {isMobileSheetOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Media queue"
        >
          <div
            onClick={onCloseMobileSheet}
            className="absolute inset-0 bg-black/65"
            aria-hidden="true"
          />

          <div className="relative z-10 max-h-[80vh] flex flex-col rounded-t-3xl crystal-glass-modal pb-safe">
            {/* Grab Handle */}
            <div className="pt-3 pb-1 flex justify-center shrink-0">
              <div className="w-10 h-1.5 rounded-full bg-white/25" aria-hidden="true" />
            </div>

            <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
              <PlaylistContent
                tracks={tracks}
                activeTrackId={activeTrackId}
                isPlaying={isPlaying}
                onSelectTrack={(id) => {
                  onSelectTrack(id);
                  onCloseMobileSheet();
                }}
                onRemoveTrack={onRemoveTrack}
                onMoveTrack={onMoveTrack}
                onAddFiles={onAddFiles}
                onRestoreDemo={onRestoreDemo}
                headerRightAction={
                  <button
                    type="button"
                    onClick={onCloseMobileSheet}
                    aria-label="Close playlist sheet"
                    className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.1] transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                }
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
