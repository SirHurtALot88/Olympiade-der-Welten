#!/usr/bin/env node
// TDM T2 (20.12.): Sonde fuer die Rollen-Staffel (Knaeuel, Heiler, Fernkaempfer). Nur Node-Motor, KEINE Wertungsmessung (rho, Pp, Dauer bleiben unberuehrt).
// Aufruf: node scripts/messe-tdm-rollen-t2.mjs [--spiele N] [--rollen alt|an] [--leicht an|aus] [--heb "hebel:wert;hebel:wert"]
// Kader: je Seite drei Nahkaempfer, eine Assassine, ein Fern-/Magie-Kaempfer, ein Heiler (drei Paarungen, Saaten reihum), Format Respawn.
// Kennzahlen: groesste Gruppe in 70 und 100 Punkten (Mittel), Anteil der Takte mit fuenf oder mehr Figuren in 100 Punkten, Heiler: Anteil der Takte mit Gegner naeher als 70/100 und mit drei oder mehr Figuren in 100,
// Fernkaempfer/Magier: Anteil mit Gegner naeher als 100, Anteil der Figur-Takte in der Stachelfalle und innerhalb 300 Punkten der Feldmitte, Ereignisse je Spiel (Schlaege, Heilungen, Rueckzuege, Ausschaltungen).
import { readFileSync } from "node:fs";
import path from "node:path";
import { baueMotorKontext, ladeMotorSkripte } from "../lib/battle/arena-node-motor.mjs";

async function motor() {
  const skripte = ladeMotorSkripte(path.resolve("public/mockups"));
  const kontext = baueMotorKontext();
  skripte.rezepte.runInContext(kontext.fenster);
  skripte.engine.runInContext(kontext.fenster);
  for (let i = 0; i < 200 && !kontext.fenster.__arena; i++) await new Promise((r) => setImmediate(r));
  const A = kontext.fenster.__arena;
  A.tdmFormat("respawn");
  return A;
}
function kader() {
  const familie = JSON.parse(readFileSync(path.resolve("data/generated/kaderfamilie-live-save.json"), "utf8")).varianten;
  const rollen = JSON.parse(readFileSync(path.resolve("data/generated/kampfrollen.json"), "utf8")).figuren;
  const alle = new Map();
  for (const v of familie) for (const p of [...v.heim, ...v.gast]) alle.set(p.n, p);
  const von = (r) => [...alle.values()].filter((p) => (rollen[p.n] || {}).rolle === r);
  return { nah: von("nahkampf"), ass: von("assassine"), fm: [...von("magie"), ...von("fernkampf")], heiler: von("heiler") };
}
function paar(P, n) {
  const s = (o) => [...P.nah.slice(o * 3, o * 3 + 3), P.ass[o % P.ass.length], P.fm[(o * 2) % P.fm.length], P.heiler[o % P.heiler.length]];
  return [s(2 * n), s(2 * n + 1)];
}
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const SPIELE = Number(arg("--spiele", "24")), LEICHT = arg("--leicht", "an"), ROLLEN = arg("--rollen", "an"), HEB = (arg("--heb", "") || "").split(";").filter(Boolean);
const A = await motor();
A.kampfLeicht(LEICHT);
A.tdmRollen(ROLLEN);
for (const h of HEB) { const [f, v] = h.split(":"); A[f](v); }
const P = kader(); const SAATEN = [1, 7, 22, 42, 99, 2024, 5, 11, 13, 17, 19, 23];
const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const S = { takte: 0, fig: 0, gr70: [], gr100: [], p5: 0, kette: [], hT: 0, h70: 0, h100: 0, hMin: [], hPulk: 0, fT: 0, f100: 0, fMin: [], falle: 0, mitte: 0, zus: {}, ko: 0, zahl: 0, ev: {} };
for (let n = 0; n < SPIELE; n++) {
  const g = A.tdmGefecht(paar(P, n % 3), SAATEN[n % SAATEN.length] + n, 6).gefecht; const ki = g.kaempfer;
  for (const tk of g.takte) {
    const L = ki.map((k, i) => ({ ...tk.k[i], r: (k.rolle || "nah").slice(0, 3), side: k.side, i })).filter((k) => !k.raus);
    if (!L.length) continue; S.takte++;
    const n100 = (a) => L.filter((b) => d(a, b) <= 100), n70 = (a) => L.filter((b) => d(a, b) <= 70);
    let b70 = 0, b100 = 0, ba = null; for (const a of L) { b70 = Math.max(b70, n70(a).length); const c = n100(a).length; if (c > b100) { b100 = c; ba = a; } }
    S.gr70.push(b70); S.gr100.push(b100);
    if (b100 >= 5) { S.p5++; const key = n100(ba).map((k) => k.r).sort().join("+"); S.zus[key] = (S.zus[key] || 0) + 1; }
    for (const h of L) {
      S.fig++; const dx = (h.x - 620) / 84, dy = (h.y - 244) / 52; if (dx * dx + dy * dy <= 1) S.falle++; if (Math.hypot(h.x - 620, h.y - 244) <= 300) S.mitte++;
      const fe = L.filter((b) => b.side !== h.side), mf = fe.length ? Math.min(...fe.map((b) => d(h, b))) : 999;
      if (h.r === "hei") { S.hT++; S.hMin.push(mf); if (mf < 70) S.h70++; if (mf < 100) S.h100++; if (L.filter((b) => b.i !== h.i && d(h, b) <= 100).length >= 3) S.hPulk++; }
      if (h.r === "fer" || h.r === "mag") { S.fT++; S.fMin.push(mf); if (mf < 100) S.f100++; }
    }
    S.ko += tk.ereignisse.filter((e) => e.typ === "ko").length; for (const e of tk.ereignisse) if (['heilen','rueckzug','treffer','schwachstelle','abfang','ausweichen'].includes(e.typ)) S.ev[e.typ] = (S.ev[e.typ] || 0) + 1;
  }
  S.zahl++;
}
const m = (l) => l.reduce((s, x) => s + x, 0) / Math.max(1, l.length), r = (x) => Math.round(x * 100) / 100;
const top = Object.entries(S.zus).sort((a, b) => b[1] - a[1]).slice(0, 5);
console.log(JSON.stringify({ leicht: LEICHT, rollen: ROLLEN, heb: HEB, spiele: SPIELE, takte: S.takte, ko_je_spiel: r(S.ko / SPIELE), R70_mittel: r(m(S.gr70)), R100_mittel: r(m(S.gr100)), anteil5in100: r(S.p5 / S.takte),
  heilerFeind70: r(S.h70 / Math.max(1, S.hT)), heilerFeind100: r(S.h100 / Math.max(1, S.hT)), heilerMinFeind: Math.round(m(S.hMin)), heilerImPulk: r(S.hPulk / Math.max(1, S.hT)),
  fernFeind100: r(S.f100 / Math.max(1, S.fT)), fernMinFeind: Math.round(m(S.fMin)), inFalle: r(S.falle / S.fig), nahMitte300: r(S.mitte / S.fig), ereignisseJeSpiel: Object.fromEntries(Object.entries(S.ev).map(([k,v])=>[k,r(v/SPIELE)])), top5Gruppen: top }));
