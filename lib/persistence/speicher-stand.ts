import fs from "node:fs";
import path from "node:path";

/**
 * Freier Platz dort, wo der Spielstand liegt (13.12., Thread „Speicherproblem auf dem Oly-Server klären“).
 *
 * WARUM: `/api/health` las bisher nur aus der Datenbank. Eine volle Platte lässt Lesen weiter zu, nur Schreiben
 * scheitert (SQLITE_FULL) — der Healthcheck blieb grün, während kein Spieltag mehr gespeichert werden konnte.
 * Agenten haben kein SSH; `df -h` auf dem Server sah nur, wer dort eingeloggt war. Jetzt meldet die App selbst,
 * wie viel Platz das Laufwerk mit dem Spielstand noch hat, und der Live-Save-Wächter (GitHub, alle 6 h) schlägt
 * rot an, sobald es knapp wird — bevor Spieler etwas merken.
 *
 * Reine Lesefunktion (statfs), schreibt nichts, fasst keine Wertung an.
 */
export const SPEICHER_KNAPP_PROZENT = 10;
export const SPEICHER_KNAPP_GB = 3;

export type SpeicherStand = {
  ok: true;
  freiGb: number;
  gesamtGb: number;
  freiProzent: number;
  /** true, wenn weniger als SPEICHER_KNAPP_PROZENT Prozent ODER weniger als SPEICHER_KNAPP_GB GB frei sind. */
  knapp: boolean;
};

export type SpeicherStandFehler = { ok: false; fehler: string };

const GB = 1024 ** 3;
const runde = (wert: number) => Math.round(wert * 10) / 10;

export function bewerteSpeicher(freiBytes: number, gesamtBytes: number): SpeicherStand {
  const freiGb = freiBytes / GB;
  const gesamtGb = gesamtBytes / GB;
  const freiProzent = gesamtBytes > 0 ? (freiBytes / gesamtBytes) * 100 : 0;
  return {
    ok: true,
    freiGb: runde(freiGb),
    gesamtGb: runde(gesamtGb),
    freiProzent: runde(freiProzent),
    knapp: freiProzent < SPEICHER_KNAPP_PROZENT || freiGb < SPEICHER_KNAPP_GB,
  };
}

/** Platz auf dem Laufwerk, das `dateiPfad` enthält (bzw. dessen Ordner, falls die Datei noch fehlt). */
export function speicherStandFuer(dateiPfad: string): SpeicherStand | SpeicherStandFehler {
  try {
    let ordner = path.dirname(path.resolve(dateiPfad));
    while (!fs.existsSync(ordner) && path.dirname(ordner) !== ordner) ordner = path.dirname(ordner);
    const werte = fs.statfsSync(ordner);
    // bavail = für normale Prozesse verfügbar (ohne die für root reservierten Blöcke) — das, was die App wirklich hat.
    return bewerteSpeicher(Number(werte.bavail) * Number(werte.bsize), Number(werte.blocks) * Number(werte.bsize));
  } catch (fehler) {
    return { ok: false, fehler: fehler instanceof Error ? fehler.message : String(fehler) };
  }
}
