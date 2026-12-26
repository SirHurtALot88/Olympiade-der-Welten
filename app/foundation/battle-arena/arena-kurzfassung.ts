/**
 * CLIMBING-KURZFASSUNG, BEDIENUNG (26.12., docs/design/climbing-kurzfassung-26-12.md Abschnitt 4).
 *
 * Vertrag mit der Engine: `window.__arena.kurzfassung(modus?: "kurz"|"ganz")` liest bzw. setzt `{modus, verfuegbar, laeuft, szene}`;
 * „ganz“ mitten im Spiel startet das Spiel ungeschnitten von vorn. Fehlt die Funktion, gilt alles wie vorher.
 * Reine Bedienung: die Rechnung ist in beiden Fassungen dieselbe.
 */

export type KurzfassungModus = "kurz" | "ganz";

export type KurzfassungStand = { modus: KurzfassungModus; verfuegbar: boolean; laeuft?: boolean; szene?: unknown };

type KurzfassungMotor = {
  kurzfassung?: (modus?: KurzfassungModus) => KurzfassungStand | null | undefined;
  hudErlebnis?: () => { done?: boolean } | null;
};

/** Zu zweit (nur im Raum mit anwesenden Mitspielern): wer die Fassung wählt und was der Gastgeber gewählt hat. */
export type KurzfassungRaum = {
  /** Gast: die Fassung folgt dem Gastgeber, damit beide dasselbe sehen. */
  folgtGastgeber: boolean;
  /** Wahl des Gastgebers für DIESES Spiel, `null` solange nichts gewählt ist (dann gilt die Kurzfassung). */
  gastgeberModus: KurzfassungModus | null;
  /** Gastgeber: die Wahl an den Raum melden. */
  melde: ((modus: KurzfassungModus) => void) | null;
};

export const KURZFASSUNG_DISZIPLIN = "climbing";

/** Kennung des Spiels, für das eine Raum-Wahl gilt (Spieltag + Disziplin); vom Browser gebildet, nicht aus dem Raum-Stand. */
export function kurzfassungSpielKennung(matchdayId: string | null | undefined, disciplineId: string): string {
  return `${matchdayId ?? ""}|${disciplineId}`;
}

/** Die Fassung, die für diesen Betrachter gilt, wenn er selbst nichts wählen darf; `null` = er wählt selbst. */
export function festeFassung(raum: KurzfassungRaum | null | undefined): KurzfassungModus | null {
  return raum?.folgtGastgeber ? (raum.gastgeberModus ?? "kurz") : null;
}

function motor(): KurzfassungMotor | null {
  return typeof window === "undefined" ? null : ((window as unknown as { __arena?: KurzfassungMotor }).__arena ?? null);
}

/** Stand der Kurzfassung; `null`, wenn der Motor sie nicht kennt oder für dieses Spiel nicht anbietet. */
export function liesKurzfassung(): KurzfassungStand | null {
  try {
    const stand = motor()?.kurzfassung?.() ?? null;
    return stand?.verfuegbar ? stand : null;
  } catch {
    return null;
  }
}

export function setzeKurzfassung(modus: KurzfassungModus): boolean {
  const m = motor();
  if (!m?.kurzfassung) return false;
  try {
    m.kurzfassung(modus);
    return true;
  } catch (error) {
    console.error("[Battle Arena] Kurzfassung konnte nicht umgestellt werden", error);
    return false;
  }
}

/**
 * „Ganzes Spiel“ aus der Arena-Leiste: Fassung umstellen (die Engine startet dabei von vorn). Steht das Spiel danach noch auf
 * „zu Ende“, startet der Motor-Knopf #play es neu (er setzt ein beendetes Spiel selbst zurück) -- keine neue Schnittstelle.
 */
export function zeigeGanzesSpiel(buehne: ParentNode | null): boolean {
  if (!setzeKurzfassung("ganz")) return false;
  if (motor()?.hudErlebnis?.()?.done) {
    const knopf = buehne?.querySelector<HTMLButtonElement>(".oly-battle-arena #play");
    if (knopf && !knopf.disabled) knopf.click();
  }
  return true;
}
