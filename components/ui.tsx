import { Slider, Switch } from "radix-ui";
import { useEffect, useId, useState } from "react";

const PATHS: Record<string, string> = {
  timer: "M12 8v5l3 2M9 2h6M12 5a8 8 0 1 0 0 16 8 8 0 0 0 0-16z",
  history: "M4 6h16M4 12h16M4 18h10",
  stats: "M5 20V10M12 20V4M19 20v-7",
  journal: "M6 3h12v18H6zM9 8h6M9 12h6",
  test: "M9 11l3 3 8-8M20 12v7a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h10",
  work: "M4 8h16v11H4zM9 8V5h6v3M4 13h16",
  revise: "M4 12a8 8 0 0 1 14-5l2 2M20 4v5h-5M20 12a8 8 0 0 1-14 5l-2-2M4 20v-5h5",
  breaks: "M5 8h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16 10h2a2 2 0 0 1 0 4h-2M8 2v3M12 2v3",
  settings: "M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4",
  focus: "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5",
};

export const Icon = ({ name }: { name: string }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>
);

/** A number box that lets you type freely and clamps the value when you leave it. */
export function NumberField(props: { label: string; value: number; min: number; max: number; onSave: (n: number) => void }) {
  const [text, setText] = useState(String(props.value));
  useEffect(() => setText(String(props.value)), [props.value]);
  function commit() {
    const n = Number(text);
    if (text.trim() === "" || !Number.isFinite(n)) return setText(String(props.value));
    const clamped = Math.min(props.max, Math.max(props.min, Math.round(n * 100) / 100));
    setText(String(clamped));
    if (clamped !== props.value) props.onSave(clamped);
  }
  return (
    <label>
      {props.label}
      <input type="number" step="any" min={props.min} max={props.max} value={text} onChange={(e) => setText(e.target.value)} onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && commit()} />
    </label>
  );
}

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (on: boolean) => void }) {
  const id = useId();
  return (
    <div className="check">
      <Switch.Root id={id} className="switch" checked={checked} onCheckedChange={onChange}><Switch.Thumb className="switch-thumb" /></Switch.Root>
      <label htmlFor={id}>{label}</label>
    </div>
  );
}

export function Range({ label, value, min, max, step = 1, onChange }: { label: string; value: number; min: number; max: number; step?: number; onChange: (n: number) => void }) {
  return (
    <div className="slider">
      <span>{label}</span>
      <Slider.Root className="range" value={[value]} min={min} max={max} step={step} onValueChange={([v]) => onChange(v)}>
        <Slider.Track className="range-track"><Slider.Range className="range-fill" /></Slider.Track>
        <Slider.Thumb className="range-thumb" aria-label={label} />
      </Slider.Root>
    </div>
  );
}
