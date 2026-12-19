import { motion } from "motion/react";
import { useState } from "react";
import { saveSettings } from "@/lib/db";
import { SOUNDS, stopSound } from "@/lib/audio";
import { THEMES, themeById } from "@/lib/themes";
import { wallById } from "@/lib/walls";
import type { Theme } from "@/lib/types";
import { applyMix } from "./Sounds";
import { Toggle } from "./ui";
import Btn from "./Btn";

export function applyTheme(theme: Theme, withSound = true) {
  void saveSettings({ themeId: theme.id, look: theme.look, theme: theme.mode, wall: theme.wall, face: theme.face,
    uiFont: theme.uiFont, clockFont: theme.clockFont, accent: "" });
  if (withSound) applyMix(theme.mix);
}

const soundNames = (t: Theme) => Object.keys(t.mix.mix).map((id) => SOUNDS.find((s) => s.id === id)?.name ?? id).join(" + ");

/** A miniature of the app wearing the theme. */
function Mini({ theme }: { theme: Theme }) {
  const c = theme.colors;
  return (
    <div className="theme-mini" style={{ background: theme.wall === "none" ? c.bg : wallById(theme.wall)?.css.replace("var(--bg)", c.bg) }}>
      <div style={{ background: `color-mix(in srgb, ${c.card} ${theme.glass ? 55 : 90}%, transparent)`, color: c.text, borderColor: c.border, fontFamily: theme.clockFont }}>
        <b>25:00</b>
        <span><i style={{ background: c.accent }} /><i style={{ background: c.accent2 }} /><i style={{ background: c.muted }} /></span>
      </div>
    </div>
  );
}

export default function ThemeGallery({ current }: { current: string }) {
  const [at, setAt] = useState(() => Math.max(0, THEMES.findIndex((t) => t.id === current)));
  const [sound, setSound] = useState(true);
  const categories = [...new Set(THEMES.map((t) => t.category))];
  const pick = (t: Theme) => {
    setAt(THEMES.indexOf(t));
    if (!sound) stopSound();
    applyTheme(t, sound);
  };
  const front = THEMES[at];

  return (
    <>
      <section className="card center-text">
        <div className="row between wide-row">
          <h2>{THEMES.length} themes</h2>
          <Toggle label="Play each theme's sound" checked={sound} onChange={setSound} />
        </div>
        <div className="flow" onKeyDown={(e) => {
          if (e.key === "ArrowLeft") setAt(Math.max(0, at - 1));
          if (e.key === "ArrowRight") setAt(Math.min(THEMES.length - 1, at + 1));
        }}>
          {THEMES.map((t, i) => {
            const off = i - at;
            if (Math.abs(off) > 3) return null;
            return (
              <motion.button key={t.id} className="flow-card" aria-label={off ? `Show ${t.name}` : `Use ${t.name}`} tabIndex={off ? -1 : 0}
                initial={false} style={{ zIndex: 10 - Math.abs(off) }}
                animate={{ x: off === 0 ? 0 : Math.sign(off) * (110 + Math.abs(off) * 75), z: -Math.abs(off) * 140, rotateY: off === 0 ? 0 : off > 0 ? -48 : 48, opacity: 1 - Math.abs(off) * 0.22 }}
                transition={{ type: "spring", stiffness: 220, damping: 26 }}
                onClick={() => (off ? setAt(i) : pick(t))}>
                <Mini theme={t} />
              </motion.button>
            );
          })}
        </div>
        <div className="row center">
          <Btn aria-label="Previous theme" onClick={() => setAt(Math.max(0, at - 1))}>←</Btn>
          <div className="flow-name"><strong>{front.name}</strong><span className="muted small">{front.category} · {soundNames(front)}</span></div>
          <Btn aria-label="Next theme" onClick={() => setAt(Math.min(THEMES.length - 1, at + 1))}>→</Btn>
        </div>
        <Btn className="primary" onClick={() => pick(front)}>{current === front.id ? "Using this theme" : "Use this theme"}</Btn>
      </section>
      {categories.map((category) => (
        <section key={category} className="card">
          <h2>{category}</h2>
          <div className="theme-grid">
            {THEMES.filter((t) => t.category === category).map((t) => (
              <button key={t.id} className="theme-tile" aria-pressed={current === t.id} onClick={() => pick(t)}>
                <Mini theme={t} />
                <span>{t.name}</span>
                <small>{soundNames(t)}</small>
              </button>
            ))}
          </div>
        </section>
      ))}
      {themeById(current) && (
        <div className="row"><Btn onClick={() => saveSettings({ themeId: "" })}>Drop the theme colours</Btn></div>
      )}
    </>
  );
}
