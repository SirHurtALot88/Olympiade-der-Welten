/**
 * SPUR MENSCHEN, Schritt „derby“ nach dem Spieltag (26.12., Paket M4): traegt jedes Derby ins `derbyBuch` ein (auch Remis,
 * die Chronik liest mit) und hebt bzw. drueckt die Moral beider Kader. Die Fan-Stimmung bucht die Arena selbst
 * (`derbyStimmungFaktor`). Keine Punkte, KI- und Menschen-Klubs gleich. Regeln: lib/rivalries/derby.ts.
 */
import type { DerbyEintrag, GameState } from "@/lib/data/olyDataTypes";
import { aktuelleSaisonId } from "@/lib/ereignisse/buch";
import { bucheMoral } from "@/lib/ereignisse/anwenden";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import { derbyAm, DERBY_MORAL_PUNKTE } from "@/lib/rivalries/derby";
import type { MenschenSchritt } from "@/lib/season/menschen/kontext";

export const menschenDerby: MenschenSchritt = (gameState, { matchdayId }) => {
  if (!menschenTeilAktiv(gameState, "derby", matchdayId)) return gameState;
  const seasonId = aktuelleSaisonId(gameState);
  const neu: DerbyEintrag[] = [];
  for (const { teamId } of gameState.teams) {
    const derby = derbyAm(gameState, teamId, matchdayId);
    if (!derby) continue;
    const moral = derby.ausgang === "sieg" ? DERBY_MORAL_PUNKTE : derby.ausgang === "niederlage" ? -DERBY_MORAL_PUNKTE : 0;
    neu.push({ seasonId, matchdayId, teamId, rivaleTeamId: derby.rivaleTeamId, ausgang: derby.ausgang, moral });
  }
  if (!neu.length) return gameState;
  // Nur die laufende Saison behalten: der Nachhall wirkt nicht ueber den Saisonwechsel, das Gedaechtnis fuehrt die Chronik.
  const bisher = (gameState.seasonState.derbyBuch ?? []).filter((e) => e.seasonId === seasonId);
  let stand: GameState = { ...gameState, seasonState: { ...gameState.seasonState, derbyBuch: [...bisher, ...neu] } };
  for (const eintrag of neu) {
    if (!eintrag.moral) continue;
    const kader = stand.rosters.filter((r) => r.teamId === eintrag.teamId).map((r) => r.playerId);
    stand = bucheMoral(stand, kader, eintrag.moral);
  }
  return stand;
};
