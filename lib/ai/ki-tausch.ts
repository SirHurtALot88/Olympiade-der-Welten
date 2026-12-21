/**
 * KI-TAUSCH (Chris 21.12., Stempel `kiAngebote`): ein KI-Team, dessen Gehaltsrahmen nach dem Draft voll oder ueberzogen ist, darf einen fremden Spieler
 * trotzdem holen, wenn dafuer ein eigener Spieler geht, der das Gehalt deckt. Der Kauf rechnet dann mit dem Rahmen PLUS dem Gehalt des Abgangs,
 * dieselbe Rechnung wie der Vorstand beim Kauf nach dem Abgang. Der Abgang ist FEST an den Kauf gekoppelt: er wird erst im Wechsel selbst
 * verkauft (vor dem Kauf, am freien Markt), scheitert der Kauf, wird alles zurueckgenommen. So steigt das Gesamtgehalt nie ueber den Rahmen.
 * Der Kader bleibt gleich gross (1 gegen 1), ein volles Kaeufer-Team darf deshalb auch bieten. Rein, ohne Zustand; eine Zeile in `kaeufer-gebot.ts`,
 * `ki-angebote.ts` und `angebot-vorgang.ts` ruft diese Datei.
 */
import type { AngebotVorgangRecord, GameState } from "@/lib/data/olyDataTypes";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { executeLocalTransfermarktSell } from "@/lib/market/transfermarkt-local-service";
import type { PersistenceService } from "@/lib/persistence/types";
import { kiAngeboteAktivFuer } from "@/lib/resolve/ki-angebote";

/** Die besten so vielen Spieler (nach Marktwert) gibt ein Team nie als Abgang her (Kaderstaerke zaehlt die besten 6). */
const TAUSCH_GESCHUETZT = 6;
const TAUSCH_QUELLE = "angebot_vorgang";

export type TauschAbgang = { playerId: string; salary: number };

/** Gilt der Tausch in diesem Spielstand? Hinter `kiAngebote` (Rueckweg `OLY_KI_ANGEBOTE=alt`). */
export function kiTauschAktivFuer(gameState: GameState): boolean {
  return kiAngeboteAktivFuer(gameState);
}

/**
 * Der Spieler, den `teamId` fuer ein Ziel mit `zielGehalt` abgibt: nicht unter den besten sechs, nicht schon vergeben, sein Gehalt deckt das, was am Rahmen fehlt
 * (`zielGehalt - frei`). Unter den passenden der mit dem kleinsten Marktwert (Gleichstand nach Kennung). `null`, wenn keiner passt.
 */
export function waehleTauschAbgang(
  gameState: GameState,
  teamId: string,
  zielGehalt: number,
  frei: number,
  vergeben: ReadonlySet<string>,
): TauschAbgang | null {
  const noetig = zielGehalt - frei;
  const spielerJeId = new Map(gameState.players.map((spieler) => [spieler.id, spieler] as const));
  const eigene = gameState.rosters
    .filter((eintrag) => eintrag.teamId === teamId)
    .map((eintrag) => ({ eintrag, wert: marktwertFuer(gameState, spielerJeId.get(eintrag.playerId)) }))
    .sort((a, b) => b.wert - a.wert || (a.eintrag.playerId < b.eintrag.playerId ? -1 : 1));
  const frei_ = eigene.slice(TAUSCH_GESCHUETZT).filter((zeile) => !vergeben.has(zeile.eintrag.playerId) && (zeile.eintrag.salary ?? 0) >= noetig - 1e-9);
  if (frei_.length === 0) return null;
  frei_.sort((a, b) => a.wert - b.wert || (a.eintrag.playerId < b.eintrag.playerId ? -1 : 1));
  const wahl = frei_[0]!;
  return { playerId: wahl.eintrag.playerId, salary: wahl.eintrag.salary ?? 0 };
}

/**
 * Im Wechsel, VOR dem Kauf: verkauft den gekoppelten Abgang des Kaeufers am freien Markt. Wirft, wenn das nicht geht (der Aufrufer nimmt dann alles zurueck).
 * Ohne Abgang im Vorgang ein No-Op.
 */
export function verkaufeTauschAbgang(
  input: { saveId: string; persistence: PersistenceService },
  snapshot: GameState,
  angebot: Pick<AngebotVorgangRecord, "id" | "kaeuferTeamId" | "tauschAbgangPlayerId">,
  schluessel: string,
): void {
  const abgang = angebot.tauschAbgangPlayerId;
  if (!abgang) return;
  const roster = snapshot.rosters.find((eintrag) => eintrag.teamId === angebot.kaeuferTeamId && eintrag.playerId === abgang);
  if (!roster) throw new Error("tausch_abgang_nicht_mehr_im_kader");
  const verkauf = executeLocalTransfermarktSell({
    saveId: input.saveId,
    seasonId: snapshot.season.id,
    teamId: angebot.kaeuferTeamId,
    activePlayerId: roster.id,
    transferSource: TAUSCH_QUELLE,
    idempotencyKey: `${schluessel}:tausch-abgang`,
  });
  if (!verkauf.activePlayerRemoved) throw new Error("tausch_abgang_nicht_verkaeuflich");
}

/** Haengt den gekoppelten Abgang an einen eben angelegten Vorgang (die Angebotswege kennen kein Feld dafuer). Ohne Abgang dieselbe Referenz. */
export function mitTauschAbgang(gameState: GameState, angebotId: string, abgang: string | null | undefined): GameState {
  if (!abgang) return gameState;
  return {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      angebote: (gameState.seasonState.angebote ?? []).map((eintrag) => (eintrag.id === angebotId ? { ...eintrag, tauschAbgangPlayerId: abgang } : eintrag)),
    },
  };
}
