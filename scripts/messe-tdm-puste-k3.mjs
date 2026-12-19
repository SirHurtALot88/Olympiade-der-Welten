#!/usr/bin/env node
// TDM K3 (19.12.): kleine Zaehlung fuer Puste und Rueckzug. Nur Node-Motor, keine Wertungsmessung.
// Aufruf: node scripts/messe-tdm-puste-k3.mjs [--puste alt|neu] [--spiele N] [--json datei]
//   Je Spiel (die fuenf Kaderfamilien 6 gegen 6, wechselnde Saaten, Stempel kampfLeicht "an", Format respawn):
//   - Puste-Meldungen ("leer" = faellt unter 30, "zurueck" = wieder ab 50), Anteil der Figur-Takte "ausser Atem" (aus den Meldungen, Rueckkehr setzt zurueck)
//   - Rueckzuege (mit Heiler / weg vom Gegner), Abstand zum Ziel beim Rueckzug-Start, wie viele Rueckzuege einen Heiler-Treffer binnen 8 Takten bekommen (Pruefszene 3: zurueck, geheilt, wieder da)
//   - Ausschaltungen und Schlaege je Spiel (nur zum Vergleich alt/neu, kein Messergebnis)
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { baueMotorKontext, ladeMotorSkripte } from "../lib/battle/arena-node-motor.mjs";

const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const RUECK = arg("--rueck", "neu"), PUSTE = arg("--puste", "neu"), SPIELE = Number(arg("--spiele", "10")), JSON_OUT = arg("--json", null);
const familie = JSON.parse(readFileSync(path.resolve("data/generated/kaderfamilie-live-save.json"), "utf8")).varianten;
const skripte = ladeMotorSkripte(path.resolve("public/mockups"));
const kontext = baueMotorKontext();
skripte.rezepte.runInContext(kontext.fenster);
skripte.engine.runInContext(kontext.fenster);
for (let i = 0; i < 200 && !kontext.fenster.__arena; i += 1) await new Promise((r) => setImmediate(r));
const A = kontext.fenster.__arena;
A.tdmFormat("respawn");
A.kampfLeicht("an");
A.tdmPuste(PUSTE === "alt" ? "alt" : null);
A.tdmRueckzug(RUECK === "alt" ? "alt" : null);
const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const r1 = (x) => Math.round(x * 10) / 10, r2 = (x) => Math.round(x * 100) / 100;
const SAATEN = [1, 7, 22, 42, 99, 2024, 5, 11, 13, 17, 19, 23];
const S = { leer: 0, zurueck: 0, figTakte: 0, leerTakte: 0, rzHeiler: 0, rzWeg: 0, rzHeilerGeheilt: 0, rzAbstand: [], rzWegAbstand: [], ko: 0, schlaege: 0, treffer: 0, takte: 0, wegMin: [], rzNachher: [], fliehTakte: 0, fliehTreffer: 0, fliehSchlaege: 0 };
for (let n = 0; n < SPIELE; n += 1) {
  const f = familie[n % familie.length], saat = SAATEN[Math.floor(n / familie.length) % SAATEN.length];
  const g = A.tdmGefecht([f.heim.slice(0, 6), f.gast.slice(0, 6)], saat, 6).gefecht;
  const leer = new Set(), tk = g.takte; S.takte += tk.length;
  const flieh = new Map();   // T1a: wer ohne Heiler weicht (Rueckzug weg) -> bis zu welchem Takt; gezaehlt: Takte auf der Flucht, Schlaege und Treffer auf ihn
  for (let t = 0; t < tk.length; t += 1) {
    for (let i = 0; i < g.kaempfer.length; i += 1) { if (!tk[t].k[i].raus) { S.figTakte += 1; if (leer.has(i)) S.leerTakte += 1; } }
    for (const [w, bis] of flieh) if (bis < t) flieh.delete(w); else S.fliehTakte += 1;
    for (const e of tk[t].ereignisse) {
      if ((e.typ === "treffer" || e.typ === "schwachstelle" || e.typ === "daneben") && flieh.has(e.ziel)) { S.fliehSchlaege += 1; if (e.typ !== "daneben") S.fliehTreffer += 1; }
      if (e.typ === "rueckzug" && e.weg) flieh.set(e.wer, t + 8);
      if (e.typ === "puste") { if (e.art === "leer") { S.leer += 1; leer.add(e.wer); } else { S.zurueck += 1; leer.delete(e.wer); } }
      if (e.typ === "rueckkehr") leer.delete(e.wer);
      if (e.typ === "ko") S.ko += 1;
      if (e.typ === "treffer" || e.typ === "schwachstelle" || e.typ === "daneben") { S.schlaege += 1; if (e.typ !== "daneben") S.treffer += 1; }
      if (e.typ === "rueckzug") {
        const a = tk[t].k[e.wer], z = tk[t].k[e.ziel], ab = d(a, z);
        if (e.weg) { S.rzWeg += 1; S.rzWegAbstand.push(ab); } else {
          S.rzHeiler += 1; S.rzAbstand.push(ab);
          for (let u = t; u < Math.min(tk.length, t + 9); u += 1) if (tk[u].ereignisse.some((h) => h.typ === "heilen" && h.ziel === e.wer)) { S.rzHeilerGeheilt += 1; break; }
        }
        // Wiederkehr: nach wie vielen Takten steht er wieder an einem Gegner (Anlauf/Treffer/Schuss mit ihm als Akteur) und mit wie viel Leben
        for (let u = t + 1; u < Math.min(tk.length, t + 14); u += 1) if (tk[u].ereignisse.some((h) => h.wer === e.wer && (h.typ === "treffer" || h.typ === "schwachstelle" || h.typ === "daneben"))) { S.rzNachher.push(u - t); break; }
      }
    }
  }
}
const mittel = (l) => (l.length ? r1(l.reduce((s, x) => s + x, 0) / l.length) : null);
const aus = {
  puste: PUSTE, rueck: RUECK, spiele: SPIELE,
  pusteLeerMeldungenJeSpiel: r1(S.leer / SPIELE), pusteZurueckMeldungenJeSpiel: r1(S.zurueck / SPIELE),
  anteilFigurTakteAusserAtem: r1(100 * S.leerTakte / Math.max(1, S.figTakte)) + " %",
  rueckzuegeMitHeilerJeSpiel: r1(S.rzHeiler / SPIELE), rueckzuegeWegVomGegnerJeSpiel: r1(S.rzWeg / SPIELE),
  abstandBeiRueckzugStart: { heiler: mittel(S.rzAbstand), wegVomGegner: mittel(S.rzWegAbstand), wegMax: S.rzWegAbstand.length ? r1(Math.max(...S.rzWegAbstand)) : null },
  rueckzugMitHeilungInAchtTakten: S.rzHeiler ? r1(100 * S.rzHeilerGeheilt / S.rzHeiler) + " %" : null,
  taktBisZumNaechstenSchlag: mittel(S.rzNachher), wiederImKampfAnteil: (S.rzHeiler + S.rzWeg) ? r1(100 * S.rzNachher.length / (S.rzHeiler + S.rzWeg)) + " %" : null,
  fliehende: { takteJeSpiel: r1(S.fliehTakte / SPIELE), schlaegeAufSieJeSpiel: r1(S.fliehSchlaege / SPIELE), trefferAufSieJeSpiel: r1(S.fliehTreffer / SPIELE), trefferProFlucht: (S.rzWeg ? r2(S.fliehTreffer / S.rzWeg) : null) },
  ausschaltungenJeSpiel: r1(S.ko / SPIELE), schlaegeJeSpiel: r1(S.schlaege / SPIELE), trefferJeSpiel: r1(S.treffer / SPIELE), takteJeSpiel: r1(S.takte / SPIELE),
};
console.log(JSON.stringify(aus, null, 1));
if (JSON_OUT) writeFileSync(JSON_OUT, JSON.stringify(aus, null, 1));
