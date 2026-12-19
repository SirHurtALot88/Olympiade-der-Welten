/**
 * REGEL KI_DRAFT_CLAUDE (18.12.): die KI-Teams des Liga-Drafts lassen Claude (Sonnet 5.5) ihre Top 3 aus der Favoritenliste des Codes
 * waehlen. Chris 18.12.: „das kannst du eigentlich dann wie vorgeschlagen schon mal umsetzen“; Standard AUS, bis Chris einschaltet.
 * Die Mechanik steht in `lib/draft/claude-draft.ts`, Doku `docs/regeln/ki-draft-claude.md`. Der Stempel wird beim Anlegen des Spiels
 * gesetzt; ein laufender Draft wechselt nie mitten in der Saison (nur der Schalter beim Neuladen vor dem ersten gewerteten Spieltag).
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.kiDraftClaude`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_KI_DRAFT_CLAUDE` (Server):
 *   nicht gesetzt | "alt" | "aus"     Code-KI wie bisher (Standard)
 *   "an" | "neu" | "1"                Claude waehlt (nur mit `ANTHROPIC_API_KEY`, sonst weiter die Code-KI)
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KiDraftClaude = "alt" | "neu";

export type KiDraftClaudeWechsel = RegelWechsel<KiDraftClaude>;

export type KiDraftClaudeStempel = RegelStempel<KiDraftClaude>;

export const KI_DRAFT_CLAUDE_VORGABE: KiDraftClaude = "alt";

const kern = definiereRegelStempel<KiDraftClaude>({
  feld: "kiDraftClaude",
  envName: "OLY_KI_DRAFT_CLAUDE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KI_DRAFT_CLAUDE_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kiDraftClaudeSchalter = kern.schalter;

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function kiDraftClaudeStempelNachLaden(gameState: RegelStempelQuelle, schalter: KiDraftClaude = kiDraftClaudeSchalter()): KiDraftClaudeStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.kiDraftClaude`. Rein und idempotent. */
export function stempleKiDraftClaude<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  return kern.stemple(gameState);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function kiDraftClaudeFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): KiDraftClaude {
  return kern.fuer(gameState, matchdayId);
}
