"use client";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { Day } from "@/lib/analytics";
import { formatDuration } from "@/lib/time";
import { createStage, themeColors } from "./three/stage";

/** Every day as a tower: weeks run left to right, weekdays front to back, height is study time. */
export default function City({ days, still, look }: { days: Day[]; still: boolean; look: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState("Drag to turn. Hover a tower.");
  // Redraw only when the numbers or the colours change.
  const signature = days.map((d) => `${d.key}:${Math.round(d.study / 60_000)}`).join() + look;

  useEffect(() => {
    let stage;
    try { stage = createStage(host.current!, { fov: 35 }); } catch { setTip("3D graphics aren't available here."); return; }
    const c = themeColors();
    const lead = (days[0].date.getDay() + 6) % 7;
    // A single week reads left to right; anything longer is laid out as a calendar.
    const short = days.length <= 7;
    const weeks = short ? days.length : Math.ceil((lead + days.length) / 7);
    const rows = short ? 1 : 7;
    const max = Math.max(3_600_000, ...days.map((d) => d.study));
    const tall = Math.min(8, Math.max(3.5, weeks / 5));
    const geometry = new THREE.BoxGeometry(0.82, 1, 0.82).translate(0, 0.5, 0);
    const towers = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial({ roughness: 0.5 }), days.length);
    const low = new THREE.Color(c.border), high = new THREE.Color(c.accent);
    days.forEach((d, i) => towers.setColorAt(i, d.study ? low.clone().lerp(high, 0.3 + 0.7 * (d.study / max)) : low));
    const place = new THREE.Object3D();
    const build = (grown: number) => {
      days.forEach((d, i) => {
        if (short) place.position.set(i - (days.length - 1) / 2, 0, 0);
        else place.position.set(Math.floor((i + lead) / 7) - (weeks - 1) / 2, 0, ((i + lead) % 7) - 3);
        place.scale.y = Math.max(0.06, (d.study / max) * tall * grown);
        place.updateMatrix();
        towers.setMatrixAt(i, place.matrix);
      });
      towers.instanceMatrix.needsUpdate = true;
    };
    stage.scene.add(towers);
    const ground = new THREE.Mesh(new THREE.BoxGeometry(weeks + 0.8, 0.2, rows + 0.8), new THREE.MeshStandardMaterial({ color: c.card }));
    ground.position.y = -0.11;
    stage.scene.add(ground);

    // Stand just far enough back for every week to fit, whatever the shape of the card.
    const half = Math.tan(THREE.MathUtils.degToRad(stage.camera.fov / 2));
    const distance = Math.max(short ? 13 : 16, ((weeks + 2) / 2) / (half * stage.camera.aspect) + 4);
    stage.camera.position.set(weeks > 20 ? 0.12 : 0.35, 0.62, 0.8).normalize().multiplyScalar(distance);
    const controls = new OrbitControls(stage.camera, stage.renderer.domElement);
    controls.enableZoom = false; // scrolling should still scroll the page
    controls.enablePan = false;
    controls.maxPolarAngle = Math.PI / 2.15;
    controls.target.set(0, 1, 0);
    controls.update();
    controls.addEventListener("change", stage.draw);

    let grown = still || matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 0;
    build(grown);
    if (grown === 1) stage.draw();
    else stage.animate((dt) => {
      if (grown >= 1) return stage.stop(); // still picture from here on; dragging redraws it
      grown = Math.min(1, grown + dt * 1.6);
      build(1 - (1 - grown) ** 3);
    });
    const hover = (e: PointerEvent) => {
      const hit = stage.hit(stage.ndc(e), [towers]);
      const day = hit?.instanceId === undefined ? undefined : days[hit.instanceId];
      if (day) setTip(`${day.date.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" })}: ${formatDuration(day.study)}`);
    };
    stage.renderer.domElement.addEventListener("pointermove", hover);
    return () => { controls.dispose(); towers.dispose(); stage.dispose(); };
  }, [signature, still]);

  return (
    <section className="card">
      <div className="row between"><h2>Study skyline</h2><span className="muted small">{tip}</span></div>
      <div className="city" ref={host} role="img" aria-label="3D chart of study time for each day. The table view below lists the same numbers." />
    </section>
  );
}
