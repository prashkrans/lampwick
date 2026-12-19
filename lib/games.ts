/** Rules for the arcade, kept apart from the drawing so they can be tested. */
export type Rand = () => number;

export const shuffle = <T>(list: T[], rand: Rand = Math.random) =>
  list.map((v) => [rand(), v] as const).sort((a, b) => a[0] - b[0]).map(([, v]) => v);

export type Dir = "left" | "right" | "up" | "down";

/** Slides a 4×4 board (row by row, 0 is empty). Each tile merges at most once per move. */
export function slide2048(grid: number[], dir: Dir) {
  const next = Array<number>(16).fill(0);
  const moves: { from: number; to: number }[] = [];
  const merged: number[] = [];
  let gained = 0;
  for (let line = 0; line < 4; line++) {
    // Cell numbers along this line, starting from the edge the tiles are heading to.
    const cells = [0, 1, 2, 3].map((i) =>
      dir === "left" ? line * 4 + i : dir === "right" ? line * 4 + 3 - i : dir === "up" ? i * 4 + line : (3 - i) * 4 + line);
    let at = 0, open = false;
    for (const from of cells) {
      const v = grid[from];
      if (!v) continue;
      if (open && next[cells[at - 1]] === v) {
        const to = cells[at - 1];
        next[to] = v * 2; gained += v * 2; merged.push(to); moves.push({ from, to }); open = false;
      } else {
        const to = cells[at++];
        next[to] = v; moves.push({ from, to }); open = true;
      }
    }
  }
  return { grid: next, moves, merged, gained, changed: next.some((v, i) => v !== grid[i]) };
}

export const stuck2048 = (grid: number[]) =>
  (["left", "right", "up", "down"] as const).every((d) => !slide2048(grid, d).changed);

/** Adds a 2 (or now and then a 4) to an empty cell; returns where, or -1 if full. */
export function spawn2048(grid: number[], rand: Rand = Math.random) {
  const empty = grid.flatMap((v, i) => (v ? [] : [i]));
  if (!empty.length) return -1;
  const at = empty[Math.floor(rand() * empty.length)];
  grid[at] = rand() < 0.9 ? 2 : 4;
  return at;
}

export interface Cell { x: number; y: number }

/** One step of the snake (head first). Null means it hit a wall or itself. */
export function stepSnake(body: Cell[], dir: Cell, food: Cell, w: number, h: number) {
  const head = { x: body[0].x + dir.x, y: body[0].y + dir.y };
  const ate = head.x === food.x && head.y === food.y;
  const rest = ate ? body : body.slice(0, -1); // the tail moves out of the way unless it grows
  if (head.x < 0 || head.y < 0 || head.x >= w || head.y >= h || rest.some((c) => c.x === head.x && c.y === head.y)) return null;
  return { body: [head, ...rest], ate };
}

export interface Question { text: string; options: string[]; answer: string }

export function sumQuestion(rand: Rand = Math.random): Question {
  const n = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));
  const a = n(11, 99), b = n(3, 19);
  const right = a * b;
  const wrong = shuffle([right + 10, right - 10, right + b, right - b, right + a, right + 2, right - 2], rand);
  const options = shuffle([right, ...[...new Set(wrong)].filter((x) => x > 0 && x !== right).slice(0, 3)], rand);
  return { text: `${a} × ${b}`, options: options.map(String), answer: String(right) };
}

export const STATE_CAPITALS: [string, string][] = [
  ["Andhra Pradesh", "Amaravati"], ["Arunachal Pradesh", "Itanagar"], ["Assam", "Dispur"], ["Bihar", "Patna"],
  ["Chhattisgarh", "Raipur"], ["Goa", "Panaji"], ["Gujarat", "Gandhinagar"], ["Haryana", "Chandigarh"],
  ["Himachal Pradesh", "Shimla"], ["Jharkhand", "Ranchi"], ["Karnataka", "Bengaluru"], ["Kerala", "Thiruvananthapuram"],
  ["Madhya Pradesh", "Bhopal"], ["Maharashtra", "Mumbai"], ["Manipur", "Imphal"], ["Meghalaya", "Shillong"],
  ["Mizoram", "Aizawl"], ["Nagaland", "Kohima"], ["Odisha", "Bhubaneswar"], ["Punjab", "Chandigarh"],
  ["Rajasthan", "Jaipur"], ["Sikkim", "Gangtok"], ["Tamil Nadu", "Chennai"], ["Telangana", "Hyderabad"],
  ["Tripura", "Agartala"], ["Uttar Pradesh", "Lucknow"], ["Uttarakhand", "Dehradun"], ["West Bengal", "Kolkata"],
];

export function capitalQuestion(rand: Rand = Math.random): Question {
  const [state, capital] = STATE_CAPITALS[Math.floor(rand() * STATE_CAPITALS.length)];
  const others = [...new Set(STATE_CAPITALS.map(([, c]) => c))].filter((c) => c !== capital);
  return { text: `Capital of ${state}?`, options: shuffle([capital, ...shuffle(others, rand).slice(0, 3)], rand), answer: capital };
}
