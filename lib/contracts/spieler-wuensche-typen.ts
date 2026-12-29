/** Typen der Wünsche zwischen Spielstand-Anschluss und Verhandlung (Browser-tauglich). */
import type { Wunsch } from "@/lib/contracts/spieler-wuensche";
import type { KaderRolle } from "@/lib/data/olyDataTypes";

export type WunschKontext = {
  alter: number | null;
  /** Rolle, die er in diesem Kader erwartet; `null`, wo es keine Zusagen gibt. */
  erwartet: KaderRolle | null;
  unzufrieden: boolean;
  /** Was er heute verdient, und ob seine Karriere abwärts geht (Untergrenze). */
  gehaltHeute: number;
  laesstNach: boolean;
  /** Kürzeste jetzt zulässige Laufzeit. */
  kuerzesteLaufzeit: number;
  angebot: { rolle: KaderRolle | null; praemie: boolean; ausstieg: boolean; tabellenPlatz: number | null };
  /** Faktor (< 1), mit dem die Zusage schon über die Vertragspunkte verbilligt hat: der Wunsch zählt nur darüber hinaus. */
  punkteRabatt: { rolle?: number; praemie?: number; ausstieg?: number };
};

export type WunschErgebnis = {
  liste: Array<Wunsch & { erfuellt: boolean }>;
  /** Forderung ohne Bleibewillen und Wünsche. */
  ohne: number;
  /** Die Forderung, wie sie ohne die Regel wäre (misst die Stimmung). */
  heute: number;
  bleibeAnteil: number;
  wunschAnteil: number;
  bleibeBetrag: number;
  /** Seine Forderung (mit Gehaltsboden, falls der greift). */
  ergebnis: number;
  /** Die Untergrenze hat gegriffen. */
  untergrenze: boolean;
  bleibeTitel: string | null;
  bleibeGruende: string[];
  bleibtNichtWeil: "unzufrieden" | "angefressen" | "passt_nicht" | "kein_grund" | null;
};
