// PRUEFKADER FUER AUFNAHMEN UND ABNAHME-PAKETE (15.12., Chris: keine kahlen Standardfiguren, Gegner frei aus vorhandenen Figuren mit Bild).
// Liefert eine Paarung aus data/generated/kaderfamilie-mit-bild.json (gebaut von scripts/baue-pruefkader-mit-bild.mjs), in der JEDER Spieler die volle
// PixelLab-Figur hat. Aufruf in den Aufnahme-Skripten: `const fam = pruefKader();` und im Browser `a.kaderSetzen({ heim: fam.heim.slice(0, 6), gast: fam.gast.slice(0, 6) })`.
//   AV_FAMILIE=<n>        Paarung n der Datei (0 Death Peaches gegen Pruefgegner A, 1 gegen B, 2 C gegen D, 3 Heiler-Paarung); ohne: 0
//   AV_KADER=spieltag     bewusst den Kader des Spieltags der Spielstand-Kopie zeigen (kann Spieler ohne Bild enthalten)
// Reine Aufnahmedaten; Wertung, Spielstand und Fingerabdruck sind nicht beruehrt.
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const wurzel = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const PRUEFKADER_DATEI = resolve(wurzel, "data/generated/kaderfamilie-mit-bild.json");

/** Zeitfahren-Aufnahmen: zwoelf Namen mit voller Figur (Heim sechs, Gast sechs), fuer window.__arena.testKader({heim, gast}). */
export const ZEITFAHREN_HEIM = ["Draco", "Lava Golem", "Krolach", "Johanna", "Gram", "King Arlen Morgolor"];
export const ZEITFAHREN_GAST = ["Camille", "Xelara", "Abu-T", "Akali", "Alyssa", "Amber"];

export function pruefKader(env = process.env) {
  if (env.AV_KADER === "spieltag") return null;
  const nr = env.AV_FAMILIE != null && env.AV_FAMILIE !== "" ? Number(env.AV_FAMILIE) : 0;
  const v = JSON.parse(readFileSync(PRUEFKADER_DATEI, "utf8")).varianten[nr];
  if (!v) throw new Error("AV_FAMILIE=" + nr + ": keine solche Paarung in kaderfamilie-mit-bild.json");
  return v;
}
