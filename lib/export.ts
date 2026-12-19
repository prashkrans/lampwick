import type { Summary } from "./analytics";
import type { Client } from "./db";
import { formatDuration } from "./time";
import type { Session, Subject } from "./types";

/** Quotes each cell, and stops spreadsheet apps from running text as a formula. */
export function csv(rows: (string | number)[][]): string {
  return rows.map((row) => row.map((cell) => {
    let text = String(cell);
    if (typeof cell === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
  }).join(",")).join("\r\n");
}

export function download(name: string, content: Blob | string, type = "text/csv;charset=utf-8") {
  const url = URL.createObjectURL(typeof content === "string" ? new Blob([content], { type }) : content);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const minutes = (ms: number) => Math.round(ms / 6000) / 10;

export const dailyCsv = (s: Summary) =>
  csv([["date", "study_minutes", "break_minutes", "work_minutes"], ...s.days.map((d) => [d.key, minutes(d.study), minutes(d.rest), minutes(d.work)])]);

export const sessionsCsv = (sessions: Session[], subjects: Subject[], clients: Client[], now: number) =>
  csv([["start", "end", "type", "subject_or_client", "topic", "minutes", "focus_rating"],
    ...sessions.map((s) => [
      new Date(s.start).toLocaleString("sv"), s.end ? new Date(s.end).toLocaleString("sv") : "", s.kind,
      (s.kind === "work" ? clients.find((c) => c.id === s.clientId)?.name : subjects.find((x) => x.id === s.subjectId)?.name) ?? "",
      s.topic ?? "", minutes((s.end ?? now) - s.start), s.rating ?? "",
    ])]);

/** Draws the report as a picture you can save or share. */
export function reportImage(title: string, s: Summary, subjects: Subject[], accent: string): Promise<Blob> {
  const canvas = document.createElement("canvas");
  const rows = Object.entries(s.bySubject).sort((a, b) => b[1] - a[1]).slice(0, 10);
  canvas.width = 1200;
  canvas.height = 620 + rows.length * 44;
  const c = canvas.getContext("2d")!;
  const text = (t: string, x: number, y: number, size = 24, color = "#1f2328", weight = 400) => {
    c.font = `${weight} ${size}px system-ui, sans-serif`;
    c.fillStyle = color;
    c.fillText(t, x, y);
  };
  c.fillStyle = "#ffffff";
  c.fillRect(0, 0, canvas.width, canvas.height);
  text("Lampwick", 60, 70, 24, "#62666d");
  text(title, 60, 120, 40, "#1f2328", 700);
  [["Study", s.study], ["Daily average", s.average], ["Breaks", s.rest], ["Work", s.work]].forEach(([label, ms], i) => {
    text(label as string, 60 + i * 270, 180, 20, "#62666d");
    text(formatDuration(ms as number), 60 + i * 270, 225, 38, "#1f2328", 600);
  });
  const max = Math.max(1, ...s.days.map((d) => d.study));
  const slot = 1080 / s.days.length;
  c.fillStyle = accent;
  s.days.forEach((d, i) => {
    const h = (d.study / max) * 200;
    c.fillRect(60 + i * slot + slot * 0.15, 480 - h, Math.max(1, slot * 0.7), h);
  });
  c.fillStyle = "#dedbd4";
  c.fillRect(60, 480, 1080, 1);
  text(s.days[0].key, 60, 510, 18, "#62666d");
  text(s.days[s.days.length - 1].key, 1030, 510, 18, "#62666d");
  text(`Tallest bar: ${formatDuration(max)}`, 60, 260, 18, "#62666d");
  rows.forEach(([id, ms], i) => {
    const y = 570 + i * 44;
    text(subjects.find((x) => x.id === id)?.name ?? "No subject", 60, y + 18, 20);
    c.fillStyle = accent;
    c.fillRect(320, y, (ms / rows[0][1]) * 680, 22);
    text(formatDuration(ms), 1020, y + 18, 20);
  });
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't draw the image."))), "image/png"));
}
