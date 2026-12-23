/**
 * OVR IM DRAFT-BRETT (Chris 19.12.): „einen OVR-Filter bei Eignung, wenn man nicht gezielt nach einer Disziplin sucht“.
 *
 * Gesamtstärke = Ø aller Disziplin-Eignungen, so wie die Scouting-Sicht sie zeigt: aus den SICHTWERTEN (Mitte der Stufe, exakt
 * nur bei gescoutet), danach auf dieselbe Stufenbreite gelegt wie jeder andere Wert dieses Spielers (`baueSichtWert`). Es wird nie
 * ein wahrer Wert oder „~Zahl“ gezeigt; Sortieren und Filtern verraten nichts Verdecktes. Reine Anzeige, keine Wertung.
 */
import { baueSichtWert, type SichtWert, type SpielerSicht } from "@/lib/market/transfermarkt-sicht";

/** Spaltenschlüssel der Stufenfarbe für OVR (`stufenSchwellen["ovr"]`, Pool = Ø der Eignungen aller Spieler). */
export const OVR_SPALTE = "ovr";

const gemerkt = new WeakMap<SpielerSicht, SichtWert>();

/** Ø der Eignungen aller Disziplinen, die die Sicht kennt; ohne einen Wert `?`. */
export function ovrAusSicht(sicht: SpielerSicht): SichtWert {
  // Unter den Scouting-Spannen kommt OVR als eigene Spanne; aus den Spannen-Mitten gemittelt verriete er den wahren Wert fast genau.
  if (sicht.ovr) return sicht.ovr;
  const alt = gemerkt.get(sicht);
  if (alt) return alt;
  let summe = 0;
  let n = 0;
  for (const w of Object.values(sicht.disziplinen)) {
    if (w.schaetzung != null && Number.isFinite(w.schaetzung)) {
      summe += w.schaetzung;
      n += 1;
    }
  }
  const wert = baueSichtWert(n > 0 ? summe / n : null, sicht.stufe);
  gemerkt.set(sicht, wert);
  return wert;
}

/** Ø der exakten Eignungen eines Spielers (für den Pool der Stufenfarbe „ovr“); `null` ohne Werte. */
export function ovrAusEignungen(ratings: Record<string, number | null | undefined> | null | undefined): number | null {
  if (!ratings) return null;
  let summe = 0;
  let n = 0;
  for (const w of Object.values(ratings)) {
    if (typeof w === "number" && Number.isFinite(w)) {
      summe += w;
      n += 1;
    }
  }
  return n > 0 ? summe / n : null;
}
