// TDM Fallen und Sammeln (30.12.): kleine Sonde fuer rho, Ausschaltungen und Pp mit den Stempeln tdmFaellt/tdmSammeln.
//   node scripts/miss-tdm-fallen-sammeln.mjs <n je Paar> <je Seite> [Pp-Laeufe]
//   NUR=vorher|beide  waehlt die Fassung, STAMM=0|1 rechnet nur einen der zwei Pp-Saatstaemme (zum Verteilen auf Prozesse).
//   MATRIX=alt|speed-tdm|tdm-power (Vorgabe speed-tdm), ANTEILE=an schaltet den Stempel tdmAnteile zu.
//   ATTR=speed,power  hebt in der Pp-Messung nur diese Attribute (exakt dieselben Saaten), AUS=<ordner> legt die rohen Gewinne je
//   Attribut als JSON ab. Auswerten: node scripts/miss-tdm-einfluss-zusammen.mjs <ordner>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const R = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const { oeffneNodeSeite } = await import(pathToFileURL(R + "/scripts/lib/node-arena-seite.mjs").href);
const fam = JSON.parse(readFileSync(R + "/data/generated/kaderfamilie-live-save.json", "utf8")).varianten;
const ohne = (o) => { if (Array.isArray(o)) o.forEach(ohne); else if (o && typeof o === "object") { if (o.d && o.a) delete o.d.tdm; else Object.values(o).forEach(ohne); } };
ohne(fam);
const teams = new Map(); for (const v of fam) { teams.set(v.heimName, v.heim); teams.set(v.gastName, v.gast); }
const kader = [...teams.values()];
const paare = []; for (let a = 0; a < kader.length; a++) for (let b = a + 1; b < kader.length; b++) paare.push([a, b]);
const N = Number(process.argv[2] || 4), K = Number(process.argv[3] || 6), PPN = Number(process.argv[4] || 0);
const seite = await oeffneNodeSeite(R + "/public/mockups");
await seite.evaluate(({ matrix, anteile }) => { const a = window.__arena; a.matrixStand(matrix); if (anteile) a.tdmAnteile(anteile); a.kampfRegel("neu"); a.tdmFormat("respawn"); a.kampfLeicht("an"); a.tdmRollen("an"); }, { matrix: process.env.MATRIX || "speed-tdm", anteile: process.env.ANTEILE || null });
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : NaN; };
const mit = (a) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
const rang = (a) => { const o = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]); const r = []; for (let i = 0; i < o.length; ) { let j = i; while (j < o.length && o[j][0] === o[i][0]) j++; for (let k = i; k < j; k++) r[o[k][1]] = (i + j - 1) / 2; i = j; } return r; };
const corr = (a, b) => { const ma = mit(a), mb = mit(b); let s = 0, x = 0, y = 0; a.forEach((v, i) => { s += (v - ma) * (b[i] - mb); x += (v - ma) ** 2; y += (b[i] - mb) ** 2; }); return s / Math.sqrt(x * y); };
for (const [F, G] of (process.env.F || "1:1,1.3:1.3,1.5:1.5").split(",").map((x) => x.split(":").map(Number))) {
  const ev = await seite.evaluate(({ kader, paare, N, K, F, G }) => { const a = window.__arena; a.tdmFaellt("an"); a.tdmSammeln("an"); a.tdmProbe(F, G);
    const st = window.setTimeout; window.setTimeout = () => 0;
    try { return a.tdmGefechtSonde(kader.map((t) => t.slice(0, K)), { gruppen: paare, n: N, jeSeite: K, protokoll: true }).events; } finally { window.setTimeout = st; } }, { kader, paare, N, K, F, G });
  const W = 2.5; const anteile = [];
  const rho = [], kos = [], erst = [], lebt = [], sieger = [], fenster = []; let schlaege = 0, aktSek = 0, treffer = 0, sek = 0, stehSek = 0, dmg = 0, hn = 0;
  for (const e of ev) {
    rho.push(corr(rang(e.teilnehmer.map((t) => t.eig)), rang(e.teilnehmer.map((t) => t.wert))));
    const p = e.teams.map((t) => t.punkte); kos.push(p[0] + p[1]); sieger.push(Math.sign(p[0] - p[1]));
    let first = null; const zeiten = []; const erstHit = {};
    e.protokoll.forEach((tk, ti) => {
      stehSek += tk.k.filter((k) => !k.raus).length * W; sek += W;
      for (const x of tk.ereignisse) {
        if (["treffer", "schwachstelle", "daneben", "heilen"].includes(x.typ)) { schlaege++; zeiten.push((ti + 0.4 + 0.5 * (((x.wer ?? 0) * 0.6180339887) % 1)) * W); }
        if (x.typ === "treffer" || x.typ === "schwachstelle") { treffer++; anteile.push(x.wucht / Math.max(1, e.protokoll[0].k[x.ziel].stand || 1)); if (erstHit[x.ziel] == null) erstHit[x.ziel] = ti; }
        if (x.typ === "ko") { if (first == null) first = (ti + 1) * W; if (erstHit[x.ziel] != null) lebt.push((ti - erstHit[x.ziel] + 1) * W); delete erstHit[x.ziel]; }
        if (x.typ === "rueckkehr") delete erstHit[x.wer];
      }
    });
    zeiten.sort((a, b) => a - b); let j = 0;
    for (let i = 0; i < zeiten.length; i++) { while (zeiten[i] - zeiten[j] > 0.5) j++; fenster.push(i - j + 1); }
    erst.push(first ?? 240);
  }
  const q = (a, p) => [...a].sort((x, y) => x - y)[Math.floor((a.length - 1) * p)];
  anteile.sort((a, b) => a - b); console.log("anteil q50/75/90", q(anteile, 0.5).toFixed(3), q(anteile, 0.75).toFixed(3), q(anteile, 0.9).toFixed(3));
  console.log("F=" + F + " G=" + G, JSON.stringify({ spiele: ev.length, jeFigurAlleSek: +(stehSek / schlaege).toFixed(2), aktionenJeSek: +(schlaege / sek).toFixed(2), trefferJeSek: +(treffer / sek).toFixed(2),
    zugleich05sMed: q(fenster, 0.5), zugleich05s90: q(fenster, 0.9), ausschaltungen: +mit(kos).toFixed(1), erstFallSek: +mit(erst).toFixed(1), vomErstenTrefferBisKoSek: +mit(lebt).toFixed(1), rhoMed: +med(rho).toFixed(3), rhoMit: +mit(rho).toFixed(3) }));
  (globalThis.S ||= []).push(sieger); (globalThis.KS ||= []).push(kos);
}
if (globalThis.S.length > 1) console.log("gleicher Sieger", globalThis.S[0].filter((v, i) => v === globalThis.S[1][i]).length, "von", globalThis.S[0].length);
process.exit(0);
