/**
 * Sperrdatei „ein Start je Ordner“: ein zweites Fenster, waehrend das erste noch baut, wuerde beim Schliessen dessen
 * Ausleihe beenden. Der Halter frischt die Datei alle zehn Sekunden auf. Bleibt sie nach einem harten Ende liegen und
 * vergibt Windows die Prozessnummer neu, zaehlt sie nach einer Minute nicht mehr.
 */
import { readFileSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";

export const SPERRE_TAKT_MS = 10_000;
export const SPERRE_VERFAELLT_MS = 60_000;

const lies = (datei) => {
  try {
    return { pid: Number(readFileSync(datei, "utf8").trim()), alter: Date.now() - statSync(datei).mtimeMs };
  } catch {
    return null;
  }
};

/** Lebt der Prozess mit dieser Nummer noch? */
const lebt = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (fehler) {
    return fehler.code === "EPERM";
  }
};

/** Liefert `null`, wenn schon ein Start laeuft, sonst die Freigabe. */
export function nimmSperre(datei) {
  for (let versuch = 0; versuch < 2; versuch += 1) {
    try {
      writeFileSync(datei, String(process.pid), { flag: "wx" });
    } catch (fehler) {
      if (fehler.code !== "EEXIST") throw fehler;
      const halter = lies(datei);
      if (halter && halter.pid > 0 && halter.alter < SPERRE_VERFAELLT_MS && lebt(halter.pid)) return null;
      rmSync(datei, { force: true });
      continue;
    }
    const takt = setInterval(() => {
      try {
        const jetzt = new Date();
        utimesSync(datei, jetzt, jetzt);
      } catch {
        // Datei gerade nicht erreichbar (Virenscanner): beim naechsten Takt.
      }
    }, SPERRE_TAKT_MS);
    takt.unref();
    return () => {
      clearInterval(takt);
      if (lies(datei)?.pid === process.pid) rmSync(datei, { force: true });
    };
  }
  return null;
}
