// RUNDFAHRT: WIE VERSCHIEDEN ENDEN DIE DREI ETAPPEN? (19.12., Stempel zeitfahrenEtappenProfil, docs/design/zeitfahren-etappen-profil-19-12.md)
//
// Kleiner Rangvergleich ohne Browser (Node-Motor): je Kader-Paarung und Saat eine ganze Rundfahrt, die Zeiten der drei Etappen je Laeufer
// (12 Laeufer), daraus
//   - rho (Spearman) je Etappenpaar 1-2, 1-3, 2-3: je niedriger, desto verschiedener enden die Etappen,
//   - Top-3-Ueberlappung je Etappenpaar (Zeit: kleiner = besser), wie viele der drei Besten gleich sind,
//   - rho Eignung zu Gesamtzeit und zu jeder Etappe (Eignung = Disziplinwert `d["time-trial"]`, ohne Form und Ausruestung): die Besten sollen meist vorn bleiben,
//   - Anteil, in dem der Eignungsbeste unter den Top 3 der Gesamtwertung landet.
// Je Satz zweimal: Profil aus (Rezept gleich) und Profil an. Keine Wertung, keine Buchung, kein Messlauf ueber Saisons.
//
//   node scripts/miss-rundfahrt-etappen-rho.mjs [saaten=3] [--satz=klassiker|bergtour|dreckstour] [--staerke=1] [--nur-an]
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { oeffneNodeSeite } from "./lib/node-arena-seite.mjs";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const SAATEN = Number(args.find((a) => /^\d+$/.test(a)) || 3);
const STAERKE = Number((args.find((a) => a.startsWith("--staerke=")) || "").slice(10)) || null;
const NUR = (args.find((a) => a.startsWith("--satz=")) || "").slice(7) || null;
const SAETZE = {
  // Reihenfolge der Etappen wie im Spiel moeglich: Zeitfahren an Stelle 1, 2 oder 3 (hier fest, die Art ist fuer den Vergleich nebensaechlich)
  klassiker: [["zeitfahren", "flach"], ["feld", "kopfstein"], ["feld", "flach"]],
  bergtour: [["zeitfahren", "flach"], ["feld", "kopfstein"], ["feld", "bergig"]],
  dreckstour: [["zeitfahren", "klassisch"], ["feld", "dirt"], ["feld", "bergig"]],
};
const GEBIETE = ["frostpass", "wuestenpfad", "moorwald"];

const familie = JSON.parse(readFileSync(path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten;
const seite = await oeffneNodeSeite(path.join(WURZEL, "public", "mockups"));

const rang = (v) => { const idx = v.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]); const r = new Array(v.length); let i = 0; while (i < idx.length) { let j = i; while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j += 1; const m = (i + j) / 2 + 1; for (let k = i; k <= j; k += 1) r[idx[k][1]] = m; i = j + 1; } return r; };
const pearson = (a, b) => { const n = a.length, ma = a.reduce((s, x) => s + x, 0) / n, mb = b.reduce((s, x) => s + x, 0) / n; let sab = 0, saa = 0, sbb = 0; for (let i = 0; i < n; i += 1) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) ** 2; sbb += (b[i] - mb) ** 2; } return saa && sbb ? sab / Math.sqrt(saa * sbb) : 0; };
const rho = (a, b) => pearson(rang(a), rang(b));
const top3 = (zeiten) => new Set(zeiten.map((z, i) => [z, i]).sort((a, b) => a[0] - b[0]).slice(0, 3).map((x) => x[1]));
const ueberlapp = (a, b) => { const A = top3(a), B = top3(b); let n = 0; for (const x of A) if (B.has(x)) n += 1; return n; };
const median = (v) => { const s = [...v].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const mittel = (v) => v.reduce((a, b) => a + b, 0) / (v.length || 1);

async function lauf(satzName, kader, saat, profil) {
  const satz = SAETZE[satzName].map(([art, typ], i) => ({ art, typ, gebiet: GEBIETE[i], modus: "team" }));
  return seite.evaluate((a) => {
    const A = window.__arena;
    A.kaderSetzen({ heim: a.heim, gast: a.gast });
    A.bahnKontakt("neu"); A.streckenAbschnitte(true);
    A.zeitfahrenRundfahrt(a.satz); A.zeitfahrenEtappenProfil(a.profil); A.zeitfahrenEtappenProfilStaerke(a.staerke);
    try {
      const r = A.bahnLauf("time-trial", a.saat);
      const rf = r.rundfahrt;
      return { vorher: rf && rf.vorher, etappenZeiten: rf && rf.etappenZeiten, laeufer: r.laeufer.map((l) => ({ n: l.n, seite: l.seite, zeit: l.zeit, raus: l.raus })) };
    } finally { A.zeitfahrenRundfahrt(null); A.zeitfahrenEtappenProfil(null); A.zeitfahrenEtappenProfilStaerke(null); }
  }, { heim: kader.heim, gast: kader.gast, satz, saat, profil, staerke: STAERKE });
}

const erg = {};
for (const satzName of Object.keys(SAETZE)) {
  if (NUR && NUR !== satzName) continue;
  for (const profil of (args.includes("--nur-an") ? [true] : [false, true])) {
    const z = { r12: [], r13: [], r23: [], t12: [], t13: [], t23: [], eigE: [[], [], []], eigG: [], spitzeTop3: [], nl: 0 };
    for (const fam of familie) {
      const sortiert = (arr) => arr.slice().sort((a, b) => (b.d?.["time-trial"] ?? 0) - (a.d?.["time-trial"] ?? 0)).slice(0, 6);
      const kader = { heim: sortiert(fam.heim), gast: sortiert(fam.gast) };
      const eign = new Map([...kader.heim.map((p) => ["0|" + p.n, p.d["time-trial"]]), ...kader.gast.map((p) => ["1|" + p.n, p.d["time-trial"]])]);
      for (let s = 1; s <= SAATEN; s += 1) {
        const saat = 1000 + s * 77;
        const r = await lauf(satzName, kader, saat, profil);
        const schl = r.laeufer.filter((l) => !l.raus && l.zeit != null).map((l) => l.seite + "|" + l.n);
        if (!r.etappenZeiten || r.etappenZeiten.length < 2 || schl.length < 8) { z.nl += 1; continue; }
        const e1 = schl.map((k) => r.etappenZeiten[0][k]);
        const e2 = schl.map((k) => r.etappenZeiten[1][k]);
        const gesamt = schl.map((k) => r.laeufer.find((l) => l.seite + "|" + l.n === k).zeit);
        const e3 = schl.map((k, i) => gesamt[i] - (r.vorher[k] ?? 0));
        if ([e1, e2, e3].some((v) => v.some((x) => x == null || Number.isNaN(x)))) { z.nl += 1; continue; }
        const eg = schl.map((k) => -eign.get(k));
        z.r12.push(rho(e1, e2)); z.r13.push(rho(e1, e3)); z.r23.push(rho(e2, e3));
        z.t12.push(ueberlapp(e1, e2)); z.t13.push(ueberlapp(e1, e3)); z.t23.push(ueberlapp(e2, e3));
        z.eigE[0].push(rho(eg, e1)); z.eigE[1].push(rho(eg, e2)); z.eigE[2].push(rho(eg, e3)); z.eigG.push(rho(eg, gesamt));
        const best = eg.indexOf(Math.min(...eg)); z.spitzeTop3.push(top3(gesamt).has(best) ? 1 : 0);
      }
    }
    erg[satzName + (profil ? " | Profil AN " : " | Profil aus")] = z;
  }
}
const f = (v) => (v.length ? median(v).toFixed(2) : "-");
console.log("Satz | Profil | n | rho 1-2 | rho 1-3 | rho 2-3 | Top3 gleich 1-2 / 1-3 / 2-3 (Mittel) | rho Eignung-E1/E2/E3 | rho Eignung-Gesamt | Eignungsbester in Gesamt-Top-3");
for (const [k, z] of Object.entries(erg)) {
  console.log(`${k} | ${z.r12.length} (${z.nl} ohne Wertung) | ${f(z.r12)} | ${f(z.r13)} | ${f(z.r23)} | ${mittel(z.t12).toFixed(1)} / ${mittel(z.t13).toFixed(1)} / ${mittel(z.t23).toFixed(1)} | ${z.eigE.map(f).join(" / ")} | ${f(z.eigG)} | ${(100 * mittel(z.spitzeTop3)).toFixed(0)} %`);
}
seite.schliessen();
