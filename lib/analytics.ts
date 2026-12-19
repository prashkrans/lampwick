import { dayRange, formatDuration, overlapMs, totals } from "./time";
import type { Session, Subject } from "./types";

export const dayKey = (at: number) => {
  const d = new Date(at);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export type Period = "day" | "week" | "month" | "year" | "custom";

/** First and last calendar dates (at noon) of the period, `offset` periods back. */
export function periodDates(period: Exclude<Period, "custom">, offset: number, today: Date): [Date, Date] {
  const at = (y: number, m: number, d: number) => new Date(y, m, d, 12);
  const y = today.getFullYear(), m = today.getMonth(), d = today.getDate();
  if (period === "day") return [at(y, m, d - offset), at(y, m, d - offset)];
  if (period === "week") {
    const monday = d - ((today.getDay() + 6) % 7) - offset * 7;
    return [at(y, m, monday), at(y, m, monday + 6)];
  }
  if (period === "month") return [at(y, m - offset, 1), at(y, m - offset + 1, 0)];
  return [at(y - offset, 0, 1), at(y - offset, 11, 31)];
}

export interface Day { key: string; date: Date; study: number; rest: number; work: number }

export function summarize(sessions: Session[], first: Date, last: Date, startHour: number, now: number) {
  const days: Day[] = [];
  const bySubject: Record<string, number> = {};
  const byHour = Array<number>(24).fill(0);
  let from = 0, to = 0;
  for (const date = new Date(first); date <= last && days.length < 1100; date.setDate(date.getDate() + 1)) {
    const noon = new Date(date);
    noon.setHours(Math.max(12, startHour), 0, 0, 0);
    const [a, b] = dayRange(noon.getTime(), startHour);
    from ||= a;
    to = b;
    const t = totals(sessions, a, b, now);
    days.push({ key: dayKey(date.getTime()), date: new Date(date), study: t.study, rest: t.rest, work: t.work });
    for (const [id, ms] of Object.entries(t.bySubject)) if (ms) bySubject[id] = (bySubject[id] ?? 0) + ms;
  }
  const inRange = sessions.filter((s) => overlapMs(s, from, to, now) > 0);
  const rated: number[][] = Array.from({ length: 24 }, () => []);
  for (const s of inRange) {
    if (s.kind !== "study") continue;
    const end = Math.min(s.end ?? now, to);
    let at = Math.max(s.start, from);
    if (s.rating) rated[new Date(at).getHours()].push(s.rating);
    while (at < end) {
      const next = new Date(at);
      next.setMinutes(60, 0, 0);
      byHour[new Date(at).getHours()] += Math.min(end, next.getTime()) - at;
      at = next.getTime();
    }
  }
  const sum = (k: "study" | "rest" | "work") => days.reduce((n, d) => n + d[k], 0);
  const study = sum("study");
  const activeDays = days.filter((d) => d.study > 0).length;
  const ratings = rated.map((r) => (r.length ? r.reduce((a, b) => a + b, 0) / r.length : 0));
  return { days, sessions: inRange, bySubject, byHour, ratings, study, rest: sum("rest"), work: sum("work"),
    activeDays, average: activeDays ? study / activeDays : 0 };
}

export type Summary = ReturnType<typeof summarize>;

/** Days in a row with study. Chosen rest days don't break it, and neither does a today not yet started. */
export function streak(sessions: Session[], startHour: number, restDays: number[], now: number): number {
  const active = new Set<string>();
  for (const s of sessions) {
    if (s.kind !== "study") continue;
    active.add(dayKey(dayRange(s.start, startHour)[0]));
    active.add(dayKey(dayRange((s.end ?? now) - 1, startHour)[0]));
  }
  const date = new Date(dayRange(now, startHour)[0]);
  date.setHours(12);
  let count = 0;
  for (let i = 0; i < 3660; i++, date.setDate(date.getDate() - 1)) {
    if (active.has(dayKey(date.getTime()))) count++;
    else if (i > 0 && !restDays.includes(date.getDay())) break;
  }
  return count;
}

const hourName = (h: number) => `${h % 12 || 12} ${h < 12 ? "am" : "pm"}`;

/** Plain rules, no AI: every sentence comes straight from your own numbers. */
export function insights(now: Summary, before: Summary, subjects: Subject[], goalMs: number): string[] {
  const out: string[] = [];
  if (!now.study) return ["Record some study time and patterns will show up here."];
  // Compare a typical day, so a half-finished week isn't judged against a full one, and only when
  // the earlier period has enough days to mean something.
  if (before.activeDays >= Math.max(1, Math.min(3, before.days.length), Math.floor(before.days.length * 0.25))) {
    const change = Math.round(((now.average - before.average) / before.average) * 100);
    out.push(change === 0 ? "About the same study per active day as the period before." :
      `${Math.abs(change)}% ${change > 0 ? "more" : "less"} study per active day than the period before (${formatDuration(before.average)}).`);
  }
  const best = now.byHour.indexOf(Math.max(...now.byHour));
  out.push(`Your busiest hour starts at ${hourName(best)}.`);
  const rated = now.ratings.map((r, h) => [r, h]).filter(([r]) => r > 0).sort((a, b) => b[0] - a[0]);
  if (rated.length > 1) out.push(`You rate your focus highest around ${hourName(rated[0][1])} (${rated[0][0].toFixed(1)} of 5).`);
  const named = subjects.filter((s) => !s.archived);
  const missed = named.filter((s) => !now.bySubject[s.id]).map((s) => s.name);
  if (missed.length && missed.length < named.length && now.days.length >= 7) out.push(`Not touched in this period: ${missed.join(", ")}.`);
  const top = Object.entries(now.bySubject).sort((a, b) => b[1] - a[1])[0];
  if (top && top[1] / now.study > 0.5 && Object.keys(now.bySubject).length > 1) {
    out.push(`${subjects.find((s) => s.id === top[0])?.name ?? "One subject"} takes over half your time.`);
  }
  const share = now.rest / (now.study + now.rest);
  if (share > 0.25) out.push(`Breaks are ${Math.round(share * 100)}% of your timed hours. Worth a look.`);
  if (goalMs && now.days.length > 1) {
    out.push(`Daily goal met on ${now.days.filter((d) => d.study >= goalMs).length} of ${now.days.length} days.`);
  }
  return out;
}
