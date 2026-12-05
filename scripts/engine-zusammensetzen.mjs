#!/usr/bin/env node
/**
 * Setzt die Arena-Engine aus ihren Abschnitten unter `arena-engine/` zusammen (Reihenfolge:
 * `arena-engine/reihenfolge.json`) und schreibt `public/mockups/battle-mode.engine.js`.
 *
 *   node scripts/engine-zusammensetzen.mjs            schreiben (nur wenn sich etwas aendert)
 *   node scripts/engine-zusammensetzen.mjs --pruefen  nur vergleichen; Exit 1 bei Abweichung
 *   node scripts/engine-zusammensetzen.mjs --liste    Module mit Zeilenzahl zeigen
 *
 * Beide Modi pruefen zusaetzlich den Rundweg (zerlegt man das Ergebnis wieder, kommen dieselben
 * Abschnitte heraus), damit `scripts/engine-zerlegen.mjs` jederzeit verlustfrei zurueck kann.
 * Hintergrund und Arbeitsregel: arena-engine/CLAUDE.md, Bibliothek scripts/lib/engine-module.mjs.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import {
  REPO_WURZEL,
  ersteAbweichung,
  ladeManifest,
  leseModule,
  pruefeRundweg,
  setzeZusammen,
  zaehleZeilen,
  zielPfad,
} from "./lib/engine-module.mjs";

const args = new Set(process.argv.slice(2));
const nurPruefen = args.has("--pruefen");
const liste = args.has("--liste");

const manifest = ladeManifest();
const module = leseModule(manifest);
const gesamt = setzeZusammen(module);
const ziel = zielPfad(manifest);
const zielRel = path.relative(REPO_WURZEL, ziel);

if (liste) {
  let zeile = 1;
  for (const m of module) {
    const n = zaehleZeilen(m.inhalt);
    console.log(`${String(n).padStart(6)} Zeilen  ab ${String(zeile).padStart(6)}  ${m.datei}`);
    zeile += n;
  }
  console.log(`${String(zaehleZeilen(gesamt)).padStart(6)} Zeilen  gesamt (${module.length} Module, ${gesamt.length} Bytes)`);
}

const rundweg = pruefeRundweg(module, manifest);
const bisher = existsSync(ziel) ? readFileSync(ziel) : null;
const abweichung = bisher ? ersteAbweichung(bisher, gesamt) : { byte: 0, zeile: 1 };

if (nurPruefen) {
  let ok = true;
  if (abweichung) {
    ok = false;
    console.error(
      `${zielRel} weicht von den Modulen unter arena-engine/ ab (erste Abweichung Zeile ${abweichung.zeile}).\n` +
        "  Modul geaendert?        -> node scripts/engine-zusammensetzen.mjs\n" +
        "  Gesamtdatei geaendert?  -> node scripts/engine-zerlegen.mjs   (uebernimmt sie in die Module)",
    );
  }
  for (const f of rundweg) {
    ok = false;
    console.error(`Rundweg: ${f}`);
  }
  if (!ok) process.exit(1);
  console.log(`ok: ${zielRel} == ${module.length} Module unter arena-engine/ (${gesamt.length} Bytes), Rundweg sauber.`);
  process.exit(0);
}

if (abweichung) {
  writeFileSync(ziel, gesamt);
  console.log(`geschrieben: ${zielRel} (${gesamt.length} Bytes, ${module.length} Module).`);
} else {
  console.log(`unveraendert: ${zielRel} (${gesamt.length} Bytes, ${module.length} Module).`);
}
if (rundweg.length) {
  for (const f of rundweg) console.error(`Rundweg: ${f}`);
  process.exit(1);
}
