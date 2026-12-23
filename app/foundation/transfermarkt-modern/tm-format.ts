import { gehaltJeSpieltag } from "@/lib/foundation/spielerprofil-modell";
import { DISZIPLIN_KUERZEL } from "@/lib/ui/disziplin-kuerzel";

/**
 * Format-Helfer der neuen Markt-Seite. Einheit überall „C" (Chris, 18.11.), deutsche Kommas.
 */
export function de(wert: number, nachkomma = 1): string {
  // Dieselbe Rundung wie die Geld-Tafel (`transfermarkt-geld-freigabe.ts`: Math.round): `toFixed` rundet x,x5 wegen
  // Gleitkomma einmal auf, einmal ab, und dieselbe Abloese stand dann mit zwei Werten da (Sichtung 20.12.).
  const f = 10 ** nachkomma;
  return (Math.round(wert * f) / f).toFixed(nachkomma).replace(".", ",");
}

export function betragC(wert: number | null | undefined, nachkomma = 1): string {
  if (wert == null || !Number.isFinite(wert)) return "—";
  const normiert = Math.abs(wert) < 0.5 * 10 ** -nachkomma ? 0 : wert;
  return `${normiert < 0 ? "−" : ""}${de(Math.abs(normiert), nachkomma)} C`;
}

export function zahlC(wert: number | null | undefined, nachkomma = 1): string {
  if (wert == null || !Number.isFinite(wert)) return "—";
  return de(wert, nachkomma);
}

/** Marktwert-Spanne eines Fremden (Stempel `marktwertNebel`, Chris 21.12.); `null`/`undefined` oder exakt = die Zahl gilt. */
export type MwSpanneAnzeige = { von: number; bis: number; exakt: boolean } | null | undefined;

/** Ist der Marktwert dieser Zeile verschleiert (eine echte Spanne, nicht exakt)? */
export function mwVerschleiert(spanne: MwSpanneAnzeige): spanne is { von: number; bis: number; exakt: false } {
  return spanne != null && !spanne.exakt && Number.isFinite(spanne.von) && Number.isFinite(spanne.bis);
}

/** „24 bis 31“ (ohne C) bei einer Spanne, sonst die genaue Zahl mit `nachkomma` Stellen; `faktor` rechnet die Spanne auf eine abgeleitete Zahl um (zum Beispiel Ablöse = Marktwert x Faktor). */
export function mwSpanneText(wert: number | null | undefined, spanne: MwSpanneAnzeige, nachkomma = 1, faktor = 1): string {
  if (mwVerschleiert(spanne)) return `${de(spanne.von * faktor, 0)} bis ${de(spanne.bis * faktor, 0)}`;
  return wert == null || !Number.isFinite(wert) ? "—" : de(wert, nachkomma);
}

/** Ränder einer Gehaltsspanne, nach außen gerundet (unter 10 C auf eine Stelle), damit der wahre Wert immer darin liegt. */
export function gehaltSpanneRaender(spanne: { von: number; bis: number }): { von: number; bis: number; stellen: number } {
  const stufe = spanne.bis < 10 ? 10 : 1;
  return { von: Math.floor(spanne.von * stufe + 1e-9) / stufe, bis: Math.ceil(spanne.bis * stufe - 1e-9) / stufe, stellen: stufe > 1 ? 1 : 0 };
}

/** Gehalt als Text (ohne C): bei einer Spanne „7 bis 12“, sonst `nachkomma` Stellen. */
export function gehaltSpanneText(wert: number | null | undefined, spanne: MwSpanneAnzeige, nachkomma = 1): string {
  if (mwVerschleiert(spanne)) {
    const r = gehaltSpanneRaender(spanne);
    return `${de(r.von, r.stellen)} bis ${de(r.bis, r.stellen)}`;
  }
  return wert == null || !Number.isFinite(wert) ? "—" : de(wert, nachkomma);
}

/** Sortier- und Filterwert eines Marktwerts: bei einer Spanne nur der untere Rand (nie die wahre Zahl, Nebel), sonst der Wert. */
export function mwSortWert(wert: number | null | undefined, spanne: MwSpanneAnzeige): number | null {
  if (mwVerschleiert(spanne)) return spanne.von;
  return wert == null || !Number.isFinite(wert) ? null : wert;
}

/** Jahresgehalt → je Spieltag (Finanzkonzept V2, Abschnitt 2.1: Jahresgehalt ÷ 20). */
export const SPIELTAGE_JE_SAISON = 20;
export function jeSpieltag(jahresgehalt: number | null | undefined): number | null {
  return gehaltJeSpieltag(jahresgehalt, SPIELTAGE_JE_SAISON);
}

export function begrenze(wert: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, wert));
}

/** „11." → „9.–10." bei Spanne, „9." bei exakt. */
export function rangText(best: number, schlecht: number): string {
  return best === schlecht ? `${best}.` : `${best}.–${schlecht}.`;
}

export const DISZIPLIN_KURZ: Record<string, string> = DISZIPLIN_KUERZEL;

export const ATTRIBUT_LABEL_DE: Record<string, string> = {
  power: "Power",
  health: "Health",
  determination: "Determination",
  stamina: "Stamina",
  speed: "Speed",
  dexterity: "Dexterity",
  awareness: "Awareness",
  intelligence: "Intelligence",
  will: "Will",
  charisma: "Charisma",
  spirit: "Spirit",
  torment: "Torment",
};
