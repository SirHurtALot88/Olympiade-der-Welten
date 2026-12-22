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
