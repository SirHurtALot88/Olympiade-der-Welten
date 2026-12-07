/**
 * AUSRUESTUNG: RUHM (Phase 1a, 22.11., Bauplan C6, Konzept §11/§52; Ruhm-Regel 2 seit 05.12.).
 *
 * Ruhm ist eine eigene Waehrung. QUELLEN:
 *   alte Regel (Phase 1a):  Duellpunkte (1 je Punkt, `teamPoints`), Holz-Gutschein fuer den Liga-Tagesbesten, Platzierungs-Gold (beide Ligen gemischt).
 *   Regel 2 (`ruhmRegel2Aktiv`, Chris 02./05.12.): dazu Antritt +3 je gewertetem Spieltag (auch bei null Punkten) und +1 fuer einen Sieg gegen einen
 *   Favoriten (Erwartungsrang mindestens 4 Plaetze besser; Duell: Sieg, Pod: bessere Platzierung; hoechstens einmal je Disziplin). Gutscheine je
 *   LIGA zur Halbzeit und zum Saisonende: Platz 1 Gold, Platz 2 und 3 Eisen, dazu drei Ueberflieger (groesstes Plus gegenueber dem Erwartungsrang) mit Eisen.
 *   Award-Truhen: jeder Award bringt dem Team des Gewinners eine Eisentruhe, hoechstens eine je Team und Saison (`bucheAwardTruhen`).
 *   Der Erwartungsrang ist derselbe Anker wie bei Vorstand und Sponsor (`berechneErwartungsraenge`), keine zweite Rechnung.
 *
 * GEZEIGT = GEBUCHT: Buchung und Anzeige lesen dieselbe Zerlegung (`zerlegeRuhmSeite`); die Seite liest die beim Buchen gespeicherte `ruhmTage`
 * (nur Teams von Menschen) und `ruhmHerkunft` (alle Teams), keine zweite Rechnung.
 *
 * Gutschrift je Wertungsseite (`d1`/`d2`) genau einmal (`gebucht["<seasonId>|<matchdayId>:<seite>"]`): Die Buchung eines Spieltags laeuft
 * gestaffelt und kann mit `forceReplace` wiederholt werden; ohne diese Sperre zaehlte derselbe Spieltag doppelt. Der Antritt gehoert der ersten
 * Seite, in der das Team auftaucht (nie doppelt).
 *
 * Ruhm beruehrt die Wertung nicht: nur `gameState.ausruestung`. Alle Teams bekommen Ruhm (KI-Teams nutzen dieselben Regeln); Verlaufszeilen nur fuer Menschen.
 */
import type {
  DisciplineResultRecord,
  GameState,
} from "@/lib/data/olyDataTypes";
import {
  FAVORIT_ABSTAND,
  PLATZIERUNG_GOLD_BIS_PLATZ,
  RUHM_ANTRITT,
  RUHM_FAVORIT,
  RUHM_JE_PUNKT,
  UEBERFLIEGER_ANZAHL,
  VERLAUF_MAX,
} from "@/lib/ausruestung/ausruestung-katalog";
import {
  ruhmVerlaufText,
  ruhmVerlaufTextRegel2,
  spieltagNummerFuerId,
} from "@/lib/ausruestung/ausruestung-verlauf";
import {
  leseTeam,
  mitVerlauf,
  schreibeTeam,
  sichereAusruestung,
} from "@/lib/ausruestung/ausruestung-lager";
import type {
  RuhmHerkunft,
  RuhmTag,
  RuhmTagSeite,
  TeamAusruestung,
  TruhenArt,
} from "@/lib/ausruestung/ausruestung-typen";
import { ruhmRegel2Aktiv } from "@/lib/resolve/ruhm-regel";
import { grundPunkteDerZeile } from "@/lib/standings/punkte-tafel";
import { getLeagueOf } from "@/lib/season/league-split";
import { berechneErwartungsraenge } from "@/lib/sponsors/sponsor-topf-eingaben";

type Env = Record<string, string | undefined>;

/**
 * Ruhm eines Ergebnis-Datensatzes (Duellpunkte, nie negativ, auf ganze Punkte gerundet).
 * PUNKTE NACH GROESSE (07.12., lib/resolve/punkte-regel.ts): Ruhm bleibt bei „1 Ruhm je Duellpunkt, Sieg 2, Remis 1“ (Chris 05.12.);
 * eine nach der grossen Tafel gebuchte Zeile (3 / 1,5 / 0, Vierergruppe 3-2-1-0) zaehlt mit ihren Grundpunkten (2 / 1 / 0, 2-1-0-0).
 * Die Ruhm-Wirtschaft (Truhenpreise) bewegt sich dadurch nicht.
 */
export function ruhmFuerErgebnis(
  r: Pick<DisciplineResultRecord, "teamPoints"> & Partial<Pick<DisciplineResultRecord, "punkteStufe" | "miniDmPod">>,
): number {
  const roh =
    typeof r.teamPoints === "number" && Number.isFinite(r.teamPoints)
      ? r.teamPoints
      : 0;
  const p = grundPunkteDerZeile(roh, { punkteStufe: r.punkteStufe ?? null, podPlatz: r.miniDmPod?.platz ?? null });
  return Math.max(0, Math.round(p * RUHM_JE_PUNKT));
}

function istMensch(gameState: GameState, teamId: string): boolean {
  return (
    gameState.teams.find((t) => t.teamId === teamId)?.humanControlled === true
  );
}

/** Erwartungsrang je Team; ein Fehler (unvollstaendiger Spielstand) heisst: kein Favorit, nie ein Abbruch der Buchung. */
function erwartungsraenge(gameState: GameState): Record<string, number> {
  try {
    return berechneErwartungsraenge(gameState);
  } catch {
    return {};
  }
}

/** Saison-Nummer am Ende der Saison-ID (`season-2` -> 2), `null` ohne Ziffer. */
export function saisonNummerAusId(
  seasonId: string | null | undefined,
): number | null {
  const m = /(\d+)\s*$/.exec(seasonId ?? "");
  return m ? Number(m[1]) : null;
}

/** Eine Seite (d1 oder d2) eines Spieltags, so wie sie ein Team Ruhm bringt. */
export type RuhmSeitenZerlegung = {
  antritt: number;
  punkte: number;
  favorit: number;
  /** Rang 1 in dieser Seite (Liga-Tagesbester einer Disziplin). */
  tagesbester: boolean;
  seiten: RuhmTagSeite[];
};

/**
 * DIE EINE ZERLEGUNG (Buchung und Anzeige): was ein Team an einer Seite eines Spieltags an Ruhm verdient.
 * `zeilen` = alle Ergebniszeilen des Spieltags (beide Seiten); `regel2` = gilt Regel 2 an diesem Spieltag.
 * Rein; ohne Regel 2 sind Antritt und Favorit immer 0.
 */
export function zerlegeRuhmSeite(
  zeilen: readonly DisciplineResultRecord[],
  seite: "d1" | "d2",
  teamId: string,
  regel2: boolean,
  erwartung: Record<string, number>,
): RuhmSeitenZerlegung {
  const dieseSeite = zeilen.filter((z) => z.disciplineSide === seite);
  const meine = dieseSeite.filter((z) => z.teamId === teamId);
  const antritt =
    regel2 &&
    meine.length > 0 &&
    !(
      seite === "d2" &&
      zeilen.some((z) => z.teamId === teamId && z.disciplineSide === "d1")
    )
      ? RUHM_ANTRITT
      : 0;
  const eigenerRang = erwartung[teamId];
  const istFavorit = (anderer: string): boolean => {
    const e = erwartung[anderer];
    return (
      eigenerRang != null && e != null && e <= eigenerRang - FAVORIT_ABSTAND
    );
  };
  const eintraege: RuhmTagSeite[] = [];
  let favorit = 0;
  for (const z of meine) {
    const punkte = ruhmFuerErgebnis(z);
    const eigen = typeof z.teamPoints === "number" ? z.teamPoints : 0;
    let ergebnis: RuhmTagSeite["ergebnis"] = "niederlage";
    let platz: number | undefined;
    let schlug: string[] = [];
    if (z.miniDmPod && typeof z.miniDmPod.platz === "number") {
      ergebnis = "platz";
      platz = z.miniDmPod.platz;
      schlug = dieseSeite
        .filter(
          (a) =>
            a.teamId !== teamId &&
            a.disciplineId === z.disciplineId &&
            a.miniDmPod?.podId === z.miniDmPod?.podId &&
            (a.miniDmPod?.platz ?? 0) > (z.miniDmPod?.platz ?? 0),
        )
        .map((a) => a.teamId);
    } else if (z.opponentTeamId) {
      const gegner = dieseSeite.find(
        (a) =>
          a.teamId === z.opponentTeamId && a.disciplineId === z.disciplineId,
      );
      const fremd =
        typeof gegner?.teamPoints === "number" ? gegner.teamPoints : 0;
      ergebnis =
        eigen > fremd ? "sieg" : eigen === fremd ? "remis" : "niederlage";
      if (ergebnis === "sieg") schlug = [z.opponentTeamId];
    }
    const hatFavoritenGeschlagen = regel2 && schlug.some(istFavorit);
    if (hatFavoritenGeschlagen) favorit += RUHM_FAVORIT;
    eintraege.push({
      disziplin: z.disciplineId,
      seite,
      ergebnis,
      ...(platz != null ? { platz } : {}),
      punkte,
      favorit: hatFavoritenGeschlagen,
    });
  }
  return {
    antritt,
    punkte: meine.reduce((a, z) => a + ruhmFuerErgebnis(z), 0),
    favorit,
    tagesbester: meine.some((z) => z.rank === 1),
    seiten: eintraege,
  };
}

function mitHerkunft(
  team: TeamAusruestung,
  z: { antritt: number; punkte: number; favorit: number },
): TeamAusruestung {
  const h: RuhmHerkunft = team.ruhmHerkunft ?? {
    antritt: 0,
    punkte: 0,
    favorit: 0,
  };
  return {
    ...team,
    ruhmHerkunft: {
      antritt: h.antritt + z.antritt,
      punkte: h.punkte + z.punkte,
      favorit: h.favorit + z.favorit,
    },
  };
}

function mitTag(team: TeamAusruestung, tag: RuhmTag): TeamAusruestung {
  const alle = team.ruhmTage ?? [];
  const i = alle.findIndex(
    (t) => t.seasonId === tag.seasonId && t.matchdayId === tag.matchdayId,
  );
  if (i < 0) return { ...team, ruhmTage: [...alle, tag].slice(-VERLAUF_MAX) };
  const alt = alle[i]!;
  const neu: RuhmTag = {
    ...alt,
    antritt: alt.antritt + tag.antritt,
    punkte: alt.punkte + tag.punkte,
    favorit: alt.favorit + tag.favorit,
    tagesbester: alt.tagesbester || tag.tagesbester,
    seiten: [...alt.seiten, ...tag.seiten],
  };
  return { ...team, ruhmTage: alle.map((t, j) => (j === i ? neu : t)) };
}

/**
 * Schreibt die Ruhm-Gutschriften eines gebuchten Spieltags (Seiten d1 und/oder d2) gut. Rein und idempotent je Seite.
 * `matchdayResultId` bestimmt die Zeilen; unbekannt oder leer = nichts zu tun.
 */
export function bucheRuhmFuerSpieltag(
  gameState: GameState,
  matchdayResultId: string,
  env: Env = process.env,
): GameState {
  const mr = (gameState.seasonState.matchdayResults ?? []).find(
    (r) => r.id === matchdayResultId,
  );
  if (!mr) return gameState;
  const zeilen = (gameState.seasonState.disciplineResults ?? []).filter(
    (r) => r.matchdayResultId === matchdayResultId,
  );
  if (zeilen.length === 0) return gameState;
  const regel2 = ruhmRegel2Aktiv(gameState, mr.matchdayId, env);
  const erwartung = regel2 ? erwartungsraenge(gameState) : {};

  let aktuell = sichereAusruestung(gameState);
  // Sperren der Vorsaisons fallen weg (Schluessel tragen die Saison-ID); haelt `gebucht` klein.
  const alleSchluessel = Object.keys(aktuell.ausruestung!.gebucht);
  if (alleSchluessel.some((k) => !k.startsWith(`${mr.seasonId}|`))) {
    const behalten = Object.fromEntries(
      alleSchluessel
        .filter((k) => k.startsWith(`${mr.seasonId}|`))
        .map((k) => [k, true as const]),
    );
    aktuell = {
      ...aktuell,
      ausruestung: { ...aktuell.ausruestung!, gebucht: behalten },
    };
  }
  const seiten: Array<"d1" | "d2"> = (["d1", "d2"] as const).filter((s) =>
    zeilen.some((z) => z.disciplineSide === s),
  );
  type Summe = {
    antritt: number;
    punkte: number;
    favorit: number;
    holz: number;
    seiten: RuhmTagSeite[];
  };
  const summen = new Map<string, Summe>();
  for (const seite of seiten) {
    const schluessel = `${mr.seasonId}|${mr.matchdayId}:${seite}`;
    if (aktuell.ausruestung!.gebucht[schluessel]) continue;
    const dieseSeite = zeilen.filter((z) => z.disciplineSide === seite);
    const teamIds = [...new Set(dieseSeite.map((z) => z.teamId))];
    // Der Spieltag zaehlt einmal (beim ersten gebuchten Seitenschluessel dieses Spieltags).
    const spieltagSchluessel = `${mr.seasonId}|${mr.matchdayId}`;
    const neuerSpieltag = !aktuell.ausruestung!.gebucht[spieltagSchluessel];
    const spieltage = aktuell.ausruestung!.spieltage + (neuerSpieltag ? 1 : 0);
    aktuell = {
      ...aktuell,
      ausruestung: {
        ...aktuell.ausruestung!,
        spieltage,
        gebucht: {
          ...aktuell.ausruestung!.gebucht,
          [schluessel]: true,
          ...(neuerSpieltag ? { [spieltagSchluessel]: true as const } : {}),
        },
      },
    };
    for (const teamId of teamIds) {
      const z = zerlegeRuhmSeite(zeilen, seite, teamId, regel2, erwartung);
      // Tagesbester: Rang 1 in dieser Seite, und in keiner frueheren Seite desselben Spieltags war schon einer (hoechstens ein Holz-Gutschein je Team und Spieltag).
      const siegFrueher =
        seite === "d2" &&
        zeilen.some(
          (x) =>
            x.teamId === teamId && x.disciplineSide === "d1" && x.rank === 1,
        );
      const holz = z.tagesbester && !siegFrueher ? 1 : 0;
      const ruhm = z.antritt + z.punkte + z.favorit;
      if (ruhm === 0 && holz === 0) continue;
      const alt = summen.get(teamId) ?? {
        antritt: 0,
        punkte: 0,
        favorit: 0,
        holz: 0,
        seiten: [],
      };
      summen.set(teamId, {
        antritt: alt.antritt + z.antritt,
        punkte: alt.punkte + z.punkte,
        favorit: alt.favorit + z.favorit,
        holz: alt.holz + holz,
        seiten: [...alt.seiten, ...z.seiten],
      });
    }
  }
  // Einmal je Aufruf zurueckschreiben: ein Spieltag, der in einem Zug gebucht wird, gibt EINE Verlaufszeile je Team.
  for (const [teamId, s] of summen) {
    const mensch = istMensch(aktuell, teamId);
    let team = leseTeam(aktuell, teamId);
    const ruhm = s.antritt + s.punkte + s.favorit;
    team = {
      ...team,
      ruhm: team.ruhm + ruhm,
      gutscheine: { ...team.gutscheine, holz: team.gutscheine.holz + s.holz },
    };
    team = mitHerkunft(team, s);
    if (mensch) {
      team = mitTag(team, {
        seasonId: mr.seasonId,
        matchdayId: mr.matchdayId,
        nr: spieltagNummerFuerId(aktuell.season?.matchdayIds, mr.matchdayId),
        antritt: s.antritt,
        punkte: s.punkte,
        favorit: s.favorit,
        tagesbester: s.holz > 0,
        seiten: s.seiten,
      });
    }
    const text = regel2
      ? ruhmVerlaufTextRegel2(
          saisonNummerAusId(mr.seasonId),
          spieltagNummerFuerId(aktuell.season?.matchdayIds, mr.matchdayId),
          s,
          s.holz > 0,
        )
      : ruhmVerlaufText(
          aktuell.season?.matchdayIds,
          mr.matchdayId,
          ruhm,
          s.holz > 0,
        );
    team = mitVerlauf(team, aktuell.ausruestung!.spieltage, text, mensch);
    aktuell = schreibeTeam(aktuell, teamId, team);
  }
  return aktuell;
}

/** Punktsumme je Team aus den gebuchten Disziplin-Ergebnissen der Saison (Grundlage der Platzierung). */
export function punkteJeTeam(gameState: GameState): Map<string, number> {
  const out = new Map<string, number>();
  const gueltig = new Set(
    (gameState.seasonState.matchdayResults ?? [])
      .filter((r) => r.seasonId === gameState.season.id)
      .map((r) => r.id),
  );
  for (const z of gameState.seasonState.disciplineResults ?? []) {
    if (!gueltig.has(z.matchdayResultId)) continue;
    out.set(
      z.teamId,
      (out.get(z.teamId) ?? 0) +
        (typeof z.teamPoints === "number" && Number.isFinite(z.teamPoints)
          ? z.teamPoints
          : 0),
    );
  }
  return out;
}

/** Rang je Team (1 = bester) nach Punktsumme, Gleichstand nach Team-ID (stabil, ohne Zufall). */
export function raengeNachPunkten(
  punkte: Map<string, number>,
): Map<string, number> {
  const sortiert = [...punkte.entries()].sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
  );
  return new Map(sortiert.map(([teamId], i) => [teamId, i + 1]));
}

/** Rang je Team INNERHALB seiner Liga (1 = bester). Ohne Liga-Einteilung bilden alle Teams eine Liga. */
export function raengeJeLiga(
  gameState: GameState,
  punkte: Map<string, number>,
): Map<string, { liga: string; rang: number }> {
  const gruppen = new Map<string, Map<string, number>>();
  for (const t of gameState.teams) {
    const liga = getLeagueOf(gameState, t.teamId) ?? "alle";
    const g = gruppen.get(liga) ?? new Map<string, number>();
    g.set(t.teamId, punkte.get(t.teamId) ?? 0);
    gruppen.set(liga, g);
  }
  const out = new Map<string, { liga: string; rang: number }>();
  for (const [liga, g] of gruppen)
    for (const [teamId, rang] of raengeNachPunkten(g))
      out.set(teamId, { liga, rang });
  return out;
}

export type PlatzierungsGutschein = {
  teamId: string;
  liga: string;
  art: TruhenArt;
  grund: "platz" | "ueberflieger";
  rang: number;
  plus: number;
};

/**
 * Die Gutscheine einer Wertung nach Regel 2, je Liga: Platz 1 Gold, Platz 2 und 3 Eisen, dazu die drei Ueberflieger (groesstes Plus
 * `Erwartungsrang - Rang`, nur ein echtes Plus, ohne Platz 1 bis 3) mit Eisen. Rein; Buchung und Anzeige („derzeit +3 Plaetze“) lesen diese Liste.
 */
export function platzierungsGutscheine(
  gameState: GameState,
  erwartung: Record<string, number> = erwartungsraenge(gameState),
): PlatzierungsGutschein[] {
  const raenge = raengeJeLiga(gameState, punkteJeTeam(gameState));
  const out: PlatzierungsGutschein[] = [];
  const ligen = [...new Set([...raenge.values()].map((r) => r.liga))].sort();
  for (const liga of ligen) {
    const teams = [...raenge.entries()]
      .filter(([, r]) => r.liga === liga)
      .sort((a, b) => a[1].rang - b[1].rang);
    for (const [teamId, r] of teams) {
      if (r.rang > PLATZIERUNG_GOLD_BIS_PLATZ) continue;
      out.push({
        teamId,
        liga,
        art: r.rang === 1 ? "gold" : "eisen",
        grund: "platz",
        rang: r.rang,
        plus: (erwartung[teamId] ?? r.rang) - r.rang,
      });
    }
    const kandidaten = teams
      .filter(([, r]) => r.rang > PLATZIERUNG_GOLD_BIS_PLATZ)
      .map(([teamId, r]) => ({
        teamId,
        rang: r.rang,
        plus: (erwartung[teamId] ?? r.rang) - r.rang,
      }))
      .filter((k) => k.plus > 0)
      .sort(
        (a, b) =>
          b.plus - a.plus ||
          a.rang - b.rang ||
          a.teamId.localeCompare(b.teamId),
      )
      .slice(0, UEBERFLIEGER_ANZAHL);
    for (const k of kandidaten)
      out.push({
        teamId: k.teamId,
        liga,
        art: "eisen",
        grund: "ueberflieger",
        rang: k.rang,
        plus: k.plus,
      });
  }
  return out;
}

/** Die letzte gebuchte Spieltags-ID der laufenden Saison (Reihenfolge der Saison), `null` ohne gebuchten Spieltag. */
function letzterGebuchterSpieltag(gameState: GameState): string | null {
  const ids = gameState.season.matchdayIds ?? [];
  const gebucht = new Set(
    (gameState.seasonState.matchdayResults ?? [])
      .filter((r) => r.seasonId === gameState.season.id)
      .map((r) => r.matchdayId),
  );
  const hier = ids.filter((id) => gebucht.has(id));
  return hier.length > 0 ? hier[hier.length - 1]! : null;
}

/**
 * Platzierungs-Gutscheine: je Saison zur Halbzeit (die Haelfte der Spieltage gebucht) und am Ende (alle gebucht), genau einmal je Saison und
 * Anlass (`platzierungGebucht`). Alte Regel: Gold fuer Platz 1 bis 3 der ganzen Welt (beide Ligen gemischt). Regel 2: je Liga (siehe `platzierungsGutscheine`).
 */
export function buchePlatzierungsGold(
  gameState: GameState,
  env: Env = process.env,
): GameState {
  const ids = gameState.season.matchdayIds ?? [];
  if (ids.length < 2) return gameState;
  const gebucht = new Set(
    (gameState.seasonState.matchdayResults ?? [])
      .filter((r) => r.seasonId === gameState.season.id)
      .map((r) => r.matchdayId),
  );
  const anzahl = ids.filter((id) => gebucht.has(id)).length;
  const anlaesse: Array<"halbzeit" | "ende"> = [];
  if (anzahl >= Math.floor(ids.length / 2)) anlaesse.push("halbzeit");
  if (anzahl >= ids.length) anlaesse.push("ende");
  const regel2 = ruhmRegel2Aktiv(
    gameState,
    letzterGebuchterSpieltag(gameState),
    env,
  );
  let aktuell = gameState;
  for (const anlass of anlaesse) {
    const schluessel = `${gameState.season.id}:${anlass}`;
    if (aktuell.ausruestung?.platzierungGebucht?.[schluessel]) continue;
    aktuell = sichereAusruestung(aktuell);
    const wann = anlass === "halbzeit" ? "zur Halbzeit" : "am Saisonende";
    aktuell = {
      ...aktuell,
      ausruestung: {
        ...aktuell.ausruestung!,
        platzierungGebucht: {
          ...aktuell.ausruestung!.platzierungGebucht,
          [schluessel]: true,
        },
      },
    };
    if (regel2) {
      for (const g of platzierungsGutscheine(aktuell)) {
        let team = leseTeam(aktuell, g.teamId);
        team = {
          ...team,
          gutscheine: {
            ...team.gutscheine,
            [g.art]: team.gutscheine[g.art] + 1,
          },
        };
        const name = g.art === "gold" ? "Goldtruhe" : "Eisentruhe";
        const text =
          g.grund === "platz"
            ? `Platz ${g.rang} ${wann}: ${name}`
            : `Überflieger ${wann} (Platz ${g.rang}, ${g.plus === Math.round(g.plus) ? `+${g.plus}` : `+${g.plus.toFixed(1)}`} gegenüber der Erwartung): ${name}`;
        team = mitVerlauf(
          team,
          aktuell.ausruestung!.spieltage,
          text,
          istMensch(aktuell, g.teamId),
        );
        aktuell = schreibeTeam(aktuell, g.teamId, team);
      }
      continue;
    }
    const raenge = raengeNachPunkten(punkteJeTeam(aktuell));
    for (const [teamId, rang] of raenge) {
      if (rang > PLATZIERUNG_GOLD_BIS_PLATZ) continue;
      let team = leseTeam(aktuell, teamId);
      team = {
        ...team,
        gutscheine: { ...team.gutscheine, gold: team.gutscheine.gold + 1 },
      };
      team = mitVerlauf(
        team,
        aktuell.ausruestung!.spieltage,
        `Platz ${rang} ${wann}: Goldtruhe`,
        istMensch(aktuell, teamId),
      );
      aktuell = schreibeTeam(aktuell, teamId, team);
    }
  }
  return aktuell;
}

/**
 * Award-Truhen (Regel 2): jeder Spieler-Award (`seasonState.awardsVergabe`) bringt dem Team des Gewinners eine Eisentruhe, hoechstens eine je
 * Team und Saison, einmal je Saison (`platzierungGebucht["<saison>:award"]`). Ohne gebuchte Awards, ohne Regel 2 oder ohne Ausruestung: dieselbe Referenz.
 */
export function bucheAwardTruhen(
  gameState: GameState,
  env: Env = process.env,
): GameState {
  const vergabe = gameState.seasonState.awardsVergabe;
  const seasonId = gameState.seasonState.seasonId ?? gameState.season.id;
  if (!vergabe || vergabe.seasonId !== seasonId) return gameState;
  if (!ruhmRegel2Aktiv(gameState, letzterGebuchterSpieltag(gameState), env))
    return gameState;
  const schluessel = `${seasonId}:award`;
  if (gameState.ausruestung?.platzierungGebucht?.[schluessel]) return gameState;
  let aktuell = sichereAusruestung(gameState);
  aktuell = {
    ...aktuell,
    ausruestung: {
      ...aktuell.ausruestung!,
      platzierungGebucht: {
        ...aktuell.ausruestung!.platzierungGebucht,
        [schluessel]: true,
      },
    },
  };
  const teams = [
    ...new Set(
      vergabe.spieler.map((z) => z.teamId).filter((id): id is string => !!id),
    ),
  ].sort();
  for (const teamId of teams) {
    if (!aktuell.teams.some((t) => t.teamId === teamId)) continue;
    let team = leseTeam(aktuell, teamId);
    team = {
      ...team,
      gutscheine: { ...team.gutscheine, eisen: team.gutscheine.eisen + 1 },
    };
    team = mitVerlauf(
      team,
      aktuell.ausruestung!.spieltage,
      "Award in der Saison: Eisentruhe",
      istMensch(aktuell, teamId),
    );
    aktuell = schreibeTeam(aktuell, teamId, team);
  }
  return aktuell;
}
