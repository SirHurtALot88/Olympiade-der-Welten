// =====================================================================================
// Spieltagswertung (neu, 18.11.) — Zeilen, Filter, Sortierung. Reine Funktionen, kein React.
// =====================================================================================
//
// GEZEIGT = GEBUCHT: nichts wird hier neu gerechnet. Jede Zahl stammt aus den Props (`teamResults`,
// `standings`, `mutatorByTeam`, `modifiersByTeam`, `playersByTeam`); verdeckte Seite = kein Wert, nie eine 0.
//
// MUTATOR NUR EINMAL (18.11., nachgemessen): die Saisontabelle bucht je Spieltag
// `pointsDelta = d1Points + d2Points (Platzierung) + Team-Mutator` (`standings-preview-engine.ts`), und die
// Arena reicht `d1Points`/`d2Points` bereits MIT Mutator durch (`mitMutator` in `DisciplineStageArena.tsx`) —
// die Summe ist also schon der gebuchte Wert. Daher hier:
//   Gesamt  = d1Points + d2Points der aufgedeckten Seiten   (= gebuchtes `pointsDelta` der Tabelle)
//   Mutator = Σ Mutator-PP der aufgedeckten Seiten           (steckt in Gesamt, wird nur ausgewiesen)
//   Punkte  = Gesamt − Mutator                               (Platzierungs-Punkte; je Seite dasselbe)
//   Form / Captain = Σ `formModifier` / `captainBonus` (Score, KEINE Punkte, nicht in Gesamt)
// Die alte Tabelle rechnete `sum + mutPp` und zählte den Mutator damit doppelt.
// Tagesrang und Saison-Rang-Spalte laufen über dieselben, bereits getesteten Helfer des alten Panels.

import {
  applySeasonRankColumn,
  type MatchdayPanelDiscipline,
  type MatchdayPanelMutatorEntry,
  type MatchdayPanelPlayerRow,
  type MatchdayPanelSideResult,
  type MatchdayPanelStandingRow,
  type MatchdayPanelTeamMeta,
  type MatchdayPanelTeamResult,
} from "@/app/foundation/discipline-stage/DisciplineStageMatchdayPanel";
import {
  BESIEGT_DISZIPLINEN,
  duellErgebnisAnzeige,
  duellErgebnisText,
  gruppenWertText,
  type DuellErgebnisAnzeige,
} from "@/lib/foundation/ergebnis-anzeige";
import type { MatchdayTeamModifiers } from "@/lib/foundation/matchday-team-modifiers";
import { teileNachLiga } from "@/lib/season/liga-raenge";
import { vergebeTabellenraenge, vergleicheTabellenKennzahlen, type TabellenKennzahlen } from "@/lib/standings/standings-tiebreaker-policy";

export type WertungsSeite = "d1" | "d2";
export type WertungsLiga = "liga1" | "liga2";
export type WertungsFilter = "beide" | "liga2" | "liga1" | "alle" | "gruppe" | "mensch";
export type WertungsSortierung = "ges" | "pkt" | "form" | "cap" | "mut" | "sai" | "d1" | "d2" | "name";

/** Eine Disziplin-Seite eines Teams, so wie Tabelle und Blatt sie brauchen. */
export type WertungsSeitenWerte = {
  /** Seite aufgedeckt? Sonst sind alle Werte `null` (kein Spoiler, keine erfundene 0). */
  aufgedeckt: boolean;
  /** Punkte dieser Seite (`d1Points`/`d2Points`), `null` = unbekannt oder verdeckt. */
  punkte: number | null;
  ergebnis: MatchdayPanelSideResult | null;
  /** Duell-Ergebnis fuer die Anzeige (Punkte, Zeitsumme, besiegte Gegner, Differenz, E1-Skala); `null` bei Gruppen/ohne. */
  anzeige: DuellErgebnisAnzeige | null;
  /** Gebuchtes Verhaeltnis (±D) dieses Teams in dieser Begegnung, `null` ohne. */
  verhaeltnis: number | null;
  /** Gruppe (Vierer-Pod): Gruppenwert als Text (Zielzeit/Punkte) und E1-Wert; `null` bei Duellen. */
  gruppe: { platz: number; wertText: string | null; skala: number | null; teamIds: string[] } | null;
  formLabel: string | null;
  form: number | null;
  captain: number | null;
  captainName: string | null;
  mutator: number | null;
  mutatorSpieler: Array<{ name: string; pp: number }>;
  spieler: MatchdayPanelPlayerRow[];
  ausfallGrund: string | null;
};

export type WertungsZeile = {
  teamId: string;
  name: string;
  code: string;
  logoUrl: string | null;
  istEigen: boolean;
  /** Name des Menschen, der das Team steuert, sonst `null` (KI). */
  mensch: string | null;
  liga: WertungsLiga | null;
  /** Rang nur dieses Spieltags nach Gesamt, über alle Teams (nur noch Grundlage, angezeigt wird `ligaRang`). */
  tagesRang: number | null;
  /** Rang dieses Spieltags nach Gesamt INNERHALB der eigenen Liga (1..16). Ohne Ligatrennung = `tagesRang`. */
  ligaRang: number | null;
  d1: WertungsSeitenWerte;
  d2: WertungsSeitenWerte;
  punkte: number;
  mutator: number;
  gesamt: number;
  /** Diff dieses Spieltags: Summe der gebuchten ±D beider aufgedeckten Seiten, `null` ohne Duell-Verhaeltnis. */
  diff: number | null;
  /** Erzielte Punkte dieses Spieltags: Summe der eigenen E1-Seitenstaende (Duell) bzw. Gruppenwerte, `null` ohne. */
  erzielt: number | null;
  form: number;
  captain: number;
  hatForm: boolean;
  hatCaptain: boolean;
  vorRang: number | null;
  nachRang: number | null;
  /** Saison-Punkte vor / nach dem Spieltag (Standings-Preview), `null` wenn die Preview sie nicht trägt. */
  vorPunkte: number | null;
  nachPunkte: number | null;
  /** vorRang − nachRang: positiv = aufgestiegen. `null`, solange einer der beiden Ränge fehlt. */
  bewegung: number | null;
  missingLineup: boolean;
};

export type WertungsEingabe = {
  teamResults: MatchdayPanelTeamResult[];
  standings: MatchdayPanelStandingRow[];
  d1: MatchdayPanelDiscipline | null;
  d2: MatchdayPanelDiscipline | null;
  d1Revealed: boolean;
  d2Revealed: boolean;
  teamMetaById: Map<string, MatchdayPanelTeamMeta>;
  ownTeamId: string | null;
  mutatorByTeam?: Map<string, MatchdayPanelMutatorEntry> | null;
  playersByTeam?: Map<string, { d1: MatchdayPanelPlayerRow[]; d2: MatchdayPanelPlayerRow[] }> | null;
  modifiersByTeam?: Map<string, MatchdayTeamModifiers> | null;
  leagueByTeam?: Map<string, WertungsLiga> | null;
  humanLabelByTeam?: Map<string, string> | null;
  /** Saison-Rang nach dem Spieltag noch nicht gueltig (`saisonRangOffen`): dann stehen Nachher-Rang, -Punkte und Bewegung leer. */
  rangOffen?: SaisonRangOffen;
};

export type SaisonRangOffen = "rechnet" | "offen" | null;

/**
 * DER RANG NACH DEM SPIELTAG GILT ERST, WENN ALLES GEZEIGTE GEBUCHT IST (Chris, 22.12.): waehrend die Buchung von Disziplin 2
 * lief, stand in der Spalte der Saisonstand nach Disziplin 1 allein („14. → 16.“, „5,0 → 5,0 Pkt“) neben 2,0 Punkten von heute,
 * und die Arena zeigte einen anderen Platz. Ist der Spieltag schon teilweise gebucht und fehlt eine aufgedeckte Seite, heisst es
 * „rechnet“ (Buchung laeuft bzw. steht an) oder „offen“ (Buchung abgelehnt oder Antwort verloren). Ohne jede Buchung ist der
 * Rang aus der Vorschau in sich stimmig (Stand + gezeigte Punkte) und bleibt stehen.
 */
export function saisonRangOffen(eingabe: {
  teilweiseGebucht: boolean;
  seiten: Array<{ aufgedeckt: boolean; gewertet: boolean; buchung?: "pending" | "booked" | "failed" | "unknown" | null }>;
}): SaisonRangOffen {
  if (!eingabe.teilweiseGebucht) return null;
  const fehlend = eingabe.seiten.filter((s) => s.aufgedeckt && !s.gewertet);
  if (fehlend.length === 0) return null;
  return fehlend.some((s) => s.buchung === "failed" || s.buchung === "unknown") ? "offen" : "rechnet";
}

function seitenWerte(
  seite: WertungsSeite,
  aufgedeckt: boolean,
  punkte: number | null,
  eingabe: WertungsEingabe,
  teamId: string,
  res: MatchdayPanelTeamResult | undefined,
): WertungsSeitenWerte {
  if (!aufgedeckt) {
    return {
      aufgedeckt: false,
      punkte: null,
      ergebnis: null,
      anzeige: null,
      verhaeltnis: null,
      gruppe: null,
      formLabel: null,
      form: null,
      captain: null,
      captainName: null,
      mutator: null,
      mutatorSpieler: [],
      spieler: [],
      ausfallGrund: null,
    };
  }
  const mods = eingabe.modifiersByTeam?.get(teamId)?.[seite] ?? null;
  const mut = eingabe.mutatorByTeam?.get(teamId);
  // Das Ergebnis in Worten hängt an der Disziplin-Zuordnung des Teams (wie die Punkte): liegt die gesuchte
  // Disziplin auf der anderen Seite des Team-Ergebnisses, kommt es von dort.
  const disziplin = seite === "d1" ? eingabe.d1 : eingabe.d2;
  const ergebnis =
    res == null
      ? null
      : res.d1DisciplineId === disziplin?.disciplineId
        ? res.d1Ergebnis ?? null
        : res.d2DisciplineId === disziplin?.disciplineId
          ? res.d2Ergebnis ?? null
          : null;
  const duell = ergebnis?.art === "duell" ? ergebnis : null;
  const gruppe = ergebnis?.art === "gruppe" ? ergebnis : null;
  // BREAKING AELTERER SPIELTAGE: gebucht ist nur die Zahl der Ueberlebenden. Besiegte Gegner = Spielerzahl des
  // Gegners minus dessen Ueberlebende; die Spielerzahlen kommen aus den gebuchten Einsatzlisten. Fehlen sie, bleibt es
  // beim ehrlichen Hinweis statt einer erfundenen Zahl.
  let zahl = duell?.zahl ?? null;
  if (duell && !zahl && disziplin && BESIEGT_DISZIPLINEN.has(disziplin.disciplineId) && duell.gegnerTeamId) {
    const nEigen = eingabe.playersByTeam?.get(teamId)?.[seite]?.length ?? 0;
    const nGegner = eingabe.playersByTeam?.get(duell.gegnerTeamId)?.[seite]?.length ?? 0;
    if (nEigen > 0 && nGegner > 0 && duell.eigen <= nEigen && duell.gegner <= nGegner) {
      zahl = { art: "besiegt", werte: [nGegner - duell.gegner, nEigen - duell.eigen] };
    }
  }
  return {
    aufgedeckt: true,
    punkte,
    ergebnis,
    anzeige: duell
      ? duellErgebnisAnzeige({
          disciplineId: disziplin?.disciplineId ?? null,
          seiten: [duell.eigen, duell.gegner],
          anzeige: zahl,
          skala: duell.skala ?? null,
          wertungsModus: duell.wertungsModus ?? null,
          gewichthebenFormat: duell.gewichthebenFormat ?? null,
        })
      : null,
    verhaeltnis: duell?.verhaeltnis ?? null,
    gruppe: gruppe
      ? {
          platz: gruppe.platz,
          wertText: gruppenWertText(disziplin?.disciplineId ?? null, gruppe.wert),
          skala: gruppe.skala ?? null,
          teamIds: gruppe.teamIds,
        }
      : null,
    formLabel: mods?.formCardLabel ?? null,
    form: mods?.formModifier ?? 0,
    captain: mods?.captainUsed ? mods.captainBonus ?? 0 : mods?.captainBonus ?? null,
    captainName: mods?.captainName ?? null,
    mutator: (seite === "d1" ? mut?.d1Pp : mut?.d2Pp) ?? 0,
    mutatorSpieler: (seite === "d1" ? mut?.d1Players : mut?.d2Players) ?? [],
    spieler: eingabe.playersByTeam?.get(teamId)?.[seite] ?? [],
    ausfallGrund: (seite === "d1" ? res?.d1ArenaAusfallGrund : res?.d2ArenaAusfallGrund) ?? null,
  };
}

function summeOderNull(werte: Array<number | null>): number | null {
  const da = werte.filter((w): w is number => typeof w === "number" && Number.isFinite(w));
  return da.length > 0 ? da.reduce((a, b) => a + b, 0) : null;
}

/** Eigener Seitenstand einer Seite auf der gezeigten E1-Skala (Duell) bzw. der E1-Wert in der Gruppe; `null`, wenn nicht gebucht. */
function erzieltVon(seite: WertungsSeitenWerte): number | null {
  if (!seite.aufgedeckt) return null;
  if (seite.ergebnis?.art === "duell") return seite.ergebnis.skala?.[0] ?? null;
  if (seite.ergebnis?.art === "gruppe") return seite.ergebnis.skala ?? null;
  return null;
}

/** Die Kennzahlen eines Tages fuer die eine Tabellen-Kette: Gesamt (Punkte), Diff, erzielte Punkte. */
export function tagesKennzahlen(z: Pick<WertungsZeile, "gesamt" | "diff" | "erzielt">): TabellenKennzahlen {
  return { punkte: z.gesamt, diff: z.diff, erzielt: z.erzielt };
}

/**
 * Tagesraenge mit der einen Kette (Punkte, dann Diff, dann mehr erzielte Punkte; erst danach geteilter Platz,
 * PM-Beschluss 19.12.). Ersetzt `resolveMatchdayRanks` (nur Gesamt) fuer die Spieltagswertung.
 */
export function resolveTagesraenge(zeilen: Array<Pick<WertungsZeile, "teamId" | "gesamt" | "diff" | "erzielt">>): Map<string, number> {
  const sortiert = [...zeilen].sort((a, b) => vergleicheTabellenKennzahlen(tagesKennzahlen(a), tagesKennzahlen(b)));
  const raenge = vergebeTabellenraenge(sortiert, tagesKennzahlen);
  return new Map(sortiert.map((z, i) => [z.teamId, raenge[i]!] as const));
}

export function baueWertungsZeilen(eingabe: WertungsEingabe): WertungsZeile[] {
  const resultByTeam = new Map(eingabe.teamResults.map((r) => [r.teamId, r]));
  const zeilen = eingabe.standings.map((s): WertungsZeile => {
    const res = resultByTeam.get(s.teamId);
    const d1Id = eingabe.d1?.disciplineId;
    const d2Id = eingabe.d2?.disciplineId;
    const d1Pts = res ? (res.d1DisciplineId === d1Id ? res.d1Points : res.d2DisciplineId === d1Id ? res.d2Points : null) : null;
    const d2Pts = res ? (res.d1DisciplineId === d2Id ? res.d1Points : res.d2DisciplineId === d2Id ? res.d2Points : null) : null;
    const mut = eingabe.mutatorByTeam?.get(s.teamId);
    const runde = (x: number) => Math.round(x * 10) / 10;
    // Seitenpunkte kommen MIT Mutator; für die Anzeige je Seite die Platzierungs-Punkte daraus.
    const d1Platz = d1Pts == null ? null : runde(d1Pts - (mut?.d1Pp ?? 0));
    const d2Platz = d2Pts == null ? null : runde(d2Pts - (mut?.d2Pp ?? 0));
    const d1 = seitenWerte("d1", eingabe.d1Revealed, d1Platz, eingabe, s.teamId, res);
    const d2 = seitenWerte("d2", eingabe.d2Revealed, d2Platz, eingabe, s.teamId, res);
    const gebucht = runde((d1.aufgedeckt ? d1Pts ?? 0 : 0) + (d2.aufgedeckt ? d2Pts ?? 0 : 0));
    const mutator = runde((d1.mutator ?? 0) + (d2.mutator ?? 0));
    const punkte = runde(gebucht - mutator);
    const form = (d1.form ?? 0) + (d2.form ?? 0);
    const captain = (d1.captain ?? 0) + (d2.captain ?? 0);
    const meta = eingabe.teamMetaById.get(s.teamId);
    return {
      teamId: s.teamId,
      name: meta?.name ?? meta?.code ?? s.teamId,
      code: meta?.code ?? s.teamId,
      logoUrl: meta?.logoUrl ?? null,
      istEigen: s.teamId === eingabe.ownTeamId,
      mensch: eingabe.humanLabelByTeam?.get(s.teamId) ?? null,
      liga: eingabe.leagueByTeam?.get(s.teamId) ?? null,
      tagesRang: null,
      ligaRang: null,
      d1,
      d2,
      punkte,
      mutator,
      gesamt: gebucht,
      diff: summeOderNull([d1.verhaeltnis, d2.verhaeltnis]),
      erzielt: summeOderNull([erzieltVon(d1), erzieltVon(d2)]),
      form,
      captain,
      hatForm: (d1.formLabel ?? d2.formLabel) != null,
      hatCaptain: d1.captain != null || d2.captain != null,
      vorRang: s.currentRank,
      nachRang: s.projectedRank,
      bewegung: null,
      vorPunkte: s.currentPoints,
      nachPunkte: s.projectedPoints,
      missingLineup: res?.missingLineup ?? false,
    };
  });

  // Tagesrang: dieselbe Funktion wie die alte Tabelle (`total` = Gesamt). Saison-Rang nach dem Spieltag:
  // aus der Engine, sonst aus Stand + Punkten abgeleitet (`applySeasonRankColumn`, braucht currentPoints).
  const ranks = resolveTagesraenge(zeilen);
  const standingById = new Map(eingabe.standings.map((s) => [s.teamId, s]));
  const rankInput = zeilen.map((z) => ({
    teamId: z.teamId,
    currentPoints: standingById.get(z.teamId)?.currentPoints ?? null,
    sum: z.gesamt,
    projectedRank: z.nachRang,
  }));
  // Saison-Rang je Liga (21.11.): der abgeleitete Nachher-Rang (`applySeasonRankColumn`) zählt mit
  // Ligatrennung nur innerhalb der eigenen Liga — wie der Vorher-Rang aus dem Saisonstand. Über alle
  // 32 Teams gerechnet stand sonst „26. → 12." in einer 16er-Liga.
  const mitLigen = hatLigaTrennung(zeilen);
  const ligaById = new Map(zeilen.map((z) => [z.teamId, z.liga] as const));
  for (const gruppe of teileNachLiga(rankInput, mitLigen ? (teamId) => ligaById.get(teamId) ?? null : null)) {
    applySeasonRankColumn(gruppe);
  }
  const nachById = new Map(rankInput.map((r) => [r.teamId, r.projectedRank]));
  const etwasGewertet = eingabe.d1Revealed || eingabe.d2Revealed;
  // Rang je Liga: dieselbe Funktion, nur über die Teams EINER Liga (Teams ohne Zuordnung bilden eine eigene Gruppe).
  const ligaRaenge = new Map<string, number>();
  if (mitLigen) {
    for (const liga of ["liga1", "liga2", null] as const) {
      const r = resolveTagesraenge(zeilen.filter((z) => z.liga === liga));
      r.forEach((rang, id) => ligaRaenge.set(id, rang));
    }
  }
  for (const z of zeilen) {
    z.tagesRang = etwasGewertet ? ranks.get(z.teamId) ?? null : null;
    z.ligaRang = etwasGewertet ? (ligaRaenge.size > 0 ? ligaRaenge.get(z.teamId) : ranks.get(z.teamId)) ?? null : null;
    z.nachRang = eingabe.rangOffen ? null : nachById.get(z.teamId) ?? null;
    if (eingabe.rangOffen) z.nachPunkte = null;
    z.bewegung = z.vorRang != null && z.nachRang != null ? z.vorRang - z.nachRang : null;
  }
  return sortiereWertungsZeilen(zeilen, "ges");
}

const SORT_WERT: Record<WertungsSortierung, (z: WertungsZeile) => number> = {
  // „name“ sortiert alphabetisch (siehe `sortiereWertungsZeilen`); der Wert hier ist nur der Gleichstand-Rückfall.
  name: (z) => z.gesamt,
  ges: (z) => z.gesamt,
  pkt: (z) => z.punkte,
  form: (z) => z.form,
  cap: (z) => z.captain,
  mut: (z) => z.mutator,
  // Saison-Rang nach dem Spieltag: kleiner = besser, deshalb negiert; fehlender Rang ganz unten.
  sai: (z) => (z.nachRang != null ? -z.nachRang : Number.NEGATIVE_INFINITY),
  d1: (z) => z.d1.punkte ?? Number.NEGATIVE_INFINITY,
  d2: (z) => z.d2.punkte ?? Number.NEGATIVE_INFINITY,
};

/** Absteigend nach dem Schlüssel; Gleichstand nach der einen Kette (Gesamt, Diff, erzielt), dann Tagesrang, dann Name (stabil, deterministisch). */
export function sortiereWertungsZeilen(
  zeilen: WertungsZeile[],
  schluessel: WertungsSortierung,
  umgekehrt = false,
): WertungsZeile[] {
  const wert = SORT_WERT[schluessel];
  const sortiert = [...zeilen].sort((a, b) =>
    schluessel === "name"
      ? a.name.localeCompare(b.name, "de")
      : wert(b) - wert(a) ||
        vergleicheTabellenKennzahlen(tagesKennzahlen(a), tagesKennzahlen(b)) ||
        (a.tagesRang ?? 999) - (b.tagesRang ?? 999) ||
        a.name.localeCompare(b.name, "de"),
  );
  return umgekehrt ? sortiert.reverse() : sortiert;
}

/** Die vier Teams der Vierergruppe des eigenen Teams (aus `miniDmPod`), `null` wenn es keine gibt. */
export function findeEigeneGruppe(zeilen: WertungsZeile[], ownTeamId: string | null): string[] | null {
  const eigen = zeilen.find((z) => z.teamId === ownTeamId);
  if (!eigen) return null;
  for (const seite of [eigen.d2, eigen.d1]) {
    if (seite.ergebnis?.art === "gruppe") return seite.ergebnis.teamIds;
  }
  return null;
}

export function hatLigaTrennung(zeilen: WertungsZeile[]): boolean {
  return zeilen.some((z) => z.liga === "liga1") && zeilen.some((z) => z.liga === "liga2");
}

export function filtereWertungsZeilen(
  zeilen: WertungsZeile[],
  filter: WertungsFilter,
  ownTeamId: string | null,
): WertungsZeile[] {
  switch (filter) {
    case "beide":
      return zeilen;
    case "liga1":
      return zeilen.filter((z) => z.liga === "liga1");
    case "liga2":
      return zeilen.filter((z) => z.liga === "liga2");
    case "gruppe": {
      const gruppe = findeEigeneGruppe(zeilen, ownTeamId);
      return gruppe ? zeilen.filter((z) => gruppe.includes(z.teamId)) : [];
    }
    case "mensch":
      return zeilen.filter((z) => z.mensch != null);
    default:
      return zeilen;
  }
}

/**
 * Start-Filter: bei Ligatrennung die Liga des eigenen Teams (Chris, 17.12.: wer mit Formkarten oder Captain
 * geboostet hat, ist in der eigenen Liga am interessantesten), ohne eigenes Team beide Ligen getrennt
 * nebeneinander, ohne Ligatrennung alle.
 */
export function startFilter(zeilen: WertungsZeile[], ownTeamId: string | null = null): WertungsFilter {
  if (!hatLigaTrennung(zeilen)) return "alle";
  const eigene = ownTeamId ? zeilen.find((z) => z.teamId === ownTeamId)?.liga : null;
  return eigene === "liga1" || eigene === "liga2" ? eigene : "beide";
}

export type WertungsLigaBlock = {
  liga: WertungsLiga | null;
  titel: string;
  /** Die Liga des eigenen Teams. */
  istEigene: boolean;
  zeilen: WertungsZeile[];
};

/**
 * Teilt die Zeilen in je einen Block pro Liga (Namen wie im Saisonstand: „Liga 1“, „Liga 2“, „Ohne Liga-Zuordnung“).
 * Die Liga des eigenen Teams steht zuerst, sonst Liga 1 vor Liga 2; ein Block ohne Teams entfällt. Die Zeilen
 * eines Blocks sind nach `schluessel` sortiert, die Ränge (`ligaRang`) zählen je Liga von 1.
 */
export function gruppiereNachLiga(
  zeilen: WertungsZeile[],
  ownTeamId: string | null,
  schluessel: WertungsSortierung = "ges",
  umgekehrt = false,
): WertungsLigaBlock[] {
  const eigene = zeilen.find((z) => z.teamId === ownTeamId)?.liga ?? null;
  const reihenfolge: Array<WertungsLiga | null> = eigene === "liga2" ? ["liga2", "liga1", null] : ["liga1", "liga2", null];
  return reihenfolge
    .map((liga) => ({
      liga,
      titel: liga === "liga1" ? "Liga 1" : liga === "liga2" ? "Liga 2" : "Ohne Liga-Zuordnung",
      istEigene: liga != null && liga === eigene,
      zeilen: sortiereWertungsZeilen(
        zeilen.filter((z) => z.liga === liga),
        schluessel,
        umgekehrt,
      ),
    }))
    .filter((b) => b.zeilen.length > 0);
}

/**
 * Ergebnis einer Seite in einem Satz (Blatt rechts), z. B. „Sieg 78 : 71 (+7) gegen Natures Wrath → 7 : 4“.
 * Zeitfahren und Staffel nennen die Zeiten, Breaking die besiegten Gegner (`duellErgebnisAnzeige`).
 */
export function beschreibeWertungsErgebnis(
  ergebnis: MatchdayPanelSideResult | null,
  teamName: (teamId: string) => string | null,
  disciplineId: string | null = null,
  /** Bereits berechnete Anzeige der Seite (kennt auch die abgeleiteten besiegten Gegner aelterer Breaking-Spieltage). */
  vorgabe: DuellErgebnisAnzeige | null = null,
): string | null {
  if (!ergebnis) return null;
  if (ergebnis.art === "duell") {
    const a =
      vorgabe ??
      duellErgebnisAnzeige({
        disciplineId,
        seiten: [ergebnis.eigen, ergebnis.gegner],
        anzeige: ergebnis.zahl ?? null,
        skala: ergebnis.skala ?? null,
        wertungsModus: ergebnis.wertungsModus ?? null,
        gewichthebenFormat: ergebnis.gewichthebenFormat ?? null,
      });
    const wort = a.ausgang === "sieg" ? "Sieg" : a.ausgang === "niederlage" ? "Niederlage" : "Unentschieden";
    const gegner = ergebnis.gegnerTeamId ? teamName(ergebnis.gegnerTeamId) : null;
    const stand = duellErgebnisText({ ...a, skala: null });
    const diff = a.diff && a.diff !== "±0" ? ` (${a.diff})` : "";
    const skala = a.skala ? ` → ${a.skala}` : "";
    return `${wort}${stand ? ` ${stand}` : ""}${diff}${gegner ? ` gegen ${gegner}` : ""}${skala}`;
  }
  const wert = ergebnis.wert != null ? ` · Gruppenwert ${gruppenWertText(disciplineId, ergebnis.wert)}` : "";
  const skala = ergebnis.skala != null ? ` → ${ergebnis.skala}` : "";
  return `Platz ${ergebnis.platz} von ${ergebnis.teamIds.length}${wert}${skala}`;
}

/**
 * Marke in der Tabellenzelle: S/U/N für Duelle (U = Unentschieden/Remis), „1." bis „4." für Gruppen.
 *
 * GEZEIGT = GEBUCHT (0b, 28.11.): der Ausgang kommt aus dem GEBUCHTEN Verhaeltnis (Vorzeichen von `verhaeltnis`, das aus
 * dem gebuchten 2/1/0 stammt), nicht aus einem erneuten Vergleich des Seitenstands -- sonst stand bei einem alten
 * Gewichtheben-3:3, das der kg-Tiebreak als Sieg gebucht hatte, ein „U" neben 2,0 Punkten. Ohne Verhaeltnis (aeltere
 * Zeilen) wie bisher der Seitenstand.
 */
export function wertungsMarke(ergebnis: MatchdayPanelSideResult | null): { text: string; ton: "s" | "z" | "n" | "u" } | null {
  if (!ergebnis) return null;
  if (ergebnis.art === "duell") {
    const d =
      typeof ergebnis.verhaeltnis === "number" && Number.isFinite(ergebnis.verhaeltnis)
        ? ergebnis.verhaeltnis
        : ergebnis.eigen - ergebnis.gegner;
    return d > 0 ? { text: "S", ton: "s" } : d < 0 ? { text: "N", ton: "n" } : { text: "U", ton: "u" };
  }
  return { text: `${ergebnis.platz}.`, ton: ergebnis.platz === 1 ? "s" : ergebnis.platz === 2 ? "z" : "n" };
}

function formatZahl(wert: number): string {
  return (Math.round(wert * 10) / 10).toString().replace(".", ",");
}
