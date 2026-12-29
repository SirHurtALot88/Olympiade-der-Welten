/**
 * FREIGESCHALTETE FIGUREN (26.12., Werkstatt Schritt 5): die Ablage neben der Werkstatt, `<Volume>/werkstatt/freigeschaltet.json`
 * und `freigeschaltet/` (Bilder). Jede Freigabe ist ein fester Stand der Figur; spätere Änderungen in der Werkstatt wirken erst
 * mit erneutem Freischalten. Nur neue Spiele lesen die Datei (`lib/werkstatt/freigabe-spiel.ts`), kein laufendes Spiel.
 * Jede Änderung zählt `stand` hoch: das ist die neue Ausgabe der Spielerliste. NUR SERVER.
 */
import fs from "node:fs";
import path from "node:path";

import { schreibeJsonSicher, standDatei, type WerkstattAenderungen } from "@/lib/werkstatt/ablage";
import type { WerkstattBeziehung, WerkstattWerte } from "@/lib/werkstatt/typen";

export type Freigabe = {
  werkstattId: string;
  /** Kennung im Spiel. Bleibt für diese Figur für immer, auch nach Zurücknehmen und erneutem Freischalten. */
  playerId: string;
  name: string;
  werte: WerkstattWerte;
  beziehungen: WerkstattBeziehung[];
  bildUrl: string | null;
  am: string;
  von: string;
  zurueckgezogenAm?: string;
};
/** Freigeschaltete Änderung an einem Spieler, der schon in der Spielerliste steht; die Liste selbst bleibt unberührt. */
export type BestandFreigabe = { aenderungen: WerkstattAenderungen; am: string; von: string };
export type FreigabeAblage = { version: 1; stand: number; figuren: Record<string, Freigabe>; bestand?: Record<string, BestandFreigabe> };

const ordner = () => path.dirname(standDatei());
const ablageDatei = () => path.join(ordner(), "freigeschaltet.json");
export const freigabeBilderOrdner = () => path.join(ordner(), "freigeschaltet");

export function leseFreigaben(): FreigabeAblage {
  try {
    // Eine kaputte Datei wirft: ein neues Spiel soll nicht still ohne die freigeschalteten Figuren beginnen.
    return JSON.parse(fs.readFileSync(ablageDatei(), "utf8")) as FreigabeAblage;
  } catch (fehler) {
    if ((fehler as NodeJS.ErrnoException).code === "ENOENT") return { version: 1, stand: 0, figuren: {} };
    throw fehler;
  }
}

export const schreibeFreigaben = (ablage: FreigabeAblage) => schreibeJsonSicher(ablageDatei(), ablage);

/** Die Figuren, die ein neues Spiel bekommt, in fester Reihenfolge. */
export const aktiveFreigaben = (ablage = leseFreigaben()): Freigabe[] =>
  Object.values(ablage.figuren)
    .filter((f) => !f.zurueckgezogenAm)
    .sort((a, b) => a.playerId.localeCompare(b.playerId));

export function zuruecknehmen(werkstattId: string): boolean {
  const ablage = leseFreigaben();
  const figur = ablage.figuren[werkstattId];
  if (!figur || figur.zurueckgezogenAm) return false;
  figur.zurueckgezogenAm = new Date().toISOString();
  ablage.stand += 1;
  schreibeFreigaben(ablage);
  return true;
}

/** Pfad zum Bild einer freigeschalteten eigenen Figur (`<playerId>.jpg`), oder null. */
export function freigabeBildPfad(datei: string): string | null {
  if (!/^player-\d+-[a-z0-9-]+\.jpg$/.test(datei)) return null;
  const pfad = path.join(freigabeBilderOrdner(), datei);
  return fs.existsSync(pfad) ? pfad : null;
}

/** Zeitungszeile einer freigeschalteten Figur. Sie steht nicht am Spieler, damit der Spielstand nicht wächst. */
export function werkstattSpruchFuer(spielerId: string): string | null {
  return Object.values(leseFreigaben().figuren).find((f) => f.playerId === spielerId)?.werte.kurzzeile.trim() || null;
}

/**
 * Warum die freigeschaltete Figur zu wem steht, je Gegenüber (für die Spielerakte). Zurückgenommene zählen mit:
 * in Spielen, die sie schon enthalten, gilt der Grund weiter.
 */
export function werkstattGruendeFuer(spielerId: string): Record<string, string> {
  const figuren = Object.values(leseFreigaben().figuren);
  const idVon = new Map(figuren.map((f) => [f.werkstattId, f.playerId]));
  const gruende: Record<string, string> = {};
  for (const f of figuren) {
    for (const b of f.beziehungen) {
      const zu = b.zu?.startsWith("neu:") ? idVon.get(b.zu.slice(4)) : b.zu;
      if (!zu) continue;
      if (f.playerId === spielerId) gruende[zu] = b.anlass;
      else if (zu === spielerId) gruende[f.playerId] ??= b.anlass;
    }
  }
  return gruende;
}
