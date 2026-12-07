/**
 * LIGA-VERGLEICH DER KADERSTÄRKE (Chris 07.12.: „diese Diszi-Matrix im Vergleich mit den anderen Teams sehen“).
 *
 * KEINE NEUE RECHNUNG: Stärke und Rang kommen aus `transfermarkt-kaderstaerke.ts` (`baueLigaStaerken`, `rangGegenLiga`), derselben
 * Quelle wie die Kaderstärke-Kachel, der Verhandlungstisch und die Draft-Liga-Sicht (gezeigt = gebucht). Rang 1 ist immer das
 * stärkste Team. Fremde Teams erscheinen nur mit ihrer Teamstärke je Disziplin (Ø der besten sechs, ganzzahlig gerundet), nie mit
 * Einzelwerten ihrer Spieler: das legt der Transfermarkt für alle Teams ohnehin offen und verrät nichts Verdecktes.
 */
import { rangGegenLiga, type LigaStaerken } from "./transfermarkt-kaderstaerke";

export type LigaVergleichTeam = { teamId: string; staerke: number; ich: boolean };

export type LigaVergleichZeile = {
  disziplinId: string;
  meine: number;
  rang: number;
  ligaGroesse: number;
  schnitt: number;
  beste: number;
  besteTeamId: string | null;
  /** Abstand zur Spitze (≥ 0): `beste − meine`. */
  abstand: number;
  /** Alle Teams der Liga, stärkstes zuerst (Gleichstand: Team-ID, damit die Reihenfolge stabil bleibt). */
  teams: LigaVergleichTeam[];
};

export type LigaVergleichSortierung = "matrix" | "rang" | "abstand" | "meine" | "name";

export function baueLigaVergleich(input: {
  staerken: LigaStaerken;
  teamId: string;
  disziplinIds: readonly string[];
}): LigaVergleichZeile[] {
  const teamIds = Object.keys(input.staerken);
  return input.disziplinIds.map((disziplinId) => {
    const teams = teamIds
      .map((id) => ({ teamId: id, staerke: input.staerken[id]?.[disziplinId] ?? 20, ich: id === input.teamId }))
      .sort((a, b) => b.staerke - a.staerke || a.teamId.localeCompare(b.teamId));
    const meine = input.staerken[input.teamId]?.[disziplinId] ?? 20;
    const summe = teams.reduce((s, t) => s + t.staerke, 0);
    const [spitze] = teams;
    const beste = spitze?.staerke ?? meine;
    return {
      disziplinId,
      meine,
      rang: rangGegenLiga(input.staerken, input.teamId, disziplinId, meine),
      ligaGroesse: teams.length,
      schnitt: teams.length ? summe / teams.length : meine,
      beste,
      besteTeamId: spitze?.teamId ?? null,
      abstand: Math.max(0, beste - meine),
      teams,
    };
  });
}

/** Sortiert die Zeilen; `matrix` behält die übergebene Reihenfolge, `richtung` -1 dreht um. Rang 1 steht bei „rang“ oben. */
export function sortiereLigaVergleich(
  zeilen: readonly LigaVergleichZeile[],
  nach: LigaVergleichSortierung,
  namen: Record<string, string>,
  umgekehrt = false,
): LigaVergleichZeile[] {
  const kopie = [...zeilen];
  const vergleich = (a: LigaVergleichZeile, b: LigaVergleichZeile): number => {
    switch (nach) {
      case "rang": return a.rang - b.rang || b.meine - a.meine;
      case "abstand": return a.abstand - b.abstand || a.rang - b.rang;
      case "meine": return b.meine - a.meine || a.rang - b.rang;
      case "name": return (namen[a.disziplinId] ?? a.disziplinId).localeCompare(namen[b.disziplinId] ?? b.disziplinId, "de");
      default: return 0;
    }
  };
  if (nach !== "matrix") kopie.sort(vergleich);
  return umgekehrt ? kopie.reverse() : kopie;
}
