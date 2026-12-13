import {
  CodecType,
  ColorSpace,
  MediaTrack,
  PlaybackCapabilityStatus,
  VideoResolution,
} from '../types/media';

export const DEMO_TRACKS: MediaTrack[] = [
  {
    id: 'demo-alpine-dawn',
    mediaType: 'video',
    title: 'Dolomites First Light',
    subtitle: '64K Ultra Master · 12-bit BT.2020',
    fileName: 'dolomites_first_light_64k_hdr10_hevc.mkv',
    durationSeconds: 222,
    resolution: '64K',
    width: 61440,
    height: 34560,
    aspectRatio: '16:9',
    container: 'Matroska (MKV)',
    colorSpace: 'HDR10',
    colorTransfer: 'BT.2020 / SMPTE ST 2084 (PQ)',
    codec: 'HEVC',
    fps: 60,
    bitDepth: 12,
    audioChannels: '7.1.4 Atmos (TrueHD · 96 kHz)',
    playbackCapability: 'Hardware Accelerated',
    sourceType: 'demo',
    posterUrl: '/src/assets/images/demo_alpine_dawn_1797128420956.jpg',
    sizeBytes: 18_400_000_000,
  },
  {
    id: 'demo-tokyo-rain',
    mediaType: 'video',
    title: 'Kyoto Twilight Rain',
    subtitle: '32K Reference Grade · Dynamic Metadata',
    fileName: 'kyoto_twilight_rain_32k_dovi_hevc.mp4',
    durationSeconds: 185,
    resolution: '32K',
    width: 30720,
    height: 17280,
    aspectRatio: '16:9',
    container: 'MP4 (ISO BMFF)',
    colorSpace: 'Dolby Vision',
    colorTransfer: 'BT.2020 / Dolby Vision Profile 8.1',
    codec: 'HEVC',
    fps: 60,
    bitDepth: 12,
    audioChannels: '7.1.4 Atmos (TrueHD · 48 kHz)',
    playbackCapability: 'Hardware Accelerated',
    sourceType: 'demo',
    posterUrl: '/src/assets/images/demo_tokyo_rain_1797128418786.jpg',
    sizeBytes: 9_640_000_000,
  },
  {
    id: 'demo-iceland-basalt',
    mediaType: 'video',
    title: 'Reynisfjara Basalt Surf',
    subtitle: '16K Cinema Scope · Broadcast HLG',
    fileName: 'reynisfjara_basalt_16k_hlg_hevc.mov',
    durationSeconds: 264,
    resolution: '16K',
    width: 15360,
    height: 8640,
    aspectRatio: '16:9',
    container: 'QuickTime (MOV)',
    colorSpace: 'HLG',
    colorTransfer: 'BT.2020 / ARIB STD-B67 (HLG)',
    codec: 'HEVC',
    fps: 60,
    bitDepth: 10,
    audioChannels: '5.1 Surround (EAC3 · 48 kHz)',
    playbackCapability: 'Hardware Accelerated',
    sourceType: 'demo',
    posterUrl: '/src/assets/images/demo_iceland_basalt_1797128420352.jpg',
    sizeBytes: 5_280_000_000,
  },
  {
    id: 'demo-orbital-horizon',
    mediaType: 'video',
    title: 'Low Orbit Earth Limb',
    subtitle: '8K High Frame Rate · Reference HDR10',
    fileName: 'low_orbit_earth_limb_8k_hdr10_hevc.mp4',
    durationSeconds: 318,
    resolution: '8K',
    width: 7680,
    height: 4320,
    aspectRatio: '16:9',
    container: 'MP4 (ISO BMFF)',
    colorSpace: 'HDR10',
    colorTransfer: 'BT.2020 / SMPTE ST 2084 (PQ)',
    codec: 'HEVC',
    fps: 120,
    bitDepth: 10,
    audioChannels: '5.1 Surround (AAC · 48 kHz)',
    playbackCapability: 'Hardware Accelerated',
    sourceType: 'demo',
    posterUrl: '/src/assets/images/demo_orbital_horizon_1797128421923.jpg',
    sizeBytes: 3_420_000_000,
  },
];

export const VIDEO_FILE_REGEX =
  /\.(mp4|webm|mkv|mov|avi|m4v|3gp|ogv|ts|m2ts|flv|wmv|hevc|h265|mpeg|mpg)$/i;

export const IMAGE_FILE_REGEX =
  /\.(jpe?g|png|webp|gif|avif|bmp|svg|heic|heif|tiff?|ico)$/i;

export function isVideoFile(file: File): boolean {
  return file.type.startsWith('video/') || VIDEO_FILE_REGEX.test(file.name);
}

export function isImageFile(file: File): boolean {
  return file.type.startsWith('image/') || IMAGE_FILE_REGEX.test(file.name);
}

export function formatDuration(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) {
    return '00:00';
  }
  const rounded = Math.floor(totalSeconds);
  const hours = Math.floor(rounded / 3600);
  const minutes = Math.floor((rounded % 3600) / 60);
  const seconds = rounded % 60;

  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  if (hours > 0) {
    return `${hours}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  const gb = bytes / 1_000_000_000;
  if (gb >= 1) return `${gb.toFixed(2)} GB`;
  const mb = bytes / 1_000_000;
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  const kb = bytes / 1_000;
  return `${Math.max(1, Math.round(kb))} KB`;
}

export function computeAspectRatio(width?: number, height?: number): string {
  if (!width || !height || width <= 0 || height <= 0) return '16:9';
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const divisor = gcd(width, height);
  const rw = width / divisor;
  const rh = height / divisor;
  if (rw <= 32 && rh <= 32) {
    return `${rw}:${rh}`;
  }
  return `${(width / height).toFixed(2)}:1`;
}

export function classifyResolutionTier(width: number, height: number): VideoResolution {
  const maxDim = Math.max(width, height);
  const minDim = Math.min(width, height);

  if (maxDim <= 0) return '1K';

  if (maxDim >= 115000 || minDim >= 64000) {
    const tierK = Math.max(128, Math.round(maxDim / 960));
    const pow2 = Math.pow(2, Math.round(Math.log2(tierK)));
    if (Math.abs(tierK - pow2) / pow2 <= 0.15) {
      return `${pow2}K`;
    }
    return `${tierK}K`;
  }

  if (maxDim >= 58000 || minDim >= 32000) return '64K';
  if (maxDim >= 28000 || minDim >= 16000) return '32K';
  if (maxDim >= 14000 || minDim >= 8000) return '16K';
  if (maxDim >= 7000 || minDim >= 4000) return '8K';
  if (maxDim >= 3600 || minDim >= 2000) return '4K';
  if (maxDim >= 2000 || minDim >= 1200) return '2K';
  if (maxDim >= 1000 || minDim >= 720) return '1K';
  return 'SD';
}

export function getResolutionTierLabel(resolution: VideoResolution): string {
  switch (resolution) {
    case '64K':
      return '34560p Ultra Master';
    case '32K':
      return '17280p Cinema';
    case '16K':
      return '8640p Extreme';
    case '8K':
      return '4320p UHD';
    case '4K':
      return '2160p UHD';
    case '2K':
      return '1440p QHD';
    case '1K':
      return '1080p FHD';
    case 'SD':
      return 'Standard Def';
    default:
      return `${resolution} Ultra Tier`;
  }
}

function inferCodecFromName(name: string): CodecType {
  const lower = name.toLowerCase();
  if (
    lower.includes('hevc') ||
    lower.includes('h265') ||
    lower.includes('x265') ||
    lower.endsWith('.hevc')
  ) {
    return 'HEVC';
  }
  if (lower.includes('av1')) return 'AV1';
  if (lower.includes('vp9')) return 'VP9';
  if (lower.includes('vp8')) return 'VP8';
  if (lower.endsWith('.webm')) return 'VP9';
  if (lower.endsWith('.ogv')) return 'Theora';
  if (lower.endsWith('.wmv')) return 'WMV / VC-1';
  if (lower.endsWith('.3gp') || lower.endsWith('.avi') || lower.endsWith('.flv')) {
    return 'H.263 / MPEG-4';
  }
  return 'H.264';
}

function inferImageFormatFromFile(file: File): { format: string; container: string } {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) {
    return { format: 'JPEG', container: 'JPEG Image' };
  }
  if (lower.endsWith('.png')) return { format: 'PNG', container: 'PNG Raster' };
  if (lower.endsWith('.webp')) return { format: 'WebP', container: 'WebP Image' };
  if (lower.endsWith('.gif')) return { format: 'GIF', container: 'GIF Animation / Still' };
  if (lower.endsWith('.avif')) return { format: 'AVIF', container: 'AV1 Image (AVIF)' };
  if (lower.endsWith('.svg')) return { format: 'SVG', container: 'Scalable Vector (SVG)' };
  if (lower.endsWith('.bmp')) return { format: 'BMP', container: 'Bitmap (BMP)' };
  if (lower.endsWith('.heic')) return { format: 'HEIC', container: 'HEIF / HEIC Image' };
  if (lower.endsWith('.heif')) return { format: 'HEIF', container: 'HEIF Image' };
  if (lower.endsWith('.tif') || lower.endsWith('.tiff')) {
    return { format: 'TIFF', container: 'Tagged Image (TIFF)' };
  }
  if (file.type) {
    const sub = file.type.split('/')[1]?.toUpperCase() || 'PHOTO';
    return { format: sub, container: file.type };
  }
  return { format: 'Photo', container: 'Image File' };
}

function inferColorSpaceFromName(name: string): ColorSpace {
  const lower = name.toLowerCase();
  if (lower.includes('dolby') || lower.includes('dovi') || lower.includes('dv')) {
    return 'Dolby Vision';
  }
  if (lower.includes('hlg')) return 'HLG';
  if (lower.includes('hdr')) return 'HDR10';
  return 'SDR';
}

function inferColorTransfer(colorSpace: ColorSpace): string {
  switch (colorSpace) {
    case 'Dolby Vision':
      return 'BT.2020 / Dolby Vision Dynamic';
    case 'HDR10':
      return 'BT.2020 / SMPTE ST 2084 (PQ)';
    case 'HLG':
      return 'BT.2020 / ARIB STD-B67 (HLG)';
    case 'sRGB':
      return 'sRGB / Full-Range Photo';
    default:
      return 'BT.709 / sRGB (SDR)';
  }
}

function inferContainerFromFile(file: File): string {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.mkv')) return 'Matroska (MKV)';
  if (lower.endsWith('.mov')) return 'QuickTime (MOV)';
  if (lower.endsWith('.webm')) return 'WebM (Matroska)';
  if (lower.endsWith('.mp4') || lower.endsWith('.m4v')) return 'MP4 (ISO BMFF)';
  if (lower.endsWith('.avi')) return 'AVI (RIFF)';
  if (lower.endsWith('.3gp')) return '3GPP Multimedia';
  if (lower.endsWith('.ogv')) return 'Ogg Video (OGV)';
  if (lower.endsWith('.flv')) return 'Flash Video (FLV)';
  if (lower.endsWith('.wmv')) return 'Windows Media (WMV)';
  if (lower.endsWith('.m2ts')) return 'Blu-ray BDAV (M2TS)';
  if (lower.endsWith('.ts')) return 'MPEG Transport Stream (TS)';
  if (lower.endsWith('.mpg') || lower.endsWith('.mpeg')) return 'MPEG Program Stream';
  if (lower.endsWith('.hevc') || lower.endsWith('.h265')) return 'HEVC Annex B Stream';
  if (file.type) return file.type;
  return 'Video Container';
}

function inferResolutionFromName(name: string): VideoResolution {
  const lower = name.toLowerCase();
  const customKMatch = lower.match(/\b(\d{1,3})k\b/);
  if (customKMatch) {
    const val = Number(customKMatch[1]);
    if (val >= 64) return `${val}K`;
    if (val >= 32) return '32K';
    if (val >= 16) return '16K';
    if (val >= 8) return '8K';
    if (val >= 4) return '4K';
    if (val >= 2) return '2K';
    if (val >= 1) return '1K';
  }
  if (lower.includes('34560') || lower.includes('61440')) return '64K';
  if (lower.includes('17280') || lower.includes('30720')) return '32K';
  if (lower.includes('8640') || lower.includes('15360')) return '16K';
  if (lower.includes('4320') || lower.includes('7680')) return '8K';
  if (lower.includes('2160') || lower.includes('3840') || lower.includes('uhd')) return '4K';
  if (lower.includes('1440') || lower.includes('2560') || lower.includes('qhd')) return '2K';
  if (lower.includes('1080') || lower.includes('1024') || lower.includes('fhd')) return '1K';
  if (lower.includes('720')) return '1K';
  return '1K';
}

async function extractImageTrackMetadata(file: File): Promise<MediaTrack> {
  const srcUrl = URL.createObjectURL(file);
  const cleanTitle =
    file.name.replace(/\.[^/.]+$/, '').replace(/[._]+/g, ' ').trim() || file.name;
  const { format, container } = inferImageFormatFromFile(file);
  const sizeLabel = formatFileSize(file.size) || 'Photo';

  return new Promise((resolve) => {
    const img = new Image();
    let settled = false;

    const finish = (
      resolution: VideoResolution,
      width?: number,
      height?: number,
      capability: PlaybackCapabilityStatus = 'Native Image Renderer',
      posterUrl?: string
    ) => {
      if (settled) return;
      settled = true;
      resolve({
        id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        mediaType: 'image',
        title: cleanTitle,
        subtitle: `Photo · ${format} · ${sizeLabel}`,
        fileName: file.name,
        durationSeconds: 0,
        resolution,
        width,
        height,
        aspectRatio: computeAspectRatio(width, height),
        container,
        colorSpace: 'sRGB',
        colorTransfer: inferColorTransfer('sRGB'),
        codec: format,
        fps: 0,
        bitDepth: 8,
        audioChannels: 'None (Still Photo)',
        playbackCapability: capability,
        sourceType: 'local',
        srcUrl,
        posterUrl: posterUrl || srcUrl,
        sizeBytes: file.size,
      });
    };

    const timeout = window.setTimeout(() => {
      finish('1K', undefined, undefined, 'Fallback Preview', undefined);
    }, 2500);

    img.onload = () => {
      window.clearTimeout(timeout);
      const nw = img.naturalWidth || undefined;
      const nh = img.naturalHeight || undefined;
      const detectedRes = nw ? classifyResolutionTier(nw, nh || 0) : '1K';

      let thumbUrl: string | undefined = srcUrl;
      try {
        if (nw && nh && nw > 0 && nh > 0) {
          const canvas = document.createElement('canvas');
          const targetW = 320;
          const targetH = Math.max(1, Math.round((nh / nw) * targetW));
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, targetW, targetH);
            thumbUrl = canvas.toDataURL('image/jpeg', 0.8);
          }
        }
      } catch {
        thumbUrl = srcUrl;
      }

      finish(detectedRes, nw, nh, 'Native Image Renderer', thumbUrl);
    };

    img.onerror = () => {
      window.clearTimeout(timeout);
      finish(inferResolutionFromName(file.name), undefined, undefined, 'Fallback Preview', undefined);
    };

    img.src = srcUrl;
  });
}

export async function extractLocalTrackMetadata(file: File): Promise<MediaTrack> {
  if (isImageFile(file)) {
    return extractImageTrackMetadata(file);
  }

  const srcUrl = URL.createObjectURL(file);
  const cleanTitle =
    file.name.replace(/\.[^/.]+$/, '').replace(/[._]+/g, ' ').trim() || file.name;
  const fallbackResolution = inferResolutionFromName(file.name);
  const codec = inferCodecFromName(file.name);
  const colorSpace = inferColorSpaceFromName(file.name);
  const container = inferContainerFromFile(file);

  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    let settled = false;
    const finish = (
      durationSeconds: number,
      resolution: VideoResolution,
      width?: number,
      height?: number,
      capability: PlaybackCapabilityStatus = 'Browser Native',
      posterUrl?: string
    ) => {
      if (settled) return;
      settled = true;
      video.removeAttribute('src');
      video.load();
      resolve({
        id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        mediaType: 'video',
        title: cleanTitle,
        subtitle: `Local Video · ${formatFileSize(file.size) || 'Video'}`,
        fileName: file.name,
        durationSeconds:
          Number.isFinite(durationSeconds) && durationSeconds > 0 ? durationSeconds : 0,
        resolution,
        width,
        height,
        aspectRatio: computeAspectRatio(width, height),
        container,
        colorSpace,
        colorTransfer: inferColorTransfer(colorSpace),
        codec,
        fps: 60,
        bitDepth: colorSpace === 'SDR' ? 8 : 10,
        audioChannels: 'Stereo / Multi-Channel',
        playbackCapability: capability,
        sourceType: 'local',
        srcUrl,
        posterUrl,
        sizeBytes: file.size,
      });
    };

    const timeout = window.setTimeout(() => {
      finish(0, fallbackResolution, undefined, undefined, 'Fallback Preview');
    }, 2500);

    video.onloadeddata = () => {
      const vw = video.videoWidth || undefined;
      const vh = video.videoHeight || undefined;
      const detectedRes = vw ? classifyResolutionTier(vw, vh || 0) : fallbackResolution;
      const seekTarget = video.duration > 2 ? Math.min(video.duration * 0.12, 3) : 0;

      const captureFrame = () => {
        window.clearTimeout(timeout);
        try {
          if (video.videoWidth > 0 && video.videoHeight > 0) {
            const canvas = document.createElement('canvas');
            const targetW = 320;
            const targetH = Math.round((video.videoHeight / video.videoWidth) * targetW) || 180;
            canvas.width = targetW;
            canvas.height = targetH;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(video, 0, 0, targetW, targetH);
              const posterUrl = canvas.toDataURL('image/jpeg', 0.78);
              finish(video.duration, detectedRes, vw, vh, 'Browser Native', posterUrl);
              return;
            }
          }
        } catch {
          // Ignore canvas taint/decode failures
        }
        finish(video.duration, detectedRes, vw, vh, 'Browser Native');
      };

      if (seekTarget > 0) {
        video.onseeked = captureFrame;
        video.currentTime = seekTarget;
      } else {
        captureFrame();
      }
    };

    video.onerror = () => {
      window.clearTimeout(timeout);
      finish(0, fallbackResolution, undefined, undefined, 'Fallback Preview');
    };

    video.src = srcUrl;
  });
}
