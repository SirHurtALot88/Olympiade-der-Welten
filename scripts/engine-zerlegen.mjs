#!/usr/bin/env node
/**
 * Rueckweg zu scripts/engine-zusammensetzen.mjs: zerlegt eine Gesamtdatei der Arena-Engine anhand der
 * Anker in `arena-engine/reihenfolge.json` in die Abschnitte unter `arena-engine/`.
 *
 *   node scripts/engine-zerlegen.mjs                       public/mockups/battle-mode.engine.js zerlegen
 *   node scripts/engine-zerlegen.mjs --quelle <datei>      eine andere Gesamtdatei zerlegen
 *   node scripts/engine-zerlegen.mjs --ziel-verzeichnis <d> Module woanders hin schreiben (Trockenlauf)
 *   node scripts/engine-zerlegen.mjs --pruefen             nur vergleichen; Exit 1, wenn ein Modul abwiche
 *   node scripts/engine-zerlegen.mjs --alte-entfernen      zusaetzlich Modul-Dateien loeschen, die das Manifest
 *                                                          nicht mehr kennt (alte Namen nach einem Merge)
 *
 * Gebraucht wird das fuer Branches, die noch die Gesamtdatei bearbeitet haben (vor dem Schnitt vom
 * 05.12.): main hereinholen, Konflikte in der Gesamtdatei wie gewohnt loesen, dann dieses Skript
 * laufen lassen -- es uebernimmt den Stand der Gesamtdatei in die Module. Ablauf: arena-engine/CLAUDE.md.
 *
 * Es schreibt nur Module, deren Inhalt sich aendert, und prueft am Ende, dass die Module aneinander-
 * gehaengt wieder exakt die Quelle ergeben.
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

import {
  MODUL_VERZEICHNIS,
  REPO_WURZEL,
  fremdeModulDateien,
  ladeManifest,
  setzeZusammen,
  zerlege,
  zielPfad,
} from "./lib/engine-module.mjs";

const argv = process.argv.slice(2);
function wert(name) {
  const i = argv.indexOf(name);
  if (i === -1) return null;
  const v = argv[i + 1];
  if (!v || v.startsWith("--")) throw new Error(`${name} braucht einen Wert.`);
  return v;
}
const nurPruefen = argv.includes("--pruefen");
const alteEntfernen = argv.includes("--alte-entfernen");
const manifest = ladeManifest();
const quelle = path.resolve(wert("--quelle") ?? zielPfad(manifest));
const verzeichnis = path.resolve(wert("--ziel-verzeichnis") ?? MODUL_VERZEICHNIS);

const puffer = readFileSync(quelle);
let teile;
try {
  teile = zerlege(puffer, manifest);
} catch (fehler) {
  console.error(`Zerlegen gescheitert: ${fehler instanceof Error ? fehler.message : String(fehler)}`);
  process.exit(1);
}
if (!setzeZusammen(teile).equals(puffer)) {
  console.error("Interner Fehler: die Abschnitte ergeben die Quelle nicht exakt.");
  process.exit(1);
}

const geaendert = [];
for (const t of teile) {
  const pfad = path.join(verzeichnis, t.datei);
  const bisher = existsSync(pfad) ? readFileSync(pfad) : null;
  if (bisher && bisher.equals(t.inhalt)) continue;
  geaendert.push(t);
  if (!nurPruefen) {
    mkdirSync(verzeichnis, { recursive: true });
    writeFileSync(pfad, t.inhalt);
  }
}

const rel = (p) => path.relative(REPO_WURZEL, p) || ".";
const fremde = fremdeModulDateien(manifest, verzeichnis);
if (fremde.length) {
  if (alteEntfernen && !nurPruefen) {
    for (const d of fremde) rmSync(path.join(verzeichnis, d));
    console.log(`entfernt (nicht im Manifest): ${fremde.join(", ")} -- danach git add -A arena-engine/`);
  } else {
    console.log(
      `Hinweis: ${fremde.length} Datei(en) unter ${rel(verzeichnis)}/ stehen nicht im Manifest: ${fremde.join(", ")}\n` +
        "  Alte Modulnamen? -> node scripts/engine-zerlegen.mjs --alte-entfernen",
    );
  }
}
if (geaendert.length === 0) {
  console.log(`ok: alle ${teile.length} Module unter ${rel(verzeichnis)}/ entsprechen ${rel(quelle)}.`);
  process.exit(0);
}
for (const t of geaendert) {
  console.log(`${nurPruefen ? "weicht ab" : "geschrieben"}: ${t.datei} (ab Zeile ${t.zeile}, ${t.zeilen} Zeilen)`);
}
console.log(`${geaendert.length} von ${teile.length} Modulen ${nurPruefen ? "weichen ab" : "neu geschrieben"} (Quelle ${rel(quelle)}).`);
if (nurPruefen) process.exit(1);
