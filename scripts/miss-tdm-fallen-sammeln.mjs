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
for (const [name, f, s] of [["vorher", "aus", "aus"], ["nur fallen", "an", "aus"], ["nur sammeln", "aus", "an"], ["beide", "an", "an"]].filter((x) => !process.env.NUR || process.env.NUR === x[0])) {
  const ev = await seite.evaluate(({ kader, paare, N, K, f, s }) => { const a = window.__arena; a.tdmFaellt(f); a.tdmSammeln(s);
    const st = window.setTimeout; window.setTimeout = () => 0;
    try { return a.tdmGefechtSonde(kader.map((t) => t.slice(0, K)), { gruppen: paare, n: N, jeSeite: K, protokoll: true }).events; } finally { window.setTimeout = st; } }, { kader, paare, N, K, f, s });
  const rho = [], kos = [], erst = [], dauer = [], stark = [], margen = [], verh = [], gesch = [], sam = [], leer = [], sturm = []; let schutzTreffer = 0, torTreffer = 0, treffer = 0, sek = [];
  for (const e of ev) {
    rho.push(corr(rang(e.teilnehmer.map((t) => t.eig)), rang(e.teilnehmer.map((t) => t.wert))));
    const p = e.teams.map((t) => t.punkte); kos.push(p[0] + p[1]); margen.push(Math.abs(p[0] - p[1])); verh.push(Math.max(...p) >= 2 * Math.max(1, Math.min(...p)) && Math.abs(p[0] - p[1]) >= 8 ? 1 : 0);
    sek.push(e.dauer * 2.5);
    const eig = e.teilnehmer.map((t) => t.eig); const q = [...eig].sort((a, b) => a - b)[Math.floor(eig.length * 0.66)];
    const erstHit = {}; const sams = {}; let first = null, ruhe = 0, maxRuhe = 0; const tor = {};
    e.protokoll.forEach((tk, ti) => {
      let hits = 0;
      for (const x of tk.ereignisse) {
        if (x.typ === "rueckkehr") { delete erstHit[x.wer]; tor[x.wer] = [x.x, x.y]; }
        if (x.typ === "sammeln") sams[x.wer] = ti;
        if (x.typ === "sturm") sturm.push(x.n);
        if (x.typ === "treffer" || x.typ === "schwachstelle") {
          hits++; treffer++; if (erstHit[x.ziel] == null) erstHit[x.ziel] = { t: ti, stark: eig[x.wer] >= q };
          if (tk.k[x.ziel].schutz) schutzTreffer++;
          if (tor[x.ziel] && Math.hypot(tk.k[x.ziel].x - tor[x.ziel][0], tk.k[x.ziel].y - tor[x.ziel][1]) < 90) torTreffer++;
        }
        if (x.typ === "ko") { if (first == null) first = (ti + 1) * 2.5; const h = erstHit[x.ziel]; if (h && h.stark && eig[x.ziel] >= q) stark.push((ti - h.t + 1) * 2.5); delete erstHit[x.ziel]; }
      }
      for (const i of Object.keys(sams)) if (!tk.k[i].sm) { sam.push((ti - sams[i]) * 2.5); delete sams[i]; }
      if (hits === 0 && ti > 3) { ruhe++; maxRuhe = Math.max(maxRuhe, ruhe); } else ruhe = 0;
    });
    erst.push(first ?? 240); leer.push(maxRuhe * 2.5);
  }
  console.log(name.padEnd(12), JSON.stringify({ spiele: ev.length, rhoMed: +med(rho).toFixed(3), kos: +mit(kos).toFixed(1), erstFall: +mit(erst).toFixed(1), starkStark: +mit(stark).toFixed(1), dauerSek: +mit(sek).toFixed(0), marge: +mit(margen).toFixed(1), einseitigPct: +(100 * mit(verh)).toFixed(1), schutzTreffer: +(schutzTreffer / ev.length).toFixed(1), torTrefferPct: +(100 * torTreffer / treffer).toFixed(1), sammelSek: +mit(sam).toFixed(1), sammelMax: Math.max(0, ...sam), stuerme: +(sturm.length / ev.length).toFixed(1), laengstePause: Math.max(...leer) }));
  if (!PPN) continue;
  const staemme = process.env.STAMM ? [Number(process.env.STAMM) * 10000000] : [0, 10000000];
  const attribute = process.env.ATTR ? process.env.ATTR.split(",") : null;
  const pp = [];
  for (const versatz of staemme) {
    const e = await seite.evaluate(({ n, K, versatz, attribute }) => { const a = window.__arena; const r = a.einflussVon("tdm", n, undefined, versatz, undefined, K, attribute ? { attribute } : undefined); return { reihen: r.reihen, pp: r.abweichungPp, matrix: a.matrix("tdm") }; }, { n: PPN, K, versatz, attribute });
    if (process.env.AUS) { mkdirSync(process.env.AUS, { recursive: true }); writeFileSync(resolve(process.env.AUS, `${name.replace(" ", "-")}-v${versatz}-${attribute ? attribute.join("+") : "alle"}.json`), JSON.stringify({ fassung: name, versatz, n: PPN, jeSeite: K, matrix: e.matrix, gewinn: Object.fromEntries(e.reihen.map((x) => [x.attribut, x.gewinn])) })); }
    pp.push(attribute ? null : e.pp);
  }
  // Mit ATTR waere die Gesamtzahl falsch (Anteile nur ueber die gehobenen Attribute), deshalb dann keine Ausgabe.
  if (!attribute) console.log("   Pp", pp);
}
