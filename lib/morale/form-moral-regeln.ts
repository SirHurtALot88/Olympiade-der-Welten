/**
 * REGELSTAND VON FORM + MORAL + FARBREGEL (18.11., Review-Befund 3).
 *
 * Die Schalter stehen in Umgebungsvariablen des SERVERS; im Browser-Bundle gibt es kein `OLY_*`.
 * Wer serverseitig abschaltet, darf die Anzeige im Browser nicht falsch lassen. Deshalb liest der
 * Server den Regelstand EINMAL (`resolveFormMoralRegeln`), legt ihn in den Lineup-Kontext
 * (`LegacyLineupLoadedContext.formMoralRegeln`) und jede Anzeige/lokale Vorschau liest ihn von dort
 * (`regeln`-Parameter der Rechenfunktionen). Fehlt er (alter Kontext), gilt der Schalterstand der
 * Umgebung bzw. im Browser der Standard.
 */
import { FARBREGEL_PM, FARBREGEL_PM_PLUSMINUS, FARBREGEL_SCHMAL, FARBREGEL_STAERKE, FARBREGEL_STAERKE_PLUSMINUS, isFormkartenFarbregelEnabled, resolveFormkartenFarbregel, type FormkartenFarbregel } from "@/lib/lineups/formkarten-farbregel";
import { formkartenPlusMinusFuer, type FormkartenRegelQuelle } from "@/lib/resolve/formkarten-regel";
import { formkartenStaerkeFuer } from "@/lib/resolve/formkarten-staerke";
import { isFormMoralEnabled, resolveFormMoralDosisPct } from "@/lib/morale/form-moral-modifikator";

export type FormMoralRegeln = {
  /** Form wird fortgeschrieben und wirkt; Moral skaliert die Arena-Eignung. */
  formMoral: boolean;
  /** Prozent Eignung je Form-Stufe. */
  dosisPct: number;
  /** Kartenregel: "neu" (PM), "schmal" oder "alt" (x2 fuer alle). */
  farbregel: "neu" | "schmal" | "alt";
  /** Plus/Minus-Karten (22.11., Saison-Stempel `formkartenRegel`): Gegenfarbe wirkt mit. Fehlt = aus (bit-identisch zu vorher). */
  plusMinus?: boolean;
  /** Kartenstärke „voll“ (16.12., Stempel `formkartenStaerke`): +4 gibt +4 Eignung, +8 bei passender Disziplinfarbe. Fehlt = halber Wert wie seit 18.11. */
  staerke?: boolean;
};

/**
 * `gameState`: der Spielstand, dessen Saison-Stempel `formkartenRegel` die Plus/Minus-Regel bestimmt (22.11.). Ohne
 * Spielstand gilt die Regel von 18.11. Die Umgebungsvariable `OLY_FORMKARTEN_PLUSMINUS` wirkt nur beim Stempeln.
 */
export function resolveFormMoralRegeln(
  env?: Record<string, string | undefined>,
  gameState?: (FormkartenRegelQuelle & Parameters<typeof formkartenStaerkeFuer>[0]) | null,
  /** Spieltag, dessen Stärke-Stempel gilt (ohne: der zuletzt gültige Wechsel). */
  matchdayId?: string | null,
): FormMoralRegeln {
  const farbregel = !isFormkartenFarbregelEnabled(env)
    ? "alt"
    : resolveFormkartenFarbregel(env) === FARBREGEL_SCHMAL
      ? "schmal"
      : "neu";
  const basis: FormMoralRegeln = { formMoral: isFormMoralEnabled(env), dosisPct: resolveFormMoralDosisPct(env), farbregel };
  const plusMinus = farbregel === "neu" && formkartenPlusMinusFuer(gameState);
  const staerke = farbregel === "neu" && Boolean(gameState) && formkartenStaerkeFuer(gameState, matchdayId) === "neu";
  return { ...basis, ...(plusMinus ? { plusMinus: true } : {}), ...(staerke ? { staerke: true } : {}) };
}

/** Regel-Objekt fuer `calculateFormModifierForSide({ farbregel })`: `null` = alte Regel. */
export function farbregelAusRegeln(regeln: FormMoralRegeln | null | undefined): FormkartenFarbregel | null | undefined {
  if (!regeln) return undefined;
  if (regeln.farbregel === "alt") return null;
  if (regeln.farbregel === "schmal") return FARBREGEL_SCHMAL;
  if (regeln.staerke) return regeln.plusMinus ? FARBREGEL_STAERKE_PLUSMINUS : FARBREGEL_STAERKE;
  return regeln.plusMinus ? FARBREGEL_PM_PLUSMINUS : FARBREGEL_PM;
}
