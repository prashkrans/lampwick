import { useLiveQuery } from "dexie-react-hooks";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { db } from "@/lib/db";
import { wallById } from "@/lib/walls";
import { drawExtra, EXTRA_2D } from "./scenes2d";
import { cssFilter } from "@/lib/presets";
import type { Settings } from "@/lib/types";

const Scene3D = dynamic(() => import("./Scene3D"), { ssr: false });
/** Draws one animated scene. Kept at 30 frames a second to spare the battery. */
function Scene({ kind, still }: { kind: string; still: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const c = canvas.getContext("2d")!;
    let w = 0, h = 0, frame = 0, last = 0;
    const dots = Array.from({ length: kind === "rain" ? 220 : kind === "fireflies" ? 45 : 160 }, () => ({
      x: Math.random(), y: Math.random(), r: Math.random(), p: Math.random() * Math.PI * 2,
    }));
    const resize = () => { w = canvas.width = innerWidth; h = canvas.height = innerHeight; draw(last); };
    function draw(time: number) {
      const t = time / 1000;
      if (EXTRA_2D.includes(kind)) return drawExtra(c, kind, w, h, t + 20);
      const sky = c.createLinearGradient(0, 0, 0, h);
      const [top, bottom] = ({ aurora: ["#070b1f", "#132338"], stars: ["#050816", "#1a1f3d"], rain: ["#1b2430", "#37495a"],
        fireflies: ["#08140f", "#183022"], waves: ["#0b1d3a", "#1d5c7a"], snow: ["#1e2a44", "#5a6f8f"] } as Record<string, string[]>)[kind];
      sky.addColorStop(0, top);
      sky.addColorStop(1, bottom);
      c.fillStyle = sky;
      c.fillRect(0, 0, w, h);
      if (kind === "aurora") {
        c.globalCompositeOperation = "lighter";
        [[140, 0.3], [180, 0.45], [265, 0.6]].forEach(([hue, base], i) => {
          const g = c.createLinearGradient(0, h * (base - 0.25), 0, h * (base + 0.3));
          g.addColorStop(0, `hsla(${hue},80%,55%,0)`);
          g.addColorStop(0.5, `hsla(${hue},80%,55%,.28)`);
          g.addColorStop(1, `hsla(${hue},80%,55%,0)`);
          c.fillStyle = g;
          c.beginPath();
          c.moveTo(0, h);
          for (let x = 0; x <= w + 20; x += 20) c.lineTo(x, h * base + Math.sin(x / 210 + t * 0.35 + i * 2) * h * 0.09 - h * 0.2);
          c.lineTo(w, h);
          c.fill();
        });
        c.globalCompositeOperation = "source-over";
      }
      if (kind === "waves") {
        for (let i = 0; i < 4; i++) {
          c.fillStyle = `rgba(120,200,220,${0.1 + i * 0.05})`;
          c.beginPath();
          c.moveTo(0, h);
          for (let x = 0; x <= w + 20; x += 20) c.lineTo(x, h * (0.62 + i * 0.09) + Math.sin(x / (160 + i * 40) + t * (0.6 + i * 0.2)) * 18);
          c.lineTo(w, h);
          c.fill();
        }
        return;
      }
      for (const d of dots) {
        if (kind === "rain") {
          const y = ((d.y + t * (0.5 + d.r * 0.5)) % 1) * h;
          c.strokeStyle = `rgba(180,210,240,${0.15 + d.r * 0.3})`;
          c.beginPath();
          c.moveTo(d.x * w, y);
          c.lineTo(d.x * w - 3, y + 12 + d.r * 14);
          c.stroke();
          continue;
        }
        let x = d.x * w, y = d.y * h, radius = d.r * 1.6 + 0.4, alpha = 0.3 + 0.7 * Math.abs(Math.sin(t * d.r + d.p));
        if (kind === "snow") { y = ((d.y + t * (0.02 + d.r * 0.04)) % 1) * h; x += Math.sin(t * 0.5 + d.p) * 20; radius = d.r * 3 + 1; alpha = 0.7; }
        if (kind === "fireflies") {
          x += Math.sin(t * 0.25 + d.p) * 60; y += Math.cos(t * 0.2 + d.p * 2) * 45; radius = d.r * 2 + 1.5;
          c.shadowBlur = 14; c.shadowColor = "#ffe27a";
        }
        c.fillStyle = kind === "fireflies" ? `rgba(255,226,122,${alpha})` : `rgba(255,255,255,${kind === "aurora" ? alpha * 0.6 : alpha})`;
        c.beginPath();
        c.arc(x, y, radius, 0, Math.PI * 2);
        c.fill();
        c.shadowBlur = 0;
      }
    }
    const loop = (time: number) => {
      if (time - last > 33) { last = time; draw(time); }
      frame = requestAnimationFrame(loop);
    };
    resize();
    addEventListener("resize", resize);
    if (!still) frame = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(frame); removeEventListener("resize", resize); };
  }, [kind, still]);
  return <canvas ref={ref} />;
}

/** Your photos, in your order, limited to the ones meant for what you're doing now. */
export function orderPhotos<T extends { id: string }>(photos: T[], order: string[]): T[] {
  const rank = (id: string) => (order.indexOf(id) + 1 || order.length + 1);
  return [...photos].sort((a, b) => rank(a.id) - rank(b.id));
}

function Photos({ settings, onBreak }: { settings: Settings; onBreak: boolean }) {
  const all = useLiveQuery(() => db.files.where("type").equals("photo").toArray());
  const [index, setIndex] = useState(0);
  const [urls, setUrls] = useState<Record<string, string>>({});
  useEffect(() => {
    const made = Object.fromEntries((all ?? []).map((p) => [p.id, URL.createObjectURL(p.blob)]));
    setUrls(made);
    return () => Object.values(made).forEach(URL.revokeObjectURL);
  }, [all]);
  const ordered = orderPhotos(all ?? [], settings.photoOrder);
  const suited = ordered.filter((p) => (settings.photoOverrides[p.id]?.use ?? (onBreak ? "break" : "study")) === (onBreak ? "break" : "study"));
  const photos = suited.length ? suited : ordered;
  const slideshow = settings.wall === "slideshow";
  const count = photos.length;
  useEffect(() => {
    if (!slideshow || count < 2) return;
    const id = setInterval(() => setIndex((i) =>
      settings.wallShuffle ? (i + 1 + Math.floor(Math.random() * (count - 1))) % count : (i + 1) % count), settings.wallEvery * 1000);
    return () => clearInterval(id);
  }, [slideshow, count, settings.wallEvery, settings.wallShuffle]);
  if (!count) return null;
  const current = slideshow ? photos[index % count] : photos.find((p) => p.id === settings.wallPhoto) ?? photos[0];
  return (
    <div className={`slides ${settings.slideFx}`}>
      {photos.map((p) => {
        const filter = settings.photoOverrides[p.id]?.filter ?? settings.photoLook;
        return (
          <div key={p.id} className={`photo${p.id === current.id ? " on" : ""}`}>
            <div className="image" style={{ backgroundImage: urls[p.id] && `url(${urls[p.id]})`, backgroundSize: settings.photoFit, filter: cssFilter(filter) }} />
            <div className="warm" style={{ opacity: filter.warmth / 140 }} />
            <div className="vignette" style={{ opacity: filter.vignette / 100 }} />
          </div>
        );
      })}
    </div>
  );
}

export default function Wallpaper({ settings, still, onBreak }: { settings: Settings; still: boolean; onBreak: boolean }) {
  const { wall } = settings;
  const chosen = wallById(wall);
  if (wall === "none") return null;
  return (
    <div className="wallpaper" aria-hidden="true" data-glisse-backdrop="">
      <div className="art" style={{ filter: settings.wallBlur ? `blur(${settings.wallBlur}px)` : undefined }}>
        {chosen?.kind === "still" && <div className="still" style={{ background: chosen.css }} />}
        {chosen?.kind === "canvas" && <Scene key={wall} kind={wall} still={still} />}
        {chosen?.kind === "three" && <Scene3D key={wall} kind={wall} still={still} fallback={chosen.css} />}
        {(wall === "photo" || wall === "slideshow") && <Photos settings={settings} onBreak={onBreak} />}
      </div>
      <div className="dim" style={{ opacity: settings.wallDim / 100 }} />
    </div>
  );
}
