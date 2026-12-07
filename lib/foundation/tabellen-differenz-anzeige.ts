/**
 * ERGEBNIS UND TABELLEN-DIFFERENZ AUS EINER FUNKTION (07.12., docs/design/tabellen-differenz-07-12.md).
 *
 * Chris 07.12.: „bei team passt 85:57 bei 1v1 müsste es dann 5:0 direkt da stehen. und als ergebnis würde das team ergebnis
 * von 85:57 dann umgerechnet werden -> gilt für ALLE Berechnugen vno solo und team“.
 *
 * Eine gebuchte Duell-Zeile liefert hier BEIDES:
 *   - `roh`: das Ergebnis in der Einheit ihres Wertungsmodus (Team-Score: Summe, z. B. 85 : 57 Treffer; Solo: Duellbilanz,
 *     z. B. 5 : 0 Duelle) -- `duellErgebnisAnzeige` mit dem gebuchten `wertungsModus`, die gebuchten `duellSeiten` tragen
 *     schon die Einheit des Modus;
 *   - `tabellenDifferenz`: das gebuchte `verhaeltnis` (unter der Regel `tabellenDifferenz` "neu" die umgerechnete
 *     Tabellen-Differenz, sonst der E1-Abstand) -- dieselbe Zahl, die ins Punkteverhaeltnis der Saisontabelle einfliesst.
 * Nichts wird nachgerechnet: gezeigt = gebucht. Spieltagswertung und Score-Banner der Arena lesen dieselbe Funktion.
 *
 * Rein, ohne node:-Importe.
 */
import { duellErgebnisAnzeige, type DuellErgebnisAnzeige } from "@/lib/foundation/ergebnis-anzeige";
import type { ErgebnisAnzeigeZahl } from "@/lib/resolve/ergebnis-anzeige-typen";
import type { WertungsModus } from "@/lib/resolve/wertungs-modus";

export type ErgebnisMitTabellenDifferenz = {
  /** Ergebnis in der Einheit des Wertungsmodus (nativ „85 : 57“ bzw. „5 : 0“, Einheit, rohe Differenz). */
  roh: DuellErgebnisAnzeige;
  /** Gebuchte Tabellen-Differenz aus Sicht dieses Teams, eine Nachkommastelle; `null` ohne gebuchten Wert. */
  tabellenDifferenz: number | null;
  /** „+7,2“ / „−7,2“ / „±0,0“; `null` ohne Wert. */
  text: string | null;
  /** Tooltip: was die Zahl ist, mit der rohen Differenz in der Einheit des Modus. */
  titel: string | null;
};

const de1 = (x: number) => x.toFixed(1).replace(".", ",");

/** Tabellen-Differenz als Text: immer eine Nachkommastelle, echtes Minus. */
export function tabellenDifferenzText(wert: number): string {
  if (Math.abs(wert) < 0.05) return "±0,0";
  return `${wert > 0 ? "+" : "−"}${de1(Math.abs(wert))}`;
}

/** Tooltip der Tabellen-Differenz mit der rohen Differenz (und ihrer Einheit) daneben. */
export function tabellenDifferenzTitel(wert: number, rohDiff?: string | null, einheit?: string | null): string {
  const roh = rohDiff ? ` · rohe Differenz ${rohDiff}${einheit ? ` ${einheit}` : ""}` : "";
  return `Tabellen-Differenz ${tabellenDifferenzText(wert)}: so fließt das Ergebnis ins Punkteverhältnis der Tabelle ein${roh}`;
}

/** Die gebuchte Tabellen-Differenz (`verhaeltnis`) auf eine Nachkommastelle, `null` ohne Wert. */
export function gebuchteTabellenDifferenz(verhaeltnis: number | null | undefined): number | null {
  return typeof verhaeltnis === "number" && Number.isFinite(verhaeltnis) ? Math.round(verhaeltnis * 10) / 10 : null;
}

/**
 * DIE Funktion fuer Anzeige und Banner: gebuchte Duell-Zeile -> Rohergebnis in der Einheit des Modus + Tabellen-Differenz.
 * `seiten` = gebuchte `duellSeiten` [eigen, gegner], `verhaeltnis` = gebuchtes `verhaeltnis` dieses Teams.
 */
export function ergebnisMitTabellenDifferenz(input: {
  disciplineId: string | null | undefined;
  seiten: readonly [number, number] | null | undefined;
  verhaeltnis: number | null | undefined;
  wertungsModus?: WertungsModus | null;
  anzeige?: ErgebnisAnzeigeZahl | null;
  skala?: readonly [number, number] | null;
  gewichthebenFormat?: "schicht" | null;
}): ErgebnisMitTabellenDifferenz {
  const roh = duellErgebnisAnzeige({
    disciplineId: input.disciplineId,
    seiten: input.seiten,
    anzeige: input.anzeige ?? null,
    skala: input.skala ?? null,
    wertungsModus: input.wertungsModus ?? null,
    gewichthebenFormat: input.gewichthebenFormat ?? null,
  });
  const td = gebuchteTabellenDifferenz(input.verhaeltnis);
  return {
    roh,
    tabellenDifferenz: td,
    text: td == null ? null : tabellenDifferenzText(td),
    titel: td == null ? null : tabellenDifferenzTitel(td, roh.diff, roh.einheit),
  };
}
