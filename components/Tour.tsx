import { useEffect, useState } from "react";
import { saveSettings } from "@/lib/db";
import Btn from "./Btn";

const STEPS = [
  { target: "", title: "Welcome to Lampwick", text: "A quick tour. First, how much do you want on screen? You can change this any time in Settings." },
  { target: "clock", title: "Your clock", text: "Pomodoro counts down. Stopwatch counts up for long sittings. Press Start, or the space bar." },
  { target: "subjects", title: "Pick a subject", text: "Switch whenever you like. Each subject gets its own time without restarting the clock." },
  { target: "today", title: "Today at a glance", text: "Your goal ring, totals and streak all come from the same timeline, so they always agree." },
  { target: "nav", title: "Explore", text: "History lets you fix mistakes, Stats shows patterns, Journal holds your day-start and day-end notes." },
];

export default function Tour({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState(0);
  const [box, setBox] = useState<DOMRect | null>(null);
  const { target, title, text } = STEPS[step];

  useEffect(() => {
    const el = target ? document.querySelector(`[data-tour="${target}"]`) : null;
    if (!el) return setBox(null);
    el.scrollIntoView({ block: "nearest" });
    const measure = () => setBox(el.getBoundingClientRect());
    measure();
    addEventListener("resize", measure);
    addEventListener("scroll", measure);
    return () => { removeEventListener("resize", measure); removeEventListener("scroll", measure); };
  }, [target]);

  const finish = () => { void saveSettings({ tourDone: true }); onClose(); };
  const next = () => (step === STEPS.length - 1 ? finish() : setStep(step + 1));

  return (
    <div className="tour" role="dialog" aria-modal="true" aria-label="Guided tour">
      {box ? <div className="spot" style={{ top: box.top - 6, left: box.left - 6, width: box.width + 12, height: box.height + 12 }} /> : <div className="shade" />}
      <div className="card tip" key={step}>
        <h2>{title}</h2>
        <p>{text}</p>
        <div className="row between">
          <button className="link" onClick={finish}>Skip tour</button>
          {step === 0 ? (
            <div className="row">
              <Btn onClick={() => { void saveSettings({ level: "basic" }); next(); }}>Keep it basic</Btn>
              <Btn className="primary" autoFocus onClick={() => { void saveSettings({ level: "advanced" }); next(); }}>Show everything</Btn>
            </div>
          ) : (
            <Btn className="primary" autoFocus onClick={next}>{step === STEPS.length - 1 ? "Done" : "Next"}</Btn>
          )}
        </div>
      </div>
    </div>
  );
}
