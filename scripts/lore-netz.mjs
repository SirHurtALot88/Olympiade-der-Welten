#!/usr/bin/env node
/**
 * BEZIEHUNGSNETZ EINBAUEN (23.12.):  node scripts/lore-netz.mjs <netz.json> [netz-korrekturen.json]
 *
 * Uebernimmt die Paare des Gesamtnetzes (Quelle `netz`) in `data/source/spieler-lore-beziehungen.json`, Grund wortgleich als `anlass`.
 * Vorrang: alle anderen Quellen (Chris, Lieferungen) bleiben unveraendert und gehen vor. Idempotent: die alten `netz`-Paare werden ersetzt.
 * Die Korrekturdatei hat dasselbe Format wie das Netz (`paare`); ein Paar darin ersetzt das Netz-Paar, beide Seiten null streicht es.
 *
 * Grenze: eine Figur traegt am Start hoechstens 8 - 3 = 5 eigene Gefuehle (3 Plaetze bleiben fuer Beziehungen aus dem Spiel). Wer mit
 * dem Netz darueber laege, verliert nur die schwaechsten eigenen Netz-Gefuehle (das Skript meldet jeden Fall).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const [netzDatei, korrekturDatei] = process.argv.slice(2);
if (!netzDatei) {
  console.error("Aufruf: node scripts/lore-netz.mjs <netz.json> [netz-korrekturen.json]");
  process.exit(2);
}
const paarDatei = join(ROOT, "data/source/spieler-lore-beziehungen.json");
const netz = JSON.parse(readFileSync(netzDatei, "utf8"));
const beziehungen = JSON.parse(readFileSync(paarDatei, "utf8"));
const namen = new Map(JSON.parse(readFileSync(join(ROOT, "data/generated/oly-player-stats.json"), "utf8")).map((p) => [p.id, p.name]));

/** Wie `LORE_STUFE_WERTE` (laufend + Narbe), nur zum Ordnen. */
const STAERKE = { bund: 65, erzfeind: 65, freund: 45, rivale: 45, bekannter: 20, reibung: 20 };
const START_MAX = 5;
const schluessel = (a, b) => [a, b].sort().join("|");

const rest = beziehungen.paare.filter((p) => p.quelle !== "netz");
const gesehen = new Set(rest.map((p) => schluessel(p.a, p.b)));
const belegt = new Map();
const zaehle = (id) => belegt.set(id, (belegt.get(id) ?? 0) + 1);
for (const p of rest) {
  if (p.aZuB) zaehle(p.a);
  if (p.bZuA) zaehle(p.b);
}

const rohNachSchluessel = new Map();
for (const p of netz.paare) rohNachSchluessel.set(schluessel(p.a, p.b), p);
if (korrekturDatei) for (const p of JSON.parse(readFileSync(korrekturDatei, "utf8")).paare) rohNachSchluessel.set(schluessel(p.a, p.b), p);

const idVon = (nr) => {
  const id = netz.figuren[nr]?.id;
  if (!id || !namen.has(id)) throw new Error(`Unbekannte Figur: ${nr}`);
  return id;
};

let doppelt = 0;
const neu = [];
for (const p of rohNachSchluessel.values()) {
  const [a, b] = [idVon(p.a), idVon(p.b)];
  if (a === b) throw new Error(`Paar mit sich selbst: ${a}`);
  if (gesehen.has(schluessel(a, b))) {
    doppelt += 1;
    continue;
  }
  for (const s of [p.aZuB, p.bZuA]) if (s && !(s in STAERKE)) throw new Error(`Unbekannte Stufe: ${s}`);
  if (!p.aZuB && !p.bZuA) continue;
  if (!p.grund?.trim()) throw new Error(`Paar ohne Grund: ${a} ${b}`);
  gesehen.add(schluessel(a, b));
  neu.push({ a, b, aName: namen.get(a), bName: namen.get(b), aZuB: p.aZuB ?? null, bZuA: p.bZuA ?? null, anlass: p.grund, quelle: "netz" });
}

// Grenze je Figur: die staerksten Netz-Gefuehle zuerst, bei Gleichstand die Reihenfolge der Datei.
const seiten = neu.flatMap((p, i) => [
  ...(p.aZuB ? [{ p, i, feld: "aZuB", von: p.a }] : []),
  ...(p.bZuA ? [{ p, i, feld: "bZuA", von: p.b }] : []),
]);
seiten.sort((x, y) => STAERKE[y.p[y.feld]] - STAERKE[x.p[x.feld]] || x.i - y.i);
const gestrichen = [];
for (const s of seiten) {
  if ((belegt.get(s.von) ?? 0) >= START_MAX) {
    gestrichen.push(`${namen.get(s.von)}: ${s.p[s.feld]} (${s.p.aName} / ${s.p.bName})`);
    s.p[s.feld] = null;
  } else zaehle(s.von);
}
const paare = [...rest, ...neu.filter((p) => p.aZuB || p.bZuA)];

writeFileSync(
  paarDatei,
  `{\n "hinweis": ${JSON.stringify(beziehungen.hinweis)},\n "paare": [\n${paare.map((p) => `  ${JSON.stringify(p)}`).join(",\n")}\n ]\n}\n`,
);
console.log(`netz: ${paare.length - rest.length} Paare uebernommen, ${doppelt} schon vorhanden, ${gestrichen.length} eigene Gefuehle ueber der Grenze gestrichen.`);
for (const g of gestrichen) console.log(`  gestrichen ${g}`);
const ueber = [...belegt].filter(([, n]) => n > START_MAX);
console.log(`Figuren mit mehr als ${START_MAX} aus den aelteren Paaren (unveraendert): ${ueber.map(([id, n]) => `${namen.get(id)} ${n}`).join(", ") || "keine"}`);
