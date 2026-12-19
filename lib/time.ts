import type { Session } from "./types";

/** The "study day" containing `at`. With startHour 4, 2 am still belongs to the previous day. */
export function dayRange(at: number, startHour: number): [number, number] {
  const start = new Date(at);
  if (start.getHours() < startHour) start.setDate(start.getDate() - 1);
  start.setHours(startHour, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return [start.getTime(), end.getTime()];
}

/** How much of a session falls inside [from, to). */
export function overlapMs(s: Session, from: number, to: number, now: number): number {
  return Math.max(0, Math.min(s.end ?? now, to) - Math.max(s.start, from));
}

export function totals(sessions: Session[], from: number, to: number, now: number) {
  let study = 0;
  let rest = 0;
  let work = 0;
  const bySubject: Record<string, number> = {};
  for (const s of sessions) {
    const ms = overlapMs(s, from, to, now);
    if (s.kind === "break") rest += ms;
    else if (s.kind === "work") work += ms;
    else {
      study += ms;
      const key = s.subjectId ?? "";
      bySubject[key] = (bySubject[key] ?? 0) + ms;
    }
  }
  return { study, rest, work, bySubject };
}

/** Returns a message if a hand-entered block is invalid, otherwise null. */
export function checkEntry(entry: Session, others: Session[], now: number): string | null {
  const end = entry.end;
  if (!Number.isFinite(entry.start) || end === null || !Number.isFinite(end)) return "Enter both a start and an end time.";
  if (end <= entry.start) return "The end must be after the start.";
  if (end > now) return "The end can't be in the future.";
  const clash = others.some((o) => o.id !== entry.id && entry.start < (o.end ?? now) && end > o.start);
  return clash ? "This overlaps another entry, which would count the same time twice." : null;
}

export function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = String(Math.floor((total % 3600) / 60)).padStart(2, "0");
  const s = String(total % 60).padStart(2, "0");
  return h ? `${h}:${m}:${s}` : `${m}:${s}`;
}

export function formatDuration(ms: number): string {
  const minutes = Math.floor(Math.max(0, ms) / 60000);
  const h = Math.floor(minutes / 60);
  return h ? `${h}h ${minutes % 60}m` : `${minutes}m`;
}
