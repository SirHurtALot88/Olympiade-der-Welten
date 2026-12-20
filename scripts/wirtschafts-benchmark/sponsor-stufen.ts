/**
 * SPONSOR-STUFEN NACH RANG gegen die echten Zahlen (Chris, 20.12.). Nur Modell. Vergleicht den alten Sponsor-Schlüssel (Ruf, `basis`) mit dem
 * gemessenen (`stufen`: Grundbetrag nach Stärkerang, Vertragsart zahlt nach Endplatz) und stellt beides neben die Messung am echten Spielstand
 * (`/mnt/project-files/wirtschafts-benchmark/sponsor-echt-20-12/daten.json`, erzeugt von `scripts/messe-sponsor-nach-rang-am-abbild.ts`).
 *
 *   npx tsx scripts/wirtschafts-benchmark/sponsor-stufen.ts [--seeds 3] [--saisons 40] [--out ordner] [--echt datei.json]
 *
 * Ausgabe: `tabellen.md` und `kennzahlen.json`. Nur unsere Ligen (OLY-1, OLY-2), Saison 5 bis Ende gemittelt.
 */
import fs from "node:fs";
import path from "node:path";

import { fuehreBenchmarkAus, ladeSpielerliste, SPONSOR_STUFEN_ECHT, type AufAbZeile, type Parameter } from "./modell";

const arg = (n: string) => {
  const i = process.argv.indexOf(n);
  return i >= 0 ? (process.argv[i + 1] ?? null) : null;
};
const seeds = Number(arg("--seeds") ?? 3);
const saisons = Number(arg("--saisons") ?? 40);
const ausgabe = path.resolve(arg("--out") ?? "outputs/wirtschafts-benchmark/sponsor-stufen");
const echtDatei = arg("--echt") ?? "/mnt/project-files/wirtschafts-benchmark/sponsor-echt-20-12/daten.json";

const FAKTOREN = [
  0.98, 0.99, 0.98, 0.99, 0.98, 1.0, 1.1, 1.2, 1.24, 1.14, 1.0, 0.92, 1.05, 0.88, 1.08, 0.95, 0.98, 0.99, 0.98, 0.97, 0.88, 0.82, 0.82, 0.84, 0.9, 1.02, 1.06, 1.04, 1.02, 1.0,
  0.98, 1.0, 0.98, 0.99, 1.13, 1.24, 1.24, 0.94, 0.86, 0.84,
].slice(0, saisons);
const roh = ladeSpielerliste();
const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const f = (x: number, d = 1) => (Number.isFinite(x) ? x.toFixed(d) : "–");
const AUF_AB: NonNullable<Parameter["aufAb"]> = { anzahl: 3, rauschen: 0.07, rufRang: 0.25, rufWechsel: 0 };
const SP = { satz: 1, mf: [25, 21] as [number, number], bremse: 0.06 };
const VARIANTEN: Array<{ id: string; titel: string; extra: Partial<Parameter> }> = [
  { id: "basis", titel: "Basis (Sponsor-Grundbetrag nach Ruf, kein Platzgeld)", extra: {} },
  { id: "stufen", titel: "Sponsor-Stufen nach Rang (Grundbetrag nach Stärkerang, Vertragsart nach Endplatz)", extra: { sponsor: { ...SP, stufen: SPONSOR_STUFEN_ECHT } } },
];

type Zeile = { stufe: 1 | 2; platz: number; staerke: number; einnPlatz: number; einnPlan: number; grund: number | null; abw: number };
const PLAETZE = [1, 5, 10, 15, 20];
const out: Record<string, { zeilen: Zeile[] }> = {};
for (const v of VARIANTEN) {
  const zeilen: Zeile[] = [];
  for (let i = 0; i < seeds; i++) {
    const e = fuehreBenchmarkAus({ saisons: FAKTOREN.length, weltfaktor: FAKTOREN.join(","), seed: 1 + i, aufAb: AUF_AB, ...v.extra }, roh);
    for (const z of e.aufAbLog! as AufAbZeile[]) {
      if (z.kont !== "OLY" || z.saison < 5) continue;
      zeilen.push({ stufe: z.stufe, platz: z.platz, staerke: z.staerkeRang, einnPlan: z.einn, einnPlatz: z.einn + (z.sponsAbw ?? 0), grund: z.sponsGrund ?? null, abw: z.sponsAbw ?? 0 });
    }
  }
  out[v.id] = { zeilen };
  console.error(`${v.id}: ${seeds} Läufe fertig`);
}

// Echte Zahlen (je Liga nach Erwartungsrang sortiert, aus daten.json)
type EchtTeam = { liga: 1 | 2; erwartungsrang: number; sponsor: { grund?: number; garantie?: number; beiErwartung?: number; beiRang1?: number; beiLetzter?: number }; farben: string[]; tickets: { jeHeimspielBeErw: number; heimspiele: number; dauerGeld: number }; marketing: number; gebaeude: number; medaillenPlan: number; zielMax?: number };
const echt = fs.existsSync(echtDatei) ? (JSON.parse(fs.readFileSync(echtDatei, "utf8")) as { teams: Array<EchtTeam & { sponsor: { zielMax?: number } }>; farbTopf: number[] }) : null;
function echtKurve(liga: 1 | 2) {
  if (!echt) return null;
  const L = echt.teams.filter((t) => t.liga === liga).sort((a, b) => a.erwartungsrang - b.erwartungsrang);
  const farbe = (t: EchtTeam) => t.farben.reduce((s, fa) => s + echt.farbTopf[liga - 1]! / Math.max(1, L.filter((x) => x.farben.includes(fa)).length), 0);
  const ein = (t: EchtTeam & { sponsor: { zielMax?: number } }) => (t.sponsor.beiErwartung ?? 0) + farbe(t) + 0.5 * (t.sponsor.zielMax ?? 0) + t.tickets.dauerGeld + t.tickets.heimspiele * t.tickets.jeHeimspielBeErw + t.marketing + t.gebaeude + t.medaillenPlan;
  return { grund: L.map((t) => t.sponsor.grund ?? NaN), ein: L.map(ein), sponsor: L.map((t) => t.sponsor.beiErwartung ?? NaN), garantie: L.map((t) => t.sponsor.garantie ?? NaN) };
}

const md: string[] = [`# Sponsor-Stufen nach Rang: Modell gegen echten Spielstand (${saisons} Saisons, ${seeds} Saaten, nur unsere Ligen, Saison 5 bis Ende)`, ""];
const json: Record<string, unknown> = {};
const kurveJe = (zs: Zeile[], stufe: 1 | 2, schluessel: "platz" | "staerke", wert: (z: Zeile) => number) =>
  Array.from({ length: 20 }, (_, i) => mean(zs.filter((z) => z.stufe === stufe && z[schluessel] === i + 1).map(wert)));

md.push("## 1. Einnahmen nach Stärkerang (Platz 1 = stärkster Kader der Liga), C je Klub und Saison", "");
md.push("Modell: Einnahmen der Saison mit Platzgeld nach Endplatz, im Mittel je Stärkerang. Echt: Hochrechnung bei Erwartungsrang (Sponsor bei Erwartung + Farb-Mittel + halbes Ziel + Tickets + Marketing + Medaillen-Plan), einzelne Teams.", "");
md.push("| Liga | Quelle | " + PLAETZE.map((p) => `Pl. ${p}`).join(" | ") + " | 1 ÷ 20 | Ø |", "| --- | --- | " + PLAETZE.map(() => "---:").join(" | ") + " | ---: | ---: |");
for (const liga of [1, 2] as const) {
  const e = echtKurve(liga);
  if (e) md.push(`| ${liga} | **echt** | ${PLAETZE.map((p) => f(e.ein[p - 1]!, 0)).join(" | ")} | ${f(e.ein[0]! / e.ein[19]!, 2)} | ${f(mean(e.ein), 0)} |`);
  for (const v of VARIANTEN) {
    const k = kurveJe(out[v.id]!.zeilen, liga, "staerke", (z) => z.einnPlatz);
    md.push(`| ${liga} | ${v.id} | ${PLAETZE.map((p) => f(k[p - 1]!, 0)).join(" | ")} | ${f(k[0]! / k[19]!, 2)} | ${f(mean(k), 0)} |`);
    (json[`${v.id}-L${liga}-einnahmenNachStaerke`] = k);
  }
}
md.push("", "## 2. Grundbetrag des Sponsors nach Stärkerang", "");
md.push("| Liga | Quelle | " + PLAETZE.map((p) => `Pl. ${p}`).join(" | ") + " | 1 ÷ 20 |", "| --- | --- | " + PLAETZE.map(() => "---:").join(" | ") + " | ---: |");
for (const liga of [1, 2] as const) {
  const e = echtKurve(liga);
  if (e) md.push(`| ${liga} | **echt** | ${PLAETZE.map((p) => f(e.grund[p - 1]!, 1)).join(" | ")} | ${f(e.grund[0]! / e.grund[19]!, 2)} |`);
  const k = kurveJe(out.stufen!.zeilen, liga, "staerke", (z) => z.grund ?? NaN);
  md.push(`| ${liga} | stufen | ${PLAETZE.map((p) => f(k[p - 1]!, 1)).join(" | ")} | ${f(k[0]! / k[19]!, 2)} |`);
}
md.push("", "## 3. Einnahmen nach Endplatz in der Tabelle (der Platz, den der Klub am Ende wirklich belegt)", "");
md.push("| Liga | Quelle | " + PLAETZE.map((p) => `Pl. ${p}`).join(" | ") + " | 1 ÷ 20 | davon Platzgeld Pl. 1 / Pl. 20 |", "| --- | --- | " + PLAETZE.map(() => "---:").join(" | ") + " | ---: | ---: |");
for (const liga of [1, 2] as const)
  for (const v of VARIANTEN) {
    const k = kurveJe(out[v.id]!.zeilen, liga, "platz", (z) => z.einnPlatz);
    const a = kurveJe(out[v.id]!.zeilen, liga, "platz", (z) => z.abw);
    md.push(`| ${liga} | ${v.id} | ${PLAETZE.map((p) => f(k[p - 1]!, 0)).join(" | ")} | ${f(k[0]! / k[19]!, 2)} | ${f(a[0]!, 1)} / ${f(a[19]!, 1)} |`);
    json[`${v.id}-L${liga}-einnahmenNachEndplatz`] = k;
  }
md.push("", "## 4. Liga 1 gegen Liga 2 (Mittel je Klub)", "");
md.push("| Quelle | Einnahmen L1 | L2 | L1 ÷ L2 |", "| --- | ---: | ---: | ---: |");
const e1 = echtKurve(1);
const e2 = echtKurve(2);
if (e1 && e2) md.push(`| **echt** | ${f(mean(e1.ein), 0)} | ${f(mean(e2.ein), 0)} | ${f(mean(e1.ein) / mean(e2.ein), 2)} |`);
for (const v of VARIANTEN) {
  const a = mean(out[v.id]!.zeilen.filter((z) => z.stufe === 1).map((z) => z.einnPlatz));
  const b = mean(out[v.id]!.zeilen.filter((z) => z.stufe === 2).map((z) => z.einnPlatz));
  md.push(`| ${v.id} | ${f(a, 0)} | ${f(b, 0)} | ${f(a / b, 2)} |`);
  json[`${v.id}-L1durchL2`] = a / b;
}
fs.mkdirSync(ausgabe, { recursive: true });
fs.writeFileSync(path.join(ausgabe, "tabellen.md"), md.join("\n") + "\n");
fs.writeFileSync(path.join(ausgabe, "kennzahlen.json"), JSON.stringify(json, null, 1));
console.error(`geschrieben nach ${ausgabe}`);
