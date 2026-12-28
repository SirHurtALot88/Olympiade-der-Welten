import fs from "node:fs";
import path from "node:path";

import { kartenVerzeichnis, type Art } from "@/lib/kartenschmiede/karten-store";

/**
 * Sammlung: jede Mini (oder Box) mit Foto, Malstatus und Karte. Zwei Quellen, eine Liste:
 * - `apps/kartenschmiede/sammlung/bestand.json` plus `fotos/<id>.jpg` im Repo (Claude pflegt das per PR, wenn Chris Fotos schickt),
 * - Einträge im Volume (Art „sammlung“), die Chris im Browser anlegt oder ändert. Sie gewinnen je Id.
 * Die Liste trägt nie Bilddaten, das Foto kommt einzeln über /api/kartenschmiede/sammlung/foto/<id> und wird zwischengespeichert.
 */
export const STATI = ["unbemalt", "grundiert", "bemalt"] as const;
export const ROLLEN = ["held", "gegner", "offen"] as const;
export type Status = (typeof STATI)[number];
export type Rolle = (typeof ROLLEN)[number];

export type Mini = {
  id: string;
  name: string;
  status: Status;
  rolle: Rolle;
  /** Herkunft, frei: „Box Armageddon“, „STL gedruckt“ … */
  herkunft: string;
  /** Wie viele Figuren dieser Eintrag meint (Box mit 10 Sequitors = 10) */
  anzahl: number;
  /** Maps der Kampagne (nur Nummern, keine Rollen: die Sammlung sehen alle Mitspieler, die Kampagne ist Spoiler) */
  maps: number[];
  /** Id der gespeicherten Karte aus dem Reiter „Erstellen“, falls es eine gibt */
  kartenId: string | null;
  notiz: string;
  hatFoto: boolean;
  /** Ändert sich mit jedem Speichern oder Foto: das Foto wird damit neu geladen */
  stand: string;
  quelle: "repo" | "server";
};

const QUELLE = path.join(/*turbopackIgnore: true*/ process.cwd(), "apps", "kartenschmiede", "sammlung");
const text = (w: unknown, max: number) => (typeof w === "string" ? w.trim().slice(0, max) : "");
const ID_MUSTER = /^[a-z0-9-]{8,64}$/i;
export const istSammlungsId = (id: string) => ID_MUSTER.test(id);

/** Macht aus beliebigem Eingabewert einen sauberen Eintrag; Ungültiges wird zu Standardwerten, nie zum Fehler. */
export function bereinigeMini(roh: unknown, id: string, rest: { hatFoto: boolean; stand: string; quelle: "repo" | "server" }): Mini {
  const r = (roh && typeof roh === "object" ? roh : {}) as Record<string, unknown>;
  const status = STATI.includes(r.status as Status) ? (r.status as Status) : "unbemalt";
  const rolle = ROLLEN.includes(r.rolle as Rolle) ? (r.rolle as Rolle) : "offen";
  const anzahl = Math.max(1, Math.min(999, Math.round(Number(r.anzahl)) || 1));
  const maps = Array.isArray(r.maps) ? [...new Set(r.maps.map(Number).filter(n => Number.isInteger(n) && n >= 1 && n <= 20))].sort((a, b) => a - b) : [];
  return {
    id,
    name: text(r.name, 80) || "Ohne Namen",
    status, rolle, anzahl, maps,
    herkunft: text(r.herkunft, 80),
    kartenId: text(r.kartenId, 64) || null,
    notiz: text(r.notiz, 400),
    ...rest,
  };
}

function ladeBestand(): Array<{ mini: Mini; datei: string | null }> {
  const pfad = path.join(QUELLE, "bestand.json");
  if (!fs.existsSync(pfad)) return [];
  let roh: unknown;
  try { roh = JSON.parse(fs.readFileSync(pfad, "utf8")); } catch { return []; }
  const liste = Array.isArray((roh as { minis?: unknown })?.minis) ? ((roh as { minis: unknown[] }).minis) : [];
  const stand = (roh as { stand?: string })?.stand ?? "";
  return liste.flatMap(eintrag => {
    const id = text((eintrag as { id?: unknown })?.id, 64);
    if (!istSammlungsId(id)) return [];
    const datei = path.join(QUELLE, "fotos", `${id}.jpg`);
    const hatFoto = fs.existsSync(datei);
    return [{ mini: bereinigeMini(eintrag, id, { hatFoto, stand: hatFoto ? `${stand}:${fs.statSync(datei).mtimeMs}` : stand, quelle: "repo" }), datei: hatFoto ? datei : null }];
  });
}

type Gespeichert = { inhalt?: Record<string, unknown>; vorschau?: string | null; updatedAt?: string };
const serverOrdner = (sammlung: string) => path.join(kartenVerzeichnis(), sammlung.replace(/[^a-z0-9_-]/gi, "_") || "lokal", "sammlung" satisfies Art);

function ladeServer(sammlung: string): Mini[] {
  const ordner = serverOrdner(sammlung);
  if (!fs.existsSync(ordner)) return [];
  return fs.readdirSync(ordner).filter(n => n.endsWith(".json") && !n.startsWith("_")).flatMap(name => {
    const id = name.slice(0, -5);
    if (!istSammlungsId(id)) return [];
    try {
      const d = JSON.parse(fs.readFileSync(path.join(ordner, name), "utf8")) as Gespeichert;
      if (!d.inhalt) return [];
      return [bereinigeMini(d.inhalt, id, { hatFoto: !!d.vorschau, stand: d.updatedAt ?? "", quelle: "server" })];
    } catch { return []; }
  });
}

/** Repo-Bestand plus Server-Einträge. Ein Server-Eintrag ohne eigenes Foto behält das Repo-Foto. */
export function listeSammlung(sammlung: string): Mini[] {
  const bestand = new Map(ladeBestand().map(b => [b.mini.id, b.mini]));
  for (const s of ladeServer(sammlung)) {
    const repo = bestand.get(s.id);
    bestand.set(s.id, repo && !s.hatFoto ? { ...s, hatFoto: repo.hatFoto, stand: `${repo.stand}|${s.stand}` } : s);
  }
  return [...bestand.values()].sort((a, b) => a.name.localeCompare(b.name, "de"));
}

/** Foto als Bytes: erst das hochgeladene (Server), sonst die Datei im Repo. */
export function sammlungFoto(sammlung: string, id: string): { daten: Buffer; typ: string } | null {
  if (!istSammlungsId(id)) return null;
  const pfad = path.join(serverOrdner(sammlung), `${id}.json`);
  if (fs.existsSync(pfad)) {
    try {
      const vorschau = (JSON.parse(fs.readFileSync(pfad, "utf8")) as Gespeichert).vorschau;
      const m = typeof vorschau === "string" ? /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(vorschau) : null;
      if (m) return { daten: Buffer.from(m[2], "base64"), typ: m[1] };
    } catch { /* weiter zum Repo-Foto */ }
  }
  const repoFoto = path.join(QUELLE, "fotos", `${id}.jpg`);
  return fs.existsSync(repoFoto) ? { daten: fs.readFileSync(repoFoto), typ: "image/jpeg" } : null;
}

export type MapBedarf = { map: number; zugeordnet: number; bemalt: number; grundiert: number; offen: number };

/** Pro Map: wie viele Figuren zugeordnet sind und wie viele davon bemalt, grundiert oder noch offen. Zählt Figuren, nicht Einträge. */
export function bedarfJeMap(minis: Mini[]): MapBedarf[] {
  const karten = new Map<number, MapBedarf>();
  for (const m of minis) for (const n of m.maps) {
    const b = karten.get(n) ?? { map: n, zugeordnet: 0, bemalt: 0, grundiert: 0, offen: 0 };
    b.zugeordnet += m.anzahl;
    if (m.status === "bemalt") b.bemalt += m.anzahl; else if (m.status === "grundiert") b.grundiert += m.anzahl; else b.offen += m.anzahl;
    karten.set(n, b);
  }
  return [...karten.values()].sort((a, b) => a.map - b.map);
}
