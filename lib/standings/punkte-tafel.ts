/**
 * PUNKTE-TAFEL (07.12., docs/design/punkte-grossdisziplinen-07-12.md): die reinen Tafeln und Lesehilfen der Tabellenpunkte, ohne
 * Spielstand und ohne Regelabfrage. Die Regel (welche Tafel an welchem Spieltag gilt) steht in `lib/resolve/punkte-regel.ts`
 * (`punkteTafelFuer`); gebuchte Zeilen tragen ihre Tafel als `punkteStufe` (gezeigt = gebucht). Anzeige-Module lesen nur hier.
 *
 *   Disziplin mit 2–4 Startern je Team   Duell Sieg 2 / Remis 1 / Niederlage 0   Vierergruppe 2-1-0-0
 *   Disziplin mit 5–6 Startern je Team   Duell Sieg 3 / Remis 1,5 / Niederlage 0  Vierergruppe 3-2-1-0
 */

/** Ab so vielen Startern je Team ist eine Disziplin „gross“ (Chris 07.12.: 5–6 Spieler = 3 Punkte). */
export const GROSS_AB_STARTERN = 5;

export type PunkteTafel = {
  /** true = grosse Tafel (3 / 1,5 / 0, Vierergruppe 3-2-1-0). */
  gross: boolean;
  sieg: number;
  remis: number;
  niederlage: number;
  /** Platzpunkte der Vierergruppe, Platz 1 zuerst. */
  pod: readonly [number, number, number, number];
};

export const PUNKTE_TAFEL_KLEIN: PunkteTafel = { gross: false, sieg: 2, remis: 1, niederlage: 0, pod: [2, 1, 0, 0] };

export const PUNKTE_TAFEL_GROSS: PunkteTafel = { gross: true, sieg: 3, remis: 1.5, niederlage: 0, pod: [3, 2, 1, 0] };

/** Ist eine Disziplin mit `starter` Slots je Team eine Grossdisziplin? Unbekannte Groesse: nein. */
export function istGrossdisziplin(starter: number | null | undefined): boolean {
  return typeof starter === "number" && Number.isFinite(starter) && starter >= GROSS_AB_STARTERN;
}

/** Hoechstpunktzahl eines Einsatzes (Sieg bzw. Platz 1 der Vierergruppe). */
export function maxPunkteDerTafel(tafel: PunkteTafel): number {
  return Math.max(tafel.sieg, tafel.pod[0]);
}

/**
 * Bucht ein nach 2/1/0 bzw. 2-1-0-0 gewertetes Ergebnis nach der Tafel um. Duell: 2 -> Sieg, 1 -> Remis, 0 -> Niederlage.
 * Vierergruppe: nach dem Platz (1..4). Unbekannte Werte bleiben, wie sie sind.
 */
export function punkteNachTafel(grund: number, tafel: PunkteTafel, podPlatz?: number | null): number {
  if (!tafel.gross) return grund;
  if (podPlatz != null && podPlatz >= 1 && podPlatz <= 4) return tafel.pod[podPlatz - 1]!;
  if (grund === PUNKTE_TAFEL_KLEIN.sieg) return tafel.sieg;
  if (grund === PUNKTE_TAFEL_KLEIN.remis) return tafel.remis;
  if (grund === PUNKTE_TAFEL_KLEIN.niederlage) return tafel.niederlage;
  return grund;
}

/** Die Tafel, nach der eine GEBUCHTE Zeile gerechnet ist (gezeigt = gebucht: der Vermerk an der Zeile, nie der heutige Schalter). */
export function tafelDerZeile(zeile: { punkteStufe?: "gross" | null } | null | undefined): PunkteTafel {
  return zeile?.punkteStufe === "gross" ? PUNKTE_TAFEL_GROSS : PUNKTE_TAFEL_KLEIN;
}

/**
 * Die Punkte, die eine gebuchte Zeile nach der KLEINEN Tafel gebracht haette (2/1/0, Vierergruppe 2-1-0-0). Fuer Abnehmer, die
 * bewusst bei der alten Groesse bleiben (Ruhm: 1 Ruhm je Duellpunkt, „Sieg 2, Remis 1“).
 */
export function grundPunkteDerZeile(punkte: number, zeile: { punkteStufe?: "gross" | null; podPlatz?: number | null }): number {
  if (zeile.punkteStufe !== "gross") return punkte;
  const platz = zeile.podPlatz ?? null;
  if (platz != null && platz >= 1 && platz <= 4) return PUNKTE_TAFEL_KLEIN.pod[platz - 1]!;
  if (punkte >= PUNKTE_TAFEL_GROSS.sieg) return PUNKTE_TAFEL_KLEIN.sieg;
  if (punkte > 0) return PUNKTE_TAFEL_KLEIN.remis;
  return 0;
}

export type Ausgang = "sieg" | "remis" | "niederlage";

/**
 * Der Ausgang einer gebuchten Zeile. Vierergruppe (Platz bekannt): Platz 1 = Sieg, Platz 2 = Remis, sonst Niederlage (dieselbe
 * Zuordnung wie vor der Regel, als 2-1-0-0 sie ueber die Punkte trug). Duell: hoechste Punktzahl der Tafel = Sieg, mehr als 0 = Remis.
 * Ohne Vermerk (alte Zeilen, kleine Tafel) ist das genau „>= 2 Sieg, >= 1 Remis“.
 */
export function ausgangDerZeile(punkte: number, opts?: { podPlatz?: number | null; punkteStufe?: "gross" | null }): Ausgang {
  const platz = opts?.podPlatz ?? null;
  if (platz != null) return platz === 1 ? "sieg" : platz === 2 ? "remis" : "niederlage";
  const tafel = tafelDerZeile(opts);
  if (punkte >= tafel.sieg) return "sieg";
  if (punkte > 0) return "remis";
  return "niederlage";
}

/** Punkte mit hoechstens einer Nachkommastelle, deutsch: 3 · 1,5 · 0. */
export function punkteText(p: number): string {
  return Number.isInteger(p) ? String(p) : p.toLocaleString("de-DE", { maximumFractionDigits: 1 });
}
