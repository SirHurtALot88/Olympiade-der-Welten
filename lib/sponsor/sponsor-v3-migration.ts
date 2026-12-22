/**
 * MIGRATION M1 — die eingefrorenen Leitern der laufenden Saison auf die V3-Basisleiter heben.
 *
 * docs/SPONSOR_PREISGELD_SOCKEL_ENTWURF.md, Abschnitt 5. Verifiziert: eine Neukalibrierung erreicht
 * laufende Vertraege NICHT — die alte Leiter ist im Vertrag eingefroren. Ohne diese Migration zahlt
 * die anstehende Saisonabrechnung noch einmal die alten Ausreisser (gemessen am Live-Save:
 * G-G +34,2 C ueber Benchmark, D-L −26,7 C).
 *
 * WAS DIE MIGRATION TUT:
 *  - Sie ersetzt bei jedem NOCH NICHT ABGERECHNETEN ALTVERTRAG — also einem ohne eigene
 *    V3-Konditionen — die eingefrorene Leiter durch die V3-BASISLEITER (Tilt 0, also exakt die
 *    Liga-Benchmark). Ein Vertrag, der bereits V3-Konditionen traegt, wird NICHT angefasst; die
 *    Begruendung samt Messung steht an der Wache in `migrateSponsorLaddersToV3`.
 *  - Die VERTRAGSIDENTITAET bleibt: Marke, Name, Rarity und der Sonderziel-Schluessel sind
 *    unveraendert. Das Sonderziel wird nur nach der neuen Regel bepreist (Praemie nach Rarity,
 *    Sockelabzug −p·G).
 *  - Sie laeuft GENAU EINMAL je Spielstand (`seasonState.sponsorLadderMigrationVersion`) und ist
 *    idempotent: ein zweiter Aufruf aendert nichts.
 *
 * WAS SIE NICHT TUT: bereits abgerechnete Vertraege anfassen. Wo fuer Team und Saison ein
 * `season_end`-Auszahlungslog steht, ist das Geld geflossen — daran wird nachtraeglich nichts mehr
 * gedreht.
 *
 * WARUM DAS DIE REGEL "unterschriebene Vertraege werden nie nachtraeglich geaendert" NICHT bricht:
 * die Regel schuetzt vor STILLER DRIFT (Anzeige != Settlement, wandernde Anker). M1 ist das
 * Gegenteil — eine explizite, einmalige, versionierte Design-Korrektur. Danach gilt die Regel
 * unveraendert weiter, auch fuer V3-Leitern.
 */
import type { GameState, TeamSponsorContract } from "@/lib/data/olyDataTypes";

import { getPrizePlacementBonus } from "@/lib/season/prize-placement-table";
import {
  getSponsorV3PrizeCurve,
  getSponsorV3SalaryFactor,
  getSponsorV3Terms,
  rerollSponsorV3TermsForNewSeason,
  resolveSponsorLeagueTier,
  sponsorZonenRaengeFuer,
  SPONSOR_V3_FLOOR_C,
} from "@/lib/sponsor/sponsor-v3-offer-service";
import {
  buildSponsorV3TermsCore,
  sponsorV3BenchmarkLadder,
  sponsorV3CardByKey,
  sponsorV3GuaranteedLadder,
} from "@/lib/sponsor/sponsor-v3-model";
import { vertragsjahrAus } from "@/lib/sponsor/sponsor-leih-lifecycle";
import { sponsorRangraumFuer } from "@/lib/sponsor/sponsor-rangmarke";
import { isLeagueSplitActive } from "@/lib/season/league-split";

/** Version des Leiter-Formats, auf das migriert wird. Erhoehen heisst: noch einmal migrieren. */
export const SPONSOR_LADDER_MIGRATION_VERSION = 3;

function hasSeasonEndPayoutLog(gameState: GameState, seasonId: string, teamId: string): boolean {
  return (gameState.seasonState.sponsorPayoutLogs ?? []).some(
    (log) => log.seasonId === seasonId && log.teamId === teamId && log.phase === "season_end",
  );
}

/**
 * Startrang, gegen den der Platzierungsbonus der Leiter rechnet. Der Vertrag traegt ihn selbst; fehlt
 * er (sehr alte Saves), wird er aus dem Tabellenstand gelesen, und erst zuletzt auf den aktuellen
 * Rang zurueckgefallen. Ohne einen plausiblen Startrang waere der Platzierungsteil der Leiter frei
 * erfunden — deshalb hier eine ausdrueckliche Kette statt eines stillen Defaults.
 */
export function resolveContractStartRank(gameState: GameState, contract: TeamSponsorContract): number {
  const standing = gameState.seasonState.standings?.[contract.teamId] ?? null;
  const candidates = [
    contract.startRank,
    (standing as { startplatz?: number | null } | null)?.startplatz ?? null,
    (standing as { rank?: number | null } | null)?.rank ?? null,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === "number" && Number.isFinite(candidate) && candidate >= 1) {
      return Math.min(32, Math.round(candidate));
    }
  }
  return 32;
}

/**
 * Baut die V3-Konditionen eines BESTEHENDEN Vertrags. Die gewaehlte Karte ist immer eine
 * TILT-FREIE: der Spieler hat seinerzeit keine Risiko-Entscheidung getroffen, die man ihm jetzt
 * unterschieben duerfte. Traegt der Vertrag ein Sonderziel, bekommt er die Sonderziel-Karte
 * (Benchmark + fair bepreiste Zielpraemie), sonst die reine Basis-Karte.
 *
 * DIE LEITER BLEIBT DIE ALTE PREISGELD-BENCHMARK (`sponsorV3BenchmarkLadder`), NICHT die neue
 * Sponsor-Ligaleiter: genau wie beim Tilt hat der Spieler seinerzeit auch keine Kurvenform gewaehlt,
 * die man ihm jetzt unterschieben duerfte — ein Altvertrag hebt auf die Referenzspalte, die er beim
 * V3-Cutover schon bekommen haette, nicht auf eine Form-Entscheidung, die es damals nicht gab.
 */
export function buildMigratedSponsorV3Terms(gameState: GameState, contract: TeamSponsorContract) {
  const goalKey = contract.components.find((component) => component.kind === "special")?.specialKey ?? null;
  const startRank = resolveContractStartRank(gameState, contract);
  const baseLadder = sponsorV3BenchmarkLadder({
    prizeCurve: getSponsorV3PrizeCurve(gameState),
    startRank,
    placementBonus: getPrizePlacementBonus,
  });
  return buildSponsorV3TermsCore({
    baseLadder,
    startRank,
    rarity: contract.rarity ?? "magisch",
    card: sponsorV3CardByKey(goalKey ? "sonderziel" : "basis"),
    goalKey,
    salaryFactor: getSponsorV3SalaryFactor(gameState),
    floor: SPONSOR_V3_FLOOR_C,
  });
}

export type SponsorLadderMigrationResult = {
  gameState: GameState;
  /** Teams, deren Vertragsleiter neu berechnet wurde. */
  migratedTeamIds: string[];
  /** Lief die Migration in diesem Aufruf ueberhaupt (false = Stempel war schon gesetzt)? */
  applied: boolean;
};

/**
 * Einmalige, versionierte Neuberechnung. Setzt den Stempel auch dann, wenn nichts zu migrieren war —
 * sonst liefe die Pruefung bei jedem Laden erneut ueber alle Vertraege.
 */
export function migrateSponsorLaddersToV3(gameState: GameState): SponsorLadderMigrationResult {
  const seasonState = gameState.seasonState;
  if (!seasonState) {
    return { gameState, migratedTeamIds: [], applied: false };
  }
  if ((seasonState.sponsorLadderMigrationVersion ?? 0) >= SPONSOR_LADDER_MIGRATION_VERSION) {
    return { gameState, migratedTeamIds: [], applied: false };
  }
  const contracts = seasonState.sponsorContractsByTeamId ?? {};
  const seasonId = gameState.season?.id ?? "";
  const migratedTeamIds: string[] = [];
  const nextContracts: Record<string, TeamSponsorContract> = { ...contracts };

  for (const [teamId, contract] of Object.entries(contracts)) {
    if (!contract) continue;
    // Bereits abgerechnet ⇒ das Geld ist geflossen, die Leiter ist Geschichte.
    if (hasSeasonEndPayoutLog(gameState, contract.seasonId ?? seasonId, teamId)) continue;
    // TRAEGT DER VERTRAG SCHON V3-KONDITIONEN, IST HIER NICHTS ZU MIGRIEREN.
    //
    // GEMESSEN, nicht vermutet (Live-Abbild vom 11.08. 20:00, Save
    // `new-game-1786465783606-0kalpx`, Saison 1, Spieltag 2): 31 der 32 Vertraege trugen eine
    // ABRECHNUNGSLEITER, die mit der auf ihrer Karte angezeigten nichts mehr zu tun hatte —
    // A-A zeigte 34,7 C und haette 55,8 C bekommen, R-C 41,4 gegen 95,3, ueber die Liga
    // 1 997,6 gegen 2 310,1 C (+15,6 %).
    //
    // URSACHE: `new-game-setup-service.ts` laesst die KI ihre Karte SOFORT beim Anlegen
    // unterschreiben (`chooseSponsorOfferForAiTeams`). Der erste Ladevorgang danach findet einen
    // Spielstand ohne Migrationsstempel vor — und M1 baute bis hierher JEDEM noch nicht
    // abgerechneten Vertrag neue Konditionen, ohne zu pruefen, ob er schon welche hat. Die
    // frisch eingefrorene Ligaleiter (Kurvenform, Tilt, Raritaets-Wertfaktor, Gebaeude-Verzicht)
    // wurde dabei durch die tilt- und formfreie Preisgeld-Benchmark ersetzt. Besonders teuer bei
    // den 22 Gebaeude-Karten: ihr Cash-Verzicht steckt ausschliesslich in der Kartenleiter — nach
    // dem Ueberschreiben behielt das Team das geliehene Gebaeude UND bekam die volle Cash-Leiter.
    // Genau der doppelte Zugriff, den der Sponsoren-Umbau ausschliessen sollte.
    //
    // Nur der MENSCH war verschont, weil er erst nach dem ersten Laden unterschreibt — die KI-Liga
    // bekam den Aufschlag, das Managerteam nicht.
    //
    // Die Wache ist dieselbe Frage, die auch das Settlement stellt
    // (`sponsor-settlement-service.ts`: `getSponsorV3Terms(contract) ?? buildMigratedSponsorV3Terms(...)`):
    // wer schon V3-Konditionen traegt, rechnet aus ihnen — und darf sie nicht verlieren. M1 hebt
    // ALTVERTRAEGE auf V3; ein V3-Vertrag noch einmal "migriert" waere genau die stille Drift, vor
    // der die Regel "unterschriebene Vertraege werden nie nachtraeglich geaendert" schuetzen soll.
    if (getSponsorV3Terms(contract) != null) continue;
    const terms = buildMigratedSponsorV3Terms(gameState, contract);
    const { sponsorV2: _legacyV2, ...rest } = contract as TeamSponsorContract & { sponsorV2?: unknown };
    nextContracts[teamId] = { ...rest, sponsorV3: terms };
    migratedTeamIds.push(teamId);
  }

  return {
    gameState: {
      ...gameState,
      seasonState: {
        ...seasonState,
        sponsorContractsByTeamId: nextContracts,
        sponsorLadderMigrationVersion: SPONSOR_LADDER_MIGRATION_VERSION,
      },
    },
    migratedTeamIds,
    applied: true,
  };
}

/** Bequemlichkeits-Fassade fuer Aufrufer, die nur den neuen Spielstand brauchen (Load-Pfad). */
export function withMigratedSponsorLadders(gameState: GameState): GameState {
  return migrateSponsorLaddersToV3(gameState).gameState;
}

export type SponsorLigaRangraumMigrationResult = {
  gameState: GameState;
  /** Teams, deren Vertragsleiter auf den Liga-Rangraum (16) umgebaut wurde. */
  umgebauteTeamIds: string[];
  /** Teams mit 32er-Leiter, die bereits abgerechnet sind — die bleiben, das Geld ist geflossen. */
  bereitsAbgerechneteTeamIds: string[];
};

/**
 * MIGRATION M3 — UNTERSCHRIEBENE 32er-LEITERN IN EINEM SPLIT-SPIELSTAND AUF 16 SPROSSEN UMBAUEN.
 *
 * Bis zum Umbau des Vertragsmodells (PR #1384) baute der Live-Pfad auch bei aktivem Liga-Split
 * 32er-Leitern. Start- und Endrang zaehlen dort aber liga-lokal 1..16: die Teams landeten nur auf den
 * oberen 16 Sprossen, und die Liga zahlte so rund 20 % unter der Kalibrierung (gemessen am neutralen
 * Ligaschnitt bei Faktor 1,0: 1826,2 statt 2294,6 C). Seit dem Umbau bekommen NEUE Angebote 16
 * Sprossen und der Saisonwechsel baut Mehrjahresleitern um — die BEREITS UNTERSCHRIEBENEN Vertraege
 * der laufenden Saison aber zahlten am Saisonende noch aus der alten Leiter.
 *
 * Chris, 10.11. (PR #1384): „Wenn du da noch was machen kannst, dann passt das an, dass da am Ende
 * der Saison noch mehr Geld gezahlt wird, weil jetzt ist ja noch keins geflossen." Das ist dieselbe
 * Lage wie bei M1: eine explizite Design-Korrektur an Vertraegen, aus denen noch nichts gezahlt wurde.
 *
 * WAS SIE TUT: jeder Vertrag eines Split-Spielstands, der eine 32er-V3-Leiter MIT Kurvenform traegt
 * und fuer dessen Saison noch KEIN `season_end`-Auszahlungslog existiert, wird neu gebaut — ueber
 * `rerollSponsorV3TermsForNewSeason`, also dieselbe Funktion, die auch der Saisonwechsel nimmt:
 *   - derselbe Salary Factor, mit dem der Vertrag heute rechnet (`terms.salaryFactor`),
 *   - dasselbe Vertragsjahr (`vertragsjahrAus`) — ein Mehrjahresvertrag in Jahr 2 behaelt seine
 *     Erosion, ein frischer Vertrag in Jahr 1 hat keine,
 *   - dieselbe Liga, derselbe eingefrorene Startrang, dieselbe Kurvenform, Rarität, Tilt, Achse und
 *     derselbe Gebaeude-Verzicht — nur der Rangraum wird 16, mit den flaechentreu abgeleiteten
 *     16er-Kurvenformen (`sponsorKurvenReferenz`).
 * Fuer einen Jahr-1-Vertrag ist das Ergebnis exakt die Karte, die `buildSponsorV3Terms` heute bauen
 * wuerde. `lockedRankPayoutLadder` zieht mit (Anzeige == Settlement).
 *
 * KEIN STEMPEL, SONDERN EINE BEDINGUNG: die Migration ist idempotent (eine 16er-Leiter ist kein
 * Kandidat mehr) und faengt damit auch einen Vertrag, der spaeter noch aus einem alten 32er-Angebot
 * unterschrieben wird. Ohne Liga-Split tut sie nichts — dort sind 32 Sprossen richtig.
 *
 * WAS SIE NICHT TUT: abgerechnete Vertraege anfassen, Vertraege ohne Kurvenform (Altvertraege aus der
 * Zeit vor dem Ligaleiter-Umbau: ohne Form laesst sich keine 16er-Leiter ableiten) oder offene
 * Angebote umschreiben.
 */
export function migrateSponsorLadderToLeagueRankSpace(gameState: GameState): SponsorLigaRangraumMigrationResult {
  const seasonState = gameState.seasonState;
  const unveraendert = { gameState, umgebauteTeamIds: [], bereitsAbgerechneteTeamIds: [] };
  if (!seasonState || !isLeagueSplitActive(gameState)) return unveraendert;
  const leagueSize = sponsorRangraumFuer(gameState);
  const contracts = seasonState.sponsorContractsByTeamId ?? {};
  const seasonId = gameState.season?.id ?? "";
  const umgebauteTeamIds: string[] = [];
  const bereitsAbgerechneteTeamIds: string[] = [];
  const nextContracts: Record<string, TeamSponsorContract> = { ...contracts };

  for (const [teamId, contract] of Object.entries(contracts)) {
    if (!contract) continue;
    const terms = getSponsorV3Terms(contract);
    if (!terms || !terms.curveShape || terms.rankLadder.length === leagueSize) continue;
    if (hasSeasonEndPayoutLog(gameState, contract.seasonId ?? seasonId, teamId)) {
      bereitsAbgerechneteTeamIds.push(teamId);
      continue;
    }
    const umgebaut = rerollSponsorV3TermsForNewSeason(terms, {
      newSalaryFactor: terms.salaryFactor,
      contractYear: vertragsjahrAus(contract),
      leagueTier: resolveSponsorLeagueTier(gameState, teamId),
      zonenRaenge: sponsorZonenRaengeFuer(gameState),
      leagueSize,
    });
    // Wache: nur uebernehmen, was wirklich eine gueltige Leiter im Liga-Rangraum ist.
    if (umgebaut.rankLadder.length !== leagueSize || !umgebaut.rankLadder.every(Number.isFinite)) continue;
    nextContracts[teamId] = {
      ...contract,
      sponsorV3: umgebaut,
      lockedRankPayoutLadder: sponsorV3GuaranteedLadder(umgebaut),
    };
    umgebauteTeamIds.push(teamId);
  }

  if (umgebauteTeamIds.length === 0) return { gameState, umgebauteTeamIds, bereitsAbgerechneteTeamIds };
  return {
    gameState: { ...gameState, seasonState: { ...seasonState, sponsorContractsByTeamId: nextContracts } },
    umgebauteTeamIds,
    bereitsAbgerechneteTeamIds,
  };
}

/** Fassade fuer den Ladepfad. */
export function withSponsorLadderInLeagueRankSpace(gameState: GameState): GameState {
  return migrateSponsorLadderToLeagueRankSpace(gameState).gameState;
}
