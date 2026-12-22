/**
 * LAUFZEIT-PLAN DER KI (Stempel `laufzeitPlan`, Chris 22.12., Doku `docs/regeln/laufzeit-plan.md`). Reine Rechnung: wie lange ein KI-Klub einen Vertrag gibt.
 *
 * Zwei Schritte: (1) die Rolle legt eine Spanne mit Wunschlaenge fest (Leistungstraeger bis 30 und echte Talente lang, aeltere, unsichere und Ergaenzungsspieler kurz); (2) innerhalb der Spanne
 * nimmt der Klub die Laenge, deren Endsaison noch am wenigsten belegt ist, damit nie der halbe Kader auf einmal ausläuft.
 *
 * Ausserdem der kleine Gehaltsnachlass fuer lange Vertraege, gleich fuer Mensch und KI (Chris: „nicht mehr so krass“).
 */

export const LAUFZEIT_PLAN = {
  /** Bis zu diesem Alter kann ein Spieler ein Talent sein (nur mit klarem Potenzial). */
  TALENT_ALTER: 23,
  /** Klares Potenzial: so weit liegt das Potenzial ueber der heutigen Staerke, gemessen am Schnitt der Welt (etwa die obersten 30 % der bis 23-Jaehrigen). */
  TALENT_POTENZIAL_AB: 15,
  /** Ab diesem Alter nur noch kurz (Leistungstraeger genau 2 Saisons). */
  ALT_ALTER: 31,
  /** Ab diesem Alter eine Saison. */
  SEHR_ALT_ALTER: 34,
  /** Rang im Kader nach Marktwert: bis hier Leistungstraeger, bis `STAMM_RANG` Stammspieler, darunter Ergaenzung. */
  TRAEGER_RANG: 6,
  STAMM_RANG: 9,
  /** Ohne Alter (Alter-Regel aus) rechnet der Plan mit diesem. */
  ALTER_OHNE_ANGABE: 27,
  /** Wie stark eine Abweichung von der Wunschlaenge gegen eine volle Endsaison zaehlt (in „Vertraegen, die schon in dem Jahr enden“). */
  WUNSCH_GEWICHT: 1.25,
  /** Gehaltsnachlass je Laufzeit (Anteil vom Ein-Saison-Gehalt); Mensch und KI. */
  NACHLASS: { 1: 0, 2: 0.02, 3: 0.035, 4: 0.05, 5: 0.065 } as Record<number, number>,
  /** Mercenaries geben weniger nach: nur dieser Anteil des Nachlasses. */
  NACHLASS_MERCENARY_ANTEIL: 0.5,
  /** Treue-Nachlass bei der Verlaengerung (zufriedener Spieler) hoechstens so viel; zusammen mit `NACHLASS` bleiben es hoechstens rund 8 %. */
  TREUE_NACHLASS_MAX: 0.015,
} as const;

export type LaufzeitRolle = "talent" | "traeger" | "stamm" | "ergaenzung" | "unsicher" | "alt";

export type LaufzeitBand = { rolle: LaufzeitRolle; min: number; ziel: number; max: number };

export type LaufzeitPlanSpieler = {
  alter: number | null;
  /** 1 = staerkster Spieler des Kaders nach Marktwert. */
  rang: number;
  /** Klares Potenzial (`TALENT_POTENZIAL_AB`); zaehlt nur bis `TALENT_ALTER`. */
  klaresPotenzial?: boolean;
  /** Entwicklungserwartung (Vertragswert), `null` wenn unbekannt. */
  erwartung?: "besser" | "gleich" | "schlechter" | null;
};

export function laufzeitBand(spieler: LaufzeitPlanSpieler): LaufzeitBand {
  const alter = spieler.alter ?? LAUFZEIT_PLAN.ALTER_OHNE_ANGABE;
  const traeger = spieler.rang <= LAUFZEIT_PLAN.TRAEGER_RANG;
  if (alter >= LAUFZEIT_PLAN.SEHR_ALT_ALTER) return { rolle: "alt", min: 1, ziel: 1, max: 1 };
  if (alter >= LAUFZEIT_PLAN.ALT_ALTER) return { rolle: "alt", min: traeger ? 2 : 1, ziel: 2, max: 2 };
  if (traeger) return { rolle: "traeger", min: 4, ziel: 4, max: 5 };
  if (spieler.erwartung === "schlechter") return { rolle: "unsicher", min: 1, ziel: 2, max: 2 };
  if (alter <= LAUFZEIT_PLAN.TALENT_ALTER && spieler.klaresPotenzial) return { rolle: "talent", min: 3, ziel: 4, max: 4 };
  if (spieler.rang <= LAUFZEIT_PLAN.STAMM_RANG) return { rolle: "stamm", min: 2, ziel: 3, max: 4 };
  return { rolle: "ergaenzung", min: 1, ziel: 2, max: 2 };
}

/**
 * Die Laufzeit innerhalb der Spanne, deren Endsaison am wenigsten belegt ist (`enden.get(n)` = Vertraege, die in n Saisons enden). `erlaubt` sind die Laengen, die
 * Kasse, Moral und Spieler zulassen; liegt keine in der Spanne, gilt die naechste erlaubte (bei Gleichstand die laengere).
 */
export function waehleStaffelLaufzeit(
  band: LaufzeitBand,
  enden: ReadonlyMap<number, number>,
  erlaubt: readonly number[] = [1, 2, 3, 4, 5],
): number {
  if (erlaubt.length === 0) return band.ziel;
  const imBand = erlaubt.filter((l) => l >= band.min && l <= band.max);
  if (imBand.length === 0) {
    const abstand = (l: number) => (l < band.min ? band.min - l : l - band.max);
    return [...erlaubt].sort((a, b) => abstand(a) - abstand(b) || b - a)[0]!;
  }
  const wertung = (l: number) => (enden.get(l) ?? 0) + LAUFZEIT_PLAN.WUNSCH_GEWICHT * Math.abs(l - band.ziel);
  return [...imBand].sort((a, b) => wertung(a) - wertung(b) || Math.abs(a - band.ziel) - Math.abs(b - band.ziel) || b - a)[0]!;
}

/** Gehaltsfaktor einer Laufzeit (1 Saison = 1): der kleine Nachlass. */
export function laufzeitNachlassFaktor(laufzeit: number, istMercenary: boolean): number {
  const jahre = Math.min(5, Math.max(1, Math.round(laufzeit)));
  const nachlass = (LAUFZEIT_PLAN.NACHLASS[jahre] ?? 0) * (istMercenary ? LAUFZEIT_PLAN.NACHLASS_MERCENARY_ANTEIL : 1);
  return 1 - nachlass;
}
