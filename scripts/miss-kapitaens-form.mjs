// ===================================================================================
// KAPITAENS-FORM: WIE STARK VERSCHIEBT +F FORM DIE SIEGQUOTE? (07.12., docs/design/kapitaen-bau-07-12.md Abschnitt 5)
//
// Abnahme des Saison-Kapitaens (Konzept 07.12. Abschnitt 4): Spielplan + Nervenstaerke wirken als Form (zusammen hoechstens +3,0 je
// Spieler und Disziplin). Ziel: die Siegquote einer Disziplin verschiebt sich durch den Kapitaen um hoechstens 3 Prozentpunkte. Liegt eine
// Disziplin darueber, bekommt sie in `data/generated/kapitaens-form-faktoren.json` einen kleineren Faktor (Muster kapitaen-arena-faktoren.json).
//
// Gemessen am Node-Motor ueber die Kaderfamilie des Live-Abbilds (echte Paarungen, NICHT Spiegelkader):
//   KONTROLLE  Paarung wie sie ist.
//   HEIM       alle Spieler der Heimseite tragen +F Form; GAST: dasselbe auf der Gastseite (Seitentausch gegen Sitz-Verzerrung).
// Die Form kommt im Spiel ueber den Formkanal des Aufstellungseintrags (`place[n].form`, breitPunkteVon: Eignung plus anteilig die
// Attribute). Der Motor bietet fuer Messungen keinen Weg, `place` zu fuellen, und wird hier NICHT angefasst; die Messung legt die Form
// deshalb wie `scripts/miss-ausruestung-spiegel.mjs` als Eignungs- und Attributschritt an (+F auf die Eignung der Disziplin, +F auf jedes
// Attribut mit Matrixgewicht, so dass der gewichtete Hub genau F ist). Groessenordnung wie im Spiel, bit-genau nicht.
// Siegquote = W + 1/2 U ueber die Summe der Spielerwerte je Seite (Naeherung des Ergebnisses, wie im Ausruestungs-Werkzeug).
//
//   env -u NODE_OPTIONS node scripts/miss-kapitaens-form.mjs --node [spiele] [--form=3] [--varianten=3] [--spiegel] [--json=pfad] [disziplin ...]
// ===================================================================================
import { fileURLToPath } from "node:url";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { oeffneNodeSeite } from "./lib/node-arena-seite.mjs";
import { officialDisciplineWeightMatrix, officialDisciplineWeightOrder } from "../lib/player-generator/official-discipline-weights.ts";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
if (!args.includes("--node")) {
  console.error("Nur ueber den Node-Motor: --node angeben.");
  process.exit(2);
}
const wert = (name, vorgabe) => args.find((a) => a.startsWith(`--${name}=`))?.split("=")[1] ?? vorgabe;
const FORM = Number(wert("form", "3"));
const K = Math.max(1, Math.min(5, Number(wert("varianten", "3"))));
const SPIEGEL = args.includes("--spiegel");
// `--traeger=N`: nur die N eignungsbesten Spieler der Seite tragen die Form (Kapitaens-Karte: ihre Farbtraeger), Standard alle.
const TRAEGER = wert("traeger", "alle");
const JSON_PFAD = wert("json", null);
// `--faktoren`: je Disziplin F x Faktor aus data/generated/kapitaens-form-faktoren.json (Nachmessung nach der Halbierung).
const FAKTOREN = args.includes("--faktoren") ? JSON.parse(readFileSync(path.join(WURZEL, "data/generated/kapitaens-form-faktoren.json"), "utf8")) : null;
const formFuer = (d) => (FAKTOREN ? FORM * (FAKTOREN.jeDisziplin[d] ?? FAKTOREN.standard) : FORM);
const rest = args.filter((a) => !a.startsWith("--"));
const SPIELE = Number(rest[0] || 12);
const NUR = rest.slice(1);

/** +F Form als Eignungs- und Attributschritt (gewichteter Hub = F). Rein. */
function mitForm(spieler, disziplin, f) {
  if (!f) return spieler;
  const gew = officialDisciplineWeightMatrix[disziplin] ?? {};
  const summe = Object.values(gew).reduce((s, w) => s + w, 0) || 100;
  const a = { ...spieler.a };
  for (const attr of Object.keys(gew)) if ((gew[attr] ?? 0) > 0) a[attr] = Math.min(100, (a[attr] ?? 0) + (f * 100) / summe);
  const d = { ...spieler.d, [disziplin]: Math.round(((spieler.d?.[disziplin] ?? 0) + f) * 100) / 100 };
  return { ...spieler, a, d };
}
function mitFormSeite(kader, disziplin, f) {
  if (TRAEGER === "alle") return kader.map((p) => mitForm(p, disziplin, f));
  const beste = new Set([...kader].sort((x, y) => (y.d?.[disziplin] ?? 0) - (x.d?.[disziplin] ?? 0)).slice(0, Number(TRAEGER)).map((p) => p.n));
  return kader.map((p) => (beste.has(p.n) ? mitForm(p, disziplin, f) : p));
}
const umbenennen = (kader) => kader.map((p) => ({ ...p, n: `${p.n} II`, id: `${p.id}-II` }));

function punkt(spiel, seite) {
  const summe = [0, 0];
  for (const t of spiel.teilnehmer) summe[t.seite === 1 ? 1 : 0] += Number.isFinite(t.wert) ? t.wert : 0;
  const diff = summe[seite] - summe[1 - seite];
  return Math.abs(diff) < 1e-9 ? 0.5 : diff > 0 ? 1 : 0;
}
const quote = (varianten, label, seite) => {
  const sp = varianten.filter((v) => v.label.startsWith(label)).flatMap((v) => v.spiele);
  return { n: sp.length, q: sp.reduce((s, x) => s + punkt(x, seite), 0) / (sp.length || 1) };
};

const familie = JSON.parse(readFileSync(path.join(WURZEL, "data/generated/kaderfamilie-live-save.json"), "utf8")).varianten.slice(0, K);
const seite = await oeffneNodeSeite(path.join(WURZEL, "public/mockups"));
const alle = NUR.length ? NUR : officialDisciplineWeightOrder;
const zeilen = [];
const t0 = Date.now();
console.log(`Kapitaens-Form +${FORM} auf ${TRAEGER === "alle" ? "alle Spieler" : `die besten ${TRAEGER}`} · ${SPIELE} Spiele je Paarung, ${familie.length} Paarungen ${SPIEGEL ? "(Spiegelkader)" : "(echte Paarungen)"}`);
console.log("Disziplin        Chassis     Kontrolle(Heim)  Heim+F   Gast+F   Verschiebung  SE     Urteil (Ziel <= 3 pp)");
for (const d of alle) {
  const varianten = [];
  familie.forEach((q, qi) => {
    const heim = q.heim;
    const gast = SPIEGEL ? umbenennen(q.heim) : q.gast;
    varianten.push({ label: `k|${qi}`, heim, gast });
    varianten.push({ label: `h|${qi}`, heim: mitFormSeite(heim, d, formFuer(d)), gast });
    varianten.push({ label: `g|${qi}`, heim, gast: mitFormSeite(gast, d, formFuer(d)) });
  });
  const t = Date.now();
  const x = await seite.evaluate(([dd, fam, n]) => window.__arena.disziplinProbe(dd, { n, kaderFamilie: fam }), [d, varianten, SPIELE]);
  if (x.fehler) {
    console.log(`${d.padEnd(16)} — ${x.fehler}`);
    continue;
  }
  const k = quote(x.varianten, "k|", 0);
  const h = quote(x.varianten, "h|", 0);
  const gKontrolle = quote(x.varianten, "k|", 1);
  const g = quote(x.varianten, "g|", 1);
  // Verschiebung = Mittel der beiden Sitze (Heim gegen Kontrolle-Heim, Gast gegen Kontrolle-Gast).
  const versch = ((h.q - k.q) + (g.q - gKontrolle.q)) / 2;
  const se = Math.sqrt(0.25 / (h.n + g.n)) * Math.SQRT2;
  // Ziel <= 3 pp. Liegt der Messwert darueber, aber innerhalb von 2 SE an 3 pp, ist das Urteil unsicher (mehr Spiele messen).
  const urteil = Math.abs(versch) <= 0.03 ? "ok" : Math.abs(versch) - 2 * se <= 0.03 ? "ueber 3 pp, im Rauschen" : "UEBER 3 pp";
  console.log(
    `${d.padEnd(16)} ${(x.chassis || "").padEnd(11)} ${(k.q * 100).toFixed(1).padStart(6)} %        ${(h.q * 100).toFixed(1).padStart(5)} %  ${(g.q * 100).toFixed(1).padStart(5)} %  ${(versch * 100).toFixed(1).padStart(6)} pp     ${(se * 100).toFixed(1)}   ${urteil}   (${((Date.now() - t) / 1000).toFixed(0)} s)`,
  );
  zeilen.push({ disziplin: d, form: formFuer(d), chassis: x.chassis, kontrolleHeim: k.q, kontrolleGast: gKontrolle.q, heimMitForm: h.q, gastMitForm: g.q, verschiebungPp: Math.round(versch * 1000) / 10, sePp: Math.round(se * 1000) / 10, urteil });
}
seite.schliessen();
console.log(`\nLaufzeit ${((Date.now() - t0) / 1000).toFixed(0)} s.`);
if (JSON_PFAD) writeFileSync(path.resolve(WURZEL, JSON_PFAD), JSON.stringify({ form: FORM, traeger: TRAEGER, spiele: SPIELE, varianten: familie.length, spiegel: SPIEGEL, zeilen }, null, 2));
