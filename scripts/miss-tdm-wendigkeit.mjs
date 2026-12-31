// TDM Wendigkeit (31.12.): Balance je Rolle und je Dex/Speed-Gruppe, vorher (nur tdmAngriffstempo) gegen nachher, dazu rho.
//   node scripts/miss-tdm-wendigkeit.mjs <n je Paar> [je Seite] [Pp-Laeufe]   NUR=an|aus waehlt die Fassung, MATRIX=alt|speed-tdm
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const R = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const { oeffneNodeSeite } = await import(pathToFileURL(R + "/scripts/lib/node-arena-seite.mjs").href);
const fam = JSON.parse(readFileSync(R + "/data/generated/kaderfamilie-live-save.json", "utf8")).varianten;
const teams = new Map(); for (const v of fam) { teams.set(v.heimName, v.heim); teams.set(v.gastName, v.gast); }
const kader = [...teams.values()];
const paare = []; for (let a = 0; a < kader.length; a++) for (let b = a + 1; b < kader.length; b++) paare.push([a, b]);
const N = Number(process.argv[2] || 4), K = Number(process.argv[3] || 6), PPN = Number(process.argv[4] || 0);
const rollen = JSON.parse(readFileSync(R + "/data/generated/kampfrollen.json", "utf8"));
const eintrag = new Map();
for (const [name, e] of Object.entries(rollen.figuren ?? rollen)) eintrag.set(name, e);
const attr = new Map(); for (const t of kader) for (const p of t) attr.set(p.n, p.a ?? p.attr ?? {});
const seite = await oeffneNodeSeite(R + "/public/mockups");
await seite.evaluate((matrix) => { const a = window.__arena; a.matrixStand(matrix); a.kampfRegel("neu"); a.tdmFormat("respawn"); a.kampfLeicht("an"); a.tdmRollen("an"); a.tdmFaellt("an"); a.tdmSammeln("an"); a.tdmAnteile("an"); a.tdmAngriffstempo("an"); }, process.env.MATRIX || "alt");
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const mit = (a) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
const rang = (a) => { const o = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]); const r = []; for (let i = 0; i < o.length; ) { let j = i; while (j < o.length && o[j][0] === o[i][0]) j++; for (let k = i; k < j; k++) r[o[k][1]] = (i + j - 1) / 2; i = j; } return r; };
const corr = (a, b) => { const ma = mit(a), mb = mit(b); let s = 0, x = 0, y = 0; a.forEach((v, i) => { s += (v - ma) * (b[i] - mb); x += (v - ma) ** 2; y += (b[i] - mb) ** 2; }); return s / Math.sqrt(x * y); };
for (const fassung of ["aus", "an"].filter((f) => !process.env.NUR || process.env.NUR === f)) {
  const ev = await seite.evaluate(({ kader, paare, N, K, f }) => { const a = window.__arena; a.tdmWendigkeit(f);
    const st = window.setTimeout; window.setTimeout = () => 0;
    try { return a.tdmGefechtSonde(kader.map((t) => t.slice(0, K)), { gruppen: paare, n: N, jeSeite: K, protokoll: true }).events; } finally { window.setTimeout = st; } }, { kader, paare, N, K, f: fassung });
  const rho = [], kos = [], je = [];
  for (const e of ev) {
    rho.push(corr(rang(e.teilnehmer.map((t) => t.eig)), rang(e.teilnehmer.map((t) => t.wert))));
    kos.push(e.teams[0].punkte + e.teams[1].punkte);
    const z = e.teilnehmer.map((t) => ({ n: t.n, side: t.side, rE: 0, rW: 0, schlaege: 0, schaden: 0, gefallen: 0, ko: 0 }));
    const re = rang(e.teilnehmer.map((t) => t.eig)), rw = rang(e.teilnehmer.map((t) => t.wert));
    z.forEach((x, i) => { x.rang = rw[i] - re[i]; });
    for (const tk of e.protokoll) for (const x of tk.ereignisse) {
      if (x.typ === "treffer" || x.typ === "schwachstelle") { z[x.wer].schlaege++; z[x.wer].schaden += x.wucht; }
      if (x.typ === "ko") { z[x.ziel].gefallen++; if (x.wer != null) z[x.wer].ko++; }
    }
    je.push(...z);
  }
  if (!process.env.NUR_PP) console.log(fassung === "an" ? "NACHHER" : "VORHER", JSON.stringify({ spiele: ev.length, rhoMed: +med(rho).toFixed(3), rhoMittel: +mit(rho).toFixed(3), ausschaltungen: +mit(kos).toFixed(1) }));
  const zeile = (name, l) => l.length && console.log("  " + name.padEnd(16), JSON.stringify({ n: l.length, rangPlus: +mit(l.map((x) => x.rang)).toFixed(2), treffer: +mit(l.map((x) => x.schlaege)).toFixed(1), jeTreffer: +(mit(l.map((x) => x.schaden)) / mit(l.map((x) => x.schlaege))).toFixed(2), schaden: +mit(l.map((x) => x.schaden)).toFixed(1), ko: +mit(l.map((x) => x.ko)).toFixed(2), gefallen: +mit(l.map((x) => x.gefallen)).toFixed(2) }));
  for (const r of ["nahkampf", "assassine", "fernkampf", "magie", "heiler"]) zeile(r, je.filter((x) => eintrag.get(x.n)?.rolle === r));
  for (const [titel, key] of [["Dex", "dexterity"], ["Speed", "speed"]]) {
    const werte = [...attr.values()].map((a) => a[key] ?? 0).sort((a, b) => a - b), q1 = werte[Math.floor(werte.length / 3)], q2 = werte[Math.floor((2 * werte.length) / 3)];
    zeile(titel + " niedrig", je.filter((x) => (attr.get(x.n)?.[key] ?? 0) < q1));
    zeile(titel + " mittel", je.filter((x) => (attr.get(x.n)?.[key] ?? 0) >= q1 && (attr.get(x.n)?.[key] ?? 0) < q2));
    zeile(titel + " hoch", je.filter((x) => (attr.get(x.n)?.[key] ?? 0) >= q2));
  }
  if (!PPN) continue;
  const pp = [];
  await seite.evaluate((f) => window.__arena.tdmWendigkeit(f), fassung);
  for (const versatz of process.env.STAMM ? [Number(process.env.STAMM) * 10000000] : [0, 10000000]) pp.push(await seite.evaluate(({ n, K, versatz }) => window.__arena.tdmGefechtEinfluss(n, undefined, versatz, undefined, K, true).abweichungPp, { n: PPN, K, versatz }));
  console.log("  Pp", pp);
}
