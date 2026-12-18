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
};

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
  /** Team-Indizes, die den Spieler in diesem Fenster abgegeben haben (kein sofortiger Rueckkauf). */
  abgegebenVon: number;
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
};

export type TransferZeile = {
  saison: number;
  fenster: "start" | "mitte" | "ende";
  team: string;
  art: "kauf" | "verkauf" | "notverkauf" | "vertragsende" | "vertragsende-frei" | "verlaengerung";
  spieler: string;
  stufe: number;
  rangInStufe: number | null;
  poolGroesse: number;
  mw: number;
  faktor: number;
  preis: number;
  /** Nur Verkaeufe: Einschaetzung des Angebots (gut ab Faktor 1,10, schlecht bis 0,85). */
  angebot: "gut" | "mittel" | "schlecht" | "";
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
  faktorVerlauf: number[];
  /** Pruefwerte je Saison: Summe Sponsor-Topf gegen F x Summe(Kosten minus Plan). */
  topfProbe: Array<{ saison: number; topf: number; soll: number }>;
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
    };
  });
  const w: Welt = { parameter, zufall, spieler, teams, saison: 0, saisonZeilen: [], transfers: [], faktorVerlauf: [], topfProbe: [] };
  fuehreDraftAus(w);
  return w;
}

function neuerVertrag(w: Welt, s: Spieler, t: Team, preis: number, laufzeit: number) {
  s.team = t.idx;
  s.lohn = runde2(s.lohnQuote * LOHN_FAKTOR * s.mw);
  s.laufzeit = laufzeit;
  s.kaufPreis = preis;
  s.mvs = 0;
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
}

// ── KI-Fenster: Notverkauf, Nachkaufen ────────────────────────────────────────────────────────────

function fensterKI(w: Welt, fenster: "start" | "mitte") {
  const faktoren = berechneFaktoren(w, fenster === "start" ? "vorjahr" : "laufend");
  const reihenfolge = w.zufall.mische([...w.teams]);
  for (const s of w.spieler) if (s.team < 0 && fenster === "start") s.abgegebenVon = -1;
  // 1. Notverkauf bei Geldnot (Kasse unter 30 % der Ruecklage): teuerster Nicht-Top-6, nie unter das Minimum
  for (const t of reihenfolge) {
    let schutz = 0;
    while (t.kasse < ruecklage(w, t) * 0.3 && schutz < 4) {
      schutz += 1;
      const k = kader(w, t);
      if (k.length <= KADER_MIN) break;
      const top6 = new Set([...k].sort((a, b) => b.rating - a.rating).slice(0, 6));
      const kandidat = k.filter((s) => !top6.has(s)).sort((a, b) => b.lohn - a.lohn)[0];
      if (!kandidat) break;
      verkaufe(w, t, kandidat, fenster, "notverkauf", faktoren.get(kandidat), null);
    }
  }
  // 1b. Gutes Angebot nutzen: ein Nicht-Top-6-Spieler mit Faktor ab 1,10 geht mit der Wahrscheinlichkeit `kiVerkaufFreude` (Verkauf und Nachkauf sind ein Plan);
  //     bei knapper Kasse (unter 80 % der Ruecklage) geht stattdessen der teuerste Nicht-Top-6.
  for (const t of reihenfolge) {
    const k = kader(w, t);
    if (k.length <= KADER_MIN + 1) continue;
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
  // 2. Nachkaufen: erst die, die unter dem Minimum liegen, dann bis zum Opt aus dem Geld ueber der Ruecklage
  const mitteGrenze = fenster === "mitte" ? 0.35 : 1;
  for (let runde = 0; runde < KADER_MAX; runde += 1) {
    let gekauft = false;
    for (const t of reihenfolge) {
      if (fenster === "mitte" && w.zufall.next() > mitteGrenze * 1.0 + (runde === 0 ? 0 : 0.65)) continue;
      const k = kader(w, t);
      const n = k.length;
      const pflicht = n < KADER_MIN;
      if (n >= t.opt || n >= KADER_MAX) continue;
      const frei = (t.kasse - ruecklage(w, t)) * vorstandQuote(t.vertrauen);
      const platzNoetig = Math.max(1, t.opt - n);
      const deckel = pflicht ? Math.max(4, t.kasse * 0.5) : (frei / platzNoetig) * (0.7 + 0.8 * w.zufall.next()) * (0.9 + 0.03 * t.ehrgeiz);
      if (!pflicht && frei < 6) continue;
      let beste: Spieler | null = null;
      let bestWert = -1e9;
      for (const s of w.spieler) {
        if (s.team >= 0 || s.abgegebenVon === t.idx) continue;
        const preis = s.mw * w.parameter.kaufAufschlag;
        if (preis > deckel || preis > t.kasse) continue;
        const wert = s.rating + 3 * w.zufall.normal() - (pflicht ? 0.15 * preis : 0.05 * s.lohnQuote * 100);
        if (wert > bestWert) { bestWert = wert; beste = s; }
      }
      if (!beste) continue;
      const preis = runde2(beste.mw * w.parameter.kaufAufschlag);
      buche(t, "kauf", -preis);
      const laufzeit = zieheLaufzeit(w);
      neuerVertrag(w, beste, t, preis, laufzeit);
      w.transfers.push({
        saison: w.saison, fenster, team: t.id, art: "kauf", spieler: beste.id, stufe: getTransfermarktBracket(beste.mw), rangInStufe: null, poolGroesse: 0,
        mw: beste.mw, faktor: runde2(w.parameter.kaufAufschlag), preis, angebot: "",
      });
      gekauft = true;
    }
    if (!gekauft) break;
  }
}

// ── Saison ────────────────────────────────────────────────────────────────────────────────────────

type Tabelle = { punkte: number; staerkeSumme: number };

function planPosten(w: Welt, t: Team, mittelBeliebtheit: Record<number, number>, faktor: number) {
  const liga = t.liga;
  const fan = 0.6 + 0.4 * (t.beliebtheit / mittelBeliebtheit[liga]!);
  const stimmung = 0.7 + 0.6 * t.stimmung;
  const ticketsOhneF = TICKETS_GRUND[liga] * fan * stimmung;
  const marketingOhneF = MARKETING_GRUND[liga] * (0.7 + 0.3 * (t.beliebtheit / mittelBeliebtheit[liga]!));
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
  const topf = berechneTopf({ teams: topfTeams, faktor, saison1: saison === 1, kaderErsatz: 0, betriebsteilVorjahr: null, uebertrag: 0, ohneBremse: true, ohneMarkt: true });
  w.topfProbe.push({ saison, topf: topf.topf, soll: faktor * topfTeams.reduce((a, x) => a + x.kosten - x.planEinnahmen, 0) });

  const lohnSumme = new Map(w.teams.map((t) => [t.idx, jahresGehalt(w, t)] as const));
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
      buche(t, "gehalt", -lohnSumme.get(t.idx)! / SPIELTAGE);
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
    faktor,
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
  const kaderVorEnde = new Map(w.teams.map((t) => [t.idx, { n: kader(w, t).length, mw: kaderMw(kader(w, t)) }] as const));
  // Vertragsende: verlaengern oder gehen lassen
  for (const t of w.teams) {
    const k = kader(w, t).sort((a, b) => b.rating - a.rating);
    k.forEach((s, i) => {
      if (s.laufzeit > 1) return;
      const p2 = i < 8 ? p.verlaengerTop : p.verlaengerRest;
      if (rnd.next() < p2) {
        s.laufzeit = zieheLaufzeit(w);
        w.transfers.push({ saison, fenster: "ende", team: t.id, art: "verlaengerung", spieler: s.id, stufe: getTransfermarktBracket(s.mw), rangInStufe: null, poolGroesse: 0, mw: s.mw, faktor: 1, preis: 0, angebot: "" });
        return;
      }
      if (p.vertragsende === "vk") {
        verkaufe(w, t, s, "ende", "vertragsende", endFaktoren.get(s), null);
      } else {
        w.transfers.push({ saison, fenster: "ende", team: t.id, art: "vertragsende-frei", spieler: s.id, stufe: getTransfermarktBracket(s.mw), rangInStufe: null, poolGroesse: 0, mw: s.mw, faktor: 0, preis: 0, angebot: "" });
        s.abgegebenVon = t.idx; s.team = -1; s.lohn = 0; s.laufzeit = 0;
      }
    });
  }
  for (const s of w.spieler) if (s.team >= 0 && s.laufzeit > 1) s.laufzeit -= 1;
  // Verlaengerte Vertraege: Laufzeit nicht doppelt abziehen (neu gezogene stehen schon fuer die naechste Saison)
  // Entwicklung nur fuer Spieler in Kadern, MW ueber die Kurve; Lohn bei Verlaengerung/Neuvertrag zieht den neuen MW nach
  entwickle(w);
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
      buchungssaldo: runde2(Object.values(t.buchungen).reduce((a, b) => a + b, 0)),
      stimmung: runde2(t.stimmung), vertrauen: runde2(t.vertrauen),
    });
  }
  t0Ende(w);
}

function t0Ende(w: Welt) {
  for (const t of w.teams) t.letzterRang = w.saisonZeilen.filter((z) => z.team === t.id).slice(-1)[0]?.rang ?? null;
}

/** Entwicklung am Saisonende: Netto-Summe der zwoelf Attribute nach Verteilung 10/20/40/20/10 mit Bezug zur Leistung, Rating = Netto / 12. */
function entwickle(w: Welt) {
  const kurve = kurvenCache.get(w.spieler)!;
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
  const bewertet = imKader.map((s) => ({ s, wert: 0.5 * zLeist.get(s)! + 0.87 * w.zufall.normal() })).sort((a, b) => b.wert - a.wert);
  const n = bewertet.length;
  bewertet.forEach(({ s }, i) => {
    const q = (i + 0.5) / n;
    const [mu, sigma] = q < 0.1 ? [9, 3] : q < 0.3 ? [4, 2] : q < 0.7 ? [0, 1.5] : q < 0.9 ? [-4, 2] : [-9, 3];
    const netto = Math.max(-18, Math.min(20, mu + sigma * w.zufall.normal()));
    s.rating = Math.max(5, Math.min(99, s.rating + netto / 12));
    s.mw = runde2(Math.max(1, mwAusRating(kurve, s.rating) * s.rest));
  });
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
};

function gini(werte: number[]): number {
  const v = [...werte].sort((a, b) => a - b);
  const n = v.length;
  const s = v.reduce((a, b) => a + b, 0);
  if (!(s > 0)) return 0;
  return v.reduce((a, x, i) => a + (2 * (i + 1) - n - 1) * x, 0) / (n * s);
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
