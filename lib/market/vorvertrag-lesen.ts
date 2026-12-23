/**
 * VORVERTRAG, LESEN (22.12., Doku `docs/regeln/vorvertrag.md`): reine Fragen an `seasonState.vorvertraege`. Ohne schwere Abhaengigkeiten, damit
 * Verlaengerung, Verkauf, Auslandsangebote und Postfach sie benutzen koennen.
 */
import { istAuslandKlubId } from "@/lib/market/ausland-direktkauf";
import type { GameState, RosterEntry, VorvertragRecord } from "@/lib/data/olyDataTypes";
import { istLetzteSaison } from "@/lib/alter/karriere-ende";
import { gesamtSpieltage, gespielteSpieltage } from "@/lib/contracts/verlaengerung-in-saison";
import { mittelSpieltagNummer, transferMitteAktiv } from "@/lib/market/transfer-mitte-fenster";
import { isTransferBuyPhaseOpen } from "@/lib/market/transfer-window-policy";
import { normalPreisAktivFuer } from "@/lib/resolve/normal-preis";
import { vorvertragAktivFuer } from "@/lib/resolve/vorvertrag";

/** Vorschlaege (ungemessen). */
export const VORVERTRAG = {
  /** So viele Spieltagsabschluesse ueberlegt der Spieler nach dem ersten Angebot. */
  bedenkzeit: 2,
  /** Gewicht des Gehalts in den Punkten: Punkte = Wechselwille + gehaltsGewicht * (Angebot / Referenz - 1). */
  gehaltsGewicht: 200,
  maxOffenJeTeam: 3,
  /** Wechselwille, mit dem ein Auslandsklub ins Rennen geht. */
  auslandWechselwille: 50,
} as const;

export function vorvertragPunkte(wechselwille: number, gehalt: number, referenz: number): number {
  return Math.round((wechselwille + VORVERTRAG.gehaltsGewicht * (gehalt / Math.max(0.01, referenz) - 1)) * 100) / 100;
}

/** Erster Spieltag, nach dem angesprochen werden darf (gebuchte Spieltage), `null` ohne Saisonmitte. */
export function vorvertragAbSpieltag(gameState: GameState): number | null {
  const mitte = mittelSpieltagNummer(gameState);
  return mitte == null ? null : mitte + 1;
}

/** Darf JETZT ein Vorvertrag angeboten werden? Ab Saisonmitte bis zum letzten gebuchten Spieltag. */
export function vorvertragFensterOffen(gameState: GameState): boolean {
  if (!vorvertragAktivFuer(gameState)) return false;
  if ((gameState.gamePhase ?? "season_active") !== "season_active") return false;
  const mitte = mittelSpieltagNummer(gameState);
  const gespielt = gespielteSpieltage(gameState);
  return mitte != null && gespielt >= mitte && gespielt < gesamtSpieltage(gameState);
}

/**
 * Kann JETZT (bzw. im kommenden Winterfenster) noch gegen Abloese gekauft werden, ohne dass der Vertrag vorher ausgelaufen ist? Winterfenster offen oder noch vor uns,
 * oder das Fenster nach dem Vertrags-Tick. Danach liefe der Vertrag vor dem naechsten Fenster aus.
 */
function sofortKaufMoeglich(gameState: GameState): boolean {
  if (isTransferBuyPhaseOpen(gameState)) return true;
  const mitte = mittelSpieltagNummer(gameState);
  return (
    transferMitteAktiv(gameState) && mitte != null && (gameState.gamePhase ?? "season_active") === "season_active" && (gameState.season.currentMatchday ?? 1) <= mitte
  );
}

/**
 * Darf der Spieler NUR NOCH abloesefrei wechseln? Nach einer Zusage immer. Im letzten Vertragsjahr mit Vorvertrag: ohne `normalPreis` immer;
 * mit `normalPreis` nur dann, wenn kein Kauffenster mehr vor Vertragsende liegt (Sofortkauf gegen kleine Abloese UND Vorvertrag stehen beide offen).
 * Ausnahme Auslandsklubs: dort kann der Mensch noch niemanden direkt ansprechen, das Gebot mit Abloese bleibt der einzige Weg.
 */
export function nurNochAbloesefrei(gameState: GameState, roster: { playerId: string; teamId: string; contractLength?: number | null }): boolean {
  if (istAuslandKlubId(roster.teamId)) return false;
  if (vorvertragZugesagt(gameState, roster.playerId) != null) return true;
  if (roster.contractLength !== 1 || !vorvertragAktivFuer(gameState)) return false;
  return !(normalPreisAktivFuer(gameState) && sofortKaufMoeglich(gameState));
}

export function vorvertraegeDerSaison(gameState: GameState): VorvertragRecord[] {
  return (gameState.seasonState.vorvertraege ?? []).filter((v) => v.seasonId === gameState.season.id);
}

export function vorvertragZugesagt(gameState: GameState, playerId: string): VorvertragRecord | null {
  return vorvertraegeDerSaison(gameState).find((v) => v.playerId === playerId && v.status === "zugesagt") ?? null;
}

export function vorvertragOffeneAngebote(gameState: GameState, playerId: string): VorvertragRecord[] {
  return vorvertraegeDerSaison(gameState).filter((v) => v.playerId === playerId && v.status === "offen");
}

/** Bestes offenes Angebot (hoechste Punkte; bei Gleichstand das aeltere). */
export function vorvertragBestes(gameState: GameState, playerId: string): VorvertragRecord | null {
  return vorvertragOffeneAngebote(gameState, playerId).reduce<VorvertragRecord | null>((beste, v) => (!beste || v.punkte > beste.punkte ? v : beste), null);
}

/** Ist dieser Kadereintrag ueberhaupt ansprechbar? Laeuft aus, hoert nicht auf, hat noch nicht zugesagt. */
export function vorvertragAnsprechbar(gameState: GameState, eintrag: Pick<RosterEntry, "playerId" | "contractLength">): boolean {
  return eintrag.contractLength === 1 && !istLetzteSaison(gameState, eintrag.playerId) && !vorvertragZugesagt(gameState, eintrag.playerId);
}

/** Nach welchem Spieltag entscheidet er sich? `null` ohne offene Angebote. */
export function vorvertragEntscheidetNach(gameState: GameState, playerId: string): number | null {
  const offen = vorvertragOffeneAngebote(gameState, playerId);
  if (offen.length === 0) return null;
  const gespielt = gespielteSpieltage(gameState);
  const rest = Math.max(1, VORVERTRAG.bedenkzeit - Math.max(...offen.map((v) => v.abschluesse)));
  return Math.min(gespielt + rest, Math.max(gesamtSpieltage(gameState) - 1, gespielt + 1));
}

/** Kasse, die ein Team fuer Handgeld offener und zugesagter Vorvertraege festhaelt. */
export function vorvertragHandgeldReserviert(gameState: GameState, teamId: string): number {
  return (gameState.seasonState.vorvertraege ?? [])
    .filter((v) => v.seasonId === gameState.season.id && v.zielTeamId === teamId && (v.status === "offen" || v.status === "zugesagt"))
    .reduce((summe, v) => summe + (v.handgeld?.betrag ?? 0), 0);
}

/**
 * Sperre fuer die Verlaengerung durch den eigenen Klub: er hat schon woanders unterschrieben, oder das eigene Angebot liegt in den Punkten unter dem besten
 * fremden. `wechselwille` und `gehalt` sind die der Verlaengerung. `null` = frei (auch ohne fremde Angebote).
 */
export function vorvertragVerlaengerungsSperre(
  gameState: GameState,
  playerId: string,
  angebot: { wechselwille: number | null | undefined; gehalt: number },
): "vorvertrag_unterschrieben" | "vorvertrag_besseres_angebot" | null {
  if (!vorvertragAktivFuer(gameState)) return null;
  if (vorvertragZugesagt(gameState, playerId)) return "vorvertrag_unterschrieben";
  const bestes = vorvertragBestes(gameState, playerId);
  if (!bestes) return null;
  const eigene = vorvertragPunkte(angebot.wechselwille ?? VORVERTRAG.auslandWechselwille, angebot.gehalt, bestes.referenzGehalt);
  return eigene < bestes.punkte ? "vorvertrag_besseres_angebot" : null;
}

/** Nummer fuer die Kennung, eindeutig je Saison, Ziel und Spieler. */
export function vorvertragId(gameState: GameState, zielTeamId: string, playerId: string): string {
  const nummer = vorvertraegeDerSaison(gameState).length + 1;
  return `vorvertrag-${gameState.season.id}-${zielTeamId}-${playerId}-${nummer}`;
}

export function mitVorvertraegen(gameState: GameState, liste: VorvertragRecord[]): GameState {
  return { ...gameState, seasonState: { ...gameState.seasonState, vorvertraege: liste } };
}

/** AUSLANDSKLUB spricht einen auslaufenden Spieler an (kein Klub-Gespraech, keine Abloese): nur wenn er dort nicht weniger verdient als heute. */
export function legeAuslandVorvertragAn(
  gameState: GameState,
  input: { klubId: string; klubName: string; playerId: string; mw: number; gehalt: number; laufzeit: number },
): GameState {
  if (!vorvertragFensterOffen(gameState)) return gameState;
  const eintrag = gameState.rosters.find((r) => r.playerId === input.playerId);
  if (!eintrag || !vorvertragAnsprechbar(gameState, eintrag) || !(eintrag.salary > 0) || input.gehalt < eintrag.salary) return gameState;
  if (vorvertragOffeneAngebote(gameState, input.playerId).some((v) => v.zielTeamId === input.klubId)) return gameState;
  const referenzGehalt = eintrag.salary;
  return mitVorvertraegen(gameState, [
    ...(gameState.seasonState.vorvertraege ?? []),
    {
      id: vorvertragId(gameState, input.klubId, input.playerId),
      seasonId: gameState.season.id,
      playerId: input.playerId,
      vonTeamId: eintrag.teamId,
      zielTeamId: input.klubId,
      ausland: { name: input.klubName, mw: input.mw },
      anbieterart: "ki",
      gehalt: Math.round(input.gehalt * 100) / 100,
      laufzeit: input.laufzeit,
      handgeld: null,
      referenzGehalt,
      punkte: vorvertragPunkte(VORVERTRAG.auslandWechselwille, input.gehalt, referenzGehalt),
      abschluesse: 0,
      erstelltSpieltag: gespielteSpieltage(gameState),
      status: "offen",
    },
  ]);
}
