/**
 * GEHALTSKURVE (Scheibe L1, 19.12., Stempel `gehaltskurve`, Doku `docs/regeln/gehaltskurve.md`).
 *
 * EINE Rechenstelle: der Statusfaktor auf die Gehaltsforderung eines NEUEN Vertrags (Kauf, Draft, Verlaengerung).
 * Heute kostet ein Ersatzspieler etwa 33 % seines Marktwerts im Jahr, ein Star nur etwa 26 %. Mit der Kurve steigt das
 * Verhaeltnis Gehalt / Marktwert mit der Staerke (Football-Manager-Vorbild). Bestehende Vertraege behalten ihr Gehalt:
 * nur wer ein Gehalt NEU aushandelt, fragt diese Funktion.
 *
 * Rechnung:
 *  1. Perzentil des Spielers nach Marktwert in der ganzen Spielerliste (stabil, auch im Draft ohne Vertraege).
 *  2. Statusfaktor f(p), stetig (lineare Stuetzstellen in der Mitte der Stufen, keine Spruenge):
 *     unterste 25 % 0,92, Mitte 1,00, 75 bis 90 % 1,08, 90 bis 98 % 1,18, oberste 2 % 1,30.
 *  3. Normierung n = Summe(Gehalt) / Summe(Gehalt x f), damit die Gesamtsumme der Gehaelter gleich bleibt. Gerechnet ueber die
 *     Spieler UNTER VERTRAG, sobald die Kader gefuellt sind (mindestens 10 je Team); davor (Draft, leere Kader) ueber die ganze Liste.
 *  Faktor = f(p) x n. Er steht AUSSERHALB der Klammer 0,5 bis 1,45 der Forderung (wie die Laufzeit-Forderung).
 *
 * LOHNKLASSEN (Schritt 4 des Gehaltskonzepts, 20.12., Stempel `lohnKlassen`, Doku `docs/regeln/lohn-klassen.md`): dieselbe Kurve, aber BEWEGLICH. Mit aktivem Stempel steht an
 * der Stelle der fuenf festen Stuetzstellen ein Lohnniveau je Leistungsklasse (vier Klassen nach Marktwert-Perzentil, Stuetzen bei 12,5 / 37,5 / 62,5 / 87,5 %, dazwischen linear).
 * Startwerte sind die heutige Kurve an diesen vier Stellen (Mittel 1); am Saisonende zieht jede Klasse nach Angebot und Nachfrage hoechstens 4 % nach, dazu eine weiche Bremse
 * von 4 % zur Mitte (kein harter Deckel). Das Buch steht im Spielstand (`seasonState.lohnNiveau`), die Rechnung des Nachziehens in `lohnKlassenNachziehen`, die Messung des
 * Drucks in `lib/contracts/lohn-klassen-spielstand.ts`. Dazu die allgemeine HOEHE (`lohnHoeheNachziehen`, Buch `lohnNiveau.hoehe`): ein weicher Regler aus den Kadergroessen (Anteil unter 12 gegen Anteil ab 15), +/- 3 % je Saison.
 * Gehalt liest nie den neuen Marktwert (Marktwert-Rework, `docs/regeln/lohn-klassen.md`), nur `player.marketValue` (Leistungswert). Der Weltfaktor wirkt wie bisher ueber `konjunkturForderungFuer` auf den Lohn (nicht auf den Marktwert).
 *
 * Alles hier ist rein; die Stempel (`gehaltskurveAktivFuer`, `lohnKlassenAktivFuer`) entscheiden nur in `gehaltskurveFaktorFuer`.
 */
import { gemerktJe } from "@/lib/foundation/rechen-merker";
import { leistungsGehaltFaktorFuer } from "@/lib/contracts/leistungs-gehalt";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { resolvePlayerEconomyContract, spielerWirtschaftGemerkt } from "@/lib/foundation/player-economy-contract";
import { gehaltskurveAktivFuer } from "@/lib/resolve/gehaltskurve";
import { lohnKlassenAktivFuer } from "@/lib/resolve/lohn-klassen";
import { lohnUntenAktivFuer } from "@/lib/resolve/lohn-unten";
import { lohnWachstumFaktorFuer } from "@/lib/resolve/lohn-wachstum";
import { lohnGebietAktivFuer } from "@/lib/resolve/lohn-gebiet";
import { starLohnAktivFuer } from "@/lib/resolve/star-lohn";
import { geldGebietAktivFuer } from "@/lib/resolve/geld-gebiet";
import { auslandGeldAktivFuer } from "@/lib/resolve/ausland-geld";
import { LIGAGELD } from "@/lib/sponsors/ligageld-modell";
import { GELD_VERTEILUNG, geldVerteilungAktivFuer } from "@/lib/resolve/geld-verteilung";
import { AUSLAND_SPONSOR_MITTE, AUSLAND_TV_GEBIET, GELDKRAFT_WELT } from "@/lib/schatten/schatten-parameter";
import type { KontinentId } from "@/lib/schatten/schatten-typen";

/** Stuetzstellen (Perzentil 0 bis 1, Faktor) in der Mitte jeder Stufe; dazwischen linear, ausserhalb konstant. */
export const GEHALTSKURVE_STUETZEN: ReadonlyArray<readonly [number, number]> = [
  [0.125, 0.92],
  [0.5, 1.0],
  [0.825, 1.08],
  [0.94, 1.18],
  [0.99, 1.3],
];

export type Stuetzen = ReadonlyArray<readonly [number, number]>;

/** Statusfaktor f(p) vor der Normierung, stetig. Ohne Angabe die festen Stuetzstellen (alt), mit Lohnklassen deren Niveaus (`lohnNiveauStuetzen`). */
export function gehaltskurveStatusFaktor(perzentil: number, stuetzen: Stuetzen = GEHALTSKURVE_STUETZEN): number {
  const p = Number.isFinite(perzentil) ? Math.min(1, Math.max(0, perzentil)) : 0.5;
  const erste = stuetzen[0]!;
  if (p <= erste[0]) return erste[1];
  for (let i = 1; i < stuetzen.length; i++) {
    const [p1, f1] = stuetzen[i]!;
    if (p <= p1) {
      const [p0, f0] = stuetzen[i - 1]!;
      return f0 + ((f1 - f0) * (p - p0)) / (p1 - p0);
    }
  }
  return stuetzen[stuetzen.length - 1]![1];
}

// ───────────────────────── LOHNKLASSEN (Schritt 4) ─────────────────────────

/** Vier Leistungsklassen nach Marktwert-Perzentil (schwach bis stark); die Stuetzen liegen in der Mitte jeder Klasse. */
export const LOHN_KLASSEN_STUETZ_PERZENTILE: readonly [number, number, number, number] = [0.125, 0.375, 0.625, 0.875];

/** Zahlen des Nachziehens (eine Stelle zum Drehen, Modell `scripts/wirtschafts-benchmark/gehalt-ligageld.ts`, Variante `balance`). Keine Kappen: Schritt und Bremse sind weich. */
export const LOHN_KLASSEN = {
  /** Je Saison zieht eine Klasse mit klarem Druck um diesen Anteil nach (hoechstens 4 %). */
  schritt: 0.04,
  /** Weiche Bremse: je Saison zieht jedes Niveau um diesen Anteil (im Logarithmus) zurueck zur Mitte 1. */
  feder: 0.04,
  /** Druck-Unterschied einer Klasse zum Mittel aller Spieler (Werte −1 bis +1), ab dem sie nachzieht. */
  schwelle: 0.08,
  /** Kaderziel, unter dem ein Arbeitgeber „Druck“ hat, und die Quote Gehaltssumme zu Budget, ab der er zu viel zahlt bzw. Geld uebrig hat. */
  kaderZiel: 12,
  quoteOben: 1.03,
  quoteUnten: 0.94,
  /** Gehaltsbudget eines Klubs = (Basis + Wille × Ehrgeiz 0 bis 1) × Einnahmen (wie `gehaltsbudgetOly` im Modell). */
  budgetBasis: 0.72,
  budgetWille: 0.12,
  /**
   * LOHNHOEHE (weicher Regler, 20.12.): die allgemeine Hoehe aller vier Klassen zusammen. Signal = Anteil der Arbeitgeber mit Kader unter `kaderZiel` MINUS Anteil mit Kader ab `luftAb`
   * (−1 bis +1, alle Klubs der Welt, Mensch und KI gleich). Ueber `schwelle` sinkt die Hoehe je Saison um `schritt` (die Klubs bekommen den Kader nicht voll), unter −`schwelle` steigt sie
   * (Kader ueberall voll, Geld uebrig), dazwischen bleibt sie. Start 1 (heutige Gehaelter), keine Kappen. Das Druck-Mittel ueber alle Spieler taugt nicht als Hoehe-Signal (Modell 20.12.):
   * die Last wird am Median der Gruppe gemessen und ist darum strukturell im Plus.
   */
  hoehe: { schritt: 0.03, schwelle: 0.05, luftAb: 15 },
} as const;

/**
 * LOHN UNTEN (21.12., Stempel `lohnUnten`, Doku `docs/regeln/lohn-unten.md`). Chris: „flach die Gehaltskurve unten rum noch mal ab“, „schwache Spieler muessen noch weniger kosten, damit die unteren Ligen sauber waehlen koennen“.
 * Ein stetiger Faktor nach MARKTWERT (nicht Perzentil): unter `ab` der `boden`, ab `bis` genau 1 (Stars und Mittelklasse unveraendert), dazwischen Smoothstep (keine Spruenge, kein harter Deckel).
 * Er steht AUSSERHALB der Normierung (die Summe sinkt, die Hoehe regelt der weiche Regler), gilt fuer neue Vertraege in unserer Liga und, ueber `lohnKlassenRelativFuer`, fuer die Auslandswelt.
 */
export const LOHN_UNTEN = { boden: 0.65, ab: 10, bis: 48 } as const;

/** Faktor des unteren Endes der Gehaltskurve fuer einen Marktwert (rein, 1 ab `bis` und ohne Marktwert). `boden` ist der Faktor ganz unten (Standard `LOHN_UNTEN.boden`, mit Stempel `lohnGebiet` `LOHN_GEBIET.boden`). */
export function lohnUntenFaktor(marktwert: number | null | undefined, boden: number = LOHN_UNTEN.boden): number {
  if (marktwert == null || !Number.isFinite(marktwert) || marktwert >= LOHN_UNTEN.bis) return 1;
  const x = Math.max(0, (marktwert - LOHN_UNTEN.ab) / (LOHN_UNTEN.bis - LOHN_UNTEN.ab));
  const s = x * x * (3 - 2 * x);
  return boden + (1 - boden) * s;
}

/**
 * LOHN JE GEBIET (21.12., Stempel `lohnGebiet`, Doku `docs/regeln/lohn-klassen.md`, Rechenmodell `/mnt/project-files/gehalt-analyse/lohnregler-gebiet-21-12.md`).
 * Chris 21.12.: der Lohn-Hoehe-Regler laeuft je Gebiet (Olympiade und die vier Kontinente) mit eigenem Kaderziel; das Lohnniveau reicher Gebiete liegt hoeher (nicht 1:1 mit dem Geld);
 * der Gehaltsboden der Schwachen sinkt auf 0,40, die Stars bleiben. Keine Kappen: jede Aenderung ist multiplikativ und weich (Feder zur Mitte).
 */
export type LohnGebietId = "OLY" | KontinentId;
export const LOHN_GEBIET_IDS: readonly LohnGebietId[] = ["OLY", "AUR", "SOL", "BRU", "VES"];
export const LOHN_GEBIET = {
  /** Gehaltsboden der Schwachen (vorher `LOHN_UNTEN.boden` 0,65). */
  boden: 0.4,
  /** Lohnniveau nach Geld: (Geldkraft des Gebiets / Geldkraft Olympiade) hoch Exponent, Aurelien rund +25 %, nicht 1:1 (Olympiade = 1, heutige Gehaelter unveraendert). */
  exponent: 0.35,
  /** Regler: je Saison ±3 %, Totzone ±0,5 Spieler Abstand zum Soll, Feder 5 % je Saison zurueck zur Mitte 1 (ohne Feder wird Vesperia zu stark, Modell). */
  schritt: 0.03,
  zone: 0.5,
  feder: 0.05,
  /** Kassen-Waechter: Anteil der Klubs des Gebiets mit negativer Kasse. Ueber `notMittel` steigt das Niveau nicht mehr, ueber `notHoch` sinkt es. */
  notMittel: 0.1,
  notHoch: 0.2,
  /** Soll-Kader je Gebiet [Liga 1, Liga 2] (Chris 21.12.: reiche 16 bis 17 / 14 bis 15, wir um 14, Brumeval 12 bis 13, Vesperia Liga 2 13). */
  soll: { OLY: [14, 14], AUR: [16.5, 14.5], SOL: [16.5, 14.5], BRU: [12.5, 12.5], VES: [12.5, 13] } as Record<LohnGebietId, readonly [number, number]>,
  /**
   * START-HOEHE je Gebiet (Stempel `geldGebiet`, 21.12.): wo der Regler am Spielbeginn steht (Buch ohne Eintrag). Ohne den Stempel startet jedes Gebiet bei 1 und der Regler zieht erst am Saisonende (3 % je Saison)
   * nach, der Startdraft der Auslandswelt liegt dann zu tief im Kader (Messung 21.12.: 11 bis 13 statt Ziel). Eichung am echten Startdraft (`scripts/schatten/messe-geld-gebiet.ts`, zwei Drafts): die Kader sind bis zu diesen Werten voll (Zielkader des Kerns 14/14/13/12), eine Stufe darueber kippt ein Teil der reichen Klubs unter 12. Die Modell-Endhoehen (1,4 bis 1,6) passen NICHT: die Modell-Hoehe multipliziert die Marktforderung des Modells, diese hier die Kurve 0,22 x MW. Olympiade bleibt 1 (die Hoehe bestimmt unseren Draft und unsere Vertraege). Doku `docs/regeln/lohn-klassen.md`.
   */
  start: { OLY: 1, AUR: 0.65, SOL: 0.75, BRU: 0.75, VES: 0.7 } as Record<LohnGebietId, number>,
} as const;

/** Aufschlag des Lohnniveaus nach Geld fuer ein Gebiet (Olympiade 1). */
export function lohnGebietAufschlag(gebiet: LohnGebietId, nachFestemGeld = false, geldVerteilung = false): number {
  if (nachFestemGeld) {
    // Stempel `geldGebiet`: wie im Modell nach den FESTEN Einnahmen (TV-Geld + Sponsoren) des Gebiets zu denen der Olympiade, nicht nach einer eigenen Geldkraft-Tabelle.
    const fest = (tv: number) => tv * LIGAGELD.summeJeKlub + AUSLAND_SPONSOR_MITTE;
    const tv = gebiet === "OLY" ? 1 : geldVerteilung && gebiet === "AUR" ? GELD_VERTEILUNG.tvAurelien : AUSLAND_TV_GEBIET[gebiet];
    return Math.pow(fest(tv) / fest(1), LOHN_GEBIET.exponent);
  }
  const kraft = gebiet === "OLY" ? 1 : GELDKRAFT_WELT[gebiet];
  return Math.pow(kraft, LOHN_GEBIET.exponent);
}

/** Mittlerer Abstand der Kader zum Soll des Gebiets: je Liga der Mittelwert minus Soll, beide Ligen gleich gewichtet (eine leere Liga zaehlt 0). Rein. */
export function lohnGebietAbstand(gebiet: LohnGebietId, kaderLiga1: readonly number[], kaderLiga2: readonly number[]): number {
  const mittel = (l: readonly number[], soll: number) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length - soll : 0);
  const [s1, s2] = LOHN_GEBIET.soll[gebiet];
  return (mittel(kaderLiga1, s1) + mittel(kaderLiga2, s2)) / 2;
}

/**
 * Der Regler EINES Gebiets (einmal je Saison, rein, ohne Kappen): Kader mehr als `zone` unter Soll oder zu viele Klubs im Minus (`notHoch`) senken das Niveau um `schritt`, Kader mehr als `zone`
 * ueber Soll heben es (nicht, solange mehr als `notMittel` der Klubs im Minus), dazwischen bleibt es; danach die weiche Feder zur Mitte.
 */
export function lohnGebietNachziehen(hoehe: number, abstand: number, notAnteil: number): number {
  let f = Number.isFinite(hoehe) && hoehe > 0 ? hoehe : 1;
  const abst = Number.isFinite(abstand) ? abstand : 0;
  const not = Number.isFinite(notAnteil) ? notAnteil : 0;
  if (abst < -LOHN_GEBIET.zone || not > LOHN_GEBIET.notHoch) f *= 1 - LOHN_GEBIET.schritt;
  else if (abst > LOHN_GEBIET.zone && not <= LOHN_GEBIET.notMittel) f *= 1 + LOHN_GEBIET.schritt;
  return Math.pow(f, 1 - LOHN_GEBIET.feder);
}

export type LohnNiveau = [number, number, number, number];

/** Klasse (0 schwach bis 3 stark) eines Marktwert-Perzentils. */
export function lohnKlasseVonPerzentil(perzentil: number): number {
  return Math.min(3, Math.max(0, Math.floor((Number.isFinite(perzentil) ? perzentil : 0.5) * 4)));
}

/** Startniveau = die heutige Kurve an den vier Stuetzen, auf Mittel 1 gebracht. Gleiche Summe wie heute, nur die Form. */
export function lohnNiveauStart(): LohnNiveau {
  const roh = LOHN_KLASSEN_STUETZ_PERZENTILE.map((p) => gehaltskurveStatusFaktor(p));
  const mittel = roh.reduce((a, b) => a + b, 0) / roh.length;
  return roh.map((x) => x / mittel) as LohnNiveau;
}

/** Stuetzstellen der Kurve fuer ein Buch von Niveaus. */
export function lohnNiveauStuetzen(niveau: readonly number[]): Stuetzen {
  return LOHN_KLASSEN_STUETZ_PERZENTILE.map((p, i) => [p, niveau[i] ?? 1] as const);
}

/**
 * NACHZIEHEN (einmal je Saison, rein). `druck[k]` ist die Summe, `zahl[k]` die Anzahl der Spieler der Klasse k, jeder Spieler traegt den Druck seines Arbeitgebers
 * (+1 = Kader nicht voll oder Gehaltssumme ueber Budget, −1 = Kader voll und Budget nicht ausgeschoepft, sonst 0). Eine Klasse mit deutlich hoeherem Druck als das Mittel
 * aller Spieler wird 4 % billiger (die Arbeitgeber koennen sie nicht bezahlen), eine mit deutlich niedrigerem 4 % teurer (Geld uebrig, die Reichen bieten). Danach die weiche
 * Bremse zur Mitte und die Rueckfuehrung auf Mittel 1 (nur das Verhaeltnis der Klassen wandert, die Hoehe regelt der Weltfaktor).
 */
export function lohnKlassenNachziehen(
  niveau: readonly number[],
  druck: readonly number[],
  zahl: readonly number[],
  /** STAR_LOHN: wohin die weiche Bremse zieht (die Startkurve statt 1). */
  mitte: readonly number[] = [1, 1, 1, 1],
): LohnNiveau {
  const alleZahl = zahl.reduce((a, b) => a + b, 0);
  const alle = alleZahl > 0 ? druck.reduce((a, b) => a + b, 0) / alleZahl : 0;
  const neu = [0, 1, 2, 3].map((k) => {
    let f = niveau[k] && niveau[k]! > 0 ? niveau[k]! : 1;
    const d = (zahl[k] ? druck[k]! / zahl[k]! : alle) - alle;
    if (d > LOHN_KLASSEN.schwelle) f *= 1 - LOHN_KLASSEN.schritt;
    else if (d < -LOHN_KLASSEN.schwelle) f *= 1 + LOHN_KLASSEN.schritt;
    return mitte[k]! * Math.pow(f / mitte[k]!, 1 - LOHN_KLASSEN.feder);
  });
  const mittel = neu.reduce((a, b) => a + b, 0) / 4;
  return neu.map((x) => x / mittel) as LohnNiveau;
}

/**
 * LOHNHOEHE: das Signal aus den Kadergroessen aller Arbeitgeber (rein): Anteil mit Kader unter `kaderZiel` minus Anteil mit Kader ab `luftAb`. Ohne Klubs 0.
 */
export function lohnHoeheSignal(kader: readonly number[]): number {
  const n = kader.length;
  if (n === 0) return 0;
  let unter = 0;
  let luft = 0;
  for (const k of kader) {
    if (k < LOHN_KLASSEN.kaderZiel) unter++;
    else if (k >= LOHN_KLASSEN.hoehe.luftAb) luft++;
  }
  return (unter - luft) / n;
}

/**
 * LOHNHOEHE nachziehen (einmal je Saison, rein). Innerhalb der Schwelle bleibt die Hoehe, sonst ±`schritt` (multiplikativ, ohne Ober- oder Untergrenze: haelt der Mangel an, sinken die
 * Gehaelter weiter, bis die Kader voll werden).
 */
export function lohnHoeheNachziehen(hoehe: number, signal: number): number {
  const h = Number.isFinite(hoehe) && hoehe > 0 ? hoehe : 1;
  if (!Number.isFinite(signal)) return h;
  if (signal > LOHN_KLASSEN.hoehe.schwelle) return h * (1 - LOHN_KLASSEN.hoehe.schritt);
  if (signal < -LOHN_KLASSEN.hoehe.schwelle) return h * (1 + LOHN_KLASSEN.hoehe.schritt);
  return h;
}

/** Die allgemeine Lohnhoehe dieses Spielstands (Buch `lohnNiveau.hoehe`); ohne Eintrag 1 (heutige Gehaelter), mit Stempel `geldGebiet` die Start-Hoehe der Olympiade. */
export function lohnHoeheVon(gameState: Pick<GameState, "seasonState"> | null | undefined): number {
  const h = gameState?.seasonState?.lohnNiveau?.hoehe;
  if (typeof h === "number" && Number.isFinite(h) && h > 0) return h;
  return gameState && geldGebietWirktFuer(gameState as never) ? LOHN_GEBIET.start.OLY : 1;
}

/** Gilt der Lohn je Gebiet? Nur mit Lohnklassen UND Stempel `lohnGebiet` (nur neue Spiele). EINE Frage fuer alle Rechenstellen. */
export function lohnGebietWirktFuer(gameState: Parameters<typeof lohnKlassenAktivFuer>[0]): boolean {
  return Boolean(gameState) && lohnKlassenAktivFuer(gameState) && lohnGebietAktivFuer(gameState as never);
}

/** Gilt Geld je Gebiet (TV-Vielfache, Aufschlag nach festem Geld, Start-Hoehe)? Nur mit Lohn je Gebiet UND Ausland-Geld UND Stempel `geldGebiet` (nur neue Spiele). EINE Frage fuer alle Rechenstellen. */
export function geldGebietWirktFuer(gameState: Parameters<typeof lohnKlassenAktivFuer>[0]): boolean {
  return Boolean(gameState) && lohnGebietWirktFuer(gameState) && auslandGeldAktivFuer(gameState as never) && geldGebietAktivFuer(gameState as never);
}

/** Die Lohnhoehe eines Gebiets (Buch): Olympiade ist `lohnNiveau.hoehe`, die vier Kontinente stehen in `lohnNiveau.hoeheGebiet`; ohne Eintrag die Start-Hoehe (1, mit `geldGebiet` `LOHN_GEBIET.start`). */
export function lohnGebietHoeheVon(gameState: Pick<GameState, "seasonState"> | null | undefined, gebiet: LohnGebietId): number {
  const start = gameState && geldGebietWirktFuer(gameState as never) ? LOHN_GEBIET.start[gebiet] : 1;
  if (gebiet === "OLY") return lohnHoeheVon(gameState);
  const h = gameState?.seasonState?.lohnNiveau?.hoeheGebiet?.[gebiet];
  return typeof h === "number" && Number.isFinite(h) && h > 0 ? h : start;
}


/** Der Gehaltsboden dieses Spielstands (0,65 oder mit `lohnGebiet` 0,40). */
export function lohnUntenBodenFuer(gameState: Parameters<typeof lohnKlassenAktivFuer>[0]): number {
  return lohnGebietWirktFuer(gameState) ? LOHN_GEBIET.boden : LOHN_UNTEN.boden;
}

/** Das Buch der Niveaus eines Spielstands; ohne Eintrag der Start (die heutige Kurve). */
export function lohnNiveauVon(gameState: Pick<GameState, "seasonState"> | null | undefined): LohnNiveau {
  const buch = gameState?.seasonState?.lohnNiveau;
  // STAR_LOHN: ein Buch aus der alten Rechnung (Topklasse abgesackt) zaehlt nicht.
  if (gameState && starLohnAktivFuer(gameState as never) && !buch?.starLohn) return lohnNiveauStart();
  const n = buch?.niveau;
  if (Array.isArray(n) && n.length === 4 && n.every((x) => Number.isFinite(x) && x > 0)) return [n[0]!, n[1]!, n[2]!, n[3]!];
  return lohnNiveauStart();
}

/** Stuetzstellen, die dieser Spielstand heute verlangt: Lohnklassen (Niveaus aus dem Buch) oder die festen. */
export function gehaltskurveStuetzenFuer(gameState: Pick<GameState, "seasonState" | "season"> | null | undefined): Stuetzen {
  return gameState && lohnKlassenAktivFuer(gameState) ? lohnNiveauStuetzen(lohnNiveauVon(gameState)) : GEHALTSKURVE_STUETZEN;
}

export type GehaltskurveTabelle = {
  /** Marktwerte aufsteigend sortiert. */
  marktwerte: number[];
  /** Normierung n: Summe(Gehalt) / Summe(Gehalt x f). */
  norm: number;
};

/** Perzentil (0 bis 1) eines Marktwerts in der sortierten Liste; Gleichstaende zaehlen halb. */
export function gehaltskurvePerzentil(marktwerteAufsteigend: number[], marktwert: number): number {
  const n = marktwerteAufsteigend.length;
  if (n === 0 || !Number.isFinite(marktwert)) return 0.5;
  let lo = 0;
  let hi = n;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (marktwerteAufsteigend[mid]! < marktwert) lo = mid + 1;
    else hi = mid;
  }
  const kleiner = lo;
  hi = n;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (marktwerteAufsteigend[mid]! <= marktwert) lo = mid + 1;
    else hi = mid;
  }
  const gleich = lo - kleiner;
  return (kleiner + gleich / 2) / n;
}

/** Baut die Tabelle aus (Marktwert, Gehalt)-Paaren. Ohne brauchbare Paare: Normierung 1. */
export function baueGehaltskurveTabelle(spieler: ReadonlyArray<{ marktwert: number; gehalt: number }>, stuetzen: Stuetzen = GEHALTSKURVE_STUETZEN): GehaltskurveTabelle {
  const gueltig = spieler.filter((s) => Number.isFinite(s.marktwert) && s.marktwert > 0);
  const marktwerte = gueltig.map((s) => s.marktwert).sort((a, b) => a - b);
  let summeAlt = 0;
  let summeNeu = 0;
  for (const s of gueltig) {
    if (!Number.isFinite(s.gehalt) || s.gehalt <= 0) continue;
    summeAlt += s.gehalt;
    summeNeu += s.gehalt * gehaltskurveStatusFaktor(gehaltskurvePerzentil(marktwerte, s.marktwert), stuetzen);
  }
  return { marktwerte, norm: summeNeu > 0 ? summeAlt / summeNeu : 1 };
}

/** Faktor (Statusfaktor x Normierung) fuer einen Marktwert; 1 ohne Marktwert. */
export function gehaltskurveFaktorAusTabelle(tabelle: GehaltskurveTabelle, marktwert: number | null | undefined): number {
  if (marktwert == null || !Number.isFinite(marktwert) || marktwert <= 0 || tabelle.marktwerte.length === 0) return 1;
  return gehaltskurveStatusFaktor(gehaltskurvePerzentil(tabelle.marktwerte, marktwert)) * tabelle.norm;
}

// Je Spielerliste gemerkt (die Liste wird bei Aenderungen neu angelegt, also zaehlt die Identitaet): Marktwert, Gehalt, Perzentil-Faktor je Spieler.
type PoolEintrag = { marktwert: number; gehalt: number };
type PoolTabelle = { tabelle: GehaltskurveTabelle; jeId: Map<string, PoolEintrag>; /** Normierung ueber die ganze Liste je Stuetzen-Satz (Lohnklassen aendern die Stuetzen). */ normJeStuetzen: Map<string, number> };
const poolCache = new WeakMap<Player[], PoolTabelle>();
// Normierung ueber die Kader, je Kaderliste und Stuetzen-Satz gemerkt.
const kaderNormCache = new WeakMap<object, Map<string, number>>();

function stuetzenSchluessel(stuetzen: Stuetzen): string {
  return stuetzen === GEHALTSKURVE_STUETZEN ? "fest" : stuetzen.map(([p, f]) => `${p}:${f.toFixed(6)}`).join("|");
}

function poolFuer(spieler: Player[]): PoolTabelle {
  const gemerkt = poolCache.get(spieler);
  if (gemerkt) return gemerkt;
  const jeId = new Map<string, PoolEintrag>();
  for (const player of spieler) {
    const wirtschaft = spielerWirtschaftGemerkt(player);
    jeId.set(player.id, { marktwert: wirtschaft.marketValue ?? Number.NaN, gehalt: wirtschaft.salary ?? Number.NaN });
  }
  const tabelle = baueGehaltskurveTabelle([...jeId.values()]);
  const neu: PoolTabelle = { tabelle, jeId, normJeStuetzen: new Map([["fest", tabelle.norm]]) };
  poolCache.set(spieler, neu);
  return neu;
}

/** Normierung ueber die ganze Liste fuer einen Stuetzen-Satz (die feste ist beim Anlegen schon gerechnet). */
function listenNormFuer(pool: PoolTabelle, stuetzen: Stuetzen): number {
  const schluessel = stuetzenSchluessel(stuetzen);
  const gemerkt = pool.normJeStuetzen.get(schluessel);
  if (gemerkt != null) return gemerkt;
  const norm = baueGehaltskurveTabelle([...pool.jeId.values()], stuetzen).norm;
  pool.normJeStuetzen.set(schluessel, norm);
  return norm;
}

/** Die Tabelle (Perzentile und Normierung ueber die ganze Liste) fuer die Spielerliste eines Spielstands. */
export function gehaltskurveTabelleFuer(spieler: Player[]): GehaltskurveTabelle {
  return poolFuer(spieler).tabelle;
}

/** Mindestbesetzung je Team, ab der die Normierung ueber die Spieler unter Vertrag gerechnet wird. */
export const GEHALTSKURVE_KADER_MINDEST_JE_TEAM = 10;

/** Normierung n ueber die Spieler unter Vertrag (nur mit gefuellten Kadern), sonst die der ganzen Liste. */
function normFuer(gameState: Pick<GameState, "players" | "rosters" | "teams">, pool: PoolTabelle, stuetzen: Stuetzen): number {
  const rosters = gameState.rosters;
  const teams = gameState.teams?.length ?? 0;
  if (!Array.isArray(rosters) || teams === 0 || rosters.length < GEHALTSKURVE_KADER_MINDEST_JE_TEAM * teams) return listenNormFuer(pool, stuetzen);
  const schluessel = stuetzenSchluessel(stuetzen);
  const gemerkt = kaderNormCache.get(rosters)?.get(schluessel);
  if (gemerkt != null) return gemerkt;
  let summeAlt = 0;
  let summeNeu = 0;
  for (const eintrag of rosters) {
    const p = pool.jeId.get(eintrag.playerId);
    if (!p || !Number.isFinite(p.marktwert) || p.marktwert <= 0 || !Number.isFinite(p.gehalt) || p.gehalt <= 0) continue;
    summeAlt += p.gehalt;
    summeNeu += p.gehalt * gehaltskurveStatusFaktor(gehaltskurvePerzentil(pool.tabelle.marktwerte, p.marktwert), stuetzen);
  }
  const norm = summeNeu > 0 ? summeAlt / summeNeu : listenNormFuer(pool, stuetzen);
  const je = kaderNormCache.get(rosters) ?? new Map<string, number>();
  je.set(schluessel, norm);
  kaderNormCache.set(rosters, je);
  return norm;
}

/** Die Normierung, mit der `gehaltskurveFaktorFuer` in diesem Stand rechnet (1 ohne Kurve). Nur zum Lesen fuer die Draft-Anzeige. */
export function gehaltskurveNormFuer(
  gameState: Pick<GameState, "players" | "seasonState" | "season"> & Partial<Pick<GameState, "rosters" | "teams">>,
): number {
  if (!(gehaltskurveAktivFuer(gameState) || lohnKlassenAktivFuer(gameState)) || !gameState.players?.length) return 1;
  return normFuer(gameState as Pick<GameState, "players" | "rosters" | "teams">, poolFuer(gameState.players), gehaltskurveStuetzenFuer(gameState));
}

/** STAR_LOHN: die Topklasse wird wieder teurer, dafuer alle Vertraege 7 % guenstiger, damit die Ligasumme nicht steigt (am S11-Stand gemessen). */
export const STAR_LOHN_AUSGLEICH = 0.93;

/**
 * DER FAKTOR FUER EINEN NEUEN VERTRAG. 1, solange beide Stempel (`gehaltskurve`, `lohnKlassen`) alt sind oder die Notbremse greift; dazu immer das Lohnwachstum (`lohnWachstum`).
 * Mit `lohnKlassen` neu stehen die Niveaus der vier Leistungsklassen an der Stelle der festen Stuetzstellen (Schritt 4); sonst die Kurve vom 19.12.
 * Gezeigt = gebucht: Vorschau, KI-Kauf, Draft und Verlaengerung rufen alle diese eine Funktion.
 */
export function gehaltskurveFaktorFuer(
  gameState: Pick<GameState, "players" | "seasonState" | "season"> & Partial<Pick<GameState, "rosters" | "teams">> | null | undefined,
  player: Player | null | undefined,
): number {
  if (!gameState || !player) return 1;
  // LEISTUNGS-GEHALT (28.12., Stempel `leistungsGehaltRegel`): Leistungstraeger verlangen mehr, die anderen weniger (ohne Regel 1).
  const ausgleich = starLohnAktivFuer(gameState as never) && lohnKlassenAktivFuer(gameState) ? STAR_LOHN_AUSGLEICH : 1;
  return gehaltskurveFaktorOhneLeistungFuer(gameState, player) * leistungsGehaltFaktorFuer(gameState, player.id) * ausgleich;
}

/** Die Kurve allein (ohne Leistungsaufschlag): Gewicht fuer den Ausgleich des Leistungs-Gehalts. */
export function gehaltskurveFaktorOhneLeistungFuer(
  gameState: Pick<GameState, "players" | "seasonState" | "season"> & Partial<Pick<GameState, "rosters" | "teams">> | null | undefined,
  player: Player | null | undefined,
): number {
  if (!gameState || !player) return 1;
  // Im Spieltagsabschluss je Spielstand und Spieler einmal: 40 KI-Teams fragen dieselben Spieler.
  return gemerktJe("gehaltskurve-faktor", gameState, player, () => gehaltskurveFaktorRoh(gameState, player));
}

function gehaltskurveFaktorRoh(
  gameState: Pick<GameState, "players" | "seasonState" | "season"> & Partial<Pick<GameState, "rosters" | "teams">>,
  player: Player,
): number {
  // LEICHTES WACHSTUM (Stempel `lohnWachstum`, 24.12.): die Lohnhoehe neuer Vertraege, auch ohne Kurve.
  const wachstum = lohnWachstumFaktorFuer(gameState);
  if (!(gehaltskurveAktivFuer(gameState) || lohnKlassenAktivFuer(gameState))) return wachstum;
  const liste = gameState.players;
  if (!Array.isArray(liste) || liste.length === 0) return 1;
  const pool = poolFuer(liste);
  const marktwert = pool.jeId.get(player.id)?.marktwert ?? resolvePlayerEconomyContract({ player }).marketValue;
  if (marktwert == null || !Number.isFinite(marktwert) || marktwert <= 0) return 1;
  const stuetzen = gehaltskurveStuetzenFuer(gameState);
  const norm = normFuer(gameState as Pick<GameState, "players" | "rosters" | "teams">, pool, stuetzen);
  // Die Normierung haelt die Summe der Gehaelter gleich (nur die Form), die allgemeine Hoehe kommt vom weichen Regler (nur mit Lohnklassen, sonst 1).
  const hoehe = lohnKlassenAktivFuer(gameState) ? lohnHoeheVon(gameState) : 1;
  const unten = lohnUntenAktivFuer(gameState) ? lohnUntenFaktor(marktwert, lohnUntenBodenFuer(gameState)) : 1;
  return gehaltskurveStatusFaktor(gehaltskurvePerzentil(pool.tabelle.marktwerte, marktwert), stuetzen) * norm * hoehe * unten * wachstum;
}

/**
 * Faktor der Lohnklassen RELATIV zum Start (heutige Kurve) fuer einen Marktwert: `f_jetzt(p) / f_start(p)` mal die allgemeine Lohnhoehe. Das ist, was die Auslandsklubs bekommen (Schritt 4: dieselbe Kurve,
 * ihre Gehaelter folgen den Niveaus, ohne eigene Normierung). 1 mit alten Lohnklassen. Rein, gemerkt je Spielerliste.
 */
export function lohnKlassenRelativFuer(gameState: Pick<GameState, "players" | "seasonState" | "season"> | null | undefined): ((marktwert: number, kontinent?: KontinentId) => number) | null {
  // LEICHTES WACHSTUM: die Auslandsklubs zahlen neue Vertraege mit derselben Stufe wie wir, auch ohne Lohnklassen.
  const wachstum = lohnWachstumFaktorFuer(gameState);
  if (!gameState || !lohnKlassenAktivFuer(gameState) || !Array.isArray(gameState.players) || gameState.players.length === 0) return wachstum !== 1 ? () => wachstum : null;
  const marktwerte = poolFuer(gameState.players).tabelle.marktwerte;
  const jetzt = lohnNiveauStuetzen(lohnNiveauVon(gameState));
  const start = lohnNiveauStuetzen(lohnNiveauStart());
  const hoehe = lohnHoeheVon(gameState);
  const untenAktiv = lohnUntenAktivFuer(gameState);
  const gebiet = lohnGebietWirktFuer(gameState);
  const geldGebiet = geldGebietWirktFuer(gameState);
  const boden = lohnUntenBodenFuer(gameState);
  return (marktwert, kontinent) => {
    const p = gehaltskurvePerzentil(marktwerte, marktwert);
    // Mit `lohnGebiet` und Kontinent: die Hoehe des Kontinents (eigener Regler) mal Aufschlag nach Geld; sonst die allgemeine Hoehe.
    const hoeheHier = gebiet && kontinent ? lohnGebietHoeheVon(gameState, kontinent) * lohnGebietAufschlag(kontinent, geldGebiet, geldVerteilungAktivFuer(gameState)) : hoehe;
    return (gehaltskurveStatusFaktor(p, jetzt) / gehaltskurveStatusFaktor(p, start)) * hoeheHier * (untenAktiv ? lohnUntenFaktor(marktwert, boden) : 1) * wachstum;
  };
}
