#!/usr/bin/env node
// TDM P8c (15.12.): Sonde fuer Front-Linie, Rueckzug, Abstaende (ohne Chromium, nur Node-Motor, keine Wertungsmessung).
// Aufruf: node scripts/messe-tdm-front-p8c.mjs [--front alt|neu] [--spiele N] [--familie 0..4] [--json datei]  (Familie 3 hat zwei Heiler)
// Liest je Spiel das Protokoll von `tdmGefecht` (6 gegen 6, Kaderfamilien aus data/generated/kaderfamilie-live-save.json) und rechnet:
//   - Heiler hinter der Front: Abstand des Heilers hinter dem Schwerpunkt der eigenen Nahkaempfer (Leinwandpunkte, x in Richtung eigenes Tor), Mittel ueber alle Takte
//   - Heiler mitten im Gefecht: Anteil der Takte, in denen ein Gegner naeher als 120 Punkte am Heiler steht
//   - Abstaende der Verbuendeten: Mittel des naechsten Verbuendeten, Anteil Paare unter 70 Punkten (Knaeuel)
//   - Front-Linie: Streuung der Nahkaempfer quer zur Front (y) und Tiefe der Front (x-Streuung)
//   - Treffer-Abstaende: Mittel je Rolle des Schuetzen, hoechster Wert
//   - Rueckzuege und Ausweichen: Anzahl Ereignisse je Spiel
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { baueMotorKontext, ladeMotorSkripte } from "../lib/battle/arena-node-motor.mjs";

const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const FAM = arg("--familie", null), FRONT = arg("--front", "neu"), PAARE = arg("--paare", "neu"), FLAECHE = arg("--flaeche", "neu"), KNAEUEL = arg("--knaeuel", "neu"), SPIELE = Number(arg("--spiele", "12")), JSON_OUT = arg("--json", null);
const familie = JSON.parse(readFileSync(path.resolve("data/generated/kaderfamilie-live-save.json"), "utf8")).varianten;

const skripte = ladeMotorSkripte(path.resolve("public/mockups"));
const kontext = baueMotorKontext();
skripte.rezepte.runInContext(kontext.fenster);
skripte.engine.runInContext(kontext.fenster);
for (let i = 0; i < 200 && !kontext.fenster.__arena; i += 1) await new Promise((r) => setImmediate(r));
const A = kontext.fenster.__arena;
if (typeof A.tdmFront === "function") A.tdmFront(FRONT === "alt" ? "alt" : null);
if (typeof A.tdmPaare === "function") A.tdmPaare(PAARE === "alt" ? "alt" : null);
if (typeof A.tdmFlaeche === "function") A.tdmFlaeche(FLAECHE === "alt" ? "alt" : null);   // P8e: groessere Kampfflaeche   // P8d: Zweikaempfe statt Knaeuel
if (typeof A.tdmKnaeuel === "function") A.tdmKnaeuel(KNAEUEL === "alt" ? "alt" : null);   // P8f: Rollen-Abstaende/Gedraenge-Abzug in allen Phasen

const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const mittel = (l) => (l.length ? l.reduce((s, x) => s + x, 0) / l.length : 0);
const nahRolle = (r) => r == null || r === "nahkampf" || r === "assassine";
const S = { heilerHinter: [], heilerImGefecht: [], naechsterVerb: [], knaeuel: [], frontY: [], frontX: [], trefferAbst: {}, rueckzug: [], ausweichen: [], jeZiel: [], duell: [], pulk: [], nahHit: [], flaeche: [], aufHeiler: [], spiele: 0, ausschaltungen: [], takte: [] };

for (let n = 0; n < SPIELE; n += 1) {
  const f = familie[FAM != null ? Number(FAM) : n % familie.length], saat = [1, 7, 22, 42, 99, 2024, 5, 11, 13, 17, 19, 23][Math.floor(FAM != null ? n : n / familie.length) % 12];
  const g = A.tdmGefecht([f.heim.slice(0, 6), f.gast.slice(0, 6)], saat, 6).gefecht;
  S.spiele += 1; S.takte.push(g.takte.length);
  let ko = 0, rz = 0, aw = 0, heilTr = 0;
  for (const tk of g.takte) {
    const stehend = tk.k.map((x, i) => ({ ...x, i, side: g.kaempfer[i].side, rolle: g.kaempfer[i].rolle })).filter((x) => !x.raus);
    for (const side of [0, 1]) {
      const eig = stehend.filter((x) => x.side === side), feind = stehend.filter((x) => x.side !== side);
      const nah = eig.filter((x) => nahRolle(x.rolle) && x.rolle !== "assassine");
      const richt = side % 2 === 0 ? 1 : -1; // Seite 0 steht links, ihr Tor ist links: "hinten" = kleineres x
      if (nah.length >= 2) {
        const cx = mittel(nah.map((x) => x.x));
        for (const h of eig.filter((x) => x.rolle === "heiler")) {
          S.heilerHinter.push((cx - h.x) * richt);
          if (feind.length) S.heilerImGefecht.push(Math.min(...feind.map((e) => d(h, e))) < 120 ? 1 : 0);
        }
        const ys = nah.map((x) => x.y), xs = nah.map((x) => x.x);
        const sd = (l) => Math.sqrt(mittel(l.map((v) => (v - mittel(l)) ** 2)));
        S.frontY.push(sd(ys)); S.frontX.push(sd(xs));
      }
      for (let a = 0; a < eig.length; a += 1) {
        let m = Infinity;
        for (let b = 0; b < eig.length; b += 1) if (a !== b) { const dd = d(eig[a], eig[b]); m = Math.min(m, dd); if (b > a) S.knaeuel.push(dd < 70 ? 1 : 0); }
        if (m < Infinity) S.naechsterVerb.push(m);
      }
    }
    // P8e: Anteil der Nahkaempfer im Zweikampf (gehen sich gegenseitig an) und Ausdehnung des Kampfes (Mittel der y-/x-Spannweite aller stehenden Nahkaempfer)
    { const nahI = stehend.filter((x) => nahRolle(x.rolle) && x.rolle !== "assassine");
      for (const x of nahI) { const z = stehend.find((q) => q.i === x.ziel); if (z && nahRolle(z.rolle)) S.duell.push(z.ziel === x.i ? 1 : 0); }
      for (const x of stehend) S.pulk.push(stehend.filter((q) => q !== x && d(x, q) < 100).length >= 4 ? 1 : 0);   // Pulk: vier und mehr Figuren (beider Seiten) unter 100 Punkten
      if (nahI.length >= 4) { const ys = nahI.map((x) => x.y), xs = nahI.map((x) => x.x); S.flaeche.push([Math.max(...ys) - Math.min(...ys), Math.max(...xs) - Math.min(...xs)]); } }
    // P8d: wie viele Nahkaempfer treffen im selben Takt dasselbe Ziel (Knaeuel = drei und mehr)?
    const jeZ = new Map();
    for (const e of tk.ereignisse) if ((e.typ === "treffer" || e.typ === "schwachstelle") && nahRolle(g.kaempfer[e.wer].rolle)) (jeZ.get(e.ziel) || jeZ.set(e.ziel, new Set()).get(e.ziel)).add(e.wer);
    for (const l of jeZ.values()) S.jeZiel.push(l.size);
    for (const e of tk.ereignisse) {
      if ((e.typ === "treffer" || e.typ === "schwachstelle") && nahRolle(g.kaempfer[e.wer].rolle) && g.kaempfer[e.ziel].rolle === "heiler") heilTr += 1;
      if (e.typ === "treffer" || e.typ === "schwachstelle") {
        const w = tk.k[e.wer], z = tk.k[e.ziel], r = g.kaempfer[e.wer].rolle || "nahkampf";
        (S.trefferAbst[r] ||= []).push(d(w, z));
        if (nahRolle(g.kaempfer[e.wer].rolle)) S.nahHit.push(d(w, z));
      }
      if (e.typ === "ko") ko += 1;
      if (e.typ === "rueckzug") rz += 1;
      if (e.typ === "ausweichen") aw += 1;
    }
  }
  S.aufHeiler.push(heilTr); S.rueckzug.push(rz); S.ausweichen.push(aw); S.ausschaltungen.push(ko);
}
const r1 = (x) => Math.round(x * 10) / 10;
const aus = {
  front: FRONT, spiele: S.spiele, takteMittel: r1(mittel(S.takte)),
  heilerHinterFrontMittel: r1(mittel(S.heilerHinter)), heilerImGefechtAnteil: r1(mittel(S.heilerImGefecht) * 100) + " %",
  naechsterVerbuendeterMittel: r1(mittel(S.naechsterVerb)), paareUnter70Anteil: r1(mittel(S.knaeuel) * 100) + " %",
  frontStreuungQuer: r1(mittel(S.frontY)), frontTiefe: r1(mittel(S.frontX)),
  trefferAbstand: Object.fromEntries(Object.entries(S.trefferAbst).map(([r, l]) => [r, { n: l.length, mittel: r1(mittel(l)), max: r1(Math.max(...l)) }])),
  pulkAnteil: r1(mittel(S.pulk) * 100) + " %", nahTrefferUeber88: r1(mittel(S.nahHit.map((x) => (x > 88 ? 1 : 0))) * 100) + " %",
  zweikampfAnteil: r1(mittel(S.duell) * 100) + " %", kampfSpannweiteYX: [r1(mittel(S.flaeche.map((q) => q[0]))), r1(mittel(S.flaeche.map((q) => q[1])))],
  angreiferJeZielMittel: Math.round(mittel(S.jeZiel) * 100) / 100, zieleMit3PlusNah: r1(mittel(S.jeZiel.map((x) => (x >= 3 ? 1 : 0))) * 100) + " %", nahTrefferAufHeilerJeSpiel: r1(mittel(S.aufHeiler)),
  rueckzugeJeSpiel: r1(mittel(S.rueckzug)), ausweichenJeSpiel: r1(mittel(S.ausweichen)), ausschaltungenJeSpiel: r1(mittel(S.ausschaltungen)),
};
console.log(JSON.stringify(aus, null, 1));
if (JSON_OUT) writeFileSync(JSON_OUT, JSON.stringify(aus, null, 1));
