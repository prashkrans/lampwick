import { describe, expect, it } from "vitest";
import { newSessions, parseBackup } from "./backup";
import { insights, streak, summarize } from "./analytics";
import { dailyCsv, sessionsCsv } from "./export";
import { buttonStyle, BUTTON_STYLES, LOOK_COLORS, LOOKS, textOn } from "./look";
import { makeDemo } from "./synthetic";
import { THEMES } from "./themes";
import { totals } from "./time";
import { WALLS, wallById } from "./walls";
import { SOUNDS } from "./audio";

const now = new Date(2026, 11, 19, 21).getTime();
const demo = makeDemo(365, 42, now);
const year = () => summarize(demo.sessions, new Date(2025, 11, 20, 12), new Date(2026, 11, 19, 12), 4, now);

describe("a year of synthetic data", () => {
  it("is the same every time for the same seed", () => {
    expect(makeDemo(30, 7, now).sessions).toEqual(makeDemo(30, 7, now).sessions);
  });

  it("is large, never overlaps and never reaches into the future", () => {
    expect(demo.sessions.length).toBeGreaterThan(5000);
    for (let i = 1; i < demo.sessions.length; i++) expect(demo.sessions[i].start).toBeGreaterThanOrEqual(demo.sessions[i - 1].end!);
    expect(demo.sessions.at(-1)!.end!).toBeLessThanOrEqual(now);
  });

  it("has daily totals that add up to the overall totals", () => {
    const s = year();
    const all = totals(demo.sessions, 0, now, now);
    expect([s.study, s.rest, s.work]).toEqual([all.study, all.rest, all.work]);
    expect(Object.values(s.bySubject).reduce((a, b) => a + b)).toBe(s.study);
    expect(s.byHour.reduce((a, b) => a + b)).toBe(s.study);
    expect(s.days).toHaveLength(365);
    expect(streak(demo.sessions, 4, [0], now)).toBeGreaterThan(0);
  });

  it("doesn't compare against a period with hardly any data", () => {
    const at = (m: number, d: number, y = 2026) => new Date(y, m, d, 12);
    const thisYear = summarize(demo.sessions, at(0, 1), at(11, 31), 4, now);
    const lastYear = summarize(demo.sessions, at(0, 1, 2025), at(11, 31, 2025), 4, now);
    expect(insights(thisYear, lastYear, demo.subjects, 0).join(" ")).not.toMatch(/period before/);
    const week = summarize(demo.sessions, at(11, 7), at(11, 13), 4, now);
    const earlier = summarize(demo.sessions, at(10, 30), at(11, 6), 4, now);
    expect(insights(week, earlier, demo.subjects, 0).join(" ")).toMatch(/period before/);
  });

  it("summarises a year quickly", () => {
    const start = performance.now();
    year();
    expect(performance.now() - start).toBeLessThan(150);
  });

  it("exports one CSV row per day and per block", () => {
    expect(dailyCsv(year()).split("\r\n")).toHaveLength(366);
    expect(sessionsCsv(demo.sessions, demo.subjects, demo.extras.clients, now).split("\r\n")).toHaveLength(demo.sessions.length + 1);
  });

  it("is a valid backup that merges once and only once", () => {
    const data = parseBackup(JSON.stringify(demo));
    const first = newSessions([], data.sessions.slice(0, 400));
    expect([first.add.length, first.skipped]).toEqual([400, 0]);
    expect(newSessions(first.add, data.sessions.slice(0, 400)).add).toHaveLength(0);
  });
});

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

describe("themes and wallpapers", () => {
  it("offers at least 20 themes, four of them Liquid Glass, with unique ids", () => {
    expect(THEMES.length).toBeGreaterThanOrEqual(20);
    expect(THEMES.filter((t) => t.glass)).toHaveLength(4);
    expect(new Set(THEMES.map((t) => t.id)).size).toBe(THEMES.length);
  });

  it("only refers to wallpapers and sounds that exist", () => {
    const sounds = new Set(SOUNDS.map((s) => s.id));
    for (const t of THEMES) {
      expect(wallById(t.wall), t.name).toBeDefined();
      for (const id of Object.keys(t.mix.mix)) expect(sounds.has(id), `${t.name}: ${id}`).toBe(true);
    }
  });

  it.each(THEMES)("$name has readable text", (t) => {
    const c = t.colors;
    expect(contrast(c.text, c.card)).toBeGreaterThanOrEqual(7);
    expect(contrast(c.muted, c.card)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.accent, c.card)).toBeGreaterThanOrEqual(3);
    expect(contrast(textOn(c.accent), c.accent)).toBeGreaterThanOrEqual(4.5);
  });

  it("has at least 20 new wallpapers on top of v2, all categorised", () => {
    expect(WALLS.length).toBeGreaterThanOrEqual(40);
    expect(new Set(WALLS.map((w) => w.id)).size).toBe(WALLS.length);
    expect(WALLS.every((w) => w.category && w.css)).toBe(true);
  });
});

describe("looks and button styles", () => {
  const palettes = Object.entries(LOOK_COLORS).flatMap(([id, modes]) => Object.entries(modes).map(([mode, c]) => ({ name: `${id} ${mode}`, c })));

  it.each(palettes)("$name has readable text", ({ c }) => {
    expect(contrast(c.text, c.card)).toBeGreaterThanOrEqual(7);
    expect(contrast(c.muted, c.card)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.accent, c.card)).toBeGreaterThanOrEqual(3);
    expect(contrast(textOn(c.accent), c.accent)).toBeGreaterThanOrEqual(4.5);
  });

  it("gives every look a button style that exists", () => {
    const styles = BUTTON_STYLES.map((b) => b.id as string);
    for (const look of LOOKS) expect(styles).toContain(buttonStyle("auto", look.id));
    expect(buttonStyle("neon", "paper")).toBe("neon");
  });
});
