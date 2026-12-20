#!/usr/bin/env node
// TDM K2 (19.12.): Sonde fuer das Verhalten nach Rolle (Halt, Lage-Bewertung, wer schiesst steht, Erreichbarkeit). Nur Node-Motor, keine Wertungsmessung.
// Aufruf: node scripts/messe-tdm-verhalten-k2.mjs [--verhalten alt|neu] [--spiele N] [--szene gemischt|assassinen] [--json datei]
//   gemischt   (Pruefszene 5): die fuenf Kaderfamilien 6 gegen 6. Zielwechsel je Figur und Takt (Flackern), Kehrtwenden (A-B-A binnen zwei Takten), laengste Ruhe,
//              Fernkaempfer: Anteil der Schuss-Takte mit hoechstens 30 % Bewegung (wer schiesst, steht), Schuesse und Treffer je Spiel, Treffer-Abstaende, Ausschaltungen je Spiel.
//   assassinen (Pruefszene 6): fuenf Assassinen und ein Heiler gegen (a) vier Nahkaempfer und zwei Magier (Gegner laufen auf den Heiler zu) und (b) fuenf Magier und ein Heiler (niemand laeuft an). Anteil der Takte, in denen die
//              Assassinen die gegnerische Hinterreihe jagen, und wer in der Lage (a) vorn steht.
// Beide Laeufe mit eingeschaltetem Stempel (Hebel kampfLeicht "an"); `--verhalten alt` rechnet den Stand von K4 Zeichen fuer Zeichen.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { baueMotorKontext, ladeMotorSkripte } from "../lib/battle/arena-node-motor.mjs";

const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const VERH = arg("--verhalten", "neu"), SPIELE = Number(arg("--spiele", "10")), SZENE = arg("--szene", "gemischt"), JSON_OUT = arg("--json", null);
const familie = JSON.parse(readFileSync(path.resolve("data/generated/kaderfamilie-live-save.json"), "utf8")).varianten;
const rollen = JSON.parse(readFileSync(path.resolve("data/generated/kampfrollen.json"), "utf8")).figuren;

const skripte = ladeMotorSkripte(path.resolve("public/mockups"));
const kontext = baueMotorKontext();
skripte.rezepte.runInContext(kontext.fenster);
skripte.engine.runInContext(kontext.fenster);
for (let i = 0; i < 200 && !kontext.fenster.__arena; i += 1) await new Promise((r) => setImmediate(r));
const A = kontext.fenster.__arena;
A.tdmFormat("respawn");
A.kampfLeicht("an");
A.tdmVerhalten(VERH === "alt" ? "alt" : null);

const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const mittel = (l) => (l.length ? l.reduce((s, x) => s + x, 0) / l.length : 0);
const r1 = (x) => Math.round(x * 10) / 10, r2 = (x) => Math.round(x * 100) / 100;
const SAATEN = [1, 7, 22, 42, 99, 2024, 5, 11, 13, 17, 19, 23];
const fern = (r) => r === "fernkampf" || r === "magie";

function auswerten(g, nur) {
  const S = { wechselLebend: 0, fi: 0, wechsel: 0, kehr: 0, ruhe: [], fernSchuss: 0, fernSteht: 0, fernTreffer: 0, abst: {}, ko: 0, zw: 0, jagdTakte: 0, jagdMoegl: 0, zielArt: {}, rolleW: {}, rolleF: {} };
  const ki = g.kaempfer;
  const letzte = new Map(), vorletzte = new Map(), seit = new Map();
  let vorher = null;
  for (let t = 0; t < g.takte.length; t += 1) {
    const tk = g.takte[t];
    for (let i = 0; i < ki.length; i += 1) {
      const k = tk.k[i]; if (k.raus) { letzte.delete(i); vorletzte.delete(i); continue; }
      if (nur && !nur(ki[i])) continue;
      S.fi += 1; { const rr = ki[i].rolle || 'nahkampf'; S.rolleF[rr] = (S.rolleF[rr] || 0) + 1; }
      const z = k.ziel, l = letzte.get(i);
      if (z != null && l != null && z !== l) { S.wechsel += 1; if (!tk.k[l].raus) { S.wechselLebend += 1; const rr = ki[i].rolle || 'nahkampf'; S.rolleW[rr] = (S.rolleW[rr] || 0) + 1; } if (vorletzte.get(i) === z) S.kehr += 1; S.ruhe.push(seit.get(i) || 1); seit.set(i, 1); }
      else seit.set(i, (seit.get(i) || 0) + 1);
      if (z != null) { vorletzte.set(i, l); letzte.set(i, z); }
      if (z != null && !tk.k[z].raus) {
        const zr = ki[z].rolle || "nahkampf"; S.jagdMoegl += 1;
        if (zr === "fernkampf" || zr === "magie" || zr === "heiler") S.jagdTakte += 1;
        S.zielArt[zr] = (S.zielArt[zr] || 0) + 1;
      }
    }
    for (const e of tk.ereignisse) {
      if (e.typ === "zielwechsel") S.zw += 1;
      if (e.typ === "ko") S.ko += 1;
      if (e.typ === "treffer" || e.typ === "schwachstelle" || e.typ === "daneben") {
        const w = ki[e.wer], r = w.rolle || "nahkampf";
        if (fern(r)) {
          S.fernSchuss += 1; if (e.typ !== "daneben") S.fernTreffer += 1;
          const vor = t > 0 ? g.takte[t - 1].k[e.wer] : vorher, jetzt = tk.k[e.wer];
          if (vor && d(vor, jetzt) <= 0.3 * 240 + 1) S.fernSteht += 1;
        }
        if (e.typ !== "daneben") (S.abst[r] ||= []).push(d(tk.k[e.wer], tk.k[e.ziel]));
      }
    }
  }
  return S;
}

function summe(liste) {
  const o = { wechselLebend: 0, fi: 0, wechsel: 0, kehr: 0, ruhe: [], fernSchuss: 0, fernSteht: 0, fernTreffer: 0, abst: {}, ko: 0, zw: 0, jagdTakte: 0, jagdMoegl: 0, zielArt: {}, rolleW: {}, rolleF: {} };
  for (const s of liste) {
    for (const m of ['rolleW','rolleF']) for (const [r,n] of Object.entries(s[m])) o[m][r]=(o[m][r]||0)+n;
    for (const k of ["wechselLebend", "fi", "wechsel", "kehr", "fernSchuss", "fernSteht", "fernTreffer", "ko", "zw", "jagdTakte", "jagdMoegl"]) o[k] += s[k];
    o.ruhe.push(...s.ruhe);
    for (const [r, l] of Object.entries(s.abst)) (o.abst[r] ||= []).push(...l);
    for (const [r, n] of Object.entries(s.zielArt)) o.zielArt[r] = (o.zielArt[r] || 0) + n;
  }
  return o;
}

function bericht(S, n) {
  return {
    spiele: n,
    zielwechselJeFigurUndTakt: r2(S.wechsel / Math.max(1, S.fi)), wechselMitLebendemAltZielJeFigurUndTakt: r2(S.wechselLebend / Math.max(1, S.fi)), kehrtwenden_ABA: S.kehr, kehrtwendenAnteil: r1(100 * S.kehr / Math.max(1, S.wechsel)) + " %",
    ruheMittelTakte: r1(mittel(S.ruhe)), ruhe1Anteil: r1(100 * S.ruhe.filter((x) => x <= 1).length / Math.max(1, S.ruhe.length)) + " %", ruheMinTakte: S.ruhe.length ? Math.min(...S.ruhe) : null,
    zielwechselEreignisseJeSpiel: r1(S.zw / n),
    fernSchuesseJeSpiel: r1(S.fernSchuss / n), fernTrefferJeSpiel: r1(S.fernTreffer / n), fernSchussMitSteh30: r1(100 * S.fernSteht / Math.max(1, S.fernSchuss)) + " %",
    ausschaltungenJeSpiel: r1(S.ko / n),
    trefferAbstand: Object.fromEntries(Object.entries(S.abst).map(([r, l]) => [r, { n: l.length, mittel: r1(mittel(l)), max: r1(Math.max(...l)) }])),
    zielVerteilung: S.zielArt, wechselJeRolle: Object.fromEntries(Object.keys(S.rolleF).map((r) => [r, r2((S.rolleW[r] || 0) / S.rolleF[r])])), jagdAnteil: r1(100 * S.jagdTakte / Math.max(1, S.jagdMoegl)) + " %",
  };
}

const aus = { verhalten: VERH, szene: SZENE };
if (SZENE === "gemischt") {
  const l = [];
  for (let n = 0; n < SPIELE; n += 1) {
    const f = familie[n % familie.length], saat = SAATEN[Math.floor(n / familie.length) % SAATEN.length];
    const g = A.tdmGefecht([f.heim.slice(0, 6), f.gast.slice(0, 6)], saat, 6).gefecht;
    l.push(auswerten(g, null));
  }
  aus.ergebnis = bericht(summe(l), SPIELE);
} else {
  const alle = new Map(); for (const v of familie) for (const p of [...v.heim, ...v.gast]) alle.set(p.n, p);
  const von = (r) => [...alle.values()].filter((p) => (rollen[p.n] || {}).rolle === r);
  const ass = [...von("assassine").slice(0, 5), von("heiler")[0]], nah = von("nahkampf").slice(0, 6), fm = [...von("magie"), ...von("fernkampf")].slice(0, 6);
  const lagen = { "a_gegner_laufen_an": [...nah.slice(0, 4), ...fm.slice(0, 2)], "b_niemand_laeuft_an": [...fm.slice(0, 5), von("heiler")[1]] };
  aus.assassinen = ass.map((p) => p.n);
  for (const [name, gegner] of Object.entries(lagen)) {
    const l = [];
    for (let n = 0; n < SPIELE; n += 1) {
      const g = A.tdmGefecht([ass, gegner], SAATEN[n % SAATEN.length], 6).gefecht;
      l.push(auswerten(g, (k) => k.side === 0 && k.rolle === "assassine"));
    }
    aus[name] = bericht(summe(l), SPIELE);
  }
}
console.log(JSON.stringify(aus, null, 1));
if (JSON_OUT) writeFileSync(JSON_OUT, JSON.stringify(aus, null, 1));
