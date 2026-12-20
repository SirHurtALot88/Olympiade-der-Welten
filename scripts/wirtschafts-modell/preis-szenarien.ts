/**
 * Preis-Szenarien ohne Brackets (19.12., Chris): Ablöse nahe Marktwert, Ausland und Pool auf gleicher Basis.
 *   npx tsx scripts/wirtschafts-modell/preis-szenarien.ts "Name" '{"bracketStaerke":0}' 1,2,3 [saisons] [faktoren]
 * Eine Zeile je Aufruf; Ausgabe: Wechsel, Gebote, Ablöse ÷ MW (zwischen Teams, Ausland), Vermögen, Notkredit.
 */
import { fuehreLaufAus, kennzahlen, ladeRohdaten, STANDARD, type ModellParameter } from "./kern";

const roh = ladeRohdaten(process.cwd());
const Z7 = { hebelTopf: 1.12, rueckfederung: 0.5, rueckModus: "sofort", auslandChance: 0.25, spreizung: 1.4 } as const;
const ENT = { entwicklung: "frei", spreizung: 1.15, potenzialBindung: 1, schnittZiel: 0, mwModus: "rang", nettoProRating: 7 } as const;
const NEU = { vertragsende: "frei", ki: "neu", preis: "neu", handgeld: true } as const;
const N12 = { ablNorm: "norm", bracketStaerke: 0.5, listeBasis: 1, vertragHalb: 0.8, marktRunden: 8 } as const;
const BASE: Partial<ModellParameter> = { ...NEU, ...ENT, ...Z7, spreizung: 1.15, kaeufer: "8c", marktRunden: 5 };
const name = process.argv[2]!;
const over = JSON.parse(process.argv[3] ?? "{}");
const seeds = (process.argv[4] ?? "1,2,3").split(",").map(Number);
const saisons = Number(process.argv[5] ?? 8);
const faktoren = process.argv[6] ? process.argv[6].split(",").map(Number) : [1.0];
const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const rows = seeds.map((seed) => {
  const w = fuehreLaufAus({ ...STANDARD, ...BASE, ...N12, ...over, seed, saisons, faktoren } as ModellParameter, roh);
  const k = kennzahlen(w);
  const tr = w.transfers.filter((t) => t.saison >= 2);
  const zw = tr.filter((t) => t.art === "kauf" && t.gegenpartei && t.gegenpartei !== "Pool" && t.gegenpartei !== "ablösefrei");
  const au = tr.filter((t) => t.art === "verkauf-ausland");
  const pool = tr.filter((t) => (t.art === "kauf" && t.gegenpartei === "Pool") || t.art === "ablösefrei-kauf");
  const hg = tr.reduce((a, t) => a + (t.handgeld ?? 0), 0);
  const n = Math.max(1, saisons - 1);
  const ks = k.slice(1);
  return {
    wechsel: mean(ks.map((x) => x.handel.wechsel)), zw: zw.length / n, au: au.length / n, pool: pool.length / n,
    gebote: mean(ks.map((x) => x.handel.gebote)), mitGebot: mean(ks.map((x) => x.handel.spielerMitGebot)),
    zwMw: mean(zw.map((t) => t.faktor)), auMw: mean(au.map((t) => t.faktor)), poolMw: mean(pool.map((t) => t.faktor)),
    hg: hg / n, notk: mean(ks.map((x) => x.teamsMitNotkredit)),
    kasse: k[k.length - 1]!.kasseSumme, kasse0: k[1]!.kasseSumme, kmw: k[k.length - 1]!.kaderMwSumme, kmw0: k[1]!.kaderMwSumme, poolSt: w.spieler.filter((s) => s.team < 0 && !s.ausland && s.mw >= 40).length, v0: k[1]!.ligaVermoegen, vN: k[k.length - 1]!.ligaVermoegen, kader: mean(ks.map((x) => x.kaderMittel)),
  };
});
const m = (f: (r: (typeof rows)[number]) => number, d = 0) => mean(rows.map(f)).toFixed(d);
console.log(`${name.padEnd(30)} | Wechsel ${m((r) => r.wechsel)} | zwT ${m((r) => r.zw)} | Ausl ${m((r) => r.au)} | Pool ${m((r) => r.pool)} | Gebote ${m((r) => r.gebote)} (Sp.m.G. ${m((r) => r.mitGebot)}) | Abl/MW zwT ${m((r) => r.zwMw, 2)} Ausl ${m((r) => r.auMw, 2)} Pool ${m((r) => r.poolMw, 2)} | Notk ${m((r) => r.notk, 1)} | Kader ${m((r) => r.kader, 1)} | Kasse ${m((r) => r.kasse0)}→${m((r) => r.kasse)} | KaderMW ${m((r) => r.kmw0)}→${m((r) => r.kmw)} | Pool-Sterne ${m((r) => r.poolSt)} | Verm S2→S${saisons} ${m((r) => r.v0)}→${m((r) => r.vN)} (${(((mean(rows.map((r) => r.vN)) / mean(rows.map((r) => r.v0))) ** (1 / Math.max(1, saisons - 2)) - 1) * 100).toFixed(1)} %/Saison)`);
