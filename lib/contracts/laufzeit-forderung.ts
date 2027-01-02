/**
 * LAUFZEIT ALS FORDERUNG (Chris 28.11., docs/design/verhandlungsfenster-laufzeit-28-11.md).
 *
 * Chris: „bei verlängerungen ist es zu einfach wenn der spieler 2 seasons unbedingt will … ne ich will mindestens 2 seasons oder raus …
 * dann muss man schon einiges mehr bieten oder ihn zum aktuellen VK gehen lassen“.
 *
 * Bis hierhin war die Wunschlaufzeit nur ein Rabatt-Signal: wer daneben lag, zahlte hoechstens 6-7,5 % mehr (`buildPlayerContractPreference`)
 * und bekam ein Konditionen-Gegenangebot, das man mit dem Geldregler ueberbieten konnte. Jetzt hat jeder Spieler eine echte Forderung:
 *
 *   Wunschlaufzeit   seine Ideallaufzeit (`idealLength`, unveraendert)
 *   Mindestlaufzeit  darunter wird es teuer; MEHR ALS EINE Saison darunter lehnt er ab („mindestens X Saisons oder ich gehe“)
 *   Hoechstlaufzeit  darueber kostet jede Saison einen kleineren Aufschlag (Bindung gegen seinen Willen)
 *
 * Das Fenster kommt aus dem bestehenden Wunschprofil (kurz 1-2, mittel 2-4, lang 3-5) und wird nach der FESTIGKEIT des Spielers enger oder
 * weiter: Spieler mit hohem Wert und guter Leistung bestehen eher auf ihrer Laenge, schwache sind flexibel.
 *
 *   Festigkeit < 0,35  flexibel: Fenster eine Saison weiter (Mindest − 1, Hoechst + 1)
 *   0,35 bis < 0,70    normal:   Fenster aus dem Wunschprofil
 *   ab 0,70            fest:     hoechstens eine Saison um die Wunschlaufzeit (Mindest >= Wunsch − 1, Hoechst <= Wunsch + 1)
 *
 * Aufschlag auf die Gehaltsforderung (ergaenzt den bestehenden Rabatt nach Wunschlaufzeit, ersetzt ihn nicht):
 *
 *   eine Saison unter der Mindestlaufzeit   +15 % bis +25 % (15 % + 10 % x Festigkeit)
 *   je Saison ueber der Hoechstlaufzeit      +4 % bis +8 %  (4 % + 4 % x Festigkeit)
 *   zwei und mehr Saisons darunter           Ablehnung, kein Geldbetrag rettet das
 *
 * Kalibrierung (Abschnitt 3 der Doku): 15-25 % liegt deutlich ueber dem alten Mismatch-Aufschlag (6-7,5 %) und ueber dem Spielraum des
 * Geldreglers (Absage-Schwelle ~0,85, Zusage ~1,0 der Forderung) — „einiges mehr bieten“. Der bestehende Laufzeit-Rabatt macht kurze
 * Vertraege je Saison ohnehin teurer; der Aufschlag kommt obendrauf (am Live-Abbild: eine Saison statt zwei kostet so 30-40 % mehr je
 * Saison statt 10-15 %). Ueberlaenge kostet weniger, weil mehr Sicherheit dem Spieler auch etwas bringt.
 *
 * TENDENZ (20.12., `laufzeit-tendenz.ts`, Stempel `laufzeitTendenz`): mit `fenster.tendenz` gibt es keine harte Ablehnung mehr; jede Saison unter der
 * Mindestlaufzeit kostet denselben Aufschlag, und Fit und Teamruf verschieben das Fenster und skalieren den Aufschlag.
 *
 * REIN: keine Spielstand-Lesung (die steht in `laufzeit-forderung-spielstand.ts`). Mensch und KI rufen dieselbe Funktion.
 */
import { laufzeitTendenzGrund, type LaufzeitTendenzInfo } from "@/lib/contracts/laufzeit-tendenz";
import { laufzeitKlammerText } from "@/lib/contracts/vertragsende";
import type { GameState } from "@/lib/data/olyDataTypes";

export const LAUFZEIT_FORDERUNG = {
  /** Unter dieser Festigkeit ist der Spieler flexibel (Fenster eine Saison weiter). */
  FLEXIBEL_UNTER: 0.35,
  /** Ab dieser Festigkeit besteht er auf seiner Laenge (hoechstens eine Saison Abweichung). */
  FEST_AB: 0.7,
  /** Aufschlag fuer eine Saison unter der Mindestlaufzeit: Grundwert plus Festigkeit x Zusatz (15..25 %). */
  UNTER_GRUND: 0.15,
  UNTER_FEST: 0.1,
  /** Aufschlag je Saison ueber der Hoechstlaufzeit: Grundwert plus Festigkeit x Zusatz (4..8 %). */
  UEBER_GRUND: 0.04,
  UEBER_FEST: 0.04,
  /** Ab so vielen Saisons unter der Mindestlaufzeit lehnt er ab. */
  ABLEHNUNG_AB: 2,
  LAUFZEIT_MIN: 1,
  LAUFZEIT_MAX: 5,
  /** Stempel `angebotsRegel`: Aufschlag je Saison über der WUNSCHLÄNGE, Talent, Charakter; Nachlass auf die Wunschlänge. */
  LANG_JE_SAISON: 0.08,
  LANG_TALENT: 0.1,
  LANG_GIERIG_PLUS: 0.04,
  LANG_LOYAL_MINUS: 0.03,
  WUNSCH_NACHLASS: 0.05,
} as const;

/** Das Wunschprofil, aus dem das Fenster abgeleitet wird (Teilmenge von `PlayerContractPreference`). */
export type LaufzeitWunschprofil = {
  idealLength: number;
  preferredMinLength: number;
  preferredMaxLength: number;
};

export type LaufzeitHaltung = "flexibel" | "normal" | "fest";

export type LaufzeitFenster = {
  wunsch: number;
  mindest: number;
  hoechst: number;
  festigkeit: number;
  haltung: LaufzeitHaltung;
  /** Gesetzt, wenn der Stempel `laufzeitTendenz` gilt: keine harte Ablehnung, Fit und Teamruf wirken (siehe `laufzeit-tendenz.ts`). */
  tendenz?: LaufzeitTendenzInfo;
  /** Stempel `alterLaufzeitRegel`: Faktor auf die Forderung je Laufzeit 1..5 (Schnitt der Vertragsjahre nach dem Altersverlauf). */
  alterPreis?: readonly number[];
  /** Stempel `alterLaufzeitRegel`: ein Star. Unter seiner Forderung unterschreibt er nur 1 bis 2 Saisons. */
  star?: boolean;
  /** Stempel `angebotsRegel`: Aufschlag je Saison über dem Wunsch (statt je Saison über der Höchstlaufzeit), Wunsch −5 %. */
  langJeSaison?: number;
  /** Stempel `starLohn`: ein selbstbewusstes Talent unterschreibt nie laenger als das, egal was es kostet. */
  nieUeber?: number;
};

export type LaufzeitBewertung = LaufzeitFenster & {
  laufzeit: number;
  /** Saisons unter der Mindestlaufzeit (0 = im Fenster oder darueber). */
  unter: number;
  /** Saisons ueber der Hoechstlaufzeit. */
  ueber: number;
  /** Aufschlag auf die Gehaltsforderung als Anteil (0,2 = +20 %). Bei Ablehnung der Aufschlag einer Saison darunter (nur Anzeige). */
  aufschlagPct: number;
  /** Mehr als eine Saison unter der Mindestlaufzeit: er lehnt ab. */
  abgelehnt: boolean;
  /** Alters-Faktor dieser Laufzeit (1 ohne Regel). */
  alterFaktor: number;
};

function begrenze(x: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, x));
}

function ganz(x: number, ersatz: number): number {
  return typeof x === "number" && Number.isFinite(x) ? Math.round(x) : ersatz;
}

/**
 * Festigkeit 0..1 aus Marktwert-Perzentil in der Liga (0 = billigster, 1 = teuerster Spieler mit Vertrag) und Leistung im Marktwert-Bracket
 * (1 = wie fuer seinen Marktwert erwartet, 0,65..1,65 wie `bracketLeistungsFaktor`). Wert zaehlt 60 %, Leistung 40 %.
 */
export function laufzeitFestigkeit(input: { mwPerzentil?: number | null; leistungsFaktor?: number | null }): number {
  const p = begrenze(typeof input.mwPerzentil === "number" && Number.isFinite(input.mwPerzentil) ? input.mwPerzentil : 0.5, 0, 1);
  const f = typeof input.leistungsFaktor === "number" && Number.isFinite(input.leistungsFaktor) ? input.leistungsFaktor : 1;
  // 0,8 x erwartet = 0, 1,4 x erwartet = 1; „wie erwartet“ = 0,33.
  const l = begrenze((f - 0.8) / 0.6, 0, 1);
  return Math.round(begrenze(0.6 * p + 0.4 * l, 0, 1) * 1000) / 1000;
}

/** Mindest-, Wunsch- und Hoechstlaufzeit eines Spielers aus Wunschprofil und Festigkeit. */
export function laufzeitFenster(profil: LaufzeitWunschprofil, festigkeit: number, tendenz?: LaufzeitTendenzInfo | null): LaufzeitFenster {
  const { LAUFZEIT_MIN: MIN, LAUFZEIT_MAX: MAX } = LAUFZEIT_FORDERUNG;
  const fest = begrenze(typeof festigkeit === "number" && Number.isFinite(festigkeit) ? festigkeit : 0.5, 0, 1);
  const wunsch = begrenze(ganz(profil.idealLength, 2), MIN, MAX);
  let mindest = begrenze(ganz(profil.preferredMinLength, 1), MIN, MAX);
  let hoechst = begrenze(ganz(profil.preferredMaxLength, MAX), MIN, MAX);
  let haltung: LaufzeitHaltung = "normal";
  if (fest < LAUFZEIT_FORDERUNG.FLEXIBEL_UNTER) {
    haltung = "flexibel";
    mindest = Math.max(MIN, mindest - 1);
    hoechst = Math.min(MAX, hoechst + 1);
  } else if (fest >= LAUFZEIT_FORDERUNG.FEST_AB) {
    haltung = "fest";
    mindest = Math.max(mindest, wunsch - 1);
    hoechst = Math.min(hoechst, wunsch + 1);
  }
  let wunschNeu = wunsch;
  if (tendenz) {
    // TENDENZ: ein cooles Team macht ihn nachgiebiger (Mindest tiefer), ein schlechtes Umfeld kurzsichtiger (Wunsch und Hoechst tiefer).
    mindest = Math.max(MIN, mindest - tendenz.mindestMinus);
    wunschNeu = Math.max(MIN, wunsch - tendenz.wunschMinus);
    hoechst = Math.max(MIN, hoechst - tendenz.wunschMinus);
  }
  // Die Wunschlaufzeit liegt immer im Fenster.
  mindest = Math.min(mindest, wunschNeu);
  hoechst = Math.max(hoechst, wunschNeu);
  return { wunsch: wunschNeu, mindest, hoechst, festigkeit: fest, haltung, ...(tendenz ? { tendenz } : {}) };
}

/** Aufschlag und Ablehnung fuer eine angebotene Laufzeit. */
export function bewerteLaufzeit(fenster: LaufzeitFenster, laufzeit: number): LaufzeitBewertung {
  const l = begrenze(ganz(laufzeit, fenster.wunsch), LAUFZEIT_FORDERUNG.LAUFZEIT_MIN, LAUFZEIT_FORDERUNG.LAUFZEIT_MAX);
  const unter = Math.max(0, fenster.mindest - l);
  const lang = fenster.langJeSaison;
  const ueber = Math.max(0, l - (lang != null ? fenster.wunsch : fenster.hoechst));
  const proUnter = LAUFZEIT_FORDERUNG.UNTER_GRUND + LAUFZEIT_FORDERUNG.UNTER_FEST * fenster.festigkeit;
  const proUeber = lang ?? LAUFZEIT_FORDERUNG.UEBER_GRUND + LAUFZEIT_FORDERUNG.UEBER_FEST * fenster.festigkeit;
  // TENDENZ: nie eine harte Ablehnung; jede Saison darunter zaehlt, der Aufschlag skaliert mit der Anziehung des Teams.
  const tendenz = fenster.tendenz ?? null;
  const abgelehnt = (fenster.nieUeber != null && l > fenster.nieUeber) || (tendenz ? false : unter >= LAUFZEIT_FORDERUNG.ABLEHNUNG_AB);
  const faktor = tendenz ? tendenz.aufschlagFaktor : 1;
  const aufschlagPct = (tendenz ? (unter > 0 ? unter * proUnter : ueber * proUeber) * faktor : unter > 0 ? proUnter : ueber * proUeber);
  const wunschNachlass = lang != null && unter === 0 && l === fenster.wunsch ? LAUFZEIT_FORDERUNG.WUNSCH_NACHLASS : 0;
  return { ...fenster, laufzeit: l, unter, ueber, aufschlagPct: Math.round((aufschlagPct - wunschNachlass) * 10000) / 10000, abgelehnt, alterFaktor: fenster.alterPreis?.[l - 1] ?? 1 };
}

/** Gehaltsfaktor der Forderung ((1 + Aufschlag) x Alters-Faktor). Bei Ablehnung ebenfalls der Faktor einer Saison darunter (die Zahl steht nur zur Anzeige). */
export function laufzeitForderungsFaktor(fenster: LaufzeitFenster | null | undefined, laufzeit: number): number {
  if (!fenster) return 1;
  const b = bewerteLaufzeit(fenster, laufzeit);
  return (1 + b.aufschlagPct) * b.alterFaktor;
}

/**
 * Bietet die KI diese Laufzeit an? Ohne Tendenz: wenn er sie nicht ablehnt. MIT Tendenz (keine harte Ablehnung mehr) behaelt die KI ihre alte
 * Grenze, hoechstens eine Saison unter der Mindestlaufzeit: sie rechnet nach Preis und soll nicht ohne Not +30 % und mehr zahlen. Fuer den
 * Menschen gilt die Grenze nicht, er darf mit mehr Geld ueberstimmen. Die Mindestlaufzeit selbst haengt mit Tendenz an Fit und Teamruf.
 */
export function kiBietetLaufzeit(fenster: LaufzeitFenster, laufzeit: number): boolean {
  const b = bewerteLaufzeit(fenster, laufzeit);
  return !b.abgelehnt && b.unter < LAUFZEIT_FORDERUNG.ABLEHNUNG_AB;
}

/** Laufzeiten 1..5, die der Spieler unterschreibt (nicht abgelehnt) und die die KI anbietet. Ohne Fenster: alle. */
export function annehmbareLaufzeiten(fenster: LaufzeitFenster | null | undefined, laufzeiten: readonly number[] = [1, 2, 3, 4, 5]): number[] {
  if (!fenster) return [...laufzeiten];
  return laufzeiten.filter((l) => kiBietetLaufzeit(fenster, l));
}

/**
 * Die naechste Laufzeit, die er unterschreibt, ausgehend von `laufzeit` (fuer KI-Pfade, die eine Laufzeit von aussen bekommen, z. B. die
 * Moral-Grenze oder die alte Empfehlung): zuerst laenger bis zur Mindestlaufzeit − 1, dann bleibt es. `erlaubt` filtert (Moral, Kasse).
 * Gibt `null` zurueck, wenn keine erlaubte Laufzeit annehmbar ist.
 */
export function naechsteAnnehmbareLaufzeit(
  fenster: LaufzeitFenster | null | undefined,
  laufzeit: number,
  erlaubt: (l: number) => boolean = () => true,
): number | null {
  if (!fenster) return erlaubt(laufzeit) ? laufzeit : null;
  if (kiBietetLaufzeit(fenster, laufzeit) && erlaubt(laufzeit)) return laufzeit;
  for (let l = laufzeit + 1; l <= LAUFZEIT_FORDERUNG.LAUFZEIT_MAX; l += 1) {
    if (kiBietetLaufzeit(fenster, l) && erlaubt(l)) return l;
  }
  for (let l = laufzeit - 1; l >= LAUFZEIT_FORDERUNG.LAUFZEIT_MIN; l -= 1) {
    if (kiBietetLaufzeit(fenster, l) && erlaubt(l)) return l;
  }
  return null;
}

/** Satz fuer die Anzeige („will mindestens 3 Saisons oder geht“). */
export function laufzeitForderungSatz(
  b: Pick<LaufzeitBewertung, "mindest" | "wunsch" | "hoechst" | "abgelehnt" | "unter" | "ueber" | "aufschlagPct" | "tendenz" | "nieUeber"> & { alterFaktor?: number; langJeSaison?: number },
  /** Mit Spielstand steht hinter jeder Länge das Vertragsende. */
  gameState?: Pick<GameState, "season" | "gamePhase"> | null,
): string {
  const s = (n: number) => laufzeitKlammerText(gameState, n);
  // TENDENZ: kein „oder geht“, nur ein Preis; der Grund (Fit, Teamruf) steht dahinter.
  const grund = laufzeitTendenzGrund(b.tendenz);
  const alter = b.alterFaktor ?? 1;
  const alterSatz =
    Math.abs(alter - 1) < 0.02 ? "" : alter < 1 ? ` Im Schnitt der Jahre ist er weniger wert: ${Math.round((alter - 1) * 100)} %.` : ` Er legt in diesen Jahren noch zu: +${Math.round((alter - 1) * 100)} %.`;
  const mit = (satz: string) => `${grund ? `${satz} ${grund}` : satz}${alterSatz}`;
  if (b.abgelehnt && b.nieUeber != null && b.unter === 0) return `Glaubt an seinen Durchbruch und bindet sich höchstens ${s(b.nieUeber)}.`;
  if (b.abgelehnt) return `Will mindestens ${s(b.mindest)} oder geht.`;
  if (b.unter > 0) {
    return mit(
      b.tendenz
        ? `Er will eher ${s(b.mindest)} oder mehr: +${Math.round(b.aufschlagPct * 100)} % auf die Forderung, mit mehr Geld überstimmst du ihn.`
        : `Unter der Mindestlaufzeit (${s(b.mindest)}): +${Math.round(b.aufschlagPct * 100)} % auf die Forderung.`,
    );
  }
  if (b.ueber > 0 && b.langJeSaison != null) return mit(`Länger als gewünscht (Wunsch ${s(b.wunsch)}): +${Math.round(b.aufschlagPct * 100)} % auf die Forderung.`);
  if (b.aufschlagPct < 0) return mit(`Genau die Wunschlänge: ${Math.round(b.aufschlagPct * 100)} % auf die Forderung.`);
  if (b.ueber > 0) return mit(`Länger als gewünscht (höchstens ${s(b.hoechst)}): +${Math.round(b.aufschlagPct * 100)} % auf die Forderung.`);
  return mit(gameState ? `Im Fenster ${b.mindest} bis ${s(b.hoechst)}, am liebsten ${s(b.wunsch)}.` : `Im Fenster ${b.mindest}–${b.hoechst} Saisons (Wunsch ${b.wunsch}).`);
}
