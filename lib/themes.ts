import type { Mix, Theme } from "./types";

const mix = (mix: Record<string, number>, chords = "soft", pace = 8): Mix => ({ name: "", mix, chords, pace });
const F = { inter: "Inter Variable", outfit: "Outfit Variable", grotesk: "Space Grotesk Variable", nunito: "Nunito Variable", lora: "Lora Variable",
  fraunces: "Fraunces Variable", playfair: "Playfair Display Variable", mono: "JetBrains Mono Variable", orbitron: "Orbitron Variable", caveat: "Caveat Variable" };

// colours: background, card, text, muted text, border, accent, second accent
type Row = [string, string, Theme["mode"], Theme["look"], string, string, Theme["face"], string, string, Mix];
const t = (category: string, [id, name, mode, look, colors, wall, face, uiFont, clockFont, sound]: Row): Theme => {
  const [bg, card, text, muted, border, accent, accent2] = colors.split(" ").map((c) => `#${c}`);
  return { id, name, category, mode, look, colors: { bg, card, text, muted, border, accent, accent2 }, wall, face, uiFont, clockFont, mix: sound, glass: category === "Liquid Glass" };
};
const group = (category: string, rows: Row[]) => rows.map((r) => t(category, r));

export const THEMES: Theme[] = [
  // These four use Glisse's Liquid Glass components.
  ...group("Liquid Glass", [
    ["glass-clear", "Clear Glass", "light", "modern", "eef3fb ffffff 111827 45506a d5deee 1d4ed8 7c3aed", "mesh", "digital", F.inter, F.outfit, mix({ stream: 0.3, pad: 0.45 }, "bright")],
    ["glass-midnight", "Midnight Glass", "dark", "modern", "0a0d1c 151a30 eef1ff b4bbd8 2c3452 93b4ff d8a5ff", "nebula", "orb", F.inter, F.grotesk, mix({ pad: 0.5, hum: 0.25 }, "night", 10)],
    ["glass-lagoon", "Lagoon Glass", "dark", "modern", "05202a 0d303c e8fbff a8ccd4 1f4a58 5eead4 7dd3fc", "deep-sea", "torus", F.outfit, F.outfit, mix({ waves: 0.4, pad: 0.35 }, "dreamy")],
    ["glass-blossom", "Blossom Glass", "light", "modern", "fdf0f5 fffafd 3b1d2e 76506a f2d3e2 b4236a 7c3aed", "sakura", "liquid", F.nunito, F.nunito, mix({ birds: 0.3, pad: 0.45 }, "bright", 7)],
  ]),
  ...group("Calm", [
    ["paper-dawn", "Paper Dawn", "light", "paper", "f4ecdc fdf8ec 2e2718 66593e ddcfae 8a4b12 2f5d50", "dawn", "hourglass", F.lora, F.playfair, mix({ tanpura: 0.45, birds: 0.25 }, "raga", 9)],
    ["sage-morning", "Sage Morning", "light", "minimal", "eef2ea fbfdf9 1f2a1e 55634f d5ddcd 3f6b3a 8a6d3b", "sage", "digital", F.inter, F.fraunces, mix({ birds: 0.35, stream: 0.25 })],
    ["ink-study", "Ink Study", "light", "minimal", "f5f5f4 ffffff 18181b 56565e e2e2e0 27272a 6b7280", "ink", "analog", F.inter, F.mono, mix({ brown: 0.4 })],
    ["quiet-night", "Quiet Night", "dark", "minimal", "0c0c0e 161619 ededf0 a2a2ab 2a2a30 e4e4e7 a1a1aa", "none", "ring", F.inter, F.inter, mix({ pink: 0.3 })],
  ]),
  ...group("Nature", [
    ["forest-rain", "Forest Rain", "dark", "modern", "0b1812 142a1f e6f4ea a3bfae 244434 86efac fcd34d", "rain", "wick", F.lora, F.fraunces, mix({ rain: 0.5, pad: 0.3 }, "lofi")],
    ["northern-sky", "Northern Sky", "dark", "modern", "071422 0f2336 e8f4ff a4bdd4 1e3b56 6ee7b7 a5b4fc", "borealis", "ring", F.outfit, F.outfit, mix({ wind: 0.3, pad: 0.45 }, "dreamy", 10)],
    ["desert-hour", "Desert Hour", "light", "lofi", "fbefdc fff9ee 40270f 74553a efd8b4 a2470e 9d174d", "dunes", "hourglass", F.nunito, F.playfair, mix({ wind: 0.35, tanpura: 0.3 }, "raga")],
    ["mountain-mist", "Mountain Mist", "dark", "modern", "141b26 202a3a edf2f8 aab6c8 364459 93c5fd f9a8d4", "mountains", "analog", F.inter, F.grotesk, mix({ wind: 0.4, birds: 0.2 })],
  ]),
  ...group("Cosmic", [
    ["galaxy-drift", "Galaxy Drift", "dark", "modern", "05040f 12102a ecebff aaa6d0 2a2650 7dd3fc f0abfc", "galaxy", "gyro", F.outfit, F.orbitron, mix({ hum: 0.4, pad: 0.4 }, "night", 11)],
    ["warp-speed", "Warp Speed", "dark", "modern", "02030a 0d1020 eef2ff a0a9c8 222944 a5b4fc 22d3ee", "warp", "cube", F.grotesk, F.orbitron, mix({ hum: 0.45, brown: 0.2 })],
    ["blue-planet", "Blue Planet", "dark", "modern", "030b17 0c1a2e e9f3ff a0b6d2 1c3350 60a5fa 34d399", "globe", "torus", F.inter, F.grotesk, mix({ hum: 0.3, pad: 0.45 }, "dreamy", 10)],
  ]),
  ...group("Retro", [
    ["synthwave", "Synthwave", "dark", "modern", "12062a 1f0d3f fdeaff c3a6dc 3d1f6b ff6ad5 67e8f9", "synthwave", "digital", F.grotesk, F.orbitron, mix({ pad: 0.55 }, "lofi", 6)],
    ["terminal", "Green Terminal", "dark", "minimal", "020a04 07150a c9fbd5 7fbf90 154022 4ade80 a3e635", "matrix", "flip", F.mono, F.mono, mix({ brown: 0.35, hum: 0.2 })],
    ["lofi-cafe", "Lo-fi Café", "dark", "lofi", "1f1726 2e2239 f8e9df c4abb9 493756 f6a6bc f6c177", "bokeh", "flip", F.nunito, F.caveat, mix({ rain: 0.25, fire: 0.3, pad: 0.45 }, "lofi", 7)],
  ]),
  ...group("India", [
    ["diya-night", "Diya Night", "dark", "lofi", "190c1e 2a1630 fff0d9 cfae99 4a2a48 ffb340 ff6f91", "diyas", "wick", F.lora, F.fraunces, mix({ tanpura: 0.5, crickets: 0.2 }, "raga", 10)],
    ["mandala-saffron", "Saffron Mandala", "light", "paper", "fff1dc fffaf0 3a1f07 744f2c f0d3a8 b04a00 7a1f5c", "mandala", "ring", F.lora, F.playfair, mix({ tanpura: 0.45, bells: 0.25 }, "raga", 9)],
    ["monsoon", "Monsoon", "dark", "modern", "0e1a22 182b36 e7f3f8 a3bcc8 2b4553 5ec8e0 9be15d", "clouds", "liquid", F.outfit, F.outfit, mix({ rain: 0.55, crickets: 0.25, pad: 0.25 }, "night", 10)],
    ["temple-bells", "Temple Bells", "dark", "paper", "1c120c 2c1d13 fbead3 c7ab8a 4d3522 f2b35d e5684a", "lanterns", "analog", F.lora, F.playfair, mix({ bells: 0.45, tanpura: 0.35 }, "raga", 10)],
  ]),
  ...group("Focus", [
    ["deep-work", "Deep Work", "dark", "minimal", "000000 0e0e0e f2f2f2 9a9a9a 262626 f59e0b f59e0b", "none", "digital", F.inter, F.mono, mix({ brown: 0.5 })],
    ["contours", "Contours", "light", "minimal", "f4f6f8 ffffff 16202c 4f5d6e dbe2ea 0f766e 1d4ed8", "topo", "torus", F.inter, F.grotesk, mix({ pink: 0.35 })],
  ]),
];

export const themeById = (id: string) => THEMES.find((x) => x.id === id);
