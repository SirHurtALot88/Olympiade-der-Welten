/**
 * Listet die Stellschrauben (lib/stellschrauben/register.ts).
 *   npx tsx scripts/stellschrauben-liste.ts               Tabelle ausgeben
 *   npx tsx scripts/stellschrauben-liste.ts --schreiben   Tabelle in docs/regeln/stellschrauben.md erneuern
 *   npx tsx scripts/stellschrauben-liste.ts --id marketing.ertrag   eine Schraube im Klartext
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { LISTE_ANFANG, LISTE_ENDE, erzeugterAbschnitt, stellschraubenTabelle } from "../lib/stellschrauben/liste";
import { stellschraubeAusId } from "../lib/stellschrauben/register";

const args = process.argv.slice(2);
const datei = path.resolve(__dirname, "..", "docs/regeln/stellschrauben.md");

const idIndex = args.indexOf("--id");
if (idIndex >= 0) {
  const s = stellschraubeAusId(args[idIndex + 1] ?? "");
  if (!s) {
    console.error("Unbekannte Stellschraube. Gueltig: siehe ohne Schalter.");
    process.exit(1);
  }
  console.log(JSON.stringify(s, null, 2));
} else if (args.includes("--schreiben")) {
  const text = readFileSync(datei, "utf8");
  const von = text.indexOf(LISTE_ANFANG);
  const bis = text.indexOf(LISTE_ENDE);
  if (von < 0 || bis < 0) throw new Error("Marken in docs/regeln/stellschrauben.md fehlen");
  writeFileSync(datei, text.slice(0, von) + erzeugterAbschnitt() + text.slice(bis + LISTE_ENDE.length));
  console.log("docs/regeln/stellschrauben.md erneuert");
} else {
  console.log(stellschraubenTabelle());
}
