/**
 * ERGEBNIS NACH DEM SPIELTAG (02.01., Skizze seiten-skizzen-02-01/06-ergebnis): eine Quelle für den Reiter „Überblick“. Reines Lesen:
 * Duellpunkte aus `duellPunkteJeDisziplin`, Plätze aus `tabellen-verlauf`, Karten aus `kartenVonTeam`, Grund-Satz aus `baueWarum`,
 * Spieler aus `baueNachDemSpieltag`. Nichts wird neu gewertet; fehlt eine Zahl, bleibt das Feld leer.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { baueWarum, type WarumSeite } from "@/lib/foundation/battle-arena/arena-warum";
import { baueWarumDaten, kartenVonTeam } from "@/lib/foundation/battle-arena/arena-warum-daten";
import { wichtigeErgebnisse, aufUndAbsteiger, kommaZahl, type KurzPaar, type KurzSeite, type KurzTeam, type KurzZonen, type WichtigesErgebnis } from "@/lib/foundation/discipline-stage/spieltag-kurz";
import { buildSpieltagsUebersicht, type SpieltagsDuellDisziplin } from "@/lib/foundation/season-matchday-fixtures-overview";
import { baueBesten, type BestenUeberraschung } from "@/lib/foundation/nach-dem-spieltag/besten-modell";
import { baueNachDemSpieltag, baueSpielerPp } from "@/lib/lineups/nach-dem-spieltag";
import { aufstiegPlayoffFuer } from "@/lib/resolve/aufstieg-playoff";
import { siegPunkteFuer } from "@/lib/resolve/drei-punkte";
import { PLAYOFF_MIN_LIGA, playoffPlaetze } from "@/lib/season/aufstieg-playoff";
import { RELEGATION_COUNT } from "@/lib/season/league-split";
import { ligaVonAusSpielstand } from "@/lib/season/liga-raenge";
import { duellPunkteJeDisziplin, tagespunkteMaxJeSpieltag, type DuellZelle } from "@/lib/season/saisonstand-modern-logik";
import { getSeasonDisciplineScheduleEntry, getMatchdayScoringProgress } from "@/lib/season/season-discipline-schedule";
import { formatiereBilanz, summiereSaisonBilanz } from "@/lib/standings/standings-bilanz";
import { baueTabellenVerlauf } from "@/lib/standings/tabellen-verlauf";
import { getTeamControlSettings, resolveOwnerDisplayLabel } from "@/lib/foundation/team-control-settings";

export type ErgebnisLiga = "liga1" | "liga2";
export type ErgebnisKarte = { wert: number; farbe: string; spieler: string };

export type ErgebnisZelle = {
  ausgang: "s" | "u" | "n" | null;
  /** Ergebnis als Text („6:5“, „53,2 : 32“); `null`, wenn keins gebucht ist. */
  stand: { eigen: string; gegen: string } | null;
  /** Platz in der Vierer- bzw. Staffelgruppe. */
  platz: number | null;
  /** Die anderen der Gruppe (nur bei `platz`). */
  gruppe: string[];
  punkte: number | null;
  gegnerId: string | null;
  karten: ErgebnisKarte[];
};

export type ErgebnisZeile = {
  teamId: string;
  name: string;
  liga: ErgebnisLiga | null;
  istEigen: boolean;
  mensch: string | null;
  rang: number | null;
  vor: number | null;
  punkte: number | null;
  heute: number;
  d: [ErgebnisZelle, ErgebnisZelle];
  bilanz: string | null;
};

export type ErgebnisDisziplin = {
  seite: "d1" | "d2";
  id: string;
  name: string;
  kategorie: string | null;
  slots: number;
  siegPunkte: number;
};

export type ErgebnisKachel = {
  disziplin: ErgebnisDisziplin;
  zelle: ErgebnisZelle;
  gegnerName: string | null;
  grund: string | null;
};

export type ErgebnisSpieler = {
  playerId: string;
  name: string;
  pp: number | null;
  formDelta: number | null;
  moralDelta: number | null;
  warum: string | null;
};

export type ErgebnisModell = {
  matchdayId: string;
  nr: number;
  vonSpieltagen: number;
  fertig: boolean;
  disziplinen: [ErgebnisDisziplin, ErgebnisDisziplin];
  max: number;
  zeilen: ErgebnisZeile[];
  eigene: ErgebnisZeile | null;
  kacheln: ErgebnisKachel[];
  /** „6 fehlen auf Platz 2“ bzw. „3 Punkte vor Platz 2“; `null` ohne Nachbarn. */
  abstandText: string | null;
  mitLigen: boolean;
  /** Das Ergebnis-Modell zeigt nur Spielstände mit Duellen; sonst leer. */
  verfuegbar: boolean;
  auf: ErgebnisZeile[];
  ab: ErgebnisZeile[];
  highlights: WichtigesErgebnis[];
  ueberraschung: BestenUeberraschung | null;
  leute: ErgebnisSpieler[];
};

const AUSGANG = { sieg: "s", remis: "u", niederlage: "n" } as const;

const zahlText = (n: number) => kommaZahl(n);

function leer(): ErgebnisZelle {
  return { ausgang: null, stand: null, platz: null, punkte: null, gegnerId: null, gruppe: [], karten: [] };
}

function zelleAus(zelle: DuellZelle | undefined, paar: SpieltagsDuellDisziplin | null, heim: boolean): Omit<ErgebnisZelle, "karten"> {
  const e = zelle?.einsaetze[0];
  if (!e) return { ausgang: null, stand: null, platz: null, punkte: null, gegnerId: null, gruppe: [] };
  const nativ = paar?.ergebnisNativ;
  const zahlen =
    e.platz != null
      ? null
      : nativ
        ? { eigen: nativ[heim ? 0 : 1], gegen: nativ[heim ? 1 : 0] }
        : e.eigene != null && e.gegnerZahl != null
          ? { eigen: zahlText(e.eigene), gegen: zahlText(e.gegnerZahl) }
          : null;
  return { ausgang: AUSGANG[e.ausgang], stand: zahlen, platz: e.platz, punkte: e.punkte, gegnerId: e.platz == null ? (e.gegner[0] ?? null) : null, gruppe: e.platz == null ? [] : [...e.gegner] };
}

export function ligaZonen(gameState: GameState, matchdayId: string, liga: ErgebnisLiga | null, groesse: number): KurzZonen {
  if (!liga) return { abstiegVon: null, aufstiegBis: null, playoff: null };
  if (aufstiegPlayoffFuer(gameState, matchdayId) === "neu" && groesse >= PLAYOFF_MIN_LIGA) {
    const p = playoffPlaetze(groesse);
    return liga === "liga2"
      ? { abstiegVon: null, aufstiegBis: p.liga2AufstiegBis, playoff: [p.liga2PlayoffVon, p.liga2PlayoffBis] }
      : { abstiegVon: p.liga1AbstiegVon, aufstiegBis: null, playoff: [p.liga1PlayoffVon, p.liga1PlayoffBis] };
  }
  return liga === "liga2" ? { abstiegVon: null, aufstiegBis: RELEGATION_COUNT, playoff: null } : { abstiegVon: groesse - RELEGATION_COUNT + 1, aufstiegBis: null, playoff: null };
}

function abstandSatz(eigene: ErgebnisZeile, liga: ErgebnisZeile[]): string | null {
  if (eigene.rang == null || eigene.punkte == null) return null;
  const andere = liga.filter((t) => t.teamId !== eigene.teamId && t.rang != null && t.punkte != null).sort((a, b) => a.rang! - b.rang!);
  if (eigene.rang === 1) {
    const zweiter = andere[0];
    if (!zweiter) return null;
    const d = Math.round((eigene.punkte - zweiter.punkte!) * 10) / 10;
    return d === 0 ? `punktgleich mit Platz ${zweiter.rang}` : `${zahlText(d)} vor Platz ${zweiter.rang}`;
  }
  const ziel = andere.filter((t) => t.rang! < eigene.rang! && t.punkte! > eigene.punkte!).pop();
  if (!ziel) return null;
  const fehlt = zahlText(Math.round((ziel.punkte! - eigene.punkte) * 10) / 10);
  return `${fehlt} ${fehlt === "1" ? "fehlt" : "fehlen"} auf Platz ${ziel.rang}`;
}

const kurzSeite = (z: ErgebnisZelle): KurzSeite => {
  const a = z.stand ? Number(z.stand.eigen.replace(",", ".")) : NaN;
  const b = z.stand ? Number(z.stand.gegen.replace(",", ".")) : NaN;
  const max = Math.max(Math.abs(a), Math.abs(b));
  const abstand = Number.isFinite(max) && max > 0 ? Math.abs(a - b) / max : null;
  return {
    eigen: z.stand?.eigen ?? null,
    gegen: z.stand?.gegen ?? null,
    ausgang: z.ausgang,
    platz: z.platz,
    abstand: abstand && abstand > 0 ? abstand : null,
    abstandText: abstand && abstand > 0 ? zahlText(Math.abs(a - b)) : null,
  };
};

const kurzTeam = (t: ErgebnisZeile): KurzTeam => ({
  teamId: t.teamId,
  name: t.name,
  rang: t.rang,
  vor: t.vor,
  punkte: t.punkte,
  vorPunkte: t.punkte == null ? null : Math.round((t.punkte - t.heute) * 10) / 10,
  heute: t.heute,
  d: [kurzSeite(t.d[0]), kurzSeite(t.d[1])],
});

export function baueErgebnisModell(gameState: GameState, teamId: string, matchdayId: string, saveId: string | null = null): ErgebnisModell | null {
  const nr = (gameState.season.matchdayIds.indexOf(matchdayId) ?? -1) + 1;
  if (nr <= 0) return null;
  const eintrag = getSeasonDisciplineScheduleEntry(gameState, matchdayId);
  const disziplin = (seite: "d1" | "d2"): ErgebnisDisziplin => {
    const plan = seite === "d1" ? eintrag?.discipline1 : eintrag?.discipline2;
    const id = plan?.disciplineId ?? "";
    const katalog = gameState.disciplines.find((d) => d.id === id);
    const slots = plan?.playerCount ?? katalog?.playerCount ?? 0;
    return { seite, id, name: plan?.displayName ?? katalog?.name ?? id, kategorie: katalog?.category ?? null, slots, siegPunkte: siegPunkteFuer(gameState, matchdayId, slots) };
  };
  const disziplinen: [ErgebnisDisziplin, ErgebnisDisziplin] = [disziplin("d1"), disziplin("d2")];

  const uebersicht = buildSpieltagsUebersicht(gameState, matchdayId, { saveId });
  const duelle = duellPunkteJeDisziplin([uebersicht]);
  const verlauf = baueTabellenVerlauf(gameState);
  const i = verlauf.matchdayIds.indexOf(matchdayId);
  const nach = i >= 0 ? verlauf.nach[i]! : null;
  const vorher = i > 0 ? verlauf.nach[i - 1]! : null;
  const ligaVon = ligaVonAusSpielstand(gameState);
  const bilanz = summiereSaisonBilanz(gameState, gameState.season.id);

  const zeilen: ErgebnisZeile[] = gameState.teams.map((team) => {
    const stand = nach?.get(team.teamId) ?? null;
    const vorPunkte = i === 0 ? 0 : (vorher?.get(team.teamId)?.punkte ?? null);
    const vor = i === 0 ? (verlauf.start.get(team.teamId) ?? null) : (vorher?.get(team.teamId)?.rang ?? null);
    const meine = duelle.get(team.teamId);
    const d = disziplinen.map((x, k) => {
      const paarung = uebersicht?.paarungen.find((p) => p.homeTeamId === team.teamId || p.awayTeamId === team.teamId) ?? null;
      const paar = paarung?.disziplinen.find((p) => p.disciplineId === x.id) ?? null;
      const seite = k === 0 ? "d1" : "d2";
      return {
        ...zelleAus(meine?.get(x.id), paar, paarung?.homeTeamId === team.teamId),
        karten: kartenVonTeam(gameState, team.teamId, matchdayId, seite).map((c) => ({ wert: c.wert, farbe: c.farbe, spieler: c.spieler })),
      };
    }) as [ErgebnisZelle, ErgebnisZelle];
    const heute = stand && vorPunkte != null ? Math.round((stand.punkte - vorPunkte) * 10) / 10 : Math.round(((d[0].punkte ?? 0) + (d[1].punkte ?? 0)) * 10) / 10;
    const control = getTeamControlSettings(gameState, team.teamId);
    const b = bilanz?.get(team.teamId);
    return {
      teamId: team.teamId,
      name: team.name,
      liga: (ligaVon?.(team.teamId) ?? null) as ErgebnisLiga | null,
      istEigen: team.teamId === teamId,
      mensch: control?.controlMode === "manual" ? resolveOwnerDisplayLabel(control.ownerId ?? null) : null,
      rang: stand?.rang ?? null,
      vor,
      punkte: stand?.punkte ?? null,
      heute,
      d,
      bilanz: b ? formatiereBilanz(b) : null,
    };
  });

  const eigene = zeilen.find((z) => z.istEigen) ?? null;
  const mitLigen = zeilen.some((z) => z.liga === "liga2");
  const eigeneLiga = eigene ? zeilen.filter((z) => !mitLigen || z.liga === eigene.liga) : zeilen;
  const nameVon = new Map(zeilen.map((z) => [z.teamId, z] as const));

  const kacheln: ErgebnisKachel[] = eigene
    ? disziplinen.map((d, k) => {
        const zelle = eigene.d[k] ?? leer();
        const gegner = zelle.gegnerId ? nameVon.get(zelle.gegnerId) : null;
        let grund: string | null = null;
        // Vierer-Gruppe wie in der Arena: das eigene Team gegen den Besten der anderen.
        const andere = zelle.platz != null ? zelle.gruppe.flatMap((id) => nameVon.get(id) ?? []).sort((x, y) => (x.d[k]?.platz ?? 99) - (y.d[k]?.platz ?? 99))[0] : null;
        const vergleich = gegner ?? andere ?? null;
        const ausgang = gegner
          ? zelle.ausgang === "s" ? "links" : zelle.ausgang === "n" ? "rechts" : zelle.ausgang === "u" ? "remis" : null
          : andere?.d[k]?.platz != null && zelle.platz != null ? (zelle.platz < andere.d[k]!.platz! ? "links" : zelle.platz > andere.d[k]!.platz! ? "rechts" : "remis") : null;
        if (vergleich && ausgang) {
          const daten = baueWarumDaten({ gameState, preview: null, matchdayId, disciplineId: d.id, teamIds: [eigene.teamId, vergleich.teamId], ownTeamId: eigene.teamId });
          const seite = (t: ErgebnisZeile): WarumSeite | null => {
            const x = daten[t.teamId];
            return x ? { teamId: t.teamId, name: t.name, kurz: t.teamId, daten: x, spieler: x.spieler } : null;
          };
          const links = seite(eigene);
          const rechts = seite(vergleich);
          if (links && rechts) {
            const platz = zelle.platz != null ? { eigen: zelle.platz, von: zelle.gruppe.length + 1 } : null;
            grund = baueWarum({ links, rechts, ich: "links", ausgang, platz, disziplin: d.name })?.satz ?? null;
          }
        }
        return { disziplin: d, zelle, gegnerName: gegner?.name ?? null, grund };
      })
    : [];

  const liga = eigeneLiga.map(kurzTeam);
  const { auf, ab } = aufUndAbsteiger(liga, 3);
  const paare: KurzPaar[] = (uebersicht?.paarungen ?? []).flatMap((p) => {
    const heim = nameVon.get(p.homeTeamId);
    const gast = nameVon.get(p.awayTeamId);
    return heim && gast && (!mitLigen || heim.liga === eigene?.liga) && !heim.istEigen && !gast.istEigen ? [{ heim: kurzTeam(heim), gast: kurzTeam(gast) }] : [];
  });

  const nachDem = baueNachDemSpieltag(gameState, teamId, matchdayId);
  const moral = new Map((nachDem?.moral ?? []).map((m) => [m.playerId, m.delta] as const));
  const form = new Map((nachDem?.form ?? []).map((z) => [z.playerId, z] as const));
  // Punkte sind schon mit der Disziplin gebucht, Form und Moral erst beim Weiterschalten.
  const leute: ErgebnisSpieler[] = [...baueSpielerPp(gameState, teamId, matchdayId)]
    .map(([playerId, p]) => {
      const z = form.get(playerId);
      const name = z?.name ?? gameState.players.find((x) => x.id === playerId)?.name ?? playerId;
      return { playerId, name, pp: p.pp, formDelta: z?.delta ?? null, moralDelta: moral.get(playerId) ?? null, warum: z?.warum || null };
    })
    .sort((a, b) => (b.pp ?? 0) - (a.pp ?? 0) || a.name.localeCompare(b.name, "de"));

  const spieltagIndex = nr - 1;
  return {
    matchdayId,
    nr,
    vonSpieltagen: gameState.season.matchdayIds.length,
    fertig: getMatchdayScoringProgress(gameState, matchdayId).completion === "complete",
    disziplinen,
    max: tagespunkteMaxJeSpieltag(gameState)[spieltagIndex] ?? disziplinen[0].siegPunkte + disziplinen[1].siegPunkte,
    zeilen,
    eigene,
    kacheln,
    abstandText: eigene ? abstandSatz(eigene, eigeneLiga) : null,
    mitLigen,
    verfuegbar: uebersicht != null,
    auf: auf.map((t) => nameVon.get(t.teamId)!),
    ab: ab.map((t) => nameVon.get(t.teamId)!),
    highlights: wichtigeErgebnisse(paare, [
      { name: disziplinen[0].name, slots: disziplinen[0].slots, siegPunkte: disziplinen[0].siegPunkte },
      { name: disziplinen[1].name, slots: disziplinen[1].slots, siegPunkte: disziplinen[1].siegPunkte },
    ]).slice(0, 4),
    ueberraschung: baueBesten(gameState, teamId, matchdayId)?.ueberraschung ?? null,
    leute,
  };
}
