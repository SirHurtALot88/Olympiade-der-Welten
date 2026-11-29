#!/usr/bin/env node
// BASKETBALL „DREIER-SHOOTOUT 1v1“: ZUFALLSMODELL FUER DIE EREIGNISZAHL
// (Katalog 29.11., docs/design/format-varianten-katalog-29-11.md Abschnitt 4; Muster: scripts/miss-hockey-shootout-modell.mjs
//  auf dem Branch claude/hockey-shootout-konzept-29-11.)
//
// KEIN MOTOR. Dieses Skript beruehrt public/mockups/battle-mode.engine.js nicht und bucht nichts. Es beantwortet eine
// Frage des Katalogs: reicht die Zahl der Wuerfe je Spieler (5 Staender x 4 Baelle + 2 tiefe Baelle), damit rho je Spiel
// >= 0,75 erreichbar ist -- und mit welcher Buchung des Spielerwerts (Punkte, Wurfguete oder Mischung)?
//
// Eingaben: die Kader-Familie aus dem live-save (data/generated/kaderfamilie-live-save.json, dieselbe wie
// miss-alle-disziplinen.mjs), Eignung = p.d.basketball (reine Eignung, kein Slot/Trait/Form).
// Rezept: Budget-Vorschlag des Katalogs -- jede Attribut-Zeile verteilt genau ihr Matrixgewicht auf vier Kanaele
// (Matrix nur gelesen: spirit 22, intelligence 16, awareness 14, charisma 11, speed 10, dexterity 8, power 7,
// stamina 6, torment 6; health/will/determination 0 und deshalb in keinem Kanal).
//
// Aufruf:  node scripts/miss-basketball-dreier-modell.mjs [spiele=200] [--json] [--einfluss] [--m='{"sek":28}']
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const hier = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const SPIELE = Number(args.find((a) => /^\d+$/.test(a)) ?? 200);
const ALS_JSON = args.includes("--json");
const familie = JSON.parse(readFileSync(join(hier, "..", "data", "generated", "kaderfamilie-live-save.json"), "utf8"));

// ---- Budget-Rezept (Spalten = Kanaele, Zeilensumme je Attribut = Matrixgewicht) ------------------------------------
const REZEPT = {
  WURF: { intelligence: 12, awareness: 10, spirit: 10, dexterity: 6 }, // 38  Genauigkeit jedes Balls
  NERVEN: { charisma: 11, spirit: 8, torment: 3 }, // 22  Moneyball, Heisslaufen, Blick zum Gegner
  TEMPO: { speed: 10, stamina: 4, awareness: 4, dexterity: 2 }, // 20  Staenderwechsel, Ausloesezeit
  WEITE: { power: 7, intelligence: 4, spirit: 4, torment: 3, stamina: 2 }, // 20  tiefer Ball, Beine an den letzten Staendern
};
const KANAL = { WURF: 38, NERVEN: 22, TEMPO: 20, WEITE: 20 };
const GW = Object.fromEntries(Object.entries(KANAL).map(([k, v]) => [k, v / 25]));
function skill(p, rezept) { let s = 0, w = 0; for (const [k, g] of Object.entries(rezept)) { s += (p.a[k] ?? 0) * g; w += g; } return s / w; }

function zufall(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function normal(r) { let u = 0, v = 0; while (u === 0) u = r(); while (v === 0) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
const logit = (p) => Math.log(p / (1 - p));
const sigm = (x) => 1 / (1 + Math.exp(-x));
const kl = (x, a, b) => Math.max(a, Math.min(b, x));

// ---- Mechanik-Modell (Annahmen des Katalogs, keine Motor-Konstanten) -----------------------------------------------
const M = {
  staender: 5, baelle: 4, // je Staender 3 normale Baelle (1 Punkt) + 1 Moneyball (2 Punkte)
  tiefNach: [2, 4], // nach Staender 2 und 4 liegt ein tiefer Ball (3 Punkte) auf dem Weg
  sek: 30,
  pNormal: 0.46, pTief: 0.3,
  wurfSteil: 0.024, nervenSteil: 0.08, weiteSteil: 0.06,
  moneyDruck: -0.18, // Logit-Abzug am Moneyball fuer mittlere NERVEN (der Ball, bei dem die Halle hinsieht)
  heiss: 0.16, heissSteil: 0.025, // Logit-Bonus nach zwei Treffern in Folge, waechst mit NERVEN
  beine: 0.09, beineSteil: 0.01, // Logit-Abzug je Staender (muede Beine), WEITE daempft
  sauberZeit: 1.22, schnellZeit: 0.78, schnellMalus: -0.45, // Primaerweg sauber, Nebenweg Schnellfeuer
  wegZeit: 2.3, tempoSteil: 0.024,
  streuung: 0.45, // Logit-Streuung der einzelnen Wurfguete (sichtbar: Swish / Ring / Brett)
};

// Messhebel: --m='{"sek":28}' ueberschreibt einzelne Modellannahmen (nur zum Ausloten, Standard = Katalog).
{ const m = args.find((a) => a.startsWith("--m=")); if (m) Object.assign(M, JSON.parse(m.slice(4))); }
const NUR_EINFLUSS = args.includes("--einfluss");

function profil(p) {
  return { p, eig: p.d.basketball, w: skill(p, REZEPT.WURF), n: skill(p, REZEPT.NERVEN), t: skill(p, REZEPT.TEMPO), d: skill(p, REZEPT.WEITE) };
}

// Ein Durchgang eines Schuetzen: 5 Staender, dazwischen zwei tiefe Baelle, Uhr 30 s.
function durchgang(s, r) {
  const erg = { wuerfe: 0, punkte: 0, xp: 0, treffer: 0, schnell: 0, offen: 0 };
  const tf = 1 / (1 + (s.t - 50) * M.tempoSteil * GW.TEMPO);
  let zeit = 0, serie = 0;
  const wurf = (basisP, wert, extra, schnell) => {
    const z = (schnell ? M.schnellZeit : M.sauberZeit) * tf;
    if (zeit + z > M.sek) { erg.offen++; return; }
    zeit += z;
    const q = logit(basisP) + (s.w - 50) * M.wurfSteil * GW.WURF + extra + (schnell ? M.schnellMalus : 0)
      + (serie >= 2 ? M.heiss + (s.n - 50) * M.heissSteil * GW.NERVEN : 0) + normal(r) * M.streuung;
    const tor = r() < sigm(q) ? 1 : 0;
    erg.wuerfe++; erg.xp += sigm(q) * wert; erg.punkte += tor * wert; erg.treffer += tor; if (schnell) erg.schnell++;
    serie = tor ? serie + 1 : 0;
  };
  for (let st = 1; st <= M.staender; st++) {
    // Wahl je Staender: reicht die Zeit im sauberen Takt fuer den Rest? Sonst Schnellfeuer (Nebenweg).
    const restBaelle = (M.staender - st + 1) * M.baelle + M.tiefNach.filter((x) => x >= st).length;
    const restWege = (M.staender - st) * M.wegZeit * tf;
    const schnell = zeit + restBaelle * M.sauberZeit * tf + restWege > M.sek;
    const beine = -(st - 1) * kl(M.beine - (s.d - 50) * M.beineSteil * GW.WEITE, 0, 0.3);
    for (let b = 1; b <= M.baelle; b++) {
      const money = b === M.baelle;
      wurf(M.pNormal, money ? 2 : 1, beine + (money ? M.moneyDruck + (s.n - 50) * M.nervenSteil * GW.NERVEN : 0), schnell);
    }
    if (st < M.staender) {
      zeit += M.wegZeit * tf;
      if (M.tiefNach.includes(st)) wurf(M.pTief, 3, beine + (s.d - 50) * M.weiteSteil * GW.WEITE, false);
    }
  }
  return erg;
}

// Wer spielt: die n Eignungsbesten je Seite; Paarung Slot gegen Slot = Rang i gegen Rang i.
function spiel(heim, gast, n, saat, durchgaenge) {
  const r = zufall(saat);
  return [heim, gast].map((kader) => [...kader].sort((x, y) => y.d.basketball - x.d.basketball).slice(0, n).map(profil).map((s) => {
    const x = { s, wuerfe: 0, punkte: 0, xp: 0, schnell: 0, offen: 0 };
    for (let d = 0; d < durchgaenge; d++) { const e = durchgang(s, r); for (const k of ["wuerfe", "punkte", "xp", "schnell", "offen"]) x[k] += e[k]; }
    return x;
  }));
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
const mittel = (x) => x.reduce((s, v) => s + v, 0) / x.length;

function messe(n, a, durchgaenge) {
  const rhoSpiel = [], rhoSaison = [], wuerfe = [], punkte = [], remisSolo = [], remisTeam = [], treueSolo = [], treueTeam = [], schnell = [], offen = [];
  for (const v of familie.varianten) {
    const sum = new Map(); const rhos = []; let eigs = null;
    for (let g = 0; g < SPIELE; g++) {
      const st = spiel(v.heim, v.gast, n, 2000 + g * 7919 + n * 131 + durchgaenge * 17, durchgaenge);
      const w = st.flat().map((x) => ({ eig: x.s.eig, w: a * x.punkte + (1 - a) * x.xp }));
      rhos.push(spearman(w.map((x) => x.eig), w.map((x) => x.w)));
      w.forEach((x, i) => sum.set(i, (sum.get(i) ?? 0) + x.w));
      if (!eigs) eigs = w.map((x) => x.eig);
      st.flat().forEach((x) => { wuerfe.push(x.wuerfe / durchgaenge); punkte.push(x.punkte / durchgaenge); schnell.push(x.schnell / Math.max(1, x.wuerfe)); offen.push(x.offen / durchgaenge); });
      // Mannschaftsstand in beiden Wertungsmodi (ein Mass: sichtbare Punkte).
      const m = Math.min(st[0].length, st[1].length);
      let duelle = 0; for (let i = 0; i < m; i++) duelle += st[0][i].punkte > st[1][i].punkte ? 1 : st[0][i].punkte < st[1][i].punkte ? -1 : 0;
      const team = st[0].reduce((s, x) => s + x.punkte, 0) - st[1].reduce((s, x) => s + x.punkte, 0);
      const staerke = mittel(st[0].map((x) => x.s.eig)) - mittel(st[1].map((x) => x.s.eig));
      remisSolo.push(duelle === 0 ? 1 : 0); remisTeam.push(team === 0 ? 1 : 0);
      if (Math.abs(staerke) >= 1) { if (duelle !== 0) treueSolo.push(Math.sign(duelle) === Math.sign(staerke) ? 1 : 0); if (team !== 0) treueTeam.push(Math.sign(team) === Math.sign(staerke) ? 1 : 0); }
    }
    rhoSpiel.push(median(rhos)); rhoSaison.push(spearman(eigs, eigs.map((_, i) => sum.get(i))));
  }
  const rs = median(rhoSpiel), rS = median(rhoSaison);
  return { n, a, durchgaenge, rhoSpiel: rs, rhoSpielMin: Math.min(...rhoSpiel), rhoSaison: rS, verlaesslichkeit: rS > 0 ? Math.min(1, (rs / rS) ** 2) : 0,
    wuerfe: mittel(wuerfe), punkte: mittel(punkte), schnellAnteil: mittel(schnell), offen: mittel(offen),
    remisSolo: mittel(remisSolo), remisTeam: mittel(remisTeam), treueSolo: treueSolo.length ? mittel(treueSolo) : null, treueTeam: treueTeam.length ? mittel(treueTeam) : null };
}

// Einfluss je Attribut im Modell (Mini-Budget-Probe, NICHT die Pflichtabnahme scripts/messe-arena-einfluss.mjs):
// ein Spieler mit allen Attributen 50 bekommt je Attribut +20; gemessen wird der Zuwachs der erwarteten Punkte
// (gleiche Zufallszahlen), auf 100 normiert und gegen die Matrix gestellt. Summe |Abweichung| = Modell-Pp.
const MATRIX = { spirit: 22, intelligence: 16, awareness: 14, charisma: 11, speed: 10, dexterity: 8, power: 7, stamina: 6, torment: 6, health: 0, will: 0, determination: 0 };
function einfluss() {
  const N = 6000, basisA = Object.fromEntries(Object.keys(MATRIX).map((k) => [k, 50]));
  const erw = (a) => { const s = profil({ a, d: { basketball: 50 } }); let x = 0; for (let i = 0; i < N; i++) x += durchgang(s, zufall(90000 + i * 31)).xp; return x / N; };
  const b = erw(basisA); const roh = {};
  for (const k of Object.keys(MATRIX)) roh[k] = Math.max(0, erw({ ...basisA, [k]: 70 }) - b);
  const sum = Object.values(roh).reduce((s, v) => s + v, 0);
  const zeilen = Object.keys(MATRIX).map((k) => ({ attribut: k, matrix: MATRIX[k], modell: (roh[k] / sum) * 100 }));
  return { zeilen, pp: zeilen.reduce((s, z) => s + Math.abs(z.modell - z.matrix), 0), basisPunkte: b };
}

const BUCHUNGEN = [["nur Punkte", 1], ["halb Punkte / halb Wurfgüte", 0.5], ["1/4 Punkte, 3/4 Wurfgüte", 0.25], ["nur Wurfgüte", 0]];
const DURCHGAENGE = { 2: 3, 3: 2, 4: 2, 5: 1, 6: 1 }; // haelt jedes Spiel im Band 3 bis 5 Minuten (36 s je Duell und Durchgang)
const f3 = (x) => (x == null ? "  –  " : x.toFixed(3).replace(".", ","));
const f1 = (x) => x.toFixed(1).replace(".", ",");
const pz = (x) => (x == null ? " – " : (x * 100).toFixed(0) + " %");
const aus = [];
if (!ALS_JSON) {
  console.log(`Basketball Dreier-Shootout 1v1, Zufallsmodell. ${SPIELE} Spiele je Paarung, ${familie.varianten.length} Paarungen (Kader-Familie live-save).`);
  console.log("\n1) Buchung und Durchgänge bei 6 je Seite");
  console.log("Durchg.  Buchung                       Würfe/Durchg.  Punkte/Durchg.  rho Spiel  schwächste Paarung  rho Saison  Verlässl.");
}
for (const dg of NUR_EINFLUSS ? [] : [1, 2]) for (const [name, a] of BUCHUNGEN) {
  const z = messe(6, a, dg); aus.push({ block: "buchung", buchung: name, ...z });
  if (!ALS_JSON) console.log(`${String(dg).padStart(4)}     ${name.padEnd(29)} ${f1(z.wuerfe).padStart(10)} ${f1(z.punkte).padStart(15)} ${f3(z.rhoSpiel).padStart(12)} ${f3(z.rhoSpielMin).padStart(14)} ${f3(z.rhoSaison).padStart(15)} ${f3(z.verlaesslichkeit).padStart(10)}`);
}
if (!ALS_JSON) {
  console.log("\n2) Feldgrößen (Durchgänge 3/2/2/1/1 bei 2/3/4/5/6 je Seite), Buchung 1/4 Punkte + 3/4 Wurfgüte; Stand = sichtbare Punkte");
  console.log("je Seite  rho Spiel  rho Saison  Remis Solo-Duelle  Remis Team-Score  Team-Treue Solo  Team-Treue Team  Schnellfeuer  Bälle übrig");
}
for (const n of NUR_EINFLUSS ? [] : [2, 3, 4, 5, 6]) {
  const z = messe(n, 0.25, DURCHGAENGE[n]); aus.push({ block: "feld", ...z });
  if (!ALS_JSON) console.log(`${String(n).padStart(5)} ${f3(z.rhoSpiel).padStart(12)} ${f3(z.rhoSaison).padStart(11)} ${pz(z.remisSolo).padStart(14)} ${pz(z.remisTeam).padStart(18)} ${pz(z.treueSolo).padStart(15)} ${pz(z.treueTeam).padStart(16)} ${pz(z.schnellAnteil).padStart(14)} ${f1(z.offen).padStart(11)}`);
}
const ein = einfluss();
if (!ALS_JSON) {
  console.log(`\n3) Einfluss je Attribut im Modell gegen die Matrix (Spieler 50 überall, je Attribut +20; Erwartung ${f1(ein.basisPunkte)} Punkte)`);
  console.log(ein.zeilen.map((z) => `${z.attribut} ${f1(z.modell)} (${z.matrix})`).join(" · "));
  console.log(`Modell-Pp (Summe der Abweichungen): ${f1(ein.pp)}`);
}
if (ALS_JSON) console.log(JSON.stringify({ spiele: SPIELE, modell: M, rezept: REZEPT, zeilen: aus, einfluss: ein }, null, 1));
else console.log("\nLesart: rho(ein Spiel) = rho(Saison) x Wurzel(Verlässlichkeit). Modellannahmen stehen oben im Skript (M); kein Motor.");
