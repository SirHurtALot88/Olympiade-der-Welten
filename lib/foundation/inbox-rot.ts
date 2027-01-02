/**
 * ROTE BRIEFE (Chris, 02.01.): was auf der Startseite unter „Das braucht dich“ als Karte steht, und Anfragen anderer Klubs für eigene
 * Spieler, sind im Postfach rot. Endet die Frist mit diesem Spieltag, halten sie „Weiter“ auf (Schwere `critical`); mit längerer Frist
 * sind sie nur rot. Delegierte Bereiche entscheidet der GM (`anliegenMitFrist` gibt dafür nichts zurück), ohne Blockade.
 * Reine Anzeige: nichts wird gebucht oder gespeichert. Welche Meldungen das sind, entscheidet allein `drei-karten.ts`.
 */
import type { GameInboxItem, GameState } from "@/lib/data/olyDataTypes";
import { anliegenMitFrist } from "@/lib/foundation/drei-karten";
import { gelesenIdsFuer, inboxBesitzerFuerTeam } from "@/lib/foundation/inbox-gelesen";
import { antwortAusMarken } from "@/lib/foundation/inbox-antwort";
import { ABSCHLUSS_QUELLE } from "@/lib/foundation/inbox-abschluss";

export const istRoterBrief = (item: Pick<GameInboxItem, "targetParams" | "status">) => item.status === "open" && item.targetParams.rot === true;

/** Hält „Weiter“ auf: roter Brief, dessen Frist jetzt endet. */
export const istHaltenderBrief = (item: Pick<GameInboxItem, "targetParams" | "status" | "severity">) => istRoterBrief(item) && item.severity === "critical";

/** Spieler, der nicht in deinem Kader steht (fremder Klub, Ausland). Meldungen ueber ihn sperren deinen Spieltag nie (02.01.). */
export function istFremderSpieler(gameState: Pick<GameState, "rosters">, teamId: string | null | undefined, playerId: string | null | undefined): boolean {
  return Boolean(teamId && playerId) && !gameState.rosters.some((r) => r.teamId === teamId && r.playerId === playerId);
}

export function markiereRoteBriefe(items: GameInboxItem[], gameState: GameState): GameInboxItem[] {
  const teams = [...new Set(items.map((item) => item.teamId).filter((id): id is string => Boolean(id)))];
  const rot = new Map<string, boolean>();
  const marken = new Map<string, ReadonlySet<string>>();
  for (const teamId of teams) {
    for (const [id, halt] of anliegenMitFrist(gameState, teamId, items)) rot.set(id, halt);
    marken.set(teamId, gelesenIdsFuer(gameState, inboxBesitzerFuerTeam(gameState, teamId)));
  }
  const markiert = items.map((item) => {
    // Was einmal beantwortet ist, gilt überall als erledigt (Startseite, Weiter-Knopf, Postfach).
    if (item.status === "open" && item.source === "player_training_wish" && item.teamId && antwortAusMarken(marken.get(item.teamId) ?? [], item)) {
      return { ...item, status: "done" as const };
    }
    if (!rot.has(item.itemId)) return item;
    const halt = rot.get(item.itemId)!;
    return { ...item, severity: halt ? ("critical" as const) : item.severity === "critical" ? ("critical" as const) : ("warning" as const), targetParams: { ...item.targetParams, rot: true } };
  });
  // Ausnahme ist die eigene offene Zusage („X hat zugestimmt“): das ist dein Wechsel, keine Nachricht ueber andere.
  return markiert.map((item) =>
    item.severity === "critical" && item.source !== ABSCHLUSS_QUELLE && istFremderSpieler(gameState, item.teamId, item.playerId)
      ? { ...item, severity: "warning" as const }
      : item,
  );
}
