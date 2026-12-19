import * as THREE from "three";

/** Colours from whichever theme or look is on. */
export function themeColors() {
  const css = getComputedStyle(document.documentElement);
  const read = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
  return {
    bg: read("--bg", "#111522"), card: read("--card", "#1b2030"), text: read("--text", "#eef0f8"),
    muted: read("--muted", "#9aa0b4"), border: read("--border", "#343a50"), accent: read("--accent", "#7c6cff"),
    accent2: read("--accent-2", "#ff7ab6"), onAccent: read("--accent-text", "#ffffff"),
  };
}
export type Colors = ReturnType<typeof themeColors>;

/** A renderer that fills `host`, draws only while visible, and cleans up after itself. */
export function createStage(host: HTMLElement, { fov = 40, fps = 60 } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 500);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x445066, 1.9));
  const sun = new THREE.DirectionalLight(0xffffff, 1.4);
  sun.position.set(4, 8, 10);
  scene.add(sun);

  let frame = 0, last = 0, visible = true;
  let tick: ((dt: number) => void) | null = null;
  const draw = () => renderer.render(scene, camera);
  const loop = (at: number) => {
    frame = requestAnimationFrame(loop);
    if (!visible || at - last < 1000 / fps - 2) return;
    const dt = Math.min((at - (last || at)) / 1000, 0.05);
    last = at;
    tick?.(dt);
    draw();
  };
  const size = () => {
    const { clientWidth: w, clientHeight: h } = host;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    draw();
  };
  const resized = new ResizeObserver(size);
  resized.observe(host);
  const seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
  seen.observe(host);
  size();

  const ray = new THREE.Raycaster();
  return {
    scene, camera, renderer, draw,
    /** Where a pointer event landed, from -1 to 1 across and up. */
    ndc(e: PointerEvent) {
      const box = renderer.domElement.getBoundingClientRect();
      return new THREE.Vector2(((e.clientX - box.left) / box.width) * 2 - 1, -((e.clientY - box.top) / box.height) * 2 + 1);
    },
    hit(at: THREE.Vector2, among: THREE.Object3D[] = scene.children) {
      ray.setFromCamera(at, camera);
      return ray.intersectObjects(among, true)[0];
    },
    stop() { cancelAnimationFrame(frame); frame = 0; },
    animate(step: (dt: number) => void) { tick = step; if (!frame) frame = requestAnimationFrame(loop); },
    dispose() {
      cancelAnimationFrame(frame);
      resized.disconnect();
      seen.disconnect();
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        mesh.geometry?.dispose();
        for (const m of [mesh.material].flat().filter(Boolean)) { (m as THREE.MeshStandardMaterial).map?.dispose(); m.dispose(); }
      });
      renderer.dispose();
      renderer.forceContextLoss(); // browsers allow only a handful of these at once
      renderer.domElement.remove();
    },
  };
}
export type Stage = ReturnType<typeof createStage>;

/** Text drawn onto a picture, for the face of a tile or a floating label. */
export function textTexture(text: string, { w = 256, h = 256, color = "#fff", bg = "", size = 0 } = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext("2d")!;
  if (bg) { c.fillStyle = bg; c.fillRect(0, 0, w, h); }
  const family = getComputedStyle(document.body).fontFamily;
  let px = size || Math.round(h * 0.5);
  const font = () => { c.font = `700 ${px}px ${family}`; };
  font();
  while (px > 10 && c.measureText(text).width > w * 0.9) { px -= 2; font(); }
  c.fillStyle = color;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(text, w / 2, h / 2 + px * 0.04);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
