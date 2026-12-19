import { useLiveQuery } from "dexie-react-hooks";
import { type ChangeEvent, useEffect, useState } from "react";
import { db, newId, saveSettings } from "@/lib/db";
import { cssFilter, FILTER_CONTROLS, PHOTO_LOOKS, SLIDE_EFFECTS } from "@/lib/presets";
import type { Filter, Settings } from "@/lib/types";
import { NumberField, Range, Toggle } from "./ui";
import { orderPhotos } from "./Wallpaper";
import Btn from "./Btn";

export default function PhotoStudio({ settings }: { settings: Settings }) {
  const stored = useLiveQuery(() => db.files.where("type").equals("photo").toArray());
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<string | null>(null); // null edits all photos
  const [name, setName] = useState("");
  useEffect(() => {
    const made = Object.fromEntries((stored ?? []).map((p) => [p.id, URL.createObjectURL(p.blob)]));
    setUrls(made);
    return () => Object.values(made).forEach(URL.revokeObjectURL);
  }, [stored]);

  const photos = orderPhotos(stored ?? [], settings.photoOrder);
  const override = selected ? settings.photoOverrides[selected] : undefined;
  const filter = override?.filter ?? settings.photoLook;

  const setOverride = (id: string, patch: object) =>
    saveSettings({ photoOverrides: { ...settings.photoOverrides, [id]: { ...settings.photoOverrides[id], ...patch } } });
  const setFilter = (next: Filter) => (selected ? setOverride(selected, { filter: next }) : saveSettings({ photoLook: next }));

  async function add(e: ChangeEvent<HTMLInputElement>) {
    const files = [...(e.target.files ?? [])].filter((f) => f.type.startsWith("image/"));
    e.target.value = "";
    if (!files.length) return;
    const added = files.map((f) => ({ id: newId(), type: "photo" as const, name: f.name, blob: f }));
    await db.files.bulkAdd(added);
    await saveSettings({ wall: photos.length + added.length > 1 ? "slideshow" : "photo", wallPhoto: added[0].id });
  }

  function shift(index: number, by: number) {
    const ids = photos.map((p) => p.id);
    [ids[index], ids[index + by]] = [ids[index + by], ids[index]];
    void saveSettings({ photoOrder: ids });
  }

  return (
    <section className="card">
      <h2>Your photos</h2>
      <p className="muted small">Stored only on this laptop.</p>
      <div className="row">
        <label className="file">Add photos<input type="file" accept="image/*" multiple onChange={add} /></label>
        {photos.length > 0 && <>
          <Btn aria-pressed={settings.wall === "photo"} onClick={() => saveSettings({ wall: "photo" })}>Single photo</Btn>
          <Btn aria-pressed={settings.wall === "slideshow"} onClick={() => saveSettings({ wall: "slideshow" })}>Slideshow</Btn>
        </>}
      </div>
      {photos.length > 0 && (
        <>
          <div className="thumbs">
            {photos.map((p, i) => (
              <figure key={p.id} className={selected === p.id ? "selected" : ""}>
                <button title={p.name} aria-label={`Edit ${p.name}`} onClick={() => { setSelected(selected === p.id ? null : p.id); void saveSettings({ wallPhoto: p.id }); }}
                  style={{ backgroundImage: urls[p.id] && `url(${urls[p.id]})`, filter: cssFilter({ ...(settings.photoOverrides[p.id]?.filter ?? settings.photoLook), blur: 0 }) }} />
                <figcaption>
                  <button className="link" aria-label="Move earlier" disabled={i === 0} onClick={() => shift(i, -1)}>←</button>
                  <button className="link" aria-label={`Remove ${p.name}`} onClick={() => { setSelected(null); void db.files.delete(p.id); }}>×</button>
                  <button className="link" aria-label="Move later" disabled={i === photos.length - 1} onClick={() => shift(i, 1)}>→</button>
                </figcaption>
              </figure>
            ))}
          </div>

          <h3>Filters for {selected ? "the selected photo" : "all photos"}</h3>
          {selected && (
            <div className="row">
              <label>Show this one during
                <select value={override?.use ?? ""} onChange={(e) => setOverride(selected, { use: e.target.value || undefined })}>
                  <option value="">Study and breaks</option><option value="study">Study only</option><option value="break">Breaks only</option>
                </select>
              </label>
              <Btn onClick={() => setOverride(selected, { filter: undefined })}>Use the all-photos filter</Btn>
              <Btn onClick={() => setSelected(null)}>Done</Btn>
            </div>
          )}
          <div className="chips left">
            {[...PHOTO_LOOKS, ...settings.myPhotoLooks].map((l, i) => (
              <span key={`${i}-${l.name}`} className="preset">
                <Btn onClick={() => setFilter(l.filter)}>{l.name}</Btn>
                {i >= PHOTO_LOOKS.length && <button className="link" aria-label={`Remove filter ${l.name}`}
                  onClick={() => saveSettings({ myPhotoLooks: settings.myPhotoLooks.filter((x) => x.name !== l.name) })}>×</button>}
              </span>
            ))}
          </div>
          <div className="mixer">
            {FILTER_CONTROLS.map(([key, label, min, max]) => (
              <Range key={key} label={label} min={min} max={max} value={filter[key]} onChange={(v) => setFilter({ ...filter, [key]: v })} />
            ))}
          </div>
          <form className="row" onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            void saveSettings({ myPhotoLooks: [...settings.myPhotoLooks.filter((x) => x.name !== name.trim()), { name: name.trim(), filter }] });
            setName("");
          }}>
            <input aria-label="Filter name" placeholder="Name this filter" value={name} maxLength={30} onChange={(e) => setName(e.target.value)} />
            <Btn type="submit">Save filter</Btn>
          </form>

          <h3>Slideshow</h3>
          <div className="grid">
            <label>Transition
              <select value={settings.slideFx} onChange={(e) => saveSettings({ slideFx: e.target.value as Settings["slideFx"] })}>
                {SLIDE_EFFECTS.map((fx) => <option key={fx} value={fx}>{fx === "kenburns" ? "Ken Burns drift" : fx}</option>)}
              </select>
            </label>
            <label>Fit
              <select value={settings.photoFit} onChange={(e) => saveSettings({ photoFit: e.target.value as Settings["photoFit"] })}>
                <option value="cover">Fill the screen</option><option value="contain">Show the whole photo</option>
              </select>
            </label>
            <NumberField label="Seconds per photo" value={settings.wallEvery} min={5} max={3600} onSave={(wallEvery) => saveSettings({ wallEvery })} />
          </div>
          <Toggle label="Shuffle" checked={settings.wallShuffle} onChange={(wallShuffle) => saveSettings({ wallShuffle })} />
        </>
      )}
    </section>
  );
}
