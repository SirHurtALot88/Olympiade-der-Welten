/**
 * Bildbeschreibungen neuer Werkstatt-Figuren (29.12., Chris: „wenn auch die neuen Charaktere sowas haben“). Sie liegen in
 * der Werkstatt-Ablage an der Figur und gehen beim Freischalten unter der Spieler-ID in `player_optik`, wie die der alten
 * Spieler. Kein Spielstand, keine Repo-Datei. NUR SERVER.
 */
import { ladeSpielerOptikInDb } from "@/lib/persistence/spieler-optik-db";
import { getDatabase } from "@/lib/persistence/sqlite";
import { werkstattOptik } from "@/lib/werkstatt/eigene";

/** Die Felder eines Eintrags in `data/generated/spieler-optik.json`. */
export const OPTIK_FELDER = [
  "wesen", "wesenFrei", "geschlecht", "koerperbau", "groesse", "gesicht", "mimik", "haareKopf", "ruestung", "waffen", "kleidung", "farben",
  "pose", "wirkung", "hintergrund", "besonderheiten", "schlagworte", "sicherheit", "alter", "bildstil", "wiedererkennung", "fanWirkung", "detail",
] as const;
const FELDER = new Set<string>(OPTIK_FELDER);
const HOECHSTENS_ZEICHEN = 8000;

export function istOptikEintrag(x: unknown): boolean {
  if (!x || typeof x !== "object" || Array.isArray(x)) return false;
  const schluessel = Object.keys(x);
  return typeof (x as { wesen?: unknown }).wesen === "string" && schluessel.every((k) => FELDER.has(k)) && JSON.stringify(x).length <= HOECHSTENS_ZEICHEN;
}

/** Beim Serverstart und nach jedem Ablegen oder Freischalten. Ein Fehler hier darf beides nie scheitern lassen. */
export function uebertrageWerkstattOptik(): void {
  try {
    let zusatz: Record<string, unknown> = {};
    try {
      zusatz = werkstattOptik();
    } catch (grund) {
      console.error("werkstatt_optik_unlesbar", grund);
    }
    const ergebnis = ladeSpielerOptikInDb(getDatabase(), undefined, zusatz);
    if (ergebnis.status === "geladen") console.log(`Spieler-Optik: geladen (${ergebnis.anzahl} Spieler).`);
  } catch (grund) {
    console.error("Spieler-Optik konnte nicht in die Datenbank geladen werden", grund);
  }
}
