import dynamic from "next/dynamic";
import { useState } from "react";
import Btn from "./Btn";

// three.js is fetched only when a game is about to be shown.
const Arcade = dynamic(() => import("./Arcade"), { ssr: false, loading: () => <section className="card muted">Loading games…</section> });

export default function Breaks({ bests }: { bests: Record<string, number> }) {
  const [breathing, setBreathing] = useState(false);
  return (
    <>
      <section className="card center-text">
        <h2>Breathe</h2>
        <div className={`breathe${breathing ? " on" : ""}`}><span /></div>
        <p className="muted">{breathing ? "Breathe in as it grows, out as it shrinks." : "A short reset between sessions."}</p>
        <Btn onClick={() => setBreathing(!breathing)}>{breathing ? "Stop" : "Start"}</Btn>
      </section>
      <Arcade bests={bests} />
    </>
  );
}
