/**
 * Procedural Web Audio API synthesizer for Bankshot.
 * Zero external audio assets or CDN requests.
 * Lazily initializes AudioContext on first user gesture.
 */

let audioCtx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let muted = false;

const PENTATONIC_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;

  if (!audioCtx) {
    const Ctor = window.AudioContext;
    if (!Ctor) return null;

    try {
      audioCtx = new Ctor();
      masterGain = audioCtx.createGain();
      masterGain.gain.setValueAtTime(muted ? 0 : 0.65, audioCtx.currentTime);
      masterGain.connect(audioCtx.destination);
    } catch {
      return null;
    }
  }

  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }

  return audioCtx;
}

export function ensureAudioContext(): AudioContext | null {
  return getAudioContext();
}

export function isAudioMuted(): boolean {
  return muted;
}

export function setAudioMuted(val: boolean): void {
  muted = val;
  if (masterGain && audioCtx) {
    masterGain.gain.setValueAtTime(muted ? 0 : 0.65, audioCtx.currentTime);
  }
}

export function toggleAudioMute(): boolean {
  setAudioMuted(!muted);
  return muted;
}

export function playUiTap(): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx || !masterGain) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(620, now);
  osc.frequency.exponentialRampToValueAtTime(880, now + 0.025);

  gain.gain.setValueAtTime(0.18, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);

  osc.connect(gain);
  gain.connect(masterGain);

  osc.start(now);
  osc.stop(now + 0.035);
}

export function playLaunchPop(): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx || !masterGain) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(220, now);
  osc.frequency.exponentialRampToValueAtTime(540, now + 0.06);

  gain.gain.setValueAtTime(0.45, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

  osc.connect(gain);
  gain.connect(masterGain);

  osc.start(now);
  osc.stop(now + 0.08);
}

export function playWallClack(): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx || !masterGain) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(480, now);
  osc.frequency.exponentialRampToValueAtTime(190, now + 0.035);

  gain.gain.setValueAtTime(0.28, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

  osc.connect(gain);
  gain.connect(masterGain);

  osc.start(now);
  osc.stop(now + 0.045);
}

/**
 * FM synthesis deflector bounce ping:
 * 2-operator FM: carrier 880 Hz sine, modulator 440 Hz sine, mod gain 350, decay 0.15s.
 */
export function playDeflectorPing(): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx || !masterGain) return;

  const now = ctx.currentTime;
  const carrier = ctx.createOscillator();
  const modulator = ctx.createOscillator();
  const modGain = ctx.createGain();
  const ampGain = ctx.createGain();

  // Modulator operator
  modulator.type = 'sine';
  modulator.frequency.setValueAtTime(440, now);

  // Modulation index gain envelope
  modGain.gain.setValueAtTime(350, now);
  modGain.gain.exponentialRampToValueAtTime(1, now + 0.15);

  modulator.connect(modGain);
  modGain.connect(carrier.frequency);

  // Carrier operator
  carrier.type = 'sine';
  carrier.frequency.setValueAtTime(880, now);

  // Amplitude envelope
  ampGain.gain.setValueAtTime(0.35, now);
  ampGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

  carrier.connect(ampGain);
  ampGain.connect(masterGain);

  carrier.start(now);
  modulator.start(now);
  carrier.stop(now + 0.16);
  modulator.stop(now + 0.16);
}

export function playTargetShatter(comboIndex: number): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx || !masterGain) return;

  const now = ctx.currentTime;
  const noteIdx = Math.max(0, Math.min(PENTATONIC_HZ.length - 1, comboIndex - 1));
  const freq = PENTATONIC_HZ[noteIdx] ?? 523.25;

  // Crystal bell harmonic
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, now);
  osc.frequency.exponentialRampToValueAtTime(freq * 1.01, now + 0.22);

  gain.gain.setValueAtTime(0.45, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

  osc.connect(gain);
  gain.connect(masterGain);
  osc.start(now);
  osc.stop(now + 0.25);

  // High-pass crystalline transient burst
  const bufSize = Math.floor(ctx.sampleRate * 0.045);
  const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.25));
  }

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(2800, now);

  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(0.25, now);
  nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

  noise.connect(hp);
  hp.connect(nGain);
  nGain.connect(masterGain);
  noise.start(now);
  noise.stop(now + 0.05);
}

/**
 * Portal teleport whoosh with swept dual bandpass filters (450 Hz and 1200 Hz).
 */
export function playPortalWhoosh(): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx || !masterGain) return;

  const now = ctx.currentTime;
  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const filter1 = ctx.createBiquadFilter();
  const filter2 = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc1.type = 'sawtooth';
  osc1.frequency.setValueAtTime(220, now);
  osc1.frequency.exponentialRampToValueAtTime(660, now + 0.15);

  osc2.type = 'sine';
  osc2.frequency.setValueAtTime(440, now);
  osc2.frequency.exponentialRampToValueAtTime(880, now + 0.15);

  filter1.type = 'bandpass';
  filter1.Q.setValueAtTime(3, now);
  filter1.frequency.setValueAtTime(450, now);
  filter1.frequency.exponentialRampToValueAtTime(900, now + 0.15);

  filter2.type = 'bandpass';
  filter2.Q.setValueAtTime(3, now);
  filter2.frequency.setValueAtTime(1200, now);
  filter2.frequency.exponentialRampToValueAtTime(600, now + 0.15);

  gain.gain.setValueAtTime(0.28, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

  osc1.connect(filter1);
  osc2.connect(filter2);
  filter1.connect(gain);
  filter2.connect(gain);
  gain.connect(masterGain);

  osc1.start(now);
  osc2.start(now);
  osc1.stop(now + 0.17);
  osc2.stop(now + 0.17);
}

/**
 * 4-oscillator polyphonic chord swell for stage clear / slow-mo finale:
 * Frequencies: [261.63, 329.63, 392.0, 523.25] Hz, linear attack 0.05s, release 0.25s.
 */
export function playSlowMoChordSwell(): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx || !masterGain) return;

  const freqs = [261.63, 329.63, 392.0, 523.25];
  const now = ctx.currentTime;

  for (const freq of freqs) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc.connect(gain);
    gain.connect(masterGain);

    osc.start(now);
    osc.stop(now + 0.31);
  }
}

export function playStageClearFanfare(): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx || !masterGain) return;
  const targetMasterGain = masterGain;

  const notes = [523.25, 659.25, 783.99, 1046.5];
  for (let i = 0; i < notes.length; i++) {
    const freq = notes[i] ?? 523.25;
    const start = ctx.currentTime + i * 0.065;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0.3, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);

    osc.connect(gain);
    gain.connect(targetMasterGain);
    osc.start(start);
    osc.stop(start + 0.38);
  }
}
