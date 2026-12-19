import { type FormEvent, useEffect, useState } from "react";
import { newId, saveSettings, saveSubjects, type State } from "@/lib/db";
import { BUILT_IN_PRESETS } from "@/lib/defaults";
import { BUTTON_STYLES, buttonStyle, FACES, FONTS, LOOKS } from "@/lib/look";
import { MOTION_PRESETS } from "@/lib/presets";
import { themeById } from "@/lib/themes";
import { DEPTH, wallById, WALLS } from "@/lib/walls";
import ThemeGallery from "./ThemeGallery";
import type { Action } from "@/lib/timer";
import type { Preset, Scene, Settings, Subject } from "@/lib/types";
import Backups from "./Backups";
import ClockFace from "./ClockFace";
import PhotoStudio from "./PhotoStudio";
import { applyMix } from "./Sounds";
import { NumberField, Range, Toggle } from "./ui";
import { Button } from "glisse";
import Btn from "./Btn";

const TABS = ["Themes", "Look", "Clock", "Wallpaper", "Motion", "Timer", "Goals", "Data"] as const;
const ACCENTS = ["#6246ea", "#2563eb", "#0e7490", "#047857", "#b45309", "#c2410c", "#be123c", "#a21caf"];
const wallStyle = (w: string) => (w === "none" ? undefined : wallById(w)?.css);

/** Live miniature clocks, all driven by one demo time. */
function FacePicker({ settings }: { settings: Settings }) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);
  const ms = (25 * 60 - (tick % 600)) * 1000;
  return (
    <div className="previews">
      {FACES.map((f) => (
        <div key={f.id} className={`card preview${settings.face === f.id ? " chosen" : ""}`}>
          <div className="mini" aria-hidden="true">
            <ClockFace face={f.id} ms={ms} progress={0.15 + ((tick % 30) / 30) * 0.7} running={!settings.saver} label="Focus" still={settings.saver} />
          </div>
          <Btn aria-pressed={settings.face === f.id} onClick={() => saveSettings({ face: f.id })}>{f.name}</Btn>
        </div>
      ))}
    </div>
  );
}

export default function SettingsPanel({ state, act, startTour }: { state: State; act: (a: Action) => Promise<void>; startTour: () => void }) {
  const { settings, subjects, timer } = state;
  const [tab, setTab] = useState<(typeof TABS)[number]>("Themes");
  const [category, setCategory] = useState("All");
  const [presetName, setPresetName] = useState("");
  const [sceneName, setSceneName] = useState("");
  const [subjectName, setSubjectName] = useState("");
  const [message, setMessage] = useState("");

  const set = (patch: Partial<Settings>) => saveSettings(patch);
  const applyPreset = ({ name: _, ...values }: Preset) => set(values);

  function applyScene({ name: _, mix, themeId = "", ...look }: Scene) {
    void set({ ...look, themeId });
    if (mix) applyMix(mix);
  }

  function saveScene(e: FormEvent) {
    e.preventDefault();
    const name = sceneName.trim();
    if (!name) return;
    const { themeId, look, theme, wall, face, clockFont, uiFont, accent, mix, chords, pace } = settings;
    void set({ myScenes: [...settings.myScenes.filter((s) => s.name !== name),
      { name, themeId, look, theme, wall, face, clockFont, uiFont, accent, mix: Object.keys(mix).length ? { name, mix, chords, pace } : null }] });
    setSceneName("");
  }

  function savePreset(e: FormEvent) {
    e.preventDefault();
    const name = presetName.trim();
    if (!name) return;
    const { focusMin, shortMin, longMin, longEvery } = settings;
    void set({ customPresets: [...settings.customPresets.filter((p) => p.name !== name), { name, focusMin, shortMin, longMin, longEvery }] });
    setPresetName("");
  }

  function addSubject(e: FormEvent) {
    e.preventDefault();
    const name = subjectName.trim();
    if (!name) return;
    void saveSubjects([...subjects, { id: newId(), name, archived: false }]);
    setSubjectName("");
  }

  function updateSubject(id: string, patch: Partial<Subject>) {
    const next = subjects.map((s) => (s.id === id ? { ...s, ...patch } : s));
    void saveSubjects(next);
    if (patch.archived && timer.subjectId === id) {
      const other = next.find((s) => !s.archived);
      void act({ type: "subject", subjectId: other?.id ?? "" });
    }
  }

  async function toggleNotifications(on: boolean) {
    if (on) {
      const permission = typeof Notification === "undefined" ? "denied" : await Notification.requestPermission();
      if (permission !== "granted") return setMessage("The browser blocked notifications. Allow them in its site settings.");
    }
    setMessage("");
    await set({ notifications: on });
  }

  const toggle = (label: string, key: keyof Settings) =>
    <Toggle label={label} checked={settings[key] as boolean} onChange={(on) => set({ [key]: on } as Partial<Settings>)} />;
  const select = <K extends keyof Settings>(label: string, key: K, options: [string, string][], patch?: Partial<Settings>) => (
    <label>{label}
      <select value={String(settings[key])} onChange={(e) => set({ ...patch, [key]: e.target.value } as Partial<Settings>)}>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </label>
  );
  const fontPicker = (label: string, key: "uiFont" | "clockFont") => (
    <label>{label}
      <select value={settings[key]} style={{ fontFamily: settings[key] }} onChange={(e) => set({ [key]: e.target.value })}>
        {FONTS.map((f) => <option key={f} value={f}>{f.replace(" Variable", "")}</option>)}
      </select>
    </label>
  );
  const slider = (label: string, key: "clockScale" | "wallDim" | "wallBlur", min: number, max: number) =>
    <Range label={label} min={min} max={max} value={settings[key]} onChange={(v) => set({ [key]: v })} />;

  return (
    <>
      <div className="card toolbar">
        <div className="segmented" role="tablist">
          {TABS.map((t) => <Btn key={t} role="tab" aria-selected={tab === t} aria-pressed={tab === t} onClick={() => setTab(t)}>{t}</Btn>)}
        </div>
      </div>
      {message && <p className="notice" role="status">{message}</p>}

      {tab === "Themes" && (
        <>
          <ThemeGallery current={settings.themeId} />
          <section className="card">
            <h2>Your own themes</h2>
            <p className="muted">Save the colours, wallpaper, clock, fonts and sound you have right now.</p>
            {settings.myScenes.length > 0 && (
              <div className="scenes">
                {settings.myScenes.map((s) => (
                  <div key={s.name} className="preset">
                    <button className="scene" onClick={() => applyScene(s)} style={{ background: themeById(s.themeId ?? "")?.colors.bg ?? wallStyle(s.wall) ?? "linear-gradient(160deg,#1f2a44,#3b4f7a)" }}><span>{s.name}</span></button>
                    <button className="link" aria-label={`Remove theme ${s.name}`} onClick={() => set({ myScenes: settings.myScenes.filter((x) => x.name !== s.name) })}>×</button>
                  </div>
                ))}
              </div>
            )}
            <form onSubmit={saveScene} className="row">
              <input aria-label="Theme name" placeholder="Name what you have now" value={sceneName} maxLength={30} onChange={(e) => setSceneName(e.target.value)} />
              <Btn type="submit">Save theme</Btn>
            </form>
          </section>
        </>
      )}

      {tab === "Look" && (
        <section className="card">
          <h2>Look</h2>
          <p className="muted small">A look changes the shape of panels, buttons and controls, and brings its own colours.</p>
          <div className="looks">
            {LOOKS.map((l) => (
              <button key={l.id} className="plain look-tile" aria-pressed={!settings.themeId && settings.look === l.id} onClick={() => set({ look: l.id, themeId: "", accent: "" })}>
                <span className={`look-demo look-${l.id}`} aria-hidden="true"><i /><b /></span>
                {l.name}
              </button>
            ))}
          </div>
          <h3>Button style</h3>
          <p className="muted small">Works with any look or theme.</p>
          <div className="button-styles">
            <Btn aria-pressed={settings.buttons === "auto"} onClick={() => set({ buttons: "auto" })}>
              Match the look ({BUTTON_STYLES.find((b) => b.id === buttonStyle("auto", settings.look))?.name})
            </Btn>
            {BUTTON_STYLES.map((b) => (
              b.id === "glass"
                ? <Button key={b.id} className="demo-btn" variant={settings.buttons === b.id ? "filled" : "glass"} aria-pressed={settings.buttons === b.id} onClick={() => set({ buttons: b.id })}>{b.name}</Button>
                : <button key={b.id} className={`demo-btn bs-${b.id}`} aria-pressed={settings.buttons === b.id} onClick={() => set({ buttons: b.id })}>{b.name}</button>
            ))}
          </div>
          <div className="grid">
            {select("Light or dark", "theme", [["system", "Match laptop"], ["light", "Light"], ["dark", "Dark"]], { themeId: "" })}
            {fontPicker("Text font", "uiFont")}
            {fontPicker("Clock font", "clockFont")}
          </div>
          <h3>Accent colour</h3>
          <div className="row">
            <Btn aria-pressed={!settings.accent} onClick={() => set({ accent: "" })}>The look's own</Btn>
            {ACCENTS.map((c) => <button key={c} className="dot" aria-label={`Accent ${c}`} aria-pressed={settings.accent === c} style={{ background: c }} onClick={() => set({ accent: c })} />)}
            <input type="color" aria-label="Custom accent" value={settings.accent || "#7c5cff"} onChange={(e) => set({ accent: e.target.value })} />
          </div>
        </section>
      )}

      {tab === "Clock" && (
        <section className="card">
          <h2>Clock face</h2>
          <FacePicker settings={settings} />
          {slider("Clock size", "clockScale", 60, 150)}
        </section>
      )}

      {tab === "Wallpaper" && (
        <>
          <div className="card toolbar">
            <div className="segmented" role="group" aria-label="Wallpaper category">
              {["All", ...new Set(WALLS.map((w) => w.category))].map((c) => <Btn key={c} aria-pressed={category === c} onClick={() => setCategory(c)}>{c}</Btn>)}
            </div>
            <span className="muted small">{WALLS.length - 1} built in · ✦ moves · 3D is marked</span>
          </div>
          {[...new Set(WALLS.map((w) => w.category))].filter((c) => category === "All" || category === c).map((c) => (
            <section key={c} className="card">
              <h2>{c}</h2>
              <div className="swatches">
                {WALLS.filter((w) => w.category === c).map((w) => (
                  <button key={w.id} aria-pressed={settings.wall === w.id} style={{ background: wallStyle(w.id) }} onClick={() => set({ wall: w.id })}>
                    <span>{w.name}{DEPTH.includes(w.id) ? " · 3D" : w.kind === "three" || w.kind === "canvas" ? " ✦" : ""}</span>
                  </button>
                ))}
              </div>
            </section>
          ))}
          <section className="card">
            {slider("Darken", "wallDim", 0, 80)}
            {slider("Blur", "wallBlur", 0, 20)}
          </section>
          <PhotoStudio settings={settings} />
        </>
      )}

      {tab === "Motion" && (
        <section className="card">
          <h2>Motion and effects</h2>
          <div className="segmented" role="group" aria-label="Motion preset">
            {(["none", "calm", "showy"] as const).map((m) => (
              <Btn key={m} aria-pressed={settings.motion === m} onClick={() => set({ motion: m, ...MOTION_PRESETS[m] })}>{m[0].toUpperCase() + m.slice(1)}</Btn>
            ))}
            <Btn aria-pressed={settings.motion === "custom"} onClick={() => set({ motion: "custom" })}>Custom</Btn>
          </div>
          <div className="grid">
            {select("Page transition", "fxTransition", [["fade", "Fade"], ["slide", "Slide"], ["zoom", "Zoom"], ["flip", "Flip in 3D"], ["blur", "Blur"]], { motion: "custom" })}
            {select("Timer screen", "timerMotion", [["calm", "Keep it calm"], ["showy", "Same effects as everywhere"]])}
          </div>
          {([["fxTilt", "3D tilt on cards"], ["fxSpotlight", "Spotlight that follows the pointer"], ["fxBorder", "Glowing border while the timer runs"],
            ["fxTrail", "Spark trail behind the pointer"], ["fxReveal", "Cards reveal as you scroll"], ["fxConfetti", "Celebrate finished rounds"]] as const).map(([key, label]) => (
            <Toggle key={key} label={label} checked={settings[key]} onChange={(on) => set({ [key]: on, motion: "custom" })} />
          ))}
          {toggle("3D lamp beside the timer", "fxLamp")}
          {toggle("3D study skyline in Stats", "fxCity")}
          {toggle("Battery saver: freeze 3D and moving backgrounds", "saver")}
          <p className="muted small">If your laptop's “reduce motion” setting is on, animation stays off.</p>
        </section>
      )}

      {tab === "Timer" && (
        <>
          <section className="card">
            <h2>Pomodoro</h2>
            <div className="row">
              {[...BUILT_IN_PRESETS, ...settings.customPresets].map((p, i) => (
                <span key={`${i}-${p.name}`} className="preset">
                  <Btn onClick={() => applyPreset(p)}>{p.name} {p.focusMin}/{p.shortMin}/{p.longMin}</Btn>
                  {i >= BUILT_IN_PRESETS.length && (
                    <button className="link" aria-label={`Remove preset ${p.name}`} onClick={() => set({ customPresets: settings.customPresets.filter((x) => x.name !== p.name) })}>×</button>
                  )}
                </span>
              ))}
            </div>
            <div className="grid">
              <NumberField label="Focus (minutes)" value={settings.focusMin} min={1} max={600} onSave={(focusMin) => set({ focusMin })} />
              <NumberField label="Short break" value={settings.shortMin} min={1} max={120} onSave={(shortMin) => set({ shortMin })} />
              <NumberField label="Long break" value={settings.longMin} min={1} max={240} onSave={(longMin) => set({ longMin })} />
              <NumberField label="Long break every (rounds)" value={settings.longEvery} min={1} max={12} onSave={(longEvery) => set({ longEvery })} />
              <NumberField label="New day starts at (hour, 0–23)" value={settings.dayStartHour} min={0} max={23} onSave={(dayStartHour) => set({ dayStartHour })} />
              <NumberField label="“Still there?” after (minutes, 0 = off)" value={settings.idleCheckMin} min={0} max={960} onSave={(idleCheckMin) => set({ idleCheckMin })} />
            </div>
            <form onSubmit={savePreset} className="row">
              <input aria-label="Preset name" placeholder="Name these timings" value={presetName} maxLength={30} onChange={(e) => setPresetName(e.target.value)} />
              <Btn type="submit">Save preset</Btn>
            </form>
            {toggle("Start breaks automatically", "autoStartBreaks")}
            {toggle("Start focus rounds automatically", "autoStartFocus")}
            {toggle("Chime when a countdown ends", "sound")}
            <Toggle label="Desktop notification when a countdown ends" checked={settings.notifications} onChange={toggleNotifications} />
          </section>
          <section className="card">
            <h2>Subjects</h2>
            <ul className="list">
              {subjects.map((s) => (
                <li key={s.id}>
                  <input key={s.name} className="grow" aria-label={`Rename ${s.name}`} defaultValue={s.name} maxLength={40} disabled={s.archived}
                    onBlur={(e) => {
                      const name = e.target.value.trim();
                      if (name) updateSubject(s.id, { name });
                      else e.target.value = s.name;
                    }} />
                  <button className="link" onClick={() => updateSubject(s.id, { archived: !s.archived })}>{s.archived ? "Restore" : "Hide"}</button>
                </li>
              ))}
            </ul>
            <form onSubmit={addSubject} className="row">
              <input aria-label="New subject" placeholder="New subject" value={subjectName} maxLength={40} onChange={(e) => setSubjectName(e.target.value)} />
              <Btn type="submit">Add</Btn>
            </form>
          </section>
        </>
      )}

      {tab === "Goals" && (
        <section className="card">
          <h2>Goals and extras</h2>
          <div className="row">
            {[4, 6, 8, 10, 12, 14].map((h) => <Btn key={h} aria-pressed={settings.dailyGoalMin === h * 60} onClick={() => set({ dailyGoalMin: h * 60 })}>{h} h</Btn>)}
          </div>
          <div className="grid">
            <NumberField label="Daily study goal (hours)" value={settings.dailyGoalMin / 60} min={0} max={20} onSave={(h) => set({ dailyGoalMin: Math.round(h * 60) })} />
            <label>Exam name<input key={settings.examName} defaultValue={settings.examName} maxLength={40} onBlur={(e) => set({ examName: e.target.value })} /></label>
            <label>Exam date<input type="date" value={settings.examDate} onChange={(e) => set({ examDate: e.target.value })} /></label>
            <NumberField label="Total hours to reach by then (0 = off)" value={settings.examHours} min={0} max={10000} onSave={(examHours) => set({ examHours })} />
          </div>
          <h3>Rest days (they don't break your streak)</h3>
          <div className="chips left">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d, i) => (
              <Btn key={d} aria-pressed={settings.restDays.includes(i)}
                onClick={() => set({ restDays: settings.restDays.includes(i) ? settings.restDays.filter((x) => x !== i) : [...settings.restDays, i] })}>{d}</Btn>
            ))}
          </div>
          {select("How much to show", "level", [["basic", "Basic: just the essentials"], ["advanced", "Advanced: everything"]])}
          {toggle("Ask me to rate my focus after each round", "askRating")}
          {toggle("Show a quote", "showQuote")}
          {toggle("Show a word of the day", "showWord")}
          {toggle("Show a polity fact", "showFact")}
          <div className="row"><Btn onClick={startTour}>Show the guided tour</Btn></div>
        </section>
      )}

      {tab === "Data" && <Backups />}
    </>
  );
}
