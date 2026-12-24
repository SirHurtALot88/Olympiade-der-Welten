/**
 * ANWEISUNGEN JE SPIELER (23.12., Aufgabe 2.4, docs/regeln/charakter-anweisungen.md): was der Manager einem Spieler vor dem Spiel sagt.
 * Kennungen und Woerter gleich wie im Motor (`CHA` in arena-engine/20-06-kern-charakter.js, ein Test haelt beide gleich). Fehlt die Wahl,
 * entscheidet der Motor nach Rolle und Persoenlichkeit; niemand muss waehlen.
 */
export const ANWEISUNGEN = [
  { id: "angriff", name: "Angreifen", profil: "Geht früher und häufiger auf den Gegner." },
  { id: "halten", name: "Stellung halten", profil: "Bleibt bei den Seinen, läuft fernen Zielen nicht nach." },
  { id: "schutz", name: "Mitspieler schützen", profil: "Hilft zuerst, wirft sich eher dazwischen." },
  { id: "jagd", name: "Gegner jagen", profil: "Nimmt sich einen Gegner vor, am liebsten den eigenen Rivalen." },
] as const;

export type AnweisungId = (typeof ANWEISUNGEN)[number]["id"];

/** Disziplinen, in denen die Anweisung wirkt (dieselben wie im Stempel-Modul). */
export const ANWEISUNG_DISZIPLINEN: ReadonlySet<string> = new Set(["tdm", "time-trial"]);

export function normalisiereAnweisung(wert: unknown): AnweisungId | null {
  return ANWEISUNGEN.some((a) => a.id === wert) ? (wert as AnweisungId) : null;
}

/** Nur eingesetzte Spieler der Seite und nur gueltige Kennungen; leer → null (Feld fehlt = Standard). */
export function bereinigeAnweisungen(plan: unknown, erlaubt: ReadonlySet<string>): Record<string, AnweisungId> | null {
  if (!plan || typeof plan !== "object") return null;
  const aus: Record<string, AnweisungId> = {};
  for (const [spielerId, wert] of Object.entries(plan as Record<string, unknown>)) {
    const id = normalisiereAnweisung(wert);
    if (id && erlaubt.has(spielerId)) aus[spielerId] = id;
  }
  return Object.keys(aus).length > 0 ? aus : null;
}
