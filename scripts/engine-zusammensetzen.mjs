#!/usr/bin/env node
/**
 * Setzt die Arena-Engine aus ihren Abschnitten unter `arena-engine/` zusammen (Reihenfolge:
 * `arena-engine/reihenfolge.json`) und schreibt `public/mockups/battle-mode.engine.js`.
 *
 *   node scripts/engine-zusammensetzen.mjs            schreiben (nur wenn sich etwas aendert)
 *   node scripts/engine-zusammensetzen.mjs --pruefen  nur vergleichen; Exit 1 bei Abweichung
 *   node scripts/engine-zusammensetzen.mjs --liste    Module mit Zeilenzahl und Etiketten zeigen
 *   node scripts/engine-zusammensetzen.mjs --liste <disziplin>
 *                                                     Leseliste EINER Disziplin (eigene Module, Chassis,
 *                                                     Kern), z. B. --liste hockey, --liste zeitfahren
 *
 * Beide Modi pruefen zusaetzlich den Rundweg (zerlegt man das Ergebnis wieder, kommen dieselben
 * Abschnitte heraus), damit `scripts/engine-zerlegen.mjs` jederzeit verlustfrei zurueck kann.
 * Hintergrund und Arbeitsregel: arena-engine/CLAUDE.md, Bibliothek scripts/lib/engine-module.mjs.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import {
  MODUL_VERZEICHNIS,
  REPO_WURZEL,
  ersteAbweichung,
  fremdeModulDateien,
  ladeManifest,
  leseModule,
  moduleFuerDisziplin,
  pruefeRundweg,
  setzeZusammen,
  zaehleZeilen,
  zielPfad,
} from "./lib/engine-module.mjs";

const argv = process.argv.slice(2);
const args = new Set(argv);
const nurPruefen = args.has("--pruefen");
const liste = args.has("--liste");
const listeWert = liste ? argv[argv.indexOf("--liste") + 1] : undefined;
const listeDisziplin = listeWert && !listeWert.startsWith("--") ? listeWert : null;

const manifest = ladeManifest();

if (listeDisziplin) {
  // Nur lesen, nichts schreiben: welche Module braucht ein Auftrag fuer diese Disziplin?
  let leseliste;
  try {
    leseliste = moduleFuerDisziplin(manifest, listeDisziplin);
  } catch (fehler) {
    console.error(fehler instanceof Error ? fehler.message : String(fehler));
    process.exit(1);
  }
  const zeilenVon = (m) => zaehleZeilen(readFileSync(path.join(MODUL_VERZEICHNIS, m.datei)));
  const block = (titel, liste) => {
    const summe = liste.reduce((s, m) => s + zeilenVon(m), 0);
    console.log(`\n${titel} (${liste.length} Module, ${summe} Zeilen)`);
    for (const m of liste) console.log(`  ${String(zeilenVon(m)).padStart(5)}  arena-engine/${m.datei}  -- ${m.inhalt ?? ""}`);
  };
  const { disziplin, chassisName, eigen, chassis, kern } = leseliste;
  console.log(`Disziplin ${disziplin}${chassisName ? ` (Chassis ${chassisName})` : ""}`);
  block("EIGEN -- Code nur dieser Disziplin (zuerst lesen)", eigen);
  block(`CHASSIS ${chassisName ?? "-"} -- gemeinsam mit ${(manifest.chassis?.[chassisName] ?? []).filter((d) => d !== disziplin).join(", ") || "-"} (lesen, wenn der Auftrag das Chassis beruehrt)`, chassis);
  block("KERN -- alle Disziplinen (nur bei Bedarf gezielt mit grep)", kern);
  process.exit(0);
}

const module = leseModule(manifest);
const gesamt = setzeZusammen(module);
const ziel = zielPfad(manifest);
const zielRel = path.relative(REPO_WURZEL, ziel);

if (liste) {
  let zeile = 1;
  for (const [i, m] of module.entries()) {
    const n = zaehleZeilen(m.inhalt);
    const etiketten = (manifest.module[i].disziplinen ?? []).join(",");
    console.log(`${String(n).padStart(6)} Zeilen  ab ${String(zeile).padStart(6)}  ${m.datei.padEnd(52)} ${etiketten}`);
    zeile += n;
  }
  console.log(`${String(zaehleZeilen(gesamt)).padStart(6)} Zeilen  gesamt (${module.length} Module, ${gesamt.length} Bytes)`);
}

const rundweg = pruefeRundweg(module, manifest);
const fremde = fremdeModulDateien(manifest);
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
  if (fremde.length) {
    ok = false;
    console.error(
      `arena-engine/ enthaelt Module, die nicht in reihenfolge.json stehen: ${fremde.join(", ")}\n` +
        "  Alte Modulnamen nach einem Merge? -> node scripts/engine-zerlegen.mjs --alte-entfernen (arena-engine/CLAUDE.md)",
    );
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
if (fremde.length) {
  console.error(`Hinweis: nicht im Manifest (werden nicht zusammengesetzt): ${fremde.join(", ")} -- node scripts/engine-zerlegen.mjs --alte-entfernen`);
}
if (rundweg.length) {
  for (const f of rundweg) console.error(`Rundweg: ${f}`);
  process.exit(1);
}
