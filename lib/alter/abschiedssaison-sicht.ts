/**
 * ABSCHIEDSSAISON, AUSLIEFERUNG (28.12., Teil `abschiedssaison`): was der Browser eines Menschen ueber Karriereenden bekommt.
 * Laeuft in `nebelKasseFuerBrowser`, also auf jedem Weg, auf dem ein Spielstand den Server verlaesst.
 *
 *  - das verdeckte Karriereende-Alter jedes Spielers faehrt nie mit
 *  - bis zum Saisonende nur die Karriereenden, die der Betrachter schon kennt; keine "macht weiter"-Ziehungen
 *  - keine Meldungen fremder Klubs, die ein nur intern gesagtes Karriereende nennen
 *
 * Gegenstueck am Schreibweg: `ergaenzeVerdeckteKarriere` (der Server gewinnt immer). Rein, client- und serversicher.
 */
import { ABSCHIED_TEIL, KARRIERE_ALTER_VERDECKT, ansageBekannt } from "@/lib/alter/abschiedssaison-kern";
import type { GameState } from "@/lib/data/olyDataTypes";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";

/** Meldungen an den eigenen Klub, die Karriereenden nennen (KV1-Meldung zur Saisonmitte, Brief S11). */
const istAbschiedsMeldung = (e: { katalogNr: string; id: string }) => e.katalogNr === "S11" || (e.katalogNr === "KV1" && e.id.endsWith(":mitte"));

export function karriereFuerBrowser<T extends GameState>(gameState: T, fremdeTeams: ReadonlySet<string>): T {
  if (!menschenTeilAktiv(gameState, ABSCHIED_TEIL)) return gameState;
  const eigene = gameState.teams.map((t) => t.teamId).filter((id) => !fremdeTeams.has(id));
  const buch = gameState.seasonState.karriereBuch;
  const ereignisBuch = gameState.seasonState.ereignisBuch;
  const offen = buch && !buch.ausgefuehrt;
  return {
    ...gameState,
    ...(gameState.playerLifecycle ? { playerLifecycle: gameState.playerLifecycle.map((l) => ({ ...l, karriereEnde: KARRIERE_ALTER_VERDECKT })) } : {}),
    seasonState: {
      ...gameState.seasonState,
      ...(offen
        ? {
            karriereBuch: {
              ...buch,
              entscheidungen: buch.entscheidungen
                .filter((e) => e.ende && [null, ...eigene].some((teamId) => ansageBekannt(gameState, e, teamId)))
                // Chance und Zusatzjahre sind Innenwissen und fahren vor dem Saisonende nicht mit.
                .map((e) => ({ ...e, chance: 0, zusatzJahre: 0 })),
            },
          }
        : {}),
      ...(ereignisBuch ? { ereignisBuch: { ...ereignisBuch, eintraege: ereignisBuch.eintraege.filter((e) => !(istAbschiedsMeldung(e) && fremdeTeams.has(e.teamId))) } } : {}),
    },
  };
}

/** Schreibweg: Karriereende-Buch und Lebenslauf schreibt nur der Server; ausgeblendete Meldungen kommen zurueck. */
export function ergaenzeVerdeckteKarriere<T extends GameState>(vomClient: T, vomServer: GameState): T {
  const client = vomClient.seasonState.ereignisBuch;
  const server = vomServer.seasonState.ereignisBuch;
  const da = new Set(client?.eintraege.map((e) => e.id));
  const fehlend = client && server ? server.eintraege.filter((e) => istAbschiedsMeldung(e) && !da.has(e.id)) : [];
  return {
    ...vomClient,
    ...(vomServer.playerLifecycle ? { playerLifecycle: vomServer.playerLifecycle } : {}),
    seasonState: {
      ...vomClient.seasonState,
      ...(vomServer.seasonState.karriereBuch !== undefined ? { karriereBuch: vomServer.seasonState.karriereBuch } : {}),
      ...(fehlend.length ? { ereignisBuch: { ...client!, eintraege: [...client!.eintraege, ...fehlend] } } : {}),
    },
  };
}
