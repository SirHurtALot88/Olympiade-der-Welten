/**
 * GEHALT UND LIGAGELD (Konzept 20.12., nur Modell, kein Messlauf am Spiel).
 *
 *   npx tsx scripts/wirtschafts-benchmark/gehalt-ligageld.ts [--seeds 6] [--nur id,id] [--out ordner]
 *
 * Vergleicht den heutigen Stand (Sponsor-Topf folgt den Gehältern) mit dem Konzept „Ligageld + eigenes Geld + Lohnniveau je Leistungsklasse“
 * (`Parameter.ligageld`, `Parameter.lohnKlassen`, beide Standard aus). 40 Saisons Konjunkturszenario wie `liga1-liga2.ts`, Auswertung ab Saison 12. Kader und Stärke je Liga werden am Saisonende nach dem Fenster gemessen.
 * Schreibt `tabellen.md` und `kennzahlen.json`.
 */
import fs from "node:fs";
import path from "node:path";

import { fuehreBenchmarkAus, ladeSpielerliste, type AufAbZeile, type Ergebnis, type Parameter } from "./modell";

const arg = (n: string) => {
  const i = process.argv.indexOf(n);
  return i >= 0 ? (process.argv[i + 1] ?? null) : null;
};
const seeds = Number(arg("--seeds") ?? 6);
const nur = arg("--nur")?.split(",") ?? null;
const ausgabe = path.resolve(arg("--out") ?? "outputs/wirtschafts-benchmark/gehalt-ligageld");
const AB = 12;

const FAKTOREN = [
  0.98, 0.99, 0.98, 0.99, 0.98, 1.0, 1.1, 1.2, 1.24, 1.14, 1.0, 0.92, 1.05, 0.88, 1.08, 0.95, 0.98, 0.99, 0.98, 0.97, 0.88, 0.82, 0.82, 0.84, 0.9, 1.02, 1.06, 1.04, 1.02, 1.0,
  0.98, 1.0, 0.98, 0.99, 1.13, 1.24, 1.24, 0.94, 0.86, 0.84,
];
const roh = ladeSpielerliste();
const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const f = (x: number, d = 1) => (Number.isFinite(x) ? x.toFixed(d) : "–");
const pct = (x: number) => (Number.isFinite(x) ? `${(100 * x).toFixed(0)} %` : "–");

const AUFAB = { anzahl: 3, rauschen: 0.07, rufRang: 0.25, rufWechsel: 0 };
/** Kraft je Kontinent so, dass die ersten Ligen etwa so viel einnehmen wie im heutigen Modellstand (164 / 148 / 113 / 118 / 94). */
const KRAFT = { OLY: 1, AUR: 1.45, SOL: 1.31, BRU: 1.04, VES: 0.83 };
const geld = (tv2Anteil: number, mehr: Partial<NonNullable<Parameter["ligageld"]>> = {}): NonNullable<Parameter["ligageld"]> => ({
  tv1: 70, tv2Anteil, sockel: 0.6, spreiz: 0.8, eigen: 35, sicht2: 0.65, fallschirm: [0, 0], abKlausel: 0, aufKlausel: 0.1, abWeg: 0.75, aufPraemie: 0.5, neuPlatz: 10, kraft: KRAFT, ...mehr,
});
const KLASSEN = { schritt: 0.04, oben: 0.08, unten: -0.08 };
/** Geldkraft der Kontinente (Chris 20.12. „passt“). */
const KRAFT_NEU = { OLY: 1, AUR: 1.7, SOL: 1.35, BRU: 0.9, VES: 0.75 };
/**
 * Entschieden (Chris 20.12. 21:06): 2 zu 1 zwischen den Ligen, Platzgeld steil (Sockel 50 %, Ligageld Platz 1 = 3 × Platz 20), kein Fallschirm, keine Extrahilfe für
 * Aufsteiger (zählen beim Platzgeld als 18 bis 20, Absteiger als 1 bis 3, keine Prämie), neue Geldkraft. `mal` hebt Ligageld und eigenes Geld aller Klubs gemeinsam an.
 */
const fest = (mal = 1, mehr: Partial<NonNullable<Parameter["ligageld"]>> = {}) => geld(0.5, { tv1: 70 * mal, eigen: 35 * mal, sockel: 0.5, spreiz: 1, neuPlatz: undefined, aufPraemie: 0, kraft: KRAFT_NEU, ...mehr });
const PLAN = { min: 12, umbauMax: 2 };
const AUFAB_GELD = { ...AUFAB, rufWechsel: 8 };

type Variante = { id: string; titel: string; extra: Partial<Parameter> };
const B = { ligageld: geld(0.5), lohnKlassen: KLASSEN };
/** Balance-Paket (20.12. abends): Linien der Luxusabgabe, Start-Gehaltssumme je Klub Liga 1 / Liga 2 (etwa 75 % der Einnahmen) bzw. wie im heutigen Spielstand. */
const LINIEN_BALANCE: [number, number] = [1.15, 1.35];
const START_BALANCE: [number, number] = [99, 48];
const START_HEUTE: [number, number] = [83, 71];
const VARIANTEN: Variante[] = [
  { id: "heute", titel: "Heute: Sponsor-Topf folgt den Gehältern, ein Lohnniveau für alle", extra: {} },
  { id: "a-weich", titel: "A weich: Ligageld Liga 2 = 70 % von Liga 1", extra: { ligageld: geld(0.7), lohnKlassen: KLASSEN } },
  { id: "b-ziel", titel: "B Ziel: Ligageld Liga 2 = 50 % von Liga 1", extra: B },
  { id: "c-hart", titel: "C hart: Ligageld Liga 2 = 35 % von Liga 1", extra: { ligageld: geld(0.35), lohnKlassen: KLASSEN } },
  { id: "b-ein-lohnniveau", titel: "B, aber ein Lohnniveau für alle statt je Leistungsklasse", extra: { ligageld: geld(0.5) } },
  { id: "b-weich-landen", titel: "B, aber weiche Landung: Fallschirm 50 % / 25 % der Lücke, alle Gehälter sinken beim Abstieg um 25 %", extra: { ...B, ligageld: geld(0.5, { fallschirm: [0.5, 0.25], abKlausel: 0.25 }) } },
  { id: "b-ohne-starthilfe", titel: "B, aber ohne Starthilfe: Aufsteiger zählen beim Ligageld als Platz 18 bis 20, Absteiger als 1 bis 3, keine Aufstiegsprämie", extra: { ...B, ligageld: geld(0.5, { neuPlatz: undefined, aufPraemie: 0 }) } },
  { id: "b-euphorie", titel: "B, aber Aufstiegs-Euphorie: der Ruf springt beim Aufstieg um 20 statt 8 Punkte (Sponsoren und Fans kommen sofort)", extra: { ...B, aufAb: { ...AUFAB, rufWechsel: 20 } } },
  { id: "b-mehr-zufall", titel: "B, aber mehr Zufall in der Tabelle (Rangtreue Stärke zu Tabelle rund 0,7 statt 0,8)", extra: { ...B, aufAb: { ...AUFAB_GELD, rauschen: 0.12 } } },
  { id: "b-steil", titel: "B, aber das Ligageld hängt stärker am Platz (Sockel 50 %, Platz 1 bekommt das Dreifache von Platz 20)", extra: { ...B, ligageld: geld(0.5, { sockel: 0.5, spreiz: 1 }) } },
  { id: "b-kadertiefe", titel: "B, aber Klubs halten Geld für Ergänzungsspieler frei", extra: { ...B, kaderReserve: 2 } },
  { id: "e-fest", titel: "Entschieden: 2 zu 1, steiles Platzgeld, keine Extrahilfe, neue Geldkraft (ohne Kaderplan)", extra: { ligageld: fest(), lohnKlassen: KLASSEN } },
  { id: "e-plan", titel: "Entschieden + Kaderplan: erst 12 Plätze füllen, dann Qualität", extra: { ligageld: fest(), lohnKlassen: KLASSEN, kaderPlan: PLAN } },
  { id: "e-plan-geld120", titel: "Entschieden + Kaderplan + 20 % mehr Geld für alle (gleich viel Geld im Spiel wie heute)", extra: { ligageld: fest(1.2), lohnKlassen: KLASSEN, kaderPlan: PLAN } },
  { id: "e-geld120", titel: "Entschieden + 20 % mehr Geld für alle, ohne Kaderplan", extra: { ligageld: fest(1.2), lohnKlassen: KLASSEN } },
  { id: "e-plan-neutral", titel: "Entschieden + Kaderplan, aber Auf- und Absteiger zählen beim Platzgeld als Mitte (Platz 10)", extra: { ligageld: fest(1, { neuPlatz: 10 }), lohnKlassen: KLASSEN, kaderPlan: PLAN } },
  { id: "e-neutral", titel: "Entschieden, aber Auf- und Absteiger zählen beim Platzgeld als Mitte (Platz 10), ohne Kaderplan", extra: { ligageld: fest(1, { neuPlatz: 10 }), lohnKlassen: KLASSEN } },
  { id: "e-neutral-weich", titel: "wie e-neutral, aber weiche Landung (Fallschirm 50 % / 25 %, Gehälter sinken beim Abstieg um 25 %)", extra: { ligageld: fest(1, { neuPlatz: 10, fallschirm: [0.5, 0.25], abKlausel: 0.25 }), lohnKlassen: KLASSEN } },
  { id: "e-neutral-normal", titel: "wie e-neutral, aber Platzgeld normal (Sockel 60 %, Ligageld Platz 1 = 1,9 × Platz 20)", extra: { ligageld: fest(1, { neuPlatz: 10, sockel: 0.6, spreiz: 0.8 }), lohnKlassen: KLASSEN } },
  { id: "e-fest-normal", titel: "wie e-fest (Neulinge als Letzte bzw. Erste), aber Platzgeld normal", extra: { ligageld: fest(1, { sockel: 0.6, spreiz: 0.8 }), lohnKlassen: KLASSEN } },
  { id: "e-preis", titel: "Entschieden mit Preisgeld (Chris 20.12. 21:29): Platzgeld am Saisonende für den erreichten Platz, Absteiger planen als Mitte", extra: { ligageld: fest(1, { preisgeld: true, neuPlatzAb: 10 }), lohnKlassen: KLASSEN } },
  { id: "e-preis-plan", titel: "wie e-preis, dazu Kaderplan (Klubs unter 12 halten Gehalt frei)", extra: { ligageld: fest(1, { preisgeld: true, neuPlatzAb: 10 }), lohnKlassen: KLASSEN, kaderPlan: PLAN } },
  // Suche „mindestens 40 % Klassenerhalt“ (Chris 20.12. 21:37), alle mit Preisgeld, ohne Prämie und ohne Fallschirm.
  { id: "p-60", titel: "Preisgeld, Liga 2 bekommt 60 % statt 50 %", extra: { ligageld: fest(1, { preisgeld: true, neuPlatzAb: 10, tv2Anteil: 0.6 }), lohnKlassen: KLASSEN } },
  { id: "p-70", titel: "Preisgeld, Liga 2 bekommt 70 %", extra: { ligageld: fest(1, { preisgeld: true, neuPlatzAb: 10, tv2Anteil: 0.7 }), lohnKlassen: KLASSEN } },
  { id: "p-50-mut", titel: "Preisgeld, Liga 2 50 %, Aufsteiger plant mit Platz 14 statt 18 bis 20", extra: { ligageld: fest(1, { preisgeld: true, neuPlatzAb: 10, neuPlatz: 14 }), lohnKlassen: KLASSEN } },
  { id: "p-60-mut", titel: "Preisgeld, Liga 2 60 %, Aufsteiger plant mit Platz 14", extra: { ligageld: fest(1, { preisgeld: true, neuPlatzAb: 10, neuPlatz: 14, tv2Anteil: 0.6 }), lohnKlassen: KLASSEN } },
  { id: "p-50-mut10", titel: "Preisgeld, Liga 2 50 %, Aufsteiger plant mit Platz 10", extra: { ligageld: fest(1, { preisgeld: true, neuPlatzAb: 10, neuPlatz: 10 }), lohnKlassen: KLASSEN } },
  { id: "p-50-mut12", titel: "Preisgeld, Liga 2 50 %, Aufsteiger plant mit Platz 12", extra: { ligageld: fest(1, { preisgeld: true, neuPlatzAb: 10, neuPlatz: 12 }), lohnKlassen: KLASSEN } },
  { id: "p-50-mut14-flach", titel: "Preisgeld, Liga 2 50 %, Aufsteiger plant mit Platz 14, Platzgeld flacher (Sockel 60 %, 1,9 zu 1)", extra: { ligageld: fest(1, { preisgeld: true, neuPlatzAb: 10, neuPlatz: 14, sockel: 0.6, spreiz: 0.8 }), lohnKlassen: KLASSEN } },
  { id: "p-50-mut14-zufall", titel: "Preisgeld, Liga 2 50 %, Aufsteiger plant mit Platz 14, etwas mehr Zufall in der Tabelle", extra: { ligageld: fest(1, { preisgeld: true, neuPlatzAb: 10, neuPlatz: 14 }), lohnKlassen: KLASSEN, aufAb: { ...AUFAB_GELD, rauschen: 0.1 } } },
  { id: "p-mut10-ok", titel: "Preisgeld, Aufsteiger plant mit Platz 10, keine automatische Gehaltserhöhung beim Aufstieg", extra: { ligageld: fest(1, { preisgeld: true, neuPlatzAb: 10, neuPlatz: 10, aufKlausel: 0 }), lohnKlassen: KLASSEN } },
  { id: "p-mut12-ok", titel: "Preisgeld, Aufsteiger plant mit Platz 12, keine automatische Gehaltserhöhung beim Aufstieg", extra: { ligageld: fest(1, { preisgeld: true, neuPlatzAb: 10, neuPlatz: 12, aufKlausel: 0 }), lohnKlassen: KLASSEN } },
  { id: "p-mut10-ok-plan", titel: "wie p-mut10-ok, dazu Kaderplan (Klubs unter 12 halten Gehalt frei)", extra: { ligageld: fest(1, { preisgeld: true, neuPlatzAb: 10, neuPlatz: 10, aufKlausel: 0 }), lohnKlassen: KLASSEN, kaderPlan: PLAN } },
  { id: "p-mut10-ok-55", titel: "wie p-mut10-ok, Liga 2 bekommt 55 %", extra: { ligageld: fest(1, { preisgeld: true, neuPlatzAb: 10, neuPlatz: 10, aufKlausel: 0, tv2Anteil: 0.55 }), lohnKlassen: KLASSEN } },
  // Balance-Runde 20.12. abends (Chris: „versuch das mal zu balancen“): gleich viel Geld im Spiel wie heute, Luxusabgabe-Linien neu, leichte Bremse an der Gehaltskurve, Start passend zum Geld der Liga.
  { id: "balance", titel: "Balance-Paket: Geld ×1,2 (Summe wie heute), Preisgeld, Aufsteiger plant mit Platz 10, Luxusabgabe-Linien 1,15 / 1,35, Lohnklassen mit leichter Bremse (4 %), Start-Gehaltssumme 99 / 48", extra: { ligageld: fest(1.2, { preisgeld: true, neuPlatzAb: 10, neuPlatz: 10 }), lohnKlassen: { ...KLASSEN, feder: 0.04 }, apronLinien: LINIEN_BALANCE, startLohn: START_BALANCE } },
  { id: "balance-ohne-bremse", titel: "wie balance, Lohnklassen ohne Bremse", extra: { ligageld: fest(1.2, { preisgeld: true, neuPlatzAb: 10, neuPlatz: 10 }), lohnKlassen: KLASSEN, apronLinien: LINIEN_BALANCE, startLohn: START_BALANCE } },
  { id: "balance-start-heute", titel: "wie balance, aber Start mit den heutigen Kadern (Gehaltssumme 83 / 71 wie im Spielstand)", extra: { ligageld: fest(1.2, { preisgeld: true, neuPlatzAb: 10, neuPlatz: 10 }), lohnKlassen: { ...KLASSEN, feder: 0.04 }, apronLinien: LINIEN_BALANCE, startLohn: START_HEUTE } },
  { id: "balance-linien-alt", titel: "wie balance, aber Luxusabgabe-Linien wie heute (1,00 / 1,15)", extra: { ligageld: fest(1.2, { preisgeld: true, neuPlatzAb: 10, neuPlatz: 10 }), lohnKlassen: { ...KLASSEN, feder: 0.04 }, startLohn: START_BALANCE } },
  // Bundesliga-Weg (Chris 21.12. 00:04): Platzgeld nach einer Mehrjahreswertung über beide Ligen, gezahlt während der Saison, kein Preisgeld am Ende. Sonst wie das Balance-Paket.
  { id: "bundesliga", titel: "Bundesliga-Weg: wie balance, aber Platzgeld nach Fünfjahreswertung (5:4:3:2:1) über beide Ligen, gezahlt während der Saison", extra: { ligageld: fest(1.2, { wertung: [5, 4, 3, 2, 1] }), lohnKlassen: { ...KLASSEN, feder: 0.04 }, apronLinien: LINIEN_BALANCE, startLohn: START_BALANCE } },
  { id: "bundesliga-3", titel: "wie bundesliga, aber Dreijahreswertung (3:2:1)", extra: { ligageld: fest(1.2, { wertung: [3, 2, 1] }), lohnKlassen: { ...KLASSEN, feder: 0.04 }, apronLinien: LINIEN_BALANCE, startLohn: START_BALANCE } },
  { id: "bundesliga-1", titel: "wie bundesliga, aber nur der Platz der Vorsaison zählt", extra: { ligageld: fest(1.2, { wertung: [1] }), lohnKlassen: { ...KLASSEN, feder: 0.04 }, apronLinien: LINIEN_BALANCE, startLohn: START_BALANCE } },
  { id: "bundesliga-flach", titel: "wie bundesliga, aber flacher (Sockel 60 %, Ligageld Platz 1 = 1,9 × Platz 20)", extra: { ligageld: fest(1.2, { wertung: [5, 4, 3, 2, 1], sockel: 0.6, spreiz: 0.8 }), lohnKlassen: { ...KLASSEN, feder: 0.04 }, apronLinien: LINIEN_BALANCE, startLohn: START_BALANCE } },
  { id: "bundesliga-mitte", titel: "wie bundesliga (Fünfjahreswertung), aber Auf- und Absteiger zählen im ersten Jahr als Mitte (Platz 10)", extra: { ligageld: fest(1.2, { wertung: [5, 4, 3, 2, 1], neuPlatz: 10 }), lohnKlassen: { ...KLASSEN, feder: 0.04 }, apronLinien: LINIEN_BALANCE, startLohn: START_BALANCE } },
  { id: "bundesliga-1-mitte", titel: "wie bundesliga-1 (nur Vorsaison), aber Auf- und Absteiger zählen im ersten Jahr als Mitte (Platz 10)", extra: { ligageld: fest(1.2, { wertung: [1], neuPlatz: 10 }), lohnKlassen: { ...KLASSEN, feder: 0.04 }, apronLinien: LINIEN_BALANCE, startLohn: START_BALANCE } },
  ...(JSON.parse(process.env.GL_EXTRA ?? "[]") as Variante[]),
].filter((v) => !nur || nur.includes(v.id));

type Kenn = Record<string, number>;
function auswerten(laeufe: Ergebnis[], kont: string | null): Kenn {
  const k: Record<string, number[]> = {};
  const add = (n: string, x: number | null | undefined) => {
    if (x == null || !Number.isFinite(x)) return;
    (k[n] ??= []).push(x);
  };
  for (const e of laeufe) {
    const log = e.aufAbLog!.filter((z) => !kont || z.kont === kont);
    const idx = new Map(log.map((z) => [`${z.klub}|${z.saison}`, z] as const));
    const jeLigaSaison = new Map<string, AufAbZeile[]>();
    for (const z of log) (jeLigaSaison.get(`${z.liga}|${z.saison}`) ?? jeLigaSaison.set(`${z.liga}|${z.saison}`, []).get(`${z.liga}|${z.saison}`)!).push(z);
    const mittel = (liga: string, s: number, g: (z: AufAbZeile) => number) => mean((jeLigaSaison.get(`${liga}|${s}`) ?? []).map(g));
    for (const z of log) {
      if (z.saison <= 5) {
        // Die ersten fünf Saisons eines neuen Spiels (Übergang vom Start in die neue Regel).
        add(`fLohn${z.stufe}`, z.gehaltsbudget);
        add(`fEinn${z.stufe}`, z.einn);
        add(`fKasse${z.stufe}`, z.kasse);
        add(`fKredit${z.stufe}`, z.kredit ? 1 : 0);
        add(`fSan${z.stufe}`, z.san ? 1 : 0);
        add(`fKader${z.stufe}`, z.kader);
        add(`fUnter12_${z.stufe}`, z.kader < 12 ? 1 : 0);
        if (z.saison === 1) {
          add(`f1Lohn${z.stufe}`, z.gehaltsbudget);
          add(`f1Kasse${z.stufe}`, z.kasse);
          add(`f1T6_${z.stufe}`, z.t6);
        }
      }
      if (z.saison < AB) continue;
      const L = z.stufe;
      add(`einn${L}`, z.einn);
      add(`lohn${L}`, z.gehaltsbudget);
      add(`kasse${L}`, z.kasse);
      add(`minus${L}`, z.kasse < 0 ? 1 : 0);
      add(`kredit${L}`, z.kredit ? 1 : 0);
      add(`san${L}`, z.san ? 1 : 0);
      if (z.platz === 1) add(`einnP1_${L}`, z.einn);
      if (z.platz === 20) add(`einnP20_${L}`, z.einn);
      if (z.platz <= 3) add(`t6oben${L}`, z.t6);
      if (z.platz >= 18) add(`t6unten${L}`, z.t6);
      if (z.auf) {
        const j1 = idx.get(`${z.klub}|${z.saison + 1}`);
        const j2 = idx.get(`${z.klub}|${z.saison + 2}`);
        const j3 = idx.get(`${z.klub}|${z.saison + 3}`);
        if (j1) {
          add("aufPlatz1", j1.platz);
          add("aufEinnSprung", j1.einn / z.einn);
          add("aufStaerke", j1.t6 / mittel(j1.liga, j1.saison, (q) => q.t6));
          add("aufKasse", j1.kasse);
          add("aufKredit", j1.kredit ? 1 : 0);
          add("aufLohnSprung", j1.gehaltsbudget / z.gehaltsbudget);
        }
        if (j2) add("aufHalt2", j2.stufe === 1 ? 1 : 0);
        if (j3) add("aufHalt3", j3.stufe === 1 ? 1 : 0);
      }
      if (z.ab) {
        const j1 = idx.get(`${z.klub}|${z.saison + 1}`);
        const l1 = (n: number) => idx.get(`${z.klub}|${z.saison + n}`)?.stufe === 1;
        if (j1) {
          add("abEinn", j1.einn / z.einn);
          add("abLohn", j1.gehaltsbudget / z.gehaltsbudget);
          add("abQuote", j1.gehaltsbudget / j1.einn);
          add("abKasse", j1.kasse);
          add("abKasseDelta", j1.kasse - z.kasse);
          add("abKredit", j1.kredit ? 1 : 0);
          add("abSan", j1.san ? 1 : 0);
          add("abKader", j1.kader);
          add("abPlatz", j1.platz);
          add("abT6", j1.t6 / z.t6);
        }
        if (idx.has(`${z.klub}|${z.saison + 4}`)) {
          add("fahr1", l1(2) ? 1 : 0);
          add("fahr2", l1(2) || l1(3) ? 1 : 0);
          add("fahr3", l1(2) || l1(3) || l1(4) ? 1 : 0);
        }
      }
    }
    for (const w of e.zeilen) {
      if (w.saison < AB) continue;
      for (const [id, l] of Object.entries(w.ligen)) {
        if (kont && !id.startsWith(kont)) continue;
        add(`investor${id.endsWith("-2") ? 2 : 1}`, l.investorRettungen);
        add(`notkredite${id.endsWith("-2") ? 2 : 1}`, l.notkredite);
        add(`gehaltSpieler${id.endsWith("-2") ? 2 : 1}`, l.gehalt);
        add(`zug${id.endsWith("-2") ? 2 : 1}`, l.zugaenge);
        add(`apron${id.endsWith("-2") ? 2 : 1}`, l.apronAbgabe);
        // Kader und Stärke je Liga am Saisonende nach dem Fenster (für alle Varianten an derselben Stelle gemessen).
        add(`kader${id.endsWith("-2") ? 2 : 1}`, l.kader);
        add(`t6${id.endsWith("-2") ? 2 : 1}`, l.top6);
        add(`min10_${id.endsWith("-2") ? 2 : 1}`, l.kaderMind10);
        add(`unter12_${id.endsWith("-2") ? 2 : 1}`, l.kaderMind11);
      }
      add("lohnIndex", w.lohnIndex);
      add("pool", w.pool);
      if (w.saison >= FAKTOREN.length - 3) add("lohnIndexEnde", w.lohnIndex);
      add("pleiten", w.pleiten);
    }
    const kl = e.lohnKlassenLog;
    if (kl?.length) kl[kl.length - 1]!.slice(1).forEach((x, i) => add(`klasse${i}`, x));
    add("gehaltInfl", e.zeilen[e.zeilen.length - 1]!.gehaltInflationGesamt);
  }
  return Object.fromEntries(Object.entries(k).map(([n, w]) => [n, n.startsWith("investor") || n === "pleiten" ? w.reduce((a, b) => a + b, 0) / laeufe.length : mean(w)]));
}

const json: Record<string, unknown> = {};
const erg: Array<{ v: Variante; oly: Kenn; welt: Kenn; kont: Record<string, Kenn> }> = [];
for (const v of VARIANTEN) {
  const t0 = Date.now();
  const laeufe = Array.from({ length: seeds }, (_, i) => fuehreBenchmarkAus({ saisons: FAKTOREN.length, weltfaktor: FAKTOREN.join(","), seed: 1 + i, aufAb: v.extra.ligageld ? AUFAB_GELD : AUFAB, gehaltsMarkt: "markt", ...v.extra }, roh));
  const oly = auswerten(laeufe, "OLY");
  const welt = auswerten(laeufe, null);
  const kont = Object.fromEntries(["AUR", "SOL", "OLY", "BRU", "VES"].map((k) => [k, k === "OLY" ? oly : auswerten(laeufe, k)]));
  erg.push({ v, oly, welt, kont });
  json[v.id] = { titel: v.titel, oly, welt, kontinente: Object.fromEntries(Object.entries(kont).map(([k, w]) => [k, { einn1: w.einn1, einn2: w.einn2, t61: w.t61, t62: w.t62, kader1: w.kader1, kader2: w.kader2, unter12_1: w.unter12_1, unter12_2: w.unter12_2, kasse1: w.kasse1, kasse2: w.kasse2 }])) };
  console.error(`${v.id}: ${seeds} Läufe, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}

const zeilen: Array<[string, (k: Kenn) => string]> = [
  ["Einnahmen je Klub Liga 1 / Liga 2", (k) => `${f(k.einn1!, 0)} / ${f(k.einn2!, 0)}`],
  ["**Einnahmen Liga 1 ÷ Liga 2**", (k) => `**${f(k.einn1! / k.einn2!, 2)}**`],
  ["Einnahmen Platz 1 ÷ Platz 20 in Liga 1", (k) => f(k.einnP1_1! / k.einnP20_1!, 2)],
  ["Liga-2-Meister ÷ Liga-1-Letzter (Einnahmen)", (k) => f(k.einnP1_2! / k.einnP20_1!, 2)],
  ["Gehaltssumme je Klub Liga 1 / Liga 2", (k) => `${f(k.lohn1!, 0)} / ${f(k.lohn2!, 0)}`],
  ["Gehalt in % der Einnahmen Liga 1 / Liga 2", (k) => `${pct(k.lohn1! / k.einn1!)} / ${pct(k.lohn2! / k.einn2!)}`],
  ["Gehalt je Spieler Liga 1 / Liga 2", (k) => `${f(k.gehaltSpieler1!, 1)} / ${f(k.gehaltSpieler2!, 1)}`],
  ["**Kadergröße Liga 1 / Liga 2**", (k) => `**${f(k.kader1!, 1)} / ${f(k.kader2!, 1)}**`],
  ["Klubs am Mindestkader (10) Liga 1 / Liga 2", (k) => `${pct(k.min10_1!)} / ${pct(k.min10_2!)}`],
  ["Beste 6 (Marktwert) Liga 1 / Liga 2", (k) => `${f(k.t61!, 0)} / ${f(k.t62!, 0)}`],
  ["**Beste 6: Liga 1 ÷ Liga 2**", (k) => `**${f(k.t61! / k.t62!, 2)}**`],
  ["Beste 6: Liga-1-Kellerkinder (Platz 18–20) ÷ Liga-2-Spitze (Platz 1–3)", (k) => f(k.t6unten1! / k.t6oben2!, 2)],
  ["Beste 6: Liga-1-Spitze (Platz 1–3) ÷ Liga-1-Keller (Platz 18–20)", (k) => f(k.t6oben1! / k.t6unten1!, 2)],
  ["Kasse je Klub Liga 1 / Liga 2", (k) => `${f(k.kasse1!, 0)} / ${f(k.kasse2!, 0)}`],
  ["Klub-Saisons im Minus Liga 1 / Liga 2", (k) => `${pct(k.minus1!)} / ${pct(k.minus2!)}`],
  ["Klub-Saisons mit neuem Notkredit Liga 1 / Liga 2", (k) => `${pct(k.kredit1!)} / ${pct(k.kredit2!)}`],
  ["Klub-Saisons in Sanierung Liga 1 / Liga 2", (k) => `${pct(k.san1!)} / ${pct(k.san2!)}`],
  ["**Investor-Rettungen („pleite“) je 29 Saisons, Liga 1 / Liga 2**", (k) => `**${f(k.investor1!, 1)} / ${f(k.investor2!, 1)}**`],
  ["**Aufsteiger: Klassenerhalt im 1. Jahr / noch oben im 3. Jahr**", (k) => `**${pct(k.aufHalt2!)} / ${pct(k.aufHalt3!)}**`],
  ["Aufsteiger: Platz im 1. Jahr oben", (k) => f(k.aufPlatz1!, 1)],
  ["Aufsteiger: Einnahmen gegen letztes Jahr unten", (k) => pct(k.aufEinnSprung!)],
  ["Aufsteiger: Stärke (Beste 6) gegen Liga-1-Mittel", (k) => pct(k.aufStaerke!)],
  ["Aufsteiger: Gehaltssumme gegen letztes Jahr unten", (k) => pct(k.aufLohnSprung!)],
  ["**Absteiger: wieder oben nach 1 / höchstens 2 / höchstens 3 Jahren**", (k) => `**${pct(k.fahr1!)} / ${pct(k.fahr2!)} / ${pct(k.fahr3!)}**`],
  ["Absteiger: Einnahmen im 1. Jahr unten gegen letztes Jahr oben", (k) => pct(k.abEinn!)],
  ["Absteiger: Gehaltssumme im 1. Jahr unten gegen letztes Jahr oben", (k) => pct(k.abLohn!)],
  ["Absteiger: Gehalt in % der Einnahmen im 1. Jahr unten", (k) => pct(k.abQuote!)],
  ["Absteiger: Beste 6 nach 1 Jahr unten gegen letztes Jahr oben", (k) => pct(k.abT6!)],
  ["Absteiger: Kasse nach dem 1. Jahr unten (Veränderung)", (k) => `${f(k.abKasse!, 0)} (${k.abKasseDelta! >= 0 ? "+" : ""}${f(k.abKasseDelta!, 0)})`],
  ["Absteiger: Notkredit / Sanierung im 1. Jahr unten", (k) => `${pct(k.abKredit!)} / ${pct(k.abSan!)}`],
  ["Absteiger: Kader im 1. Jahr unten", (k) => f(k.abKader!, 1)],
  ["Luxusabgabe der ganzen Liga je Saison, Liga 1 / Liga 2", (k) => `${f(20 * k.apron1!, 0)} / ${f(20 * k.apron2!, 0)}`],
  ["Saison 1: Gehaltssumme Liga 1 / Liga 2", (k) => `${f(k.f1Lohn1!, 0)} / ${f(k.f1Lohn2!, 0)}`],
  ["Saison 1: Beste 6 Liga 1 / Liga 2", (k) => `${f(k.f1T6_1!, 0)} / ${f(k.f1T6_2!, 0)}`],
  ["Saison 1 bis 5: Gehalt in % der Einnahmen Liga 1 / Liga 2", (k) => `${pct(k.fLohn1! / k.fEinn1!)} / ${pct(k.fLohn2! / k.fEinn2!)}`],
  ["Saison 1 bis 5: Kasse je Klub Liga 1 / Liga 2", (k) => `${f(k.fKasse1!, 0)} / ${f(k.fKasse2!, 0)}`],
  ["Saison 1 bis 5: Notkredit Liga 1 / Liga 2", (k) => `${pct(k.fKredit1!)} / ${pct(k.fKredit2!)}`],
  ["Saison 1 bis 5: Sanierung Liga 1 / Liga 2", (k) => `${pct(k.fSan1!)} / ${pct(k.fSan2!)}`],
  ["Saison 1 bis 5: Kader Liga 1 / Liga 2", (k) => `${f(k.fKader1!, 1)} / ${f(k.fKader2!, 1)}`],
  ["Saison 1 bis 5: unter 12 Spielern Liga 1 / Liga 2", (k) => `${pct(k.fUnter12_1!)} / ${pct(k.fUnter12_2!)}`],
  ["Welt-Lohnniveau (Mittel)", (k) => f(k.lohnIndex!, 2)],
  ["Lohn-Aufschlag je Leistungsklasse am Ende (schwach → stark)", (k) => (k.klasse0 === undefined ? "–" : [0, 1, 2, 3].map((i) => f(k[`klasse${i}`]!, 2)).join(" / "))],
  ["Gehalt-Inflation über 40 Saisons", (k) => pct(k.gehaltInfl!)],
];
const tabelle = (titel: string, wahl: (e: (typeof erg)[number]) => Kenn) => [
  "", `## ${titel}`, "",
  `| | ${erg.map((e) => e.v.id).join(" | ")} |`,
  `| --- | ${erg.map(() => "---:").join(" | ")} |`,
  ...zeilen.map(([name, g]) => `| ${name} | ${erg.map((e) => g(wahl(e))).join(" | ")} |`),
];
const md = [
  `# Gehalt und Ligageld (Modell, ${FAKTOREN.length} Saisons, ${seeds} Saaten, ausgewertet ab Saison ${AB})`,
  "", ...erg.map((e) => `- \`${e.v.id}\`: ${e.v.titel}`),
  ...tabelle("Unsere Liga", (e) => e.oly),
  ...tabelle("Alle fünf Kontinente zusammen", (e) => e.welt),
  "", "## Kontinente: Beste 6 (Marktwert) Liga 1 / Liga 2, darunter Einnahmen", "",
  `| | ${erg.map((e) => e.v.id).join(" | ")} |`, `| --- | ${erg.map(() => "---:").join(" | ")} |`,
  ...["AUR", "SOL", "OLY", "BRU", "VES"].flatMap((k) => [
    `| ${k} Beste 6 | ${erg.map((e) => `${f(e.kont[k]!.t61!, 0)} / ${f(e.kont[k]!.t62!, 0)}`).join(" | ")} |`,
    `| ${k} Einnahmen | ${erg.map((e) => `${f(e.kont[k]!.einn1!, 0)} / ${f(e.kont[k]!.einn2!, 0)}`).join(" | ")} |`,
  ]),
];
fs.mkdirSync(ausgabe, { recursive: true });
fs.writeFileSync(path.join(ausgabe, "tabellen.md"), md.join("\n") + "\n");
fs.writeFileSync(path.join(ausgabe, "kennzahlen.json"), JSON.stringify(json, null, 1));
console.log(md.join("\n"));
