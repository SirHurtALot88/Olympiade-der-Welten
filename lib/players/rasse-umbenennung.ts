/**
 * Chris 20.12.: Die Rasse „Fisch“ heißt jetzt „Aqua“. Alte Spielstände und Kataloge tragen noch „Fish“.
 * Beim Laden werden solche Werte umgeschrieben, damit nichts von Hand angepasst werden muss.
 * Chris 20.12.: Riley Le Rogue (player-0154-riley-le-rouge) ist Mensch; bestehende Datenbank-Zeilen
 * bekommen das ebenfalls beim Laden, weil der Seed sie nur einfügt, nicht aktualisiert.
 * Die Funktion ist idempotent: ein Wert, der schon stimmt, bleibt unverändert.
 */
const ALTE_RASSENNAMEN: Readonly<Record<string, string>> = {
  Fish: "Aqua",
};

const RASSEN_KORREKTUR_NACH_SPIELER: Readonly<Record<string, { von: string; nach: string }>> = {
  "player-0154-riley-le-rouge": { von: "Unknown", nach: "Human" },
};

export function normalisiereRassenName(rasse: string): string {
  return ALTE_RASSENNAMEN[rasse] ?? rasse;
}

export function normalisiereSpielerRasse<T extends object>(spieler: T): T {
  if (!spieler) return spieler;
  const daten = spieler as { race?: unknown; id?: unknown; playerId?: unknown };
  if (typeof daten.race !== "string") return spieler;
  const id = typeof daten.id === "string" ? daten.id : typeof daten.playerId === "string" ? daten.playerId : undefined;
  let neu = normalisiereRassenName(daten.race);
  const korrektur = id ? RASSEN_KORREKTUR_NACH_SPIELER[id] : undefined;
  if (korrektur && neu === korrektur.von) neu = korrektur.nach;
  return neu === daten.race ? spieler : ({ ...spieler, race: neu } as T);
}
