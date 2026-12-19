"use client";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { createStage, themeColors } from "./three/stage";

/** A lamp whose flame grows as today's goal fills, and flickers while you study. */
export default function Lamp({ share, lit, still, look }: { share: number; lit: boolean; still: boolean; look: string }) {
  const host = useRef<HTMLDivElement>(null);
  const live = useRef({ share, lit });
  live.current = { share, lit };
  const redraw = useRef(() => {});

  useEffect(() => {
    let stage;
    try { stage = createStage(host.current!, { fov: 30, fps: 30 }); } catch { return; }
    const c = themeColors();
    stage.camera.position.set(0, 1.9, 9);
    stage.camera.lookAt(0, 0.7, 0);
    const brass = new THREE.MeshStandardMaterial({ color: "#c8922e", metalness: 0.65, roughness: 0.3, side: THREE.DoubleSide });
    const profile = [[0, -0.75], [0.8, -0.72], [0.35, -0.45], [0.28, -0.2], [0.9, 0], [1.55, 0.35], [1.7, 0.55], [1.55, 0.57], [0, 0.35]];
    const bowl = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 48), brass);
    const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.35), new THREE.MeshStandardMaterial({ color: c.text }));
    wick.position.y = 0.6;
    const drop = [[0, 0], [0.3, 0.16], [0.38, 0.45], [0.24, 0.85], [0.08, 1.2], [0, 1.45]].map(([x, y]) => new THREE.Vector2(x, y));
    const flame = new THREE.Group();
    const outer = new THREE.Mesh(new THREE.LatheGeometry(drop, 32), new THREE.MeshBasicMaterial({ color: "#ff8a1f", transparent: true, opacity: 0.85 }));
    const inner = new THREE.Mesh(new THREE.LatheGeometry(drop, 32), new THREE.MeshBasicMaterial({ color: "#ffe27a" }));
    inner.scale.setScalar(0.55);
    inner.position.z = 0.2;
    flame.add(outer, inner);
    flame.position.y = 0.72;
    const glow = new THREE.PointLight("#ff9a3c", 6, 8);
    glow.position.set(0, 1.4, 0.6);
    const halo = new THREE.Mesh(new THREE.RingGeometry(1.9, 1.96, 64), new THREE.MeshBasicMaterial({ color: c.accent, transparent: true, opacity: 0.6, side: THREE.DoubleSide }));
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = -0.74;
    stage.scene.add(bowl, wick, flame, glow, halo);

    let t = 0, size = 0;
    const pose = (dt: number) => {
      t += dt;
      const { share, lit } = live.current;
      const goal = 0.35 + Math.min(share, 1) * 0.85;
      size = dt ? size + (goal - size) * Math.min(1, dt * 4) : goal;
      const flicker = lit ? Math.sin(t * 11) * 0.05 + Math.sin(t * 23) * 0.03 : Math.sin(t * 2) * 0.015;
      flame.scale.set(size * (1 - flicker), size * (1 + flicker * 2), size * (1 - flicker));
      flame.rotation.z = lit ? Math.sin(t * 5) * 0.04 : 0;
      glow.intensity = 2 + size * 7 + flicker * 12;
    };
    pose(0);
    const calm = still || matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (calm) { redraw.current = () => { pose(0); stage.draw(); }; stage.draw(); }
    else { redraw.current = () => {}; stage.animate(pose); }
    return () => stage.dispose();
  }, [still, look]);

  useEffect(() => redraw.current(), [share]);
  return <div className="lamp" ref={host} role="img" aria-label={`Lamp showing ${Math.round(share * 100)}% of today's goal`} />;
}
