/**
 * REGEL KI_DRAFT_STORY (18.12.): KI-Draft nach Team-Geschichte.

ANLASS (Chris 18.12., nach dem Vergleich Lauf A): Die KI-Teams draften Spieler, die nicht zur Geschichte passen (Sarah „ängstlich“ bei den
Vikings, Chyros „schüchtern“ bei den Kreuzrittern, Lord Zedd bei den Lehrern, Tentacle Größe 1 bei den Riesen). Chris: „deine
Vorschläge finde ich legitim“, dazu die Bildbeschreibungen als Zusatzsignal. Die Regel selbst steht in `lib/ai/organic-squad/draft-story.ts`,
Doku `docs/regeln/ki-draft-story.md`. Wirkt nur im Draft (Saat gesetzt); ein laufender Draft wechselt nie mitten im Spiel, weil der
Stempel pro Saison gilt.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.kiDraftStory`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_KI_DRAFT_STORY` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KiDraftStory = "alt" | "neu";

export type KiDraftStoryWechsel = RegelWechsel<KiDraftStory>;

export type KiDraftStoryStempel = RegelStempel<KiDraftStory>;

export const KI_DRAFT_STORY_VORGABE: KiDraftStory = "neu";

const kern = definiereRegelStempel<KiDraftStory>({
  feld: "kiDraftStory",
  envName: "OLY_KI_DRAFT_STORY",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KI_DRAFT_STORY_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kiDraftStorySchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function kiDraftStoryStempelNachLaden(gameState: RegelStempelQuelle, schalter: KiDraftStory = kiDraftStorySchalter()): KiDraftStoryStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.kiDraftStory`. Rein und idempotent. */
export function stempleKiDraftStory<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function kiDraftStoryFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): KiDraftStory {
  return kern.fuer(gameState, matchdayId);
}
