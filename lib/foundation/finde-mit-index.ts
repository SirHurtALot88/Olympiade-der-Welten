/**
 * `liste.find((e) => e.schluessel === wert)`, aber mit einem Nachschlageregister je Liste (Tempo 24.12.): beim Buchen und Aufstellen wird derselbe
 * Spieler tausendfach in einer Liste mit rund 3000 Einträgen gesucht.
 *
 * Das Register hängt an der Listen-Identität und wird bei jedem Treffer nachgeprüft (steht an der Stelle noch derselbe Schlüssel?). Passt es nicht oder
 * fehlt der Schlüssel, wird ganz normal gesucht. Ein veraltetes Register kann so nie etwas Falsches liefern, solange der Schlüssel in der Liste
 * eindeutig ist (Spieler-Id, Kaderzeile je Spieler).
 */
const register = new WeakMap<readonly unknown[], Map<string, number>>();

export function findeMitIndex<T>(liste: readonly T[], wert: string, schluessel: (eintrag: T) => string): T | undefined {
  let karte = register.get(liste);
  if (!karte) {
    karte = new Map();
    for (let i = 0; i < liste.length; i += 1) {
      const k = schluessel(liste[i]!);
      if (!karte.has(k)) karte.set(k, i);
    }
    register.set(liste, karte);
  }
  const stelle = karte.get(wert);
  if (stelle !== undefined) {
    const treffer = liste[stelle];
    if (treffer !== undefined && schluessel(treffer) === wert) return treffer;
  }
  return liste.find((eintrag) => schluessel(eintrag) === wert);
}
