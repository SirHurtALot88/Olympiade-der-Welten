#!/usr/bin/env node
// HOCKEY-SHOOTOUT: ZUFALLSMODELL FUER DIE EREIGNISZAHL (Konzept 29.11., docs/design/hockey-shootout-konzept-29-11.md)
//
// KEIN MOTOR. Dieses Skript beruehrt public/mockups/battle-mode.engine.js nicht und bucht nichts. Es beantwortet eine
// einzige Frage des Konzepts: reicht die Zahl der Schuesse je Spiel, damit rho je Spiel >= 0,75 erreichbar ist --
// und mit welcher Buchung (Tore, Schussqualitaet oder eine Mischung)?
//
// Eingaben: die Kader-Familie aus dem live-save (data/generated/kaderfamilie-live-save.json, dieselbe wie
// miss-alle-disziplinen.mjs), Eignung = p.d.hockey (reine Eignung, kein Slot/Trait/Form). Sub-Skills aus den
// vorhandenen Hockey-Rezepten (public/mockups/battle-mode.rezepte.js, hier abgeschrieben, Matrix nur gelesen)
// bzw. mit --rezept=budget aus dem Budget-Vorschlag des Konzepts (Abschnitt 4.2).
//
// Aufruf:  node scripts/miss-hockey-shootout-modell.mjs [spiele=200] [--rezept=budget|bestand] [--json]
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const hier = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const SPIELE = Number(args.find((a) => /^\d+$/.test(a)) ?? 200);
const REZEPT_ART = (args.find((a) => a.startsWith("--rezept=")) ?? "--rezept=budget").split("=")[1];
const ALS_JSON = args.includes("--json");

const familie = JSON.parse(readFileSync(join(hier, "..", "data", "generated", "kaderfamilie-live-save.json"), "utf8"));

// ---- Rezepte -------------------------------------------------------------------------------------------------
// bestand: die Sub-Skills, die Hockey heute schon rechnet (zeichengleich aus battle-mode.rezepte.js).
const REZEPT_BESTAND = {
  TEMPO: { speed: 44, stamina: 45, spirit: 7, dexterity: 4 }, // LAUFTEMPO
  PUSTE: { stamina: 40, health: 22, will: 22, spirit: 16 }, // AUSDAUER
  GENAU: { health: 70, torment: 22, dexterity: 8 }, // SCHUSS_NAH
  HAERTE: { power: 76, spirit: 24 }, // ABSCHLUSS
  PARADE: { health: 45, awareness: 30, dexterity: 15, will: 10 },
};
// budget: Vorschlag des Konzepts. Jede Attribut-Zeile verteilt genau ihr Matrixgewicht auf die vier Kanaele
// (Zeilensumme = Matrix: power 18, health 18, speed 12, spirit 12, stamina 10, torment 10, awareness 8,
// determination 4, dexterity 4, will 4). Die Zahlen unten sind dieselbe Tabelle spaltenweise.
const REZEPT_BUDGET = {
  TEMPO: { speed: 12, stamina: 4, dexterity: 4 }, // 20
  PUSTE: { health: 8, stamina: 6, will: 4, spirit: 4, determination: 2 }, // 24
  GENAU: { health: 10, torment: 10, awareness: 8, spirit: 4, determination: 2 }, // 34
  HAERTE: { power: 18, spirit: 4 }, // 22
  PARADE: REZEPT_BESTAND.PARADE,
};
const REZEPT = REZEPT_ART === "bestand" ? REZEPT_BESTAND : REZEPT_BUDGET;
// Kanalgewicht in der Mechanik (Anteil am Log-Ertrag); bei "budget" = Spaltensummen der Tabelle.
const KANAL = REZEPT_ART === "bestand" ? { TEMPO: 25, PUSTE: 25, GENAU: 25, HAERTE: 25 } : { TEMPO: 20, PUSTE: 24, GENAU: 34, HAERTE: 22 };

function skill(p, rezept) {
  let s = 0, w = 0;
  for (const [k, g] of Object.entries(rezept)) { s += (p.a[k] ?? 0) * g; w += g; }
  return s / w;
}

// ---- Zufall (mulberry32, wie in scripts/lib/rangtreue-messung.mjs) -----------------------------------------------
function zufall(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function normal(r) { let u = 0, v = 0; while (u === 0) u = r(); while (v === 0) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
const logit = (p) => Math.log(p / (1 - p));
const sigm = (x) => 1 / (1 + Math.exp(-x));
const kl = (x, a, b) => Math.max(a, Math.min(b, x));

// ---- Mechanik-Modell --------------------------------------------------------------------------------------------
// Alle Zahlen sind Modellannahmen des Konzepts (Abschnitt 3), keine Motor-Konstanten.
const M = {
  ersterPuck: 2.0, // m von der Schusslinie bis zum ersten Puck
  schritt: 1.6, // jeder weitere Puck liegt so viel weiter weg
  tempoBasis: 7.0, // m/s bei TEMPO 50
  tempoSteil: 0.012, // je TEMPO-Punkt
  pusteAbfall: 0.38, // Tempoverlust bis Fensterende bei PUSTE 50
  pusteSteil: 0.016,
  abzugZeit: 0.75, // s fuer Aufnehmen + Abziehen
  pNah: 0.3, // Torchance des Platzierten Schusses von der Schusslinie, mittlerer Schuetze gegen mittleren Torwart
  genauSteil: 0.034, // Logit je GENAU-Punkt
  haerteSteil: 0.022, // Logit je HAERTE-Punkt (harter Schuss = weniger Reaktionszeit)
  direktMalus: 0.11, // Logit-Abzug je Meter Entfernung beim Direktschuss (Nebenweg: Schlagschuss vom Puck weg)
  direktHaerte: 0.045, // beim Direktschuss traegt HAERTE staerker
  direktGenau: 0.012,
  direktBasis: -0.55, // Logit-Versatz des Direktschusses gegen den platzierten Schuss
  streuung: 0.55, // Logit-Streuung der einzelnen Schussqualitaet (sichtbar als Platzierung)
  twSteil: 0.03, // Logit je Guete-Punkt des Torwarts
  twMuede: 0.004, // Logit je schon erhaltenem Schuss (Dauerfeuer, wie Torwart-Regel 22.11.)
};

function profil(p) {
  const t = skill(p, REZEPT.TEMPO), a = skill(p, REZEPT.PUSTE), g = skill(p, REZEPT.GENAU), h = skill(p, REZEPT.HAERTE);
  // Torwart-Guete wie die Torwart-Regel vom 22.11.: 40 % PARADE + 60 % Eignung auf der PARADE-Skala.
  const guete = 0.4 * skill(p, REZEPT.PARADE) + 0.6 * (65 + (p.d.hockey - 56) * 0.6);
  return { p, eig: p.d.hockey, t, a, g, h, guete };
}
// Kanalgewichte auf gleiche Wirkung normieren: je Kanal Steilheit ~ Gewicht.
const GW = { t: KANAL.TEMPO / 25, a: KANAL.PUSTE / 25, g: KANAL.GENAU / 25, h: KANAL.HAERTE / 25 };

function fenster(s, tw, sek, r, twStand) {
  let zeit = 0, k = 0;
  const erg = { schuesse: 0, tore: 0, xg: 0, direkt: 0 };
  for (;;) {
    const d = M.ersterPuck + k * M.schritt;
    const muede = 1 - kl(M.pusteAbfall - (s.a - 50) * M.pusteSteil * GW.a, 0.05, 0.7) * (zeit / sek);
    const v = M.tempoBasis * (1 + (s.t - 50) * M.tempoSteil * GW.t) * muede;
    const lNah = logit(M.pNah) + (s.g - 50) * M.genauSteil * GW.g + (s.h - 50) * M.haerteSteil * GW.h;
    const lDir = lNah + M.direktBasis + (s.h - 50) * (M.direktHaerte - M.haerteSteil) * GW.h - (s.g - 50) * (M.genauSteil - M.direktGenau) * GW.g - d * M.direktMalus;
    const zNah = (2 * d) / v + M.abzugZeit, zDir = d / v + M.abzugZeit + 0.25;
    // Wahl nach Ertrag je Sekunde (die KI des Spielers; Primaerweg platziert, Nebenweg direkt).
    const direkt = sigm(lDir) / zDir > sigm(lNah) / zNah;
    const dauer = direkt ? zDir : zNah;
    // Regel wie NHL One-on-One 2024: wer den Puck vor Ablauf der Uhr aufgenommen hat, darf noch abschliessen.
    if (zeit + d / v > sek) break;
    zeit += dauer;
    const q = (direkt ? lDir : lNah) + normal(r) * M.streuung; // Schussqualitaet gegen einen mittleren Torwart
    const pEcht = sigm(q - (tw.guete - 65) * M.twSteil + twStand.schuesse * M.twMuede);
    const tor = r() < pEcht ? 1 : 0;
    erg.schuesse++; erg.xg += sigm(q); erg.tore += tor; if (direkt) erg.direkt++;
    twStand.schuesse++; twStand.xg += sigm(q); twStand.tore += tor;
    k++;
    if (zeit >= sek) break;
  }
  return erg;
}

// Wer spielt: die n Eignungsbesten je Seite. Ab 3 je Seite ist die beste Torwart-Guete Torwart (fest). Bei 2 je
// Seite steht jeder einmal im Tor (Rundlauf), sonst gaebe es nur einen Schuetzen je Seite.
function spiel(heim, gast, n, sek, saat, durchgaenge) {
  const r = zufall(saat);
  const seiten = [heim, gast].map((kader) => [...kader].sort((x, y) => y.d.hockey - x.d.hockey).slice(0, n).map(profil));
  const st = seiten.map((team) => team.map((s) => ({ s, schuesse: 0, tore: 0, xg: 0, tw: { schuesse: 0, tore: 0, xg: 0 }, istTw: false })));
  for (let seite = 0; seite < 2; seite++) {
    const eig = st[seite], geg = st[1 - seite];
    if (n === 2) {
      for (let d = 0; d < durchgaenge; d++) for (let i = 0; i < 2; i++) {
        const tw = geg[1 - i]; const e = fenster(eig[i].s, tw.s, sek, r, tw.tw);
        eig[i].schuesse += e.schuesse; eig[i].tore += e.tore; eig[i].xg += e.xg;
      }
    } else {
      const tw = geg.reduce((b, x) => (x.s.guete > b.s.guete ? x : b)); tw.istTw = true;
      for (let d = 0; d < durchgaenge; d++) for (const sch of eig) {
        if (sch === eig.reduce((b, x) => (x.s.guete > b.s.guete ? x : b))) continue;
        const e = fenster(sch.s, tw.s, sek, r, tw.tw);
        sch.schuesse += e.schuesse; sch.tore += e.tore; sch.xg += e.xg;
      }
    }
  }
  return st;
}

function raenge(x) {
  const idx = x.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]); const rg = new Array(x.length);
  for (let i = 0; i < idx.length; ) { let j = i; while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
    for (let k = i; k <= j; k++) rg[idx[k][1]] = (i + j) / 2 + 1; i = j + 1; }
  return rg;
}
function pearson(a, b) {
  const n = a.length, ma = a.reduce((s, v) => s + v, 0) / n, mb = b.reduce((s, v) => s + v, 0) / n;
  let z = 0, na = 0, nb = 0; for (let i = 0; i < n; i++) { z += (a[i] - ma) * (b[i] - mb); na += (a[i] - ma) ** 2; nb += (b[i] - mb) ** 2; }
  return na && nb ? z / Math.sqrt(na * nb) : 0;
}
const spearman = (a, b) => pearson(raenge(a), raenge(b));
const median = (x) => { const s = [...x].sort((a, b) => a - b); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };

// Spielerwert. Feldspieler: a x Tore + (1-a) x Schussqualitaet (xG gegen einen mittleren Torwart).
// Torwart: Basis + c x verhinderte Tore; "verhindert" = a x (xG - Gegentore) + (1-a) x Erwartung aus seiner Guete.
// Basis und c sind ANKER (Muster twBasisJe der Hockey-Rollen): einmal je Feldgroesse aus einem eigenen Saatstamm
// kalibriert, so dass ein Torwart mittlerer Eignung den Wert eines Feldspielers derselben Eignung bekommt und ein
// Eignungspunkt bei ihm so viel wert ist wie beim Feldspieler. Gemessen wird danach auf anderen Saaten.
function roh(st, a, n) {
  return st.flat().map((x) => {
    const feld = a * x.tore + (1 - a) * x.xg;
    const pMittel = x.tw.schuesse ? kl(x.tw.xg / x.tw.schuesse, 0.02, 0.98) : 0.5;
    const erw = x.tw.schuesse ? x.tw.xg - x.tw.schuesse * sigm(logit(pMittel) - (x.s.guete - 65) * M.twSteil) : 0;
    const verh = a * (x.tw.xg - x.tw.tore) + (1 - a) * erw;
    return { eig: x.s.eig, feld, verh, tw: n === 2 ? false : x.istTw, beides: n === 2 };
  });
}
function gerade(xs, ys) {
  const n = xs.length, mx = xs.reduce((s, v) => s + v, 0) / n, my = ys.reduce((s, v) => s + v, 0) / n;
  let z = 0, q = 0; for (let i = 0; i < n; i++) { z += (xs[i] - mx) * (ys[i] - my); q += (xs[i] - mx) ** 2; }
  const m = q ? z / q : 0; return { m, b: my - m * mx, mx, my };
}
function anker(n, sek, a, durchgaenge) {
  const fe = [], fw = [], te = [], tv = [];
  for (const v of familie.varianten) for (let g = 0; g < 60; g++) {
    for (const x of roh(spiel(v.heim, v.gast, n, sek, 500000 + g * 104729 + n * 17 + sek, durchgaenge), a, n)) {
      if (x.tw) { te.push(x.eig); tv.push(x.verh); } else { fe.push(x.eig); fw.push(x.feld); if (x.beides) { te.push(x.eig); tv.push(x.verh); } }
    }
  }
  const f = gerade(fe, fw), t = gerade(te, tv);
  const c = t.m > 1e-6 ? kl(f.m / t.m, 0, 6) : 1;
  return n === 2 ? { c: kl(c, 0, 3), basis: 0 } : { c, basis: f.b + f.m * t.mx - c * t.my };
}
function werte(st, a, n, ank) {
  return roh(st, a, n).map((x) => ({ eig: x.eig, tw: x.tw, w: x.tw ? ank.basis + ank.c * x.verh : x.feld + (x.beides ? ank.c * x.verh : 0) }));
}

function messe(n, sek, a, durchgaenge) {
  const ank = anker(n, sek, a, durchgaenge);
  const rhoSpiel = [], rhoSaison = [], rhoFeld = [], schuesseJeSeite = [], toreJeSeite = [], schuesseJeSchuetze = [], remis = [];
  for (const v of familie.varianten) {
    const sum = new Map(); const rhos = [], rhosF = []; let eigs = null;
    for (let g = 0; g < SPIELE; g++) {
      const st = spiel(v.heim, v.gast, n, sek, 1000 + g * 7919 + n * 131 + sek, durchgaenge);
      const w = werte(st, a, n, ank);
      rhos.push(spearman(w.map((x) => x.eig), w.map((x) => x.w)));
      const f = w.filter((x) => !x.tw); if (f.length >= 4) rhosF.push(spearman(f.map((x) => x.eig), f.map((x) => x.w)));
      w.forEach((x, i) => sum.set(i, (sum.get(i) ?? 0) + x.w));
      const t = st.map((team) => team.reduce((s, x) => s + x.tore, 0)); remis.push(t[0] === t[1] ? 1 : 0);
      const fen = durchgaenge;
      st.forEach((team) => { schuesseJeSeite.push(team.reduce((s, x) => s + x.schuesse, 0)); toreJeSeite.push(team.reduce((s, x) => s + x.tore, 0));
        team.forEach((x) => { if (x.schuesse) schuesseJeSchuetze.push(x.schuesse / fen); }); });
      if (!eigs) eigs = w.map((x) => x.eig);
    }
    rhoSpiel.push(median(rhos)); if (rhosF.length) rhoFeld.push(median(rhosF));
    rhoSaison.push(spearman(eigs, eigs.map((_, i) => sum.get(i))));
  }
  const mittel = (x) => x.reduce((s, v) => s + v, 0) / x.length;
  const rs = median(rhoSpiel), rS = median(rhoSaison);
  return { n, sek, a, durchgaenge, rhoSpiel: rs, rhoFeld: rhoFeld.length ? median(rhoFeld) : null, rhoSaison: rS, verlaesslichkeit: rS > 0 ? Math.min(1, (rs / rS) ** 2) : 0,
    schuesseJeFenster: mittel(schuesseJeSchuetze), schuesseJeSeite: mittel(schuesseJeSeite), toreJeSeite: mittel(toreJeSeite), remis: mittel(remis), anker: ank };
}

const BUCHUNGEN = [["nur Tore", 1], ["halb Tore / halb xG", 0.5], ["1/4 Tore, 3/4 xG", 0.25], ["nur Schussqualität", 0]];
const FELD_BUCHUNGEN = [["1/4 Tore, 3/4 xG", 0.25], ["nur Schussqualität", 0]];
const DURCHGAENGE = { 2: 2, 3: 2, 4: 2, 5: 1, 6: 1 };
const f2 = (x) => (x == null ? "  –  " : x.toFixed(3).replace(".", ","));
const f1 = (x) => x.toFixed(1).replace(".", ",");
const aus = [];
if (!ALS_JSON) {
  console.log(`Hockey-Shootout, Zufallsmodell. Rezept: ${REZEPT_ART}. ${SPIELE} Spiele je Paarung, ${familie.varianten.length} Paarungen (Kader-Familie live-save).`);
  console.log("\n1) Zeitfenster und Buchung bei 6 je Seite (5 Schützen + Torwart, ein Durchgang)");
  console.log("Fenster  Buchung            Schüsse/Fenster  Schüsse/Seite  Tore/Seite  rho Spiel  nur Feld  rho Saison  Verlässl.  Remis");
}
for (const sek of [15, 20, 30]) for (const [name, a] of BUCHUNGEN) {
  const z = messe(6, sek, a, 1); aus.push({ block: "fenster", buchung: name, ...z });
  if (!ALS_JSON) console.log(`${String(sek).padStart(4)} s  ${name.padEnd(19)} ${f1(z.schuesseJeFenster).padStart(10)} ${f1(z.schuesseJeSeite).padStart(15)} ${f1(z.toreJeSeite).padStart(12)} ${f2(z.rhoSpiel).padStart(11)} ${f2(z.rhoFeld).padStart(9)} ${f2(z.rhoSaison).padStart(10)} ${f2(z.verlaesslichkeit).padStart(10)} ${(z.remis * 100).toFixed(0).padStart(5)} %`);
}
if (!ALS_JSON) {
  console.log("\n2) Feldgrößen bei 20 s (Durchgänge: 2, 3 und 4 je Seite schießen zweimal; bei 2 je Seite steht jeder einmal im Tor)");
  console.log("je Seite  Durchg.  Fenster/Seite  Schüsse/Seite  Tore/Seite  Remis   Buchung             rho Spiel  nur Feld  rho Saison");
}
for (const n of [2, 3, 4, 5, 6]) for (const [name, a] of FELD_BUCHUNGEN) {
  const z = messe(n, 20, a, DURCHGAENGE[n]); aus.push({ block: "feld", buchung: name, ...z });
  const fen = (n === 2 ? 2 : n - 1) * DURCHGAENGE[n];
  if (!ALS_JSON) console.log(`${String(n).padStart(5)} ${String(DURCHGAENGE[n]).padStart(9)} ${String(fen).padStart(11)} ${f1(z.schuesseJeSeite).padStart(15)} ${f1(z.toreJeSeite).padStart(12)} ${(z.remis * 100).toFixed(0).padStart(6)} %   ${name.padEnd(19)} ${f2(z.rhoSpiel).padStart(8)} ${f2(z.rhoFeld).padStart(9)} ${f2(z.rhoSaison).padStart(10)}`);
}
if (ALS_JSON) console.log(JSON.stringify({ rezept: REZEPT_ART, spiele: SPIELE, modell: M, zeilen: aus }, null, 1));
else console.log("\nLesart: rho(ein Spiel) = rho(Saison) x Wurzel(Verlässlichkeit). Modellannahmen stehen oben im Skript (M); kein Motor.");
