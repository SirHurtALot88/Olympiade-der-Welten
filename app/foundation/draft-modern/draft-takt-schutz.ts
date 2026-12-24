/**
 * SCHUTZ VOR DER DOPPELTEN LEERTASTE (24.12.): der goldene Knopf bietet und pickt ohne Fenster dazwischen, und bleibst du dran (Nachzug, zwei
 * Picks hintereinander, Gegenangebot), steht sofort die nächste Aktion darauf. Eine gehaltene oder gleich nachgedrückte Taste darf sie nicht auslösen.
 */

/** So lange nach einem Wechsel nimmt der Knopf nichts an. */
export const TAKT_SPERRE_MS = 400;

/** Alles, was die Bedeutung des Knopfs ändert, ohne dass du selbst gewählt hast. */
export function taktSchutzSchluessel(lage: {
  binDran: boolean;
  draftStand: number | undefined;
  antwort: { art: string; text: string } | null;
  beschaeftigt: boolean;
  /** Von der Liste vorgewählt (nicht von dir): sonst `null`. */
  vorwahl: string | null;
}): string {
  return [lage.binDran, lage.draftStand ?? "", lage.antwort?.art ?? "", lage.antwort?.text ?? "", lage.beschaeftigt, lage.vorwahl ?? ""].join("|");
}

export function erzeugeTaktSchutz(uhr: () => number = () => Date.now()) {
  let schluessel = "";
  let seit = 0;
  return {
    merke(neu: string): void {
      if (neu === schluessel) return;
      schluessel = neu;
      seit = uhr();
    },
    frei: (): boolean => uhr() - seit > TAKT_SPERRE_MS,
  };
}

/** Die Wiederholung einer gehaltenen Leertaste (nicht in Textfeldern, dort schreibt sie Leerzeichen). */
export function istGehalteneLeertaste(e: { code: string; repeat: boolean; target: EventTarget | null }): boolean {
  if (e.code !== "Space" || !e.repeat) return false;
  const el = e.target as { tagName?: string; isContentEditable?: boolean } | null;
  return !(el?.isContentEditable || ["input", "textarea", "select"].includes(el?.tagName?.toLowerCase() ?? ""));
}

/** Ob der Knopf jetzt bieten darf. Im Nachzug gibt es keine Reihenfolge, also auch kein „am Zug“: dort zählt nur `darfPicken`. */
export function knopfDarfPicken(mein: { darfPicken: boolean; amZug: boolean; status: string }): boolean {
  return mein.darfPicken && (mein.amZug || mein.status === "nachzug");
}
