#!/usr/bin/env node
/**
 * NEUE LORE-LIEFERUNG EINBAUEN (23.12.):  node scripts/lore-lieferung.mjs <lieferung.json>
 *
 * Nimmt aus der Lieferung NUR `name`, `text`, `kurz` je Spieler und die Beziehungspaare; interne Felder (`faden`, `bauart`, Karte)
 * kommen nicht ins Repo und damit nicht ins Spiel. Vorrang: was schon da ist, bleibt (Chris' Texte und Paare zuerst, dann fruehere
 * Lieferungen). Paare mit `ueberMax` oder `schonVorhanden` werden nicht gebucht. Idempotent.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const datei = process.argv[2];
if (!datei) {
  console.error("Aufruf: node scripts/lore-lieferung.mjs <lieferung.json>");
  process.exit(2);
}
const quelle = basename(datei, ".json");
const lieferung = JSON.parse(readFileSync(datei, "utf8"));
const loreDatei = join(ROOT, "data/source/spieler-lore.json");
const paarDatei = join(ROOT, "data/source/spieler-lore-beziehungen.json");
const lore = JSON.parse(readFileSync(loreDatei, "utf8"));
const beziehungen = JSON.parse(readFileSync(paarDatei, "utf8"));
const bekannt = new Set(JSON.parse(readFileSync(join(ROOT, "data/generated/oly-player-stats.json"), "utf8")).map((p) => p.id));

let neu = 0;
for (const [id, s] of Object.entries(lieferung.spieler ?? {})) {
  if (!bekannt.has(id)) throw new Error(`Unbekannter Spieler: ${id}`);
  if (lore.spieler[id]) continue;
  if (/XXX|YYY/.test(`${s.text} ${s.kurz}`)) throw new Error(`Platzhalter bei ${s.name}`);
  lore.spieler[id] = { name: s.name, text: s.text ?? null, kurz: s.kurz ?? null, quelle };
  neu += 1;
}

const schluessel = (a, b) => [a, b].sort().join("|");
const gesehen = new Set(beziehungen.paare.map((p) => schluessel(p.a, p.b)));
const stufe = (x) => (x ? String(x.stufe ?? x).toLowerCase() : null);
let paare = 0;
for (const p of lieferung.beziehungen ?? []) {
  if (p.ueberMax || p.schonVorhanden || gesehen.has(schluessel(p.a, p.b))) continue;
  if (!bekannt.has(p.a) || !bekannt.has(p.b)) throw new Error(`Unbekannter Spieler im Paar ${p.aName} / ${p.bName}`);
  const eintrag = { a: p.a, b: p.b, aName: p.aName, bName: p.bName, aZuB: stufe(p.aZuB), bZuA: stufe(p.bZuA), anlass: p.textstelle, quelle };
  if (!eintrag.aZuB && !eintrag.bZuA) continue;
  beziehungen.paare.push(eintrag);
  gesehen.add(schluessel(p.a, p.b));
  paare += 1;
}

writeFileSync(loreDatei, `${JSON.stringify(lore, null, 1)}\n`);
writeFileSync(
  paarDatei,
  `{\n "hinweis": ${JSON.stringify(beziehungen.hinweis)},\n "paare": [\n${beziehungen.paare.map((p) => `  ${JSON.stringify(p)}`).join(",\n")}\n ]\n}\n`,
);
console.log(`${quelle}: ${neu} Geschichten und ${paare} Beziehungspaare neu.`);
