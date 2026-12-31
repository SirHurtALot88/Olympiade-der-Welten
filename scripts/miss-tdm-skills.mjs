// TDM-Skills (31.12.): Nutzen gegen Preis je Skill (in Schlaegen, gewichtet: Summe Wirkung / Summe ausgelassener Schlaege) und kleine Balance-Probe (rho), ohne und mit Skills.
//   node scripts/miss-tdm-skills.mjs <n je Paar> [je Seite]
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const R = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const { oeffneNodeSeite } = await import(pathToFileURL(R + "/scripts/lib/node-arena-seite.mjs").href);
const fam = JSON.parse(readFileSync(R + "/data/generated/kaderfamilie-live-save.json", "utf8")).varianten;
const teams = new Map(); for (const v of fam) { teams.set(v.heimName, v.heim); teams.set(v.gastName, v.gast); }
// ALLE=1: jede der ersten Figuren bekommt reihum einen der sechs Skills (sonst fehlen im Messkader Eis, Schild und Verlangsamen).
const SECHS = ["feuerwand", "ranken", "eisblock", "verlangsamen", "schild", "heilen"];
const kader = [...teams.values()].map((t, ti) => (process.env.ALLE ? t.map((p, i) => ({ ...p, tdmSkill: SECHS[(ti + i) % 6] })) : t));
const paare = []; for (let a = 0; a < kader.length; a++) for (let b = a + 1; b < kader.length; b++) paare.push([a, b]);
const N = Number(process.argv[2] || 1), K = Number(process.argv[3] || 6);
const seite = await oeffneNodeSeite(R + "/public/mockups");
await seite.evaluate(() => { const a = window.__arena; a.kampfRegel("neu"); a.tdmFormat("respawn"); a.kampfLeicht("an"); a.tdmRollen("an"); a.tdmFaellt("an"); a.tdmSammeln("an"); a.tdmAnteile("an"); a.tdmAngriffstempo("an"); a.tdmWendigkeit("an"); });
const mit = (a) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
const rang = (a) => { const o = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]); const r = []; for (let i = 0; i < o.length; ) { let j = i; while (j < o.length && o[j][0] === o[i][0]) j++; for (let k = i; k < j; k++) r[o[k][1]] = (i + j - 1) / 2; i = j; } return r; };
const corr = (a, b) => { const ma = mit(a), mb = mit(b); let s = 0, x = 0, y = 0; a.forEach((v, i) => { s += (v - ma) * (b[i] - mb); x += (v - ma) ** 2; y += (b[i] - mb) ** 2; }); return s / Math.sqrt(x * y); };
for (const fassung of ["aus", "an"]) {
  const aus = await seite.evaluate(({ kader, paare, N, K, f }) => {
    const a = window.__arena; a.tdmSkills(f);
    const st = window.setTimeout; window.setTimeout = () => 0;
    const events = [], log = [];
    try {
      for (const p of paare) { events.push(...a.tdmGefechtSonde(kader.map((t) => t.slice(0, K)), { gruppen: [p], n: N, jeSeite: K, protokoll: true }).events); log.push(...a.tdmSkillLog()); }
    } finally { window.setTimeout = st; }
    return { events, log };
  }, { kader, paare, N, K, f: fassung });
  const rho = aus.events.map((e) => corr(rang(e.teilnehmer.map((t) => t.eig)), rang(e.teilnehmer.map((t) => t.wert))));
  const zahl = {}; let feuer = 0;
  for (const e of aus.events) for (const tk of e.protokoll) for (const x of tk.ereignisse) if (x.typ === "skill") zahl[x.art] = (zahl[x.art] || 0) + 1;
  console.log(fassung === "an" ? "MIT SKILLS" : "OHNE", JSON.stringify({ spiele: aus.events.length, rhoMittel: +mit(rho).toFixed(3), skills: zahl }));
  for (const s of [...new Set(aus.log.map((l) => l.skill))]) {
    const l = aus.log.filter((x) => x.skill === s);
    console.log("  " + s.padEnd(14), JSON.stringify({ anwendungen: l.length, preis: +mit(l.map((x) => x.preis)).toFixed(2), nutzen: +(mit(l.map((x) => x.nutzen * x.einheit)) / mit(l.map((x) => x.einheit))).toFixed(2) }));
  }
}
