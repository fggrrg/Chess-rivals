// Tiny synthesized sound effects (no audio files needed, works offline).
let ctx: AudioContext | null = null;
let enabled = true;

export function setSoundEnabled(v: boolean) {
  enabled = v;
}

function ac() {
  if (!ctx) {
    const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function knock(freq: number, dur: number, gain: number, noiseAmt = 0.6, when = 0) {
  const a = ac();
  if (!a) return;
  const t0 = a.currentTime + when;
  // noise burst (wood "click")
  const len = Math.floor(a.sampleRate * dur);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 6);
  const src = a.createBufferSource();
  src.buffer = buf;
  const bp = a.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = freq * 3;
  bp.Q.value = 1.2;
  const ng = a.createGain();
  ng.gain.value = gain * noiseAmt;
  src.connect(bp).connect(ng).connect(a.destination);
  // tonal body
  const osc = a.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  osc.frequency.exponentialRampToValueAtTime(freq * 0.6, t0 + dur);
  const og = a.createGain();
  og.gain.setValueAtTime(gain, t0);
  og.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(og).connect(a.destination);
  src.start(t0);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function tone(freq: number, dur: number, gain: number, when = 0, type: OscillatorType = 'sine') {
  const a = ac();
  if (!a) return;
  const t0 = a.currentTime + when;
  const osc = a.createOscillator();
  osc.type = type;
  osc.frequency.value = freq;
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(a.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export type SoundKind = 'move' | 'capture' | 'check' | 'castle' | 'end' | 'start' | 'illegal' | 'promote' | 'brilliant' | 'victory' | 'defeat';

export function play(kind: SoundKind) {
  if (!enabled) return;
  try {
    switch (kind) {
      case 'move': knock(220, 0.09, 0.35); break;
      case 'capture': knock(180, 0.12, 0.5, 0.9); knock(260, 0.07, 0.25, 0.8, 0.03); break;
      case 'castle': knock(220, 0.08, 0.32); knock(240, 0.08, 0.3, 0.6, 0.09); break;
      case 'check': knock(220, 0.09, 0.35); tone(880, 0.18, 0.08, 0.02, 'triangle'); break;
      case 'promote': knock(220, 0.09, 0.35); tone(660, 0.12, 0.06, 0.03); tone(990, 0.16, 0.06, 0.1); break;
      case 'start': tone(523, 0.14, 0.07); tone(784, 0.2, 0.07, 0.1); break;
      case 'end': tone(784, 0.18, 0.08); tone(659, 0.18, 0.08, 0.14); tone(523, 0.32, 0.08, 0.28); break;
      case 'illegal': tone(160, 0.12, 0.06, 0, 'square'); break;
      case 'brilliant':
        [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(f, 0.35, 0.06, i * 0.06, 'triangle'));
        tone(2637, 0.6, 0.025, 0.32);
        tone(392, 0.5, 0.05, 0, 'sine');
        break;
      case 'victory':
        [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, 0.07, i * 0.09, 'triangle'));
        tone(1047, 0.6, 0.05, 0.4);
        break;
      case 'defeat': tone(392, 0.25, 0.07); tone(349, 0.25, 0.07, 0.18); tone(262, 0.5, 0.07, 0.36); break;
    }
  } catch {
    /* ignore */
  }
}
