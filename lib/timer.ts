import type { Mode, Phase, Session, Settings, Timer } from "./types";

export type Action =
  | { type: "start" }
  | { type: "pause" }
  | { type: "reset" }
  | { type: "skip" }
  | { type: "tick" }
  | { type: "confirm" }
  | { type: "trim"; at: number }
  | { type: "subject"; subjectId: string }
  | { type: "phase"; phase: Phase }
  | { type: "mode"; mode: Mode }
  | { type: "topic"; topic: string };

/** Changes to apply to the timeline. */
export type Op = { op: "open"; session: Session } | { op: "close"; id: string; end: number };

export interface Result {
  timer: Timer;
  ops: Op[];
  finished: Phase | null; // set when a countdown ran out, so the alarm can ring
  finishedId?: string; // the block that countdown recorded
}

// If a countdown ended longer ago than this (laptop asleep, tab closed), don't auto-start the next one.
const AUTO_START_GRACE_MS = 90_000;

export function phaseMs(phase: Phase, s: Settings): number {
  return { focus: s.focusMin, short: s.shortMin, long: s.longMin }[phase] * 60_000;
}

export function elapsedMs(t: Timer, now: number): number {
  return t.elapsedMs + (t.runStart === null ? 0 : now - t.runStart);
}

/** When the running countdown is due to end. Null for stopwatch mode or when not running. */
export function plannedEnd(t: Timer, s: Settings): number | null {
  if (t.mode !== "pomodoro" || t.runStart === null) return null;
  return t.runStart + phaseMs(t.phase, s) - t.elapsedMs;
}

export function reduce(timer: Timer, settings: Settings, action: Action, now: number, newId: () => string): Result {
  let t = { ...timer };
  const ops: Op[] = [];
  let finished: Phase | null = null;

  const open = (at: number) => {
    const kind = t.phase === "focus" ? "study" : "break";
    const id = newId();
    const session: Session = { id, kind, subjectId: kind === "study" ? t.subjectId : null, start: at, end: null };
    if (kind === "study" && t.topic) session.topic = t.topic;
    ops.push({ op: "open", session });
    t.sessionId = id;
  };
  const close = (at: number) => {
    if (t.sessionId) ops.push({ op: "close", id: t.sessionId, end: at });
    t.sessionId = null;
  };
  const stop = (at: number, status: Timer["status"]) => {
    if (t.runStart !== null) t.elapsedMs += Math.max(0, at - t.runStart);
    close(at);
    t.runStart = null;
    t.status = status;
  };
  const start = () => {
    t.status = "running";
    t.runStart = now;
    open(now);
  };
  const clear = () => {
    t = { ...t, status: "idle", elapsedMs: 0, runStart: null };
  };
  const nextPhase = (countRound: boolean) => {
    if (t.phase !== "focus") t.phase = "focus";
    else {
      if (countRound) t.focusDone += 1;
      t.phase = countRound && t.focusDone % settings.longEvery === 0 ? "long" : "short";
    }
  };

  // An overdue countdown is always completed first, at the moment it was due, not at "now".
  const due = plannedEnd(t, settings);
  if (due !== null && now >= due) {
    finished = t.phase;
    const finishedId = t.sessionId ?? undefined;
    stop(due, "idle");
    clear();
    nextPhase(true);
    const auto = t.phase === "focus" ? settings.autoStartFocus : settings.autoStartBreaks;
    // Auto-start never runs on indefinitely without you: it stops at the "still studying?" limit.
    const away = settings.idleCheckMin > 0 && now - t.checkedAt >= settings.idleCheckMin * 60_000;
    if (auto && !away && now - due <= AUTO_START_GRACE_MS) start();
    return { timer: t, ops, finished, finishedId };
  }

  switch (action.type) {
    case "start":
      if (t.status !== "running") {
        t.checkedAt = now;
        start();
      }
      break;
    case "pause":
      if (t.status === "running") stop(now, "paused");
      break;
    case "reset":
      stop(now, "idle");
      clear();
      break;
    case "skip":
      stop(now, "idle");
      clear();
      nextPhase(false);
      break;
    case "confirm":
      t.checkedAt = now;
      break;
    case "trim":
      if (t.runStart !== null) stop(Math.min(now, Math.max(action.at, t.runStart)), "paused");
      break;
    case "subject":
    case "topic":
      if (action.type === "subject") {
        if (t.subjectId === action.subjectId) break;
        t.subjectId = action.subjectId;
        t.topic = ""; // a topic belongs to its subject
      } else {
        if (t.topic === action.topic) break;
        t.topic = action.topic;
      }
      // Split the running block so each subject gets its own time; the countdown carries on.
      if (t.status === "running" && t.phase === "focus") {
        close(now);
        open(now);
      }
      break;
    case "phase":
      stop(now, "idle");
      clear();
      t.phase = action.phase;
      break;
    case "mode":
      stop(now, "idle");
      clear();
      t.mode = action.mode;
      t.phase = "focus";
      break;
  }
  return { timer: t, ops, finished };
}
