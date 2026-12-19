import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { db, get, loadState, put, type StoredFile } from "./db";
import { DEFAULT_SETTINGS, DEFAULT_TIMER } from "./defaults";
import type { Session, Settings, Subject } from "./types";

export type Kind = "setup" | "study" | "work" | "full";
export type Mode = "merge" | "replace";

const STUDY_KEYS = ["journal", "notes", "revisions", "results"] as const;
const WORK_KEYS = ["clients"] as const;
// Personal or tied to files on this computer, so they stay out of a setup file you might share.
const NOT_SHARED: (keyof Settings)[] = ["examDate", "examHours", "wallPhoto", "photoOverrides", "photoOrder", "tourDone"];
const CUSTOM_LISTS = ["customPresets", "myMixes", "myScenes", "myPhotoLooks", "myTests"] as const;

const isWork = (s: Session) => s.kind === "work";
const read = async (keys: readonly string[]) =>
  Object.fromEntries(await Promise.all(keys.map(async (k) => [k, await get(k, undefined)])));

export async function makeData(kind: Kind) {
  const { settings, subjects, sessions } = await loadState();
  const base = { app: "lampwick", version: 2, kind };
  if (kind === "setup") {
    const shared = Object.fromEntries(Object.entries(settings).filter(([k]) => !NOT_SHARED.includes(k as keyof Settings)));
    return { ...base, settings: shared, subjects };
  }
  if (kind === "study") return { ...base, subjects, sessions: sessions.filter((s) => !isWork(s)), extras: await read(STUDY_KEYS) };
  if (kind === "work") return { ...base, sessions: sessions.filter(isWork), extras: await read(WORK_KEYS) };
  return { ...base, settings, subjects, sessions, extras: await read([...STUDY_KEYS, ...WORK_KEYS]) };
}

/** A full backup is a zip holding the data plus your photos and music. The rest are plain JSON. */
export async function makeBackup(kind: Kind): Promise<{ name: string; blob: Blob }> {
  const data = await makeData(kind);
  const name = `lampwick-${kind}-${new Date().toLocaleDateString("sv")}`;
  if (kind !== "full") return { name: `${name}.json`, blob: new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }) };
  const entries: Record<string, Uint8Array> = {};
  const list = [];
  for (const f of await db.files.toArray()) {
    entries[`files/${f.id}`] = new Uint8Array(await f.blob.arrayBuffer());
    list.push({ id: f.id, type: f.type, name: f.name, mime: f.blob.type });
  }
  entries["data.json"] = strToU8(JSON.stringify({ ...data, files: list }));
  // Photos and music are already compressed, so they are only stored, not squeezed again.
  return { name: `${name}.zip`, blob: new Blob([zipSync(entries, { level: 0 }) as BlobPart], { type: "application/zip" }) };
}

const bad = () => new Error("That file isn't a Lampwick backup.");
const isList = (v: any, check: (x: any) => boolean) => Array.isArray(v) && v.every(check);
const hasId = (x: any) => typeof x?.id === "string";

export function parseBackup(text: string) {
  let data: any;
  try { data = JSON.parse(text); } catch { throw bad(); }
  if (data?.app !== "lampwick") throw bad();
  data.kind ??= "full"; // v1 backups had no kind
  if (!["setup", "study", "work", "full"].includes(data.kind)) throw bad();
  const session = (s: any) => hasId(s) && ["study", "break", "work"].includes(s.kind) && Number.isFinite(s.start) && (s.end === null || Number.isFinite(s.end));
  if (data.kind !== "setup" && !isList(data.sessions, session)) throw bad();
  if (data.kind !== "work" && !isList(data.subjects, (s) => hasId(s) && typeof s.name === "string")) throw bad();
  if ((data.kind === "setup" || data.kind === "full") && (typeof data.settings !== "object" || !data.settings)) throw bad();
  for (const key of ["notes", "revisions", "results", "clients"]) {
    const value = data.extras?.[key];
    if (value != null && !isList(value, hasId)) throw bad();
  }
  return data;
}

/** Keeps only settings this version knows, and only if they are the right type. */
export function cleanSettings(input: Record<string, unknown>): Partial<Settings> {
  const shape = (v: unknown) => (Array.isArray(v) ? "array" : v === null ? "null" : typeof v);
  return Object.fromEntries(Object.entries(input).filter(([k, v]) =>
    k in DEFAULT_SETTINGS && shape(v) === shape(DEFAULT_SETTINGS[k as keyof Settings]))) as Partial<Settings>;
}

/** Items already here win; new ones are added. */
export const unite = <T>(mine: T[], theirs: T[], key: (x: T) => string): T[] => {
  const have = new Set(mine.map(key));
  return [...mine, ...theirs.filter((x) => !have.has(key(x)))];
};

/** Adds blocks that are new and don't overlap anything, so no time is ever counted twice. */
export function newSessions(mine: Session[], theirs: Session[]) {
  const all = [...mine];
  const add: Session[] = [];
  let skipped = 0;
  for (const s of theirs) {
    if (s.end === null || all.some((o) => o.id === s.id)) continue;
    if (all.some((o) => s.start < (o.end ?? Date.now()) && s.end! > o.start)) skipped++;
    else { all.push(s); add.push(s); }
  }
  return { add, skipped };
}

/** Reads a .json or .zip backup and merges it in, or replaces what it covers. */
export async function restoreBackup(file: Blob, mode: Mode): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let zip: Record<string, Uint8Array> | null = null;
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
    try { zip = unzipSync(bytes); } catch { throw bad(); }
    if (!zip["data.json"]) throw bad();
  }
  const data = parseBackup(zip ? strFromU8(zip["data.json"]) : new TextDecoder().decode(bytes));
  const files: StoredFile[] = zip
    ? (data.files ?? []).filter((f: any) => hasId(f) && zip![`files/${f.id}`] && /^(image|audio)\//.test(f.mime))
        .map((f: any) => ({ id: f.id, type: f.type === "audio" ? "audio" : "photo", name: String(f.name), blob: new Blob([zip![`files/${f.id}`] as BlobPart], { type: f.mime }) }))
    : [];
  const kind: Kind = data.kind;
  const replace = mode === "replace";
  let skipped = 0;
  let added = 0;

  await db.transaction("rw", db.sessions, db.kv, db.files, async () => {
    const run = await get<{ finishedAt: number | null } | null>("test", null);
    if (run && run.finishedAt === null) throw new Error("Finish the running test before restoring.");

    if (kind !== "setup") {
      const covered = (s: Session) => kind === "full" || isWork(s) === (kind === "work");
      if (replace) {
        await db.sessions.filter(covered).delete();
        if (covered({ kind: "study" } as Session)) await put("timer", { ...DEFAULT_TIMER, checkedAt: Date.now() });
      }
      const result = newSessions(await db.sessions.toArray(), data.sessions.filter(covered));
      await db.sessions.bulkAdd(result.add);
      skipped = result.skipped;
      added = result.add.length;
      const keys = kind === "study" ? STUDY_KEYS : kind === "work" ? WORK_KEYS : [...STUDY_KEYS, ...WORK_KEYS];
      for (const key of keys) {
        const theirs = data.extras?.[key];
        if (replace) {
          if (theirs == null) await db.kv.delete(key);
          else await put(key, theirs);
        } else if (theirs != null) {
          if (key === "journal") await put(key, { ...theirs, ...(await get(key, {})) });
          else await put(key, unite(await get<{ id: string }[]>(key, []), theirs, (x) => x.id));
        }
      }
    }

    if (data.subjects) {
      // Subjects are only ever added or renamed, never dropped, so old history keeps its names.
      const mine = await get<Subject[]>("subjects", (await loadState()).subjects);
      await put("subjects", replace ? unite(data.subjects as Subject[], mine, (s) => s.id) : unite(mine, data.subjects as Subject[], (s) => s.id));
    }

    if (data.settings) {
      const mine = (await loadState()).settings;
      const theirs = cleanSettings(data.settings);
      // Setup files are meant to be applied. Merging a full backup keeps your current choices.
      // A setup file never carries your exam date or photo choices, so replacing with one keeps them.
      const kept = kind === "setup" ? Object.fromEntries(NOT_SHARED.map((k) => [k, mine[k]])) : {};
      const next: any = replace ? { ...DEFAULT_SETTINGS, ...kept, ...theirs, tourDone: true } : kind === "setup" ? { ...mine, ...theirs } : { ...theirs, ...mine };
      if (!replace) for (const key of CUSTOM_LISTS) next[key] = unite<{ name: string }>(mine[key], (theirs[key] ?? []) as { name: string }[], (x) => x.name);
      await put("settings", next);
    }

    if (kind === "full" && zip) {
      if (replace) await db.files.clear();
      await db.files.bulkPut(files);
    }
    if (replace && (kind === "full" || kind === "study")) await db.kv.delete("test");
  });

  if (kind === "setup") return "Setup applied.";
  return `Restored ${added} timeline blocks${files.length ? ` and ${files.length} files` : ""}.` +
    (skipped ? ` Skipped ${skipped} that overlapped time you already have.` : "");
}
