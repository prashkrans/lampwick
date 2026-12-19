import { type FormEvent, useState } from "react";
import { db, newId, type State } from "@/lib/db";
import { checkEntry, dayRange, formatDuration, overlapMs, totals } from "@/lib/time";
import type { Session, SessionKind } from "@/lib/types";
import Btn from "./Btn";

const clockTime = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
// datetime-local inputs want local time without a zone.
const toInput = (ms: number) => new Date(ms - new Date(ms).getTimezoneOffset() * 60_000).toISOString().slice(0, 19);

interface Draft {
  id: string | null;
  kind: SessionKind;
  subjectId: string;
  clientId: string;
  topic: string;
  start: string;
  end: string;
}

export default function Timeline({ state, now }: { state: State; now: number }) {
  const { sessions, subjects, settings, timer, clients } = state;
  const [daysBack, setDaysBack] = useState(0);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState("");

  const anchor = new Date(dayRange(now, settings.dayStartHour)[0]);
  anchor.setDate(anchor.getDate() - daysBack);
  anchor.setHours(12);
  const [from, to] = dayRange(anchor.getTime(), settings.dayStartHour);
  const list = sessions.filter((s) => overlapMs(s, from, to, now) > 0).reverse();
  const sum = totals(sessions, from, to, now);
  const name = (id: string | null) => subjects.find((s) => s.id === id)?.name ?? "No subject";

  function edit(s: Session | null) {
    setError("");
    const end = s?.end ?? Math.min(now, to);
    setDraft({
      id: s?.id ?? null,
      kind: s?.kind ?? "study",
      subjectId: s?.subjectId ?? timer.subjectId ?? "",
      clientId: s?.clientId ?? clients[0]?.id ?? "",
      topic: s?.topic ?? "",
      start: toInput(s?.start ?? Math.max(from, end - 30 * 60_000)),
      end: toInput(end),
    });
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!draft) return;
    const old = sessions.find((s) => s.id === draft.id);
    // Keep the exact saved time when a field wasn't touched.
    const time = (text: string, before?: number | null) =>
      before != null && toInput(before) === text ? before : new Date(text).getTime();
    const entry: Session = {
      ...old,
      id: draft.id ?? newId(),
      kind: draft.kind,
      subjectId: draft.kind === "study" ? draft.subjectId || null : null,
      start: time(draft.start, old?.start),
      end: time(draft.end, old?.end),
      topic: draft.kind === "study" ? draft.topic.trim() || undefined : undefined,
      clientId: draft.kind === "work" ? draft.clientId || undefined : undefined,
    };
    const problem = checkEntry(entry, sessions, Date.now());
    if (problem) return setError(problem);
    await db.sessions.put(entry);
    setDraft(null);
  }

  async function remove(s: Session) {
    if (confirm(`Delete the ${clockTime(s.start)} block? This can't be undone.`)) await db.sessions.delete(s.id);
  }

  return (
    <section className="card">
      <div className="row between">
        <Btn onClick={() => { setDaysBack(daysBack + 1); setDraft(null); }}>← Earlier</Btn>
        <h2>{daysBack === 0 ? "Today" : anchor.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" })}</h2>
        <Btn onClick={() => { setDaysBack(daysBack - 1); setDraft(null); }} disabled={daysBack === 0}>Later →</Btn>
      </div>
      <p className="muted center-text">Study {formatDuration(sum.study)} · Breaks {formatDuration(sum.rest)}{sum.work > 0 && ` · Work ${formatDuration(sum.work)}`}</p>

      {list.length === 0 && <p className="muted center-text">Nothing recorded on this day.</p>}
      <ul className="list">
        {list.map((s) => (
          <li key={s.id}>
            <span>{clockTime(s.start)} – {s.end === null ? "now" : clockTime(s.end)}</span>
            <span className="grow">{s.kind === "break" ? "Break" : s.kind === "work" ? `Work · ${clients.find((c) => c.id === s.clientId)?.name ?? "no client"}` : name(s.subjectId)}
              {s.topic && <em className="muted"> {s.topic}</em>}
              {s.rating ? <span className="muted small"> ★{s.rating}</span> : null}</span>
            <span>{formatDuration((s.end ?? now) - s.start)}</span>
            {s.end !== null && (
              <span>
                <button className="link" onClick={() => edit(s)}>Edit</button>
                <button className="link" onClick={() => remove(s)}>Delete</button>
              </span>
            )}
          </li>
        ))}
      </ul>

      {!draft && <Btn onClick={() => edit(null)}>Add a missed block</Btn>}
      {draft && (
        <form onSubmit={save} className="form">
          <label>Type
            <select value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value as SessionKind })}>
              <option value="study">Study</option>
              <option value="break">Break</option>
              <option value="work">Work</option>
            </select>
          </label>
          {draft.kind === "study" && (
            <label>Subject
              <select value={draft.subjectId} onChange={(e) => setDraft({ ...draft, subjectId: e.target.value })}>
                <option value="">No subject</option>
                {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
          )}
          {draft.kind === "study" && (
            <label>Topic<input value={draft.topic} maxLength={80} onChange={(e) => setDraft({ ...draft, topic: e.target.value })} /></label>
          )}
          {draft.kind === "work" && (
            <label>Client
              <select value={draft.clientId} onChange={(e) => setDraft({ ...draft, clientId: e.target.value })}>
                <option value="">No client</option>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
          )}
          <label>Start
            <input type="datetime-local" step="1" required value={draft.start} onChange={(e) => setDraft({ ...draft, start: e.target.value })} />
          </label>
          <label>End
            <input type="datetime-local" step="1" required value={draft.end} onChange={(e) => setDraft({ ...draft, end: e.target.value })} />
          </label>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="row">
            <Btn className="primary" type="submit">Save</Btn>
            <Btn type="button" onClick={() => setDraft(null)}>Cancel</Btn>
          </div>
        </form>
      )}
    </section>
  );
}
