import { PhotoCropAspect, PhotoEditState, PhotoPresetId } from '../types/media';

export const DEFAULT_PHOTO_EDITS: PhotoEditState = {
  preset: 'original',
  rotate90: 0,
  freeRotate: 0,
  flipH: false,
  flipV: false,
  cropAspect: 'free',
  brightness: 100,
  contrast: 100,
  saturation: 100,
  exposure: 0,
  sharpness: 0,
  warmth: 0,
  vignette: 0,
};

export const PHOTO_PRESETS: {
  id: PhotoPresetId;
  label: string;
  patch: Partial<PhotoEditState>;
}[] = [
  {
    id: 'original',
    label: 'Original',
    patch: {
      brightness: 100,
      contrast: 100,
      saturation: 100,
      exposure: 0,
      sharpness: 0,
      warmth: 0,
      vignette: 0,
    },
  },
  {
    id: 'vivid-hdr',
    label: 'Vivid HDR',
    patch: {
      brightness: 104,
      contrast: 118,
      saturation: 126,
      exposure: 8,
      sharpness: 30,
      warmth: 6,
      vignette: 12,
    },
  },
  {
    id: 'cinema-matte',
    label: 'Cinema Matte',
    patch: {
      brightness: 96,
      contrast: 92,
      saturation: 86,
      exposure: -4,
      sharpness: 15,
      warmth: -10,
      vignette: 32,
    },
  },
  {
    id: 'crisp-daylight',
    label: 'Crisp Daylight',
    patch: {
      brightness: 106,
      contrast: 110,
      saturation: 108,
      exposure: 10,
      sharpness: 42,
      warmth: -14,
      vignette: 0,
    },
  },
  {
    id: 'noir-bw',
    label: 'Noir B&W',
    patch: {
      brightness: 100,
      contrast: 128,
      saturation: 0,
      exposure: 4,
      sharpness: 25,
      warmth: 0,
      vignette: 42,
    },
  },
  {
    id: 'warm-golden',
    label: 'Warm Golden',
    patch: {
      brightness: 103,
      contrast: 108,
      saturation: 116,
      exposure: 6,
      sharpness: 18,
      warmth: 38,
      vignette: 18,
    },
  },
];

export const CROP_ASPECT_OPTIONS: {
  id: PhotoCropAspect;
  label: string;
  ratio: number | null;
}[] = [
  { id: 'free', label: 'Free', ratio: null },
  { id: '1:1', label: '1:1', ratio: 1 },
  { id: '16:9', label: '16:9', ratio: 16 / 9 },
  { id: '4:3', label: '4:3', ratio: 4 / 3 },
  { id: '9:16', label: '9:16', ratio: 9 / 16 },
];

export function isPhotoEdited(edits: PhotoEditState): boolean {
  return (
    edits.preset !== 'original' ||
    edits.rotate90 !== 0 ||
    edits.freeRotate !== 0 ||
    edits.flipH ||
    edits.flipV ||
    edits.cropAspect !== 'free' ||
    edits.brightness !== 100 ||
    edits.contrast !== 100 ||
    edits.saturation !== 100 ||
    edits.exposure !== 0 ||
    edits.sharpness !== 0 ||
    edits.warmth !== 0 ||
    edits.vignette !== 0
  );
}

export function buildPhotoCssFilter(edits: PhotoEditState, sharpenFilterId?: string): string {
  const exposureMultiplier = Math.max(0.4, 1 + edits.exposure / 150);
  const effectiveBrightness = ((edits.brightness / 100) * exposureMultiplier * 100).toFixed(1);
  const warmthSepia = edits.warmth > 0 ? (edits.warmth / 100) * 0.28 : 0;
  const warmthHue = edits.warmth < 0 ? (edits.warmth / 100) * 14 : -edits.warmth * 0.06;

  const parts = [
    `brightness(${effectiveBrightness}%)`,
    `contrast(${edits.contrast}%)`,
    `saturate(${edits.saturation}%)`,
  ];

  if (warmthSepia > 0.01) {
    parts.push(`sepia(${warmthSepia.toFixed(3)})`);
  }
  if (Math.abs(warmthHue) > 0.2) {
    parts.push(`hue-rotate(${warmthHue.toFixed(1)}deg)`);
  }
  if (edits.sharpness > 0 && sharpenFilterId) {
    parts.push(`url(#${sharpenFilterId})`);
  }

  return parts.join(' ');
}

function applyConvolutionSharpen(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  amount01: number
): void {
  if (amount01 <= 0 || width < 3 || height < 3) return;
  const strength = amount01 * 0.75; // 0 to 0.75 crisp unsharp factor
  const imgData = ctx.getImageData(0, 0, width, height);
  const src = imgData.data;
  const out = new Uint8ClampedArray(src.length);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) {
        out[idx] = src[idx];
        out[idx + 1] = src[idx + 1];
        out[idx + 2] = src[idx + 2];
        out[idx + 3] = src[idx + 3];
        continue;
      }

      const up = ((y - 1) * width + x) * 4;
      const down = ((y + 1) * width + x) * 4;
      const left = (y * width + (x - 1)) * 4;
      const right = (y * width + (x + 1)) * 4;

      for (let c = 0; c < 3; c++) {
        const center = src[idx + c];
        const neighbors = (src[up + c] + src[down + c] + src[left + c] + src[right + c]) * 0.25;
        out[idx + c] = Math.min(255, Math.max(0, center + (center - neighbors) * strength));
      }
      out[idx + 3] = src[idx + 3];
    }
  }

  imgData.data.set(out);
  ctx.putImageData(imgData, 0, 0);
}

export async function exportEditedPhoto(
  srcUrl: string,
  edits: PhotoEditState,
  format: 'png' | 'jpeg',
  baseFileName: string
): Promise<void> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not decode image for export'));
    el.src = srcUrl;
  });

  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  if (!srcW || !srcH) throw new Error('Invalid image dimensions');

  const totalDeg = (edits.rotate90 + edits.freeRotate) % 360;
  const rad = (totalDeg * Math.PI) / 180;
  const absCos = Math.abs(Math.cos(rad));
  const absSin = Math.abs(Math.sin(rad));

  const rotW = Math.round(srcW * absCos + srcH * absSin);
  const rotH = Math.round(srcW * absSin + srcH * absCos);

  // Determine cropped output dimensions
  const cropSpec = CROP_ASPECT_OPTIONS.find((c) => c.id === edits.cropAspect);
  let outW = rotW;
  let outH = rotH;
  if (cropSpec?.ratio) {
    const currentRatio = rotW / rotH;
    if (currentRatio > cropSpec.ratio) {
      outW = Math.round(rotH * cropSpec.ratio);
    } else {
      outH = Math.round(rotW / cropSpec.ratio);
    }
  }

  // Clamp very large exports safely to 4096px max edge to avoid browser OOM on 32K+ canvases
  const maxEdge = 4096;
  const scaleDown = Math.min(1, maxEdge / Math.max(outW, outH));
  const finalW = Math.max(1, Math.round(outW * scaleDown));
  const finalH = Math.max(1, Math.round(outH * scaleDown));

  const canvas = document.createElement('canvas');
  canvas.width = finalW;
  canvas.height = finalH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  ctx.save();
  ctx.filter = buildPhotoCssFilter(edits);
  ctx.translate(finalW / 2, finalH / 2);
  ctx.rotate(rad);
  ctx.scale(
    (edits.flipH ? -1 : 1) * scaleDown,
    (edits.flipV ? -1 : 1) * scaleDown
  );
  ctx.drawImage(img, -srcW / 2, -srcH / 2, srcW, srcH);
  ctx.restore();

  // Apply cool tint if warmth < 0 (since CSS filter only warms via sepia)
  if (edits.warmth < -2) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const coolAlpha = (Math.abs(edits.warmth) / 100) * 0.14;
    ctx.fillStyle = `rgba(56, 189, 248, ${coolAlpha.toFixed(3)})`;
    ctx.fillRect(0, 0, finalW, finalH);
    ctx.restore();
  }

  // Pixel-level Clarity / Sharpness
  if (edits.sharpness > 0) {
    applyConvolutionSharpen(ctx, finalW, finalH, edits.sharpness / 100);
  }

  // Vignette overlay
  if (edits.vignette > 0) {
    const outerRadius = Math.hypot(finalW / 2, finalH / 2);
    const innerRadius = outerRadius * (0.48 - (edits.vignette / 100) * 0.18);
    const grad = ctx.createRadialGradient(
      finalW / 2,
      finalH / 2,
      Math.max(0, innerRadius),
      finalW / 2,
      finalH / 2,
      outerRadius
    );
    const alpha = Math.min(0.82, (edits.vignette / 100) * 0.78);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(0,0,0,${alpha.toFixed(3)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, finalW, finalH);
  }

  const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png';
  const ext = format === 'jpeg' ? 'jpg' : 'png';

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, mime, format === 'jpeg' ? 0.94 : undefined)
  );
  if (!blob) throw new Error('Failed to encode edited image');

  const downloadUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const cleanName = baseFileName.replace(/\.[^/.]+$/, '') || 'edited-photo';
  a.href = downloadUrl;
  a.download = `${cleanName}_carbon01.${ext}`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 2500);
}
