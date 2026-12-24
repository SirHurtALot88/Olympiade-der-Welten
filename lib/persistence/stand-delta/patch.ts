/**
 * NUR ÄNDERUNGEN NACHLADEN (Umbauplan Schritt 3): das Format der Änderung und ihr Zusammensetzen. Reine Funktionen für Browser
 * und Server (der Server baut die Änderung in `manifest.ts`, der Browser setzt sie in `client.ts` zusammen).
 *
 * Zusage: `wendeStandPatchAn(alt, patch)` ergibt genau den Stand, den ein vollständiges Laden geliefert hätte (auch in der
 * Schlüssel-Reihenfolge). Passt die Änderung nicht zum Ausgangsstand, wirft die Funktion — dann wird vollständig geladen.
 */

/** Ersetzen, Objekt je Schlüssel, Liste je Eintrag (Lauf `[ab, Anzahl]` = unverändert aus dem alten Stand, `w` = neue Einträge). */
export type StandPatch =
  | { w: unknown }
  | { o: Record<string, StandPatch>; x?: string[]; r?: string[] }
  | { a: Array<[number, number] | { w: unknown[] }>; n: number };

export class StandPatchFehler extends Error {
  constructor(grund: string) {
    super(`stand_patch_passt_nicht: ${grund}`);
    this.name = "StandPatchFehler";
  }
}

const hat = (objekt: object, schluessel: string) => Object.prototype.hasOwnProperty.call(objekt, schluessel);

const istObjekt = (wert: unknown): wert is Record<string, unknown> => wert !== null && typeof wert === "object" && !Array.isArray(wert);

export function wendeStandPatchAn(basis: unknown, patch: StandPatch): unknown {
  if ("w" in patch) return patch.w;
  if ("a" in patch) {
    if (!Array.isArray(basis)) throw new StandPatchFehler("Liste erwartet");
    const ergebnis: unknown[] = [];
    for (const lauf of patch.a) {
      if (!Array.isArray(lauf)) {
        for (const eintrag of lauf.w) ergebnis.push(eintrag);
        continue;
      }
      const [ab, anzahl] = lauf;
      if (ab < 0 || anzahl < 0 || ab + anzahl > basis.length) throw new StandPatchFehler("Lauf ausserhalb der Liste");
      for (let i = ab; i < ab + anzahl; i += 1) ergebnis.push(basis[i]);
    }
    if (ergebnis.length !== patch.n) throw new StandPatchFehler("Listenlaenge");
    return ergebnis;
  }
  if (!istObjekt(basis)) throw new StandPatchFehler("Objekt erwartet");
  const entfernt = new Set(patch.x ?? []);
  const reihenfolge = patch.r ?? [
    ...Object.keys(basis).filter((schluessel) => !entfernt.has(schluessel)),
    ...Object.keys(patch.o).filter((schluessel) => !hat(basis, schluessel)),
  ];
  const ergebnis: Record<string, unknown> = {};
  for (const schluessel of reihenfolge) {
    if (hat(patch.o, schluessel)) {
      ergebnis[schluessel] = wendeStandPatchAn(basis[schluessel], patch.o[schluessel]);
    } else {
      if (!hat(basis, schluessel)) throw new StandPatchFehler(`Schluessel ${schluessel} fehlt`);
      ergebnis[schluessel] = basis[schluessel];
    }
  }
  return ergebnis;
}

/**
 * Tiefe Kopie eines Stands (reines JSON). Was der Browser anzeigt, teilt mit der Grundlage der nächsten Änderung KEIN Objekt:
 * auch ein versehentliches Schreiben tief im angezeigten Stand (`ligaDraft.picks.push`, `player.name = …`) verfälscht sie nicht.
 * Kostet bei 15 MB rund 30 ms, weniger als das frühere Einlesen des ganzen Stands.
 */
export function kopiereStand<T>(wert: T): T {
  if (wert === null || typeof wert !== "object") return wert;
  if (Array.isArray(wert)) return wert.map((eintrag) => kopiereStand(eintrag)) as T;
  const kopie: Record<string, unknown> = {};
  for (const schluessel of Object.keys(wert)) kopie[schluessel] = kopiereStand((wert as Record<string, unknown>)[schluessel]);
  return kopie as T;
}
