/**
 * Marktwert je Saison im Spielerprofil unter Scouting-Nebel (22.12.): Kopf und Vertrag zeigen bei Fremden die Spanne
 * (`marktwertSpanne`), Vergleich, Karriere und „Marktwert je Saison“ zeigten daneben eine einzelne Zahl (den unteren Rand der
 * Spanne, frühere Saisons sogar den festgehaltenen Wert). Hier die EINE Frage „welche Spanne gehört zu dieser Zeile“. Reine Anzeige.
 */
import { marktwertAnzeigeVon, type MwAnzeige } from "@/lib/marktwert/marktwert-anzeige";

export type MarktwertSicht = {
  playerId: string;
  /** Lage-Schlüssel der Spanne: Spieler-Id mit der Saat des Spiels (`mitSpannenSaat`), derselbe wie im Kopf des Profils. */
  lageSchluessel?: string;
  /** Spanne des heutigen Marktwerts, wie sie oben im Profil steht; `null` ohne Nebel-Regel. */
  spanne: MwAnzeige | null;
  /** Wissensstufe und Alter des Betrachters (Breite der Spanne früherer Saisons). */
  stufe: number;
  alter: number | null;
};

/** Spanne für eine Saison-Zeile; `null` = die genaue Zahl darf stehen (eigene Spieler, voll bekannt, ohne Nebel-Regel). */
export function marktwertSpanneDerSaison(sicht: MarktwertSicht, wert: number | null | undefined, laeuft: boolean): MwAnzeige | null {
  if (!sicht.spanne || sicht.spanne.exakt) return null;
  if (laeuft) return sicht.spanne;
  if (wert == null || !Number.isFinite(wert) || wert <= 0) return null;
  return marktwertAnzeigeVon(wert, sicht.lageSchluessel ?? sicht.playerId, { exakt: false, stufe: sicht.stufe, alter: sicht.alter });
}
