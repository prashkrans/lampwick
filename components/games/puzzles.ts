import * as THREE from "three";
import { capitalQuestion, type Dir, type Question, shuffle, slide2048, spawn2048, stuck2048, sumQuestion } from "@/lib/games";
import { textTexture } from "../three/stage";
import { box, idOf, label, type Make, relabel, solid } from "./types";

const SYMBOLS = ["🌿", "🪔", "📚", "🌙", "☕", "🦚", "🌸", "⭐"];

export const memory: Make = (stage, api, c) => {
  stage.camera.position.set(0, -1.5, 15.5);
  stage.camera.lookAt(0, 0, 0);
  const cards = shuffle([...SYMBOLS, ...SYMBOLS]).map((symbol, i) => {
    const edge = solid(c.border);
    const back = solid(c.accent);
    const face = solid("#ffffff", { map: textTexture(symbol, { bg: c.card, size: 150 }) });
    const mesh = box(2, 2, 0.22, [edge, edge, edge, edge, back, face]);
    mesh.position.set(((i % 4) - 1.5) * 2.25, (1.5 - Math.floor(i / 4)) * 2.25, 0);
    mesh.userData.id = i;
    stage.scene.add(mesh);
    return { mesh, symbol, up: false, done: false };
  });
  let open: number[] = [], wait = 0, moves = 0, found = 0;
  api.status("Find the 8 pairs.");
  return {
    tap(at) {
      const i = idOf(stage.hit(at)?.object);
      if (i === null || open.length === 2 || cards[i].up) return;
      cards[i].up = true;
      open.push(i);
      if (open.length === 2) { moves++; wait = 0.7; api.status(`${moves} moves`); }
    },
    update(dt) {
      for (const card of cards) {
        card.mesh.rotation.y += ((card.up ? Math.PI : 0) - card.mesh.rotation.y) * Math.min(1, dt * 12);
        card.mesh.position.z += ((card.done ? 0.5 : 0) - card.mesh.position.z) * Math.min(1, dt * 6);
      }
      if (open.length !== 2 || (wait -= dt) > 0) return;
      const [a, b] = open.map((i) => cards[i]);
      if (a.symbol === b.symbol) {
        a.done = b.done = true;
        found++;
        const points = Math.max(10, 100 - Math.max(0, moves - 8) * 5);
        if (found === 8) { api.score(points); api.over(`All pairs found in ${moves} moves.`); }
      } else a.up = b.up = false;
      open = [];
    },
  };
};

/** Sixty seconds of multiple choice, answered by clicking a block. */
const quiz = (ask: () => Question, title: string): Make => (stage, api, c) => {
  stage.camera.position.set(0, 0, 15.5);
  const heading = label(title, c.text, 12, 1.9);
  heading.position.y = 3;
  stage.scene.add(heading);
  const blocks = [0, 1, 2, 3].map((i) => {
    const group = new THREE.Group();
    const body = solid(c.accent);
    group.add(box(5.6, 1.9, 0.7, body));
    const text = label(" ", c.onAccent, 5.4, 1.35);
    text.position.z = 0.36;
    group.add(text);
    group.position.set(i % 2 ? 3.1 : -3.1, i < 2 ? 0 : -2.5, 0);
    group.userData.id = i;
    stage.scene.add(group);
    return { group, body, text };
  });
  let question = ask(), score = 0, left = 60, started = false, shown = 60, wait = 0, done = false, t = 0;
  const show = () => {
    relabel(heading, question.text, c.text);
    blocks.forEach((b, i) => { relabel(b.text, question.options[i], c.onAccent); b.body.color.set(c.accent); });
  };
  api.status("Click a block to start the 60 seconds.");
  const answer = (i: number) => {
    if (done || wait > 0) return;
    if (!started) { started = true; show(); api.status("60 s left · keys 1–4 work too"); return; }
    const right = question.options[i] === question.answer;
    if (right) api.score(++score);
    blocks[i].body.color.set(right ? "#1a9c5b" : "#d03a4f");
    blocks[question.options.indexOf(question.answer)].body.color.set("#1a9c5b");
    wait = right ? 0.25 : 1.1;
  };
  blocks.forEach((b, i) => relabel(b.text, i === 0 ? "Start" : "…", c.onAccent));
  return {
    tap(at) { const i = idOf(stage.hit(at)?.object); if (i !== null) answer(i); },
    key(code) {
      const i = ["Digit1", "Digit2", "Digit3", "Digit4"].indexOf(code);
      if (i >= 0) answer(i);
      return i >= 0;
    },
    update(dt) {
      t += dt;
      blocks.forEach((b, i) => { b.group.rotation.x = Math.sin(t * 1.3 + i) * 0.07; b.group.rotation.y = Math.sin(t + i * 2) * 0.09; });
      if (!started || done) return;
      left -= dt;
      if (wait > 0 && (wait -= dt) <= 0) { question = ask(); show(); }
      if (Math.ceil(left) !== shown) api.status(`${Math.max(0, (shown = Math.ceil(left)))} s left · keys 1–4 work too`);
      if (left <= 0) { done = true; api.over(`Time. ${score} right.`); }
    },
  };
};

export const sums = quiz(sumQuestion, "Quick sums");
export const capitals = quiz(capitalQuestion, "State capitals");

export const simon: Make = (stage, api, c) => {
  stage.camera.position.set(0, -6, 13);
  stage.camera.lookAt(0, 0, 0);
  const pads = ["#1fb36b", "#e0455e", "#e9b21f", "#2f7df0"].map((color, i) => {
    const material = solid(color, { emissive: new THREE.Color(color), emissiveIntensity: 0.05 });
    const mesh = box(4, 4, 1, material);
    mesh.position.set(i % 2 ? 2.2 : -2.2, i < 2 ? 2.2 : -2.2, 0);
    mesh.userData.id = i;
    stage.scene.add(mesh);
    return { mesh, material, lit: 0 };
  });
  let audio: AudioContext | null = null;
  const beep = (i: number) => {
    audio ??= new AudioContext();
    const tone = audio.createOscillator(), gain = audio.createGain();
    tone.frequency.value = [330, 415, 494, 622][i];
    gain.gain.setValueAtTime(0.12, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.35);
    tone.connect(gain).connect(audio.destination);
    tone.start();
    tone.stop(audio.currentTime + 0.36);
  };
  const flash = (i: number) => { pads[i].lit = 0.35; beep(i); };
  const sequence: number[] = [];
  let state: "ready" | "show" | "play" | "done" = "ready", at = 0, wait = 0;
  const grow = () => {
    sequence.push(Math.floor(Math.random() * 4));
    state = "show"; at = 0; wait = 0.8;
    api.status(`Watch… ${sequence.length} in a row`);
  };
  const press = (i: number) => {
    if (state === "ready") return grow();
    if (state !== "play") return;
    flash(i);
    if (sequence[at] !== i) { state = "done"; return api.over(`Wrong pad. You repeated ${sequence.length - 1}.`); }
    if (++at === sequence.length) { api.score(sequence.length); grow(); }
  };
  api.status("Click any pad to start. Repeat the pattern.");
  return {
    tap(p) { const i = idOf(stage.hit(p)?.object); if (i !== null) press(i); },
    key(code) {
      const i = ["Digit1", "Digit2", "Digit3", "Digit4"].indexOf(code);
      if (i >= 0) press(i);
      return i >= 0;
    },
    update(dt) {
      for (const pad of pads) {
        pad.lit = Math.max(0, pad.lit - dt);
        pad.material.emissiveIntensity = pad.lit ? 0.9 : 0.05;
        pad.mesh.position.z += ((pad.lit ? -0.4 : 0) - pad.mesh.position.z) * Math.min(1, dt * 18);
      }
      if (state !== "show" || (wait -= dt) > 0) return;
      if (at < sequence.length) { flash(sequence[at++]); wait = 0.55; }
      else { state = "play"; at = 0; api.status(`Your turn: ${sequence.length}`); }
    },
    dispose() { void audio?.close(); },
  };
};

const TILE_COLORS = ["#8a8fa3", "#5b6ee1", "#3f8fd8", "#2aa3a3", "#2f9e6b", "#6f9a2f", "#b08a1c", "#c96a22", "#cc4b3a", "#b83a6e", "#8a43b5"];

export const twenty48: Make = (stage, api, c) => {
  stage.camera.position.set(0, -4, 14.5);
  stage.camera.lookAt(0, 0, 0);
  const place = (i: number) => new THREE.Vector3(((i % 4) - 1.5) * 2.35, (1.5 - Math.floor(i / 4)) * 2.35, 0);
  for (let i = 0; i < 16; i++) {
    const socket = box(2.15, 2.15, 0.2, solid(c.border, { transparent: true, opacity: 0.55 }));
    socket.position.copy(place(i)).setZ(-0.45);
    stage.scene.add(socket);
  }
  const tile = (value: number, i: number) => {
    const color = TILE_COLORS[Math.min(Math.log2(value) - 1, TILE_COLORS.length - 1)];
    const side = solid(color);
    const front = solid("#ffffff", { map: textTexture(String(value), { bg: color, size: 120 }) });
    const mesh = box(2.05, 2.05, 0.6, [side, side, side, side, front, side]);
    mesh.position.copy(place(i));
    stage.scene.add(mesh);
    return mesh;
  };
  const drop = (mesh: THREE.Mesh) => {
    stage.scene.remove(mesh);
    mesh.geometry.dispose();
    for (const m of mesh.material as THREE.MeshStandardMaterial[]) { m.map?.dispose(); m.dispose(); }
  };
  let grid = Array<number>(16).fill(0), tiles = Array<THREE.Mesh | null>(16).fill(null), score = 0, done = false;
  let slide: { list: { mesh: THREE.Mesh; to: THREE.Vector3 }[]; t: number; then: () => void } | null = null;
  const add = () => {
    const i = spawn2048(grid);
    if (i < 0) return;
    tiles[i] = tile(grid[i], i);
    tiles[i]!.scale.setScalar(0.2);
  };
  add(); add();
  api.status("Arrow keys or WASD. Or click on the side to push towards.");
  const push = (dir: Dir) => {
    if (done || slide) return;
    const result = slide2048(grid, dir);
    if (!result.changed) return;
    const old = tiles;
    slide = {
      t: 0,
      list: result.moves.map(({ from, to }) => ({ mesh: old[from]!, to: place(to) })),
      then() {
        for (const mesh of old) if (mesh) drop(mesh);
        grid = result.grid;
        tiles = grid.map((v, i) => (v ? tile(v, i) : null));
        for (const i of result.merged) tiles[i]!.scale.setScalar(1.25);
        add();
        api.score((score += result.gained));
        if (stuck2048(grid)) { done = true; api.over(`No moves left. ${score} points.`); }
      },
    };
  };
  return {
    key(code) {
      const dir = ({ ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down" } as Record<string, Dir>)[code];
      if (dir) push(dir);
      return !!dir;
    },
    tap(at) { push(Math.abs(at.x) > Math.abs(at.y) ? (at.x > 0 ? "right" : "left") : at.y > 0 ? "up" : "down"); },
    update(dt) {
      for (const mesh of tiles) if (mesh) mesh.scale.setScalar(mesh.scale.x + (1 - mesh.scale.x) * Math.min(1, dt * 14));
      if (!slide) return;
      slide.t += dt;
      for (const s of slide.list) s.mesh.position.lerp(s.to, Math.min(1, dt * 22));
      if (slide.t > 0.13) { const { then } = slide; slide = null; then(); }
    },
  };
};
