"use client";
import { useEffect, useRef, useState } from "react";
import { saveSettings } from "@/lib/db";
import Btn from "./Btn";
import { breakout, dodge, snake, stack, whack } from "./games/action";
import { capitals, memory, simon, sums, twenty48 } from "./games/puzzles";
import type { Make } from "./games/types";
import { createStage, themeColors } from "./three/stage";

export const GAMES: { id: string; name: string; icon: string; how: string; make: Make }[] = [
  { id: "memory", name: "Memory pairs", icon: "🃏", how: "Flip and match", make: memory },
  { id: "sums", name: "Quick sums", icon: "✖️", how: "CSAT warm-up", make: sums },
  { id: "capitals", name: "State capitals", icon: "🗺️", how: "Prelims recall", make: capitals },
  { id: "simon", name: "Pattern echo", icon: "🎵", how: "Repeat the sequence", make: simon },
  { id: "2048", name: "2048", icon: "🔢", how: "Merge the numbers", make: twenty48 },
  { id: "whack", name: "Catch the idea", icon: "💡", how: "Quick reactions", make: whack },
  { id: "stack", name: "Tower stack", icon: "🏗️", how: "One-button timing", make: stack },
  { id: "snake", name: "Snake", icon: "🐍", how: "Arrows or WASD", make: snake },
  { id: "breakout", name: "Brick breaker", icon: "🧱", how: "Mouse or arrows", make: breakout },
  { id: "dodge", name: "Rock dodge", icon: "🚀", how: "Left and right", make: dodge },
];

function Board({ game, best, onScore }: { game: (typeof GAMES)[number]; best: number; onScore: (n: number) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const [score, setScore] = useState(0);
  const [status, setStatus] = useState("");
  const [over, setOver] = useState("");
  const [failed, setFailed] = useState(false);
  const report = useRef(onScore);
  report.current = onScore;

  useEffect(() => {
    const el = host.current!;
    let stage;
    try { stage = createStage(el); } catch { setFailed(true); return; }
    const made = game.make(stage, {
      score: (n) => { setScore(n); report.current(n); },
      status: setStatus,
      over: setOver,
    }, themeColors());
    const canvas = stage.renderer.domElement;
    const down = (e: PointerEvent) => { el.focus({ preventScroll: true }); made.tap?.(stage.ndc(e)); };
    const move = (e: PointerEvent) => made.move?.(stage.ndc(e));
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.key === "Tab" || e.key === "Escape") return;
      e.stopPropagation(); // the app's own shortcuts stay out of the game
      if (made.key?.(e.code) || e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault(); // and the page stays still
    };
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    el.addEventListener("keydown", key);
    // A game you've clicked away from waits for you.
    stage.animate((dt) => { if (document.activeElement === el) made.update?.(dt); });
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: "nearest" });
    return () => {
      el.removeEventListener("keydown", key);
      made.dispose?.();
      stage.dispose();
    };
  }, [game]);

  return (
    <>
      <div className="row between">
        <strong>Score {score}</strong>
        <span className="muted small" role="status">{over || status}</span>
        <span className="muted">Best {best}</span>
      </div>
      <div className="arcade-screen" ref={host} tabIndex={0} aria-label={`${game.name}. ${over || status}`}>
        {failed && <p className="muted">This game needs 3D graphics, which this browser isn't providing.</p>}
        <span className="arcade-paused">Paused. Click to carry on.</span>
      </div>
    </>
  );
}

export default function Arcade({ bests }: { bests: Record<string, number> }) {
  const [id, setId] = useState("");
  const [round, setRound] = useState(0);
  const game = GAMES.find((g) => g.id === id);
  return (
    <section className="card">
      <h2>Arcade</h2>
      <div className="arcade-list">
        {GAMES.map((g) => (
          <button key={g.id} className="card tile arcade-tile" aria-pressed={id === g.id} onClick={() => { setId(g.id); setRound((r) => r + 1); }}>
            <span aria-hidden="true">{g.icon}</span><strong>{g.name}</strong>
            <span className="muted small">{g.how}{bests[g.id] ? ` · best ${bests[g.id]}` : ""}</span>
          </button>
        ))}
      </div>
      {game && (
        <>
          <Board key={`${game.id}-${round}`} game={game} best={bests[game.id] ?? 0}
            onScore={(n) => { if (n > (bests[game.id] ?? 0)) void saveSettings({ bests: { ...bests, [game.id]: n } }); }} />
          <div className="row center">
            <Btn onClick={() => setRound(round + 1)}>New game</Btn>
            <Btn onClick={() => setId("")}>Close</Btn>
          </div>
        </>
      )}
    </section>
  );
}
