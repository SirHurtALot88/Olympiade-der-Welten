#!/usr/bin/env node
/**
 * NEUE LORE-LIEFERUNG EINBAUEN (23.12.), ein Befehl:
 *
 *   node scripts/lore-lieferung.mjs <lieferung-NN.json> [weitere …]
 *   node scripts/lore-lieferung.mjs --pruefen <lieferung-NN.json>      nur prüfen, nichts schreiben
 *
 * Prüft vor dem Schreiben Kennungen (Spieler vorhanden, Name passt), Dopplungen (Kennung, Text) und Längen
 * (`scripts/lib/lore-lieferung-pruefung.mjs`). Ein einziger Fehler in irgendeiner Datei, und es wird nichts geschrieben.
 * Nimmt aus der Lieferung NUR `name`, `text`, `kurz` je Spieler und die Beziehungspaare; interne Felder (`faden`, `bauart`, Karte)
 * kommen nicht ins Repo und damit nicht ins Spiel. Vorrang: was schon da ist, bleibt (Chris' Texte und Paare zuerst, dann fruehere
 * Lieferungen). Paare mit `ueberMax` oder `schonVorhanden` werden nicht gebucht. Idempotent.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { pruefeLieferung } from "./lib/lore-lieferung-pruefung.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const nurPruefen = process.argv.includes("--pruefen");
const dateien = process.argv.slice(2).filter((a) => !a.startsWith("--"));
if (dateien.length === 0) {
  console.error("Aufruf: node scripts/lore-lieferung.mjs [--pruefen] <lieferung-NN.json> [weitere …]");
  process.exit(2);
}
const loreDatei = join(ROOT, "data/source/spieler-lore.json");
const paarDatei = join(ROOT, "data/source/spieler-lore-beziehungen.json");
const lore = JSON.parse(readFileSync(loreDatei, "utf8"));
const beziehungen = JSON.parse(readFileSync(paarDatei, "utf8"));
const namen = new Map(JSON.parse(readFileSync(join(ROOT, "data/generated/oly-player-stats.json"), "utf8")).map((p) => [p.id, p.name]));

// Erst alle Dateien prüfen (die späteren sehen die früheren), dann schreiben.
const gelesen = [];
const fehler = [];
for (const datei of dateien) {
  const quelle = basename(datei, ".json");
  const ergebnis = pruefeLieferung(readFileSync(datei, "utf8"), namen, lore.spieler);
  fehler.push(...ergebnis.fehler.map((f) => `${quelle}: ${f}`));
  for (const [id, s] of Object.entries(ergebnis.neu)) lore.spieler[id] = { ...s, quelle };
  gelesen.push({ quelle, ...ergebnis });
}
if (fehler.length > 0) {
  console.error(`${fehler.length} Fehler, nichts geschrieben:\n${fehler.join("\n")}`);
  process.exit(1);
}

const schluessel = (a, b) => [a, b].sort().join("|");
const gesehen = new Set(beziehungen.paare.map((p) => schluessel(p.a, p.b)));
let neuePaare = 0;
const stufe = (x) => (x ? String(x.stufe ?? x).toLowerCase() : null);
for (const { quelle, lieferung, neu, gleich, behalten } of gelesen) {
  let paare = 0;
  for (const p of lieferung.beziehungen ?? []) {
    if (p.ueberMax || p.schonVorhanden || gesehen.has(schluessel(p.a, p.b))) continue;
    if (!namen.has(p.a) || !namen.has(p.b)) throw new Error(`Unbekannter Spieler im Paar ${p.aName} / ${p.bName}`);
    const eintrag = { a: p.a, b: p.b, aName: p.aName, bName: p.bName, aZuB: stufe(p.aZuB), bZuA: stufe(p.bZuA), anlass: p.textstelle, quelle };
    if (!eintrag.aZuB && !eintrag.bZuA) continue;
    beziehungen.paare.push(eintrag);
    gesehen.add(schluessel(p.a, p.b));
    paare += 1;
    neuePaare += 1;
  }
  console.log(`${quelle}: ${Object.keys(neu).length} Geschichten und ${paare} Beziehungspaare neu, ${gleich.length} schon da.`);
  if (behalten.length > 0) console.log(`  Schon mit anderem Text da, der vorhandene bleibt: ${behalten.join(", ")}`);
}

if (nurPruefen) {
  console.log("Nur geprüft, nichts geschrieben.");
} else {
  writeFileSync(loreDatei, `${JSON.stringify(lore, null, 1)}\n`);
  // Ohne neue Paare bleibt die Beziehungsdatei unberührt (sie wird auch von `scripts/lore-netz.mjs` geschrieben).
  if (neuePaare > 0) {
    writeFileSync(
      paarDatei,
      `{\n "hinweis": ${JSON.stringify(beziehungen.hinweis)},\n "paare": [\n${beziehungen.paare.map((p) => `  ${JSON.stringify(p)}`).join(",\n")}\n ]\n}\n`,
    );
  }
}
