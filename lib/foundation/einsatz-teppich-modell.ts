/**
 * EINSATZ-TEPPICH (Chris 20.12., Mockup `grafiken-20-12.html`, Bild 4): Spieler × Disziplin-Termine der Saison in einem Bild.
 * Wer wann gespielt hat und wie gut. REINE ANZEIGE, keine Wertung: alles kommt aus dem Punkte-Ledger (`buildSeasonPointsLedger`),
 * derselben Quelle wie Depth Chart und Spielerprofil (gezeigt = gebucht); der Spielplan liefert nur die Spalten (`disciplineSchedule`).
 *
 * SPALTEN: je Spieltag zwei Disziplinen (Seite d1/d2), also bis zu 40 Spalten. Eine Spalte ist `gespielt`, sobald der Ledger
 * zu dieser Gruppe (Spieltag + Seite) irgendeinen Eintrag der Liga hat.
 * ZELLEN je Spieler und Spalte:
 *   - `pp`    = eingesetzt, mit PP, Stufenfarbe (7 Stufen, Farbkonzept) und Platz in der Disziplin an diesem Tag;
 *   - `bank`  = die Spalte ist gespielt, das Team hat in der Disziplin gespielt, der Spieler stand nicht auf dem Platz;
 *   - `noch`  = Spalte liegt in der Zukunft oder laeuft gerade (die Liga hat gewertet, das eigene Team noch nicht).
 * STUFE: `stufeFuer` mit dem Vergleichsfeld „alle PP dieser Disziplin an diesem Tag in der eigenen Liga“ (Skala Liga). Ohne
 * Vergleichsfeld (zu klein, keine Spreizung) bleibt das Kästchen ohne Farbe, nichts erfinden.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { buildSeasonPointsLedger, type SeasonPlayerPointLedgerEntry } from "@/lib/foundation/season-points-ledger";
import { stufeFuer, type StufenErgebnis } from "@/lib/foundation/stufen-farbe";
import { achseDerDisziplin, type TeamAchse } from "@/lib/foundation/team-seite-modell";
import { getLeagueOf, getLeagueTeamIds, isLeagueSplitActive } from "@/lib/season/league-split";

export type TeppichSpalte = {
  /** Eindeutiger Schluessel: Spieltag-Id + Seite. */
  key: string;
  matchdayId: string;
  /** Nummer des Spieltags der Saison (1-basiert, wie im Spielplan). */
  tag: number;
  seite: "d1" | "d2";
  disziplinId: string;
  name: string;
  achse: TeamAchse;
  /** Spielerzahl der Disziplin in dieser Saison (5 oder 6 = Drei-Punkte-Disziplin, gruen markiert). */
  plaetze: number | null;
  gespielt: boolean;
  /** Der zuletzt gewertete Spieltag (Markierung „zuletzt“). */
  zuletzt: boolean;
};

export type TeppichZelle =
  | { art: "pp"; pp: number; stufe: StufenErgebnis | null; rang: number | null; von: number | null }
  | { art: "bank" }
  | { art: "noch" };

export type TeppichZeile = {
  playerId: string;
  zellen: TeppichZelle[];
  einsaetze: number;
  pp: number;
};

export type EinsatzTeppich = {
  spalten: TeppichSpalte[];
  zeilen: TeppichZeile[];
  /** Zahl der gewerteten Spieltage und der gewerteten Spalten (Disziplin-Termine). */
  gespielteTage: number;
  gespielteSpalten: number;
  tageGesamt: number;
};

const runde1 = (x: number) => Math.round(x * 10) / 10;

export function baueEinsatzTeppich(gameState: GameState, teamId: string, spielerIds: readonly string[]): EinsatzTeppich {
  const ledger = buildSeasonPointsLedger(gameState);
  const disziplinVon = new Map(gameState.disciplines.map((d) => [d.id, d] as const));
  const plan = [...(gameState.seasonState?.disciplineSchedule ?? [])]
    .filter((e) => !e.seasonId || e.seasonId === gameState.season.id)
    .sort((a, b) => a.matchdayIndex - b.matchdayIndex);

  const tier = isLeagueSplitActive(gameState) ? getLeagueOf(gameState, teamId) : null;
  const erlaubt = tier ? new Set(getLeagueTeamIds(gameState, tier)) : null;

  // Eintraege der Liga je Gruppe (Spieltag + Seite).
  const jeGruppe = new Map<string, SeasonPlayerPointLedgerEntry[]>();
  for (const e of ledger.pointEntries) {
    if (!e.matchdayId) continue;
    if (erlaubt && !erlaubt.has(e.teamId)) continue;
    const key = `${e.matchdayId}|${e.disciplineSide}`;
    const liste = jeGruppe.get(key);
    if (liste) liste.push(e);
    else jeGruppe.set(key, [e]);
  }

  const spalten: TeppichSpalte[] = [];
  const tage: Array<{ matchdayId: string; tag: number }> = [];
  for (const eintrag of plan) {
    tage.push({ matchdayId: eintrag.matchdayId, tag: eintrag.matchdayIndex });
    for (const seite of ["d1", "d2"] as const) {
      const slot = seite === "d1" ? eintrag.discipline1 : eintrag.discipline2;
      if (!slot) continue;
      const d = disziplinVon.get(slot.disciplineId);
      spalten.push({
        key: `${eintrag.matchdayId}|${seite}`,
        matchdayId: eintrag.matchdayId,
        tag: eintrag.matchdayIndex,
        seite,
        disziplinId: slot.disciplineId,
        name: d?.name ?? slot.displayName,
        achse: d ? achseDerDisziplin(d) : "pow",
        plaetze: slot.playerCount ?? null,
        gespielt: (jeGruppe.get(`${eintrag.matchdayId}|${seite}`)?.length ?? 0) > 0,
        zuletzt: false,
      });
    }
  }
  const letzter = [...spalten].reverse().find((s) => s.gespielt);
  if (letzter) for (const s of spalten) s.zuletzt = s.matchdayId === letzter.matchdayId;

  const spielerSet = new Set(spielerIds);
  // Eintraege des eigenen Teams je Gruppe und Spieler.
  const meine = new Map<string, Map<string, SeasonPlayerPointLedgerEntry>>();
  for (const [key, liste] of jeGruppe) {
    for (const e of liste) {
      if (e.teamId !== teamId || !spielerSet.has(e.playerId)) continue;
      const m = meine.get(key) ?? new Map<string, SeasonPlayerPointLedgerEntry>();
      meine.set(key, m);
      m.set(e.playerId, e);
    }
  }
  // Hat das Team in dieser Gruppe ueberhaupt gespielt (auch mit Spielern, die inzwischen nicht mehr im Kader sind)?
  const teamSpielte = new Set<string>();
  for (const [key, liste] of jeGruppe) if (liste.some((e) => e.teamId === teamId)) teamSpielte.add(key);

  const zeilen: TeppichZeile[] = spielerIds.map((playerId) => {
    let einsaetze = 0;
    let pp = 0;
    const zellen = spalten.map<TeppichZelle>((s) => {
      if (!s.gespielt) return { art: "noch" };
      const e = meine.get(s.key)?.get(playerId);
      if (e) {
        einsaetze += 1;
        pp += e.points;
        const feld = (jeGruppe.get(s.key) ?? []).filter((x) => x.disciplineId === s.disziplinId).map((x) => x.points);
        const stufe = stufeFuer({ wert: e.points, skala: "liga", feld });
        return { art: "pp", pp: runde1(e.points), stufe, rang: stufe?.rang ?? null, von: stufe?.n ?? null };
      }
      return teamSpielte.has(s.key) ? { art: "bank" } : { art: "noch" };
    });
    return { playerId, zellen, einsaetze, pp: runde1(pp) };
  });

  // Standardreihenfolge: wer traegt, steht oben (PP, dann Einsaetze).
  zeilen.sort((a, b) => b.pp - a.pp || b.einsaetze - a.einsaetze);
  const gespielteSpalten = spalten.filter((s) => s.gespielt).length;
  return {
    spalten,
    zeilen,
    gespielteTage: new Set(spalten.filter((s) => s.gespielt).map((s) => s.matchdayId)).size,
    gespielteSpalten,
    tageGesamt: tage.length,
  };
}
