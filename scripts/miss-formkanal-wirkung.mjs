// ===================================================================================
// FORMKANAL-WIRKUNG JE DISZIPLIN (07.12., nur Diagnose, docs/design/basketball-formkanal-07-12.md)
//
// Frage: Kommt ein Zuschlag ueber den Formkanal (`place[name].form`, im Motor formEchtVon() -> breitPunkteVon()
// -> `eig` und mitAufschlag() auf die Attribute) im Ergebnis an? Gemessen im Spiegel (Team gegen umbenannte Kopie),
// Node-Motor, gepaarte Saaten, Seitentausch. Eine Seite bekommt +Z auf den Formwert JEDES ihrer Spieler (wie eine
// gespielte Karte `formPerPlayer`), Kontrolle Z=0 mit derselben Saat.
//
// Mess-Patch auf einer TEMPORAEREN Kopie der Engine (Muster scripts/miss-ausruestung-regler.mts, Branch claude/ausruestung-regler-messung-07-12): formEchtVon()
// addiert `window.__olyFormZusatz[name]`. Die eingecheckte Engine bleibt unberuehrt.
//
//   node scripts/miss-formkanal-wirkung.mjs [--gast-sortiert] [--spiele=8] [--z=4,8,16] [--disziplinen=basketball,tdm]
// ===================================================================================
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const wert = (n, v) => args.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? v;
const WURZEL = path.resolve(wert("wurzel", path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")));
const SPIELE = Number(wert("spiele", "8"));
const ZS = wert("z", "4,8,16").split(",").map(Number);
const DISZ = wert("disziplinen", "basketball,tdm").split(",");
const K_VAR = Number(wert("varianten", "5"));
const JSON_PFAD = wert("json", "");
// `--gast-sortiert`: die Gastkopie nach Disziplinwert absteigend ordnen. Ohne Aufstellung (`place` leer) nimmt bauFeldspiel()
// fuer Heim die besten n nach Disziplinwert, fuer Gast aber `OPP.slice(0,n)` (die ersten n im Array) -- der "Spiegel" der
// Kaderfamilien-Sonde ist im Feldspiel also keiner. Sortiert stehen auf beiden Seiten dieselben Spieler.
const GAST_SORTIERT = args.includes("--gast-sortiert");

const { oeffneNodeSeite } = await import(path.join(WURZEL, "scripts/lib/node-arena-seite.mjs"));

const PATCH_ALT = "  function formEchtVon(n,d){\n";
const PATCH_NEU =
  "  function formEchtVon(n,d){\n" +
  "    const __e=formEchtVonOhneZusatz(n,d);\n" +
  "    const __z=window.__olyFormZusatz;\n" +
  "    const __a=__z&&typeof __z[n]===\"number\"?__z[n]:0;\n" +
  "    if(__a===0)return __e;\n" +
  "    const __b=__e||{form:formVon(n),int:STUFE};\n" +
  "    return {form:__b.form+__a,int:__b.int};\n" +
  "  }\n" +
  "  function formEchtVonOhneZusatz(n,d){\n";
const roh = readFileSync(path.join(WURZEL, "public/mockups/battle-mode.engine.js"), "utf8");
const teile = roh.split(PATCH_ALT);
if (teile.length !== 2) throw new Error("Anker formEchtVon nicht eindeutig");
const dir = mkdtempSync(path.join(os.tmpdir(), "oly-formkanal-"));
const enginePfad = path.join(dir, "battle-mode.engine.js");
writeFileSync(enginePfad, teile.join(PATCH_NEU));

const seite = await oeffneNodeSeite(path.join(WURZEL, "public/mockups"), { enginePfad });
const setze = (m) => seite.evaluate((x) => { window.__olyFormZusatz = Object.keys(x).length ? x : null; return true; }, m);
const familie = JSON.parse(readFileSync(path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten.slice(0, K_VAR);
const umbenannt = (k, s) => k.map((p) => ({ ...p, n: `${p.n}${s}`, id: `${p.id}${s.replace(/\s+/g, "-")}` }));

const mittel = (v) => v.reduce((a, b) => a + b, 0) / (v.length || 1);
const sd = (v) => { const m = mittel(v); return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, v.length - 1)); };
const se = (v) => sd(v) / Math.sqrt(Math.max(1, v.length));

const bericht = {};
for (const d of DISZ) {
  const t0 = Date.now();
  const probe = async (v) => {
    const x = await seite.evaluate(([dd, vv, n]) => window.__arena.disziplinProbe(dd, { n, kaderFamilie: vv, basketballDiag: dd === "basketball" }), [d, v, SPIELE]);
    if (x.fehler) throw new Error(`${d}: ${x.fehler}`);
    return x.varianten[0].spiele;
  };
  const kennz = (sp, s) => {
    const w = [0, 0], e = [0, 0];
    for (const t of sp.teilnehmer) { const i = t.seite === 1 ? 1 : 0; w[i] += t.wert || 0; e[i] += t.eig || 0; }
    const pk = sp.bbPunkte || null;
    return { wRand: w[s] - w[1 - s], eRand: e[s] - e[1 - s], pRand: pk ? pk[s] - pk[1 - s] : null };
  };
  const kontrolle = { wRand: [], pRand: [], heimSiegPkt: 0, n: 0 };
  const je = {};
  for (let vi = 0; vi < familie.length; vi += 1) {
    const heim = familie[vi].heim;
    const gast = umbenannt(GAST_SORTIERT ? [...heim].sort((a, b) => (b.d?.[d] ?? 0) - (a.d?.[d] ?? 0)) : heim, " II");
    await setze({});
    const basis = await probe([{ heim, gast }]);
    for (const sp of basis) {
      const k = kennz(sp, 0); kontrolle.wRand.push(k.wRand); kontrolle.n += 1;
      if (k.pRand != null) { kontrolle.pRand.push(k.pRand); if (k.pRand > 0) kontrolle.heimSiegPkt += 1; }
    }
    for (const z of ZS) {
      const e = (je[z] ??= { dW: [], dE: [], dP: [], siegPkt: [], siegPktKontrolle: [], siegW: [], siegWKontrolle: [] });
      for (const [s, kader] of [[0, heim], [1, gast]]) {
        const zus = Object.fromEntries(kader.map((p) => [p.n, z]));
        await setze(zus);
        const spiele = await probe([{ heim, gast }]);
        spiele.forEach((sp, i) => {
          const a = kennz(sp, s), b = kennz(basis[i], s);
          e.dW.push(a.wRand - b.wRand); e.dE.push(a.eRand - b.eRand);
          e.siegW.push(a.wRand > 0 ? 1 : a.wRand === 0 ? 0.5 : 0); e.siegWKontrolle.push(b.wRand > 0 ? 1 : b.wRand === 0 ? 0.5 : 0);
          if (a.pRand != null) {
            e.dP.push(a.pRand - b.pRand);
            e.siegPkt.push(a.pRand > 0 ? 1 : a.pRand === 0 ? 0.5 : 0); e.siegPktKontrolle.push(b.pRand > 0 ? 1 : b.pRand === 0 ? 0.5 : 0);
          }
        });
      }
    }
    await setze({});
  }
  const sigW = sd(kontrolle.wRand), sigP = kontrolle.pRand.length ? sd(kontrolle.pRand) : null;
  const zeilen = {};
  for (const z of ZS) {
    const e = je[z];
    zeilen[z] = {
      n: e.dW.length,
      dEig: +mittel(e.dE).toFixed(2),
      dWertRand: +mittel(e.dW).toFixed(3), seWertRand: +se(e.dW).toFixed(3), dWertInSigma: +(mittel(e.dW) / sigW).toFixed(3),
      siegW: +mittel(e.siegW).toFixed(3), siegWKontrolle: +mittel(e.siegWKontrolle).toFixed(3),
      ...(e.dP.length ? { dPunkteRand: +mittel(e.dP).toFixed(3), sePunkteRand: +se(e.dP).toFixed(3), dPunkteInSigma: +(mittel(e.dP) / sigP).toFixed(3),
        siegPkt: +mittel(e.siegPkt).toFixed(3), siegPktKontrolle: +mittel(e.siegPktKontrolle).toFixed(3) } : {}),
    };
  }
  bericht[d] = { kontrolle: { n: kontrolle.n, sigmaWertRand: +sigW.toFixed(3), mittelWertRandHeim: +mittel(kontrolle.wRand).toFixed(3),
    ...(sigP != null ? { sigmaPunkteRand: +sigP.toFixed(3), mittelPunkteRandHeim: +mittel(kontrolle.pRand).toFixed(3), heimSiegPkt: kontrolle.heimSiegPkt } : {}) }, zeilen,
    sekunden: Math.round((Date.now() - t0) / 1000) };
  console.log(d, JSON.stringify(bericht[d], null, 1));
}
seite.schliessen();
if (JSON_PFAD) writeFileSync(JSON_PFAD, JSON.stringify(bericht, null, 1));
