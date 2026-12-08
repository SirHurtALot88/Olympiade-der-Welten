/**
 * DUENNE HUELLE (07.12., docs/design/arena-overlays-live-07-12.md) fuer `ergebnisMitTabellenDifferenz(...)` aus
 * `lib/foundation/tabellen-differenz-anzeige.ts` (Branch `claude/spieltagswertung-sortierung-07-12`, noch nicht auf main).
 * Dieselbe Signatur; sobald die Funktion auf main ist, zeigt der Import der Arena-Overlays direkt dorthin und diese Datei
 * faellt weg. Bewusst KEINE eigene Umrechnung: das Rohergebnis ist der gebuchte Seitenstand in der Einheit des Modus
 * (`duellSeiten`: Team-Score = Summe, Solo = Duellbilanz), die Tabellen-Differenz das gebuchte Punkteverhaeltnis.
 */
import type { WertungsModus } from "@/lib/resolve/wertungs-modus";

export type ErgebnisMitTabellenDifferenzEingabe = {
  disciplineId: string;
  /** Gebuchter Seitenstand [eigen bzw. heim, gegner bzw. gast] in der Einheit des Modus (`duellSeiten`). */
  seiten: [number, number] | null | undefined;
  /** Gebuchtes Punkteverhaeltnis (Tabellen-Differenz) derselben Seite. */
  verhaeltnis: number | null | undefined;
  wertungsModus: WertungsModus | null | undefined;
  anzeige?: unknown;
  skala?: string | null;
  gewichthebenFormat?: string | null;
};

export type ErgebnisMitTabellenDifferenz = {
  roh: { nativ: string | null };
  tabellenDifferenz: number | null;
  text: string | null;
  titel: string;
};

function zahl(v: number): string {
  return Number.isInteger(v) ? String(v) : (Math.round(v * 10) / 10).toFixed(1).replace(".", ",");
}

export function ergebnisMitTabellenDifferenz(e: ErgebnisMitTabellenDifferenzEingabe): ErgebnisMitTabellenDifferenz {
  const nativ = e.seiten ? `${zahl(e.seiten[0])} : ${zahl(e.seiten[1])}` : null;
  const d = typeof e.verhaeltnis === "number" && Number.isFinite(e.verhaeltnis) ? e.verhaeltnis : null;
  const text = d == null ? null : `${d > 0 ? "+" : d < 0 ? "−" : "±"}${zahl(Math.abs(d))}`;
  const einheit = e.wertungsModus === "solo" ? "gewonnene Duelle" : "Team-Score";
  return {
    roh: { nativ },
    tabellenDifferenz: d,
    text,
    titel: `${nativ ? `${nativ} (${einheit})` : "kein Seitenstand"}${text ? ` · Tabellen-Differenz ${text}` : ""}`,
  };
}
