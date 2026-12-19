"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { chime, unlockSound } from "@/lib/audio";
import { db, dispatch, loadState } from "@/lib/db";
import { buttonStyle, LOOK_COLORS, textOn } from "@/lib/look";
import { themeById } from "@/lib/themes";
import { type Action, elapsedMs, phaseMs, plannedEnd } from "@/lib/timer";
import { formatClock } from "@/lib/time";
import Breaks from "./Breaks";
import { pageVariants, ScrollBar, Trail, usePointerFx } from "./fx";
import Journal from "./Journal";
import Revise from "./Revise";
import SettingsPanel from "./SettingsPanel";
import Sounds from "./Sounds";
import Stats from "./Stats";
import { Surface } from "./Surface";
import TestPage from "./TestPage";
import Timeline from "./Timeline";
import TimerPanel from "./TimerPanel";
import Tour from "./Tour";
import { Icon } from "./ui";
import Wallpaper from "./Wallpaper";
import WorkPage from "./WorkPage";
import Btn, { GlassButtons } from "./Btn";

const PAGES = [
  { id: "timer", name: "Timer", basic: true },
  { id: "history", name: "History", basic: true },
  { id: "stats", name: "Stats", basic: true },
  { id: "journal", name: "Journal", basic: true },
  { id: "test", name: "Test", basic: false },
  { id: "work", name: "Work", basic: false },
  { id: "revise", name: "Revise", basic: false },
  { id: "breaks", name: "Breaks", basic: false },
  { id: "settings", name: "Settings", basic: true },
];
const PHASE_NAMES = { focus: "Focus", short: "Short break", long: "Long break" };

function useMedia(query: string) {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    const media = matchMedia(query);
    const read = () => setMatches(media.matches);
    read();
    media.addEventListener("change", read);
    return () => media.removeEventListener("change", read);
  }, [query]);
  return matches;
}

export default function App() {
  const state = useLiveQuery(loadState);
  const [page, setPage] = useState("timer");
  const [now, setNow] = useState(() => Date.now());
  const [notice, setNotice] = useState("");
  const [rate, setRate] = useState<string | null>(null);
  const [focus, setFocus] = useState(false);
  const [tour, setTour] = useState(false);
  const [party, setParty] = useState(0);
  const systemDark = useMedia("(prefers-color-scheme: dark)");
  const lessMotion = useMedia("(prefers-reduced-motion: reduce)");
  const settings = state?.settings;
  const latest = useRef(settings);
  latest.current = settings;

  const act = useCallback(async (action: Action) => {
    if (action.type === "start") unlockSound();
    try {
      const { finished, finishedId, timer } = await dispatch(action);
      setNow(Date.now());
      if (action.type === "start") { setNotice(""); setRate(null); }
      const s = latest.current;
      if (!finished || !s) return;
      const message = `${PHASE_NAMES[finished]} finished. Next: ${PHASE_NAMES[timer.phase].toLowerCase()}.`;
      setNotice(message);
      if (finished === "focus") {
        setParty((n) => n + 1);
        if (s.askRating && finishedId) setRate(finishedId);
      }
      if (s.sound) chime();
      if (s.notifications && typeof Notification !== "undefined" && Notification.permission === "granted") {
        new Notification("Lampwick", { body: message });
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : String(error));
    }
  }, []);

  // Redraw the clocks. Time itself comes from saved timestamps, so a slow tick never loses any.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, []);

  // One exact timeout for the countdown's end, which background tabs delay far less than a repeating tick.
  const due = state ? plannedEnd(state.timer, state.settings) : null;
  useEffect(() => {
    if (due === null) return;
    const id = setTimeout(() => void act({ type: "tick" }), Math.max(0, due - Date.now()));
    return () => clearTimeout(id);
  }, [due, act]);

  const palette = themeById(settings?.themeId ?? "");
  const dark = palette ? palette.mode === "dark" : settings?.theme === "dark" || (settings?.theme === "system" && systemDark);
  const level = lessMotion ? "none" : settings?.motion ?? "calm";
  const moving = level !== "none";
  const calmTimer = settings?.timerMotion !== "showy" && page === "timer";
  usePointerFx(moving && !!settings?.fxTilt && !settings.saver, moving && !!settings?.fxSpotlight, settings?.timerMotion !== "showy");
  useEffect(() => {
    if (!settings) return;
    const root = document.documentElement;
    Object.assign(root.dataset, { look: settings.look, mode: dark ? "dark" : "light", motion: level, wall: settings.wall === "none" ? "off" : "on",
      saver: String(settings.saver), border: String(moving && settings.fxBorder && !settings.saver), reveal: String(moving && settings.fxReveal), timer: settings.timerMotion });
    root.style.setProperty("--ui-font", `"${settings.uiFont}"`);
    root.style.setProperty("--clock-font", `"${settings.clockFont}"`);
    root.style.setProperty("--clock-scale", String(settings.clockScale / 100));
    root.dataset.theme = dark ? "dark" : "light"; // Glisse reads this
    root.dataset.glass = String(!!palette?.glass);
    const colors = palette?.colors ?? LOOK_COLORS[settings.look]?.[dark ? "dark" : "light"];
    root.dataset.buttons = palette?.glass ? "glass" : buttonStyle(settings.buttons, settings.look);
    const vars = { "--bg": colors?.bg, "--card": colors?.card, "--text": colors?.text, "--muted": colors?.muted, "--border": colors?.border, "--accent-2": colors?.accent2 };
    for (const [name, value] of Object.entries(vars)) {
      if (value) root.style.setProperty(name, value);
      else root.style.removeProperty(name);
    }
    if (settings.accent) {
      root.style.setProperty("--accent", settings.accent);
      root.style.setProperty("--accent-text", textOn(settings.accent));
    } else if (colors) {
      root.style.setProperty("--accent", colors.accent);
      root.style.setProperty("--accent-text", textOn(colors.accent));
    } else {
      root.style.removeProperty("--accent");
      root.style.removeProperty("--accent-text");
    }
  }, [settings, dark, level, moving, palette]);

  // Ask the browser not to clear our data when disk space runs low.
  useEffect(() => {
    void navigator.storage?.persist?.();
  }, []);

  const tourDone = settings?.tourDone;
  useEffect(() => {
    if (tourDone === false) { setPage("timer"); setTour(true); }
  }, [tourDone]);

  useEffect(() => {
    if (!state) return;
    const { timer } = state;
    const elapsed = elapsedMs(timer, now);
    const shown = timer.mode === "pomodoro" ? phaseMs(timer.phase, state.settings) - elapsed + 999 : elapsed;
    document.title = timer.status === "running" ? `${formatClock(shown)} · Lampwick` : "Lampwick";
  }, [state, now]);

  const toggleFocus = useCallback(() => {
    setFocus((on) => {
      if (on) { if (document.fullscreenElement) void document.exitFullscreen(); }
      else void document.documentElement.requestFullscreen?.().catch(() => {});
      return !on;
    });
    setPage("timer");
  }, []);
  useEffect(() => {
    const left = () => { if (!document.fullscreenElement) setFocus(false); };
    document.addEventListener("fullscreenchange", left);
    return () => document.removeEventListener("fullscreenchange", left);
  }, []);

  const running = state?.timer.status === "running";
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (e.repeat || e.metaKey || e.ctrlKey || tour || target.closest("input, select, textarea")) return;
      if (e.code === "KeyF") toggleFocus();
      if (e.code === "Escape") setFocus(false);
      if (e.code !== "Space" || page !== "timer" || target.closest("button, summary")) return;
      e.preventDefault();
      void act({ type: running ? "pause" : "start" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [act, running, page, tour, toggleFocus]);

  if (!state) return <main><p className="muted">Loading…</p></main>;

  const pages = PAGES.filter((p) => state.settings.level === "advanced" || p.basic);
  const current = pages.some((p) => p.id === page) ? page : "timer";
  const testRunning = state.test && state.test.finishedAt === null;

  return (
    <GlassButtons.Provider value={!!palette?.glass || buttonStyle(state.settings.buttons, state.settings.look) === "glass"}>
    <MotionConfig reducedMotion={moving ? "user" : "always"}>
      <Wallpaper settings={state.settings} still={!moving || state.settings.saver} onBreak={state.timer.phase !== "focus" && running} />
      {moving && state.settings.fxTrail && !state.settings.saver && !calmTimer && <Trail />}
      {moving && state.settings.fxReveal && current !== "timer" && <ScrollBar />}
      {moving && state.settings.fxConfetti && party > 0 && (
        <div className="confetti" key={party} aria-hidden="true">
          {Array.from({ length: level === "calm" ? 24 : 80 }, (_, i) => (
            <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 12) * 60}ms`, background: `hsl(${(i * 47) % 360} 85% 62%)` }} />
          ))}
        </div>
      )}
      <main className={focus ? "focus" : ""}>
        {!focus && (
          <Surface glass={!!palette?.glass} className="masthead" role="banner">
            <h1><span className="logo" aria-hidden="true" />Lampwick</h1>
            <nav aria-label="Sections" data-tour="nav">
              {pages.map((p) => (
                <Btn key={p.id} aria-current={current === p.id ? "page" : undefined} onClick={() => { setPage(p.id); setNotice(""); setRate(null); }} title={p.name} aria-label={p.name}>
                  <Icon name={p.id} /><span>{p.name}</span>
                  {current === p.id && <motion.i className="pill" layoutId="pill" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
                </Btn>
              ))}
              <Btn onClick={toggleFocus} title="Focus" aria-label="Focus"><Icon name="focus" /><span>Focus</span></Btn>
            </nav>
          </Surface>
        )}
        {focus && <Btn className="exit" onClick={toggleFocus}>Exit focus (Esc)</Btn>}
        {testRunning && current !== "test" && (
          <p className="notice" role="status">A test is running. <button className="link" onClick={() => setPage("test")}>Go to it</button></p>
        )}
        {notice && (
          <div className="notice" role="status">
            {notice} <button className="link" onClick={() => { setNotice(""); setRate(null); }}>Dismiss</button>
            {rate && (
              <div className="row">
                <span>How focused were you?</span>
                {[1, 2, 3, 4, 5].map((n) => (
                  <Btn key={n} onClick={async () => { await db.sessions.update(rate, { rating: n }); setRate(null); }}>{n}★</Btn>
                ))}
              </div>
            )}
          </div>
        )}
        <AnimatePresence mode="wait" initial={false}>
        <motion.div className="page" key={current} variants={pageVariants(state.settings.fxTransition, !moving)} initial="enter" animate="show" exit="leave">
          {current === "timer" && <TimerPanel state={state} now={now} act={act} focus={focus} />}
          {current === "history" && <Timeline state={state} now={now} />}
          {current === "stats" && <Stats state={state} now={now} />}
          {current === "journal" && <Journal state={state} now={now} />}
          {current === "test" && <TestPage state={state} now={now} />}
          {current === "work" && <WorkPage state={state} now={now} />}
          {current === "revise" && <Revise state={state} now={now} />}
          {current === "breaks" && <Breaks bests={state.settings.bests} />}
          {current === "settings" && <SettingsPanel state={state} act={act} startTour={() => { setPage("timer"); setTour(true); }} />}
        </motion.div>
        </AnimatePresence>
        {!focus && <Sounds settings={state.settings} />}
      </main>
      {tour && <Tour onClose={() => setTour(false)} />}
    </MotionConfig>
    </GlassButtons.Provider>
  );
}
