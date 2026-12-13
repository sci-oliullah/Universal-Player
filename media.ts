export type VideoResolution =
  | '64K'
  | '32K'
  | '16K'
  | '8K'
  | '4K'
  | '2K'
  | '1K'
  | 'SD'
  | (string & {});

export type MediaKind = 'video' | 'image';

export type ColorSpace = 'HDR10' | 'Dolby Vision' | 'HLG' | 'SDR' | 'sRGB';

export type CodecType =
  | 'HEVC'
  | 'AV1'
  | 'VP9'
  | 'VP8'
  | 'H.264'
  | 'H.263 / MPEG-4'
  | 'Theora'
  | 'WMV / VC-1'
  | 'Photo'
  | (string & {});

export type HdrToneMappingMode = 'auto' | 'vivid' | 'cinema-soft' | 'reference';

export type PlaybackSpeed = 0.5 | 1 | 1.25 | 1.5 | 2;

export type AspectFitMode = 'fit' | 'fill' | '16:9';

export type SlideshowIntervalSeconds = 3 | 5 | 8 | 12 | 15;

export type PlaybackCapabilityStatus =
  | 'Hardware Accelerated'
  | 'Browser Native'
  | 'Native Image Renderer'
  | 'Fallback Preview';

export type SubtitleFontSize = 'small' | 'medium' | 'large';

export interface SubtitleCue {
  id: string;
  startTime: number;
  endTime: number;
  text: string;
}

export interface SubtitleTrack {
  id: string;
  label: string;
  fileName: string;
  format: 'srt' | 'vtt';
  cues: SubtitleCue[];
}

export interface SubtitleSettings {
  enabled: boolean;
  fontSize: SubtitleFontSize;
  offsetSeconds: number;
}

export interface VisualAdjustments {
  brightness: number; // 60 - 140 (default 100)
  contrast: number; // 60 - 140 (default 100)
  saturation: number; // 0 - 160 (default 100)
}

export type AudioProfileId =
  | 'standard'
  | 'cinema'
  | 'voice'
  | 'bass'
  | 'flat';

export interface AudioEqBands {
  hz60: number; // -12 to +12 dB
  hz230: number;
  hz910: number;
  hz3600: number;
  hz14000: number;
}

export interface AudioSettings {
  profile: AudioProfileId;
  bands: AudioEqBands;
  preAmpPercent: number; // 50 to 150
  balance: number; // -100 (L) to +100 (R)
}

export type PhotoCropAspect = 'free' | '1:1' | '16:9' | '4:3' | '9:16';

export type PhotoPresetId =
  | 'original'
  | 'vivid-hdr'
  | 'cinema-matte'
  | 'crisp-daylight'
  | 'noir-bw'
  | 'warm-golden';

export interface PhotoEditState {
  preset: PhotoPresetId;
  rotate90: number; // 0, 90, 180, 270
  freeRotate: number; // -45 to +45
  flipH: boolean;
  flipV: boolean;
  cropAspect: PhotoCropAspect;
  brightness: number; // 50 - 150
  contrast: number; // 50 - 150
  saturation: number; // 0 - 200
  exposure: number; // -100 - +100
  sharpness: number; // 0 - 100
  warmth: number; // -100 - +100
  vignette: number; // 0 - 100
}

export interface MediaTrack {
  id: string;
  mediaType?: MediaKind;
  title: string;
  subtitle: string;
  fileName?: string;
  durationSeconds: number;
  resolution: VideoResolution;
  width?: number;
  height?: number;
  aspectRatio?: string;
  container?: string;
  colorSpace: ColorSpace;
  colorTransfer?: string;
  codec: CodecType;
  fps: number;
  bitDepth: 8 | 10 | 12;
  audioChannels?: string;
  playbackCapability?: PlaybackCapabilityStatus;
  sourceType: 'demo' | 'local';
  srcUrl?: string;
  posterUrl?: string;
  sizeBytes?: number;
  needsRelink?: boolean;
}

export interface PlayerSettings {
  hdrToneMapping: HdrToneMappingMode;
  visualAdjustments: VisualAdjustments;
  audioSettings: AudioSettings;
  hardwareAcceleration: boolean;
  autoPlayNext: boolean;
  resumePosition: boolean;
  defaultVolume: number;
  cinemaAmbientGlow: boolean;
  slideshowIntervalSeconds: SlideshowIntervalSeconds;
}
