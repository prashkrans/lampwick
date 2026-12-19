// All sound here is generated in code, so there is nothing to license and nothing to download.
let ctx: AudioContext | null = null;
const layers = new Map<string, { gain: GainNode; stop: () => void }>();
let style = "soft";
let pace = 7;
const listeners = new Set<() => void>();

export const SOUNDS = [
  { id: "pad", name: "Chords" }, { id: "rain", name: "Rain" }, { id: "stream", name: "Stream" }, { id: "waves", name: "Ocean waves" },
  { id: "wind", name: "Wind" }, { id: "fire", name: "Fireplace" }, { id: "crickets", name: "Night crickets" }, { id: "tanpura", name: "Tanpura drone" },
  { id: "birds", name: "Birdsong" }, { id: "bells", name: "Temple bells" }, { id: "hum", name: "Deep space hum" },
  { id: "brown", name: "Brown noise" }, { id: "pink", name: "Pink noise" }, { id: "white", name: "White noise" },
];

const CHORD_SETS: Record<string, number[][]> = {
  soft: [[220, 261.6, 329.6], [174.6, 220, 261.6], [261.6, 329.6, 392], [196, 246.9, 293.7]],
  dreamy: [[261.6, 329.6, 493.9], [220, 329.6, 392], [174.6, 261.6, 329.6], [196, 293.7, 440]],
  lofi: [[146.8, 174.6, 220, 261.6], [196, 246.9, 293.7, 349.2], [130.8, 164.8, 196, 246.9], [110, 130.8, 164.8, 196]],
  night: [[110, 164.8, 261.6], [98, 146.8, 233.1], [87.3, 130.8, 220], [82.4, 123.5, 196]],
  bright: [[261.6, 329.6, 392], [293.7, 370, 440], [329.6, 392, 493.9], [349.2, 440, 523.3]],
  raga: [[130.8, 196, 261.6], [130.8, 196, 329.6], [130.8, 220, 311.1], [130.8, 196, 293.7]],
};

export const onSound = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
export const isPlaying = () => layers.size > 0;
const changed = () => listeners.forEach((fn) => fn());

/** Browsers only allow sound after a click, so call this from a button. */
export function unlockSound() {
  ctx ??= new AudioContext();
  void ctx.resume();
}

function noise(kind: "white" | "brown" | "pink") {
  const buffer = ctx!.createBuffer(1, ctx!.sampleRate * 4, ctx!.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0, b0 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.02 * white) / 1.02;
    b0 = 0.99765 * b0 + white * 0.099046;
    b1 = 0.963 * b1 + white * 0.2965164;
    b2 = 0.57 * b2 + white * 1.0526913;
    data[i] = kind === "white" ? white * 0.35 : kind === "brown" ? last * 3.5 : (b0 + b1 + b2 + white * 0.1848) * 0.11;
  }
  const source = ctx!.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.start();
  return source;
}

function filter(type: BiquadFilterType, hz: number, q = 1) {
  const f = ctx!.createBiquadFilter();
  f.type = type;
  f.frequency.value = hz;
  f.Q.value = q;
  return f;
}

/** A slow wobble applied to any setting, such as loudness or filter pitch. */
function wobble(param: AudioParam, hz: number, depth: number) {
  const lfo = ctx!.createOscillator();
  const amount = ctx!.createGain();
  lfo.frequency.value = hz;
  amount.gain.value = depth;
  lfo.connect(amount).connect(param);
  lfo.start();
  return lfo;
}

/** One note with a fade in and out. */
function note(out: AudioNode, hz: number, length: number, peak: number, attack: number, type: OscillatorType = "triangle") {
  const osc = ctx!.createOscillator();
  const g = ctx!.createGain();
  const at = ctx!.currentTime;
  osc.type = type;
  osc.frequency.value = hz;
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(peak, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(g).connect(out);
  osc.start(at);
  osc.stop(at + length);
}

function every(ms: number, fn: () => void) {
  fn();
  const id = setInterval(fn, ms);
  return () => clearInterval(id);
}

function build(id: string, out: GainNode): () => void {
  if (id === "white" || id === "brown" || id === "pink") {
    const n = noise(id);
    n.connect(out);
    return () => n.stop();
  }
  if (id === "rain") {
    const n = noise("white");
    n.connect(filter("highpass", 400)).connect(filter("lowpass", 5000)).connect(out);
    return () => n.stop();
  }
  if (id === "waves" || id === "wind" || id === "stream") {
    const n = noise(id === "stream" ? "white" : id === "wind" ? "pink" : "brown");
    const f = id === "waves" ? filter("lowpass", 900) : filter("bandpass", id === "wind" ? 500 : 1400, id === "wind" ? 2 : 0.8);
    const swell = ctx!.createGain();
    swell.gain.value = id === "stream" ? 0.5 : 0.6;
    const lfos = [wobble(swell.gain, id === "stream" ? 5.3 : 0.11, id === "stream" ? 0.12 : 0.45)];
    if (id !== "waves") lfos.push(wobble(f.frequency, id === "wind" ? 0.07 : 3.1, id === "wind" ? 250 : 350));
    n.connect(f).connect(swell).connect(out);
    return () => { n.stop(); lfos.forEach((l) => l.stop()); };
  }
  if (id === "fire") {
    const bed = noise("brown");
    bed.connect(filter("lowpass", 350)).connect(out);
    const crackle = noise("white");
    const gate = ctx!.createGain();
    gate.gain.value = 0;
    crackle.connect(filter("highpass", 1800)).connect(gate).connect(out);
    const stop = every(90, () => {
      if (Math.random() > 0.35) return;
      const at = ctx!.currentTime;
      gate.gain.setValueAtTime(Math.random() * 0.9, at);
      gate.gain.exponentialRampToValueAtTime(0.001, at + 0.03 + Math.random() * 0.05);
    });
    return () => { stop(); bed.stop(); crackle.stop(); };
  }
  if (id === "crickets") {
    return every(1100, () => {
      const at = ctx!.currentTime;
      const osc = ctx!.createOscillator();
      const g = ctx!.createGain();
      osc.frequency.value = 4300 + Math.random() * 300;
      g.gain.value = 0;
      for (let i = 0; i < 5; i++) {
        g.gain.setValueAtTime(0.08, at + i * 0.06);
        g.gain.setValueAtTime(0, at + i * 0.06 + 0.03);
      }
      osc.connect(g).connect(out);
      osc.start(at);
      osc.stop(at + 0.4);
    });
  }
  if (id === "tanpura") {
    const low = filter("lowpass", 1600);
    low.connect(out);
    const strings = [196, 261.6, 261.6, 130.8]; // Pa, Sa, Sa, low Sa
    let i = 0;
    return every(1100, () => note(low, strings[i++ % 4], 4.5, 0.12, 0.05, "sawtooth"));
  }
  if (id === "birds") {
    return every(1300, () => {
      if (Math.random() > 0.55) return;
      const at = ctx!.currentTime;
      const osc = ctx!.createOscillator();
      const g = ctx!.createGain();
      const base = 2200 + Math.random() * 1800;
      g.gain.value = 0;
      for (let i = 0; i < 2 + Math.floor(Math.random() * 4); i++) {
        const s = at + i * 0.13;
        osc.frequency.setValueAtTime(base, s);
        osc.frequency.exponentialRampToValueAtTime(base * (1.2 + Math.random() * 0.3), s + 0.08);
        g.gain.setValueAtTime(0.0001, s);
        g.gain.exponentialRampToValueAtTime(0.09, s + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, s + 0.1);
      }
      osc.connect(g).connect(out);
      osc.start(at);
      osc.stop(at + 0.9);
    });
  }
  if (id === "bells") {
    // A bell is a few pitches that are not simple multiples of each other.
    return every(4200, () => {
      const base = [523.3, 659.3, 392][Math.floor(Math.random() * 3)];
      [1, 2.76, 5.4].forEach((ratio, i) => note(out, base * ratio, 4 - i, 0.1 / (i + 1), 0.01, "sine"));
    });
  }
  if (id === "hum") {
    const gain = ctx!.createGain();
    gain.gain.value = 0.22;
    const oscs = [55, 55.4, 82.5, 110.3].map((hz) => {
      const osc = ctx!.createOscillator();
      osc.frequency.value = hz;
      osc.connect(gain);
      osc.start();
      return osc;
    });
    const lfo = wobble(gain.gain, 0.05, 0.1);
    gain.connect(out);
    return () => { oscs.forEach((o) => o.stop()); lfo.stop(); };
  }
  const low = filter("lowpass", style === "lofi" ? 700 : style === "bright" ? 1800 : 900);
  low.connect(out);
  const chords = CHORD_SETS[style] ?? CHORD_SETS.soft;
  let i = 0;
  return every(pace * 1000, () => chords[i++ % chords.length].forEach((hz) => note(low, hz, pace + 2, 0.13, Math.min(3, pace / 2))));
}

function apply(id: string, volume: number) {
  let layer = layers.get(id);
  if (volume <= 0) {
    if (layer) { layer.stop(); layer.gain.disconnect(); layers.delete(id); }
    return;
  }
  if (!layer) {
    const gain = ctx!.createGain();
    gain.connect(ctx!.destination);
    layer = { gain, stop: build(id, gain) };
    layers.set(id, layer);
  }
  layer.gain.gain.value = volume * volume; // ears hear loudness on a curve
}

/** Plays exactly this mix: layers not listed are switched off. */
export function playMix(mix: Record<string, number>, chords: string, secondsPerChord: number) {
  unlockSound();
  if (chords !== style || secondsPerChord !== pace) {
    style = chords;
    pace = secondsPerChord;
    apply("pad", 0);
  }
  for (const s of SOUNDS) apply(s.id, mix[s.id] ?? 0);
  changed();
}

export function stopSound() {
  for (const id of [...layers.keys()]) apply(id, 0);
  changed();
}

/** Three soft chimes. */
export function chime() {
  if (!ctx) return;
  [660, 880, 990].forEach((hz, i) => setTimeout(() => note(ctx!.destination, hz, 0.7, 0.25, 0.02, "sine"), i * 350));
}
