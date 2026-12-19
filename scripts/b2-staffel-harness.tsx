/** HARNESS B2 (18.12., Grosse Staffel, halbe Punkte): die ECHTEN Komponenten SeasonStandingsModern (?bild=matrix) und HomeModern (?bild=home) mit Spielstand-KOPIE plus synthetischem Staffel-Rennen (daten.json aus b2-staffel-daten.ts). Aufruf nur ueber aufnahme-staffel-b2.mjs. */
import { createRoot } from "react-dom/client";

import "@/components/foundation/broadcast/broadcast.css";
import "@/components/foundation/broadcast/rahmen.css";
import { FoundationBandSlotProvider, FoundationBandSlotTarget } from "@/app/foundation/shell/foundation-band-slot";
import SeasonStandingsModern from "@/app/foundation/season-v2/SeasonStandingsModern";
import HomeModern from "@/app/foundation/home-v2/HomeModern";
import type { SeasonV2StandingsRow } from "@/app/foundation/season-v2/SeasonStandingsV2Client";
import type { StartseiteStandRow, StartseiteDaten } from "@/lib/foundation/startseite-modern";
import type { SpieltagsUebersicht } from "@/lib/foundation/season-matchday-fixtures-overview";

type Daten = { eigen: string; ids: string[]; uebersichten: Record<string, SpieltagsUebersicht>; zeilen: StartseiteStandRow[]; startseite: StartseiteDaten; meta: { team: string; saison: string } };
const nix = () => {};

async function start() {
  const d = (await (await fetch("/daten.json")).json()) as Daten;
  const bild = new URLSearchParams(location.search).get("bild") ?? "matrix";
  const wurzel = createRoot(document.getElementById("wurzel")!);
  document.title = "harness-laedt";
  if (bild === "matrix") {
    const rows: SeasonV2StandingsRow[] = d.zeilen.map((z) => ({
      teamId: z.teamId, teamName: z.teamName, teamCode: z.teamCode, gmName: null, gmTitle: null, gmArchetype: null, logoUrl: z.logoUrl, logoInitials: z.logoInitials,
      rank: z.rank, rankDiff: null, leagueTier: z.leagueTier, points: z.points, verhaeltnis: z.verhaeltnis, pps: null, pow: null, spe: null, men: null, soc: null,
      cash: null, salaryTotal: null, buildingCost: null, guv: null, sponsorTotal: null, transferNet: null, marketValueTotal: null,
      disciplineValues: {} as SeasonV2StandingsRow["disciplineValues"], rosterCount: 0, avgContractLength: null, isSelected: z.teamId === d.eigen,
    }));
    const gespielt = new Set(Object.entries(d.uebersichten).filter(([id]) => id !== "matchday-10").map(([id]) => id));
    wurzel.render(
      <SeasonStandingsModern
        selectedSeasonId="season-1" selectedSeasonLabel={d.meta.saison} sourceLabel="Spielstand-Kopie" sourceBadgeLabel="Kopie" isArchived={false} seasonOptions={[]}
        selectedTeamSummary={null} leaderTeam={null} momentumTeam={null} pressureTeam={null} topPlayer={null}
        standingsRows={rows} topPlayers={[]} playerRows={[]} gmRows={[]} archiveRows={[]} disciplineLeaders={[]}
        spieltage={{
          verfuegbar: true,
          matchdayOptions: d.ids.map((id, index) => ({ id, index, label: `Spieltag ${index + 1}`, gespielt: gespielt.has(id) })),
          defaultMatchdayId: "matchday-9",
          getUebersicht: (id: string) => d.uebersichten[id] ?? null,
        }}
        currentMatchdayId="matchday-10"
        onChangeSeason={nix} onOpenTeam={nix} onOpenPlayer={nix}
      />,
    );
  } else {
    const eigene = d.startseite.eigene;
    // Das Regieband der Shell (Platz der Kopfkacheln Rang/Punkte/Form) wird nachgebaut: nur der Seiten-Slot, sonst nichts.
    wurzel.render(
      <FoundationBandSlotProvider>
       <div className="foundation-shell-layout"><div className="foundation-shell app-shell"><div className="foundation-shell-main">
        <header className="foundation-shell-header fb-band" data-testid="foundation-regieband" style={{ display: "flex" }}>
          <FoundationBandSlotTarget />
        </header>
      <HomeModern
        teamName={d.meta.team} teamCode={d.eigen} teamLogoUrl={d.zeilen.find((z) => z.teamId === d.eigen)?.logoUrl ?? null} teamLogoInitials="DP"
        seasonName={d.meta.saison} matchdayLabel="Spieltag 10" managerLabel="Testmanager" controlModeLabel="Voll selbst"
        rank={eigene?.rang ?? null} points={eigene?.punkte ?? null} cash={null} salaryTotal={null} guv={null} rosterCount={0} loanInstallment={null} outstandingDebt={null}
        gmStoryLabel={null} gmStoryDetail={null} gmStoryTone={null} boardPressure={null} boardRating={null}
        nextStepLabel="Spieltag 10" nextStepStatus="bereit" nextStepDetail="" warnings={[]} topPlayers={[]} teamAxisAverages={null}
        leagueHeatPools={{ ovr: [], mvs: [], pps: [], pow: [], spe: [], men: [], soc: [], disciplines: {} } as never}
        facilities={[]} scheduleItems={[]} inboxItems={[]} inboxOpenCount={0} todayCards={[]} startseite={d.startseite} boardObjectives={[]}
        onContinue={nix} onOpenTeams={nix} onOpenLineup={nix} onOpenMarket={nix} onOpenTraining={nix} onOpenOffice={nix} onOpenSeason={nix} onOpenInbox={nix} onOpenPlayer={nix}
      />
       </div></div></div>
      </FoundationBandSlotProvider>,
    );
  }
  setTimeout(() => (document.title = "harness-bereit"), 2500);
}
void start();
