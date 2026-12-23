/**
 * SPIELER-LORE (23.12.): Geschichten je Spieler-ID in `data/source/spieler-lore.json`: Chris' Texte aus der Excel „Olympiade der Welten
 * Mark VIII“ (mit `original`, unverändert) und neue Lieferungen (mit `quelle`; einbauen mit `scripts/lore-lieferung.mjs`, Chris' Texte
 * haben Vorrang). `text` = Spieltext, `kurz` = Zeile für die Zeitung.
 * Lore wird beim LESEN übergelegt, nie in den Spielstand geschrieben: sie gilt sofort in jedem Spiel und lässt sich hier austauschen.
 * Ohne Lore-Text gilt weiter der Text am Spieler (`flavorDe`).
 *
 * Große Datei: nur serverseitig (bzw. in nachgeladenen Stücken) importieren, nie in einen Seiten-Chunk.
 */
import quelle from "@/data/source/spieler-lore.json";

type LoreEintrag = { name: string; text: string | null; kurz: string | null; original?: string; quelle?: string };

const LORE = (quelle as { spieler: Record<string, LoreEintrag> }).spieler;

export function loreTextFuer(spielerId: string): string | null {
  return LORE[spielerId]?.text ?? null;
}

/** Eine Zeile zum Spieler (für die Zeitung); `null` ohne Lore. */
export function loreKurzFuer(spielerId: string): string | null {
  return LORE[spielerId]?.kurz ?? null;
}

/** Die Geschichte, die das Spiel zeigt: Chris' Lore vor dem älteren Text am Spieler. */
export function geschichteFuer(spieler: { id: string; flavorDe?: string | null }): string | null {
  return loreTextFuer(spieler.id) ?? (spieler.flavorDe?.trim() || null);
}
