import * as THREE from "three";
import { textTexture, type Colors, type Stage } from "../three/stage";

export interface Api {
  score(n: number): void;
  status(text: string): void;
  /** The round has ended; the message stays until "New game". */
  over(text: string): void;
}

export interface Game {
  update?(dt: number): void;
  tap?(at: THREE.Vector2): void;
  move?(at: THREE.Vector2): void;
  /** Return true if the key was used, so the page doesn't scroll or react to it. */
  key?(code: string): boolean;
  dispose?(): void;
}

export type Make = (stage: Stage, api: Api, colors: Colors) => Game;

export const solid = (color: THREE.ColorRepresentation, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.15, ...extra });

export const box = (w: number, h: number, d: number, material: THREE.Material | THREE.Material[]) =>
  new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);

/** A flat piece of text that faces the camera. */
export function label(text: string, color: string, width: number, height: number) {
  const map = textTexture(text, { w: 1024, h: Math.round((1024 * height) / width), color });
  return new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map, transparent: true }));
}

export function relabel(mesh: THREE.Mesh, text: string, color: string) {
  const material = mesh.material as THREE.MeshBasicMaterial;
  const old = material.map!.image as HTMLCanvasElement;
  material.map!.dispose();
  material.map = textTexture(text, { w: old.width, h: old.height, color });
  material.needsUpdate = true;
}

/** Walks up from whatever was clicked to the object carrying an id. */
export function idOf(object: THREE.Object3D | undefined): number | null {
  for (let o = object; o; o = o.parent ?? undefined) if (typeof o.userData.id === "number") return o.userData.id;
  return null;
}

export const ARROWS: Record<string, { x: number; y: number }> = {
  ArrowLeft: { x: -1, y: 0 }, KeyA: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 }, KeyD: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: 1 }, KeyW: { x: 0, y: 1 }, ArrowDown: { x: 0, y: -1 }, KeyS: { x: 0, y: -1 },
};
