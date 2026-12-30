/**
 * ANSICHTS-MODELL DER SAISONENDE-FEIER (29.11., docs/design/saisonende-feier-bau-29-11.md). Rein, ohne React.
 *
 * WELCHE SAISON: Ist die laufende Saison durch (`isSeasonComplete`) und die Feier-Regel "an", feiert sie, auch bevor der Saisonabschluss
 * den Schnappschuss schreibt (dann kommen die Fotos LIVE aus dem Spielstand, derselbe Datensatz wie spaeter im Archiv). Sonst gilt die
 * juengste archivierte Saison mit Fotos.
 *
 * RUECKBLICK aus vorhandenen Rechenstellen: Abschlusstabellen und Auf-/Absteiger aus `baueHistorieSaisons` (dieselbe Zeile wie das Saison-
 * Archiv), Medaillen aus `seasonState.medaillenVergabe`, beste Spieler aus der Spielerliste der Saison. Die Auszeichnungen des Katalogs
 * (PR #1793, `docs/design/awards-historie-24-11.md`) haben hier einen freien Platz (`weitereAuszeichnungen`), sie sind noch nicht auf main.
 */
import { mitEhemaligen } from "@/lib/alter/ehemalige";
import { ligaDerSaisonVon } from "@/lib/season/liga-raenge";
import { playoffErgebnisFuer } from "@/lib/season/auf-abstieg";
import { aufstiegPlayoffFuer } from "@/lib/resolve/aufstieg-playoff";
import type { LeagueMovementPlayoffRecord } from "@/lib/data/olyDataTypes";
import type { DisciplineCategory, GameState } from "@/lib/data/olyDataTypes";
import { feierAktiv } from "@/lib/feier/feier-regel";
import type { ErinnerungsFoto } from "@/lib/feier/feier-typen";
import { baueErinnerungsfotosLive } from "@/lib/feier/feier-spielstand";
import { resolveVorstandFreigabe } from "@/lib/finance/vorstand-budgetfreigabe";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { baueHistorieSaisons, tabellenRegel, type HistorieSaison } from "@/lib/foundation/historie-modern";
import { buildSeasonPointsLedger } from "@/lib/foundation/season-points-ledger";
import { saisonNummer } from "@/lib/foundation/transfer-window-zuordnung";
import { leseSaisonHistorie, type FoundationSeasonHistoryEntry } from "@/lib/persistence/foundation-season-history-projection";
import { isSeasonComplete } from "@/lib/season/season-completion-state";
import { kalenderFuer } from "@/lib/season/saison-kalender";
import { getCanonicalSeasonLabel } from "@/lib/season/season-label";
import { getLeagueLevel, platzGewinn, leagueTierForLevel, vorsaisonId, buildLeagueTierReconstruction } from "@/lib/season/league-history";
import { isLeagueSplitActive, ligaGroesseFuer } from "@/lib/season/league-split";
import { startplatzLigaAktivFuer } from "@/lib/resolve/startplatz-liga";

export type RueckblickZeile = {
  teamId: string;
  teamCode: string;
  teamName: string;
  liga: number | null;
  rank: number | null;
  points: number | null;
  pow: number | null;
  spe: number | null;
  men: number | null;
  soc: number | null;
  /** Platz zum Saisonstart (eingefroren) und Platzgewinn (positiv) gegen diesen Start. */
  startplatz: number | null;
  /** Liga, in der der Startplatz erreicht wurde (Vorsaison). */
  startLiga: number | null;
  rankDiff: number | null;
  kasse: number | null;
  kaderwert: number | null;
  meister: boolean;
  aufstieg: boolean;
  abstieg: boolean;
};

export type SpielerAuszeichnung = {
  id: "mvp" | "pow" | "spe" | "men" | "soc";
  titel: string;
  kriterium: string;
  /** Platz 1 bis 3 (Name, Team, Wert). */
  platz: Array<{ playerId: string; name: string; teamId: string | null; teamCode: string | null; wert: number }>;
};

export type MedaillenSpiegel = Record<string, [number, number, number]>;

export type FeierAnsicht = {
  seasonId: string;
  nr: number | null;
  label: string;
  /** "archiv": die Fotos liegen im Schnappschuss. "live": noch kein Schnappschuss, die Fotos entstehen gerade aus dem Spielstand. */
  quelle: "archiv" | "live";
  fotos: ErinnerungsFoto[];
  zeilen: RueckblickZeile[];
  aufsteiger: string[];
  absteiger: string[];
  /** Die Playoff-Duelle der Saison; `null` ohne Playoff-Regel. */
  playoff: LeagueMovementPlayoffRecord[] | null;
  auszeichnungen: SpielerAuszeichnung[];
  /** Medaillenspiegel je Team, `null` solange die Medaillen dieser Saison nicht gebucht sind (oder die Regel aus war). */
  medaillen: MedaillenSpiegel | null;
  /** Platz fuer den Award-Katalog (PR #1793). Heute immer leer. */
  weitereAuszeichnungen: never[];
};

const AUSZEICHNUNGEN: ReadonlyArray<{ id: SpielerAuszeichnung["id"]; titel: string; kriterium: string }> = [
  { id: "mvp", titel: "MVP der Saison", kriterium: "Meiste Player Points, beide Ligen" },
  { id: "pow", titel: "Bester Power-Spieler", kriterium: "PP in den Power-Disziplinen" },
  { id: "spe", titel: "Bester Speed-Spieler", kriterium: "PP in den Speed-Disziplinen" },
  { id: "men", titel: "Bester Mental-Spieler", kriterium: "PP in den Mental-Disziplinen" },
  { id: "soc", titel: "Bester Social-Spieler", kriterium: "PP in den Social-Disziplinen" },
];

const BEREICH: Record<"pow" | "spe" | "men" | "soc", DisciplineCategory> = { pow: "power", spe: "speed", men: "mental", soc: "social" };

/** `isSeasonComplete` liest den Spielplan; fehlt er in einem schlanken Browser-Stand, gilt die Saison als NICHT durch (nie ein Absturz). */
function saisonDurch(gameState: GameState): boolean {
  try {
    return isSeasonComplete(gameState);
  } catch {
    return false;
  }
}

function rundung(x: number): number {
  return Math.round(x * 10) / 10;
}

function medaillenSpiegel(gameState: GameState, seasonId: string): MedaillenSpiegel | null {
  const vergabe = gameState.seasonState.medaillenVergabe;
  if (!vergabe || vergabe.seasonId !== seasonId || vergabe.medaillen.length === 0) return null;
  const spiegel: MedaillenSpiegel = {};
  for (const m of vergabe.medaillen) {
    const zeile = (spiegel[m.teamId] ??= [0, 0, 0]);
    zeile[m.platz - 1] += 1;
  }
  return spiegel;
}

function aus(historie: HistorieSaison): { zeilen: RueckblickZeile[]; aufsteiger: string[]; absteiger: string[] } {
  const zeilen = historie.ligen.flatMap((l) => l.zeilen).map(
    (z): RueckblickZeile => ({
      teamId: z.teamId,
      teamCode: z.teamCode,
      teamName: z.teamName,
      liga: z.liga ?? 1,
      rank: z.rank,
      points: z.points,
      pow: z.pow,
      spe: z.spe,
      men: z.men,
      soc: z.soc,
      startplatz: z.startplatz,
      startLiga: z.startLiga,
      rankDiff: z.rankDiff,
      kasse: z.cash,
      kaderwert: z.marketValue,
      meister: z.meister || z.meisterLiga2,
      aufstieg: z.aufstieg,
      abstieg: z.abstieg,
    }),
  );
  return { zeilen, aufsteiger: historie.aufsteiger.map((z) => z.teamId), absteiger: historie.absteiger.map((z) => z.teamId) };
}

/** Beste Spieler aus der Spielerliste des Schnappschusses (Kurzfassung). */
function auszeichnungenAusArchiv(eintrag: FoundationSeasonHistoryEntry): SpielerAuszeichnung[] {
  const wertVon = (id: SpielerAuszeichnung["id"], p: FoundationSeasonHistoryEntry["players"][number]): number | null =>
    id === "mvp" ? (p.pps ?? p.totalPoints) : id === "pow" ? p.powPoints : id === "spe" ? p.spePoints : id === "men" ? p.menPoints : p.socPoints;
  return AUSZEICHNUNGEN.map((a) => ({
    ...a,
    platz: eintrag.players
      .map((p) => ({ p, wert: wertVon(a.id, p) }))
      .filter((x): x is { p: typeof x.p; wert: number } => typeof x.wert === "number" && x.wert > 0)
      .sort((x, y) => y.wert - x.wert || (x.p.playerName ?? "").localeCompare(y.p.playerName ?? "", "de"))
      .slice(0, 3)
      .map(({ p, wert }) => ({ playerId: p.playerId, name: p.playerName ?? p.playerId, teamId: p.teamId, teamCode: p.teamCode, wert: rundung(wert) })),
  }));
}

function auszeichnungenLive(gameState: GameState, seasonId: string): SpielerAuszeichnung[] {
  const ledger = buildSeasonPointsLedger(gameState, seasonId);
  const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
  const teamVon = new Map(gameState.rosters.map((r) => [r.playerId, r.teamId] as const));
  const teams = new Map(gameState.teams.map((t) => [t.teamId, t] as const));
  const summen = Array.from(ledger.playerSummariesByPlayerId.values());
  return AUSZEICHNUNGEN.map((a) => {
    const wertVon = (s: (typeof summen)[number]) => (a.id === "mvp" ? s.totalPoints : s.pointsByArea[BEREICH[a.id]]);
    return {
      ...a,
      platz: summen
        .filter((s) => wertVon(s) > 0)
        .sort((x, y) => wertVon(y) - wertVon(x) || x.playerId.localeCompare(y.playerId))
        .slice(0, 3)
        .map((s) => {
          const teamId = teamVon.get(s.playerId) ?? null;
          return {
            playerId: s.playerId,
            name: spieler.get(s.playerId)?.name ?? s.playerId,
            teamId,
            teamCode: teamId ? (teams.get(teamId)?.shortCode ?? null) : null,
            wert: rundung(wertVon(s)),
          };
        }),
    };
  });
}

function zeilenLive(gameState: GameState, seasonId: string): { zeilen: RueckblickZeile[]; aufsteiger: string[]; absteiger: string[] } {
  const ledger = buildSeasonPointsLedger(gameState, seasonId);
  const spielerNachId = new Map(gameState.players.map((p) => [p.id, p] as const));
  const geteilt = isLeagueSplitActive(gameState);
  const vorigeLiga = buildLeagueTierReconstruction(gameState);
  // Playoff-Saison ohne festgeschriebenes Ergebnis: leere Liste, dann zählen nur die festen Plätze.
  const playoff = playoffErgebnisFuer(gameState, seasonId) ?? (aufstiegPlayoffFuer(gameState) === "neu" ? [] : null);
  const zeilen = gameState.teams.map((team): RueckblickZeile => {
    const standing = gameState.seasonState.standings?.[team.teamId] ?? null;
    const liga = getLeagueLevel(ligaDerSaisonVon(gameState, team.teamId)) ?? 1;
    const rank = standing?.rank ?? null;
    // Ohne die Regel `startplatzLiga` stammt der Startplatz aus der Vorsaison, also auch die Liga dazu (Saison 1: dieselbe Liga).
    const startLiga = (startplatzLigaAktivFuer(gameState) ? null : getLeagueLevel(vorigeLiga(vorsaisonId(seasonId), team.teamId))) ?? liga;
    const regel = geteilt ? tabellenRegel(liga, rank, ligaGroesseFuer(gameState), { teamId: team.teamId, duelle: playoff }) : { aufstieg: false, abstieg: false };
    const bereich = ledger.teamSummariesByTeamId.get(team.teamId)?.pointsByArea ?? null;
    const kader = gameState.rosters.filter((r) => r.teamId === team.teamId);
    return {
      teamId: team.teamId,
      teamCode: team.shortCode,
      teamName: team.name,
      liga,
      rank,
      points: standing?.points ?? null,
      pow: bereich ? rundung(bereich.power) : null,
      spe: bereich ? rundung(bereich.speed) : null,
      men: bereich ? rundung(bereich.mental) : null,
      soc: bereich ? rundung(bereich.social) : null,
      startplatz: standing?.startplatz ?? null,
      startLiga,
      rankDiff: platzGewinn({
        startplatz: standing?.startplatz,
        startLiga: leagueTierForLevel(startLiga),
        rank,
        liga: geteilt ? leagueTierForLevel(liga) : null,
        ligaGroesse: ligaGroesseFuer(gameState),
      }),
      kasse: team.cash ?? null,
      kaderwert:
        kader.length > 0
          ? rundung(
              kader.reduce(
                (summe, r) =>
                  summe +
                  // Dieselbe Zahl wie in Kopfzeile und Teamkarten: der gezeigte Marktwert, sonst der Kontraktwert.
                  (spielerNachId.get(r.playerId)?.marktwertAnzeige?.von ??
                    resolvePlayerEconomyContract({ player: spielerNachId.get(r.playerId) ?? null, rosterEntry: r }).marketValue ??
                    0),
                0,
              ),
            )
          : null,
      meister: rank === 1,
      aufstieg: regel.aufstieg,
      abstieg: regel.abstieg,
    };
  });
  const nachRang = (a: RueckblickZeile, b: RueckblickZeile) => (a.rank ?? 99) - (b.rank ?? 99);
  return {
    zeilen,
    aufsteiger: zeilen.filter((z) => z.aufstieg).sort(nachRang).map((z) => z.teamId),
    absteiger: zeilen.filter((z) => z.abstieg).sort(nachRang).map((z) => z.teamId),
  };
}

/** Die Feier, die jetzt gezeigt werden kann, oder `null`. */
export function ermittleFeierAnsicht(gameState: GameState): FeierAnsicht | null {
  gameState = mitEhemaligen(gameState);
  const historie = leseSaisonHistorie(gameState);
  const aktuell = gameState.season.id;

  if (feierAktiv(gameState) && saisonDurch(gameState)) {
    const eintrag = historie.find((e) => e.seasonId === aktuell && (e.erinnerungsfotos?.length ?? 0) > 0) ?? null;
    const label = getCanonicalSeasonLabel({ seasonId: aktuell, seasonName: gameState.season.name });
    if (eintrag) {
      const saison = baueHistorieSaisons(historie, 99, { startplatzInEigenerLiga: startplatzLigaAktivFuer(gameState) }).find((s) => s.seasonId === aktuell);
      if (saison) {
        return {
          seasonId: aktuell, nr: saisonNummer(aktuell), label, quelle: "archiv", fotos: eintrag.erinnerungsfotos ?? [],
          ...aus(saison), playoff: eintrag.playoff ?? null, auszeichnungen: auszeichnungenAusArchiv(eintrag), medaillen: medaillenSpiegel(gameState, aktuell), weitereAuszeichnungen: [],
        };
      }
    }
    const fotos = baueErinnerungsfotosLive(gameState);
    if (fotos.length === 0) return null;
    return {
      seasonId: aktuell, nr: saisonNummer(aktuell), label, quelle: "live", fotos,
      ...zeilenLive(gameState, aktuell), playoff: playoffErgebnisFuer(gameState, aktuell), auszeichnungen: auszeichnungenLive(gameState, aktuell), medaillen: medaillenSpiegel(gameState, aktuell), weitereAuszeichnungen: [],
    };
  }

  const juengste = [...historie].reverse().find((e) => (e.erinnerungsfotos?.length ?? 0) > 0) ?? null;
  if (!juengste) return null;
  const saison = baueHistorieSaisons(historie, 99, { startplatzInEigenerLiga: startplatzLigaAktivFuer(gameState) }).find((s) => s.seasonId === juengste.seasonId);
  if (!saison) return null;
  return {
    seasonId: juengste.seasonId,
    nr: saisonNummer(juengste.seasonId),
    label: getCanonicalSeasonLabel({ seasonId: juengste.seasonId, seasonName: juengste.seasonName }),
    quelle: "archiv",
    fotos: juengste.erinnerungsfotos ?? [],
    ...aus(saison),
    playoff: juengste.playoff ?? null,
    auszeichnungen: auszeichnungenAusArchiv(juengste),
    medaillen: medaillenSpiegel(gameState, juengste.seasonId),
    weitereAuszeichnungen: [],
  };
}

/** Alle Erinnerungsfotos aller Saisons fuer das Album, neueste Saison zuerst. */
export function alleErinnerungsfotos(gameState: GameState): ErinnerungsFoto[] {
  gameState = mitEhemaligen(gameState);
  const historie = leseSaisonHistorie(gameState);
  return [...historie]
    .sort((a, b) => b.seasonId.localeCompare(a.seasonId, "de", { numeric: true }))
    .flatMap((e) => e.erinnerungsfotos ?? []);
}

/** Vorstand eines Teams fuer die Feier: Vertrauen (1 bis 10) und, sobald die neue Saison laeuft, die Freigabe fuer sie in Prozent. */
export function feierVorstand(gameState: GameState, teamId: string, seasonId: string): { vertrauen: number | null; freigabeProzent: number | null; vorlaeufig: boolean } {
  const wert = gameState.seasonState.boardConfidence?.[teamId]?.value;
  const vertrauen = typeof wert === "number" && Number.isFinite(wert) ? Math.round(wert * 10) / 10 : null;
  const neueSaisonLaeuft = gameState.season.id !== seasonId;
  const freigabe = neueSaisonLaeuft ? resolveVorstandFreigabe(gameState, teamId) : null;
  return { vertrauen, freigabeProzent: freigabe ? Math.round(freigabe.anteil * 100) : null, vorlaeufig: !neueSaisonLaeuft };
}

/** Soll sich die Feier fuer diesen Besitzer jetzt von selbst oeffnen? (Regel an, Saison durch, Fotos da, noch nicht gesehen.) */
export function feierOeffnetSichVonSelbst(gameState: GameState, gesehen: boolean): boolean {
  // Mit Saisonkalender ist der große Abend (Postseason Woche 2) die Feier; sie springt nicht mehr von selbst auf.
  return !gesehen && feierAktiv(gameState) && !kalenderFuer(gameState) && saisonDurch(gameState);
}
