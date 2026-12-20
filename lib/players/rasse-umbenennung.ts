/**
 * Chris 20.12.: Die Rasse „Fisch“ heißt jetzt „Aqua“. Alte Spielstände und Kataloge tragen noch „Fish“.
 * Beim Laden werden solche Werte umgeschrieben, damit nichts von Hand angepasst werden muss.
 * Die Funktion ist idempotent: ein Wert, der schon Aqua ist, bleibt unverändert.
 */
const ALTE_RASSENNAMEN: Readonly<Record<string, string>> = {
  Fish: "Aqua",
};

export function normalisiereRassenName(rasse: string): string {
  return ALTE_RASSENNAMEN[rasse] ?? rasse;
}

export function normalisiereSpielerRasse<T extends object>(spieler: T): T {
  if (!spieler) return spieler;
  const rasse = (spieler as { race?: unknown }).race;
  if (typeof rasse !== "string") return spieler;
  const neu = normalisiereRassenName(rasse);
  return neu === rasse ? spieler : ({ ...spieler, race: neu } as T);
}
