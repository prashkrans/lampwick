import type { Filter, Mix, Settings, TestPreset } from "./types";

export const NO_FILTER: Filter = { brightness: 100, contrast: 100, saturate: 100, warmth: 0, grayscale: 0, sepia: 0, hue: 0, blur: 0, vignette: 0 };
const look = (name: string, f: Partial<Filter>) => ({ name, filter: { ...NO_FILTER, ...f } });

export const PHOTO_LOOKS = [
  look("Original", {}),
  look("Soft", { contrast: 88, saturate: 85, brightness: 104 }),
  look("Warm", { warmth: 55, saturate: 108 }),
  look("Cool", { hue: 12, saturate: 85, brightness: 96 }),
  look("Vivid", { contrast: 112, saturate: 145 }),
  look("Noir", { grayscale: 100, contrast: 125, brightness: 88, vignette: 60 }),
  look("Vintage", { sepia: 55, contrast: 92, saturate: 90, vignette: 45 }),
  look("Dreamy", { blur: 3, brightness: 108, saturate: 120 }),
  look("Night", { brightness: 62, saturate: 80, hue: 15, vignette: 55 }),
];

export const FILTER_CONTROLS: [keyof Filter, string, number, number][] = [
  ["brightness", "Brightness", 30, 170], ["contrast", "Contrast", 40, 180], ["saturate", "Saturation", 0, 200],
  ["warmth", "Warmth", 0, 100], ["grayscale", "Black and white", 0, 100], ["sepia", "Sepia", 0, 100],
  ["hue", "Hue shift", -180, 180], ["blur", "Blur", 0, 20], ["vignette", "Vignette", 0, 100],
];

export const cssFilter = (f: Filter) =>
  `brightness(${f.brightness}%) contrast(${f.contrast}%) saturate(${f.saturate}%) grayscale(${f.grayscale}%) sepia(${f.sepia}%) hue-rotate(${f.hue}deg) blur(${f.blur}px)`;

export const SLIDE_EFFECTS = ["fade", "slide", "zoom", "kenburns", "blur", "flip"] as const;

export const CHORDS = [
  { id: "soft", name: "Soft chords" }, { id: "dreamy", name: "Dreamy" }, { id: "lofi", name: "Warm lo-fi" },
  { id: "night", name: "Late night" }, { id: "bright", name: "Morning light" }, { id: "raga", name: "Still raga" },
];

export const MIXES: Mix[] = [
  { name: "Soft study", mix: { pad: 0.6 }, chords: "soft", pace: 7 },
  { name: "Rainy library", mix: { rain: 0.45, pad: 0.4 }, chords: "lofi", pace: 8 },
  { name: "Monsoon night", mix: { rain: 0.55, crickets: 0.25, pad: 0.35 }, chords: "night", pace: 10 },
  { name: "Temple morning", mix: { tanpura: 0.55, stream: 0.25 }, chords: "raga", pace: 9 },
  { name: "Campfire", mix: { fire: 0.55, crickets: 0.3, wind: 0.2 }, chords: "soft", pace: 8 },
  { name: "Deep focus", mix: { brown: 0.5 }, chords: "soft", pace: 8 },
];

export const TEST_PRESETS: TestPreset[] = [
  { name: "Prelims GS", minutes: 120, questions: 100, marks: 2, negative: 1 / 3 },
  { name: "Prelims CSAT", minutes: 120, questions: 80, marks: 2.5, negative: 1 / 3 },
  { name: "Mains GS", minutes: 180, questions: 20, marks: 12.5, negative: 0 },
  { name: "Essay", minutes: 180, questions: 2, marks: 125, negative: 0 },
  { name: "Half-length sprint", minutes: 60, questions: 50, marks: 2, negative: 1 / 3 },
  { name: "Answer writing drill", minutes: 45, questions: 5, marks: 10, negative: 0 },
];

type Fx = Pick<Settings, "fxTransition" | "fxTilt" | "fxSpotlight" | "fxBorder" | "fxTrail" | "fxReveal" | "fxConfetti">;
export const MOTION_PRESETS: Record<"none" | "calm" | "showy", Fx> = {
  none: { fxTransition: "fade", fxTilt: false, fxSpotlight: false, fxBorder: false, fxTrail: false, fxReveal: false, fxConfetti: false },
  calm: { fxTransition: "fade", fxTilt: false, fxSpotlight: true, fxBorder: false, fxTrail: false, fxReveal: false, fxConfetti: true },
  showy: { fxTransition: "zoom", fxTilt: true, fxSpotlight: true, fxBorder: true, fxTrail: false, fxReveal: true, fxConfetti: true },
};
