/**
 * AUSWERTUNG KADERGROESSE heute / +2 / +4 (28.11., docs/design/form-last-kadergroesse-28-11.md Teil B).
 *
 * Liest die Rohdaten der Messlaeufe `scripts/miss-teamfinanzen-saison.ts --kader-messung` (je Variante eine JSON-Datei, gleiche
 * Anlage, 32 KI-Teams, eine Saison) und druckt die Kennzahlentabelle: Kader, Form, Verletzungen, Einsaetze, Last, Besetzung,
 * Finanzen (Gehalt, Kasse, Teams im Minus, Liga-Wert), Kaderstaerke (beste 6) und den Geldbedarf gegenueber "heute".
 *
 *   npx tsx scripts/auswerte-form-last-kadergroesse.ts heute=/pfad/lauf-heute.json plus2=/pfad/lauf-plus2.json plus4=...
 */
import fs from "node:fs";

type Snap = Record<string, { kader: number; cash: number; budget: number; gehaltIst: number; gehaltVerhandelt: number; marktwert: number; schuld: number; staerke: number }>;
type Lauf = {
  label: string;
  kaderVerschiebung?: { plus: number; min: number; max: number; opts: number[]; budgetPlus: number };
  phasen: Record<string, {
    snap?: Snap;
    formLast?: { liga: Record<string, number>; teams: Array<Record<string, number | string>> };
    erschoepfungJeSpieltag?: Record<string, number[]>;
    sponsorCashJeTeam?: Record<string, number>;
    sponsorTopf?: { topf?: number; betriebsteil?: number; kaderErsatz?: number } | null;
  }>;
};

const r1 = (v: number) => Math.round(v * 10) / 10;
const summe = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const mittel = (xs: number[]) => (xs.length ? summe(xs) / xs.length : NaN);
const z = (v: number | null | undefined, d = 1) => (v == null || !Number.isFinite(v) ? "–" : v.toLocaleString("de-DE", { minimumFractionDigits: d, maximumFractionDigits: d }));
const pz = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? "–" : `${Math.round(v * 100)} %`);

function kennzahlen(l: Lauf) {
  const p = l.phasen;
  const draft = p.s1_01_nach_draft?.snap ?? {};
  const start = p.s1_02_saisonstart?.snap ?? draft;
  const spieltage = p.s1_03_nach_spieltagen ?? {};
  const abschluss = p.s1_04_nach_abschluss?.snap ?? spieltage.snap ?? {};
  const fl = spieltage.formLast;
  const teams = Object.values(start);
  const ende = Object.values(abschluss);
  const ersch = Object.values(spieltage.erschoepfungJeSpieltag ?? {}).flat();
  const budget = summe(teams.map((t) => t.budget));
  return {
    label: l.label,
    plus: l.kaderVerschiebung?.plus ?? 0,
    budgetPlus: l.kaderVerschiebung?.budgetPlus ?? 0,
    minOptMax: l.kaderVerschiebung ? `${l.kaderVerschiebung.min} / ${r1(mittel(l.kaderVerschiebung.opts))} / ${l.kaderVerschiebung.max}` : "8 / heute / 14",
    kaderStart: mittel(teams.map((t) => t.kader)),
    kaderMin: Math.min(...teams.map((t) => t.kader)),
    kaderMax: Math.max(...teams.map((t) => t.kader)),
    amMinimum: teams.filter((t) => t.kader <= (l.kaderVerschiebung?.min ?? 8)).length,
    kaderEnde: mittel(ende.map((t) => t.kader)),
    formMittel: fl?.liga.formMittel,
    formEnde: fl?.liga.formEnde,
    formP10: fl?.liga.formP10,
    formMedian: fl?.liga.formMedian,
    formP90: fl?.liga.formP90,
    anteilSchlecht: fl?.liga.anteilSchlecht,
    verletzungsFaelle: fl?.liga.verletzungsFaelleJeTeam,
    verletzteTage: fl?.liga.verletzteSpielerTageJeTeam,
    einsaetze: fl?.liga.einsaetzeJeSpielerUndTag,
    erschoepfung: mittel(ersch),
    bremsen: fl?.liga.erschoepfungsBremsenJeTeam,
    ueberlastungen: fl?.liga.ueberlastungenJeTeam,
    voll: fl?.liga.anteilVollBesetzt,
    vollGross: fl?.liga.anteilVollBesetztGross,
    fehlend: fl?.liga.fehlendePlaetzeJeTeam,
    budget,
    gehaltStart: summe(teams.map((t) => t.gehaltIst)),
    gehaltJeTeam: mittel(teams.map((t) => t.gehaltIst)),
    kasseNachDraft: summe(Object.values(draft).map((t) => t.cash)),
    ausgabenDraft: budget - summe(Object.values(draft).map((t) => t.cash)),
    kasseEnde: summe(ende.map((t) => t.cash)),
    kasseEndeJeTeam: mittel(ende.map((t) => t.cash)),
    imMinus: ende.filter((t) => t.cash < 0).length,
    schuld: summe(ende.map((t) => t.schuld ?? 0)),
    ligaWert: summe(ende.map((t) => t.cash + t.marktwert)),
    staerke: mittel(ende.map((t) => t.staerke)),
    staerkeStart: mittel(teams.map((t) => t.staerke)),
    sponsorGebucht: summe(Object.values(p.s1_04_nach_abschluss?.sponsorCashJeTeam ?? {})),
    sponsorTopf: spieltage.sponsorTopf?.topf ?? NaN,
    kaderErsatz: spieltage.sponsorTopf?.kaderErsatz ?? NaN,
  };
}

function main() {
  const laeufe = process.argv.slice(2).map((a) => {
    const [label, pfad] = a.split("=");
    const l = JSON.parse(fs.readFileSync(pfad, "utf8")) as Lauf;
    return { ...l, label };
  });
  const k = laeufe.map(kennzahlen);
  const basis = k[0];
  const zeilen: Array<[string, (x: (typeof k)[number]) => string]> = [
    ["Min / Opt (Mittel) / Max", (x) => x.minOptMax],
    ["Startbudget-Zuschlag je Team (C)", (x) => z(x.budgetPlus, 0)],
    ["Kader nach Draft Ø (min–max)", (x) => `${z(x.kaderStart)} (${x.kaderMin}–${x.kaderMax})`],
    ["Teams nach dem Draft auf dem Minimum", (x) => String(x.amMinimum)],
    ["Kader am Saisonende Ø", (x) => z(x.kaderEnde)],
    ["Form Ø Saison", (x) => z(x.formMittel)],
    ["Form am Saisonende Ø", (x) => z(x.formEnde)],
    ["Form p10 / Median / p90", (x) => `${z(x.formP10)} / ${z(x.formMedian)} / ${z(x.formP90)}`],
    ["Spieler-Spieltage in schlechter Form (▼, <= 42,5)", (x) => pz(x.anteilSchlecht)],
    ["Verletzungsfaelle je Team", (x) => z(x.verletzungsFaelle)],
    ["verletzte Spieler-Spieltage je Team", (x) => z(x.verletzteTage)],
    ["Einsaetze je Spieler und Spieltag", (x) => z(x.einsaetze, 2)],
    ["Erschoepfung Ø (Kader, je Spieltag)", (x) => z(x.erschoepfung)],
    ["Erschoepfungs-Bremsen je Team", (x) => z(x.bremsen)],
    ["Trainings-Ueberlastungen je Team", (x) => z(x.ueberlastungen)],
    ["Spieltage voll besetzt", (x) => pz(x.voll)],
    ["grosse Spieltage (10–12 Plaetze) voll", (x) => pz(x.vollGross)],
    ["fehlende Plaetze je Team und Saison", (x) => z(x.fehlend)],
    ["Σ Gehalt Saisonstart (C)", (x) => z(x.gehaltStart, 0)],
    ["Gehalt je Team (C)", (x) => z(x.gehaltJeTeam)],
    ["Σ Ausgaben Draft (C)", (x) => z(x.ausgabenDraft, 0)],
    ["Sponsor-Topf der Liga (C, davon Kader-Ersatz)", (x) => `${z(x.sponsorTopf, 0)} (${z(x.kaderErsatz, 0)})`],
    ["Σ Sponsor gebucht (C)", (x) => z(x.sponsorGebucht, 0)],
    ["Σ Kasse Saisonende (C)", (x) => z(x.kasseEnde, 0)],
    ["Kasse Saisonende je Team (C)", (x) => z(x.kasseEndeJeTeam)],
    ["Teams mit Kasse < 0", (x) => String(x.imMinus)],
    ["Σ Schulden (C)", (x) => z(x.schuld, 0)],
    ["Liga-Wert (Σ Kasse + Σ Marktwert, C)", (x) => z(x.ligaWert, 0)],
    ["Kaderstaerke Ø (beste 6, Saisonende)", (x) => z(x.staerke)],
  ];
  console.log(`| Kennzahl | ${k.map((x) => x.label).join(" | ")} |`);
  console.log(`|---|${k.map(() => "---:").join("|")}|`);
  for (const [name, f] of zeilen) console.log(`| ${name} | ${k.map(f).join(" | ")} |`);
  console.log("\nGeldbedarf gegenueber der ersten Spalte (je Team):");
  for (const x of k.slice(1)) {
    const dGehalt = (x.gehaltStart - basis.gehaltStart) / 32;
    const dKasse = (basis.kasseEnde - x.kasseEnde) / 32;
    const dDraft = (x.ausgabenDraft - basis.ausgabenDraft) / 32;
    console.log(`  ${x.label}: Gehalt +${z(dGehalt)} C/Saison, Draft-Ausgaben +${z(dDraft)} C, Kasse am Ende ${z(-dKasse)} C gegenueber ${basis.label} -> Ausgleich fuer gleiche Kasse ≈ ${z(dKasse)} C je Team`);
  }
}

main();
