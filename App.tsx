import { FolderOpen, ListVideo, Pause, Play, WifiOff } from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MediaInspectorModal } from './components/MediaInspectorModal';
import { PlaylistPanel } from './components/PlaylistPanel';
import { SettingsModal } from './components/SettingsModal';
import { TopHeader } from './components/TopHeader';
import { VideoStage, VideoStageHandle } from './components/VideoStage';
import {
  classifyResolutionTier,
  computeAspectRatio,
  DEMO_TRACKS,
  extractLocalTrackMetadata,
  formatFileSize,
  isImageFile,
  isVideoFile,
} from './data/demoTracks';
import { useLaunchQueue, useOnlineStatus } from './hooks/usePWA';
import {
  AspectFitMode,
  AudioEqBands,
  AudioProfileId,
  AudioSettings,
  HdrToneMappingMode,
  MediaTrack,
  PlaybackCapabilityStatus,
  PlaybackSpeed,
  PlayerSettings,
  SlideshowIntervalSeconds,
  SubtitleSettings,
  SubtitleTrack,
  VisualAdjustments,
} from './types/media';
import { AUDIO_PROFILES, DEFAULT_AUDIO_SETTINGS } from './utils/audioEngine';
import { parseSubtitleFile } from './utils/subtitles';

const SETTINGS_STORAGE_KEY = 'hevc_player_settings_v2';
const PLAYBACK_STORAGE_KEY = 'hevc_player_playback_v2';
const QUEUE_STORAGE_KEY = 'hevc_player_queue_v2';
const POSITIONS_STORAGE_KEY = 'hevc_player_positions_v1';

const DEFAULT_VISUAL: VisualAdjustments = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
};

const DEFAULT_SETTINGS: PlayerSettings = {
  hdrToneMapping: 'auto',
  visualAdjustments: DEFAULT_VISUAL,
  audioSettings: DEFAULT_AUDIO_SETTINGS,
  hardwareAcceleration: true,
  autoPlayNext: true,
  resumePosition: true,
  defaultVolume: 85,
  cinemaAmbientGlow: true,
  slideshowIntervalSeconds: 5,
};

const DEFAULT_SUBTITLE_SETTINGS: SubtitleSettings = {
  enabled: true,
  fontSize: 'medium',
  offsetSeconds: 0,
};

interface PersistedPlaybackPrefs {
  volume: number;
  isMuted: boolean;
  playbackSpeed: PlaybackSpeed;
  aspectFit: AspectFitMode;
  activeTrackId: string | null;
  subtitleSettings: SubtitleSettings;
}

const DEFAULT_PLAYBACK_PREFS: PersistedPlaybackPrefs = {
  volume: 0.85,
  isMuted: false,
  playbackSpeed: 1,
  aspectFit: 'fit',
  activeTrackId: DEMO_TRACKS[0].id,
  subtitleSettings: DEFAULT_SUBTITLE_SETTINGS,
};

const ASPECT_CYCLE: AspectFitMode[] = ['fit', 'fill', '16:9'];

function loadSavedSettings(): PlayerSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      visualAdjustments: {
        ...DEFAULT_VISUAL,
        ...(parsed.visualAdjustments || {}),
      },
      audioSettings: {
        ...DEFAULT_AUDIO_SETTINGS,
        ...(parsed.audioSettings || {}),
        bands: {
          ...DEFAULT_AUDIO_SETTINGS.bands,
          ...(parsed.audioSettings?.bands || {}),
        },
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadSavedPlaybackPrefs(): PersistedPlaybackPrefs {
  try {
    const raw = localStorage.getItem(PLAYBACK_STORAGE_KEY);
    if (!raw) return DEFAULT_PLAYBACK_PREFS;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_PLAYBACK_PREFS,
      ...parsed,
      subtitleSettings: {
        ...DEFAULT_SUBTITLE_SETTINGS,
        ...(parsed.subtitleSettings || {}),
      },
    };
  } catch {
    return DEFAULT_PLAYBACK_PREFS;
  }
}

function loadSavedQueue(): MediaTrack[] {
  try {
    const raw = localStorage.getItem(QUEUE_STORAGE_KEY);
    if (!raw) return DEMO_TRACKS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEMO_TRACKS;
    return parsed.map((item: MediaTrack) => {
      if (item.sourceType === 'local') {
        return {
          ...item,
          srcUrl: undefined,
          needsRelink: true,
        };
      }
      const demoMatch = DEMO_TRACKS.find((d) => d.id === item.id);
      return demoMatch ? { ...item, ...demoMatch } : item;
    });
  } catch {
    return DEMO_TRACKS;
  }
}

function loadSavedPositions(): Record<string, number> {
  try {
    const raw = localStorage.getItem(POSITIONS_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, number>;
  } catch {
    return {};
  }
}

export default function App() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const subtitleInputRef = useRef<HTMLInputElement | null>(null);
  const relinkInputRef = useRef<HTMLInputElement | null>(null);
  const relinkTargetIdRef = useRef<string | null>(null);
  const stageHandleRef = useRef<VideoStageHandle | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);

  const isOnline = useOnlineStatus();
  const initialSettings = useMemo(() => loadSavedSettings(), []);
  const initialPlayback = useMemo(() => loadSavedPlaybackPrefs(), []);
  const savedPositionsRef = useRef<Record<string, number>>(loadSavedPositions());

  const [tracks, setTracks] = useState<MediaTrack[]>(loadSavedQueue);
  const [activeTrackId, setActiveTrackId] = useState<string | null>(() => {
    const savedQueue = loadSavedQueue();
    if (initialPlayback.activeTrackId === null) return null;
    const exists = savedQueue.some((t) => t.id === initialPlayback.activeTrackId);
    return exists ? initialPlayback.activeTrackId : savedQueue[0]?.id ?? null;
  });
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(() => {
    if (!initialSettings.resumePosition || !initialPlayback.activeTrackId) return 0;
    return savedPositionsRef.current[initialPlayback.activeTrackId] || 0;
  });
  const [volume, setVolume] = useState<number>(() => {
    const hasSavedPlayback = Boolean(localStorage.getItem(PLAYBACK_STORAGE_KEY));
    return hasSavedPlayback ? initialPlayback.volume : initialSettings.defaultVolume / 100;
  });
  const [isMuted, setIsMuted] = useState<boolean>(initialPlayback.isMuted);
  const [playbackSpeed, setPlaybackSpeed] = useState<PlaybackSpeed>(
    initialPlayback.playbackSpeed
  );
  const [aspectFit, setAspectFit] = useState<AspectFitMode>(initialPlayback.aspectFit);

  const [subtitleTrack, setSubtitleTrack] = useState<SubtitleTrack | null>(null);
  const [subtitleSettings, setSubtitleSettings] = useState<SubtitleSettings>(
    initialPlayback.subtitleSettings
  );

  const [isDesktopDrawerOpen, setIsDesktopDrawerOpen] = useState<boolean>(true);
  const [isMobileSheetOpen, setIsMobileSheetOpen] = useState<boolean>(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isInspectorOpen, setIsInspectorOpen] = useState<boolean>(false);
  const [hudFeedback, setHudFeedback] = useState<string | null>(null);
  const [settings, setSettings] = useState<PlayerSettings>(initialSettings);

  const activeIndex = useMemo(
    () => tracks.findIndex((t) => t.id === activeTrackId),
    [tracks, activeTrackId]
  );
  const activeTrack = activeIndex >= 0 ? tracks[activeIndex] : null;
  const isImageTrack = activeTrack?.mediaType === 'image';

  const showFeedback = useCallback((message: string) => {
    setHudFeedback(message);
    if (feedbackTimerRef.current) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setHudFeedback(null);
    }, 1250);
  }, []);

  // Persist settings cleanly
  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings]);

  // Persist playback preferences & subtitle settings cleanly
  useEffect(() => {
    try {
      const payload: PersistedPlaybackPrefs = {
        volume,
        isMuted,
        playbackSpeed,
        aspectFit,
        activeTrackId,
        subtitleSettings,
      };
      localStorage.setItem(PLAYBACK_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [volume, isMuted, playbackSpeed, aspectFit, activeTrackId, subtitleSettings]);

  // Persist playlist metadata safely
  useEffect(() => {
    try {
      const serializable = tracks.map((t) => {
        if (t.sourceType === 'local') {
          return {
            ...t,
            srcUrl: undefined,
            posterUrl: undefined,
          };
        }
        return t;
      });
      localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(serializable));
    } catch {
      // Ignore storage quota errors
    }
  }, [tracks]);

  // Persist per-track playback position for video tracks
  useEffect(() => {
    if (!settings.resumePosition || !activeTrackId || isImageTrack || currentTime <= 1) return;
    savedPositionsRef.current[activeTrackId] = Math.floor(currentTime);
    try {
      localStorage.setItem(
        POSITIONS_STORAGE_KEY,
        JSON.stringify(savedPositionsRef.current)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [settings.resumePosition, activeTrackId, isImageTrack, currentTime]);

  const handleUpdateSettings = useCallback((patch: Partial<PlayerSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleChangeToneMapping = useCallback(
    (mode: HdrToneMappingMode) => {
      setSettings((prev) => ({ ...prev, hdrToneMapping: mode }));
      showFeedback(`Tone-Map: ${mode}`);
    },
    [showFeedback]
  );

  const handleChangeSlideshowInterval = useCallback(
    (seconds: SlideshowIntervalSeconds) => {
      setSettings((prev) => ({ ...prev, slideshowIntervalSeconds: seconds }));
      showFeedback(`Slideshow: ${seconds}s`);
    },
    [showFeedback]
  );

  const handleChangeVisualAdjustments = useCallback(
    (patch: Partial<VisualAdjustments>) => {
      setSettings((prev) => ({
        ...prev,
        visualAdjustments: { ...prev.visualAdjustments, ...patch },
      }));
    },
    []
  );

  const handleResetVisualAdjustments = useCallback(() => {
    setSettings((prev) => ({
      ...prev,
      hdrToneMapping: 'auto',
      visualAdjustments: DEFAULT_VISUAL,
    }));
    showFeedback('Visual settings reset');
  }, [showFeedback]);

  const handleChangeAudioProfile = useCallback(
    (profileId: AudioProfileId) => {
      const profile = AUDIO_PROFILES.find((p) => p.id === profileId);
      if (!profile) return;
      setSettings((prev) => ({
        ...prev,
        audioSettings: {
          ...prev.audioSettings,
          profile: profile.id,
          bands: { ...profile.bands },
          preAmpPercent:
            profile.preAmpPercent !== undefined
              ? profile.preAmpPercent
              : prev.audioSettings.preAmpPercent,
        },
      }));
      showFeedback(`Audio: ${profile.label}`);
    },
    [showFeedback]
  );

  const handleChangeAudioBand = useCallback((band: keyof AudioEqBands, db: number) => {
    setSettings((prev) => ({
      ...prev,
      audioSettings: {
        ...prev.audioSettings,
        bands: {
          ...prev.audioSettings.bands,
          [band]: db,
        },
      },
    }));
  }, []);

  const handleUpdateAudioSettings = useCallback((patch: Partial<AudioSettings>) => {
    setSettings((prev) => ({
      ...prev,
      audioSettings: {
        ...prev.audioSettings,
        ...patch,
      },
    }));
  }, []);

  const handleResetAudioSettings = useCallback(() => {
    setSettings((prev) => ({
      ...prev,
      audioSettings: {
        ...DEFAULT_AUDIO_SETTINGS,
        bands: { ...DEFAULT_AUDIO_SETTINGS.bands },
      },
    }));
    showFeedback('Audio EQ reset');
  }, [showFeedback]);

  const handleUpdateSubtitleSettings = useCallback((patch: Partial<SubtitleSettings>) => {
    setSubtitleSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleTrackEnded = useCallback(() => {
    if (
      (settings.autoPlayNext || isImageTrack) &&
      activeIndex >= 0 &&
      activeIndex < tracks.length - 1
    ) {
      const nextTrack = tracks[activeIndex + 1];
      setActiveTrackId(nextTrack.id);
      setCurrentTime(0);
      setIsPlaying(!nextTrack.needsRelink);
    } else {
      setIsPlaying(false);
    }
  }, [settings.autoPlayNext, isImageTrack, activeIndex, tracks]);

  // Simulated timer for built-in Demo tracks AND Photo Slideshow countdown
  useEffect(() => {
    if (!activeTrack || !isPlaying) {
      return;
    }

    if (activeTrack.mediaType === 'image') {
      const intervalSec = settings.slideshowIntervalSeconds || 5;
      const timer = window.setInterval(() => {
        setCurrentTime((prev) => {
          const next = prev + 0.25;
          return next >= intervalSec ? intervalSec : next;
        });
      }, 250);
      return () => window.clearInterval(timer);
    }

    if (activeTrack.sourceType !== 'demo') {
      return;
    }

    const timer = window.setInterval(() => {
      setCurrentTime((prev) => {
        const next = prev + 0.25 * playbackSpeed;
        if (next >= activeTrack.durationSeconds) {
          return activeTrack.durationSeconds;
        }
        return next;
      });
    }, 250);

    return () => window.clearInterval(timer);
  }, [activeTrack, isPlaying, playbackSpeed, settings.slideshowIntervalSeconds]);

  // Handle end-of-track auto-advance for Demo videos and Photo Slideshow
  useEffect(() => {
    if (!activeTrack || !isPlaying) return;

    if (activeTrack.mediaType === 'image') {
      if (currentTime >= (settings.slideshowIntervalSeconds || 5)) {
        handleTrackEnded();
      }
      return;
    }

    if (
      activeTrack.sourceType === 'demo' &&
      activeTrack.durationSeconds > 0 &&
      currentTime >= activeTrack.durationSeconds
    ) {
      handleTrackEnded();
    }
  }, [currentTime, activeTrack, isPlaying, settings.slideshowIntervalSeconds, handleTrackEnded]);

  const handleSelectTrack = useCallback(
    (trackId: string) => {
      const target = tracks.find((t) => t.id === trackId);
      const isPhoto = target?.mediaType === 'image';
      const savedPos =
        !isPhoto && settings.resumePosition && savedPositionsRef.current[trackId]
          ? savedPositionsRef.current[trackId]
          : 0;
      const clampedPos =
        target && target.durationSeconds > 0 && savedPos >= target.durationSeconds - 2
          ? 0
          : savedPos;
      setActiveTrackId(trackId);
      setCurrentTime(clampedPos);
      setIsPlaying(!isPhoto && !target?.needsRelink);
    },
    [tracks, settings.resumePosition]
  );

  const handlePrevTrack = useCallback(() => {
    if (activeIndex > 0) {
      const prev = tracks[activeIndex - 1];
      setActiveTrackId(prev.id);
      setCurrentTime(0);
      setIsPlaying(prev.mediaType === 'image' ? isPlaying : !prev.needsRelink);
    }
  }, [activeIndex, tracks, isPlaying]);

  const handleNextTrack = useCallback(() => {
    if (activeIndex >= 0 && activeIndex < tracks.length - 1) {
      const next = tracks[activeIndex + 1];
      setActiveTrackId(next.id);
      setCurrentTime(0);
      setIsPlaying(next.mediaType === 'image' ? isPlaying : !next.needsRelink);
    }
  }, [activeIndex, tracks, isPlaying]);

  const handleRemoveTrack = useCallback(
    (trackId: string) => {
      setTracks((prev) => {
        const removed = prev.find((t) => t.id === trackId);
        if (removed?.sourceType === 'local' && removed.srcUrl) {
          URL.revokeObjectURL(removed.srcUrl);
        }
        const remaining = prev.filter((t) => t.id !== trackId);

        if (activeTrackId === trackId) {
          if (remaining.length > 0) {
            const removedIdx = prev.findIndex((t) => t.id === trackId);
            const fallbackTrack = remaining[Math.min(removedIdx, remaining.length - 1)];
            setActiveTrackId(fallbackTrack.id);
            setCurrentTime(0);
            setIsPlaying(false);
          } else {
            setActiveTrackId(null);
            setCurrentTime(0);
            setIsPlaying(false);
          }
        }
        return remaining;
      });
    },
    [activeTrackId]
  );

  const handleMoveTrack = useCallback((fromIndex: number, toIndex: number) => {
    setTracks((prev) => {
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= prev.length ||
        toIndex >= prev.length ||
        fromIndex === toIndex
      ) {
        return prev;
      }
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  }, []);

  const handleLoadSubtitleFromFile = useCallback(
    async (file: File) => {
      try {
        const parsed = await parseSubtitleFile(file);
        if (parsed.cues.length === 0) {
          showFeedback('No valid subtitle cues found');
          return;
        }
        setSubtitleTrack(parsed);
        setSubtitleSettings((prev) => ({ ...prev, enabled: true }));
        showFeedback(`Loaded ${parsed.cues.length} cues (${parsed.format.toUpperCase()})`);
      } catch {
        showFeedback('Could not read subtitle file');
      }
    },
    [showFeedback]
  );

  const handleIncomingFiles = useCallback(
    async (fileList: FileList) => {
      const allFiles = Array.from(fileList);

      const subtitleFiles = allFiles.filter((f) =>
        /\.(srt|vtt)$/i.test(f.name.toLowerCase())
      );
      if (subtitleFiles.length > 0) {
        await handleLoadSubtitleFromFile(subtitleFiles[0]);
      }

      const mediaFiles = allFiles.filter(
        (file) => isVideoFile(file) || isImageFile(file)
      );

      if (mediaFiles.length === 0) return;

      const newTracks = await Promise.all(
        mediaFiles.map((file) => extractLocalTrackMetadata(file))
      );
      setTracks((prev) => [...prev, ...newTracks]);

      setActiveTrackId(newTracks[0].id);
      setCurrentTime(0);
      setIsPlaying(newTracks[0].mediaType !== 'image');
    },
    [handleLoadSubtitleFromFile]
  );

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleIncomingFiles(e.target.files);
    }
    e.target.value = '';
  };

  const handleSubtitleInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      await handleLoadSubtitleFromFile(file);
    }
    e.target.value = '';
  };

  const handleRelinkTrack = useCallback((trackId: string) => {
    relinkTargetIdRef.current = trackId;
    relinkInputRef.current?.click();
  }, []);

  const handleRelinkFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetId = relinkTargetIdRef.current;
    e.target.value = '';
    relinkTargetIdRef.current = null;

    if (!file || !targetId) return;

    const extracted = await extractLocalTrackMetadata(file);
    setTracks((prev) =>
      prev.map((t) =>
        t.id === targetId
          ? {
              ...extracted,
              id: targetId,
            }
          : t
      )
    );
    setActiveTrackId(targetId);
    setCurrentTime(0);
    setIsPlaying(extracted.mediaType !== 'image');
    showFeedback('File re-linked');
  };

  const handleOpenFilePicker = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleOpenSubtitlePicker = useCallback(() => {
    subtitleInputRef.current?.click();
  }, []);

  const handleLoadDemo = useCallback(() => {
    setTracks((prev) => {
      const existingIds = new Set(prev.map((t) => t.id));
      const missingDemos = DEMO_TRACKS.filter((d) => !existingIds.has(d.id));
      return missingDemos.length > 0 ? [...missingDemos, ...prev] : prev;
    });
    setActiveTrackId(DEMO_TRACKS[0].id);
    setCurrentTime(0);
    setIsPlaying(true);
  }, []);

  const handleResetDemoQueue = useCallback(() => {
    setTracks(DEMO_TRACKS);
    setActiveTrackId(DEMO_TRACKS[0].id);
    setCurrentTime(0);
    setIsPlaying(false);
  }, []);

  const handleResetAllAppData = useCallback(() => {
    tracks.forEach((t) => {
      if (t.sourceType === 'local' && t.srcUrl) {
        URL.revokeObjectURL(t.srcUrl);
      }
    });
    savedPositionsRef.current = {};
    try {
      localStorage.removeItem(SETTINGS_STORAGE_KEY);
      localStorage.removeItem(PLAYBACK_STORAGE_KEY);
      localStorage.removeItem(QUEUE_STORAGE_KEY);
      localStorage.removeItem(POSITIONS_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setSettings(DEFAULT_SETTINGS);
    setVolume(DEFAULT_SETTINGS.defaultVolume / 100);
    setIsMuted(false);
    setPlaybackSpeed(1);
    setAspectFit('fit');
    setSubtitleTrack(null);
    setSubtitleSettings(DEFAULT_SUBTITLE_SETTINGS);
    setTracks(DEMO_TRACKS);
    setActiveTrackId(DEMO_TRACKS[0].id);
    setCurrentTime(0);
    setIsPlaying(false);
    showFeedback('All app data reset');
  }, [tracks, showFeedback]);

  // OS File Handler consumer for installed Windows / Desktop PWAs
  const handleLaunchedFiles = useCallback(
    (files: File[]) => {
      const dt = new DataTransfer();
      files.forEach((f) => dt.items.add(f));
      void handleIncomingFiles(dt.files);
    },
    [handleIncomingFiles]
  );

  useLaunchQueue(handleLaunchedFiles);

  const handleDurationResolved = useCallback(
    (
      trackId: string,
      duration: number,
      width?: number,
      height?: number,
      capability?: PlaybackCapabilityStatus
    ) => {
      setTracks((prev) =>
        prev.map((t) => {
          if (t.id !== trackId) return t;
          const nextWidth = width || t.width;
          const nextHeight = height || t.height;
          const nextResolution =
            nextWidth && nextHeight
              ? classifyResolutionTier(nextWidth, nextHeight)
              : t.resolution;
          return {
            ...t,
            durationSeconds: duration > 0 ? duration : t.durationSeconds,
            resolution: nextResolution,
            width: nextWidth,
            height: nextHeight,
            aspectRatio:
              nextWidth && nextHeight
                ? computeAspectRatio(nextWidth, nextHeight)
                : t.aspectRatio,
            playbackCapability: capability || t.playbackCapability,
          };
        })
      );
    },
    []
  );

  const handleVolumeChange = useCallback((nextVolume: number) => {
    const clamped = Math.min(1, Math.max(0, nextVolume));
    setVolume(clamped);
    if (clamped > 0) {
      setIsMuted(false);
    } else {
      setIsMuted(true);
    }
  }, []);

  const handleToggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      showFeedback(next ? 'Muted' : `Volume ${Math.round(volume * 100)}%`);
      return next;
    });
  }, [showFeedback, volume]);

  const handleChangePlaybackSpeed = useCallback(
    (speed: PlaybackSpeed) => {
      setPlaybackSpeed(speed);
      showFeedback(`Speed ${speed}x`);
    },
    [showFeedback]
  );

  const handleCycleAspectFit = useCallback(() => {
    setAspectFit((prev) => {
      const next = ASPECT_CYCLE[(ASPECT_CYCLE.indexOf(prev) + 1) % ASPECT_CYCLE.length];
      const label = next === '16:9' ? '16:9' : next === 'fill' ? 'Fill' : 'Fit';
      showFeedback(`Aspect: ${label}`);
      return next;
    });
  }, [showFeedback]);

  // Desktop keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        const inputType = (target as HTMLInputElement).type;
        if (inputType !== 'range') return;
      }

      const key = e.key.toLowerCase();

      if (e.code === 'Space' && activeTrack && !activeTrack.needsRelink) {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key === 'ArrowLeft' && activeTrack && !activeTrack.needsRelink) {
        e.preventDefault();
        if (isImageTrack) {
          handlePrevTrack();
        } else {
          stageHandleRef.current?.seekTo(currentTime - 5);
          showFeedback('-5s');
        }
      } else if (e.key === 'ArrowRight' && activeTrack && !activeTrack.needsRelink) {
        e.preventDefault();
        if (isImageTrack) {
          handleNextTrack();
        } else {
          stageHandleRef.current?.seekTo(currentTime + 5);
          showFeedback('+5s');
        }
      } else if (e.key === 'ArrowUp' && activeTrack && !isImageTrack) {
        e.preventDefault();
        const nextVol = Math.min(1, Number((volume + 0.1).toFixed(2)));
        handleVolumeChange(nextVol);
        showFeedback(`Volume ${Math.round(nextVol * 100)}%`);
      } else if (e.key === 'ArrowDown' && activeTrack && !isImageTrack) {
        e.preventDefault();
        const nextVol = Math.max(0, Number((volume - 0.1).toFixed(2)));
        handleVolumeChange(nextVol);
        showFeedback(nextVol === 0 ? 'Muted' : `Volume ${Math.round(nextVol * 100)}%`);
      } else if (key === 'm' && activeTrack && !isImageTrack) {
        e.preventDefault();
        handleToggleMute();
      } else if (key === 'f' && activeTrack) {
        e.preventDefault();
        stageHandleRef.current?.toggleFullscreen();
      } else if (key === 'i') {
        e.preventDefault();
        setIsInspectorOpen((open) => !open);
      } else if (key === 'p') {
        e.preventDefault();
        setIsDesktopDrawerOpen((open) => !open);
      } else if (e.key === 'Escape') {
        setIsInspectorOpen(false);
        setIsSettingsOpen(false);
        setIsMobileSheetOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeTrack,
    isImageTrack,
    currentTime,
    volume,
    handlePrevTrack,
    handleNextTrack,
    handleVolumeChange,
    handleToggleMute,
    showFeedback,
  ]);

  return (
    <div
      className="min-h-screen flex flex-col bg-[#07070B] text-[#F5F7FA]"
      style={{
        backgroundImage:
          'radial-gradient(circle at 18% 12%, rgba(14, 165, 233, 0.11) 0%, transparent 44%), radial-gradient(circle at 82% 85%, rgba(37, 99, 235, 0.08) 0%, transparent 42%)',
      }}
    >
      {/* Hidden native file inputs */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="video/*,image/*,.mp4,.webm,.mkv,.mov,.avi,.m4v,.3gp,.ogv,.ts,.m2ts,.flv,.wmv,.hevc,.h265,.mpeg,.mpg,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp,.svg,.heic,.heif,.srt,.vtt"
        onChange={handleFileInputChange}
        className="hidden"
      />
      <input
        ref={subtitleInputRef}
        type="file"
        accept=".srt,.vtt,text/vtt,application/x-subrip"
        onChange={handleSubtitleInputChange}
        className="hidden"
      />
      <input
        ref={relinkInputRef}
        type="file"
        accept="video/*,image/*,.mp4,.webm,.mkv,.mov,.avi,.m4v,.3gp,.ogv,.ts,.m2ts,.flv,.wmv,.hevc,.h265,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp,.svg,.heic,.heif"
        onChange={handleRelinkFileChange}
        className="hidden"
      />

      {/* Compact Crystal-Clear Glass Top Bar */}
      <TopHeader
        activeTrack={activeTrack}
        queueCount={tracks.length}
        isDesktopDrawerOpen={isDesktopDrawerOpen}
        onToggleDesktopDrawer={() => setIsDesktopDrawerOpen((o) => !o)}
        onOpenMobileSheet={() => setIsMobileSheetOpen(true)}
        onOpenFilePicker={handleOpenFilePicker}
        onOpenInspector={() => setIsInspectorOpen(true)}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />

      {/* Main Adaptive Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        {/* Center Media Stage Column */}
        <main className="flex-1 min-w-0 flex flex-col justify-start lg:justify-center px-3 sm:px-6 lg:px-8 pt-3 sm:pt-5 pb-20 lg:pb-6">
          <div className="w-full max-w-[1200px] mx-auto">
            <VideoStage
              ref={stageHandleRef}
              activeTrack={activeTrack}
              isPlaying={isPlaying}
              currentTime={currentTime}
              volume={volume}
              isMuted={isMuted}
              playbackSpeed={playbackSpeed}
              aspectFit={aspectFit}
              slideshowIntervalSeconds={settings.slideshowIntervalSeconds}
              hasPrev={activeIndex > 0}
              hasNext={activeIndex >= 0 && activeIndex < tracks.length - 1}
              hdrToneMapping={settings.hdrToneMapping}
              visualAdjustments={settings.visualAdjustments}
              audioSettings={settings.audioSettings}
              cinemaAmbientGlow={settings.cinemaAmbientGlow}
              subtitleTrack={subtitleTrack}
              subtitleSettings={subtitleSettings}
              hudFeedback={hudFeedback}
              onTogglePlay={() => setIsPlaying((p) => !p)}
              onSeek={(t) => setCurrentTime(t)}
              onTimeUpdate={(t) => setCurrentTime(t)}
              onDurationResolved={handleDurationResolved}
              onEnded={handleTrackEnded}
              onPrev={handlePrevTrack}
              onNext={handleNextTrack}
              onToggleMute={handleToggleMute}
              onVolumeChange={handleVolumeChange}
              onChangePlaybackSpeed={handleChangePlaybackSpeed}
              onCycleAspectFit={handleCycleAspectFit}
              onChangeSlideshowInterval={handleChangeSlideshowInterval}
              onChangeToneMapping={handleChangeToneMapping}
              onChangeVisualAdjustments={handleChangeVisualAdjustments}
              onResetVisualAdjustments={handleResetVisualAdjustments}
              onChangeAudioProfile={handleChangeAudioProfile}
              onChangeAudioBand={handleChangeAudioBand}
              onUpdateAudioSettings={handleUpdateAudioSettings}
              onResetAudioSettings={handleResetAudioSettings}
              onLoadSubtitleFile={handleOpenSubtitlePicker}
              onUpdateSubtitleSettings={handleUpdateSubtitleSettings}
              onClearSubtitleTrack={() => {
                setSubtitleTrack(null);
                showFeedback('Subtitles cleared');
              }}
              onRelinkTrack={handleRelinkTrack}
              onRemoveTrack={handleRemoveTrack}
              onOpenInspector={() => setIsInspectorOpen(true)}
              onOpenFilePicker={handleOpenFilePicker}
              onLoadDemo={handleLoadDemo}
              onClearStage={() => {
                setIsPlaying(false);
                setActiveTrackId(null);
                setCurrentTime(0);
              }}
              onFilesDropped={handleIncomingFiles}
              onNotify={showFeedback}
            />

            {/* Clean Active Media Caption Bar below Stage */}
            <div className="mt-3 sm:mt-4 flex flex-wrap items-center justify-between gap-2 px-1">
              {activeTrack ? (
                <>
                  <div className="min-w-0">
                    <h1 className="text-base sm:text-lg font-semibold tracking-tight text-zinc-100 truncate">
                      {activeTrack.title}
                    </h1>
                    <p className="text-xs text-zinc-400 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono tabular-nums">
                      <span className="px-1.5 py-0.5 rounded bg-[#0EA5E9]/18 border border-[#38BDF8]/45 text-sky-200 font-bold leading-none">
                        {activeTrack.resolution}
                      </span>
                      {activeTrack.width && activeTrack.height && (
                        <span>
                          {activeTrack.width.toLocaleString()}×{activeTrack.height.toLocaleString()}
                        </span>
                      )}
                      <span aria-hidden="true">·</span>
                      {isImageTrack ? (
                        <>
                          <span className="text-[#38BDF8] font-medium">PHOTO STUDIO</span>
                          <span aria-hidden="true">·</span>
                          <span>{activeTrack.codec}</span>
                          {activeTrack.aspectRatio && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{activeTrack.aspectRatio}</span>
                            </>
                          )}
                        </>
                      ) : (
                        <>
                          <span
                            className={
                              !['SDR', 'sRGB'].includes(activeTrack.colorSpace)
                                ? 'text-[#38BDF8] font-medium'
                                : ''
                            }
                          >
                            {activeTrack.colorSpace}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{activeTrack.codec}</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {activeTrack.fps} fps / {activeTrack.bitDepth}-bit
                          </span>
                        </>
                      )}
                      {activeTrack.sizeBytes ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{formatFileSize(activeTrack.sizeBytes)}</span>
                        </>
                      ) : null}
                      {!isImageTrack && subtitleTrack && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-zinc-200">
                            CC: {subtitleTrack.format.toUpperCase()} (
                            {subtitleSettings.enabled ? 'On' : 'Off'})
                          </span>
                        </>
                      )}
                    </p>
                  </div>

                  <div className="hidden sm:flex items-center gap-2 text-xs text-zinc-400">
                    <span>
                      {isImageTrack
                        ? `Slideshow: ${settings.slideshowIntervalSeconds}s`
                        : `Tone Map: ${settings.hdrToneMapping}`}
                    </span>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() => setIsInspectorOpen(true)}
                      className="text-zinc-200 hover:text-[#38BDF8] transition-colors underline underline-offset-4 decoration-[#38BDF8]/40"
                    >
                      Media Inspector (I)
                    </button>
                  </div>
                </>
              ) : (
                <div className="flex items-center justify-between w-full text-xs text-zinc-400">
                  <span>Ready for local 1K–64K+ videos, photos, or built-in reference reels</span>
                  <span className="hidden sm:inline font-mono">16:9 Adaptive Stage</span>
                </div>
              )}
            </div>

            {/* Mobile/Tablet Playlist Panel rendered inline below player */}
            <div className="lg:hidden">
              <PlaylistPanel
                tracks={tracks}
                activeTrackId={activeTrackId}
                isPlaying={isPlaying}
                isDesktopOpen={isDesktopDrawerOpen}
                isMobileSheetOpen={isMobileSheetOpen}
                onSelectTrack={handleSelectTrack}
                onRemoveTrack={handleRemoveTrack}
                onMoveTrack={handleMoveTrack}
                onAddFiles={handleOpenFilePicker}
                onRestoreDemo={handleLoadDemo}
                onCollapseDesktop={() => setIsDesktopDrawerOpen(false)}
                onCloseMobileSheet={() => setIsMobileSheetOpen(false)}
              />
            </div>
          </div>
        </main>

        {/* Desktop Right-Side Collapsible Playlist Drawer */}
        <div className="hidden lg:flex">
          <PlaylistPanel
            tracks={tracks}
            activeTrackId={activeTrackId}
            isPlaying={isPlaying}
            isDesktopOpen={isDesktopDrawerOpen}
            isMobileSheetOpen={isMobileSheetOpen}
            onSelectTrack={handleSelectTrack}
            onRemoveTrack={handleRemoveTrack}
            onMoveTrack={handleMoveTrack}
            onAddFiles={handleOpenFilePicker}
            onRestoreDemo={handleLoadDemo}
            onCollapseDesktop={() => setIsDesktopDrawerOpen(false)}
            onCloseMobileSheet={() => setIsMobileSheetOpen(false)}
          />
        </div>
      </div>

      {/* Non-intrusive Offline Mode Indicator (Zero-blur crystal glass) */}
      {!isOnline && (
        <div
          role="status"
          className="fixed bottom-16 lg:bottom-4 left-3 sm:left-5 z-40 px-3 py-1.5 rounded-lg crystal-glass border-[#38BDF8]/45 text-sky-200 text-xs font-medium inline-flex items-center gap-2"
        >
          <WifiOff className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
          <span>Offline Mode · App shell cached & local media ready</span>
        </div>
      )}

      {/* Mobile Thumb-Accessible Bottom Action Bar (Zero-blur crystal glass) */}
      <nav
        aria-label="Quick player actions"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 pb-safe px-safe bg-[rgba(10,10,14,0.52)] border-t border-white/[0.16] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] px-3 grid grid-cols-3 items-center gap-2"
      >
        <button
          type="button"
          onClick={handleOpenFilePicker}
          className="min-h-[44px] rounded-xl flex items-center justify-center gap-2 text-xs font-medium text-zinc-200 hover:text-white active:bg-white/[0.08] transition-colors"
        >
          <FolderOpen className="w-4 h-4 text-zinc-300" />
          <span>Open File</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (activeTrack?.needsRelink) {
              handleRelinkTrack(activeTrack.id);
            } else if (activeTrack) {
              setIsPlaying((p) => !p);
            } else {
              handleLoadDemo();
            }
          }}
          className="min-h-[44px] rounded-xl bg-[#0EA5E9]/20 border border-[#38BDF8]/55 shadow-[0_0_14px_rgba(14,165,233,0.28)] flex items-center justify-center gap-2 text-xs font-semibold text-sky-100 active:scale-[0.98] transition-transform"
        >
          {activeTrack?.needsRelink ? (
            <span>Re-link</span>
          ) : activeTrack && isPlaying ? (
            <>
              <Pause className="w-4 h-4 fill-sky-100" />
              <span>Pause</span>
            </>
          ) : (
            <>
              <Play className="w-4 h-4 fill-sky-100" />
              <span>{activeTrack ? (isImageTrack ? 'Slideshow' : 'Play') : 'Demo'}</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => setIsMobileSheetOpen(true)}
          className="min-h-[44px] rounded-xl flex items-center justify-center gap-2 text-xs font-medium text-zinc-200 hover:text-white active:bg-white/[0.08] transition-colors"
        >
          <ListVideo className="w-4 h-4 text-[#38BDF8]" />
          <span>Queue ({tracks.length})</span>
        </button>
      </nav>

      {/* Real-Time Media Inspector Drawer / Modal */}
      <MediaInspectorModal
        isOpen={isInspectorOpen}
        track={activeTrack}
        settings={settings}
        playbackSpeed={playbackSpeed}
        aspectFit={aspectFit}
        subtitleTrack={subtitleTrack}
        subtitleSettings={subtitleSettings}
        onLoadSubtitleFile={handleOpenSubtitlePicker}
        onClose={() => setIsInspectorOpen(false)}
      />

      {/* Settings Modal / Sheet */}
      <SettingsModal
        isOpen={isSettingsOpen}
        settings={settings}
        subtitleSettings={subtitleSettings}
        onUpdateSettings={handleUpdateSettings}
        onUpdateVisualAdjustments={handleChangeVisualAdjustments}
        onResetVisualAdjustments={handleResetVisualAdjustments}
        onResetAudioSettings={handleResetAudioSettings}
        onUpdateSubtitleSettings={handleUpdateSubtitleSettings}
        onResetDemoQueue={handleResetDemoQueue}
        onResetAllAppData={handleResetAllAppData}
        onClose={() => setIsSettingsOpen(false)}
      />
    </div>
  );
}
