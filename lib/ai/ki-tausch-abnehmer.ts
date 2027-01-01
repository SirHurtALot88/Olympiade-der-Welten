/**
 * ABNEHMER für den Rückspieler (Stempel `kiOhneTausch`): wer kauft den Spieler, den ein KI-Klub vor einem Kauf abgeben muss? EINE Rechnung für
 * das Angebot (`kaeufer-gebot.ts`: ohne Abnehmer kein Angebot) und den Wechsel (`ki-tausch-ausfuehrung.ts`: an wen er geht). Rein, ohne Zustand
 * ausser dem Gedächtnis der Vorschau für einen Gebotslauf.
 */
import { vermittlerKaeufer } from "@/lib/ai/kaeufer-gebot";
import { tauschKandidaten } from "@/lib/ai/ki-tausch";
import { istKiTeam } from "@/lib/ai/ki-merkliste";
import { MW_PARAMETER } from "@/lib/ai/mehr-wechsel-parameter";
import { rosterMaxFuer } from "@/lib/ai/organic-squad/types";
import type { GameState, RosterEntry } from "@/lib/data/olyDataTypes";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { ersatzAuchInsAusland } from "@/lib/market/ueberschuss-kauf";
import { sucheAuslandsKaeufer } from "@/lib/schatten/auslands-angebote";
import { handschlagFuer } from "@/lib/market/handschlag";
import { kaderPlusFuer } from "@/lib/resolve/kader-regel";

export type AbnehmerKandidat = { eintrag: RosterEntry; /** Marktwert = Ausgangspreis. */ wert: number; preisMin: number };

export function abnehmerKandidat(gameState: GameState, eintrag: RosterEntry): AbnehmerKandidat {
  const wert = Math.round(marktwertFuer(gameState, gameState.players.find((p) => p.id === eintrag.playerId)) * 100) / 100;
  return { eintrag, wert, preisMin: Math.round(wert * MW_PARAMETER.drittPreisMin * 100) / 100 };
}

/** Kauf-Interesse je Spieler; Klubs ohne freien Platz sind noch nicht gefiltert (`mitFreiemPlatz`). */
export function abnehmerInteresse(gameState: GameState, kandidaten: ReadonlyArray<AbnehmerKandidat>, saveId: string | null) {
  return vermittlerKaeufer(gameState, kandidaten.map((k) => ({ playerId: k.eintrag.playerId, preisMin: k.preisMin })), saveId);
}

/**
 * UEBERSCHUSS_KAUF: nimmt ihn bei uns keiner, ist ein Auslandsklub dran, der ihn wirklich will und bezahlt (echter Klub, echter Kader; Chris 19.12.: keine Geister-Transfers).
 * Preis zwischen dem kleinsten Drittpreis und dem Marktwert.
 */
export function auslandsAbnehmer(gameState: GameState, kandidat: AbnehmerKandidat) {
  const playerId = kandidat.eintrag.playerId;
  return (sucheAuslandsKaeufer(gameState, [{ playerId, preisMin: kandidat.preisMin, preisMax: kandidat.wert }]).get(playerId) ?? []).slice(0, 4);
}

/** Die Klubs, die ihn wirklich nehmen können: nicht Käufer oder Verkäufer des Ziels, und noch ein Platz frei (`belegt` = schon verplante Plätze). */
export function mitFreiemPlatz<T extends { teamId: string }>(
  gameState: GameState,
  interessenten: ReadonlyArray<T>,
  ausser: ReadonlyArray<string>,
  belegt: ReadonlyMap<string, number> = new Map(),
): T[] {
  const grenze = rosterMaxFuer(kaderPlusFuer(gameState));
  const kader = new Map<string, number>();
  for (const eintrag of gameState.rosters) kader.set(eintrag.teamId, (kader.get(eintrag.teamId) ?? 0) + 1);
  return interessenten.filter((i) => !ausser.includes(i.teamId) && (kader.get(i.teamId) ?? 0) + (belegt.get(i.teamId) ?? 0) < grenze);
}

/**
 * Die Vorschau für EINEN Gebotslauf: nimmt irgendein Klub diesen Rückspieler? `null` = nein, sonst der Klub, dessen Platz damit verplant ist.
 * Gerechnet wird erst beim ersten Tauschgeschäft und dann einmal für alle möglichen Rückspieler aller KI-Klubs.
 */
export function abnehmerVorschau(gameState: GameState, saveId: string | null) {
  let interesse: ReturnType<typeof abnehmerInteresse> | null = null;
  const belegt = new Map<string, number>();
  const rechne = () => {
    const alle = gameState.teams
      .filter((team) => istKiTeam(gameState, team.teamId))
      .flatMap((team) => tauschKandidaten(gameState, team.teamId).map((zeile) => abnehmerKandidat(gameState, zeile.eintrag)));
    return abnehmerInteresse(gameState, alle, saveId);
  };
  return {
    finde(playerId: string, kaeuferTeamId: string, verkaeuferTeamId: string): string | null {
      if (handschlagFuer(gameState, playerId)) return null;
      interesse ??= rechne();
      const hier = mitFreiemPlatz(gameState, interesse.get(playerId) ?? [], [kaeuferTeamId, verkaeuferTeamId], belegt)[0]?.teamId;
      if (hier) return hier;
      const eintrag = ersatzAuchInsAusland(gameState, kaeuferTeamId) ? gameState.rosters.find((r) => r.teamId === kaeuferTeamId && r.playerId === playerId) : undefined;
      return eintrag ? (auslandsAbnehmer(gameState, abnehmerKandidat(gameState, eintrag))[0]?.klubId ?? null) : null;
    },
    belege(teamId: string, delta: 1 | -1) {
      belegt.set(teamId, (belegt.get(teamId) ?? 0) + delta);
    },
  };
}
