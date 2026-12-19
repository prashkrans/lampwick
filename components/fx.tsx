import { animate, motion, useScroll, useSpring, type Variants } from "motion/react";
import { useEffect, useRef } from "react";
import type { Settings } from "@/lib/types";

const move: Record<Settings["fxTransition"], [Record<string, number | string>, Record<string, number | string>]> = {
  fade: [{}, {}],
  slide: [{ x: 60 }, { x: -60 }],
  zoom: [{ scale: 0.92, y: 24 }, { scale: 1.04 }],
  flip: [{ rotateX: -22, y: 30, transformPerspective: 1200 }, { rotateX: 14, transformPerspective: 1200 }],
  blur: [{ filter: "blur(14px)" }, { filter: "blur(10px)" }],
};

export function pageVariants(kind: Settings["fxTransition"], off: boolean): Variants {
  if (off) return { enter: {}, show: {}, leave: { transition: { duration: 0 } } };
  const rest = { opacity: 1, x: 0, y: 0, scale: 1, rotateX: 0, filter: "blur(0px)" };
  return {
    enter: { opacity: 0, ...move[kind][0] },
    show: { ...rest, transition: { type: "spring", stiffness: 260, damping: 28 }, transitionEnd: { filter: "none", transform: "none" } },
    leave: { opacity: 0, ...move[kind][1], transition: { duration: 0.14 } },
  };
}

/** A number that counts up to its value. */
export function CountUp({ value, format }: { value: number; format: (n: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const from = useRef(0);
  useEffect(() => {
    // Hold on to the element: an animation frame can still arrive after the page has been left.
    const el = ref.current!;
    const show = (n: number) => { from.current = n; el.textContent = format(n); };
    if (document.documentElement.dataset.motion === "none") return show(value);
    const controls = animate(from.current, value, { duration: 0.8, ease: "easeOut", onUpdate: show });
    return () => controls.stop();
  }, [value, format]);
  return <span ref={ref}>{format(from.current)}</span>;
}

export function ScrollBar() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 24 });
  return <motion.div className="scrollbar" style={{ scaleX }} />;
}

/** One pointer listener drives the card spotlight and tilt for the whole page. */
export function usePointerFx(tilt: boolean, spotlight: boolean, calmTimer: boolean) {
  useEffect(() => {
    if (!tilt && !spotlight) return;
    let tilted: HTMLElement | null = null;
    const reset = () => { if (tilted) tilted.style.transform = ""; tilted = null; };
    const move = (e: PointerEvent) => {
      const card = (e.target as Element).closest?.<HTMLElement>(".card, .stats.tiles > div");
      if (!card || (calmTimer && card.closest(".timer-page"))) return reset();
      const box = card.getBoundingClientRect();
      const x = e.clientX - box.left, y = e.clientY - box.top;
      if (spotlight) {
        card.style.setProperty("--mx", `${x}px`);
        card.style.setProperty("--my", `${y}px`);
      }
      // Only small cards tilt: tilting a form while you type in it would be annoying.
      const small = card.matches(".tile, .goal, .stats.tiles > div, .timer, .preview");
      if (tilted !== card) reset();
      if (tilt && small) {
        tilted = card;
        card.style.transform = `perspective(900px) rotateX(${(0.5 - y / box.height) * 6}deg) rotateY(${(x / box.width - 0.5) * 6}deg) translateY(-3px)`;
      }
    };
    addEventListener("pointermove", move, { passive: true });
    return () => { removeEventListener("pointermove", move); reset(); };
  }, [tilt, spotlight, calmTimer]);
}

/** Sparks that follow the pointer. The canvas only draws while there are sparks to show. */
export function Trail() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const c = canvas.getContext("2d")!;
    let sparks: { x: number; y: number; vx: number; vy: number; life: number }[] = [];
    let frame = 0;
    const size = () => { canvas.width = innerWidth; canvas.height = innerHeight; };
    const draw = () => {
      c.clearRect(0, 0, canvas.width, canvas.height);
      const accent = getComputedStyle(document.documentElement).getPropertyValue("--accent");
      sparks = sparks.filter((s) => (s.life -= 0.035) > 0);
      for (const s of sparks) {
        s.x += s.vx; s.y += s.vy; s.vy += 0.04;
        c.globalAlpha = s.life;
        c.fillStyle = accent;
        c.beginPath();
        c.arc(s.x, s.y, s.life * 3.2, 0, Math.PI * 2);
        c.fill();
      }
      frame = sparks.length ? requestAnimationFrame(draw) : 0;
    };
    const move = (e: PointerEvent) => {
      if (sparks.length > 90) return;
      for (let i = 0; i < 2; i++) sparks.push({ x: e.clientX, y: e.clientY, vx: Math.random() * 2 - 1, vy: Math.random() * 2 - 1.4, life: 1 });
      frame ||= requestAnimationFrame(draw);
    };
    size();
    addEventListener("resize", size);
    addEventListener("pointermove", move, { passive: true });
    return () => { cancelAnimationFrame(frame); removeEventListener("resize", size); removeEventListener("pointermove", move); };
  }, []);
  return <canvas ref={ref} className="trail" aria-hidden="true" />;
}
