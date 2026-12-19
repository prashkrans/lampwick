// Flat animated wallpapers: blossom, lamps, bubbles and code rain.
export const EXTRA_2D = ["sakura", "diyas", "bubbles", "matrix", "lanterns"];

const SKIES: Record<string, [string, string]> = {
  sakura: ["#2b1a3a", "#6b3a5e"], diyas: ["#12081c", "#2c1430"], bubbles: ["#063a5a", "#021a2e"], matrix: ["#000803", "#02160a"], lanterns: ["#0d0a24", "#3a1c36"],
};

export function drawExtra(c: CanvasRenderingContext2D, kind: string, w: number, h: number, t: number) {
  const sky = c.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, SKIES[kind][0]);
  sky.addColorStop(1, SKIES[kind][1]);
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);
  // A fixed pseudo-random number per item, so each keeps its place between frames.
  const r = (i: number, n: number) => { const x = Math.sin(i * 91.7 + n * 47.3) * 43758.5453; return x - Math.floor(x); };

  if (kind === "matrix") {
    c.font = "16px monospace";
    for (let col = 0; col * 18 < w; col++) {
      const head = ((t * (4 + r(col, 1) * 9) + r(col, 2) * 60) % (h / 18 + 20));
      for (let k = 0; k < 16; k++) {
        c.fillStyle = k === 0 ? "rgba(220,255,230,.95)" : `rgba(74,222,128,${0.6 - k * 0.038})`;
        c.fillText(String.fromCharCode(0x30a0 + Math.floor(r(col, Math.floor(head) - k) * 90)), col * 18, (Math.floor(head) - k) * 18);
      }
    }
    return;
  }
  if (kind === "sakura") {
    for (let i = 0; i < 90; i++) {
      const y = ((r(i, 1) + t * (0.02 + r(i, 2) * 0.035)) % 1.1) * h - 20;
      const x = ((r(i, 3) + t * 0.012) % 1) * w + Math.sin(t * 0.8 + i) * 30;
      c.save();
      c.translate(x, y);
      c.rotate(t * (r(i, 4) - 0.5) * 2 + i);
      c.scale(1, 0.5 + 0.5 * Math.abs(Math.sin(t + i)));
      c.fillStyle = `rgba(${249 - r(i, 5) * 20},${168 + r(i, 6) * 40},212,${0.55 + r(i, 7) * 0.4})`;
      const s = 4 + r(i, 8) * 7;
      c.beginPath();
      c.moveTo(0, -s);
      c.bezierCurveTo(s, -s, s, s * 0.6, 0, s);
      c.bezierCurveTo(-s, s * 0.6, -s, -s, 0, -s);
      c.fill();
      c.restore();
    }
    return;
  }
  if (kind === "bubbles") {
    for (let i = 0; i < 55; i++) {
      const y = h + 40 - (((r(i, 1) + t * (0.015 + r(i, 2) * 0.04)) % 1) * (h + 80));
      const x = r(i, 3) * w + Math.sin(t * 0.7 + i) * 14;
      const s = 3 + r(i, 4) ** 2 * 26;
      c.strokeStyle = "rgba(186,230,253,.55)";
      c.fillStyle = "rgba(186,230,253,.07)";
      c.beginPath();
      c.arc(x, y, s, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillStyle = "rgba(255,255,255,.6)";
      c.beginPath();
      c.arc(x - s * 0.35, y - s * 0.35, s * 0.14, 0, Math.PI * 2);
      c.fill();
    }
    return;
  }
  const lanterns = kind === "lanterns";
  if (!lanterns) {
    c.strokeStyle = "rgba(255,180,120,.12)";
    for (let y = h * 0.45; y < h; y += 22) {
      c.beginPath();
      for (let x = 0; x <= w; x += 16) c.lineTo(x, y + Math.sin(x / 70 + t * 0.6 + y) * 3);
      c.stroke();
    }
  }
  for (let i = 0; i < (lanterns ? 34 : 22); i++) {
    const depth = 0.4 + r(i, 1) * 0.9;
    const x = lanterns ? r(i, 2) * w + Math.sin(t * 0.3 + i) * 20 : ((r(i, 2) + t * 0.006 * depth) % 1.1) * w - w * 0.05;
    const y = lanterns ? h + 60 - (((r(i, 3) + t * 0.012 * depth) % 1) * (h + 120)) : h * (0.5 + r(i, 3) * 0.45) + Math.sin(t + i) * 4;
    const s = 9 * depth;
    const flame = 1 + Math.sin(t * 7 + i * 3) * 0.12;
    const glow = c.createRadialGradient(x, y - s, 0, x, y - s, s * 5 * flame);
    glow.addColorStop(0, "rgba(255,170,60,.45)");
    glow.addColorStop(1, "rgba(255,170,60,0)");
    c.fillStyle = glow;
    c.fillRect(x - s * 6, y - s * 7, s * 12, s * 12);
    if (lanterns) {
      c.fillStyle = "rgba(255,150,60,.92)";
      c.beginPath();
      c.roundRect(x - s, y - s * 2.2, s * 2, s * 2.8, [s, s, s * 0.3, s * 0.3]);
      c.fill();
      c.fillStyle = "#ffe9a8";
      c.fillRect(x - s * 0.5, y, s, s * 0.4);
    } else {
      c.fillStyle = "#b4562b";
      c.beginPath();
      c.ellipse(x, y, s * 1.7, s * 0.9, 0, 0, Math.PI);
      c.fill();
      c.fillStyle = "#ffd36b";
      c.beginPath();
      c.moveTo(x, y - s * 2.4 * flame);
      c.quadraticCurveTo(x + s * 0.8, y - s * 0.6, x, y - s * 0.2);
      c.quadraticCurveTo(x - s * 0.8, y - s * 0.6, x, y - s * 2.4 * flame);
      c.fill();
    }
  }
}
