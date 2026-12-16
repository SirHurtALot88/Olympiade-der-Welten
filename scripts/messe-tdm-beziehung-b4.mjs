#!/usr/bin/env node
// TDM B4 (15.12.): Sonde fuer Beziehungen im TDM (ohne Chromium, nur Node-Motor, KEINE Wertungsmessung).
// Aufruf: node scripts/messe-tdm-beziehung-b4.mjs [--spiele N] [--json datei]
// Prueft: (1) Nachlese `begegnungen` von spieleTdmGefechtMitBeziehungen: Arten, Abstaende, und dass Seiten/Boxscore gegenueber spieleTdmGefecht UNVERAENDERT sind;
//         (2) ohne Beziehungsdaten rechnet der Motor mit und ohne Feld `beziehungen` identisch (nichts bewegt sich ohne Stempel);
//         (3) mit Daten: Rivale wird oefter angegriffen, Freund seltener, Freund wird eher geheilt/abgefangen (Zahlen je Spiel, nur zur Plausibilitaet).
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { oeffneNodeSeite } from "./lib/node-arena-seite.mjs";

const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const SPIELE = Number(arg("--spiele", "24")), JSON_OUT = arg("--json", null);
const familie = JSON.parse(readFileSync(path.resolve("data/generated/kaderfamilie-live-save.json"), "utf8")).varianten;
const SAATEN = [1, 7, 22, 42, 99, 2024, 5, 11, 13, 17, 19, 23];

const seite = await oeffneNodeSeite(path.resolve("public/mockups"));
const aus = await seite.evaluate(({ familie, SPIELE, SAATEN }) => {
  const A = window.__arena;
  const r = { arten: {}, abstandMax: {}, ueber2: {}, begegnungenJeSpiel: [], gleichSeitenBoxscore: 0, spiele: 0, ohneFeldGleich: 0, ohneFeldN: 0, wirkung: null };
  const K = (n) => familie[n % familie.length];
  // (1) Nachlese ueber die Familien-Kader: `spieleTdmGefechtMitBeziehungen` liest SQUAD/OPP, die beim Laden stehen -- deshalb hier ueber `tdmGefecht` mit denselben Kadern gegenpruefen.
  //     Die Nachlese selbst ist nur ueber den Einstieg erreichbar; er nutzt den Standardkader der Engine.
  for (let n = 0; n < SPIELE; n += 1) {
    const saat = SAATEN[n % SAATEN.length] + n;
    const mit = A.spieleTdmGefechtMitBeziehungen("tdm", saat), ohne = A.spieleTdmGefecht("tdm", saat);
    r.spiele += 1;
    if (JSON.stringify(mit.seiten) === JSON.stringify(ohne.seiten) && JSON.stringify(mit.boxscore) === JSON.stringify(ohne.boxscore)) r.gleichSeitenBoxscore += 1;
    r.begegnungenJeSpiel.push((mit.begegnungen || []).length);
    for (const b of mit.begegnungen || []) {
      r.arten[b.art] = (r.arten[b.art] || 0) + 1;
      r.abstandMax[b.art] = Math.max(r.abstandMax[b.art] || 0, b.abstandM);
      if (b.abstandM > 2.0 + 1e-9) r.ueber2[b.art] = (r.ueber2[b.art] || 0) + 1;
    }
  }
  // (2) ohne Daten: mit leerem Objekt und ohne Feld dasselbe Gefecht
  for (let n = 0; n < 8; n += 1) {
    const f = K(n), saat = SAATEN[n % SAATEN.length];
    const heim = f.heim.slice(0, 6), gast = f.gast.slice(0, 6);
    const a = A.tdmGefecht([heim, gast], saat, 6);
    const b = A.tdmGefecht([heim.map((p) => ({ ...p, beziehungen: {} })), gast.map((p) => ({ ...p, beziehungen: {} }))], saat, 6);
    r.ohneFeldN += 1;
    if (JSON.stringify(a.gefecht.takte) === JSON.stringify(b.gefecht.takte)) r.ohneFeldGleich += 1;
  }
  // (3) mit Daten: Rivalen (Erzfeind, beide Richtungen) Heim 0 <-> Gast 0; Freunde (Freund 0,5) Heim 0 <-> Heim 1 (Nahkaempfer/Heiler siehe Rolle im Protokoll)
  const zaehle = (mitDaten) => {
    const z = { rivaleTreffer: 0, anderePaareTreffer: 0, freundHeilung: 0, freundAbfang: 0, heilungGesamt: 0, abfangGesamt: 0, spiele: 0, ausschaltungen: 0 };
    for (let n = 0; n < SPIELE; n += 1) {
      const f = K(n), saat = SAATEN[n % SAATEN.length] + n;
      const heim = f.heim.slice(0, 6).map((p) => ({ ...p })), gast = f.gast.slice(0, 6).map((p) => ({ ...p }));
      if (mitDaten) {
        // jeder Heim-Spieler mit Slot i sieht den Gast-Spieler i als Erzfeind (und umgekehrt); Heim 0 und Heim 1 sind Freunde
        heim.forEach((p, i) => { p.beziehungen = { [gast[i].n]: -1 }; });
        gast.forEach((p, i) => { p.beziehungen = { [heim[i].n]: -1 }; });
        heim[0].beziehungen[heim[1].n] = 1; heim[1].beziehungen[heim[0].n] = 1;
      }
      const g = A.tdmGefecht([heim, gast], saat, 6);
      const rivalePaare = new Set(heim.map((_, i) => i + ">" + (6 + i)).concat(heim.map((_, i) => (6 + i) + ">" + i)));
      z.spiele += 1; z.ausschaltungen += g.teams.reduce((s, t) => s + t.punkte, 0);
      for (const tk of g.gefecht.takte) for (const e of tk.ereignisse) {
        if ((e.typ === "treffer" || e.typ === "schwachstelle") && e.wer != null) { if (rivalePaare.has(e.wer + ">" + e.ziel)) z.rivaleTreffer += 1; else z.anderePaareTreffer += 1; }
        if (e.typ === "heilen") { z.heilungGesamt += 1; if ((e.wer === 0 && e.ziel === 1) || (e.wer === 1 && e.ziel === 0)) z.freundHeilung += 1; }
        if (e.typ === "abfang") { z.abfangGesamt += 1; if ((e.wer === 0 && e.ziel === 1) || (e.wer === 1 && e.ziel === 0)) z.freundAbfang += 1; }
      }
    }
    return z;
  };
  r.wirkung = { ohne: zaehle(false), mit: zaehle(true) };
  return r;
}, { familie, SPIELE, SAATEN });
seite.schliessen?.();
const w = aus.wirkung;
const je = (x, s) => +(x / s).toFixed(2);
console.log("TDM B4 Sonde (Node-Motor, keine Messung)");
console.log("Nachlese: Spiele", aus.spiele, "| Seiten und Boxscore gleich wie spieleTdmGefecht:", aus.gleichSeitenBoxscore + "/" + aus.spiele);
console.log("Begegnungen je Spiel (Mittel):", +(aus.begegnungenJeSpiel.reduce((s, x) => s + x, 0) / Math.max(1, aus.spiele)).toFixed(1), "| Arten:", JSON.stringify(aus.arten));
console.log("Hoechster Abstand je Art (m):", JSON.stringify(aus.abstandMax), "| ueber 2,0 m (zaehlt nicht):", JSON.stringify(aus.ueber2));
console.log("Ohne Daten (leeres Feld gegen kein Feld) Protokoll gleich:", aus.ohneFeldGleich + "/" + aus.ohneFeldN);
for (const k of ["ohne", "mit"]) {
  const z = w[k];
  console.log(`Wirkung ${k}: Treffer auf Rivalen je Spiel ${je(z.rivaleTreffer, z.spiele)}, auf andere ${je(z.anderePaareTreffer, z.spiele)}; Heilung Freund ${je(z.freundHeilung, z.spiele)} von ${je(z.heilungGesamt, z.spiele)}; Abfangen Freund ${je(z.freundAbfang, z.spiele)} von ${je(z.abfangGesamt, z.spiele)}; Ausschaltungen ${je(z.ausschaltungen, z.spiele)}`);
}
if (JSON_OUT) writeFileSync(JSON_OUT, JSON.stringify(aus, null, 2));
