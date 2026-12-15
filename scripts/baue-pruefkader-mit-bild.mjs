#!/usr/bin/env node
// PRUEFKADER MIT BILD (15.12., Chris): Gegner- und Demo-Kader fuer Aufnahmen, Abnahme-Pakete und Sichtpruefung duerfen keine kahlen Standardfiguren
// (Spieler ohne PixelLab-Bild) zeigen. Dieses Skript setzt sie FREI aus vorhandenen Figuren zusammen (nichts wird bestellt) und schreibt
// data/generated/kaderfamilie-mit-bild.json im selben Format wie kaderfamilie-live-save.json ({label, heimName, gastName, heim[], gast[]}), damit
// `window.__arena.kaderSetzen({heim, gast})` sie ohne Umbau lesen kann. REINE ANZEIGE-/AUFNAHME-DATEN: Spieler und Werte stammen unveraendert aus den
// beiden Kaderfamilien (gezogen aus dem Spielstand); Wertung, Spielstand und Fingerabdruck sind nicht beruehrt.
// Aufruf: node scripts/baue-pruefkader-mit-bild.mjs [--pruefen]   (--pruefen schreibt nichts und meldet Abweichung der eingecheckten Datei)
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const wurzel = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const lies = (p) => JSON.parse(readFileSync(resolve(wurzel, p), "utf8"));
export const ZIEL = resolve(wurzel, "data/generated/kaderfamilie-mit-bild.json");

/** Namen aller Spieler mit voller PixelLab-Figur (Laufen, Angriff, Treffer, Tod in Ost, Sued, Nord) aus public/mockups/battle-mode.figuren.js. */
export function figurenMitBild() {
  const quelle = readFileSync(resolve(wurzel, "public/mockups/battle-mode.figuren.js"), "utf8");
  const m = quelle.match(/window\.__ARENA_FIGUREN=(\{[\s\S]*?\n\});/);
  if (!m) throw new Error("battle-mode.figuren.js: Tabelle nicht gefunden");
  const tab = new Function("return " + m[1])();
  const voll = (f) => ["walk", "angriff", "treffer", "tod"].every((a) => f.a && f.a[a] && ["east", "south", "north"].every((d) => f.a[a][d]));
  return new Set(Object.keys(tab).filter((n) => !n.startsWith("__") && voll(tab[n])));
}

const REIHE = ["nahkampf", "nahkampf", "nahkampf", "assassine", "magie", "heiler"]; // Rollenmix einer Sechs: drei vorn, einer fluegelnd, einer Magie, ein Heiler
const FERN = ["fernkampf", "assassine"];

export function baue() {
  const mit = figurenMitBild();
  const rollen = lies("data/generated/kampfrollen.json").figuren;
  const rolle = (n) => rollen[n]?.rolle ?? null;
  const familien = [lies("data/generated/kaderfamilie-live-save.json"), lies("data/generated/kaderfamilie-arena-erweitert.json")];
  const pool = new Map();
  for (const f of familien) for (const v of f.varianten) for (const s of [...v.heim, ...v.gast]) if (mit.has(s.n) && rolle(s.n) && !pool.has(s.n)) pool.set(s.n, { ...s, _rolle: rolle(s.n) });
  const tdm = (s) => s.d?.tdm ?? 0;
  const nachRolle = (r, ausser) => [...pool.values()].filter((s) => (Array.isArray(r) ? r.includes(s._rolle) : s._rolle === r) && !ausser.has(s.n)).sort((a, b) => tdm(b) - tdm(a) || a.n.localeCompare(b.n));
  const frei = (s) => { const { _rolle, ...rest } = s; return rest; };

  // HEIM: Death Peaches (Chris' Team, Kuerzel D-P; im Diktat "Dev Peaches"), ihre eigenen Spieler mit Bild, in der Reihe des Rollenmixes
  const dp = familien[1].varianten.find((v) => v.label === "deathpeaches-cashcreators").heim.filter((s) => pool.has(s.n));
  const genommen = new Set();
  const sechs = (quelle, reihe) => {
    const aus = [];
    for (const r of reihe) {
      const s = quelle(r).find((x) => !genommen.has(x.n));
      if (!s) throw new Error("Zu wenige Spieler mit Bild fuer Rolle " + r);
      genommen.add(s.n); aus.push(s);
    }
    return aus.map(frei);
  };
  const ausDp = (r) => dp.map((s) => pool.get(s.n)).filter((s) => (Array.isArray(r) ? r.includes(s._rolle) : s._rolle === r)).sort((a, b) => tdm(b) - tdm(a));
  const ausPool = (r) => nachRolle(r, genommen);
  const rolleOrt = (r) => (r === "assassine" ? FERN : r);

  const dpSechs = sechs(ausDp, REIHE.map((r) => (r === "assassine" ? "assassine" : r)));
  const dpHeiler = (() => { const g = new Set(); return dp.map((s) => pool.get(s.n)).filter((s) => s._rolle === "heiler").map(frei); })();
  // GEGNER A bis D: aus dem uebrigen Pool, Rolle fuer Rolle der Reihe nach (Schlange, damit die Staerken nahe beieinander liegen)
  const gegner = [[], [], [], []];
  REIHE.forEach((r, i) => {
    const kandidaten = ausPool(rolleOrt(r));
    const reihenfolge = [0, 1, 2, 3, 3, 2, 1, 0];
    for (let k = 0; k < 4; k++) {
      const s = kandidaten.find((x) => !genommen.has(x.n));
      if (!s) throw new Error("Zu wenige Spieler mit Bild fuer Gegner, Rolle " + r);
      genommen.add(s.n); gegner[reihenfolge[(i % 2 === 0 ? k : 3 - k)]].push(frei(s));
    }
  });
  const mix = (arr) => arr; // Reihenfolge = TDM-Reihe (Nahkaempfer zuerst); die ersten sechs Eintraege sind der TDM-Kader
  const vier = (a) => a.map((s) => ({ ...s }));
  // Heiler-Paarung: zwei Heiler je Seite, damit Heilen in jeder Aufnahme vorkommen kann
  const heilerPool = [...pool.values()].filter((s) => s._rolle === "heiler" && !dpHeiler.some((h) => h.n === s.n)).sort((a, b) => tdm(b) - tdm(a));
  const dpHeilerPaar = (() => {
    const nk = ausDp("nahkampf").slice(0, 3).map(frei), rest = [...ausDp("magie"), ...ausDp("assassine")].slice(0, 1).map(frei);
    return [...nk, ...rest, ...dpHeiler.slice(0, 2)];
  })();
  const gegnerHeiler = (() => {
    const nk = [...pool.values()].filter((s) => s._rolle === "nahkampf" && !dp.some((d) => d.n === s.n) && !gegner.flat().some((g) => g.n === s.n)).sort((a, b) => tdm(b) - tdm(a)).slice(0, 3);
    const ma = [...pool.values()].filter((s) => s._rolle === "magie" && !dp.some((d) => d.n === s.n) && !gegner.flat().some((g) => g.n === s.n)).sort((a, b) => tdm(b) - tdm(a)).slice(0, 1);
    return [...nk, ...ma, ...heilerPool.slice(0, 2)].map(frei);
  })();
  const varianten = [
    { label: "deathpeaches-gegner-a", heimName: "Death Peaches", gastName: "Pruefgegner A", heim: dpSechs, gast: mix(gegner[0]) },
    { label: "deathpeaches-gegner-b", heimName: "Death Peaches", gastName: "Pruefgegner B", heim: vier(dpSechs), gast: mix(gegner[1]) },
    { label: "gegner-c-gegner-d", heimName: "Pruefgegner C", gastName: "Pruefgegner D", heim: mix(gegner[2]), gast: mix(gegner[3]) },
    { label: "deathpeaches-heiler-paarung", heimName: "Death Peaches", gastName: "Pruefgegner Heiler", heim: dpHeilerPaar, gast: gegnerHeiler },
  ];
  return {
    hinweis: "Kaderfamilie MIT BILD fuer Aufnahmen und Abnahme-Pakete (15.12., Chris): jeder Spieler hat die volle PixelLab-Figur (Laufen, Angriff, Treffer, Tod), keine kahlen Standardfiguren. Format wie kaderfamilie-live-save.json; die ersten sechs je Seite sind der TDM-Kader (drei Nahkaempfer, ein Fluegler, ein Magier, ein Heiler). Gegner sind freie Zusammenstellungen aus den Spielern der beiden Kaderfamilien, keine echten Teams. REINE AUFNAHMEDATEN, keine Wertung. Neu bauen: node scripts/baue-pruefkader-mit-bild.mjs",
    quelle: "kaderfamilie-live-save.json + kaderfamilie-arena-erweitert.json, gefiltert mit public/mockups/battle-mode.figuren.js und data/generated/kampfrollen.json",
    varianten,
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const neu = JSON.stringify(baue(), null, 1) + "\n";
  if (process.argv.includes("--pruefen")) {
    let alt = ""; try { alt = readFileSync(ZIEL, "utf8"); } catch { /* fehlt */ }
    if (alt !== neu) { console.error("kaderfamilie-mit-bild.json weicht ab: node scripts/baue-pruefkader-mit-bild.mjs"); process.exit(1); }
    console.log("kaderfamilie-mit-bild.json stimmt");
  } else {
    writeFileSync(ZIEL, neu);
    const j = JSON.parse(neu);
    for (const v of j.varianten) console.log(v.label, "|", v.heim.map((s) => s.n).join(", "), "||", v.gast.map((s) => s.n).join(", "));
  }
}
