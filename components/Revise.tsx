import { type FormEvent, useState } from "react";
import { dayKey } from "@/lib/analytics";
import { newId, type Revision, type State, update } from "@/lib/db";
import { REVISION_GAPS } from "@/lib/exam";
import Btn from "./Btn";

const later = (days: number) => dayKey(Date.now() + days * 86_400_000);

export default function Revise({ state, now }: { state: State; now: number }) {
  const [title, setTitle] = useState("");
  const list = [...state.revisions].sort((a, b) => a.due.localeCompare(b.due));
  const today = dayKey(now);
  const change = (fn: (l: Revision[]) => Revision[]) => update<Revision[]>("revisions", [], fn);

  function add(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    void change((l) => [...l, { id: newId(), title: title.trim(), stage: 0, due: later(REVISION_GAPS[0]) }]);
    setTitle("");
  }
  const done = (r: Revision) => change((l) => r.stage + 1 >= REVISION_GAPS.length
    ? l.filter((x) => x.id !== r.id)
    : l.map((x) => (x.id === r.id ? { ...x, stage: r.stage + 1, due: later(REVISION_GAPS[r.stage + 1]) } : x)));

  const group = (name: string, items: Revision[]) => items.length > 0 && (
    <section className="card">
      <h2>{name}</h2>
      <ul className="list">
        {items.map((r) => (
          <li key={r.id}>
            <span className="grow">{r.title}</span>
            <span className="muted small">round {r.stage + 1} of {REVISION_GAPS.length} · {r.due}</span>
            <Btn onClick={() => done(r)}>Revised</Btn>
            <button className="link" onClick={() => change((l) => l.filter((x) => x.id !== r.id))}>Remove</button>
          </li>
        ))}
      </ul>
    </section>
  );

  return (
    <>
      <section className="card">
        <h2>Spaced revision</h2>
        <p className="muted">Add a finished topic. It comes back after {REVISION_GAPS.join(", ")} days.</p>
        <form onSubmit={add} className="row">
          <input className="grow" aria-label="Topic to revise" placeholder="Topic you just finished" value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} />
          <Btn type="submit">Add</Btn>
        </form>
      </section>
      {group("Due now", list.filter((r) => r.due <= today))}
      {group("Coming up", list.filter((r) => r.due > today))}
    </>
  );
}
