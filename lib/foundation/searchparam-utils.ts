/**
 * GEMELDET (`wp4g7o`, auto-server): `TypeError: b.trim is not a function`, geworfen in
 * `loadFoundationInitialPersistenceStateJson` -> `readFoundationInitial`
 * (`lib/persistence/foundation-state-read.ts`), wo `input.saveId?.trim()` lief. Ursache: ein
 * doppelt vorkommender Query-Parameter (z. B. `?saveId=a&saveId=b`) macht aus
 * `searchParams.saveId` bei Next.js ein ARRAY statt eines Strings — `.trim()` existiert auf einem
 * Array nicht. `app/foundation/page.tsx` deklarierte seine `searchParams`-Felder bislang
 * fälschlich als reines `string`, obwohl Next.js zur Laufzeit `string | string[] | undefined`
 * liefert.
 *
 * Bei einem Array wird der ERSTE Wert genommen (Next.js' eigene Konvention für "ein Wert
 * erwartet"), ein einzelner String bleibt unverändert.
 */
export function ersterStringParam(wert: string | string[] | undefined): string | undefined {
  return Array.isArray(wert) ? wert[0] : wert;
}
