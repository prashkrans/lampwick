import dynamic from "next/dynamic";
import { type FormEvent, useState, useContext } from "react";
import { FACTS, ofTheDay, QUOTES, WORDS } from "@/lib/content";
import { newId, type State, update, type Note } from "@/lib/db";
import { streak } from "@/lib/analytics";
import { dayRange, formatDuration, totals } from "@/lib/time";
import { type Action, elapsedMs, phaseMs } from "@/lib/timer";
import type { Phase } from "@/lib/types";
import { themeById } from "@/lib/themes";
import ClockFace from "./ClockFace";
import { Act, Choice, Surface } from "./Surface";
import Btn, { GlassButtons } from "./Btn";

interface Props {
  state: State;
  now: number;
  act: (action: Action) => Promise<void>;
  focus: boolean;
}

const Lamp = dynamic(() => import("./Lamp"), { ssr: false, loading: () => <div className="lamp" /> });

export default function TimerPanel({ state, now, act, focus }: Props) {
  const { timer, settings, subjects, sessions, notes } = state;
  const [thought, setThought] = useState("");
  const glass = !!themeById(settings.themeId)?.glass;
  const liquid = useContext(GlassButtons);
  const pomodoro = timer.mode === "pomodoro";
  const running = timer.status === "running";
  const elapsed = elapsedMs(timer, now);
  const length = phaseMs(timer.phase, settings);
  // A countdown shows the second it is in (25:00 at the start), a stopwatch the seconds completed.
  const shown = pomodoro ? Math.min(length, Math.max(0, length - elapsed) + 999) : elapsed;
  const progress = pomodoro ? Math.min(1, elapsed / length) : (elapsed % 3_600_000) / 3_600_000;

  const [from, to] = dayRange(now, settings.dayStartHour);
  const today = totals(sessions, from, to, now);
  const subject = subjects.find((s) => s.id === timer.subjectId);
  const goal = settings.dailyGoalMin * 60_000;
  const goalShare = goal ? Math.min(1, today.study / goal) : 0;
  const topicToday = timer.topic
    ? totals(sessions.filter((s) => s.topic === timer.topic && s.subjectId === timer.subjectId), from, to, now).study : 0;
  const run = streak(sessions, settings.dayStartHour, settings.restDays, now);
  const daysLeft = settings.examDate ? Math.ceil((new Date(`${settings.examDate}T00:00`).getTime() - now) / 86_400_000) : 0;
  const logged = totals(sessions, 0, now, now).study / 3_600_000;

  const phases: [Phase, string][] = pomodoro
    ? [["focus", "Focus"], ["short", "Short break"], ["long", "Long break"]]
    : [["focus", "Study"], ["short", "Break"]];
  const phaseName = phases.find(([p]) => p === timer.phase)?.[1] ?? "Break";

  async function choosePhase(phase: Phase) {
    if (phase === timer.phase) return;
    await act({ type: "phase", phase });
    // In stopwatch mode, switching between study and break keeps the clock going.
    if (!pomodoro && running) await act({ type: "start" });
  }

  function park(e: FormEvent) {
    e.preventDefault();
    const text = thought.trim();
    if (!text) return;
    void update<Note[]>("notes", [], (list) => [...list, { id: newId(), text }]);
    setThought("");
  }

  const idleMs = settings.idleCheckMin * 60_000;
  const askIfThere = !pomodoro && running && idleMs > 0 && now - timer.checkedAt >= idleMs;
  const trimAt = timer.checkedAt + idleMs;
  const [quote, by] = ofTheDay(QUOTES, now);
  const [word, meaning] = ofTheDay(WORDS, now);

  return (
    <div className="timer-page">
      {askIfThere && (
        <div className="notice wide" role="alert">
          <strong>Still there?</strong> The stopwatch has run a long while.
          <div className="row">
            <Btn onClick={() => act({ type: "confirm" })}>Yes, keep counting</Btn>
            <Btn onClick={() => act({ type: "trim", at: trimAt })}>
              No, stop it at {new Date(trimAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </Btn>
          </div>
        </div>
      )}

      <div className="column">
        <Surface glass={glass} className="timer" data-tour="clock">
          <div className="row center">
            <Choice glass={liquid} label="Timer type" value={timer.mode} items={[["pomodoro", "Pomodoro"], ["stopwatch", "Stopwatch"]]}
              onPick={(mode) => mode !== timer.mode && act({ type: "mode", mode: mode as "pomodoro" | "stopwatch" })} />
            <Choice glass={liquid} label="Phase" value={timer.phase} items={phases} onPick={(phase) => choosePhase(phase as Phase)} />
          </div>
          <ClockFace face={settings.face} ms={shown} progress={progress} running={running}
            label={timer.phase === "focus" ? subject?.name ?? "Focus" : phaseName} still={settings.saver} />
          <div className="row center">
            <Act glass={liquid} primary onClick={() => act({ type: running ? "pause" : "start" })}>
              {running ? "Pause" : timer.status === "paused" ? "Resume" : "Start"}
            </Act>
            <Act glass={liquid} onClick={() => act({ type: "reset" })} disabled={timer.status === "idle"}>Reset</Act>
            {pomodoro && <Act glass={liquid} onClick={() => act({ type: "skip" })}>Skip</Act>}
          </div>
          {!focus && <p className="muted small">Space starts or pauses · F for focus mode. Reset and Skip keep the time you've put in.</p>}
        </Surface>

        <div className="chips" role="group" aria-label="Subject" data-tour="subjects">
          {subjects.filter((s) => !s.archived).map((s) => (
            <Btn key={s.id} aria-pressed={s.id === timer.subjectId} onClick={() => act({ type: "subject", subjectId: s.id })}>{s.name}</Btn>
          ))}
        </div>
        <input key={`${timer.subjectId}-${timer.topic}`} className="topic" aria-label="Current topic" placeholder="Current topic (optional), e.g. Fundamental Rights"
          defaultValue={timer.topic} maxLength={80}
          onBlur={(e) => act({ type: "topic", topic: e.target.value.trim() })}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
        {(settings.showQuote || focus) && <blockquote>“{quote}”<cite>{by}</cite></blockquote>}
      </div>

      {!focus && (
        <aside className="column">
          <Surface glass={glass} className="goal" data-tour="today">
            <svg viewBox="0 0 120 120" aria-hidden="true">
              <circle cx="60" cy="60" r="50" className="track" />
              {goalShare > 0 && <circle cx="60" cy="60" r="50" className="arc" pathLength="100" strokeDasharray={`${goalShare * 100} 100`} transform="rotate(-90 60 60)" />}
              <text x="60" y="66" textAnchor="middle">{Math.round(goalShare * 100)}%</text>
            </svg>
            {settings.fxLamp && (
              <Lamp share={goalShare} lit={running && timer.phase === "focus"} still={settings.saver || settings.motion === "none"}
                look={`${settings.themeId}${settings.look}${settings.theme}${settings.accent}`} />
            )}
            <dl className="stats">
              <div><dt>Studied today</dt><dd>{formatDuration(today.study)}</dd></div>
              <div><dt>{subject?.name ?? "Subject"} today</dt><dd>{formatDuration(today.bySubject[timer.subjectId ?? ""] ?? 0)}</dd></div>
              {timer.topic && <div><dt>This topic today</dt><dd>{formatDuration(topicToday)}</dd></div>}
              <div><dt>Breaks today</dt><dd>{formatDuration(today.rest)}</dd></div>
              {today.work > 0 && <div><dt>Work today</dt><dd>{formatDuration(today.work)}</dd></div>}
              <div><dt>Streak</dt><dd>{run} {run === 1 ? "day" : "days"}</dd></div>
            </dl>
          </Surface>
          {daysLeft > 0 && (
            <section className="card">
              <h2>{settings.examName}: {daysLeft} days</h2>
              {settings.examHours > logged && (
                <p className="muted">{((settings.examHours - logged) / daysLeft).toFixed(1)} hours a day reaches your {settings.examHours}-hour target.</p>
              )}
            </section>
          )}
          <section className="card">
            <h2>Park a thought</h2>
            <form onSubmit={park} className="row">
              <input className="grow" aria-label="Distracting thought" placeholder="Deal with it later…" value={thought} maxLength={200} onChange={(e) => setThought(e.target.value)} />
              <Btn type="submit">Park</Btn>
            </form>
            {notes.length > 0 && (
              <ul className="list">
                {notes.map((n) => (
                  <li key={n.id}><span className="grow">{n.text}</span>
                    <button className="link" onClick={() => update<Note[]>("notes", [], (l) => l.filter((x) => x.id !== n.id))}>Done</button>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {settings.showWord && <section className="card"><h2>Word of the day: {word}</h2><p className="muted">{meaning}</p></section>}
          {settings.showFact && <section className="card"><h2>Did you know?</h2><p className="muted">{ofTheDay(FACTS, now)}</p></section>}
        </aside>
      )}
    </div>
  );
}
