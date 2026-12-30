/**
 * SAISONSTAND „Deine Konkurrenten“ (30.12., Chris: „Das Rennen“ sagt nichts aus, durch was Besseres ersetzen). Wählt die Klubs, die im Rennen um
 * das Ziel eines Teams am nächsten dran sind, und rechnet die Schwere der Restprogramme. Reine Anzeige auf dem fertigen Liga-Modell.
 */
import type { AufAbGrenzen } from "@/lib/season/auf-abstieg";
import { kampfLinie, platzRaenge, type LigaModell, type SaisonTeam } from "@/lib/season/saisonstand-liga-modell";

export type KonkurrenzZiel = "meister" | "klasse" | "auf" | "relauf" | "spitze";

export const ZIEL_TEXT: Record<KonkurrenzZiel, string> = {
  meister: "im Kampf um die Meisterschaft",
  klasse: "im Kampf gegen den Abstieg",
  auf: "im Kampf um den Aufstieg",
  relauf: "im Kampf um die Aufstiegsspiele",
  spitze: "Stand heute",
};

export type KonkurrenzEingang = {
  liga: 1 | 2;
  grenzen: AufAbGrenzen;
  mitPlayoff: boolean;
  /** `null` = kein eigenes und kein gewähltes Team: die Spitze der Liga. */
  fokusId: string | null;
  anzahl?: number;
};

/** Ziel und Grenze (letzter Platz, der es erreicht) nach der Tabellenlage des Teams. */
export function zielVon(platz: number, liga: 1 | 2, groesse: number, grenzen: AufAbGrenzen, mitPlayoff: boolean): { ziel: KonkurrenzZiel; linie: number } {
  if (liga === 1) {
    return platz <= Math.max(3, Math.round(groesse * 0.2))
      ? { ziel: "meister", linie: 1 }
      : { ziel: "klasse", linie: kampfLinie(1, grenzen, mitPlayoff) };
  }
  if (platz <= grenzen.aufstiegBis || !mitPlayoff) return { ziel: "auf", linie: grenzen.aufstiegBis };
  return { ziel: "relauf", linie: grenzen.aufstiegChanceBis };
}

/**
 * Das Fokus-Team samt seinen nächsten Konkurrenten (`anzahl` Zeilen, nach Platz): zuerst bis zu zwei von der anderen Seite der Ziel-Grenze
 * (wer oben steht und geholt werden kann, wer von unten drückt), dann die Teams mit dem kleinsten Punkte- bzw. Platzabstand.
 */
export function waehleKonkurrenten<Z>(modell: LigaModell<Z>, eingang: KonkurrenzEingang): { ziel: KonkurrenzZiel; fokus: SaisonTeam<Z> | null; teams: SaisonTeam<Z>[] } {
  const { liga, grenzen, mitPlayoff, fokusId, anzahl = 5 } = eingang;
  const fokus = fokusId ? (modell.nachId.get(fokusId) ?? null) : null;
  if (!fokus) return { ziel: "spitze", fokus: null, teams: modell.teams.slice(0, anzahl) };
  const { ziel, linie } = zielVon(fokus.platz, liga, modell.groesse, grenzen, mitPlayoff);
  const drin = fokus.platz <= linie;
  const andere = modell.teams.filter((t) => t.id !== fokus.id);
  const gegenseite = andere
    .filter((t) => (drin ? t.platz > linie : t.platz <= linie))
    .sort((a, b) => (drin ? a.platz - b.platz : b.platz - a.platz))
    .slice(0, 2);
  const punkteAbstand = (t: SaisonTeam<Z>) => (t.punkte != null && fokus.punkte != null ? Math.abs(t.punkte - fokus.punkte) : 0);
  const naechste = andere
    .filter((t) => !gegenseite.includes(t))
    .sort((a, b) => punkteAbstand(a) - punkteAbstand(b) || Math.abs(a.platz - fokus.platz) - Math.abs(b.platz - fokus.platz) || a.platz - b.platz);
  const teams = [fokus, ...gegenseite, ...naechste].slice(0, anzahl).sort((a, b) => a.platz - b.platz);
  return { ziel, fokus, teams };
}

/**
 * Schwere der Restprogramme: Gegner im Schnitt auf Platz X (vor dem ersten Spieltag: Rang der Kaderstärke).
 * Rang 1 = leichtestes Restprogramm (höchste Zahl im Schnitt).
 */
export function restprogramme<Z>(modell: LigaModell<Z>, hatWertung: boolean) {
  const gegnerRang = (id: string) => {
    const g = modell.nachId.get(id);
    return g ? (hatWertung ? g.platz : g.kaderRang) : null;
  };
  const schnitte = new Map<string, number>();
  for (const t of modell.teams) {
    const werte = t.rest.map((r) => gegnerRang(r.gegnerId)).filter((w): w is number => w != null);
    if (werte.length > 0) schnitte.set(t.id, werte.reduce((a, b) => a + b, 0) / werte.length);
  }
  return { gegnerRang, schnitte, raenge: platzRaenge(schnitte) };
}
