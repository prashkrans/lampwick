import { type FormEvent, useState } from "react";
import { periodDates } from "@/lib/analytics";
import { type Client, newId, saveSettings, startWork, type State, stopSession, update } from "@/lib/db";
import { billable } from "@/lib/exam";
import { csv, download } from "@/lib/export";
import { dayRange, formatClock, formatDuration } from "@/lib/time";
import { NumberField } from "./ui";
import Btn from "./Btn";

export default function WorkPage({ state, now }: { state: State; now: number }) {
  const { clients, sessions, settings } = state;
  const [name, setName] = useState("");
  const [rate, setRate] = useState("");
  const [range, setRange] = useState<"day" | "week" | "month">("week");
  const [error, setError] = useState("");

  const today = new Date(dayRange(now, settings.dayStartHour)[0]);
  today.setHours(12);
  const [first, last] = periodDates(range, 0, today);
  const from = dayRange(first.getTime(), settings.dayStartHour)[0];
  const to = dayRange(last.getTime(), settings.dayStartHour)[1];
  // A block belongs to the period it started in, so it is never billed twice.
  const entries = sessions.filter((s) => s.kind === "work" && s.start >= from && s.start < to).reverse();
  const active = sessions.find((s) => s.kind === "work" && s.end === null);
  const client = (id?: string) => clients.find((c) => c.id === id);
  const billed = (s: (typeof entries)[number]) => billable((s.end ?? now) - s.start, settings.roundMin);
  const money = (ms: number, c?: Client) => Math.round((ms / 3_600_000) * (c?.rate ?? 0) * 100) / 100;
  const hours = entries.reduce((n, s) => n + billed(s), 0);
  const earned = entries.reduce((n, s) => n + money(billed(s), client(s.clientId)), 0);
  const change = (id: string, patch: Partial<Client>) => update<Client[]>("clients", [], (l) => l.map((c) => (c.id === id ? { ...c, ...patch } : c)));

  function add(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    void update<Client[]>("clients", [], (l) => [...l, { id: newId(), name: name.trim(), rate: Math.max(0, Number(rate) || 0), archived: false }]);
    setName("");
    setRate("");
  }

  function exportSheet() {
    download(`timesheet-${range}.csv`, csv([["date", "client", "start", "end", "worked_hours", "billed_hours", "rate", "amount"],
      ...[...entries].reverse().map((s) => {
        const c = client(s.clientId);
        return [new Date(s.start).toLocaleDateString("sv"), c?.name ?? "", new Date(s.start).toLocaleTimeString("sv"),
          s.end ? new Date(s.end).toLocaleTimeString("sv") : "", Math.round(((s.end ?? now) - s.start) / 36_000) / 100,
          Math.round(billed(s) / 36_000) / 100, c?.rate ?? 0, money(billed(s), c)];
      })]));
  }

  return (
    <>
      {error && <p className="notice" role="alert">{error}</p>}
      {active && (
        <section className="card center-text">
          <h2>Working for {client(active.clientId)?.name ?? "a removed client"}</h2>
          <div className="face digital running"><div className="digits long" role="timer">{formatClock(now - active.start)}</div></div>
          <Btn className="primary" onClick={() => stopSession(active.id)}>Stop work</Btn>
        </section>
      )}
      <section className="card">
        <h2>Clients</h2>
        {clients.filter((c) => !c.archived).length === 0 && <p className="muted">Add a client or project to start timing. Starting work pauses your study timer.</p>}
        <ul className="list">
          {clients.filter((c) => !c.archived).map((c) => (
            <li key={c.id}>
              <span className="grow">{c.name}</span>
              <span className="muted">{settings.currency}{c.rate}/h</span>
              <button className="link" onClick={() => {
                const next = Number(prompt(`Hourly rate for ${c.name}`, String(c.rate)));
                if (Number.isFinite(next) && next > 0) void change(c.id, { rate: next });
              }}>Rate</button>
              <button className="link" onClick={() => change(c.id, { archived: true })}>Hide</button>
              <Btn disabled={active?.clientId === c.id} onClick={() => startWork(c.id).then(() => setError("")).catch((e) => setError(e.message))}>Start</Btn>
            </li>
          ))}
        </ul>
        <form onSubmit={add} className="row">
          <input className="grow" aria-label="Client name" placeholder="Client or project" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
          <input aria-label="Hourly rate" type="number" min="0" step="any" placeholder="Rate per hour" value={rate} onChange={(e) => setRate(e.target.value)} />
          <Btn type="submit">Add client</Btn>
        </form>
      </section>
      <div className="card toolbar">
        <div className="segmented">
          {(["day", "week", "month"] as const).map((r) => <Btn key={r} aria-pressed={range === r} onClick={() => setRange(r)}>This {r}</Btn>)}
        </div>
        <Btn onClick={exportSheet} disabled={!entries.length}>Timesheet (.csv)</Btn>
      </div>
      <dl className="stats tiles">
        <div><dt>Billable hours</dt><dd>{formatDuration(hours)}</dd></div>
        <div><dt>Earnings</dt><dd>{settings.currency}{earned.toLocaleString(undefined, { maximumFractionDigits: 2 })}</dd></div>
        <div><dt>Blocks</dt><dd>{entries.length}</dd></div>
      </dl>
      <section className="card">
        <div className="grid">
          <NumberField label="Round each block up to (minutes, 0 = exact)" value={settings.roundMin} min={0} max={60} onSave={(roundMin) => saveSettings({ roundMin })} />
          <label>Currency symbol<input defaultValue={settings.currency} maxLength={4} onBlur={(e) => saveSettings({ currency: e.target.value })} /></label>
        </div>
        <ul className="list">
          {entries.map((s) => (
            <li key={s.id}>
              <span>{new Date(s.start).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
              <span className="grow">{client(s.clientId)?.name ?? "Removed client"}</span>
              <span>{formatDuration(billed(s))}</span>
              <span className="muted">{settings.currency}{money(billed(s), client(s.clientId))}</span>
            </li>
          ))}
        </ul>
        <p className="muted small">Edit or add work blocks on the History page.</p>
      </section>
    </>
  );
}
