/**
 * Szenarien-Matrix des Wirtschafts-Modells: mehrere Einstellungen mal Faktoren mal Saatstaemme, gemittelt, gegen Zielbaender geprueft.
 *
 *   npx tsx scripts/wirtschafts-modell/szenarien.ts [--saisons 3] [--laeufe 10] [--out ordner] [--satz probe|hebel|lang]
 *
 * W0b (19.12.): weitere Saetze `entwicklung` (freie Entwicklung ohne die Grenzen ±16), `topf` (Rueckfederung und Aufschlag bei schlechtem Faktor), `ausland` (Geldfluss der Schatten-Kontinente), `regel` (ablösefrei nur bei ausgelaufenem Vertrag).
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

/** Neue Welt (v2 `neu`) mit der Entwicklung, die W0b empfiehlt: ohne Grenzen, Top-10 etwa +15, Potenzial-gebunden, Liga-Schnitt 0, Marktwert nach Rang, Marktwert-Reaktion wie in der echten Rang-Rechnung (Netto ÷ 7). */
const ENTW_EMPFEHLUNG: Partial<ModellParameter> = { entwicklung: "frei", spreizung: 1.15, potenzialBindung: 1, schnittZiel: 0, mwModus: "rang", nettoProRating: 7 };
const NEU_B: Szenario = { name: "neu+Entwicklung", text: "Basis der Regel-Sätze: neu mit der empfohlenen freien Entwicklung (Top-10 etwa +15, Netto ÷ 7)", p: { ...NEU.p, ...ENTW_EMPFEHLUNG } };
const neuMit = (name: string, text: string, p: Partial<ModellParameter>): Szenario => ({ name, text, p: { ...NEU_B.p, ...p } });

/** Paket Z7 (PM-Entscheidung 19.12.): Topf +12 %, Rückfederung sofort 50 %, Ausland 0,25, Spreizung 1,4. Basis des Satzes `handel`. */
const Z7: Partial<ModellParameter> = { hebelTopf: 1.12, rueckfederung: 0.5, rueckModus: "sofort", auslandChance: 0.25, spreizung: 1.4 };

const SAETZE: Record<string, { szenarien: Szenario[]; faktoren: number[]; folgen?: number[][] }> = {
  entwicklung: {
    szenarien: [
      { name: "E0 heute", text: "Entwicklung wie Version 1/2 (Grenzen −18/+20, Netto ÷ 12): die Vorgabe aus den Läufen davor", p: { ...NEU.p } },
      { name: "E1 heute, echte Reaktion", text: "wie heute, aber Marktwert reagiert wie in der echten Rang-Rechnung (Netto ÷ 7, Marktwert nach Rang)", p: { ...NEU.p, nettoProRating: 7, mwModus: "rang" } },
      { name: "E2 frei Top +15", text: "frei, Spreizung 1,15 (Top-10 etwa +15), Potenzial-gebunden, Liga-Schnitt 0", p: { ...NEU.p, ...ENTW_EMPFEHLUNG } },
      { name: "E3 frei Top +25", text: "frei, Spreizung 1,9 (Top-10 etwa +25), Potenzial-gebunden", p: { ...NEU.p, ...ENTW_EMPFEHLUNG, spreizung: 1.9 } },
      { name: "E4 frei Top +35", text: "frei, Spreizung 2,6 (Top-10 etwa +35), Potenzial-gebunden", p: { ...NEU.p, ...ENTW_EMPFEHLUNG, spreizung: 2.6 } },
      { name: "E5 +25, Absturz ×1,5", text: "wie E3, aber Abstürze 1,5-fach (Absturz-Spitze etwa −35)", p: { ...NEU.p, ...ENTW_EMPFEHLUNG, spreizung: 1.9, absturz: 1.5 } },
      { name: "E6 +25 ohne Potenzial", text: "wie E3, aber ohne Potenzial-Bindung (Wachstum hängt nur an der Leistung)", p: { ...NEU.p, ...ENTW_EMPFEHLUNG, spreizung: 1.9, potenzialBindung: 0 } },
      { name: "E7 +25 ohne Nachziehen", text: "wie E3, aber Liga-Schnitt wird nicht auf 0 gezogen (zeigt den Drift durch die Potenzial-Decke)", p: { ...NEU.p, ...ENTW_EMPFEHLUNG, spreizung: 1.9, schnittZiel: null } },
    ],
    faktoren: [1.0],
  },
  topf: {
    szenarien: [
      neuMit("T0 keiner", "Basis neu+Entwicklung, kein Topf-Hebel", {}),
      neuMit("T1 Aufschlag +4 %", "Topf immer +4 %", { hebelTopf: 1.04 }),
      neuMit("T2 Aufschlag +8 %", "Topf immer +8 %", { hebelTopf: 1.08 }),
      neuMit("T3 Aufschlag nur schlecht +8 %", "Topf +8 % nur in Jahren mit F unter 1", { topfAufschlagSchlecht: 0.08 }),
      neuMit("T4 Rückfederung sofort 50 %", "bei F unter 1 fließt die Hälfte des Fehlbetrags (1 − F) im selben Jahr zurück", { rueckfederung: 0.5, rueckModus: "sofort" }),
      neuMit("T5 Boden F = 1", "bei F unter 1 gilt F = 1 (Rückfederung sofort 100 %)", { rueckfederung: 1, rueckModus: "sofort" }),
      neuMit("T6 Rückfederung Folgejahr 50 %", "die Hälfte des Fehlbetrags kommt im Jahr danach als Zuschlag auf den Topf", { rueckfederung: 0.5, rueckModus: "folgejahr" }),
      neuMit("T7 +4 % und Rückfederung 50 %", "Topf immer +4 % und Rückfederung sofort 50 %", { hebelTopf: 1.04, rueckfederung: 0.5, rueckModus: "sofort" }),
      neuMit("T8 +4 % und Ausland 0,5", "Topf immer +4 % und Auslandsverkäufe (Chance 0,5 je gelistetem Spieler und Fenster)", { hebelTopf: 1.04, auslandChance: 0.5 }),
    ],
    faktoren: [1.0, 0.82],
    folgen: [[1.0, 0.82, 1.0, 1.0, 1.0], [1.0, 0.82, 0.82, 1.0, 1.0], [1.0, 1.24, 0.82, 1.0, 1.0]],
  },
  ausland: {
    szenarien: [
      neuMit("A0 kein Ausland", "Basis neu+Entwicklung", {}),
      neuMit("A1 Ausland 0,25", "gelistete Spieler gehen mit Chance 0,25 je Fenster ins Ausland (stark ×1,15, schwach ×0,80)", { auslandChance: 0.25 }),
      neuMit("A2 Ausland 0,5", "Chance 0,5", { auslandChance: 0.5 }),
      neuMit("A3 Ausland 0,5, alle schwach", "Chance 0,5, aber beide Kontinente zahlen ×0,80 (schlechter Auslandsmarkt)", { auslandChance: 0.5, auslandStark: 0.8 }),
      neuMit("A4 Ausland 0,5 + Topf +4 %", "Chance 0,5 und Topf +4 %", { auslandChance: 0.5, hebelTopf: 1.04 }),
    ],
    faktoren: [1.0, 0.82],
  },
  ziel: {
    szenarien: [
      neuMit("Z1 Topf +8 %", "Topf immer +8 %", { hebelTopf: 1.08 }),
      neuMit("Z2 Topf +12 %", "Topf immer +12 %", { hebelTopf: 1.12 }),
      neuMit("Z3 Topf +15 %", "Topf immer +15 %", { hebelTopf: 1.15 }),
      neuMit("Z4 Topf +8 % und Ausland 0,5", "Topf +8 % und Auslandsverkäufe (Chance 0,5)", { hebelTopf: 1.08, auslandChance: 0.5 }),
      neuMit("Z5 Topf +12 % und Ausland 0,25", "Topf +12 % und Auslandsverkäufe (Chance 0,25)", { hebelTopf: 1.12, auslandChance: 0.25 }),
      neuMit("Z6 Topf +8 %, Boden F=1, Ausland 0,5", "Topf +8 %, bei schlechtem Faktor Boden F = 1, Ausland 0,5", { hebelTopf: 1.08, rueckfederung: 1, rueckModus: "sofort", auslandChance: 0.5 }),
      neuMit("Z7 Topf +12 %, Boden 50 %, Ausland 0,25", "Topf +12 %, Rückfederung sofort 50 %, Ausland 0,25", { hebelTopf: 1.12, rueckfederung: 0.5, rueckModus: "sofort", auslandChance: 0.25 }),
    ],
    faktoren: [1.0, 0.82, 1.24],
  },
  handel: {
    szenarien: [
      neuMit("H0 Z7 (V2-Markt)", "Paket Z7 mit dem Markt von Version 2 (Richtpreis, 2 Gebote je Team), Basis zum Vergleich", { ...Z7 }),
      neuMit("H1 Käufer-Bewertung 8c", "Z7 plus Transferliste (3), Abgabedruck, Kader-Bedarf, Gelegenheitskauf, Eifer 0,35/0,80, Nebel, 3 Gebotsrunden", { ...Z7, kaeufer: "8c", marktRunden: 3 }),
      neuMit("H2 8c, tiefster Abschlag", "H1, aber Abgabedruck und Vertragsfaktor werden nicht multipliziert, nur der tiefere zählt", { ...Z7, kaeufer: "8c", marktRunden: 3, abgabeStapel: "tief" }),
      neuMit("H3 8c + Tausch-Budget 1,0", "H1, der erwartete Erlös der eigenen Liste zählt voll als Kaufbudget", { ...Z7, kaeufer: "8c", marktRunden: 3, tauschBudget: 1 }),
      neuMit("H4 8c, 5 Runden (Empfehlung)", "H1 mit fünf Gebotsrunden je Fenster; Standard von `kaeufer=8c`", { ...Z7, kaeufer: "8c", marktRunden: 5 }),
      neuMit("H5 8c + Top-6 gegen Aufpreis", "H1, Rang 3 bis 6 im Kader sind gegen Aufpreis zu haben", { ...Z7, kaeufer: "8c", marktRunden: 3, topSechsHandel: true }),
      neuMit("H6 8c ohne Ausland", "H1 ohne Auslandsverkäufe (zeigt, ob das Ausland dem Handel Spieler wegnimmt)", { ...Z7, kaeufer: "8c", marktRunden: 3, auslandChance: 0 }),
      neuMit("H7 8c + 5 Runden + Tausch 1,0", "H4 und H3 zusammen", { ...Z7, kaeufer: "8c", marktRunden: 5, tauschBudget: 1 }),
      neuMit("H8 H7 + tiefster Abschlag", "H7 mit nur dem tieferen Abschlag (Ablöse÷MW näher an 1)", { ...Z7, kaeufer: "8c", marktRunden: 5, tauschBudget: 1, abgabeStapel: "tief" }),
      neuMit("H9 8c + 8 Runden", "H1 mit acht Gebotsrunden", { ...Z7, kaeufer: "8c", marktRunden: 8 }),
    ],
    faktoren: [1.0, 0.82, 1.24],
  },
  gehaltskurve: {
    szenarien: [
      neuMit("K0 ohne Kurve", "Basis neu+Entwicklung, Gehalt wie heute (flach: Spitze ÷ MW etwa 0,26, unten 0,33)", {}),
      neuMit("K1 Kurve halb", "Gehaltskurve L1 mit halber Stärke", { gehaltsKurve: 0.5 }),
      neuMit("K2 Kurve L1", "Gehaltskurve L1 voll (unten ×0,92 … oberste 2 % ×1,30, Summe gleich)", { gehaltsKurve: 1 }),
      neuMit("K3 Kurve L1 + Topf +8 %", "L1 voll und Topf +8 %", { gehaltsKurve: 1, hebelTopf: 1.08 }),
      { name: "K4 heute ohne Kurve", text: "heutiges Spiel (Vertragsende mit Verkaufswert), Entwicklung wie empfohlen, ohne Kurve", p: { ...ENTW_EMPFEHLUNG } },
      { name: "K5 heute mit Kurve L1", text: "heutiges Spiel mit Kurve L1", p: { ...ENTW_EMPFEHLUNG, gehaltsKurve: 1 } },
    ],
    faktoren: [1.0, 0.82],
  },
  vertrag: {
    szenarien: [
      neuMit("V0 kein Laufzeit-Rabatt", "Gehalt hängt nur am Marktwert, Laufzeit macht nicht pauschal billiger (Football-Manager-Art)", { laufzeitRabatt: 0 }),
      neuMit("V1 halber Rabatt", "halber heutiger Laufzeit-Rabatt (5 Jahre etwa −14 %)", { laufzeitRabatt: 0.5 }),
      neuMit("V2 heutiger Rabatt", "heutige mittlere Faktoren (5 Jahre −28 %, 4: −20 %, 3: −13 %, 2: −5,5 %)", { laufzeitRabatt: 1 }),
    ],
    faktoren: [1.0, 0.82],
  },
  regel: {
    szenarien: [
      { name: "R0 heute", text: "heutiges Spiel (Vertragsende bringt den Verkaufswert), Entwicklung wie empfohlen", p: { ...ENTW_EMPFEHLUNG } },
      neuMit("R1 ablösefrei nur ausgelaufen", "Vertragsende ablösefrei; freie Spieler aus dem Pool kosten Marktwert (die Regel)", { poolPreis: "mw" }),
      neuMit("R2 alle Freien ablösefrei", "auch der übrige Pool ist ablösefrei (nur Handgeld)", { poolPreis: "frei" }),
      neuMit("R3 ablösefrei ausgelaufen, ohne Handgeld", "wie R1, aber ohne Handgeld", { handgeld: false }),
      neuMit("R4 R1 + Ausland 0,5 + Topf +4 %", "die Regel mit beiden Geldquellen", { auslandChance: 0.5, hebelTopf: 1.04 }),
    ],
    faktoren: [1.0, 0.82],
  },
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
const saisons = Number(arg("--saisons") ?? (["lang", "entwicklung", "topf", "ausland", "regel", "vertrag", "ziel", "gehaltskurve", "handel"].includes(arg("--satz") ?? "") ? 5 : 3));
const laeufe = Number(arg("--laeufe") ?? 10);
const ausgabe = path.resolve(arg("--out") ?? "outputs/wirtschafts-modell/szenarien");
const roh = ladeRohdaten();

type Zeile = { szenario: string; faktor: number; folge: string; saison: number } & Record<string, number | string | null>;
const zeilen: Zeile[] = [];
const t0 = Date.now();
const laeufeFaktoren: number[][] = [...satz.faktoren.map((f) => [f]), ...(satz.folgen ?? [])];
for (const sz of satz.szenarien) {
  for (const fl of laeufeFaktoren) {
    const alle: Kennzahlen[][] = [];
    for (let i = 0; i < laeufe; i += 1) {
      const p: ModellParameter = { ...STANDARD, ...sz.p, seed: 100 + i, saisons, faktoren: fl };
      alle.push(kennzahlen(fuehreLaufAus(p, roh)));
    }
    for (let s = 0; s < saisons; s += 1) {
      const flachL = alle.map((l) => flach(l[s] as unknown as Record<string, unknown>));
      const z: Zeile = { szenario: sz.name, faktor: fl[Math.min(s, fl.length - 1)]!, folge: fl.length > 1 ? fl.join("/") : "", saison: s + 1 };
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
  { name: "Entwicklung", text: "Liga-Schnitt Netto-Entwicklung zwischen −1 und +1 (die alte Grenze „kein Spieler über +20“ gilt in W0b nicht mehr)", pruefe: (z) => (n(z, "entwicklung.nettoMittel") == null ? null : Math.abs(n(z, "entwicklung.nettoMittel")!) <= 1) },
  { name: "Spitze", text: "Top-10-Mittel der Netto-Entwicklung zwischen +12 und +18 (Chris: Top etwa +15)", pruefe: (z) => (n(z, "entwicklung.top10Mittel") == null ? null : n(z, "entwicklung.top10Mittel")! >= 12 && n(z, "entwicklung.top10Mittel")! <= 18) },
  { name: "Handel", text: "Vorschlag: mindestens 120 Spielerwechsel je Saison in der Liga (rund 3 je Team), davon mindestens 30 zwischen den 40 Teams", pruefe: (z) => (n(z, "handel.wechsel") == null ? null : n(z, "handel.wechsel")! >= 120 && (n(z, "handel.zwischenTeams") ?? 0) >= 30) },
];

const fmt = (x: number | string | null | undefined, d = 1) => (x == null ? "–" : typeof x === "number" ? x.toFixed(d) : String(x));
const mark = (b: boolean | null) => (b == null ? "·" : b ? "✓" : "✗");
const md: string[] = [];
md.push(`# Wirtschafts-Modell, Szenarien (Satz ${arg("--satz") ?? "probe"})`, "");
md.push(`${laeufe} Läufe je Zeile (Seeds 100 bis ${99 + laeufe}), ${saisons} Saisons, Mittelwerte. Rechenzeit ${((Date.now() - t0) / 1000).toFixed(0)} s. **Modellzahlen, keine Messung am Spiel.**`, "");
md.push("## Szenarien", "", ...satz.szenarien.map((s) => `- **${s.name}**: ${s.text}`), "");
md.push("## Ergebnis je Saison (Geld und Handel)", "");
md.push("| Szenario | Faktor (Folge) | Saison | Vermögen | Änd. % | Kasse Σ | Kasse Median | Notkredit | Kader Ø | außerh. 13–15 | Wechsel | davon zw. Teams | Ausland (Σ C) | Pool-Käufe | Ablöse÷MW | Handgeld Σ |");
md.push("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
for (const z of zeilen) {
  md.push(`| ${z.szenario} | ${z.faktor}${z.folge ? ` (${z.folge})` : ""} | ${z.saison} | ${fmt(n(z, "ligaVermoegen"), 0)} | ${fmt(n(z, "veraenderungProzent"), 1)} | ${fmt(n(z, "kasseSumme"), 0)} | ${fmt(n(z, "kasseMedian"), 0)} | ${fmt(n(z, "teamsMitNotkredit"), 1)} | ${fmt(n(z, "kaderMittel"), 1)} | ${fmt(n(z, "teamsKaderAusserhalb13bis15"), 1)} | ${fmt(n(z, "handel.wechsel"), 0)} | ${fmt(n(z, "handel.zwischenTeams"), 0)} | ${fmt(n(z, "handel.ausland"), 0)} (${fmt(n(z, "handel.auslandSumme"), 0)}) | ${fmt(n(z, "handel.poolKaeufe"), 0)} | ${fmt(n(z, "abloesen.zuMw"), 2)} | ${fmt(n(z, "handgeldSumme"), 0)} |`);
}
md.push("", "## Entwicklung und Marktwert je Saison", "");
md.push("| Szenario | Faktor (Folge) | Saison | Netto Ø | Spitze Top-10 | Absturz Flop-10 | Max | Min | über +20 | unter −20 | Stufenwechsel % | ≥2 Stufen auf % | ≥2 Stufen ab % | MW-Änd. Kader % | Luft zum Potenzial | Gehalt Ø | Einnahmen Ø | Saldo Ø | Gini Vermögen | Spreizung max/min |");
md.push("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
for (const z of zeilen) {
  md.push(`| ${z.szenario} | ${z.faktor}${z.folge ? ` (${z.folge})` : ""} | ${z.saison} | ${fmt(n(z, "entwicklung.nettoMittel"), 2)} | ${fmt(n(z, "entwicklung.top10Mittel"), 1)} | ${fmt(n(z, "entwicklung.flop10Mittel"), 1)} | ${fmt(n(z, "entwicklung.max"), 1)} | ${fmt(n(z, "entwicklung.min"), 1)} | ${fmt(n(z, "entwicklung.ueber20"), 1)} | ${fmt(n(z, "entwicklung.unter20"), 1)} | ${fmt(n(z, "entwicklung.stufenwechsel"), 1)} | ${fmt(n(z, "entwicklung.stufeHoch2"), 1)} | ${fmt(n(z, "entwicklung.stufeRunter2"), 1)} | ${fmt(n(z, "entwicklung.mwAenderungProzent"), 2)} | ${fmt(n(z, "entwicklung.luftMittel"), 1)} | ${fmt(n(z, "gehaltMittel"), 1)} | ${fmt(n(z, "einnahmenMittel"), 1)} | ${fmt(n(z, "saldoMittel"), 1)} | ${fmt(n(z, "gini"), 2)} | ${fmt(n(z, "vermoegenSpreizung"), 1)} |`);
}
md.push("", "## Gehalt, Verteilung und Luxussteuer-Näherung je Saison", "");
md.push("| Szenario | Faktor (Folge) | Saison | Gehalt÷MW Spitze (oberste 5 %) | Gehalt÷MW unteres Viertel | Gehalt÷MW alle | Teamgehalt max | Teamgehalt min | Gini Teamgehalt | Linie 1 (Ø) | Teams über Linie 1 | Teams über Linie 2 | Abgabe Σ | Sponsor Ø | Gini Vermögen | Notkredit |");
md.push("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
for (const z of zeilen) {
  md.push(`| ${z.szenario} | ${z.faktor}${z.folge ? ` (${z.folge})` : ""} | ${z.saison} | ${fmt(n(z, "gehalt.spitzeJeMw"), 3)} | ${fmt(n(z, "gehalt.untenJeMw"), 3)} | ${fmt(n(z, "gehalt.alleJeMw"), 3)} | ${fmt(n(z, "gehalt.teamMax"), 1)} | ${fmt(n(z, "gehalt.teamMin"), 1)} | ${fmt(n(z, "gehalt.teamGini"), 3)} | ${fmt(n(z, "gehalt.apronLinie1"), 1)} | ${fmt(n(z, "gehalt.teamsZone1"), 1)} | ${fmt(n(z, "gehalt.teamsZone2"), 1)} | ${fmt(n(z, "gehalt.abgabeSumme"), 1)} | ${fmt(n(z, "sponsorMittel"), 1)} | ${fmt(n(z, "gini"), 3)} | ${fmt(n(z, "teamsMitNotkredit"), 1)} |`);
}
md.push("", "## Zielbänder (Vorschlag)", "", ...BAENDER.map((b) => `- **${b.name}**: ${b.text}`), "");
md.push("| Szenario | Faktor (Folge) | Saison | " + BAENDER.map((b) => b.name).join(" | ") + " |", "| --- | --- | --- | " + BAENDER.map(() => "---").join(" | ") + " |");
for (const z of zeilen) md.push(`| ${z.szenario} | ${z.faktor}${z.folge ? ` (${z.folge})` : ""} | ${z.saison} | ${BAENDER.map((b) => mark(b.pruefe(z))).join(" | ")} |`);
md.push("", "✓ im Band, ✗ außerhalb, · nicht anwendbar (keine Ablösen oder keine Vorsaison).", "");

fs.mkdirSync(ausgabe, { recursive: true });
fs.writeFileSync(path.join(ausgabe, "bericht.md"), md.join("\n"));
fs.writeFileSync(path.join(ausgabe, "szenarien.json"), JSON.stringify({ laeufe, saisons, zeilen }, null, 2));
schreibeXlsx(path.join(ausgabe, "szenarien.xlsx"), [
  { name: "Szenarien", ...zeilenAusObjekten(zeilen as unknown as Array<Record<string, unknown>>) },
  { name: "Zielbänder", kopf: ["Band", "Beschreibung"], zeilen: BAENDER.map((b) => [b.name, b.text]) },
  {
    name: "Band-Pruefung",
    kopf: ["Szenario", "Faktor", "Folge", "Saison", ...BAENDER.map((b) => b.name)],
    zeilen: zeilen.map((z) => [z.szenario, z.faktor, z.folge, z.saison, ...BAENDER.map((b) => mark(b.pruefe(z)))]),
  },
]);
console.log(md.join("\n"));
