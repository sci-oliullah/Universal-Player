import { AudioEqBands, AudioProfileId, AudioSettings } from '../types/media';

export const DEFAULT_AUDIO_BANDS: AudioEqBands = {
  hz60: 0,
  hz230: 0,
  hz910: 0,
  hz3600: 0,
  hz14000: 0,
};

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  profile: 'standard',
  bands: { ...DEFAULT_AUDIO_BANDS },
  preAmpPercent: 100,
  balance: 0,
};

export const AUDIO_PROFILES: {
  id: AudioProfileId;
  label: string;
  desc: string;
  bands: AudioEqBands;
  preAmpPercent?: number;
}[] = [
  {
    id: 'standard',
    label: 'Standard',
    desc: 'Balanced Cinema',
    bands: { hz60: 0, hz230: 0, hz910: 0, hz3600: 0, hz14000: 0 },
  },
  {
    id: 'cinema',
    label: 'Cinema Surround',
    desc: 'Deep Sub & Air',
    bands: { hz60: 4, hz230: 2, hz910: -1, hz3600: 3, hz14000: 4 },
  },
  {
    id: 'voice',
    label: 'Crystal Voice',
    desc: 'Dialogue Clarity',
    bands: { hz60: -3, hz230: -1, hz910: 4, hz3600: 5, hz14000: 2 },
  },
  {
    id: 'bass',
    label: 'Bass Boost',
    desc: 'Rich Low-End',
    bands: { hz60: 7, hz230: 5, hz910: 0, hz3600: 0, hz14000: 1 },
  },
  {
    id: 'flat',
    label: 'Studio Flat',
    desc: 'Reference 0 dB',
    bands: { hz60: 0, hz230: 0, hz910: 0, hz3600: 0, hz14000: 0 },
    preAmpPercent: 100,
  },
];

export const EQ_BAND_META: { key: keyof AudioEqBands; label: string; freq: number; type: BiquadFilterType }[] = [
  { key: 'hz60', label: '60Hz', freq: 60, type: 'lowshelf' },
  { key: 'hz230', label: '230Hz', freq: 230, type: 'peaking' },
  { key: 'hz910', label: '910Hz', freq: 910, type: 'peaking' },
  { key: 'hz3600', label: '3.6kHz', freq: 3600, type: 'peaking' },
  { key: 'hz14000', label: '14kHz', freq: 14000, type: 'highshelf' },
];

interface AudioGraphNodes {
  context: AudioContext;
  source: MediaElementAudioSourceNode;
  preAmp: GainNode;
  filters: Record<keyof AudioEqBands, BiquadFilterNode>;
  panner: StereoPannerNode | null;
  limiter: DynamicsCompressorNode;
}

class StudioAudioEngine {
  private context: AudioContext | null = null;
  private graphs = new WeakMap<HTMLMediaElement, AudioGraphNodes>();
  private fallbackOnly = false;

  public isFallbackActive(): boolean {
    return this.fallbackOnly;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (this.context) return this.context;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) {
      this.fallbackOnly = true;
      return null;
    }
    try {
      this.context = new AudioCtx();
      return this.context;
    } catch {
      this.fallbackOnly = true;
      return null;
    }
  }

  public attachElement(mediaEl: HTMLMediaElement, settings: AudioSettings): boolean {
    const ctx = this.ensureContext();
    if (!ctx) return false;

    let graph = this.graphs.get(mediaEl);
    if (!graph) {
      try {
        const source = ctx.createMediaElementSource(mediaEl);
        const preAmp = ctx.createGain();
        const filters = {} as Record<keyof AudioEqBands, BiquadFilterNode>;

        let prevNode: AudioNode = preAmp;
        source.connect(preAmp);

        for (const meta of EQ_BAND_META) {
          const filter = ctx.createBiquadFilter();
          filter.type = meta.type;
          filter.frequency.value = meta.freq;
          if (meta.type === 'peaking') {
            filter.Q.value = 1.1;
          }
          prevNode.connect(filter);
          prevNode = filter;
          filters[meta.key] = filter;
        }

        const panner =
          typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
        if (panner) {
          prevNode.connect(panner);
          prevNode = panner;
        }

        // Soft limiter to prevent clipping when Pre-Amp > 100% or bass boosted
        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -2;
        limiter.knee.value = 6;
        limiter.ratio.value = 12;
        limiter.attack.value = 0.003;
        limiter.release.value = 0.12;

        prevNode.connect(limiter);
        limiter.connect(ctx.destination);

        graph = { context: ctx, source, preAmp, filters, panner, limiter };
        this.graphs.set(mediaEl, graph);
      } catch {
        this.fallbackOnly = true;
        return false;
      }
    }

    this.applySettings(mediaEl, settings);
    return true;
  }

  public applySettings(mediaEl: HTMLMediaElement | null, settings: AudioSettings): void {
    if (!mediaEl) return;
    const graph = this.graphs.get(mediaEl);
    if (!graph) return;

    const now = graph.context.currentTime;
    const gainValue = Math.min(1.5, Math.max(0.5, settings.preAmpPercent / 100));
    graph.preAmp.gain.setTargetAtTime(gainValue, now, 0.015);

    for (const meta of EQ_BAND_META) {
      const db = Math.min(12, Math.max(-12, settings.bands[meta.key]));
      graph.filters[meta.key].gain.setTargetAtTime(db, now, 0.015);
    }

    if (graph.panner) {
      const pan = Math.min(1, Math.max(-1, settings.balance / 100));
      graph.panner.pan.setTargetAtTime(pan, now, 0.015);
    }
  }

  public async resume(): Promise<void> {
    if (this.context && this.context.state === 'suspended') {
      try {
        await this.context.resume();
      } catch {
        // Ignore resume rejection if not in user gesture
      }
    }
  }
}

export const studioAudioEngine = new StudioAudioEngine();
