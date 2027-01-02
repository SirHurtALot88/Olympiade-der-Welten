"use client";

/**
 * EIGENSTAENDIGES TEAM-PROFIL (29.11.): der Sprung aus Saisonstand, Spielerliste und Ranks auf ein Team, das nicht das gewaehlte ist.
 * Seit 29.11. dieselbe Seite wie der Reiter „Profil“ der Team-Seite: gleicher Kopf (`TeamKopf`, eine schmale Zeile ohne zweiten Titel),
 * gleicher Inhalt (`TeamProfil`). Die alte Fassung haengt nicht mehr im Pfad. Die anderen Reiter fuehren auf die
 * Team-Seite, mit diesem Team als gewaehltem Team.
 */
import { useMemo, useState } from "react";
import { createPortal } from "react-dom";

import { zurueckText } from "@/lib/foundation/zurueck-ziel";
import TeamUeberblick, { type TeamProfilReiterId } from "@/app/foundation/team-ueberblick/TeamUeberblick";
import { auslandKlubName, istAuslandKlubId } from "@/lib/market/ausland-direktkauf";
import { auslandLogoUrl } from "@/lib/schatten/ausland-logo";
import { getPlayerPortraitMediaModel, getTeamLogoModel } from "@/lib/data/mediaAssets";
import type { TeamManagementSnapshotRow } from "@/lib/foundation/team-management-overview";
import { baueKaderDisziplinen, baueTeamFinanzen, baueTeamVerlauf } from "@/lib/foundation/team-reiter-modell";
import { baueTeamUeberblick } from "@/lib/foundation/team-ueberblick-modell";
import { baueHeuteGegenUns } from "@/lib/foundation/start-kalender/heute-gegen-uns";
import { saisonNr } from "@/lib/foundation/transfer-chronik";

import { getStaticTeamLogoUrl } from "@/lib/data/mediaAssets";
import TeamKopf, { type TeamReiterId } from "@/app/foundation/team-modern/TeamKopf";
import { ReiterZahlen, type SeitenKachel, type SeitenKopfZeile } from "@/app/foundation/shell/FoundationSeitenKennzahlen";
import TeamProfil from "@/app/foundation/team-modern/TeamProfil";
import "@/app/foundation/team-modern/team-modern.css";
import "@/app/foundation/team-modern/team-ansichten.css";
import type { GameState, TeamControlSettings } from "@/lib/data/olyDataTypes";
import type { LeaguePlayerHeatPools } from "@/lib/foundation/player-league-heat";
import type { PlayerRatingContractRow } from "@/lib/foundation/player-rating-contract";
import { baueOvrSicht } from "@/lib/foundation/ovr-sicht";
import { useFoundationStateOptional } from "@/lib/foundation/foundation-state-context";
import type { TeamDetailDrawerData } from "@/lib/foundation/team-detail-drawer-types";
import { buildTeamDisciplineRankRowsFromGameState } from "@/lib/foundation/team-discipline-rank-engine";
import { buildOrderedFoundationDisciplines } from "@/lib/foundation/tabs/teams-ui-helpers";
import { formatSpanne, gehaltsSpanne10 } from "@/lib/foundation/team-seiten-ansichten";
import { formatLeagueTierLabel } from "@/lib/season/league-history";
import { getLeagueOf, isLeagueSplitActive } from "@/lib/season/league-split";

import { de } from "../transfermarkt-modern/tm-format";
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";

export type TeamProfileClientProps = {
  data: TeamDetailDrawerData;
  onClose: () => void;
  onOpenPlayer: (playerId: string, activePlayerId: string) => void;
  onOpenContracts?: () => void;
  /** Wird vom Ueberblick nicht mehr gelesen (Farbkonzept: Vergleichsfeld kommt aus `playerRatingsById`); bleibt fuer den Aufrufer. */
  leagueHeatPools?: LeaguePlayerHeatPools;
  /** Bewertungen je Spieler (OVR) fuer das Vergleichsfeld „Liga“ der Stufenfarbe im Ueberblick; ohne sie bleibt die OVR neutral. */
  playerRatingsById?: ReadonlyMap<string, PlayerRatingContractRow>;
  /** Voller GameState; fehlt er, liefert `FoundationStateProvider` ihn. */
  gameState?: GameState | null;
  /** Der Betrachter darf dieses Team steuern (sonst stehen Betraege und Ziele nicht da). */
  darfVerwalten?: boolean;
  control?: TeamControlSettings | null;
  /** Reiter der Team-Seite fuer dieses Team oeffnen. */
  onOpenTeamTab?: (teamId: string, tab: "roster" | "depth" | "einsaetze" | "contracts" | "transfer" | "kapitaen" | "liga") => void;
  onOpenTeam?: (teamId: string) => void;
  /** Weltkarte am Heimatort öffnen. */
  onOpenWeltkarte?: (ortId: string) => void;
  onOpenBereich?: (bereich: "finanzen" | "sponsor" | "marketing") => void;
  /** Saisonstand-Zeilen (Platz, Punkte, Verhältnis, Kasse, Kaderwert) für den Überblick fremder Teams. */
  standRows?: readonly TeamManagementSnapshotRow[];
  /** Das Team des Betrachters (`activeManagerTeamId`): bestimmt den Scouting-Nebel im Überblick. */
  meinTeamId?: string | null;
  /** Der angemeldete Besitzer (`effectiveActiveOwnerId`): bestimmt, welche Kassen exakt stehen. */
  viewerOwnerId?: string | null;
};

export default function TeamProfileClient({ data, onClose, onOpenPlayer, playerRatingsById, gameState, darfVerwalten = false, control = null, onOpenTeamTab, onOpenTeam, onOpenWeltkarte, onOpenBereich, standRows, meinTeamId = null, viewerOwnerId = null }: TeamProfileClientProps) {
  const kontext = useFoundationStateOptional();
  const gs = gameState ?? kontext?.gameState ?? null;
  const team = gs?.teams.find((t) => t.teamId === data.teamId) ?? null;

  const raenge = useMemo(() => {
    if (!gs) return null;
    const geordnet = buildOrderedFoundationDisciplines(gs.disciplines);
    const liga = new Map(buildTeamDisciplineRankRowsFromGameState(gs, geordnet, "scoped").map((z) => [z.teamId, z] as const));
    const alle = new Map(buildTeamDisciplineRankRowsFromGameState(gs, geordnet, "combined").map((z) => [z.teamId, z] as const));
    return { liga, alle };
  }, [gs]);

  // Fremdes Team (der Betrachter darf es nicht steuern): der Überblick im Mockup-Stil, ohne Teamwechsel.
  const ueberblick = useMemo(() => {
    if (!gs || !team || darfVerwalten || !raenge) return null;
    return baueTeamUeberblick({
      gameState: gs,
      data,
      standRows: standRows ?? [],
      meinTeamId,
      viewerOwnerId,
      ovrSicht: baueOvrSicht(gs, data.teamId, playerRatingsById ?? new Map(), isLeagueSplitActive(gs) ? formatLeagueTierLabel(getLeagueOf(gs, data.teamId)) : null),
      rangLiga: raenge.liga,
      rangAlle: raenge.alle,
      disziplinen: buildOrderedFoundationDisciplines(gs.disciplines),
    });
  }, [gs, team, darfVerwalten, raenge, data, standRows, meinTeamId, viewerOwnerId, playerRatingsById]);

  const heute = useMemo(
    () => (gs && ueberblick && meinTeamId ? baueHeuteGegenUns({ gameState: gs, meinTeamId, gegnerTeamId: data.teamId }) : null),
    [gs, ueberblick, meinTeamId, data.teamId],
  );
  // Reiter des fremden Teams; Saisonverlauf, Kader-Matrix und Finanzen werden nur gebaut, solange ihr Reiter offen ist.
  const [reiter, setReiter] = useSeitenStand<TeamProfilReiterId>("teamprofil:reiter", "ueberblick");
  const reiterEingabe = useMemo(
    () =>
      gs && ueberblick
        ? { gameState: gs, data, standRows: standRows ?? [], viewerOwnerId, disziplinen: buildOrderedFoundationDisciplines(gs.disciplines), kader: ueberblick.kader, ovrSicht: ueberblick.ovrSicht, ligaName: ueberblick.ligaName }
        : null,
    [gs, ueberblick, data, standRows, viewerOwnerId],
  );
  const verlauf = useMemo(() => (reiterEingabe && reiter !== "kader" ? baueTeamVerlauf(reiterEingabe) : null), [reiterEingabe, reiter]);
  const kd = useMemo(() => (reiterEingabe && reiter === "kader" ? baueKaderDisziplinen(reiterEingabe) : null), [reiterEingabe, reiter]);
  const fin = useMemo(() => (reiterEingabe && reiter === "finanzen" ? baueTeamFinanzen(reiterEingabe) : null), [reiterEingabe, reiter]);

  const [zahlenSlot, setZahlenSlot] = useState<HTMLDivElement | null>(null);
  if (!gs || !team) {
    return (
      <div className="bc tsm" data-testid="team-profil-leer">
        <p className="tsv-satz">Das Team-Profil konnte nicht geladen werden.</p>
      </div>
    );
  }

  if (ueberblick) {
    return (
      <TeamUeberblick
        modell={ueberblick}
        reiter={reiter}
        onReiter={setReiter}
        verlauf={verlauf}
        kd={kd}
        fin={fin}
        saisonNr={saisonNr(gs.season?.id)}
        team={team}
        heute={heute}
        onClose={onClose}
        onOpenPlayer={onOpenPlayer}
        onOpenTeam={onOpenTeam}
        onOpenWeltkarte={onOpenWeltkarte}
        portraitVon={(playerId) => {
          const spieler = gs.players.find((p) => p.id === playerId);
          if (!spieler) return null;
          const m = getPlayerPortraitMediaModel(spieler);
          return { src: m.thumbSrc ?? m.src, initials: m.initials };
        }}
        logoVon={(teamId) => {
          if (istAuslandKlubId(teamId)) return { src: auslandLogoUrl(teamId), initials: auslandKlubName(teamId)?.slice(0, 2).toUpperCase() ?? "" };
          const t = gs.teams.find((x) => x.teamId === teamId);
          const l = t ? getTeamLogoModel(t, { variant: "thumb" }) : null;
          return { src: l?.src ?? null, initials: l?.initials ?? "" };
        }}
      />
    );
  }

  const ligaAktiv = isLeagueSplitActive(gs);
  const ligaName = ligaAktiv ? formatLeagueTierLabel(getLeagueOf(gs, team.teamId)) : null;
  const meinLiga = raenge?.liga.get(team.teamId) ?? null;
  const meinAlle = raenge?.alle.get(team.teamId) ?? null;
  const gehalt = data.salaryTotal;

  const zurueck = (
    <button type="button" className="tsm-dachlink" onClick={onClose} data-testid="team-profil-zurueck">
      ‹ {zurueckText()}
    </button>
  );
  // Fremdes Team ohne Überblick (Ränge fehlen): Stärke, Wert und Gehälter; beim eigenen rechnet das Profil seine Kacheln selbst.
  const fremdKacheln: SeitenKachel[] = darfVerwalten
    ? []
    : [
        {
          id: "staerke",
          label: "Kaderstärke",
          gross: meinLiga ? `${meinLiga.totalRank}.` : "—",
          klein: `${ligaName ?? "Liga"} · ${meinAlle && raenge ? `${meinAlle.totalRank}./${raenge.alle.size}` : "—"}`,
          titel: "Kaderstärke: Rang in der eigenen Liga, klein gegen alle Teams (Rang 1 ist der beste).",
          testId: "team-kachel-staerke",
        },
        { id: "kaderwert", label: "Kaderwert MW", gross: data.marketValueTotal != null ? de(data.marketValueTotal) : "—", klein: "Marktwert exakt sichtbar", titel: "Kaderwert: Summe der Marktwerte.", testId: "team-kachel-kaderwert" },
        { id: "gehalt", label: "Gehälter / Saison", gross: gehalt != null ? formatSpanne(gehaltsSpanne10(gehalt)) : "—", klein: "in 10er-Schritten", titel: "Gehälter des Kaders, fremde Teams in 10er-Schritten.", testId: "team-kachel-gehalt" },
      ];
  const zweiteZeile: SeitenKopfZeile = (kacheln) => (zahlenSlot ? createPortal(<ReiterZahlen kacheln={[...fremdKacheln, ...kacheln]} />, zahlenSlot) : null);

  return (
    <div className="bc tsm tsm-solo" data-testid="team-profil-seite" data-tab="profile">
      {darfVerwalten ? null : zweiteZeile([])}
      <TeamKopf
        aktiv="profile"
        wappen={getStaticTeamLogoUrl(team.teamId) ?? team.logoPath ?? null}
        teamName={team.name}
        slotRef={setZahlenSlot}
        merken={zurueck}
        kurz={
          darfVerwalten
            ? {}
            : { liga: { wert: meinAlle ? `${meinAlle.totalRank}.` : "—", note: raenge ? `von ${raenge.alle.size}` : undefined } }
        }
        onReiter={(id: TeamReiterId) => {
          if (id === "profile") return;
          onOpenTeamTab?.(team.teamId, id);
        }}
      />
      <div className="tsm-koerper">
        <TeamProfil
          onOpenWeltkarte={onOpenWeltkarte}
          gameState={gs}
          team={team}
          data={data}
          control={control}
          eigenesTeam={darfVerwalten}
          kopfZeile={darfVerwalten ? zweiteZeile : undefined}
          onOpenSpieler={(id) => onOpenPlayer(id, id)}
          onOpenTeam={(id) => onOpenTeam?.(id)}
          onOpenBereich={onOpenBereich}
        />
      </div>
    </div>
  );
}
