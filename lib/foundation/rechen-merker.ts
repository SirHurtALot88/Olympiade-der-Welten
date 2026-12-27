/**
 * Rechen-Merker fuer den Spieltagsabschluss: dieselbe teure Ableitung aus DEMSELBEN Spielstand-Objekt nur einmal rechnen.
 *
 * Gemerkt wird nur innerhalb von `mitRechenMerker` und nur je Objekt-Identitaet (WeakMap). Ausserhalb rechnet jede Funktion wie bisher.
 * Voraussetzung im Block: Spielstaende werden nicht an Ort und Stelle veraendert, jede Buchung erzeugt ein neues Objekt.
 * Der Block muss synchron sein, sonst koennte etwas anderes dazwischen rechnen.
 */
type Faecher = Map<string, WeakMap<object, unknown>>;

let faecher: Faecher | null = null;

export function mitRechenMerker<T>(ablauf: () => T): T {
  if (faecher) return ablauf();
  faecher = new Map();
  try {
    return ablauf();
  } finally {
    faecher = null;
  }
}

/** Läuft gerade ein Merker-Block? Für Aufrufer, die außerhalb nicht einmal den Schlüssel bauen wollen. */
export const merkerAktiv = (): boolean => faecher !== null;

/** `fach` benennt die Rechnung (samt weiterer Argumente), `objekt` ist ihre Eingabe. */
export function gemerkt<T>(fach: string, objekt: object, rechne: () => T): T {
  if (!faecher) return rechne();
  let karte = faecher.get(fach);
  if (!karte) faecher.set(fach, (karte = new WeakMap()));
  if (karte.has(objekt)) return karte.get(objekt) as T;
  const wert = rechne();
  karte.set(objekt, wert);
  return wert;
}

/** Wie `gemerkt`, aber je Eingabe viele Ergebnisse (je `teil`: Spieler, Team). Ausserhalb des Blocks ohne jede Nebenkosten. */
export function gemerktJe<K, T>(fach: string, objekt: object, teil: K, rechne: () => T): T {
  if (!faecher) return rechne();
  const karte = gemerkt(fach, objekt, () => new Map<K, T>());
  if (karte.has(teil)) return karte.get(teil) as T;
  const wert = rechne();
  karte.set(teil, wert);
  return wert;
}

/** Nachschlagetabelle der Spieler; im Block je Liste einmal (sonst baut sie jedes Team bei jeder Frage neu). */
export function spielerJeKennung<T extends { id: string }>(players: readonly T[]): Map<string, T> {
  return gemerkt("spieler-je-kennung", players, () => new Map(players.map((player) => [player.id, player] as const)));
}

/** Server-Schalter: im Block einmal je Name gelesen (`process.env` ist langsam und wird je Spieler millionenfach gefragt). */
export function schalterGemerkt<T>(name: string, lese: () => T): T {
  return faecher ? gemerkt(name, process.env, lese) : lese();
}

let preise = false;

/**
 * Wie `mitRechenMerker`, merkt zusätzlich den gerechneten Marktwert je Spieler. Nur für den Draft-Start (Superstar-Lizenzen, Scout-Lauf vor dem
 * Draft): dort fragen 40 Teams dieselben rund 3000 Spieler. Eigener Schalter, damit Buchungsläufe weiter jedes Mal rechnen.
 */
export function mitPreisMerker<T>(ablauf: () => T): T {
  const vorher = preise;
  preise = true;
  try {
    return mitRechenMerker(ablauf);
  } finally {
    preise = vorher;
  }
}

export const preisMerkerAktiv = (): boolean => preise;
