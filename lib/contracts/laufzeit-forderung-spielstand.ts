/**
 * LAUFZEIT-FORDERUNG AM SPIELSTAND (Chris 28.11., docs/design/verhandlungsfenster-laufzeit-28-11.md). Liest, was die reine Rechnung
 * `lib/contracts/laufzeit-forderung.ts` braucht: Marktwert-Perzentil des Spielers unter allen Spielern mit Vertrag und seine Leistung im
 * Marktwert-Bracket. Regel-Stempel `seasonState.wirtschaftsRegeln.laufzeitForderung` (neues Spiel ab Saison 1, laufender Spielstand ab
 * dem naechsten Saisonwechsel; Rueckweg `OLY_LAUFZEIT_FORDERUNG=aus`, Notbremse `aus-sofort`).
 *
 * EINE RECHENSTELLE: Verhandlungsvorschau (Kauf und Verlaengerung, Mensch und KI), KI-Schnellkauf und Vertragswert W fragen
 * `laufzeitFensterFuer` — ohne gueltigen Stempel kommt `null` und alles rechnet wie vorher.
 */
import type { GameState, Player, RosterEntry, TeamStrategyProfile } from "@/lib/data/olyDataTypes";
import { laufzeitFenster, laufzeitFestigkeit, type LaufzeitFenster } from "@/lib/contracts/laufzeit-forderung";
import { laufzeitAnziehung, laufzeitTendenzInfo } from "@/lib/contracts/laufzeit-tendenz";
import { buildTransfermarktRosterTokenCounts, calculateTransfermarktFit, hasMercenaryTrait, type TransfermarktRosterTokenCounts } from "@/lib/market/transfermarkt-fit";
import { laufzeitTendenzAktivFuer } from "@/lib/resolve/laufzeit-tendenz";
import { rufFuer } from "@/lib/sponsors/sponsor-sterne-eingaben";
import { buildPlayerContractPreference } from "@/lib/market/contract-negotiation-preview";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { buildTransfermarktSaleFactorBreakdown } from "@/lib/market/transfermarkt-sale-factor";
import { wirtschaftsRegel } from "@/lib/resolve/wirtschafts-regeln";
import { wunschlaufzeitNachStaerke } from "@/lib/contracts/handgeld";
import { marktwertPerzentilListe } from "@/lib/contracts/handgeld-spielstand";
import { handgeldAktivFuer } from "@/lib/resolve/handgeld-regel";

/** Gilt die Laufzeit-Forderung in der laufenden Saison? Nur ueber den Stempel. */
export function laufzeitForderungAktiv(gameState: Parameters<typeof wirtschaftsRegel>[0]): boolean {
  return wirtschaftsRegel(gameState, "laufzeitForderung") === "neu";
}

const mwListeCache = new WeakMap<object, { laenge: number; werte: number[] }>();

function marktwertVon(player: Player): number {
  const mw = resolvePlayerEconomyContract({ player }).marketValue;
  return typeof mw === "number" && Number.isFinite(mw) ? mw : 0;
}

/** Marktwerte aller Spieler mit Vertrag, aufsteigend (je `rosters`-Liste zwischengespeichert). */
function ligaMarktwerte(gameState: GameState): number[] {
  const schluessel = (gameState.rosters ?? []) as object;
  const vorhanden = mwListeCache.get(schluessel);
  if (vorhanden && vorhanden.laenge === (gameState.rosters ?? []).length) return vorhanden.werte;
  const byId = new Map((gameState.players ?? []).map((p) => [p.id, p] as const));
  const werte = (gameState.rosters ?? [])
    .map((r) => byId.get(r.playerId))
    .filter((p): p is Player => Boolean(p))
    .map(marktwertVon)
    .sort((a, b) => a - b);
  mwListeCache.set(schluessel, { laenge: (gameState.rosters ?? []).length, werte });
  return werte;
}

/** Anteil der Spieler mit Vertrag, deren Marktwert unter dem dieses Spielers liegt (0..1; Gleichstand zaehlt halb). */
export function marktwertPerzentil(gameState: GameState, player: Player): number {
  const werte = ligaMarktwerte(gameState);
  if (werte.length === 0) return 0.5;
  const mw = marktwertVon(player);
  let unter = 0;
  let gleich = 0;
  for (const w of werte) {
    if (w < mw) unter += 1;
    else if (w === mw) gleich += 1;
  }
  return Math.min(1, Math.max(0, (unter + gleich / 2) / werte.length));
}

function leistungImBracket(gameState: GameState, player: Player, rosterEntry: RosterEntry | null): number {
  try {
    const f = buildTransfermarktSaleFactorBreakdown(gameState, player, rosterEntry).saleFactor;
    return typeof f === "number" && Number.isFinite(f) && f > 0 ? f : 1;
  } catch {
    return 1;
  }
}

/** Festigkeit eines Spielers am Spielstand (Marktwert-Perzentil 60 %, Leistung im Bracket 40 %). */
export function laufzeitFestigkeitFuer(
  gameState: GameState,
  player: Player,
  rosterEntry?: RosterEntry | null,
  leistungsFaktor?: number | null,
): number {
  return laufzeitFestigkeit({
    mwPerzentil: marktwertPerzentil(gameState, player),
    leistungsFaktor: leistungsFaktor ?? leistungImBracket(gameState, player, rosterEntry ?? null),
  });
}

const fitKaderCache = new WeakMap<object, Map<string, { spieler: Player[]; zaehler: TransfermarktRosterTokenCounts }>>();

/**
 * Team-Fit des Spielers zum Kader dieses Teams (dieselbe Rechnung wie die Fit-Spalte: `calculateTransfermarktFit` mit den Kaderspielern).
 * Mercenaries sind von der Fit-Wirkung ausgenommen (`null`). Ist der Spieler selbst im Kader (Verlaengerung), zaehlt der RESTLICHE Kader.
 * Der Kader des Teams wird je `rosters`-Liste einmal aufbereitet; so kostet jeder weitere Kandidat der KI nur die Fit-Summe.
 */
export function laufzeitTeamFit(gameState: GameState, teamId: string, player: Player): number | null {
  if (hasMercenaryTrait({ traitsPositive: player.traitsPositive ?? [], traitsNegative: player.traitsNegative ?? [] })) return null;
  const rosters = (gameState.rosters ?? []) as object;
  let jeTeam = fitKaderCache.get(rosters);
  if (!jeTeam) {
    jeTeam = new Map();
    fitKaderCache.set(rosters, jeTeam);
  }
  let kader = jeTeam.get(teamId);
  if (!kader) {
    const byId = new Map((gameState.players ?? []).map((p) => [p.id, p] as const));
    const spieler = (gameState.rosters ?? [])
      .filter((r) => r.teamId === teamId)
      .map((r) => byId.get(r.playerId))
      .filter((p): p is Player => Boolean(p));
    kader = { spieler, zaehler: buildTransfermarktRosterTokenCounts(spieler) };
    jeTeam.set(teamId, kader);
  }
  const imKader = kader.spieler.some((p) => p.id === player.id);
  const rest = imKader ? kader.spieler.filter((p) => p.id !== player.id) : kader.spieler;
  const fit = calculateTransfermarktFit(player, rest, { teamId, ...(imKader ? {} : { rosterTokenCounts: kader.zaehler }) }).teamFit;
  return typeof fit === "number" && Number.isFinite(fit) ? fit : null;
}

/** Teamruf 0..100 (Sponsor-Ruf `rufFuer`, im Saisonstempel eingefroren) oder `null`, wenn das Team keinen hat. */
function laufzeitTeamRuf(gameState: GameState, teamId: string): number | null {
  try {
    const wert = rufFuer(gameState)[teamId]?.wert;
    return typeof wert === "number" && Number.isFinite(wert) ? wert : null;
  } catch {
    return null;
  }
}

/**
 * Das Laufzeit-Fenster eines Spielers fuer ein Angebot dieses Teams, oder `null`, solange die Regel nicht gilt. Das Wunschprofil kommt aus
 * `buildPlayerContractPreference` (dasselbe, das die Verhandlung und der Rabatt lesen), die Festigkeit aus dem Spielstand.
 *
 * TENDENZ (Stempel `laufzeitTendenz`, nur mit `teamId`): Fit und Teamruf des ANGEBOTENDEN Teams verschieben das Fenster und skalieren den Aufschlag,
 * und es gibt keine harte Ablehnung mehr (`laufzeit-tendenz.ts`). Ohne `teamId` oder ohne Stempel bleibt das Fenster wie bisher.
 */
export function laufzeitFensterFuer(
  gameState: GameState,
  player: Player | null | undefined,
  input: { profil?: TeamStrategyProfile | null; rosterEntry?: RosterEntry | null; leistungsFaktor?: number | null; teamId?: string | null } = {},
): LaufzeitFenster | null {
  if (!player || !laufzeitForderungAktiv(gameState)) return null;
  const pref = buildPlayerContractPreference(player, input.profil ?? null);
  if (!pref) return null;
  // WUNSCHLAUFZEIT JE STAERKE (H1, Stempel `handgeldRegel`; Leistungswert, nie der Marktwert: Gehaltsseite, Papier Abschnitt 3): Stars wollen lang, Rotationsspieler kurz; nur mit Regel, sonst das Profil wie bisher.
  const profil = handgeldAktivFuer(gameState) ? wunschlaufzeitNachStaerke(pref, marktwertPerzentilListe(gameState, player, "leistung")) : pref;
  const festigkeit = laufzeitFestigkeitFuer(gameState, player, input.rosterEntry ?? null, input.leistungsFaktor ?? null);
  const teamId = input.teamId ?? input.rosterEntry?.teamId ?? null;
  const tendenz = teamId && laufzeitTendenzAktivFuer(gameState)
    ? laufzeitTendenzInfo(laufzeitAnziehung({ fit: laufzeitTeamFit(gameState, teamId, player), ruf: laufzeitTeamRuf(gameState, teamId) }))
    : null;
  return laufzeitFenster(profil, festigkeit, tendenz);
}
