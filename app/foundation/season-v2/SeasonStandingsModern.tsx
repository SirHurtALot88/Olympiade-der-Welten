"use client";

/**
 * SAISONSTAND (22.12.), von Chris freigegeben: Kopf in einer Zeile, acht Kacheln zur Lage der Liga, alle Teams ohne Rollen, rechts die zehn besten Spieler,
 * der nächste Spieltag mit allen Paarungen und das gewählte Team mit Restprogramm. Vorlage: public/mockups/saisonstand-22-12/ (PR 3073),
 * Doku docs/design/saisonstand-22-12.md. Disziplin-Matrix und Saisonverlauf stehen im selben Rahmen und füllen die Höhe.
 *
 * Nimmt dieselben Props wie `SeasonStandingsNewLook` (die klassische Ansicht bleibt per `?saisonstand=klassisch` erreichbar) und
 * erfindet keine Werte: Rang, Punkte, Bilanz, Verhältnis, Geld, Kader und Ergebnisse kommen aus den Props, die der Host ohnehin baut.
 * Die Lage je Liga rechnet `lib/season/saisonstand-liga-modell.ts` EINMAL je Datenstand, nicht beim Sortieren oder Klicken.
 */
import { useSeitenName } from "@/lib/foundation/zurueck-ziel";
import { gebuchteSiegPunkte } from "@/lib/foundation/siegpunkte-je-einsatz";
import { PassendText } from "@/components/foundation/PassendText";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";

import { BcPanel, BcSeg, NamenLink, TeamLink, BcIcon, BcReiter, BcReiterZeile, type BcIconName } from "@/components/foundation/broadcast";
import type { SeasonStandingsV2ClientProps, SeasonV2StandingsRow } from "@/app/foundation/season-v2/SeasonStandingsV2Client";
import {
  SEASON_DISCIPLINE_AREA_GROUPS_IN_STANDARD_ORDER,
  SEASON_DISCIPLINE_KEY_TO_CATALOG_ID,
  SEASON_DISCIPLINE_LABELS,
  type SeasonDisciplineAreaId,
  type SeasonDisciplineKey,
} from "@/lib/season/season-discipline-area-groups";
import { formatPunkte, staffelLeiterSpanne } from "@/lib/standings/punkte-format";
import {
  anteilStufe,
  baueVerlaufsLinien,
  bereichsPunkteAusDuellen,
  duellPunkteJeDisziplin,
  einsatzZeile,
  istDuellVerlauf,
  ligaGroesseAusZeilen,
  matrixStufe,
  mitLigaRang,
  rangStufe,
  tagespunkteMaxJeSpieltag,
  teileNachLiga,
  wertRaenge,
  ZONEN_MARKE_ENDE,
  bestimmeZone,
  type DuellZelle,
  type LigaAnsicht,
} from "@/lib/season/saisonstand-modern-logik";
import { baueLigaModell, kampfLinie, type Paarung } from "@/lib/season/saisonstand-liga-modell";
import "@/app/foundation/bestenliste/bestenliste.css";
import "./saisonstand-modern.css";
import "./saisonstand-neu.css";
import SaisonstandPlayoff from "@/app/foundation/season-v2/SaisonstandPlayoff";
import Kacheln, { reiterWerte } from "@/app/foundation/season-v2/saisonstand/Kacheln";
import Tabelle, { type TabellenExtra } from "@/app/foundation/season-v2/saisonstand/Tabelle";
import Verlauf from "@/app/foundation/season-v2/saisonstand/Verlauf";
import Erwartet from "@/app/foundation/season-v2/saisonstand/Erwartet";
import { leseSaisonstandWunsch, loescheSaisonstandWunsch } from "@/lib/foundation/saisonstand-wunsch";
import TopSpieler from "@/app/foundation/season-v2/saisonstand/TopSpieler";
import { TipInhalt, Tz } from "@/app/foundation/bestenliste/teile";
import { Spieltag, TeamTafel } from "@/app/foundation/season-v2/saisonstand/Rechts";
import type { SaisonKontext, SpieltagsPlan, Team } from "@/app/foundation/season-v2/saisonstand/gemeinsam";
import { aufAbGrenzen, playoffPaarungenAusErgebnis, playoffPaarungenNachTabelle, playoffSatz } from "@/lib/season/auf-abstieg";
import { DisziplinIkon } from "@/app/foundation/DisciplineIcon";
import { siegRegelKurz } from "@/lib/resolve/drei-punkte";
import { findeSpieltagsFixtures } from "@/lib/resolve/battle-mode-pps-duell";
import { getSeasonDisciplineSchedule } from "@/lib/season/season-discipline-schedule";
import { getTeamControlSettings, resolveOwnerDisplayLabel } from "@/lib/foundation/team-control-settings";
import { saisonAnzeige } from "@/lib/season/season-label";
import { useWeltWahl } from "@/lib/foundation/welt-wahl";
import { weltKontinente } from "@/lib/schatten/schatten-anzeige";
import { WeltUmschalter } from "@/app/foundation/welt-ansicht/WeltTeile";
import WeltTabelle from "@/app/foundation/welt-ansicht/WeltTabelle";
import WeltBestenliste from "@/app/foundation/welt-ansicht/WeltBestenliste";
import { tastenBereich, tastenListe, tastenReiter } from "@/lib/foundation/tastatur-fenster";
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";

type Zeile = SeasonV2StandingsRow;
type Ansicht = "tabelle" | "matrix" | "verlauf";
type Satz = "sport" | "verein";

const ZAHL = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1 });
const zahl = (w: number | null | undefined) => (w == null || !Number.isFinite(w) ? "–" : ZAHL.format(w));
const AREA_LABEL: Record<SeasonDisciplineAreaId, string> = { pow: "POW", spe: "SPE", men: "MEN", soc: "SOC" };
const BEREICH_DISZIPLINEN = Object.fromEntries(
  SEASON_DISCIPLINE_AREA_GROUPS_IN_STANDARD_ORDER.map((g) => [g.id, g.keys.map((k) => SEASON_DISCIPLINE_KEY_TO_CATALOG_ID[k])]),
) as Record<SeasonDisciplineAreaId, string[]>;
const KURZ_VON_KATALOG_ID = new Map<string, string>(
  (Object.keys(SEASON_DISCIPLINE_KEY_TO_CATALOG_ID) as SeasonDisciplineKey[]).map((k) => [SEASON_DISCIPLINE_KEY_TO_CATALOG_ID[k], SEASON_DISCIPLINE_LABELS[k]]),
);

function Wappen({ zeile, klasse = "ssm-wappen" }: { zeile: Pick<Zeile, "logoUrl" | "logoInitials" | "teamName">; klasse?: string }) {
  const [fehler, setFehler] = useState(false);
  return (
    <span className={klasse} aria-hidden="true">
      {zeile.logoInitials}
      {zeile.logoUrl && !fehler ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={zeile.logoUrl} alt="" loading="lazy" decoding="async" onError={() => setFehler(true)} />
      ) : null}
    </span>
  );
}

export type SeasonStandingsModernProps = SeasonStandingsV2ClientProps & {
  /** Sprung in die Bestenliste (eigene Seite). */
  onOpenBestenliste?: () => void;
};

const REITER_SYMBOL: Record<Ansicht, BcIconName> = { tabelle: "liste", matrix: "karte", verlauf: "balken" };

export default function SeasonStandingsModern(props: SeasonStandingsModernProps) {
  const {
    selectedSeasonLabel,
    isArchived,
    isSeasonEnded = false,
    aufstiegPlayoff = false,
    playoffDuelle = null,
    playoffSerie = null,
    playoffArena = null,
    playoffDisziplinNamen,
    standingsRows: standingsRowsRoh,
    rivalTeamIds,
    teamBilanzByTeamId,
    teamFormCardBonusByTeamId,
    teamFormCardStrafeByTeamId,
    teamStrengthRankByTeamId,
    teamStrengthValueByTeamId,
    spieltage,
    verlauf,
    onOpenTeam,
    onOpenPlayer,
    onOpenRanks,
    onOpenPrize,
    onOpenBestenliste,
    weltQuelle,
    isLoading = false,
    saveId = null,
    ownTeamId = null,
  } = props;

  // Liga-Rang statt Gesamtrang (siehe `mitLigaRang`); der Rest der Ansicht rechnet mit Platz 1 bis 16 bzw. 20 je Liga.
  const standingsRows = useMemo(() => mitLigaRang(standingsRowsRoh), [standingsRowsRoh]);
  // Teams je Liga (16 im bisherigen Spiel, 20 im Liga-Format 40) aus den Zeilen, nie als feste Zahl.
  const ligaGroesse = useMemo(() => ligaGroesseAusZeilen(standingsRows), [standingsRows]);
  const eigene = useMemo(() => standingsRows.find((z) => z.isSelected) ?? null, [standingsRows]);
  const hatLiga = useMemo(() => standingsRows.some((z) => z.leagueTier != null), [standingsRows]);
  const hatWertung = useMemo(() => standingsRows.some((z) => z.points != null && Number.isFinite(z.points)), [standingsRows]);
  const nachLiga = useMemo(() => teileNachLiga(standingsRows), [standingsRows]);

  const [ansicht, setAnsicht] = useSeitenStand<Ansicht>("saisonstand:ansicht", "tabelle");
  // Welt-Auswahl (20.12., nur Anzeige): die eigene Olympiade oder einer der vier Auslandskontinente; dieselbe Wahl gilt in Spielplan und Bestenliste.
  const [weltWahl, setzeWeltWahl] = useWeltWahl();
  const kontinente = useMemo(() => (weltQuelle ? weltKontinente(weltQuelle) : []), [weltQuelle]);
  const fremd = kontinente.find((k) => k.id === weltWahl.welt) ?? null;
  const [wunsch] = useState(leseSaisonstandWunsch);
  const [liga, setLiga] = useSeitenStand<LigaAnsicht | null>("saisonstand:liga", wunsch ? (wunsch.liga === 2 ? "liga2" : "liga1") : null);
  const [tabellenStand, setStand] = useSeitenStand<"jetzt" | "erwartet">("saisonstand:stand", wunsch ? "erwartet" : "jetzt");
  useEffect(() => {
    if (!wunsch) return;
    loescheSaisonstandWunsch();
    setStand("erwartet");
    setAnsicht("tabelle");
  }, [wunsch, setStand, setAnsicht]);
  const [satz, setSatz] = useSeitenStand<Satz>("saisonstand:satz", "sport");
  const [kartenTeamId, setKartenTeamId] = useState<string | null>(null);
  const [matrixModus, setMatrixModus] = useSeitenStand<"punkte" | "staerke">("saisonstand:matrixModus", "punkte");
  const [matrixSort, setMatrixSort] = useSeitenStand<string | null>("saisonstand:matrixSort", null);
  /** Richtung der Matrix-Sortierung; ein zweiter Klick auf dieselbe Spalte dreht (statt die Sortierung aufzuheben). */
  const [matrixAuf, setMatrixAuf] = useSeitenStand("saisonstand:matrixAuf", false);
  const klickMatrix = (key: string, startAuf = false) => {
    if (matrixSort === key) setMatrixAuf((a) => !a);
    else {
      setMatrixSort(key);
      setMatrixAuf(startAuf);
    }
  };
  const [verlaufModus, setVerlaufModus] = useSeitenStand<"rang" | "punkte">("saisonstand:verlaufModus", "rang");

  // Die Liga des eigenen Teams ist der Einstieg; ohne Liga-Zuordnung gibt es nur „gesamt".
  const aktiveLiga: LigaAnsicht = !hatLiga ? "gesamt" : (liga ?? (eigene?.leagueTier === "liga2" ? "liga2" : eigene?.leagueTier === "liga1" ? "liga1" : "liga1"));
  useSeitenName("seasonV2", aktiveLiga === "liga1" ? "Liga 1" : aktiveLiga === "liga2" ? "Liga 2" : null);
  const ligaNr: 1 | 2 = aktiveLiga === "liga2" ? 2 : 1;
  // „Erwartet“ gibt es nur in der laufenden Saison mit Duell-Spielplan.
  const erwartetMoeglich = Boolean(weltQuelle && spieltage?.verfuegbar && !isArchived && !isSeasonEnded && hatLiga);
  const erwartet = erwartetMoeglich && tabellenStand === "erwartet";

  const zeilenFuer = useCallback(
    (a: LigaAnsicht): Zeile[] => {
      if (!hatLiga) return nachLiga.ohne.length > 0 ? nachLiga.ohne : [...standingsRows].sort((x, y) => (x.rank ?? 999) - (y.rank ?? 999));
      if (a === "liga1") return nachLiga.liga1;
      if (a === "liga2") return nachLiga.liga2;
      return [...nachLiga.liga1, ...nachLiga.liga2, ...nachLiga.ohne];
    },
    [hatLiga, nachLiga, standingsRows],
  );
  const ligaDerZeile = useCallback(
    (z: Zeile | null): Zeile[] => (!z ? [] : !hatLiga ? zeilenFuer("gesamt") : z.leagueTier === "liga2" ? nachLiga.liga2 : z.leagueTier === "liga1" ? nachLiga.liga1 : nachLiga.ohne),
    [hatLiga, nachLiga, zeilenFuer],
  );

  // Spieltage, Paarungen und Duell-Ergebnisse gehören zur laufenden Saison; in einer archivierten Saison zählen nur die Zeilen und ihr Verlauf.
  const spieltagListe = useMemo(() => (spieltage?.verfuegbar && !isArchived ? spieltage.matchdayOptions : []), [spieltage, isArchived]);
  /*
   * Duellpunkte je Disziplin (2/1/0, Vierergruppe 2-1-0-0) — das, was in die Tabelle eingeht. Nur
   * Alt-Saves ohne Duell-Spielplan zeigen weiter die Leistungspunkte (PPs) aus dem Punkte-Ledger.
   */
  const duellMatrix = useMemo(() => {
    if (!spieltage?.verfuegbar || isArchived) return null;
    const gespielte = spieltage.matchdayOptions.filter((o) => o.gespielt);
    return duellPunkteJeDisziplin(gespielte.map((o) => spieltage.getUebersicht(o.id)));
  }, [spieltage, isArchived]);
  const duellZelle = useCallback(
    (teamId: string, key: SeasonDisciplineKey): DuellZelle | null =>
      duellMatrix?.get(teamId)?.get(SEASON_DISCIPLINE_KEY_TO_CATALOG_ID[key]) ?? null,
    [duellMatrix],
  );
  /** Gibt es in der Matrix schon ein Staffel-Rennen mit der ganzen Liga (16 oder 20 Teams, halbe Punkte)? Dann nennt die Legende die Leiter (Spanne der Teamzahl, 0 = keins). */
  const staffelInMatrix = useMemo(() => {
    let teams = 0;
    for (const jeDisziplin of duellMatrix?.values() ?? []) {
      for (const zelle of jeDisziplin.values()) for (const e of zelle.einsaetze) if ((e.teams ?? 0) > 4) teams = Math.max(teams, e.teams ?? 0);
    }
    return teams;
  }, [duellMatrix]);
  /** Der Zahlenwert einer Matrix-Zelle: Duellpunkte (ganzzahlig) oder, im Alt-Save, PPs. */
  const disziplinWert = useCallback(
    (z: Zeile, key: SeasonDisciplineKey): number | null =>
      duellMatrix ? (duellZelle(z.teamId, key)?.punkte ?? null) : (z.disciplineValues[key] ?? null),
    [duellMatrix, duellZelle],
  );
  /** Bereichspunkte (POW/SPE/MEN/SOC): im Duell-Modus die Duellpunkte der Disziplinen des Bereichs (wie die Matrix), sonst der Wert der Zeile. */
  const bereichWert = useCallback(
    (z: Zeile, id: SeasonDisciplineAreaId): number | null =>
      duellMatrix ? bereichsPunkteAusDuellen(duellMatrix, z.teamId, BEREICH_DISZIPLINEN[id]) : (z[id] ?? null),
    [duellMatrix],
  );

  // Das Feld-Rennen-Ledger kennt nur GEWERTETE Spieltage (`getMatchdaySummaryOptions`), die Spieltags-
  // Liste alle der Saison — sonst stünde mitten in der Saison „Endstand".
  const gesamtSpieltage = Math.max(spieltagListe.length, verlauf ? verlauf.spieltage.length : 0);

  // Höchste Tagespunkte je Spieltag laut Punkte-Regel des Spielstands: Grenze der Form und „bis N Pkt“.
  const maxJeSpieltag = useMemo(() => (weltQuelle ? tagespunkteMaxJeSpieltag(weltQuelle) : []), [weltQuelle]);
  const formSinnvoll = useMemo(() => istDuellVerlauf(verlauf, maxJeSpieltag), [verlauf, maxJeSpieltag]);

  // Spielplan je Spieltag: die zwei Disziplinen der ganzen Liga, mit Slots und Punkten für den Sieg.
  const disziplinName = useMemo(() => new Map((weltQuelle?.disciplines ?? []).map((d) => [d.id, d.name] as const)), [weltQuelle]);
  const disziplin = useCallback((id: string) => ({ id, name: disziplinName.get(id) ?? KURZ_VON_KATALOG_ID.get(id) ?? id, kurz: KURZ_VON_KATALOG_ID.get(id) ?? id }), [disziplinName]);
  const plan = useMemo(() => {
    const m = new Map<number, SpieltagsPlan>();
    if (!weltQuelle || isArchived) return m;
    const nachId = new Map(getSeasonDisciplineSchedule(weltQuelle).map((e) => [e.matchdayId, e] as const));
    weltQuelle.season.matchdayIds.forEach((matchdayId, i) => {
      const eintrag = nachId.get(matchdayId);
      const disziplinen = [eintrag?.discipline1, eintrag?.discipline2]
        .filter((s): s is NonNullable<typeof s> => Boolean(s?.disciplineId))
        .map((s) => ({ ...disziplin(s.disciplineId), slots: s.playerCount ?? null, punkte: gebuchteSiegPunkte(weltQuelle, matchdayId, s.disciplineId, s.playerCount) }));
      m.set(i + 1, { nr: i + 1, matchdayId, disziplinen, maxPunkte: maxJeSpieltag[i] ?? 0 });
    });
    return m;
  }, [weltQuelle, isArchived, disziplin, maxJeSpieltag]);

  const fixtures = useMemo(() => spieltagListe.flatMap((o) => findeSpieltagsFixtures(weltQuelle, o.id)), [spieltagListe, weltQuelle]);
  const spieltagStand = useMemo(() => spieltagListe.map((o) => ({ id: o.id, gespielt: o.gespielt || isSeasonEnded })), [spieltagListe, isSeasonEnded]);
  // Die Lage beider Ligen (die Kachel „dein Team“ zeigt es auch dann, wenn die andere Liga offen ist).
  const modelle = useMemo(() => {
    const baue = (zeilen: Zeile[]) =>
      baueLigaModell<Zeile>({ zeilen, mitPlayoff: aufstiegPlayoff, verlauf: verlauf ?? null, duelle: duellMatrix, bereichWert, staerke: teamStrengthValueByTeamId ?? null, spieltage: spieltagStand, fixtures });
    return hatLiga ? { 1: baue(nachLiga.liga1), 2: baue(nachLiga.liga2) } : { 1: baue(zeilenFuer("gesamt")), 2: baue([]) };
  }, [aufstiegPlayoff, verlauf, duellMatrix, bereichWert, teamStrengthValueByTeamId, spieltagStand, fixtures, hatLiga, nachLiga, zeilenFuer]);
  const modell = modelle[ligaNr];

  // Manager, falls ein Mensch das Team führt (aus der Team-Steuerung des Spielstands, nie fest verdrahtet).
  const manager = useCallback(
    (teamId: string): string | null => {
      const s = weltQuelle ? getTeamControlSettings(weltQuelle, teamId) : null;
      return s?.controlMode === "manual" ? (resolveOwnerDisplayLabel(s.ownerId) ?? s.displayLabel ?? null) : null;
    },
    [weltQuelle],
  );
  // Der Klick-Weg zum Teamprofil bleibt dieselbe Funktion, damit die Zellen der Tabelle nicht bei jedem Neuzeichnen neu entstehen.
  const oeffneTeamRef = useRef(onOpenTeam);
  useEffect(() => {
    oeffneTeamRef.current = onOpenTeam;
  });
  const oeffneTeam = useCallback((teamId: string) => oeffneTeamRef.current(teamId), []);
  const waehleTeam = useCallback((teamId: string) => setKartenTeamId(teamId), []);

  const gespielt = Math.max(modell.gespielt, modell.gewertet.length);
  const naechster = useMemo(() => [...plan.values()].find((p) => !spieltagStand[p.nr - 1]?.gespielt) ?? null, [plan, spieltagStand]);
  const restPunkte = useMemo(() => [...plan.values()].filter((p) => !spieltagStand[p.nr - 1]?.gespielt).reduce((s, p) => s + p.maxPunkte, 0), [plan, spieltagStand]);
  const grenzen = useMemo(() => aufAbGrenzen(modell.groesse || ligaGroesse, aufstiegPlayoff), [modell.groesse, ligaGroesse, aufstiegPlayoff]);
  const linie = kampfLinie(ligaNr, grenzen, aufstiegPlayoff);
  const rivalen = useMemo(() => new Set(rivalTeamIds ?? []), [rivalTeamIds]);

  const ctx = useMemo<SaisonKontext>(
    () => ({
      liga: ligaNr,
      modell,
      grenzen,
      mitPlayoff: aufstiegPlayoff,
      linie,
      saisonText: saisonAnzeige(selectedSeasonLabel),
      gesamt: gesamtSpieltage,
      gespielt,
      naechster,
      plan,
      restPunkte,
      disziplin,
      manager,
      rivalen,
      formSinnvoll,
      onOpenTeam: oeffneTeam,
      waehle: waehleTeam,
    }),
    [ligaNr, modell, grenzen, aufstiegPlayoff, linie, selectedSeasonLabel, gesamtSpieltage, gespielt, naechster, plan, restPunkte, disziplin, manager, rivalen, formSinnvoll, oeffneTeam, waehleTeam],
  );

  // Gewähltes Team der rechten Spalte: angeklickt, sonst das eigene in seiner Liga, sonst die Spitze der gezeigten Liga.
  const eigeneInAktiverLiga = eigene ? modell.nachId.get(eigene.teamId) ?? null : null;
  const gewaehlt = (kartenTeamId ? modell.nachId.get(kartenTeamId) : null) ?? eigeneInAktiverLiga ?? modell.teams.at(0) ?? null;
  const paarungen = useMemo<Paarung[]>(
    () => (naechster ? findeSpieltagsFixtures(weltQuelle, naechster.matchdayId).flatMap((f): Paarung[] => (modell.nachId.has(f.homeTeamId) && modell.nachId.has(f.awayTeamId) ? [[f.homeTeamId, f.awayTeamId]] : [])) : []),
    [naechster, weltQuelle, modell],
  );
  const naechsteDisziplinen = useMemo(() => new Set(naechster?.disziplinen.map((d) => d.id) ?? []), [naechster]);

  // Die Kachel „dein Team“ rechnet mit DEINER Liga, auch wenn gerade die andere offen ist.
  const eigenesKachel = useMemo(() => {
    if (!eigene) return null;
    const nr: 1 | 2 = eigene.leagueTier === "liga2" ? 2 : 1;
    const m = modelle[hatLiga ? nr : 1];
    const team = m.nachId.get(eigene.teamId);
    if (!team) return null;
    const l = kampfLinie(nr, aufAbGrenzen(m.groesse, aufstiegPlayoff), aufstiegPlayoff);
    return { team, liga: nr, linie: l, fuehrer: m.teams.at(0) ?? null, linienTeam: m.teams[team.platz <= l ? l : l - 1] ?? null };
  }, [eigene, modelle, hatLiga, aufstiegPlayoff]);

  const formPunkteVon = useCallback(
    (teamId: string) => {
      const e = teamFormCardBonusByTeamId?.get(teamId);
      return e && e.poolCards > 0 ? e : null;
    },
    [teamFormCardBonusByTeamId],
  );
  const extra = useMemo<TabellenExtra>(
    () => ({
      bilanz: teamBilanzByTeamId ?? undefined,
      formkarten: formPunkteVon,
      strafe: (teamId: string) => teamFormCardStrafeByTeamId?.get(teamId) ?? null,
      bereichDisziplinen: BEREICH_DISZIPLINEN,
      // Nach dem Saisonende steht an der Zeile, was aus dem Platz wird (bzw. was das Playoff entschieden hat).
      endMarke: (team: Team) => {
        const z = team.zeile;
        if (!isSeasonEnded || isArchived || !z.leagueTier) return null;
        const zone = bestimmeZone(z.leagueTier, z.rank, ligaGroesse, aufstiegPlayoff);
        const duell = zone === "playoff" ? playoffDuelle?.find((d) => d.liga1TeamId === z.teamId || d.liga2TeamId === z.teamId) : undefined;
        const wort = duell
          ? z.leagueTier === "liga1"
            ? duell.siegerTeamId === z.teamId ? "Bleibt" : "Abstieg"
            : duell.siegerTeamId === z.teamId ? "Aufstieg" : "Bleibt"
          : zone ? ZONEN_MARKE_ENDE[zone] : null;
        return wort ? <span className={`ssn-mk${wort === "Abstieg" ? " ab" : wort === "Aufstieg" || wort === "Meister" ? " gut" : ""}`}>{wort}</span> : null;
      },
    }),
    [teamBilanzByTeamId, formPunkteVon, teamFormCardStrafeByTeamId, isSeasonEnded, isArchived, ligaGroesse, aufstiegPlayoff, playoffDuelle],
  );

  const teamKurz = (id: string) => standingsRows.find((z) => z.teamId === id);
  const duellSatz = (teamId: string) => (isSeasonEnded || isArchived ? playoffSatz(teamId, playoffDuelle) : null);

  /* ------------------------------ Playoff-Stand ------------------------------ */
  // Gespielte Duelle oder die laufende Serie, sonst (laufende Saison mit Playoff-Regel) die Paarungen nach heutigem Stand.
  const playoffPaarungen = playoffDuelle && playoffDuelle.length > 0
    ? playoffPaarungenAusErgebnis(playoffDuelle)
    : playoffSerie && playoffSerie.length > 0
    ? playoffSerie.map((d) => ({ nr: d.nr, liga1TeamId: d.liga1TeamId, liga1Rang: d.liga1Rang, liga2TeamId: d.liga2TeamId, liga2Rang: d.liga2Rang, ergebnis: null }))
    : aufstiegPlayoff && !isArchived && hatLiga && hatWertung
      ? playoffPaarungenNachTabelle(standingsRows, ligaGroesse)
      : [];
  // Das große Playoff-Feld steht rechts, sobald es etwas zu spielen oder zu zeigen gibt; vorher genügt der Knopf „Playoff heute“ im Kopf der Ansicht.
  const playoffOben = !fremd && playoffPaarungen.length > 0 && Boolean(playoffDuelle?.length || playoffSerie?.length || isSeasonEnded || !naechster);
  const playoffVorschau = playoffOben ? [] : playoffPaarungen.map((d) => `${teamKurz(d.liga1TeamId)?.teamName ?? d.liga1TeamId} (${d.liga1Rang}.) gegen ${teamKurz(d.liga2TeamId)?.teamName ?? d.liga2TeamId} (${d.liga2Rang}. Liga 2)`);
  // Zu einer archivierten Saison passt der heutige Stand nicht.
  const playoffKnopf = !isArchived && playoffVorschau.length > 0 ? (
    <Tz className="ssn-schild" inhalt={<TipInhalt titel="Playoff nach heutigem Stand" zeilen={playoffVorschau.map((t, i) => ({ l: `Duell ${i + 1}`, w: t }))} fuss="Best of 3 nach dem letzten Spieltag." />} ausrichtung="rechts">
      Playoff heute
    </Tz>
  ) : null;

  /* ------------------------------ Tabelle ------------------------------ */
  const tabelle = (
    <section className="bl-tafel ssn-tafel-liste" {...tastenListe('[data-testid="ssm-zeile"]', { haupt: true })}>
      <header>
        <h2>{hatLiga ? `Liga ${ligaNr}` : "Tabelle"}</h2>
        <small>{erwartet ? "Prognose zum Saisonende, nicht gebucht" : gespielt === 0 ? "Startplätze aus dem Endstand der Vorsaison" : `Tabelle nach Spieltag ${gespielt} von ${gesamtSpieltage}`}</small>
        {playoffKnopf}
        {onOpenRanks ? <button type="button" className="ssn-mehr" onClick={onOpenRanks}>Ranks ›</button> : null}
        {onOpenPrize ? <button type="button" className="ssn-mehr" onClick={onOpenPrize}>Sponsoren ›</button> : null}
        {erwartetMoeglich ? (
          <div className="bl-chips" role="group" aria-label="Stand der Tabelle">
            <em>Stand</em>
            {([["jetzt", "Jetzt"], ["erwartet", "Erwartet"]] as const).map(([id, text]) => (
              <button type="button" key={id} className={(erwartet ? "erwartet" : "jetzt") === id ? "an" : ""} aria-pressed={(erwartet ? "erwartet" : "jetzt") === id} onClick={() => setStand(id)} data-testid={`ssm-stand-${id}`}
                data-bc-tip={id === "erwartet" ? "Prognose:\nSiegchance aus dem Rang-Abstand\ndazu die bisherige Ausbeute\ngleiche Rechnung wie „Dein Weg“" : undefined}>{text}</button>
            ))}
          </div>
        ) : null}
        <div className="bl-chips" role="group" aria-label="Spaltensatz" hidden={erwartet}>
          <em>Ansicht</em>
          {([["sport", "Sport"], ["verein", "Verein"]] as const).map(([id, text]) => (
            <button type="button" key={id} className={satz === id ? "an" : ""} aria-pressed={satz === id} onClick={() => setSatz(id)}>{text}</button>
          ))}
        </div>
      </header>
      {!hatWertung && !isSeasonEnded ? <div className="bl-leg" data-testid="ssm-leer">Noch keine Wertung in dieser Saison. Die Reihenfolge sind die Startplätze aus dem Endstand der Vorsaison.</div> : null}
      {erwartet ? (
        <Erwartet ctx={ctx} gameState={weltQuelle!} saveId={saveId} ownTeamId={ownTeamId} uebersichtFuer={spieltage!.getUebersicht} wahlId={gewaehlt?.id ?? null} />
      ) : (
        <Tabelle ctx={ctx} extra={extra} ansicht={satz} wahlId={gewaehlt?.id ?? null} />
      )}
    </section>
  );

  const staerkeInLiga = useCallback(
    (teamId: string, catalogId: string): number | null => {
      const gruppe = ligaDerZeile(standingsRows.find((z) => z.teamId === teamId) ?? null);
      const werte = gruppe
        .map((z) => ({ id: z.teamId, r: teamStrengthRankByTeamId?.get(z.teamId)?.[catalogId] }))
        .filter((e): e is { id: string; r: number } => e.r != null && Number.isFinite(e.r) && e.r > 0)
        .sort((a, b) => a.r - b.r);
      const index = werte.findIndex((e) => e.id === teamId);
      return index < 0 ? null : index + 1;
    },
    [ligaDerZeile, standingsRows, teamStrengthRankByTeamId],
  );

  /* ------------------------------ Matrix ------------------------------ */
  const teamNameVon = (id: string) => standingsRows.find((z) => z.teamId === id)?.teamName ?? id;
  const matrixSchluessel = SEASON_DISCIPLINE_AREA_GROUPS_IN_STANDARD_ORDER.flatMap((g) => g.keys);
  const matrixZeilen = useMemo(() => {
    const basis = zeilenFuer(aktiveLiga);
    if (!matrixSort) return basis;
    const faktor = matrixAuf ? -1 : 1;
    if (matrixSort === "__team") return [...basis].sort((a, b) => a.teamName.localeCompare(b.teamName, "de") * -faktor);
    if (matrixSort === "__pkt") return [...basis].sort((a, b) => ((b.points ?? -1) - (a.points ?? -1)) * faktor || (a.rank ?? 999) - (b.rank ?? 999));
    const key = matrixSort as SeasonDisciplineKey;
    return [...basis].sort((a, b) => ((disziplinWert(b, key) ?? -1) - (disziplinWert(a, key) ?? -1)) * faktor || (a.rank ?? 999) - (b.rank ?? 999));
  }, [zeilenFuer, aktiveLiga, matrixSort, matrixAuf, disziplinWert]);
  const matrixSpalten = useMemo(() => {
    const m: Partial<Record<SeasonDisciplineKey, Array<number | null | undefined>>> = {};
    const basis = zeilenFuer(aktiveLiga);
    for (const key of matrixSchluessel) m[key] = basis.map((z) => disziplinWert(z, key));
    return m;
  }, [zeilenFuer, aktiveLiga, matrixSchluessel, disziplinWert]);

  // Platz je Disziplin in der angezeigten Liga (Gleichstand teilt den schlechteren Platz, wie bei POW/SPE/MEN/SOC).
  const matrixRaenge = useMemo(() => {
    const basis = zeilenFuer(aktiveLiga);
    const r: Partial<Record<SeasonDisciplineKey, Map<string, number>>> = {};
    for (const key of matrixSchluessel) r[key] = wertRaenge(basis, (z) => z.teamId, (z) => disziplinWert(z, key));
    return r;
  }, [zeilenFuer, aktiveLiga, matrixSchluessel, disziplinWert]);

  const matrix = (
    <BcPanel
      className="ssm-tafel"
      titel="Disziplin-Matrix"
      aktionen={<>
        {playoffKnopf}
        <BcSeg ariaLabel="Matrix-Modus" wert={matrixModus} onWahl={setMatrixModus} optionen={[
          { id: "punkte", label: "Punkte", titel: "Punkte je Disziplin, Farbe nach Platz in der Liga" },
          { id: "staerke", label: "Kaderstärke", titel: "Rang der Kaderstärke in der Liga (reine Kader, nicht der Saisonverlauf)" },
        ]} />
      </>}
      bodyClassName="ssm-matrix-wrap"
    >
      <div className="ssm-matrix-legende" aria-hidden>
        {duellMatrix && matrixModus === "punkte" ? (
          <>
            <span>Duellpunkte · {siegRegelKurz()} · Remis 1 · Niederlage 0{staffelInMatrix > 0 ? ` · Staffel mit der ganzen Liga ${staffelLeiterSpanne(staffelInMatrix) ?? ""} nach Platz`.replace("  ", " ") : ""} — Anteil der möglichen</span>
            <i className="ssm-stufe-4">alle</i><i className="ssm-stufe-3">mehr als die Hälfte</i><i className="ssm-stufe-2">Hälfte</i><i className="ssm-stufe-1">weniger</i><i className="ssm-stufe-0">keine</i>
          </>
        ) : (
          <>
            <span>Platz in der Liga</span>
            <i className="ssm-stufe-4">Spitze</i><i className="ssm-stufe-3">gut</i><i className="ssm-stufe-2">Mitte</i><i className="ssm-stufe-1">schwach</i><i className="ssm-stufe-0">Schluss</i>
          </>
        )}
        {naechsteDisziplinen.size > 0 ? <em className="ssm-matrix-legende__naechst">am nächsten Spieltag</em> : null}
        <span className="ssm-matrix-legende__leer">· = noch nicht gespielt</span>
        {matrixModus === "punkte" ? <span className="ssm-matrix-legende__leer">kleine Zahl = Ligaplatz in der Disziplin</span> : null}
      </div>
      <div className="ssm-matrix-feld">
      <table className={`ssm-matrix${matrixZeilen.length > 16 ? " ssm-matrix--dicht" : ""}`} data-testid="ssm-matrix">
        <thead>
          <tr>
            <th className="ssm-matrix__team">
              <button type="button" className={matrixSort === "__team" ? "is-an" : undefined} onClick={() => klickMatrix("__team", true)} data-bc-tip="Nach Teamname sortieren, nochmal klicken dreht die Richtung">
                Team{matrixSort === "__team" ? (matrixAuf ? " ▴" : " ▾") : ""}
              </button>
            </th>
            {SEASON_DISCIPLINE_AREA_GROUPS_IN_STANDARD_ORDER.map((g, gi) => (
              <Fragment key={g.id}>
                {gi > 0 ? <th className="ssm-matrix__luecke" aria-hidden /> : null}
                <th colSpan={g.keys.length} className={`ssm-matrix__bereich ssm-bereich-${g.id}`}>{AREA_LABEL[g.id]}</th>
              </Fragment>
            ))}
            <th className="ssm-matrix__luecke" aria-hidden />
            <th>
              <button type="button" className={matrixSort === "__pkt" ? "is-an" : undefined} onClick={() => klickMatrix("__pkt")} data-bc-tip="Nach Punkten sortieren, nochmal klicken dreht die Richtung">
                Pkt{matrixSort === "__pkt" ? (matrixAuf ? " ▴" : " ▾") : ""}
              </button>
            </th>
          </tr>
          <tr>
            <th className="ssm-matrix__team" />
            {SEASON_DISCIPLINE_AREA_GROUPS_IN_STANDARD_ORDER.map((g, gi) => (
              <Fragment key={g.id}>
                {gi > 0 ? <th className="ssm-matrix__luecke" aria-hidden /> : null}
                {g.keys.map((key) => (
                  <th key={key} className={`ssm-matrix__diszi ssm-bereich-${g.id}${naechsteDisziplinen.has(SEASON_DISCIPLINE_KEY_TO_CATALOG_ID[key]) ? " is-naechster" : ""}`}>
                    <button type="button" className={matrixSort === key ? "is-an" : undefined} onClick={() => klickMatrix(key)} data-bc-tip="Nach dieser Disziplin sortieren, nochmal klicken dreht die Richtung">
                      <span style={{ display: "inline-flex", flexDirection: "column", alignItems: "center", gap: 2 }}><DisziplinIkon disciplineId={SEASON_DISCIPLINE_KEY_TO_CATALOG_ID[key]} label={SEASON_DISCIPLINE_LABELS[key]} size="1.5em" rand="0" />{SEASON_DISCIPLINE_LABELS[key]}{matrixSort === key ? (matrixAuf ? " ▴" : " ▾") : ""}</span>
                    </button>
                  </th>
                ))}
              </Fragment>
            ))}
            <th className="ssm-matrix__luecke" aria-hidden />
            <th />
          </tr>
        </thead>
        <tbody>
          {matrixZeilen.map((z) => (
            <tr key={z.teamId} className={z.isSelected ? "is-eigene" : undefined}>
              <th className="ssm-matrix__team">
                <button type="button" onClick={() => waehleTeam(z.teamId)}>
                  <TeamLink id={z.teamId} als="span"><Wappen zeile={z} /></TeamLink> <span className="ssm-team__kz">{z.teamCode}</span> <PassendText as="span" className="ssm-team__name" mindest={0.7}><NamenLink als="span" onOpen={() => onOpenTeam(z.teamId)} titel={`${z.teamName} · Teamprofil öffnen`} testId="ssm-matrix-team-name">{z.teamName}</NamenLink></PassendText>
                </button>
              </th>
              {SEASON_DISCIPLINE_AREA_GROUPS_IN_STANDARD_ORDER.map((g, gi) => (
                <Fragment key={g.id}>
                  {gi > 0 ? <td className="ssm-matrix__luecke" aria-hidden /> : null}
                  {g.keys.map((key) => {
                    if (matrixModus === "punkte") {
                      if (duellMatrix) {
                        const zelle = duellZelle(z.teamId, key);
                        const stufe = anteilStufe(zelle);
                        return (
                          <td key={key} className={`bc-t ssm-zelle${stufe == null ? "" : ` ssm-stufe-${stufe}`}`} data-bc-tip={zelle ? [`${SEASON_DISCIPLINE_LABELS[key]}: ${formatPunkte(zelle.punkte)} von ${formatPunkte(zelle.moeglich)} möglichen Punkten · Platz ${matrixRaenge[key]?.get(z.teamId) ?? "–"} in der Liga`, ...zelle.einsaetze.map((e) => einsatzZeile(e, teamNameVon))].join("\n") : `${SEASON_DISCIPLINE_LABELS[key]}: noch nicht gespielt`}>
                            {zelle ? <>{formatPunkte(zelle.punkte)}<sup className="ssm-zelle__rang" data-testid="ssm-zelle-rang">{matrixRaenge[key]?.get(z.teamId) ?? ""}</sup></> : "·"}
                          </td>
                        );
                      }
                      const w = z.disciplineValues[key];
                      const stufe = matrixStufe(w, matrixSpalten[key] ?? []);
                      return <td key={key} className={`bc-t ssm-zelle${stufe == null ? "" : ` ssm-stufe-${stufe}`}`} data-bc-tip={w == null ? undefined : `${SEASON_DISCIPLINE_LABELS[key]}: ${zahl(w)} PP · Platz ${matrixRaenge[key]?.get(z.teamId) ?? "–"} in der Liga`}>{w == null ? "·" : <>{zahl(w)}<sup className="ssm-zelle__rang" data-testid="ssm-zelle-rang">{matrixRaenge[key]?.get(z.teamId) ?? ""}</sup></>}</td>;
                    }
                    const r = staerkeInLiga(z.teamId, SEASON_DISCIPLINE_KEY_TO_CATALOG_ID[key]);
                    const stufe = rangStufe(r, zeilenFuer(aktiveLiga).length);
                    return <td key={key} className={`bc-t ssm-zelle${stufe == null ? "" : ` ssm-stufe-${stufe}`}`}>{r ?? "·"}</td>;
                  })}
                </Fragment>
              ))}
              <td className="ssm-matrix__luecke" aria-hidden />
              <td className="bc-t ssm-matrix__summe"><strong>{zahl(z.points)}</strong></td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </BcPanel>
  );

  /* ------------------------------ Verlauf ------------------------------ */
  const verlaufsDaten = useMemo(() => (verlauf ? baueVerlaufsLinien(verlauf, zeilenFuer(aktiveLiga)) : null), [verlauf, zeilenFuer, aktiveLiga]);
  const verlaufAnsicht = (() => {
    if (!verlaufsDaten || verlaufsDaten.tage.length === 0) {
      return (
        <BcPanel className="ssm-tafel" titel="Saisonverlauf" aktionen={playoffKnopf}>
          <div className="ssm-leer" data-testid="ssm-verlauf-leer">Noch kein Spieltag gewertet — der Verlauf beginnt nach Spieltag 1.</div>
        </BcPanel>
      );
    }
    const feld = Math.max(verlaufsDaten.linien.length, 2);
    const grenzen = aufAbGrenzen(feld, aufstiegPlayoff);
    const zonen: Parameters<typeof Verlauf>[0]["zonen"] =
      aktiveLiga === "liga2"
        ? [{ art: "aufstieg", von: 1, bis: grenzen.aufstiegBis }, ...(aufstiegPlayoff ? [{ art: "playoff" as const, von: grenzen.aufstiegBis + 1, bis: grenzen.aufstiegChanceBis }] : [])]
        : aktiveLiga === "liga1"
          ? [{ art: "titel", von: 1, bis: 1 }, ...(aufstiegPlayoff ? [{ art: "playoff" as const, von: grenzen.gefahrVon, bis: grenzen.abstiegVon - 1 }] : []), { art: "abstieg", von: grenzen.abstiegVon, bis: feld }]
          : [];
    return (
      <BcPanel
        className="ssm-tafel"
        titel="Saisonverlauf"
        aktionen={<>{playoffKnopf}<BcSeg ariaLabel="Verlauf-Modus" wert={verlaufModus} onWahl={setVerlaufModus} optionen={[{ id: "rang", label: "Rang", titel: "Platz in der Liga nach jedem Spieltag; bei Punktgleichheit entscheidet der heutige Tabellenrang" }, { id: "punkte", label: "Punkte", titel: "Gesammelte Punkte nach jedem Spieltag" }]} /></>}
        bodyClassName="ssm-verlauf-wrap"
      >
        <Verlauf
          tage={verlaufsDaten.tage}
          linien={verlaufsDaten.linien}
          modus={verlaufModus}
          teamVon={(id) => modell.nachId.get(id) ?? null}
          eigeneId={eigene?.teamId ?? null}
          wahlId={gewaehlt?.id ?? null}
          rivalen={rivalen}
          zonen={zonen}
          onWahl={waehleTeam}
        />
      </BcPanel>
    );
  })();

  /* ------------------------------ Playoff ------------------------------ */
  const playoffBlock = playoffOben ? (
    <SaisonstandPlayoff
      paarungen={playoffPaarungen}
      serie={playoffSerie}
      arena={playoffArena}
      teamVon={(id) => teamKurz(id) ?? null}
      disziplinName={(id) => playoffDisziplinNamen?.[id] ?? KURZ_VON_KATALOG_ID.get(id) ?? id}
      eigeneTeamId={eigene?.teamId ?? null}
      onTeam={waehleTeam}
    />
  ) : null;

  // Die Spielerliste zeigt die laufende Saison; zu einer archivierten passt sie nicht.
  const zeigeTop = Boolean(weltQuelle) && !isArchived;

  /* ------------------------------ Seite ------------------------------ */
  const reiter: Array<{ id: Ansicht; label: string }> = fremd ? [{ id: "tabelle", label: "Tabelle" }] : [{ id: "tabelle", label: "Tabelle" }, { id: "matrix", label: "Disziplin-Matrix" }, { id: "verlauf", label: "Saisonverlauf" }];
  // In einer Auslandswelt gibt es nur die Tabelle (Matrix und Verlauf brauchen Duell-Buchungen, die es nur bei uns gibt).
  const ansichtJetzt: Ansicht = fremd ? "tabelle" : ansicht;
  const ligaReiter: Array<{ id: LigaAnsicht; titel: string }> = hatLiga ? [{ id: "liga1", titel: "Liga 1" }, { id: "liga2", titel: "Liga 2" }] : [];
  const werte = reiterWerte(ctx, eigenesKachel);
  const pause = spieltage?.pause && gespielt === spieltage.pause.nachSpieltag ? " · Pause · Regeneration" : "";
  const stand = isSeasonEnded || (gesamtSpieltage > 0 && gespielt >= gesamtSpieltage) ? "Endstand" : gespielt === 0 ? `vor Spieltag 1 von ${gesamtSpieltage}` : `nach Spieltag ${gespielt} von ${gesamtSpieltage}${pause}`;

  return (
    <div className="bc bl ssn" data-testid="saisonstand-modern" aria-busy={isLoading || undefined}>
      <BcReiterZeile wappen={eigenesKachel?.team.zeile.logoUrl ?? null} wappenAlt={eigenesKachel?.team.zeile.teamName}>
        <div className="ssn-reiter" role="presentation" data-testid="ssn-reiter" {...tastenReiter()}>
          {reiter.map((a) => {
            const w = fremd ? undefined : werte[a.id];
            return (
              <BcReiter key={a.id} testId={`ssn-reiter-${a.id}`} aktiv={ansichtJetzt === a.id} onClick={() => setAnsicht(a.id)} titel={a.label} symbol={<BcIcon name={REITER_SYMBOL[a.id]} />} wert={w?.wert} wertNote={w?.note} hover={w?.hover} />
            );
          })}
        </div>
        {!fremd ? <Kacheln ctx={ctx} /> : null}
      </BcReiterZeile>
      <div className={`bl-seite${fremd ? " bl-seite--voll" : ""}`}>
        {/* Filter gehören in den Inhalt (Chris 02.01.): Liga und Welt. */}
        <div className="ssn-filter">
          {!fremd && hatLiga ? (
            // Ein Umschalter Liga 1 / Liga 2 stellt die ganze Seite um; Teams werden nur innerhalb ihrer Liga verglichen.
            <div className="ssn-liga" data-testid="ssm-liga-wahl" {...tastenReiter()}>
              <div className="bl-zeit" role="group" aria-label="Liga wählen">
                {ligaReiter.map((r) => (
                  <button
                    type="button"
                    key={r.id}
                    className={(aktiveLiga === "liga2" ? "liga2" : "liga1") === r.id ? "an" : ""}
                    aria-pressed={(aktiveLiga === "liga2" ? "liga2" : "liga1") === r.id}
                    onClick={() => {
                      setLiga(r.id);
                      setKartenTeamId(null);
                    }}
                  >
                    {r.titel}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          {kontinente.length > 0 ? <WeltUmschalter kontinente={kontinente} wahl={weltWahl} setze={setzeWeltWahl} /> : null}
          <div className="bl-rest">
            {isArchived || fremd ? <span className="ssn-kopftext"><b>{saisonAnzeige(selectedSeasonLabel)}</b>{isArchived ? " · Archiv" : ""}{gesamtSpieltage > 0 ? ` · ${stand}` : ""}</span> : null}
            {onOpenBestenliste ? <button type="button" className="ssn-sprung" onClick={onOpenBestenliste} data-testid="ssn-bestenliste">Bestenliste ›</button> : null}
          </div>
        </div>
        <div className={`bl-haupt ssn-haupt${ansichtJetzt === "tabelle" ? " ssn-haupt--halb" : ""}`}>
          {fremd && weltQuelle ? (
            <div className="ssn-inhalt">
              <WeltTabelle gameState={weltQuelle} kontinent={fremd} stufe={weltWahl.stufe} saisonText={saisonAnzeige(selectedSeasonLabel)} onOpenTeam={onOpenTeam} />
            </div>
          ) : ansichtJetzt === "matrix" ? (
            <div className="ssn-inhalt">{matrix}</div>
          ) : ansichtJetzt === "verlauf" ? (
            <div className="ssn-inhalt">{verlaufAnsicht}</div>
          ) : (
            tabelle
          )}
          {fremd && weltQuelle ? (
            <aside className="ssn-rechts ssn-rechts--frei wlt-rand" aria-label="Auslandsliga im Überblick" data-testid="welt-rand">
              <WeltBestenliste gameState={weltQuelle} kontinent={fremd} stufe={weltWahl.stufe} titel="Beste Spieler" limit={16} onSpieler={onOpenPlayer} onOpenTeam={onOpenTeam} />
            </aside>
          ) : (
            <aside className={`ssn-rechts${playoffOben ? " ssn-rechts--playoff" : ""}${!playoffOben && !zeigeTop ? " ssn-rechts--ohne-top" : ""}`} aria-label="Beste Spieler, Spieltag und gewähltes Team" {...tastenBereich()}>
              {playoffOben ? (
                playoffBlock
              ) : (
                <>
                  {zeigeTop ? (
                    <TopSpieler ctx={ctx} gameState={weltQuelle!} ownTeamId={ownTeamId ?? eigene?.teamId ?? null} schmal={ansichtJetzt !== "tabelle"} onSpieler={onOpenPlayer} onBestenliste={onOpenBestenliste} />
                  ) : null}
                  <Spieltag ctx={ctx} paarungen={paarungen} wahlId={gewaehlt?.id ?? null} />
                </>
              )}
              {gewaehlt ? <TeamTafel ctx={ctx} team={gewaehlt} duellSatz={duellSatz(gewaehlt.id)} strafe={extra.strafe(gewaehlt.id)} /> : null}
            </aside>
          )}
        </div>
      </div>
      <div className="bc-sr" aria-live="polite">{fremd ? fremd.name : gewaehlt ? `Gewähltes Team: ${gewaehlt.zeile.teamName}` : ""}</div>
    </div>
  );
}
