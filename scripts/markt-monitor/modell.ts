/**
 * Markt-Monitor am Wirtschafts-Modell (19.12.): dieselben Kennzahlen und Ampeln wie am Abbild, über viele Saisons.
 *
 *   npx tsx scripts/markt-monitor/modell.ts [--saisons 10] [--laeufe 5] [--faktoren 1,0.82] [--szenarien heute,neu] [--out ordner]
 *
 * Szenarien: `heute` = heutiges Spiel (Vertragsende mit Verkaufswert, KI wie bisher, empfohlene Entwicklung),
 * `neu` = die Schalter, die das Modell kennt: ablösefrei bei Vertragsende, neue KI, Richtpreis und Käufer-Bewertung 8c (5 Runden),
 * Handgeld, Pool zu Marktwert, Gehaltskurve L1, Topf-Paket Z7 (Topf +12 %, Rückfederung 50 %, Ausland 0,25).
 * Nicht im Modell: Vermittler-Verkäufe (steht als „–“), Kader-Ampeln gelten für den Stand VOR den Vertragsenden.
 * Ergebnis: `bericht.md`, `markt-monitor.json`. Modellzahlen, keine Messung am Spiel. Rechenzeit Sekunden bis wenige Minuten.
 */
import fs from "node:fs";
import path from "node:path";

import { fuehreLaufAus, ladeRohdaten, STANDARD, type ModellParameter, type TeamSaison, type TransferZeile, type Welt } from "../wirtschafts-modell/kern";
import { bewerte, BAND_NAMEN, AMPEL_PUNKT, markdownAmpeln, markdownBaender, markdownUrteile, markdownZeilen, monitorZeile, type Ereignisse, type LigaWahl, type MonitorZeile, type TeamStand } from "./kern";

function arg(name: string): string | null {
  const i = process.argv.indexOf(name);
  return i >= 0 ? (process.argv[i + 1] ?? null) : null;
}

const ENTW: Partial<ModellParameter> = { entwicklung: "frei", spreizung: 1.15, potenzialBindung: 1, schnittZiel: 0, mwModus: "rang", nettoProRating: 7 };
const Z7: Partial<ModellParameter> = { hebelTopf: 1.12, rueckfederung: 0.5, rueckModus: "sofort", auslandChance: 0.25, spreizung: 1.4 };
const SZENARIEN: Record<string, { text: string; p: Partial<ModellParameter> }> = {
  heute: { text: "heutiges Spiel (Vertragsende bringt den Verkaufswert, KI wie bisher), Entwicklung wie empfohlen", p: { ...ENTW } },
  neu: {
    text: "ablösefrei bei Vertragsende, neue KI, Richtpreis, Käufer-Bewertung 8c (5 Runden), Handgeld, Pool zu Marktwert, Gehaltskurve L1, Topf-Paket Z7",
    p: { vertragsende: "frei", ki: "neu", preis: "neu", handgeld: true, ...ENTW, ...Z7, kaeufer: "8c", marktRunden: 5, poolPreis: "mw", gehaltsKurve: 1 },
  },
};

const ZWISCHEN = (x: TransferZeile) => x.art === "kauf" && x.gegenpartei != null && x.gegenpartei !== "Pool" && x.gegenpartei !== "ablösefrei";

/** Zählung der Ereignisse einer Saison für die Teams einer Liga (Käufer bzw. Verkäufer gehört zur Liga). */
function ereignisse(tr: TransferZeile[], ligaVon: Map<string, number>, liga: LigaWahl): Ereignisse {
  const t = liga === "alle" ? tr : tr.filter((x) => ligaVon.get(x.team) === liga);
  const kauf = t.filter((x) => x.art === "kauf");
  const zwischen = kauf.filter(ZWISCHEN).length;
  const pool = kauf.filter((x) => x.gegenpartei === "Pool" || x.gegenpartei == null).length;
  const frei = t.filter((x) => x.art === "ablösefrei-kauf").length;
  const ausland = t.filter((x) => x.art === "verkauf-ausland").length;
  // Version-1-Modus (preis=alt): Verkäufe an einen nicht benannten Markt zählen als Wechsel
  const markt = t.filter((x) => (x.art === "verkauf" || x.art === "notverkauf" || x.art === "vertragsende") && x.gegenpartei == null).length;
  return {
    wechselGesamt: zwischen + ausland + pool + frei + markt,
    zwischenTeams: zwischen,
    freieKaeufe: pool + frei,
    vermittlerVerkaeufe: null,
    verlaengerungen: t.filter((x) => x.art === "verlaengerung" || x.art === "verlaengerung-frueh").length,
    ausgelaufen: t.filter((x) => x.art === "vertragsende" || x.art === "vertragsende-frei").length,
  };
}

function teamStaende(z: TeamSaison[], tr: TransferZeile[]): TeamStand[] {
  return z.map((x) => ({
    team: x.name,
    liga: x.liga === 2 ? 2 : 1,
    kader: x.kaderN,
    kasse: x.kasseEnde,
    notkredit: x.notkredite > 0,
    gehalt: x.gehalt,
    einnahmen: x.sponsor + x.tickets + x.marketing + x.sonstiges,
    kaufAusgaben: tr.filter((t) => t.team === x.team && (t.art === "kauf" || t.art === "ablösefrei-kauf")).reduce((a, t) => a + t.preis + (t.handgeld ?? 0), 0),
  }));
}

export function zeilenAusWelt(w: Welt): MonitorZeile[] {
  const aus: MonitorZeile[] = [];
  for (let saison = 1; saison <= w.saison; saison += 1) {
    const z = w.saisonZeilen.filter((x) => x.saison === saison);
    const tr = w.transfers.filter((x) => x.saison === saison);
    const ligaVon = new Map(z.map((x) => [x.team, x.liga] as const));
    const st = teamStaende(z, tr);
    for (const liga of ["alle", 1, 2] as LigaWahl[]) aus.push(monitorZeile(saison, liga, st, ereignisse(tr, ligaVon, liga)));
  }
  return aus;
}

/** Mittel über Läufe, Feld für Feld (Teamlisten fallen weg, die Horter-Namen stehen nur im Einzellauf). */
function mittel(laeufe: MonitorZeile[][]): MonitorZeile[] {
  return laeufe[0]!.map((z0, i) => {
    const ziel = { ...z0, hortenTeams: [] as string[] } as Record<string, unknown>;
    for (const k of Object.keys(z0) as Array<keyof MonitorZeile>) {
      if (k === "saison" || k === "liga" || k === "hortenTeams") continue;
      const v = laeufe.map((l) => l[i]![k]).filter((x): x is number => typeof x === "number");
      ziel[k] = v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 100) / 100 : null;
    }
    return ziel as unknown as MonitorZeile;
  });
}

function main() {
  const saisons = Number(arg("--saisons") ?? 10);
  const laeufe = Number(arg("--laeufe") ?? 5);
  const faktoren = (arg("--faktoren") ?? "1,0.82").split(",").map(Number);
  const namen = (arg("--szenarien") ?? "heute,neu").split(",");
  const ausgabe = path.resolve(arg("--out") ?? "outputs/markt-monitor/modell");
  const roh = ladeRohdaten();
  const t0 = Date.now();
  const alle: Array<{ szenario: string; faktor: number; zeilen: MonitorZeile[] }> = [];
  for (const name of namen) {
    const sz = SZENARIEN[name];
    if (!sz) throw new Error(`Szenario unbekannt: ${name}`);
    for (const f of faktoren) {
      const l: MonitorZeile[][] = [];
      for (let i = 0; i < laeufe; i += 1) {
        const p: ModellParameter = { ...STANDARD, ...sz.p, seed: 100 + i, saisons, faktoren: [f] };
        l.push(zeilenAusWelt(fuehreLaufAus(p, roh)));
      }
      alle.push({ szenario: name, faktor: f, zeilen: mittel(l) });
    }
  }
  const md: string[] = [];
  md.push("# Markt-Monitor am Wirtschafts-Modell", "");
  md.push(`${laeufe} Läufe je Zeile (Seeds 100 bis ${99 + laeufe}), ${saisons} Saisons, Mittelwerte, Rechenzeit ${((Date.now() - t0) / 1000).toFixed(0)} s. **Modellzahlen, keine Messung am Spiel.**`, "");
  md.push("## Szenarien", "", ...namen.map((n) => `- **${n}**: ${SZENARIEN[n]!.text}`), "", "Vermittler-Verkäufe gibt es im Modell nicht (Spalte „–“). Faktor = Liga-Faktor (1,0 normal, 0,82 schlechtes Jahr).", "");
  md.push("## Zielbänder und Ampeln", "", markdownBaender(), "", "🟢 im Band, 🟡 knapp daneben, 🔴 außerhalb, ⚪ keine Zahl oder keine Vorsaison.", "");
  md.push("## Überblick: Ampeln je Saison (Liga alle)", "");
  md.push(`| Szenario | Faktor | Saison | ${BAND_NAMEN.join(" | ")} |`, `| --- | --- | --- | ${BAND_NAMEN.map(() => "---").join(" | ")} |`);
  for (const a of alle) {
    for (const z of a.zeilen.filter((x) => x.liga === "alle")) {
      const u = bewerte(z, a.zeilen.find((x) => x.liga === "alle" && x.saison === z.saison - 1) ?? null);
      md.push(`| ${a.szenario} | ${a.faktor} | ${z.saison} | ${BAND_NAMEN.map((b) => AMPEL_PUNKT[u[b]!.ampel]).join(" | ")} |`);
    }
  }
  md.push("");
  md.push("## Verlauf über die Saisons (Liga alle, ab Saison 2: Saison 1 ist der Draft-Aufbau)", "", "| Szenario | Faktor | Kader Ø S2 → letzte | Kasse-Median S2 → letzte | Kasse Σ Änderung | Notkredit letzte | Horten letzte (Teams) | Wechsel je Saison Ø ab S2 |", "| --- | --- | --- | --- | --- | --- | --- | --- |");
  for (const a of alle) {
    const l = a.zeilen.filter((x) => x.liga === "alle");
    const z2 = l.find((x) => x.saison === 2);
    const zn = l[l.length - 1]!;
    if (!z2) continue;
    const ab2 = l.filter((x) => x.saison >= 2 && x.wechselGesamt != null);
    const pk = z2.kasseSumme !== 0 ? ((zn.kasseSumme - z2.kasseSumme) / Math.abs(z2.kasseSumme)) * 100 : 0;
    md.push(`| ${a.szenario} | ${a.faktor} | ${z2.kaderMittel.toFixed(1)} → ${zn.kaderMittel.toFixed(1)} | ${z2.kasseMedian.toFixed(0)} → ${zn.kasseMedian.toFixed(0)} | ${pk >= 0 ? "+" : ""}${pk.toFixed(0)} % | ${zn.notkredit.toFixed(1)} | ${(zn.hortenKader + zn.hortenKasse).toFixed(1)} | ${(ab2.reduce((q, x) => q + (x.wechselGesamt ?? 0), 0) / Math.max(1, ab2.length)).toFixed(0)} |`);
  }
  md.push("");
  for (const a of alle) {
    md.push(`## ${a.szenario}, Faktor ${a.faktor}`, "", "### Kennzahlen je Saison und Liga", "", markdownZeilen(a.zeilen), "", "### Ampeln je Saison und Liga", "", markdownAmpeln(a.zeilen), "", "### Urteil zur letzten Saison", "", markdownUrteile(a.zeilen));
  }
  fs.mkdirSync(ausgabe, { recursive: true });
  fs.writeFileSync(path.join(ausgabe, "bericht.md"), md.join("\n"));
  fs.writeFileSync(path.join(ausgabe, "markt-monitor.json"), JSON.stringify({ saisons, laeufe, faktoren, szenarien: namen, ergebnis: alle }, null, 2));
  console.log(md.join("\n"));
}

if (process.argv[1] && /markt-monitor[\\/]modell\.ts$/.test(process.argv[1])) main();
