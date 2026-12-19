/**
 * Szenarien-Matrix des Wirtschafts-Modells: mehrere Einstellungen mal Faktoren mal Saatstaemme, gemittelt, gegen Zielbaender geprueft.
 *
 *   npx tsx scripts/wirtschafts-modell/szenarien.ts [--saisons 3] [--laeufe 10] [--out ordner] [--satz probe|hebel|lang]
 *
 * Saetze: `probe` = alt gegen neu bei Faktor 0,82 / 1,0 / 1,24 (Schritt der Werkzeug-Probe), `hebel` = Ausgleichs-Hebel bei Faktor 1,0 und 0,82,
 * `lang` = alt gegen neu ueber 5 Saisons bei Faktor 1,0. Ergebnis: `bericht.md`, `szenarien.xlsx`, `szenarien.json`. Rechenzeit Sekunden bis eine Minute.
 */
import fs from "node:fs";
import path from "node:path";

import { flach } from "./ausgabe";
import { fuehreLaufAus, kennzahlen, ladeRohdaten, STANDARD, type Kennzahlen, type ModellParameter } from "./kern";
import { schreibeXlsx, zeilenAusObjekten } from "./xlsx";

function arg(name: string): string | null {
  const i = process.argv.indexOf(name);
  return i >= 0 ? (process.argv[i + 1] ?? null) : null;
}

type Szenario = { name: string; text: string; p: Partial<ModellParameter> };

const ALT: Szenario = { name: "alt", text: "heutiges Spiel: Vertragsende bringt den Verkaufswert, KI wie bisher, Verkauf an den Markt", p: {} };
const FREI_OHNE: Szenario = { name: "frei-ohne-KI", text: "Vertragsende ablösefrei, KI unverändert (der Befund aus Version 1)", p: { vertragsende: "frei" } };
const FREI_KI: Szenario = { name: "frei+KI", text: "ablösefrei plus neue KI (früh verlängern/listen, Kader 13–15, Sparzwang), Verkauf noch an den Markt", p: { vertragsende: "frei", ki: "neu" } };
const NEU: Szenario = { name: "neu", text: "ablösefrei, neue KI, Richtpreis und Gebote zwischen den Teams, Handgeld", p: { vertragsende: "frei", ki: "neu", preis: "neu", handgeld: true } };

const SAETZE: Record<string, { szenarien: Szenario[]; faktoren: number[] }> = {
  probe: { szenarien: [ALT, FREI_OHNE, FREI_KI, NEU], faktoren: [0.82, 1.0, 1.24] },
  lang: { szenarien: [ALT, NEU], faktoren: [1.0] },
  hebel: {
    szenarien: [
      NEU,
      { name: "neu+Einnahmen+5%", text: "neu, Ticket- und Marketing-Grundwerte +5 %", p: { ...NEU.p, hebelEinnahmen: 1.05 } },
      { name: "neu+Topf+4%", text: "neu, Sponsor-Topf +4 % (Faktor-Aufschlag)", p: { ...NEU.p, hebelTopf: 1.04 } },
      { name: "neu+Topf+8%", text: "neu, Sponsor-Topf +8 %", p: { ...NEU.p, hebelTopf: 1.08 } },
      { name: "neu+Gehalt-5%", text: "neu, Gehaltsforderungen −5 %", p: { ...NEU.p, hebelGehalt: 0.95 } },
      { name: "neu+Pool-50%", text: "neu, freie Spieler im Pool zu 50 % des Marktwerts", p: { ...NEU.p, kaufAufschlag: 0.5 } },
      { name: "neu-ohne-Handgeld", text: "neu, Handgeld aus", p: { ...NEU.p, handgeld: false } },
      { name: "neu+Pool-frei", text: "neu, Pool ablösefrei (nur Handgeld)", p: { ...NEU.p, poolPreis: "frei" } },
    ],
    faktoren: [1.0, 0.82],
  },
};

const satz = SAETZE[arg("--satz") ?? "probe"];
if (!satz) throw new Error("Satz unbekannt");
const saisons = Number(arg("--saisons") ?? (arg("--satz") === "lang" ? 5 : 3));
const laeufe = Number(arg("--laeufe") ?? 10);
const ausgabe = path.resolve(arg("--out") ?? "outputs/wirtschafts-modell/szenarien");
const roh = ladeRohdaten();

type Zeile = { szenario: string; faktor: number; saison: number } & Record<string, number | string | null>;
const zeilen: Zeile[] = [];
const t0 = Date.now();
for (const sz of satz.szenarien) {
  for (const f of satz.faktoren) {
    const alle: Kennzahlen[][] = [];
    for (let i = 0; i < laeufe; i += 1) {
      const p: ModellParameter = { ...STANDARD, ...sz.p, seed: 100 + i, saisons, faktoren: [f] };
      alle.push(kennzahlen(fuehreLaufAus(p, roh)));
    }
    for (let s = 0; s < saisons; s += 1) {
      const flachL = alle.map((l) => flach(l[s] as unknown as Record<string, unknown>));
      const z: Zeile = { szenario: sz.name, faktor: f, saison: s + 1 };
      for (const k of Object.keys(flachL[0]!)) {
        if (k === "saison" || k === "faktor") continue;
        const v = flachL.map((x) => x[k]).filter((x): x is number => typeof x === "number");
        z[k] = v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 100) / 100 : null;
      }
      zeilen.push(z);
    }
  }
}

// ── Zielbaender (Vorschlag, Konzept 8a/8c/11b und Chris 18.12.) ─────────────────────────────────
type Band = { name: string; text: string; pruefe: (z: Zeile) => boolean | null };
const n = (z: Zeile, k: string) => (typeof z[k] === "number" ? (z[k] as number) : null);
const BAENDER: Band[] = [
  {
    name: "Vermögen", text: "Liga-Vermögen je Saison: bei 1,0 zwischen −2 und +1 %, bei 0,82 zwischen −6 und −1 %, bei 1,24 zwischen +1 und +6 %",
    pruefe: (z) => {
      const v = n(z, "veraenderungProzent");
      if (v == null) return null;
      return z.faktor === 1 ? v >= -2 && v <= 1 : z.faktor < 1 ? v >= -6 && v <= -1 : v >= 1 && v <= 6;
    },
  },
  { name: "Notkredit", text: "Teams im Notkredit: höchstens 4 von 40 bei 1,0 und 1,24, höchstens 10 bei 0,82", pruefe: (z) => (n(z, "teamsMitNotkredit") ?? 99) <= (z.faktor < 1 ? 10 : 4) },
  { name: "Kasse", text: "Kasse Median je Team mindestens 15 C", pruefe: (z) => (n(z, "kasseMedian") ?? 0) >= 15 },
  { name: "Kader", text: "höchstens 4 Teams (10 %) außerhalb von 13 bis 15 Spielern", pruefe: (z) => (n(z, "teamsKaderAusserhalb13bis15") ?? 99) <= 4 },
  { name: "Ablöse÷MW", text: "Ø Ablöse ÷ Marktwert zwischen 0,90 und 1,30 (nur wo es Ablösen gibt)", pruefe: (z) => (n(z, "abloesen.zuMw") == null ? null : n(z, "abloesen.zuMw")! >= 0.9 && n(z, "abloesen.zuMw")! <= 1.3) },
  { name: "Mittelfeld", text: "mindestens 90 % der Ablösen im Mittelfeld zwischen 0,6 und 1,5 × MW", pruefe: (z) => (n(z, "abloesen.mittelfeldImBand") == null ? null : n(z, "abloesen.mittelfeldImBand")! >= 0.9) },
  { name: "Entwicklung", text: "Liga-Schnitt Netto-Entwicklung zwischen −1 und +1, kein Spieler über +20", pruefe: (z) => (n(z, "entwicklung.nettoMittel") == null ? null : Math.abs(n(z, "entwicklung.nettoMittel")!) <= 1 && (n(z, "entwicklung.max") ?? 0) <= 20) },
];

const fmt = (x: number | string | null | undefined, d = 1) => (x == null ? "–" : typeof x === "number" ? x.toFixed(d) : String(x));
const mark = (b: boolean | null) => (b == null ? "·" : b ? "✓" : "✗");
const md: string[] = [];
md.push(`# Wirtschafts-Modell, Szenarien (Satz ${arg("--satz") ?? "probe"})`, "");
md.push(`${laeufe} Läufe je Zeile (Seeds 100 bis ${99 + laeufe}), ${saisons} Saisons, Mittelwerte. Rechenzeit ${((Date.now() - t0) / 1000).toFixed(0)} s. **Modellzahlen, keine Messung am Spiel.**`, "");
md.push("## Szenarien", "", ...satz.szenarien.map((s) => `- **${s.name}**: ${s.text}`), "");
md.push("## Ergebnis je Saison", "");
md.push("| Szenario | Faktor | Saison | Vermögen | Änd. % | Kasse Σ | Kasse Median | Notkredit | Kader Ø | außerh. 13–15 | Ablösen | Ablöse÷MW | Ablöse÷Richtpreis | Mittelfeld im Band | Handgeld Σ | frei gekauft | Netto Ø | Spitze Top-10 |");
md.push("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
for (const z of zeilen) {
  md.push(`| ${z.szenario} | ${z.faktor} | ${z.saison} | ${fmt(n(z, "ligaVermoegen"), 0)} | ${fmt(n(z, "veraenderungProzent"), 1)} | ${fmt(n(z, "kasseSumme"), 0)} | ${fmt(n(z, "kasseMedian"), 0)} | ${fmt(n(z, "teamsMitNotkredit"), 1)} | ${fmt(n(z, "kaderMittel"), 1)} | ${fmt(n(z, "teamsKaderAusserhalb13bis15"), 1)} | ${fmt(n(z, "abloesen.n"), 0)} | ${fmt(n(z, "abloesen.zuMw"), 2)} | ${fmt(n(z, "abloesen.zuRichtpreis"), 2)} | ${fmt(n(z, "abloesen.mittelfeldImBand"), 2)} | ${fmt(n(z, "handgeldSumme"), 0)} | ${fmt(n(z, "abloesefreiKaeufe"), 0)} | ${fmt(n(z, "entwicklung.nettoMittel"), 2)} | ${fmt(n(z, "entwicklung.top10Mittel"), 1)} |`);
}
md.push("", "## Zielbänder (Vorschlag)", "", ...BAENDER.map((b) => `- **${b.name}**: ${b.text}`), "");
md.push("| Szenario | Faktor | Saison | " + BAENDER.map((b) => b.name).join(" | ") + " |", "| --- | --- | --- | " + BAENDER.map(() => "---").join(" | ") + " |");
for (const z of zeilen) md.push(`| ${z.szenario} | ${z.faktor} | ${z.saison} | ${BAENDER.map((b) => mark(b.pruefe(z))).join(" | ")} |`);
md.push("", "✓ im Band, ✗ außerhalb, · nicht anwendbar (keine Ablösen oder keine Vorsaison).", "");

fs.mkdirSync(ausgabe, { recursive: true });
fs.writeFileSync(path.join(ausgabe, "bericht.md"), md.join("\n"));
fs.writeFileSync(path.join(ausgabe, "szenarien.json"), JSON.stringify({ laeufe, saisons, zeilen }, null, 2));
schreibeXlsx(path.join(ausgabe, "szenarien.xlsx"), [
  { name: "Szenarien", ...zeilenAusObjekten(zeilen as unknown as Array<Record<string, unknown>>) },
  { name: "Zielbänder", kopf: ["Band", "Beschreibung"], zeilen: BAENDER.map((b) => [b.name, b.text]) },
  {
    name: "Band-Pruefung",
    kopf: ["Szenario", "Faktor", "Saison", ...BAENDER.map((b) => b.name)],
    zeilen: zeilen.map((z) => [z.szenario, z.faktor, z.saison, ...BAENDER.map((b) => mark(b.pruefe(z)))]),
  },
]);
console.log(md.join("\n"));
