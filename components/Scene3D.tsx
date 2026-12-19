import { Camera, Geometry, Mesh, Program, Renderer, Sphere, Torus, Transform, Triangle } from "ogl";
import { useEffect, useRef, useState } from "react";

const quadVertex = `#version 300 es
in vec2 position; in vec2 uv; out vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position, 0.0, 1.0); }`;

const common = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 color;
uniform float uTime; uniform vec2 uMouse; uniform float uAspect;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; } return v; }
`;

const FRAGMENTS: Record<string, string> = {
  nebula: common + `void main() {
    vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) * 2.4 + uMouse * 0.15; float t = uTime * 0.03;
    vec2 q = vec2(fbm(p + t), fbm(p - t + 4.0)); float n = fbm(p + 2.2 * q); float m = fbm(p * 1.7 - q + t);
    vec3 c = mix(vec3(0.02, 0.01, 0.07), vec3(0.45, 0.16, 0.85), smoothstep(0.3, 0.8, n));
    c = mix(c, vec3(0.04, 0.6, 0.85), smoothstep(0.45, 0.85, m)); c += vec3(1.0, 0.45, 0.6) * pow(n * m, 3.0) * 1.6;
    vec2 g = floor(vUv * vec2(uAspect, 1.0) * 260.0); float star = step(0.996, hash(g));
    c += star * (0.4 + 0.6 * sin(uTime * 2.0 + hash(g + 3.0) * 30.0));
    color = vec4(c, 1.0); }`,
  silk: common + `void main() {
    vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) * 3.0; float t = uTime * 0.12;
    for (float i = 1.0; i < 5.0; i++) { p.x += 0.55 / i * sin(i * 2.1 * p.y + t + uMouse.x); p.y += 0.45 / i * cos(i * 1.7 * p.x - t + uMouse.y); }
    float a = 0.5 + 0.5 * sin(p.x + p.y); float b = 0.5 + 0.5 * cos(p.x - p.y * 1.3);
    vec3 c = mix(vec3(0.96, 0.6, 0.76), vec3(0.45, 0.5, 0.97), a); c = mix(c, vec3(0.62, 0.9, 0.93), b * 0.5);
    c += pow(0.5 + 0.5 * sin((p.x + p.y) * 3.0), 12.0) * 0.18;
    color = vec4(c, 1.0); }`,
  synthwave: common + `void main() {
    vec2 p = (vUv - vec2(0.5, 0.46)) * vec2(uAspect, 1.0); vec3 c;
    if (p.y > 0.0) {
      c = mix(vec3(0.98, 0.35, 0.55), vec3(0.06, 0.02, 0.18), smoothstep(0.0, 0.4, p.y));
      float d = length(p - vec2(uMouse.x * 0.03, 0.17)); float bands = step(0.35, fract((p.y) * 38.0 - uTime * 0.25));
      float sun = smoothstep(0.165, 0.16, d) * mix(1.0, bands, step(p.y, 0.17));
      c = mix(c, mix(vec3(1.0, 0.25, 0.6), vec3(1.0, 0.9, 0.35), (p.y - 0.02) * 3.2), sun);
      c += step(0.997, hash(floor(vUv * 300.0))) * smoothstep(0.2, 0.45, p.y);
      float ridge = 0.02 + fbm(vec2(p.x * 5.0 + 10.0, 1.0)) * 0.13 * smoothstep(0.12, 0.4, abs(p.x));
      if (p.y < ridge) c = vec3(0.09, 0.03, 0.2);
    } else {
      float depth = 0.12 / max(-p.y, 0.001); vec2 g = vec2((p.x + uMouse.x * 0.04) * depth * 7.0, depth * 3.0 + uTime * 0.9);
      vec2 w = fwidth(g); vec2 l = smoothstep(w * 1.5, vec2(0.0), abs(fract(g - 0.5) - 0.5));
      c = vec3(0.07, 0.02, 0.16) + vec3(0.95, 0.25, 0.85) * max(l.x, l.y) * smoothstep(0.0, 0.08, -p.y);
    }
    color = vec4(c, 1.0); }`,
};

// Each entry is just the body of a shader: p is the screen position, t is time.
const body = (code: string) => common + `void main() {
  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0); float t = uTime; vec3 c = vec3(0.0);
  ${code}
  color = vec4(c, 1.0); }`;

Object.assign(FRAGMENTS, {
  borealis: body(`c = mix(vec3(0.02,0.04,0.1), vec3(0.04,0.1,0.18), vUv.y);
    for (float i = 0.0; i < 3.0; i++) { float x = p.x * (1.5 + i * 0.6) + i * 7.0; float base = 0.55 + 0.12 * sin(x * 1.3 + t * 0.15 + i) + 0.1 * fbm(vec2(x * 2.0, t * 0.08));
      float d = vUv.y - base; float curtain = smoothstep(-0.02, 0.02, d) * exp(-d * (5.0 - i)); float rays = 0.55 + 0.45 * noise(vec2(x * 22.0, t * 0.5));
      c += mix(vec3(0.15,0.95,0.6), vec3(0.5,0.35,0.95), i / 2.0 + d) * curtain * rays * 0.6; }
    c += step(0.997, hash(floor(vUv * 320.0))) * 0.7; float ridge = 0.16 + fbm(vec2(p.x * 4.0, 2.0)) * 0.14; if (vUv.y < ridge) c = vec3(0.01,0.025,0.04);`),
  mountains: body(`c = mix(vec3(0.98,0.72,0.66), vec3(0.25,0.3,0.55), smoothstep(0.35, 1.0, vUv.y));
    c += vec3(1.0,0.85,0.6) * smoothstep(0.09, 0.085, length(p - vec2(0.25, 0.14)));
    for (float i = 0.0; i < 5.0; i++) { float h = 0.56 - i * 0.11 + fbm(vec2(p.x * (2.0 + i * 0.5) + i * 13.0 + t * 0.004 * (i + 1.0), i)) * 0.24;
      if (vUv.y < h) c = mix(vec3(0.56,0.55,0.72), vec3(0.06,0.09,0.17), i / 4.0) + 0.08 * smoothstep(0.2, 0.0, h - vUv.y - 0.0) * (1.0 - i / 5.0); }
    c = mix(c, vec3(0.85,0.82,0.9), 0.18 * fbm(vec2(p.x * 3.0 - t * 0.03, vUv.y * 9.0)) * smoothstep(0.5, 0.1, vUv.y));`),
  dunes: body(`c = mix(vec3(1.0,0.82,0.55), vec3(0.55,0.62,0.85), smoothstep(0.45, 1.0, vUv.y));
    c += vec3(1.0,0.7,0.35) * exp(-length(p - vec2(-0.2, 0.12)) * 9.0);
    for (float i = 0.0; i < 4.0; i++) { float h = 0.52 - i * 0.13 + 0.07 * sin(p.x * (2.5 + i) + i * 2.0) + 0.05 * noise(vec2(p.x * 3.0 + i * 5.0, i));
      if (vUv.y < h) { float slope = cos(p.x * (2.5 + i) + i * 2.0); float ripple = 0.03 * sin((vUv.y - h) * 260.0 + p.x * 30.0);
        c = mix(vec3(0.93,0.6,0.3), vec3(0.5,0.2,0.1), i / 3.0) * (0.92 + 0.14 * slope) + ripple; } }
    c += 0.04 * noise(vec2(p.x * 40.0 - t * 2.0, vUv.y * 90.0));`),
  clouds: body(`vec2 q = p * vec2(1.6, 2.6); float a = fbm(q + vec2(t * 0.025, 0.0)); float b = fbm(q * 2.1 - vec2(t * 0.04, a));
    c = mix(vec3(0.1,0.17,0.23), vec3(0.42,0.54,0.62), smoothstep(0.25, 0.8, a)); c = mix(c, vec3(0.78,0.85,0.88), smoothstep(0.55, 0.9, b) * 0.6);
    float flash = pow(max(0.0, sin(t * 0.37) * sin(t * 1.13)), 24.0); c += flash * smoothstep(0.4, 0.9, a) * vec3(0.7,0.75,1.0);`),
  "sunset-sea": body(`float horizon = 0.5; vec2 sun = vec2(0.0, 0.07);
    if (vUv.y > horizon) { c = mix(vec3(1.0,0.6,0.4), vec3(0.25,0.14,0.4), smoothstep(0.5, 1.0, vUv.y)); c += vec3(1.0,0.75,0.4) * (smoothstep(0.11, 0.105, length(p - sun)) + 0.35 * exp(-length(p - sun) * 7.0));
      c = mix(c, vec3(0.85,0.35,0.45), 0.5 * smoothstep(0.55, 0.8, fbm(vec2(p.x * 2.0 - t * 0.02, vUv.y * 11.0)))); }
    else { float d = horizon - vUv.y; float wave = noise(vec2(p.x / (d + 0.04) * 1.5, 1.0 / (d + 0.03) * 3.0 + t * 0.7));
      c = mix(vec3(0.55,0.27,0.4), vec3(0.03,0.09,0.2), smoothstep(0.0, 0.45, d)); c += vec3(1.0,0.65,0.35) * smoothstep(0.45, 0.85, wave) * exp(-abs(p.x) * (6.0 - d * 6.0)) * 0.9; c += 0.06 * wave; }`),
  "deep-sea": body(`c = mix(vec3(0.01,0.07,0.14), vec3(0.06,0.45,0.52), pow(vUv.y, 1.4));
    float ray = noise(vec2((p.x + p.y * 0.35) * 9.0 + t * 0.15, 0.0)) * noise(vec2((p.x + p.y * 0.3) * 23.0 - t * 0.1, 1.0)); c += vec3(0.5,0.9,0.85) * ray * pow(vUv.y, 2.0) * 0.8;
    vec2 q = p * 7.0; q += vec2(sin(q.y * 1.3 + t * 0.5), cos(q.x * 1.1 - t * 0.4)); c += vec3(0.2,0.6,0.6) * pow(1.0 - abs(noise(q) - 0.5) * 2.0, 8.0) * 0.16 * vUv.y;
    vec2 g = vec2(p.x * 40.0 + sin(t * 0.2 + p.y * 3.0), (p.y - t * 0.015) * 40.0); c += step(0.985, hash(floor(g))) * smoothstep(0.3, 0.0, length(fract(g) - 0.5)) * 0.5;`),
  ripples: body(`c = vec3(0.04,0.16,0.26); vec2 q = p * 4.0; float h = 0.0;
    for (float i = 0.0; i < 9.0; i++) { float life = fract(t * 0.22 + i * 0.113); float id = floor(t * 0.22 + i * 0.113);
      vec2 at = vec2(hash(vec2(i, id)) - 0.5, hash(vec2(id, i)) - 0.5) * vec2(uAspect, 1.0) * 4.0; float d = length(q - at);
      h += sin((d - life * 2.2) * 24.0) * exp(-abs(d - life * 2.2) * 7.0) * (1.0 - life); }
    c += vec3(0.35,0.65,0.8) * h * 0.55 + vec3(0.05,0.12,0.16) * fbm(q + t * 0.05);`),
  lava: body(`float f = 0.0; for (float i = 0.0; i < 7.0; i++) { vec2 at = vec2(sin(t * (0.09 + i * 0.013) + i * 2.3) * uAspect * 0.38, sin(t * (0.13 + i * 0.011) + i * 4.1) * 0.45); f += (0.012 + 0.004 * i) / dot(p - at, p - at); }
    c = mix(vec3(0.16,0.02,0.3), vec3(0.45,0.05,0.4), vUv.y); c = mix(c, mix(vec3(0.95,0.2,0.45), vec3(1.0,0.65,0.15), smoothstep(1.2, 3.5, f)), smoothstep(0.85, 1.1, f)); c += vec3(0.5,0.1,0.3) * smoothstep(0.2, 1.0, f) * 0.35;`),
  plasma: body(`vec2 q = p * 3.0; float v = sin(q.x * 1.3 + t * 0.3) + sin(q.y * 1.7 - t * 0.22) + sin((q.x + q.y) + t * 0.27) + sin(length(q - vec2(sin(t * 0.1), cos(t * 0.13))) * 3.0 - t * 0.4);
    c = 0.55 + 0.45 * cos(6.2831 * (v * 0.16 + vec3(0.0, 0.33, 0.62))); c = mix(c, vec3(0.2,0.1,0.4), 0.25);`),
  topo: body(`float h = fbm(p * 2.2 + vec2(t * 0.012, -t * 0.008)) * 14.0; float line = 1.0 - smoothstep(0.0, fwidth(h) * 1.6, abs(fract(h - 0.5) - 0.5));
    c = mix(vec3(0.95,0.97,0.98), vec3(0.86,0.92,0.93), floor(h) / 14.0); c = mix(c, vec3(0.28,0.5,0.55), line * (mod(floor(h), 4.0) < 0.5 ? 0.85 : 0.4));`),
  bokeh: body(`c = mix(vec3(0.09,0.06,0.14), vec3(0.19,0.12,0.2), vUv.y);
    for (float i = 0.0; i < 36.0; i++) { vec2 at = vec2((hash(vec2(i, 1.0)) - 0.5) * uAspect, fract(hash(vec2(i, 2.0)) + t * (0.004 + 0.006 * hash(vec2(i, 3.0)))) * 1.3 - 0.65);
      float r = 0.02 + 0.07 * hash(vec2(i, 4.0)); float d = length(p - at); vec3 tint = mix(vec3(1.0,0.72,0.4), vec3(0.95,0.5,0.7), hash(vec2(i, 5.0)));
      c += tint * (smoothstep(r, r * 0.82, d) * 0.13 + smoothstep(r * 0.2, 0.0, abs(d - r * 0.9)) * 0.06) * (0.6 + 0.4 * sin(t * 0.7 + i)); }`),
  ink: body(`vec2 q = p * 2.2; vec2 w = vec2(fbm(q + t * 0.015), fbm(q - t * 0.012 + 5.0)); float n = fbm(q + 3.0 * w);
    c = mix(vec3(0.96,0.95,0.93), vec3(0.62,0.64,0.68), smoothstep(0.45, 0.72, n)); c = mix(c, vec3(0.2,0.22,0.3), smoothstep(0.68, 0.88, n) * 0.8); c -= 0.03 * noise(vUv * 700.0);`),
  hexagons: body(`vec2 q = p * 9.0; vec2 s = vec2(1.0, 1.732); vec2 a = mod(q, s) - s * 0.5; vec2 b = mod(q - s * 0.5, s) - s * 0.5; vec2 g = dot(a, a) < dot(b, b) ? a : b; vec2 id = q - g;
    float d = max(abs(g.x), dot(abs(g), s * 0.5)); float pulse = pow(0.5 + 0.5 * sin(t * 0.5 + hash(floor(id * 3.0)) * 6.28 + length(id) * 0.35), 6.0);
    c = mix(vec3(0.07,0.09,0.14), vec3(0.1,0.13,0.2), hash(floor(id * 3.0))); c += vec3(0.95,0.65,0.2) * pulse * 0.3; c += vec3(0.3,0.4,0.55) * smoothstep(0.44, 0.49, d) * (0.5 + pulse);`),
  tunnel: body(`float r = length(p); float a = atan(p.y, p.x) / 6.2831; float z = 0.28 / (r + 0.02) + t * 0.35;
    float ring = smoothstep(0.08, 0.0, abs(fract(z) - 0.5) - 0.02); float spoke = smoothstep(0.04, 0.0, abs(fract(a * 14.0 + z * 0.15) - 0.5) - 0.02);
    c = vec3(0.03,0.0,0.08) + (vec3(0.9,0.25,0.95) * ring + vec3(0.2,0.8,1.0) * spoke * 0.6) * smoothstep(0.02, 0.5, r);`),
  mandala: body(`float r = length(p) * 2.4; float a = atan(p.y, p.x) + t * 0.02; float slice = 6.2831 / 16.0; a = abs(mod(a, slice) - slice * 0.5); vec2 q = vec2(cos(a), sin(a)) * r;
    float petals = sin(q.x * 16.0 - t * 0.25) * sin(q.y * 26.0) + sin(r * 22.0 - t * 0.3) * 0.6; float line = 1.0 - smoothstep(0.0, 0.16, abs(petals));
    vec3 base = mix(vec3(1.0,0.94,0.83), vec3(0.98,0.82,0.58), smoothstep(0.0, 1.4, r)); vec3 pen = mix(vec3(0.78,0.34,0.02), vec3(0.52,0.12,0.38), 0.5 + 0.5 * sin(r * 4.0));
    c = mix(base, pen, line * 0.55 * smoothstep(2.1, 0.2, r));`),
});

const pointsVertex = `#version 300 es
in vec3 position; in vec3 tint; in float size;
uniform mat4 modelViewMatrix; uniform mat4 projectionMatrix; uniform float uTime; uniform float uDpr;
out vec3 vTint; out float vTwinkle;
void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vTint = tint; vTwinkle = 0.7 + 0.3 * sin(uTime * 2.0 + position.x * 40.0);
  gl_PointSize = size * uDpr * 2.6 * (9.0 / max(-mv.z, 1.0)); gl_Position = projectionMatrix * mv; }`;
const pointsFragment = `#version 300 es
precision highp float; in vec3 vTint; in float vTwinkle; out vec4 color;
void main() { float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; color = vec4(vTint * vTwinkle, smoothstep(0.5, 0.15, d)); }`;

type Point = [number, number, number, number, number, number, number];
interface Cloud {
  count: number;
  tilt: number;
  place: (i: number, count: number) => Point;
  turn: (mesh: Mesh, t: number, position: Float32Array, geometry: Geometry) => void;
}

const CLOUDS: Record<string, Cloud> = {
  warp: {
    count: 2600, tilt: 0,
    place: () => { const a = Math.random() * 6.28, r = 0.4 + Math.random() * 7; return [Math.cos(a) * r, Math.sin(a) * r, -Math.random() * 40 + 8, 0.7, 0.8, 1, 1 + Math.random() * 2.5]; },
    turn: (mesh, t, position, geometry) => {
      for (let i = 2; i < position.length; i += 3) if ((position[i] += 0.22) > 8) position[i] = -32;
      geometry.attributes.position.needsUpdate = true;
      mesh.rotation.z = t * 0.02;
    },
  },
  globe: {
    count: 5200, tilt: 0.35,
    place: (i, n) => {
      const y = 1 - (2 * i) / (n - 1), r = Math.sqrt(1 - y * y), a = i * 2.39996;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const land = Math.sin(x * 4.1 + y * 2) * Math.sin(y * 5.3 - z * 3) + Math.sin(z * 6.2 + x) * 0.5 > 0.22;
      return [x * 2.7, y * 2.7, z * 2.7, land ? 0.3 : 0.2, land ? 0.9 : 0.45, land ? 0.6 : 0.95, land ? 3 : 1.7];
    },
    turn: (mesh, t) => (mesh.rotation.y = t * 0.09),
  },
  wavefield: {
    count: 120 * 70, tilt: 0.55,
    place: (i) => { const x = (i % 120) / 119, z = Math.floor(i / 120) / 69; return [(x - 0.5) * 18, -1.5, (z - 0.5) * 11, 0.3 + x * 0.6, 0.85 - x * 0.4, 1, 1.8]; },
    turn: (_, t, position, geometry) => {
      for (let i = 0; i < position.length; i += 3) position[i + 1] = -1.2 + Math.sin(position[i] * 0.7 + t * 0.7) * 0.5 + Math.sin(position[i + 2] * 1.1 + t * 0.5) * 0.4;
      geometry.attributes.position.needsUpdate = true;
    },
  },
  helix: {
    count: 1500, tilt: 0.1,
    place: (i) => {
      const rung = i % 5 === 0, h = (Math.floor(i / 5) / 300) * 13 - 6.5, a = h * 1.25 + (i % 2) * Math.PI;
      const k = rung ? Math.random() * 2 - 1 : 1;
      return [Math.cos(a) * 1.8 * k, h, Math.sin(a) * 1.8 * k, i % 2 ? 0.35 : 0.4, i % 2 ? 0.85 : 0.65, i % 2 ? 0.65 : 1, rung ? 1.4 : 3.4];
    },
    turn: (mesh, t) => (mesh.rotation.y = t * 0.18),
  },
};

const torusVertex = `#version 300 es
in vec3 position; in vec3 normal; uniform mat4 modelViewMatrix; uniform mat4 projectionMatrix; out vec3 vPos; out vec3 vNormal; out vec3 vView;
void main() { vPos = position; vNormal = mat3(modelViewMatrix) * normal; vec4 mv = modelViewMatrix * vec4(position, 1.0); vView = mv.xyz; gl_Position = projectionMatrix * mv; }`;
const torusFragment = `#version 300 es
precision highp float; in vec3 vPos; in vec3 vNormal; in vec3 vView; uniform float uFill; uniform vec3 uTint; out vec4 color;
void main() { vec3 n = normalize(vNormal); float done = step(fract(atan(vPos.x, vPos.y) / 6.28318 + 1.0), uFill);
  float light = max(dot(n, normalize(vec3(0.4, 0.7, 0.6))), 0.0); float rim = pow(1.0 - abs(dot(n, normalize(-vView))), 2.0);
  vec3 c = mix(vec3(0.5, 0.52, 0.62), uTint, done) * (0.45 + light * 0.75) + pow(light, 24.0) * 0.6 + rim * 0.25;
  color = vec4(c, mix(0.75, 1.0, done)); }`;

const solidVertex = `#version 300 es
in vec3 position; uniform mat4 modelViewMatrix; uniform mat4 projectionMatrix; out vec3 vView;
void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vView = mv.xyz; gl_Position = projectionMatrix * mv; }`;
const crystalFragment = `#version 300 es
precision highp float; in vec3 vView; uniform vec3 uTint; out vec4 color;
void main() { vec3 n = normalize(cross(dFdx(vView), dFdy(vView)));
  float light = max(dot(n, normalize(vec3(0.4, 0.7, 0.6))), 0.0); float rim = pow(1.0 - abs(dot(n, normalize(-vView))), 2.0);
  color = vec4(uTint * (0.18 + light * 0.75) + vec3(0.7, 0.85, 1.0) * rim * 0.7, 0.92); }`;

const orbVertex = `#version 300 es
in vec3 position; in vec3 normal; uniform mat4 modelViewMatrix; uniform mat4 projectionMatrix; uniform float uTime;
out vec3 vPos; out vec3 vNormal; out vec3 vView;
void main() { float wave = sin(position.x * 4.0 + uTime) * sin(position.y * 5.0 + uTime * 1.3) * sin(position.z * 4.0 + uTime * 0.7);
  vec3 p = position + normal * wave * 0.07; vPos = position; vNormal = mat3(modelViewMatrix) * normal;
  vec4 mv = modelViewMatrix * vec4(p, 1.0); vView = mv.xyz; gl_Position = projectionMatrix * mv; }`;
const orbFragment = `#version 300 es
precision highp float; in vec3 vPos; in vec3 vNormal; in vec3 vView; uniform float uTime; uniform float uFill; uniform vec3 uTint; out vec4 color;
void main() { vec3 n = normalize(vNormal); float rim = pow(1.0 - abs(dot(n, normalize(-vView))), 2.2);
  float surface = (uFill * 2.0 - 1.0) + sin(vPos.x * 5.0 + uTime * 2.0) * 0.05;
  float wet = smoothstep(surface + 0.03, surface - 0.03, vPos.y);
  float light = max(dot(n, normalize(vec3(0.4, 0.7, 0.6))), 0.0);
  vec3 c = mix(vec3(0.55, 0.6, 0.75), uTint * (0.65 + light * 0.6), wet);
  c += rim * mix(uTint, vec3(1.0), 0.5) + pow(light, 30.0) * 0.8;
  color = vec4(c, mix(0.14 + rim * 0.7, 0.96, wet)); }`;

interface Props {
  kind: string;
  still: boolean;
  fill?: number; // orb only
  fallback?: string;
}

/** Draws one WebGL scene into its box. Stops drawing when the tab is hidden, and frees the GPU when removed. */
export default function Scene3D({ kind, still, fill = 0, fallback }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const live = useRef({ still, fill, redraw: () => {} });
  live.current.still = still;
  live.current.fill = fill;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const host = box.current!;
    let renderer: Renderer;
    try {
      renderer = new Renderer({ alpha: true, antialias: kind === "orb" || kind === "torus" || kind === "crystals", dpr: Math.min(devicePixelRatio, kind === "orb" || kind === "torus" || kind === "galaxy" || kind in CLOUDS ? 2 : 1), powerPreference: "low-power" });
      if (!renderer.gl) throw new Error("no WebGL");
    } catch {
      setFailed(true);
      return;
    }
    const gl = renderer.gl;
    host.appendChild(gl.canvas);
    const scene = new Transform();
    const camera = new Camera(gl, { fov: 45 });
    camera.position.z = kind === "orb" || kind === "torus" ? 3 : 9;
    const uniforms = { uTime: { value: 8 }, uMouse: { value: [0, 0] }, uAspect: { value: 1 }, uDpr: { value: renderer.dpr }, uFill: { value: 0 }, uTint: { value: [0.6, 0.45, 1] } };
    const spin: ((t: number) => void)[] = [];

    if (FRAGMENTS[kind]) {
      new Mesh(gl, { geometry: new Triangle(gl), program: new Program(gl, { vertex: quadVertex, fragment: FRAGMENTS[kind], uniforms }) }).setParent(scene);
    } else if (kind === "galaxy") {
      const count = 14000;
      const position = new Float32Array(count * 3), tint = new Float32Array(count * 3), size = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        const r = Math.pow(Math.random(), 1.6) * 6;
        const angle = (i % 4) * (Math.PI / 2) + r * 1.1 + (Math.random() - 0.5) * 0.6;
        position.set([Math.cos(angle) * r, (Math.random() - 0.5) * 0.5 * (1 - r / 7), Math.sin(angle) * r], i * 3);
        const mix = r / 6;
        tint.set([1 - mix * 0.55, 0.8 - mix * 0.35, 0.65 + mix * 0.35], i * 3);
        size[i] = Math.random() * 2.6 + 0.6;
      }
      const points = new Mesh(gl, {
        mode: gl.POINTS,
        geometry: new Geometry(gl, { position: { size: 3, data: position }, tint: { size: 3, data: tint }, size: { size: 1, data: size } }),
        program: new Program(gl, { vertex: pointsVertex, fragment: pointsFragment, uniforms, transparent: true, depthTest: false }),
      });
      points.program.setBlendFunc(gl.SRC_ALPHA, gl.ONE);
      points.setParent(scene);
      points.rotation.x = 0.55;
      spin.push((t) => (points.rotation.y = t * 0.04));
    } else if (kind in CLOUDS) {
      const { count, place, turn, tilt } = CLOUDS[kind];
      const position = new Float32Array(count * 3), tint = new Float32Array(count * 3), size = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        const [x, y, z, r, g, b, s] = place(i, count);
        position.set([x, y, z], i * 3);
        tint.set([r, g, b], i * 3);
        size[i] = s;
      }
      const geometry = new Geometry(gl, { position: { size: 3, data: position }, tint: { size: 3, data: tint }, size: { size: 1, data: size } });
      const points = new Mesh(gl, { mode: gl.POINTS, geometry, program: new Program(gl, { vertex: pointsVertex, fragment: pointsFragment, uniforms, transparent: true, depthTest: false }) });
      points.program.setBlendFunc(gl.SRC_ALPHA, gl.ONE);
      points.setParent(scene);
      points.rotation.x = tilt;
      spin.push((t) => turn(points, t, position, geometry));
    } else if (kind === "torus") {
      const mesh = new Mesh(gl, { geometry: new Torus(gl, { radius: 0.82, tube: 0.2, radialSegments: 32, tubularSegments: 160 }), program: new Program(gl, { vertex: torusVertex, fragment: torusFragment, uniforms, transparent: true, cullFace: false }) });
      mesh.setParent(scene);
      spin.push((t) => mesh.rotation.set(Math.sin(t * 0.5) * 0.3, Math.sin(t * 0.37) * 0.35, 0));
    } else if (kind === "crystals") {
      const geometry = new Sphere(gl, { radius: 1, widthSegments: 6, heightSegments: 3 });
      const tints = [[0.35, 0.8, 0.75], [0.65, 0.45, 1], [0.95, 0.5, 0.7], [0.4, 0.6, 1]];
      for (let i = 0; i < 22; i++) {
        const mesh = new Mesh(gl, { geometry, program: new Program(gl, { vertex: solidVertex, fragment: crystalFragment, uniforms: { uTint: { value: tints[i % 4] } }, transparent: true, cullFace: false }) });
        const x = ((i * 2.39) % 13) - 6.5, y = ((i * 1.73) % 8) - 4, z = -((i * 1.31) % 6);
        const scale = 0.18 + ((i * 7) % 10) / 22;
        mesh.scale.set(scale, scale * 1.8, scale);
        mesh.setParent(scene);
        spin.push((t) => {
          mesh.position.set(x, y + Math.sin(t * 0.3 + i) * 0.5, z);
          mesh.rotation.set(t * 0.08 + i, t * 0.14 + i * 2, i);
        });
      }
    } else {
      const mesh = new Mesh(gl, { geometry: new Sphere(gl, { radius: 1, widthSegments: 64, heightSegments: 48 }), program: new Program(gl, { vertex: orbVertex, fragment: orbFragment, uniforms, transparent: true }) });
      mesh.setParent(scene);
    }

    const size = () => {
      const { clientWidth: w, clientHeight: h } = host;
      if (!w || !h) return;
      renderer.setSize(w, h);
      camera.perspective({ aspect: w / h });
      uniforms.uAspect.value = w / h;
      draw(uniforms.uTime.value);
    };
    function draw(t: number) {
      uniforms.uTime.value = t;
      uniforms.uFill.value = live.current.fill;
      if (kind === "orb" || kind === "torus") {
        const hex = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();
        if (/^#[0-9a-f]{6}$/i.test(hex)) uniforms.uTint.value = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
      }
      spin.forEach((f) => f(t));
      if (kind === "galaxy" || kind === "crystals" || kind in CLOUDS) {
        camera.position.x = uniforms.uMouse.value[0] * 0.8;
        camera.position.y = uniforms.uMouse.value[1] * 0.5;
        camera.lookAt([0, 0, 0]);
      }
      renderer.render({ scene, camera: FRAGMENTS[kind] ? undefined : camera });
    }
    const target = [0, 0];
    const move = (e: PointerEvent) => { target[0] = e.clientX / innerWidth - 0.5; target[1] = 0.5 - e.clientY / innerHeight; };
    let frame = 0, last = 0, drawnFill = -1;
    const loop = (ms: number) => {
      frame = requestAnimationFrame(loop);
      // Backgrounds run at 30 frames a second, which looks smooth for slow movement and saves power.
      if (ms - last < 32) return;
      const step = Math.min(0.1, (ms - last) / 1000);
      last = ms;
      if (live.current.still) {
        if (drawnFill !== live.current.fill) { drawnFill = live.current.fill; draw(uniforms.uTime.value); }
        return;
      }
      uniforms.uMouse.value = uniforms.uMouse.value.map((v, i) => v + (target[i] - v) * 0.04);
      draw(uniforms.uTime.value + step);
    };
    const observer = new ResizeObserver(size);
    observer.observe(host);
    size();
    frame = requestAnimationFrame(loop);
    addEventListener("pointermove", move);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      removeEventListener("pointermove", move);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      gl.canvas.remove();
    };
  }, [kind]);

  return <div ref={box} className="scene3d" style={failed ? { background: fallback } : undefined} />;
}
