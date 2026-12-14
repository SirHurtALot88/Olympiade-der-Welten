/**
 * SICHT-WAECHTER VON HAND (13.12., docs/regeln/sicht-waechter.md): faehrt Zeitfahren im Node-Motor (kein Chromium) und zeigt je Pruefung die Befunde.
 *   npx tsx scripts/pruefe-sicht-waechter.ts [--saaten=8] [--kontakt=neu|qa] [--alle]
 * Bekannte Fehler (ERWARTET_ROT) werden als solche gemeldet; Exit 1 nur bei einem UNERWARTETEN Befund oder einem erwartet-roten, das gruen wurde.
 * Mit --alle werden die ersten Befunde jeder Pruefung ausgeschrieben. Dasselbe prueft tests/arena-sicht-waechter.test.ts in der CI.
 */
import path from "node:path";

import { ERWARTET_ROT, PRUEFUNGEN, type PruefName } from "../lib/battle/sicht-waechter";
import { oeffneSichtSeite } from "./lib/sicht-waechter-lauf.mjs";

const arg = (n: string, d: string) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const saaten = Number(arg("saaten", "8")), kontakt = arg("kontakt", "neu"), alle = process.argv.includes("--alle");
const WURZEL = path.resolve(__dirname, "..");

async function main() {
  const seite = await oeffneSichtSeite(path.join(WURZEL, "public", "mockups"));
  let verstoesse = 0;
  try {
    const spuren = Array.from({ length: saaten }, (_, i) => seite.spur({ saat: i === 0 ? 1337 : i, kontakt }));
    console.log(`Zeitfahren Hoellenschlund, bahnKontakt ${kontakt}, ${saaten} Saaten, ${spuren.reduce((a, s) => a + s.ereignisse.length, 0)} Ereignisse`);
    for (const p of Object.keys(PRUEFUNGEN) as PruefName[]) {
      const befunde = spuren.flatMap((s) => PRUEFUNGEN[p](s));
      const schluessel = `time-trial/${kontakt}/${p}`, grund = ERWARTET_ROT[schluessel];
      const urteil = grund ? (befunde.length ? "ERWARTET ROT (bekannt)" : "FEHLER: erwartet rot, ist aber gruen, Eintrag streichen") : befunde.length ? "FEHLER" : "gruen";
      if (urteil.startsWith("FEHLER")) verstoesse++;
      console.log(`${p.padEnd(7)} ${String(befunde.length).padStart(4)} Befunde  ${urteil}`);
      if (alle || (!grund && befunde.length)) for (const b of befunde.slice(0, alle ? 8 : 5)) console.log(`          Saat ${b.saat}, t=${b.t} s: ${b.text}`);
      if (grund && alle) console.log(`          Grund: ${grund}`);
    }
  } finally { seite.schliessen(); }
  console.log(verstoesse ? `ERGEBNIS: ${verstoesse} unerwartet` : "ERGEBNIS: nur bekannte Fehler oder gruen");
  process.exit(verstoesse ? 1 : 0);
}
main();
