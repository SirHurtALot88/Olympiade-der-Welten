/**
 * AUSWERTUNG PUNKTE NACH GROESSE DER DISZIPLIN + SPIELTAGS-PROGRAMM (07.12., docs/design/punkte-grossdisziplinen-07-12.md).
 *
 * Eingabe: Laeufe von `scripts/miss-teamfinanzen-saison.ts --seasons 3 --arena-modus quick-sim --punkte-messung` (32 KI-Teams von
 * Anfang an, je Lauf ein eigener Saatstamm). Die Regel aendert NIE, wer gewinnt -- nur die Punktzahl. Deshalb rechnet die Auswertung
 * beide Tabellen PAARWEISE aus denselben gebuchten Ergebnissen: „alt“ = 2/1/0 und 2-1-0-0, „neu“ = Variante A (5–6 Starter: 3/1,5/0,
 * 3-2-1-0). Die Arena vergleicht die gebuchte Tageskasse (mit Programm) mit der im selben Heimspiel gerechneten Kasse ohne Programm.
 *
 * AUFRUF: npx tsx scripts/auswerte-punkte-grossdisziplinen.ts <lauf-a.json> [<lauf-b.json> ...]
 */
import fs from "node:fs";

import { PUNKTE_TAFEL_GROSS, grundPunkteDerZeile, istGrossdisziplin, punkteNachTafel } from "@/lib/standings/punkte-tafel";

type Zeile = readonly [md: number, teamId: string, disciplineId: string, k: number | null, punkte: number | null, gross: 0 | 1, platz: number | null, vh: number];
type Messung = {
  seasonId: string;
  zeilen: Zeile[];
  breite: Record<string, { top4: number; p56: number }>;
  tabelle: Record<string, { punkte: number | null; rang: number | null; liga: string | null; vh: number }>;
  heim: Array<[string, number, number, number | null, number | null]>;
};

const r1 = (x: number) => Math.round(x * 10) / 10;
const r2 = (x: number) => Math.round(x * 100) / 100;
const r3 = (x: number) => Math.round(x * 1000) / 1000;
const mittel = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);
const pct = (x: number) => `${r1(x * 100)} %`;

function spearman(a: number[], b: number[]): number {
  const rang = (l: number[]) => {
    const idx = l.map((v, i) => [v, i] as const).sort((x, y) => x[0] - y[0]);
    const r = new Array<number>(l.length);
    for (let i = 0; i < idx.length; ) {
      let j = i;
      while (j + 1 < idx.length && idx[j + 1]![0] === idx[i]![0]) j += 1;
      for (let t = i; t <= j; t += 1) r[idx[t]![1]] = (i + j) / 2 + 1;
      i = j + 1;
    }
    return r;
  };
  const ra = rang(a);
  const rb = rang(b);
  const ma = mittel(ra);
  const mb = mittel(rb);
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < ra.length; i += 1) {
    num += (ra[i]! - ma) * (rb[i]! - mb);
    da += (ra[i]! - ma) ** 2;
    db += (rb[i]! - mb) ** 2;
  }
  return da > 0 && db > 0 ? num / Math.sqrt(da * db) : 0;
}

/** Punkte einer Zeile nach alter und neuer Regel (aus der Grundpunktzahl, unabhaengig davon, wie der Lauf gebucht hat). */
function punkteBeide(z: Zeile): { alt: number; neu: number } {
  const [, , , k, p, gross, platz] = z;
  const gebucht = p ?? 0;
  const alt = grundPunkteDerZeile(gebucht, { punkteStufe: gross ? "gross" : null, podPlatz: platz });
  const neu = istGrossdisziplin(k) ? punkteNachTafel(alt, PUNKTE_TAFEL_GROSS, platz) : alt;
  return { alt, neu };
}

type Tabelle = Array<{ teamId: string; punkte: number; vh: number; rang: number }>;

function tabelleJeLiga(m: Messung, art: "alt" | "neu"): Map<string, Tabelle> {
  const summe = new Map<string, { punkte: number; vh: number }>();
  for (const z of m.zeilen) {
    const e = summe.get(z[1]) ?? { punkte: 0, vh: 0 };
    e.punkte += punkteBeide(z)[art];
    e.vh += z[7] ?? 0;
    summe.set(z[1], e);
  }
  const ligen = new Map<string, Tabelle>();
  for (const [teamId, t] of Object.entries(m.tabelle)) {
    const liga = t.liga ?? "alle";
    const e = summe.get(teamId) ?? { punkte: 0, vh: 0 };
    (ligen.get(liga) ?? ligen.set(liga, []).get(liga)!).push({ teamId, punkte: e.punkte, vh: e.vh, rang: 0 });
  }
  for (const liste of ligen.values()) {
    liste.sort((a, b) => b.punkte - a.punkte || b.vh - a.vh || a.teamId.localeCompare(b.teamId));
    liste.forEach((z, i) => (z.rang = i + 1));
  }
  return ligen;
}

const pfade = process.argv.slice(2);
if (pfade.length === 0) throw new Error("Aufruf: auswerte-punkte-grossdisziplinen.ts <lauf.json> ...");

type Kennzahlen = Record<string, number>;
const alle: Array<{ lauf: string; saison: string; alt: Kennzahlen; neu: Kennzahlen; gemeinsam: Kennzahlen }> = [];

for (const pfad of pfade) {
  const lauf = JSON.parse(fs.readFileSync(pfad, "utf8")) as { phasen: Record<string, { punkte?: Messung }> };
  const name = pfad.split("/").pop()!.replace(".json", "");
  for (const saison of ["s1", "s2", "s3", "s4"]) {
    const m = Object.entries(lauf.phasen).find(([k]) => k.startsWith(`${saison}_03`))?.[1]?.punkte;
    if (!m || m.zeilen.length === 0) continue;
    const jeArt = { alt: {} as Kennzahlen, neu: {} as Kennzahlen };
    for (const art of ["alt", "neu"] as const) {
      const k = jeArt[art];
      let gesamt = 0;
      let gross = 0;
      for (const z of m.zeilen) {
        const p = punkteBeide(z)[art];
        gesamt += p;
        if (istGrossdisziplin(z[3])) gross += p;
      }
      k.anteilGross = gesamt > 0 ? gross / gesamt : 0;
      k.punkteJeTeam = gesamt / Object.keys(m.tabelle).length;
      const ligen = tabelleJeLiga(m, art);
      const rhoBreite: number[] = [];
      const rhoTop4: number[] = [];
      const abstand12: number[] = [];
      const abstandAbstieg: number[] = [];
      const abstandAufstieg: number[] = [];
      for (const [liga, liste] of ligen) {
        const b = liste.map((z) => m.breite[z.teamId]?.p56 ?? 0);
        const t4 = liste.map((z) => m.breite[z.teamId]?.top4 ?? 0);
        const guete = liste.map((z) => -z.rang);
        rhoBreite.push(spearman(b, guete));
        rhoTop4.push(spearman(t4, guete));
        abstand12.push((liste[0]?.punkte ?? 0) - (liste[1]?.punkte ?? 0));
        if (liga === "liga1" && liste.length >= 14) abstandAbstieg.push((liste[12]?.punkte ?? 0) - (liste[13]?.punkte ?? 0));
        if (liga === "liga2" && liste.length >= 4) abstandAufstieg.push((liste[2]?.punkte ?? 0) - (liste[3]?.punkte ?? 0));
      }
      k.rhoBreite56 = mittel(rhoBreite);
      k.rhoTop4 = mittel(rhoTop4);
      k.abstand12 = mittel(abstand12);
      k.abstandAbstieg13_14 = mittel(abstandAbstieg);
      k.abstandAufstieg3_4 = mittel(abstandAufstieg);
      // In „Spieltagen“: Abstand / mittlere Punkte je Team und Spieltag (vergleicht die Skalen ehrlich).
      const spieltage = Math.max(1, new Set(m.zeilen.map((z) => z[0])).size);
      const jeTag = k.punkteJeTeam / spieltage;
      k.abstand12Tage = jeTag > 0 ? k.abstand12 / jeTag : 0;
      k.abstandAbstiegTage = jeTag > 0 ? k.abstandAbstieg13_14 / jeTag : 0;
    }
    // Rangwechsel und Auf-/Abstieg alt gegen neu.
    const ta = tabelleJeLiga(m, "alt");
    const tn = tabelleJeLiga(m, "neu");
    let rangWechsel = 0;
    let zonenWechsel = 0;
    let meisterWechsel = 0;
    for (const [liga, liste] of ta) {
      const neuRang = new Map((tn.get(liga) ?? []).map((z) => [z.teamId, z.rang] as const));
      for (const z of liste) {
        const rn = neuRang.get(z.teamId) ?? z.rang;
        if (rn !== z.rang) rangWechsel += 1;
        const zone = (r: number) => (liga === "liga1" ? (r === 1 ? "M" : r >= 14 ? "A" : "-") : r <= 3 ? "U" : "-");
        if (zone(rn) !== zone(z.rang)) zonenWechsel += 1;
        if ((rn === 1) !== (z.rang === 1)) meisterWechsel += 0.5;
      }
    }
    // Spielplan-Fairness: grosse Einsaetze je Team.
    const grossJeTeam = new Map<string, number>();
    const podGrossJeTeam = new Map<string, number>();
    for (const z of m.zeilen) {
      if (istGrossdisziplin(z[3])) {
        grossJeTeam.set(z[1], (grossJeTeam.get(z[1]) ?? 0) + 1);
        if (z[6] != null) podGrossJeTeam.set(z[1], (podGrossJeTeam.get(z[1]) ?? 0) + 1);
      }
    }
    // Gezeigt = gebucht: der Vermerk der Buchung (Engine-k) muss zur Spielplan-Zahl passen (nur wenn die neue Regel galt).
    const neuGebucht = m.zeilen.some((z) => z[5] === 1);
    const vermerkFalsch = neuGebucht ? m.zeilen.filter((z) => (z[5] === 1) !== istGrossdisziplin(z[3])).length : 0;
    const grossWerte = Object.keys(m.tabelle).map((t) => grossJeTeam.get(t) ?? 0);
    const podWerte = Object.keys(m.tabelle).map((t) => podGrossJeTeam.get(t) ?? 0);
    // Arena: gebuchte Kasse (mit Programm) gegen Kasse ohne Programm, je Heimspiel paarweise.
    let mit = 0;
    let ohne = 0;
    const jeTeam = new Map<string, { mit: number; ohne: number; faktoren: number[] }>();
    for (const [teamId, , tickets, faktor, ohneProgramm] of m.heim) {
      const o = ohneProgramm ?? tickets;
      mit += tickets;
      ohne += o;
      const e = jeTeam.get(teamId) ?? { mit: 0, ohne: 0, faktoren: [] };
      e.mit += tickets;
      e.ohne += o;
      e.faktoren.push(faktor ?? 1);
      jeTeam.set(teamId, e);
    }
    const teamDelta = [...jeTeam.values()].map((e) => (e.ohne > 0 ? e.mit / e.ohne - 1 : 0));
    const heimFaktor = [...jeTeam.values()].map((e) => mittel(e.faktoren));
    alle.push({
      lauf: name,
      saison,
      alt: jeArt.alt,
      neu: jeArt.neu,
      gemeinsam: {
        rangWechsel,
        vermerkFalsch,
        zonenWechsel,
        meisterWechsel,
        grossMin: Math.min(...grossWerte),
        grossMax: Math.max(...grossWerte),
        podGrossMin: Math.min(...podWerte),
        podGrossMax: Math.max(...podWerte),
        ticketsMit: mit,
        ticketsOhne: ohne,
        ticketsDelta: ohne > 0 ? mit / ohne - 1 : 0,
        teamDeltaMin: teamDelta.length ? Math.min(...teamDelta) : 0,
        teamDeltaMax: teamDelta.length ? Math.max(...teamDelta) : 0,
        heimFaktorMin: heimFaktor.length ? Math.min(...heimFaktor) : 1,
        heimFaktorMax: heimFaktor.length ? Math.max(...heimFaktor) : 1,
        heimspiele: m.heim.length,
        programmAktiv: m.heim.some((h) => h[3] != null) ? 1 : 0,
      },
    });
  }
}

console.log("\n## Tabellenpunkte (paarweise aus denselben gebuchten Ergebnissen)\n");
console.log("| Lauf | Saison | Anteil Punkte aus 5–6er alt | neu | Punkte je Team alt | neu | rho Breite(5–6)↔Platz alt | neu | rho Top-4↔Platz alt | neu |");
console.log("|---|---|---|---|---|---|---|---|---|---|");
for (const z of alle) {
  console.log(`| ${z.lauf} | ${z.saison} | ${pct(z.alt.anteilGross!)} | ${pct(z.neu.anteilGross!)} | ${r1(z.alt.punkteJeTeam!)} | ${r1(z.neu.punkteJeTeam!)} | ${r3(z.alt.rhoBreite56!)} | ${r3(z.neu.rhoBreite56!)} | ${r3(z.alt.rhoTop4!)} | ${r3(z.neu.rhoTop4!)} |`);
}
console.log("\n## Spannung\n");
console.log("| Lauf | Saison | Abstand 1–2 alt | neu | in Spieltagen alt | neu | Abstand 13–14 (L1) alt | neu | in Spieltagen alt | neu | Abstand 3–4 (L2) alt | neu | Rangwechsel | Zonenwechsel | Meisterwechsel |");
console.log("|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|");
for (const z of alle) {
  console.log(`| ${z.lauf} | ${z.saison} | ${r1(z.alt.abstand12!)} | ${r1(z.neu.abstand12!)} | ${r2(z.alt.abstand12Tage!)} | ${r2(z.neu.abstand12Tage!)} | ${r1(z.alt.abstandAbstieg13_14!)} | ${r1(z.neu.abstandAbstieg13_14!)} | ${r2(z.alt.abstandAbstiegTage!)} | ${r2(z.neu.abstandAbstiegTage!)} | ${r1(z.alt.abstandAufstieg3_4!)} | ${r1(z.neu.abstandAufstieg3_4!)} | ${z.gemeinsam.rangWechsel} | ${z.gemeinsam.zonenWechsel} | ${z.gemeinsam.meisterWechsel} |`);
}
console.log("\n## Spielplan-Fairness und Arena\n");
console.log("| Lauf | Saison | grosse Einsaetze je Team min–max | davon Vierergruppe min–max | Heimspiele | Kasse mit Programm | ohne | Delta liga­weit | Delta je Team min–max | mittlerer Heim-Faktor je Team min–max |");
console.log("|---|---|---|---|---|---|---|---|---|---|");
for (const z of alle) {
  const g = z.gemeinsam;
  console.log(`| ${z.lauf} | ${z.saison} | ${g.grossMin}–${g.grossMax} | ${g.podGrossMin}–${g.podGrossMax} | ${g.heimspiele} | ${r2(g.ticketsMit!)} | ${r2(g.ticketsOhne!)} | ${pct(g.ticketsDelta!)} | ${pct(g.teamDeltaMin!)} bis ${pct(g.teamDeltaMax!)} | ${r3(g.heimFaktorMin!)}–${r3(g.heimFaktorMax!)} |`);
}
const m = (f: (z: (typeof alle)[number]) => number) => r3(mittel(alle.map(f)));
console.log("\n## Mittel ueber alle Laeufe und Saisons\n");
console.log(`Anteil Punkte aus Grossdisziplinen: alt ${pct(m((z) => z.alt.anteilGross!))}, neu ${pct(m((z) => z.neu.anteilGross!))}`);
console.log(`rho Kaderbreite (Plaetze 5–6) ↔ Platz: alt ${m((z) => z.alt.rhoBreite56!)}, neu ${m((z) => z.neu.rhoBreite56!)}`);
console.log(`rho Top-4 ↔ Platz: alt ${m((z) => z.alt.rhoTop4!)}, neu ${m((z) => z.neu.rhoTop4!)}`);
console.log(`Abstand 1–2 in Spieltagen: alt ${m((z) => z.alt.abstand12Tage!)}, neu ${m((z) => z.neu.abstand12Tage!)}`);
console.log(`Abstand 13–14 in Spieltagen: alt ${m((z) => z.alt.abstandAbstiegTage!)}, neu ${m((z) => z.neu.abstandAbstiegTage!)}`);
console.log(`Rangwechsel je Saison (32 Teams): ${m((z) => z.gemeinsam.rangWechsel!)}, Zonenwechsel ${m((z) => z.gemeinsam.zonenWechsel!)}`);
console.log(`Zeilen mit Vermerk ungleich Spielplan-k: ${alle.reduce((s, z) => s + z.gemeinsam.vermerkFalsch!, 0)}`);
console.log(`Arena-Kasse mit/ohne Programm ligaweit: ${pct(m((z) => z.gemeinsam.ticketsDelta!))}`);
