/**
 * AUSWERTUNG SPONSOREN MIT STERNEN (07.12., docs/design/sponsoren-sterne-bau-07-12.md). Liest die Rohdaten von `scripts/miss-teamfinanzen-saison.ts`
 * (`--out`) und rechnet, was `auswerte-sponsor-topf.ts` (Liga-Wert, Schere, Topf) nicht zeigt:
 *
 *   npx tsx scripts/auswerte-sponsor-sterne.ts <label>=<datei.json> [...]
 *
 *   - Ruf-Stufen und Sterne der unterschriebenen Vertraege (Stufe sicher / eigen / oben, Vertragsart, Laufzeit)
 *   - Summe der Erwartungen (Wagnis x G) + Treue + Ziel-Reserve + Farb-Toepfe gegen den Topf (muss gleich sein)
 *   - gebuchte Sponsor-Summe gegen den Topf (Abweichung = Uebertrag in die naechste Saison, Deckel 4 %)
 *   - Endrang gegen Erwartungsrang (Rueckfall zur Mitte: Annahme der Rangverteilung 0,7 ab Saison 2, 0,45 in Saison 1)
 *   - Vertragsarten HEUTE ("topf": G + 3 / 2,5 C je Platz x Hebel 0,5 / 1 / 1,5) gegen NEU aus den echten Endraengen derselben Teams
 *   - Ziel-Erfuellung je Ziel-Typ (Abnahme: Trefferquote 35 bis 65 %)
 */
import fs from "node:fs";

import { sterneAuszahlung, sterneKonditionen } from "@/lib/sponsors/sponsor-sterne-modell";
import type { SponsorTopfEingefroren } from "@/lib/sponsors/sponsor-topf-typen";

type Snap = { teamId: string; liga: string | null; budget?: number; rank: number | null };
type Phase = {
  snap?: Record<string, Snap>;
  sponsorTopf?: SponsorTopfEingefroren | null;
  sponsorRuf?: Record<string, { wert: number; stufe: number }> | null;
  sponsorVertraege?: Record<string, { art: string | null; laufzeit: number | null; sterne: number | null; stufe: string | null; zielTyp: string | null; von: string | null } | null>;
  sponsorZiele?: Record<string, { typ: string; erfuellung: number; bonus: number; max: number } | null>;
  sponsorCashJeTeam?: Record<string, number>;
};

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const mean = (xs: number[]) => (xs.length ? sum(xs) / xs.length : 0);
const f1 = (x: number) => (Math.round(x * 10) / 10).toFixed(1);
const zaehle = <T,>(xs: T[], f: (x: T) => string) => xs.reduce<Record<string, number>>((a, x) => ((a[f(x)] = (a[f(x)] ?? 0) + 1), a), {});

const HEUTE_PRO_PLATZ: Record<number, number> = { 1: 3, 2: 2.5 };
const HEBEL: Record<string, number> = { fest: 0.5, leistung: 1, praemie: 1.5 };

function auswerten(label: string, file: string) {
  const run = JSON.parse(fs.readFileSync(file, "utf8")) as { phasen: Record<string, Phase> };
  const ph = run.phasen;
  const saisons = [...new Set(Object.keys(ph).map((k) => /^s(\d+)_/.exec(k)?.[1]).filter(Boolean))].map(Number).sort((a, b) => a - b);
  console.log(`\n## ${label}\n`);
  const artVergleich: Array<{ s: number; art: string; heute: number; neu: number; gebucht: number }> = [];
  for (const s of saisons) {
    const p3 = ph[`s${s}_03_nach_spieltagen`];
    const p4 = ph[`s${s}_04_nach_abschluss`];
    const t = p3?.sponsorTopf;
    if (!t) continue;
    const teams = Object.values(t.teams);
    const vertr = Object.values(p3?.sponsorVertraege ?? {}).filter(Boolean) as NonNullable<NonNullable<Phase["sponsorVertraege"]>[string]>[];
    const ruf = Object.values(p3?.sponsorRuf ?? {});
    console.log(`### Saison ${s}\n`);
    console.log(`- Ruf-Stufen (5/4/3/2/1): ${[5, 4, 3, 2, 1].map((x) => ruf.filter((r) => r.stufe === x).length).join(" / ")}`);
    console.log(`- Sterne der Vertraege (5/4/3/2/1, ohne = Topf-Vertrag): ${[5, 4, 3, 2, 1].map((x) => vertr.filter((v) => v.sterne === x).length).join(" / ")}, ohne Sterne ${vertr.filter((v) => v.sterne == null).length}`);
    console.log(`- Angebotsstufe: ${JSON.stringify(zaehle(vertr.filter((v) => v.stufe), (v) => v.stufe!))}; Art: ${JSON.stringify(zaehle(vertr, (v) => v.art ?? "-"))}; Laufzeit: ${JSON.stringify(zaehle(vertr, (v) => String(v.laufzeit)))}`);
    const erwartungen = sum(teams.map((x) => x.grundbetrag * (x.sterne?.wagnis ?? 1)));
    const plan = erwartungen + t.treueSumme + (t.zielReserve ?? 0) + 4 * (t.farbTopf[0] + t.farbTopf[1]);
    const gebucht = p4?.sponsorCashJeTeam ? sum(Object.values(p4.sponsorCashJeTeam)) : null;
    console.log(`- Topf ${f1(t.topf)} C; Erwartungen ${f1(erwartungen)} + Treue ${f1(t.treueSumme)} + Ziel-Reserve ${f1(t.zielReserve ?? 0)} + Farb-Toepfe ${f1(4 * (t.farbTopf[0] + t.farbTopf[1]))} = ${f1(plan)} (Abweichung ${f1(plan - t.topf)})`);
    if (gebucht != null) console.log(`- gebucht (Sponsor-Kasse aller Teams, inkl. Termine) ${f1(gebucht)} C, gegen Topf ${f1(gebucht - t.topf)} C = ${f1(((gebucht - t.topf) / t.topf) * 100)} % (Deckel Uebertrag 4 %)`);
    // Endrang gegen Erwartungsrang
    const paare = teams.map((x) => ({ e: x.erwartungsrang, r: p4?.snap?.[x.teamId]?.rank ?? p3?.snap?.[x.teamId]?.rank ?? null, liga: x.liga })).filter((x): x is { e: number; r: number; liga: 1 | 2 } => x.r != null && x.r <= 16);
    const me = mean(paare.map((x) => x.e));
    const mr = mean(paare.map((x) => x.r));
    const steigung = sum(paare.map((x) => (x.e - me) * (x.r - mr))) / Math.max(1e-9, sum(paare.map((x) => (x.e - me) ** 2)));
    console.log(`- Endrang gegen Erwartungsrang: Steigung ${steigung.toFixed(2)} (Annahme der Rangverteilung ${s === 1 ? "0,45" : "0,70"}), mittlere Abweichung ${f1(mean(paare.map((x) => Math.abs(x.r - x.e))))} Plaetze, n = ${paare.length}`);
    // Ziele
    const ziele = Object.values(p3?.sponsorZiele ?? {}).filter(Boolean) as Array<{ typ: string; erfuellung: number; bonus: number; max: number }>;
    if (ziele.length) {
      const jeTyp = zaehle(ziele, (z) => z.typ);
      console.log(`- Ziele (Typ: Anzahl, mittlere Erfuellung, voll erfuellt): ${Object.keys(jeTyp).map((typ) => { const zz = ziele.filter((z) => z.typ === typ); return `${typ} ${zz.length} / ${Math.round(mean(zz.map((z) => z.erfuellung)) * 100)} % / ${zz.filter((z) => z.erfuellung >= 1).length}`; }).join("; ")}; Bonus gezahlt ${f1(sum(ziele.map((z) => z.bonus)))} von Reserve ${f1(t.zielReserve ?? 0)} C`);
    }
    // heute gegen neu je Team (nur Sterne-Vertraege, Endrang aus dem Lauf)
    for (const x of teams) {
      const r = p4?.snap?.[x.teamId]?.rank ?? null;
      const art = x.vertragsart;
      if (!x.sterne || r == null || !art) continue;
      const k = sterneKonditionen(x.grundbetrag, x.erwartungsrang, 16, s === 1);
      const heute = x.grundbetrag + HEUTE_PRO_PLATZ[x.liga]! * (s === 1 ? 0.5 : 1) * HEBEL[art]! * (x.erwartungsrang - r);
      artVergleich.push({ s, art, heute, neu: sterneAuszahlung(k, art, r), gebucht: p4?.sponsorCashJeTeam?.[x.teamId] ?? 0 });
    }
    console.log("");
  }
  if (artVergleich.length) {
    console.log("Vertragsarten heute (Topf-Formel, ohne Liga-Ausgleich) gegen neu, gleiche Teams und echte Endraenge (ohne Ziel, Farbe, Treue, Termine):\n");
    console.log("| Art | Teams | heute Mittel | neu Mittel | heute min / max | neu min / max | neu - heute Mittel |");
    console.log("|---|---:|---:|---:|---:|---:|---:|");
    for (const art of ["fest", "leistung", "praemie"]) {
      const z = artVergleich.filter((x) => x.art === art);
      if (!z.length) continue;
      console.log(`| ${art} | ${z.length} | ${f1(mean(z.map((x) => x.heute)))} | ${f1(mean(z.map((x) => x.neu)))} | ${f1(Math.min(...z.map((x) => x.heute)))} / ${f1(Math.max(...z.map((x) => x.heute)))} | ${f1(Math.min(...z.map((x) => x.neu)))} / ${f1(Math.max(...z.map((x) => x.neu)))} | ${f1(mean(z.map((x) => x.neu - x.heute)))} |`);
    }
  }
}

const args = process.argv.slice(2);
if (args.length === 0) {
  console.error("Aufruf: npx tsx scripts/auswerte-sponsor-sterne.ts <label>=<datei.json> ...");
  process.exit(1);
}
for (const a of args) {
  const [label, file] = a.includes("=") ? (a.split("=") as [string, string]) : [a, a];
  auswerten(label, file);
}
