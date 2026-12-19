import { useState } from "react";
import { dayKey } from "@/lib/analytics";
import { type DayEntry, type State, update } from "@/lib/db";
import { dayRange, formatDuration, totals } from "@/lib/time";
import Btn from "./Btn";

const EMPTY: DayEntry = { plan: "", reflection: "", mood: 0, sleep: "" };

export default function Journal({ state, now }: { state: State; now: number }) {
  const { journal, settings, sessions } = state;
  const todayKey = dayKey(dayRange(now, settings.dayStartHour)[0]);
  const [key, setKey] = useState(todayKey);
  const entry = journal[key] ?? EMPTY;
  const [from, to] = dayRange(new Date(`${key}T12:00`).getTime(), settings.dayStartHour);
  const sum = totals(sessions, from, to, now);
  const save = (patch: Partial<DayEntry>) =>
    update<Record<string, DayEntry>>("journal", {}, (all) => ({ ...all, [key]: { ...EMPTY, ...all[key], ...patch } }));
  const past = Object.keys(journal).filter((k) => k !== key).sort().reverse().slice(0, 14);

  return (
    <>
      <section className="card">
        <div className="row between">
          <h2>{key === todayKey ? "Today's journal" : `Journal for ${key}`}</h2>
          <input type="date" aria-label="Journal date" value={key} max={todayKey} onChange={(e) => e.target.value && setKey(e.target.value)} />
        </div>
        <p className="muted">Study {formatDuration(sum.study)} · Breaks {formatDuration(sum.rest)}. Entries never leave this laptop.</p>
        <label>Day start: what will make today a good day?
          <textarea key={`p${key}`} rows={4} defaultValue={entry.plan} onBlur={(e) => save({ plan: e.target.value })} />
        </label>
        <label>Day end: how did it go?
          <textarea key={`r${key}`} rows={4} defaultValue={entry.reflection} onBlur={(e) => save({ reflection: e.target.value })} />
        </label>
        <div className="row between">
          <div className="row" role="group" aria-label="Mood">
            {["😞", "😕", "😐", "🙂", "😄"].map((face, i) => (
              <Btn key={face} className="mood" aria-label={`Mood ${i + 1} of 5`} aria-pressed={entry.mood === i + 1} onClick={() => save({ mood: i + 1 })}>{face}</Btn>
            ))}
          </div>
          <label className="check">Hours slept
            <input key={`s${key}`} type="number" min="0" max="24" step="0.5" defaultValue={entry.sleep} onBlur={(e) => save({ sleep: e.target.value })} />
          </label>
        </div>
      </section>
      {past.length > 0 && (
        <section className="card">
          <h2>Earlier entries</h2>
          <ul className="list">
            {past.map((k) => (
              <li key={k}><button className="link" onClick={() => setKey(k)}>{k}</button>
                <span className="grow muted clip">{journal[k].reflection || journal[k].plan}</span></li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
