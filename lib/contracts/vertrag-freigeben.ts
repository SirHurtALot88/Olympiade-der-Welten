/**
 * SPIELER FREIGEBEN (Chris 22.12.: „man kann spieler auch freigeben, das bedeutet team und spieler wissen dass der vertrag nicht verlaengert wird“; Stempel
 * `verlaengerungPlan`). Im letzten Vertragsjahr sagt der Klub, dass er nicht verlaengert. Das ist eine Information (Chris 22.12.): ab wann andere Klubs mit dem Spieler reden
 * duerfen, regelt allein der Vorvertrag. Seine Moral sinkt je nach Rolle und Charakter, zuruecknehmen geht, kostet aber Vertrauen (halbe Moral-Strafe bleibt, die
 * Forderung steigt). Rein, ohne Speicherzugriff.
 */
import type { GameState, Player, RosterEntry } from "@/lib/data/olyDataTypes";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { alleTraitsVon } from "@/lib/marketing/marketing-klausel";
import { verlaengerungPlanAktivFuer } from "@/lib/resolve/verlaengerung-plan";

/** Moral-Punkte je Rolle (Rang nach Marktwert im Kader). Ergaenzungsspieler trifft es kaum. */
export const FREIGABE_STRAFE = { TRAEGER: 14, STAMM: 9, ERGAENZUNG: 2, HOECHSTENS: 22 } as const;

export type FreigabeGrund = "regel_aus" | "nicht_im_kader" | "nicht_letztes_jahr" | "schon_freigegeben" | "nicht_freigegeben" | "schon_unterschrieben";
export type FreigabeErgebnis = { ok: true; gameState: GameState } | { ok: false; grund: FreigabeGrund };

export function istFreigegeben(gameState: GameState, entry: RosterEntry | null | undefined): boolean {
  const f = entry?.nichtVerlaengern;
  if (!entry || !f || !verlaengerungPlanAktivFuer(gameState)) return false;
  return f.seasonId === gameState.season.id && f.teamId === entry.teamId;
}

export function freigabeZurueckgenommen(gameState: GameState, entry: RosterEntry | null | undefined): boolean {
  const f = entry?.freigabeZurueckgenommen;
  if (!entry || !f || !verlaengerungPlanAktivFuer(gameState)) return false;
  return f.seasonId === gameState.season.id && f.teamId === entry.teamId;
}

export function darfFreigegebenWerden(gameState: GameState, entry: RosterEntry | null | undefined): boolean {
  return (
    !!entry &&
    verlaengerungPlanAktivFuer(gameState) &&
    (gameState.gamePhase ?? "season_active") === "season_active" &&
    entry.contractLength === 1 &&
    entry.contractStatus !== "renewal_pending" &&
    entry.contractStatus !== "out_of_contract" &&
    entry.contractStatus !== "released" &&
    !istFreigegeben(gameState, entry)
  );
}

function grundstrafe(gameState: GameState, entry: RosterEntry, player: Player): number {
  const wert = new Map(gameState.players.map((p) => [p.id, p.marketValue ?? 0] as const));
  const eigener = wert.get(entry.playerId) ?? 0;
  const rang = 1 + gameState.rosters.filter((r) => r.teamId === entry.teamId && (wert.get(r.playerId) ?? 0) > eigener).length;
  let punkte: number = rang <= 6 ? FREIGABE_STRAFE.TRAEGER : rang <= 9 ? FREIGABE_STRAFE.STAMM : FREIGABE_STRAFE.ERGAENZUNG;
  const traits = alleTraitsVon(player).map((t) => t.toLowerCase());
  if (traits.includes("loyal")) punkte *= 1.4;
  if (traits.includes("ambitious")) punkte *= 1.15;
  if (traits.includes("diva") || traits.includes("egomaniac")) punkte *= 1.25;
  if (traits.includes("mercenary")) punkte *= 0.5;
  if ((alterVonSpieler(gameState, entry.playerId) ?? 0) >= 34) punkte *= 0.7;
  return Math.min(FREIGABE_STRAFE.HOECHSTENS, Math.round(punkte));
}

/** Moral-Abzug (negativ oder 0) durch eine Freigabe; nach dem Zuruecknehmen bleibt die Haelfte bis Saisonende. */
export function freigabeMoralPunkte(gameState: GameState, entry: RosterEntry, player: Player): number {
  if (istFreigegeben(gameState, entry)) return -grundstrafe(gameState, entry, player);
  if (freigabeZurueckgenommen(gameState, entry)) return -Math.round(grundstrafe(gameState, entry, player) / 2);
  return 0;
}

function mitEintrag(gameState: GameState, entry: RosterEntry, neu: RosterEntry): GameState {
  return { ...gameState, rosters: gameState.rosters.map((r) => (r.id === entry.id ? neu : r)) };
}

export function gibSpielerFrei(
  gameState: GameState,
  input: { teamId: string; playerId: string; von: "mensch" | "ki"; spieltag: number | null },
): FreigabeErgebnis {
  if (!verlaengerungPlanAktivFuer(gameState)) return { ok: false, grund: "regel_aus" };
  const entry = gameState.rosters.find((r) => r.teamId === input.teamId && r.playerId === input.playerId);
  if (!entry) return { ok: false, grund: "nicht_im_kader" };
  if (istFreigegeben(gameState, entry)) return { ok: false, grund: "schon_freigegeben" };
  if (!darfFreigegebenWerden(gameState, entry)) return { ok: false, grund: "nicht_letztes_jahr" };
  const { freigabeZurueckgenommen: _alt, ...rest } = entry;
  return {
    ok: true,
    gameState: mitEintrag(gameState, entry, {
      ...rest,
      nichtVerlaengern: { seasonId: gameState.season.id, teamId: entry.teamId, spieltag: input.spieltag, von: input.von },
    }),
  };
}

export function nimmFreigabeZurueck(gameState: GameState, input: { teamId: string; playerId: string }): FreigabeErgebnis {
  const entry = gameState.rosters.find((r) => r.teamId === input.teamId && r.playerId === input.playerId);
  if (!entry) return { ok: false, grund: "nicht_im_kader" };
  if (!istFreigegeben(gameState, entry)) return { ok: false, grund: "nicht_freigegeben" };
  const unterschrieben = (gameState.seasonState.vorvertraege ?? []).some(
    (v) => v.seasonId === gameState.season.id && v.playerId === input.playerId && v.status === "zugesagt",
  );
  if (unterschrieben) return { ok: false, grund: "schon_unterschrieben" };
  const { nichtVerlaengern: _weg, ...rest } = entry;
  return {
    ok: true,
    gameState: mitEintrag(gameState, entry, { ...rest, freigabeZurueckgenommen: { seasonId: gameState.season.id, teamId: entry.teamId } }),
  };
}
