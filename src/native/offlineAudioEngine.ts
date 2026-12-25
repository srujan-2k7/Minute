import type { SynthPreset } from '../types';

/**
 * Offline Audio Engine (Web Prototype Layer)
 *
 * Plays two kinds of 100% offline audio with zero network calls:
 *   1. Built-in procedural Web Audio soundscapes (rain, drone, brown noise)
 *   2. User-imported local device audio files via HTMLAudioElement + ObjectURL
 *
 * Android plug-in point:
 *   Replace with Media3 / ExoPlayer running inside the focus foreground service,
 *   reading local tracks from MediaStore.Audio.Media.EXTERNAL_CONTENT_URI.
 */

export const BUILTIN_SYNTH_TRACKS = [
  {
    id: 'synth_rain',
    title: 'Soft Rain',
    artist: 'Offline Ambient',
    source: 'synth' as const,
    preset: 'rain' as SynthPreset,
    durationSeconds: 300,
    liked: false,
    addedAt: 1,
  },
  {
    id: 'synth_drone',
    title: 'Tape Drone',
    artist: 'Offline Ambient',
    source: 'synth' as const,
    preset: 'drone' as SynthPreset,
    durationSeconds: 360,
    liked: false,
    addedAt: 2,
  },
  {
    id: 'synth_brown',
    title: 'Brown Noise',
    artist: 'Offline Ambient',
    source: 'synth' as const,
    preset: 'brown' as SynthPreset,
    durationSeconds: 300,
    liked: false,
    addedAt: 3,
  },
];

function createNoiseBuffer(ctx: AudioContext, type: 'pink' | 'brown'): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = sampleRate * 4;
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);

  if (type === 'brown') {
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 2.8;
    }
  } else {
    // Soft pink noise filter approximation
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.055;
      b6 = white * 0.115926;
    }
  }
  return buffer;
}

export class SynthSoundscape {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private nodes: AudioNode[] = [];
  private activePreset: SynthPreset | null = null;

  start(preset: SynthPreset): void {
    this.stop();

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.exponentialRampToValueAtTime(0.42, ctx.currentTime + 0.6);
    master.connect(ctx.destination);

    this.ctx = ctx;
    this.masterGain = master;
    this.activePreset = preset;

    if (preset === 'rain') {
      const source = ctx.createBufferSource();
      source.buffer = createNoiseBuffer(ctx, 'pink');
      source.loop = true;

      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.setValueAtTime(1650, ctx.currentTime);

      const highpass = ctx.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.setValueAtTime(190, ctx.currentTime);

      source.connect(highpass);
      highpass.connect(lowpass);
      lowpass.connect(master);
      source.start();

      this.nodes.push(source, highpass, lowpass);
    } else if (preset === 'brown') {
      const source = ctx.createBufferSource();
      source.buffer = createNoiseBuffer(ctx, 'brown');
      source.loop = true;

      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.setValueAtTime(420, ctx.currentTime);

      const trim = ctx.createGain();
      trim.gain.setValueAtTime(0.95, ctx.currentTime);

      source.connect(lowpass);
      lowpass.connect(trim);
      trim.connect(master);
      source.start();

      this.nodes.push(source, lowpass, trim);
    } else if (preset === 'drone') {
      // Calm warm low-passed harmonic drone (D2, A2, E3)
      const freqs = [73.42, 110.0, 164.81];
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(340, ctx.currentTime);
      filter.connect(master);
      this.nodes.push(filter);

      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(f, ctx.currentTime);

        const g = ctx.createGain();
        g.gain.setValueAtTime(idx === 0 ? 0.24 : 0.08, ctx.currentTime);

        // Very slow subtle detune movement
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.frequency.setValueAtTime(0.05 + idx * 0.02, ctx.currentTime);
        lfoGain.gain.setValueAtTime(0.6, ctx.currentTime);
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);

        osc.connect(g);
        g.connect(filter);
        osc.start();
        lfo.start();
        this.nodes.push(osc, g, lfo, lfoGain);
      });
    }
  }

  getPreset(): SynthPreset | null {
    return this.activePreset;
  }

  stop(): void {
    const ctx = this.ctx;
    const master = this.masterGain;
    this.ctx = null;
    this.masterGain = null;
    this.nodes = [];
    this.activePreset = null;

    if (ctx && master) {
      try {
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), ctx.currentTime);
        master.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.18);
        window.setTimeout(() => {
          ctx.close().catch(() => {});
        }, 240);
      } catch {
        ctx.close().catch(() => {});
      }
    }
  }
}
