// KAPITAEN IN DER ARENA: WELCHER FAKTOR GIBT x1,5? (28.11., docs/design/kapitaen-arena-28-11.md)
//
// Legacy-Regel: der Captain zaehlt 1,5-fach (Beitrag + 50 %). In der Arena kommt der Captain als Zuschlag `faktor x Eignung` in den Formkanal
// (lib/foundation/battle-arena/arena-aufstellung-adapter.ts, `kapitaenZuschlag`). Dieses Skript misst am Node-Motor, wie stark der Beitrag des
// Captains (erster Spieler von SQUAD) mit dem Zuschlag waechst: je Spiel derselbe Seed mit und ohne Zuschlag (disziplinProbe({kapitaenFaktor})),
// ueber die Kader-Familie. Ausgabe je Disziplin und Faktor: Beitrag mit / Beitrag ohne (Ziel 1,5), Anteil am Teamergebnis, rho je Spiel.
//
//   node scripts/miss-kapitaen-arena.mjs [spiele] [faktor,faktor,...] [disziplin ...]
import path from "node:path";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { ladeKaderFamilieAusDatei, baueSynthetischeKaderFamilie } from "./lib/rangtreue-messung.mjs";
import { oeffneNodeSeite } from "./lib/node-arena-seite.mjs";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const SPIELE = Number(args[0] || 12);
// Zweites Argument: Liste "0,0.15,0.3" oder "tabelle" = je Disziplin der Produktionsfaktor aus data/generated/kapitaen-arena-faktoren.json (plus 0 als Vergleich).
// "gleich" = dieselbe Probe mit den Faktoren des Stempels formkartenStaerke "neu" (kapitaen-arena-faktoren-gleich.json), so wie neue Spiele buchen.
const DATEI = { tabelle: "kapitaen-arena-faktoren.json", gleich: "kapitaen-arena-faktoren-gleich.json" }[args[1]];
const TABELLE = DATEI ? JSON.parse(readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "../data/generated", DATEI), "utf8")) : null;
const FAKTOREN_ROH = TABELLE ? [] : (args[1] || "0,0.1,0.2,0.3,0.5").split(",").map(Number);
const DISZ = args.slice(2).length ? args.slice(2) : ["basketball", "football", "spurt", "time-trial", "speed-schach", "tdm"];

const rang = (xs) => {
  const idx = xs.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]);
  const r = new Array(xs.length);
  for (let i = 0; i < idx.length; ) {
    let j = i;
    while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j += 1;
    for (let k = i; k <= j; k += 1) r[idx[k][1]] = (i + j) / 2 + 1;
    i = j + 1;
  }
  return r;
};
const pearson = (a, b) => {
  const n = a.length, ma = a.reduce((s, x) => s + x, 0) / n, mb = b.reduce((s, x) => s + x, 0) / n;
  let sab = 0, saa = 0, sbb = 0;
  for (let i = 0; i < n; i += 1) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) ** 2; sbb += (b[i] - mb) ** 2; }
  return saa > 0 && sbb > 0 ? sab / Math.sqrt(saa * sbb) : NaN;
};
const spearman = (a, b) => pearson(rang(a), rang(b));
const mittel = (xs) => { const v = xs.filter(Number.isFinite); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : NaN; };

const seite = await oeffneNodeSeite(path.join(WURZEL, "public/mockups"));
try {
  const geladen = ladeKaderFamilieAusDatei(path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"));
  const familie = geladen ? geladen.familie : (await baueSynthetischeKaderFamilie(seite)).familie;
  console.log(`Kader: ${geladen ? geladen.quelle : "synthetisch"}, ${familie.length} Paarungen, ${SPIELE} Spiele je Paarung`);
  console.log("disziplin       faktor  beitrag/ohne  anteil_ohne  anteil_mit   rho_ohne  rho_mit   captain_nimmt_teil");
  for (const d of DISZ) {
    const FAKTOREN = TABELLE ? [0, TABELLE.jeDisziplin[d] ?? TABELLE.standard] : FAKTOREN_ROH;
    const lauf = {};
    for (const f of FAKTOREN) {
      const x = await seite.evaluate(([d, n, fam, f]) => window.__arena.disziplinProbe(d, { n, kaderFamilie: fam, kapitaenFaktor: f }), [d, SPIELE, familie, f]);
      if (x.fehler) { lauf[f] = { fehler: x.fehler }; continue; }
      const spiele = (x.varianten ? x.varianten.flatMap((v) => v.spiele) : x.spiele);
      lauf[f] = spiele;
    }
    const basis = lauf[0];
    if (!Array.isArray(basis)) { console.log(`${d.padEnd(15)} Fehler: ${basis?.fehler}`); continue; }
    for (const f of FAKTOREN) {
      const sp = lauf[f];
      if (!Array.isArray(sp)) { console.log(`${d.padEnd(15)} ${f}  Fehler ${sp?.fehler}`); continue; }
      let beitragMit = 0, beitragOhne = 0, anteilMit = [], anteilOhne = [], rhoMit = [], rhoOhne = [], dabei = 0, gesamt = 0;
      sp.forEach((spiel, i) => {
        const o = basis[i];
        const cap = spiel.kapitaen;
        const tn = spiel.teilnehmer.find((t) => t.n === cap);
        const to = o.teilnehmer.find((t) => t.n === cap);
        gesamt += 1;
        if (!tn || !to) return;
        dabei += 1;
        beitragMit += tn.wert; beitragOhne += to.wert;
        const team = (sp2, side) => sp2.teilnehmer.filter((t) => t.seite === side).reduce((s, t) => s + t.wert, 0);
        const tm = team(spiel, tn.seite), tmo = team(o, to.seite);
        if (tm > 0) anteilMit.push(tn.wert / tm);
        if (tmo > 0) anteilOhne.push(to.wert / tmo);
        rhoMit.push(spearman(spiel.teilnehmer.map((t) => t.eig), spiel.teilnehmer.map((t) => t.wert)));
        rhoOhne.push(spearman(o.teilnehmer.map((t) => t.eig), o.teilnehmer.map((t) => t.wert)));
      });
      const verh = beitragOhne !== 0 ? beitragMit / beitragOhne : NaN;
      console.log(`${d.padEnd(15)} ${String(f).padEnd(6)} ${verh.toFixed(3).padStart(12)}  ${mittel(anteilOhne).toFixed(3).padStart(11)}  ${mittel(anteilMit).toFixed(3).padStart(10)}   ${mittel(rhoOhne).toFixed(3).padStart(7)}  ${mittel(rhoMit).toFixed(3).padStart(7)}   ${dabei}/${gesamt}`);
    }
  }
} finally {
  seite.schliessen();
}
