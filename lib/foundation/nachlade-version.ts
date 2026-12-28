/**
 * NUR NACHLADEN, WAS SICH GEÄNDERT HAT (27.12., Plan A).
 *
 * Jeder Schreibvorgang erhöht die `saveVersion`, und an ihr hängt die Kennung, mit der die Seite ihre Listen lädt (Wertungen,
 * Spielerverzeichnis, Team-Übersicht, Saisonstand). Ein Stern, eine gelesene Nachricht oder ein Tutorial-Haken ändert an diesen Listen
 * nichts. Für genau solche Klicks merkt sich der Browser: „Version N+1 zeigt dieselben Listen wie N“.
 *
 * SICHERHEITSREGEL: Das gilt nur, wenn zwischen meinem Stand und der Antwort kein anderer geschrieben hat. Der Server erhöht die
 * Version je Speichern um genau 1; kommt etwas anderes als `meine + 1` zurück (zweiter Tab, Mitspieler, Rechnung im Hintergrund),
 * wird wie bisher alles neu geladen. Nach dem Neuladen der Seite ist die Zuordnung leer, dann gilt die echte Version.
 *
 * Nur für Schreibwege aufrufen, die keine der Listen verändern (Wächter `tests/nachlade-version.test.ts`).
 */
const gleichWie = new Map<string, number>();

const schluessel = (saveId: string, version: number) => `${saveId}:${version}`;

/**
 * BEREICH LEISTUNGSLISTEN (28.12.): Wertungen und Spielerverzeichnis lesen keine Aufstellungen. Nach dem Speichern der eigenen Aufstellung
 * zeigen sie dasselbe wie vorher. Saisonstand und Team-Übersicht dagegen lesen gespielte Formkarten (Vorstandsziele) und laden neu.
 * Gemerkt wird je Version auch die Zahl der Aufstellungen, die vorher in der Kennung stand.
 */
type ListenStand = { version: number; entwuerfe: number };
const leistungGleichWie = new Map<string, ListenStand>();

/** Version und Aufstellungs-Zahl, unter denen Wertungen und Spielerverzeichnis geladen werden. */
export function leistungsStand(saveId: string, version: number, entwuerfe: number): ListenStand {
  return leistungGleichWie.get(schluessel(saveId, version)) ?? { version: nachladeVersion(saveId, version), entwuerfe };
}

/**
 * Eigene Aufstellung gespeichert. Ein Speichern erhöht die Version hier um mehr als 1 (mehrere Schritte in einem Schreibvorgang),
 * darum nennt der Server `versionVorher`, die Version unmittelbar vor seinem Schreiben. Nur wenn das genau mein Stand ist, hat
 * niemand dazwischen geschrieben; sonst wird alles neu geladen.
 */
export function merkeLeistungslistenUnveraendert(
  saveId: string,
  vorher: number | null | undefined,
  antwort: { versionVorher?: number | null; neu?: number | null },
  entwuerfeVorher: number,
): void {
  const { versionVorher, neu } = antwort;
  if (typeof vorher !== "number" || typeof neu !== "number" || versionVorher !== vorher || neu <= vorher) return;
  leistungGleichWie.set(schluessel(saveId, neu), leistungsStand(saveId, vorher, entwuerfeVorher));
}

/** Die Version, unter der die Listen zu `version` geladen werden. */
export function nachladeVersion(saveId: string, version: number): number {
  return gleichWie.get(schluessel(saveId, version)) ?? version;
}

/** Eigener Klick ohne Wirkung auf die Listen: `vorher` ist die Version meines Standes, `neu` die Antwort des Servers. */
export function merkeListenUnveraendert(saveId: string, vorher: number | null | undefined, neu: number | null | undefined): void {
  if (typeof vorher !== "number" || typeof neu !== "number" || neu !== vorher + 1) return;
  gleichWie.set(schluessel(saveId, neu), nachladeVersion(saveId, vorher));
  const leistung = leistungGleichWie.get(schluessel(saveId, vorher));
  if (leistung) leistungGleichWie.set(schluessel(saveId, neu), leistung);
}

/** Nur für Tests. */
export function vergissNachladeVersionen(): void {
  gleichWie.clear();
  leistungGleichWie.clear();
}
