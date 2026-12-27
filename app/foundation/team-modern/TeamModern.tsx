"use client";

import { JeSpieltag } from "@/components/ui/GameTerm";
import KlassenFarbTag from "@/app/foundation/KlassenFarbTag";
import { kapitaensStilLabel } from "@/lib/foundation/anzeige-labels";
import { useMemo, useState, type CSSProperties, type ReactNode } from "react";

import { klassenKartenfarbe } from "@/app/foundation/KlassenFarbTag";
import { KaderKartenHuelle, KlasseTag, TIER_KLASSE } from "@/app/foundation/team-modern/KaderKartenHuelle";
import { BcFormPfeil, BcMoralGesicht, BcPanel, BcSheet, NamenLink, useZeilenWahl } from "@/components/foundation/broadcast";
import { buildAxisPpsFromRating } from "@/components/foundation/player-portrait-card/FoundationPlayerPortraitCard";
import { achsenWert } from "@/lib/foundation/achsen-schnitt";
import { bereichFarbTip } from "@/lib/foundation/bereich-relativ";
import { potenzialAnzeigeFuer } from "@/lib/foundation/potenzial-anzeige";
import { scoutFremdSichtFuer, spannenText, scoutKaderwertSpanneFuer } from "@/lib/scouting/scout-fremd";
import { spanneMitte } from "@/lib/scouting/scout-spanne";
import type { ScoutListenSicht } from "@/lib/scouting/scout-sicht";
import { getTeamLogoModel } from "@/lib/data/mediaAssets";
import type { TeamManagementSnapshotRow } from "@/lib/foundation/team-management-overview";
import type { TeamDetailDrawerData } from "@/lib/foundation/team-detail-drawer-types";
import { formatSpanne, gehaltsSpanne10 } from "@/lib/foundation/team-seiten-ansichten";
import type { GameState, Team, TeamControlSettings } from "@/lib/data/olyDataTypes";
import { fruehStatus } from "@/lib/contracts/frueh-verlaengern";
import { istVerlaengernInSaisonOffen, verlaengernSperrText } from "@/lib/contracts/verlaengerung-in-saison";
import { evaluateGamePhaseAction } from "@/lib/foundation/game-phase-action-policy";
import { transferImmerAktiv, vertragsFensterLiegtVoraus } from "@/lib/market/vormerk-regel";
import { contractShapeLabel } from "@/lib/foundation/contract-shape-label";
import type { LeaguePlayerHeatPools } from "@/lib/foundation/player-league-heat";
import type { PlayerRatingContractRow } from "@/lib/foundation/player-rating-contract";
import type { ContractDissolutionOffer } from "@/lib/morale/contract-dissolution-service";
import {
  describePlayerStarTier,
  getPlayerStarTier,
  getPlayerStarTierShortLabel,
  isHoloPlayerStarTier,
  resolveLeagueRankFromPool,
  type PlayerStarTier,
} from "@/lib/foundation/player-star-tier";
import { mvsAlsGuete } from "@/lib/foundation/player-rating-contract";
import { deriveRosterTargets } from "@/lib/foundation/roster-limits";
import { gehaltJeSpieltag } from "@/lib/foundation/spielerprofil-modell";
import { formatAchsenWert, formatMvsKarte, formatPpKarte, kartenRaster, verkaufenStatus, verlaengernStatus } from "@/lib/foundation/team-seite-karten";
import { achseDerDisziplin, heutigeDisziplinIds, verletzteIdsVon, MUEDE_AB, type NebelStufe } from "@/lib/foundation/team-seite-modell";
import DisziplinRangLeiste, { type LeistenZeile } from "@/app/foundation/shared/DisziplinRangLeiste";
import { BELASTUNG_GRENZEN_7 } from "@/lib/foundation/stufen-farbe";
import { baueFormMoralAnzeige, type FormMoralAnzeige } from "@/lib/lineups/form-moral-anzeige";
import { formatLeagueTierLabel } from "@/lib/season/league-history";
import { getLeagueOf, isLeagueSplitActive } from "@/lib/season/league-split";
import { buildExpectedSellValueByPlayerId } from "@/lib/market/transfermarkt-expected-sell-value";
import { buildCaptainCandidateProfiles, buildCaptainEffectExplanations, getTeamCaptainEffectsTooltip } from "@/lib/morale/team-captain-service";
import { marktwertAnzeigeText } from "@/lib/marktwert/marktwert-anzeige";
import { resolveMwVkAnzeige } from "@/lib/foundation/teams-portrait-sell-value";
import { VK_ANZEIGE_WEG } from "@/lib/resolve/vk-weg";
import { buildTeamDisciplineRankRowsFromGameState } from "@/lib/foundation/team-discipline-rank-engine";
import type { ExpectedSellValueEntry } from "@/lib/market/transfermarkt-expected-sell-value";
import { nebelStufeFuer } from "@/lib/training/trainings-vorlieben-sicht";
import { useTabellenSortierung } from "@/lib/ui/tabellen-sortierung";

import { buildOrderedFoundationDisciplines } from "@/lib/foundation/tabs/teams-ui-helpers";
import { de } from "../transfermarkt-modern/tm-format";
import { Delta } from "@/components/foundation/broadcast/Delta";
import { SkalaSchild, WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import KaderLandkarte from "./KaderLandkarte";
import TeamAufloesung from "./TeamAufloesung";
import TeamDepthChart from "./TeamDepthChart";
import TeamEinsaetze from "./TeamEinsaetze";
import TeamKopf, { TeamDach, type TeamReiterId } from "./TeamKopf";
import { merkeRanksEinsprung } from "@/lib/foundation/ranks-einsprung";
import { leseTeamLigaEinsprung } from "@/lib/foundation/team-liga-einsprung";
import { ligaFeldJeKader } from "@/lib/foundation/team-seite-modell";
import type { LigaSortSchluessel } from "@/lib/foundation/team-seiten-ansichten";
import KapitaenWahl from "./KapitaenWahl";
import TeamKapitaen from "./TeamKapitaen";
import { kapitaensProfilAktiv } from "@/lib/resolve/kapitaens-profil";
import TeamLiga, { baueLigaZeilen } from "./TeamLiga";
import TeamProfil from "./TeamProfil";
import TeamTransfers from "./TeamTransfers";
import { baueVertragsKacheln } from "./vertrags-kacheln";
import { ohneDoppelte } from "./reiter-kurzwerte";
import { PassendText } from "@/components/foundation/PassendText";
import { GEHALT_IM_NEBEL, gehaltsKarte, kaderstaerkeKarte, marktwertKarte } from "@/lib/foundation/kennzahl-karte";
import FoundationSeitenKennzahlen, { type SeitenKachel, type SeitenKopfZeile } from "@/app/foundation/shell/FoundationSeitenKennzahlen";
import TeamVertraege, { type VertragsZeile } from "./TeamVertraege";
import VertragsEnde from "@/app/foundation/shared/VertragsEnde";
import { vertragsEndSaisonFuerSpieler } from "@/lib/contracts/vertragsende";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { entwicklungsplaetzeAnzahl } from "@/lib/foundation/entwicklungsplaetze-kader";
import { ForderungsMarke } from "@/app/foundation/shared/ForderungsMarke";
import { buildTeamPlayerDemandMap } from "@/lib/morale/player-demands-service";
import { offeneForderungenVon, type ForderungsAnzeige } from "@/lib/morale/forderungs-anzeige";
import { vormerkAnzeigeFuer, gehtSicher } from "@/lib/market/vormerk-anzeige";
import { tastenListe } from "@/lib/foundation/tastatur-fenster";
import { TransferlisteKnopf, TransferlisteMarke } from "@/app/foundation/transferliste/TransferlisteMarke";
import { LeidenMarken } from "@/components/foundation/leiden";
import { transferlisteStandFuer } from "@/lib/foundation/transferliste-anzeige";
import "./team-modern.css";
import "./team-ansichten.css";
import { verletztHinweis, verletzungsAngabeFuer } from "@/lib/verletzung/verletzungs-anzeige";
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";

export type TeamModernTab = TeamReiterId | "portraits";

type PortraitModel = { src: string | null; thumbSrc?: string | null; previewSrc?: string | null; initials: string };

export type TeamModernRow = {
  entry: { id: string; contractLength: number; contractShape?: "balanced" | "front_loaded" | "back_loaded" | null; salary?: number | null };
  player: {
    id: string;
    name: string;
    className: string;
    race?: string | null;
    fatigue?: number | null;
    coreStats: { pow: number | null; spe: number | null; men: number | null; soc: number | null };
    attributeSheetStats?: Partial<Record<string, number | null>> | null;
  };
  playerOvr: number | null;
  playerMvs: number | null;
  playerPps: number | null;
  ovrRank?: number | null;
  mvsRank?: number | null;
  ppsRank?: number | null;
  known?: boolean;
  caStars?: number | null;
  poStarRange?: { min: number; max: number } | null;
  caScore?: number | null;
  poScoreRange?: { min: number; max: number } | null;
};

export type TeamModernProps = {
  selectedTeam: Team;
  gameState: GameState;
  /** Team des Betrachters (`activeManagerTeamId`); bestimmt den Scouting-Nebel. */
  viewerTeamId: string | null;
  tab: TeamModernTab;
  onTab: (tab: TeamReiterId) => void;
  rows: TeamModernRow[];
  sliceSellValueByPlayerId?: Record<string, Pick<ExpectedSellValueEntry, "grossSalePrice" | "buyoutCost" | "expectedSellValue">> | null;
  playerRatingsById?: ReadonlyMap<string, PlayerRatingContractRow>;
  leaguePlayerHeatPools: LeaguePlayerHeatPools;
  getPlayerPortraitModel: (player: TeamModernRow["player"]) => PortraitModel;
  getRosterEntryDisplayMarketValue: (entry: TeamModernRow["entry"], player: TeamModernRow["player"]) => number | null;
  getRosterEntryDisplaySalary: (entry: TeamModernRow["entry"], player: TeamModernRow["player"]) => number | null;
  selectedTeamRosterActionsAvailable: boolean;
  selectedTeamCanManage?: boolean;
  /** Nur-Ansicht-Modus: sperrt auch den Verkauf im offenen Transferfenster. */
  selectedTeamReadOnly?: boolean;
  selectedTeamRosterActionHint: string | null;
  marketSellBusy: boolean;
  contractRenewalBusy: string | null;
  /** Fenster „Transferliste“ (22.12.); ohne ihn gibt es die Knoepfe nicht, die Marke „Zu verkaufen“ steht trotzdem. */
  openTransferliste?: (playerId: string) => void;
  openMarketSellModal: (
    payload: { activePlayerId: string; playerId: string; playerName: string; className: string; race: string; portraitUrl: string | null },
    teamId?: string,
  ) => void | Promise<unknown>;
  openContractRenewalNegotiation: (payload: { teamId: string; playerId: string; playerName: string; contractLength: number }) => void | Promise<unknown>;
  openPlayerDrawerById: (playerId: string, activePlayerId?: string) => void | Promise<void>;
  /** Spieler freigeben oder die Freigabe zuruecknehmen (Chris 22.12.). */
  onFreigabe?: (teamId: string, playerId: string, action: "freigeben" | "zuruecknehmen") => Promise<{ ok: boolean; reason: string | null }>;
  openTeamProfileById: (teamId: string) => void;
  onOpenRanks?: () => void;
  selectedTeamCaptainPlayerId?: string | null;
  assignTeamCaptainForSelectedTeam?: (playerId: string, rolle?: "kapitaen" | "vize") => void | Promise<void>;
  assignTeamCaptainBusy?: boolean;
  gemerkteSpielerIds?: ReadonlySet<string> | null;
  onToggleSpielerMerken?: (playerId: string) => void;
  teamGemerkt?: boolean;
  onToggleTeamMerken?: () => void;
  /** Daten fuer den Reiter Profil (`buildTeamDetailDrawerData`), nur gebaut, solange der Reiter offen ist. */
  profilData?: TeamDetailDrawerData | null;
  /** Tabellenzeilen der Saison (Platz, Punkte, Kasse, Gehalt) fuer die Liga-Uebersicht. */
  seasonStandRows?: readonly TeamManagementSnapshotRow[];
  selectedTeamControl?: TeamControlSettings | null;
  /** Ein Team aus der Liga-Uebersicht oeffnen (setzt das gewaehlte Team und den Reiter Kader). */
  onSelectTeam?: (teamId: string) => void;
  onOpenBereich?: (bereich: "finanzen" | "sponsor" | "marketing") => void;
  onOpenMarkt?: () => void;
  /** Das Team, das der angemeldete Manager steuert (null: keines). Grundlage von Scouting-Nebel und „du“; fehlt es, gilt das gewaehlte Team bei Steuerrecht. */
  meinTeamId?: string | null;
  /** Forderungen (O21): Trainingsmodus eines Spielers setzen (vorhandener Schreibweg `/api/training`). */
  onTrainingModus?: (playerId: string, modus: "leicht" | "mittel" | "hart") => void;
  /** Forderungen (O21): Trainingswunsch ablehnen (Postfach-Meldung erledigen; der Wunsch bleibt bestehen). */
  onForderungAblehnen?: (playerId: string) => void;
  /** Spieler, die ihren Vertrag aufloesen wollen (`/api/contracts/dissolution`); leer: keine Karte. */
  aufloesungen?: readonly ContractDissolutionOffer[];
  aufloesungBeschaeftigt?: string | null;
  onAufloesungEntscheiden?: (playerId: string, entscheidung: "accepted" | "declined") => void;
  /** Der angemeldete Besitzer (`effectiveActiveOwnerId`): bestimmt, welche Kassen die Liga-Ansicht exakt zeigt (Nebel-Kasse). */
  viewerOwnerId?: string | null;
};


type KartenSpieler = {
  id: string;
  row: TeamModernRow;
  rang: number;
  name: string;
  tier: PlayerStarTier | null;
  ovr: number | null;
  pps: number | null;
  mvs: number | null;
  ovrRang: number | null;
  ppsRang: number | null;
  mvsRang: number | null;
  mw: number | null;
  vk: number | null;
  diff: number | null;
  mwVkZahl: number | null;
  /** Fremder Spieler im Spannen-Spiel: Marktwert-Spanne wie in Profil und Liste (statt `mw`, das dann ihr unterer Rand ist). */
  mwText: string | null;
  gehalt: number | null;
  rest: number;
  /** Letzte Vertragssaison (Anzeige „bis einschl. S4“); sortiert wird weiter nach `rest`. */
  vertragBis: number | null;
  fm: FormMoralAnzeige | null;
  verletzt: boolean;
  /** V3: Name, Ursache und Restdauer als Hover-Text (nur bei Verletzten). */
  verletztText?: string;
  /** V3: „Diagnose · noch N Spieltage“ für die Liste. */
  verletztKurz?: string;
  muede: boolean;
  stufe: NebelStufe;
  /** Alter in Jahren (Regel `alterRegel`); `null`, solange es keins gibt. */
  alter: number | null;
  /** Spannen-Spiel, fremder Spieler: Spannen aus dem Scouting (wie im Profil); `ovr` ist dann die Mitte der Stärke-Spanne. */
  sicht: ScoutListenSicht | null;
  /** Gezeigte Spanne statt der Zahl in `ovr`; `null` = exakt. */
  ovrText: string | null;
};

const ovrAnzeige = (s: Pick<KartenSpieler, "ovr" | "ovrText">) => s.ovrText ?? (s.ovr != null ? de(s.ovr, 0) : "—");

const RANGCHIP_KUERZEL: Record<string, string> = {
  OVR: "OVR = Gesamtwert aus Können und Saisonleistung, verglichen mit den anderen Spielern (0 bis 100). Der „Attribut-Schnitt“ im Training ist ein anderer Wert: nur die zwölf Attribute.",
  "Stärke": "Stärke aus deinem Scouting (Spanne)",
  PP: "PP = Leistungspunkte (PPs) der Saison",
  MVS: "MVS = Marktwert-Score",
};

function RangChip({ label, text, rang, tier, wert }: { label: string; text: string; rang: number | null; tier: PlayerStarTier | null; wert?: ReactNode }) {
  // Mit Wertungs-Kaestchen traegt die HoverKarte des Kaestchens die Auskunft; ein `title` darueber waere ein zweiter Tooltip.
  return (
    <span className={tier ? `r-${TIER_KLASSE[tier].slice(2)}` : undefined} title={wert ? undefined : `${label}${rang != null ? ` · Rang ${rang} unter allen Spielern in Kadern` : ""}${tier ? ` · ${getPlayerStarTierShortLabel(tier)}` : ""}`}>
      <small title={RANGCHIP_KUERZEL[label]}>{label}</small>
      {wert ?? <b className="bc-t">{text}</b>}
      {rang != null ? <em className="bc-t">#{rang}</em> : null}
    </span>
  );
}

export default function TeamModern(props: TeamModernProps) {
  const { selectedTeam, gameState, viewerTeamId, tab, rows } = props;
  const eigenesTeam = Boolean(selectedTeam.humanControlled);
  // VK_WEG (Stempel `vkWeg`, Chris 21.12.): kein Verkaufspreis auf Karten, Kacheln, Liste und Sortierung; es steht der Marktwert.
  const vkWeg = VK_ANZEIGE_WEG;
  const darfVerwalten = Boolean(props.selectedTeamCanManage) && eigenesTeam;
  const [ansicht, setAnsicht] = useSeitenStand<"karten" | "liste" | "landkarte">("team:ansicht", "karten");
  const kartenWahl = useZeilenWahl();
  const [kapitaenOffen, setKapitaenOffen] = useState(false);
  const [kapitaenWahl, setKapitaenWahl] = useState<string | null>(null);
  const [vizeSofortFragen, setVizeSofortFragen] = useState(false);
  // Sprung von einer Kopfkachel nach „Alle Teams“: gewünschte Sortierung (Chris 18.12.); jeder Reiterklick setzt sie zurück.
  // Seit 21.12. stehen die Kopfkacheln des EIGENEN Teams in der ersten Kopfzeile der Shell; ihr Klick merkt die Sortierung in `team-liga-einsprung`.
  const [ligaStart, setLigaStart] = useState<{ key: LigaSortSchluessel; richtung: "auf" | "ab" } | null>(() => leseTeamLigaEinsprung());

  const reiterTab: TeamReiterId = tab === "portraits" ? "roster" : tab;

  const stufeVon = useMemo(
    () =>
      (playerId: string): NebelStufe => {
        const mein = props.meinTeamId !== undefined ? props.meinTeamId : viewerTeamId;
        return mein ? nebelStufeFuer(gameState, mein, playerId) : eigenesTeam ? 2 : 0;
      },
    [gameState, viewerTeamId, eigenesTeam, props.meinTeamId],
  );

  // Spannen-Spiel: fremde Spieler nur als Spanne. Ohne eigenes Team (`null`) ist alles fremd, das eigene Team bleibt exakt.
  const sichtVon = useMemo(() => {
    const voll = new Map(gameState.players.map((p) => [p.id, p] as const));
    return (playerId: string): ScoutListenSicht | null => {
      const mein = props.meinTeamId !== undefined ? props.meinTeamId : viewerTeamId;
      const player = voll.get(playerId);
      return !player || (!mein && eigenesTeam) ? null : scoutFremdSichtFuer(gameState, mein, player);
    };
  }, [gameState, viewerTeamId, eigenesTeam, props.meinTeamId]);

  const spanneVon = useMemo(() => (playerId: string, disziplinId: string) => sichtVon(playerId)?.disziplinen[disziplinId] ?? null, [sichtVon]);

  /* Rangmaschine einmal fuer Liga und alle 32 (Kaderstaerke = Mittel der besten 6, dieselbe Quelle wie Ranks). */
  const geordneteDisziplinen = useMemo(() => buildOrderedFoundationDisciplines(gameState.disciplines), [gameState.disciplines]);
  const rangLiga = useMemo(
    () => new Map(buildTeamDisciplineRankRowsFromGameState(gameState, geordneteDisziplinen, "scoped").map((z) => [z.teamId, z] as const)),
    [gameState, geordneteDisziplinen],
  );
  const rangAlle = useMemo(
    () => new Map(buildTeamDisciplineRankRowsFromGameState(gameState, geordneteDisziplinen, "combined").map((z) => [z.teamId, z] as const)),
    [gameState, geordneteDisziplinen],
  );
  const meinLiga = rangLiga.get(selectedTeam.teamId) ?? null;
  const heuteDisziplinen = useMemo(() => heutigeDisziplinIds(gameState), [gameState]);
  const meinAlle = rangAlle.get(selectedTeam.teamId) ?? null;
  const ligaAktiv = isLeagueSplitActive(gameState);
  // Ganzer Liganame („Liga 1“), nie die Rohkennung „liga1“.
  const ligaName = ligaAktiv ? formatLeagueTierLabel(getLeagueOf(gameState, selectedTeam.teamId)) : null;

  const verletzt = useMemo(() => verletzteIdsVon(gameState), [gameState]);
  /*
   * VK je Spieler: QUELLE IST DER SERVER-SLICE, sobald er da ist; die lokale Rechnung nur als Rueckfallebene (im kompakten
   * Client-Payload steht dort VK == MW). Dieselbe Regel wie in der Spielerliste und der alten Kaderkarte: ein leeres
   * Slice-Feld darf die lokale Ebene nicht verdraengen.
   */
  const sliceSell = props.sliceSellValueByPlayerId ?? null;
  const sellMap = useMemo<Map<string, Pick<ExpectedSellValueEntry, "grossSalePrice" | "buyoutCost" | "expectedSellValue">> | null>(() => {
    if (!eigenesTeam) return null;
    if (sliceSell && Object.keys(sliceSell).length > 0) return new Map(Object.entries(sliceSell));
    return buildExpectedSellValueByPlayerId(gameState);
  }, [eigenesTeam, sliceSell, gameState]);

  /* ---- Karten-Daten: alles aus den vorhandenen Rechenstellen (gezeigt = gebucht) ---- */
  const spieler = useMemo<KartenSpieler[]>(() => {
    const liste = rows.map((row, i): KartenSpieler => {
      const { entry, player } = row;
      const bewertung = props.playerRatingsById?.get(player.id);
      const ovrRang = row.ovrRank ?? bewertung?.ovrRank ?? resolveLeagueRankFromPool(row.playerOvr, props.leaguePlayerHeatPools.ovr);
      const ppsRang = row.ppsRank ?? bewertung?.ppsSeasonRank ?? resolveLeagueRankFromPool(row.playerPps ?? null, props.leaguePlayerHeatPools.pps);
      const mvsRang = row.mvsRank ?? bewertung?.mvsRank ?? resolveLeagueRankFromPool(row.playerMvs, props.leaguePlayerHeatPools.mvs);
      const mw = props.getRosterEntryDisplayMarketValue(entry, player);
      const vkEintrag = sellMap?.get(player.id) ?? null;
      const anzeige = resolveMwVkAnzeige({ marketValue: mw, vkBrutto: vkEintrag?.grossSalePrice, vkSichtbar: eigenesTeam && !vkWeg });
      const gehaltRoh = props.getRosterEntryDisplaySalary(entry, player);
      const stufe = stufeVon(player.id);
      const fm = stufe >= 2 ? baueFormMoralAnzeige(gameState, player.id) : null;
      const fatigue = typeof player.fatigue === "number" && Number.isFinite(player.fatigue) ? player.fatigue : null;
      const sicht = sichtVon(player.id);
      const mwAnzeigeVonSpieler = gameState.players.find((p) => p.id === player.id)?.marktwertAnzeige;
      return {
        id: player.id,
        row,
        rang: i + 1,
        name: player.name,
        tier: sicht ? null : getPlayerStarTier(ovrRang),
        sicht,
        ovr: sicht ? (sicht.staerke ? spanneMitte(sicht.staerke) : null) : row.playerOvr,
        ovrText: sicht ? (sicht.staerke ? spannenText(sicht.staerke) : "?") : null,
        pps: row.playerPps,
        mvs: row.playerMvs,
        ovrRang: sicht ? null : ovrRang,
        ppsRang,
        mvsRang,
        mw,
        vk: anzeige.istVk ? anzeige.zahl : null,
        diff: anzeige.differenz,
        mwVkZahl: anzeige.zahl,
        mwText: sicht && mwAnzeigeVonSpieler && !mwAnzeigeVonSpieler.exakt ? marktwertAnzeigeText(mwAnzeigeVonSpieler, 0) : null,
        gehalt: eigenesTeam && typeof gehaltRoh === "number" && Number.isFinite(gehaltRoh) ? gehaltRoh : null,
        rest: entry.contractLength,
        vertragBis: vertragsEndSaisonFuerSpieler(gameState, player.id, selectedTeam.teamId),
        fm,
        verletzt: verletzt.has(player.id),
        verletztText: verletzt.has(player.id) ? verletztHinweis(gameState, player.id) : undefined,
        verletztKurz: verletzt.has(player.id) ? verletzungsAngabeFuer(gameState, player.id)?.kurz : undefined,
        muede: fatigue != null && fatigue >= MUEDE_AB,
        stufe,
        alter: alterVonSpieler(gameState, player.id),
      };
    });
    // Verdeckt: die Reihenfolge (und damit „#“ und Gleichstände) darf nur aus Sichtbarem kommen, nie aus dem wahren OVR.
    if (!liste.some((s) => s.sicht)) return liste;
    return liste
      .sort((a, b) => (b.ovr ?? -1) - (a.ovr ?? -1) || (b.pps ?? -1) - (a.pps ?? -1) || a.name.localeCompare(b.name, "de"))
      .map((s, i) => ({ ...s, rang: i + 1 }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, props.playerRatingsById, props.leaguePlayerHeatPools, sellMap, eigenesTeam, verletzt, stufeVon, sichtVon, gameState]);
  const verdeckt = spieler.some((s) => s.sicht);
  const wertName = verdeckt ? "Stärke" : "OVR";

  /* Vergleichsfelder „Liga“ (Farbkonzept): die besten sechs je Kader der eigenen Liga, nie ein fest verdrahtetes Team. */
  const spielerVonId = useMemo(() => new Map(gameState.players.map((p) => [p.id, p] as const)), [gameState.players]);
  const ligaFeldOvr = useMemo(
    () => ligaFeldJeKader(gameState, selectedTeam.teamId, (id) => (verdeckt ? potenzialAnzeigeFuer(gameState, id)?.staerke : props.playerRatingsById?.get(id)?.ovrNormalized)),
    [gameState, selectedTeam.teamId, props.playerRatingsById, verdeckt],
  );
  const ligaFeldMw = useMemo(
    () => ligaFeldJeKader(gameState, selectedTeam.teamId, (id) => spielerVonId.get(id)?.marktwertAnzeige?.von ?? props.playerRatingsById?.get(id)?.marketValue),
    [gameState, selectedTeam.teamId, props.playerRatingsById, spielerVonId],
  );
  const ligaFeldAchsen = useMemo(
    () => (["pow", "spe", "men", "soc"] as const).map((k) => ligaFeldJeKader(gameState, selectedTeam.teamId, (id) => achsenWert(spielerVonId.get(id), k))),
    [gameState, selectedTeam.teamId, spielerVonId],
  );
  const feldName = ligaName ?? "Liga";

  const spalten = {
    ovr: { wert: (s: KartenSpieler) => s.ovr },
    alter: { wert: (s: KartenSpieler) => s.alter, standard: "ab" as const },
    pp: { wert: (s: KartenSpieler) => s.pps },
    mvs: { wert: (s: KartenSpieler) => s.mvs },
    mw: { wert: (s: KartenSpieler) => s.mwVkZahl },
    diff: { wert: (s: KartenSpieler) => s.diff },
    geh: { wert: (s: KartenSpieler) => s.gehalt, standard: "auf" as const },
    lz: { wert: (s: KartenSpieler) => s.rest, standard: "auf" as const },
    name: { wert: (s: KartenSpieler) => s.name, standard: "auf" as const },
  };
  const { sortiert, zustand, klick, kopf } = useTabellenSortierung(spieler, spalten, { key: "ovr", richtung: "ab" });

  // Kader-Landkarte: dieselben Zahlen wie Karten und Liste (gezeigt = gebucht), nur andere Form.
  const landkartenSpieler = useMemo(
    () =>
      sortiert.map((s) => ({
        id: s.id,
        name: s.name,
        className: s.row.player.className ?? null,
        alter: s.alter,
        ovr: s.ovr,
        ovrText: s.ovrText,
        gehalt: s.gehalt,
        vertragBis: s.vertragBis,
        mw: s.mw,
        verletzt: s.verletzt,
        verletzungText: s.verletztText ?? null,
      })),
    [sortiert],
  );

  const soll = deriveRosterTargets(selectedTeam).playerOpt;
  const raster = kartenRaster(spieler.length, soll);
  // Kader-Lage fuer die freie Kachel (nur Anzeige, gleiche Quelle wie die Karten: `rest`, `verletzt`, `ovr`).
  const kaderLage = useMemo(() => {
    const ovrs = spieler.map((x) => x.ovr).filter((x): x is number => typeof x === "number");
    const mittel = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
    const spannen = spieler.flatMap((x) => (x.sicht?.staerke ? [x.sicht.staerke] : []));
    const von = mittel(spannen.map((x) => x.von));
    const bis = mittel(spannen.map((x) => x.bis));
    return {
      laufenAus: spieler.filter((x) => x.rest <= 1).length,
      verletzt: spieler.filter((x) => x.verletzt).length,
      // Verdeckt: Schnitt als Spanne (Schnitt der Unter- und Obergrenzen), aus Einzelwerten nicht zurückzurechnen.
      ovrText: von != null && bis != null ? spannenText({ von: Math.round(von), bis: Math.round(bis) }) : ovrs.length ? String(Math.round(mittel(ovrs)!)) : "—",
    };
  }, [spieler]);

  /* ---- Kopf-Kennzahlen ---- */
  const mwSumme = spieler.reduce((s, x) => s + (x.mw ?? 0), 0);
  // Fremdes Team im Spannen-Spiel: Kaderwert nur als Summe der sichtbaren Spannen.
  const kaderSpanne = verdeckt ? scoutKaderwertSpanneFuer(gameState, selectedTeam.teamId) : null;
  const kaderwertText = kaderSpanne ? marktwertAnzeigeText(kaderSpanne, 0) : null;
  const gehaltSumme = eigenesTeam ? spieler.reduce((s, x) => s + (x.gehalt ?? 0), 0) : null;

  const inSaisonOffen = darfVerwalten && istVerlaengernInSaisonOffen(gameState);
  // Verkaufen und Verlängern folgen demselben Phasen-Riegel wie der Server (`evaluateGamePhaseAction`, 29.11.): im gemeinsamen Fenster
  // vor Spieltag 1 sagte der Transfermarkt „Verkauf offen“ und öffnete die Verlängerung, die Team-Seite sperrte beide Knöpfe
  // („öffnet erst am Season-End“). Nur-Ansicht sperrt weiter.
  const schreibenFrei = darfVerwalten && !props.selectedTeamReadOnly;
  // TRANSFERS IMMER (19.12., Stempel `transferImmer`): kein grauer Knopf. Ist das Fenster zu, steht dort „vormerken“; ausgefuehrt wird im naechsten Fenster.
  const immer = transferImmerAktiv(gameState);
  const verkaufVormerken = immer && !evaluateGamePhaseAction(gameState, "sell_players").allowed;
  const verlaengernVormerken = immer && vertragsFensterLiegtVoraus(gameState);
  const verkaufFensterOffen = schreibenFrei && (evaluateGamePhaseAction(gameState, "sell_players").allowed || immer);
  const verlaengernFensterOffen = schreibenFrei && (evaluateGamePhaseAction(gameState, "renew_contract").allowed || (immer && vertragsFensterLiegtVoraus(gameState)));

  /* ---- Reiter Vertraege, Transfers, Liga: abgeleitete Daten (nur gebaut, solange der Reiter offen ist) ---- */
  const gehaltSummeRoh = rows.reduce((summe, r) => {
    const g = props.getRosterEntryDisplaySalary(r.entry, r.player);
    return summe + (typeof g === "number" && Number.isFinite(g) ? g : 0);
  }, 0);
  const vertragsZeilen = useMemo<VertragsZeile[]>(() => {
    if (reiterTab !== "contracts") return [];
    return spieler.map((s) => {
      const { entry, player } = s.row;
      const roh = props.getRosterEntryDisplaySalary(entry, player);
      const vk = sellMap?.get(player.id) ?? null;
      const portrait = props.getPlayerPortraitModel(player);
      return {
        id: entry.id,
        entryId: entry.id,
        playerId: player.id,
        name: player.name,
        className: player.className,
        race: player.race ?? null,
        alter: alterVonSpieler(gameState, player.id),
        portrait: { src: portrait.src, initials: portrait.initials },
        rest: entry.contractLength,
        vertragBis: s.vertragBis,
        gehalt: s.gehalt,
        gehaltRoh: typeof roh === "number" && Number.isFinite(roh) ? roh : null,
        plan: (gameState.rosters.find((r) => r.id === entry.id)?.yearlySalarySchedule ?? null)?.map((y) => ({ seasonOffset: y.seasonOffset, salary: y.salary })) ?? null,
        mw: s.mw,
        vk: vk ? vk.grossSalePrice : null,
        netto: vk ? vk.expectedSellValue : null,
        nettoGegenMw: vk && s.mw != null ? vk.expectedSellValue - s.mw : null,
        form: null,
        verletzt: s.verletzt,
        stufe: s.stufe,
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reiterTab, spieler, sellMap, gameState.rosters]);

  const ligaZeilen = useMemo(() => {
    if (reiterTab !== "liga") return [];
    // Der Sponsor-NAME ist oeffentlich (Entscheidung 6); Betraege nicht, sie stehen hier nirgends.
    const sponsorNamen = new Map<string, string | null>(Object.entries(gameState.seasonState?.sponsorContractsByTeamId ?? {}).map(([id, v]) => [id, v?.name ?? null] as const));
    return baueLigaZeilen({
      gameState,
      standRows: props.seasonStandRows ?? [],
      rangLiga,
      rangAlle,
      eigenesTeamId: props.meinTeamId !== undefined ? props.meinTeamId : viewerTeamId,
      darfEigenes: props.meinTeamId !== undefined ? props.meinTeamId != null : Boolean(props.selectedTeamCanManage),
      viewerOwnerId: props.viewerOwnerId !== undefined && props.viewerOwnerId !== null ? props.viewerOwnerId : undefined,
      sponsorNamen,
    });
  }, [reiterTab, gameState, props.seasonStandRows, rangLiga, rangAlle, viewerTeamId, props.selectedTeamCanManage, props.meinTeamId, props.viewerOwnerId]);

  /* ---- Kapitaen ---- */
  const kapitaene = useMemo(() => (eigenesTeam ? buildCaptainCandidateProfiles(gameState, selectedTeam.teamId).slice(0, 8) : []), [eigenesTeam, gameState, selectedTeam.teamId]);
  const aktuellerKapitaen = kapitaene.find((k) => k.playerId === props.selectedTeamCaptainPlayerId) ?? null;
  const darfKapitaen = eigenesTeam && darfVerwalten && typeof props.assignTeamCaptainForSelectedTeam === "function";
  // KAPITAENS-PROFIL (07.12.): mit Regel "profil" der neue Dialog und der Reiter „Kapitän“; mit "alt" die bisherige Wahl.
  const profilAktiv = kapitaensProfilAktiv(gameState);

  /* ---- Forderungen (O21): nur eigenes Team, abgeleitet aus den vorhandenen Spielerforderungen, nichts Neues gebucht ---- */
  const forderungen = useMemo(() => {
    const ergebnis = new Map<string, ForderungsAnzeige[]>();
    if (!eigenesTeam) return ergebnis;
    for (const [playerId, demands] of buildTeamPlayerDemandMap(gameState, selectedTeam.teamId)) {
      const offen = offeneForderungenVon(demands);
      if (offen.length > 0) ergebnis.set(playerId, offen);
    }
    return ergebnis;
  }, [eigenesTeam, gameState, selectedTeam.teamId]);
  const forderungAnnehmen = (playerId: string, f: ForderungsAnzeige) => {
    if (f.demand.type === "training_mode" && typeof f.demand.targetValue === "string") {
      props.onTrainingModus?.(playerId, f.demand.targetValue as "leicht" | "mittel" | "hart");
    } else if (f.demand.type === "captaincy") {
      void props.assignTeamCaptainForSelectedTeam?.(playerId);
    }
  };
  const forderungenSchreibbar = darfVerwalten && !props.selectedTeamReadOnly;

  // PP je Bereich als Balken auf den Karten: eine Skala für den ganzen Kader, damit die Karten vergleichbar sind.
  const achsPpMax = Math.max(
    0.1,
    ...spieler.flatMap((s) => {
      const pp = buildAxisPpsFromRating(props.playerRatingsById?.get(s.id));
      return [pp?.pow, pp?.spe, pp?.men, pp?.soc].map((w) => w ?? 0);
    }),
  );

  /* ---- Leiste mit allen 20 Disziplinen: Rang unseres Kaders in der eigenen Liga, dieselbe Rangmaschine wie die Kacheln. ---- */
  const leistenZeilen: LeistenZeile[] = geordneteDisziplinen.map((d) => ({
    id: d.id,
    name: d.name,
    achse: achseDerDisziplin(d),
    rang: meinLiga?.disciplineRanks[d.id] ?? null,
  }));
  const leistenFeld = [...rangLiga.values()].filter((z) => !ligaAktiv || z.league === getLeagueOf(gameState, selectedTeam.teamId)).length || 1;

  function karte(s: KartenSpieler) {
    const erschoepfung = typeof s.row.player.fatigue === "number" && Number.isFinite(s.row.player.fatigue) ? s.row.player.fatigue : null;
    const { row } = s;
    const { entry, player } = row;
    const portrait = props.getPlayerPortraitModel(player);
    const farbe = klassenKartenfarbe(player.className);
    const achseNr = farbe ? ({ POW: 0, SPE: 1, MEN: 2, SOC: 3 } as Record<string, number>)[farbe.achse] ?? 0 : 0;
    // Bereichswerte = Schnitt der jeweils fünf Disziplinen (Chris 25.12.).
    const achsSpannen = s.sicht ? (["pow", "spe", "men", "soc"] as const).map((k) => s.sicht!.achsen[k]) : null;
    const werte = achsSpannen ? achsSpannen.map((x) => (x ? spanneMitte(x) : null)) : (["pow", "spe", "men", "soc"] as const).map((k) => achsenWert(player, k));
    const hoch = werte.reduce<number>((best, v, idx) => ((v ?? -1) > (werte[best] ?? -1) ? idx : best), 0);
    const achsPp = buildAxisPpsFromRating(props.playerRatingsById?.get(player.id));
    const achsPpWerte = [achsPp?.pow, achsPp?.spe, achsPp?.men, achsPp?.soc];
    const fm = s.fm;
    const istKapitaen = props.selectedTeamCaptainPlayerId === player.id;
    const holo = isHoloPlayerStarTier(s.tier);
    const tierText = describePlayerStarTier(s.ovrRang);
    const verl = verlaengernStatus({
      frueh: fruehStatus(gameState, gameState.rosters.find((r) => r.teamId === selectedTeam.teamId && r.playerId === player.id)),
      sperrText: verlaengernSperrText(gameState, gameState.rosters.find((r) => r.teamId === selectedTeam.teamId && r.playerId === player.id)),
      restSaisons: entry.contractLength,
      vertragBis: vertragsEndSaisonFuerSpieler(props.gameState, player.id, selectedTeam.teamId),
      darfVerwalten,
      aktionenFrei: props.selectedTeamRosterActionsAvailable || verlaengernFensterOffen,
      inSaisonOffen,
      beschaeftigt: props.contractRenewalBusy != null,
      phasenHinweis: props.selectedTeamRosterActionHint,
      vormerken: verlaengernVormerken,
    });
    const verk = verkaufenStatus({
      darfVerwalten,
      aktionenFrei: props.selectedTeamRosterActionsAvailable || verkaufFensterOffen,
      beschaeftigt: props.marketSellBusy,
      phasenHinweis: props.selectedTeamRosterActionHint,
      vormerken: verkaufVormerken,
    });
    const gemerkt = props.gemerkteSpielerIds?.has(player.id) ?? false;
    return (
      <KaderKartenHuelle
        key={entry.id}
        {...kartenWahl.zeile(player.id, `tsm-hk k${achseNr}${s.tier ? ` ${TIER_KLASSE[s.tier]}` : ""}${holo ? " holo" : ""}${s.verletzt ? " verl" : ""}`)}
        data-testid="team-karte"
        data-player-id={player.id}
        title={`${player.name} · Karte wählen, auf den Namen klicken öffnet das Spielerprofil${tierText ? ` · ${tierText}` : ""}`}
        name={player.name}
        bild={portrait.src}
        oben={
          <>
            <span className="tsm-rk">#{s.rang}</span>
            {istKapitaen ? <span className="tsm-tr kap">Kapitän</span> : null}
            <span className="tsm-spc" />
            <span className="tsm-zs">
              {fm ? (
                // Form, Moral und Erschöpfung nebeneinander: untereinander schob die dritte Zahl die Knöpfe aus der Karte.
                <span className="tsm-zsw">
                  {fm.formVerfuegbar ? (
                    <span>
                      <BcFormPfeil stufe={fm.formStufe} />
                      <WertKaestchen wert={fm.form} skala="fest" feldName="Fest 0 bis 100" tip={`Form: ${fm.formWort}`} />
                    </span>
                  ) : null}
                  {fm.moral != null ? (
                    <span>
                      <BcMoralGesicht wert={fm.moral} mitZahl={false} groesse={16} />
                      <WertKaestchen wert={fm.moral} skala="fest" feldName="Fest 0 bis 100" tip={`Moral: ${fm.moralWort ?? ""}`} />
                    </span>
                  ) : null}
                  {erschoepfung != null ? (
                    <span data-testid="team-karte-erschoepfung">
                      <svg className="tsm-blitz" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M13 2 5 13h6l-1 9 9-13h-6z" />
                      </svg>
                      <WertKaestchen
                        wert={erschoepfung}
                        skala="fest"
                        grenzen={BELASTUNG_GRENZEN_7}
                        wenigerIstBesser
                        feldName="weniger ist besser"
                        tip={`Erschöpfung ${Math.round(erschoepfung)}${s.muede ? " (müde)" : ""}: weniger ist besser`}
                        text={String(Math.round(erschoepfung))}
                      />
                    </span>
                  ) : null}
                </span>
              ) : null}
              <TransferlisteMarke gameState={gameState} playerId={player.id} kurz />
              <LeidenMarken gameState={gameState} playerId={player.id} viewerTeamId={viewerTeamId} />
              {forderungen.get(player.id) ? <ForderungsMarke forderungen={forderungen.get(player.id)!} kompakt /> : null}
              {s.verletzt ? (
                <span className="tsm-tag w" title={verletzungsAngabeFuer(gameState, player.id) ? s.verletztText : "Verletzt: nicht einsetzbar, in der Verletzungs-Disziplin nur 50 %"}>
                  verletzt
                </span>
              ) : null}
              {props.onToggleSpielerMerken ? (
                <button
                  type="button"
                  className={`tsm-merk${gemerkt ? " is-gemerkt" : ""}`}
                  aria-pressed={gemerkt}
                  aria-label={gemerkt ? `${player.name} von der Merkliste nehmen` : `${player.name} merken`}
                  title={gemerkt ? "Von der Merkliste nehmen" : "Merken — bleibt auch nach einem Kauf auf der Liste"}
                  onClick={(e) => {
                    e.stopPropagation();
                    props.onToggleSpielerMerken?.(player.id);
                  }}
                >
                  {gemerkt ? "★" : "☆"}
                </button>
              ) : null}
            </span>
          </>
        }
      >
        {s.verletzt && verletzungsAngabeFuer(gameState, player.id) ? (
          <div className="tsm-verlzeile" data-testid="team-karte-verletzung" title={verletzungsAngabeFuer(gameState, player.id)!.satz}>
            {verletzungsAngabeFuer(gameState, player.id)!.kurz}
          </div>
        ) : null}
        <KlasseTag klasse={player.className} race={player.race} alter={s.alter} />
        {gameState.rosters.some((r) => r.id === entry.id && r.leihe) ? <div className="tsm-verlzeile" data-testid="team-karte-leihe">Leihspieler</div> : null}
        <h3>
          <NamenLink onOpen={() => void props.openPlayerDrawerById(player.id, entry.id)} titel={`${player.name} · Spielerprofil öffnen`} testId="team-karte-name">
            {player.name}
          </NamenLink>
        </h3>
        <div className="tsm-k3">
          <RangChip
            label={wertName}
            text={ovrAnzeige(s)}
            rang={s.ovrRang}
            tier={getPlayerStarTier(s.ovrRang)}
            wert={<WertKaestchen wert={s.ovr} skala="liga" feld={ligaFeldOvr} feldName={feldName} text={ovrAnzeige(s)} ohneHover={!!s.sicht} />}
          />
          <RangChip label="PP" text={formatPpKarte(s.pps)} rang={s.pps != null ? s.ppsRang : null} tier={getPlayerStarTier(s.ppsRang)} />
          <RangChip label="MVS" text={formatMvsKarte(s.mvs)} rang={mvsAlsGuete(s.mvs) != null ? s.mvsRang : null} tier={mvsAlsGuete(s.mvs) != null ? getPlayerStarTier(s.mvsRang) : null} />
        </div>
        <div className="tsm-ax4">
          {(["POW", "SPE", "MEN", "SOC"] as const).map((k, a) => (
            <span
              key={k}
              className={a === hoch ? "hoch" : undefined}
              style={{ "--c": `var(--tsm-a${a})` } as CSSProperties}
              title={achsSpannen ? bereichFarbTip(ligaName ?? undefined) : undefined}
            >
              <small>{k}</small>
              <WertKaestchen
                wert={werte[a]}
                skala="liga"
                feld={ligaFeldAchsen[a]}
                feldName={feldName}
                text={achsSpannen ? (achsSpannen[a] ? spannenText(achsSpannen[a]!) : "?") : formatAchsenWert(werte[a])}
                ohneHover={!!achsSpannen}
                tip={[`${k}: Schnitt der fünf Disziplinen`, achsPpWerte[a] != null ? `Saison-PP dieser Achse ${de(achsPpWerte[a] as number)}` : null, bereichFarbTip(ligaName ?? undefined)].filter(Boolean).join(" · ")}
              />
              <i className="tsm-ppb" aria-hidden="true" title={achsPpWerte[a] != null ? `${de(achsPpWerte[a] as number)} Saison-PP in ${k}` : undefined}>
                <u style={{ width: `${Math.round(Math.max(0, Math.min(1, (achsPpWerte[a] ?? 0) / achsPpMax)) * 100)}%` }} />
              </i>
              <em className="bc-t">{achsPpWerte[a] != null ? `${de(achsPpWerte[a] as number)} PP` : "—"}</em>
            </span>
          ))}
        </div>
        <div className="tsm-eco">
          <span className="mwvk" title={s.vk != null ? "MW = aktueller Verkaufspreis (VK), Klammer = VK − Marktwert" : "Marktwert"}>
            <small title={s.vk != null ? "VK = Verkaufswert (Marktwert mal Faktor)" : "MW = Marktwert"}>{s.vk != null ? "VK" : "MW"}</small>
            <b className="bc-t">
              {s.mwText ?? (s.mwVkZahl != null ? de(s.mwVkZahl) : "—")}
              {s.diff != null && Math.abs(s.diff) >= 0.05 ? <> <Delta wert={s.diff} klammer tag="em" /></> : null}
            </b>
          </span>
          <span title="Gehalt je Saison, klein je Spieltag">
            <small>Gehalt</small>
            {s.gehalt != null ? (
              <b className="bc-t">
                {de(s.gehalt)} <em>{de(gehaltJeSpieltag(s.gehalt) ?? 0, 2)} <JeSpieltag /></em>
              </b>
            ) : (
              <b className="bc-t">—</b>
            )}
          </span>
          <span title={`Letzte Vertragssaison · Vertragsform: ${contractShapeLabel(entry.contractShape ?? null, "ausgeglichen")}`}>
            <small>Vertrag</small>
            <b className={`bc-t${entry.contractLength <= 1 ? " acht" : ""}`}>
              <VertragsEnde saison={s.vertragBis} zweiteilig />
            </b>
          </span>
        </div>
        {darfVerwalten ? (
          <div className="tsm-akt">
            <button
              type="button"
              disabled={!verk.aktiv}
              className={verk.aktiv ? "" : "aus"}
              title={verk.titel}
              aria-label={`${player.name} verkaufen`}
              data-testid="team-karte-verkaufen"
              onClick={(e) => {
                e.stopPropagation();
                if (!verk.aktiv) return;
                void props.openMarketSellModal(
                  {
                    activePlayerId: entry.id,
                    playerId: player.id,
                    playerName: player.name,
                    className: player.className,
                    race: player.race ?? "—",
                    portraitUrl: portrait.previewSrc ?? portrait.src,
                  },
                  selectedTeam.teamId,
                );
              }}
            >
              Verkaufen
            </button>
            <TransferlisteKnopf
              gameState={gameState}
              playerId={player.id}
              onOeffnen={props.openTransferliste ? () => props.openTransferliste?.(player.id) : undefined}
              className="tl"
              kurz
            />
            <button
              type="button"
              aria-disabled={!verl.aktiv}
              className={`vl${verl.aktiv ? "" : " aus"}`}
              title={verl.titel}
              aria-label={`${player.name} verlängern`}
              data-testid="team-karte-verlaengern"
              onClick={(e) => {
                e.stopPropagation();
                if (!verl.aktiv) return;
                void props.openContractRenewalNegotiation({ teamId: selectedTeam.teamId, playerId: player.id, playerName: player.name, contractLength: 2 });
              }}
            >
              Verlängern
            </button>
          </div>
        ) : null}
      </KaderKartenHuelle>
    );
  }

  /* ---- Hover-Karten der Kacheln fremder Teams: dieselben Bausteine wie in Zeile 1 (`lib/foundation/kennzahl-karte.ts`). ---- */
  const kartenZeilen = (wert: (s: KartenSpieler) => number | null) => spieler.map((s) => ({ id: s.id, name: s.name, wert: wert(s), verletzt: s.verletzt, verletztText: s.verletztText }));
  const staerkeKarte = kaderstaerkeKarte({
    zeilen: kartenZeilen((s) => s.ovr).map((z) => (verdeckt ? { ...z, text: spieler.find((s) => s.id === z.id)?.ovrText ?? undefined } : z)),
    rang: meinLiga?.totalRank,
    feld: ligaFeldOvr,
    feldName,
    spannen: verdeckt,
  });
  const wertKarte = marktwertKarte({
    zeilen: kartenZeilen((s) => s.mw).map((z) => ({ ...z, text: spieler.find((s) => s.id === z.id)?.mwText ?? undefined })),
    summe: mwSumme,
    summeText: kaderwertText,
    feld: ligaFeldMw,
    feldName,
  });
  const gehaltKarte = eigenesTeam ? gehaltsKarte({ zeilen: kartenZeilen((s) => s.gehalt), summe: gehaltSumme, feldName }) : GEHALT_IM_NEBEL;

  const sortChips: Array<{ key: keyof typeof spalten; text: string; titel: string }> = [
    { key: "ovr", text: wertName, titel: verdeckt ? "Stärke (Spanne aus deinem Scouting), sortiert nach der Mitte" : "Gesamtwert" },
    { key: "pp", text: "PP Saison", titel: "Player Points der Saison" },
    { key: "mvs", text: "MVS", titel: "Marktwert-Score" },
    { key: "mw", text: vkWeg ? "MW" : "MW · VK", titel: vkWeg ? "Marktwert" : "Gezeigte Zahl: VK bei eigenen Spielern, sonst Marktwert" },
    ...(vkWeg ? [] : [{ key: "diff" as const, text: "VK − MW", titel: "Differenz zwischen Verkaufspreis und Marktwert" }]),
    { key: "geh", text: "Gehalt", titel: "Gehalt je Saison (günstig zuerst)" },
    { key: "lz", text: "Vertragsende", titel: "Letzte Vertragssaison (früh zuerst)" },
  ];

  // VORGEMERKTE TRANSFERS (Stempel `transferImmer`): nur das eigene Team, dieselbe Rechenstelle wie Chronik, Finanzen und Kader.
  const vormerk = darfVerwalten ? vormerkAnzeigeFuer(gameState, selectedTeam.teamId) : null;
  const vormerkTransfers = vormerk ? vormerk.kaeufe.length + vormerk.verkaeufe.filter(gehtSicher).length : 0;

  /* ZWEITE KOPFZEILE (Chris 21.12.): Dachzeile, Stern und die Kennzahlen des Reiters im Regieband, höchstens 5.
   * Fremdes Team: Zeile 1 zeigt das eigene, darum stehen hier immer Stärke, Wert und Gehälter des fremden (mit Nebel). */
  const gehaltText = gehaltSumme != null ? de(gehaltSumme) : gehaltSummeRoh > 0 ? formatSpanne(gehaltsSpanne10(gehaltSummeRoh)) : "—";
  const fremdKacheln: SeitenKachel[] = darfVerwalten
    ? []
    : [
        {
          id: "staerke",
          label: "Kaderstärke",
          gross: meinLiga ? `${meinLiga.totalRank}.` : "—",
          klein: `${ligaName ?? "Liga"} · ${meinAlle ? `${meinAlle.totalRank}./${rangAlle.size}` : "—"}`,
          titel: "Kaderstärke = Mittel der besten 6 je Disziplin, Rang in der eigenen Liga, klein gegen alle Teams (Rang 1 ist der beste).",
          karte: staerkeKarte,
          onKlick: props.onOpenRanks ? () => { merkeRanksEinsprung({ sicht: "spieler" }); props.onOpenRanks?.(); } : undefined,
          testId: "team-kachel-staerke",
        },
        {
          id: "kaderwert",
          label: "Kaderwert MW",
          gross: kaderwertText ?? de(mwSumme),
          klein: kaderwertText ? "Spanne aus deinem Scouting" : "Marktwert exakt sichtbar",
          titel: "Kaderwert: Summe der Marktwerte. Klick öffnet die Kaderwerte aller Teams.",
          karte: wertKarte,
          onKlick: () => { setLigaStart({ key: "kaderwert", richtung: "ab" }); props.onTab("liga"); },
          testId: "team-kachel-kaderwert",
        },
        {
          id: "gehalt",
          label: "Gehälter / Saison",
          gross: gehaltText,
          klein: gehaltSumme != null ? <>{de(gehaltJeSpieltag(gehaltSumme) ?? 0, 2)} <JeSpieltag /></> : "in 10er-Schritten",
          titel: "Gehälter des Kaders. Klick öffnet die Gehälter aller Teams (günstigstes zuerst).",
          karte: gehaltKarte,
          onKlick: () => { setLigaStart({ key: "gehalt", richtung: "auf" }); props.onTab("liga"); },
          testId: "team-kachel-gehalt",
        },
      ];
  const vormerkKacheln: SeitenKachel[] =
    vormerk && vormerk.reserviert > 0
      ? [
          {
            id: "frei-vormerk",
            label: "Frei nach Zusagen",
            gross: de(vormerk.frei ?? 0),
            klein: `reserviert ${de(vormerk.reserviert)}`,
            titel: "Kasse minus den Betrag, der für zugesagte und geplante Käufe reserviert ist. Klick öffnet die Transfers.",
            onKlick: () => props.onTab("transfer"),
            testId: "team-kachel-frei-vormerk",
          },
        ]
      : [];
  const dach = (
    <TeamDach
      dach={`${ligaName ? `${ligaName} › ` : "Team › "}${selectedTeam.name}`}
      merken={props.onToggleTeamMerken ? { gemerkt: Boolean(props.teamGemerkt), name: selectedTeam.name, onToggle: props.onToggleTeamMerken } : null}
    />
  );
  const zweiteZeile: SeitenKopfZeile = (kacheln) => (
    <FoundationSeitenKennzahlen testId="team-kennzahlen" vorne={dach} kacheln={[...fremdKacheln, ...kacheln, ...vormerkKacheln]} />
  );
  // Seiten, die ihre Kacheln selbst rechnen, bekommen die Funktion nur beim eigenen Team; sonst zeigt die Zeile die drei Team-Werte.
  const kopfZeile = darfVerwalten ? zweiteZeile : undefined;

  const verletztKachel: SeitenKachel = {
    id: "verletzt",
    label: "Verletzt",
    gross: kaderLage.verletzt,
    klein: "nicht einsetzbar",
    titel: "Verletzte Spieler im Kader.",
    warnt: kaderLage.verletzt > 0,
    testId: "team-kachel-verletzt",
  };
  const rosterKacheln: SeitenKachel[] = darfVerwalten
    ? [
        {
          id: "spieler",
          label: "Spieler",
          gross: spieler.length,
          klein: `Soll ${soll} · Pflicht ${deriveRosterTargets(selectedTeam).playerMin}`,
          titel: "Spieler im Kader, klein das Soll und der Pflichtkader.",
          testId: "team-kachel-spieler",
        },
        verletztKachel,
        {
          id: "auslauf",
          label: "Laufen aus",
          gross: kaderLage.laufenAus,
          klein: "Verträge",
          titel: "Verträge, die nach dieser Saison enden. Klick öffnet die Verträge.",
          warnt: kaderLage.laufenAus > 0,
          onKlick: () => props.onTab("contracts"),
          testId: "team-kachel-auslauf",
        },
        {
          id: "kapitaen",
          label: "Kapitän",
          gross: <PassendText as="span" className="fb-sk-name" mindest={0.6}>{aktuellerKapitaen ? aktuellerKapitaen.playerName : "—"}</PassendText>,
          klein: aktuellerKapitaen ? "gewählt" : "noch offen",
          titel: getTeamCaptainEffectsTooltip(gameState),
          warnt: !aktuellerKapitaen,
          onKlick: () => props.onTab("kapitaen"),
          testId: "team-kachel-kapitaen",
        },
      ]
    : [];

  return (
    <div className="bc tsm" data-testid="team-modern" data-tab={reiterTab}>
      {reiterTab === "roster" ? zweiteZeile(rosterKacheln) : null}
      {reiterTab === "contracts"
        ? zweiteZeile(baueVertragsKacheln({ gameState, teamId: selectedTeam.teamId, zeilen: vertragsZeilen, eigenesTeam: darfVerwalten, forderungen }))
        : null}
      {reiterTab === "liga" || (!darfVerwalten && reiterTab !== "roster" && reiterTab !== "contracts") ? zweiteZeile([]) : null}
      <TeamKopf
        aktiv={reiterTab}
        onReiter={(id) => { setLigaStart(null); props.onTab(id); }}
        kurz={ohneDoppelte(
          {
            roster: { wert: spieler.length, note: `Soll ${soll}` },
            depth: { wert: kaderLage.verletzt, note: "verletzt" },
            einsaetze: { wert: "Saison", note: "wer spielt" },
            contracts: { wert: kaderLage.laufenAus, note: "laufen aus" },
            transfer: vormerkTransfers > 0 ? { wert: vormerkTransfers, note: "zugesagt" } : { wert: "→", note: "Chronik" },
            profile: { wert: meinLiga ? `${meinLiga.totalRank}.` : "—", note: ligaName ?? "Liga" },
            kapitaen: eigenesTeam ? { wert: aktuellerKapitaen ? aktuellerKapitaen.playerName : "—", note: aktuellerKapitaen ? "gewählt" : "offen" } : { wert: "→", note: "ansehen" },
            liga: { wert: meinAlle ? `${meinAlle.totalRank}.` : "—", note: `von ${rangAlle.size}` },
          },
          reiterTab,
          darfVerwalten,
        )}
      />

      {/* Steht die Karte darueber, behaelt der Koerper seine volle Hoehe und dieser Bereich scrollt (die Kacheln werden nicht flacher). */}
      <div className="tsm-lauf">
      {darfVerwalten && (reiterTab === "roster" || reiterTab === "contracts") && props.onAufloesungEntscheiden ? (
        <TeamAufloesung
          gameState={gameState}
          angebote={(props.aufloesungen ?? []).filter((angebot) => angebot.teamId === selectedTeam.teamId)}
          beschaeftigt={props.aufloesungBeschaeftigt ?? null}
          portraitVon={(playerId) => {
            const r = rows.find((x) => x.player.id === playerId);
            if (!r) return null;
            const model = props.getPlayerPortraitModel(r.player);
            return { src: model.thumbSrc ?? model.src, initials: model.initials };
          }}
          onEntscheiden={props.onAufloesungEntscheiden}
          onOpenSpieler={(playerId) => {
            const r = rows.find((x) => x.player.id === playerId);
            void props.openPlayerDrawerById(playerId, r?.entry.id);
          }}
        />
      ) : null}

      <div className="tsm-koerper">
        {reiterTab === "roster" ? (
          <BcPanel
            {...tastenListe('[data-testid="team-karte"], [data-testid="team-liste"] tbody tr', { haupt: true })}
            className="tsm-kader"
            titel="Kader"
            kopfInhalt={
              <>
                <SkalaSchild skala="liga" name={feldName} />
                {!darfVerwalten ? (
                  <>
                    <span className="tsm-tag">{spieler.length} Spieler</span>
                    <span className="tsm-tag">
                      Soll {soll} · Pflicht {deriveRosterTargets(selectedTeam).playerMin}
                    </span>
                  </>
                ) : null}
                {!eigenesTeam ? (
                  <span className="tsm-tag a" title="Fremdes Team: nur Lesemodus, verdeckte Werte bleiben im Scouting-Nebel">
                    Lesemodus
                  </span>
                ) : null}
                {eigenesTeam ? (
                  <button type="button" className={`tsm-chip kap${aktuellerKapitaen ? "" : " due"}`} onClick={() => { setKapitaenWahl(props.selectedTeamCaptainPlayerId ?? null); setKapitaenOffen(true); }} data-testid="team-kapitaen-knopf" id="foundation-teams-captain-picker" title={getTeamCaptainEffectsTooltip(gameState)}>
                    {aktuellerKapitaen ? "Kapitän ändern" : "Kapitän wählen"}
                  </button>
                ) : null}
              </>
            }
            aktionen={
              <>
                <small className="tsm-u">Sortieren</small>
                <span className="tsm-sortierung">
                  <select
                    className="tsm-sort"
                    aria-label="Kader sortieren"
                    value={zustand?.key ?? ""}
                    title={sortChips.find((c) => c.key === zustand?.key)?.titel ?? "Sortierung wählen"}
                    onChange={(e) => {
                      if (e.target.value) klick(e.target.value as keyof typeof spalten);
                    }}
                  >
                    <option value="" disabled>
                      Sortieren nach …
                    </option>
                    {sortChips.map((c) => (
                      <option key={c.key} value={c.key} title={c.titel}>
                        {c.text}
                      </option>
                    ))}
                  </select>
                  {zustand ? (
                    <button type="button" className="tsm-chip" onClick={() => klick(zustand.key)} aria-label="Sortierrichtung umkehren" title="Richtung umkehren">
                      {zustand.richtung === "auf" ? "▴" : "▾"}
                    </button>
                  ) : null}
                </span>
                <span className="tsm-chips tsm-umschalter" role="group" aria-label="Ansicht">
                  <button type="button" aria-pressed={ansicht === "karten"} className={ansicht === "karten" ? "an" : undefined} onClick={() => setAnsicht("karten")} data-testid="team-ansicht-karten">
                    Karten
                  </button>
                  <button type="button" aria-pressed={ansicht === "liste"} className={ansicht === "liste" ? "an" : undefined} onClick={() => setAnsicht("liste")} data-testid="team-ansicht-liste">
                    Liste
                  </button>
                  <button type="button" aria-pressed={ansicht === "landkarte"} className={ansicht === "landkarte" ? "an" : undefined} onClick={() => setAnsicht("landkarte")} data-testid="team-ansicht-landkarte" title="Alter gegen OVR, Kreisgröße = Gehalt">
                    Landkarte
                  </button>
                </span>
              </>
            }
          >
            {ansicht === "karten" ? (
              <div className="tsm-kartenflaeche">
                <div className="tsm-kg" style={{ "--sp": raster.spalten } as CSSProperties} data-testid="team-kartenraster">
                  {sortiert.map((s) => karte(s))}
                  {Array.from({ length: raster.frei }, (_, i) => (
                    <div key={`frei-${i}`} className="tsm-hk frei">
                      <b>Freier Platz</b>
                      <small>{spieler.length + i < soll ? `Soll-Kader ${soll} · zum Transfermarkt` : "über Soll · optional"}</small>
                      <span className="tsm-frei-zahl bc-t">
                        {spieler.length} / {soll} <small>Kader / Soll</small>
                      </span>
                      <dl className="tsm-frei-lage" data-testid="team-frei-lage">
                        {/* Beim eigenen Team stehen beide Zahlen schon in der zweiten Kopfzeile. */}
                        {darfVerwalten ? null : (
                          <>
                            <div className={kaderLage.laufenAus > 0 ? "w" : undefined}>
                              <dt>Läuft aus</dt>
                              <dd className="bc-t">{kaderLage.laufenAus}</dd>
                            </div>
                            <div className={kaderLage.verletzt > 0 ? "w" : undefined}>
                              <dt>Verletzt</dt>
                              <dd className="bc-t">{kaderLage.verletzt}</dd>
                            </div>
                          </>
                        )}
                        <div>
                          <dt>{wertName} Schnitt</dt>
                          <dd className="bc-t">{kaderLage.ovrText}</dd>
                        </div>
                      </dl>
                      {eigenesTeam && props.onOpenMarkt ? (
                        <button type="button" className="tsm-knopf tsm-frei-knopf" onClick={props.onOpenMarkt} data-testid="team-frei-markt">
                          Zum Transfermarkt
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>
                <div className="tsm-fussz">
                  <span
                    className="tsm-legende"
                    tabIndex={0}
                    title={verdeckt ? "Stärke und POW bis SOC sind Spannen aus deinem Scouting; „#“ ordnet nach der Mitte." : `Rahmen und „#“ = Rang nach OVR unter allen Spielern in Kadern, über beide Ligen: Bronze Top 50, Silber Top 25, Gold Top 10 (Holo), Diamant Top 3 (Holo).${eigenesTeam && !vkWeg ? " MW = aktueller Verkaufspreis, in Klammern VK − MW: grün über, rot unter Marktwert." : ""}`}
                  >
                    Legende
                  </span>
                  <span className="tsm-spc" />
                  <button type="button" className="tsm-link" onClick={() => props.onTab("depth")}>
                    Depth Chart ›
                  </button>
                </div>
              </div>
            ) : ansicht === "landkarte" ? (
              <KaderLandkarte
                spieler={landkartenSpieler}
                eigenesTeam={eigenesTeam}
                entwicklungsPlatz={entwicklungsplaetzeAnzahl(gameState) > 0}
                feldName={feldName}
                onOpen={(id) => {
                  const s = spieler.find((x) => x.id === id);
                  if (s) void props.openPlayerDrawerById(s.id, s.row.entry.id);
                }}
              />
            ) : (
              <ListenAnsicht
                gameState={gameState}
                viewerTeamId={viewerTeamId}
                onTransferliste={darfVerwalten ? props.openTransferliste : undefined}
                spieler={sortiert}
                kopf={kopf}
                eigenesTeam={eigenesTeam}
                vkWeg={vkWeg}
                forderungen={forderungen}
                wertName={wertName}
                ligaFeldOvr={ligaFeldOvr}
                feldName={feldName}
                onOpen={(s) => void props.openPlayerDrawerById(s.id, s.row.entry.id)}
              />
            )}
          </BcPanel>
        ) : null}
        {reiterTab === "roster" ? (
          <DisziplinRangLeiste
            titel={eigenesTeam ? "Unsere Stärken" : "Stärken"}
            untertitel={`Rang in ${feldName}, heute im Rahmen`}
            untertitelHover="Rang des Kaders je Disziplin in der eigenen Liga (Rang 1 ist der beste). Gerahmt sind die Disziplinen dieses Spieltags."
            zeilen={leistenZeilen}
            heute={heuteDisziplinen}
            feldGroesse={leistenFeld}
            feldName={feldName}
            testId="team-disziplin-leiste"
          />
        ) : null}

        {reiterTab === "depth" ? (
          <TeamDepthChart
            kopfZeile={kopfZeile ? (k) => kopfZeile([...k, verletztKachel]) : undefined}
            gameState={gameState}
            teamId={selectedTeam.teamId}
            eigenesTeam={eigenesTeam}
            ligaName={ligaName}
            rangLiga={rangLiga}
            rangAlle={rangAlle}
            stufeVon={stufeVon}
            spanneVon={spanneVon}
            portraitVon={(playerId) => {
              const r = rows.find((x) => x.player.id === playerId);
              return r ? props.getPlayerPortraitModel(r.player) : null;
            }}
            onOpenSpieler={(playerId) => {
              const r = rows.find((x) => x.player.id === playerId);
              if (r) void props.openPlayerDrawerById(playerId, r.entry.id);
            }}
          />
        ) : null}

        {reiterTab === "einsaetze" ? (
          <TeamEinsaetze
            kopfZeile={kopfZeile}
            gameState={gameState}
            teamId={selectedTeam.teamId}
            spieler={rows.map((r) => ({ id: r.player.id, name: r.player.name, className: r.player.className ?? null, verletzt: verletzt.has(r.player.id) }))}
            ligaName={ligaName}
            onOpenSpieler={(playerId) => {
              const r = rows.find((x) => x.player.id === playerId);
              if (r) void props.openPlayerDrawerById(playerId, r.entry.id);
            }}
          />
        ) : null}

        {reiterTab === "contracts" ? (
          <TeamVertraege
            onTransferliste={darfVerwalten ? props.openTransferliste : undefined}
            gameState={gameState}
            team={selectedTeam}
            ligaFeldMw={ligaFeldMw}
            feldName={feldName}
            zeilen={vertragsZeilen}
            eigenesTeam={darfVerwalten}
            kasse={props.seasonStandRows?.find((r) => r.teamId === selectedTeam.teamId)?.cash ?? selectedTeam.cash ?? null}
            statusVerlaengern={(z) =>
              verlaengernStatus({
                frueh: fruehStatus(gameState, gameState.rosters.find((r) => r.teamId === selectedTeam.teamId && r.playerId === z.playerId)),
                sperrText: verlaengernSperrText(gameState, gameState.rosters.find((r) => r.teamId === selectedTeam.teamId && r.playerId === z.playerId)),
                restSaisons: z.rest,
                vertragBis: z.vertragBis,
                darfVerwalten,
                aktionenFrei: props.selectedTeamRosterActionsAvailable || verlaengernFensterOffen,
                inSaisonOffen,
                beschaeftigt: props.contractRenewalBusy != null,
                phasenHinweis: props.selectedTeamRosterActionHint,
                vormerken: verlaengernVormerken,
              })
            }
            statusVerkaufen={() =>
              verkaufenStatus({
                darfVerwalten,
                aktionenFrei: props.selectedTeamRosterActionsAvailable || verkaufFensterOffen,
                beschaeftigt: props.marketSellBusy,
                phasenHinweis: props.selectedTeamRosterActionHint,
                vormerken: verkaufVormerken,
              })
            }
            onVerlaengern={(z) => void props.openContractRenewalNegotiation({ teamId: selectedTeam.teamId, playerId: z.playerId, playerName: z.name, contractLength: 2 })}
            onVerkaufen={(z) =>
              void props.openMarketSellModal(
                { activePlayerId: z.entryId, playerId: z.playerId, playerName: z.name, className: z.className, race: z.race ?? "", portraitUrl: z.portrait.src },
                selectedTeam.teamId,
              )
            }
            onFreigabe={props.onFreigabe ? (z, action) => props.onFreigabe!(selectedTeam.teamId, z.playerId, action) : undefined}
            onOpenSpieler={(z) => void props.openPlayerDrawerById(z.playerId, z.entryId)}
            onOpenBereich={props.onOpenBereich}
            forderungen={forderungen}
            forderungenSchreibbar={forderungenSchreibbar}
            forderungBusy={Boolean(props.assignTeamCaptainBusy)}
            onForderungAnnehmen={forderungAnnehmen}
            onForderungAblehnen={props.onForderungAblehnen ? (playerId) => props.onForderungAblehnen?.(playerId) : undefined}
          />
        ) : null}

        {reiterTab === "transfer" ? (
          <TeamTransfers
            kopfZeile={
              kopfZeile
                ? (k) =>
                    kopfZeile([
                      ...k,
                      { id: "vorgemerkt", label: "Zugesagt", gross: vormerkTransfers, klein: "Wechsel", titel: "Zugesagte und geplante Wechsel, ausgeführt im nächsten Fenster.", testId: "team-kachel-vorgemerkt" },
                    ])
                : undefined
            }
            gameState={gameState}
            team={selectedTeam}
            marktwertVon={(id) => spielerVonId.get(id)?.marktwertAnzeige?.von ?? props.playerRatingsById?.get(id)?.marketValue ?? null}
            onOpenSpieler={(id) => void props.openPlayerDrawerById(id)}
            onOpenMarkt={props.onOpenMarkt}
            eigenesTeam={darfVerwalten}
          />
        ) : null}

        {reiterTab === "profile" ? (
          <TeamProfil
            kopfZeile={kopfZeile}
            gameState={gameState}
            team={selectedTeam}
            data={props.profilData ?? null}
            control={props.selectedTeamControl}
            eigenesTeam={darfVerwalten}
            onOpenSpieler={(id) => void props.openPlayerDrawerById(id)}
            onOpenTeam={(id) => props.openTeamProfileById(id)}
            onKapitaenWechseln={
              darfKapitaen
                ? () => {
                    setKapitaenWahl(props.selectedTeamCaptainPlayerId ?? null);
                    setKapitaenOffen(true);
                  }
                : undefined
            }
            onOpenBereich={props.onOpenBereich}
          />
        ) : null}

        {reiterTab === "kapitaen" ? (
          <TeamKapitaen
            kopfZeile={kopfZeile}
            gameState={gameState}
            teamId={selectedTeam.teamId}
            saveId={null}
            eigenesTeam={darfKapitaen}
            portraitVon={(player) => {
              const m = props.getPlayerPortraitModel(player as unknown as TeamModernRow["player"]);
              return { src: m.src, initials: m.initials };
            }}
            onWechseln={
              darfKapitaen
                ? () => {
                    setKapitaenWahl(props.selectedTeamCaptainPlayerId ?? null);
                    setKapitaenOffen(true);
                  }
                : undefined
            }
            onErnennen={
              darfKapitaen
                ? async (playerId) => {
                    await props.assignTeamCaptainForSelectedTeam?.(playerId);
                    setVizeSofortFragen(true);
                    setKapitaenOffen(true);
                  }
                : undefined
            }
          />
        ) : null}

        {reiterTab === "liga" ? (
          <TeamLiga
            gameState={gameState}
            zeilen={ligaZeilen}
            teamLogo={(id) => {
              const t = gameState.teams.find((x) => x.teamId === id);
              const l = t ? getTeamLogoModel(t, { variant: "thumb" }) : null;
              return { src: l?.src ?? null, initials: l?.initials ?? "" };
            }}
            // Fremdes Team = eigene Ansicht (Überblick) ohne Teamwechsel; nur ein Team des Betrachters wird zum gewählten Team.
            onOpenTeam={(id) => (props.onSelectTeam && ligaZeilen.find((z) => z.teamId === id)?.eigen ? props.onSelectTeam(id) : props.openTeamProfileById(id))}
            ligaName={(l) => (l ? (formatLeagueTierLabel(l) ?? "Tabelle") : "Tabelle")}
            startSort={ligaStart}
          />
        ) : null}
      </div>
      </div>

      {profilAktiv ? (
        <KapitaenWahl
          offen={kapitaenOffen}
          gameState={gameState}
          teamId={selectedTeam.teamId}
          darfWaehlen={darfKapitaen}
          busy={Boolean(props.assignTeamCaptainBusy)}
          portraitVon={(player) => {
            const m = props.getPlayerPortraitModel(player as unknown as TeamModernRow["player"]);
            return { src: m.src, initials: m.initials };
          }}
          vizeSofortFragen={vizeSofortFragen}
          onSchliessen={() => {
            setVizeSofortFragen(false);
            setKapitaenOffen(false);
          }}
          onWaehlen={async (playerId, rolle) => {
            await props.assignTeamCaptainForSelectedTeam?.(playerId, rolle);
          }}
        />
      ) : null}
      <BcSheet offen={kapitaenOffen && !profilAktiv} onSchliessen={() => setKapitaenOffen(false)} titel="Kapitän wählen" modal className="tsm-kapitaen">
        <div data-testid="team-kapitaen-blatt">
          <p className="tsm-kap-intro">{getTeamCaptainEffectsTooltip(gameState)}</p>
          {kapitaene.length === 0 ? (
            <p className="tsm-kap-intro">Erst nach den Käufen stehen Kapitäns-Kandidaten bereit.</p>
          ) : (
            <ul className="tsm-kap-liste" aria-label="Kapitäns-Kandidaten nach Führungswertung">
              {kapitaene.map((k, i) => (
                <li key={k.playerId}>
                  <button
                    type="button"
                    className={`${kapitaenWahl === k.playerId ? "an" : ""}${k.playerId === props.selectedTeamCaptainPlayerId ? " aktuell" : ""}`}
                    disabled={!darfKapitaen || Boolean(props.assignTeamCaptainBusy)}
                    aria-pressed={kapitaenWahl === k.playerId}
                    onClick={() => setKapitaenWahl(k.playerId)}
                  >
                    <span className="n bc-t">{i + 1}</span>
                    <span className="w">
                      <b>{k.playerName}</b>
                      <small>
                        {kapitaensStilLabel(k.style)}
                        {k.playerId === props.selectedTeamCaptainPlayerId ? " · Kapitän" : ""}
                        {k.hasCaptaincyDemand ? ` · ${k.demandLabel ?? "will Kapitän sein"}` : ""}
                      </small>
                    </span>
                    <span className="f bc-t" title="Führungswertung">
                      {de(k.leadershipScore)}
                      <small>Führung</small>
                    </span>
                    <span className="e bc-t">
                      {buildCaptainEffectExplanations(k).map((effect) => (
                        <span key={effect.key} title={effect.tooltip}>
                          {effect.label} {effect.displayValue}
                        </span>
                      ))}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="tsm-kap-fuss">
            <button
              type="button"
              className="tsm-knopf haupt"
              disabled={!darfKapitaen || !kapitaenWahl || Boolean(props.assignTeamCaptainBusy) || kapitaenWahl === props.selectedTeamCaptainPlayerId}
              onClick={async () => {
                if (!kapitaenWahl) return;
                await props.assignTeamCaptainForSelectedTeam?.(kapitaenWahl);
                setKapitaenOffen(false);
              }}
            >
              {props.assignTeamCaptainBusy ? "Speichert …" : "Kapitän bestätigen"}
            </button>
            <button type="button" className="tsm-knopf" onClick={() => setKapitaenOffen(false)}>
              Abbrechen
            </button>
            {!darfKapitaen ? <span className="tsm-kap-intro">Kapitänswahl ist nur für dein eigenes, gesteuertes Team möglich.</span> : null}
          </div>
        </div>
      </BcSheet>
    </div>
  );
}

/* ================================================================ Listenansicht (Tabelle, sortierbar) */

function ListenAnsicht({
  spieler,
  kopf,
  eigenesTeam,
  forderungen,
  wertName,
  ligaFeldOvr,
  feldName,
  onOpen,
  vkWeg,
  gameState,
  viewerTeamId,
  onTransferliste,
}: {
  gameState: GameState;
  viewerTeamId: string | null;
  onTransferliste?: (playerId: string) => void;
  vkWeg: boolean;
  forderungen: ReadonlyMap<string, ForderungsAnzeige[]>;
  /** „OVR“ bzw. „Stärke“ (fremde Spieler im Spannen-Spiel). */
  wertName: string;
  ligaFeldOvr: ReadonlyArray<number>;
  feldName: string;
  spieler: KartenSpieler[];
  kopf: ReturnType<typeof useTabellenSortierung<KartenSpieler, "ovr" | "alter" | "pp" | "mvs" | "mw" | "diff" | "geh" | "lz" | "name">>["kopf"];
  eigenesTeam: boolean;
  onOpen: (s: KartenSpieler) => void;
}) {
  const sp = (key: "ovr" | "alter" | "pp" | "mvs" | "mw" | "diff" | "geh" | "lz" | "name", text: string, titel: string, links = false) => {
    const k = kopf(key);
    return (
      <th key={key} aria-sort={k.ariaSort} title={titel} className={links ? "l" : undefined}>
        <button type="button" onClick={k.onKlick}>
          {text}
          {k.pfeil}
        </button>
      </th>
    );
  };
  const mitAlter = spieler.some((s) => s.alter != null);
  const wahl = useZeilenWahl();
  return (
    <div className="tsm-liste" data-testid="team-liste">
      <table>
        <thead>
          <tr>
            <th className="l">#</th>
            {sp("name", "Spieler", "Name", true)}
            {sp("ovr", wertName, wertName === "OVR" ? "Gesamtwert" : "Stärke als Spanne aus deinem Scouting")}
            {mitAlter ? sp("alter", "Alter", "Alter in Jahren (alte zuerst)") : null}
            {sp("pp", "PP", "Player Points der Saison")}
            {sp("mvs", "MVS", "Marktwert-Score")}
            {sp("mw", eigenesTeam && !vkWeg ? "VK" : "MW", vkWeg ? "Marktwert" : "Gezeigte Zahl: VK bei eigenen Spielern, sonst Marktwert; Klammer VK − MW")}
            {eigenesTeam ? sp("geh", "Gehalt", "Gehalt je Saison, klein je Spieltag") : null}
            {sp("lz", "Vertrag", "Letzte Vertragssaison (früh zuerst)")}
            <th>Zustand</th>
          </tr>
        </thead>
        <tbody>
          {spieler.map((s) => (
            <tr key={s.id} {...wahl.zeile(s.id, s.verletzt ? "verl" : undefined)}>
              <td className="l bc-t">{s.rang}</td>
              <td className="l">
                <b><NamenLink onOpen={() => onOpen(s)} titel={`${s.name} · Spielerprofil öffnen`} testId="team-liste-name">{s.name}</NamenLink></b> <small><KlassenFarbTag className={s.row.player.className} mitAchse={false} />{(s.row.entry as { leihe?: unknown }).leihe ? " · Leihspieler" : null}</small>
              </td>
              <td className="bc-t">
                <WertKaestchen wert={s.ovr} skala="liga" feld={ligaFeldOvr} feldName={feldName} text={ovrAnzeige(s)} ohneHover={!!s.sicht} />
              </td>
              {mitAlter ? <td className="bc-t" data-testid="team-liste-alter">{s.alter ?? "—"}</td> : null}
              <td className="bc-t">{formatPpKarte(s.pps)}</td>
              <td className="bc-t">{formatMvsKarte(s.mvs)}</td>
              <td className="bc-t">
                {s.mwText ?? (s.mwVkZahl != null ? de(s.mwVkZahl) : "—")}
                {s.diff != null && Math.abs(s.diff) >= 0.05 ? <> <Delta wert={s.diff} klammer tag="em" /></> : null}
              </td>
              {eigenesTeam ? (
                <td className="bc-t">
                  {s.gehalt != null ? de(s.gehalt) : "—"}
                  {s.gehalt != null ? <small> {de(gehaltJeSpieltag(s.gehalt) ?? 0, 2)} <JeSpieltag /></small> : null}
                </td>
              ) : null}
              <td className={`bc-t${s.rest <= 1 ? " acht" : ""}`}><VertragsEnde saison={s.vertragBis} /></td>
              <td>
                {s.verletzt ? <span className="tsm-tag w" title={s.verletztText}>{s.verletztKurz ?? "verletzt"}</span> : s.muede ? <span className="tsm-tag a">müde</span> : null}
                {forderungen.get(s.id) ? <ForderungsMarke forderungen={forderungen.get(s.id)!} /> : null}
                <TransferlisteMarke gameState={gameState} playerId={s.id} />
                <LeidenMarken gameState={gameState} playerId={s.id} viewerTeamId={viewerTeamId} />
                <TransferlisteKnopf
                  gameState={gameState}
                  playerId={s.id}
                  onOeffnen={onTransferliste ? () => onTransferliste(s.id) : undefined}
                  className="tsm-knopf tsm-tl-zeile"
                  kurz
                />
                {!s.verletzt && !s.muede && !forderungen.get(s.id) && !onTransferliste && !transferlisteStandFuer(gameState, s.id)?.gelistet ? "—" : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

