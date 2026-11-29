// HOCKEY-ROLLEN-SONDE (Hockey-Rollen-Bau 28.11., docs/design/hockey-rollen-bau-28-11.md): die Abnahme des Konzepts
// docs/design/rollen-wirkung-hockey-28-11.md Abschnitt 5 ueber den Node-Motor, Kader-Familie live-save.
//
//   OLY_FORM_MODUS=echt node scripts/miss-hockey-rollen.mjs [spiele] [--groessen=2,3,4,6] [--hockey-rollen=alt|<json>]
//   ... --paritaet[=rang] [--je-seite=6]   Rollen-Paritaet: derselbe Feldspieler (Eignungsrang `rang` unter den Feldspielern
//                                           der Heimseite, Standard 0) nacheinander in jeder Feldrolle; Mittel seines Werts.
//   ... --kennzahlen [--je-seite=6]        Rollen-Tabelle: Wert, Offensiv-/Abwehrteil, Tore, Schuesse, xGV, Zeit im eigenen
//                                           Drittel je Rolle, Abwehr-Anteil am Feldspieler-Wert, Star unter den ersten zwei.
//
// Ohne --paritaet/--kennzahlen: rho je Spiel und Saison (Median ueber die Kader-Familie) je Feldgroesse, dieselbe Rechnung wie
// scripts/miss-alle-disziplinen.mjs (disziplinMessen). Kein Repo-Zustand wird veraendert; rein lesend.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { oeffneNodeSeite } from "./lib/node-arena-seite.mjs";
import { ladeKaderFamilieAusDatei, disziplinMessen } from "./lib/rangtreue-messung.mjs";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const wert = (n) => { const a = args.find((x) => x.startsWith(`--${n}=`)); return a ? a.slice(n.length + 3) : null; };
const N = Number(args.find((a) => !a.startsWith("--")) || 24);
const GROESSEN = (wert("groessen") || "2,3,4,6").split(",").map(Number).filter(Boolean);
const JE_SEITE = Number(wert("je-seite") || 6);
const REGEL = wert("hockey-rollen");
const PARITAET = args.some((a) => a === "--paritaet" || a.startsWith("--paritaet="));
const PARITAET_RANG = Number(wert("paritaet") || 0);
const KENNZAHLEN = args.includes("--kennzahlen");
const SAAT0 = wert("saat") != null ? Number(wert("saat")) : null;

const familie = ladeKaderFamilieAusDatei(process.env.OLY_KADER_FAMILIE || path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"));
if (!familie) throw new Error("Kader-Familie fehlt");
const seite = await oeffneNodeSeite(path.join(WURZEL, "public/mockups"));
const regelText = REGEL || "Motor-Vorgabe";
try {
  if (process.env.OLY_FORM_MODUS) await seite.evaluate((m) => window.__arena.formModusMessung(m), process.env.OLY_FORM_MODUS);
  if (REGEL) await seite.evaluate((w) => window.__arena.hockeyRollen(w), REGEL.startsWith("{") ? JSON.parse(REGEL) : REGEL);
  const probe = (js, extra) => seite.evaluate(([n, fam, j, ex, s0]) => window.__arena.disziplinProbe("hockey",
    { n, kaderFamilie: fam, jeSeite: j, hockeyRollenDiag: true, ...(s0 != null ? { saat0: s0 } : {}), ...(ex || {}) }),
    [N, familie.familie, js, extra || null, SAAT0]);

  if (PARITAET) {
    const rollen = ["slotfinisher", "powerforward", "playmaker", "transition", "defensivewall"];
    const zeilen = [];
    for (const slot of rollen) {
      const x = await probe(JE_SEITE, { rolleErzwingen: { seite: 0, rang: PARITAET_RANG, slot } });
      const z = { slot, n: 0, wert: 0, off: 0, def: 0, tore: 0, schuesse: 0, xgv: 0, drittel: 0, eig: 0, rolle: {} };
      for (const v of x.varianten) for (const sp of v.spiele) for (const t of sp.teilnehmer) {
        if (!t.hk || !t.hk.erzwungen) continue;
        z.n++; z.wert += t.wert; z.off += t.hk.off; z.def += t.hk.def; z.tore += t.hk.tore; z.schuesse += t.hk.schuesse;
        z.xgv += t.hk.xgv; z.drittel += t.hk.x; z.eig += t.eig; z.rolle[t.hk.rolle] = (z.rolle[t.hk.rolle] || 0) + 1;
      }
      zeilen.push(z);
    }
    const je = (z, k) => z[k] / Math.max(1, z.n);
    const mittel = zeilen.reduce((a, z) => a + je(z, "wert"), 0) / zeilen.length;
    console.log(`Rollen-Paritaet Hockey (Feldspieler-Eignungsrang ${PARITAET_RANG} der Heimseite, ${N} Spiele x ${familie.familie.length} Kader je Rolle, ${JE_SEITE} je Seite, Regel ${regelText})`);
    console.log("Rolle          n   Wert   Abw.%    Off    Def   Tore  Schuesse   xGV  Drittel  gespielt als");
    for (const z of zeilen) {
      console.log(`${z.slot.padEnd(14)}${String(z.n).padStart(3)} ${je(z, "wert").toFixed(2).padStart(6)} ${(((je(z, "wert") / mittel) - 1) * 100).toFixed(1).padStart(6)} `
        + `${je(z, "off").toFixed(2).padStart(6)} ${je(z, "def").toFixed(2).padStart(6)} ${je(z, "tore").toFixed(2).padStart(6)} ${je(z, "schuesse").toFixed(1).padStart(8)} `
        + `${je(z, "xgv").toFixed(2).padStart(6)} ${je(z, "drittel").toFixed(2).padStart(7)}  ${Object.entries(z.rolle).map(([k, w]) => `${k} ${w}`).join(", ")}`);
    }
    const w = zeilen.map((z) => je(z, "wert"));
    console.log(`Spanne ${((Math.max(...w) / Math.min(...w) - 1) * 100).toFixed(1)} %, groesste Abweichung vom Mittel ${(Math.max(...w.map((x) => Math.abs(x / mittel - 1))) * 100).toFixed(1)} % (Ziel: jede Rolle +-10 %)`);
  } else if (KENNZAHLEN) {
    const x = await probe(JE_SEITE);
    const rollen = {};
    let defSumme = 0, wertSumme = 0, starTop2 = 0, starN = 0;
    const starJeRolle = {};
    for (const v of x.varianten) for (const sp of v.spiele) {
      for (const s of [0, 1]) {
        const feld = sp.teilnehmer.filter((t) => t.seite === s && !t.torwart);
        if (feld.length < 2) continue;
        const star = [...feld].sort((a, b) => b.eig - a.eig)[0];
        const nachWert = [...feld].sort((a, b) => b.wert - a.wert);
        const top2 = nachWert.indexOf(star) < 2;
        starN++; if (top2) starTop2++;
        const r = star.hk ? star.hk.rolle : "?";
        const sj = starJeRolle[r] || (starJeRolle[r] = { n: 0, top2: 0 }); sj.n++; if (top2) sj.top2++;
      }
      for (const t of sp.teilnehmer) {
        if (!t.hk) continue;
        const r = t.hk.rolle || "?";
        const z = rollen[r] || (rollen[r] = { n: 0, wert: 0, off: 0, def: 0, tore: 0, schuesse: 0, vorlagen: 0, xgv: 0, xa: 0, blocks: 0, steals: 0, checks: 0, gest: 0, linie: 0, drittel: 0, eig: 0 });
        z.n++; z.wert += t.wert; z.eig += t.eig;
        for (const k of ["off", "def", "tore", "schuesse", "vorlagen", "xgv", "xa", "blocks", "steals", "checks", "gest", "linie"]) z[k] += t.hk[k] || 0;
        z.drittel += t.hk.x || 0;
        if (!t.torwart) { defSumme += t.hk.def; wertSumme += Math.max(0, t.hk.off) + Math.max(0, t.hk.def); }
      }
    }
    console.log(`Hockey-Rollen-Kennzahlen (${N} Spiele x ${familie.familie.length} Kader, ${JE_SEITE} je Seite, Regel ${regelText})`);
    console.log("Rolle        n    Eig   Wert    Off    Def   Tore  Schuesse  Vorl    xGV     xA  Blocks Steals Checks  Gest Linie Drittel");
    for (const [r, z] of Object.entries(rollen)) {
      const f = (k, d = 2, b = 6) => (z[k] / z.n).toFixed(d).padStart(b);
      console.log(`${r.padEnd(10)}${String(z.n).padStart(5)} ${f("eig", 1)} ${f("wert")} ${f("off")} ${f("def")} ${f("tore")} ${f("schuesse", 1, 9)} ${f("vorlagen")} ${f("xgv")} ${f("xa")} ${f("blocks", 2, 7)} ${f("steals", 2, 6)} ${f("checks", 2, 6)} ${f("gest", 1, 5)} ${f("linie", 1, 5)} ${f("drittel", 2, 7)}`);
    }
    console.log(`Abwehr-Anteil am Feldspieler-Wert ${(defSumme / Math.max(1e-9, wertSumme) * 100).toFixed(1)} %`);
    console.log(`Star (eignungsbester Feldspieler) unter den ersten zwei seines Teams: ${(starTop2 / Math.max(1, starN) * 100).toFixed(1)} % (${starN} Team-Spiele); je Rolle: `
      + Object.entries(starJeRolle).map(([r, z]) => `${r} ${(z.top2 / z.n * 100).toFixed(0)} % (n=${z.n})`).join(", "));
  } else {
    console.log(`Hockey-Rollen: rho je Feldgroesse (${N} Spiele x ${familie.familie.length} Kader, Regel ${regelText}, Formmodus ${process.env.OLY_FORM_MODUS || "Standard"})`);
    console.log("je Seite  rho je Spiel  Spannweite  rho Saison  nur Feld je Spiel  nur Feld Saison");
    for (const g of GROESSEN) {
      const r = await disziplinMessen(seite, "hockey", { n: N, kaderFamilie: familie.familie, jeSeite: g });
      if (r.fehler) { console.log(`${g}  FEHLER ${r.fehler}`); continue; }
      console.log(`${String(g).padStart(8)}  ${r.spielMed.toFixed(3).padStart(12)}  ${r.spielSpan.toFixed(3).padStart(10)}  ${r.saisonMed.toFixed(3).padStart(10)}  `
        + `${r.spielMedFeld != null ? r.spielMedFeld.toFixed(3).padStart(17) : "                -"}  ${r.saisonMedFeld != null ? r.saisonMedFeld.toFixed(3).padStart(15) : "              -"}`);
    }
  }
} finally {
  seite.schliessen();
}
