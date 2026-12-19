export type SessionKind = "study" | "break" | "work";

/** One block on the timeline. Every clock in the app is calculated from these. */
export interface Session {
  id: string;
  kind: SessionKind;
  subjectId: string | null;
  start: number; // epoch milliseconds
  end: number | null; // null while still running
  topic?: string;
  rating?: number; // 1–5 focus score
  clientId?: string; // work blocks only
  test?: boolean;
}

export interface Subject {
  id: string;
  name: string;
  archived: boolean;
}

export interface Preset {
  name: string;
  focusMin: number;
  shortMin: number;
  longMin: number;
  longEvery: number;
}

export interface Settings {
  focusMin: number;
  shortMin: number;
  longMin: number;
  longEvery: number;
  autoStartBreaks: boolean;
  autoStartFocus: boolean;
  sound: boolean;
  notifications: boolean;
  dayStartHour: number;
  idleCheckMin: number; // 0 turns the check off
  theme: "system" | "light" | "dark";
  customPresets: Preset[];
  level: "basic" | "advanced";
  look: "minimal" | "modern" | "lofi" | "paper" | "glass" | "shadcn" | "brutal" | "neumorph" | "clay" | "neon" | "pixel" | "wire" | "halo";
  buttons: string; // a button style, or "auto" to follow the look
  accent: string; // "" uses the look's own colour
  uiFont: string;
  clockFont: string;
  clockScale: number; // percent
  face: "digital" | "ring" | "flip" | "analog" | "wick" | "orb" | "gyro" | "hourglass" | "liquid" | "torus" | "cube";
  themeId: string; // "" uses the plain look colours
  motion: "none" | "calm" | "showy" | "custom";
  timerMotion: "calm" | "showy";
  saver: boolean; // freezes 3D and canvas art to spare the battery
  fxTransition: "fade" | "slide" | "zoom" | "flip" | "blur";
  fxTilt: boolean;
  fxSpotlight: boolean;
  fxBorder: boolean;
  fxTrail: boolean;
  fxReveal: boolean;
  fxConfetti: boolean;
  photoLook: Filter;
  photoOverrides: Record<string, { filter?: Filter; use?: "study" | "break" }>;
  photoOrder: string[];
  photoFit: "cover" | "contain";
  slideFx: "fade" | "slide" | "zoom" | "kenburns" | "blur" | "flip";
  mix: Record<string, number>;
  chords: string;
  pace: number; // seconds per chord
  myMixes: Mix[];
  myScenes: Scene[];
  myPhotoLooks: { name: string; filter: Filter }[];
  myTests: TestPreset[];
  bests: Record<string, number>; // arcade high scores
  fxLamp: boolean;
  fxCity: boolean;
  wall: string; // "none", a built-in id, "photo" or "slideshow"
  wallPhoto: string;
  wallEvery: number; // seconds per slide
  wallShuffle: boolean;
  wallDim: number; // percent
  wallBlur: number; // px
  dailyGoalMin: number;
  restDays: number[]; // weekdays (0 = Sunday) that don't break a streak
  askRating: boolean;
  showQuote: boolean;
  showWord: boolean;
  showFact: boolean;
  examName: string;
  examDate: string;
  examHours: number; // total hours you want to put in before the exam
  currency: string;
  roundMin: number; // billable rounding, 0 = exact
  tourDone: boolean;
}

export type Phase = "focus" | "short" | "long";
export type Mode = "pomodoro" | "stopwatch";

export interface Timer {
  mode: Mode;
  phase: Phase;
  status: "idle" | "running" | "paused";
  elapsedMs: number; // time banked before the current run
  runStart: number | null;
  focusDone: number; // finished focus rounds, decides when the long break comes
  subjectId: string | null;
  topic: string;
  sessionId: string | null;
  checkedAt: number; // last time you confirmed you were still there
}

export interface Filter {
  brightness: number; contrast: number; saturate: number; warmth: number; grayscale: number;
  sepia: number; hue: number; blur: number; vignette: number;
}
export interface Mix { name: string; mix: Record<string, number>; chords: string; pace: number }
export interface Scene {
  name: string; look: Settings["look"]; theme: Settings["theme"]; wall: string; face: Settings["face"];
  clockFont: string; uiFont: string; accent: string; mix: Mix | null; themeId?: string;
}
export interface Theme {
  id: string; name: string; category: string; mode: "light" | "dark"; look: Settings["look"];
  colors: { bg: string; card: string; text: string; muted: string; border: string; accent: string; accent2: string };
  wall: string; face: Settings["face"]; uiFont: string; clockFont: string; mix: Mix; glass: boolean;
}
export interface TestPreset { name: string; minutes: number; questions: number; marks: number; negative: number }
