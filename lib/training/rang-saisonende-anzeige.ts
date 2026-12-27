/**
 * Anzeige zum Rang am Saisonende (25.12.): legt die Serverrechnung (`rang-saisonende.ts`, alle Spieler weitergerechnet) über die
 * Prognosezeilen der Trainingsseite. Läuft im Browser; ohne Serverdaten bleiben die Zeilen, wie sie sind.
 */
import type { DisziplinTrainingsPrognoseZeile } from "@/lib/training/disziplin-trainings-prognose";
import type { RangAmSaisonende } from "@/lib/training/rang-saisonende";

export type WeltPrognoseZeile = DisziplinTrainingsPrognoseZeile & {
  /** Voraussichtlicher Platz in der eigenen Liga am Saisonende (1 = bester), `null` solange bzw. wenn nicht gerechnet. */
  ligaRangEnde: number | null;
  /** Platz in der eigenen Liga heute, aus derselben Serverrechnung. */
  ligaRangHeute: number | null;
};

/** „150 → ~141.“: rauf (kleinere Zahl) ist gut und grün, runter rot, gleich ohne Farbe. */
export function rangTon(heute: number | null, ende: number | null): string {
  if (heute == null || ende == null || heute === ende) return "bc-delta bc-null";
  return ende < heute ? "bc-delta bc-plus" : "bc-delta bc-minus";
}

export function mitWeltPrognose(
  zeilen: readonly DisziplinTrainingsPrognoseZeile[],
  welt: RangAmSaisonende | null,
  playerId: string | null,
): WeltPrognoseZeile[] {
  const eigene = playerId ? welt?.spieler[playerId] : undefined;
  return zeilen.map((z) => {
    const s = eigene?.[z.disziplinId];
    if (!s || !welt) return { ...z, ligaRangEnde: null, ligaRangHeute: null };
    let besser = 0;
    for (const [id, zellen] of Object.entries(welt.spieler)) {
      if (id !== playerId && (zellen[z.disziplinId]?.eignung ?? 0) > s.eignung) besser += 1;
    }
    return {
      ...z,
      prognose: s.eignung,
      delta: Number((s.eignung - z.heute).toFixed(2)),
      kaderRangPrognose: z.kaderRangPrognose == null ? null : besser + 1,
      ligaRangEnde: s.rang,
      ligaRangHeute: s.rangHeute,
    };
  });
}
