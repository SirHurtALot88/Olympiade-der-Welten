/**
 * AUSWAHL IN DER EINSATZLISTE (Chris 22.12.: „ich will es nur aus Perspektive vom Spieler sehen“). Drei Zustände, nie ein
 * Pflicht-Platz: nichts gewählt, Spieler gewählt, Platz gewählt. Die einzige Regel, die zählt: **ein Klick auf einen Spieler
 * setzt ihn nie.** Gesetzt wird nur über einen Platz („Hier einsetzen“, leerer Platz mit gewähltem Spieler), „Einsetzen“ oder Ziehen.
 */
export type Auswahl = { art: "nichts" } | { art: "spieler"; id: string } | { art: "platz"; slotKey: string };

export type AuswahlKlick =
  /** Spieler in der Liste, in den Vorschlägen oder auf seiner Platz-Karte. */
  | { typ: "spieler"; id: string }
  /** Titelzeile eines Platzes. */
  | { typ: "platzTitel"; slotKey: string }
  /** Ein leerer Platz. */
  | { typ: "leererPlatz"; slotKey: string }
  /** Ausdrücklich „Einsetzen“: an der Platz-Karte (mit gewähltem Spieler) oder in der Zeile (bei gewähltem Platz). */
  | { typ: "einsetzen"; slotKey: string; id?: string }
  /** Klick ins Leere, Esc, Schließen. */
  | { typ: "leeren" };

export type AuswahlFolge = { auswahl: Auswahl; setzen: { slotKey: string; id: string } | null };

export const NICHTS_GEWAEHLT: Auswahl = { art: "nichts" };

export function klickAuswahl(auswahl: Auswahl, klick: AuswahlKlick): AuswahlFolge {
  const nur = (neu: Auswahl): AuswahlFolge => ({ auswahl: neu, setzen: null });
  const platzUmschalten = (slotKey: string) => nur(auswahl.art === "platz" && auswahl.slotKey === slotKey ? NICHTS_GEWAEHLT : { art: "platz", slotKey });
  switch (klick.typ) {
    case "spieler":
      return nur(auswahl.art === "spieler" && auswahl.id === klick.id ? NICHTS_GEWAEHLT : { art: "spieler", id: klick.id });
    case "platzTitel":
      return platzUmschalten(klick.slotKey);
    case "leererPlatz":
      return auswahl.art === "spieler" ? { auswahl: NICHTS_GEWAEHLT, setzen: { slotKey: klick.slotKey, id: auswahl.id } } : platzUmschalten(klick.slotKey);
    case "einsetzen": {
      const id = klick.id ?? (auswahl.art === "spieler" ? auswahl.id : null);
      if (!id) return nur(auswahl);
      // Beim Platz bleibt die Sicht stehen (vergleichen), beim Spieler ist die Frage beantwortet.
      return { auswahl: auswahl.art === "platz" ? auswahl : NICHTS_GEWAEHLT, setzen: { slotKey: klick.slotKey, id } };
    }
    case "leeren":
      return nur(NICHTS_GEWAEHLT);
  }
}
