import { useEffect, useState } from "react";
import { chime, unlockSound } from "@/lib/audio";
import { finishTest, newId, put, saveSettings, startTest, type State, type TestResult, update, updateTest } from "@/lib/db";
import { score } from "@/lib/exam";
import { TEST_PRESETS } from "@/lib/presets";
import { formatClock, formatDuration } from "@/lib/time";
import { NumberField } from "./ui";
import Btn from "./Btn";

export default function TestPage({ state, now }: { state: State; now: number }) {
  const { test, results, settings } = state;
  const [custom, setCustom] = useState({ name: "Custom test", minutes: 60, questions: 50, marks: 2, negative: 0.33 });
  const [marked, setMarked] = useState({ correct: 0, wrong: 0 });
  const [error, setError] = useState("");

  const left = test ? test.startedAt + test.minutes * 60_000 - (test.finishedAt ?? now) : 0;

  async function begin(t: typeof custom) {
    unlockSound();
    setMarked({ correct: 0, wrong: 0 });
    try { await startTest(t.name, t.minutes, t.questions, t.marks, t.negative); setError(""); }
    catch (e) { setError((e as Error).message); }
  }

  const timeUp = !!test && test.finishedAt === null && left <= 0;
  useEffect(() => {
    if (!timeUp) return;
    if (settings.sound) chime();
    void finishTest();
  }, [timeUp, settings.sound]);

  if (test && test.finishedAt === null) {
    const i = test.current;
    const count = test.qMs.length;
    const onThis = test.qMs[i] + (now - test.qStart);
    const go = (n: number) => updateTest((r) => ({ ...r, current: Math.min(count - 1, Math.max(0, n)) }));
    const flip = (field: "answered" | "flagged") => updateTest((r) => ({ ...r, [field]: r[field].map((v, n) => (n === r.current ? !v : v)) }));
    return (
      <section className="card center-text">
        <h2>{test.name}</h2>
        <div className={`face digital running${left < 600_000 ? " urgent" : ""}`}><div className="digits long" role="timer">{formatClock(Math.max(0, left) + 999)}</div></div>
        <p>Question <strong>{i + 1}</strong> of {count} · {formatClock(onThis)} on this one</p>
        <div className="row center">
          <Btn onClick={() => go(i - 1)} disabled={i === 0}>← Previous</Btn>
          <Btn aria-pressed={test.answered[i]} onClick={() => flip("answered")}>Answered</Btn>
          <Btn aria-pressed={test.flagged[i]} onClick={() => flip("flagged")}>Mark for review</Btn>
          <Btn className="primary" onClick={() => go(i + 1)} disabled={i === count - 1}>Next →</Btn>
        </div>
        <div className="qgrid">
          {test.qMs.map((_, n) => (
            <button key={n} className={`${test.answered[n] ? "done" : ""}${test.flagged[n] ? " flag" : ""}`} aria-current={n === i || undefined} onClick={() => go(n)}>{n + 1}</button>
          ))}
        </div>
        <p className="muted">{test.answered.filter(Boolean).length} answered · {test.flagged.filter(Boolean).length} marked</p>
        <Btn onClick={() => confirm("Finish the test now?") && finishTest()}>Finish test</Btn>
      </section>
    );
  }

  if (test) {
    const count = test.qMs.length;
    const spent = test.finishedAt! - test.startedAt;
    const total = count * test.marks;
    const slowest = test.qMs.map((ms, n) => [ms, n]).sort((a, b) => b[0] - a[0]).slice(0, 5).filter(([ms]) => ms > 0);
    const mine = score(marked.correct, marked.wrong, test.marks, test.negative);
    async function saveResult() {
      const result: TestResult = { id: newId(), name: test!.name, date: test!.startedAt, spentMs: spent, ...marked, score: mine, max: total };
      await update<TestResult[]>("results", [], (l) => [result, ...l]);
      await put("test", null);
    }
    return (
      <section className="card">
        <h2>{test.name}: finished in {formatDuration(spent)}</h2>
        <p>{test.answered.filter(Boolean).length} of {count} answered. Slowest: {slowest.map(([ms, n]) => `Q${n + 1} (${formatClock(ms)})`).join(", ") || "none"}.</p>
        <p className="muted">After checking your answers, enter the counts to get your score.</p>
        <div className="grid">
          <NumberField label="Correct" value={marked.correct} min={0} max={count} onSave={(correct) => setMarked((m) => ({ ...m, correct }))} />
          <NumberField label="Wrong" value={marked.wrong} min={0} max={count - marked.correct} onSave={(wrong) => setMarked((m) => ({ ...m, wrong }))} />
        </div>
        <p className="score">{mine} / {total}</p>
        <div className="row">
          <Btn className="primary" onClick={saveResult}>Save result</Btn>
          <Btn onClick={() => put("test", null)}>Discard score</Btn>
        </div>
      </section>
    );
  }

  const field = (label: string, k: "minutes" | "questions" | "marks" | "negative", min: number, max: number) =>
    <NumberField label={label} value={custom[k]} min={min} max={max} onSave={(v) => setCustom((c) => ({ ...c, [k]: k === "questions" ? Math.round(v) : v }))} />;
  return (
    <>
      {error && <p className="notice" role="alert">{error}</p>}
      <div className="cards">
        {[...TEST_PRESETS, ...settings.myTests].map((t, i) => (
          <button key={`${i}-${t.name}`} className="card tile" onClick={() => begin(t)}>
            <strong>{t.name}</strong>
            <span className="muted">{t.minutes} min · {t.questions} questions · {t.questions * t.marks} marks{t.negative ? " · negative marking" : ""}</span>
          </button>
        ))}
      </div>
      <p className="muted small">Presets follow the usual UPSC pattern; check the current notification, or set your own below.</p>
      <section className="card">
        <h2>Your own test</h2>
        <label>Name<input value={custom.name} maxLength={40} onChange={(e) => setCustom({ ...custom, name: e.target.value })} /></label>
        <div className="grid">
          {field("Minutes", "minutes", 1, 600)}
          {field("Questions", "questions", 1, 300)}
          {field("Marks each", "marks", 0, 500)}
          {field("Penalty (share of marks)", "negative", 0, 1)}
        </div>
        <div className="row">
          <Btn className="primary" onClick={() => begin({ ...custom, name: custom.name.trim() || "Custom test" })}>Start</Btn>
          <Btn onClick={() => {
            const name = custom.name.trim() || "Custom test";
            void saveSettings({ myTests: [...settings.myTests.filter((t) => t.name !== name), { ...custom, name }] });
          }}>Save as preset</Btn>
        </div>
        {settings.myTests.length > 0 && (
          <div className="chips left">
            {settings.myTests.map((t) => (
              <Btn key={t.name} onClick={() => saveSettings({ myTests: settings.myTests.filter((x) => x.name !== t.name) })}>Remove “{t.name}”</Btn>
            ))}
          </div>
        )}
      </section>
      {results.length > 0 && (
        <section className="card">
          <h2>Past results</h2>
          <ul className="list">
            {results.map((r) => (
              <li key={r.id}>
                <span>{new Date(r.date).toLocaleDateString()}</span><span className="grow">{r.name}</span>
                <span>{r.score} / {r.max}</span><span className="muted">{formatDuration(r.spentMs)}</span>
                <button className="link" onClick={() => confirm("Delete this result?") && update<TestResult[]>("results", [], (l) => l.filter((x) => x.id !== r.id))}>Delete</button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
