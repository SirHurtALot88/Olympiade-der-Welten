/**
 * HANDGELD UND WUNSCHLAUFZEIT JE STAERKE (Scheibe H1, 19.12., Stempel `handgeldRegel`, Doku `docs/regeln/handgeld.md`,
 * Konzept `transferwelt/gesamtkonzept.md` Abschnitt 6 und 18, Frage 20).
 *
 * REIN: keine Spielstand-Lesung, kein Stempel. Der Stempel entscheidet in `lib/contracts/handgeld-spielstand.ts`.
 *
 * HANDGELD: einmalig, bei Unterschrift sofort aus der Kasse faellig (nie in Raten), Anteil am Jahresgehalt nach Marktklasse:
 *   Superstar 60 %, Star 40 %, Core 20 %, Depth/Backup/Reserve 0 %.
 * Es ist versunken (nicht Teil der Ablöse) und laeuft durch die Vorstands-Freigabe. Gegen das Schlupfloch „Gehalt in Handgeld
 * verschieben" zaehlt es ueber die VERTRAGSLAUFZEIT verteilt zur Apron-Basis (Frage 20): Handgeld ÷ Laufzeit je Saison.
 *
 * MARKTKLASSE: Perzentil des Marktwerts in der Liga, mit den Schwellen der bestehenden Marktklassen (`MARKET_BRACKET_DEFINITIONS`:
 * Superstar ab 0,97, Star ab 0,87, Core ab 0,64), damit Handgeld, KI-Planer und Anzeige dieselben Stufen meinen.
 *
 * WUNSCHLAUFZEIT JE STAERKE (Konzept Abschnitt 6: „Stars wollen 3 bis 5 Jahre, schwache kurz"): das Wunschprofil des Spielers
 * (Traits, Vorliebe) wird nach der Marktklasse verschoben, bevor das Laufzeit-Fenster der Forderung daraus entsteht
 * (`laufzeitFensterFuer`). Die Tabelle `WUNSCH_NACH_KLASSE` ist die EINZIGE Stelle, die diese Richtung festlegt.
 */
import { MARKET_BRACKET_DEFINITIONS, type MarketBracketLane } from "@/lib/ai/market-pick-engine/market-brackets";
import type { RosterEntry } from "@/lib/data/olyDataTypes";
import type { LaufzeitWunschprofil } from "@/lib/contracts/laufzeit-forderung";

export type HandgeldKlasse = "superstar" | "star" | "core" | "darunter";

/** Anteil des Jahresgehalts je Marktklasse (Chris 18.12., Stufen 0/20/40/60 %). */
export const HANDGELD_ANTEIL: Record<HandgeldKlasse, number> = {
  superstar: 0.6,
  star: 0.4,
  core: 0.2,
  darunter: 0,
};

export const HANDGELD_KLASSE_LABEL: Record<HandgeldKlasse, string> = {
  superstar: "Superstar",
  star: "Star",
  core: "Core",
  darunter: "Rotation",
};

const SCHWELLE = (lane: MarketBracketLane): number => MARKET_BRACKET_DEFINITIONS.find((d) => d.lane === lane)?.minPercentile ?? 1;

/** Marktklasse aus dem Marktwert-Perzentil (0 bis 1). */
export function handgeldKlasseFuer(perzentil: number): HandgeldKlasse {
  const p = Number.isFinite(perzentil) ? perzentil : 0;
  if (p >= SCHWELLE("superstar")) return "superstar";
  if (p >= SCHWELLE("star")) return "star";
  if (p >= SCHWELLE("core")) return "core";
  return "darunter";
}

export type HandgeldInfo = {
  klasse: HandgeldKlasse;
  /** Anteil am Jahresgehalt (0,4 = 40 %). */
  anteil: number;
  /** Das verhandelte Jahresgehalt, auf dem es beruht. */
  jahresgehalt: number;
  /** Laufzeit in Saisons, ueber die es zur Apron-Basis verteilt wird. */
  laufzeit: number;
  /** Einmalig faellig bei Unterschrift (C). */
  betrag: number;
  /** Zur Apron-Basis je Saison (Betrag ÷ Laufzeit). */
  proJahr: number;
  /** EXTRA-HANDGELD (Stempel `handgeldAufschlag`): freiwilliger Teil von `betrag` (0 ohne Aufschlag). */
  aufschlag: number;
};

const r2 = (x: number) => Math.round(x * 100) / 100;

/** Handgeld eines Vertrags. Ohne brauchbares Gehalt oder Laufzeit: Betrag 0. */
export function berechneHandgeld(input: { perzentil: number; jahresgehalt: number | null | undefined; laufzeit: number; aufschlag?: number | null }): HandgeldInfo { // @stellschraube transfer.handgeld
  const klasse = handgeldKlasseFuer(input.perzentil);
  const anteil = HANDGELD_ANTEIL[klasse];
  const gehalt = typeof input.jahresgehalt === "number" && Number.isFinite(input.jahresgehalt) && input.jahresgehalt > 0 ? input.jahresgehalt : 0;
  const laufzeit = Math.max(1, Math.round(Number.isFinite(input.laufzeit) ? input.laufzeit : 1));
  const aufschlag = typeof input.aufschlag === "number" && Number.isFinite(input.aufschlag) && input.aufschlag > 0 ? r2(input.aufschlag) : 0;
  const betrag = r2(gehalt * anteil + aufschlag);
  return { klasse, anteil, jahresgehalt: r2(gehalt), laufzeit, betrag, proJahr: r2(betrag / laufzeit), aufschlag };
}

/** Handgeld-Anteil eines Kadervertrags an der Apron-Basis je Saison (0 ohne Handgeld). Liest nur den gebuchten Eintrag, nie den Stempel. */
export function handgeldProJahrAusEintrag(entry: Pick<RosterEntry, "handgeld"> | null | undefined): number {
  const h = entry?.handgeld;
  if (!h || !Number.isFinite(h.proJahr) || h.proJahr <= 0) return 0;
  return h.proJahr;
}

/** Anzeige-Satz fuer den Hover (kein Fremdwort, kein Code). */
export function handgeldHoverText(info: HandgeldInfo, endSaison?: number | null): string {
  if (info.betrag <= 0) return `Als ${HANDGELD_KLASSE_LABEL[info.klasse]} verlangt er kein Handgeld.`;
  if (info.anteil <= 0) return `Extra-Handgeld von dir: ${info.aufschlag.toFixed(2).replace(".", ",")} C, einmalig bei der Unterschrift aus der Kasse.`;
  const extra = info.aufschlag > 0 ? `, dazu ${info.aufschlag.toFixed(2).replace(".", ",")} C Extra von dir` : "";
  return (
    `Handgeld: ${Math.round(info.anteil * 100)} % des Jahresgehalts für einen ${HANDGELD_KLASSE_LABEL[info.klasse]}${extra}, einmalig bei der Unterschrift aus der Kasse. ` +
    `Es ist keine Ablöse und kommt nicht zurück. Für die Luxussteuer zählt es über die ${info.laufzeit} ${info.laufzeit === 1 ? "Saison" : "Saisons"} Laufzeit${endSaison != null ? ` (bis einschl. S${endSaison})` : ""} verteilt zum Gehalt (${info.proJahr.toFixed(2).replace(".", ",")} C je Saison).`
  );
}

/* ------------------------------------------------------------------------------------------------ Wunschlaufzeit je Staerke */

/**
 * Wunschlaufzeit je Marktklasse. Stars wollen lange (3 bis 5 Saisons), Rotationsspieler eher kurz (hoechstens 3, Wunsch hoechstens 2).
 * Core bleibt beim Profil des Spielers. Richtung umdrehen = nur diese Tabelle aendern.
 */
export const WUNSCH_NACH_KLASSE: Record<HandgeldKlasse, { mindestMin: number | null; hoechstMax: number | null; wunschMin: number | null; wunschMax: number | null; hoechstMin: number | null }> = {
  superstar: { mindestMin: 3, hoechstMax: null, wunschMin: 3, wunschMax: null, hoechstMin: 5 },
  star: { mindestMin: 3, hoechstMax: null, wunschMin: 3, wunschMax: null, hoechstMin: 5 },
  core: { mindestMin: null, hoechstMax: null, wunschMin: null, wunschMax: null, hoechstMin: null },
  darunter: { mindestMin: null, hoechstMax: 3, wunschMin: null, wunschMax: 2, hoechstMin: null },
};

/** Das Wunschprofil nach Marktklasse verschoben (rein); unveraendert fuer Core. */
export function wunschlaufzeitNachStaerke<T extends LaufzeitWunschprofil>(profil: T, perzentil: number): T {
  const t = WUNSCH_NACH_KLASSE[handgeldKlasseFuer(perzentil)];
  let ideal = profil.idealLength;
  let mindest = profil.preferredMinLength;
  let hoechst = profil.preferredMaxLength;
  if (t.wunschMin != null) ideal = Math.max(ideal, t.wunschMin);
  if (t.wunschMax != null) ideal = Math.min(ideal, t.wunschMax);
  if (t.mindestMin != null) mindest = Math.max(mindest, t.mindestMin);
  if (t.hoechstMin != null) hoechst = Math.max(hoechst, t.hoechstMin);
  if (t.hoechstMax != null) hoechst = Math.min(hoechst, t.hoechstMax);
  mindest = Math.min(mindest, ideal);
  hoechst = Math.max(hoechst, ideal);
  return { ...profil, idealLength: ideal, preferredMinLength: mindest, preferredMaxLength: hoechst };
}
