// BASKETBALL-DEFENSE-SONDE (Basketball-Bau 28.11., docs/design/basketball-bau-28-11.md): die Kennzahlen des Konzepts
// docs/design/basketball-konzept-28-11.md (Abschnitte 1, 3 und 4) ueber den Node-Motor, Kader-Familie live-save.
//
//   OLY_FORM_MODUS=echt node scripts/miss-basketball-defense.mjs [spiele] [--je-seite=4] [--basketball-regel=puste|defense|<json>]
//   ... --paritaet[=rang]     Rollen-Paritaet: derselbe Spieler (Eignungsrang `rang` der Heimseite, Standard 0) nacheinander in
//                              jeder Rolle (window.__arena.disziplinProbe(..., {rolleErzwingen})); Mittel seines Werts je Rolle.
//
// Ausgabe: Wurfprofil und Quoten (Dreieranteil, 3P% offen/gestoert, Mitteldistanz, FG%), Ballverluste je Angriff und ihre
// Arten, Steals/Blocks, Defense-Anteil am Team-Wert, Slot-Tabelle (Stops/Steals/Blocks/3PA je Rolle), Puste (Anteil unter 30 %,
// Korrelation Puste-Tief zu Ballverlusten), Konter, gezeigt = gebucht (xStop aus den Ereignissen = gebuchte Summe).
// Kein Repo-Zustand wird veraendert; rein lesend.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { oeffneNodeSeite } from "./lib/node-arena-seite.mjs";
import { ladeKaderFamilieAusDatei } from "./lib/rangtreue-messung.mjs";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const wert = (n) => { const a = args.find((x) => x.startsWith(`--${n}=`)); return a ? a.slice(n.length + 3) : null; };
const N = Number(args.find((a) => !a.startsWith("--")) || 24);
const JE_SEITE = Number(wert("je-seite") || 0) || null;
const REGEL = wert("basketball-regel");
const PARITAET = args.some((a) => a === "--paritaet" || a.startsWith("--paritaet="));
const PARITAET_RANG = Number(wert("paritaet") || 0);

const familie = ladeKaderFamilieAusDatei(process.env.OLY_KADER_FAMILIE || path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"));
if (!familie) throw new Error("Kader-Familie fehlt");
const seite = await oeffneNodeSeite(path.join(WURZEL, "public/mockups"));
try {
  if (process.env.OLY_FORM_MODUS) await seite.evaluate((m) => window.__arena.formModusMessung(m), process.env.OLY_FORM_MODUS);
  if (REGEL) await seite.evaluate((w) => window.__arena.basketballRegel(w), REGEL.startsWith("{") ? JSON.parse(REGEL) : REGEL);
  const konst = await seite.evaluate(() => window.__arena.basketballRegelKonstante());
  const gew = { ...konst, ...(REGEL && REGEL.startsWith("{") ? JSON.parse(REGEL) : {}) };
  const probe = (extra) => seite.evaluate(([n, fam, js, ex]) => window.__arena.disziplinProbe("basketball",
    { n, kaderFamilie: fam, basketballDiag: true, ...(js ? { jeSeite: js } : {}), ...(ex || {}) }), [N, familie.familie, JE_SEITE, extra || null]);

  if (PARITAET) {
    const rollen = ["floorgeneral", "rimpressure", "perimeter", "helpdefense", "clutchshot", "fastbreak"];
    const zeilen = [];
    for (const slot of rollen) {
      const x = await probe({ rolleErzwingen: { seite: 0, rang: PARITAET_RANG, slot } });
      let summe = 0, n = 0, def = 0, pkt = 0, p3 = 0, stops = 0;
      for (const v of x.varianten) for (const sp of v.spiele) for (const t of sp.teilnehmer) {
        if (!t.bb || !t.bb.erzwungen) continue;
        summe += t.wert; n++; def += t.bb.xstop; pkt += t.bb.pkt; p3 += t.bb.p3V; stops += t.bb.stops;
      }
      zeilen.push({ slot, wert: summe / n, n, pkt: pkt / n, p3V: p3 / n, stops: stops / n, xstop: def / n });
    }
    const mittel = zeilen.reduce((a, z) => a + z.wert, 0) / zeilen.length;
    console.log(`Rollen-Paritaet (Eignungsrang ${PARITAET_RANG} der Heimseite, ${N} Spiele x ${familie.familie.length} Kader je Rolle${JE_SEITE ? `, ${JE_SEITE} je Seite` : ""}, Regel ${REGEL || "Motor-Vorgabe"})`);
    console.log("Rolle          Wert   Abw.%   Pkt   3PA  Stops  xStop");
    for (const z of zeilen) console.log(`${z.slot.padEnd(13)} ${z.wert.toFixed(2).padStart(5)} ${(((z.wert / mittel) - 1) * 100).toFixed(1).padStart(6)} ${z.pkt.toFixed(1).padStart(5)} ${z.p3V.toFixed(1).padStart(5)} ${z.stops.toFixed(2).padStart(6)} ${z.xstop.toFixed(2).padStart(6)}`);
    console.log(`Spanne ${((Math.max(...zeilen.map((z) => z.wert)) / Math.min(...zeilen.map((z) => z.wert)) - 1) * 100).toFixed(1)} % (Ziel: jede Rolle +-10 % um das Mittel)`);
  } else {
    const x = await probe();
    const T = { spiele: 0, fga: 0, fgm: 0, p3V: 0, p3T: 0, fta: 0, oreb: 0, dreb: 0, to: 0, stl: 0, blk: 0, gest: 0, stops: 0, fb: 0,
      konterMuede: 0, nachTo: 0, pkt: 0, toArt: {}, wertSumme: 0, defWert: 0, xstopE: 0, xstopG: 0, muede: 0, spielerN: 0,
      dfgV: 0, dfgT: 0, offFoul: 0, tierV: {}, tierT: {}, p3OffenV: 0, p3OffenT: 0, p3GestV: 0, p3GestT: 0 };
    const slots = {};
    const paare = []; // [pusteMin, to]
    const eigDef = []; // [eig, defWert]
    for (const v of x.varianten) for (const sp of v.spiele) {
      T.spiele++;
      for (const s of [0, 1]) {
        const t = sp.bbTeam[s];
        T.fb += t.fb; T.konterMuede += t.konterMuede; T.nachTo += t.nachTo;
        for (const [k, w] of Object.entries(t.tierV)) T.tierV[k] = (T.tierV[k] || 0) + w;
        for (const [k, w] of Object.entries(t.tierT)) T.tierT[k] = (T.tierT[k] || 0) + w;
        T.p3OffenV += t.p3OffenV; T.p3OffenT += t.p3OffenT; T.p3GestV += t.p3GestV; T.p3GestT += t.p3GestT;
        for (const [k, w] of Object.entries(t.toArt)) T.toArt[k] = (T.toArt[k] || 0) + w;
      }
      T.pkt += sp.bbPunkte[0] + sp.bbPunkte[1];
      for (const t of sp.teilnehmer) {
        const b = t.bb; if (!b) continue;
        T.fga += b.fga; T.fgm += b.fgm; T.p3V += b.p3V; T.p3T += b.p3T; T.fta += b.fta; T.oreb += b.oreb; T.dreb += b.dreb;
        T.to += b.to; T.stl += b.stl; T.blk += b.blk; T.gest += b.gest; T.stops += b.stops; T.dfgV += b.dfgV; T.dfgT += b.dfgT;
        T.offFoul += b.offFoulGez; T.xstopE += b.xstopE; T.xstopG += b.xstop; T.spielerN++;
        if (b.pusteMin != null && b.pusteMin < 0.30) T.muede++;
        T.wertSumme += Math.max(0, t.wert);
        const an = sp.bbRegel === "defense";
        const defW = (b.stl + b.blk) * 1.5 + (an ? b.xstop * gew.xStop + b.offFoulGez * gew.offFoulWert + b.abgef * gew.abgefaelscht : 0);
        T.defWert += defW;
        eigDef.push([t.eig, defW]);
        if (b.pusteMin != null) paare.push([b.pusteMin, b.to]);
        const sl = t.slotId || "?";
        const z = slots[sl] || (slots[sl] = { n: 0, eig: 0, pkt: 0, fga: 0, p3V: 0, reb: 0, stl: 0, blk: 0, to: 0, stops: 0, gest: 0, xstop: 0, wert: 0, of: 0, abgef: 0 });
        z.n++; z.eig += t.eig; z.pkt += b.pkt; z.fga += b.fga; z.p3V += b.p3V; z.reb += b.reb; z.stl += b.stl; z.blk += b.blk; z.to += b.to;
        z.stops += b.stops; z.gest += b.gest; z.xstop += b.xstop; z.wert += t.wert; z.of += b.offFoulGez; z.abgef += b.abgef;
      }
    }
    const je = (k) => (k / (T.spiele * 2)).toFixed(1);
    const angriffe = T.fga - T.oreb + T.to + 0.44 * T.fta;
    const korr = (xs) => { const n = xs.length, mx = xs.reduce((a, p) => a + p[0], 0) / n, my = xs.reduce((a, p) => a + p[1], 0) / n;
      let sxy = 0, sxx = 0, syy = 0; for (const [a, b] of xs) { sxy += (a - mx) * (b - my); sxx += (a - mx) ** 2; syy += (b - my) ** 2; }
      return sxy / Math.sqrt(sxx * syy); };
    console.log(`Basketball-Defense-Sonde -- ${T.spiele} Spiele (${N} x ${familie.familie.length} Kader${JE_SEITE ? `, ${JE_SEITE} je Seite` : ""}), Regel ${x.varianten[0].spiele[0].bbRegel}`);
    console.log(`Je Team und Spiel: Pkt ${je(T.pkt)}, FGA ${je(T.fga)}, FG% ${(T.fgm / T.fga * 100).toFixed(1)}, 3PA-Anteil ${(T.p3V / T.fga * 100).toFixed(1)} %, 3P% ${(T.p3T / T.p3V * 100).toFixed(1)}`);
    console.log(`  Angriffe ${je(angriffe)}, Ballverluste ${je(T.to)} = ${(T.to / angriffe * 100).toFixed(1)} % der Angriffe, Steals ${je(T.stl)} (${(T.stl / angriffe * 100).toFixed(1)} %), Blocks ${je(T.blk)} (${(T.blk / T.fga * 100).toFixed(1)} % der Wuerfe)`);
    const toSumme = Object.values(T.toArt).reduce((a, b) => a + b, 0);
    console.log(`  Ballverlust-Arten: ${Object.entries(T.toArt).sort((a, b) => b[1] - a[1]).map(([k, w]) => `${k} ${(w / toSumme * 100).toFixed(0)} %`).join(", ")}`);
    console.log(`  OREB-Anteil ${(T.oreb / (T.oreb + T.dreb) * 100).toFixed(1)} %, gestoerte Wuerfe ${je(T.gest)} (${(T.gest / T.fga * 100).toFixed(0)} %), Stops ${je(T.stops)}, Gegner-FG% am Mann ${(T.dfgT / T.dfgV * 100).toFixed(1)}`);
    const tierSumme = Object.values(T.tierV).reduce((a, b) => a + b, 0);
    console.log(`  Wurfarten: ${["dunk", "nah", "mit", "fern"].map((k) => `${k} ${((T.tierV[k] || 0) / tierSumme * 100).toFixed(0)} % / ${((T.tierT[k] || 0) / (T.tierV[k] || 1) * 100).toFixed(1)} %`).join(", ")} (Anteil / Quote)`);
    console.log(`  Dreier offen ${(T.p3OffenT / (T.p3OffenV || 1) * 100).toFixed(1)} % (${T.p3OffenV}), gestoert ${(T.p3GestT / (T.p3GestV || 1) * 100).toFixed(1)} % (${T.p3GestV})`);
    console.log(`  Fastbreak-Punkte ${je(T.fb)}, Konterpunkte gegen Muede ${je(T.konterMuede)}, Punkte nach Ballverlust ${je(T.nachTo)}, Offensivfouls gezogen ${je(T.offFoul)}`);
    console.log(`  Defense-Anteil am Wert ${(T.defWert / T.wertSumme * 100).toFixed(1)} % (Steal/Block 1,5, xStop-Gewicht, Offensivfoul), Korrelation Eignung zu Defense-Wert ${korr(eigDef).toFixed(2)}`);
    console.log(`  Puste: ${(T.muede / T.spielerN * 100).toFixed(1)} % der Spieler mindestens einmal unter 30 %, Korrelation Puste-Tief zu Ballverlusten ${(-korr(paare)).toFixed(2)} (positiv = muede verliert mehr)`);
    console.log(`  Gezeigt = gebucht: xStop aus den Ereignissen ${T.xstopE.toFixed(2)} gegen gebucht ${T.xstopG.toFixed(2)}`);
    console.log("\nSlot           n    Eig   Pkt   FGA   3PA   Reb   Stl   Blk    TO  Stops   Gest  xStop  OfF  Abgef   Wert");
    for (const [sl, z] of Object.entries(slots)) {
      const f = (k, d = 2) => (z[k] / z.n).toFixed(d).padStart(5);
      console.log(`${sl.padEnd(13)} ${String(z.n).padStart(4)} ${f("eig", 1)} ${f("pkt", 1)} ${f("fga", 1)} ${f("p3V", 1)} ${f("reb", 1)} ${f("stl")} ${f("blk")} ${f("to")} ${f("stops").padStart(6)} ${f("gest").padStart(6)} ${f("xstop").padStart(6)} ${f("of")} ${f("abgef", 1).padStart(6)} ${f("wert", 1).padStart(6)}`);
    }
  }
} finally {
  seite.schliessen();
}
