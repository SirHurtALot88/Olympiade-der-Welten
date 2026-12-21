/**
 * WIRTSCHAFTS-BENCHMARK, Kern: die ganze Welt (40 unsere Teams + 160 Auslandsklubs, zehn Ligen zu 20) über viele Saisons, ohne Arena und
 * ohne API. Geld, Spieler, Verträge und Preise laufen durch EIN Kontobuch; am Ende jeder Saison muss „Kasse neu = Kasse alt + Buchungen“
 * stimmen (Wächter `rest`).
 *
 * WARUM DIESES SKRIPT SO GEBAUT IST (Chris, 20.12.): Es muss aktuell bleiben. Darum ruft es überall die ECHTEN Regelmodule aus `lib/` auf, wo
 * eine reine Funktion existiert, und rechnet nur dort selbst, wo es im Spiel noch keinen Code gibt (dann steht ein benannter Schalter in
 * `Parameter` und die Zeile in `ECHT_ODER_SCHALTER`). Wer eine Wirtschafts- oder Transfer-Regel ändert, zieht dieses Skript im selben PR nach
 * (Regel: `docs/regeln/wirtschafts-benchmark.md`).
 *
 * Aufruf: `scripts/wirtschafts-benchmark/lauf.ts`. Vorlage der Weltrechnung: Fable-Konzept 20.12. (`welt-modell.mjs`), Abschnitt 15.
 */
import fs from "node:fs";
import path from "node:path";

import { erzeugeLebenslaeufe } from "@/lib/alter/lebenslauf";
import { abloeseKern } from "@/lib/market/abloese-modell";
import { ABFINDUNG_FAKTOR } from "@/lib/schatten/schatten-parameter";
import { getTransfermarktBracket } from "@/lib/market/transfermarkt-fit";
import { verkaufsfaktorFuerRang } from "@/lib/market/verkaufsfaktor-kern";
import { berechneHandgeld } from "@/lib/contracts/handgeld";
import { GEHALTS_MARKT, forderungMarktFuer, halteAufschlagFuer, wachstumsFaktorFuer, freiStartAufschlagFuer, klubPrestigeFuer, lerneAmMarkt, unzufriedenMitGehalt, zahlungsbereitschaftFuer } from "@/lib/contracts/gehalts-markt";
import { LIGA_40_TABELLE } from "@/lib/season/liga-format";
import { BOERSE, MARKT_ELASTIZITAET, boerseSchritt, marktIndexNach } from "@/lib/season/welt-boerse";
import { KADER_MIN as AUSLAND_KADER_MIN, KADER_MIN_UEBERSTAERKE, KAPPE_LIGA2, NOTVERKAUF_AB, TOP6_KAPPE, UEBERSTAERKE } from "@/lib/schatten/schatten-parameter";
import { APRON_LINE_1_MEDIAN_FACTOR_SCHARF, APRON_LINE_2_MEDIAN_FACTOR_SCHARF, computeApronSettlement } from "@/lib/season/apron-service";
import { ENTWICKLUNGS_PARAMETER_NEU6, ENTWICKLUNGS_PARAMETER_NEU7 } from "@/lib/training/entwicklung-neu";
import { ALTERSABBAU_BODEN, DECKEL_NACH_ALTER, bremseWeichNeu7, type AlterStufe, NETTO_JE_GESAMTWERT, altersAbbauSaisonNetto, altersAbbauStreuung, einsatzFaktor, entfaltungSaisonNetto } from "@/lib/training/entwicklung-alter";

// ── Was ist echt, was ist Schalter? (steht auch im Bericht) ───────────────────────────────────────────────────────────────────────────
export const ECHT_ODER_SCHALTER: ReadonlyArray<{ baustein: string; art: "echt" | "schalter" | "fehlt"; quelle: string }> = [
  { baustein: "Alter, Entwicklungstyp, Verlaufstyp, Karriereende", art: "echt", quelle: "lib/alter/lebenslauf.ts (erzeugeLebenslaeufe)" },
  { baustein: "Entfaltung (neu6 oder neu7) und Altersabbau je Saison, Ligafaktor-Grenze", art: "echt", quelle: "lib/training/entwicklung-alter.ts, ENTWICKLUNGS_PARAMETER_NEU6/NEU7 (lib/training/entwicklung-neu.ts)" },
  { baustein: "Start der Welt: Alter, Lebenslauf und Lücke zum Potenzial je Spieler", art: "echt", quelle: "data/generated/generationen-start.json (aus dem Spielstand-Abbild, scripts/wirtschafts-benchmark/export-start.ts); Fallback `--start liste`" },
  { baustein: "Einsatz zählt für die Entfaltung (60 % fest, 40 % nach Einsatzquote)", art: "echt", quelle: "Faktor `einsatzFaktor` (lib/training/entwicklung-alter.ts, Stempel `entfaltungEinsatz`); die Quote je Kaderrang ist Schalter (`EINSATZ_QUOTE_NACH_RANG`, Abbild 20.12., scripts/entwicklung/misst-einsatzquote.ts); `--ohne-einsatz` = Rückweg `OLY_ENTFALTUNG_EINSATZ=alt`" },
  { baustein: "Entwicklungsplätze (2 Plätze bis 23, Kaufsperre, Apron ohne Entwicklungsgehalt, KI nach Teamcharakter)", art: "schalter", quelle: "im Spiel gebaut (lib/foundation/entwicklungsplaetze-kader.ts, lib/ai/ki-entwicklungsplaetze.ts, Stempel `entwicklungsplaetze`); das Modell rechnet die KI-Lust vereinfacht (`entw.lust`)" },
  { baustein: "Training (Grundentwicklung, Thermostat)", art: "schalter", quelle: "Formeln aus scripts/modell-entwicklung-neu6.ts (BASIS_MITTEL, Spreizung, Grundabbau), im Spiel liegen sie im Spieltag-Training" },
  { baustein: "Wiedergeburt nach Karriereende (Potenzial ±15, Zug 10 % zum Schnitt, Start 55 bis 72 %, frei im Pool)", art: "schalter", quelle: "Konzept Alter Abschnitt 8 (entschieden), im Spiel noch nicht gebaut (`wiedergeburt`)" },
  { baustein: "Ablöse-Richtpreis", art: "echt", quelle: "lib/market/abloese-modell.ts (abloeseKern) + lib/market/verkaufsfaktor-kern.ts (Preis `abloese`; `konzept` = Fable-Reservationspreis)" },
  { baustein: "Handgeld", art: "echt", quelle: "lib/contracts/handgeld.ts (`heute`); Staffel nach Chris 20.12. ist Schalter `staffel`, noch kein Code" },
  { baustein: "Apron (Standard seit 20.12.: Stempel apronRegel neu und apronScharf neu, Linien 1,00/1,15 × Median in allen zehn Ligen, Sätze 0,8/1,6, Konjunkturhebel; Rückweg `--apron oly --apron-linien 1.2,1.4 --apron-faktor eins`, ohne apronScharf `--apron-linien 1.05,1.2`)", art: "echt", quelle: "lib/season/apron-service.ts (computeApronSettlement); Ausland: lib/schatten/schatten-kern.ts" },
  { baustein: "Abgabe an den freien Pool (Rückfederung, Notverkauf, Ersetzen): Abfindung statt 36 % MW; Vertragsende ablösefrei; Käufer übernimmt ab dem Wechsel", art: "echt", quelle: "Stempel `geldKreislauf` (W1, lib/resolve/geld-kreislauf.ts): Rechenwege lib/schatten/schatten-kern.ts (`poolAbgabe`, Faktor `ABFINDUNG_FAKTOR`), lib/contracts/vertragsende-abloese.ts, lib/market/transfermarkt-sell-proceeds.ts; `--pool-erloes 0.36` und `--vertragsende-erloes vk` zeigen den Rückweg `OLY_GELD_KREISLAUF=alt`" },
  { baustein: "Auslandsklubs ohne Top-6-Kappe, Geld als Bremse (Zielkader 13 bis 14, gute Freie sofort neu verpflichten)", art: "echt", quelle: "Stempel `schattenBremse` (lib/resolve/schatten-bremse.ts, Kern lib/schatten/schatten-kern.ts); hier nur der Wegfall der Rückfederung (`--schatten-bremse alt` = Kappe), die Käufe laufen im eigenen `fenster`" },
  { baustein: "Ruf und Liga unserer 40 Teams", art: "echt", quelle: "lib/season/liga-format.ts (LIGA_40_TABELLE)" },
  { baustein: "Marktwert- und Gehaltskurve aus der Spielerliste", art: "echt", quelle: "data/generated/oly-player-stats.json (Kurve über Rating, wandert mit der Entwicklung)" },
  { baustein: "Gleiche Buchung für alle 200 Klubs (Stempel auslandBuchung, 20.12.)", art: "echt", quelle: "lib/schatten/schatten-kern.ts (vermittleErsetzten, auslandsEinnahmen): Ersetzte Auslandsspieler gehen auf die Verkaufsliste statt in den Pool (`ersetzenListe`, im Spiel `vermittleErsetzten`), Sponsor-Topf auch im Ausland (`sponsorAusland`, im Spiel `auslandsEinnahmen`); Rückweg `ersetzenListe: false, sponsorAusland: null`. Eichung des Überschusses im Modell 0,28, im Spiel 0,18 (andere Gehaltsquote)" },
  { baustein: "Sponsor-Topf unserer Ligen", art: "schalter", quelle: "Konzept 15.7: Topf = Satz × Ligagehälter + fester Überschuss (`sponsor`); der echte Topf (lib/sponsors/sponsor-topf-modell.ts) ist nicht angeschlossen" },
  { baustein: "Gehaltsmarkt: Forderung nach Wesen und Klub-Reiz, Zahlungsbereitschaft je Klub, Lernen am Markt, Schwung (Schalter `gehaltsMarkt`)", art: "echt", quelle: "lib/contracts/gehalts-markt.ts (Stempel `gehaltsMarkt`, Scheibe 1, 20.12.); `--gehalts-markt markt` zeigt die neue Regel, `alt` das heutige Verhalten (Stempel alt)" },
  { baustein: "Geldkraft, Lohnindex, Abfindung, Kredite zwischen Klubs, Investor-Rettung, Ausbau, Gehaltsbudget", art: "schalter", quelle: "Konzept 20.12. Abschnitt 15 bis 17, noch kein Code (W2 bis W5)" },
  { baustein: "Weltfaktor (Salary-Faktor) und Welt-Börse: Würfel, Ausblick, Fans/Marketing voll elastisch", art: "echt", quelle: "lib/season/welt-boerse.ts (boerseSchritt, marktIndexNach, BOERSE); Würfel `spiel` (0,82 bis 1,24 gleichverteilt, Stempel weltBoerse = alt) nachgebaut aus lib/season/season-economy-factors.ts; Elastizität Sponsor 1, Fans/Marketing 1 (alt 0,7, Spiel 0,8/0,6). Angriff (B) ist Schalter `angriff` (im Spiel: leichte Näherung in kiHebelWahl)" },
  { baustein: "Notreserve statt Rücklage plus Puffer, Überhang als Budget, Gehälter folgen der Konjunktur", art: "echt", quelle: "Stempel `notReserve` (`lib/resolve/not-reserve.ts`, Regel `docs/regeln/not-reserve.md`); das Modell bildet sie mit den Schaltern `ruecklageFaktor`, `tbAnteil`, `angriff`, `lohnKonjunktur` nach, Messung `scripts/wirtschafts-benchmark/horten.ts`" },
  { baustein: "Geldsenken und Gebiets-Lohn (21.12., nur Modell-Schalter)", art: "schalter", quelle: "`zbKonjunktur` (Reparatur: Zahlungsbereitschaft wächst mit dem Wirtschaftsfaktor wie die Forderung), `gebietLohn` (Lohnniveau je Gebiet nach festen Einnahmen), `anlagenRendite`/`anlagenVerfall` (Gebäude-Rendite), `zielVerschiebung` (Kader-Ziel nach Reichtum), `hoehe.signal=kaderZiel` + `notWacht`, `senke` (Kassen-Abgabe, von Chris abgelehnt, nur Vergleich), `apronL2Anteil` (Vergleich); Messung `scripts/wirtschafts-benchmark/lang-21-12.ts`" },
  { baustein: "Heutige Vorstandsregel (21.12.): Gehaltsrahmen 100 % der festen Einnahmen (Ligageld + Sponsor-Garantie), Sperre 110 %, Polster-Bonus rollierend 50/33/15 %, Aufsteiger-Anteil, Lohn unten, Draft am Rahmen, Ausland unter denselben Regeln (TV-Geld je Gebiet, Sponsoren/Fans ohne Gebietsfaktor)", art: "schalter", quelle: "Stempel vorstandGehaltBasis, vorstandQuote (#2831/#2833), lohnUnten, draftGehaltRahmen (#2837), eigeneSponsoren; im Modell `rahmen`, `lohnUnten`, `startKasse`, `draftSterne`, `ligageld.eigenFest/puffer/ohneKraftEigen`; Messung `scripts/wirtschafts-benchmark/heute-21-12.ts`. Nicht abgebildet: Vertrauensverlauf (fest 5), Paket-Regel aus einer Rechenstelle (Ablöse und Gehalt ziehen getrennt vom Polster), Kaderpflicht-Freigabe als eigene Regel" },
  { baustein: "Ligageld (Sockel + Platz, Liga-2-Anteil) plus eigenes Geld nach Ruf, Aufstiegsprämie, Fallschirm, Abstiegs-/Aufstiegsklausel; Lohnniveau je Leistungsklasse", art: "schalter", quelle: "Konzept 20.12. `gehalt-ligageld-fable-20-12.md` (`ligageld`, `lohnKlassen`, beide Standard aus, nur mit `aufAb`); Vergleich `scripts/wirtschafts-benchmark/gehalt-ligageld.ts`; kein Code im Spiel" },
  { baustein: "Ablöse in Raten, Weiterverkaufsbeteiligung, Leihe, Vorvertrag", art: "fehlt", quelle: "Konzept FM-Bausteine, nicht modelliert" },
];

/**
 * Einsatzquote nach Rang im Kader (nach Gesamtwert, Rang 1 = Stärkster), Mittel am Abbild 20.12. (32 Teams, Spieltag 9, `scripts/entwicklung/misst-einsatzquote.ts`), leicht geglättet.
 * Streuung je Spieler und Saison: Normalverteilung mit 0,12, auf 0 bis 1 begrenzt. Spieler ohne Team: Liga-Mittel (Faktor 1).
 */
export const EINSATZ_QUOTE_NACH_RANG: readonly number[] = [0.78, 0.72, 0.71, 0.7, 0.6, 0.59, 0.59, 0.58, 0.57, 0.5, 0.46, 0.45, 0.33, 0.3, 0.25, 0.1];

// ── Parameter ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
export type Kontinent = "OLY" | "AUR" | "SOL" | "BRU" | "VES";

export type Parameter = {
  seed: number;
  saisons: number;
  /** `abloese` = echtes Modul, `konzept` = Fable-Reservationspreis (Vergleich). */
  preis: "abloese" | "konzept";
  /** `heute` = echtes Handgeld (Marktklasse), `staffel` = Chris 20.12. (Konzept 15.9). */
  handgeld: "heute" | "staffel";
  /** `oly` = Apron nur in unseren zwei Ligen (Stempel apronRegel alt), `alle` = in allen zehn (Standard, apronRegel neu), `aus`. */
  apron: "oly" | "alle" | "aus";
  /** Apron-Linien als Vielfache des Liga-Medians (Messung 20.12.). Standard = die Spiel-Konstanten 1,2/1,4. */
  apronLinien: [number, number];
  /** Apron-Sätze Zone 1/Zone 2 (Standard `null` = Spiel-Konstanten 0,8/1,6). */
  apronSaetze: [number, number] | null;
  /** Weltfaktor der Saison als salaryFactor (Spiel: Stufe, zahlt nur über 0,88) oder `eins` (alter Benchmark: immer voll). */
  apronFaktor: "eins" | "welt";
  /** Protokoll je Klub und Saison (nur Messung, `Ergebnis.apronLog`). */
  apronProtokoll: boolean;
  /** Anteil des Marktwerts, den ein Klub bekommt, wenn er einen Spieler MIT laufendem Vertrag an den freien Pool abgibt (Rückfederung über der Top-6-Kappe, Notverkauf im Minus, Ersetzen beim Kauf). Rückweg `OLY_GELD_KREISLAUF=alt`: 0,36 (Geld aus dem Nichts). Standard 0 = Abfindung (W1). */
  poolErloes: number;
  /** Neu (Standard, `poolErloes` = 0): Abfindung = Faktor × Jahresgehalt × Restjahre (mindestens ein halbes Jahr), wer einen Spieler mit laufendem Vertrag an den Pool abgibt; an niemanden gezahlt (Senke). Der Faktor ist `ABFINDUNG_FAKTOR` des Spiels. */
  poolAbfindung: number;
  /** Vertragsende unserer Teams: `vk` = Verkaufswert (MW × Verkaufsfaktor) wird gutgeschrieben (Regel 07.12.), `null` = ablösefrei, 0 (Chris 20.12.). */
  vertragsendeErloes: "null" | "vk";
  /** Alter, Entfaltung, Abbau und Karriereende wirken (Alter-Regel). Aus = Rang bleibt, nur Rauschen wie im Fable-Modell. */
  alter: boolean;
  /** Einsatz zählt (Stempel `entfaltungEinsatz`): die Entfaltung hängt zu 40 % an der Einsatzquote (Rang im Kader). Aus = Rückweg `OLY_ENTFALTUNG_EINSATZ=alt`. */
  einsatz: boolean;
  /** Spieler nach Karriereende werden als junge Neulinge wiedergeboren (Konzept A4), sonst schrumpft der Pool. */
  wiedergeburt: boolean;
  /** Start der Welt: "abbild" (Alter, Lebenslauf und Lücke zum Potenzial aus dem echten Spielstand, Standard) oder "liste" (alte Fassung aus der Spielerliste). */
  start: "abbild" | "liste";
  /** Stufe der Alters-Entwicklung (Stempel `entwicklungsRegel`): "neu6" (Alter, langsame Entfaltung) oder "neu7" (Standard seit 20.12.: Generationen halten die Spitze). */
  entwicklung: AlterStufe;
  /** Wiedergeburt: Start in Anteilen des neuen Potenzials (von, Spanne) und Potenzial-Zug zum Schnitt; Konzept: 0,55 + 0,17, Zug 0,10, Streuung ±15. */
  wbStart: [number, number];
  /** Obergrenze des Training-Thermostats (Faktor auf den Grundabbau, `ligaAbbauFaktor`); `null` = wie im Spiel je Stufe (neu6 1,6, neu7 2,0, `ENTWICKLUNGS_PARAMETER_NEU6/7.ligaFaktorMax`). */
  thermostatMax: number | null;
  wbPotZug: number;
  wbPotStreu: number;
  /** Grundentwicklung (Training) für Spieler im Team: Mittel und Ziel des Liga-Schnitts (neu6: 1,0 und 0). */
  trainingMittel: number;
  trainingZiel: number;
  /** Geldkraft je Kontinent (nur Einnahmen, Gehalt bleibt gleich, Chris 20.12. 09:46). */
  geldkraft: Record<Kontinent, number>;
  grundwert: number;
  liga2: Record<"AUR" | "SOL" | "BRU" | "VES", number>;
  /** Einnahmen unserer Liga 1/2 ohne Sponsor-Konzept (Ø 76 wie Rechnung 18.12.). */
  olyEinnahmen: [number, number];
  /** Sponsor-Konzept 15.7: Topf = satz × Ligagehälter + mf je Team; bremse = höchste Änderung je Saison. `null` = olyEinnahmen fest. */
  sponsor: { satz: number; mf: [number, number]; bremse: number; /** Topf-Satz der Liga 2 (Versuch 20.12.), fehlt = wie `satz`. */ satz2?: number } | null;
  /** PROBE 20.12.: dieselbe Topf-Regel auch im Ausland (Topf = satz × Ligagehälter, Überschuss = mfAnteil × Grundwert × Geldkraft × Liga-2-Faktor je Team). `null` = Formel wie heute. */
  sponsorAusland: { satz: number; mfAnteil: number; /** wie `sponsor.satz2` für die Auslands-Ligen 2. */ satz2?: number } | null;
  /** PROBE 20.12.: Ausbau erst über Rücklage und diesen Anteil der Einnahmen (Standard 0,25). */
  ausbauSchwelle: number;
  /** PROBE 20.12.: Auslandsklubs werfen beim Aufrüsten den Ersetzten nicht in den Pool (Abfindung), sondern setzen ihn auf die Verkaufsliste wie unsere Teams. */
  ersetzenListe: boolean;
  /** PROBE 20.12.: Vorstand gibt bei dünner Kasse weniger Gehaltsbudget frei: Faktor 1 − staerke × max(0, ab − Kasse÷Einnahmen). `null` = aus. */
  kasseBremse: { ab: number; staerke: number } | null;
  /** Gehaltsbudget in Anteilen der Einnahmen: unsere Liga (min, Spanne) und Ausland (min, Spanne). */
  gehaltsbudgetOly: [number, number];
  gehaltsbudgetAusland: [number, number];
  lohnIndexStart: number;
  /** Zielband der freien Spieler; der Lohnindex läuft dagegen (Konzept 15.6). */
  poolBand: [number, number];
  indexSchritt: number;
  verwaltung: number;
  handgeldJeBieter: number;
  handgeldStaffel: Array<[number, number]>;
  /** Kauf-Handgeld ab Marktwert (Konzept 15.9: 10 % ab MW 40). */
  handgeldKaufAb: number;
  handgeldKaufAnteil: number;
  rundenMitte: number;
  rundenEnde: number;
  einzelBieter: number;
  mehrBieter: number;
  verlaengerungKern: number;
  verlaengerungRest: number;
  abfindung: [number, number];
  kreditGrenze: number;
  bankZins: number;
  investorNach: number;
  ausbau: number;
  /** Aufschläge auf den Ablöse-Richtpreis für die besten 6 (Kern) und den einen Unverkäuflichen. */
  kernAufschlag: number;
  starAufschlag: number;
  unverkaeuflich: number;
  willWeg: number;
  upgradeLust: number;
  sichtListe: number;
  sichtFremd: number;
  heimAnteil: number;
  reichweite: { liga: number; kontinent: number; welt: number };
  marktlage: number;
  freiAufschlag: number;
  freiAbbau: number;
  reichBonus: number;
  kostenGewicht: [number, number];
  entwicklungRauschen: number;
  /**
   * Weltfaktor (Salary-Faktor, Chris 20.12.): wirkt auf Sponsor (Elastizität 1), Fans und Marketing (0,7), NICHT auf Marktwert und Gehalt (wie im Spiel).
   * `aus` = immer 1; `spiel` = je Saison gleichverteilt 0,82 bis 1,24 wie `lib/season/season-economy-factors.ts` (unabhängig, Mittel 1,03);
   * `boerse` = Vorschlag: bleibt eine Weile (Beharrung 0,55), Streuung 0,09, dazu 12 % je Saison ein Einbruch um 0,12 bis 0,25 (Aktiendepot);
   * Liste wie `0.8,0.85,0.9` = feste Folge ab Saison 1, danach 1 (Krisen-Szenario). Eigener Zufallsstrom, verändert nichts anderes.
   */
  weltfaktor: string;
  /** Wie viel vom Weltfaktor die Budgetplanung vorab einrechnet (Spiel: Ausblick über 5 Saisons sichtbar, 1 = voll, 0 = gar nicht). */
  ausblick: number;
  /** Anteil Sponsor an den Einnahmen der Auslandsklubs (Rest Fans/Marketing); bei unseren Ligen aus dem Topf bestimmt. */
  sponsorAnteilAusland: number;
  /** Vorschlag „Angriff“: ehrgeizige Vorstände geben Kasse über der Reserve als Gehalts- und Transferbudget frei (null = aus). */
  angriff: null | { ab: number; anteil: number; schwelle: number; sonst: number };
  /** Vorschlag „kleine Notreserve“ (Chris 20.12.): Faktor auf die Rücklage (q × Gehaltssumme, q 5 bis 25 % nach Finanzwert); 1 = heute. */
  ruecklageFaktor: number;
  /** Anteil der Kasse über der Rücklage, den ein Klub für Ablösen einsetzt: `null` = heute (0,5 + 0,4 × Wille), Zahl = fester Anteil (Vorschlag 1,0 bis 0,9). */
  tbAnteil: number | null;
  /** Vorschlag „Gehälter folgen der Konjunktur“: Forderungen neuer Verträge × (geglätteter Weltfaktor)^Elastizität. 0 = heute (nur der Pool-Index). */
  lohnKonjunktur: number;
  /** Reparatur 21.12.: Zahlungsbereitschaft und Lernen am Markt rechnen mit demselben Konjunktur-Faktor wie die Forderung (aus = altes Verhalten). */
  zbKonjunktur?: boolean;
  /** Lohnniveau je Gebiet nach Geld (Chris 21.12.): Forderungen und Zahlungsbereitschaft steigen mit (Ø feste Einnahmen des Gebiets ÷ Ø aller Klubs) ^ `gebietLohn`; nicht 1:1 (0,35 heißt: bei 1,7-facher Kraft rund 20 % mehr). Wird je Saison neu gerechnet. */
  gebietLohn?: number;
  /** LOHNREGLER JE GEBIET (Chris 21.12., nur Modell): statt einem Lohnniveau für die ganze Welt regelt jedes Gebiet sein eigenes Niveau (Faktor auf Forderung und Zahlungsbereitschaft) aus seinem eigenen Kader-Signal und seinen eigenen Notkrediten (Schalter `lohnKlassen.hoehe.signal = "kaderZiel"`). `schritt`/`schwelle`/`luftAb` wie beim Welt-Regler, das Welt-Lohnniveau bleibt dann fest. Fehlt = ein Regler für alle. */
  reglerJeGebiet?: { /** Ab hier (Saison) regelt das Gebiet; davor bleibt das Niveau bei 1. */ ab?: number; /** Anteil, mit dem das Gebiets-Niveau in Richtung des Welt-Mittels gezogen wird (Feder, 0 = frei). */ feder?: number; /** Soll-Kader je Gebiet [Liga 1, Liga 2] inkl. Entwicklungsplätze (Chris 21.12.). Mit `soll` + `zone` regelt das Gebiet auf den Mittelwert seiner Kader (Abstand zum Soll, Mittel der beiden Ligen), nicht auf den Anteil satter/knapper Klubs. */ soll?: Partial<Record<Kontinent, [number, number]>>; /** Totzone in Spielern: Mittel-Abstand über +zone → Löhne rauf, unter −zone → runter. */ zone?: number; /** Geld treibt die Löhne (Chris 21.12.): liegt die Kasse im Gebiets-Mittel über diesem Vielfachen der festen Einnahmen, steigt das Lohnniveau des Gebiets auch bei vollem Kader (außer der Kader liegt unter Soll). */ kasseAb?: number; /** Überschuss geht in Gebäude (Ausbau-Fluss ÷ Einnahmen, Gebiets-Mittel): liegt er über diesem Wert, steigt das Lohnniveau des Gebiets (Geld treibt die Löhne), außer der Kader liegt unter Soll. */ ausbauAb?: number };
  /** Gebäude-Rendite (Chris 21.12., Fanshop u. a.): je Saison zahlen die Anlagen `anlagenRendite` × Bestand als zusätzliche Einnahme (neues Geld von außen), und der Bestand verfällt um `anlagenVerfall`. 0/fehlt = wie bisher. */
  anlagenRendite?: number;
  anlagenVerfall?: number;
  /**
   * GEBÄUDE-ARTEN (Chris 21.12., nur Modell): statt einer Rendite für alles teilt sich das Ausbau-Geld in drei Gebäude auf (Anteile `anteil`, Summe 1), mit eigener Rendite je Saison (`rendite`, Anteil am Bestand):
   * Fanshop = flach (mal Fan-Faktor des Weltfaktors); Marketing/Sponsoren = hängt am Ruf und am Weltfaktor (Sponsor-Elastizität 1);
   * Stadion = hängt an den Fans (Ruf ^ `fanExp`) und hat eine Kapazität: wirksamer Bestand = Bestand ÷ (1 + Bestand ÷ (`kap` × Einnahmen)), also sättigt es. Verfall `anlagenVerfall` gilt für alle drei.
   * Fehlt = eine Rendite `anlagenRendite` für alles (wie bisher).
   */
  gebaeudeArten?: { fanshop: { anteil: number; rendite: number }; marketing: { anteil: number; rendite: number }; stadion: { anteil: number; rendite: number; kap: number; fanExp: number } };
  /** Kader-Ziel nach Reichtum (Chris 21.12.): Verschiebung des Kaderziels der normalen Plätze je Gebiet, [Liga 1, Liga 2] (additiv vor dem Runden). Fehlt = 0. */
  zielVerschiebung?: Partial<Record<Kontinent, [number, number]>>;
  /**
   * GELDSENKE (Konzept 21.12., nur Modell): Kasse über `schwelle` × feste Einnahmen (zusätzlich zur Rücklage) wird je Saisonende zum Anteil `anteil` abgeschöpft.
   * `ziel: "ausbau"` = Geld geht in Anlagen/Investitionen (weg aus der Welt, kein Ruf-Gewinn), `"liga"` = Solidartopf der Liga, geht gleichmäßig an Klubs unter ihrer Schwelle (Umverteilung, Weltsumme bleibt), Rest in Ausbau.
   * `ab2` = zweiter Anteil, der ab `schwelle2` × feste zusätzlich greift (Steigerung). Fehlt = aus.
   */
  senke?: { schwelle: number; anteil: number; ziel: "ausbau" | "liga"; schwelle2?: number; anteil2?: number; /** Anteil des Topfes ausländischer Ligen, der gebietsübergreifend gleichmäßig an alle 40 Olympiade-Klubs geht (Variante c). */ olyAnteil?: number };
  /** Apron-Verteilung (Variante b, 21.12.): Anteil des Ausgleichs, den die Klubs unter der Linie der Liga 1 an die Liga 2 desselben Gebiets weitergeben (gleichmäßig je Klub). 0 = wie heute. */
  apronL2Anteil?: number;
  /** Elastizität von Fans und Marketing gegenüber dem Weltfaktor (Spiel: Marketing 0,8, Tickets 0,6, im Mittel etwa 0,7; Sponsor immer 1). */
  fansElast: number;
  /** Gehaltsmarkt (Scheibe 1): `alt` = Forderung nur nach Leistung und Lohnindex, Aufschlag für Freie linear abnehmend (heutiges Spiel); `markt` = Wesen, Klub-Reiz, Zahlungsbereitschaft, Lernen am Markt. */
  gehaltsMarkt: "alt" | "markt";
  /** Ab diesem Marktwert gilt ein Vertragsloser als „gut“ (Messung: wer holt ihn, was kostet er). Standard 40 (Handgeld-Staffel ab 30 %). */
  gutMw: number;
  /**
   * Zuschauer-, Merch- und Marketing-Einnahmen nach Chris (20.12.): Tickets Elastizität `ticket`, Marketing nach unten `mRunter`, nach oben `mHoch`;
   * `tAnteil` = Anteil der Tickets an diesem Nicht-Sponsor-Teil (Annahme, nicht gemessen). null = alter Stand (alles mit `fansElast`).
   */
  fansTeil: { ticket: number; tAnteil: number; mRunter: number; mHoch: number } | null;
  /** Elastizität der Marktwerte gegenüber dem Weltfaktor (0/0 = Marktwerte folgen dem Faktor nicht, so im Spiel seit Chris 20.12.; Versuch: 0,5/1 über `--markt`). */
  markt: { runter: number; hoch: number };
  /** Je Saison den Stand jedes Klubs mitgeben (für Auswertungen je Klub, kostet Speicher). */
  klubDaten: boolean;
  /**
   * Auf- und Abstieg (Messung 20.12., nur Modell): am Saisonende wird je Liga ein Tabellenplatz aus der Kaderstärke (Top 6 nach Marktwert, logarithmisch) plus
   * Rauschen `rauschen` (Streuung des Saisonverlaufs, 0 = Platz ist genau die Stärke) gebildet; die `anzahl` letzten der Liga 1 tauschen mit den `anzahl` ersten der Liga 2
   * (Spiel: `RELEGATION_COUNT` 3, Playoff-Regel alt). `rufRang` = Anteil, mit dem der Ruf jedes Klubs jährlich zum Platz-Ziel (90 − 3,5 je Platz) wandert (0 = Einnahmen
   * hängen nicht am Platz), `rufWechsel` = Ruf-Änderung beim Aufstieg (+) bzw. Abstieg (−). `null` = Klubs bleiben für immer in ihrer Liga (Standard, alle bisherigen Läufe).
   */
  /**
   * TV-Geld (Versuch 20.12., neuer Baustein): je Klub und Saison feste Summe `l1`/`l2` (mal Geldkraft des Kontinents, unabhängig vom Weltfaktor), nach dem Tabellenplatz der Vorsaison gestaffelt:
   * Gewicht 1 + spreiz·(1 − 2·(Platz−1)/19). Braucht `aufAb` (Tabellenplatz). `null` = aus.
   */
  /** Gehaltsniveau der Liga 2 (Versuch 20.12.): Faktor auf jedes Gehalt, das ein Klub der Liga 2 vereinbart (1 = wie Liga 1). */
  lohnL2?: number;
  tv: null | { l1: number; l2: number; spreiz: number };
  aufAb: null | { anzahl: number; rauschen: number; rufRang: number; rufWechsel: number; /** Mehr Sponsor-Geld nach Tabellenplatz der Vorsaison: Gewicht 1 + s·(1 − 2·(Platz−1)/(n−1)), also Platz 1 = 1+s, letzter = 1−s (Versuch 20.12.); neue Auf-/Absteiger zählen neutral. 0/fehlt = aus. */ platzSpreizung?: number };
  /**
   * KONZEPT 20.12. (Gehalt und Ligageld, nur Modell): Einnahmen aller Klubs = Ligageld (TV-Geld) + eigenes Geld (Sponsoren, Fans, Marketing).
   * Ligageld je Klub = `tv1` × Kraft des Kontinents (`kraft`, fehlt = Geldkraft) × (Liga 2: `tv2Anteil`) × (`sockel` + (1 − `sockel`) × Platzgewicht); das Platzgewicht läuft
   * linear von 1 + `spreiz` (Platz 1 der Vorsaison) bis 1 − `spreiz` (Platz 20); Aufsteiger zählen als 18 bis 20, Absteiger als 1 bis 3. Der Topf hängt am Weltfaktor,
   * nicht an den Gehältern. Eigenes Geld = `eigen` × Kraft × (Liga 2: `sicht2`) × (0,5 + Ruf ÷ 100); der Ruf folgt mit `aufAb.rufRang` dem Gesamtrang über beide Ligen
   * (92 − 2 je Rang), ist also träge. `fallschirm` = Anteil der Ligageld-Lücke im ersten und zweiten Jahr nach dem Abstieg. `abKlausel` / `aufKlausel` = alle laufenden
   * Gehälter des Klubs sinken beim Abstieg bzw. steigen beim Aufstieg um diesen Anteil. Wirkt nur mit `aufAb`. `null` = Sponsor-Topf wie bisher.
   */
  ligageld: null | { tv1: number; tv2Anteil: number; sockel: number; spreiz: number; eigen: number; sicht2: number; fallschirm: [number, number]; abKlausel: number; aufKlausel: number; /** Anteil der besten 6, die nach dem Abstieg weg wollen. */ abWeg: number; /** Einmalzahlung beim Aufstieg als Anteil von `tv1` × Kraft. */ aufPraemie: number; /** Platz, als der ein Auf- oder Absteiger im ersten Jahr beim Ligageld zählt (z. B. 10 = Mittelfeld); fehlt = Aufsteiger 18–20, Absteiger 1–3. */ neuPlatz?: number; /** Chris 20.12.: Platzgeld als Preisgeld. Der Platz-Teil wird nicht nach dem Vorjahresplatz über die Saison gezahlt, sondern am Saisonende für den in dieser Saison und Liga erreichten Platz (vor dem Fenster). Geplant (Gehaltsbudget) wird mit dem Vorjahresplatz; Aufsteiger planen als 18 bis 20, Absteiger mit `neuPlatzAb`. */ preisgeld?: boolean; /** Platz, mit dem ein Absteiger plant (fehlt = `neuPlatz` bzw. 1 bis 3). */ neuPlatzAb?: number; kraft?: Partial<Record<Kontinent, number>>; /** 21.12.: fester Sponsor-Topf je Klub im Mittel (Spiel `eigeneSponsoren`: 18 C), mal Weltfaktor, nach Ruf verteilt; ersetzt `eigen` für den festen Teil. */ eigenFest?: number; /** Fans/Marketing-Puffer (Liga 1 / Liga 2, C bei Faktor 1), zählt nicht zu den festen Einnahmen. */ puffer?: [number, number]; /** Wenn gesetzt: Sponsoren und Puffer bekommen KEINE Geldkraft des Kontinents (Chris 21.12.: nur das TV-Geld ist je Gebiet ein Vielfaches). */ ohneKraftEigen?: boolean; /** Bundesliga-Weg (Chris 21.12.): Platzgeld nach einer Mehrjahreswertung über beide Ligen statt nach einem einzelnen Platz, gezahlt während der Saison. Gewichte je Saison, jüngste zuerst (z. B. [5,4,3,2,1]); Liga-2-Platz p zählt als 20 + p. Schließt `preisgeld` aus; mit `neuPlatz` zählt ein Auf- oder Absteiger im ersten Jahr fest als dieser Platz. */ wertung?: number[] };
  /**
   * KONZEPT 20.12. (nur Modell): Lohnniveau je Leistungsklasse. Vier Klassen nach Marktwert-Rang in der Welt (fließend dazwischen); je Spieler zählt sein Arbeitgeber +1, wenn er
   * den Kader nicht voll bekommt oder über Budget zahlt, und −1, wenn der Kader voll und das Budget nicht ausgeschöpft ist. Liegt das Mittel einer Klasse um mehr als `oben` über dem Mittel
   * aller Spieler, sinkt ihr Aufschlag um `schritt`, um mehr als `unten` darunter steigt er; die vier Aufschläge werden danach auf Mittel 1 gebracht. Das Welt-Lohnniveau bleibt daneben bestehen.
   * `null` = ein Lohnniveau für alle (Standard).
   */
  lohnKlassen: null | { schritt: number; oben: number; unten: number; /** Weiche Bremse (kein Deckel): je Saison zieht dieser Anteil jeden Klassen-Aufschlag zurück Richtung 1; je weiter weg, desto stärker. Fehlt = 0. */ feder?: number; /** Startwerte der vier Klassen-Aufschläge (schwach → stark), fehlt = alle 1. */ start?: [number, number, number, number]; /** Wie im Spiel (`lohn-klassen-spielstand.ts`): Last = Gehaltssumme ÷ Budget wird je Gruppe (unsere Liga / Ausland) durch den Median geteilt. */ medianLast?: boolean; /** Weicher Regler der allgemeinen Lohnhöhe aus dem MITTEL des Drucks: über `schwelle` sinkt die Höhe um `schritt`, unter −`schwelle` steigt sie; ersetzt das Pool-Band. Keine Kappen. */ hoehe?: { schritt: number; schwelle: number; /** `kader`: Signal = Anteil der Klubs mit Kader unter Ziel minus Anteil mit Kader ab `luftAb` (statt Druck-Mittel). */ signal?: "druck" | "kader" | "kaderZiel"; luftAb?: number; /** Kassen-Wächter (Reparatur 21.12.): Anteil der Klubs mit Notkredit in dieser Saison; ab dem ersten Wert wird die Lohnhöhe nicht mehr angehoben, ab dem zweiten gesenkt. */ notWacht?: [number, number] } };
  /** Start unserer Liga wie im Spiel statt nach den Einnahmen der Regel: Gehaltssumme je Klub zum Start in Liga 1 / Liga 2 (Mittel der Liga, je Klub nach Einnahmen gestaffelt). `null` = 96 % der Einnahmen (Standard). */
  startLohn: null | [number, number];
  /**
   * HEUTIGE VORSTANDSREGEL (21.12., Messung „heutige Geldregeln“): Gehaltsrahmen = `quote` × feste Einnahmen (Ligageld + Sponsor-Garantie; Fans/Marketing sind Puffer), Sperre `sperre` × feste für Zusätze,
   * Polster-Bonus rollierend: je Saison geben die Vorstände den Anteil `anteile` (ehrgeizig / normal / sparsam) vom Polster über der Rücklage zusätzlich als Gehalt frei, begrenzt auf `max` × feste Gesamtquote;
   * Aufsteiger zählen im ersten Jahr mindestens mit `aufsteiger`. Der Startdraft bindet sich an `draft` × feste. `null` = Gehaltsbudget wie bisher (Anteil an allen Einnahmen).
   */
  rahmen: null | { quote: number; sperre: number; max: number; anteile: [number, number, number]; aufsteiger: number; draft: number };
  /** Lohn unten (Stempel lohnUnten): Boden des Faktors für schwache Spieler (Spiel 0,65, Smoothstep MW 10 bis 48). `null` = aus. */
  lohnUnten: number | null;
  /** Kasse unserer Teams nach dem Startdraft (Liga 1 / Liga 2); `null` = 62 wie bisher. */
  startKasse: null | [number, number];
  /** Draft unserer Teams (nur mit `rahmen`): 0 = wie bisher (jeder Platz höchstens 1,7 × Durchschnitt des Rests), sonst: der Rest des Budgets minus `fuell` je offener Platz darf an einen Spieler gehen (Sterne und billige Füller), `skew` > 1 zieht stärker zu teuren Spielern. */
  draftSterne: null | { fuell: number; skew: number };
  /**
   * KONZEPT 20.12. (nur Modell): Kadertiefe vor Qualität. Ein Klub unter seinem Kaderziel hält beim Kauf und bei der Verlängerung für jeden weiteren offenen Platz
   * den Preis eines Ergänzungsspielers (`kaderReserve` × Lohnniveau der schwächsten Klasse) im Gehaltsbudget frei. 0 = aus (Standard: der Klub gibt alles für den Besten aus).
   */
  kaderReserve: number;
  /**
   * KONZEPT 20.12. (nur Modell): Kaderplan „erst `min` Plätze, dann Qualität“. (a) Beim Kauf und bei der Verlängerung bleibt für jeden offenen Platz bis `min` der Preis
   * eines günstigen Ergänzungsspielers (20-%-Stelle der Forderungen im freien Pool) im Gehaltsbudget frei. (b) Umbau: reicht der Raum trotzdem nicht, setzt der Klub
   * seine am Marktwert gemessen teuersten Verträge (höchstens `umbauMax`) auf die Liste und darf sie auch am Mindestkader verkaufen. (c) Am Fensterende füllt er aus dem
   * freien Pool bis `min` auf, solange Gehaltsbudget und Kasse reichen (kein Zwang). `null` = aus (Standard).
   */
  kaderPlan: null | { min: number; umbauMax: number };
  /** Verschiebung des Kaderziels der normalen Plätze (additiv vor dem Runden, Entwicklungsplätze nicht mitgezählt). 0 = heute. */
  kaderVerschiebung: number;
  /**
   * Erstverteilung nach dem Draft: `null` = wie heute im Modell (Sterne zuerst, viele Klubs bleiben unter dem Ziel und werden erst im Spiel auf 10 aufgefüllt);
   * Zahl = mittleres Kaderziel der normalen Plätze direkt nach dem Draft (Klub-Ziel = Zahl ± Wille und Liga), jeder Klub füllt mit gleichmäßig verteiltem Budget.
   */
  startKader: number | null;
  /**
   * Entwicklungsplätze (Chris 20.12., im Spiel gebaut: Stempel `entwicklungsplaetze`): zu den höchstens 16 normalen Plätzen kommen `plaetze` Plätze, auf die nur
   * Spieler bis `maxAlter` dürfen (Regel, kein Deckel). `lust` = Grundneigung eines Klubs, einen freien Entwicklungsplatz zu füllen (steigt mit Wille und
   * Kassenlage), `minLuecke` = Potenzial minus Stärke, ab der ein Spieler als Talent gilt, `budgetAnteil` = wie viel vom Gehalt dieser Spieler
   * das Vorstands-Gehaltsbudget belastet (1 = voll), `apron` = zählt ihr Gehalt für den Apron, `einsatz` = Einsatzquote für die Entfaltung
   * (`bank` = nach Rang im Kader wie heute, Zahl = fest zugesichert). `null` = aus (heute).
   */
  entw: null | { plaetze: number; maxAlter: number; lust: number; minLuecke: number; budgetAnteil: number; apron: "zaehlt" | "ohne"; einsatz: "bank" | number };
  /**
   * Stempel `schattenBremse` (Chris 20.12., „keine harten Deckel“): `neu` (Standard wie im Spiel) = keine Rückfederung an die Top-6-Kappe der Auslandsklubs, das Geld bremst;
   * `alt` = Kappe 1,1/0,8 × bestes eigenes Team mit Rückfederung (Rückweg `OLY_SCHATTEN_BREMSE=alt`). Kaderziel 13 bis 14 und „gute Freie sofort neu verpflichten“ stehen
   * im Spiel in `lib/schatten/schatten-kern.ts`; dieses Modell hat eigene Käufe (`fenster`) und bildet sie über Gehaltsbudget und Poolband ab.
   */
  schattenBremse: "alt" | "neu";
};

export const STANDARD: Parameter = {
  seed: 1,
  saisons: 30,
  preis: "abloese",
  handgeld: "staffel",
  apron: "alle",
  apronLinien: [APRON_LINE_1_MEDIAN_FACTOR_SCHARF, APRON_LINE_2_MEDIAN_FACTOR_SCHARF],
  apronSaetze: null,
  apronFaktor: "welt",
  apronProtokoll: false,
  poolErloes: 0,
  schattenBremse: "neu",
  poolAbfindung: ABFINDUNG_FAKTOR,
  vertragsendeErloes: "null",
  alter: true,
  einsatz: true,
  wiedergeburt: true,
  start: "abbild",
  entwicklung: "neu7",
  wbStart: [0.55, 0.17],
  thermostatMax: null,
  wbPotZug: 0.1,
  wbPotStreu: 15,
  trainingMittel: 1.0,
  trainingZiel: 0,
  geldkraft: { OLY: 1, AUR: 1.45, SOL: 1.22, BRU: 0.86, VES: 0.68 },
  grundwert: 110,
  liga2: { AUR: 0.65, SOL: 0.72, BRU: 0.85, VES: 0.88 },
  olyEinnahmen: [84, 68],
  sponsor: { satz: 1, mf: [25, 21], bremse: 0.06 },
  sponsorAusland: { satz: 1, mfAnteil: 0.28 },
  ausbauSchwelle: 0.25,
  ersetzenListe: true,
  kasseBremse: null,
  gehaltsbudgetOly: [0.72, 0.12],
  gehaltsbudgetAusland: [0.72, 0.12],
  lohnIndexStart: 0.8,
  poolBand: [380, 520],
  indexSchritt: 0.03,
  verwaltung: 0.02,
  handgeldJeBieter: 0.25,
  handgeldStaffel: [[20, 0.05], [40, 0.15], [75, 0.3], [9999, 0.5]],
  handgeldKaufAb: 40,
  handgeldKaufAnteil: 0.1,
  rundenMitte: 8,
  rundenEnde: 12,
  einzelBieter: 0.25,
  mehrBieter: 0.1,
  verlaengerungKern: 0.88,
  verlaengerungRest: 0.5,
  abfindung: [0.25, 1.0],
  kreditGrenze: 0.5,
  bankZins: 0.1,
  investorNach: 3,
  ausbau: 0.3,
  kernAufschlag: 1.2,
  starAufschlag: 1.45,
  unverkaeuflich: 1,
  willWeg: 0.03,
  upgradeLust: 0.8,
  sichtListe: 30,
  sichtFremd: 15,
  heimAnteil: 0.5,
  reichweite: { liga: 1.0, kontinent: 0.8, welt: 0.3 },
  marktlage: 0.12,
  freiAufschlag: 0.3,
  freiAbbau: 0.1,
  reichBonus: 0.15,
  kostenGewicht: [0.35, 0.8],
  entwicklungRauschen: 0.1,
  weltfaktor: "boerse",
  ausblick: 1,
  sponsorAnteilAusland: 0.8,
  angriff: null,
  ruecklageFaktor: 1,
  lohnKonjunktur: 0,
  zbKonjunktur: false,
  tbAnteil: null,
  klubDaten: false,
  tv: null,
  aufAb: null,
  ligageld: null,
  lohnKlassen: null,
  startLohn: null,
  rahmen: null,
  lohnUnten: null,
  startKasse: null,
  draftSterne: null,
  kaderReserve: 0,
  kaderPlan: null,
  gehaltsMarkt: "alt",
  gutMw: 40,
  kaderVerschiebung: 0,
  startKader: null,
  entw: null,
  fansElast: 1,
  fansTeil: { ticket: 0.5, tAnteil: 0.6, mRunter: 2, mHoch: 1 },
  markt: MARKT_ELASTIZITAET,
};

// ── Kleinkram ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash01 = (a: number, b: number) => {
  let h = Math.imul(a + 1, 2654435761) ^ Math.imul(b + 7, 40503);
  h ^= h >>> 13;
  h = Math.imul(h, 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const summe = <T>(a: readonly T[], f: (x: T) => number) => a.reduce((s, x) => s + f(x), 0);
export const gini = (werte: number[]): number => {
  const w = werte.map((x) => Math.max(0, x)).sort((a, b) => a - b);
  const n = w.length;
  const s = summe(w, (x) => x);
  if (n === 0 || s <= 0) return 0;
  let g = 0;
  w.forEach((x, i) => (g += (2 * (i + 1) - n - 1) * x));
  return g / (n * s);
};
const median = (w: number[]) => {
  if (!w.length) return 0;
  const s = [...w].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)]!;
};

// ── Daten ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
type Roh = { id: string; rating: number; marketValue: number; salaryDemand: number; potential: number | null };
export function ladeSpielerliste(wurzel = process.cwd()): Roh[] {
  const l = JSON.parse(fs.readFileSync(path.join(wurzel, "data/generated/oly-player-stats.json"), "utf8")) as Roh[];
  return l.map((p) => ({ id: p.id, rating: p.rating, marketValue: p.marketValue, salaryDemand: p.salaryDemand, potential: p.potential ?? null }));
}

/** Abstand der Spielerlisten-Stärke („rating“, Mittel 42) zum Gesamtwert im Spiel (Mittel 59, Median beider Verteilungen am Abbild 20.12.: 16,4). Potenzial und Obergrenze 95 stehen im Spiel auf der Gesamtwert-Skala. */
export const RATING_ZU_GESAMTWERT = 16.4;

type StartZeile = { alter: number; entw: string; verlauf: string; abbauStart: number; tempo: number; karriereEnde: number; luecke: number };
/** Start-Abbild (Alter, Lebenslauf, Lücke zum Potenzial je Spieler) aus `data/generated/generationen-start.json`; `null`, wenn die Datei fehlt. */
export function ladeStartAbbild(wurzel = process.cwd()): Map<string, StartZeile> | null {
  const datei = path.join(wurzel, "data/generated/generationen-start.json");
  if (!fs.existsSync(datei)) return null;
  const j = JSON.parse(fs.readFileSync(datei, "utf8")) as { zeilen: Array<[string, number, string, string, number, number, number, number]> };
  return new Map(j.zeilen.map(([id, alter, entw, verlauf, abbauStart, tempo, karriereEnde, luecke]) => [id, { alter, entw, verlauf, abbauStart, tempo, karriereEnde, luecke }] as const));
}

type Entwicklung = "wunder" | "blitz" | "schnell" | "normal" | "spaet" | "langsam" | string;
type Spieler = {
  i: number;
  id: string;
  rating: number;
  pot: number;
  alter: number;
  entw: Entwicklung;
  verlauf: string;
  abbauStart: number;
  tempo: number;
  karriereEnde: number;
  mw: number;
  sal: number;
  klub: Klub | null;
  lohn: number;
  rest: number;
  weg: boolean;
  liste: 0 | 1 | 2;
  warte: number;
  geht: boolean | undefined;
  neuling: boolean;
  /** Geldsinn 0 bis 1 (fest je Spieler, aus Hash, kein Zufallsstrom). */
  geld: number;
  /** Faktor des Vertragslosen am Markt (Lernen am Markt), nur `gehaltsMarkt = markt`. */
  stand: number;
  /** Rating vor einer und vor zwei Saisons (Schwung). */
  rA1: number;
  rA2: number;
  /** Steht auf einem Entwicklungsplatz. */
  es: boolean;
  /** Marktwert beim Eintritt auf den Entwicklungsplatz. */
  emw: number;
};
type Kredit = { geber: Klub | null; rest: number; zins: number; laufzeit: number };
type Klub = {
  i: number;
  liga: string;
  kont: Kontinent;
  stufe: 1 | 2;
  oly: boolean;
  gk: number;
  ruf: number;
  wille: number;
  kasse: number;
  kader: Spieler[];
  kredite: Kredit[];
  sanierung: boolean;
  sanJahre: number;
  cc: boolean;
  spons?: number;
  tb: number;
  kaufte: boolean;
  /** Saisons mit neuem Kredit über den ganzen Lauf. */
  kSais: number;
  /** Gehalts-Zusatz aus „Angriff“ dieser Saison (Jahresbetrag). */
  angr: number;
  /** Saison, in der der Klub als Aufsteiger spielt (nur Messung 21.12.). */
  aufS?: number;
  /** Anlagen (Gebäude, Ausbau) zum Anschaffungswert: Summe des Ausbaus ohne Abschreibung. */
  anlagen: number;
  /** Anlagen je Gebäude-Art (nur mit `gebaeudeArten`): Fanshop, Marketing, Stadion. */
  aF: number;
  aM: number;
  aS: number;
  /** Ligageld: Platz der Vorsaison in der heutigen Liga (Aufsteiger 18–20, Absteiger 1–3), fehlt = Mittel. */
  tvPlatz?: number;
  /** Ligageld-Mehrjahreswertung: Gesamtplätze über beide Ligen (1 bis 40), jüngste Saison zuerst. */
  hist?: number[];
  /** Ligageld: 1 = erste, 2 = zweite Saison nach dem Abstieg (Fallschirm), sonst 0/fehlt. */
  fall?: number;
  /** Tabellenplatz der Vorsaison (nur `aufAb`), fehlt = neutral. */
  platz?: number;
  /** Kaderplan: in diesem Fenster im Umbau (darf auch am Mindestkader verkaufen). */
  umbau?: boolean;
};

export type LigaZeile = {
  /** Anteil der Klubs mit höchstens 10 bzw. 11 Spielern am Saisonende. */
  kaderMind10: number;
  kaderMind11: number;
  liga: string;
  einnahmen: number;
  gehaltsquote: number;
  kasse: number;
  kasseMedian: number;
  kasseMin: number;
  kasseMax: number;
  kasseGini: number;
  schuld: number;
  imMinus: number;
  sanierung: number;
  notkredite: number;
  investorRettungen: number;
  kader: number;
  kaderMin: number;
  kaderMax: number;
  kaderMw: number;
  top6: number;
  alter: number;
  gehalt: number;
  top100: number;
  sterne: number;
  zugaenge: number;
  kaeufe: number;
  abloeseZuMw: number | null;
  handgeld: number;
  abfindung: number;
  zinsen: number;
  apronAbgabe: number;
  geldAusNichts: number;
  transferBudget: number;
  kannStammspieler: number;
  /** Klubs mit mindestens einem offenen Kredit am Saisonende. */
  klubsMitKredit: number;
  /** Geld in den Ausbau (Senke) je Team. */
  ausbau: number;
  /** Kasse ÷ Einnahmen der Liga (Wächter: Meldung über 1,2). */
  kasseZuEinnahmen: number;
  /** Zusatzbudget durch „Angriff“ je Team. */
  angriffGeld: number;
  /** Reinvermögen je Team (Kasse − Schulden + Kader-Marktwerte + Anlagen) und seine Teile, Mittel der Liga; `vorSprung` = ohne den Marktsprung zur kommenden Saison. */
  vermoegen: { kasse: number; kaderMw: number; anlagen: number; gesamt: number; vorSprung: number };
};

export type EntwPl = {
  /** Spieler auf Entwicklungsplätzen am Saisonende, Klubs mit mindestens einem, Ø Alter, Stärke, Potenzial, Reife (Stärke ÷ Potenzial), Marktwert, Gehalt, Anteil an der Gehaltssumme der Welt. */
  nEs: number; klubsMit: number; alter: number; rating: number; pot: number; reife: number; mw: number; lohn: number; lohnAnteil: number;
  /** Netto-Entwicklung dieser Saison (Netto-Punkte wie im Spiel) je Spieler: auf Entwicklungsplatz, junge Talente (bis Altersgrenze, Lücke ≥ minLuecke) auf normalem Platz, junge Talente ohne Verein. */
  nettoEs: number; nettoNorm: number; nettoPool: number; luckeEs: number; luckeNorm: number; luckePool: number; anzNorm: number; anzPool: number;
  /** Zugänge auf Entwicklungsplätze dieser Saison, Abgänge auf normale Plätze („Absolventen“): Anzahl, Marktwert-Gewinn je Absolvent, Reife und Stärke beim Abgang. */
  zug: number; grad: number; gradGewinn: number; gradReife: number; gradRating: number;
  /** Klubs über 18 Spieler, Ø normale Plätze, Ø alle Spieler. */
  ueber18: number; normMittel: number; gesamtMittel: number;
};

export type WeltZeile = {
  saison: number;
  kasseSumme: number;
  kasseGini: number;
  mwMittel: number;
  ratingMittel: number;
  /** Mittlerer Marktwert der 100 teuersten Spieler. */
  top100Mw: number;
  mwInflation: number;
  mwInflationGesamt: number;
  gehaltMittel: number;
  gehaltInflation: number;
  gehaltInflationGesamt: number;
  forderungMittel: number;
  lohnIndex: number;
  /** Lohnniveau je Gebiet (nur mit `reglerJeGebiet`). */
  gebietNiveau?: Record<string, number>;
  /** Kasse ÷ feste Einnahmen je Gebiet (nur mit `reglerJeGebiet`). */
  gebietKasseQ?: Record<string, number>;
  /** Ausbau-Fluss ÷ Einnahmen je Gebiet (nur mit `reglerJeGebiet`). */
  gebietAusbauQ?: Record<string, number>;
  einnahmenSumme: number;
  pleiten: number;
  notkredite: number;
  imMinus: number;
  sanierung: number;
  wechsel: { gesamt: number; unterKlubs: number; ausPool: number; anPool: number };
  /** Verkäufe zwischen Klubs mit bekanntem Einkaufspreis (Ablöse + Handgeld beim Zugang): Anzahl, davon mit Gewinn, Summe des Gewinns (nur die Gewinne). Spieler aus dem Startdraft haben keinen bekannten Preis und zählen nicht. */
  gewinnVerk: { bekannt: number; mitGewinn: number; gewinnSumme: number; verkaufSumme: number };
  /** Vereinsjahre aller Spieler unter Vertrag am Saisonende: Anzahl je Klasse 1 / 2 / 3–4 / 5–9 / 10+ und Mittel. */
  vereinsJahre: { klassen: number[]; mittel: number };
  /** Freie Spieler mit Marktwert unter 20 und alle Spieler dieser Klasse (Chris: sollen gepickt werden statt im Pool zu bleiben). */
  schwach: { frei: number; alle: number; frei15: number; alle15: number };
  abloeseZuMw: number | null;
  anteilUnter09: number;
  anteilUeber11: number;
  bietgefecht: number;
  verlaengert: number;
  ausgelaufen: number;
  verlaengerungsquote: number;
  aufloesungen: number;
  laufzeitNeu: number;
  laufzeitRest: number;
  laufzeitVerteilung: number[];
  kaderMittel: number;
  kaderMin: number;
  kaderMax: number;
  top100JeKontinent: Record<Kontinent, number>;
  top100Gini: number;
  top100Klubs: number;
  pool: number;
  /** Freie Spieler mit Marktwert ab 20 am Saisonende: Anzahl, Ø Wartezeit in Saisons, Anteil über zwei Saisons frei, Ø Forderungsfaktor, Ø Marktwert. */
  freiInfo: { n: number; warte: number; lang: number; stand: number | null; mw: number };
  poolMw40: number;
  rentner: number;
  /** Geld, das ohne Geber in Kassen kam (Pool-Verkauf, Vertragsende-Erlös). Konzept: 0. */
  geldAusNichts: number;
  /** Spieler mit laufendem Vertrag, die an den freien Pool gingen: Rückfederung, Notverkauf, Ersetzen. */
  poolAbgaben: { rueckfederung: number; notverkauf: number; ersetzt: number };
  alterMittel: number;
  alterTop100: number;
  /** Entwicklung (Diagnose): Rating der Top-100 nach Marktwert, der 10 besten Spieler, Mittel des Potenzials aller, Alter aller, Reife (Rating ÷ Potenzial) nach Altersband 18–20, 21–23, 24–26, 27–29, 30+, Anteil der 18–23-Jährigen mit Reife ≥ 0,95, Rating der Jungen (18–23) mit Potenzial ≥ 70. */
  entw: { ratingTop100: number; ratingTop10: number; potMittel: number; alterAlle: number; reife: number[]; reifeBand: number[]; frueh95: number; jungTalent: number; schub40: number; schub55: number; schubMax: number; talentAnzahl: number; teamNetto: number; thermostat: number; ohneThermostat: number; potTop100: number; potSd: number; ratingKader: number };
  /** Freie Spieler nach Marktwert-Klasse (<20, 20–35, 35–50, 50–75, ab 75) und Freie bis Alter 23. */
  poolBand: number[];
  poolJung: number;
  /** Entwicklungsplätze und Vergleichsgruppen (siehe `entwStatistik`). */
  entwPl: EntwPl;
  /** Weltfaktor dieser Saison (Sponsor, Fans, Marketing). */
  weltFaktor: number;
  /** Netto-Abfluss der Geldsenke dieser Saison (abgeschöpft minus an Liga-Kollegen verteilt). */
  senke?: number;
  gebaeude?: number;
  gebaeudeBestand?: number;
  /** Marktindex ab der kommenden Saison (Marktwerte der Kader = Kurve × Index; Stand nach dem Preis-Update am Saisonende). */
  marktIndex: number;
  /** Reinvermögen der Welt (200 Klubs): Kasse − Schulden + Kader-Marktwerte + Anlagen; `vorSprung` = ohne den Marktsprung zur kommenden Saison, `oly` = nur unsere 40 Teams. */
  vermoegen: { kasse: number; kaderMw: number; anlagen: number; gesamt: number; vorSprung: number; oly: number };
  /** Sprung des Marktindex zur kommenden Saison (1,10 = Marktwerte +10 %). */
  marktSprung: number;
  /** Änderung des Weltvermögens im Jahr dieser Saison: `vorSprung` dieser Saison gegen `vorSprung` der Vorsaison (0,1 = +10 %); Saison 1: 0. */
  vermoegenAenderung: number;
  klubs?: Array<{ i: number; liga: string; kasse: number; einn: number; lohn: number; kader: number; kSais: number; schuld: number; wille: number; ruf: number; cc: boolean; sp: number; t6: number }>;
  /** Buchungen der Welt in dieser Saison (Summe 200 Klubs): Einnahmen, Gehälter, Verwaltung, Handgeld, Abfindung, Bankzins, Ausbau, Änderung der Weltkasse. */
  buchung: { einnBasis: number; einn: number; lohn: number; verw: number; hand: number; abf: number; bankzins: number; ausbau: number; kasseDelta: number };
  /** Klubs, die in dieser Saison einen Kredit aufnahmen, und Klubs mit offenem Kredit am Ende. */
  kreditNeu: number;
  klubsMitKredit: number;
  schuldSumme: number;
  /** Anteil der Klubs mit Kasse über 1,5 × Einnahmen am Saisonende (Horter). */
  horter: number;
  /** Σ(Kasse neu) − Σ(Kasse alt) − Σ(Buchungen): muss 0 sein. */
  rest: number;
  ligen: Record<string, LigaZeile>;
  markt: MarktZeile;
};

/** Messung Gehaltsmarkt (Scheibe 1, 20.12.): wer holt gute Vertragslose, was kostet es, wie viele gute Spieler erreichen das Vertragsende ablösefrei. */
export type MarktKlasse = "arm" | "mitte" | "reich";
export type MarktZeile = {
  /** Gute Vertragslose (MW ≥ gutMw), die in dieser Saison unterschrieben haben, nach Klubklasse (Drittel der Einnahmen der Welt). */
  gutFrei: Record<MarktKlasse, { n: number; handgeld: number; gehalt: number; laufzeit: number; mw: number }>;
  /** Spieler mit MW ≥ 30, deren Vertrag zum Saisonende ablief: verlängert / ablösefrei im Pool, dazu im letzten Vertragsjahr verkauft. */
  endeGut: { verlaengert: number; frei: number; verkauftLetztesJahr: number };
  /** Gute Vertragslose am Saisonende: alle / schon länger als 1,5 Saisons frei; Mittel ihres Forderungs-Faktors. */
  gutFreiBestand: { alle: number; lang: number; standMittel: number | null };
  /** Spieler, die wegen zu niedrigem Gehalt unzufrieden wurden (Schwung, Regel 4), je Fenster gezählt. */
  unzufrieden: number;
};

/** Stand direkt nach dem Draft (Erstverteilung), vor Saison 1. */
export type StartStand = { spielerGesamt: number; vergeben: number; frei: number; freiBand: number[]; freiJung: number; kaderMittel: number; normMittel: number; entwBelegt: number; klubsMitEntw: number; kaderMin: number; kaderMax: number; freiMwMittel: number };
export type ApronLogZeile = {
  saison: number; liga: string; klub: number; ruf: number; lohn: number; line1: number; line2: number;
  /** Zone: 0 = unter Linie 1, 1 = zwischen den Linien, 2 = über Linie 2. */
  zone: 0 | 1 | 2; roh: number; abgabe: number; ausgleich: number; empfaenger: boolean; einnahmen: number; weltF: number;
  /** Kasse am Saisonende (nach Notkredit) und ob der Klub in dieser Saison einen Notkredit brauchte. */
  kasse: number; notkredit: boolean;
};
/** Eine Zeile je Klub und Saison bei `aufAb`: Platz am Saisonende in der Liga, in der der Klub die Saison gespielt hat. */
export type AufAbZeile = {
  saison: number;
  liga: string;
  kont: Kontinent;
  stufe: 1 | 2;
  klub: number;
  platz: number;
  staerkeRang: number;
  t6: number;
  ligaMittelT6: number;
  einn: number;
  kasse: number;
  ruf: number;
  gehaltsbudget: number;
  auf: boolean;
  ab: boolean;
  /** Kadergröße, neuer Kredit in dieser Saison, Sanierung am Saisonende. */
  kader: number;
  kredit: boolean;
  san: boolean;
  /** 21.12.: feste Einnahmen (Plan), Stars (MW ab 40) im Kader, Polster-Bonus der Saison, Kasse zum Saisonstart nicht enthalten. */
  feste: number;
  stars: number;
  angr: number;
  puffer: number;
};
export type DraftZeile = { klub: number; liga: string; kont: Kontinent; stufe: 1 | 2; kader: number; lohn: number; feste: number; einn: number; stars: number; mw: number; t6: number; kasse: number };
export type Ergebnis = { parameter: Parameter; draftLog?: DraftZeile[]; zeilen: WeltZeile[]; sekunden: number; start: StartStand; apronLog?: ApronLogZeile[]; aufAbLog?: AufAbZeile[]; /** je Saison: Welt-Lohnniveau und die vier Klassen-Aufschläge (schwach → stark). */ lohnKlassenLog?: number[][] };

const KONTINENTE: Kontinent[] = ["OLY", "AUR", "SOL", "BRU", "VES"];
const LIGEN = KONTINENTE.flatMap((k) => [1, 2].map((s) => ({ id: `${k}-${s}`, kont: k, stufe: s as 1 | 2 })));

// ── Der Lauf ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
export function fuehreBenchmarkAus(eingabe: Partial<Parameter> = {}, roh: Roh[] = ladeSpielerliste()): Ergebnis {
  const t0 = Date.now();
  const P: Parameter = { ...STANDARD, ...eingabe };
  const R = rng(P.seed);
  const norm = () => {
    let u = 0;
    for (let i = 0; i < 6; i++) u += R();
    return (u - 3) / 0.7071;
  };

  // Kurve Rating → Marktwert und Gehaltsforderung (monoton aus der echten Liste; darüber leicht weiter).
  const sortR = roh.map((p) => p.rating).sort((a, b) => a - b);
  const sortM = roh.map((p) => p.marketValue).sort((a, b) => a - b);
  const sortS = roh.map((p) => p.salaryDemand).sort((a, b) => a - b);
  const n0 = roh.length;
  const kurve = (rating: number, ziel: number[]) => {
    if (rating <= sortR[0]!) return ziel[0]!;
    if (rating >= sortR[n0 - 1]!) return ziel[n0 - 1]! * Math.exp(0.06 * (rating - sortR[n0 - 1]!));
    let lo = 0;
    let hi = n0 - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (sortR[m]! <= rating) lo = m;
      else hi = m;
    }
    const f = (rating - sortR[lo]!) / Math.max(1e-9, sortR[hi]! - sortR[lo]!);
    return ziel[lo]! + f * (ziel[hi]! - ziel[lo]!);
  };

  // Lebenslauf (echt) für alle Spieler. Start "abbild": Alter, Lebenslauf und Lücke zum Potenzial aus dem echten Spielstand (data/generated/generationen-start.json);
  // "liste": aus der Spielerliste erzeugt (alte Fassung, Lücke überall etwa 4).
  const abbild = P.start === "abbild" ? ladeStartAbbild() : null;
  const leben = erzeugeLebenslaeufe({ saveId: `bench-${P.seed}`, saisonNummer: 1, spieler: roh.map((p) => ({ playerId: p.id, rating: p.rating, potenzial: p.potential })) });
  const lebenVon = new Map(leben.map((l) => [l.playerId, l]));
  const spieler: Spieler[] = roh.map((p, i) => {
    const a = abbild?.get(p.id);
    if (a) {
      return {
        i, id: p.id, rating: p.rating, pot: p.rating + a.luecke, alter: a.alter, entw: a.entw, verlauf: a.verlauf,
        abbauStart: a.abbauStart, tempo: a.tempo, karriereEnde: a.karriereEnde, mw: p.marketValue, sal: p.salaryDemand,
        klub: null, lohn: 0, rest: 0, weg: false, liste: 0, warte: 9, geht: undefined, neuling: false, es: false, emw: 0,
        geld: hash01(i, 777), stand: 1, rA1: p.rating, rA2: p.rating,
      };
    }
    const l = lebenVon.get(p.id)!;
    return {
      i, id: p.id, rating: p.rating, pot: p.potential ?? p.rating + 10, alter: l.alterBasis, entw: l.entwicklung, verlauf: l.verlauf,
      abbauStart: l.abbauStart, tempo: l.abbauTempo, karriereEnde: l.karriereEnde, mw: p.marketValue, sal: p.salaryDemand,
      klub: null, lohn: 0, rest: 0, weg: false, liste: 0, warte: 9, geht: undefined, neuling: false, es: false, emw: 0,
      geld: hash01(i, 777), stand: 1, rA1: p.rating, rA2: p.rating,
    };
  });
  let marktIndex = 1;
  /** Sprung des Marktindex am Ende der laufenden Saison (Faktor der kommenden Saison). */
  let letzterSprung = 1;
  const setzePreise = () => {
    for (const p of spieler) {
      p.mw = kurve(p.rating, sortM) * marktIndex;
      p.sal = kurve(p.rating, sortS);
    }
  };
  setzePreise();
  const mw0 = summe(spieler, (p) => p.mw) / spieler.length;
  let mwSortiert: number[] = spieler.map((p) => p.mw).sort((x, y) => x - y);

  // Klubs: 5 Kontinente × 2 Ligen × 20. Unsere Teams: Liga und Ruf aus der echten Tabelle.
  const klubs: Klub[] = [];
  const tabelle = (l: "liga1" | "liga2") => LIGA_40_TABELLE.filter((z) => z.liga === l).sort((a, b) => b.startkasse - a.startkasse);
  for (const L of LIGEN) {
    const olyReihe = L.kont === "OLY" ? tabelle(L.stufe === 1 ? "liga1" : "liga2") : [];
    for (let n = 0; n < 20; n++) {
      const rang = olyReihe.length ? n : n;
      const ruf = clamp(90 - rang * 3.5 + norm() * (L.kont === "OLY" ? 2 : 5), 15, 98);
      klubs.push({ i: klubs.length, liga: L.id, kont: L.kont, stufe: L.stufe, oly: L.kont === "OLY", gk: P.geldkraft[L.kont], ruf, wille: R(), kasse: 0, kader: [], kredite: [], sanierung: false, sanJahre: 0, cc: false, tb: 0, kaufte: false, kSais: 0, angr: 0, anlagen: 0, aF: 0, aM: 0, aS: 0 });
    }
  }
  klubs.filter((c) => c.liga === "OLY-2")[3]!.cc = true; // Cash Creators

  // Weltfaktor je Saison (eigener Zufallsstrom, damit alle anderen Läufe unverändert bleiben).
  const fRng = rng(P.seed * 7919 + 13);
  const weltFaktoren: number[] = [];
  {
    const liste = /^[0-9.,\s]+$/.test(P.weltfaktor) && P.weltfaktor.includes(",") ? P.weltfaktor.split(",").map(Number) : null;
    let vorher: number = BOERSE.mittel;
    for (let s0 = 0; s0 < P.saisons + 2; s0++) {
      let f = 1;
      if (liste) f = liste[s0] ?? 1;
      else if (P.weltfaktor === "spiel") f = 0.82 + 0.42 * fRng();
      else if (P.weltfaktor === "boerse") {
        f = boerseSchritt(vorher, fRng);
        vorher = f;
      }
      weltFaktoren.push(Math.round(f * 100) / 100);
    }
  }
  let weltF = 1;
  let kreditNeu = 0;
  // Elastizität: Sponsor 1, Fans/Marketing 0,7 (Spiel: Sponsor 1, Marketing 0,8, Tickets 0,6).
  const fansF = (f: number): number => {
    const t = P.fansTeil;
    if (!t) return Math.pow(f, P.fansElast);
    return t.tAnteil * (1 + t.ticket * (f - 1)) + (1 - t.tAnteil) * Math.max(0, 1 + (f < 1 ? t.mRunter : t.mHoch) * (f - 1));
  };
  const mitF = (f: number, anteilSponsor: number) => anteilSponsor * f + (1 - anteilSponsor) * fansF(f);
  // Ligageld, Platz-Teil je Klub für einen Platz in seiner heutigen Liga (ohne Weltfaktor).
  const platzTeil = (c: Klub, platz: number | undefined): number => {
    const G = P.ligageld;
    if (!G) return 0;
    return G.tv1 * (G.kraft?.[c.kont] ?? c.gk) * (c.stufe === 2 ? G.tv2Anteil : 1) * (1 - G.sockel) * (platz ? 1 + (G.spreiz * (10.5 - platz)) / 9.5 : 1);
  };
  /** Preisgeld: der im Plan enthaltene Platz-Teil, der erst am Saisonende (nach dem echten Platz) fließt. */
  const preisErwartet = (c: Klub): number => (P.ligageld?.preisgeld ? platzTeil(c, c.tvPlatz) * weltF : 0);
  const tvVon = (c: Klub): number => (P.tv ? (c.stufe === 1 ? P.tv.l1 : P.tv.l2) * c.gk * (1 + P.tv.spreiz * (c.platz === undefined ? 0 : 1 - (2 * (c.platz - 1)) / 19)) : 0);
  const einnMit = (c: Klub, f: number): number => {
    const G = P.ligageld;
    if (G) {
      const kraft = G.kraft?.[c.kont] ?? c.gk;
      const platz = c.tvPlatz ? 1 + (G.spreiz * (10.5 - c.tvPlatz)) / 9.5 : 1;
      const tv = G.tv1 * kraft * (c.stufe === 2 ? G.tv2Anteil : 1) * (G.sockel + (1 - G.sockel) * platz);
      const schirm = c.stufe === 2 && c.fall ? (G.fallschirm[c.fall - 1] ?? 0) * G.tv1 * kraft * (1 - G.tv2Anteil) : 0;
      if (G.eigenFest != null) {
        const t = ligaTeile(c, f);
        return t.fest + t.puffer;
      }
      return (tv + schirm) * f + G.eigen * kraft * (c.stufe === 2 ? G.sicht2 : 1) * (0.5 + c.ruf / 100) * fansF(f);
    }
    return einnMit0(c, f) + tvVon(c);
  };
  /** Feste Einnahmen (Ligageld + Sponsor-Garantie, nach Weltfaktor) und Puffer (Fans/Marketing) je Klub; nur mit `ligageld.eigenFest`. */
  const ligaTeile = (c: Klub, f: number): { fest: number; puffer: number } => {
    const G = P.ligageld!;
    const kraft = G.kraft?.[c.kont] ?? c.gk;
    const k2 = G.ohneKraftEigen ? 1 : kraft;
    const platz = c.tvPlatz ? 1 + (G.spreiz * (10.5 - c.tvPlatz)) / 9.5 : 1;
    const tv = G.tv1 * kraft * (c.stufe === 2 ? G.tv2Anteil : 1) * (G.sockel + (1 - G.sockel) * platz);
    const schirm = c.stufe === 2 && c.fall ? (G.fallschirm[c.fall - 1] ?? 0) * G.tv1 * kraft * (1 - G.tv2Anteil) : 0;
    const sponsor = (G.eigenFest ?? 0) * k2 * (c.stufe === 2 ? G.sicht2 : 1) * ((0.5 + c.ruf / 100) / 1.07) * f;
    const puffer = (G.puffer?.[c.stufe - 1] ?? 0) * k2 * (0.8 + (0.4 * c.ruf) / 100) * fansF(f);
    return { fest: (tv + schirm) * f + sponsor, puffer };
  };
  const festMit = (c: Klub, f: number): number => (P.ligageld?.eigenFest != null ? ligaTeile(c, f).fest : einnMit(c, f));
  const festPlan = (c: Klub): number => festMit(c, 1 + P.ausblick * (weltF - 1));
  const einnMit0 = (c: Klub, f: number): number => {
    if (c.oly) {
      const ruf = 0.8 + (0.4 * c.ruf) / 100;
      if (P.sponsor && c.spons !== undefined) return c.spons * f + P.sponsor.mf[c.stufe - 1]! * ruf * fansF(f);
      return P.olyEinnahmen[c.stufe - 1]! * ruf * mitF(f, 0.8);
    }
    const l2 = c.stufe === 2 ? P.liga2[c.kont as "AUR" | "SOL" | "BRU" | "VES"] : 1;
    if (P.sponsorAusland && c.spons !== undefined) return c.spons * f + P.sponsorAusland.mfAnteil * P.grundwert * c.gk * l2 * (0.8 + (0.4 * c.ruf) / 100) * fansF(f);
    return P.grundwert * c.gk * (0.7 + (0.6 * c.ruf) / 100) * l2 * mitF(f, P.sponsorAnteilAusland);
  };
  const einn = (c: Klub): number => einnMit(c, weltF);
  const einnBasis = (c: Klub): number => einnMit(c, 1);
  const einnPlan = (c: Klub): number => einnMit(c, 1 + P.ausblick * (weltF - 1));

  let lohnIndex = P.lohnIndexStart;
  // Lohnniveau je Leistungsklasse (Konzept 20.12.): Stützstellen bei den Marktwert-Rängen 12,5 / 37,5 / 62,5 / 87,5 %, dazwischen linear.
  const klassenF: number[] = P.lohnKlassen?.start ? [...P.lohnKlassen.start] : [1, 1, 1, 1];
  const lohnKlassenLog: number[][] = [];
  const lohnKlasseVon = (p: Spieler) => clamp(Math.floor(perzentil(p.mw) * 4), 0, 3);
  const untenF = (mw: number): number => {
    if (P.lohnUnten == null || mw >= 48) return 1;
    const x = Math.max(0, (mw - 10) / 38);
    return P.lohnUnten + (1 - P.lohnUnten) * x * x * (3 - 2 * x);
  };
  const li = (p: Spieler): number => untenF(p.mw) * li0(p);
  const li0 = (p: Spieler): number => {
    if (!P.lohnKlassen) return lohnIndex;
    const x = clamp(perzentil(p.mw) * 4 - 0.5, 0, 3);
    const i = Math.min(2, Math.floor(x));
    return lohnIndex * (klassenF[i]! + (klassenF[i + 1]! - klassenF[i]!) * (x - i));
  };
  const markt = P.gehaltsMarkt === "markt";
  // Mit `ligageld` steckt die Liga schon im Ruf (Gesamtrang über beide Ligen), deshalb dort kein zweiter Abschlag für die zweite Liga.
  const prestigeVon = (c: Klub) => klubPrestigeFuer(c.ruf / 100, 0.8 + (0.2 * Math.min(c.gk, 1.45)) / 1.45, c.stufe === 2 && !P.ligageld);
  // Neu (Gehaltsmarkt): Forderung nach Wesen, Klub-Reiz, Standzeit-Faktor und Schwung (lib/contracts/gehalts-markt.ts). Alt: Leistung × Lohnindex × linear abnehmender Aufschlag.
  const wachstumVon = (p: Spieler) => wachstumsFaktorFuer(p.entw, p.pot - p.rating);
  let fGlatt = 1;
  let senkeLetzte = 0;
  let gebaeudeEin = 0;
  const lohnBeiRoh = (p: Spieler, c: Klub) =>
    markt
      ? forderungMarktFuer({ grundgehalt: p.sal * li(p), geldSinn: p.geld, anspruch01: perzentil(p.mw), prestige01: prestigeVon(c), standFaktor: p.klub ? 1 : p.stand, ratingZuwachs: p.rating - p.rA2, wachstumsFaktor: wachstumVon(p) }).forderung
      : p.sal * li(p) * (p.klub ? 1 : 1 + Math.max(0, P.freiAufschlag - P.freiAbbau * p.warte));
  const gebF: Record<string, number> = {};
  /** Lohnregler je Gebiet (Modell-Schalter `reglerJeGebiet`): eigenes Niveau je Kontinent. */
  const regF: Record<string, number> = { OLY: 1, AUR: 1, SOL: 1, BRU: 1, VES: 1 };
  const kasseQLetzte: Record<string, number> = {};
  const ausbauQ: Record<string, number> = {};
  const gebFak = (k: string): number => (P.gebietLohn ? (gebF[k] ?? 1) : 1) * (P.reglerJeGebiet ? (regF[k] ?? 1) : 1);
  const lohnBei = (p: Spieler, c: Klub) => lohnBeiRoh(p, c) * Math.pow(fGlatt, P.lohnKonjunktur) * gebFak(c.kont) * (c.stufe === 2 ? (P.lohnL2 ?? 1) : 1);
  /** Reparatur 21.12.: die Zahlungsbereitschaft muss mit demselben Konjunktur-Faktor wachsen wie die Forderung (`lohnBei`), sonst kauft bei Wirtschaftsfaktor 1,24 niemand mehr (Forderung × 1,24 über der Obergrenze). Nur mit `zbKonjunktur`. */
  const zbKonj = (c?: Klub): number => (P.zbKonjunktur ? Math.pow(fGlatt, P.lohnKonjunktur) * (c ? gebFak(c.kont) : 1) : 1);
  const lohnSumme = (c: Klub) => summe(c.kader, (p) => p.lohn);
  const finanzwert = (c: Klub) => (c.cc ? 10 : clamp(5 + 4 * Math.log2(einnBasis(c) / 76) + (c.wille - 0.5) * 2, 1, 10));
  const ruecklage = (c: Klub) => P.ruecklageFaktor * (0.05 + (0.2 * (finanzwert(c) - 1)) / 9) * lohnSumme(c);
  const wb = (c: Klub) => {
    if (P.rahmen) return P.rahmen.quote * festPlan(c) * (c.sanierung ? 0.9 : 1) + c.angr;
    const [mn, sp] = c.oly ? P.gehaltsbudgetOly : P.gehaltsbudgetAusland;
    const kb = P.kasseBremse ? 1 - P.kasseBremse.staerke * Math.max(0, P.kasseBremse.ab - c.kasse / einnBasis(c)) : 1;
    return (mn + sp * c.wille) * einnPlan(c) * (c.sanierung ? 0.9 : 1) * Math.max(0.6, kb) + c.angr;
  };
  /** Obergrenze für einen einzelnen Vertrag: Rahmen × Sperre (110 % der festen Einnahmen) plus Polster-Bonus; sonst wie bisher 103 % des Budgets. */
  const wbGrenze = (c: Klub, halte = 0): number => (P.rahmen ? (wb(c) - c.angr) * (P.rahmen.sperre / P.rahmen.quote + halte) + c.angr : wb(c) * (1.03 + halte));
  const ziel = (c: Klub) => clamp(Math.round(12 + 2 * c.wille + (c.stufe === 1 ? 1 : 0) + (c.kasse > 2 * ruecklage(c) ? 1 : 0) + P.kaderVerschiebung + (P.zielVerschiebung?.[c.kont]?.[c.stufe - 1] ?? 0)), 10, 16);
  const schuld = (c: Klub) => summe(c.kredite, (k) => k.rest);
  const fit = (c: Klub, p: Spieler) => 0.85 + 0.35 * hash01(c.i, p.i);
  const top6 = (c: Klub) => [...c.kader].sort((a, b) => b.mw - a.mw).slice(0, 6);
  const laufzeit = (c: Klub) => {
    const x = R();
    return x < 0.15 ? 1 : x < 0.45 ? 2 : x < 0.75 ? 3 : c.oly && x > 0.92 ? 5 : 4;
  };
  const frei = () => spieler.filter((p) => !p.klub);
  const E = P.entw;
  let entwZug = 0;
  const entwN = (c: Klub) => (E ? c.kader.reduce((n, p) => n + (p.es ? 1 : 0), 0) : 0);
  const normN = (c: Klub) => c.kader.length - entwN(c);
  /** Gehaltssumme, die das Vorstands-Budget belastet (Entwicklungsspieler zählen mit `budgetAnteil`). */
  const gew = (p: Spieler) => (E && p.es ? E.budgetAnteil : 1);
  const lohnB = (c: Klub) => summe(c.kader, (p) => p.lohn * gew(p));
  const lohnApron = (c: Klub) => (E && E.apron === "ohne" ? summe(c.kader, (p) => (p.es ? 0 : p.lohn)) : lohnSumme(c));

  // Kontobuch (Σ aller Buchungen einer Saison)
  type Buch = { einn: number; lohn: number; verw: number; hand: number; abf: number; bankzins: number; bankEin: number; bankAus: number; ausbau: number; investor: number; abl: number; teamzins: number; nichts: number; senkeAus: number; senkeEin: number };
  let buch!: Buch;
  const neuesBuch = (): Buch => ({ einn: 0, lohn: 0, verw: 0, hand: 0, abf: 0, bankzins: 0, bankEin: 0, bankAus: 0, ausbau: 0, investor: 0, abl: 0, teamzins: 0, nichts: 0, senkeAus: 0, senkeEin: 0 });
  type LB = { einn: number; lohn: number; ablRein: number; ablRaus: number; hand: number; abf: number; zins: number; tb: number; kann: number; kaeufe: number; zug: number; apron: number; preisSumme: number; preisMw: number; notkredite: number; investor: number; nichts: number; ausbau: number; angr: number };
  let lb!: Record<string, LB>;
  const jeLiga = (): Record<string, LB> => Object.fromEntries(LIGEN.map((l) => [l.id, { einn: 0, lohn: 0, ablRein: 0, ablRaus: 0, hand: 0, abf: 0, zins: 0, tb: 0, kann: 0, kaeufe: 0, zug: 0, apron: 0, preisSumme: 0, preisMw: 0, notkredite: 0, investor: 0, nichts: 0, ausbau: 0, angr: 0 }]));
  type T = { gesamt: number; unterKlubs: number; ausPool: number; anPool: number; gebote: number; preisSumme: number; preisMw: number; preisN: number; unter09: number; ueber11: number; mehrBieter: number; verl: number; ende: number; aufl: number; laufN: number; laufSumme: number; laufHist: number[]; rentner: number; verlKern: number; verlKernEntscheidet: number; rueck: number; notv: number; ersetzt: number; gvBekannt: number; gvGewinn: number; gvSumme: number; gvUmsatz: number };
  let Tz!: T;
  const neuT = (): T => ({ gesamt: 0, unterKlubs: 0, ausPool: 0, anPool: 0, gebote: 0, preisSumme: 0, preisMw: 0, preisN: 0, unter09: 0, ueber11: 0, mehrBieter: 0, verl: 0, ende: 0, aufl: 0, laufN: 0, laufSumme: 0, laufHist: [0, 0, 0, 0, 0, 0], rentner: 0, verlKern: 0, verlKernEntscheidet: 0, rueck: 0, notv: 0, ersetzt: 0, gvBekannt: 0, gvGewinn: 0, gvSumme: 0, gvUmsatz: 0 });

  // Messung Gehaltsmarkt (zählt in beiden Modi, braucht keinen Zufall)
  const neuM = (): MarktZeile => ({
    gutFrei: { arm: { n: 0, handgeld: 0, gehalt: 0, laufzeit: 0, mw: 0 }, mitte: { n: 0, handgeld: 0, gehalt: 0, laufzeit: 0, mw: 0 }, reich: { n: 0, handgeld: 0, gehalt: 0, laufzeit: 0, mw: 0 } },
    endeGut: { verlaengert: 0, frei: 0, verkauftLetztesJahr: 0 },
    gutFreiBestand: { alle: 0, lang: 0, standMittel: null },
    unzufrieden: 0,
  });
  let Mz: MarktZeile = neuM();
  let klassenGrenze: [number, number] = [0, 0];
  const klasseVon = (c: Klub): MarktKlasse => {
    const e = einnBasis(c);
    return e < klassenGrenze[0] ? "arm" : e >= klassenGrenze[1] ? "reich" : "mitte";
  };
  const zaehleGutFrei = (p: Spieler, c: Klub, hg: number) => {
    if (p.mw < P.gutMw) return;
    const z = Mz.gutFrei[klasseVon(c)];
    z.n++;
    z.handgeld += hg;
    z.gehalt += p.lohn;
    z.laufzeit += p.rest;
    z.mw += p.mw;
  };

  const neuerVertrag = (p: Spieler, c: Klub) => {
    const l = laufzeit(c);
    Tz.laufN++;
    Tz.laufSumme += l;
    Tz.laufHist[l]!++;
    return l;
  };
  /** Bindung an den Klub: seit welcher Saison und was der Zugang gekostet hat (Ablöse + Handgeld, 0 = unbekannt, z. B. Startdraft). */
  const bindung = new WeakMap<Spieler, { k: Klub; seit: number; kosten: number }>();
  let eingangKosten = 0;
  let saisonJetzt = 1;
  const verpflichte = (p: Spieler, c: Klub) => {
    bindung.set(p, { k: c, seit: saisonJetzt, kosten: eingangKosten });
    eingangKosten = 0;
    p.geht = undefined;
    p.lohn = lohnBei(p, c);
    p.klub = c;
    p.es = false;
    p.rest = neuerVertrag(p, c);
    p.weg = false;
    p.liste = 0;
    c.kader.push(p);
  };
  const entlasse = (p: Spieler) => {
    const c = p.klub!;
    c.kader.splice(c.kader.indexOf(p), 1);
    p.klub = null;
    p.lohn = 0;
    p.rest = 0;
    p.liste = 0;
    p.weg = false;
    p.warte = 0;
    p.stand = 1 + freiStartAufschlagFuer(p.mw, p.geld);
    p.es = false;
  };

  // Abgabe an den freien Pool: Standard (W1) Abfindung, Rückweg `poolErloes` > 0 = Anteil am Marktwert (alt: 0,36, Geld aus dem Nichts).
  const poolVerkauf = (p: Spieler, art: "rueck" | "notv" | "ersetzt") => {
    const c = p.klub!;
    if (P.poolErloes > 0) {
      // Rückweg `OLY_GELD_KREISLAUF=alt`: Anteil am Marktwert aus dem Nichts.
      const erloes = P.poolErloes * p.mw;
      c.kasse += erloes;
      buch.nichts += erloes;
      lb[c.liga]!.nichts += erloes;
    } else {
      // Standard (W1): nichts kommt herein, der Klub zahlt Abfindung (Senke, kein Gegenüber).
      const abf = P.poolAbfindung * p.lohn * Math.max(0.5, p.rest);
      c.kasse -= abf;
      buch.abf += abf;
      lb[c.liga]!.abf += abf;
    }
    Tz[art]++;
    Tz.anPool++;
    entlasse(p);
  };

  // Handgeld: heute (echtes Modul) oder Staffel (Konzept).
  const perzentil = (mw: number) => {
    let lo = 0;
    let hi = mwSortiert.length;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (mwSortiert[m]! < mw) lo = m + 1;
      else hi = m;
    }
    return lo / Math.max(1, mwSortiert.length);
  };
  const handgeldFrei = (p: Spieler, c: Klub, bieter: number) => {
    const lohn = lohnBei(p, c);
    if (P.handgeld === "heute") return berechneHandgeld({ perzentil: perzentil(p.mw), jahresgehalt: lohn, laufzeit: 3 }).betrag;
    const satz = P.handgeldStaffel.find((s) => p.mw < s[0])![1];
    return Math.min(1, satz + P.handgeldJeBieter * Math.max(0, bieter - 1)) * lohn;
  };
  const handgeldKauf = (p: Spieler, c: Klub) => {
    const lohn = lohnBei(p, c);
    if (P.handgeld === "heute") return berechneHandgeld({ perzentil: perzentil(p.mw), jahresgehalt: lohn, laufzeit: 3 }).betrag;
    return p.mw >= P.handgeldKaufAb ? P.handgeldKaufAnteil * lohn : 0;
  };

  // Entwicklungsplätze (Vorschlag): Klubs mit Lust und Kasse füllen freie Plätze mit jungen Talenten aus dem Pool.
  // `start` = Erstverteilung nach dem Draft (noch kein Kontobuch, kein Handgeld).
  const fuelleEntw = (start: boolean) => {
    if (!E) return;
    const jung = frei().filter((p) => p.alter <= E.maxAlter && p.pot - p.rating >= E.minLuecke);
    for (const c of klubs) {
      while (entwN(c) < E.plaetze && jung.length) {
        if (c.sanierung || c.kasse < ruecklage(c)) break;
        const lust = clamp(E.lust + 0.5 * (c.wille - 0.5) + (c.kasse > 2 * ruecklage(c) ? 0.15 : 0), 0, 1);
        if (R() >= lust) break;
        const lohnFrei = wb(c) - lohnB(c);
        let best: Spieler | null = null;
        let bestS = 0;
        for (let v = 0; v < 25; v++) {
          const p = jung[Math.floor(R() * jung.length)]!;
          if (p.klub) continue;
          const l = lohnBei(p, c);
          if (l * E.budgetAnteil > lohnFrei) continue;
          const sc = Math.pow(p.pot, 1.5) / (l + 2);
          if (sc > bestS) {
            bestS = sc;
            best = p;
          }
        }
        if (!best) break;
        if (!start) {
          const hg = handgeldFrei(best, c, 1);
          c.kasse -= hg;
          buch.hand += hg;
          lb[c.liga]!.hand += hg;
          lb[c.liga]!.zug++;
          entwZug++;
          Tz.gesamt++;
          Tz.ausPool++;
        }
        Tz = Tz ?? neuT();
        verpflichte(best, c);
        best.es = true;
        best.emw = best.mw;
        jung.splice(jung.indexOf(best), 1);
      }
    }
  };

  // Erstverteilung (wie Fable-Modell): unsere Teams Draft-Niveau, Ausland nach Einnahmen.
  const pool0 = [...spieler].sort((a, b) => b.mw - a.mw);
  if (P.startKader != null) {
    // Erstverteilung „Ziel“: jeder Klub füllt bis zu seinem Ziel, je Runde ein Spieler, Budget gleichmäßig auf die offenen Plätze verteilt.
    const zielK = new Map(klubs.map((c) => [c, clamp(Math.round(P.startKader! + 1.5 * (c.wille - 0.5) + (c.stufe === 1 ? 0.3 : -0.3)), 10, 16)]));
    Tz = Tz ?? neuT();
    for (const c of klubs) c.kasse = c.oly ? 62 : 0.25 * lohnSumme(c) + 0.25 * einn(c);
    fuelleEntw(true);
    const reihe = [...klubs].sort((a, b) => einn(b) - einn(a));
    for (let runde = 0; runde < 18; runde++)
      for (const c of reihe) {
        const t = zielK.get(c)!;
        if (c.kader.length >= t) continue;
        const offen = t - c.kader.length;
        const rest = wb(c) * (E ? 1 - 0.05 * E.plaetze : 1) - lohnB(c);
        const grenze = Math.max(rest - (offen - 1) * 2.2 * lohnIndex, 0.8 * lohnIndex);
        const p = pool0.find((q) => !q.klub && q.mw < (c.oly ? 70 : 999) && lohnBei(q, c) <= grenze && (runde > 5 || R() < 0.75)) ?? (runde > 12 ? pool0.filter((q) => !q.klub).reduce((x, y) => (lohnBei(y, c) < lohnBei(x, c) ? y : x)) : undefined);
        if (p) verpflichte(p, c);
      }
  } else {
  const draftAlle = !!(P.rahmen && P.draftSterne);
  for (const c of klubs.filter((k) => k.oly || draftAlle)) {
      const n = c.oly ? Math.max(10, Math.round(12 + Math.floor(R() * 4) + P.kaderVerschiebung)) : Math.max(10, 12 + Math.round(2 * c.wille + P.kaderVerschiebung) + (c.stufe === 1 ? 1 : 0));
      let budget = P.rahmen ? P.rahmen.draft * festMit(c, 1) : P.startLohn ? (P.startLohn[c.stufe - 1]! * einn(c)) / (summe(klubs.filter((k) => k.liga === c.liga), einn) / 20) : 0.96 * einn(c);
      for (let s = 0; s < n; s++) {
        const D = P.rahmen ? P.draftSterne : null;
        const grenzeD = D ? Math.max(budget - (n - s - 1) * D.fuell * lohnIndex, 0.8 * lohnIndex) : (budget / (n - s)) * 1.7;
        const kand = pool0.filter((p) => !p.klub && p.mw < (c.oly ? 70 : 999) && lohnBei(p, c) <= grenzeD);
        if (!kand.length) break;
        const p = kand[Math.floor(Math.pow(R(), D ? D.skew : 1) * Math.min(kand.length, 500))]!;
        Tz = Tz ?? neuT();
        verpflichte(p, c);
        budget -= p.lohn;
      }
      if (c.oly) c.kasse = P.startKasse ? P.startKasse[c.stufe - 1]! : 62;
    }
    const aus = klubs.filter((k) => !k.oly).sort((a, b) => einn(b) - einn(a));
    const zielStart = new Map(aus.map((c) => [c, Math.max(10, 12 + Math.round(2 * c.wille + P.kaderVerschiebung) + (c.stufe === 1 ? 1 : 0))]));
    for (let runde = 0; runde < 16; runde++)
      for (const c of aus) {
        if (c.kader.length >= zielStart.get(c)!) continue;
        const offen = zielStart.get(c)! - c.kader.length;
        const rest = (P.rahmen ? P.rahmen.draft * festMit(c, 1) : 0.88 * einn(c)) - lohnSumme(c);
        const grenze = rest - (offen - 1) * 1.6;
        const p = pool0.find((q) => !q.klub && lohnBei(q, c) <= Math.max(grenze, 0) && (runde > 5 || R() < 0.75));
        if (p) verpflichte(p, c);
      }
    for (const c of aus) c.kasse = 0.25 * lohnSumme(c) + 0.25 * einn(c);
  }
  if (P.startKader == null) fuelleEntw(true);
  /** Stand direkt nach dem Startdraft je Klub (Messung 21.12.). */
  const draftLog: DraftZeile[] = klubs.map((c) => ({ klub: c.i, liga: c.liga, kont: c.kont, stufe: c.stufe, kader: c.kader.length, lohn: lohnSumme(c), feste: festPlan(c), einn: einnBasis(c), stars: c.kader.filter((q) => q.mw >= 40).length, mw: summe(c.kader, (q) => q.mw), t6: summe(top6(c), (q) => q.mw), kasse: c.kasse }));

  const halbjahr = () => {
    for (const c of klubs) {
      const eVoll = einn(c) / 2;
      const e = eVoll - preisErwartet(c) / 2;
      const l = lohnSumme(c) / 2;
      const v = P.verwaltung * eVoll;
      c.kasse += e - l - v;
      buch.einn += e;
      buch.lohn += l;
      buch.verw += v;
      lb[c.liga]!.einn += e;
      lb[c.liga]!.lohn += l;
    }
  };

  const band = (mw: number) => (mw < 20 ? 0 : mw < 35 ? 1 : mw < 50 ? 2 : mw < 75 ? 3 : 4);
  let lage = [1, 1, 1, 1, 1];
  const startStand: StartStand = (() => {
    const fr = frei();
    const kl = klubs.map((c) => c.kader.length);
    return {
      spielerGesamt: spieler.length,
      vergeben: spieler.length - fr.length,
      frei: fr.length,
      freiBand: [0, 1, 2, 3, 4].map((b) => fr.filter((p) => band(p.mw) === b).length),
      freiJung: fr.filter((p) => p.alter <= 23).length,
      kaderMittel: summe(klubs, (c) => c.kader.length) / klubs.length,
      normMittel: summe(klubs, normN) / klubs.length,
      entwBelegt: summe(klubs, entwN),
      klubsMitEntw: klubs.filter((c) => entwN(c) > 0).length,
      kaderMin: Math.min(...kl),
      kaderMax: Math.max(...kl),
      freiMwMittel: summe(fr, (p) => p.mw) / Math.max(1, fr.length),
    };
  })();

  // Bracket-Rang je Spieler (für verkaufsfaktorFuerRang): Platz nach Marktwert innerhalb des Brackets, weltweit.
  const bracketRang = new Map<Spieler, { rang: number; groesse: number; bracket: number }>();
  const baueBrackets = () => {
    bracketRang.clear();
    const gruppen = new Map<number, Spieler[]>();
    for (const p of spieler) {
      const b = getTransfermarktBracket(p.mw);
      if (!gruppen.has(b)) gruppen.set(b, []);
      gruppen.get(b)!.push(p);
    }
    for (const [b, l] of gruppen) {
      l.sort((a, c) => c.mw - a.mw);
      l.forEach((p, i) => bracketRang.set(p, { rang: i, groesse: l.length, bracket: b }));
    }
  };

  type Fenster = "mitte" | "ende";
  let fensterArt: Fenster = "mitte";
  const reservation = (p: Spieler, k: Klub | null): number => {
    const c = p.klub!;
    const t6 = top6(c);
    const idx = t6.indexOf(p);
    if (P.preis === "konzept") {
      let s: number;
      if (p.liste === 2) s = 0.65;
      else if (p.liste === 1) s = 0.8;
      else if (p.weg) s = 0.78;
      else if (idx > -1 && idx < P.unverkaeuflich) s = 1.6;
      else if (idx > -1) s = 1.35;
      else s = 1.1;
      if (p.rest <= 1) s *= 0.8;
      if (c.kasse > 2 * ruecklage(c) && p.liste === 0) s += 0.05;
      if (k && k.gk > c.gk) s *= 1 + Math.min(0.15, 0.08 * Math.log2(k.gk / c.gk));
      if (p.liste !== 2) s *= lage[band(p.mw)]!;
      return s * p.mw;
    }
    const br = bracketRang.get(p)!;
    const sf = verkaufsfaktorFuerRang(br.bracket, br.rang, br.groesse).saleFactor;
    const druck = p.liste === 2 ? 1 : p.liste === 1 ? 0.7 : 0;
    const restSaisons = fensterArt === "mitte" ? Math.max(0.1, p.rest - 0.5) : p.rest;
    let s = abloeseKern({ marktwert: p.mw, bracketFaktor: sf, restSaisons, jahresgehalt: p.lohn, nachfrage: lage[band(p.mw)]!, wechselwunsch: p.weg, abgabedruck: druck }).richtpreis;
    if (p.liste === 0 && !p.weg) {
      if (idx > -1 && idx < P.unverkaeuflich) s *= P.starAufschlag;
      else if (idx > -1) s *= P.kernAufschlag;
    }
    if (k && k.gk > c.gk && p.liste === 0) s *= 1 + Math.min(0.15, 0.08 * Math.log2(k.gk / c.gk));
    return s;
  };
  const sichtbar = (k: Klub, p: Spieler, salz: number) => {
    const c = p.klub!;
    const w = c.liga === k.liga ? P.reichweite.liga : c.kont === k.kont ? P.reichweite.kontinent : P.reichweite.welt;
    return hash01(k.i * 31 + salz, p.i) < w;
  };
  let fensterZaehler = 0;

  // Kadertiefe vor Qualität (Schalter `kaderReserve`): Gehaltsraum, der für die übrigen offenen Plätze frei bleibt (`dazu` = Plätze, die der aktuelle Kauf selbst füllt).
  let billigLohn = 0;
  const kaderRuecklage = (c: Klub, dazu: number) => {
    if (P.kaderPlan) return Math.max(0, P.kaderPlan.min - normN(c) - dazu) * billigLohn;
    return P.kaderReserve > 0 ? Math.max(0, ziel(c) - normN(c) - dazu) * P.kaderReserve * lohnIndex * klassenF[0]! : 0;
  };
  // Verlängerung des eigenen Spielers: Platz im Gehaltsbudget und (Gehaltsmarkt) Zahlungsbereitschaft mit Haltewert-Aufschlag für wertvolle Spieler.
  const kannVerlaengern = (p: Spieler, c: Klub, neu: number) => {
    if (!markt) return lohnSumme(c) - p.lohn + neu <= wbGrenze(c) - kaderRuecklage(c, 0);
    // Haltewert (Gewicht, keine Kappe): für einen wertvollen Spieler dehnt der Klub sein Gehaltsbudget und seine Zahlungsbereitschaft um den Haltewert-Aufschlag.
    const halte = halteAufschlagFuer(p.mw);
    const raum = wbGrenze(c, halte) - (lohnSumme(c) - p.lohn) - kaderRuecklage(c, 0);
    return neu <= raum && neu <= zahlungsbereitschaftFuer({ leistungsGehalt: p.sal * li(p) * zbKonj(c), bedarf01: 0.8, kasse01: clamp((c.kasse - 2 * ruecklage(c)) / einnBasis(c), 0, 1), raum, halte });
  };

  const fenster = (runden: number, art: Fenster) => {
    fensterArt = art;
    fensterZaehler++;
    baueBrackets();
    for (const p of spieler) if (!p.klub) p.warte++;
    if (P.kaderPlan) {
      const fo = frei().map((p) => p.sal * li(p) * (markt ? p.stand : 1)).sort((a, b) => a - b);
      billigLohn = fo.length ? fo[Math.floor(0.2 * fo.length)]! : lohnIndex;
    }
    for (const c of klubs) {
      const z = ziel(c);
      c.umbau = false;
      const nachWert = c.kader.filter((p) => !p.es).sort((a, b) => b.mw - a.mw);
      if (E) for (const p of c.kader) if (p.es) {
        p.liste = 0;
        if (p.rest <= 1) {
          if (p.geht === undefined) p.geht = R() >= P.verlaengerungRest;
          if (p.geht) p.liste = 1;
        }
      }
      nachWert.forEach((p, r) => {
        p.liste = 0;
        if (r >= z) p.liste = 1;
        if (p.rest <= 1) {
          if (p.geht === undefined) p.geht = R() >= (r < 8 ? P.verlaengerungKern : P.verlaengerungRest);
          if (p.geht) p.liste = 1;
        }
      });
      for (const p of c.kader) if (R() < P.willWeg) p.weg = true;
      if (markt) {
        // Wertvolle im letzten Vertragsjahr, die der Klub nicht verlängern würde: lieber verkaufen als ablösefrei verlieren (Gewicht, keine Kappe).
        for (const p of c.kader) {
          if (p.rest > 1 || p.mw < GEHALTS_MARKT.wertvollAb || p.liste > 0) continue;
          if (!kannVerlaengern(p, c, lohnBei(p, c))) p.liste = 2;
        }
      }
      if (markt) {
        // Regel 4: wer schnell besser wurde und deutlich unter seiner heutigen Forderung verdient, wird unzufrieden und will mit 40 % je Fenster weg.
        for (const p of c.kader) {
          if (p.rest <= 1 || p.weg) continue;
          if (unzufriedenMitGehalt(p.lohn, lohnBei(p, c), p.geld).unzufrieden) {
            Mz.unzufrieden++;
            if (hash01(p.i, fensterZaehler * 13 + 5) < 0.4) p.weg = true;
          }
        }
      }
      const not = c.kasse < 0 || lohnSumme(c) > 0.97 * einn(c) || c.sanierung;
      if (not) {
        const teuer = [...c.kader].sort((a, b) => b.lohn - a.lohn);
        let ueber = lohnSumme(c) - 0.9 * einn(c) + Math.max(0, -c.kasse) * 0.5;
        for (const p of teuer) {
          if (ueber <= 0 || c.kader.length <= 10) break;
          p.liste = 2;
          ueber -= p.lohn;
        }
      }
      if (P.kaderPlan && normN(c) < P.kaderPlan.min) {
        // Umbau: fehlt der Gehaltsraum für die offenen Plätze, gehen die am Marktwert gemessen teuersten Verträge auf die Liste.
        let fehlt = (P.kaderPlan.min - normN(c)) * billigLohn - (wb(c) - lohnB(c));
        if (fehlt > 0) {
          const teuer = c.kader.filter((p) => !p.es && p.liste === 0).sort((a, b) => b.lohn / Math.max(1, b.mw) - a.lohn / Math.max(1, a.mw));
          let n = 0;
          for (const p of teuer) {
            if (fehlt <= 0 || n >= P.kaderPlan.umbauMax) break;
            if (p.lohn <= billigLohn * 1.5) continue;
            p.liste = 2;
            fehlt -= p.lohn - billigLohn;
            n++;
          }
          if (n) c.umbau = true;
        }
      }
      c.tb = c.sanierung ? 0 : Math.max(0, c.kasse - ruecklage(c)) * (P.tbAnteil ?? 0.5 + 0.4 * c.wille);
      if (runden === P.rundenEnde) {
        lb[c.liga]!.tb += c.tb;
        if (c.tb >= (top6(c)[5]?.mw ?? 0)) lb[c.liga]!.kann++;
      }
    }
    fuelleEntw(false);
    for (let r = 0; r < runden; r++) {
      const freie = frei().sort((a, b) => b.mw - a.mw);
      const gelistet = spieler.filter((p) => p.klub && (p.liste > 0 || p.weg));
      const gelistetKont: Record<string, Spieler[]> = {};
      for (const p of gelistet) (gelistetKont[p.klub!.kont] ||= []).push(p);
      type Gebot = { p: Spieler; V: number; k: Klub; tausch: Spieler | null; erloes: number };
      const gebote = new Map<Spieler, Gebot[]>();
      const nachfrage = [0, 0, 0, 0, 0];
      const angebot = [0, 0, 0, 0, 0];
      for (const p of freie) angebot[band(p.mw)]!++;
      for (const p of gelistet) angebot[band(p.mw)]!++;
      for (const k of klubs) {
        if (k.sanierung && k.kader.length >= 10) continue;
        const n = normN(k);
        const z = ziel(k);
        if (n >= 16) continue;
        const arten: Array<"luecke" | "upg"> = [];
        if (n < z) arten.push("luecke");
        if (n >= Math.min(z, 13) && R() < P.upgradeLust) arten.push("upg");
        const schonGeboten = new Set<Spieler>();
        for (const art of arten) {
          const upg = art === "upg";
          const sechs = top6(k);
          const schwelle = upg ? (sechs[5]?.mw ?? 0) * 1.08 : 0;
          const aufsteigend = upg && n > 10 ? k.kader.filter((q) => !q.es).sort((a, b) => a.mw - b.mw) : [];
          const lohnFrei = wb(k) - lohnB(k) - (upg ? 0 : kaderRuecklage(k, 1));
          const tauschFuer = (p: Spieler) => aufsteigend.find((q) => q.mw < 0.95 * p.mw && q.lohn >= lohnBei(p, k) - lohnFrei) ?? null;
          const kasse01 = clamp((k.kasse - 2 * ruecklage(k)) / einnBasis(k), 0, 1);
          // Regel 2 (Gehaltsmarkt): jeder Klub hat eine eigene Grenze; wer mehr fordert, als der Klub für Leistung, Bedarf und Kasse zahlt, wird nicht geholt.
          const zbOk = (p: Spieler, forderung: number, tq: Spieler | null) =>
            !markt || forderung <= zahlungsbereitschaftFuer({ leistungsGehalt: p.sal * li(p) * zbKonj(k), bedarf01: upg ? 0.5 : 1, kasse01, raum: lohnFrei + (tq ? tq.lohn : 0) });
          const passt = (p: Spieler) => {
            if (!(p.mw > schwelle) || schonGeboten.has(p)) return false;
            const fo = lohnBei(p, k);
            if (fo <= lohnFrei) return zbOk(p, fo, null);
            const tq = tauschFuer(p);
            return !!tq && zbOk(p, fo, tq);
          };
          const kand: Spieler[] = [];
          const fr: Spieler[] = [];
          for (const p of freie) {
            if (passt(p)) {
              fr.push(p);
              if (fr.length >= 30) break;
            }
          }
          for (let v = 0; v < 6 && fr.length; v++) kand.push(fr.splice(Math.floor(R() * fr.length), 1)[0]!);
          for (let v = 0; v < P.sichtListe && gelistet.length; v++) {
            const heim = gelistetKont[k.kont];
            const quelle = heim && heim.length && R() < P.heimAnteil ? heim : gelistet;
            const p = quelle[Math.floor(R() * quelle.length)]!;
            if (p.klub !== k && passt(p) && sichtbar(k, p, fensterZaehler)) kand.push(p);
          }
          for (let v = 0; v < P.sichtFremd; v++) {
            const p = R() < P.heimAnteil
              ? (() => {
                  const c2 = klubs[Math.floor(k.i / 40) * 40 + Math.floor(R() * 40)]!;
                  return c2.kader[Math.floor(R() * c2.kader.length)] ?? spieler[0]!;
                })()
              : spieler[Math.floor(R() * spieler.length)]!;
            if (p.klub && p.klub !== k && p.liste === 0 && !p.weg && !p.es && passt(p) && sichtbar(k, p, fensterZaehler)) kand.push(p);
          }
          let best: Gebot | null = null;
          let bestS = 0;
          for (const p of kand) {
            const bonus = (upg ? 0.1 : 0.05) + P.reichBonus * clamp((k.kasse - 2 * ruecklage(k)) / einn(k), 0, 1);
            const V = p.mw * (1 + bonus) * fit(k, p);
            const tq = lohnBei(p, k) > lohnFrei ? tauschFuer(p) : null;
            const erloes = tq ? 0.5 * tq.mw : 0;
            let kosten: number;
            if (!p.klub) kosten = handgeldFrei(p, k, 1);
            else {
              const S = reservation(p, k);
              if (V < S) continue;
              kosten = S + P.einzelBieter * (V - S) + handgeldKauf(p, k);
              const alt = p.lohn;
              const neu = lohnBei(p, k);
              if (neu < alt * (p.liste || p.weg ? 0.6 : 0.95)) continue;
            }
            if (kosten > k.tb + erloes + (p.klub ? 0 : Math.max(0, k.kasse))) continue;
            const s = V - kosten * (upg ? P.kostenGewicht[0] : P.kostenGewicht[1]);
            if (s > bestS) {
              bestS = s;
              best = { p, V, k, tausch: tq, erloes };
            }
          }
          if (best) {
            schonGeboten.add(best.p);
            if (!gebote.has(best.p)) gebote.set(best.p, []);
            gebote.get(best.p)!.push(best);
            Tz.gebote++;
          }
        }
      }
      for (const [p, liste] of gebote) nachfrage[band(p.mw)]! += liste.length;
      if (P.marktlage) lage = lage.map((l, b) => clamp(0.6 * l + 0.4 * (1 + P.marktlage * Math.log2((nachfrage[b]! * 6 + 5) / (angebot[b]! + 5))), 0.8, 1.4));
      for (const [p, liste] of gebote) {
        if (!p.klub) {
          // vertragslos: bester Arbeitgeber gewinnt, Handgeld steigt mit der Zahl der Bieter
          liste.sort((a, b) => lohnBei(p, b.k) * (0.7 + (0.6 * b.k.ruf) / 100) - lohnBei(p, a.k) * (0.7 + (0.6 * a.k.ruf) / 100));
          const k = liste[0]!.k;
          if (normN(k) >= 16) continue;
          const hg = handgeldFrei(p, k, liste.length);
          k.kasse -= hg;
          k.tb = Math.max(0, k.tb - hg);
          buch.hand += hg;
          lb[k.liga]!.hand += hg;
          lb[k.liga]!.zug++;
          eingangKosten = hg;
          verpflichte(p, k);
          zaehleGutFrei(p, k, hg);
          { const t = liste[0]!.tausch; if (t) { if (!k.oly && !P.ersetzenListe && t.klub === k) poolVerkauf(t, "ersetzt"); else t.liste = 1; } }
          Tz.gesamt++;
          Tz.ausPool++;
          continue;
        }
        liste.sort((a, b) => b.V - a.V);
        const c = p.klub;
        const k = liste[0]!.k;
        const S = reservation(p, k);
        if (normN(k) >= 16) continue;
        if (c.kader.length <= 10 && !(c.umbau && p.liste === 2 && c.kader.length >= 9)) continue;
        let preis = liste.length === 1 ? S + P.einzelBieter * (liste[0]!.V - S) : Math.max(S, liste[1]!.V) + P.mehrBieter * (liste[0]!.V - Math.max(S, liste[1]!.V));
        const hgK = handgeldKauf(p, k);
        if (preis + hgK > k.tb + liste[0]!.erloes) {
          if (S + hgK <= k.tb + liste[0]!.erloes) preis = k.tb + liste[0]!.erloes - hgK;
          else continue;
        }
        k.kasse -= preis + hgK;
        k.tb = Math.max(0, k.tb - preis - hgK);
        c.kasse += preis;
        c.tb += 0.7 * preis;
        buch.abl += preis; // Σ Ablöse bleibt im System (Käufer −, Verkäufer +), nur zur Statistik
        buch.hand += hgK;
        lb[k.liga]!.hand += hgK;
        lb[k.liga]!.kaeufe++;
        lb[k.liga]!.zug++;
        lb[k.liga]!.ablRaus += preis;
        lb[c.liga]!.ablRein += preis;
        lb[k.liga]!.preisSumme += preis;
        lb[k.liga]!.preisMw += p.mw;
        k.kaufte = true;
        if (p.rest <= 1 && p.mw >= 30) Mz.endeGut.verkauftLetztesJahr++;
        Tz.gesamt++;
        Tz.unterKlubs++;
        Tz.preisSumme += preis;
        Tz.preisMw += p.mw;
        Tz.preisN++;
        if (preis < 0.9 * p.mw) Tz.unter09++;
        if (preis > 1.1 * p.mw) Tz.ueber11++;
        if (liste.length > 1) Tz.mehrBieter++;
        {
          const b0 = bindung.get(p);
          if (b0 && b0.kosten > 0) {
            Tz.gvBekannt++;
            Tz.gvUmsatz += preis;
            if (preis > b0.kosten) {
              Tz.gvGewinn++;
              Tz.gvSumme += preis - b0.kosten;
            }
          }
        }
        entlasse(p);
        p.warte = 9;
        eingangKosten = preis + hgK;
        verpflichte(p, k);
        { const t = liste[0]!.tausch; if (t) { if (!k.oly && !P.ersetzenListe && t.klub === k) poolVerkauf(t, "ersetzt"); else t.liste = 1; } }
      }
    }
    // Regel 3 (Gehaltsmarkt): Lernen am Markt. Wer nach diesem Fenster noch frei ist, senkt seinen Faktor weich zur besten wirklichen Zahlungsbereitschaft
    // aller Klubs mit Platz, nie unter die Untergrenze. Er steigt hier nie.
    if (markt) {
      const offen = klubs.filter((k) => !k.sanierung && k.kader.length < 16);
      const zb = new Map<Klub, { raum: number; bedarf: number; kasse01: number }>();
      for (const k of offen) zb.set(k, { raum: wb(k) - lohnSumme(k), bedarf: k.kader.length < ziel(k) ? 1 : 0.5, kasse01: clamp((k.kasse - 2 * ruecklage(k)) / einnBasis(k), 0, 1) });
      for (const p of spieler) {
        if (p.klub || p.stand <= 1) continue;
        const grund = p.sal * li(p);
        const anspruch = perzentil(p.mw);
        const zuw = p.rating - p.rA2;
        let beste = 0;
        for (const [k, z] of zb) {
          if (z.raum <= 0) continue;
          const grenze = zahlungsbereitschaftFuer({ leistungsGehalt: grund * zbKonj(k), bedarf01: z.bedarf, kasse01: z.kasse01, raum: z.raum });
          const f1 = zbKonj(k) * forderungMarktFuer({ grundgehalt: grund, geldSinn: p.geld, anspruch01: anspruch, prestige01: prestigeVon(k), standFaktor: 1, ratingZuwachs: zuw, wachstumsFaktor: wachstumVon(p) }).forderung;
          if (f1 > 0) beste = Math.max(beste, grenze / f1);
        }
        p.stand = lerneAmMarkt(p.stand, beste > 0 ? beste : null);
      }
    }
    // Pflichtkader 10 aus dem Pool
    for (const c of klubs)
      while (c.kader.length < 10) {
        const f = frei().sort((a, b) => b.mw - a.mw);
        const lf = Math.max(wb(c) - lohnSumme(c), 0) / (10 - c.kader.length);
        const p = f.find((q) => lohnBei(q, c) <= lf) ?? f[f.length - 1];
        if (!p) break;
        const hg = handgeldFrei(p, c, 1);
        c.kasse -= hg;
        buch.hand += hg;
        lb[c.liga]!.hand += hg;
        lb[c.liga]!.zug++;
        verpflichte(p, c);
        zaehleGutFrei(p, c, hg);
        Tz.gesamt++;
        Tz.ausPool++;
      }
    // Kaderplan: bis `min` aus dem Pool auffüllen, solange Gehaltsbudget und Kasse reichen (der beste bezahlbare Freie je Platz).
    if (P.kaderPlan)
      for (const c of klubs) {
        if (c.sanierung) continue;
        let f: Spieler[] | null = null;
        while (normN(c) < P.kaderPlan.min) {
          f ??= frei().sort((a, b) => b.mw - a.mw);
          const lf = (wb(c) - lohnB(c)) / (P.kaderPlan.min - normN(c));
          const p = f.find((q) => !q.klub && lohnBei(q, c) <= lf);
          if (!p) break;
          const hg = handgeldFrei(p, c, 1);
          if (hg > Math.max(0, c.kasse)) break;
          c.kasse -= hg;
          buch.hand += hg;
          lb[c.liga]!.hand += hg;
          lb[c.liga]!.zug++;
          verpflichte(p, c);
          zaehleGutFrei(p, c, hg);
          Tz.gesamt++;
          Tz.ausPool++;
        }
      }
  };

  // Entwicklung: Training (Schalter) + Entfaltung und Altersabbau (echt), dann Altern, Karriereende, Wiedergeburt.
  const formZ = (z: number) => z * (1 + 0.55 * Math.max(0, Math.abs(z) - 1));
  const normalA = () => Math.sqrt(-2 * Math.log(Math.max(1e-12, R()))) * Math.cos(2 * Math.PI * R());
  const GRUND_ABBAU = 6;
  const thermostatMax = P.thermostatMax ?? (P.entwicklung === "neu7" ? ENTWICKLUNGS_PARAMETER_NEU7 : ENTWICKLUNGS_PARAMETER_NEU6).ligaFaktorMax;
  const trainingsSpreizung = (() => {
    const r = rng(P.seed * 7 + 3);
    const nn = 2600;
    const z = Array.from({ length: nn }, () => formZ(Math.sqrt(-2 * Math.log(Math.max(1e-12, r()))) * Math.cos(2 * Math.PI * r())));
    const k = Math.max(1, Math.round((nn * 10) / 439));
    const top = [...z].sort((a, b) => b - a).slice(0, k);
    return (12.5 - P.trainingMittel) / (summe(top, (x) => x) / top.length);
  })();
  let rentnerNeu = 0;
  let teamNettoSaison = 0;
  let thermoF = 1;
  let ohneT = 0;
  let schubJungN = 0;
  let schubN = 0;
  let schubGrossN = 0;
  let schubMax = 0;
  // Entwicklungsplätze: Zähler je Saison (werden am Saisonanfang genullt)
  const eg = { es: [0, 0, 0], norm: [0, 0, 0], pool: [0, 0, 0], grad: 0, gradGewinn: 0, gradReife: 0, gradRating: 0 };
  const egNull = () => {
    entwZug = 0;
    eg.es = [0, 0, 0];
    eg.norm = [0, 0, 0];
    eg.pool = [0, 0, 0];
    eg.grad = 0;
    eg.gradGewinn = 0;
    eg.gradReife = 0;
    eg.gradRating = 0;
  };
  const talentAlter = E?.maxAlter ?? 23;
  const talentLuecke = E?.minLuecke ?? 8;
  const entwickeln = (saison: number) => {
    rentnerNeu = 0;
    schubJungN = 0;
    schubN = 0;
    schubGrossN = 0;
    schubMax = 0;
    // Einsatzquote dieser Saison je Spieler im Team: nach Rang im Kader (Stärke) mit Streuung.
    const quoteVon = new Map<Spieler, number>();
    if (P.einsatz) {
      for (const k of klubs) {
        const normal = k.kader.filter((q) => !q.es).sort((a, b) => b.rating - a.rating);
        normal.forEach((q, rang) => {
          const mittel = EINSATZ_QUOTE_NACH_RANG[Math.min(rang, EINSATZ_QUOTE_NACH_RANG.length - 1)]!;
          quoteVon.set(q, clamp(mittel + 0.12 * normalA(), 0, 1));
        });
        // Entwicklungsplätze: `bank` = Rang hinter den normalen Plätzen (wie heute), Zahl = fest zugesicherte Einsatzquote
        if (E) k.kader.filter((q) => q.es).sort((a, b) => b.rating - a.rating).forEach((q, j) => {
          const mittel = E.einsatz === "bank" ? EINSATZ_QUOTE_NACH_RANG[Math.min(normal.length + j, EINSATZ_QUOTE_NACH_RANG.length - 1)]! : E.einsatz;
          quoteVon.set(q, clamp(mittel + 0.12 * normalA(), 0, 1));
        });
      }
    }
    const zeilen = spieler.map((p) => {
      const imTeam = !!p.klub;
      const base = imTeam ? P.trainingMittel + trainingsSpreizung * formZ(normalA()) : 0;
      let wachstum = 0;
      let abbau = 0;
      if (P.alter) {
        const luecke = Math.max(0, p.pot - p.rating);
        wachstum = entfaltungSaisonNetto({ alter: p.alter, entwicklung: p.entw as never, verlauf: p.verlauf as never, luecke, potenzial: p.pot + RATING_ZU_GESAMTWERT, stufe: P.entwicklung });
        const quote = quoteVon.get(p);
        if (quote != null) wachstum *= einsatzFaktor(quote);
        abbau = altersAbbauSaisonNetto({ alter: p.alter, abbauStart: p.abbauStart, karriereEnde: p.karriereEnde, tempo: p.tempo, gesamtwert: p.rating, streuung: altersAbbauStreuung(R()) });
      } else {
        wachstum = 0;
      }
      return { p, base, wachstum, abbau, imTeam };
    });
    const imTeam = zeilen.filter((z) => z.imTeam);
    const nettoVorher = summe(imTeam, (z) => z.p.rating);
    const ohne = summe(imTeam, (z) => z.base + z.wachstum - z.abbau) / Math.max(1, imTeam.length);
    const f = clamp(1 + (ohne - P.trainingZiel) / GRUND_ABBAU, 0.6, thermostatMax);
    thermoF = f;
    ohneT = ohne;
    for (const z of zeilen) {
      z.p.rA2 = z.p.rA1;
      z.p.rA1 = z.p.rating;
      const grundAbbau = z.imTeam ? GRUND_ABBAU * (f - 1) : 0;
      let netto = z.base + z.wachstum - z.abbau - grundAbbau;
      const unten = P.alter && z.abbau > 0 ? ALTERSABBAU_BODEN : -16;
      if (P.alter && P.entwicklung === "neu7") {
        // neu7: kein harter Deckel, weiche Bremse (gleiche Kurve wie im Spiel)
        netto = Math.max(unten, netto > 0 ? bremseWeichNeu7(netto, z.p.alter) : netto);
      } else {
        const oben = P.alter ? DECKEL_NACH_ALTER(z.p.alter, P.entwicklung) : 20;
        netto = Math.max(unten, Math.min(oben, netto));
      }
      if (z.p.alter <= 21) {
        schubJungN += 1;
        if (netto > 40) schubN += 1;
        if (netto > 55) schubGrossN += 1;
        schubMax = Math.max(schubMax, netto);
      }
      const r0 = z.p.rating;
      z.p.rating = clamp(z.p.rating + netto / NETTO_JE_GESAMTWERT + (P.alter ? 0 : normalA() * P.entwicklungRauschen), 15, 99);
      {
        const d = (z.p.rating - r0) * NETTO_JE_GESAMTWERT;
        const g = z.p.es ? eg.es : z.p.alter <= talentAlter && z.p.pot - r0 >= talentLuecke ? (z.p.klub ? eg.norm : eg.pool) : null;
        if (g) {
          g[0]! += d;
          g[1]!++;
          g[2]! += Math.max(0, z.p.pot - r0);
        }
      }
    }
    teamNettoSaison = ((summe(imTeam, (z) => z.p.rating) - nettoVorher) * NETTO_JE_GESAMTWERT) / Math.max(1, imTeam.length);
    // Altern, Karriereende
    const rentner: Spieler[] = [];
    const absolventen: Spieler[] = [];
    for (const p of spieler) {
      p.alter += 1;
      if (E && p.es && p.alter > E.maxAlter) absolventen.push(p);
      if (P.alter && p.alter > p.karriereEnde) rentner.push(p);
    }
    for (const p of absolventen) if (!rentner.includes(p)) p.es = false;
    if (rentner.length) {
      rentnerNeu = rentner.length;
      Tz.rentner += rentner.length;
      for (const p of rentner) if (p.klub) entlasse(p);
      if (P.wiedergeburt) {
        // Konzept Alter Abschnitt 8 (Chris): dieselbe Person kommt mit 18 frei in den Pool zurück. Potenzial neu = alte Obergrenze mit 10 % Zug
        // zum Pool-Schnitt plus gleichverteilt ±15 (höchstens 95); Start bei 55 bis 72 % des neuen Potenzials; Typen neu gewürfelt.
        const potSchnitt = summe(spieler, (q) => q.pot) / spieler.length;
        const lebenNeu = erzeugeLebenslaeufe({ saveId: `bench-${P.seed}-n${saison}`, saisonNummer: saison + 1, spieler: rentner.map((p) => ({ playerId: `${p.id}-r${saison}`, rating: 20, potenzial: 80 })) });
        rentner.forEach((p, i) => {
          const l = lebenNeu[i]!;
          p.pot = Math.min(95, p.pot + P.wbPotZug * (potSchnitt - p.pot) + (R() * 2 - 1) * P.wbPotStreu);
          p.rating = p.pot * (P.wbStart[0] + P.wbStart[1] * R());
          p.alter = 18;
          p.entw = l.entwicklung;
          p.verlauf = l.verlauf;
          p.abbauStart = l.abbauStart;
          p.tempo = l.abbauTempo;
          p.karriereEnde = Math.max(l.karriereEnde, p.abbauStart + 1);
          p.klub = null;
          p.lohn = 0;
          p.rest = 0;
          p.geht = undefined;
          p.warte = 0;
          p.neuling = true;
          p.stand = 1 + freiStartAufschlagFuer(kurve(p.rating, sortM), p.geld);
        });
      } else {
        for (const p of rentner) {
          p.karriereEnde = 999;
          p.rating = 15;
        }
      }
    }
    // Stempel weltBoerse: der Markt folgt dem Faktor der kommenden Saison (Marktwerte × Index), vor dem neuen Preisstand.
    const indexAlt = marktIndex;
    marktIndex = marktIndexNach(marktIndex, weltFaktoren[saison] ?? 1, P.markt);
    letzterSprung = marktIndex / indexAlt;
    setzePreise();
    for (const p of absolventen) {
      if (rentner.includes(p)) continue;
      eg.grad++;
      eg.gradGewinn += p.mw - p.emw;
      eg.gradReife += p.rating / Math.max(1, p.pot);
      eg.gradRating += p.rating;
    }
    mwSortiert = spieler.map((p) => p.mw).sort((a, b) => a - b);
  };
  mwSortiert = spieler.map((p) => p.mw).sort((a, b) => a - b);

  // ── Saisonschleife ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────
  const zeilen: WeltZeile[] = [];
  const apronLog: ApronLogZeile[] = [];
  const apronSaison = new Map<number, Omit<ApronLogZeile, "kasse" | "notkredit">>();
  const notSet = new Set<number>();
  const topfAlt: Record<string, number> = {};
  const aufAbLog: AufAbZeile[] = [];
  // Tabelle, Auf- und Abstieg. Mit `ligageld` läuft der Schritt VOR dem Fenster zum Saisonwechsel (Aufsteiger kauft mit dem neuen Budget, Absteiger muss verkaufen), sonst wie bisher am Ende.
  const aufAbSchritt = (s: number) => {
    if (P.aufAb) {
      const A = P.aufAb;
      const spiele: Array<{ c: Klub; platz: number }> = [];
      for (const L of LIGEN) {
        const cs = klubs.filter((c) => c.liga === L.id);
        const mitStaerke = cs.map((c) => ({ c, t6: summe(top6(c), (p) => p.mw) }));
        const staerkeRang = new Map(
          [...mitStaerke].sort((a, b) => b.t6 - a.t6).map((x, i) => [x.c.i, i + 1] as const),
        );
        const mittelT6 = summe(mitStaerke, (x) => x.t6) / mitStaerke.length;
        const ergebnis = mitStaerke.map((x) => ({ ...x, wert: Math.log(Math.max(1, x.t6)) + A.rauschen * norm() })).sort((a, b) => b.wert - a.wert);
        ergebnis.forEach((x, i) => {
          const platz = i + 1;
          spiele.push({ c: x.c, platz });
          aufAbLog.push({ saison: s, liga: L.id, kont: L.kont, stufe: L.stufe, klub: x.c.i, platz, staerkeRang: staerkeRang.get(x.c.i)!, t6: x.t6, ligaMittelT6: mittelT6, einn: einn(x.c) - preisErwartet(x.c) + (P.ligageld?.preisgeld ? platzTeil(x.c, platz) * weltF : 0), kasse: x.c.kasse, ruf: x.c.ruf, gehaltsbudget: lohnSumme(x.c), auf: false, ab: false, kader: x.c.kader.length, kredit: notSet.has(x.c.i), san: x.c.sanierung, feste: festPlan(x.c), stars: x.c.kader.filter((q) => q.mw >= 40).length, angr: x.c.angr, puffer: P.ligageld?.eigenFest != null ? ligaTeile(x.c, weltF).puffer : 0 });
        });
      }
      const zeileVon = new Map(aufAbLog.filter((z) => z.saison === s).map((z) => [z.klub, z] as const));
      const G = P.ligageld;
      // Ruf folgt dem Gesamtrang über beide Ligen (vor dem Tausch gerechnet), Fallschirm-Jahr zählt weiter.
      if (G?.preisgeld) for (const x of spiele) {
        const preis = platzTeil(x.c, x.platz) * weltF;
        x.c.kasse += preis;
        buch.einn += preis;
        lb[x.c.liga]!.einn += preis;
      }
      if (G) for (const x of spiele) {
        if (A.rufRang > 0) x.c.ruf = clamp(x.c.ruf + A.rufRang * (92 - 2 * (x.platz - 1 + (x.c.stufe === 2 ? 20 : 0)) - x.c.ruf), 10, 99);
        x.c.tvPlatz = x.platz;
        x.c.fall = x.c.fall === 1 ? 2 : 0;
        if (G.wertung) x.c.hist = [x.platz + (x.c.stufe === 2 ? 20 : 0), ...(x.c.hist ?? [])].slice(0, G.wertung.length);
      }
      for (const k of KONTINENTE) {
        const l1 = spiele.filter((x) => x.c.liga === `${k}-1`).sort((a, b) => a.platz - b.platz);
        const l2 = spiele.filter((x) => x.c.liga === `${k}-2`).sort((a, b) => a.platz - b.platz);
        const ab = l1.slice(l1.length - A.anzahl);
        const auf = l2.slice(0, A.anzahl);
        for (const x of ab) {
          zeileVon.get(x.c.i)!.ab = true;
          x.c.liga = `${k}-2`;
          x.c.stufe = 2;
          x.c.ruf = clamp(x.c.ruf - A.rufWechsel, 10, 99);
          if (G) {
            x.c.tvPlatz = G.neuPlatzAb ?? G.neuPlatz ?? 1 + ab.indexOf(x);
            x.c.fall = 1;
            for (const p of x.c.kader) p.lohn *= 1 - G.abKlausel;
            for (const p of top6(x.c)) if (R() < G.abWeg) p.weg = true;
          }
        }
        for (const x of auf) {
          zeileVon.get(x.c.i)!.auf = true;
          x.c.liga = `${k}-1`;
          x.c.stufe = 1;
          x.c.aufS = s + 1;
          x.c.ruf = clamp(x.c.ruf + A.rufWechsel, 10, 99);
          if (G) {
            x.c.tvPlatz = G.neuPlatz ?? 20 - A.anzahl + 1 + auf.indexOf(x);
            x.c.fall = 0;
            for (const p of x.c.kader) p.lohn *= 1 + G.aufKlausel;
            const praemie = G.aufPraemie * G.tv1 * (G.kraft?.[x.c.kont] ?? x.c.gk) * weltF;
            x.c.kasse += praemie;
            buch.einn += praemie;
            lb[x.c.liga]!.einn += praemie;
          }
        }
      }
      for (const x of spiele) {
        const bewegt = zeileVon.get(x.c.i)!;
        x.c.platz = bewegt.auf || bewegt.ab ? undefined : x.platz;
      }
      // Mehrjahreswertung: nach dem Tausch je Liga die Klubs nach ihrem gewichteten Gesamtplatz der letzten Saisons ordnen; der Rang in dieser Reihe ist der Platz fürs Ligageld der kommenden Saison.
      if (G?.wertung) {
        const W = G.wertung;
        const wert = (c: Klub) => {
          const h = c.hist ?? [];
          let su = 0;
          let gw = 0;
          h.forEach((pl, i) => {
            su += pl * (W[i] ?? 0);
            gw += W[i] ?? 0;
          });
          return gw > 0 ? su / gw : 20.5;
        };
        for (const L of LIGEN) {
          const cs = klubs.filter((c) => c.liga === L.id).sort((x, y) => wert(x) - wert(y));
          cs.forEach((c, i) => (c.tvPlatz = i + 1));
        }
        // Mit `neuPlatz`: ein Auf- oder Absteiger zählt in seinem ersten Jahr in der neuen Liga fest als dieser Platz (weder Hilfe noch Strafe), danach gilt die Wertung.
        if (G.neuPlatz != null) for (const x of spiele) if (zeileVon.get(x.c.i)!.auf || zeileVon.get(x.c.i)!.ab) x.c.tvPlatz = G.neuPlatz;
      }
      if (A.rufRang > 0 && !G) for (const x of spiele) x.c.ruf = clamp(x.c.ruf + A.rufRang * (90 - 3.5 * (x.platz - 1) - x.c.ruf), 10, 99);
    }
  };

  let gehaltStart = 0;
  for (let s = 1; s <= P.saisons; s++) {
    saisonJetzt = s;
    buch = neuesBuch();
    lb = jeLiga();
    Tz = neuT();
    egNull();
    Mz = neuM();
    {
      const e = klubs.map(einnBasis).sort((a, b) => a - b);
      klassenGrenze = [e[Math.floor(e.length / 3)]!, e[Math.floor((2 * e.length) / 3)]!];
    }
    for (const c of klubs) c.kaufte = false;
    weltF = weltFaktoren[s - 1] ?? 1;
    fGlatt = 0.5 * fGlatt + 0.5 * weltF;
    if (P.gebietLohn) {
      const mw = klubs.reduce((a, c) => a + festPlan(c), 0) / klubs.length;
      for (const k of KONTINENTE) {
        const cs = klubs.filter((c) => c.kont === k);
        gebF[k] = Math.pow(cs.reduce((a, c) => a + festPlan(c), 0) / cs.length / mw, P.gebietLohn);
      }
    }
    kreditNeu = 0;
    apronSaison.clear();
    notSet.clear();
    if (P.rahmen) {
      const R0 = P.rahmen;
      for (const c of klubs) {
        c.angr = 0;
        if (c.sanierung) continue;
        const polster = c.kasse - ruecklage(c);
        if (polster <= 0) continue;
        let anteil = c.wille >= 0.66 ? R0.anteile[0] : c.wille >= 0.33 ? R0.anteile[1] : R0.anteile[2];
        if (c.aufS === s) anteil = Math.max(anteil, R0.aufsteiger);
        c.angr = Math.min(anteil * polster, Math.max(0, R0.max - R0.quote) * festPlan(c));
        lb[c.liga]!.angr += c.angr;
      }
    }
    for (const c of klubs) {
      if (P.rahmen) break;
      c.angr = 0;
      if (!P.angriff || c.sanierung) continue;
      const ueber = c.kasse - (P.angriff.schwelle * ruecklage(c) + 0.3 * einnBasis(c));
      if (ueber > 0) {
        c.angr = (c.wille >= P.angriff.ab ? P.angriff.anteil : P.angriff.sonst) * ueber;
        lb[c.liga]!.angr += c.angr;
      }
    }
    if (P.sponsor)
      for (const L of P.sponsorAusland ? LIGEN.map((l) => l.id) : ["OLY-1", "OLY-2"]) {
        const cs = klubs.filter((c) => c.liga === L);
        const zweite = L.endsWith("-2");
        let topf = (L.startsWith("OLY") ? (zweite ? (P.sponsor.satz2 ?? P.sponsor.satz) : P.sponsor.satz) : zweite ? (P.sponsorAusland!.satz2 ?? P.sponsorAusland!.satz) : P.sponsorAusland!.satz) * summe(cs, lohnSumme);
        if (P.sponsor.bremse && topfAlt[L]) topf = clamp(topf, topfAlt[L]! * (1 - P.sponsor.bremse), topfAlt[L]! * (1 + P.sponsor.bremse));
        topfAlt[L] = topf;
        const sp = P.aufAb?.platzSpreizung ?? 0;
        const gew = (c: Klub) => (0.8 + (0.4 * c.ruf) / 100) * (sp > 0 && c.platz !== undefined ? 1 + sp * (1 - (2 * (c.platz - 1)) / Math.max(1, cs.length - 1)) : 1);
        const w = summe(cs, gew);
        for (const c of cs) c.spons = (topf * gew(c)) / w;
      }
    const kasse0 = summe(klubs, (c) => c.kasse);
    halbjahr();
    fenster(P.rundenMitte, "mitte");
    halbjahr();

    // Apron (echt): Linien aus dem Liga-Median, Abgabe an alle unter der ersten Linie
    if (P.apron !== "aus") {
      for (const L of LIGEN) {
        if (P.apron === "oly" && L.kont !== "OLY") continue;
        const cs = klubs.filter((c) => c.liga === L.id);
        const med = median(cs.map(lohnApron));
        const erg = computeApronSettlement({
          lines: { line1: med * P.apronLinien[0], line2: med * P.apronLinien[1] },
          salaryFactor: P.apronFaktor === "welt" ? weltF : 1,
          teams: cs.map((c) => ({ teamId: String(c.i), salary: lohnApron(c), rankShare: 0.3 * einn(c) })),
          ...(P.apronSaetze ? { rateZone1: P.apronSaetze[0], rateZone2: P.apronSaetze[1] } : {}),
        });
        let nachL2 = 0;
        for (const row of erg.rows) {
          const c = klubs[Number(row.teamId)]!;
          c.kasse += row.nettoDelta;
          if (P.apronL2Anteil && L.stufe === 1 && row.ausgleich > 0) {
            const w = P.apronL2Anteil * row.ausgleich;
            c.kasse -= w;
            buch.senkeAus += w;
            nachL2 += w;
          }
          lb[L.id]!.apron += row.abgabe;
          if (P.apronProtokoll)
            apronSaison.set(c.i, { saison: s, liga: L.id, klub: c.i, ruf: c.ruf, lohn: row.salary, line1: med * P.apronLinien[0], line2: med * P.apronLinien[1], zone: row.salary > med * P.apronLinien[1] ? 2 : row.salary > med * P.apronLinien[0] ? 1 : 0, roh: row.rohAbgabe, abgabe: row.abgabe, ausgleich: row.ausgleich, empfaenger: row.istEmpfaenger, einnahmen: einn(c), weltF });
        }
        if (nachL2 > 0) {
          const l2 = klubs.filter((c) => c.kont === L.kont && c.stufe === 2);
          for (const c of l2) {
            c.kasse += nachL2 / l2.length;
            buch.senkeEin += nachL2 / l2.length;
          }
        }
      }
    }

    // Kredite bedienen
    for (const c of klubs) {
      for (const k of c.kredite) {
        const zins = k.rest * k.zins;
        const tilg = k.rest / k.laufzeit;
        c.kasse -= zins + tilg;
        k.rest -= tilg;
        k.laufzeit--;
        lb[c.liga]!.zins += zins;
        if (k.geber) {
          k.geber.kasse += zins + tilg;
          buch.teamzins += zins;
        } else {
          buch.bankzins += zins;
          buch.bankAus += tilg;
        }
      }
      c.kredite = c.kredite.filter((k) => k.laufzeit > 0 && k.rest > 0.01);
    }

    entwickeln(s);

    // Mit `ligageld` steht die Tabelle vor dem Vertragsende fest: der Kader der Saison entscheidet, und Verlängerungen und Fenster laufen schon mit dem Geld der neuen Liga.
    if (P.aufAb && P.ligageld) aufAbSchritt(s);

    // Vertragsende: verlängern oder ablösefrei in den Pool
    baueBrackets();
    for (const c of klubs) {
      const nachWert = [...c.kader].sort((a, b) => b.mw - a.mw);
      for (const p of nachWert) {
        p.rest--;
        if (p.rest > 0) continue;
        const kern = nachWert.indexOf(p) < 8;
        const neu = lohnBei(p, c);
        // Gehaltsmarkt, Regel 2: auch der eigene Klub verlängert nur bis zu seiner Zahlungsbereitschaft (für Wertvolle mit Haltewert-Aufschlag).
        const platz = kannVerlaengern(p, c, neu);
        if (p.geht === undefined) p.geht = R() >= (kern ? P.verlaengerungKern : P.verlaengerungRest);
        if (platz && !c.sanierung && !p.geht && !p.weg) {
          if (p.mw >= 30) Mz.endeGut.verlaengert++;
          p.geht = undefined;
          p.lohn = neu;
          p.rest = neuerVertrag(p, c);
          Tz.verl++;
        } else {
          Tz.ende++;
          Tz.anPool++;
          if (p.mw >= 30) Mz.endeGut.frei++;
          if (P.vertragsendeErloes === "vk" && c.oly) {
            const br = bracketRang.get(p);
            const erloes = (br ? verkaufsfaktorFuerRang(br.bracket, br.rang, br.groesse).saleFactor : 1) * p.mw;
            c.kasse += erloes;
            buch.nichts += erloes;
            lb[c.liga]!.nichts += erloes;
          }
          entlasse(p);
        }
      }
    }
    // Rückfederung: Top-6-Summe über Überstärke × Kappe → teuerster Spieler geht in den Pool (Abfindung, Rückweg alt: 36 % MW)
    {
      const unserBestes6 = Math.max(...klubs.filter((c) => c.oly).map((c) => summe(top6(c), (q) => q.mw)));
      for (const c of klubs) {
        if (c.oly || P.schattenBremse === "neu") continue;
        const kappe = TOP6_KAPPE[c.kont as "AUR" | "SOL" | "BRU" | "VES"] * unserBestes6 * (c.stufe === 1 ? 1 : KAPPE_LIGA2) * (0.7 + (0.3 * c.ruf) / 100);
        while (c.kader.length > KADER_MIN_UEBERSTAERKE && summe(top6(c), (q) => q.mw) > UEBERSTAERKE * kappe) poolVerkauf(top6(c)[0]!, "rueck");
      }
    }
    const poolStart = frei().length;
    fenster(P.rundenEnde, "ende");

    // Auflösung gegen Abfindung
    for (const c of klubs) {
      let versuche = 0;
      while ((lohnB(c) > wb(c) * 1.05 || (c.sanierung && lohnSumme(c) > 0.85 * einn(c))) && c.kader.length > 10 && versuche++ < 4) {
        const p = [...c.kader].sort((a, b) => a.mw / a.lohn - b.mw / b.lohn)[0]!;
        const f = clamp(P.abfindung[0] + (P.abfindung[1] - P.abfindung[0]) * (0.15 + 0.7 * hash01(p.i, 99) - (p.weg ? 0.2 : 0) + (p.rest <= 1 ? 0.2 : 0)), P.abfindung[0], P.abfindung[1]);
        const abf = p.lohn * p.rest * f;
        c.kasse -= abf;
        buch.abf += abf;
        lb[c.liga]!.abf += abf;
        Tz.aufl++;
        Tz.anPool++;
        entlasse(p);
      }
    }
    // Ausbau (Senke) und Ruf
    gebaeudeEin = 0;
    const ausbauSum: Record<string, number> = {};
    const ausbauN: Record<string, number> = {};
    for (const c of klubs) {
      if (P.gebaeudeArten && c.anlagen > 0) {
        const G = P.gebaeudeArten;
        const fanF = fansF(weltF);
        const rufF = (0.5 + c.ruf / 100) / 1.07;
        const stadionEff = c.aS / (1 + c.aS / Math.max(1e-9, G.stadion.kap * einn(c)));
        const stadionFans = Math.pow(clamp(c.ruf / 55, 0.4, 2), G.stadion.fanExp);
        const r = G.fanshop.rendite * c.aF * fanF + G.marketing.rendite * c.aM * rufF * weltF + G.stadion.rendite * stadionEff * stadionFans * fanF;
        c.kasse += r;
        buch.nichts += r;
        lb[c.liga]!.nichts += r;
        gebaeudeEin += r;
        if (P.anlagenVerfall) {
          c.aF *= 1 - P.anlagenVerfall;
          c.aM *= 1 - P.anlagenVerfall;
          c.aS *= 1 - P.anlagenVerfall;
          c.anlagen = c.aF + c.aM + c.aS;
        }
      } else if (P.anlagenRendite && c.anlagen > 0) {
        const r = P.anlagenRendite * c.anlagen;
        c.kasse += r;
        buch.nichts += r;
        lb[c.liga]!.nichts += r;
        gebaeudeEin += r;
      }
      if (P.anlagenVerfall && !P.gebaeudeArten) c.anlagen *= 1 - P.anlagenVerfall;
      const ueber = c.kasse - 2.5 * ruecklage(c) - P.ausbauSchwelle * einn(c);
      if (ueber > 0) {
        const a = P.ausbau * ueber;
        c.kasse -= a;
        c.anlagen += a;
        if (P.gebaeudeArten) {
          c.aF += a * P.gebaeudeArten.fanshop.anteil;
          c.aM += a * P.gebaeudeArten.marketing.anteil;
          c.aS += a * P.gebaeudeArten.stadion.anteil;
        }
        buch.ausbau += a;
        lb[c.liga]!.ausbau += a;
        c.ruf = clamp(c.ruf + (4 * a) / einn(c), 10, 99);
      }
      ausbauSum[c.kont] = (ausbauSum[c.kont] ?? 0) + (ueber > 0 ? (P.ausbau * ueber) / einn(c) : 0);
      ausbauN[c.kont] = (ausbauN[c.kont] ?? 0) + 1;
      c.ruf = clamp(c.ruf + norm() * 1.5 - (c.ruf - 55) * 0.01, 10, 99);
    }
    for (const k of KONTINENTE) ausbauQ[k] = (ausbauSum[k] ?? 0) / Math.max(1, ausbauN[k] ?? 1);
    // Geldsenke (Konzept 21.12.): reiche Klubs geben jede Saison einen Teil ihres Überhangs ab.
    senkeLetzte = 0;
    if (P.senke) {
      const Z = P.senke;
      const schwelleVon = (c: Klub, m: number) => ruecklage(c) + m * festPlan(c);
      const pot: Record<string, number> = {};
      for (const c of klubs) {
        if (c.sanierung) continue;
        let ab = Z.anteil * Math.max(0, c.kasse - schwelleVon(c, Z.schwelle));
        if (Z.schwelle2 != null && Z.anteil2) ab += Z.anteil2 * Math.max(0, c.kasse - schwelleVon(c, Z.schwelle2));
        if (ab <= 0) continue;
        c.kasse -= ab;
        buch.senkeAus += ab;
        senkeLetzte += ab;
        pot[c.liga] = (pot[c.liga] ?? 0) + ab;
      }
      if (Z.olyAnteil) {
        const olyK = klubs.filter((c) => c.oly);
        let zuOly = 0;
        for (const [lid, summeAb] of Object.entries(pot)) {
          if (lid.startsWith("OLY")) continue;
          zuOly += Z.olyAnteil * summeAb;
          pot[lid] = (1 - Z.olyAnteil) * summeAb;
        }
        for (const c of olyK) {
          c.kasse += zuOly / olyK.length;
          buch.senkeEin += zuOly / olyK.length;
          senkeLetzte -= zuOly / olyK.length;
        }
      }
      for (const [lid, summeAb] of Object.entries(pot)) {
        if (Z.ziel === "ausbau") continue;
        const cs = klubs.filter((c) => c.liga === lid && !c.sanierung);
        const luecke = cs.map((c) => Math.max(0, schwelleVon(c, Z.schwelle) - c.kasse));
        const sumL = luecke.reduce((a, b) => a + b, 0);
        if (sumL <= 0) continue;
        // Umverteilung nach Lücke zur Schwelle, nie über die Lücke hinaus; Rest bleibt gesenkt (Investition).
        const gesamt = Math.min(summeAb, sumL);
        cs.forEach((c, i) => {
          const g = (gesamt * luecke[i]!) / sumL;
          c.kasse += g;
          buch.senkeEin += g;
          senkeLetzte -= g;
        });
      }
    }
    // Notverkauf: tief im Minus geht der teuerste Nicht-Kern-Spieler in den Pool (neu: Abfindung, daher höchstens einer je Klub und Jahr)
    {
      for (const c of klubs) {
        if (c.oly) continue;
        while (c.kasse < NOTVERKAUF_AB * einn(c) && c.kader.length > AUSLAND_KADER_MIN) {
          const kern6 = new Set(top6(c));
          const kand = c.kader.filter((q) => !kern6.has(q));
          poolVerkauf((kand.length ? kand : c.kader).reduce((a, b) => (b.lohn > a.lohn ? b : a)), "notv");
          if (P.poolErloes <= 0) break;
        }
      }
    }
    // Kredite aufnehmen / Sanierung / Investor
    for (const c of klubs) {
      if (c.kasse >= 0) {
        c.sanierung = false;
        c.sanJahre = 0;
        continue;
      }
      c.sanierung = false;
      const bedarf = -c.kasse + 0.5 * ruecklage(c);
      const frei2 = P.kreditGrenze * einn(c) - schuld(c);
      if (frei2 <= 0) {
        c.sanierung = true;
        c.sanJahre++;
        if (c.sanJahre >= P.investorNach) {
          const spritze = -c.kasse + schuld(c) + 0.25 * einn(c);
          for (const k of c.kredite) {
            if (k.geber) k.geber.kasse += k.rest;
            else buch.bankAus += k.rest;
          }
          c.kasse += spritze - schuld(c);
          c.kredite = [];
          buch.investor += spritze;
          lb[c.liga]!.investor++;
          c.sanierung = false;
          c.sanJahre = 0;
          c.ruf = clamp(c.ruf - 8, 10, 99);
        }
        continue;
      }
      const betrag = Math.min(bedarf, frei2);
      const F = finanzwert(c);
      const zinsBank = clamp(P.bankZins + (10 - F) * 0.012 - 0.004, 0.07, 0.2);
      const geber = klubs
        .filter((g) => g !== c && g.kasse - 2 * ruecklage(g) - 0.15 * einn(g) > betrag && summe(klubs, (x) => summe(x.kredite, (k) => (k.geber === g ? k.rest : 0))) + betrag <= 0.25 * g.kasse + 5)
        .map((g) => [hash01(g.i * 7 + s, c.i) + (g.cc ? 0.25 : 0) + (g.kont === c.kont ? 0.2 : 0), g] as const)
        .sort((a, b) => b[0] - a[0])[0]?.[1] ?? null;
      if (geber) {
        geber.kasse -= betrag;
        c.kasse += betrag;
        c.kredite.push({ geber, rest: betrag, zins: Math.max(0.07, zinsBank - 0.03 + (c.oly ? 0 : 0.01)), laufzeit: 2 });
      } else {
        c.kasse += betrag;
        buch.bankEin += betrag;
        c.kredite.push({ geber: null, rest: betrag, zins: zinsBank, laufzeit: 2 });
      }
      lb[c.liga]!.notkredite++;
      notSet.add(c.i);
      c.kSais++;
      kreditNeu++;
      if (c.kasse < 0) {
        c.sanierung = true;
        c.sanJahre++;
      }
    }
    if (!P.lohnKlassen?.hoehe) {
      const n = frei().length;
      if (n > P.poolBand[1]) lohnIndex = Math.max(0.5, lohnIndex * (1 - P.indexSchritt));
      else if (n < P.poolBand[0]) lohnIndex = Math.min(1.4, lohnIndex * (1 + P.indexSchritt));
    }
    if (P.lohnKlassen) {
      let hoeheSignal = NaN;
      const gebietSignal: Record<string, number> = {};
      const gebietAbstand: Record<string, number> = {};
      const gebietKasseQ: Record<string, number> = {};
      const druck = [0, 0, 0, 0];
      const zahl = [0, 0, 0, 0];
      const medianVon = new Map<boolean, number>();
      if (P.lohnKlassen.medianLast) {
        for (const grp of [true, false]) {
          const l = klubs.filter((c) => c.oly === grp && wb(c) > 0 && lohnSumme(c) > 0).map((c) => lohnSumme(c) / wb(c)).sort((a, b) => a - b);
          medianVon.set(grp, l.length ? l[Math.floor(l.length / 2)]! : 1);
        }
      }
      for (const c of klubs) {
        // +1 = Arbeitgeber bekommt den Kader nicht voll (unter Kaderziel) oder zahlt über Budget; −1 = Kader voll und Budget nicht ausgeschöpft.
        const quote = lohnSumme(c) / Math.max(1, wb(c) * (medianVon.get(c.oly) ?? 1));
        const d = normN(c) < ziel(c) || quote > 1.03 ? 1 : quote < 0.94 ? -1 : 0;
        for (const p of c.kader) {
          const k = lohnKlasseVon(p);
          druck[k] += d;
          zahl[k]++;
        }
      }
      // Nur das Verhältnis der Klassen wandert (Vergleich mit dem Mittel aller Spieler, danach auf Mittel 1 gebracht); die Höhe regelt weiter das Welt-Lohnniveau.
      const alle = summe(druck, (x) => x) / Math.max(1, summe(zahl, (x) => x));
      for (let k = 0; k < 4; k++) {
        const d = (zahl[k] ? druck[k]! / zahl[k]! : alle) - alle;
        if (d > P.lohnKlassen.oben) klassenF[k] = klassenF[k]! * (1 - P.lohnKlassen.schritt);
        else if (d < P.lohnKlassen.unten) klassenF[k] = klassenF[k]! * (1 + P.lohnKlassen.schritt);
        if (P.lohnKlassen.feder) klassenF[k] = Math.pow(klassenF[k]!, 1 - P.lohnKlassen.feder);
      }
      if (P.lohnKlassen.hoehe) {
        const hh = P.lohnKlassen.hoehe;
        let sig = alle;
        if (hh.signal === "kaderZiel") {
          // Relativ zum eigenen Gesamtziel T (normales Ziel + Entwicklungsplätze): knapp = 3 und mehr darunter, satt = Ziel erreicht (`luftAb` 17); jede Stufe mehr Luft hebt „satt“ um 1.
          const ep = E ? E.plaetze : 0;
          const off = (hh.luftAb ?? 17) - 17;
          sig = summe(klubs, (c) => (c.kader.length < ziel(c) + ep - 2.5 ? 1 : c.kader.length >= ziel(c) + ep + off ? -1 : 0)) / klubs.length;
          hoeheSignal = sig;
        }
        if (hh.signal === "kader") {
          const luft = hh.luftAb ?? 14;
          sig = summe(klubs, (c) => (c.kader.length < 12 ? 1 : c.kader.length >= luft ? -1 : 0)) / klubs.length;
          hoeheSignal = sig;
        }
        if (hh.notWacht) {
          const nA = notSet.size / klubs.length;
          if (nA > hh.notWacht[1]) sig = Math.max(sig, hh.schwelle + 0.01);
          else if (nA > hh.notWacht[0]) sig = Math.max(sig, 0);
        }
        if (P.reglerJeGebiet && hh.signal === "kaderZiel") {
          // Jedes Gebiet liest nur seine eigenen Klubs: Kader gegen das eigene Ziel (inkl. Entwicklungsplätze) und die eigenen Notkredite.
          if (s >= (P.reglerJeGebiet.ab ?? 1)) {
            const ep = E ? E.plaetze : 0;
            const off = (hh.luftAb ?? 17) - 17;
            for (const k of KONTINENTE) {
              const cs = klubs.filter((c) => c.kont === k);
              let g = summe(cs, (c) => (c.kader.length < ziel(c) + ep - 2.5 ? 1 : c.kader.length >= ziel(c) + ep + off ? -1 : 0)) / cs.length;
              if (hh.notWacht) {
                const nK = cs.filter((c) => notSet.has(c.i)).length / cs.length;
                if (nK > hh.notWacht[1]) g = Math.max(g, hh.schwelle + 0.01);
                else if (nK > hh.notWacht[0]) g = Math.max(g, 0);
              }
              const R = P.reglerJeGebiet;
              const sollK = R.soll?.[k as Kontinent];
              if (sollK && R.zone != null) {
                // Mittel-Abstand zum Soll, je Liga einzeln gemittelt, dann beide Ligen gleich gewichtet; Notkredit-Wächter wirkt wie oben nur nach unten (`g`).
                const ab = [1, 2].map((st) => {
                  const l = cs.filter((c) => c.stufe === st);
                  return l.length ? summe(l, (c) => c.kader.length) / l.length - sollK[st - 1]! : 0;
                });
                const d = (ab[0]! + ab[1]!) / 2;
                const kasseQ = summe(cs, (c) => c.kasse / Math.max(1, festPlan(c))) / cs.length;
                gebietKasseQ[k] = kasseQ;
                kasseQLetzte[k] = kasseQ;
                gebietAbstand[k] = d;
                const notHoch = hh.notWacht && cs.filter((c) => notSet.has(c.i)).length / cs.length > hh.notWacht[1];
                const notMittel = hh.notWacht && cs.filter((c) => notSet.has(c.i)).length / cs.length > hh.notWacht[0];
                if (d < -R.zone || notHoch) regF[k] = regF[k]! * (1 - hh.schritt);
                else if ((d > R.zone || (R.kasseAb != null && kasseQ > R.kasseAb && d > -R.zone) || (R.ausbauAb != null && (ausbauQ[k] ?? 0) > R.ausbauAb && d > -R.zone)) && !notMittel) regF[k] = regF[k]! * (1 + hh.schritt);
                g = NaN;
              } else if (g > hh.schwelle) regF[k] = regF[k]! * (1 - hh.schritt);
              else if (g < -hh.schwelle) regF[k] = regF[k]! * (1 + hh.schritt);
              if (P.reglerJeGebiet.feder) regF[k] = Math.pow(regF[k]!, 1 - P.reglerJeGebiet.feder);
              gebietSignal[k] = g;
            }
          }
        } else if (sig > hh.schwelle) lohnIndex = lohnIndex * (1 - hh.schritt);
        else if (sig < -hh.schwelle) lohnIndex = lohnIndex * (1 + hh.schritt);
      }
      const mittelF = summe(klassenF, (x) => x) / 4;
      for (let k = 0; k < 4; k++) klassenF[k] = klassenF[k]! / mittelF;
      lohnKlassenLog.push([lohnIndex, ...klassenF, alle]);
      if (process.env.HOEHE_SPUR) {
        const k1 = klubs.filter((c) => c.oly && c.stufe === 1);
        const k2 = klubs.filter((c) => c.oly && c.stufe === 2);
        const kd = (l: typeof klubs) => summe(l, (c) => c.kader.length) / Math.max(1, l.length);
        const u12 = (l: typeof klubs) => l.filter((c) => c.kader.length < 12).length / Math.max(1, l.length);
        const ueberB = klubs.filter((c) => lohnSumme(c) / Math.max(1, wb(c)) > 1.03).length / klubs.length;
        const unterB = klubs.filter((c) => lohnSumme(c) / Math.max(1, wb(c)) < 0.94 && c.kader.length >= 12).length / klubs.length;
        console.error(`S${s} index=${lohnIndex.toFixed(3)} druckMittel=${alle.toFixed(3)} signal=${hoeheSignal.toFixed(3)} kader L1=${kd(k1).toFixed(1)} L2=${kd(k2).toFixed(1)} unter12 ${u12(k1).toFixed(2)}/${u12(k2).toFixed(2)} ueberBudget=${ueberB.toFixed(2)} luft=${unterB.toFixed(2)}`);
      }
    }

    // ── Kennzahlen dieser Saison ──
    const kasse1 = summe(klubs, (c) => c.kasse);
    const sollBuch = buch.einn - buch.lohn - buch.verw - buch.hand - buch.abf - buch.bankzins + buch.bankEin - buch.bankAus - buch.ausbau + buch.investor + buch.nichts - buch.senkeAus + buch.senkeEin;
    const top100 = [...spieler].sort((a, b) => b.mw - a.mw).slice(0, 100);
    const jeKlub100 = new Map<Klub, number>();
    for (const p of top100) if (p.klub) jeKlub100.set(p.klub, (jeKlub100.get(p.klub) ?? 0) + 1);
    const top100Kont = Object.fromEntries(KONTINENTE.map((k) => [k, top100.filter((p) => p.klub?.kont === k).length])) as Record<Kontinent, number>;
    const imTeamSp = spieler.filter((p) => p.klub);
    const mwMittel = summe(spieler, (p) => p.mw) / spieler.length;
    const gehaltMittel = summe(imTeamSp, (p) => p.lohn) / Math.max(1, imTeamSp.length);
    if (s === 1) gehaltStart = gehaltMittel;
    const vorher = zeilen[zeilen.length - 1];
    const ligen: Record<string, LigaZeile> = {};
    const sterne = spieler.filter((p) => p.mw >= 75);
    for (const L of LIGEN) {
      const cs = klubs.filter((c) => c.liga === L.id);
      const x = lb[L.id]!;
      const kasseL = cs.map((c) => c.kasse);
      ligen[L.id] = {
        liga: L.id,
        einnahmen: x.einn / 20,
        gehaltsquote: x.lohn / Math.max(1e-9, x.einn),
        kasse: summe(cs, (c) => c.kasse) / 20,
        kasseMedian: median(kasseL),
        kasseMin: Math.min(...kasseL),
        kasseMax: Math.max(...kasseL),
        kasseGini: gini(kasseL),
        schuld: summe(cs, schuld) / 20,
        imMinus: cs.filter((c) => c.kasse < 0).length,
        sanierung: cs.filter((c) => c.sanierung).length,
        notkredite: x.notkredite,
        investorRettungen: x.investor,
        kader: summe(cs, (c) => c.kader.length) / 20,
        kaderMin: Math.min(...cs.map((c) => c.kader.length)),
        kaderMind10: cs.filter((c) => c.kader.length <= 10).length / cs.length,
        kaderMind11: cs.filter((c) => c.kader.length <= 11).length / cs.length,
        kaderMax: Math.max(...cs.map((c) => c.kader.length)),
        kaderMw: summe(cs, (c) => summe(c.kader, (p) => p.mw)) / 20,
        top6: summe(cs, (c) => summe(top6(c), (p) => p.mw)) / 20,
        alter: summe(cs, (c) => summe(c.kader, (p) => p.alter)) / Math.max(1, summe(cs, (c) => c.kader.length)),
        gehalt: summe(cs, (c) => summe(c.kader, (p) => p.lohn)) / Math.max(1, summe(cs, (c) => c.kader.length)),
        top100: top100.filter((p) => p.klub?.liga === L.id).length,
        sterne: sterne.filter((p) => p.klub?.liga === L.id).length,
        zugaenge: x.zug / 20,
        kaeufe: x.kaeufe / 20,
        abloeseZuMw: x.preisMw > 0 ? x.preisSumme / x.preisMw : null,
        handgeld: x.hand / 20,
        abfindung: x.abf / 20,
        zinsen: x.zins / 20,
        apronAbgabe: x.apron / 20,
        geldAusNichts: x.nichts / 20,
        transferBudget: x.tb / 20,
        kannStammspieler: (100 * x.kann) / 20,
        klubsMitKredit: cs.filter((c) => c.kredite.length > 0).length,
        ausbau: x.ausbau / 20,
        kasseZuEinnahmen: summe(cs, (c) => c.kasse) / Math.max(1e-9, x.einn),
        angriffGeld: x.angr / 20,
        vermoegen: (() => {
          const kasse = (summe(cs, (c) => c.kasse) - summe(cs, schuld)) / 20;
          const kaderMw = summe(cs, (c) => summe(c.kader, (p) => p.mw)) / 20;
          const anlagen = summe(cs, (c) => c.anlagen) / 20;
          return { kasse, kaderMw, anlagen, gesamt: kasse + kaderMw + anlagen, vorSprung: kasse + kaderMw / letzterSprung + anlagen };
        })(),
      };
    }
    const alleKader = klubs.map((c) => c.kader.length);
    if (P.apronProtokoll)
      for (const c of klubs) {
        if (!c.oly) continue;
        const a = apronSaison.get(c.i);
        apronLog.push({ ...(a ?? { saison: s, liga: c.liga, klub: c.i, ruf: c.ruf, lohn: lohnApron(c), line1: 0, line2: 0, zone: 0 as const, roh: 0, abgabe: 0, ausgleich: 0, empfaenger: false, einnahmen: einn(c), weltF }), kasse: c.kasse, notkredit: notSet.has(c.i) });
      }
    {
      const gf = frei().filter((p) => p.mw >= P.gutMw);
      Mz.gutFreiBestand = { alle: gf.length, lang: gf.filter((p) => p.warte >= 3).length, standMittel: gf.length ? summe(gf, (p) => (markt ? p.stand : 1 + Math.max(0, P.freiAufschlag - P.freiAbbau * p.warte))) / gf.length : null };
    }
    const vermKasse = kasse1 - summe(klubs, schuld);
    const vermMw = summe(klubs, (c) => summe(c.kader, (p) => p.mw));
    const vermAnlagen = summe(klubs, (c) => c.anlagen);
    const vermGesamt = vermKasse + vermMw + vermAnlagen;
    const vermVor = vermKasse + vermMw / letzterSprung + vermAnlagen;
    const vermOly = summe(klubs.filter((c) => c.oly), (c) => c.kasse - schuld(c) + summe(c.kader, (p) => p.mw) + c.anlagen);
    zeilen.push({
      saison: s,
      kasseSumme: kasse1,
      kasseGini: gini(klubs.map((c) => c.kasse)),
      mwMittel,
      ratingMittel: summe(spieler, (p) => p.rating) / spieler.length,
      top100Mw: summe(top100, (p) => p.mw) / 100,
      mwInflation: vorher ? mwMittel / vorher.mwMittel - 1 : 0,
      mwInflationGesamt: mwMittel / mw0 - 1,
      gehaltMittel,
      gehaltInflation: vorher ? gehaltMittel / vorher.gehaltMittel - 1 : 0,
      gehaltInflationGesamt: gehaltStart > 0 ? gehaltMittel / gehaltStart - 1 : 0,
      forderungMittel: summe(spieler, (p) => p.sal) / spieler.length,
      lohnIndex,
      ...(P.reglerJeGebiet ? { gebietNiveau: { ...regF }, gebietKasseQ: { ...kasseQLetzte }, gebietAusbauQ: { ...ausbauQ } } : {}),
      einnahmenSumme: buch.einn,
      pleiten: summe(Object.values(lb), (l) => l.investor),
      notkredite: summe(Object.values(lb), (l) => l.notkredite),
      imMinus: klubs.filter((c) => c.kasse < 0).length,
      sanierung: klubs.filter((c) => c.sanierung).length,
      wechsel: { gesamt: Tz.gesamt, unterKlubs: Tz.unterKlubs, ausPool: Tz.ausPool, anPool: Tz.anPool },
      gewinnVerk: { bekannt: Tz.gvBekannt, mitGewinn: Tz.gvGewinn, gewinnSumme: Tz.gvSumme, verkaufSumme: Tz.gvUmsatz },
      vereinsJahre: (() => {
        const kl = [0, 0, 0, 0, 0];
        let sum = 0;
        let n = 0;
        for (const c of klubs)
          for (const p of c.kader) {
            let b = bindung.get(p);
            if (!b || b.k !== c) {
              b = { k: c, seit: s, kosten: 0 };
              bindung.set(p, b);
            }
            const j = s - b.seit + 1;
            kl[j <= 1 ? 0 : j === 2 ? 1 : j <= 4 ? 2 : j <= 9 ? 3 : 4]!++;
            sum += j;
            n++;
          }
        return { klassen: kl, mittel: n ? sum / n : 0 };
      })(),
      schwach: { frei: frei().filter((p) => p.mw < 20).length, alle: spieler.filter((p) => p.mw < 20).length, frei15: frei().filter((p) => p.mw < 15).length, alle15: spieler.filter((p) => p.mw < 15).length },
      abloeseZuMw: Tz.preisMw > 0 ? Tz.preisSumme / Tz.preisMw : null,
      anteilUnter09: Tz.preisN ? Tz.unter09 / Tz.preisN : 0,
      anteilUeber11: Tz.preisN ? Tz.ueber11 / Tz.preisN : 0,
      bietgefecht: Tz.preisN ? Tz.mehrBieter / Tz.preisN : 0,
      verlaengert: Tz.verl,
      ausgelaufen: Tz.ende,
      verlaengerungsquote: Tz.verl + Tz.ende > 0 ? Tz.verl / (Tz.verl + Tz.ende) : 0,
      aufloesungen: Tz.aufl,
      laufzeitNeu: Tz.laufN ? Tz.laufSumme / Tz.laufN : 0,
      laufzeitRest: summe(imTeamSp, (p) => p.rest) / Math.max(1, imTeamSp.length),
      laufzeitVerteilung: Tz.laufHist.slice(1),
      kaderMittel: summe(klubs, (c) => c.kader.length) / klubs.length,
      kaderMin: Math.min(...alleKader),
      kaderMax: Math.max(...alleKader),
      top100JeKontinent: top100Kont,
      top100Gini: gini(klubs.map((c) => jeKlub100.get(c) ?? 0)),
      top100Klubs: jeKlub100.size,
      pool: frei().length,
      freiInfo: (() => {
        const fr = frei().filter((p) => p.mw >= 20);
        return { n: fr.length, warte: fr.length ? summe(fr, (p) => Math.min(p.warte, 40)) / fr.length / 2 : 0, lang: fr.length ? fr.filter((p) => p.warte >= 4).length / fr.length : 0, stand: fr.length ? summe(fr, (p) => (markt ? p.stand : 1 + Math.max(0, P.freiAufschlag - P.freiAbbau * p.warte))) / fr.length : null, mw: fr.length ? summe(fr, (p) => p.mw) / fr.length : 0 };
      })(),
      poolMw40: frei().filter((p) => p.mw >= 40).length,
      rentner: Tz.rentner,
      geldAusNichts: buch.nichts,
      poolAbgaben: { rueckfederung: Tz.rueck, notverkauf: Tz.notv, ersetzt: Tz.ersetzt },
      alterMittel: summe(imTeamSp, (p) => p.alter) / Math.max(1, imTeamSp.length),
      alterTop100: summe(top100, (p) => p.alter) / 100,
      entw: (() => {
        const band = (a: number) => (a <= 20 ? 0 : a <= 23 ? 1 : a <= 26 ? 2 : a <= 29 ? 3 : 4);
        const reife = [0, 0, 0, 0, 0];
        const n = [0, 0, 0, 0, 0];
        const jung = spieler.filter((p) => p.alter <= 23);
        for (const p of spieler) {
          reife[band(p.alter)]! += p.rating / Math.max(1, p.pot);
          n[band(p.alter)]!++;
        }
        const nachRating = [...spieler].sort((a, b) => b.rating - a.rating);
        const talent = spieler.filter((p) => p.alter <= 23 && p.pot >= 70);
        return {
          ratingTop100: summe(top100, (p) => p.rating) / 100,
          ratingTop10: summe(nachRating.slice(0, 10), (p) => p.rating) / 10,
          potMittel: summe(spieler, (p) => p.pot) / spieler.length,
          alterAlle: summe(spieler, (p) => p.alter) / spieler.length,
          reife: reife.map((x, i) => x / Math.max(1, n[i]!)),
          reifeBand: n,
          frueh95: jung.length ? jung.filter((p) => p.rating >= 0.95 * p.pot).length / jung.length : 0,
          schub40: schubJungN ? schubN / schubJungN : 0,
          schub55: schubJungN ? schubGrossN / schubJungN : 0,
          schubMax,
          jungTalent: talent.length ? summe(talent, (p) => p.rating) / talent.length : 0,
          talentAnzahl: talent.length,
          teamNetto: teamNettoSaison,
          thermostat: thermoF,
          ohneThermostat: ohneT,
          ratingKader: summe(imTeamSp, (p) => p.rating) / Math.max(1, imTeamSp.length),
          potTop100: summe([...spieler].sort((a, b) => b.pot - a.pot).slice(0, 100), (p) => p.pot) / 100,
          potSd: Math.sqrt(summe(spieler, (p) => (p.pot - summe(spieler, (q) => q.pot) / spieler.length) ** 2) / spieler.length),
        };
      })(),
      poolBand: [0, 1, 2, 3, 4].map((b) => frei().filter((p) => band(p.mw) === b).length),
      poolJung: frei().filter((p) => p.alter <= 23).length,
      entwPl: (() => {
        const es = spieler.filter((p) => p.es);
        const n = Math.max(1, es.length);
        const lohnAlle = summe(imTeamSp, (p) => p.lohn);
        return {
          nEs: es.length,
          klubsMit: klubs.filter((c) => entwN(c) > 0).length,
          alter: summe(es, (p) => p.alter) / n,
          rating: summe(es, (p) => p.rating) / n,
          pot: summe(es, (p) => p.pot) / n,
          reife: summe(es, (p) => p.rating / Math.max(1, p.pot)) / n,
          mw: summe(es, (p) => p.mw) / n,
          lohn: summe(es, (p) => p.lohn) / n,
          lohnAnteil: lohnAlle > 0 ? summe(es, (p) => p.lohn) / lohnAlle : 0,
          nettoEs: eg.es[1]! ? eg.es[0]! / eg.es[1]! : 0,
          nettoNorm: eg.norm[1]! ? eg.norm[0]! / eg.norm[1]! : 0,
          nettoPool: eg.pool[1]! ? eg.pool[0]! / eg.pool[1]! : 0,
          luckeEs: eg.es[2]! > 0 ? eg.es[0]! / NETTO_JE_GESAMTWERT / eg.es[2]! : 0,
          luckeNorm: eg.norm[2]! > 0 ? eg.norm[0]! / NETTO_JE_GESAMTWERT / eg.norm[2]! : 0,
          luckePool: eg.pool[2]! > 0 ? eg.pool[0]! / NETTO_JE_GESAMTWERT / eg.pool[2]! : 0,
          anzNorm: eg.norm[1]!,
          anzPool: eg.pool[1]!,
          zug: entwZug,
          grad: eg.grad,
          gradGewinn: eg.grad ? eg.gradGewinn / eg.grad : 0,
          gradReife: eg.grad ? eg.gradReife / eg.grad : 0,
          gradRating: eg.grad ? eg.gradRating / eg.grad : 0,
          ueber18: klubs.filter((c) => c.kader.length > 18).length,
          normMittel: summe(klubs, normN) / klubs.length,
          gesamtMittel: summe(klubs, (c) => c.kader.length) / klubs.length,
        };
      })(),
      weltFaktor: weltF,
      senke: senkeLetzte,
      gebaeude: gebaeudeEin,
      gebaeudeBestand: summe(klubs, (c) => c.anlagen),
      marktIndex,
      vermoegen: { kasse: vermKasse, kaderMw: vermMw, anlagen: vermAnlagen, gesamt: vermGesamt, vorSprung: vermVor, oly: vermOly },
      marktSprung: letzterSprung,
      vermoegenAenderung: vorher ? vermVor / vorher.vermoegen.vorSprung - 1 : 0,
      klubs: P.klubDaten ? klubs.map((c) => ({ t6: summe(top6(c), (p) => p.mw), i: c.i, liga: c.liga, kasse: c.kasse, einn: einn(c), lohn: lohnSumme(c), kader: c.kader.length, kSais: c.kSais, schuld: schuld(c), wille: c.wille, ruf: c.ruf, cc: c.cc, sp: c.oly && c.spons !== undefined ? c.spons * weltF : P.sponsor && c.oly ? 0 : (einn(c) * P.sponsorAnteilAusland * weltF) / mitF(weltF, P.sponsorAnteilAusland) })) : undefined,
      buchung: { einnBasis: summe(klubs, einnBasis), einn: buch.einn, lohn: buch.lohn, verw: buch.verw, hand: buch.hand, abf: buch.abf, bankzins: buch.bankzins, ausbau: buch.ausbau, kasseDelta: kasse1 - kasse0 },
      kreditNeu,
      klubsMitKredit: klubs.filter((c) => c.kredite.length > 0).length,
      schuldSumme: summe(klubs, schuld),
      horter: klubs.filter((c) => c.kasse > 1.5 * einn(c)).length / klubs.length,
      rest: kasse1 - kasse0 - sollBuch,
      ligen,
      markt: Mz,
    });
    void poolStart;
    if (P.aufAb && !P.ligageld) aufAbSchritt(s);
    if (P.aufAb && P.ligageld) for (let n = aufAbLog.length - 1; n >= 0 && aufAbLog[n]!.saison === s; n--) {
      const z = aufAbLog[n]!;
      const c = klubs[z.klub]!;
      z.kasse = c.kasse;
      z.kredit = notSet.has(c.i);
      z.san = c.sanierung;
    }
  }
  return { parameter: P, draftLog, zeilen, sekunden: (Date.now() - t0) / 1000, start: startStand, ...(P.apronProtokoll ? { apronLog } : {}), ...(P.aufAb ? { aufAbLog } : {}), ...(P.lohnKlassen ? { lohnKlassenLog } : {}) };
}
