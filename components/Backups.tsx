import { type ChangeEvent, useState } from "react";
import { type Kind, makeBackup, type Mode, restoreBackup } from "@/lib/backup";
import { download } from "@/lib/export";
import Btn from "./Btn";

const KINDS: { id: Kind; name: string; text: string }[] = [
  { id: "setup", name: "Setup", text: "Settings, presets, scenes and subjects. No history, so it's safe to share with your friend." },
  { id: "study", name: "Study records", text: "Study and break blocks, journal, tests, revisions and parked thoughts." },
  { id: "work", name: "Work records", text: "Work blocks, clients and rates." },
  { id: "full", name: "Full backup", text: "Everything, including photos and music. Use this to move to a new computer." },
];

export default function Backups() {
  const [mode, setMode] = useState<Mode>("merge");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(kind: Kind) {
    setBusy(true);
    try {
      const file = await makeBackup(kind);
      download(file.name, file.blob);
      setMessage(`Saved ${file.name} to your downloads.`);
    } catch (error) {
      setMessage(`Couldn't make the file: ${(error as Error).message}`);
    }
    setBusy(false);
  }

  async function restore(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (mode === "replace" && !confirm("Replace what's in this browser with the file's contents? This can't be undone.")) return;
    setBusy(true);
    try {
      setMessage(await restoreBackup(file, mode));
    } catch (error) {
      setMessage((error as Error).message);
    }
    setBusy(false);
  }

  return (
    <>
      {message && <p className="notice" role="status">{message}</p>}
      <div className="cards">
        {KINDS.map((k) => (
          <button key={k.id} className="card tile" disabled={busy} onClick={() => save(k.id)}>
            <strong>Save {k.name.toLowerCase()} ↓</strong>
            <span className="muted small">{k.text}</span>
          </button>
        ))}
      </div>
      <section className="card">
        <h2>Restore from a file</h2>
        <div className="segmented" role="group" aria-label="How to restore">
          <Btn aria-pressed={mode === "merge"} onClick={() => setMode("merge")}>Merge: add what's new</Btn>
          <Btn aria-pressed={mode === "replace"} onClick={() => setMode("replace")}>Replace: overwrite</Btn>
        </div>
        <p className="muted small">
          {mode === "merge" ? "Keeps what you have. Adds missing entries and skips any that would count the same time twice."
            : "Overwrites whatever the file covers. A work file leaves your study records alone, and the other way round."}
        </p>
        <label className="file">{busy ? "Working…" : "Choose a backup file"}<input type="file" accept=".json,.zip" disabled={busy} onChange={restore} /></label>
        <p className="muted small">Files are not password-protected. Keep full backups and records somewhere private.</p>
      </section>
    </>
  );
}
