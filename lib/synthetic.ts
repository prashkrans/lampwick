// Makes realistic practice data for testing: a UPSC student who also does hourly work.
// Only type imports here, so `node` can run this file directly.
import type { Session } from "./types";

export function makeDemo(days: number, seed: number, now: number) {
  let state = seed >>> 0 || 1;
  const random = () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296; };
  const between = (a: number, b: number) => a + random() * (b - a);
  const pick = <T,>(list: T[]) => list[Math.floor(random() * list.length)];
  const MIN = 60_000;
  let n = 0;
  const id = (p: string) => `demo-${p}-${++n}`;

  const subjects = ["GS 1", "GS 2", "GS 3", "GS 4", "CSAT", "Essay", "Optional"].map((name) => ({ id: name.toLowerCase().replace(/\s+/g, "-"), name, archived: false }));
  const topics: Record<string, string[]> = {
    "gs-1": ["Modern History", "Indian Society", "Geomorphology"], "gs-2": ["Federalism", "Parliament", "Fundamental Rights"],
    "gs-3": ["Inflation", "Biodiversity", "Internal Security"], "gs-4": ["Probity", "Case Studies"], csat: ["Reasoning", "Comprehension"],
    essay: ["Essay practice"], optional: ["Sociology: Thinkers", "Sociology: Methods"],
  };
  const clients = [{ id: "demo-c1", name: "Northwind Research", rate: 650, archived: false }, { id: "demo-c2", name: "Bluefin Tutors", rate: 500, archived: false }];
  const sessions: Session[] = [];
  const journal: Record<string, { plan: string; reflection: string; mood: number; sleep: string }> = {};

  for (let back = days - 1; back >= 0; back--) {
    const date = new Date(now);
    date.setDate(date.getDate() - back);
    date.setHours(between(5.5, 7.5), Math.floor(between(0, 60)), 0, 0);
    const restDay = random() < 0.07;
    let at = date.getTime();
    // Hours grow as the exam gets nearer.
    const target = restDay ? 0 : between(6, 9) + (1 - back / days) * between(2, 5);
    let studied = 0;
    let round = 0;
    const workDay = date.getDay() !== 0 && random() < 0.55;
    let worked = false;
    const add = (kind: Session["kind"], length: number, extra: Partial<Session> = {}) => {
      const end = Math.round(at + length * MIN);
      if (end > now) return false;
      sessions.push({ id: id("s"), kind, subjectId: null, start: Math.round(at), end, ...extra });
      at = end;
      return true;
    };
    while (studied < target * 60 && new Date(at).getDate() === date.getDate()) {
      if (workDay && !worked && studied > target * 30) {
        worked = true;
        if (!add("work", between(90, 210), { clientId: pick(clients).id })) break;
        at += between(10, 30) * MIN;
        continue;
      }
      const subject = pick(subjects).id;
      const length = pick([25, 50, 50, 50, 90]) * between(0.85, 1);
      if (!add("study", length, { subjectId: subject, topic: pick(topics[subject]), rating: random() < 0.6 ? Math.ceil(between(1.5, 5)) : undefined })) break;
      studied += length;
      const long = ++round % 3 === 0;
      if (!add("break", long ? between(20, 50) : between(5, 12))) break;
      at += between(0, 8) * MIN;
    }
    if (random() < 0.75) {
      const key = new Date(date).toLocaleDateString("sv");
      journal[key] = { plan: pick(["Finish polity revision.", "Two answer-writing sets.", "Current affairs, then sociology.", "Mock test and review."]),
        reflection: restDay ? "Took the day off." : pick(["Solid day.", "Lost focus after lunch.", "Answer writing went better.", "Slow start, good finish."]),
        mood: Math.ceil(between(1, 5)), sleep: String(Math.round(between(5.5, 8) * 2) / 2) };
    }
  }

  const results = Array.from({ length: Math.floor(days / 9) }, (_, i) => {
    const correct = Math.round(between(35, 72)), wrong = Math.round(between(8, 25));
    return { id: id("r"), name: "Prelims GS", date: now - i * 9 * 86_400_000 - 3_600_000, spentMs: Math.round(between(95, 120)) * MIN,
      correct, wrong, score: Math.round((correct * 2 - wrong * (2 / 3)) * 100) / 100, max: 200 };
  });
  const revisions = ["Preamble", "Monetary policy", "Ethics thinkers", "Monsoon", "Panchayati Raj", "Green Revolution"].map((title, i) =>
    ({ id: id("v"), title, stage: i % 4, due: new Date(now + (i - 2) * 86_400_000).toLocaleDateString("sv") }));
  const notes = ["Pay the library fee", "Ask about the test series"].map((text) => ({ id: id("n"), text }));
  const exam = new Date(now);
  exam.setDate(exam.getDate() + 157);

  return {
    app: "lampwick", version: 2, kind: "full" as const, subjects, sessions,
    settings: { tourDone: true, dailyGoalMin: 600, examName: "UPSC Prelims", examDate: exam.toLocaleDateString("sv"), examHours: 5200, restDays: [0] },
    extras: { journal, results, revisions, notes, clients },
    files: [],
  };
}
