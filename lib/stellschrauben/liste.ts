import { STELLSCHRAUBEN, type Stellschraube } from "./register";

/** Anfang und Ende des erzeugten Teils in `docs/regeln/stellschrauben.md` (der Rest der Datei ist von Hand). */
export const LISTE_ANFANG = "<!-- stellschrauben:start (erzeugt mit npx tsx scripts/stellschrauben-liste.ts --schreiben) -->";
export const LISTE_ENDE = "<!-- stellschrauben:ende -->";

const zelle = (s: string) => s.replace(/\|/g, "/").replace(/\n/g, " ");

function zeile(s: Stellschraube): string {
  const stelle = `\`${s.austritt.datei}\` (${zelle(s.austritt.stelle)})`;
  return `| \`${s.id}\` | ${s.status === "angeschlossen" ? "ja" : "geplant"} | ${zelle(s.name)} | ${zelle(s.richtung)} | ${stelle} | ${zelle(s.koppelt)} | ${zelle(s.symptom)} | \`${zelle(s.messung)}\` |`;
}

/** Die Tabelle aller Schrauben als Markdown, Quelle ist allein das Register. */
export function stellschraubenTabelle(liste: readonly Stellschraube[] = STELLSCHRAUBEN): string {
  const kopf = "| id | Tag im Code | Name | 1,0 = neutral, darueber heisst | Austritt | Koppelt mit | Wann drehen | Messung |\n|---|---|---|---|---|---|---|---|";
  return [kopf, ...liste.map(zeile)].join("\n");
}

export function erzeugterAbschnitt(): string {
  return `${LISTE_ANFANG}\n${stellschraubenTabelle()}\n${LISTE_ENDE}`;
}
