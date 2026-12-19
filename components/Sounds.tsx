import { useLiveQuery } from "dexie-react-hooks";
import { type ChangeEvent, type FormEvent, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { isPlaying, onSound, playMix, SOUNDS, stopSound } from "@/lib/audio";
import { db, newId, saveSettings } from "@/lib/db";
import { CHORDS, MIXES } from "@/lib/presets";
import type { Mix, Settings } from "@/lib/types";
import { Range } from "./ui";
import Btn from "./Btn";

export function applyMix(mix: Mix) {
  void saveSettings({ mix: mix.mix, chords: mix.chords, pace: mix.pace });
  playMix(mix.mix, mix.chords, mix.pace);
}

/** Stays mounted while you move between pages, so sound keeps playing. */
export default function Sounds({ settings }: { settings: Settings }) {
  const playing = useSyncExternalStore(onSound, isPlaying, () => false);
  const [name, setName] = useState("");
  const tracks = useLiveQuery(() => db.files.where("type").equals("audio").toArray());
  const [track, setTrack] = useState<number | null>(null);
  const player = useRef<HTMLAudioElement>(null);
  const { mix, chords, pace, myMixes } = settings;

  useEffect(() => {
    const audio = player.current;
    const file = track === null ? undefined : tracks?.[track];
    if (!audio || !file) return;
    const url = URL.createObjectURL(file.blob);
    audio.src = url;
    void audio.play().catch(() => {});
    return () => { audio.pause(); URL.revokeObjectURL(url); };
  }, [track, tracks]);

  async function add(e: ChangeEvent<HTMLInputElement>) {
    const files = [...(e.target.files ?? [])];
    e.target.value = "";
    await db.files.bulkAdd(files.map((f) => ({ id: newId(), type: "audio" as const, name: f.name, blob: f })));
  }

  const change = (patch: Partial<Mix>) => {
    const next = { name: "", mix, chords, pace, ...patch };
    applyMix(next);
  };

  function save(e: FormEvent) {
    e.preventDefault();
    const title = name.trim();
    if (!title) return;
    void saveSettings({ myMixes: [...myMixes.filter((m) => m.name !== title), { name: title, mix, chords, pace }] });
    setName("");
  }

  return (
    <details className="card sounds" data-tour="sounds">
      <summary>Sounds {playing && <span className="eq" aria-label="playing"><i /><i /><i /></span>}</summary>
      <div className="row">
        <Btn className="primary" onClick={() => (playing ? stopSound() : playMix(Object.keys(mix).length ? mix : MIXES[0].mix, chords, pace))}>
          {playing ? "Stop sound" : "Play my mix"}
        </Btn>
      </div>
      <div className="chips left">
        {[...MIXES, ...myMixes].map((m, i) => (
          <span key={`${i}-${m.name}`} className="preset">
            <Btn onClick={() => applyMix(m)}>{m.name}</Btn>
            {i >= MIXES.length && <button className="link" aria-label={`Remove mix ${m.name}`} onClick={() => saveSettings({ myMixes: myMixes.filter((x) => x.name !== m.name) })}>×</button>}
          </span>
        ))}
      </div>
      <div className="mixer">
        {SOUNDS.map((s) => (
          <Range key={s.id} label={s.name} min={0} max={1} step={0.02} value={mix[s.id] ?? 0} onChange={(v) => change({ mix: { ...mix, [s.id]: v } })} />
        ))}
      </div>
      <div className="grid">
        <label>Chord style
          <select value={chords} onChange={(e) => change({ chords: e.target.value })}>
            {CHORDS.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <Range label={`Seconds per chord: ${pace}`} min={4} max={16} value={pace} onChange={(v) => change({ pace: v })} />
      </div>
      <form className="row" onSubmit={save}>
        <input aria-label="Mix name" placeholder="Name this mix" value={name} maxLength={30} onChange={(e) => setName(e.target.value)} />
        <Btn type="submit">Save mix</Btn>
      </form>
      <p className="muted small">Your own music stays on this laptop.</p>
      <ul className="list">
        {tracks?.map((t, i) => (
          <li key={t.id}>
            <button className="link grow left" onClick={() => setTrack(i)}>{track === i ? "♪ " : ""}{t.name}</button>
            <button className="link" aria-label={`Remove ${t.name}`} onClick={() => { setTrack(null); void db.files.delete(t.id); }}>×</button>
          </li>
        ))}
      </ul>
      <audio ref={player} controls hidden={track === null} onEnded={() => tracks && track !== null && setTrack((track + 1) % tracks.length)} loop={tracks?.length === 1} />
      <label className="file">Add music files<input type="file" accept="audio/*" multiple onChange={add} /></label>
    </details>
  );
}
