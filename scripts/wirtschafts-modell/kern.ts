/**
 * SCHNELLES WIRTSCHAFTS-MODELL (19.12., Chris: „quick and dirty, ohne Arena und ohne echten Draft, ueber mehrere Saisons").
 *
 * Reine Rechnung ohne Spielstand, Datenbank und Arena. Aufrufer: `scripts/wirtschafts-modell/lauf.ts`, Test `tests/wirtschafts-modell.test.ts`,
 * Doku und Grenzen: `docs/design/wirtschafts-modell-19-12.md`.
 *
 * ECHT (dieselbe Funktion wie im Spiel): Sponsor-Topf (`berechneTopf`, Leistungsteil, Farb-Topf), Verkaufsfaktor nach Marktwert-Stufen und
 * Leistungsrang (`verkaufsfaktorFuerRang`), die 40 Teams mit Liga und Startkasse (`LIGA_40_TABELLE`), die 2.984 Spieler mit Marktwert und
 * Gehaltsforderung aus `data/generated/oly-player-stats.json`, Faktor-Spanne 0,82 bis 1,24.
 * VEREINFACHT: Draft, Spieltags-Ergebnisse (Formel statt Arena), Tickets und Marketing (Grundwert mal Beliebtheit mal Stimmung), KI-Kauf und
 * -Verkauf (eine kleine Regel statt Planer), Entwicklung (Verteilung 10/20/40/20/10 statt Training), Kredite (nur Notkredit).
 * NICHT DRIN: Gebaeude, Vorstands-Gespraech, Formkarten, Verletzungen, Beziehungen, Schatten-Ligen, Verhandlungen.
 *
 * Ein Zufallsstrom je Lauf (`mulberry32`): gleicher Seed = gleiche Zahlen.
 */
import fs from "node:fs";
import path from "node:path";

import { verkaufsfaktorFuerRang } from "@/lib/market/verkaufsfaktor-kern";
import { getTransfermarktBracket } from "@/lib/market/transfermarkt-fit";
import { LIGA_40_TABELLE } from "@/lib/season/liga-format";
import { computeCurrentAbilityScore } from "@/lib/scouting/current-ability-score";
import { potentialScoreToStars } from "@/lib/progression/player-potential-service";
import {
  berechneLeistungsteile,
  berechneTopf,
  schiebeErwartungsraenge,
  SPONSOR_TOPF,
  verteileFarbTopf,
  type SponsorLiga,
} from "@/lib/sponsors/sponsor-topf-modell";

// ── Parameter ─────────────────────────────────────────────────────────────────────────────────────

export type Vertragsende = "vk" | "frei";

export type ModellParameter = {
  seed: number;
  saisons: number;
  /** Faktor je Saison (die letzte Zahl gilt weiter); `null` = gewuerfelt zwischen 0,82 und 1,24 wie im Spiel. */
  faktoren: number[] | null;
  /** `vk` = heutige Regel (Vertragsende bringt den Verkaufswert), `frei` = ablösefrei (Konzept 18.12.). */
  vertragsende: Vertragsende;
  /** Kaufpreis frei verfuegbarer Spieler als Vielfaches des Marktwerts. */
  kaufAufschlag: number;
  /** Wahrscheinlichkeit, dass ein auslaufender Spieler unter den besten 8 des Teams verlaengert wird, und fuer alle uebrigen. */
  verlaengerTop: number;
  verlaengerRest: number;
  /** Ob es das Fenster nach Spieltag 10 gibt. */
  mitteFenster: boolean;
  /** Vertragslaufzeit des Draft-Vertrags in Saisons (CF1: 1). */
  draftLaufzeit: number;
  /** Anteil der Startkasse, der im Draft zurueckbleibt (CF1: etwa 18 %). */
  draftRuecklage: number;
  /** Wahrscheinlichkeit je Team und Fenster, ein gutes Angebot (Faktor ab 1,10) fuer einen Nicht-Top-6-Spieler anzunehmen. */
  kiVerkaufFreude: number;
  /** KI-Verhalten: `alt` = wie in Version 1, `neu` = frueh verlaengern oder listen, Spieler im letzten Jahr verkaufen, Kader 13 bis 15 (Konzept 8, 10). */
  ki: KiVerhalten;
  /** Angebotspreis: `alt` = Verkauf an den Markt zu MW mal Bracket-Faktor, `neu` = Richtpreis und Kaeufer-Gebot zwischen den Teams (Konzept 8, 8a, 8c). */
  preis: PreisModell;
  /** Handgeld (Konzept 6) bei jeder Verpflichtung von aussen. */
  handgeld: boolean;
  /** Preis freier Spieler ohne Vertragsende-Herkunft: `mw` = heute (Marktwert mal Aufschlag), `frei` = ablösefrei (Konzept 8a: Freie Spieler sind ablösefrei). */
  poolPreis: "mw" | "frei";
  /** Normierung der Nachfrage (Konzept 8a: Ziel Durchschnitt der Abloesen etwa 0,97 mal Marktwert). */
  nachfrageNorm: number;
  /** Eifer des Kaeufers ohne Konkurrenz (Konzept 8c: 0,35). */
  eifer: number;
  /** Ausgleichs-Hebel (Standard 1 = aus): Sponsor-Topf, Ticket- und Marketing-Grundwert, Gehaltsforderung. */
  hebelTopf: number;
  hebelEinnahmen: number;
  hebelGehalt: number;
  /** W0b (19.12.): Entwicklung am Saisonende. `alt` = Verteilung 10/20/40/20/10 mit Grenzen −18/+20 (Version 1 und 2), `frei` = ohne diese Grenzen (nur noch Sicherung ±80), mit Spreizung und Potenzial. */
  entwicklung: "alt" | "frei";
  /** Nur `frei`: Maßstab für Mittelwert und Streuung der fünf Gruppen (1 = Werte von heute; etwa 1,0 → Top-10 +15, 1,65 → +25, 2,3 → +35). */
  spreizung: number;
  /** Nur `frei`: zusätzlicher Faktor auf die Abstürze (Gruppen mit negativem Mittelwert). 1 = gleich wie die Aufstiege. */
  absturz: number;
  /** Nur `frei`: 0 = Potenzial spielt keine Rolle, 1 = Wachstum schrumpft zur Decke hin und Spieler mit viel Luft steigen eher auf. */
  potenzialBindung: number;
  /** Nur `frei`: Zielwert für den Liga-Schnitt der Netto-Entwicklung (der Ligafaktor im Spiel zieht ihn dorthin); `null` = nicht nachziehen. */
  schnittZiel: number | null;
  /** Marktwert nach der Entwicklung: `kurve` = aus dem Rating über eine feste Kurve (Version 1 und 2), `rang` = nach Rang in der ganzen Liga (wie im Spiel: Marktwert-Summe der Liga bleibt gleich, Spieler ohne Team entwickeln sich nicht). */
  mwModus: "kurve" | "rang";
  /** Topf bei schlechtem Faktor (F < 1): Anteil des Fehlbetrags (1 − F), der zurückfließt. 0 = aus. */
  rueckfederung: number;
  /** `sofort` = im selben Jahr (F wirksam = F + r × (1 − F)), `folgejahr` = als Zuschlag auf den Topf der nächsten Saison. */
  rueckModus: "sofort" | "folgejahr";
  /** Fester Aufschlag auf den Topf nur in Jahren mit F < 1 (z. B. 0,06 = +6 %). */
  topfAufschlagSchlecht: number;
  /** W0b: Wie viele Netto-Punkte (Summe der zwölf Attribute) ein Rating-Punkt sind. 12 = Version 1 und 2 (Rating = Mittel der Attribute). Der Benchmark mit der echten Rang-Rechnung (`benchmark-spieler.ts`) zeigt, dass der Marktwert etwa doppelt so stark reagiert wie die Kurve bei 12: geeicht etwa 7. */
  nettoProRating: number;
  /** W0b (Chris 19.12.): Gehaltsrabatt für lange Verträge. 1 = heutige mittlere Faktoren (1 Jahr 1,00 / 2: 0,945 / 3: 0,873 / 4: 0,798 / 5: 0,721), 0 = kein Rabatt (Gehalt hängt nur am Marktwert, wie im Football Manager die Laufzeit nicht pauschal billiger macht). */
  laufzeitRabatt: number;
  /** W0b (Gehaltskurve L1, `/mnt/project-files/transferwelt/gehalt-fm-vergleich.md`): Stärke der Kurve nach Marktwert-Perzentil (unterste 25 % ×0,92 … oberste 2 % ×1,30, stetig, auf die Summe der Verträge normiert). 0 = aus, 1 = Tabelle des Vorschlags. */
  gehaltsKurve: number;
  /** W0b: Käufer dürfen bis zum Kadermaximum (15) bieten statt nur bis zum Wunschkader (Kaderluft für Handel zwischen Teams). 0 = wie Version 2. */
  kaderLuft: number;
  /** W0b: Auslands-Geldfluss (die vier Schatten-Kontinente) als Näherung: gelistete Spieler, die kein Team der 40 kauft, gehen mit dieser Wahrscheinlichkeit je Fenster ins Ausland. 0 = aus. Nur `preis=neu`. */
  auslandChance: number;
  /** Preisfaktor auf den Richtpreis: zwei starke Kontinente zahlen mehr, zwei schwache weniger (gleich wahrscheinlich gewählt). */
  auslandStark: number;
  auslandSchwach: number;
  /** W1 (19.12.): Käufer-Bewertung nach Konzept 8b/8c. `v2` = Markt von Version 2 und W0b, `8c` = Transferliste mit Abgabedruck, Zahlungsbereitschaft je Käufer, Wettstreit, Gelegenheitskauf, Kader-Bedarf (alle Schalter unten gelten nur hier). Nur `preis=neu`. */
  kaeufer: "v2" | "8c";
  /** Höchstzahl gelisteter Spieler je Team (Konzept 8b: 3). */
  listeMax: number;
  /** Stärke des Abgabedrucks: 0 = aus, 1 = Konzept (Abschlag −10 % − 40 % × A, Boden 0,25 × MW). Nur `8c`. */
  abgabeDruck: number;
  /** Gelegenheitskauf (Konzept 8c): bei gelisteten Spielern unter 80 % des normalen Richtpreises sinkt die Nutzen-Schwelle um 15 %, ein Kauf je Team und Saison. Nur `8c`. */
  gelegenheit: boolean;
  /** Eifer im Wettstreit beim Nachbieten (Konzept 8c: 0,80; allein gilt `eifer`). Nur `8c`. */
  eiferWettstreit: number;
  /** Stärke des Nebels: Aufschlag über den Richtpreis wird mit dem Wissensgrad des Käufers (0,75 bis 1,0 je Team) malgenommen. 0 = aus. Nur `8c`. */
  wissen: number;
  /** Rang 3 bis 6 im Kader des Verkäufers sind „nur gegen Aufpreis“ zu haben (statt gar nicht), Rang 1 bis 2 und Mindestkader bleiben „nicht zu haben“. Nur `8c`. */
  topSechsHandel: boolean;
  /** Käufer bieten bis zum Kadermaximum 15 (Kader-Bedarf: Lücke in den Disziplinen), nicht nur bis zum Wunschkader. Nur `8c`. */
  bedarfBisMax: boolean;
  /** Wie weit ein Verkäufer mit gelistetem Spieler unter den Wunsch-Mindestkader (13) fallen darf: er füllt danach aus dem Pool oder in der nächsten Runde auf (Konzept 8c: Ersatz). 1 = wie Version 2. Nur `8c`. */
  listeUnterMin: number;
  /** Wie Abgabedruck und Vertragsfaktor zusammenwirken: `mult` = beide Abschläge multipliziert (Wortlaut des Konzepts, Restvertrag 20 Spieltage 0,55 mal Abschlag bis 0,50), `tief` = nur der tiefere der beiden zählt. Nur `8c`. */
  abgabeStapel: "mult" | "tief";
  /** W1b (19.12.): Normierung der Ablöse-Höhe (Konzept 8a). `alt` = Vertragsfaktor und Abgabedruck wie W1 (0 / 0,35 / 0,55 / 0,85 / 1,00 bei 0 / 10 / 20 / 40 / 60 Spieltagen Rest, Abgabedruck aus allen Gründen). `norm` = kein starrer Laufzeit-Abschlag: ab einer Saison Rest (20 Spieltage) gilt 1,0, darunter fällt der Faktor über `vertragHalb` (bei 10 Spieltagen) auf 0 (bei 0); der Abgabedruck gilt nur für Überzählige. Nur `8c`. */
  ablNorm: "alt" | "norm";
  /** Vertragsfaktor bei 10 Spieltagen Rest (ein halbes Jahr), nur `ablNorm=norm`. */
  vertragHalb: number;
  /** Faktor auf den ganzen Richtpreis (Kalibrierung: Ø Ablöse etwa 0,97 × MW), nur `ablNorm=norm`. */
  richtNorm: number;
  /** Abgabedruck im Preis nur für Überzählige (Standard unter `ablNorm=norm`); `false` = Abgabedruck aus allen Gründen wie W1. */
  druckNurUeberzaehlige: boolean;
  /** Faktor auf den Nutzen N der Käufer (Zahlungsbereitschaft), damit Preisniveau und Zahlungsbereitschaft gemeinsam geeicht werden: hebt man nur den Richtpreis, bricht der Handel ein (ZB liegt dann darunter). Nur `ablNorm=norm`. */
  nutzenNorm: number;
  /** Stärke des Bracket-Faktors in der Ablöse: 1 = unverändert (0,65 bis 1,65), 0,5 = halbe Abweichung von 1, 0 = ohne. Nur `ablNorm=norm`. Grund: Wer verkauft wird, steht meist unten in seiner Stufe (Ø Bracket der Verkäufe 0,72 statt 0,96 der Liga). */
  bracketStaerke: number;
  /** Grundabschlag für gelistete Spieler ohne Abgabedruck (Konzept 8b: bis −10 %, hier 0,95). Nur `ablNorm=norm`. */
  listeBasis: number;
  /** Stärke des Wechselwunsch-Abschlags (Konzept 8: 0,75). Nur `ablNorm=norm`; 1 = Wechselwunsch wirkt gar nicht. */
  wunschFaktor: number;
  /** Zahl der Gebotsrunden je Fenster (Konzept 8c: wer leer ausgeht, bietet nach; 5 = Empfehlung W1). Nur `8c`. */
  marktRunden: number;
  /** Anteil des erwarteten Erlöses der eigenen gelisteten Spieler, der schon im selben Fenster als Kaufbudget zählt (Tausch: erst abgeben, dann holen). 0 = aus. Nur `8c`. */
  tauschBudget: number;
  /** 19.12. (Chris): Stärke des Bracket-Faktors im Preis des Auslands (1 = W1-Formel mit vollem Bracket, 0 = ohne Bracket, Preis wie zwischen Teams). */
  auslandBracket: number;
  /** 19.12. (Chris): Handgeld beim Kauf eines Vereinslosen als Anteil am Jahresgehalt (0 = Klassen-Handgeld wie bisher, sonst z. B. 0,5 bis 1,0 für alle). */
  poolHandgeld: number;
  /** 19.12.: Sog der Auslands-Klubs auf den freien Pool (echter Code am Abbild: MW ab 40 535 → 76 im 1. Saisonwechsel, danach −10 bis −35 %). 0 = aus (Pool bleibt voll, wie bisher im Modell), 1 = wie am Abbild. */
  poolAbfluss: number;
  /** Stärke des Kader-Bedarfs im Nutzen N: Spieler, die in die besten 6 rücken oder eine Lücke füllen, zählen mehr (0 = Nutzen wie Version 2). Nur `8c`. */
  bedarfStaerke: number;
};

export type KiVerhalten = "alt" | "neu";
export type PreisModell = "alt" | "neu";

export const STANDARD: ModellParameter = {
  seed: 1,
  saisons: 3,
  faktoren: [1.0],
  vertragsende: "vk",
  kaufAufschlag: 1.0,
  verlaengerTop: 0.85,
  verlaengerRest: 0.25,
  mitteFenster: true,
  draftLaufzeit: 1,
  draftRuecklage: 0.18,
  kiVerkaufFreude: 0.3,
  ki: "alt",
  preis: "alt",
  handgeld: false,
  poolPreis: "mw",
  nachfrageNorm: 1,
  eifer: 0.35,
  hebelTopf: 1,
  hebelEinnahmen: 1,
  hebelGehalt: 1,
  entwicklung: "alt",
  spreizung: 1,
  absturz: 1,
  potenzialBindung: 0,
  schnittZiel: null,
  mwModus: "kurve",
  rueckfederung: 0,
  rueckModus: "sofort",
  topfAufschlagSchlecht: 0,
  nettoProRating: 12,
  laufzeitRabatt: 0,
  gehaltsKurve: 0,
  kaderLuft: 0,
  auslandChance: 0,
  auslandStark: 1.15,
  auslandSchwach: 0.8,
  kaeufer: "v2",
  listeMax: 3,
  abgabeDruck: 1,
  gelegenheit: true,
  eiferWettstreit: 0.8,
  wissen: 1,
  topSechsHandel: false,
  bedarfBisMax: true,
  bedarfStaerke: 1,
  tauschBudget: 0.6,
  marktRunden: 5,
  abgabeStapel: "mult",
  ablNorm: "alt",
  vertragHalb: 0.65,
  richtNorm: 1,
  wunschFaktor: 0.75,
  druckNurUeberzaehlige: true,
  nutzenNorm: 1,
  bracketStaerke: 1,
  listeBasis: 0.95,
  listeUnterMin: 2,
  auslandBracket: 1,
  poolHandgeld: 0,
  poolAbfluss: 0,
};

/** Spieltage je Saison und Fenster der Saisonmitte. */
export const SPIELTAGE = 20;
export const MITTE_NACH = 10;
const KADER_MIN = 10;
const KADER_MAX = 16;
const FAKTOR_MIN = 0.82;
const FAKTOR_BREITE = 0.42;
/** Ticket- und Marketing-Grundwerte (C je Team und Saison), auf die Messung 12.12. (8,5 und 6,5) geeicht. */
const TICKETS_GRUND: Record<SponsorLiga, number> = { 1: 10.5, 2: 6.5 };
const MARKETING_GRUND: Record<SponsorLiga, number> = { 1: 5.5, 2: 7.5 };
const ELASTIZITAET_TICKETS = 0.6;
const ELASTIZITAET_MARKETING = 0.8;
const UNTERHALT = 0.8;
const GEHALT_QUOTE_MIN = 0.15;
const GEHALT_QUOTE_MAX = 0.5;
/** Abschlag der verhandelten Gehaelter gegen die Forderung (Live-Abbild CF1: Gehalt 75,6 je Team bei Kader-MW 280 = 0,27, Forderung im Mittel 0,29 bis 0,30). */
const LOHN_FAKTOR = 0.92;

// ── Zufall ────────────────────────────────────────────────────────────────────────────────────────

export type Zufall = { next: () => number; normal: () => number; waehle: <T>(liste: readonly T[]) => T; mische: <T>(liste: T[]) => T[] };

export function erzeugeZufall(seed: number): Zufall {
  let a = (seed >>> 0) || 1;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const normal = () => {
    const u = Math.max(1e-9, next());
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * next());
  };
  return {
    next,
    normal,
    waehle: (liste) => liste[Math.min(liste.length - 1, Math.floor(next() * liste.length))]!,
    mische: (liste) => {
      for (let i = liste.length - 1; i > 0; i -= 1) {
        const j = Math.floor(next() * (i + 1));
        [liste[i], liste[j]] = [liste[j]!, liste[i]!];
      }
      return liste;
    },
  };
}

// ── Welt ──────────────────────────────────────────────────────────────────────────────────────────

export type Spieler = {
  id: string;
  name: string;
  klasse: string;
  rating: number;
  mw: number;
  /** Abstand des Marktwerts zur Kurve Marktwert-aus-Rating; bleibt ein Spielerleben lang gleich. */
  rest: number;
  /** Gehaltsforderung als Anteil des Marktwerts (aus den Spielerdaten). */
  lohnQuote: number;
  farben: { pow: number; spe: number; men: number; soc: number };
  team: number;
  lohn: number;
  /** Restlaufzeit in Saisons, inklusive der laufenden. */
  laufzeit: number;
  kaufPreis: number;
  mvs: number;
  mvsVorjahr: number;
  /** Team-Index, das den Spieler zuletzt abgegeben hat (kein sofortiger Rueckkauf). */
  abgegebenVon: number;
  /** Erster Vertrag aus dem Draft (Konzept 7: Vorrecht, sonst Verkaufswert statt ablösefrei). */
  ersterVertrag: boolean;
  /** Vertrag ohne Verlaengerung ausgelaufen: am Markt ablösefrei (nur im Modus `frei`). */
  abloesefrei: boolean;
  /** `poolAbfluss`: Spieler steht bei einem Auslands-Klub und ist fuer die 40 Teams nicht zu haben. */
  ausland?: boolean;
  /** Im letzten Vertragsjahr schon entschieden (verlaengert oder gelistet). */
  entschieden: boolean;
  /** Vom Team zum Verkauf gelistet (Konzept 8c: zu haben). */
  gelistet: boolean;
  /** Oeffentlicher Wechselwunsch (Konzept 8: Preis mal 0,75). */
  wechselwunsch: boolean;
  /** Nach der Verlaengerung am Saisonende: Gehalt nach der Entwicklung auf den neuen Marktwert setzen. */
  lohnNeu: boolean;
  /** Potenzial als Rating (verdeckt; aus der Spiel-Formel für Potenzial, Zug je Spieler fest aus der Spieler-Id). Nur für `entwicklung=frei`. */
  pot: number;
};

export type Team = {
  idx: number;
  id: string;
  name: string;
  liga: SponsorLiga;
  startkasse: number;
  kasse: number;
  schuld: number;
  finanzwert: number;
  beliebtheit: number;
  ehrgeiz: number;
  opt: number;
  vertrauen: number;
  stimmung: number;
  farbenProfil: { pow: number; spe: number; men: number; soc: number };
  letzterRang: number | null;
  /** Je Saison: Summen der Buchungen nach Art. */
  buchungen: Record<string, number>;
  kassenMin: number;
  notkredite: number;
  /** Betriebssaldo der letzten Saison (Einnahmen minus Gehalt, Zinsen, Unterhalt): Grundlage des Sparzwangs der KI (Konzept 10, Cash/Gehalt-Ziel). */
  saldoLetzt: number;
};

export type TransferZeile = {
  saison: number;
  fenster: "start" | "mitte" | "ende";
  team: string;
  art: "kauf" | "verkauf" | "notverkauf" | "vertragsende" | "vertragsende-frei" | "verlaengerung" | "verlaengerung-frueh" | "gelistet" | "ablösefrei-kauf" | "verkauf-ausland";
  spieler: string;
  stufe: number;
  rangInStufe: number | null;
  poolGroesse: number;
  mw: number;
  faktor: number;
  preis: number;
  /** Nur Verkaeufe: Einschaetzung des Angebots (gut ab Faktor 1,10, schlecht bis 0,85). */
  angebot: "gut" | "mittel" | "schlecht" | "";
  /** Nur Modell `preis=neu`: Gegenpartei, Richtpreis, Zahl der Bieter, Nachfrage, Handgeld, Restvertrag in Spieltagen. */
  gegenpartei?: string;
  richtpreis?: number;
  bieter?: number;
  nachfrage?: number;
  handgeld?: number;
  restSpieltage?: number;
  /** W1b: Verfügbarkeit (gelistet / aufpreis), Abgabedruck A und Bracket-Faktor des Verkäufers für die Zerlegung der Ablöse-Höhe. */
  verf?: string;
  druck?: number;
  bracket?: number;
  wunsch?: boolean;
};

export type TeamSaison = {
  saison: number;
  faktor: number;
  team: string;
  name: string;
  liga: number;
  rang: number;
  punkte: number;
  staerke: number;
  kasseStart: number;
  kasseEnde: number;
  kasseMin: number;
  schuld: number;
  /** Kader und Kader-MW am Saisonende VOR Vertragsende und Entwicklung; `kaderNDanach` nach den Vertragsenden. */
  kaderN: number;
  kaderNDanach: number;
  kaderMw: number;
  vermoegen: number;
  gehalt: number;
  sponsor: number;
  tickets: number;
  marketing: number;
  sonstiges: number;
  zinsen: number;
  kaeufe: number;
  verkaeufe: number;
  vertragsende: number;
  handgeld: number;
  /** Summe aller Buchungen der Saison (Pruefwert: Kasse Ende = Kasse Start + Buchungssaldo). */
  buchungssaldo: number;
  notkredite: number;
  stimmung: number;
  vertrauen: number;
};

export type Welt = {
  parameter: ModellParameter;
  zufall: Zufall;
  spieler: Spieler[];
  teams: Team[];
  saison: number;
  saisonZeilen: TeamSaison[];
  transfers: TransferZeile[];
  /** W1: Trichter des Marktes je Saison (Zahl gelisteter Spieler, Angebote, Käufer, Gebote, Abschlüsse ...), nur Messwert. */
  trichter?: Record<number, Record<string, number>>;
  /** W1: Gelegenheitskäufe, die ein Team in der Saison schon genutzt hat (Schlüssel `saison-teamIdx`). */
  gelegenheitGenutzt?: Set<string>;
  faktorVerlauf: number[];
  /** Pruefwerte je Saison: Summe Sponsor-Topf gegen F x Summe(Kosten minus Plan). */
  topfProbe: Array<{ saison: number; topf: number; soll: number }>;
  /** Entwicklung je Saison und Spieler im Kader (Netto-Summe der zwoelf Attribute, Rating davor und danach, Marktwert davor und danach). */
  entwicklung: EntwicklungZeile[];
  /** W0b: Marktwerte nach Rang (absteigend), Grundlage für `mwModus=rang`. */
  rangBasis: number[];
  /** W0b: Rückfederung `folgejahr`: Betrag, der in der nächsten Saison zusätzlich in den Topf geht. */
  rueckBonus: number;
  /** W0b: Gehalt durch Marktwert je Saison fuer die Spitze (oberste 5 % Marktwert unter den Vertragsspielern), das untere Viertel und alle (Pruefwert fuer die Gehaltskurve). */
  gehaltProbe: Array<{ saison: number; spitze: number; unten: number; alle: number }>;
};

export type EntwicklungZeile = {
  saison: number; spieler: string; name: string; team: string; klasse: string;
  ratingVor: number; ratingNach: number; netto: number; mwVor: number; mwNach: number; mvs: number; laufzeit: number;
  /** W0b: Marktwert-Stufe davor und danach, Potenzial als Rating (Luft = pot − ratingVor). */
  stufeVor: number; stufeNach: number; pot: number;
};

// ── Marktwert aus Rating ──────────────────────────────────────────────────────────────────────────

type MwKurve = { x: number[]; ln: number[] };

function baueMwKurve(spieler: Array<{ rating: number; mw: number }>): MwKurve {
  const eimer = new Map<number, number[]>();
  for (const s of spieler) {
    const k = Math.round(s.rating / 5) * 5;
    const l = eimer.get(k) ?? [];
    l.push(Math.log(Math.max(0.5, s.mw)));
    eimer.set(k, l);
  }
  const ks = [...eimer.keys()].filter((k) => (eimer.get(k)?.length ?? 0) >= 3).sort((a, b) => a - b);
  return { x: ks, ln: ks.map((k) => eimer.get(k)!.reduce((a, b) => a + b, 0) / eimer.get(k)!.length) };
}

function mwAusRating(kurve: MwKurve, rating: number): number {
  const { x, ln } = kurve;
  if (rating <= x[0]!) return Math.exp(ln[0]! + ((rating - x[0]!) * (ln[1]! - ln[0]!)) / (x[1]! - x[0]!));
  for (let i = 1; i < x.length; i += 1) {
    if (rating <= x[i]!) return Math.exp(ln[i - 1]! + ((rating - x[i - 1]!) * (ln[i]! - ln[i - 1]!)) / (x[i]! - x[i - 1]!));
  }
  const n = x.length - 1;
  return Math.exp(ln[n]! + ((rating - x[n]!) * (ln[n]! - ln[n - 1]!)) / (x[n]! - x[n - 1]!));
}

const kurvenCache = new WeakMap<Spieler[], MwKurve>();

/** Marktwert, den das Modell (Kurve mal Spieler-Rest) einem Spieler bei diesem Rating geben würde. Für den Vergleich mit der echten Rang-Rechnung (`benchmark-spieler.ts`). */
export function modellMwFuer(w: Welt, s: Spieler, rating: number): number {
  return runde2(Math.max(1, mwAusRating(kurvenCache.get(w.spieler)!, rating) * s.rest));
}

// ── Potenzial (W0b): dieselbe Formel wie im Spiel (`deriveHiddenPotentialScore`: Zug zwischen Ist-Sternen und 5 Sternen) ──────────────
// Ohne Spielstand gibt es das verdeckte Potenzial nicht; das Modell zieht es je Spieler fest aus der Spieler-Id (gleicher Spieler = gleicher Zug, in jedem Lauf).
// Der Talent-Trait-Bonus des Spiels fehlt. Der Abstand in Punkten der Spiel-Skala wird 1:1 als Rating-Abstand genommen (Steigung Rating je Punkt: 0,98, gemessen).
const POTENZIAL_ANKER: ReadonlyArray<readonly [number, number]> = [[22, 0.5], [30, 1.0], [47, 2.5], [58, 3.5], [70, 4.5], [78, 5.0]];
function sterneZuPunkten(sterne: number): number {
  if (sterne <= POTENZIAL_ANKER[0]![1]) return POTENZIAL_ANKER[0]![0];
  for (let i = 1; i < POTENZIAL_ANKER.length; i += 1) {
    const [hiP, hiS] = POTENZIAL_ANKER[i]!;
    if (sterne <= hiS) { const [loP, loS] = POTENZIAL_ANKER[i - 1]!; return loP + ((sterne - loS) / (hiS - loS)) * (hiP - loP); }
  }
  return POTENZIAL_ANKER[POTENZIAL_ANKER.length - 1]![0];
}
function zugAusId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i += 1) { h ^= id.charCodeAt(i); h = Math.imul(h, 16777619); }
  return erzeugeZufall(h >>> 0).next();
}
export function potenzialRating(id: string, rating: number, kern: { pow: number; spe: number; men: number; soc: number }): number {
  const ca = computeCurrentAbilityScore(kern) ?? 35;
  const caSterne = Math.min(5, Math.max(0.5, potentialScoreToStars(ca)));
  const ziel = caSterne + zugAusId(id) * (5 - caSterne);
  const punkte = Math.min(99, Math.max(ca, sterneZuPunkten(ziel)));
  return Math.min(99, rating + 0.98 * Math.max(0, punkte - ca));
}

// ── Hilfen ────────────────────────────────────────────────────────────────────────────────────────

const runde1 = (x: number) => Math.round(x * 10) / 10;
const runde2 = (x: number) => Math.round(x * 100) / 100;

function buche(t: Team, art: string, betrag: number) {
  t.kasse += betrag;
  t.buchungen[art] = (t.buchungen[art] ?? 0) + betrag;
  if (t.kasse < t.kassenMin) t.kassenMin = t.kasse;
}

function kader(w: Welt, t: Team): Spieler[] {
  return w.spieler.filter((s) => s.team === t.idx);
}

function jahresGehalt(w: Welt, t: Team): number {
  return kader(w, t).reduce((a, s) => a + s.lohn, 0);
}

/** Kaderstaerke: Mittel der besten 6 (Definition der Kaderstaerke im Spiel: beste 6). */
function staerkeVon(spieler: Spieler[]): number {
  const top = spieler.map((s) => s.rating).sort((a, b) => b - a).slice(0, 6);
  return top.length ? top.reduce((a, b) => a + b, 0) / top.length : 0;
}

function kaderMw(spieler: Spieler[]): number {
  return spieler.reduce((a, s) => a + s.mw, 0);
}

/** Rücklage: Puffer aus Kaderwert und Schuld (planner-cash-buffer-policy) oder Anteil der Gehälter nach Finanzwert, was hoeher ist. */
function ruecklage(w: Welt, t: Team): number {
  const k = kader(w, t);
  const mw = kaderMw(k);
  const gehalt = k.reduce((a, s) => a + s.lohn, 0);
  const puffer = Math.max(3, 0.1 * mw);
  const schuldAufschlag = Math.min(0.5 * mw, 0.15 * t.schuld);
  const q = 0.05 + 0.02 * (t.finanzwert - 1);
  return Math.max(puffer + schuldAufschlag, q * gehalt);
}

/** Anteil des Geldes ueber der Ruecklage, den der Vorstand freigibt (Stufen nach Vertrauen, docs/regeln/wirtschaft.md). */
function vorstandQuote(vertrauen: number): number {
  if (vertrauen >= 7.5) return 1;
  if (vertrauen >= 5) return 0.9;
  if (vertrauen >= 3) return 0.8;
  if (vertrauen >= 1.5) return 0.7;
  return 0.5;
}

function faktorFuerSaison(w: Welt, saison: number): number {
  const f = w.parameter.faktoren;
  if (!f) return runde2(FAKTOR_MIN + w.zufall.next() * FAKTOR_BREITE);
  return f[Math.min(saison - 1, f.length - 1)] ?? 1;
}

// ── Anlage ────────────────────────────────────────────────────────────────────────────────────────

export function ladeRohdaten(wurzel = process.cwd()) {
  const spieler = JSON.parse(fs.readFileSync(path.join(wurzel, "data/generated/oly-player-stats.json"), "utf8")) as Array<{
    id: string; name: string; className: string; rating: number; marketValue: number; salaryDemand: number; coreStats: { pow: number; spe: number; men: number; soc: number };
  }>;
  const identitaeten = JSON.parse(fs.readFileSync(path.join(wurzel, "data/source/team-identities.json"), "utf8")) as Array<{
    teamId: string; pow: number; spe: number; men: number; soc: number; ambition: number; finances: number; popularity: number; playerOpt: number;
  }>;
  const namen = JSON.parse(fs.readFileSync(path.join(wurzel, "data/source/teams.json"), "utf8")) as Array<{ teamId: string; name: string }>;
  return { spieler, identitaeten, namen };
}

export function erzeugeWelt(parameter: ModellParameter, roh = ladeRohdaten()): Welt {
  aktuellerHebelGehalt = parameter.hebelGehalt;
  aktuellerLaufzeitRabatt = parameter.laufzeitRabatt;
  aktuelleKurve = { staerke: 0, sortiert: [], norm: 1 };
  const zufall = erzeugeZufall(parameter.seed);
  const kurve = baueMwKurve(roh.spieler.map((s) => ({ rating: s.rating, mw: s.marketValue })));
  const spieler: Spieler[] = roh.spieler.map((s) => ({
    id: s.id,
    name: s.name,
    klasse: s.className,
    rating: s.rating,
    mw: s.marketValue,
    rest: s.marketValue / mwAusRating(kurve, s.rating),
    lohnQuote: Math.min(GEHALT_QUOTE_MAX, Math.max(GEHALT_QUOTE_MIN, s.salaryDemand / Math.max(1, s.marketValue))),
    farben: { pow: s.coreStats?.pow ?? 0, spe: s.coreStats?.spe ?? 0, men: s.coreStats?.men ?? 0, soc: s.coreStats?.soc ?? 0 },
    team: -1,
    lohn: 0,
    laufzeit: 0,
    kaufPreis: 0,
    mvs: 0,
    mvsVorjahr: 0,
    abgegebenVon: -1,
    ersterVertrag: false,
    abloesefrei: false,
    entschieden: false,
    gelistet: false,
    wechselwunsch: false,
    lohnNeu: false,
    pot: potenzialRating(s.id, s.rating, s.coreStats),
  }));
  kurvenCache.set(spieler, kurve);
  const idMitName = new Map(roh.identitaeten.map((i) => [i.teamId, i] as const));
  const nameVon = new Map(roh.namen.map((n) => [n.teamId, n.name] as const));
  const teams: Team[] = LIGA_40_TABELLE.map((z, idx) => {
    const id = idMitName.get(z.teamId);
    return {
      idx,
      id: z.teamId,
      name: nameVon.get(z.teamId) ?? z.teamId,
      liga: z.liga === "liga1" ? 1 : 2,
      startkasse: z.startkasse,
      kasse: z.startkasse,
      schuld: 0,
      finanzwert: id?.finances ?? 5,
      beliebtheit: id?.popularity ?? 5,
      ehrgeiz: id?.ambition ?? 5,
      opt: Math.min(KADER_MAX, Math.max(12, (id?.playerOpt ?? 12) + 2)),
      vertrauen: 5,
      stimmung: 0.5,
      farbenProfil: { pow: id?.pow ?? 0, spe: id?.spe ?? 0, men: id?.men ?? 0, soc: id?.soc ?? 0 },
      letzterRang: null,
      buchungen: {},
      kassenMin: z.startkasse,
      notkredite: 0,
      saldoLetzt: 0,
    };
  });
  const w: Welt = { parameter, zufall, spieler, teams, saison: 0, saisonZeilen: [], transfers: [], faktorVerlauf: [], topfProbe: [], entwicklung: [], rangBasis: spieler.map((x) => mwAusRating(kurve, x.rating)).sort((a, b) => b - a), rueckBonus: 0, gehaltProbe: [] };
  if (parameter.gehaltsKurve > 0) aktuelleKurve = { staerke: parameter.gehaltsKurve, sortiert: spieler.map((x) => x.mw).sort((a, b) => a - b), norm: 1 };
  fuehreDraftAus(w);
  if (parameter.gehaltsKurve > 0) {
    // Normierung auf die Summe der Vertraege: Faktoren mal Gehalt ohne Kurve = Gehalt mit Kurve (nach dem Draft, danach fest)
    const vertr = spieler.filter((x) => x.team >= 0);
    const ohne = vertr.reduce((a, x) => a + x.lohn / kurveFuer(x.mw), 0);
    const mit = vertr.reduce((a, x) => a + x.lohn, 0);
    aktuelleKurve.norm = ohne / Math.max(1e-9, mit);
    const skala = aktuelleKurve.norm;
    for (const x of vertr) x.lohn = runde2(x.lohn * skala);
  }
  return w;
}

function neuerVertrag(w: Welt, s: Spieler, t: Team, preis: number, laufzeit: number) {
  s.team = t.idx;
  s.lohn = runde2(s.lohnQuote * LOHN_FAKTOR * s.mw * w.parameter.hebelGehalt * laufzeitFaktor(laufzeit) * kurveFuer(s.mw));
  s.laufzeit = laufzeit;
  s.kaufPreis = preis;
  s.mvs = 0;
  s.ersterVertrag = false;
  s.abloesefrei = false;
  s.entschieden = false;
  s.gelistet = false;
  s.wechselwunsch = false;
  s.lohnNeu = false;
}

function zieheLaufzeit(w: Welt): number {
  const u = w.zufall.next();
  return u < 0.25 ? 1 : u < 0.5 ? 2 : u < 0.7 ? 3 : u < 0.85 ? 4 : 5;
}

/** Schneller Draft: Schlangenreihenfolge nach Startkasse, jedes Team greift nach Spielern, die zum Budget je Platz passen. */
function fuehreDraftAus(w: Welt) {
  const frei = () => w.spieler.filter((s) => s.team < 0);
  const reihenfolge = [...w.teams].sort((a, b) => b.startkasse - a.startkasse);
  for (let runde = 0; runde < KADER_MAX; runde += 1) {
    const richtung = runde % 2 === 0 ? reihenfolge : [...reihenfolge].reverse();
    for (const t of richtung) {
      const n = kader(w, t).length;
      if (n >= t.opt) continue;
      const budget = t.kasse - t.startkasse * w.parameter.draftRuecklage;
      const plaetze = t.opt - n;
      if (budget < 4 && n >= KADER_MIN) continue;
      const anteil = (1 / plaetze) * (runde < 2 ? 1.8 + 1.4 * w.zufall.next() : 0.7 + 0.8 * w.zufall.next());
      const deckel = Math.max(3, Math.min(budget - Math.max(0, KADER_MIN - n - 1) * 5, budget * anteil));
      let beste: Spieler | null = null;
      let bestWert = -1e9;
      for (const s of frei()) {
        if (s.mw > deckel) continue;
        const wert = s.rating + 2.5 * w.zufall.normal();
        if (wert > bestWert) { bestWert = wert; beste = s; }
      }
      if (!beste) continue;
      buche(t, "draft-kauf", -beste.mw);
      neuerVertrag(w, beste, t, beste.mw, w.parameter.draftLaufzeit);
      beste.ersterVertrag = true;
    }
  }
  for (const t of w.teams) t.kassenMin = t.kasse;
}

// ── Verkaufsfaktoren (Stufen und Leistungsrang, echte Rechenstelle) ───────────────────────────────

type Faktorzeile = { stufe: number; rang: number | null; pool: number; faktor: number };

/** Faktor je Spieler im Kader: Stufe nach Marktwert, Rang in der Stufe nach MVS ueber alle Spieler in Kadern. */
function berechneFaktoren(w: Welt, quelle: "laufend" | "vorjahr"): Map<Spieler, Faktorzeile> {
  const gruppen = new Map<number, Spieler[]>();
  for (const s of w.spieler) {
    if (s.team < 0) continue;
    const stufe = getTransfermarktBracket(s.mw);
    const l = gruppen.get(stufe) ?? [];
    l.push(s);
    gruppen.set(stufe, l);
  }
  const aus = new Map<Spieler, Faktorzeile>();
  for (const [stufe, liste] of gruppen) {
    const wert = (s: Spieler) => (quelle === "laufend" ? s.mvs : s.mvsVorjahr);
    liste.sort((a, b) => wert(b) - wert(a) || a.id.localeCompare(b.id));
    liste.forEach((s, i) => {
      const f = verkaufsfaktorFuerRang(stufe, i, liste.length);
      aus.set(s, { stufe, rang: i + 1, pool: liste.length, faktor: f.saleFactor });
    });
  }
  return aus;
}

function angebotsGruppe(faktor: number): "gut" | "mittel" | "schlecht" {
  return faktor >= 1.1 ? "gut" : faktor <= 0.85 ? "schlecht" : "mittel";
}

function verkaufe(w: Welt, t: Team, s: Spieler, fenster: TransferZeile["fenster"], art: TransferZeile["art"], f: Faktorzeile | undefined, md: number | null) {
  void md;
  const faktor = f?.faktor ?? 1;
  const erloes = runde2(s.mw * faktor);
  buche(t, art === "notverkauf" ? "notverkauf" : "verkauf", erloes);
  w.transfers.push({
    saison: w.saison, fenster, team: t.id, art, spieler: s.id, stufe: f?.stufe ?? getTransfermarktBracket(s.mw), rangInStufe: f?.rang ?? null,
    poolGroesse: f?.pool ?? 0, mw: s.mw, faktor: runde2(faktor), preis: erloes, angebot: angebotsGruppe(faktor),
  });
  s.abgegebenVon = t.idx;
  s.team = -1;
  s.lohn = 0;
  s.laufzeit = 0;
  s.gelistet = false;
  s.wechselwunsch = false;
  s.entschieden = false;
}

// ── KI-Fenster: Notverkauf, Verlaengern, Listen, Nachkaufen, Gebote ───────────────────────────────

const KADER_MIN_NEU = 13;
const KADER_MAX_NEU = 15;

function kaderGrenzen(w: Welt, t: Team): { min: number; max: number; opt: number } {
  if (w.parameter.ki === "neu") return { min: KADER_MIN_NEU, max: KADER_MAX_NEU, opt: Math.min(KADER_MAX_NEU, Math.max(KADER_MIN_NEU, t.opt)) };
  return { min: KADER_MIN, max: KADER_MAX, opt: t.opt };
}

/** Restvertrag in Spieltagen (Konzept 8): laufzeit zaehlt die Saisons inklusive der laufenden. */
function restSpieltage(s: Spieler, fenster: "start" | "mitte" | "ende"): number {
  const laufende = fenster === "start" ? SPIELTAGE : fenster === "mitte" ? SPIELTAGE - MITTE_NACH : 0;
  return Math.max(0, (s.laufzeit - 1) * SPIELTAGE + laufende);
}

/** Vertragsfaktor des Richtpreises: 0 / 10 / 20 / 40 / 60 Spieltage Rest gleich 0 / 0,35 / 0,55 / 0,85 / 1,00, dazwischen gleichmaessig. */
export function vertragsFaktor(rest: number, norm?: { halb: number }): number {
  // W1b: kein starrer Laufzeit-Abschlag, erst unter einer Saison Rest wirkt der Vertrag (0 bei 0, `halb` bei 10, 1,0 ab 20 Spieltagen)
  if (norm) return rest >= 20 ? 1 : rest <= 0 ? 0 : rest <= 10 ? (rest / 10) * norm.halb : norm.halb + ((rest - 10) / 10) * (1 - norm.halb);
  const p: Array<[number, number]> = [[0, 0], [10, 0.35], [20, 0.55], [40, 0.85], [60, 1]];
  if (rest >= 60) return 1;
  for (let i = 1; i < p.length; i += 1) {
    if (rest <= p[i]![0]) return p[i - 1]![1] + ((rest - p[i - 1]![0]) / (p[i]![0] - p[i - 1]![0])) * (p[i]![1] - p[i - 1]![1]);
  }
  return 1;
}

/** Handgeld nach Marktklasse (Konzept 6): Reserve bis Depth 0 %, Core 20 %, Star 40 %, Superstar 60 % des Jahresgehalts; Klasse hier aus den Marktwert-Stufen genaehert. */
export function handgeldFuer(s: Spieler, lohn: number): number {
  const stufe = getTransfermarktBracket(s.mw);
  const q = stufe >= 8 ? 0.6 : stufe >= 6 ? 0.4 : stufe >= 4 ? 0.2 : 0;
  return runde2(q * lohn);
}

/** Handgeld beim Kauf eines Vereinslosen: Klassen-Handgeld oder (19.12.) fester Anteil am Jahresgehalt. */
function handgeldPool(w: Welt, s: Spieler, lohn: number): number {
  return w.parameter.poolHandgeld > 0 ? runde2(w.parameter.poolHandgeld * lohn) : handgeldFuer(s, lohn);
}

let aktuellerHebelGehalt = 1;
let aktuellerLaufzeitRabatt = 0;
let aktuelleKurve: { staerke: number; sortiert: number[]; norm: number } = { staerke: 0, sortiert: [], norm: 1 };

/** Gehaltskurve L1: Faktor nach Marktwert-Perzentil (stetig zwischen den Mitten der Stufen des Vorschlags; Perzentil 0 = schwächster Spieler). */
const KURVE_PUNKTE: Array<[number, number]> = [[0, 0.92], [0.125, 0.92], [0.5, 1], [0.825, 1.08], [0.94, 1.18], [0.99, 1.3], [1, 1.3]];
export function kurvenFaktor(perzentil: number): number {
  const p = Math.max(0, Math.min(1, perzentil));
  for (let i = 1; i < KURVE_PUNKTE.length; i += 1) {
    if (p <= KURVE_PUNKTE[i]![0]) {
      const [x0, y0] = KURVE_PUNKTE[i - 1]!; const [x1, y1] = KURVE_PUNKTE[i]!;
      return y0 + ((p - x0) / (x1 - x0 || 1)) * (y1 - y0);
    }
  }
  return 1.3;
}
function kurveFuer(mw: number): number {
  if (aktuelleKurve.staerke <= 0 || aktuelleKurve.sortiert.length === 0) return 1;
  const l = aktuelleKurve.sortiert;
  let lo = 0; let hi = l.length;
  while (lo < hi) { const m = (lo + hi) >>> 1; if (l[m]! < mw) lo = m + 1; else hi = m; }
  const f = kurvenFaktor(lo / l.length);
  return 1 + aktuelleKurve.staerke * (f * aktuelleKurve.norm - 1);
}
/** Heutige mittlere Gehaltsfaktoren nach Laufzeit (`MITTLERE_LAENGEN_FAKTOREN` in `lib/contracts/vertragswert.ts`). */
const LAUFZEIT_FAKTOREN = [1, 1, 0.945, 0.873, 0.798, 0.721];
function laufzeitFaktor(laufzeit: number): number {
  return 1 - aktuellerLaufzeitRabatt * (1 - (LAUFZEIT_FAKTOREN[Math.max(0, Math.min(5, Math.round(laufzeit)))] ?? 1));
}
function neuerLohn(s: Spieler): number {
  return runde2(s.lohnQuote * LOHN_FAKTOR * s.mw * aktuellerHebelGehalt * laufzeitFaktor(s.laufzeit) * kurveFuer(s.mw));
}

/** Verlaengern oder listen, sobald das letzte Vertragsjahr beginnt (KI neu, Konzept 7.6 und 10). */
function fruehEntscheidung(w: Welt, t: Team) {
  const k = kader(w, t).sort((a, b) => b.rating - a.rating);
  const g = kaderGrenzen(w, t);
  k.forEach((s, i) => {
    if (s.laufzeit !== 1 || s.entschieden) return;
    s.entschieden = true;
    const kern = i < 8;
    const spar = sparzwang(w, t);
    const p = kern ? (spar && s.lohn > 1.3 * (k[7]?.lohn ?? 0) ? 0.6 : 0.95) : spar ? 0.02 : k.length <= g.opt - 1 ? 0.35 : 0.08;
    if (w.zufall.next() < p) {
      s.laufzeit = 1 + zieheLaufzeit(w);
      s.lohn = neuerLohn(s);
      s.ersterVertrag = false;
      w.transfers.push({
        saison: w.saison, fenster: "mitte", team: t.id, art: "verlaengerung-frueh", spieler: s.id, stufe: getTransfermarktBracket(s.mw), rangInStufe: null, poolGroesse: 0,
        mw: s.mw, faktor: 1, preis: 0, angebot: "",
      });
    } else {
      s.gelistet = true;
      s.wechselwunsch = w.zufall.next() < 0.5;
    }
  });
}

/** KI neu: Sparzwang, wenn die letzte Saison Verlust brachte oder noch Schulden stehen. */
function sparzwang(w: Welt, t: Team): boolean {
  return w.parameter.ki === "neu" && (t.saldoLetzt < -2 || t.schuld > 1);
}

function eroeffneFenster(w: Welt, fenster: "start" | "mitte") {
  if (fenster === "start") for (const s of w.spieler) if (s.team < 0) s.abgegebenVon = -1;
  if (w.parameter.ki === "neu") for (const t of w.teams) fruehEntscheidung(w, t);
}

function fensterKI(w: Welt, fenster: "start" | "mitte") {
  const neuKi = w.parameter.ki === "neu";
  eroeffneFenster(w, fenster);
  const faktoren = berechneFaktoren(w, fenster === "start" ? "vorjahr" : "laufend");
  const reihenfolge = w.zufall.mische([...w.teams]);
  // 1. Notverkauf bei Geldnot (Kasse unter 30 % der Ruecklage): teuerster Nicht-Top-6, nie unter das Minimum
  for (const t of reihenfolge) {
    let schutz = 0;
    const g = kaderGrenzen(w, t);
    while (t.kasse < ruecklage(w, t) * 0.3 && schutz < 4) {
      schutz += 1;
      const k = kader(w, t);
      if (k.length <= g.min) break;
      const top6 = new Set([...k].sort((a, b) => b.rating - a.rating).slice(0, 6));
      const kandidat = k.filter((s) => !top6.has(s)).sort((a, b) => b.lohn - a.lohn)[0];
      if (!kandidat) break;
      verkaufe(w, t, kandidat, fenster, "notverkauf", faktoren.get(kandidat), null);
    }
  }
  // 1a0. KI neu im Sparzwang: der teuerste Nicht-Top-6 geht auf die Liste (Kader darf dafuer bis 2 unter das Ziel sinken)
  if (neuKi) {
    for (const t of reihenfolge) {
      if (!sparzwang(w, t)) continue;
      const k = kader(w, t).sort((a, b) => b.rating - a.rating);
      const teuer = k.slice(6).sort((a, b) => b.lohn - a.lohn)[0];
      if (teuer && teuer.lohn > 0.8 * (k[7]?.lohn ?? 0)) teuer.gelistet = true;
    }
  }
  // 1a. KI neu: ueber 15 Spieler gehen die schwaechsten Nicht-Top-6 auf die Liste
  if (neuKi) {
    for (const t of reihenfolge) {
      const k = kader(w, t).sort((a, b) => b.rating - a.rating);
      for (const s of k.slice(KADER_MAX_NEU)) s.gelistet = true;
    }
  }
  if (w.parameter.preis === "alt") {
    // 1b. KI neu: gelistete Spieler (letztes Vertragsjahr, nicht verlaengert) gehen an den Markt, solange der Kader gross genug bleibt
    if (neuKi) {
      for (const t of reihenfolge) {
        const g = kaderGrenzen(w, t);
        for (const s of kader(w, t).filter((x) => x.gelistet).sort((a, b) => b.mw - a.mw)) {
          if (kader(w, t).length - 1 < g.min - (sparzwang(w, t) ? 1 : 0)) break;
          verkaufe(w, t, s, fenster, "verkauf", faktoren.get(s), null);
        }
      }
    }
    // 1c. Gutes Angebot nutzen: ein Nicht-Top-6-Spieler mit Faktor ab 1,10 geht mit der Wahrscheinlichkeit `kiVerkaufFreude`;
    //     bei knapper Kasse (unter 80 % der Ruecklage) geht stattdessen der teuerste Nicht-Top-6.
    for (const t of reihenfolge) {
      const k = kader(w, t);
      const g = kaderGrenzen(w, t);
      if (k.length <= g.min + 1) continue;
      const top6 = new Set([...k].sort((a, b) => b.rating - a.rating).slice(0, 6));
      const knapp = t.kasse < ruecklage(w, t) * 0.8;
      const kandidaten = k.filter((s) => !top6.has(s));
      if (knapp && w.zufall.next() < 0.5) {
        const teuer = [...kandidaten].sort((a, b) => b.lohn - a.lohn)[0];
        if (teuer) verkaufe(w, t, teuer, fenster, "verkauf", faktoren.get(teuer), null);
        continue;
      }
      if (w.zufall.next() >= w.parameter.kiVerkaufFreude) continue;
      const gut = kandidaten.filter((s) => (faktoren.get(s)?.faktor ?? 1) >= 1.1).sort((a, b) => faktoren.get(b)!.faktor - faktoren.get(a)!.faktor)[0];
      if (gut) verkaufe(w, t, gut, fenster, "verkauf", faktoren.get(gut), null);
    }
  } else {
    marktGebote(w, fenster, faktoren, reihenfolge);
    if (w.parameter.auslandChance > 0) auslandVerkauf(w, fenster, faktoren, reihenfolge);
  }
  nachkaufen(w, fenster, reihenfolge, w.parameter.preis === "neu");
}

/** W0b: Auslands-Klubs (Näherung der Schatten-Kontinente): Ein gelisteter Spieler, den kein Team der 40 genommen hat, geht mit Wahrscheinlichkeit `auslandChance` ins Ausland.
 *  Der Preis ist der Richtpreis mal Kontinentfaktor (stark 1,15 / schwach 0,80, je Fall gleich wahrscheinlich); der Spieler landet danach im Pool. Geldzufluss für den Verkäufer. */
function auslandVerkauf(w: Welt, fenster: "start" | "mitte", faktoren: Map<Spieler, Faktorzeile>, reihenfolge: Team[]) {
  const p = w.parameter;
  for (const t of reihenfolge) {
    const g = kaderGrenzen(w, t);
    for (const s of kader(w, t).filter((x) => x.gelistet).sort((a, b) => b.mw - a.mw)) {
      if (kader(w, t).length - 1 < g.min - 1) break;
      if (w.zufall.next() >= p.auslandChance) continue;
      const rest = restSpieltage(s, fenster);
      const f = faktoren.get(s);
      const kontinentFaktor = w.zufall.next() < 0.5 ? p.auslandStark : p.auslandSchwach;
      const preis = runde2(richtpreisOhneNachfrage(w, s, f, rest, "gelistet", 0, 0, true) * kontinentFaktor); // W1b: das Ausland zahlt nach der W1-Formel weiter (Geldfluss in allen Szenarien gleich, die Normierung gilt zwischen den Teams)
      buche(t, "verkauf", preis);
      w.transfers.push({
        saison: w.saison, fenster, team: t.id, art: "verkauf-ausland", spieler: s.id, stufe: f?.stufe ?? getTransfermarktBracket(s.mw), rangInStufe: f?.rang ?? null,
        poolGroesse: f?.pool ?? 0, mw: s.mw, faktor: runde2(preis / s.mw), preis, angebot: angebotsGruppe(preis / s.mw), gegenpartei: kontinentFaktor > 1 ? "Ausland stark" : "Ausland schwach", restSpieltage: rest,
      });
      s.abgegebenVon = t.idx; s.team = -1; s.lohn = 0; s.laufzeit = 0; s.gelistet = false; s.wechselwunsch = false; s.entschieden = false;
    }
  }
}

/** Nachkaufen aus dem Markt (Pool zu Marktwert, Ablösefreie fuer Handgeld). Bei `nurPflicht` nur bis zum Mindestkader. */
function nachkaufen(w: Welt, fenster: "start" | "mitte", reihenfolge: Team[], nurPflicht: boolean) {
  const mitteGrenze = fenster === "mitte" ? 0.35 : 1;
  for (let runde = 0; runde < KADER_MAX; runde += 1) {
    let gekauft = false;
    for (const t of reihenfolge) {
      if (!nurPflicht && fenster === "mitte" && w.zufall.next() > mitteGrenze * 1.0 + (runde === 0 ? 0 : 0.65)) continue;
      const k = kader(w, t);
      const n = k.length;
      const g = kaderGrenzen(w, t);
      const pflicht = n < g.min;
      if (nurPflicht && !pflicht) continue;
      if (n >= g.opt || n >= g.max) continue;
      const frei = (t.kasse - ruecklage(w, t)) * vorstandQuote(t.vertrauen);
      const platzNoetig = Math.max(1, g.opt - n);
      const sparsam = pflicht && w.parameter.ki === "neu";
      // KI neu: auch beim Auffuellen auf das Mindestkader nur so viel ausgeben, dass die halbe Ruecklage bleibt, und auf Preis je Rating achten
      const deckel = sparsam
        ? Math.max(2, (t.kasse - 0.5 * ruecklage(w, t)) / Math.max(1, g.min - n))
        : pflicht ? Math.max(4, t.kasse * 0.5) : (frei / platzNoetig) * (0.7 + 0.8 * w.zufall.next()) * (0.9 + 0.03 * t.ehrgeiz);
      if (!pflicht && frei < 6) continue;
      let beste: Spieler | null = null;
      let bestWert = -1e9;
      for (const s of w.spieler) {
        if (s.team >= 0 || s.ausland || s.abgegebenVon === t.idx) continue;
        const preis = marktPreis(w, s);
        const hg = w.parameter.handgeld ? handgeldPool(w, s, neuerLohn(s)) : 0;
        if (preis + hg > deckel || preis + hg > t.kasse) continue;
        const wert = s.rating + 3 * w.zufall.normal() - (sparsam ? 0.6 * (preis + hg) + (sparzwang(w, t) ? 1.0 * neuerLohn(s) : 0) : pflicht ? 0.15 * (preis + hg) : 0.05 * s.lohnQuote * 100);
        if (wert > bestWert) { bestWert = wert; beste = s; }
      }
      if (!beste) continue;
      verpflichteVomMarkt(w, t, beste, fenster);
      gekauft = true;
    }
    if (!gekauft) break;
  }
}

/** Preis eines Spielers ohne Verein: Ablösefreie kosten nur Handgeld, der uebrige Pool Marktwert mal Aufschlag. */
function marktPreis(w: Welt, s: Spieler): number {
  return s.abloesefrei || w.parameter.poolPreis === "frei" ? 0 : s.mw * w.parameter.kaufAufschlag;
}

function verpflichteVomMarkt(w: Welt, t: Team, s: Spieler, fenster: TransferZeile["fenster"]) {
  const preis = runde2(marktPreis(w, s));
  const frei = preis === 0;
  const laufzeit = zieheLaufzeit(w);
  neuerVertrag(w, s, t, preis, laufzeit);
  const hg = w.parameter.handgeld ? handgeldPool(w, s, s.lohn) : 0;
  if (preis > 0) buche(t, "kauf", -preis);
  if (hg > 0) buche(t, "handgeld", -hg);
  w.transfers.push({
    saison: w.saison, fenster, team: t.id, art: frei ? "ablösefrei-kauf" : "kauf", spieler: s.id, stufe: getTransfermarktBracket(s.mw), rangInStufe: null, poolGroesse: 0,
    mw: s.mw, faktor: runde2(preis / Math.max(0.01, s.mw)), preis, angebot: "", handgeld: hg, gegenpartei: frei ? "ablösefrei" : "Pool",
  });
}

// ── Angebotspreis neu (Konzept 8, 8a, 8c): Richtpreis, Nachfrage, Gebot des Kaeufers ──────────────

type Angebot = {
  s: Spieler;
  /** Verkaeufer-Team oder -1 (Pool, ablösefrei). */
  von: number;
  /** Richtpreis ohne Nachfrage. */
  richt0: number;
  verfuegbar: "gelistet" | "aufpreis" | "frei" | "pool";
  faktor: Faktorzeile | undefined;
  rest: number;
  /** W1: Abgabedruck A (0 bis 1) und Richtpreis ohne Abgabedruck (Vergleichswert fuer den Gelegenheitskauf). */
  druck?: number;
  richtNormal?: number;
};

type Gebot = { kaeufer: Team; a: Angebot; zb: number; nutzen: number; gelegenheit?: boolean };

const FIT_ZEILE = (t: Team, s: Spieler) => {
  const a = [t.farbenProfil.pow, t.farbenProfil.spe, t.farbenProfil.men, t.farbenProfil.soc];
  const b = [s.farben.pow, s.farben.spe, s.farben.men, s.farben.soc];
  const dot = a.reduce((x, v, i) => x + v * b[i]!, 0);
  const na = Math.sqrt(a.reduce((x, v) => x + v * v, 0)) || 1;
  const nb = Math.sqrt(b.reduce((x, v) => x + v * v, 0)) || 1;
  return dot / (na * nb);
};

/** Deckel auf das Vielfache des Marktwerts je Stufe (Konzept 8c: Spitze 2,5, Mitte 1,8, unten 1,5). */
function stufenDeckel(stufe: number): number {
  return stufe >= 7 ? 2.5 : stufe >= 3 ? 1.8 : 1.5;
}

function richtpreisOhneNachfrage(w: Welt, s: Spieler, f: Faktorzeile | undefined, rest: number, verf: Angebot["verfuegbar"], bedeutung: number, druck = 0, ausland = false): number {
  const nm = !ausland && w.parameter.kaeufer === "8c" && w.parameter.ablNorm === "norm";
  const nm0 = nm;
  const bracket = nm ? 1 + w.parameter.bracketStaerke * ((f?.faktor ?? 1) - 1) : ausland ? 1 + w.parameter.auslandBracket * ((f?.faktor ?? 1) - 1) : (f?.faktor ?? 1);
  const vertrag = vertragsFaktor(rest, nm ? { halb: w.parameter.vertragHalb } : undefined);
  const wunsch = s.wechselwunsch ? (nm ? w.parameter.wunschFaktor : 0.75) : 1;
  // Abgabedruck (Konzept 8c, 1a): Abschlag −10 % − 40 % × A, nur fuer gelistete Spieler; der Boden faellt auf 0,25 × MW
  const abschlag = druck > 0 && verf === "gelistet" ? 0.9 - 0.4 * druck * w.parameter.abgabeDruck : (nm0 ? w.parameter.listeBasis : 0.95);
  const verfuegbar = verf === "gelistet" ? abschlag : verf === "aufpreis" ? 1.2 + 0.2 * bedeutung : 1;
  const tief = w.parameter.kaeufer === "8c" && w.parameter.abgabeStapel === "tief" && verf === "gelistet" && druck > 0;
  let p = s.mw * bracket * wunsch * (tief ? Math.min(vertrag, verfuegbar) : vertrag * verfuegbar) * (nm ? w.parameter.richtNorm : 1);
  const lang = rest >= 2 * SPIELTAGE;
  const untergrenze = druck > 0 && verf === "gelistet" && w.parameter.abgabeDruck > 0 ? 0.25 * s.mw : lang ? 0.5 * s.mw : 0.1 * s.mw;
  p = Math.max(p, untergrenze);
  // Untergrenze 35 % der Restgehaelter, gedeckelt bei 2,0 mal Marktwert (Konzept 8)
  p = Math.max(p, Math.min(2 * s.mw, 0.35 * s.lohn * (rest / SPIELTAGE)));
  return Math.min(2 * s.mw, p);
}

/** Nutzen des Spielers fuer einen Kaeufer in Credits (vereinfachte `buyUtility`): Luecke zum 8. Spieler, Fit, Ehrgeiz. */
function nutzenFuer(w: Welt, t: Team, s: Spieler, r8: number, r6 = r8, n = 0, min = 0): number {
  const luecke = Math.max(-0.5, Math.min(1.4, (s.rating - r8) / 10));
  let bedarf = luecke <= 0 ? 0.75 : 0.85 + 0.4 * luecke;
  if (w.parameter.kaeufer === "8c" && w.parameter.bedarfStaerke > 0) {
    // Kader-Bedarf (Naeherung von buyUtility minus stopUtility): wer in die besten 6 rueckt, zaehlt voll (bis +60 %), wer nur Tiefe bringt, bleibt bei 0,8 bis 1,0;
    // ein Team unter dem Mindestkader braucht jeden brauchbaren Spieler
    const spitze = Math.max(0, Math.min(1.5, (s.rating - r6) / 10));
    const tiefe = luecke > 0 ? 0.9 + 0.3 * luecke : 0.8 + 0.5 * Math.max(luecke, -0.4);
    const neu = s.rating > r6 ? 1.0 + 0.4 * spitze : tiefe;
    bedarf += w.parameter.bedarfStaerke * (neu - bedarf) + (n < min ? 0.1 : 0);
  }
  const fit = 0.94 + 0.12 * Math.max(0, FIT_ZEILE(t, s));
  const ehr = 0.92 + 0.02 * t.ehrgeiz;
  return s.mw * bedarf * fit * ehr * (w.parameter.kaeufer === "8c" && w.parameter.ablNorm === "norm" ? w.parameter.nutzenNorm : 1);
}

function zaehleTrichter(w: Welt, schluessel: string, menge = 1) {
  w.trichter ??= {};
  const z = (w.trichter[w.saison] ??= {});
  z[schluessel] = (z[schluessel] ?? 0) + menge;
}

/** Abgabedruck A (0 bis 1) je Spieler eines Teams (Konzept 8c, 1a): gerechnet aus dem Verkaeufer, nie gewuerfelt. Der hoechste Grund zaehlt. Top-6 nie ueber 0,3. */
function abgabeDruckVon(w: Welt, t: Team, k: Spieler[], g: { min: number; max: number; opt: number }, fenster: "start" | "mitte"): number[] {
  const knapp = t.kasse < ruecklage(w, t) * 0.8 || t.schuld > 1 || t.saldoLetzt < -2;
  const nichtTop = k.slice(6).sort((a, b) => b.lohn - a.lohn);
  const gehaltRang = new Map(nichtTop.map((x, i) => [x, i] as const));
  return k.map((s, i) => {
    let a = 0;
    if (s.entschieden && s.gelistet) a = Math.max(a, 0.6); // letztes Vertragsjahr, nicht verlaengert
    if (s.wechselwunsch) a = Math.max(a, 0.5);
    if (i >= 6) {
      if (k.length > g.max && i >= g.max) a = Math.max(a, 1);
      else if (k.length >= g.max && i === k.length - 1) a = Math.max(a, 0.55);
      if (i >= 11) a = Math.max(a, 0.7);
      else if (i >= 9) a = Math.max(a, 0.45);
      else if (i >= 8) a = Math.max(a, 0.2);
      if (knapp) {
        const r = gehaltRang.get(s) ?? 9;
        a = Math.max(a, r === 0 ? 0.8 : r === 1 ? 0.55 : r === 2 ? 0.35 : 0);
      }
      if (restSpieltage(s, fenster) <= SPIELTAGE) a = Math.max(a, 0.35);
    } else a = Math.min(a, 0.3);
    return a;
  });
}

/** W1b (`ablNorm=norm`): Abgabedruck für den Preis nur für Überzählige (Konzept 8c, 1a, Chris 19.12.): ab dem Wunschkader (`opt`) steigend, über dem Maximum voll. Alle anderen Gründe (letztes Vertragsjahr, Wechselwunsch, knappe Kasse) lassen den Spieler auf die Liste, drücken aber den Preis nicht. */
function abgabeDruckUeberzaehlig(k: Spieler[], g: { min: number; max: number; opt: number }): number[] {
  return k.map((_, i) => (i >= 6 && i >= g.opt && k.length > g.opt ? (i >= g.max ? 1 : Math.min(1, 0.4 + 0.3 * (i - g.opt + 1))) : 0));
}

function nachfrageFaktor(w: Welt, bieter: number): number {
  const roh = bieter <= 0 ? 0.9 : Math.min(1.4, 0.9 + 0.1 * bieter);
  return roh * w.parameter.nachfrageNorm;
}

function marktGebote(w: Welt, fenster: "start" | "mitte", faktoren: Map<Spieler, Faktorzeile>, reihenfolge: Team[]) {
  const p = w.parameter;
  const kaderVon = new Map(w.teams.map((t) => [t.idx, kader(w, t).sort((a, b) => b.rating - a.rating)] as const));
  // --- Angebotsseite
  const angebote: Angebot[] = [];
  const neuKi = p.ki === "neu";
  const k8 = p.kaeufer === "8c";
  for (const t of w.teams) {
    const k = kaderVon.get(t.idx)!;
    const g = kaderGrenzen(w, t);
    const notlage = t.kasse < ruecklage(w, t) * 0.8;
    if (k8) {
      // Transferliste (Konzept 8b): hoechstens `listeMax` Spieler, nach Abgabedruck; Vertrags-Gelistete zaehlen mit; KI listet ab A ueber 0,5
      const druck = abgabeDruckVon(w, t, k, g, fenster);
      const druckPreis = p.ablNorm === "norm" && p.druckNurUeberzaehlige ? abgabeDruckUeberzaehlig(k, g) : druck;
      const kandidatenListe = k.map((s, i) => ({ s, i, a: druck[i]! })).filter((x) => x.s.gelistet || x.a > 0.5).sort((x, y) => y.a - x.a || y.s.lohn - x.s.lohn);
      const gelistet = new Set(kandidatenListe.slice(0, p.listeMax).map((x) => x.s));
      zaehleTrichter(w, "gelistet", gelistet.size);
      k.forEach((s, i) => {
        const rest = restSpieltage(s, fenster);
        const f = faktoren.get(s);
        if (gelistet.has(s)) {
          s.gelistet = true;
          const a = druckPreis[i]!;
          const normal = richtpreisOhneNachfrage(w, s, f, rest, "gelistet", 0, 0);
          angebote.push({ s, von: t.idx, richt0: richtpreisOhneNachfrage(w, s, f, rest, "gelistet", 0, a), verfuegbar: "gelistet", faktor: f, rest, druck: a, richtNormal: normal });
          return;
        }
        if (s.gelistet) s.gelistet = false;
        // nicht zu haben: Mindestkader, Rang 1 bis 2 (unverzichtbar); Rang 3 bis 6 nur mit `topSechsHandel`
        if (k.length <= g.min) return;
        if (i < 2) return;
        if (i < 6 && !p.topSechsHandel) return;
        const bedeutung = i < 6 ? 1 : Math.max(0, Math.min(1, 1 - (i + 1 - 6) / 8));
        angebote.push({ s, von: t.idx, richt0: richtpreisOhneNachfrage(w, s, f, rest, "aufpreis", bedeutung), verfuegbar: "aufpreis", faktor: f, rest });
        zaehleTrichter(w, "aufpreis");
      });
      continue;
    }
    k.forEach((s, i) => {
      const rest = restSpieltage(s, fenster);
      let verf: Angebot["verfuegbar"] | null = null;
      if (s.gelistet) verf = "gelistet";
      else if (!neuKi && notlage && i >= 6 && w.zufall.next() < 0.5 && s.lohn >= (k[6]?.lohn ?? 0)) verf = "gelistet";
      else if (i >= 6 && k.length > g.min) verf = "aufpreis";
      if (!verf) return;
      const bedeutung = Math.max(0, Math.min(1, 1 - (i + 1 - 6) / 8));
      const f = faktoren.get(s);
      angebote.push({ s, von: t.idx, richt0: richtpreisOhneNachfrage(w, s, f, rest, verf, bedeutung), verfuegbar: verf, faktor: f, rest });
    });
  }
  for (const s of w.spieler) {
    if (s.team >= 0 || s.ausland) continue;
    const preis0 = marktPreis(w, s);
    angebote.push({ s, von: -1, richt0: preis0, verfuegbar: preis0 === 0 ? "frei" : "pool", faktor: undefined, rest: 0 });
  }
  // Mehrere Runden (8c): wer in Runde 1 leer ausgeht, bietet auf die uebrigen Angebote nach (der Wettstreit entsteht aus den Zielen der Kaeufer)
  const runden = k8 ? Math.max(1, p.marktRunden) : 1;
  for (let runde = 0; runde < runden; runde += 1) {
    const offen = angebote.filter((x) => (x.von < 0 ? x.s.team < 0 : x.s.team === x.von));
    const kaderRunde = runde === 0 ? kaderVon : new Map(w.teams.map((t) => [t.idx, kader(w, t).sort((x, y) => y.rating - x.rating)] as const));
    // --- Kaeuferseite: bis zu zwei Gebote je Team
    const gebote: Gebot[] = [];
    const budgets = new Map<number, number>();
    for (const t of reihenfolge) {
      const k = kaderRunde.get(t.idx)!;
      const g = kaderGrenzen(w, t);
      const n = k.length;
      const plaetze = (p.kaderLuft > 0 || (k8 && p.bedarfBisMax) ? g.max : g.opt) - n;
      if (plaetze <= 0) continue;
      if (runde === 0) zaehleTrichter(w, "kaeuferMitPlatz");
      const pflicht = n < g.min;
      const erloesErwartet = k8 && p.tauschBudget > 0 ? p.tauschBudget * offen.filter((a) => a.von === t.idx && a.verfuegbar === "gelistet").reduce((x, a) => x + a.richt0, 0) : 0;
      const budgetFrei = pflicht ? Math.max(4, t.kasse * 0.5) : (t.kasse - ruecklage(w, t)) * vorstandQuote(t.vertrauen) + erloesErwartet;
      if (!pflicht && budgetFrei < (k8 ? 3 : 6)) { zaehleTrichter(w, "keinBudget"); continue; }
      budgets.set(t.idx, budgetFrei);
      const r8 = k[7]?.rating ?? (k[k.length - 1]?.rating ?? 30) - 5;
      const r6 = k[5]?.rating ?? r8;
      const gelKey = `${w.saison}-${t.idx}`;
      w.gelegenheitGenutzt ??= new Set();
      const gelegenheitFrei = k8 && p.gelegenheit && !w.gelegenheitGenutzt.has(gelKey);
      const kand: Array<{ a: Angebot; nutzen: number; kosten: number; gelegenheit: boolean }> = [];
      for (const a of offen) {
        if (a.von === t.idx || a.s.abgegebenVon === t.idx) continue;
        const hg = p.handgeld ? (a.von < 0 ? handgeldPool(w, a.s, neuerLohn(a.s)) : handgeldFuer(a.s, neuerLohn(a.s))) : 0;
        const kosten = a.richt0 + hg;
        if (kosten > budgetFrei || kosten > t.kasse) continue;
        const nutzen = k8 ? nutzenFuer(w, t, a.s, r8, r6, n, g.min) : nutzenFuer(w, t, a.s, r8);
        // Gelegenheitskauf: gelistet und unter 80 % des normalen Richtpreises, Schwelle −15 %
        const gelegen = gelegenheitFrei && a.verfuegbar === "gelistet" && a.richtNormal != null && a.richt0 < 0.8 * a.richtNormal;
        if (nutzen * (gelegen ? 1.15 : 1) + (pflicht ? 0.15 * a.s.mw : 0) < kosten) { if (a.von >= 0) zaehleTrichter(w, "zuTeuerFuerKaeufer"); continue; }
        kand.push({ a, nutzen, kosten, gelegenheit: gelegen && nutzen < kosten });
      }
      if (!kand.length) continue;
      kand.sort((x, y) => y.nutzen - y.kosten - (x.nutzen - x.kosten));
      const zahl = Math.min(2, plaetze);
      let vergeben = 0;
      let reserviert = 0;
      for (const c of kand.slice(0, 6)) {
        if (vergeben >= zahl) break;
        if (c.kosten > budgetFrei - reserviert) continue;
        // Ersatz-Deckel: bester billiger Ersatz mit mindestens 80 % des Nutzens
        let ersatz: { preis: number; nutzen: number } | null = null;
        for (const o of kand) {
          if (o.a.s === c.a.s || o.nutzen < 0.8 * c.nutzen) continue;
          if (!ersatz || o.kosten < ersatz.preis) ersatz = { preis: o.kosten, nutzen: o.nutzen };
        }
        let zb = c.nutzen;
        if (ersatz) zb = Math.min(zb, ersatz.preis + 0.5 * Math.max(0, c.nutzen - ersatz.nutzen));
        const hgC = p.handgeld ? (c.a.von < 0 ? handgeldPool(w, c.a.s, neuerLohn(c.a.s)) : handgeldFuer(c.a.s, neuerLohn(c.a.s))) : 0;
        zb = Math.min(zb, stufenDeckel(getTransfermarktBracket(c.a.s.mw)) * c.a.s.mw, budgetFrei - reserviert - hgC);
        // Gelegenheitskauf: ZB steigt auf den Preis, damit das Geschaeft zustande kommt (der Nutzen liegt darunter, der Schnapper lohnt trotzdem)
        if (c.gelegenheit) zb = Math.max(zb, c.a.richt0);
        if (zb < c.a.richt0 && !(pflicht && c.a.von < 0)) continue;
        if (c.a.von >= 0) zaehleTrichter(w, "gebote");
        gebote.push({ kaeufer: t, a: c.a, zb: Math.max(zb, c.a.richt0), nutzen: c.nutzen, gelegenheit: c.gelegenheit });
        reserviert += c.kosten;
        vergeben += 1;
      }
    }
    // --- Abschluss: je Spieler hoechstes Gebot, der Spieler und das Budget des Kaeufers haben das letzte Wort
    const nachSpieler = new Map<Spieler, Gebot[]>();
    for (const b of gebote) {
      const l = nachSpieler.get(b.a.s) ?? [];
      l.push(b);
      nachSpieler.set(b.a.s, l);
    }
    const reihe = w.zufall.mische([...nachSpieler.entries()]);
    const plaetzeRest = new Map(w.teams.map((t) => [t.idx, (p.kaderLuft > 0 || (k8 && p.bedarfBisMax) ? kaderGrenzen(w, t).max : kaderGrenzen(w, t).opt) - kader(w, t).length] as const));
    for (const [s, liste] of reihe) {
      const a = liste[0]!.a;
      if (a.von >= 0 && s.team !== a.von) continue; // schon weg
      if (a.von < 0 && s.team >= 0) continue;
      const bieter = liste.length;
      if (a.von >= 0) zaehleTrichter(w, "spielerMitGebot");
      liste.sort((x, y) => y.zb - x.zb || x.kaeufer.idx - y.kaeufer.idx);
      const nachfrage = a.von >= 0 ? nachfrageFaktor(w, bieter) : 1;
      const richtMax = a.von >= 0 ? Math.max(Math.min(2 * s.mw, a.richt0 * nachfrage), a.rest >= 2 * SPIELTAGE ? 0.5 * s.mw : 0.1 * s.mw) : a.richt0;
      for (let i = 0; i < liste.length; i += 1) {
        const gb = liste[i]!;
        const t = gb.kaeufer;
        if ((plaetzeRest.get(t.idx) ?? 0) <= 0) { if (a.von >= 0) zaehleTrichter(w, "ausNoPlatz"); continue; }
        // Nachfrage hebt die Forderung des Verkaeufers, aber nie ueber die Zahlungsbereitschaft des Kaeufers; darunter (Richtpreis ohne Nachfrage) gibt es kein Geschaeft
        const richt = Math.min(richtMax, gb.zb);
        if (gb.zb < a.richt0) break;
        let preis: number;
        if (a.von < 0) preis = a.richt0;
        else {
          const zweit = liste[i + 1]?.zb;
          // Nebel (8c): der Aufschlag ueber den Richtpreis zaehlt mit dem Wissensgrad des Kaeufers (0,75 bis 1,0 je Team)
          const wissen = k8 && p.wissen > 0 ? 1 - p.wissen * (1 - (0.75 + (0.25 * ((t.idx * 7) % 10)) / 9)) : 1;
          const allein = richt + p.eifer * wissen * (gb.zb - richt);
          if (zweit != null && k8) {
            // Wettstreit: das hoechste Nachgebot des Zweiten liegt bei Richtpreis + Eifer(0,8) x (ZB − Richtpreis); der Sieger zahlt 5 % MW darueber
            const nachgebot = richt + p.eiferWettstreit * Math.max(0, Math.min(zweit, gb.zb) - richt);
            preis = Math.min(gb.zb, Math.max(allein, nachgebot + 0.05 * s.mw));
          } else preis = zweit != null ? Math.min(gb.zb, Math.max(allein, zweit + 0.05 * s.mw)) : allein;
          preis = Math.min(preis, stufenDeckel(getTransfermarktBracket(s.mw)) * s.mw);
        }
        preis = runde2(preis);
        const hg = p.handgeld ? (a.von >= 0 ? handgeldFuer(s, s.lohn) : handgeldPool(w, s, neuerLohn(s))) : 0;
        if (preis + hg > Math.min(t.kasse, budgets.get(t.idx) ?? 0)) { if (a.von >= 0) zaehleTrichter(w, "ausBudget"); continue; }
        if (a.von >= 0) {
          const v0 = w.teams[a.von]!;
          // gelistete Spieler duerfen auch bei Mindestkader gehen (der Verkaeufer fuellt danach auf), nicht gelistete nur darueber
          if (kader(w, v0).length - 1 < kaderGrenzen(w, v0).min - (a.verfuegbar === "gelistet" ? (k8 ? p.listeUnterMin : 1) : sparzwang(w, v0) ? 1 : 0)) { zaehleTrichter(w, "ausVerkaeuferMin"); continue; }
        }
        budgets.set(t.idx, (budgets.get(t.idx) ?? 0) - preis - hg);
        // Buchung
        if (a.von >= 0) {
          const v = w.teams[a.von]!;
          buche(v, "verkauf", preis);
          buche(t, "kauf", -preis);
          if (hg > 0) buche(t, "handgeld", -hg);
          const f = a.faktor;
          w.transfers.push({
            saison: w.saison, fenster, team: v.id, art: "verkauf", spieler: s.id, stufe: f?.stufe ?? getTransfermarktBracket(s.mw), rangInStufe: f?.rang ?? null, poolGroesse: f?.pool ?? 0,
            mw: s.mw, faktor: runde2(preis / s.mw), preis, angebot: angebotsGruppe(preis / s.mw), gegenpartei: t.id, richtpreis: runde2(richt), bieter, nachfrage: runde2(nachfrage), restSpieltage: a.rest,
            verf: a.verfuegbar, druck: a.druck ?? 0, bracket: a.faktor?.faktor ?? 1, wunsch: s.wechselwunsch,
          });
          w.transfers.push({
            saison: w.saison, fenster, team: t.id, art: "kauf", spieler: s.id, stufe: f?.stufe ?? getTransfermarktBracket(s.mw), rangInStufe: null, poolGroesse: 0,
            mw: s.mw, faktor: runde2(preis / s.mw), preis, angebot: "", gegenpartei: v.id, richtpreis: runde2(richt), bieter, nachfrage: runde2(nachfrage), handgeld: hg, restSpieltage: a.rest,
          });
          s.abgegebenVon = v.idx;
          s.team = t.idx;
          s.gelistet = false;
          s.wechselwunsch = false;
          zaehleTrichter(w, "abschluesse");
          if (gb.gelegenheit) { w.gelegenheitGenutzt?.add(`${w.saison}-${t.idx}`); zaehleTrichter(w, "gelegenheit"); }
          if (a.druck != null && a.druck > 0.5) zaehleTrichter(w, "abgabedruck");
          // der Vertrag laeuft beim neuen Verein weiter (Laufzeit und Gehalt bleiben)
        } else {
          const frei = preis === 0;
          const laufzeit = zieheLaufzeit(w);
          neuerVertrag(w, s, t, preis, laufzeit);
          if (preis > 0) buche(t, "kauf", -preis);
          if (hg > 0) buche(t, "handgeld", -hg);
          w.transfers.push({
            saison: w.saison, fenster, team: t.id, art: frei ? "ablösefrei-kauf" : "kauf", spieler: s.id, stufe: getTransfermarktBracket(s.mw), rangInStufe: null, poolGroesse: 0,
            mw: s.mw, faktor: runde2(preis / Math.max(0.01, s.mw)), preis, angebot: "", handgeld: hg, bieter, gegenpartei: frei ? "ablösefrei" : "Pool",
          });
        }
        plaetzeRest.set(t.idx, (plaetzeRest.get(t.idx) ?? 0) - 1);
        break;
      }
    }
  }
}

// ── Saison ────────────────────────────────────────────────────────────────────────────────────────

type Tabelle = { punkte: number; staerkeSumme: number };

function planPosten(w: Welt, t: Team, mittelBeliebtheit: Record<number, number>, faktor: number) {
  const liga = t.liga;
  const fan = 0.6 + 0.4 * (t.beliebtheit / mittelBeliebtheit[liga]!);
  const stimmung = 0.7 + 0.6 * t.stimmung;
  const ticketsOhneF = TICKETS_GRUND[liga] * fan * stimmung * w.parameter.hebelEinnahmen;
  const marketingOhneF = MARKETING_GRUND[liga] * (0.7 + 0.3 * (t.beliebtheit / mittelBeliebtheit[liga]!)) * w.parameter.hebelEinnahmen;
  const tickets = ticketsOhneF * Math.pow(faktor, ELASTIZITAET_TICKETS);
  const marketing = marketingOhneF * Math.pow(faktor, ELASTIZITAET_MARKETING);
  return { ticketsOhneF, marketingOhneF, tickets, marketing };
}

export function spieleSaison(w: Welt): void {
  w.saison += 1;
  const saison = w.saison;
  const faktor = faktorFuerSaison(w, saison);
  w.faktorVerlauf.push(faktor);
  const p = w.parameter;
  const rnd = w.zufall;

  // Beginn: Fenster Saisonstart (ab Saison 2; der Draft war der Start der ersten Saison)
  if (saison > 1) fensterKI(w, "start");

  for (const t of w.teams) { t.buchungen = {}; t.kassenMin = t.kasse; t.notkredite = 0; }
  const kasseStart = new Map(w.teams.map((t) => [t.idx, t.kasse] as const));
  for (const s of w.spieler) s.mvs = 0;

  const mittelBel: Record<number, number> = { 1: 0, 2: 0 };
  for (const liga of [1, 2] as const) {
    const ts = w.teams.filter((t) => t.liga === liga);
    mittelBel[liga] = ts.reduce((a, t) => a + t.beliebtheit, 0) / ts.length;
  }

  // Erwartungsrang: Rang der Kaderstaerke in der Liga, ab Saison 2 mit dem Vorjahresrang gemittelt
  const staerke = new Map(w.teams.map((t) => [t.idx, staerkeVon(kader(w, t))] as const));
  const erwRoh: Record<string, number> = {};
  const ligaVon: Record<string, SponsorLiga> = {};
  for (const liga of [1, 2] as const) {
    const ts = w.teams.filter((t) => t.liga === liga).sort((a, b) => staerke.get(b.idx)! - staerke.get(a.idx)!);
    ts.forEach((t, i) => {
      erwRoh[t.id] = t.letzterRang != null ? 0.5 * (i + 1) + 0.5 * t.letzterRang : i + 1;
      ligaVon[t.id] = liga;
    });
  }
  const erw = schiebeErwartungsraenge(erwRoh, ligaVon);

  // Plan-Posten und Sponsor-Topf (echte Rechnung)
  const plan = new Map(w.teams.map((t) => [t.idx, planPosten(w, t, mittelBel, faktor)] as const));
  const topfTeams = w.teams.map((t) => {
    const pl = plan.get(t.idx)!;
    const gehalt = jahresGehalt(w, t);
    const zins = t.schuld * Math.min(0.2, Math.max(0.07, 0.1 + (10 - t.finanzwert) * 0.012));
    return {
      teamId: t.id, liga: t.liga, erwartungsrang: erw[t.id] ?? 10, beliebtheit: t.beliebtheit, passungRoh: 1, treue: 0,
      kosten: gehalt + UNTERHALT + zins,
      planEinnahmen: pl.ticketsOhneF + pl.marketingOhneF + SPONSOR_TOPF.planMedaillen[t.liga] + SPONSOR_TOPF.planVorstandsziele + SPONSOR_TOPF.planTermine,
      kaderwert: kaderMw(kader(w, t)),
    };
  });
  // Topf-Szenarien (W0b, nur Modell): Rueckfederung und Aufschlag in Jahren mit schlechtem Faktor
  const kostenMinusPlan = topfTeams.reduce((a, x) => a + x.kosten - x.planEinnahmen, 0);
  let fWirk = faktor;
  if (faktor < 1) {
    if (p.rueckModus === "sofort") fWirk = faktor + p.rueckfederung * (1 - faktor);
    fWirk *= 1 + p.topfAufschlagSchlecht;
  }
  if (p.rueckModus === "folgejahr" && w.rueckBonus > 0 && kostenMinusPlan > 0) fWirk += w.rueckBonus / kostenMinusPlan;
  const fTopf = fWirk * p.hebelTopf;
  w.rueckBonus = p.rueckModus === "folgejahr" && faktor < 1 ? p.rueckfederung * (1 - faktor) * Math.max(0, kostenMinusPlan) : 0;
  const topf = berechneTopf({ teams: topfTeams, faktor: fTopf, saison1: saison === 1, kaderErsatz: 0, betriebsteilVorjahr: null, uebertrag: 0, ohneBremse: true, ohneMarkt: true });
  w.topfProbe.push({ saison, topf: topf.topf, soll: fTopf * topfTeams.reduce((a, x) => a + x.kosten - x.planEinnahmen, 0) });

  const lohnSumme = new Map<number, number>(w.teams.map((t) => [t.idx, 0]));
  const erloes = new Map<number, { sponsor: number; tickets: number; marketing: number; sonst: number; zins: number }>(
    w.teams.map((t) => [t.idx, { sponsor: 0, tickets: 0, marketing: 0, sonst: 0, zins: 0 }]),
  );
  const tab = new Map<number, Tabelle>(w.teams.map((t) => [t.idx, { punkte: 0, staerkeSumme: 0 }] as const));

  // Spieltage
  for (let md = 1; md <= SPIELTAGE; md += 1) {
    for (const liga of [1, 2] as const) {
      const ts = rnd.mische(w.teams.filter((t) => t.liga === liga));
      for (let i = 0; i + 1 < ts.length; i += 2) {
        const a = ts[i]!;
        const b = ts[i + 1]!;
        const ka = kader(w, a); const kb = kader(w, b);
        const sa = staerkeVon(ka) + 5 * rnd.normal();
        const sb = staerkeVon(kb) + 5 * rnd.normal();
        const diff = sa - sb;
        const pa = Math.abs(diff) < 0.8 ? 1 : diff > 0 ? 2 : 0;
        tab.get(a.idx)!.punkte += pa;
        tab.get(b.idx)!.punkte += 2 - pa;
        for (const [k, bonus] of [[ka, pa - 1], [kb, 1 - pa]] as const) {
          const sortiert = [...k].sort((x, y) => y.rating - x.rating);
          sortiert.forEach((s, rang) => { s.mvs += (rang < 8 ? 1 : 0.4) * (s.rating + 7 * rnd.normal() + 1.5 * bonus); });
        }
      }
    }
    for (const t of w.teams) {
      const pl = plan.get(t.idx)!;
      const e = erloes.get(t.idx)!;
      const grund = topf.teams[t.id]?.grundbetrag ?? 0;
      const gehaltTag = jahresGehalt(w, t) / SPIELTAGE;
      lohnSumme.set(t.idx, lohnSumme.get(t.idx)! + gehaltTag);
      buche(t, "gehalt", -gehaltTag);
      buche(t, "unterhalt", -UNTERHALT / SPIELTAGE);
      buche(t, "sponsor", grund / SPIELTAGE); e.sponsor += grund / SPIELTAGE;
      buche(t, "tickets", pl.tickets / SPIELTAGE); e.tickets += pl.tickets / SPIELTAGE;
      buche(t, "marketing", pl.marketing / SPIELTAGE); e.marketing += pl.marketing / SPIELTAGE;
      const termine = SPONSOR_TOPF.planTermine / SPIELTAGE;
      buche(t, "sonstiges", termine); e.sonst += termine;
      if (t.kasse < 0) { // Notkredit bis null
        t.schuld += -t.kasse; t.buchungen["notkredit"] = (t.buchungen["notkredit"] ?? 0) - t.kasse; t.kasse = 0; t.notkredite += 1;
      }
    }
    if (md === MITTE_NACH && p.mitteFenster) fensterKI(w, "mitte");
  }

  // Saisonende: Rang, Leistungsteil, Farb-Topf, Medaillen, Ziele
  const rang = new Map<number, number>();
  for (const liga of [1, 2] as const) {
    const ts = w.teams.filter((t) => t.liga === liga);
    ts.sort((a, b) => tab.get(b.idx)!.punkte - tab.get(a.idx)!.punkte || staerkeVon(kader(w, b)) - staerkeVon(kader(w, a)));
    ts.forEach((t, i) => rang.set(t.idx, i + 1));
  }
  const leist = berechneLeistungsteile(
    w.teams.map((t) => ({ teamId: t.id, liga: t.liga, erwartungsrang: erw[t.id] ?? 10, rang: rang.get(t.idx)!, hebel: 1 })),
    fTopf,
    saison === 1 ? SPONSOR_TOPF.sigmaSaison1 : 1,
  );
  const farbBeute: Record<string, number> = {};
  for (const liga of [1, 2] as const) {
    const ts = w.teams.filter((t) => t.liga === liga);
    for (const farbe of ["pow", "spe", "men", "soc"] as const) {
      // Teilnehmer: Teams, deren Profil in dieser Farbe zu den zwei staerksten zaehlt; Punkte: Summe der Farbwerte der besten 6
      const teil = ts
        .filter((t) => Object.entries(t.farbenProfil).sort((a, b) => b[1] - a[1]).slice(0, 2).some(([k]) => k === farbe))
        .map((t) => ({ teamId: t.id, punkte: kader(w, t).map((s) => s.farben[farbe]).sort((a, b) => b - a).slice(0, 6).reduce((a, b) => a + b, 0) }));
      const aus = verteileFarbTopf(topf.farbTopf[liga - 1]!, teil);
      for (const [id, v] of Object.entries(aus)) farbBeute[id] = (farbBeute[id] ?? 0) + v;
    }
  }
  for (const t of w.teams) {
    const n = w.teams.filter((x) => x.liga === t.liga).length;
    const r = rang.get(t.idx)!;
    const lage = 1 - (r - 1) / (n - 1);
    const e = erloes.get(t.idx)!;
    const einmal: Array<[string, number]> = [
      ["sponsor", (leist[t.id] ?? 0) + (farbBeute[t.id] ?? 0)],
      ["medaillen", SPONSOR_TOPF.planMedaillen[t.liga] * (0.5 + lage) * 1],
      ["ziele", SPONSOR_TOPF.planVorstandsziele * (0.4 + 1.2 * lage)],
    ];
    for (const [art, betrag] of einmal) { buche(t, art, betrag); if (art === "sponsor") e.sponsor += betrag; else e.sonst += betrag; }
    // Zinsen und Tilgung
    const satz = Math.min(0.2, Math.max(0.07, 0.1 + (10 - t.finanzwert) * 0.012));
    const zins = t.schuld * satz;
    if (zins > 0) { buche(t, "zinsen", -zins); e.zins = zins; }
    const tilg = Math.min(t.schuld, Math.max(0, t.kasse - ruecklage(w, t)));
    if (tilg > 0) { buche(t, "tilgung", -tilg); t.schuld -= tilg; }
    if (t.kasse < 0) { t.schuld += -t.kasse; t.buchungen["notkredit"] = (t.buchungen["notkredit"] ?? 0) - t.kasse; t.kasse = 0; t.notkredite += 1; }
    // Vorstand und Stimmung
    t.vertrauen = Math.min(10, Math.max(0, t.vertrauen + (lage - 0.5) * 0.6 - (t.notkredite > 0 ? 0.4 : 0)));
    t.stimmung = 0.5 * t.stimmung + 0.5 * lage;
  }
  w.topfProbe[w.topfProbe.length - 1]!.topf = runde1(topf.topf);

  // Verkaufsfaktoren am Saisonende (Saison-MW eingefroren, Rang nach MVS der ganzen Saison)
  const endFaktoren = berechneFaktoren(w, "laufend");
  {
    const vertragsspieler = w.spieler.filter((x) => x.team >= 0 && x.lohn > 0).sort((a, b) => b.mw - a.mw);
    const jeMw = (l: Spieler[]) => (l.length ? l.reduce((a, x) => a + x.lohn, 0) / Math.max(1e-9, l.reduce((a, x) => a + x.mw, 0)) : 0);
    const n5 = Math.max(1, Math.floor(vertragsspieler.length * 0.05));
    w.gehaltProbe.push({ saison, spitze: runde2(jeMw(vertragsspieler.slice(0, n5))), unten: runde2(jeMw(vertragsspieler.slice(-Math.floor(vertragsspieler.length * 0.25)))), alle: runde2(jeMw(vertragsspieler)) });
  }
  const kaderVorEnde = new Map(w.teams.map((t) => [t.idx, { n: kader(w, t).length, mw: kaderMw(kader(w, t)) }] as const));
  // Vertragsende: verlaengern oder gehen lassen. Zuerst die Laufenden um ein Jahr kuerzen, damit verlaengerte Vertraege nicht ein Jahr zu kurz laufen
  // (Korrektur gegenueber Version 1).
  const ablaufend = new Set(w.spieler.filter((s) => s.team >= 0 && s.laufzeit <= 1));
  for (const s of w.spieler) if (s.team >= 0 && s.laufzeit > 1) s.laufzeit -= 1;
  for (const t of w.teams) {
    const k = kader(w, t).sort((a, b) => b.rating - a.rating);
    k.forEach((s, i) => {
      if (!ablaufend.has(s)) return;
      const bereitsGegen = s.entschieden && s.gelistet;
      const p2 = bereitsGegen ? 0 : i < 8 ? p.verlaengerTop : p.verlaengerRest;
      if (rnd.next() < p2) {
        s.laufzeit = zieheLaufzeit(w);
        s.lohnNeu = true;
        s.ersterVertrag = false;
        s.gelistet = false;
        w.transfers.push({ saison, fenster: "ende", team: t.id, art: "verlaengerung", spieler: s.id, stufe: getTransfermarktBracket(s.mw), rangInStufe: null, poolGroesse: 0, mw: s.mw, faktor: 1, preis: 0, angebot: "" });
        return;
      }
      // Draft-Vorrecht (Konzept 7.1): wer den ersten Vertrag nicht verlaengert, bringt den Verkaufswert; spaetere Vertraege enden ablösefrei
      if (p.vertragsende === "vk" || s.ersterVertrag) {
        verkaufe(w, t, s, "ende", "vertragsende", endFaktoren.get(s), null);
      } else {
        w.transfers.push({ saison, fenster: "ende", team: t.id, art: "vertragsende-frei", spieler: s.id, stufe: getTransfermarktBracket(s.mw), rangInStufe: null, poolGroesse: 0, mw: s.mw, faktor: 0, preis: 0, angebot: "" });
        s.abgegebenVon = t.idx; s.team = -1; s.lohn = 0; s.laufzeit = 0; s.abloesefrei = true; s.gelistet = false; s.wechselwunsch = false; s.entschieden = false;
      }
    });
  }
  for (const s of w.spieler) { s.entschieden = false; if (s.team >= 0) s.ersterVertrag = false; }
  // Auslands-Sog auf den Pool (Saisonwechsel): erster Wechsel stark, danach schwächer; ein kleiner Teil kommt zurück (Klub → Pool)
  if (w.parameter.poolAbfluss > 0) {
    const a = w.parameter.poolAbfluss;
    for (const s of w.spieler) {
      if (s.team >= 0) continue;
      if (s.ausland) { if (w.zufall.next() < 0.05 * a) s.ausland = false; continue; }
      const stern = s.mw >= 40;
      const p = (w.saison === 1 ? (stern ? 0.86 : 0.6) : stern ? 0.5 : 0.25) * a;
      if (w.zufall.next() < p) s.ausland = true;
    }
  }
  // Entwicklung nur fuer Spieler in Kadern, MW ueber die Kurve; das Gehalt neu verlaengerter Spieler zieht den neuen MW nach
  entwickle(w);
  for (const s of w.spieler) if (s.lohnNeu && s.team >= 0) { s.lohn = neuerLohn(s); s.lohnNeu = false; }
  for (const s of w.spieler) s.mvsVorjahr = s.mvs;

  // Protokoll je Team
  for (const t of w.teams) {
    const e = erloes.get(t.idx)!;
    const k = kader(w, t);
    const vk = w.transfers.filter((x) => x.saison === saison && x.team === t.id);
    const summe = (arten: TransferZeile["art"][]) => vk.filter((x) => arten.includes(x.art)).reduce((a, x) => a + x.preis, 0);
    w.saisonZeilen.push({
      saison, faktor, team: t.id, name: t.name, liga: t.liga, rang: rang.get(t.idx)!, punkte: tab.get(t.idx)!.punkte,
      staerke: runde2(staerke.get(t.idx)!), kasseStart: runde1(kasseStart.get(t.idx)!), kasseEnde: runde1(t.kasse), kasseMin: runde1(t.kassenMin), schuld: runde1(t.schuld),
      kaderN: kaderVorEnde.get(t.idx)!.n, kaderNDanach: k.length, kaderMw: runde1(kaderVorEnde.get(t.idx)!.mw), vermoegen: runde1(t.kasse - t.schuld + kaderMw(k)),
      gehalt: runde1(lohnSumme.get(t.idx)!), sponsor: runde1(e.sponsor), tickets: runde1(e.tickets), marketing: runde1(e.marketing), sonstiges: runde1(e.sonst), zinsen: runde1(e.zins),
      kaeufe: runde1(summe(["kauf"])), verkaeufe: runde1(summe(["verkauf", "notverkauf"])), vertragsende: runde1(summe(["vertragsende"])), notkredite: t.notkredite,
      handgeld: runde1(-(t.buchungen["handgeld"] ?? 0)),
      buchungssaldo: runde2(Object.values(t.buchungen).reduce((a, b) => a + b, 0)),
      stimmung: runde2(t.stimmung), vertrauen: runde2(t.vertrauen),
    });
  }
  for (const z of w.saisonZeilen.filter((x) => x.saison === saison)) {
    const t = w.teams.find((x) => x.id === z.team)!;
    t.saldoLetzt = z.sponsor + z.tickets + z.marketing + z.sonstiges - z.gehalt - z.zinsen - UNTERHALT;
  }
  t0Ende(w);
}

function t0Ende(w: Welt) {
  for (const t of w.teams) t.letzterRang = w.saisonZeilen.filter((z) => z.team === t.id).slice(-1)[0]?.rang ?? null;
}

/** Entwicklung am Saisonende: Netto-Summe der zwoelf Attribute nach Verteilung 10/20/40/20/10 mit Bezug zur Leistung, Rating = Netto / 12.
 *  `entwicklung=alt`: Grenzen −18/+20 wie in Version 1 und 2 (gleiche Zufallszuege, gleiche Zahlen). `frei` (W0b): keine Grenzen, Spreizung, Potenzial, Ligafaktor-Nachziehen. */
function entwickle(w: Welt) {
  const kurve = kurvenCache.get(w.spieler)!;
  const p = w.parameter;
  const frei = p.entwicklung === "frei";
  const imKader = w.spieler.filter((s) => s.team >= 0);
  // Leistungsrest: MVS gegen den Erwartungswert nach Rating (beides auf z-Werte), je Spieler im Kader
  const z = (werte: number[]) => {
    const m = werte.reduce((a, b) => a + b, 0) / Math.max(1, werte.length);
    const sd = Math.sqrt(werte.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, werte.length)) || 1;
    return werte.map((x) => (x - m) / sd);
  };
  const zMvs = z(imKader.map((s) => s.mvs));
  const zRating = z(imKader.map((s) => s.rating));
  const zLeist = new Map(imKader.map((s, i) => [s, zMvs[i]! - zRating[i]!] as const));
  const zLuft = new Map(z(imKader.map((s) => s.pot - s.rating)).map((x, i) => [imKader[i]!, x] as const));
  const bonusLuft = frei ? 0.5 * p.potenzialBindung : 0;
  const bewertet = imKader.map((s) => ({ s, wert: 0.5 * zLeist.get(s)! + 0.87 * w.zufall.normal() + bonusLuft * zLuft.get(s)! })).sort((a, b) => b.wert - a.wert);
  const n = bewertet.length;
  const nettos = new Map<Spieler, number>();
  bewertet.forEach(({ s }, i) => {
    const q = (i + 0.5) / n;
    const [mu, sigma] = q < 0.1 ? [9, 3] : q < 0.3 ? [4, 2] : q < 0.7 ? [0, 1.5] : q < 0.9 ? [-4, 2] : [-9, 3];
    let netto: number;
    if (!frei) {
      netto = Math.max(-18, Math.min(20, mu + sigma * w.zufall.normal()));
    } else {
      const k = p.spreizung * (mu < 0 ? p.absturz : 1);
      netto = Math.max(-80, Math.min(80, k * (mu + sigma * w.zufall.normal())));
      if (netto > 0 && p.potenzialBindung > 0) {
        // Wachstum schrumpft zur Decke: bei weniger als 5 Rating Luft (60 Netto) anteilig, ueber der Decke gar nicht
        const luft = Math.max(0, s.pot - s.rating) * p.nettoProRating;
        netto *= 1 - p.potenzialBindung * (1 - Math.min(1, luft / 60));
      }
    }
    nettos.set(s, netto);
  });
  if (frei && p.schnittZiel != null && n > 0) {
    const m = [...nettos.values()].reduce((a, b) => a + b, 0) / n;
    for (const [s, x] of nettos) nettos.set(s, x - (m - p.schnittZiel));
  }
  const zeilen: EntwicklungZeile[] = [];
  for (const { s } of bewertet) {
    const netto = nettos.get(s)!;
    const ratingVor = s.rating;
    const mwVor = s.mw;
    s.rating = Math.max(5, Math.min(99, s.rating + netto / p.nettoProRating));
    if (p.mwModus === "kurve") s.mw = runde2(Math.max(1, mwAusRating(kurve, s.rating) * s.rest));
    zeilen.push({
      saison: w.saison, spieler: s.id, name: s.name, team: w.teams[s.team]?.id ?? "", klasse: s.klasse,
      ratingVor: runde2(ratingVor), ratingNach: runde2(s.rating), netto: runde1(netto), mwVor, mwNach: s.mw, mvs: runde1(s.mvs), laufzeit: s.laufzeit,
      stufeVor: getTransfermarktBracket(mwVor), stufeNach: 0, pot: runde1(s.pot),
    });
  }
  if (p.mwModus === "rang") {
    // Marktwert nach Rang in der ganzen Liga (wie `applyRankTableMarketValuesToGameState`): wer im Kader steigt, schiebt andere nach unten; die Summe bleibt.
    const nachRating = [...w.spieler].sort((a, b) => b.rating - a.rating);
    nachRating.forEach((s, i) => { s.mw = runde2(Math.max(1, (w.rangBasis[i] ?? 1) * s.rest)); });
  }
  const mwJe = new Map(w.spieler.map((s) => [s.id, s.mw] as const));
  for (const zl of zeilen) {
    zl.mwNach = mwJe.get(zl.spieler) ?? zl.mwNach;
    zl.stufeNach = getTransfermarktBracket(zl.mwNach);
  }
  w.entwicklung.push(...zeilen);
}

// ── Kennzahlen ────────────────────────────────────────────────────────────────────────────────────

export type Kennzahlen = {
  saison: number;
  faktor: number;
  ligaVermoegen: number;
  veraenderungProzent: number | null;
  kasseSumme: number;
  kaderMwSumme: number;
  schuldSumme: number;
  teamsMitNotkredit: number;
  kasseMedian: number;
  kasseMin: number;
  kasseMax: number;
  vermoegenSpreizung: number;
  gini: number;
  sponsorMittel: number;
  einnahmenMittel: number;
  gehaltMittel: number;
  saldoMittel: number;
  kaeufe: number;
  verkaeufe: number;
  notverkaeufe: number;
  vertragsendeVk: number;
  vertragsendeFrei: number;
  verlaengerungen: number;
  vkZuMw: number | null;
  angebote: Record<"start" | "mitte" | "ende", { n: number; gut: number; schlecht: number; vkZuMw: number | null }>;
  topfAbweichung: number;
  /** Kader am Saisonende vor den Vertragsenden: Mittel, kleinster, groesster, Teams ausserhalb 13 bis 15. */
  kaderMittel: number;
  kaderMin: number;
  kaderMax: number;
  teamsKaderAusserhalb13bis15: number;
  handgeldSumme: number;
  abloesefreiKaeufe: number;
  verlaengerungenFrueh: number;
  /** Abloesen zwischen Teams (Konzept 8c, Zielband): Zahl, Ø Abloese durch Marktwert, Ø Abloese durch Richtpreis, Anteil im Mittelfeld (Stufen 3 bis 6) zwischen 0,6 und 1,5 mal MW, Anzahl ueber 2,0 mal MW ausserhalb der Stufen 7 bis 9. */
  /** Entwicklung (nur Spieler im Kader): Ø Netto, Streuung, 90. Perzentil, Spitze, Zahl ueber +15 und unter -15, Ø Rating-Aenderung. */
  entwicklung: {
    n: number; nettoMittel: number; nettoSd: number; p90: number; max: number; min: number; ueber15: number; unter15: number; top10Mittel: number;
    /** W0b: Spitze und Absturz (Mittel der 10 besten bzw. schlechtesten), Zahl ueber +20 / unter −20, 1. und 99. Perzentil, Anteil in Prozent mit Stufenwechsel, mit 2 oder mehr Stufen auf bzw. ab, Marktwert-Aenderung der Kader-Spieler in Prozent, Ø Luft zum Potenzial in Rating. */
    flop10Mittel: number; ueber20: number; unter20: number; p01: number; p99: number; stufenwechsel: number; stufeHoch2: number; stufeRunter2: number; mwAenderungProzent: number; luftMittel: number;
  };
  /** W0b: Handel je Saison. `wechsel` = alle Spielerwechsel zwischen Vereinen (Käufe zwischen Teams, vom Pool, ablösefrei, Auslandsverkäufe), `zwischenTeams` nur Käufe zwischen den 40, `ausland` Verkäufe ins Ausland und deren Summe, `poolKaeufe` inkl. ablösefrei. */
  /** W0b (Gehaltskurve L1): Gehalt durch Marktwert für die Spitze (oberste 5 % MW), das untere Viertel und alle Vertragsspieler; Verteilung der Teamgehälter (größtes, kleinstes, Gini) und Luxussteuer-Näherung (Linien 1,2 und 1,4 mal Median je Liga, Sätze 0,8 und 1,6 auf den Überschuss; Teams in Zone 1 und 2, Abgabe Σ). */
  gehalt: { spitzeJeMw: number; untenJeMw: number; alleJeMw: number; teamMax: number; teamMin: number; teamGini: number; apronLinie1: number; teamsZone1: number; teamsZone2: number; abgabeSumme: number };
  handel: { wechsel: number; zwischenTeams: number; ausland: number; auslandSumme: number; poolKaeufe: number; abloesefreiKaeufe: number; markt: number; wechselJeTeam: number; gelistet: number; aufpreis: number; kaeuferMitPlatz: number; gebote: number; zuTeuer: number; gelegenheit: number; abgabedruck: number; keinBudget: number; spielerMitGebot: number; ausNoPlatz: number; ausBudget: number; ausVerkaeuferMin: number };
  abloesen: { n: number; zuMw: number | null; zuRichtpreis: number | null; mittelfeldImBand: number | null; ueber2AusserhalbSpitze: number; mitBieterstreit: number };
};

function gini(werte: number[]): number {
  const v = [...werte].sort((a, b) => a - b);
  const n = v.length;
  const s = v.reduce((a, b) => a + b, 0);
  if (!(s > 0)) return 0;
  return v.reduce((a, x, i) => a + (2 * (i + 1) - n - 1) * x, 0) / (n * s);
}

function entwicklungKennzahlen(l: EntwicklungZeile[]): Kennzahlen["entwicklung"] {
  if (!l.length) {
    return { n: 0, nettoMittel: 0, nettoSd: 0, p90: 0, max: 0, min: 0, ueber15: 0, unter15: 0, top10Mittel: 0, flop10Mittel: 0, ueber20: 0, unter20: 0, p01: 0, p99: 0, stufenwechsel: 0, stufeHoch2: 0, stufeRunter2: 0, mwAenderungProzent: 0, luftMittel: 0 };
  }
  const v = l.map((x) => x.netto).sort((a, b) => a - b);
  const m = v.reduce((a, b) => a + b, 0) / v.length;
  const sd = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length);
  const mwV = l.reduce((a, x) => a + x.mwVor, 0);
  const mwN = l.reduce((a, x) => a + x.mwNach, 0);
  return {
    n: v.length, nettoMittel: runde2(m), nettoSd: runde2(sd), p90: v[Math.floor(v.length * 0.9)]!, max: v[v.length - 1]!, min: v[0]!,
    ueber15: v.filter((x) => x > 15).length, unter15: v.filter((x) => x < -15).length, top10Mittel: runde2(v.slice(-10).reduce((a, b) => a + b, 0) / 10),
    flop10Mittel: runde2(v.slice(0, 10).reduce((a, b) => a + b, 0) / 10), ueber20: v.filter((x) => x > 20).length, unter20: v.filter((x) => x < -20).length,
    p01: v[Math.floor(v.length * 0.01)]!, p99: v[Math.min(v.length - 1, Math.floor(v.length * 0.99))]!,
    stufenwechsel: runde1((100 * l.filter((x) => x.stufeNach !== x.stufeVor).length) / l.length),
    stufeHoch2: runde1((100 * l.filter((x) => x.stufeNach - x.stufeVor >= 2).length) / l.length), stufeRunter2: runde1((100 * l.filter((x) => x.stufeVor - x.stufeNach >= 2).length) / l.length),
    mwAenderungProzent: mwV > 0 ? runde2(((mwN - mwV) / mwV) * 100) : 0, luftMittel: runde2(l.reduce((a, x) => a + (x.pot - x.ratingVor), 0) / l.length),
  };
}

function handelKennzahlen(tr: TransferZeile[], teams: number, trichter: Record<string, number> = {}): Kennzahlen["handel"] {
  const kauf = tr.filter((x) => x.art === "kauf");
  const zwischen = kauf.filter((x) => x.gegenpartei != null && x.gegenpartei !== "Pool" && x.gegenpartei !== "ablösefrei").length;
  const ausland = tr.filter((x) => x.art === "verkauf-ausland");
  const pool = kauf.filter((x) => x.gegenpartei === "Pool" || x.gegenpartei == null).length;
  const frei = tr.filter((x) => x.art === "ablösefrei-kauf").length;
  // Version-1-Modus (preis=alt): Verkaeufe an einen nicht benannten Markt (Verkauf, Notverkauf, Vertragsende mit Verkaufswert)
  const markt = tr.filter((x) => (x.art === "verkauf" || x.art === "notverkauf" || x.art === "vertragsende") && x.gegenpartei == null).length;
  const wechsel = zwischen + ausland.length + pool + frei + markt;
  return { wechsel, markt, zwischenTeams: zwischen, ausland: ausland.length, auslandSumme: runde1(ausland.reduce((a, x) => a + x.preis, 0)), poolKaeufe: pool + frei, abloesefreiKaeufe: frei, wechselJeTeam: runde2(wechsel / Math.max(1, teams)),
    gelistet: trichter.gelistet ?? 0, aufpreis: trichter.aufpreis ?? 0, kaeuferMitPlatz: trichter.kaeuferMitPlatz ?? 0, gebote: trichter.gebote ?? 0, zuTeuer: trichter.zuTeuerFuerKaeufer ?? 0, gelegenheit: trichter.gelegenheit ?? 0, abgabedruck: trichter.abgabedruck ?? 0, keinBudget: trichter.keinBudget ?? 0, spielerMitGebot: trichter.spielerMitGebot ?? 0, ausNoPlatz: trichter.ausNoPlatz ?? 0, ausBudget: trichter.ausBudget ?? 0, ausVerkaeuferMin: trichter.ausVerkaeuferMin ?? 0 };
}

function gehaltKennzahlen(z: TeamSaison[], probe: Welt["gehaltProbe"][number] | undefined): Kennzahlen["gehalt"] {
  const gehalte = z.map((x) => x.gehalt);
  let zone1 = 0; let zone2 = 0; let abgabe = 0; let linie1 = 0;
  for (const liga of [1, 2]) {
    const g = z.filter((x) => x.liga === liga).map((x) => x.gehalt).sort((a, b) => a - b);
    if (!g.length) continue;
    const median = g.length % 2 ? g[(g.length - 1) / 2]! : (g[g.length / 2 - 1]! + g[g.length / 2]!) / 2;
    const l1 = 1.2 * median; const l2 = 1.4 * median;
    linie1 += l1 / 2;
    for (const x of g) {
      if (x > l1) zone1 += 1;
      if (x > l2) zone2 += 1;
      abgabe += 0.8 * (Math.min(x, l2) - l1 > 0 ? Math.min(x, l2) - l1 : 0) + 1.6 * Math.max(0, x - l2);
    }
  }
  return {
    spitzeJeMw: probe?.spitze ?? 0, untenJeMw: probe?.unten ?? 0, alleJeMw: probe?.alle ?? 0,
    teamMax: runde1(Math.max(...gehalte)), teamMin: runde1(Math.min(...gehalte)), teamGini: runde2(gini(gehalte)), apronLinie1: runde1(linie1),
    teamsZone1: zone1, teamsZone2: zone2, abgabeSumme: runde1(abgabe),
  };
}

function abloeseKennzahlen(tr: TransferZeile[]): Kennzahlen["abloesen"] {
  const l = tr.filter((x) => x.art === "verkauf" && x.gegenpartei != null && x.richtpreis != null);
  if (!l.length) return { n: 0, zuMw: null, zuRichtpreis: null, mittelfeldImBand: null, ueber2AusserhalbSpitze: 0, mitBieterstreit: 0 };
  const mw = l.reduce((a, x) => a + x.mw, 0);
  const rp = l.reduce((a, x) => a + (x.richtpreis ?? 0), 0);
  const mitte = l.filter((x) => x.stufe >= 3 && x.stufe <= 6);
  return {
    n: l.length,
    zuMw: runde2(l.reduce((a, x) => a + x.preis, 0) / mw),
    zuRichtpreis: rp > 0 ? runde2(l.reduce((a, x) => a + x.preis, 0) / rp) : null,
    mittelfeldImBand: mitte.length ? runde2(mitte.filter((x) => x.preis / x.mw >= 0.6 && x.preis / x.mw <= 1.5).length / mitte.length) : null,
    ueber2AusserhalbSpitze: l.filter((x) => x.preis / x.mw > 2 && x.stufe < 7).length,
    mitBieterstreit: l.filter((x) => (x.bieter ?? 0) >= 2).length,
  };
}

export function kennzahlen(w: Welt): Kennzahlen[] {
  const aus: Kennzahlen[] = [];
  let vorher: number | null = null;
  for (let saison = 1; saison <= w.saison; saison += 1) {
    const z = w.saisonZeilen.filter((x) => x.saison === saison);
    const tr = w.transfers.filter((x) => x.saison === saison);
    const kasse = z.map((x) => x.kasseEnde).sort((a, b) => a - b);
    const verm = z.map((x) => x.vermoegen).sort((a, b) => a - b);
    const ligaV = z.reduce((a, x) => a + x.vermoegen, 0);
    const verk = tr.filter((x) => x.art === "verkauf" || x.art === "notverkauf" || x.art === "vertragsende");
    const mwSumme = verk.reduce((a, x) => a + x.mw, 0);
    const gruppe = (f: "start" | "mitte" | "ende") => {
      const l = tr.filter((x) => x.fenster === f && (x.art === "verkauf" || x.art === "notverkauf" || x.art === "vertragsende"));
      const m = l.reduce((a, x) => a + x.mw, 0);
      return { n: l.length, gut: l.filter((x) => x.angebot === "gut").length, schlecht: l.filter((x) => x.angebot === "schlecht").length, vkZuMw: m > 0 ? runde2(l.reduce((a, x) => a + x.preis, 0) / m) : null };
    };
    const probe = w.topfProbe.find((x) => x.saison === saison);
    aus.push({
      saison,
      faktor: w.faktorVerlauf[saison - 1] ?? 1,
      ligaVermoegen: runde1(ligaV),
      veraenderungProzent: vorher != null ? runde2(((ligaV - vorher) / vorher) * 100) : null,
      kasseSumme: runde1(z.reduce((a, x) => a + x.kasseEnde, 0)),
      kaderMwSumme: runde1(z.reduce((a, x) => a + x.kaderMw, 0)),
      schuldSumme: runde1(z.reduce((a, x) => a + x.schuld, 0)),
      teamsMitNotkredit: z.filter((x) => x.notkredite > 0).length,
      kasseMedian: kasse[Math.floor(kasse.length / 2)] ?? 0,
      kasseMin: kasse[0] ?? 0,
      kasseMax: kasse[kasse.length - 1] ?? 0,
      vermoegenSpreizung: runde2((verm[verm.length - 1] ?? 0) / Math.max(1, verm[0] ?? 1)),
      gini: runde2(gini(verm.map((x) => Math.max(0, x)))),
      sponsorMittel: runde1(z.reduce((a, x) => a + x.sponsor, 0) / z.length),
      einnahmenMittel: runde1(z.reduce((a, x) => a + x.sponsor + x.tickets + x.marketing + x.sonstiges, 0) / z.length),
      gehaltMittel: runde1(z.reduce((a, x) => a + x.gehalt, 0) / z.length),
      saldoMittel: runde1(z.reduce((a, x) => a + (x.sponsor + x.tickets + x.marketing + x.sonstiges - x.gehalt - x.zinsen - UNTERHALT), 0) / z.length),
      kaeufe: tr.filter((x) => x.art === "kauf").length,
      verkaeufe: tr.filter((x) => x.art === "verkauf").length,
      notverkaeufe: tr.filter((x) => x.art === "notverkauf").length,
      vertragsendeVk: tr.filter((x) => x.art === "vertragsende").length,
      vertragsendeFrei: tr.filter((x) => x.art === "vertragsende-frei").length,
      verlaengerungen: tr.filter((x) => x.art === "verlaengerung").length,
      vkZuMw: mwSumme > 0 ? runde2(verk.reduce((a, x) => a + x.preis, 0) / mwSumme) : null,
      angebote: { start: gruppe("start"), mitte: gruppe("mitte"), ende: gruppe("ende") },
      topfAbweichung: probe ? runde2(probe.topf - probe.soll) : 0,
      kaderMittel: runde2(z.reduce((a, x) => a + x.kaderN, 0) / z.length),
      kaderMin: Math.min(...z.map((x) => x.kaderN)),
      kaderMax: Math.max(...z.map((x) => x.kaderN)),
      teamsKaderAusserhalb13bis15: z.filter((x) => x.kaderN < 13 || x.kaderN > 15).length,
      handgeldSumme: runde1(z.reduce((a, x) => a + x.handgeld, 0)),
      abloesefreiKaeufe: tr.filter((x) => x.art === "ablösefrei-kauf").length,
      verlaengerungenFrueh: tr.filter((x) => x.art === "verlaengerung-frueh").length,
      abloesen: abloeseKennzahlen(tr),
      handel: handelKennzahlen(tr, z.length, w.trichter?.[saison]),
      gehalt: gehaltKennzahlen(z, w.gehaltProbe.find((x) => x.saison === saison)),
      entwicklung: entwicklungKennzahlen(w.entwicklung.filter((x) => x.saison === saison)),
    });
    vorher = ligaV;
  }
  return aus;
}

/** Ein ganzer Lauf: Welt anlegen, alle Saisons spielen. */
export function fuehreLaufAus(parameter: ModellParameter, roh = ladeRohdaten()): Welt {
  const w = erzeugeWelt(parameter, roh);
  for (let i = 0; i < parameter.saisons; i += 1) spieleSaison(w);
  return w;
}

/** Stand direkt nach dem Draft (vor Saison 1), fuer die Eichung gegen den Live-Stand. */
export function startStand(w: Welt) {
  const z = w.teams.map((t) => ({ kader: kader(w, t).length, kasse: t.kasse, gehalt: jahresGehalt(w, t), mw: kaderMw(kader(w, t)), staerke: staerkeVon(kader(w, t)) }));
  const mittel = (f: (x: (typeof z)[number]) => number) => z.reduce((a, x) => a + f(x), 0) / z.length;
  return { kader: mittel((x) => x.kader), kasse: mittel((x) => x.kasse), gehalt: mittel((x) => x.gehalt), kaderMw: mittel((x) => x.mw), staerke: mittel((x) => x.staerke) };
}
