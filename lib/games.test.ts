import { describe, expect, it } from "vitest";
import { capitalQuestion, slide2048, spawn2048, STATE_CAPITALS, stepSnake, stuck2048, sumQuestion } from "./games";

const row = (...r: number[]) => [...r, ...Array(12).fill(0)];

describe("2048", () => {
  it("merges each tile once", () => {
    expect(slide2048(row(2, 2, 2, 2), "left").grid.slice(0, 4)).toEqual([4, 4, 0, 0]);
    expect(slide2048(row(4, 4, 8, 0), "left").grid.slice(0, 4)).toEqual([8, 8, 0, 0]);
    expect(slide2048(row(2, 2, 2, 0), "right").grid.slice(0, 4)).toEqual([0, 0, 2, 4]);
  });
  it("slides columns and reports no change", () => {
    expect(slide2048(row(2, 4, 0, 0), "down").grid.slice(12)).toEqual([2, 4, 0, 0]);
    expect(slide2048(row(2, 4, 0, 0), "up").changed).toBe(false);
  });
  it("knows a stuck board and fills empty cells only", () => {
    const full = [2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2];
    expect(stuck2048(full)).toBe(true);
    expect(spawn2048([...full])).toBe(-1);
  });
});

describe("snake", () => {
  const body = [{ x: 2, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 0 }];
  it("grows on food and dies on walls", () => {
    expect(stepSnake(body, { x: 1, y: 0 }, { x: 3, y: 0 }, 5, 5)?.body).toHaveLength(4);
    expect(stepSnake(body, { x: 0, y: -1 }, { x: 4, y: 4 }, 5, 5)).toBeNull();
  });
  it("may follow its own tail", () => {
    const loop = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }];
    expect(stepSnake(loop, { x: 0, y: 1 }, { x: 4, y: 4 }, 5, 5)).not.toBeNull();
  });
});

describe("quizzes", () => {
  it("offers four different options including the answer", () => {
    for (let i = 0; i < 300; i++) for (const q of [sumQuestion(), capitalQuestion()]) {
      expect(new Set(q.options).size).toBe(4);
      expect(q.options).toContain(q.answer);
    }
  });
  it("covers all 28 states", () => expect(new Set(STATE_CAPITALS.map(([s]) => s)).size).toBe(28));
});
