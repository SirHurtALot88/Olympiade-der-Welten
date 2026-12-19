/**
 * ANBIETERART eines Angebots (Transfer-Neubau, Scheibe V0, `docs/regeln/verhandlung.md`).
 *
 * Konzept `gesamtkonzept.md` Abschnitt 4: Ein Angebot bekommt von Anfang an das Feld „Anbieterart“, damit spaetere Auslandsangebote
 * der Schatten-Klubs denselben Vorgang nutzen und nichts umgebaut werden muss. V0 legt NUR den Typ und die Zuordnung an:
 * es gibt noch kein Angebot als Vorgang (kommt mit V1) und keine Spielwirkung. Nichts liest dieses Modul im laufenden Spiel.
 *
 *   mensch         ein menschliches Team (Chris, Franky, Ramona; `ownerId` gesetzt)
 *   ki-team        ein KI-Team der Liga
 *   schatten-klub  ein Klub einer Schatten-Liga im Ausland (T-Reihe, erst viel spaeter)
 */
export type Anbieterart = "mensch" | "ki-team" | "schatten-klub";

export const ANBIETERARTEN: readonly Anbieterart[] = ["mensch", "ki-team", "schatten-klub"];

export const ANBIETERART_VORGABE: Anbieterart = "ki-team";

export function istAnbieterart(wert: unknown): wert is Anbieterart {
  return typeof wert === "string" && (ANBIETERARTEN as readonly string[]).includes(wert);
}

/** Liest eine gespeicherte Anbieterart; Unbekanntes und Fehlendes (Alt-Daten) werden `ki-team`. */
export function anbieterartAusDaten(wert: unknown): Anbieterart {
  return istAnbieterart(wert) ? wert : ANBIETERART_VORGABE;
}

/** Die Anbieterart eines Teams: Schatten-Klub nur ausdruecklich, sonst nach Besitzer (`ownerId` = Mensch). */
export function anbieterartFuerTeam(team: { ownerId?: string | null; istSchattenKlub?: boolean | null } | null | undefined): Anbieterart {
  if (team?.istSchattenKlub === true) return "schatten-klub";
  return team?.ownerId ? "mensch" : "ki-team";
}
