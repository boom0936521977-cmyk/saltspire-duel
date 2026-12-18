// Saltspire Duel — synthesised WebAudio sounds. No audio files, no
// network: every effect is oscillators and filtered noise shaped here.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, { type = 'sine', gain = 0.12, slide = 0, delay = 0 } = {}) {
  const ac = ensure();
  if (!ac || muted) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(dur, { gain = 0.08, freq = 1200, delay = 0 } = {}) {
  const ac = ensure();
  if (!ac || muted) return;
  const t0 = ac.currentTime + delay;
  const len = Math.floor(ac.sampleRate * dur);
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  draw()    { noise(0.12, { gain: 0.05, freq: 2400 }); },
  play()    { noise(0.16, { gain: 0.09, freq: 900 }); tone(220, 0.12, { type: 'triangle', gain: 0.06 }); },
  denied()  { tone(140, 0.16, { type: 'square', gain: 0.05, slide: -40 }); },
  hit()     { noise(0.18, { gain: 0.14, freq: 500 }); tone(90, 0.22, { gain: 0.14, slide: -40 }); },
  blocked() { tone(520, 0.14, { type: 'triangle', gain: 0.09 }); tone(780, 0.18, { type: 'triangle', gain: 0.06, delay: 0.04 }); },
  heal()    { [523, 659, 784].forEach((f, i) => tone(f, 0.28, { gain: 0.07, delay: i * 0.07 })); },
  burn()    { noise(0.35, { gain: 0.07, freq: 3000 }); tone(180, 0.3, { type: 'sawtooth', gain: 0.03, slide: 120 }); },
  resonance() {
    [392, 523, 659, 784].forEach((f, i) => tone(f, 0.4, { type: 'triangle', gain: 0.09, delay: i * 0.06 }));
  },
  bell()    { tone(196, 1.4, { gain: 0.16 }); tone(294, 1.1, { gain: 0.08 }); tone(98, 1.8, { gain: 0.1 }); },
  victory() { [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.55, { type: 'triangle', gain: 0.1, delay: i * 0.11 })); },
  defeat()  { [330, 262, 196, 147].forEach((f, i) => tone(f, 0.6, { gain: 0.09, delay: i * 0.16 })); },
  click()   { tone(660, 0.06, { type: 'triangle', gain: 0.05 }); },
};
