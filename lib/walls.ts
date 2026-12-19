export interface Wall {
  id: string;
  name: string;
  category: string;
  kind: "three" | "canvas" | "still" | "none";
  css: string; // the picture itself for still ones, otherwise the small preview
}

const make = (kind: Wall["kind"], category: string, rows: [string, string, string][]) =>
  rows.map(([id, name, css]): Wall => ({ id, name, category, kind, css }));
const glow = (a: string, b: string, base: string) => `radial-gradient(at 25% 25%,${a},transparent 60%),radial-gradient(at 75% 70%,${b},transparent 60%),${base}`;
const sky = (...stops: string[]) => `linear-gradient(180deg,${stops.join(",")})`;
const dots = (color: string, base: string, size = 23) => `radial-gradient(${color} 1.5px,transparent 2.5px) 0 0/${size}px ${size - 4}px,${base}`;

export const WALLS: Wall[] = [
  ...make("none", "Calm", [["none", "None", "var(--bg)"]]),
  ...make("three", "Space", [["nebula", "Nebula", glow("#7c3aed", "#0ea5e9", "#0b0820")], ["galaxy", "Galaxy", "radial-gradient(circle,#fff 0,#a5b4fc 8%,#312e81 35%,#030014 75%)"],
    ["warp", "Warp speed", "repeating-conic-gradient(#0b1030 0 8deg,#3b4a8c 8deg 9deg)"], ["globe", "Blue planet", "radial-gradient(circle,#60a5fa 0 30%,#1e3a8a 45%,#030b17 60%)"]]),
  ...make("canvas", "Space", [["stars", "Starry night", dots("#fff", "#0b1030")]]),
  ...make("three", "Nature", [["borealis", "Northern lights", sky("#06121f", "#2dd4a0 45%", "#1e1b4b")], ["mountains", "Mountains", sky("#f7b2a8", "#7f86b5 50%", "#1d2740")],
    ["dunes", "Desert dunes", sky("#ffd9a0", "#e88a4a 55%", "#8a3b1c")], ["clouds", "Monsoon clouds", glow("#8aa4b5", "#4c6b7f", "#1d2e3a")]]),
  ...make("canvas", "Nature", [["aurora", "Aurora", sky("#070b1f", "#1f9d7a 50%", "#3b3f8f")], ["fireflies", "Fireflies", dots("#ffe27a", "#0f241a", 31)],
    ["snow", "Snowfall", dots("#fff", "#56698a", 27)], ["sakura", "Cherry blossom", dots("#f9a8d4", "#4a2746")]]),
  ...make("three", "Water", [["sunset-sea", "Sunset sea", sky("#ff9a6c", "#c2517a 49%", "#123a5c 51%", "#071c33")], ["deep-sea", "Deep sea", sky("#1597a5", "#0a4a68", "#03182b")],
    ["ripples", "Rain ripples", "repeating-radial-gradient(circle,#1d5c7a 0 6px,#0b2b45 6px 14px)"]]),
  ...make("canvas", "Water", [["rain", "Rain", "repeating-linear-gradient(105deg,transparent 0 9px,rgba(190,220,255,.45) 9px 10px),#2b3a4c"],
    ["waves", "Waves", "repeating-radial-gradient(circle at 50% 160%,#1d5c7a 0 10px,#0b1d3a 10px 20px)"], ["bubbles", "Bubbles", dots("#bae6fd", "#0c4a6e", 29)]]),
  ...make("three", "Abstract", [["silk", "Silk", "linear-gradient(130deg,#f9a8d4,#a78bfa 40%,#60a5fa 70%,#f0abfc)"], ["lava", "Lava lamp", glow("#f97316", "#db2777", "#3b0764")],
    ["plasma", "Plasma", "linear-gradient(130deg,#06b6d4,#8b5cf6,#ec4899,#f59e0b)"], ["crystals", "Crystals", "linear-gradient(145deg,#0f766e,#1e1b4b 55%,#7e22ce)"],
    ["topo", "Contour lines", "repeating-radial-gradient(circle at 30% 40%,#e8eef2 0 7px,#9fb4c2 7px 8px)"], ["bokeh", "Bokeh", glow("#f6c177", "#f6a6bc", "#241a2e")],
    ["ink", "Ink wash", glow("#9ca3af", "#d1d5db", "#f4f4f2")], ["hexagons", "Honeycomb", "repeating-conic-gradient(from 30deg,#1f2937 0 60deg,#374151 60deg 120deg)"]]),
  ...make("three", "Retro and tech", [["synthwave", "Synthwave", sky("#1b0b3b", "#ff5c8a 55%", "#1b0b3b 56%", "#3b1069")], ["tunnel", "Neon tunnel", "repeating-radial-gradient(circle,#0b0220 0 9px,#d946ef 9px 11px)"],
    ["wavefield", "Wave field", dots("#67e8f9", "#0a1028", 15)], ["helix", "Double helix", glow("#34d399", "#60a5fa", "#06121a")]]),
  ...make("canvas", "Retro and tech", [["matrix", "Code rain", "repeating-linear-gradient(90deg,#021006 0 7px,#14532d 7px 9px)"]]),
  ...make("three", "India", [["mandala", "Mandala", "repeating-conic-gradient(#b04a00 0 10deg,#ffb340 10deg 20deg,#7a1f5c 20deg 30deg)"]]),
  ...make("canvas", "India", [["diyas", "Floating diyas", dots("#ffb340", "#1d0e24", 33)], ["lanterns", "Sky lanterns", glow("#ff8a3d", "#ffb340", "#160c22")]]),
  ...make("still", "India", [["saffron", "Saffron", sky("#ffcf8b", "#f08a3c", "#a8431a")]]),
  ...make("still", "Calm", [
    ["dawn", "Dawn", "linear-gradient(160deg,#fbc2a4 0%,#e28fa6 45%,#6f6bb0 100%)"], ["dusk", "Dusk", sky("#141a3a", "#4b2e6b 55%", "#c9605f")],
    ["forest", "Forest", glow("#3f7d5c", "#1f5d57", "#0f2a22")], ["ocean", "Ocean", "linear-gradient(170deg,#7fd0d8 0%,#2a7ca8 45%,#10345a 100%)"],
    ["mesh", "Mesh", "radial-gradient(at 10% 15%,#ffb4a2,transparent 45%),radial-gradient(at 90% 10%,#a2c4ff,transparent 45%),radial-gradient(at 70% 90%,#c3f0c8,transparent 50%),radial-gradient(at 15% 85%,#e3c1ff,transparent 45%),#f4efe9"],
    ["grid", "Grid paper", "linear-gradient(rgba(128,128,128,.4) 1px,transparent 1px) 0 0/32px 32px,linear-gradient(90deg,rgba(128,128,128,.4) 1px,transparent 1px) 0 0/32px 32px,var(--bg)"],
    ["dots", "Dot paper", "radial-gradient(rgba(128,128,128,.7) 1.5px,transparent 2px) 0 0/22px 22px,var(--bg)"], ["slate", "Slate", "linear-gradient(135deg,#2b3038,#14161a)"],
    ["sage", "Sage", "linear-gradient(160deg,#e9f0e0,#b9ccae)"], ["peach", "Peach", "linear-gradient(160deg,#ffe3d0,#f7b7a3)"], ["midnight", "Midnight", "linear-gradient(180deg,#020617,#172554)"],
  ]),
];

/** These have real depth; the other "three" ones are flat pictures drawn by the graphics chip. */
export const DEPTH = ["galaxy", "warp", "globe", "crystals", "wavefield", "helix"];

export const wallById = (id: string) => WALLS.find((w) => w.id === id);
