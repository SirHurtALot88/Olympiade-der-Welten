// HOCKEY-SHOOTOUT: ANKER UND VERTEILUNGEN AM MOTOR (29.11., docs/design/hockey-shootout-bau-29-11.md).
//
// Drei Dinge in einer Sonde, alle ueber den Node-Motor und die Kader-Familie live-save, auf einem EIGENEN Saatstrom (saat0
// 500000), damit die Rangtreue-Messung (miss-alle-disziplinen.mjs, saat0 1337) nicht auf den Saaten misst, an denen kalibriert
// wurde:
//   --tw        TORWART-ANKER je Feldgroesse (Konzept 3.5, Muster twBasisJe der Hockey-Rollen): Regression Schuetzenwert gegen
//               Eignung (Steigung mF, Achse bF) und verhinderte Tore gegen Eignung (Steigung mT, Mittel tx/ty) ->
//               c = mF / mT, Basis = bF + mF x tx - c x ty. Ein Torwart mittlerer Eignung bekommt so den Wert eines Schuetzen
//               derselben Eignung, und ein Eignungspunkt ist bei ihm so viel wert wie beim Schuetzen. 2 je Seite: nur c.
//   --e1        Margen-Knoten fuer die Ergebnisskala E1 (Quantile der Siegmarge an den Lagen ERGEBNIS_LAGEN), Team-Score
//               (Tore) und Solo-Duelle (gewonnene Duelle), je Feldgroesse und Disziplin-weit.
//   --pp        PPS-Referenz (iMittel = p50, iKrass = p99,5 der Spielerwerte je Feldgroesse, Torwart eingeschlossen -- er steht
//               ueber die Basis auf der Feldspieler-Skala) und daraus die C2-Anker rTop/rMed (Median der Tagesbesten aus
//               16 Duellen bzw. Median aller Einsaetze, Modus "roh" wie scripts/miss-hockey-rollen-anker.mjs).
//
//   OLY_FORM_MODUS=echt node scripts/miss-hockey-shootout-anker.mjs [spieleJeVariante=48] [--tw] [--e1] [--pp] [--json=datei]
//        [--groessen=2,3,4,5,6] [--modus=<json>]   (--modus: Messhebel-Objekt, z. B. eigene twAnker fuer einen Zwischenstand)
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ladeKaderFamilieAusDatei } from "./lib/rangtreue-messung.mjs";
import { oeffneNodeSeite } from "./lib/node-arena-seite.mjs";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const wert = (n) => { const a = args.find((x) => x.startsWith(`--${n}=`)); return a ? a.slice(n.length + 3) : null; };
const N = Number(args.find((a) => !a.startsWith("--")) || 48);
const GROESSEN = (wert("groessen") || "2,3,4,5,6").split(",").map(Number).filter(Boolean);
const ALLES = !args.some((a) => a === "--tw" || a === "--e1" || a === "--pp");
const TW = ALLES || args.includes("--tw"), E1 = ALLES || args.includes("--e1"), PP = ALLES || args.includes("--pp");
const MODUS = wert("modus");
const JSON_AUS = wert("json");
const SAAT0 = Number(wert("saat") ?? 500000);

const familie = ladeKaderFamilieAusDatei(path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"));
const seite = await oeffneNodeSeite(path.join(WURZEL, "public/mockups"));
if (process.env.OLY_FORM_MODUS) await seite.evaluate((m) => window.__arena.formModusMessung(m), process.env.OLY_FORM_MODUS);

// ERGEBNIS_LAGEN aus lib/resolve/ergebnis-skala.ts (eine Quelle).
const esQuelle = readFileSync(path.join(WURZEL, "lib/resolve/ergebnis-skala.ts"), "utf8");
const LAGEN = JSON.parse((/ERGEBNIS_LAGEN[^=]*=\s*(?:Object\.freeze\()?(\[[^\]]+\])/.exec(esQuelle) || [])[1] || "null");
if (!Array.isArray(LAGEN)) throw new Error("ERGEBNIS_LAGEN nicht gefunden");
const ppQuelle = readFileSync(path.join(WURZEL, "lib/resolve/pp-skala.ts"), "utf8");
const lies = (name) => Number(new RegExp(`${name}\\s*=\\s*([0-9.]+)`).exec(ppQuelle)?.[1]);
const MAX = lies("PP_SKALA_ALT_MAX"), ANTEIL = lies("PP_SKALA_ALT_ANTEIL_MITTE");

const q = (l, p) => { const s = [...l].sort((a, b) => a - b); if (!s.length) return null; const i = Math.min(s.length - 1, Math.max(0, p * (s.length - 1))); const a = Math.floor(i), b = Math.ceil(i); return s[a] + (s[b] - s[a]) * (i - a); };
const gerade = (xs, ys) => { const n = xs.length, mx = xs.reduce((s, v) => s + v, 0) / n, my = ys.reduce((s, v) => s + v, 0) / n;
  let z = 0, qq = 0; for (let i = 0; i < n; i++) { z += (xs[i] - mx) * (ys[i] - my); qq += (xs[i] - mx) ** 2; } const m = qq ? z / qq : 0; return { m, b: my - m * mx, mx, my }; };
const r3 = (x) => Math.round(x * 1000) / 1000;
let z0 = 12345; const rnd = () => { z0 = (z0 * 1664525 + 1013904223) >>> 0; return z0 / 4294967296; };

const aus = { gemessenAm: new Date().toISOString(), spieleJeVariante: N, varianten: familie.familie.length, saat0: SAAT0, groessen: {} };
for (const wertung of E1 ? ["team", "solo"] : ["team"]) {
  for (const g of GROESSEN) {
    const modus = { ...(MODUS ? JSON.parse(MODUS) : {}), wertung };
    await seite.evaluate((m) => window.__arena.hockeyModus(m), modus);
    const x = await seite.evaluate(([n, fam, j, s0]) => window.__arena.disziplinProbe("hockey", { n, kaderFamilie: fam, jeSeite: j, hockeyShootoutDiag: true, saat0: s0 }),
      [N, familie.familie, g, SAAT0]);
    const fe = [], fw = [], te = [], tv = [], margen = [], tore = [], werte = [], spiele = [];
    for (const v of x.varianten) for (const s of v.spiele) {
      for (const t of s.teilnehmer) {
        const h = t.hs || {};
        if (h.tw) { te.push(t.eig); tv.push(h.verh); }
        else { fe.push(t.eig); fw.push(h.feld); if (h.beides) { te.push(t.eig); tv.push(h.verh); } }
        werte.push(t.wert);
      }
      spiele.push(s.teilnehmer.map((t) => t.wert));
      const m = Math.abs(s.hsSeiten[0] - s.hsSeiten[1]); if (m > 0) margen.push(m);
      tore.push(s.hsTore[0] + s.hsTore[1]);
    }
    const e = (aus.groessen[g] ||= {});
    if (wertung === "team") {
      const f = gerade(fe, fw), t = gerade(te, tv);
      const c = t.m > 1e-6 ? Math.max(0, Math.min(6, f.m / t.m)) : 1;
      e.tw = g === 2 ? { basis: 0, c: r3(c) } : { basis: r3(f.b + f.m * t.mx - c * t.my), c: r3(c) };
      e.regression = { feld: { m: r3(f.m), b: r3(f.b), mx: r3(f.mx) }, tw: { m: r3(t.m), mx: r3(t.mx), my: r3(t.my) } };
      e.toreJeSpiel = r3(tore.reduce((a, b) => a + b, 0) / tore.length);
      e.e1Team = { knoten: LAGEN.map((l) => r3(q(margen, l))), n: margen.length, remis: r3(1 - margen.length / spiele.length) };
      const ref = { iMittel: r3(q(werte, 0.5)), iKrass: r3(q(werte, 0.995)), quantile: Object.fromEntries([["p1", 0.01], ["p5", 0.05], ["p10", 0.1], ["p25", 0.25], ["p50", 0.5], ["p75", 0.75], ["p90", 0.9], ["p95", 0.95], ["p99", 0.99], ["p99_5", 0.995], ["p99_9", 0.999]].map(([k, p]) => [k, r3(q(werte, p))])), spielerwerte: werte.length, fixtures: spiele.length };
      e.referenz = ref;
      const gamma = Math.log(ANTEIL) / Math.log(ref.iMittel / ref.iKrass);
      const pp = (w) => (w <= 0 ? 0 : MAX * Math.pow(w / ref.iKrass, gamma));
      z0 = 12345 + g;
      const tagesbeste = [], alle = [];
      for (const s of spiele) for (const w of s) alle.push(pp(w));
      for (let tg = 0; tg < 400; tg += 1) { let best = 0; for (let i = 0; i < 16; i += 1) for (const w of spiele[Math.floor(rnd() * spiele.length)]) best = Math.max(best, pp(w)); tagesbeste.push(best); }
      e.c2 = { rTop: Math.round(q(tagesbeste, 0.5) * 100) / 100, rMed: Math.round(q(alle, 0.5) * 100) / 100 };
      console.log(`${g} je Seite (${spiele.length} Spiele): Torwart-Anker ${JSON.stringify(e.tw)}  Tore/Spiel ${e.toreJeSpiel}  Remis ${(e.e1Team.remis * 100).toFixed(1)} %  Referenz p50 ${ref.iMittel} p99,5 ${ref.iKrass}  C2 rTop ${e.c2.rTop} rMed ${e.c2.rMed}`);
      console.log(`   E1 Team-Knoten ${e.e1Team.knoten.join(" ")}`);
    } else {
      e.e1Solo = { knoten: LAGEN.map((l) => r3(q(margen, l))), n: margen.length, remis: r3(1 - margen.length / spiele.length) };
      console.log(`${g} je Seite Solo-Duelle: Remis ${(e.e1Solo.remis * 100).toFixed(1)} %, Knoten ${e.e1Solo.knoten.join(" ")}`);
    }
  }
}
await seite.evaluate(() => window.__arena.hockeyModus(null));
if (JSON_AUS) writeFileSync(JSON_AUS, JSON.stringify(aus, null, 1));
seite.schliessen?.();
