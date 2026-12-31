/**
 * SCHON GEPACKTE API-ANTWORTEN (31.12.): eine App-Route darf `Content-Encoding` nicht selbst setzen, Next verwirft den Kopf und
 * packt die Bytes ein zweites Mal. Deshalb spricht die Route mit der Huelle in `server.ts` (`api-kompression.ts`): die Huelle
 * meldet an der Anfrage, dass sie den Ersatzkopf versteht, und macht aus ihm an der Antwort `Content-Encoding`, bevor Next ueber
 * das Packen entscheidet. Ohne die Huelle (Tests, `next dev`, `OLY_API_GZIP=aus`) packt die Route nie selbst.
 */
export const GEPACKT_MOEGLICH_ANFRAGEKOPF = "x-oly-gepackt-moeglich";
export const GEPACKT_ANTWORTKOPF = "x-oly-gepackt";

export function darfGepacktAntworten(anfrage: Request): boolean {
  if (anfrage.headers.get(GEPACKT_MOEGLICH_ANFRAGEKOPF) !== "1") return false;
  return /\bgzip\b(?!\s*;\s*q=0(?![.\d]*[1-9]))/i.test(anfrage.headers.get("accept-encoding") ?? "");
}
