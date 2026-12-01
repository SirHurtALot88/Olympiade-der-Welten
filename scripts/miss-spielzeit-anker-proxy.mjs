// SPIELZEIT-REGEL: REFERENZ UND ANKER-NAEHERUNG JE REGEL (30.11., docs/design/lange-disziplinen-kuerzen-30-11.md Abschnitt 6).
// Dasselbe Muster wie scripts/miss-basketball-anker-proxy.mjs (22.11.): die vollstaendige Nachmessung ueber frische Battle-Saves dauert Stunden; diese Sonde rechnet
// dieselben Groessen direkt am Motor: je Feldgroesse und Regel ("alt" = Hebel spielzeit("alt"), "kurz" = Motor-Vorgabe) die rohen Spielerwerte der Kader-Familie.
//   1. NEUE REFERENZ: Quantile der alten (echten Liga-)Referenz mal das Verhaeltnis kurz/alt der Motor-Quantile -> iMittel (p50), iKrass (p99,5).
//   2. C2-ANKER: rohe PP (Kurve aus lib/resolve/pp-skala.ts, Modus "roh"), je Tag der Beste (16 Duelle), Median -> rTop; Median aller Einsaetze -> rMed;
//      alt mit der alten, kurz mit der NEUEN Referenz. Verhaeltnis kurz/alt = Faktor auf die bisherigen Anker.
//   3. E1: Quantile der Siegmarge der Seitenstaende (Basketball: Punkte, Gewichtheben: gewonnene Duelle).
// Aufruf: OLY_FORM_MODUS=echt node scripts/miss-spielzeit-anker-proxy.mjs <basketball|gewichtheben|hockey> [spiele=48] [tage=400] [groessen=2,3,4,5,6] [--json=datei]
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ladeKaderFamilieAusDatei } from "./lib/rangtreue-messung.mjs";
import { oeffneNodeSeite } from "./lib/node-arena-seite.mjs";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const JSON_AUS = (process.argv.find((a) => a.startsWith("--json=")) ?? "").slice("--json=".length) || null;
const D = args[0] || "basketball";
const SPIELE = Number(args[1] || 48);
const TAGE = Number(args[2] || 400);
const GROESSEN = String(args[3] || "2,3,4,5,6").split(",").map(Number);
const refDatei = { basketball: "basketball-pps-referenz.json", gewichtheben: "gewichtheben-pps-referenz.json", hockey: "hockey-pps-referenz.json" }[D];
// Basis ist immer die Referenz der ALTEN Spielzeit: nach einem ersten Schreiben (schreibe-spielzeit-anker.mjs) steht sie unter `feldgroessenSpielzeitAlt`.
const refRoh = JSON.parse(readFileSync(path.join(WURZEL, "data/generated", refDatei), "utf8"));
const ref = refRoh.feldgroessenSpielzeitAlt ?? refRoh.feldgroessen;
const kader = ladeKaderFamilieAusDatei(path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"));
const seite = await oeffneNodeSeite(path.join(WURZEL, "public/mockups"));
if (process.env.OLY_FORM_MODUS) await seite.evaluate((m) => window.__arena.formModusMessung(m), process.env.OLY_FORM_MODUS);

const quelle = readFileSync(path.join(WURZEL, "lib/resolve/pp-skala.ts"), "utf8");
const lies = (name) => Number(new RegExp(`${name}\\s*=\\s*([0-9.]+)`).exec(quelle)?.[1]);
const MAX = lies("PP_SKALA_ALT_MAX"), ANTEIL = lies("PP_SKALA_ALT_ANTEIL_MITTE");
if (!(MAX > 0) || !(ANTEIL > 0)) throw new Error("PP_SKALA_ALT_MAX/ANTEIL_MITTE nicht gefunden");
const ppMit = (r) => { const gamma = Math.log(ANTEIL) / Math.log(r.iMittel / r.iKrass); return (wert) => (wert <= 0 ? 0 : MAX * Math.pow(wert / r.iKrass, gamma)); };
const med = (l) => { const s = [...l].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : null; };
const q = (l, p) => { const s = [...l].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : null; };
const QUANTILE = [["p1", 0.01], ["p5", 0.05], ["p10", 0.1], ["p25", 0.25], ["p50", 0.5], ["p75", 0.75], ["p90", 0.9], ["p95", 0.95], ["p99", 0.99], ["p99_5", 0.995], ["p99_9", 0.999]];
let z = 12345; const rnd = () => { z = (z * 1664525 + 1013904223) >>> 0; return z / 4294967296; };
const rTopRMed = (rohSpiele, ppFn, g) => {
  const spiele = rohSpiele.map((s) => s.map(ppFn));
  z = 12345 + g;
  const tagesbeste = [], alle = [];
  for (const s of spiele) for (const w of s) alle.push(w);
  for (let t = 0; t < TAGE; t += 1) {
    let best = 0;
    for (let i = 0; i < 16; i += 1) for (const w of spiele[Math.floor(rnd() * spiele.length)]) if (w > best) best = w;
    tagesbeste.push(best);
  }
  return { rTop: med(tagesbeste), rMed: med(alle) };
};

const aus = {};
console.log(`${D}: ${SPIELE} Spiele je Kader-Variante, ${TAGE} Tage zu 16 Duellen, PP_SKALA_ALT_MAX=${MAX} ANTEIL_MITTE=${ANTEIL}`);
for (const g of GROESSEN) {
  const roh = {}, margen = {};
  for (const regel of ["alt", "kurz"]) {
    await seite.evaluate((r) => window.__arena.spielzeit(r), regel);
    // HOCKEY (01.12., docs/design/hockey-kuerzer-01-12.md): Torwart und Feldspieler lesen unter der Regel "rollen" dieselbe Referenz; die
    // Siegmarge sind die Tore (`hkTore` der Rollen-Diagnose), wie in scripts/miss-hockey-rollen-anker.mjs.
    const x = await seite.evaluate(([d, n, fam, j]) => window.__arena.disziplinProbe(d, { n, kaderFamilie: fam, jeSeite: j, ...(d === "hockey" ? { hockeyRollenDiag: true } : {}) }), [D, SPIELE, kader.familie, g]);
    roh[regel] = [];
    for (const v of x.varianten) for (const s of v.spiele) roh[regel].push(s.teilnehmer.map((t) => t.wert));
    margen[regel] = [];
    if (D === "hockey") { for (const v of x.varianten) for (const s of v.spiele) margen[regel].push(Math.abs(s.hkTore[0] - s.hkTore[1])); continue; }
    for (const v of kader.familie) {
      const s2 = await oeffneNodeSeite(path.join(WURZEL, "public/mockups"), { kader: D === "gewichtheben" ? { heim: v.heim.slice(0, g), gast: v.gast.slice(0, g) } : v });
      if (process.env.OLY_FORM_MODUS) await s2.evaluate((m) => window.__arena.formModusMessung(m), process.env.OLY_FORM_MODUS);
      await s2.evaluate((r) => window.__arena.spielzeit(r), regel);
      const l = await s2.evaluate(([d, n, j]) => {
        const A = window.__arena;
        if (d === "basketball") return A.feldspielProbe("basketball", { n, jeSeite: j }).spiele.map((e) => e.seiten);
        const o = [];
        for (let saat = 1; saat <= n; saat += 1) o.push(A.spieleBuehneHeben("gewichtheben", saat).seiten);
        return o;
      }, [D, SPIELE, g]);
      for (const se of l) margen[regel].push(Math.abs(se[0] - se[1]));
      s2.schliessen?.();
    }
  }
  await seite.evaluate(() => window.__arena.spielzeit(null));
  const wq = (regel) => { const l = roh[regel].flat(); return Object.fromEntries(QUANTILE.map(([k, p]) => [k, q(l, p)])); };
  const qa = wq("alt"), qk = wq("kurz");
  const alteRef = ref[String(g)];
  const neueQ = Object.fromEntries(QUANTILE.map(([k]) => [k, +(alteRef.quantile[k] * (qk[k] / qa[k])).toFixed(2)]));
  const neueRef = { ...alteRef, quantile: neueQ, iMittel: neueQ.p50, iKrass: neueQ.p99_5 };
  const a = rTopRMed(roh.alt, ppMit(alteRef), g);
  const kAlteRef = rTopRMed(roh.kurz, ppMit(alteRef), g);
  const k = rTopRMed(roh.kurz, ppMit(neueRef), g);
  const sieg = (l) => l.filter((m) => m > 0);
  const marge = { alt: q(sieg(margen.alt), 0.5), kurz: q(sieg(margen.kurz), 0.5) };
  aus[g] = {
    neueReferenz: neueRef, werteQuantile: { alt: qa, kurz: qk }, alt: a, kurz: k, kurzMitAlterReferenz: kAlteRef,
    verhaeltnisTop: k.rTop / a.rTop, verhaeltnisMed: k.rMed / a.rMed, verhaeltnisMarge: marge.alt ? marge.kurz / marge.alt : null,
    marge, margeN: margen.alt.length, spiele: roh.alt.length,
  };
  const r = (x, y) => `${x?.toFixed?.(2)} -> ${y?.toFixed?.(2)} (${x ? ((y / x - 1) * 100).toFixed(1) : "-"} %)`;
  console.log(`jeSeite ${g}: Referenz iMittel ${alteRef.iMittel} -> ${neueRef.iMittel}, iKrass ${alteRef.iKrass} -> ${neueRef.iKrass}; mit neuer Referenz rTop ${r(a.rTop, k.rTop)}  rMed ${r(a.rMed, k.rMed)}  (alte Referenz: rTop ${kAlteRef.rTop.toFixed(2)})  Siegmarge-Median ${marge.alt} -> ${marge.kurz}`);
}
if (JSON_AUS) writeFileSync(JSON_AUS, JSON.stringify({ disziplin: D, spiele: SPIELE, tage: TAGE, aus }, null, 1) + "\n");
process.exit(0);
