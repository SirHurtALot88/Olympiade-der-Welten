/**
 * DIE BESTEN (26.12., Gesamtkonzept Etappe 1, Paket P10; Mockup saison-26-12, Ansicht 1): was nach dem Spieltag steht,
 * wenn der Spielstand einen Saisonkalender hat. Reines Lesen gebuchter Zahlen: Platz wie in der Spieltagswertung
 * (`rankInDiscipline`), Rang nach Werten und größte Überraschung aus `lib/season/sensation.ts`, Tabelle aus
 * `tabellen-verlauf.ts`. Nichts wird neu gewertet.
 *
 * NEBEL: der Rang nach Werten fremder Spieler erscheint unter Scouting-Nebel nie als Zahl, nur als Stufe.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { baueSpieltagsDisziplinen } from "@/lib/lineups/nach-dem-spieltag";
import { isScoutingNebelAus } from "@/lib/market/transfermarkt-nebel-einstellung";
import { scoutNurSpannen } from "@/lib/scouting/scout-sicht";
import { kalenderFuer, type KalenderWoche } from "@/lib/season/saison-kalender";
import { ligaVonAusSpielstand } from "@/lib/season/liga-raenge";
import { auftritteAm, papierStufe, SENSATION_GRENZEN, sensationenAm, type Auftritt } from "@/lib/season/sensation";
import { formatPunkte } from "@/lib/standings/punkte-format";
import { baueTabellenVerlauf } from "@/lib/standings/tabellen-verlauf";

export type BestenLiga = "liga1" | "liga2";

export type BestenPlatz = {
  playerId: string;
  name: string;
  teamId: string;
  teamName: string;
  platz: number;
};

export type BestenDisziplin = { disciplineId: string; name: string; beste: BestenPlatz[] };

/** Rang nach Werten: als Zahl, oder unter Nebel nur als Stufe. */
export type PapierAngabe = { rang: number; stufe: null } | { rang: null; stufe: string };

export type BestenUeberraschung = BestenPlatz & {
  disciplineId: string;
  disziplinName: string;
  papier: PapierAngabe;
  feld: number;
  titel: string;
  eigener: boolean;
};

export type BestenEigener = {
  playerId: string;
  name: string;
  disciplineId: string;
  disziplinName: string;
  rang: number;
  platz: number;
};

export type BestenErgebnisDisziplin = { disciplineId: string; name: string; wort: string; ton: "gut" | "mittel" | "schlecht"; punkte: number | null };

export type BestenErgebnis = {
  punkte: number;
  gegner: { teamId: string; name: string } | null;
  disziplinen: BestenErgebnisDisziplin[];
  /** „Platz 2, ein Punkt hinter The Giants"; `null` ohne Tabellenstand. */
  platz: { platz: number; rest: string } | null;
};

export type BestenKalender = { woche: KalenderWoche; wochen: KalenderWoche[] };

export type Besten = {
  matchdayId: string;
  spieltag: number | null;
  /** `null` = keine zwei Ligen (kein Umschalter). */
  ligen: BestenLiga[] | null;
  eigeneLiga: BestenLiga | null;
  liga: BestenLiga | null;
  disziplinen: BestenDisziplin[];
  ueberraschung: BestenUeberraschung | null;
  leute: BestenEigener[];
  ergebnis: BestenErgebnis | null;
  kalender: BestenKalender;
};

/** Die Ansicht gibt es nur in Spielen mit Saisonkalender. */
export const zeigtDieBesten = (gameState: GameState | null | undefined): boolean => !!gameState && kalenderFuer(gameState) !== null;

const PAPIER_WORT = { spitze: "Spitze", vorn: "Vorn", mitte: "Mitte", hinten: "Hinten", ende: "Weit hinten", letzte: "Ganz hinten" } as const;

function papierAngabe(gameState: GameState, teamId: string, a: Auftritt): PapierAngabe {
  const verdeckt = !isScoutingNebelAus(gameState) && scoutNurSpannen(gameState, teamId, a.playerId);
  return verdeckt ? { rang: null, stufe: PAPIER_WORT[papierStufe(a.rangNachWert, a.feld)] } : { rang: a.rangNachWert, stufe: null };
}

const punkteWort = (n: number) => (n === 1 ? "ein Punkt" : `${formatPunkte(n)} Punkte`);

function platzZeile(gameState: GameState, teamId: string, matchdayId: string): { platz: number; rest: string; heute: number } | null {
  const verlauf = baueTabellenVerlauf(gameState);
  const i = verlauf.matchdayIds.indexOf(matchdayId);
  const eigen = i < 0 ? null : verlauf.nach[i]!.get(teamId);
  if (!eigen) return null;
  const heute = eigen.punkte - (i === 0 ? 0 : verlauf.nach[i - 1]!.get(teamId)?.punkte ?? 0);
  const ligaVon = ligaVonAusSpielstand(gameState);
  const andere = gameState.teams
    .filter((t) => t.teamId !== teamId && (!ligaVon || ligaVon(t.teamId) === ligaVon(teamId)))
    .flatMap((t) => {
      const stand = verlauf.nach[i]!.get(t.teamId);
      return stand ? [{ name: t.name, ...stand }] : [];
    })
    .sort((a, b) => a.rang - b.rang || a.name.localeCompare(b.name, "de"));
  // Wer vorn liegt, misst sich nach hinten; alle anderen nach dem Nächstbesseren.
  const nachbar = eigen.rang <= 1 ? andere[0] : [...andere].reverse().find((t) => t.rang <= eigen.rang);
  if (!nachbar) return { platz: eigen.rang, rest: "", heute };
  const abstand = Math.round(Math.abs(eigen.punkte - nachbar.punkte) * 10) / 10;
  const rest = abstand === 0 ? `punktgleich mit ${nachbar.name}` : `${punkteWort(abstand)} ${eigen.rang <= 1 ? "vor" : "hinter"} ${nachbar.name}`;
  return { platz: eigen.rang, rest, heute };
}

function baueErgebnis(gameState: GameState, teamId: string, matchdayId: string): BestenErgebnis | null {
  const disziplinen = baueSpieltagsDisziplinen(gameState, teamId, matchdayId);
  if (!disziplinen.length) return null;
  const tabelle = platzZeile(gameState, teamId, matchdayId);
  const namen = [...new Set(disziplinen.map((d) => d.gegnerName).filter((n): n is string => !!n))];
  const gegnerTeam = namen.length === 1 ? gameState.teams.find((t) => t.name === namen[0]) : null;
  return {
    punkte: tabelle?.heute ?? disziplinen.reduce((a, d) => a + (d.teamPunkte ?? 0), 0),
    gegner: gegnerTeam ? { teamId: gegnerTeam.teamId, name: gegnerTeam.name } : null,
    disziplinen: disziplinen.map((d) => ({
      disciplineId: d.disciplineId,
      name: d.name,
      wort: d.wort,
      ton: d.ausgang === "sieg" ? "gut" : d.ausgang === "niederlage" ? "schlecht" : "mittel",
      punkte: d.teamPunkte,
    })),
    platz: tabelle ? { platz: tabelle.platz, rest: tabelle.rest } : null,
  };
}

export function baueBesten(gameState: GameState, teamId: string, matchdayId: string, ligaWahl: BestenLiga | null = null): Besten | null {
  const kalender = kalenderFuer(gameState);
  if (!kalender) return null;
  const auftritte = auftritteAm(gameState, matchdayId);
  if (!auftritte.length) return null;

  const ligaVon = ligaVonAusSpielstand(gameState);
  const eigeneLiga = (ligaVon?.(teamId) ?? null) as BestenLiga | null;
  const ligen: BestenLiga[] | null = eigeneLiga ? (eigeneLiga === "liga1" ? ["liga1", "liga2"] : ["liga2", "liga1"]) : null;
  const liga = ligen ? ligaWahl ?? eigeneLiga : null;

  const spieler = new Map(gameState.players.map((p) => [p.id, p.name] as const));
  const teams = new Map(gameState.teams.map((t) => [t.teamId, t.name] as const));
  const disziplinName = (id: string) => gameState.disciplines.find((d) => d.id === id)?.name ?? id;
  const platz = (a: Auftritt): BestenPlatz => ({
    playerId: a.playerId,
    name: spieler.get(a.playerId) ?? a.playerId,
    teamId: a.teamId,
    teamName: teams.get(a.teamId) ?? a.teamId,
    platz: a.platz,
  });
  const inLiga = liga ? auftritte.filter((a) => ligaVon!(a.teamId) === liga) : auftritte;

  const disziplinen: BestenDisziplin[] = [...new Map(auftritte.map((a) => [a.disciplineId, a.disciplineSide] as const))]
    .sort((a, b) => a[1].localeCompare(b[1]))
    .map(([disciplineId]) => ({
      disciplineId,
      name: disziplinName(disciplineId),
      beste: inLiga
        .filter((a) => a.disciplineId === disciplineId)
        .map(platz)
        .sort((a, b) => a.platz - b.platz || a.name.localeCompare(b.name, "de"))
        .slice(0, 3),
    }));

  // Größte Überraschung: zuerst eine echte Sensation, sonst der weiteste Sprung nach vorn.
  const inDerLiga = (t: string) => !liga || ligaVon!(t) === liga;
  const sensation = sensationenAm(gameState, matchdayId).find((a) => inDerLiga(a.teamId));
  const sprung =
    sensation ??
    inLiga
      .filter((a) => a.feld >= SENSATION_GRENZEN.feldMindestens && a.sprung > 0)
      .sort((a, b) => b.sprung - a.sprung || a.platz - b.platz || a.playerId.localeCompare(b.playerId))[0];
  const auftritt = sprung ? auftritte.find((a) => a.playerId === sprung.playerId && a.disciplineId === sprung.disciplineId) : undefined;
  const ueberraschung: BestenUeberraschung | null = auftritt
    ? {
        ...platz(auftritt),
        disciplineId: auftritt.disciplineId,
        disziplinName: disziplinName(auftritt.disciplineId),
        papier: papierAngabe(gameState, teamId, auftritt),
        feld: auftritt.feld,
        titel: sensation ? `Niemand hatte ${spieler.get(auftritt.playerId) ?? auftritt.playerId} auf dem Zettel` : `${spieler.get(auftritt.playerId) ?? auftritt.playerId} übertrifft sich selbst`,
        eigener: auftritt.teamId === teamId,
      }
    : null;

  const leute: BestenEigener[] = auftritte
    .filter((a) => a.teamId === teamId)
    .sort((a, b) => b.rangNachWert - b.platz - (a.rangNachWert - a.platz) || a.platz - b.platz || a.playerId.localeCompare(b.playerId))
    .map((a) => ({
      playerId: a.playerId,
      name: spieler.get(a.playerId) ?? a.playerId,
      disciplineId: a.disciplineId,
      disziplinName: disziplinName(a.disciplineId),
      rang: a.rangNachWert,
      platz: a.platz,
    }));

  const woche = kalender.wochen.find((w) => w.matchdayId === matchdayId) ?? kalender.aktuell;
  return {
    matchdayId,
    spieltag: woche.spieltag,
    ligen,
    eigeneLiga,
    liga,
    disziplinen,
    ueberraschung,
    leute,
    ergebnis: baueErgebnis(gameState, teamId, matchdayId),
    kalender: { woche, wochen: kalender.wochen },
  };
}
