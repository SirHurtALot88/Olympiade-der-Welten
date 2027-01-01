// MESSUNG CLIMBING-FORMAT "MAUERSTURM" (30.12., docs/regeln/abnahme-arena.md "Mauersturm"). Node-Motor, kein Chromium.
// Je Teamgroesse (2..6 je Seite): rho in EINEM Spiel (Median ueber die Kader-Familie, Gast sym sortiert, gegen die reine Eignung,
// Schranke 0,75), Heim/Gast-Siege, Pp-Abweichung zur Matrix (zwei Saatstaemme), Spieldauer (Sim-s) und je Aktion die Anzahl je Spiel.
//
//   node scripts/miss-mauersturm.mjs [--spiele=24] [--pp=8] [--groessen=2,3,4,5,6] [--familie=5] [--pp-familie=1] [--param='{"kopf":0}']
//
// Voller Lauf: --spiele=48 --pp=24 --pp-familie=5. `--pp=0` laesst die Pp-Messung aus.
// `--staemme=0,10000000` waehlt die Saatstaemme der Pp-Messung.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { oeffneNodeSeite } from "./lib/node-arena-seite.mjs";
import { auswerten, familieGastSortiert, gastSortiert, ladeKaderFamilieAusDatei, median } from "./lib/rangtreue-messung.mjs";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const arg = (name, vorgabe) => {
  const a = process.argv.slice(2).find((x) => x.startsWith(`--${name}=`));
  return a ? a.slice(name.length + 3) : vorgabe;
};
const SPIELE = Number(arg("spiele", 24));
const PP = Number(arg("pp", 8));
const GROESSEN = arg("groessen", "2,3,4,5,6").split(",").map(Number);
const FAMILIE_N = Number(arg("familie", 5));
const PP_FAMILIE = Number(arg("pp-familie", 1));
const PARAM = arg("param", null);
const WERTUNG = arg("wertung", "neu");   // CLIMBING-WERTUNG: --wertung=alt fuer den Vergleich
const SAATSTAEMME = arg("staemme", "0,10000000").split(",").map(Number);

const start = Date.now();
const geladen = ladeKaderFamilieAusDatei(path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"));
if (!geladen) throw new Error("Kader-Familie fehlt (data/generated/kaderfamilie-live-save.json)");
const familie = familieGastSortiert(geladen.familie, "climbing").slice(0, FAMILIE_N);
const beste = (liste, k) => gastSortiert(liste, "climbing").slice(0, k);

const seite = await oeffneNodeSeite(path.join(WURZEL, "public/mockups"), {
  bahnFlags: { climbingFormat: "mauersturm", climbingWertung: WERTUNG },
  kader: { heim: familie[0].heim, gast: familie[0].gast, aufstellung: {} },
});
try {
  if (PARAM) await seite.evaluate((p) => window.__arena.mauersturmParameter(p), JSON.parse(PARAM));
  console.log(`Mauersturm — ${SPIELE} Spiele je Kader, ${familie.length} Kader (${geladen.quelle}); Pp n=${PP} ueber ${PP_FAMILIE} Kader`);
  console.log("k   rho je Spiel (Median)  Spannweite  rho Saison  Heim:Gast:Remis  Meter H/G     Dauer s (Median/Max)   Pp (Stamm A / B)");
  for (const k of GROESSEN) {
    const x = await seite.evaluate(
      ([n, fam, js]) => window.__arena.disziplinProbe("climbing", { n, jeSeite: js, kaderFamilie: fam }),
      [SPIELE, familie, k],
    );
    const werte = x.varianten.map((v) => auswerten(v.spiele));
    const rhos = werte.map((w) => w.spiel);

    // Siege, Meter und Dauer aus dem gebuchten Weg (spieleBahn).
    let heim = 0, gast = 0, remis = 0, mh = 0, mg = 0;
    const dauern = [];
    const aktionen = {};
    let oben = 0, starter = 0;
    const wurfarten = [];
    for (const v of familie) {
      const erg = await seite.evaluate(
        ([kader, n]) => {
          window.__arena.kaderSetzen(kader);
          const out = [];
          for (let i = 0; i < n; i++) {
            const r = window.__arena.spieleBahn("climbing", 1337 + i * 7919);
            const m = window.__arena.mauersturmMessung();
            const z = {};
            for (const e of m.protokoll) {
              const art = e.art === "wurf" || e.art === "treffer" ? `${e.art}:${e.waffe}` : e.art;
              z[art] = (z[art] || 0) + 1;
            }
            const arten = new Set(m.protokoll.filter((e) => e.art === "wurf").map((e) => e.waffe)).size;
            out.push({ arten, s: r.seiten, t: m.zeit, z, oben: m.laeufer.filter((l) => l.oben != null).length, starter: m.laeufer.length });
          }
          return out;
        },
        [{ heim: beste(v.heim, k), gast: beste(v.gast, k) }, SPIELE],
      );
      for (const r of erg) {
        if (r.s[0] > r.s[1]) heim++; else if (r.s[1] > r.s[0]) gast++; else remis++;
        mh += r.s[0]; mg += r.s[1]; dauern.push(r.t);
        oben += r.oben; starter += r.starter;
        wurfarten.push(r.arten);
        for (const a in r.z) aktionen[a] = (aktionen[a] || 0) + r.z[a];
      }
    }
    const spiele = heim + gast + remis;

    const pp = [];
    if (PP > 0) {
      for (const versatz of SAATSTAEMME) {
        const summe = {};
        let matrix = null;
        for (const v of familie.slice(0, PP_FAMILIE)) {
          const e = await seite.evaluate(
            ([kader, n, sv]) => {
              window.__arena.kaderSetzen(kader);
              return window.__arena.einflussVon("climbing", n, 15, sv);
            },
            [{ heim: beste(v.heim, k), gast: beste(v.gast, k) }, PP, versatz],
          );
          for (const r of e.reihen) summe[r.attribut] = (summe[r.attribut] || 0) + r.gewinn;
        }
        matrix = { stamina: 26, determination: 16, speed: 12, dexterity: 12, health: 10, power: 8, awareness: 8, will: 8 };
        const ges = Object.values(summe).reduce((s, g) => s + Math.max(0, g), 0) || 1;
        const anteil = Object.fromEntries(Object.entries(summe).map(([a, g]) => [a, (Math.max(0, g) / ges) * 100]));
        const abw = Object.keys(anteil).reduce((s, a) => s + Math.abs(anteil[a] - (matrix[a] || 0)), 0);
        pp.push({ abw, anteil });
      }
    }
    dauern.sort((a, b) => a - b);
    console.log(
      `${k}   ${median(rhos).toFixed(3).padStart(10)}${median(rhos) < 0.75 ? " (!)" : "    "}       ${(Math.max(...rhos) - Math.min(...rhos)).toFixed(3)}       ` +
        `${median(werte.map((w) => w.saison)).toFixed(3)}      ${heim}:${gast}:${remis} (${((100 * heim) / spiele).toFixed(0)}%)   ` +
        `${(mh / spiele).toFixed(1)}/${(mg / spiele).toFixed(1)}     ${median(dauern).toFixed(1)}/${dauern[dauern.length - 1].toFixed(1)}       ` +
        (pp.length ? pp.map((p) => p.abw.toFixed(1)).join(" / ") : "-"),
    );
    console.log(
      `      oben angekommen ${((100 * oben) / starter).toFixed(0)}%; Wurfarten je Spiel ${(wurfarten.reduce((s, x) => s + x, 0) / spiele).toFixed(2)} (min ${Math.min(...wurfarten)}); je Spiel: ` +
        Object.keys(aktionen).filter((a) => a !== "durchgang" && a !== "ende").sort().map((a) => `${a} ${(aktionen[a] / spiele).toFixed(2)}`).join(", "),
    );
    if (pp.length) {
      const a = Object.keys(pp[0].anteil).map((n) => `${n} ${(pp.reduce((s, p) => s + p.anteil[n], 0) / pp.length).toFixed(1)}`);
      console.log("      Anteile: " + a.join(", "));
    }
  }
} finally {
  seite.schliessen();
}
console.log(`Laufzeit ${((Date.now() - start) / 1000).toFixed(1)} s`);
