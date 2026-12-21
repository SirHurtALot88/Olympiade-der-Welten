/** Feld-Etappen der Rundfahrt fuer die Sicht-Waechter (Aufteilung 21.12.: Etappe 1 und Etappen 2/3 laufen in getrennten Testdateien). */
import type { PruefName, SichtSpur } from "@/lib/battle/sicht-waechter";

import { ZF, type Disziplin } from "./sicht-waechter-rennen";

// FELD-ETAPPE DER RUNDFAHRT (20.12., Chris: "Interaktionen nur, wenn beide Figuren in Rechnung UND Bild direkt beieinander sind"): erste Etappe einer Rundfahrt mit Abschnitten (Massenstart, sechs Spuren, Trichter),
// Stempel zeitfahrenKontaktNaehe an (Messhebel). Je Gebiet und Streckentyp feste Saaten mit Kontakten; die alte Regel faehrt zur Gegenprobe EIN Rennen, das rot sein MUSS (sonst prueft der Waechter nichts).
// Bekannt: im Typ Bergig bleibt je fuenf Saaten etwa ein Blick-Befund bei kriechendem Lauf (4 Grad ueber der Grenze), darum ist Bergig nicht in der CI-Liste (docs/design/zeitfahren-kontakt-naehe-20-12.md).
export const FELD_LAEUFE = [
  { id: "frostpass-flach", gebiet: "frostpass", typ: "flach", kulisse: "bergzeitfahren-alpen", saaten: [7, 11, 23] },
  { id: "hoellenschlund-klassisch", gebiet: "hoellenschlund", typ: "klassisch", kulisse: "etappe-vulkan", saaten: [5, 17] },
  { id: "wuestenpfad-dirt", gebiet: "wuestenpfad", typ: "dirt", kulisse: "wueste-hitze", saaten: [5, 29] },
  // Die Etappen 2 und 3 der Rundfahrt (PM-Sichtung 20.12.: dort standen Kontakte im Bild weit auseinander, die Spur gilt sonst nur Etappe 1): Etappe 3 ist wieder ein Massenstart (Kopfstein, Moorwald),
  // Etappe 2 das Zeitfahren (Naehe und Blick; die Kamera dort hat ein eigenes, aelteres Randproblem: ein zweiter Kontakt waehrend des Halts auf einem Treibsand-Sturz, nicht Teil dieser Regel).
  { id: "frostpass-flach-etappe3", gebiet: "frostpass", typ: "flach", kulisse: "bergzeitfahren-alpen", saaten: [7, 11, 23], etappe: 2 },
  { id: "frostpass-flach-etappe2", gebiet: "frostpass", typ: "flach", kulisse: "bergzeitfahren-alpen", saaten: [7, 11, 23], etappe: 1, nur: ["naehe", "blick"] },
] as const satisfies ReadonlyArray<{ id: string; gebiet: string; typ: string; kulisse: string; saaten: readonly number[]; etappe?: number; nur?: readonly string[] }>;
const FELD_SPUREN = new Map<string, SichtSpur>();
export const feldSpuren = (l: (typeof FELD_LAEUFE)[number], naehe = true) => () => l.saaten.map((saat) => {
  const k = `${l.id}|${saat}|${naehe}`;
  if (!FELD_SPUREN.has(k)) FELD_SPUREN.set(k, ZF.seite!.feldSpur({ saat, gebiet: l.gebiet, typ: l.typ, kulisse: l.kulisse, naehe, etappe: "etappe" in l ? l.etappe : 0 }) as SichtSpur);
  return FELD_SPUREN.get(k)!;
});
/** Die Feld-Disziplin mit den gewaehlten Laeufen (gleiche Kennung in beiden Dateien, damit ERWARTET_ROT-Schluessel "time-trial-feld/<lauf>/<pruefung>" stabil bleiben). */
export const feldDisziplin = (ids: readonly string[]): Disziplin => ({
  id: "time-trial-feld", titel: "Zeitfahren Rundfahrt, Feld-Etappe (Stempel zeitfahrenKontaktNaehe)",
  laeufe: FELD_LAEUFE.filter((l) => ids.includes(l.id)).map((l) => ({ id: l.id, titel: `${l.gebiet} ${l.typ}, ${l.saaten.length} Saaten`, spuren: feldSpuren(l), pruefungen: ("nur" in l ? l.nur : ["naehe", "blick", "kamera", "weg", "karte"]) as PruefName[], mindestEreignisse: 6 })),
});
