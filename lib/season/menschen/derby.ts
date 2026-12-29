/**
 * SPUR MENSCHEN, Schritt „derby“ nach dem Spieltag (26.12., Paket M4): traegt jedes Derby ins `derbyBuch` ein (auch Remis,
 * die Chronik liest mit) und hebt bzw. drueckt die Moral beider Kader. Die Fan-Stimmung bucht die Arena selbst
 * (`derbyStimmungFaktor`). Keine Punkte, KI- und Menschen-Klubs gleich. Regeln: lib/rivalries/derby.ts.
 * Mit dem Teil `derby-lebendig` schreibt er danach Zuendstoff und Wanderpokale fort (lib/rivalries/derby-lage.ts).
 */
import type { DerbyEintrag, GameState } from "@/lib/data/olyDataTypes";
import { aktuelleSaisonId } from "@/lib/ereignisse/buch";
import { bucheMoral } from "@/lib/ereignisse/anwenden";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import { derbyAbnutzung, derbyAm, derbyLebendig, derbyPokal, DERBY_LEBENDIG, DERBY_MORAL_PUNKTE } from "@/lib/rivalries/derby";
import { derbyLageNachSpieltag } from "@/lib/rivalries/derby-lage";
import type { MenschenSchritt } from "@/lib/season/menschen/kontext";

export const menschenDerby: MenschenSchritt = (gameState, { matchdayId }) => {
  const mitDerby = menschenTeilAktiv(gameState, "derby", matchdayId);
  const lebendig = derbyLebendig(gameState, matchdayId);
  if (!mitDerby && !lebendig) return gameState;
  const seasonId = aktuelleSaisonId(gameState);
  const neu: DerbyEintrag[] = [];
  for (const { teamId } of gameState.teams) {
    const derby = derbyAm(gameState, teamId, matchdayId);
    if (!derby) continue;
    const richtung = derby.ausgang === "sieg" ? 1 : derby.ausgang === "niederlage" ? -1 : 0;
    const punkte = (mitDerby ? DERBY_MORAL_PUNKTE : 0) + (derbyPokal(gameState, teamId, derby.rivaleTeamId) ? DERBY_LEBENDIG.pokalMoral : 0);
    const moral = Math.round(richtung * punkte * derbyAbnutzung(gameState, teamId, matchdayId) * 10) / 10;
    neu.push({ seasonId, matchdayId, teamId, rivaleTeamId: derby.rivaleTeamId, ausgang: derby.ausgang, moral });
  }
  // Zuendstoff und Pokale erst NACH der Derby-Wertung: was heute war, gilt ab dem naechsten Spiel.
  const fortschreiben = (stand: GameState) => (lebendig ? derbyLageNachSpieltag(stand, matchdayId) : stand);
  if (!neu.length) return fortschreiben(gameState);
  // Nur die laufende Saison behalten: der Nachhall wirkt nicht ueber den Saisonwechsel, das Gedaechtnis fuehrt die Chronik.
  const bisher = (gameState.seasonState.derbyBuch ?? []).filter((e) => e.seasonId === seasonId);
  let stand: GameState = { ...gameState, seasonState: { ...gameState.seasonState, derbyBuch: [...bisher, ...neu] } };
  for (const eintrag of neu) {
    if (!eintrag.moral) continue;
    const kader = stand.rosters.filter((r) => r.teamId === eintrag.teamId).map((r) => r.playerId);
    stand = bucheMoral(stand, kader, eintrag.moral);
  }
  return fortschreiben(stand);
};
