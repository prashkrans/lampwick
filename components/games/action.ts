import * as THREE from "three";
import { type Cell, stepSnake } from "@/lib/games";
import { ARROWS, box, idOf, type Make, solid } from "./types";

export const whack: Make = (stage, api, c) => {
  stage.camera.position.set(0, -5, 14);
  stage.camera.lookAt(0, 0, 0);
  const holes = Array.from({ length: 9 }, (_, i) => {
    const at = new THREE.Vector3(((i % 3) - 1) * 3.4, (1 - Math.floor(i / 3)) * 3, 0);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.16, 12, 36), solid(c.accent));
    ring.position.copy(at);
    const idea = new THREE.Mesh(new THREE.SphereGeometry(0.85, 24, 18), solid("#ffc53d", { emissive: new THREE.Color("#8a5a00") }));
    const distraction = new THREE.Mesh(new THREE.OctahedronGeometry(1), solid("#e0455e", { emissive: new THREE.Color("#4a0010") }));
    for (const m of [idea, distraction]) { m.position.copy(at); m.scale.setScalar(0); m.userData.id = i; stage.scene.add(m); }
    stage.scene.add(ring);
    return { idea, distraction, up: 0, bad: false };
  });
  let score = 0, left = 30, shown = 30, next = 0, started = false, done = false;
  api.status("Click to start. Catch the golden ideas, leave the red distractions.");
  return {
    tap(at) {
      if (done) return;
      if (!started) { started = true; return; }
      const meshes = holes.flatMap((h) => (h.up > 0 ? [h.bad ? h.distraction : h.idea] : []));
      const i = idOf(stage.hit(at, meshes)?.object);
      if (i === null) return;
      score = Math.max(0, score + (holes[i].bad ? -3 : 1));
      holes[i].up = 0;
      api.score(score);
    },
    update(dt) {
      for (const hole of holes) {
        hole.up = Math.max(0, hole.up - dt);
        for (const [mesh, on] of [[hole.idea, !hole.bad], [hole.distraction, hole.bad]] as const) {
          mesh.scale.setScalar(mesh.scale.x + ((on && hole.up > 0 ? 1 : 0) - mesh.scale.x) * Math.min(1, dt * 16));
          mesh.rotation.z += dt;
        }
      }
      if (!started || done) return;
      left -= dt;
      if ((next -= dt) <= 0) {
        const free = holes.filter((h) => h.up === 0);
        const hole = free[Math.floor(Math.random() * free.length)];
        if (hole) { hole.bad = Math.random() < 0.25; hole.up = 0.75 + Math.random() * 0.5; }
        next = 0.3 + (left / 30) * 0.4;
      }
      if (Math.ceil(left) !== shown) api.status(`${Math.max(0, (shown = Math.ceil(left)))} s left`);
      if (left <= 0) { done = true; for (const h of holes) h.up = 0; api.over(`Time. ${score} points.`); }
    },
  };
};

export const stack: Make = (stage, api, c) => {
  const base = new THREE.Color(c.accent).getHSL({ h: 0, s: 0, l: 0 });
  const block = (w: number, d: number, level: number) => {
    const mesh = box(w, 0.8, d, solid(new THREE.Color().setHSL((base.h + level * 0.025) % 1, Math.max(0.45, base.s), 0.58)));
    mesh.position.y = level * 0.8;
    stage.scene.add(mesh);
    return mesh;
  };
  let top = block(5, 5, 0), level = 0, done = false, moving: THREE.Mesh | null = null, way = 1, axis: "x" | "z" = "x";
  const falling: THREE.Mesh[] = [];
  const size = (m: THREE.Mesh) => (m.geometry as THREE.BoxGeometry).parameters;
  const launch = () => {
    axis = level % 2 ? "z" : "x";
    moving = block(size(top).width, size(top).depth, level + 1);
    moving.position.x = top.position.x;
    moving.position.z = top.position.z;
    moving.position[axis] = -7;
    way = 1;
  };
  const drop = () => {
    if (done) return;
    if (!moving) return launch();
    const length = axis === "x" ? size(top).width : size(top).depth;
    const off = moving.position[axis] - top.position[axis];
    const keep = length - Math.abs(off);
    if (keep <= 0) { done = true; falling.push(moving); moving = null; return api.over(`Missed. ${level} floors.`); }
    const placed = Math.abs(off) < 0.18 ? length : keep; // close enough counts as perfect
    const w = axis === "x" ? placed : size(top).width, d = axis === "z" ? placed : size(top).depth;
    const fixed = block(w, d, level + 1);
    fixed.position.x = top.position.x;
    fixed.position.z = top.position.z;
    if (placed !== length) {
      fixed.position[axis] += off / 2;
      const cut = block(axis === "x" ? Math.abs(off) : w, axis === "z" ? Math.abs(off) : d, level + 1);
      cut.position.x = fixed.position.x;
      cut.position.z = fixed.position.z;
      cut.position[axis] = fixed.position[axis] + Math.sign(off) * (placed + Math.abs(off)) / 2;
      falling.push(cut);
    }
    stage.scene.remove(moving);
    top = fixed;
    api.score(++level);
    launch();
  };
  const look = () => { stage.camera.position.set(11, level * 0.8 + 10, 11); stage.camera.lookAt(0, level * 0.8 - 1, 0); };
  look();
  api.status("Click or press Space to drop each block on the tower.");
  return {
    tap: drop,
    key(code) { if (code === "Space") drop(); return code === "Space"; },
    update(dt) {
      if (moving) {
        moving.position[axis] += way * dt * Math.min(5 + level * 0.25, 12);
        if (Math.abs(moving.position[axis]) > 7) way = -Math.sign(moving.position[axis]);
      }
      for (const piece of falling) { piece.position.y -= dt * 12; piece.rotation.z += dt * 2; }
      stage.camera.position.y += (level * 0.8 + 10 - stage.camera.position.y) * Math.min(1, dt * 5);
      stage.camera.lookAt(0, stage.camera.position.y - 11, 0);
    },
  };
};

export const snake: Make = (stage, api, c) => {
  const W = 15, H = 11;
  stage.camera.position.set(0, -6, 14);
  stage.camera.lookAt(0, -0.3, 0);
  const at = (p: Cell) => new THREE.Vector3((p.x - (W - 1) / 2) * 0.85, (p.y - (H - 1) / 2) * 0.85, 0);
  const floor = box(W * 0.85 + 0.2, H * 0.85 + 0.2, 0.2, solid(c.card));
  floor.position.z = -0.5;
  stage.scene.add(floor);
  const geometry = new THREE.BoxGeometry(0.78, 0.78, 0.7);
  const skin = solid(c.accent), head = solid(c.accent2);
  const parts: THREE.Mesh[] = [];
  const apple = new THREE.Mesh(new THREE.SphereGeometry(0.4, 20, 16), solid("#e0455e"));
  stage.scene.add(apple);
  let body: Cell[] = [{ x: 4, y: 5 }, { x: 3, y: 5 }, { x: 2, y: 5 }];
  let dir = { x: 1, y: 0 }, food = { x: 10, y: 5 }, wait = 0, score = 0, started = false, done = false;
  const turns: Cell[] = [];
  const paint = () => {
    body.forEach((p, i) => {
      if (!parts[i]) { parts[i] = new THREE.Mesh(geometry, skin); stage.scene.add(parts[i]); }
      parts[i].material = i ? skin : head;
      parts[i].position.copy(at(p));
    });
    apple.position.copy(at(food));
  };
  paint();
  api.status("Press an arrow key or WASD to start.");
  const steer = (next: Cell) => {
    if (done) return;
    const last = turns[turns.length - 1] ?? dir;
    if (next.x !== -last.x || next.y !== -last.y) { if (turns.length < 2) turns.push(next); }
    if (!started) { started = true; api.status("Eat the apples. Walls and your own tail end it."); }
  };
  return {
    key(code) { const d = ARROWS[code]; if (d) steer(d); return !!d; },
    // Clicking turns towards the side clicked, across whichever way the snake is heading.
    tap(p) { steer(dir.x ? { x: 0, y: p.y > 0 ? 1 : -1 } : { x: p.x > 0 ? 1 : -1, y: 0 }); },
    update(dt) {
      apple.scale.setScalar(1 + Math.sin(performance.now() / 180) * 0.1);
      if (!started || done || (wait -= dt) > 0) return;
      wait = Math.max(0.07, 0.17 - score * 0.004);
      dir = turns.shift() ?? dir;
      const next = stepSnake(body, dir, food, W, H);
      if (!next) { done = true; return api.over(`Crashed. ${score} apples.`); }
      body = next.body;
      if (next.ate) {
        api.score(++score);
        const free: Cell[] = [];
        for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) if (!body.some((p) => p.x === x && p.y === y)) free.push({ x, y });
        food = free[Math.floor(Math.random() * free.length)];
      }
      paint();
    },
    dispose() { geometry.dispose(); skin.dispose(); head.dispose(); },
  };
};

export const breakout: Make = (stage, api, c) => {
  stage.camera.position.set(0, -4, 15);
  stage.camera.lookAt(0, -0.2, 0);
  const paddle = box(2.6, 0.45, 0.7, solid(c.accent));
  paddle.position.y = -4.8;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 16), solid(c.text, { metalness: 0.4 }));
  stage.scene.add(paddle, ball);
  for (const x of [-6.6, 6.6]) { const wall = box(0.2, 11, 0.4, solid(c.border)); wall.position.x = x; stage.scene.add(wall); }
  const bricks = Array.from({ length: 40 }, (_, i) => {
    const mesh = box(1.45, 0.55, 0.6, solid(["#e0455e", "#e98a1f", "#e9c01f", "#1fb36b", "#2f7df0"][Math.floor(i / 8)]));
    mesh.position.set(((i % 8) - 3.5) * 1.6, 4.6 - Math.floor(i / 8) * 0.72, 0);
    stage.scene.add(mesh);
    return mesh;
  });
  const speed = new THREE.Vector2();
  let lives = 3, score = 0, live = false, done = false, target = 0, held = 0;
  const say = () => api.status(`${lives} ${lives === 1 ? "ball" : "balls"} left · mouse or arrows · click or Space to serve`);
  say();
  const serve = () => {
    if (live || done) return;
    live = true;
    speed.set((Math.random() - 0.5) * 5, 8);
  };
  return {
    tap: serve,
    move(p) { target = p.x * 7; },
    key(code) {
      if (code === "Space") serve();
      const d = ARROWS[code];
      if (d?.x) target = THREE.MathUtils.clamp(target + d.x * 1.3, -5.2, 5.2);
      return code === "Space" || !!d;
    },
    update(dt) {
      held = THREE.MathUtils.clamp(target, -5.2, 5.2);
      paddle.position.x += (held - paddle.position.x) * Math.min(1, dt * 18);
      if (done) return;
      if (!live) { ball.position.set(paddle.position.x, -4.3, 0); return; }
      // Small steps, so a fast ball can't pass through anything.
      for (let step = 0; step < 4; step++) {
        const p = ball.position;
        p.x += speed.x * dt / 4;
        p.y += speed.y * dt / 4;
        if (Math.abs(p.x) > 6.2) speed.x = -Math.sign(p.x) * Math.abs(speed.x);
        if (p.y > 5.4) speed.y = -Math.abs(speed.y);
        if (speed.y < 0 && p.y < -4.35 && p.y > -4.8 && Math.abs(p.x - paddle.position.x) < 1.55) {
          const angle = ((p.x - paddle.position.x) / 1.55) * 1.05; // hit near the end to aim sideways
          const v = Math.min(speed.length() * 1.015, 13);
          speed.set(Math.sin(angle) * v, Math.cos(angle) * v);
        }
        const brick = bricks.find((b) => b.visible && Math.abs(p.x - b.position.x) < 1 && Math.abs(p.y - b.position.y) < 0.55);
        if (brick) {
          brick.visible = false;
          if (Math.abs(p.x - brick.position.x) > 0.72) speed.x = -speed.x; else speed.y = -speed.y;
          api.score(++score);
          if (bricks.every((b) => !b.visible)) { done = true; return api.over("Every brick cleared."); }
        }
        if (p.y < -6) {
          live = false;
          if (--lives === 0) { done = true; return api.over(`Out of balls. ${score} bricks.`); }
          return say();
        }
      }
    },
  };
};

export const dodge: Make = (stage, api, c) => {
  stage.camera.position.set(0, 4.2, 8);
  stage.camera.lookAt(0, 0, -5);
  stage.scene.fog = new THREE.Fog(new THREE.Color(c.bg), 22, 48);
  const road = box(9.6, 0.2, 70, solid(c.card));
  road.position.set(0, -0.7, -28);
  stage.scene.add(road);
  const marks = Array.from({ length: 24 }, (_, i) => {
    const mark = box(0.12, 0.05, 1.4, solid(c.muted));
    mark.position.set(i % 2 ? 1.6 : -1.6, -0.57, -Math.floor(i / 2) * 4.5);
    stage.scene.add(mark);
    return mark;
  });
  const ship = new THREE.Group();
  const hull = solid(c.accent, { emissive: new THREE.Color(c.accent), emissiveIntensity: 0.25 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.3, 20), hull);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.8, 20), solid(c.accent2));
  const wings = box(2, 0.12, 0.6, hull);
  const jet = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.8, 16), new THREE.MeshBasicMaterial({ color: "#ff9a2e" }));
  body.rotation.x = nose.rotation.x = -Math.PI / 2;
  jet.rotation.x = Math.PI / 2;
  nose.position.z = -1.05;
  wings.position.z = 0.3;
  jet.position.z = 1.05;
  ship.add(body, nose, wings, jet);
  stage.scene.add(ship);
  const rocks: THREE.Mesh[] = [];
  const geometry = new THREE.DodecahedronGeometry(0.95), stone = solid("#e0455e", { flatShading: true });
  let lane = 0, speed = 12, next = 0, score = 0, started = false, done = false;
  api.status("Press ← or →, or click a side, to start.");
  const shift = (way: number) => {
    if (done) return;
    if (!started) { started = true; api.status("Weave between the rocks."); }
    lane = THREE.MathUtils.clamp(lane + way, -1, 1);
  };
  return {
    key(code) { const d = ARROWS[code]; if (d?.x) shift(d.x); return !!d; },
    tap(p) { shift(p.x > 0 ? 1 : -1); },
    update(dt) {
      ship.position.x += (lane * 3.2 - ship.position.x) * Math.min(1, dt * 14);
      ship.rotation.z = (ship.position.x - lane * 3.2) * 0.25;
      if (!started || done) return;
      speed += dt * 0.45;
      for (const mark of marks) { mark.position.z += speed * dt; if (mark.position.z > 6) mark.position.z -= 54; }
      if ((next -= dt) <= 0) {
        // Never more than two lanes blocked, so there is always a way through.
        const lanes = [-1, 0, 1].sort(() => Math.random() - 0.5).slice(0, Math.random() < 0.35 ? 2 : 1);
        for (const l of lanes) {
          const rock = new THREE.Mesh(geometry, stone);
          rock.position.set(l * 3.2, 0.2, -45);
          stage.scene.add(rock);
          rocks.push(rock);
        }
        next = 13 / speed;
      }
      for (let i = rocks.length - 1; i >= 0; i--) {
        const rock = rocks[i];
        rock.position.z += speed * dt;
        rock.rotation.x += dt * 3;
        if (Math.abs(rock.position.z) < 1.2 && Math.abs(rock.position.x - ship.position.x) < 1.3) {
          done = true;
          return api.over(`Hit a rock. ${score} passed.`);
        }
        if (rock.position.z > 6) { stage.scene.remove(rock); rocks.splice(i, 1); api.score(++score); }
      }
    },
    dispose() { geometry.dispose(); stone.dispose(); },
  };
};
