/**
 * TEAM-SEITE, KADER-REITER (28.11.): reine Regeln der Karten — Raster und Knoepfe. Getrennt vom Depth Chart
 * (`team-seite-modell.ts`), damit beides ohne React testbar bleibt.
 */

import { bisEinschlText } from "@/lib/contracts/vertragsende";

/**
 * Kartenraster des Kader-Reiters: zwei Reihen, mindestens sechs Spalten; bei Kadern ueber 12 waechst die Spaltenzahl mit.
 * Freie Plaetze (gestrichelte Felder) fuellen das Raster, nie ueber die zwei Reihen hinaus (Mockup 28.11.).
 */
export function kartenRaster(anzahl: number, soll: number): { spalten: number; frei: number } {
  const basis = Math.max(anzahl, soll <= 12 ? soll : anzahl);
  const spalten = Math.max(6, Math.ceil(basis / 2));
  return { spalten, frei: Math.max(0, spalten * 2 - anzahl) };
}

export type KnopfStatus = { aktiv: boolean; titel: string };

/**
 * VERLAENGERN: im letzten Vertragsjahr immer, vorher nur mit dem Stempel `fruehVerlaengern` (Chris 23.12., `frueh`); sonst grau MIT Hinweis,
 * nicht ausgeblendet. Dazu die Rechte des Betrachters und die Phase (`aktionenFrei` = Saisonende-/Setup-Fenster,
 * `inSaisonOffen` = Verlaengern zwischen den Spieltagen).
 */
export function verlaengernStatus(input: {
  restSaisons: number;
  /** Letzte Vertragssaison (`vertragsEndSaison`), nur fuer den Hinweistext. */
  vertragBis?: number | null;
  darfVerwalten: boolean;
  aktionenFrei: boolean;
  inSaisonOffen: boolean;
  beschaeftigt: boolean;
  phasenHinweis: string | null;
  /** Stempel `transferImmer`: die Vertraege sind noch zu, der Knopf merkt vor statt zu sperren. */
  vormerken?: boolean;
  /** Sperre genau dieses Vertrags (`verlaengernSperrText`), z. B. Saison-1-Draft-Pick mitten in der Saison. */
  sperrText?: string | null;
  /** Vorzeitig (Stempel `fruehVerlaengern`, `fruehStatus`): `null` = Regel aus bzw. letzte Saison. */
  frueh?: { sperrText: string | null } | null;
}): KnopfStatus {
  if (!input.darfVerwalten) return { aktiv: false, titel: "Nur beim eigenen, gesteuerten Team möglich" };
  const vorzeitig = input.restSaisons > 1;
  if (vorzeitig && !input.frueh) {
    return { aktiv: false, titel: `Erst im letzten Vertragsjahr verlängerbar — Vertrag ${bisEinschlText(input.vertragBis ?? null)}` };
  }
  if (vorzeitig && input.frueh?.sperrText) return { aktiv: false, titel: input.frueh.sperrText };
  if (input.sperrText) return { aktiv: false, titel: `Verlängern ist ${input.sperrText}` };
  if (input.beschaeftigt) return { aktiv: false, titel: "Eine Verlängerung wird gerade bearbeitet" };
  if (!input.aktionenFrei && !input.inSaisonOffen) {
    return { aktiv: false, titel: input.phasenHinweis ?? "Die Gehaltsverhandlung öffnet im Saisonende-Fenster" };
  }
  if (input.vormerken) return { aktiv: true, titel: "Verlängern zusagen — wird mit den Verträgen zum Saisonende ausgeführt" };
  if (vorzeitig) return { aktiv: true, titel: `Vorzeitig verlängern (Vertrag ${bisEinschlText(input.vertragBis ?? null)}) — öffnet das Verhandlungsfenster` };
  return { aktiv: true, titel: "Verlängern — öffnet das Verhandlungsfenster" };
}

/** VERKAUFEN: immer erlaubt (Chris 24.11.), die Phase kann das Fenster nur noch zeitlich oeffnen; Hinweis statt Riegel. */
export function verkaufenStatus(input: {
  darfVerwalten: boolean;
  aktionenFrei: boolean;
  beschaeftigt: boolean;
  phasenHinweis: string | null;
  /** Stempel `transferImmer`: kein Fenster offen, der Knopf merkt vor statt zu sperren. */
  vormerken?: boolean;
}): KnopfStatus {
  if (!input.darfVerwalten) return { aktiv: false, titel: "Nur beim eigenen, gesteuerten Team möglich" };
  if (input.beschaeftigt) return { aktiv: false, titel: "Ein Verkauf wird gerade bearbeitet" };
  if (input.vormerken) return { aktiv: true, titel: "Verkauf zusagen — geht im nächsten Fenster zum Wert von dann, ohne Abschlag" };
  if (!input.aktionenFrei) return { aktiv: false, titel: input.phasenHinweis ?? "Verkaufen öffnet im Saisonende-Fenster" };
  return { aktiv: true, titel: "Verkaufen — öffnet das Verhandlungsfenster" };
}

/**
 * Zahlen der Kartenzeile. MVS ist ein kleiner Wert (am Live-Abbild 0,5 bis 2,5 zu Saisonbeginn): ZWEI Stellen Rundung auf ganze Zahlen
 * machten daraus „1“ fuer fast alle (Fund 28.11.). Wie die alte Kaderkarte (`buildRosterOverlayStats`): MVS und PP mit EINER Nachkommastelle,
 * MVS nur, wenn er etwas aussagt (`mvsAlsGuete`, sonst „—“ und kein Rang); OVR ganzzahlig, Achsenwerte ganzzahlig (Mockup).
 */
function deZahl(wert: number, stellen: number): string {
  return wert.toFixed(stellen).replace(".", ",");
}
export function formatMvsKarte(mvs: number | null | undefined): string {
  return typeof mvs === "number" && Number.isFinite(mvs) && mvs > 0 ? deZahl(mvs, 1) : "—";
}
export function formatPpKarte(pp: number | null | undefined): string {
  return typeof pp === "number" && Number.isFinite(pp) ? deZahl(pp, 1) : "—";
}
export function formatAchsenWert(wert: number | null | undefined): string {
  return typeof wert === "number" && Number.isFinite(wert) ? String(Math.round(wert)) : "—";
}
