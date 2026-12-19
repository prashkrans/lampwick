import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { insights, type Period, periodDates, streak, summarize } from "@/lib/analytics";
import type { State } from "@/lib/db";
import { dailyCsv, download, reportImage, sessionsCsv } from "@/lib/export";
import { dayRange, formatDuration } from "@/lib/time";
import { CountUp } from "./fx";
import Btn from "./Btn";

const City = dynamic(() => import("./City"), { ssr: false });

const whole = (n: number) => String(Math.round(n));

interface Bar { label: string; value: number; tip: string }

/** Single-colour columns with a hover readout. */
function Columns({ bars, title, goal }: { bars: Bar[]; title: string; goal?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(goal ?? 0, 1, ...bars.map((b) => b.value));
  const every = Math.ceil(bars.length / 12);
  return (
    <section className="card">
      <div className="row between"><h2>{title}</h2><span className="muted small">{hover === null ? "Hover a bar" : bars[hover]?.tip}</span></div>
      <div className="plot">
        <span className="max muted">{formatDuration(max)}</span>
        {goal ? <div className="goal-line" style={{ bottom: `${(goal / max) * 100}%` }} title="Daily goal" /> : null}
        {bars.map((b, i) => (
          <div key={i} className="slot" tabIndex={0} title={b.tip} aria-label={b.tip} onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)}>
            <div className="bar" style={{ height: `${(b.value / max) * 100}%`, animationDelay: `${Math.min(i * 15, 600)}ms` }} />
          </div>
        ))}
      </div>
      <div className="axis muted">{bars.map((b, i) => <span key={i}>{i % every === 0 ? b.label : ""}</span>)}</div>
    </section>
  );
}

function Heatmap({ days }: { days: { key: string; date: Date; study: number }[] }) {
  const max = Math.max(1, ...days.map((d) => d.study));
  return (
    <section className="card">
      <h2>Year at a glance</h2>
      <div className="heat">
        {Array.from({ length: (days[0].date.getDay() + 6) % 7 }, (_, i) => <i key={`pad${i}`} className="pad" />)}
        {days.map((d) => (
          <i key={d.key} title={`${d.key}: ${formatDuration(d.study)}`}
            style={d.study ? { background: `color-mix(in srgb, var(--accent) ${25 + Math.round((d.study / max) * 75)}%, var(--border))` } : undefined} />
        ))}
      </div>
    </section>
  );
}

export default function Stats({ state, now: live }: { state: State; now: number }) {
  // Charts only need to move twice a minute, not on every clock tick.
  const now = Math.floor(live / 30_000) * 30_000;
  const { sessions, subjects, settings, clients } = state;
  const [period, setPeriod] = useState<Period>("week");
  const [offset, setOffset] = useState(0);
  const today = new Date(dayRange(now, settings.dayStartHour)[0]);
  today.setHours(12);
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const [custom, setCustom] = useState(() => [iso(new Date(today.getTime() - 13 * 86_400_000)), iso(today)]);

  const [first, last] = period === "custom"
    ? custom.map((d) => new Date(`${d || iso(today)}T12:00`)) as [Date, Date]
    : periodDates(period, offset, today);
  // Adding up a year takes real work, so it is redone only when something changes.
  const { sum, before, run } = useMemo(() => {
    const sum = summarize(sessions, first, last, settings.dayStartHour, now);
    if (!sum.days.length) sum.days.push({ key: iso(first), date: first, study: 0, rest: 0, work: 0 });
    const shift = (d: Date) => { const x = new Date(d); x.setDate(x.getDate() - sum.days.length); return x; };
    const [a, b] = period === "custom" ? [shift(first), shift(last)] : periodDates(period, offset + 1, today);
    return {
      sum,
      before: summarize(sessions, a, b, settings.dayStartHour, now),
      run: streak(sessions, settings.dayStartHour, settings.restDays, now),
    };
  }, [sessions, iso(first), iso(last), period, offset, settings.dayStartHour, settings.restDays.join(), now]);
  const length = sum.days.length;
  const goal = settings.dailyGoalMin * 60_000;
  const short = (d: Date) => d.toLocaleDateString([], { day: "numeric", month: "short", year: period === "year" ? "numeric" : undefined });
  const title = length === 1 ? short(first) : `${short(first)} – ${short(last)}`;

  const months: Bar[] = period === "year" ? Array.from({ length: 12 }, (_, m) => {
    const value = sum.days.filter((d) => d.date.getMonth() === m).reduce((n, d) => n + d.study, 0);
    const label = new Date(2000, m).toLocaleDateString([], { month: "short" });
    return { label, value, tip: `${label}: ${formatDuration(value)}` };
  }) : [];
  const dayBars: Bar[] = sum.days.map((d) => ({
    label: length <= 7 ? d.date.toLocaleDateString([], { weekday: "short" }) : String(d.date.getDate()),
    value: d.study, tip: `${short(d.date)}: ${formatDuration(d.study)}`,
  }));
  const hourBars: Bar[] = sum.byHour.map((value, h) => ({ label: `${h}`, value, tip: `${h}:00 to ${h + 1}:00 · ${formatDuration(value)}` }));
  const bySubject = Object.entries(sum.bySubject).sort((a, b) => b[1] - a[1]);
  const name = (id: string) => subjects.find((s) => s.id === id)?.name ?? "No subject";
  const stamp = `${iso(first)}_${iso(last)}`;

  async function image() {
    const accent = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();
    download(`lampwick-report-${stamp}.png`, await reportImage(title, sum, subjects, accent));
  }

  return (
    <>
      <div className="card toolbar">
        <div className="segmented" role="group" aria-label="Period">
          {(["day", "week", "month", "year", "custom"] as const).map((p) => (
            <Btn key={p} aria-pressed={period === p} onClick={() => { setPeriod(p); setOffset(0); }}>{p[0].toUpperCase() + p.slice(1)}</Btn>
          ))}
        </div>
        {period === "custom" ? (
          <div className="row">
            <input type="date" aria-label="From" value={custom[0]} max={custom[1]} onChange={(e) => setCustom([e.target.value, custom[1]])} />
            <input type="date" aria-label="To" value={custom[1]} min={custom[0]} onChange={(e) => setCustom([custom[0], e.target.value])} />
          </div>
        ) : (
          <div className="row">
            <Btn aria-label="Previous period" onClick={() => setOffset(offset + 1)}>←</Btn>
            <strong>{title}</strong>
            <Btn aria-label="Next period" disabled={offset === 0} onClick={() => setOffset(offset - 1)}>→</Btn>
          </div>
        )}
      </div>

      <dl className="stats tiles">
        <div><dt>Study</dt><dd><CountUp value={sum.study} format={formatDuration} /></dd></div>
        <div><dt>Average per active day</dt><dd><CountUp value={sum.average} format={formatDuration} /></dd></div>
        <div><dt>Active days</dt><dd>{sum.activeDays} / {length}</dd></div>
        <div><dt>Breaks</dt><dd><CountUp value={sum.rest} format={formatDuration} /></dd></div>
        <div><dt>Work</dt><dd><CountUp value={sum.work} format={formatDuration} /></dd></div>
        <div><dt>Current streak</dt><dd><CountUp value={run} format={whole} /></dd></div>
      </dl>

      <section className="card">
        <h2>Insights</h2>
        <ul className="insights">{insights(sum, before, subjects, goal).map((line) => <li key={line}>{line}</li>)}</ul>
      </section>

      {period === "year" ? <><Columns title="Study by month" bars={months} /><Heatmap days={sum.days} /></>
        : period !== "day" && <Columns title="Study per day" bars={dayBars} goal={goal} />}

      {settings.fxCity && length > 1 && (
        <City days={sum.days} still={settings.saver || settings.motion === "none"}
          look={`${settings.themeId}${settings.look}${settings.theme}${settings.accent}`} />
      )}

      <section className="card">
        <h2>By subject</h2>
        {bySubject.length === 0 && <p className="muted">Nothing yet.</p>}
        {bySubject.map(([id, ms]) => (
          <div key={id} className="hbar">
            <span>{name(id)}</span>
            <div><div style={{ width: `${(ms / bySubject[0][1]) * 100}%` }} /></div>
            <span>{formatDuration(ms)}</span>
          </div>
        ))}
      </section>

      <Columns title="Time of day" bars={hourBars} />

      <details className="card">
        <summary>Table view</summary>
        <table>
          <thead><tr><th>Date</th><th>Study</th><th>Breaks</th><th>Work</th></tr></thead>
          <tbody>{sum.days.filter((d) => d.study || d.rest || d.work).map((d) => (
            <tr key={d.key}><td>{d.key}</td><td>{formatDuration(d.study)}</td><td>{formatDuration(d.rest)}</td><td>{formatDuration(d.work)}</td></tr>
          ))}</tbody>
        </table>
      </details>

      <section className="card">
        <h2>Export</h2>
        <div className="row">
          <Btn onClick={() => download(`lampwick-daily-${stamp}.csv`, dailyCsv(sum))}>Daily totals (.csv)</Btn>
          <Btn onClick={() => download(`lampwick-blocks-${stamp}.csv`, sessionsCsv(sum.sessions, subjects, clients, now))}>Every block (.csv)</Btn>
          <Btn onClick={image}>Report image (.png)</Btn>
        </div>
      </section>
    </>
  );
}
