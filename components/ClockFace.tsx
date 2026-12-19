import dynamic from "next/dynamic";
import { useId } from "react";
import { formatClock } from "@/lib/time";
import type { Settings } from "@/lib/types";

// The 3D code is only downloaded if you pick a 3D clock or wallpaper.
const Scene3D = dynamic(() => import("./Scene3D"), { ssr: false });

interface Props {
  face: Settings["face"];
  ms: number; // time shown
  progress: number; // 0..1
  running: boolean;
  label: string;
  still?: boolean;
}

/** Each character rolls in when it changes. */
const Roll = ({ text }: { text: string }) => (
  <>{[...text].map((c, i) => <span key={`${text.length - i}-${c}`} className={c === ":" ? "colon" : "roll"}>{c}</span>)}</>
);

export default function ClockFace({ face, ms, progress, running, label, still = false }: Props) {
  const clip = useId();
  const text = formatClock(ms);
  const state = running ? " running" : "";
  const long = text.length > 5 ? " long" : "";
  const under = <div className="under" role="timer" aria-label={text}>{text}</div>;
  const inside = (
    <div className="inside">
      <div className={`digits${long}`} role="timer" aria-label={text}><Roll text={text} /></div>
      <div className="small label">{label}</div>
    </div>
  );

  if (face === "flip") {
    return (
      <div className={`face flip${state}`} role="timer" aria-label={text}>
        {[...text].map((c, i) => (c === ":" ? <span key={i} className="colon">:</span> : <span key={`${i}-${c}`} className="digit">{c}</span>))}
      </div>
    );
  }
  if (face === "analog") {
    const total = Math.floor(ms / 1000);
    const hand = (deg: number, length: number, cls: string) => (
      <line x1="100" y1="100" x2="100" y2={100 - length} className={cls} transform={`rotate(${deg} 100 100)`} />
    );
    return (
      <div className={`face analog${state}`}>
        <svg viewBox="0 0 200 200" aria-hidden="true">
          <circle cx="100" cy="100" r="92" className="dial" />
          {Array.from({ length: 60 }, (_, i) => (
            <line key={i} x1="100" y1="12" x2="100" y2={i % 5 ? 16 : 22} className="tick" transform={`rotate(${i * 6} 100 100)`} />
          ))}
          {hand(((total / 3600) % 12) * 30, 42, "hour")}
          {hand(((total / 60) % 60) * 6, 62, "minute")}
          {hand((total % 60) * 6, 76, "second")}
          <circle cx="100" cy="100" r="4" className="pin" />
        </svg>
        {under}
      </div>
    );
  }
  if (face === "wick") {
    const height = 20 + (1 - progress) * 110;
    return (
      <div className={`face wick${state}`}>
        <svg viewBox="0 0 120 200" aria-hidden="true">
          <g transform={`translate(60 ${168 - height})`}>
            <path className="flame" d="M0-38C10-24 14-18 14-11a14 14 0 0 1-28 0c0-7 4-13 14-27z" />
            <line className="thread" x1="0" y1="-8" x2="0" y2="2" />
          </g>
          <rect className="wax" x="32" y={168 - height} width="56" height={height} rx="6" />
          <rect className="holder" x="18" y="168" width="84" height="10" rx="5" />
        </svg>
        {under}
      </div>
    );
  }
  if (face === "hourglass") {
    const top = 72 * (1 - progress), bottom = 72 * progress;
    const glass = "M22 14h96c0 52-40 62-40 82s40 30 40 82H22c0-52 40-62 40-82S22 66 22 14z";
    return (
      <div className={`face hourglass${state}`}>
        <svg viewBox="0 0 140 192" aria-hidden="true">
          <clipPath id={clip}><path d={glass} /></clipPath>
          <path d={glass} className="glass" />
          <g clipPath={`url(#${clip})`}>
            <rect className="sand" x="0" y={94 - top} width="140" height={top} />
            <rect className="sand" x="0" y={178 - bottom} width="140" height={bottom} />
            {running && <line className="stream" x1="70" y1="92" x2="70" y2={178 - bottom} />}
          </g>
          <path d="M14 10h112M14 182h112" className="frame" />
        </svg>
        {under}
      </div>
    );
  }
  if (face === "liquid") {
    return (
      <div className={`face liquid${state}`}>
        <div className="bowl">
          <div className="water" style={{ height: `${6 + progress * 90}%` }} />
          {inside}
        </div>
      </div>
    );
  }
  if (face === "torus") {
    return (
      <div className={`face orb torus${state}`}>
        <div className="bowl">
          <Scene3D kind="torus" fill={progress} still={still || !running} fallback="radial-gradient(circle,transparent 55%,var(--accent) 58%,transparent 70%)" />
          {inside}
        </div>
      </div>
    );
  }
  if (face === "cube") {
    // Turns a quarter each minute; every side carries the time so it is always readable.
    const turn = Math.floor(ms / 60_000) * 90;
    return (
      <div className={`face cube${state}`} role="timer" aria-label={text}>
        <div className="stage">
          <div className="box" style={{ transform: `translateZ(calc(var(--side) / -2)) rotateX(-8deg) rotateY(${turn - 14}deg)` }} aria-hidden="true">
            {[0, 90, 180, 270].map((deg) => (
              <div key={deg} className="side" style={{ transform: `rotateY(${deg}deg) translateZ(calc(var(--side) / 2))` }}>
                <span className={`digits${long}`}>{text}</span><span className="small">{label}</span>
              </div>
            ))}
            <div className="lid" />
          </div>
        </div>
        <progress value={progress} max={1} aria-label="Progress" />
      </div>
    );
  }
  if (face === "orb") {
    return (
      <div className={`face orb${state}`}>
        <div className="bowl">
          <Scene3D kind="orb" fill={0.08 + progress * 0.86} still={still || !running} fallback="radial-gradient(circle,var(--accent),transparent 70%)" />
          {inside}
        </div>
      </div>
    );
  }
  const arc = progress > 0 && (
    <circle cx="100" cy="100" r="90" className="arc" pathLength="100" strokeDasharray={`${progress * 100} 100`} transform="rotate(-90 100 100)" />
  );
  if (face === "gyro") {
    return (
      <div className={`face gyro${state}`}>
        <div className="bowl">
          <i /><i /><i />
          <svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="90" className="track" />{arc}</svg>
          {inside}
        </div>
      </div>
    );
  }
  if (face === "ring") {
    return (
      <div className={`face ring${state}`}>
        <div className="bowl">
          <svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="90" className="track" />{arc}</svg>
          {inside}
        </div>
      </div>
    );
  }
  return <div className={`face digital${state}`}><div className={`digits${long}`} role="timer" aria-label={text}><Roll text={text} /></div></div>;
}
