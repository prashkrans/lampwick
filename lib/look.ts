export const LOOKS = [
  { id: "modern", name: "Modern", buttons: "solid" },
  { id: "minimal", name: "Minimal", buttons: "solid" },
  { id: "lofi", name: "Cosy lo-fi", buttons: "soft" },
  { id: "paper", name: "Paper", buttons: "solid" },
  { id: "glass", name: "Frosted glass", buttons: "glass" },
  { id: "shadcn", name: "Shadcn style", buttons: "solid" },
  { id: "brutal", name: "Neo-brutalist", buttons: "brutal" },
  { id: "neumorph", name: "Soft relief", buttons: "neumorph" },
  { id: "clay", name: "Clay", buttons: "clay" },
  { id: "neon", name: "Neon", buttons: "neon" },
  { id: "pixel", name: "Pixel", buttons: "push" },
  { id: "wire", name: "Wireframe", buttons: "outline" },
  { id: "halo", name: "Halo", buttons: "shimmer" },
] as const;

export const BUTTON_STYLES = [
  { id: "solid", name: "Solid" }, { id: "soft", name: "Soft" }, { id: "glass", name: "Glass (Glisse)" },
  { id: "push", name: "3D push" }, { id: "neumorph", name: "Soft relief" }, { id: "brutal", name: "Brutalist" }, { id: "neon", name: "Neon" },
  { id: "outline", name: "Outline" }, { id: "gradient", name: "Gradient shine" }, { id: "shimmer", name: "Shimmer border" }, { id: "clay", name: "Clay" },
] as const;

/** "auto" follows whichever look is in use. */
export const buttonStyle = (chosen: string, look: string): string =>
  chosen === "auto" ? LOOKS.find((l) => l.id === look)?.buttons ?? "solid" : chosen;

// All open source (SIL Open Font License) and served from this computer.
export const FONTS = ["Inter Variable", "Outfit Variable", "Space Grotesk Variable", "Nunito Variable", "Lora Variable",
  "Fraunces Variable", "Playfair Display Variable", "JetBrains Mono Variable", "Orbitron Variable", "Caveat Variable"];

export const FACES = [
  { id: "ring", name: "Ring" }, { id: "digital", name: "Digital" }, { id: "flip", name: "Flip" },
  { id: "analog", name: "Analog" }, { id: "wick", name: "Wick" }, { id: "orb", name: "Liquid orb 3D" },
  { id: "gyro", name: "Gyroscope 3D" }, { id: "torus", name: "Ring 3D" }, { id: "cube", name: "Cube 3D" }, { id: "hourglass", name: "Hourglass" }, { id: "liquid", name: "Liquid fill" },
] as const;

/** Black or white, whichever reads better on the given #rrggbb colour. */
export function textOn(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.18 ? "#111111" : "#ffffff";
}

export type Palette = { bg: string; card: string; text: string; muted: string; border: string; accent: string; accent2: string };
const palette = (colors: string): Palette => {
  const [bg, card, text, muted, border, accent, accent2] = colors.split(" ").map((c) => `#${c}`);
  return { bg, card, text, muted, border, accent, accent2 };
};

/** Colours for the newer looks. The first four keep theirs in globals.css. */
export const LOOK_COLORS: Record<string, { light: Palette; dark: Palette }> = {
  glass: { light: palette("e9eefb ffffff 141a2e 47506b d3dbef 3451d1 a23fc4"), dark: palette("0b1020 1a2038 eef1ff b3bad6 343c5e 9db4ff e2a8ff") },
  shadcn: { light: palette("fafafa ffffff 09090b 56565f e4e4e7 18181b 52525b"), dark: palette("09090b 111113 fafafa a1a1aa 27272a fafafa a1a1aa") },
  brutal: { light: palette("fff4cc ffffff 111111 3f3f3f 111111 c2185b 1565c0"), dark: palette("171717 242424 fafafa c4c4c4 f5f5f5 ffd60a 4cc9f0") },
  neumorph: { light: palette("e4e8f0 e4e8f0 252b3a 4c5468 d3d9e5 4338ca 0f766e"), dark: palette("23262e 23262e eceef4 aab0c0 30343f a5b4fc 5eead4") },
  clay: { light: palette("fde8e4 fff3ee 3d2430 6d4c5a f5cfc8 b0305c 6d4bc4"), dark: palette("2a1f33 372a42 fbeaf2 c9aebd 4d3b5c ff9ebb b9a5ff") },
  neon: { light: palette("f6f4ff ffffff 17102e 4e4668 d8d0f5 7b19c9 0369a1"), dark: palette("07060f 0f0d1d f4f0ff b3aad1 2b2550 22e4ff ff4fd8") },
  pixel: { light: palette("e8f0d8 f7fbe9 1d2b14 465936 9db47f 2f6b1f 8a4b0f"), dark: palette("101820 18242f e6f6ff 9fbdd0 33536b 7cf59a ffcc4d") },
  wire: { light: palette("ffffff ffffff 101828 4a5468 98a2b3 1d4ed8 0f766e"), dark: palette("0b0f14 0e131a e6edf5 9fadbf 4a5a70 7dd3fc 86efac") },
  halo: { light: palette("fbf7ff ffffff 201338 574a70 e6dcf5 6d28d9 c0267e"), dark: palette("0d0a17 171228 f2ecff b9add6 2f2650 c4a1ff ff8fc7") },
};
