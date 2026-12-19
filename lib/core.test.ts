import { describe, expect, it } from "vitest";
import { periodDates, streak, summarize } from "./analytics";
import { billable, score } from "./exam";
import { csv } from "./export";
import { cleanSettings, newSessions, parseBackup, unite } from "./backup";
import { DEFAULT_SETTINGS, DEFAULT_TIMER } from "./defaults";
import { checkEntry, dayRange, formatClock, totals } from "./time";
import { type Action, reduce } from "./timer";
import type { Session, Settings, Timer } from "./types";

const settings: Settings = { ...DEFAULT_SETTINGS, focusMin: 25, shortMin: 5, longMin: 15, longEvery: 2 };
const MIN = 60_000;

/** Runs a list of [minute, action] steps and returns the resulting timer and timeline. */
function run(steps: [number, Action][], s = settings, initial: Timer = DEFAULT_TIMER) {
  let timer = initial;
  let n = 0;
  const sessions: Session[] = [];
  for (const [minute, action] of steps) {
    const r = reduce(timer, s, action, minute * MIN, () => String(++n));
    timer = r.timer;
    for (const op of r.ops) {
      if (op.op === "open") sessions.push({ ...op.session });
      else sessions.find((x) => x.id === op.id)!.end = op.end;
    }
  }
  return { timer, sessions };
}
const spans = (list: Session[]) => list.map((s) => [s.kind, s.start / MIN, s.end === null ? null : s.end / MIN]);

describe("timer", () => {
  it("records only the time actually run across a pause", () => {
    const { sessions, timer } = run([[0, { type: "start" }], [10, { type: "pause" }], [20, { type: "start" }], [35, { type: "tick" }]]);
    expect(spans(sessions)).toEqual([["study", 0, 10], ["study", 20, 35]]);
    expect(timer.phase).toBe("short");
  });

  it("ends an overdue countdown when it was due, not when noticed", () => {
    const { sessions, timer } = run([[0, { type: "start" }], [600, { type: "tick" }]], { ...settings, autoStartBreaks: true });
    expect(spans(sessions)).toEqual([["study", 0, 25]]);
    expect(timer.status).toBe("idle");
  });

  it("auto-starts the break when noticed on time", () => {
    const { sessions } = run([[0, { type: "start" }], [25, { type: "tick" }]], { ...settings, autoStartBreaks: true });
    expect(spans(sessions)).toEqual([["study", 0, 25], ["break", 25, null]]);
  });

  it("stops auto-starting once you've been away past the idle limit", () => {
    const s = { ...settings, autoStartBreaks: true, autoStartFocus: true, idleCheckMin: 30 };
    const { timer } = run([[0, { type: "start" }], [25, { type: "tick" }], [30, { type: "tick" }]], s);
    expect(timer.status).toBe("idle");
  });

  it("gives a long break after the set number of rounds, not counting skipped ones", () => {
    const { timer } = run([
      [0, { type: "start" }], [25, { type: "tick" }],
      [25, { type: "skip" }], [26, { type: "skip" }], // skip the break, then skip a focus round
      [27, { type: "skip" }],
      [30, { type: "start" }], [55, { type: "tick" }],
    ]);
    expect(timer.focusDone).toBe(2);
    expect(timer.phase).toBe("long");
  });

  it("splits the block when the subject changes, without restarting the countdown", () => {
    const { sessions, timer } = run([[0, { type: "start" }], [10, { type: "subject", subjectId: "essay" }], [25, { type: "tick" }]]);
    expect(sessions.map((s) => s.subjectId)).toEqual(["gs-1", "essay"]);
    expect(spans(sessions)).toEqual([["study", 0, 10], ["study", 10, 25]]);
    expect(timer.phase).toBe("short");
  });

  it("never auto-ends a stopwatch, and can trim forgotten time", () => {
    const { sessions } = run([[0, { type: "mode", mode: "stopwatch" }], [0, { type: "start" }], [300, { type: "tick" }], [300, { type: "trim", at: 120 * MIN }]]);
    expect(spans(sessions)).toEqual([["study", 0, 120]]);
  });
});

describe("timeline totals", () => {
  const at = (d: number, h: number) => new Date(2026, 11, d, h).getTime();
  const block = (id: string, start: number, end: number, kind: Session["kind"] = "study"): Session => ({ id, kind, subjectId: "essay", start, end });

  it("counts late-night study towards the previous day", () => {
    expect(dayRange(at(19, 2), 4)).toEqual([at(18, 4), at(19, 4)]);
    expect(dayRange(at(19, 4), 4)).toEqual([at(19, 4), at(20, 4)]);
  });

  it("splits a block that crosses the day boundary", () => {
    const t = totals([block("a", at(19, 3), at(19, 6))], ...dayRange(at(19, 12), 4), at(19, 12));
    expect(t.study).toBe(2 * 3_600_000);
  });

  it("keeps breaks out of study time", () => {
    const t = totals([block("a", at(19, 9), at(19, 10)), block("b", at(19, 10), at(19, 11), "break")], ...dayRange(at(19, 12), 4), at(19, 12));
    expect([t.study, t.rest, t.bySubject.essay]).toEqual([3_600_000, 3_600_000, 3_600_000]);
  });

  it("rejects overlapping, backwards and future entries", () => {
    const others = [block("a", at(19, 9), at(19, 10))];
    const now = at(19, 12);
    expect(checkEntry(block("b", at(19, 9), at(19, 11)), others, now)).toMatch(/overlaps/);
    expect(checkEntry(block("b", at(19, 11), at(19, 10)), others, now)).toMatch(/after/);
    expect(checkEntry(block("b", at(19, 11), at(19, 13)), others, now)).toMatch(/future/);
    expect(checkEntry(block("b", at(19, 10), at(19, 11)), others, now)).toBeNull();
    expect(checkEntry(block("a", at(19, 8), at(19, 10)), others, now)).toBeNull();
  });
});

describe("formatting and backup", () => {
  it("shows hours only when needed", () => {
    expect([formatClock(65_000), formatClock(3_661_000)]).toEqual(["01:05", "1:01:01"]);
  });
  it("refuses a file that isn't a backup", () => {
    expect(() => parseBackup('{"hello":1}')).toThrow(/backup/);
  });
});

describe("analytics, work and tests", () => {
  const at = (d: number, h: number) => new Date(2026, 11, d, h).getTime();
  const block = (id: string, day: number, from: number, to: number, kind: Session["kind"] = "study"): Session =>
    ({ id, kind, subjectId: "essay", start: at(day, from), end: at(day, to) });
  const list = [block("a", 17, 9, 11), block("b", 18, 9, 10), block("w", 18, 14, 18, "work"), block("c", 19, 9, 10)];

  it("keeps work out of study totals", () => {
    const s = summarize(list, new Date(2026, 11, 17, 12), new Date(2026, 11, 19, 12), 4, at(19, 12));
    expect([s.study, s.work, s.activeDays]).toEqual([4 * 3_600_000, 4 * 3_600_000, 3]);
    expect(s.byHour[9]).toBe(3 * 3_600_000);
  });

  it("counts a streak, letting rest days through", () => {
    const gap = [block("a", 16, 9, 10), block("b", 18, 9, 10)];
    expect(streak(gap, 4, [], at(19, 12))).toBe(1);
    expect(streak(gap, 4, [new Date(at(17, 12)).getDay()], at(19, 12))).toBe(2);
  });

  it("finds week and month edges", () => {
    const [a, b] = periodDates("week", 0, new Date(2026, 11, 19));
    expect([a.getDate(), b.getDate()]).toEqual([14, 20]);
    expect(periodDates("month", 1, new Date(2026, 11, 19))[1].getDate()).toBe(30);
  });

  it("applies negative marking and billable rounding", () => {
    expect(score(60, 30, 2, 1 / 3)).toBe(100);
    expect(billable(16 * 60_000, 15)).toBe(30 * 60_000);
    expect(billable(16 * 60_000, 0)).toBe(16 * 60_000);
  });

  it("stops CSV text being run as a formula", () => {
    expect(csv([["=1+1", 'a "b"']])).toBe(`"'=1+1","a ""b"""`);
  });
});

describe("merging backups", () => {
  const block = (id: string, start: number, end: number): Session => ({ id, kind: "study", subjectId: null, start, end });

  it("adds only new blocks that don't double-count time", () => {
    const r = newSessions([block("a", 0, 10)], [block("a", 0, 10), block("b", 5, 15), block("c", 10, 20)]);
    expect([r.add.map((s) => s.id), r.skipped]).toEqual([["c"], 1]);
  });

  it("keeps your own item when both sides have it", () => {
    expect(unite([{ id: "1", v: "mine" }], [{ id: "1", v: "theirs" }, { id: "2", v: "new" }], (x) => x.id).map((x) => x.v)).toEqual(["mine", "new"]);
  });

  it("ignores unknown or wrongly typed settings", () => {
    expect(cleanSettings({ focusMin: "90", shortMin: 7, evil: 1, myMixes: {} })).toEqual({ shortMin: 7 });
  });

  it("still accepts a v1 backup", () => {
    expect(parseBackup(JSON.stringify({ app: "lampwick", version: 1, sessions: [], subjects: [], settings: {} })).kind).toBe("full");
  });
});
