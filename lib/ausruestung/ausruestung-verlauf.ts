/**
 * AUSRUESTUNG: Verlaufszeilen mit Spieltag-Nummer (05.12.).
 *
 * Die Nummer kommt wie ueberall in der App aus der Position der Spieltags-ID in `season.matchdayIds` (Index + 1, siehe
 * `spieltagLabel` in der Inbox); nur wenn die ID dort nicht steht (Vorsaison), zaehlt die Zahl am ID-Ende
 * (`spieltagNummer`, gleiche Zahl bei `matchday-20` und `season-2-matchday-20`). Nie die rohe ID im Text.
 */
import { spieltagNummer } from "@/lib/foundation/transfer-window-zuordnung";

export function spieltagNummerFuerId(matchdayIds: readonly string[] | null | undefined, matchdayId: string): number | null {
  const index = matchdayIds?.indexOf(matchdayId) ?? -1;
  return index >= 0 ? index + 1 : spieltagNummer(matchdayId);
}

/** Text einer Ruhm-Zeile: `Spieltag 20: +2 Ruhm`. */
export function ruhmVerlaufText(matchdayIds: readonly string[] | null | undefined, matchdayId: string, ruhm: number, holz: boolean): string {
  const nr = spieltagNummerFuerId(matchdayIds, matchdayId);
  return `${nr != null ? `Spieltag ${nr}` : "Spieltag"}: +${ruhm} Ruhm${holz ? ", Holztruhe für den ersten Sieg" : ""}`;
}

/** Text einer Ruhm-Zeile nach Regel 2: `Saison 2 · Spieltag 3: Antritt 3, Punkte 4, Favorit 1 · Holztruhe für den Tagesbesten`. */
export function ruhmVerlaufTextRegel2(
  saison: number | null,
  spieltag: number | null,
  z: { antritt: number; punkte: number; favorit: number },
  tagesbester: boolean,
): string {
  const kopf = `${saison != null ? `Saison ${saison} · ` : ""}${spieltag != null ? `Spieltag ${spieltag}` : "Spieltag"}`;
  const teile = [`Antritt ${z.antritt}`, `Punkte ${z.punkte}`, ...(z.favorit > 0 ? [`Favorit ${z.favorit}`] : [])];
  return `${kopf}: ${teile.join(", ")}${tagesbester ? " · Holztruhe für den Tagesbesten" : ""}`;
}

/** Alte Spielstaende tragen Umlaut-Ersatzschreibung im Verlauf („Ausgeruestet: ...“); nur die Anzeige wird deutsch, der Spielstand bleibt. */
export function verlaufTextDeutsch(text: string): string {
  return text.replace(/\bAusgeruestet\b/g, "Ausgerüstet");
}

const KOPF = /^(?:Saison (\d+) · )?Spieltag ((?:[a-z0-9]+-)*matchday-\d+|\d+): /;

/**
 * Anzeige einer gespeicherten Zeile. Alte Spielstaende tragen die rohe ID im Text („Spieltag matchday-20: ...“); sie wird zur
 * Nummer, und die Nummer steht dann einmal als Kopf, nicht noch einmal im Text. Zeilen ohne Spieltag im Text behalten den
 * Zaehler der Ausruestung (`spieltag`) als Kopf.
 */
export function verlaufAnzeige(
  eintrag: { spieltag: number; text: string },
  matchdayIds: readonly string[] | null | undefined,
): { kopf: string; text: string } {
  const text = verlaufTextDeutsch(eintrag.text);
  const treffer = KOPF.exec(text);
  if (treffer) {
    const roh = treffer[2]!;
    const nr = /^\d+$/.test(roh) ? Number(roh) : spieltagNummerFuerId(matchdayIds, roh);
    if (nr != null) return { kopf: `${treffer[1] ? `Saison ${treffer[1]} · ` : ""}Spieltag ${nr}`, text: text.slice(treffer[0].length) };
  }
  return { kopf: eintrag.spieltag > 0 ? `Spieltag ${eintrag.spieltag}` : "Vor dem ersten Spieltag", text };
}
