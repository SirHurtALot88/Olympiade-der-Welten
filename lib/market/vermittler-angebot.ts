/**
 * VERMITTLER MIT ZUSAGE (22.12., Stempel `vermittlerAngebot`, Doku `docs/regeln/spielervermittler.md`).
 *
 * Findet der Vermittler eines Menschen einen Klub, liegt ein echtes Angebot im Postfach (Betrag und Wechseltermin stehen fest): annehmen oder
 * ablehnen. Ohne Zusage verkauft er nichts mehr von selbst. Klubs unserer Ligen laufen ueber den Angebots-Vorgang (`legeAngebotAn`, Feld
 * `vermittler`), Auslandsklubs ueber deren Angebote. Je Auftrag liegt hoechstens ein Angebot offen; wer abgelehnt wurde, kommt nicht wieder.
 * KI-Auftraege bleiben wie bisher.
 */
import type { AngebotVorgangRecord, GameState } from "@/lib/data/olyDataTypes";
import { angebotVorgangAktiv, legeAngebotAn } from "@/lib/market/angebot-vorgang";
import { angebotLebt, hatZugesagtenWechsel } from "@/lib/market/angebot-lesen";
import { vermittlerAktiv } from "@/lib/market/spielervermittler";
import { legeVermittlerAuslandsAngebot } from "@/lib/schatten/auslands-angebote";
import { vermittlerAngebotRegelFuer as stempelFuer } from "@/lib/resolve/vermittler-angebot";

/** Gilt „erst fragen, dann verkaufen“? Nur zusammen mit dem Vermittler und dem Angebots-Vorgang (sonst gibt es kein Annehmen). */
export function verkauftNurNachZusage(gameState: GameState): boolean {
  // Mit dem Spieltag gefragt: sonst gaebe es Angebote, die das Postfach (es fragt je Spieltag) noch nicht zeigt.
  const md = gameState.matchdayState?.matchdayId ?? null;
  return stempelFuer(gameState, md) === "neu" && vermittlerAktiv(gameState, md) && angebotVorgangAktiv(gameState, md);
}

const eigene = (gameState: GameState, teamId: string, playerId: string): AngebotVorgangRecord[] =>
  (gameState.seasonState.angebote ?? []).filter((a) => a.vermittler && a.seasonId === gameState.season.id && a.verkaeuferTeamId === teamId && a.playerId === playerId);

const auslandEigene = (gameState: GameState, teamId: string, playerId: string) =>
  (gameState.seasonState.auslandsAngebotListe ?? []).filter(
    (a) => a.verkaufsweg?.art === "vermittler" && a.seasonId === gameState.season.id && a.teamId === teamId && a.playerId === playerId,
  );

/** Was gerade zu diesem Auftrag laeuft: ein offenes Angebot im Postfach oder eine Zusage. */
export function vermittlerAngebotStand(
  gameState: GameState,
  teamId: string,
  playerId: string,
): { status: "offen" | "angenommen"; klubId: string; klubName: string; betrag: number } | null {
  const angebot = eigene(gameState, teamId, playerId).find((a) => a.status === "offen" || a.status === "angenommen");
  if (angebot) {
    const klubName = gameState.teams.find((t) => t.teamId === angebot.kaeuferTeamId)?.name ?? angebot.kaeuferTeamId;
    return { status: angebot.status as "offen" | "angenommen", klubId: angebot.kaeuferTeamId, klubName, betrag: angebot.betrag };
  }
  const dort = auslandEigene(gameState, teamId, playerId).find((a) => a.status === "offen" || a.status === "angenommen");
  return dort ? { status: dort.status as "offen" | "angenommen", klubId: dort.kaeuferId, klubName: `${dort.kaeuferName} (Ausland)`, betrag: dort.betrag } : null;
}

/**
 * Fuer jeden Auftrag eines Menschen ohne laufendes Angebot das beste neue ins Postfach legen (aus `vermittler.angebote`, beste zuerst).
 * Rein; ohne Aenderung dieselbe Referenz.
 */
export function legeVermittlerAngebote(gameState: GameState): GameState {
  if (!verkauftNurNachZusage(gameState)) return gameState;
  let stand = gameState;
  for (const v of gameState.seasonState.verkaufVormerkungen ?? []) {
    if (v.vermittler?.quelle !== "mensch") continue;
    if (vermittlerAngebotStand(stand, v.teamId, v.playerId) || hatZugesagtenWechsel(stand, v.teamId, v.playerId)) continue;
    const abgelehnt = new Set([
      ...eigene(stand, v.teamId, v.playerId).filter((a) => a.status === "abgelehnt").map((a) => a.kaeuferTeamId),
      ...auslandEigene(stand, v.teamId, v.playerId).filter((a) => a.status !== "offen").map((a) => a.kaeuferId),
    ]);
    for (const bieter of v.vermittler.angebote ?? []) {
      if (abgelehnt.has(bieter.teamId)) continue;
      if (bieter.ausland) {
        const neu = legeVermittlerAuslandsAngebot(stand, { teamId: v.teamId, activePlayerId: v.activePlayerId, klubId: bieter.teamId, preis: bieter.preis });
        if (!neu) continue;
        stand = neu;
        break;
      }
      const ergebnis = legeAngebotAn(stand, { kaeuferTeamId: bieter.teamId, playerId: v.playerId, betrag: bieter.preis, anbieterart: "ki", vermittler: true });
      if (!ergebnis.ok) continue;
      stand = ergebnis.gameState;
      break;
    }
  }
  return stand;
}

/** Auftrag zurueckgenommen: noch unbeantwortete Angebote des Vermittlers enden (eine Zusage bleibt bestehen). */
export function zieheVermittlerAngeboteZurueck(gameState: GameState, teamId: string, activePlayerId: string): GameState {
  const offen = (a: AngebotVorgangRecord) => a.vermittler && a.verkaeuferTeamId === teamId && a.activePlayerId === activePlayerId && angebotLebt(a) && a.status !== "angenommen";
  const angebote = gameState.seasonState.angebote ?? [];
  const liste = gameState.seasonState.auslandsAngebotListe ?? [];
  const offenDort = (a: (typeof liste)[number]) => a.verkaufsweg?.art === "vermittler" && a.teamId === teamId && a.activePlayerId === activePlayerId && a.status === "offen";
  if (!angebote.some(offen) && !liste.some(offenDort)) return gameState;
  return {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      angebote: angebote.map((a) => (offen(a) ? { ...a, status: "verfallen" as const, grund: "vermittler_zurueck", reserviert: 0 } : a)),
      auslandsAngebotListe: liste.filter((a) => !offenDort(a)),
    },
  };
}
