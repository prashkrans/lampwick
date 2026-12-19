import Dexie, { type Table } from "dexie";
import { DEFAULT_SETTINGS, DEFAULT_SUBJECTS, DEFAULT_TIMER } from "./defaults";
import { type Action, reduce } from "./timer";
import type { Session, Settings, Subject, Timer } from "./types";

export interface Client { id: string; name: string; rate: number; archived: boolean }
export interface StoredFile { id: string; type: "photo" | "audio"; name: string; blob: Blob }
export interface Note { id: string; text: string }
export interface Revision { id: string; title: string; stage: number; due: string }
export interface DayEntry { plan: string; reflection: string; mood: number; sleep: string }
export interface TestRun {
  name: string; minutes: number; marks: number; negative: number;
  startedAt: number; sessionId: string; current: number; qStart: number;
  qMs: number[]; answered: boolean[]; flagged: boolean[];
  finishedAt: number | null;
}
export interface TestResult { id: string; name: string; date: number; spentMs: number; correct: number; wrong: number; score: number; max: number }

// Everything lives in this browser (IndexedDB). Nothing is sent anywhere.
class LampwickDB extends Dexie {
  sessions!: Table<Session, string>;
  kv!: Table<{ key: string; value: unknown }, string>;
  files!: Table<StoredFile, string>;
  constructor() {
    super("lampwick");
    this.version(1).stores({ sessions: "id, start", kv: "key" });
    this.version(2).stores({ sessions: "id, start", kv: "key", files: "id, type" });
  }
}

export const db = new LampwickDB();
export const newId = () => crypto.randomUUID();

export interface State {
  settings: Settings;
  subjects: Subject[];
  timer: Timer;
  sessions: Session[];
  clients: Client[];
  notes: Note[];
  revisions: Revision[];
  journal: Record<string, DayEntry>;
  test: TestRun | null;
  results: TestResult[];
}

export async function get<T>(key: string, fallback: T): Promise<T> {
  const row = await db.kv.get(key);
  return row ? (row.value as T) : fallback;
}
export const put = (key: string, value: unknown) => db.kv.put({ key, value });

/** Read, change and write one stored value without another tab slipping in between. */
export const update = <T>(key: string, fallback: T, change: (value: T) => T) =>
  db.transaction("rw", db.kv, async () => {
    await put(key, change(await get(key, fallback)));
  });

const readSettings = async (): Promise<Settings> => {
  const s = { ...DEFAULT_SETTINGS, ...(await get<Partial<Settings>>("settings", {})) };
  if ((s.motion as string) === "lively") s.motion = "showy"; // v1's name for it
  return s;
};
const readTimer = async (): Promise<Timer> => ({ ...DEFAULT_TIMER, ...(await get<Partial<Timer>>("timer", {})) });

export async function loadState(): Promise<State> {
  return {
    settings: await readSettings(),
    subjects: await get("subjects", DEFAULT_SUBJECTS),
    timer: await readTimer(),
    sessions: await db.sessions.orderBy("start").toArray(),
    clients: await get("clients", []),
    notes: await get("notes", []),
    revisions: await get("revisions", []),
    journal: await get("journal", {}),
    test: await get("test", null),
    results: await get("results", []),
  };
}

/** Changes only the given fields, so two quick edits can't overwrite each other. */
export const saveSettings = (patch: Partial<Settings>) =>
  db.transaction("rw", db.kv, async () => {
    await put("settings", { ...(await readSettings()), ...patch });
  });
export const saveSubjects = (value: Subject[]) => put("subjects", value);

async function closeSession(id: string, end: number) {
  const s = await db.sessions.get(id);
  if (!s) return;
  // Blocks under a second are accidental clicks.
  if (end - s.start < 1000) await db.sessions.delete(id);
  else await db.sessions.update(id, { end });
}

/** You can only be doing one thing at a time, so nothing is ever counted twice. */
async function closeOpenSessions(now: number) {
  for (const s of await db.sessions.filter((x) => x.end === null).toArray()) await closeSession(s.id, now);
}

async function assertNoTest() {
  const test = await get<TestRun | null>("test", null);
  if (test && test.finishedAt === null) throw new Error("A test is running. Finish it first.");
}

/** Run a timer action. The transaction stops two open tabs from recording the same time twice. */
export function dispatch(action: Action) {
  return db.transaction("rw", db.sessions, db.kv, async () => {
    const result = reduce(await readTimer(), await readSettings(), action, Date.now(), newId);
    for (const op of result.ops) {
      if (op.op === "close") await closeSession(op.id, op.end);
      else {
        await assertNoTest();
        await closeOpenSessions(op.session.start);
        await db.sessions.add(op.session);
      }
    }
    await put("timer", result.timer);
    return result;
  });
}

export function startWork(clientId: string) {
  return db.transaction("rw", db.sessions, db.kv, async () => {
    await assertNoTest();
    await dispatch({ type: "pause" });
    const now = Date.now();
    await closeOpenSessions(now);
    await db.sessions.add({ id: newId(), kind: "work", subjectId: null, clientId, start: now, end: null });
  });
}

export const stopSession = (id: string) => db.transaction("rw", db.sessions, () => closeSession(id, Date.now()));

export function startTest(name: string, minutes: number, questions: number, marks: number, negative: number) {
  return db.transaction("rw", db.sessions, db.kv, async () => {
    await assertNoTest();
    await dispatch({ type: "pause" });
    const now = Date.now();
    await closeOpenSessions(now);
    const sessionId = newId();
    const { subjectId } = await readTimer();
    await db.sessions.add({ id: sessionId, kind: "study", subjectId, topic: `Test: ${name}`, test: true, start: now, end: null });
    const blank = <T>(v: T) => Array<T>(questions).fill(v);
    const run: TestRun = { name, minutes, marks, negative, startedAt: now, sessionId, current: 0, qStart: now,
      qMs: blank(0), answered: blank(false), flagged: blank(false), finishedAt: null };
    await put("test", run);
  });
}

/** Change the running test, first banking the time spent on the current question. */
export function updateTest(change: (run: TestRun) => TestRun) {
  return db.transaction("rw", db.kv, async () => {
    const run = await get<TestRun | null>("test", null);
    if (!run || run.finishedAt !== null) return;
    const now = Date.now();
    const qMs = [...run.qMs];
    qMs[run.current] += Math.max(0, Math.min(now, run.startedAt + run.minutes * 60_000) - run.qStart);
    await put("test", change({ ...run, qMs, qStart: now }));
  });
}

export function finishTest() {
  return db.transaction("rw", db.sessions, db.kv, async () => {
    const run = await get<TestRun | null>("test", null);
    if (!run || run.finishedAt !== null) return;
    const end = Math.min(Date.now(), run.startedAt + run.minutes * 60_000);
    await updateTest((r) => ({ ...r, finishedAt: end }));
    await closeSession(run.sessionId, end);
  });
}
