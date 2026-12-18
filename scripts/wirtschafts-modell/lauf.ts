/**
 * Aufruf des schnellen Wirtschafts-Modells (Kern: `kern.ts`, Doku: `docs/design/wirtschafts-modell-19-12.md`).
 *
 *   npx tsx scripts/wirtschafts-modell/lauf.ts [--saisons 3] [--faktor 1.0 | --faktoren 1.0,0.82,1.24 | --faktor wuerfel]
 *       [--laeufe 1] [--seed 1] [--vertragsende vk|frei] [--kauf-aufschlag 1.0] [--ohne-mitte] [--out ordner] [--stumm]
 *
 * Schreibt je Lauf nach `<out>/lauf-<seed>/`: `teams-saisons.csv`, `transfers.csv`, `kennzahlen.json`; dazu `<out>/bericht.md`.
 * Standard fuer `--out`: `outputs/wirtschafts-modell` (nicht im Repo). Ein Lauf mit 3 Saisons dauert wenige Sekunden.
 */
import fs from "node:fs";
import path from "node:path";

import { erzeugeWelt, fuehreLaufAus, kennzahlen, ladeRohdaten, startStand, STANDARD, type Kennzahlen, type ModellParameter, type Vertragsende } from "./kern";

function arg(name: string): string | null {
  const i = process.argv.indexOf(name);
  return i >= 0 ? (process.argv[i + 1] ?? null) : null;
}
const hat = (name: string) => process.argv.includes(name);

function csv(zeilen: Array<Record<string, unknown>>): string {
  if (zeilen.length === 0) return "";
  const kopf = Object.keys(zeilen[0]!);
  const wert = (v: unknown) => (v == null ? "" : typeof v === "string" && /[",;\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : String(v));
  return [kopf.join(","), ...zeilen.map((z) => kopf.map((k) => wert(z[k])).join(","))].join("\n") + "\n";
}

const f = arg("--faktor");
const fs2 = arg("--faktoren");
const faktoren: number[] | null = fs2 ? fs2.split(",").map(Number) : f === "wuerfel" ? null : [f ? Number(f) : 1];
const ve = (arg("--vertragsende") ?? "vk") as Vertragsende;
const laeufe = Number(arg("--laeufe") ?? 1);
const seed0 = Number(arg("--seed") ?? 1);
const ausgabe = path.resolve(arg("--out") ?? "outputs/wirtschafts-modell");
const roh = ladeRohdaten();

const alle: Array<{ seed: number; k: Kennzahlen[] }> = [];
const t0 = Date.now();
for (let i = 0; i < laeufe; i += 1) {
  const p: ModellParameter = {
    ...STANDARD,
    seed: seed0 + i,
    saisons: Number(arg("--saisons") ?? STANDARD.saisons),
    faktoren,
    vertragsende: ve,
    kaufAufschlag: Number(arg("--kauf-aufschlag") ?? STANDARD.kaufAufschlag),
    mitteFenster: !hat("--ohne-mitte"),
  };
  const w = fuehreLaufAus(p, roh);
  const k = kennzahlen(w);
  alle.push({ seed: p.seed, k });
  const ordner = path.join(ausgabe, `lauf-${p.seed}`);
  fs.mkdirSync(ordner, { recursive: true });
  fs.writeFileSync(path.join(ordner, "teams-saisons.csv"), csv(w.saisonZeilen));
  fs.writeFileSync(path.join(ordner, "transfers.csv"), csv(w.transfers));
  fs.writeFileSync(path.join(ordner, "kennzahlen.json"), JSON.stringify({ parameter: p, kennzahlen: k }, null, 2));
  if (!hat("--stumm") && i === 0) {
    const s = startStand(erzeugeWelt(p, roh));
    console.log(`Start nach Draft (Mittel je Team): Kader ${s.kader.toFixed(1)}, Kasse ${s.kasse.toFixed(1)}, Gehalt ${s.gehalt.toFixed(1)}, Kader-MW ${s.kaderMw.toFixed(1)}, Staerke ${s.staerke.toFixed(1)}  (Live-Abbild CF1: 13,7 / 62 / 75,6 / 280)`);
  }
}

// Mittel ueber die Laeufe je Saison
const mittel = (f2: (k: Kennzahlen) => number | null, saison: number) => {
  const l = alle.map((a) => a.k[saison - 1]).filter((x): x is Kennzahlen => !!x).map(f2).filter((x): x is number => x != null);
  return l.length ? l.reduce((a, b) => a + b, 0) / l.length : null;
};
const fmt = (x: number | null, d = 1) => (x == null ? "-" : x.toFixed(d));
const saisons = alle[0]?.k.length ?? 0;
const kopf = `| Saison | Faktor | Liga-Vermögen | Änderung % | Kasse Σ | Kader-MW Σ | Schuld Σ | Teams Notkredit | Kasse Median (min / max) | Einnahmen Ø | Gehalt Ø | Saldo Ø | VK/MW |`;
const zeilen: string[] = [kopf, "|" + " --- |".repeat(13)];
for (let s = 1; s <= saisons; s += 1) {
  zeilen.push(
    `| ${s} | ${fmt(mittel((k) => k.faktor, s), 2)} | ${fmt(mittel((k) => k.ligaVermoegen, s), 0)} | ${fmt(mittel((k) => k.veraenderungProzent, s), 2)} | ${fmt(mittel((k) => k.kasseSumme, s), 0)} | ${fmt(mittel((k) => k.kaderMwSumme, s), 0)} | ${fmt(mittel((k) => k.schuldSumme, s), 0)} | ${fmt(mittel((k) => k.teamsMitNotkredit, s), 1)} | ${fmt(mittel((k) => k.kasseMedian, s), 0)} (${fmt(mittel((k) => k.kasseMin, s), 0)} / ${fmt(mittel((k) => k.kasseMax, s), 0)}) | ${fmt(mittel((k) => k.einnahmenMittel, s))} | ${fmt(mittel((k) => k.gehaltMittel, s))} | ${fmt(mittel((k) => k.saldoMittel, s))} | ${fmt(mittel((k) => k.vkZuMw, s), 2)} |`,
  );
}
const angebote: string[] = ["| Saison | Fenster | Verkäufe | gut | schlecht | VK/MW |", "| --- | --- | --- | --- | --- | --- |"];
for (let s = 1; s <= saisons; s += 1) {
  for (const fe of ["start", "mitte", "ende"] as const) {
    angebote.push(`| ${s} | ${fe} | ${fmt(mittel((k) => k.angebote[fe].n, s), 0)} | ${fmt(mittel((k) => k.angebote[fe].gut, s), 0)} | ${fmt(mittel((k) => k.angebote[fe].schlecht, s), 0)} | ${fmt(mittel((k) => k.angebote[fe].vkZuMw, s), 2)} |`);
  }
}
const bericht = [
  `# Wirtschafts-Modell, Lauf`,
  ``,
  `Läufe ${laeufe} (Seeds ${seed0} bis ${seed0 + laeufe - 1}), ${saisons} Saisons, Faktor ${faktoren ? faktoren.join(", ") : "gewürfelt"}, Vertragsende ${ve}. Rechenzeit ${((Date.now() - t0) / 1000).toFixed(1)} s.`,
  ``,
  `## Liga und Kassen (Mittel über die Läufe)`,
  ``,
  ...zeilen,
  ``,
  `## Angebote je Fenster (Verkäufe an den Markt, Preis gegen Marktwert)`,
  ``,
  ...angebote,
  ``,
].join("\n");
fs.mkdirSync(ausgabe, { recursive: true });
fs.writeFileSync(path.join(ausgabe, "bericht.md"), bericht);
if (!hat("--stumm")) console.log(bericht);
