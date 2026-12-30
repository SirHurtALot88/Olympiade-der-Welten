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
  /** Enden in einem Jahr schon so viele Vertraege, weicht der Klub um eine Saison nach oben oder unten aus. */
  HOECHSTENS_JE_JAHR: 5,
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
  /** Stempel `kaderErsatz`: ab diesem Anteil des Kaderwerts in einem Endjahr wird das Jahr teuer (weich, kein Deckel). */
  WERT_ANTEIL_JE_JAHR: 0.3,
  /** Strafe je 1,0 Ueberschreitung, in „Vertraegen, die schon in dem Jahr enden“ (10 Punkte zu viel = 3 Vertraege). */
  WERT_GEWICHT: 30,
} as const;

/** Kaderwert je Endsaison (`jeEnde`), Wert des Spielers, um den es geht, und Wert des ganzen Kaders (Stempel `kaderErsatz`). */
export type WertStaffel = { jeEnde: ReadonlyMap<number, number>; spieler: number; gesamt: number };

export type LaufzeitRolle = "talent" | "traeger" | "stamm" | "ergaenzung" | "unsicher" | "alt";

export type LaufzeitBand = { rolle: LaufzeitRolle; min: number; ziel: number; max: number; /** Stempel `kaderErsatz`: haengt am Band, damit er durch jede Aufrufkette mitgeht. */ wert?: WertStaffel | null };

export type LaufzeitPlanSpieler = {
  alter: number | null;
  /** 1 = staerkster Spieler des Kaders nach Marktwert. */
  rang: number;
  /** Klares Potenzial (`TALENT_POTENZIAL_AB`); zaehlt nur bis `TALENT_ALTER`. */
  klaresPotenzial?: boolean;
  /** Entwicklungserwartung (Vertragswert), `null` wenn unbekannt. */
  erwartung?: "besser" | "gleich" | "schlechter" | null;
  /** Stempel `alterLaufzeitRegel`: nach dem ueblichen Altersverlauf in zwei Saisons deutlich schwaecher. */
  laesstNach?: boolean;
};

export function laufzeitBand(spieler: LaufzeitPlanSpieler): LaufzeitBand {
  const alter = spieler.alter ?? LAUFZEIT_PLAN.ALTER_OHNE_ANGABE;
  const traeger = spieler.rang <= LAUFZEIT_PLAN.TRAEGER_RANG;
  if (alter >= LAUFZEIT_PLAN.SEHR_ALT_ALTER) return { rolle: "alt", min: 1, ziel: 1, max: 1 };
  if (alter >= LAUFZEIT_PLAN.ALT_ALTER) return { rolle: "alt", min: traeger ? 2 : 1, ziel: 2, max: 2 };
  if (spieler.laesstNach) return { rolle: "alt", min: 1, ziel: traeger ? 2 : 1, max: 2 };
  if (traeger) return { rolle: "traeger", min: 4, ziel: 4, max: 5 };
  const stamm = spieler.rang <= LAUFZEIT_PLAN.STAMM_RANG;
  if (spieler.erwartung === "schlechter" && !stamm) return { rolle: "unsicher", min: 1, ziel: 2, max: 2 };
  if (alter <= LAUFZEIT_PLAN.TALENT_ALTER && spieler.klaresPotenzial) return { rolle: "talent", min: 3, ziel: 4, max: 4 };
  if (stamm) return { rolle: "stamm", min: 3, ziel: 3, max: 3 };
  return { rolle: "ergaenzung", min: 1, ziel: 2, max: 2 };
}

/**
 * Die Laufzeit innerhalb der Spanne, deren Endsaison am wenigsten belegt ist (`enden.get(n)` = Vertraege, die in n Saisons enden). Sind alle Jahre der Spanne voll
 * (`hoechstensJeJahr`, Vorgabe `HOECHSTENS_JE_JAHR`), geht es eine Saison laenger oder kuerzer. `erlaubt` sind die Laengen, die Kasse, Moral und Spieler zulassen; liegt keine in der Spanne,
 * gilt die naechste erlaubte (bei Gleichstand die laengere).
 */
export function waehleStaffelLaufzeit(
  band: LaufzeitBand,
  enden: ReadonlyMap<number, number>,
  erlaubt: readonly number[] = [1, 2, 3, 4, 5],
  hoechstensJeJahr: number = LAUFZEIT_PLAN.HOECHSTENS_JE_JAHR,
): number {
  const wert = band.wert;
  if (erlaubt.length === 0) return band.ziel;
  const voll = (l: number) => (enden.get(l) ?? 0) >= hoechstensJeJahr;
  const imBand = erlaubt.filter((l) => l >= band.min && l <= band.max);
  if (imBand.length === 0) {
    const abstand = (l: number) => (l < band.min ? band.min - l : l - band.max);
    return [...erlaubt].sort((a, b) => abstand(a) - abstand(b) || Number(voll(a)) - Number(voll(b)) || b - a)[0]!;
  }
  const klumpen = (l: number) =>
    wert && wert.gesamt > 0 ? LAUFZEIT_PLAN.WERT_GEWICHT * Math.max(0, ((wert.jeEnde.get(l) ?? 0) + wert.spieler) / wert.gesamt - LAUFZEIT_PLAN.WERT_ANTEIL_JE_JAHR) : 0;
  const wertung = (l: number) => (enden.get(l) ?? 0) + LAUFZEIT_PLAN.WUNSCH_GEWICHT * Math.abs(l - band.ziel) + klumpen(l);
  const beste = (laengen: number[]) => laengen.sort((a, b) => wertung(a) - wertung(b) || Math.abs(a - band.ziel) - Math.abs(b - band.ziel) || b - a)[0];
  // KADER_ERSATZ: passt die ganze Spanne nur in volle Wert-Jahre, darf er eine Saison daneben (nicht bei den Alten: deren Spanne ist das Alter).
  if (wert && band.rolle !== "alt" && imBand.every((l) => klumpen(l) > 0)) {
    return beste(erlaubt.filter((l) => !voll(l) && l >= band.min - 1 && l <= band.max + 1)) ?? beste([...imBand])!;
  }
  return (
    beste(imBand.filter((l) => !voll(l))) ??
    beste(erlaubt.filter((l) => !voll(l) && l >= band.min - 1 && l <= band.max + 1)) ??
    beste([...imBand])!
  );
}

/** Gehaltsfaktor einer Laufzeit (1 Saison = 1): der kleine Nachlass. */
export function laufzeitNachlassFaktor(laufzeit: number, istMercenary: boolean): number {
  const jahre = Math.min(5, Math.max(1, Math.round(laufzeit)));
  const nachlass = (LAUFZEIT_PLAN.NACHLASS[jahre] ?? 0) * (istMercenary ? LAUFZEIT_PLAN.NACHLASS_MERCENARY_ANTEIL : 1);
  return 1 - nachlass;
}
