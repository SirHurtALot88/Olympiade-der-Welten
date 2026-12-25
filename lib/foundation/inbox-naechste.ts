// „Nächste“ im Postfach (Chris 25.12.: „wenn alle gelesen sind und man nächste drückt sollte es nicht wieder von vorn losgehen“).
// Reine Funktion: welche Meldung als Nächstes dran ist. `null` = nichts mehr, der Knopf heißt dann „Fertig“.

export type NaechsteKandidat = {
  id: string;
  ungelesen: boolean;
  /** Offene Pflichtaufgabe (Pflicht-Brief oder „Hält den Spieltag auf“). */
  pflicht: boolean;
};

/**
 * Offene Pflichtaufgaben zuerst, dann die ungelesenen Meldungen, jeweils in der Reihenfolge der Liste. Die gezeigte Meldung und alles,
 * was in diesem Besuch schon gezeigt oder absichtlich auf „ungelesen“ gestellt wurde, kommt nicht noch einmal.
 */
export function naechsteMeldung(liste: readonly NaechsteKandidat[], gezeigteId: string | null, uebergehen: ReadonlySet<string>): string | null {
  const offen = liste.filter((k) => k.id !== gezeigteId && !uebergehen.has(k.id) && (k.pflicht || k.ungelesen));
  return (offen.find((k) => k.pflicht) ?? offen[0])?.id ?? null;
}
