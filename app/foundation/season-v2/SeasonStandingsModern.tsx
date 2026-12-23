"use client";

/**
 * SAISONSTAND MODERN (18.11.) — der Broadcast-Stil für die echte Tabelle.
 *
 * Vorlage: public/mockups/saisonstand-modern-17-11.html, Entwurf: docs/design/saisonstand-modern-17-11.md.
 * Nimmt dieselben Props wie `SeasonStandingsNewLook` (die klassische Ansicht bleibt per
 * `?saisonstand=klassisch` erreichbar, `lib/season/saisonstand-look.ts`) und erfindet keine Werte:
 * Rang, Punkte, Bilanz, Verhältnis, Geld, Kader, Disziplin-Punkte, Stärke-Rang, Ergebnisse und
 * Matchwinner kommen aus den Props, die der Host ohnehin baut. Neu gerechnet wird nur Anzeige
 * (`lib/season/saisonstand-modern-logik.ts`).
 *
 * Gebaut: A Kern (Kopf mit Liga-Reitern, Tabelle „Sport" und „Verein", Zonen, Form, Sortierung, leerer
 * Zustand, Saisonende), B Teamkarte (Kontextspalte, auf dem Phone ein Blatt), C Spieltage (Ergebnisse,
 * Ansetzungen, Pods), D Disziplin-Matrix, E Saisonverlauf, F „Was auf dem Spiel steht" und Matchwinner.
 * NICHT gebaut (keine Datenquelle oder offen): G Zeitregler, Papierform-Prozent, Rekorde, Spieler-Form.
 */
import { nebelStufe10 } from "@/lib/finance/nebel-kasse-filter";
import { sponsorOhneTvGeld, tvGeldAusPosten, tvGeldVonZeile } from "@/lib/finance/season-end-guv";
import { PassendText } from "@/components/foundation/PassendText";
import { Fragment, useCallback, useEffect, useMemo, useState } from "react";

import { BcHero, BcIcon, BcMarke, BcPanel, BcSeg, BcSheet, BcTable, NamenLink, type BcTableColumn } from "@/components/foundation/broadcast";
import { formatNlMoney } from "@/components/foundation/new-look";
import { Delta } from "@/components/foundation/broadcast/Delta";
import type { SeasonStandingsV2ClientProps, SeasonV2StandingsRow } from "@/app/foundation/season-v2/SeasonStandingsV2Client";
import {
  SEASON_DISCIPLINE_AREA_GROUPS_IN_STANDARD_ORDER,
  SEASON_DISCIPLINE_KEY_TO_CATALOG_ID,
  SEASON_DISCIPLINE_LABELS,
  type SeasonDisciplineAreaId,
  type SeasonDisciplineKey,
} from "@/lib/season/season-discipline-area-groups";
import { RELEGATION_COUNT } from "@/lib/season/league-split";
import { playoffPlaetze } from "@/lib/season/aufstieg-playoff";
import { BILANZ_KOPF, beschreibeBilanz, formatiereBilanz } from "@/lib/standings/standings-bilanz";
import { formatPunkte, staffelLeiterSpanne } from "@/lib/standings/punkte-format";
import {
  abstandZumFuehrer,
  baueVerlaufsLinien,
  bestimmeZone,
  ligaGroesseAusZeilen,
  bewegungText,
  formAusVerlauf,
  formPlaetze,
  kaderStaerkeAnteil,
  rangBand,
  sparklinePunkte,
  waehleShowdownPaarungen,
  wertRaenge,
  istDuellVerlauf,
  lagesatz,
  anteilStufe,
  duellPunkteJeDisziplin,
  einsatzZeile,
  matrixStufe,
  rangStufe,
  type DuellZelle,
  stehtAufDemSpiel,
  tagespunkteMaxJeSpieltag,
  type StehtAufDemSpiel,
  teileNachLiga,
  mitLigaRang,
  bereichsPunkteAusDuellen,
  ZONEN_MARKE_ENDE,
  ZONEN_TEXT,
  type LigaAnsicht,
} from "@/lib/season/saisonstand-modern-logik";
import type { SpieltagsPaarung } from "@/lib/foundation/season-matchday-fixtures-overview";
import { besteFuerTeams } from "@/lib/season/saisonstand-disziplin-beste";
import "./saisonstand-modern.css";
import SaisonstandPlayoff from "@/app/foundation/season-v2/SaisonstandPlayoff";
import { aufAbGrenzen, playoffPaarungenAusErgebnis, playoffPaarungenNachTabelle, playoffSatz } from "@/lib/season/auf-abstieg";
import { DisziplinIkon } from "@/app/foundation/DisciplineIcon";
import { siegRegelKurz } from "@/lib/resolve/drei-punkte";
import { saisonAnzeige } from "@/lib/season/season-label";
import { useWeltWahl } from "@/lib/foundation/welt-wahl";
import { weltGewertetBis, weltKontinente, weltTabelle } from "@/lib/schatten/schatten-anzeige";
import { WeltUmschalter, kontinentEmblem } from "@/app/foundation/welt-ansicht/WeltTeile";
import WeltTabelle from "@/app/foundation/welt-ansicht/WeltTabelle";
import WeltBestenliste from "@/app/foundation/welt-ansicht/WeltBestenliste";
import { tastenBereich, tastenListe, tastenReiter } from "@/lib/foundation/tastatur-fenster";
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";

type Zeile = SeasonV2StandingsRow;
type Ansicht = "tabelle" | "matrix" | "verlauf" | "bestenliste";
type Satz = "sport" | "verein";
type SortKey = "rank" | "team" | "tv" | "verh" | "erg" | "points" | "pow" | "spe" | "men" | "soc" | "kader" | "mw" | "cash" | "sponsor" | "salary" | "gebaeude" | "transfer" | "guv" | "formRest" | "injuries" | "bew" | "sun" | "form" | "abst";

/** Hover der TV-Gelder-Zelle: die Notiz des GuV-Postens (Sockel, Preisgeld, Platz), wo die Posten sichtbar sind; sonst die Kurzerklaerung. */
function tvGeldHinweis(z: SeasonV2StandingsRow): string {
  return tvGeldAusPosten(z.guvPosten)?.note ?? "TV-Gelder der Liga: Sockel plus Preisgeld nach Platz";
}

/** GuV fremder Teams ist nur die Mitte einer 10er-Stufe (`nebelStufe10`): dann zählt und zeigt die Stufe, nie eine genaue Zahl. */
const guvIstStufe = (z: SeasonV2StandingsRow) => z.kasse != null && !z.kasse.exakt;
const mitVorzeichen = (w: number) => (w > 0 ? `+${w}` : w < 0 ? `−${Math.abs(w)}` : "0");

const ZAHL = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1 });
const zahl = (w: number | null | undefined) => (w == null || !Number.isFinite(w) ? "–" : ZAHL.format(w));
const AREA_LABEL: Record<SeasonDisciplineAreaId, string> = { pow: "POW", spe: "SPE", men: "MEN", soc: "SOC" };

function istPhone(): boolean {
  try {
    return window.matchMedia("(max-width: 760px)").matches;
  } catch {
    return false;
  }
}
function usePhone(): boolean {
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const aktualisiere = () => setPhone(istPhone());
    aktualisiere();
    window.addEventListener("resize", aktualisiere);
    return () => window.removeEventListener("resize", aktualisiere);
  }, []);
  return phone;
}

/** Die Hausschrift zeichnet die Ziffer 1 wie ein I („Liga I"): Zahlen in Überschriften setzt die Zifferschrift. */
function HausZahl({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\d+)/).map((teil, i) => (i % 2 === 1 ? <span key={i} className="ssm-ziffer">{teil}</span> : teil))}
    </>
  );
}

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

function Portrait({ url, name, klasse = "ssm-por" }: { url?: string | null; name: string; klasse?: string }) {
  const [fehler, setFehler] = useState(false);
  const kuerzel = name.split(/\s+/).map((t) => t[0] ?? "").join("").slice(0, 2).toUpperCase();
  return (
    <span className={klasse} aria-hidden="true">
      {kuerzel}
      {url && !fehler ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" loading="lazy" decoding="async" onError={() => setFehler(true)} />
      ) : null}
    </span>
  );
}

function kaderTip(zeile: Zeile, feld: "marketValue" | "salary"): string | undefined {
  const liste = (zeile.hoverKader ?? [])
    .filter((s) => s[feld] != null)
    .sort((a, b) => (b[feld] ?? 0) - (a[feld] ?? 0))
    .slice(0, 5);
  if (liste.length === 0) return undefined;
  return liste.map((s) => `${s.name} · ${formatNlMoney(s[feld])}`).join("\n");
}

export type SeasonStandingsModernProps = SeasonStandingsV2ClientProps & { onZurKlassik?: () => void };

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
    teamStrengthRankByTeamId,
    teamStrengthValueByTeamId,
    topPlayers,
    playerRows,
    disciplineLeaders,
    spieltage,
    verlauf,
    matchwinner,
    titleRace,
    onOpenTeam,
    onOpenPlayer,
    onOpenRanks,
    onOpenPrize,
    onZurKlassik,
    weltQuelle,
    isLoading = false,
  } = props;

  const phone = usePhone();
  // Liga-Rang statt Gesamtrang (siehe `mitLigaRang`); der Rest der Ansicht rechnet mit Platz 1–16 je Liga.
  const standingsRows = useMemo(() => mitLigaRang(standingsRowsRoh), [standingsRowsRoh]);
  // Teams je Liga (16 im bisherigen Spiel, 20 im Liga-Format 40) aus den Zeilen, nie als feste Zahl.
  const ligaGroesse = useMemo(() => ligaGroesseAusZeilen(standingsRows), [standingsRows]);
  const eigene = useMemo(() => standingsRows.find((z) => z.isSelected) ?? null, [standingsRows]);
  const hatLiga = useMemo(() => standingsRows.some((z) => z.leagueTier != null), [standingsRows]);
  const hatWertung = useMemo(() => standingsRows.some((z) => z.points != null && Number.isFinite(z.points)), [standingsRows]);
  const hatVerhaeltnis = useMemo(() => standingsRows.some((z) => z.verhaeltnis != null), [standingsRows]);
  const hatSeitenstand = useMemo(() => standingsRows.some((z) => z.erzielt != null && z.kassiert != null), [standingsRows]);
  const nachLiga = useMemo(() => teileNachLiga(standingsRows), [standingsRows]);

  const [ansicht, setAnsicht] = useSeitenStand<Ansicht>("saisonstand:ansicht", "tabelle");
  // Welt-Auswahl (20.12., nur Anzeige): die eigene Olympiade oder einer der vier Auslandskontinente; dieselbe Wahl gilt in Spielplan und Bestenliste.
  const [weltWahl, setzeWeltWahl] = useWeltWahl();
  const kontinente = useMemo(() => (weltQuelle ? weltKontinente(weltQuelle) : []), [weltQuelle]);
  const fremd = kontinente.find((k) => k.id === weltWahl.welt) ?? null;
  const [liga, setLiga] = useState<LigaAnsicht | null>(null);
  const [satz, setSatz] = useState<Satz>("sport");
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "rank", dir: "asc" });
  const [kartenTeamId, setKartenTeamId] = useState<string | null>(null);
  const [blattOffen, setBlattOffen] = useState(false);
  const [matrixModus, setMatrixModus] = useState<"punkte" | "staerke">("punkte");
  const [matrixSort, setMatrixSort] = useState<string | null>(null);
  /** Richtung der Matrix-Sortierung; ein zweiter Klick auf dieselbe Spalte dreht (statt die Sortierung aufzuheben). */
  const [matrixAuf, setMatrixAuf] = useState(false);
  const klickMatrix = (key: string, startAuf = false) => {
    if (matrixSort === key) setMatrixAuf((a) => !a);
    else {
      setMatrixSort(key);
      setMatrixAuf(startAuf);
    }
  };
  const [verlaufModus, setVerlaufModus] = useState<"rang" | "punkte">("rang");

  // Die Liga des eigenen Teams ist der Einstieg; ohne Liga-Zuordnung gibt es nur „gesamt".
  const aktiveLiga: LigaAnsicht = !hatLiga ? "gesamt" : (liga ?? (eigene?.leagueTier === "liga2" ? "liga2" : eigene?.leagueTier === "liga1" ? "liga1" : "liga1"));

  const zeigeLiga = (l: "liga1" | "liga2") => aktiveLiga === "gesamt" || aktiveLiga === l;
  /** In der Gesamtansicht nennt die Legende die Liga, in einer Ligaansicht ist sie klar. */
  const ligaVor = (l: 1 | 2) => (aktiveLiga === "gesamt" ? `Liga ${l}, ` : "");
  // Teamkarte und Kopf folgen der gewählten Liga: das eigene Team nur in seiner Liga, sonst die Spitze der gewählten Liga.
  const ligaSpitze = useMemo(
    () => (hatLiga && aktiveLiga !== "gesamt" ? standingsRows.filter((z) => z.leagueTier === aktiveLiga).sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99))[0] ?? null : null),
    [standingsRows, hatLiga, aktiveLiga],
  );
  const eigeneInAktiverLiga = !eigene || aktiveLiga === "gesamt" || !hatLiga || eigene.leagueTier === aktiveLiga;
  const kartenTeam = useMemo(() => {
    const gewaehlt = kartenTeamId ? standingsRows.find((z) => z.teamId === kartenTeamId) : null;
    if (gewaehlt && (aktiveLiga === "gesamt" || !hatLiga || gewaehlt.leagueTier === aktiveLiga)) return gewaehlt;
    return (eigeneInAktiverLiga ? eigene : ligaSpitze) ?? eigene ?? standingsRows[0] ?? null;
  }, [standingsRows, kartenTeamId, eigene, aktiveLiga, hatLiga, eigeneInAktiverLiga, ligaSpitze]);

  const spieltagListe = useMemo(() => (spieltage?.verfuegbar ? spieltage.matchdayOptions : []), [spieltage]);
  const naechsterSpieltag = useMemo(() => spieltagListe.find((o) => !o.gespielt) ?? null, [spieltagListe]);
  /*
   * Duellpunkte je Disziplin (2/1/0, Vierergruppe 2-1-0-0) — das, was in die Tabelle eingeht. Nur
   * Alt-Saves ohne Duell-Spielplan zeigen weiter die Leistungspunkte (PPs) aus dem Punkte-Ledger.
   */
  const duellMatrix = useMemo(() => {
    if (!spieltage?.verfuegbar) return null;
    const gespielte = spieltage.matchdayOptions.filter((o) => o.gespielt);
    return duellPunkteJeDisziplin(gespielte.map((o) => spieltage.getUebersicht(o.id)));
  }, [spieltage]);
  // EINE Übersicht des nächsten Spieltags für Kopf, Matrix-Markierung, „Nä."-Spalte und Showdown.
  const naechsteUebersicht = useMemo(
    () => (spieltage?.verfuegbar && naechsterSpieltag ? spieltage.getUebersicht(naechsterSpieltag.id) : null),
    [spieltage, naechsterSpieltag],
  );
  const naechsteDisziplinen = useMemo(() => {
    const ids = new Set<string>();
    const u = naechsteUebersicht;
    if (!u) return ids;
    for (const p of u?.paarungen ?? []) for (const d of p.disziplinen) ids.add(d.disciplineId);
    for (const pod of u?.miniDmPods ?? []) ids.add(pod.disciplineId);
    return ids;
  }, [naechsteUebersicht]);
  /** Gegner im nächsten Spieltag je Team (Spalte „Nä."). */
  const gegnerVon = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of naechsteUebersicht?.paarungen ?? []) {
      m.set(p.homeTeamId, p.awayTeamId);
      m.set(p.awayTeamId, p.homeTeamId);
    }
    return m;
  }, [naechsteUebersicht]);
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

  /** Bereichspunkte (POW/SPE/MEN/SOC): im Duell-Modus die Duellpunkte der Disziplinen des Bereichs (wie Matrix und Teamkarte), sonst der Wert der Zeile. */
  const bereichWert = useCallback(
    (z: Zeile, id: SeasonDisciplineAreaId): number | null => {
      if (!duellMatrix) return z[id] ?? null;
      const gruppe = SEASON_DISCIPLINE_AREA_GROUPS_IN_STANDARD_ORDER.find((g) => g.id === id);
      return bereichsPunkteAusDuellen(duellMatrix, z.teamId, (gruppe?.keys ?? []).map((k) => SEASON_DISCIPLINE_KEY_TO_CATALOG_ID[k]));
    },
    [duellMatrix],
  );

  const gespielteAnzahl = verlauf ? verlauf.spieltage.filter((t) => t.played).length : spieltagListe.filter((o) => o.gespielt).length;
  // Das Feld-Rennen-Ledger kennt nur GEWERTETE Spieltage (`getMatchdaySummaryOptions`), die Spieltags-
  // Liste alle der Saison — sonst stünde mitten in der Saison „Endstand" und „Noch 0 Spieltage".
  const gesamtSpieltage = Math.max(spieltagListe.length, verlauf ? verlauf.spieltage.length : 0);

  // Nur für den Kopf: der nächste Gegner des eigenen Teams. Eine Übersicht, nicht zwanzig.
  const naechsterGegner = useMemo(() => {
    if (!naechsterSpieltag || !eigene) return null;
    const u = naechsteUebersicht;
    const paarung = u?.paarungen.find((p) => p.homeTeamId === eigene.teamId || p.awayTeamId === eigene.teamId);
    if (!paarung) return null;
    const gegnerId = paarung.homeTeamId === eigene.teamId ? paarung.awayTeamId : paarung.homeTeamId;
    return { zeile: standingsRows.find((z) => z.teamId === gegnerId) ?? null, label: naechsterSpieltag.label };
  }, [naechsterSpieltag, naechsteUebersicht, eigene, standingsRows]);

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

  // Höchste Tagespunkte je Spieltag laut Punkte-Regel des Spielstands: Grenze der Form und „bis N Pkt“.
  const maxJeSpieltag = useMemo(() => (weltQuelle ? tagespunkteMaxJeSpieltag(weltQuelle) : []), [weltQuelle]);
  const formSinnvoll = useMemo(() => istDuellVerlauf(verlauf, maxJeSpieltag), [verlauf, maxJeSpieltag]);
  const formVon = useCallback((teamId: string) => (formSinnvoll ? formAusVerlauf(verlauf?.byTeamId[teamId]) : []), [verlauf, formSinnvoll]);
  /** Formpunkte (Karten-Tank) je Team: gezeigt = gebucht, gleiche Quelle wie die Klassik-Ansicht (`buildSeasonFormCardBonusByTeamId`). */
  const formPunkteVon = useCallback(
    (teamId: string) => {
      const e = teamFormCardBonusByTeamId?.get(teamId);
      return e && e.poolCards > 0 ? e : null;
    },
    [teamFormCardBonusByTeamId],
  );
  const hatFormPunkte = useMemo(() => standingsRows.some((z) => formPunkteVon(z.teamId) != null), [standingsRows, formPunkteVon]);

  const sichtbareZeilen = useMemo(() => {
    const basis = zeilenFuer(aktiveLiga);
    if (sort.key === "rank" && sort.dir === "asc") return basis;
    const wert = (z: Zeile): number | string => {
      switch (sort.key) {
        case "rank": return z.rank ?? Number.POSITIVE_INFINITY;
        case "team": return z.teamName;
        case "verh": return z.verhaeltnis ?? Number.NEGATIVE_INFINITY;
        case "erg": return z.erzielt ?? Number.NEGATIVE_INFINITY;
        case "points": return z.points ?? Number.NEGATIVE_INFINITY;
        case "pow": case "spe": case "men": case "soc": return bereichWert(z, sort.key) ?? Number.NEGATIVE_INFINITY;
        case "kader": return z.rosterCount;
        case "mw": return z.marketValueTotal ?? Number.NEGATIVE_INFINITY;
        case "cash": return z.kasse?.sortWert ?? Number.NEGATIVE_INFINITY;
        case "tv": return tvGeldVonZeile(z) ?? Number.NEGATIVE_INFINITY;
        case "sponsor": return sponsorOhneTvGeld(z.sponsorTotal, tvGeldVonZeile(z)) ?? Number.NEGATIVE_INFINITY;
        case "salary": return z.salaryTotal ?? Number.NEGATIVE_INFINITY;
        case "gebaeude": return z.buildingCost ?? Number.NEGATIVE_INFINITY;
        case "transfer": return z.transferNet ?? Number.NEGATIVE_INFINITY;
        case "guv": return z.guv == null ? Number.NEGATIVE_INFINITY : guvIstStufe(z) ? nebelStufe10(z.guv) : z.guv;
        case "formRest": return formPunkteVon(z.teamId)?.remainingPositive ?? Number.NEGATIVE_INFINITY;
        // Verletzungen: weniger ist besser (Rang 1 = bester), deshalb als negativer Wert; „nicht gezählt" ganz nach hinten.
        case "injuries": return z.injuries != null && Number.isFinite(z.injuries) ? -z.injuries : Number.NEGATIVE_INFINITY;
        // ± = Platzbewegung zum Spieltag davor; 3P-2P-U-N nach 3P-Siegen, dann Unentschieden; Form = Punkte der letzten Spieltage.
        case "bew": return z.fieldRaceRankDelta ?? Number.NEGATIVE_INFINITY;
        case "sun": {
          const b = teamBilanzByTeamId?.get(z.teamId);
          return b ? (b.siege3 ?? 0) * 1000000 + (b.siege - (b.siege3 ?? 0)) * 1000 + b.unentschieden : Number.NEGATIVE_INFINITY;
        }
        case "form": {
          const f = formVon(z.teamId);
          return f.length > 0 ? f.reduce((x, e) => x + e.punkte, 0) : Number.NEGATIVE_INFINITY;
        }
        // Abstand zum Tabellenführer: kleiner ist besser, deshalb als negativer Wert (absteigend = knapp vorn zuerst).
        case "abst": {
          if (z.points == null) return Number.NEGATIVE_INFINITY;
          return -(abstandZumFuehrer(z, ligaDerZeile(z)) ?? 0);
        }
      }
    };
    const faktor = sort.dir === "asc" ? 1 : -1;
    return [...basis].sort((a, b) => {
      const x = wert(a);
      const y = wert(b);
      const d = typeof x === "string" || typeof y === "string" ? String(x).localeCompare(String(y), "de-DE") : (x as number) - (y as number);
      return d !== 0 ? d * faktor : (a.rank ?? 999) - (b.rank ?? 999);
    });
  }, [zeilenFuer, aktiveLiga, sort, bereichWert, formPunkteVon, formVon, teamBilanzByTeamId, ligaDerZeile]);

  const klickSort = (key: SortKey, standardRichtung: "asc" | "desc" = "desc") =>
    setSort((alt) => (alt.key === key ? { key, dir: alt.dir === "asc" ? "desc" : "asc" } : { key, dir: standardRichtung }));

  // Platzentwicklung je Team (Rang innerhalb der eigenen Liga je GEWERTETEM Spieltag) für die Sparkline.
  const linienJeTeam = useMemo(() => {
    if (!verlauf) return new Map<string, Array<number | null>>();
    return new Map(baueVerlaufsLinien(verlauf, standingsRows).linien.map((l) => [l.teamId, l.raenge] as const));
  }, [verlauf, standingsRows]);
  const hatSparkline = useMemo(() => [...linienJeTeam.values()].some((r) => r.filter((x) => x != null).length >= 2), [linienJeTeam]);
  const hatGegner = gegnerVon.size > 0;
  // TV-Gelder (Ligageld): eigene Spalte nur, wenn die GuV den Posten fuehrt; "Sponsoren" zeigt dann den Rest (Summe bleibt gleich).
  const hatTvGeld = useMemo(() => standingsRows.some((z) => tvGeldVonZeile(z) != null), [standingsRows]);
  const hatVerletzungen = useMemo(() => standingsRows.some((z) => z.injuries != null && Number.isFinite(z.injuries)), [standingsRows]);
  const gesamtPlatz = (z: Zeile) => (z.rank == null ? null : z.leagueTier === "liga2" ? z.rank + ligaGroesse : z.rank);

  const waehleTeam = (teamId: string) => {
    setKartenTeamId(teamId);
    if (phone) setBlattOffen(true);
  };

  /* ------------------------------ Tabelle ------------------------------ */
  // Wird es eng (MacBook 1512/1710), werden zuerst die Zahlenspalten schmaler (bis zum Minimum); die Teamspalte behält
  // ihre Mindestbreite, sonst blieben von den Namen nur Wappen und Kürzel (Fehler 22.12.).
  const schmal = (min: number, max: number) => `minmax(${min}px, ${max}px)`;
  const teamBreite = phone ? "minmax(0,1fr)" : "minmax(min(270px, 28%), 1fr)";
  const teamZelle = (z: Zeile) => (
    <span className="ssm-team" data-bc-tip={kaderTip(z, "marketValue")} data-testid="ssm-team">
      <Wappen zeile={z} />
      <PassendText as="span" className="ssm-team__name" mindest={0.7}>
        <NamenLink als="span" onOpen={() => onOpenTeam(z.teamId)} titel={`${z.teamName} · Teamprofil öffnen`} testId="ssm-team-name">{z.teamName}</NamenLink>
      </PassendText>
      <span className="ssm-team__kz">{z.teamCode}</span>
      {z.isSelected ? <BcMarke ton="gelb" titel="Dein Team">DU</BcMarke> : null}
      {!z.isSelected && z.isFrankyTeam ? <BcMarke farbe="var(--bc-gast)" titel="Von einem Mitspieler gesteuert">FRANKY</BcMarke> : null}
      {rivalTeamIds?.has(z.teamId) ? <BcMarke ton="leer" titel="Rivale deines Teams">RIVALE</BcMarke> : null}
      {isSeasonEnded && !isArchived && z.leagueTier ? (() => {
        const zone = bestimmeZone(z.leagueTier, z.rank, ligaGroesse, aufstiegPlayoff);
        const duell = zone === "playoff" ? playoffDuelle?.find((d) => d.liga1TeamId === z.teamId || d.liga2TeamId === z.teamId) : undefined;
        // Playoff gespielt: statt „Playoff" steht die Folge an der Zeile.
        if (duell) {
          const oben = duell.siegerTeamId === z.teamId;
          const wort = z.leagueTier === "liga1" ? (oben ? "Bleibt" : "Abstieg") : oben ? "Aufstieg" : "Bleibt";
          return <BcMarke ton={wort === "Abstieg" ? "rot" : undefined} farbe={wort === "Aufstieg" ? "var(--bc-gut)" : wort === "Bleibt" ? "var(--bc-p5)" : undefined}>{wort}</BcMarke>;
        }
        return zone ? <BcMarke ton={zone === "abstieg" ? "rot" : undefined} farbe={zone === "aufstieg" ? "var(--bc-gut)" : zone === "playoff" ? "var(--bc-p5)" : undefined}>{ZONEN_MARKE_ENDE[zone]}</BcMarke> : null;
      })() : null}
    </span>
  );

  const rangZelle = (z: Zeile) => {
    const zone = hatWertung || isSeasonEnded ? bestimmeZone(z.leagueTier, z.rank, ligaGroesse, aufstiegPlayoff) : bestimmeZone(z.leagueTier, z.rank, ligaGroesse, aufstiegPlayoff);
    return (
      <span className={`ssm-rang${zone ? ` is-${zone}` : ""}`} data-bc-tip={zone ? ZONEN_TEXT[zone] : undefined}>
        {aktiveLiga === "gesamt" && hatLiga ? gesamtPlatz(z) ?? "–" : z.rank ?? "–"}
      </span>
    );
  };

  const bewegungZelle = (z: Zeile) => {
    const b = bewegungText(z.fieldRaceRankDelta);
    return (
      <span className={`ssm-bew bc-delta bc-${b.ton}`} data-bc-tip={b.ton === "null" ? "Keine Bewegung zum Spieltag davor" : `${b.zahl} Plätze zum Spieltag davor`}>
        {b.ton === "null" ? "–" : `${b.zeichen}${b.zahl}`}
      </span>
    );
  };

  const formZelle = (z: Zeile) => {
    const form = formVon(z.teamId);
    if (form.length === 0) return <span className="bc-null">–</span>;
    return (
      <span className="ssm-form" data-testid="ssm-form" data-bc-tip="Letzte 6 Spieltage, älteste zuerst: grün 3–4 Punkte, grau 2, rot 0–1">
        {formPlaetze(form).map((f, i) => (
          <i key={i} className={`is-${f.ton}`} />
        ))}
      </span>
    );
  };

  const formPunkteZelle = (z: Zeile) => {
    const e = formPunkteVon(z.teamId);
    if (!e) return <span className="bc-null">–</span>;
    const tip = [
      `Formpunkte: ${zahl(e.remainingPositive)} von ${zahl(e.poolPositive)} noch nicht eingesetzt`,
      `${e.cards} von ${e.poolCards} Karten gespielt`,
      e.remainingNegative < 0 ? `offene Minuskarten ${zahl(e.remainingNegative)} kosten am Saisonende Punkte` : null,
      "Ungespielte Pluskarten verfallen am Saisonende",
    ].filter(Boolean).join("\n");
    return (
      <span className="bc-t ssm-formpkt" data-testid="ssm-formpunkte" data-bc-tip={tip}>
        {zahl(e.remainingPositive)}<small> / {zahl(e.poolPositive)}</small>
      </span>
    );
  };

  const verletzungenZelle = (z: Zeile) => {
    if (z.injuries == null || !Number.isFinite(z.injuries)) {
      return <span className="bc-null" data-bc-tip={`Verletzungen nicht gezählt — ${z.teamName}`}>–</span>;
    }
    return (
      <span
        className={`bc-t ssm-verl${z.injuries === 0 ? " bc-delta bc-plus" : ""}`}
        data-testid="ssm-verletzungen"
        data-bc-tip={`${z.teamName}: ${z.injuries} Verletzung${z.injuries === 1 ? "" : "en"} in dieser Saison`}
      >
        {z.injuries}
      </span>
    );
  };

  const verlaufZelle = (z: Zeile) => {
    const raenge = linienJeTeam.get(z.teamId);
    const gruppe = ligaDerZeile(z);
    const spark = raenge ? sparklinePunkte(raenge, Math.max(gruppe.length, 2)) : null;
    if (!spark) return <span className="bc-null">–</span>;
    const letzter = [...(raenge ?? [])].reverse().find((r) => r != null);
    return (
      <svg className={`ssm-spark${z.isSelected ? " is-eigene" : ""}`} viewBox="0 0 84 22" role="img" aria-label="Platzentwicklung" data-testid="ssm-spark" data-bc-tip={`Tabellenplatz in der Liga über ${raenge?.length ?? 0} gewertete Spieltage, jetzt Platz ${letzter}`}>
        <polyline points={spark.punkte} fill="none" strokeWidth="1.6" strokeLinejoin="round" />
        <circle cx={spark.ende.x} cy={spark.ende.y} r="2.4" />
      </svg>
    );
  };

  const gegnerZelle = (z: Zeile) => {
    const gegner = standingsRows.find((x) => x.teamId === gegnerVon.get(z.teamId));
    return gegner ? <Wappen zeile={gegner} klasse="ssm-wappen ssm-wappen--klein" /> : <span className="bc-null">–</span>;
  };

  const abstandZelle = (z: Zeile) => {
    const a = abstandZumFuehrer(z, ligaDerZeile(z));
    return <span className={`bc-t ssm-abst bc-delta ${a != null && a > 0 ? "bc-minus" : "bc-null"}`} data-bc-tip={a == null ? undefined : `${formatPunkte(a)} Pkt hinter dem Tabellenführer`}>{z.points == null ? "–" : a == null ? "–" : `−${ZAHL.format(a)}`}</span>;
  };

  const bilanzZelle = (z: Zeile) => {
    const b = teamBilanzByTeamId?.get(z.teamId);
    return b ? <span data-bc-tip={beschreibeBilanz(b)} className="bc-t ssm-bilanz">{formatiereBilanz(b)}</span> : <span className="bc-null">–</span>;
  };

  const geld = (wert: number | null | undefined, vorzeichen = false) => (
    <span className={`bc-t${vorzeichen && wert != null && wert < 0 ? " bc-delta bc-minus" : ""}`}>{formatNlMoney(wert)}</span>
  );

  const guvZelle = (z: Zeile) => {
    if (z.guv == null) return <span className="bc-t">—</span>;
    if (!guvIstStufe(z)) return <span className="bc-t"><Delta wert={z.guv} nk={1} suffix="C" /></span>;
    const mitte = nebelStufe10(z.guv);
    return (
      <span className={`bc-t bc-delta bc-${mitte > 0 ? "plus" : "minus"}`} data-testid="ssm-guv-spanne" title="Fremde GuV nur als Spanne">
        {mitVorzeichen(mitte - 5)} bis {mitVorzeichen(mitte + 5)}
      </span>
    );
  };

  // POW/SPE/MEN/SOC: Rang je Bereich innerhalb der angezeigten Liga (Gesamt: über alle 32) -> Band 1–3 grün, 4–6 gelb, 7–10 rot.
  const bereichsRaenge = useMemo(() => {
    const basis = zeilenFuer(aktiveLiga);
    const r = {} as Record<SeasonDisciplineAreaId, Map<string, number>>;
    for (const id of ["pow", "spe", "men", "soc"] as const) r[id] = wertRaenge(basis, (z) => z.teamId, (z) => (z.points == null ? null : bereichWert(z, id)));
    return r;
  }, [zeilenFuer, aktiveLiga, bereichWert]);

  const spaltenSport = useMemo<BcTableColumn<Zeile>[]>(() => {
    const sk = (key: SortKey, d: "asc" | "desc" = "desc") => ({ onKopf: () => klickSort(key, d), aktiv: sort.key === key });
    const bereich = (id: SeasonDisciplineAreaId): BcTableColumn<Zeile> => ({
      key: id, kopf: AREA_LABEL[id], breite: schmal(30, 46), rechts: true, ...sk(id), render: (z) => {
        const band = hatWertung ? rangBand(bereichsRaenge[id].get(z.teamId)) : null;
        return <span className={`bc-t ssm-band${band ? ` ssm-band--${band}` : ""}`} data-bc-tip={band ? `${AREA_LABEL[id]}: Rang ${bereichsRaenge[id].get(z.teamId)} in dieser Ansicht` : undefined}>{hatWertung ? zahl(bereichWert(z, id)) : "–"}</span>;
      },
    });
    return [
      { key: "rang", kopf: "#", breite: phone ? "46px" : schmal(28, 46), ...sk("rank", "asc"), render: rangZelle },
      ...(phone ? [] : [{ key: "bew", kopf: <span data-bc-tip="Platzveränderung seit dem letzten Spieltag">±</span>, breite: schmal(28, 40), ...sk("bew"), render: bewegungZelle } as BcTableColumn<Zeile>]),
      { key: "team", kopf: "Team", breite: teamBreite, ...sk("team", "asc"), render: teamZelle },
      { key: "sun", kopf: <span data-testid="ssm-bilanz-kopf">{BILANZ_KOPF}</span>, breite: phone ? "72px" : schmal(72, 90), rechts: true, ...sk("sun"), render: bilanzZelle },
      ...(hatVerhaeltnis && !phone ? [{ key: "verh", kopf: <span data-bc-tip="Verhältnis: wie deutlich die Duelle der Saison gewonnen oder verloren wurden (nur bei Disziplinen, die nach Verhältnis werten)">Verh.</span>, breite: schmal(40, 52), rechts: true, ...sk("verh"), render: (z: Zeile) => <span className="bc-t">{z.verhaeltnis == null ? "–" : <Delta wert={z.verhaeltnis} nk={1} />}</span> } as BcTableColumn<Zeile>] : []),
      ...(hatSeitenstand && !phone
        ? [{
            key: "erg", kopf: <span data-bc-tip="Summe der Disziplin-Ergebnisse: erzielt gegen kassiert">Σ Erg.</span>, breite: schmal(52, 64), rechts: true, ...sk("erg"),
            render: (z: Zeile) => (
              <span className="bc-t" title={z.erzielt != null && z.kassiert != null ? `Summe aller Disziplin-Ergebnisse: ${zahl(z.erzielt)} erzielt, ${zahl(z.kassiert)} kassiert (Diff ${zahl(z.erzielt - z.kassiert)})` : undefined}>
                {z.erzielt == null || z.kassiert == null ? "–" : `${zahl(z.erzielt)}:${zahl(z.kassiert)}`}
              </span>
            ),
          } as BcTableColumn<Zeile>]
        : []),
      ...(formSinnvoll ? [{ key: "form", kopf: "Form", breite: phone ? "76px" : schmal(58, 100), ...sk("form"), render: formZelle } as BcTableColumn<Zeile>] : []),
      ...(hatFormPunkte && !phone ? [{ key: "formpkt", kopf: <span data-bc-tip="Punkte aus Formkarten">Formpkt.</span>, breite: schmal(56, 76), rechts: true, ...sk("formRest"), render: formPunkteZelle } as BcTableColumn<Zeile>] : []),
      ...(hatVerletzungen && !phone ? [{ key: "verl", kopf: <span data-bc-tip="Verletzte Spieler im Kader">Verl.</span>, breite: schmal(34, 46), rechts: true, ...sk("injuries"), render: verletzungenZelle } as BcTableColumn<Zeile>] : []),
      ...(hatSparkline && !phone ? [{ key: "verlauf", kopf: "Verlauf", breite: schmal(40, 92), rechts: true, render: verlaufZelle } as BcTableColumn<Zeile>] : []),
      ...(phone ? [] : (["pow", "spe", "men", "soc"] as const).map(bereich)),
      ...(hatGegner && !phone ? [{ key: "naech", kopf: <span data-bc-tip="Nächster Gegner">Nä.</span>, breite: schmal(24, 40), render: gegnerZelle } as BcTableColumn<Zeile>] : []),
      ...(hatWertung && !phone ? [{ key: "abst", kopf: <span data-bc-tip="Abstand zum Tabellenführer in Punkten">Abst.</span>, breite: schmal(36, 50), rechts: true, ...sk("abst"), render: abstandZelle } as BcTableColumn<Zeile>] : []),
      { key: "pkt", kopf: <span data-bc-tip="Tabellenpunkte der Saison">Pkt</span>, breite: phone ? "52px" : schmal(30, 52), rechts: true, ...sk("points"), render: (z) => <strong className="ssm-pkt bc-t">{zahl(z.points)}</strong> },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phone, hatWertung, hatVerhaeltnis, hatSeitenstand, hatVerletzungen, formSinnvoll, hatFormPunkte, formPunkteVon, teamBilanzByTeamId, sort, aktiveLiga, isSeasonEnded, rivalTeamIds, formVon, bereichsRaenge, hatSparkline, hatGegner, linienJeTeam, gegnerVon, standingsRows, nachLiga, bereichWert]);

  const spaltenVerein = useMemo<BcTableColumn<Zeile>[]>(() => {
    const sk = (key: SortKey, d: "asc" | "desc" = "desc") => ({ onKopf: () => klickSort(key, d), aktiv: sort.key === key });
    return [
      { key: "rang", kopf: "#", breite: phone ? "46px" : schmal(28, 46), ...sk("rank", "asc"), render: rangZelle },
      { key: "team", kopf: "Team", breite: teamBreite, ...sk("team", "asc"), render: teamZelle },
      ...(phone ? [] : [{ key: "kader", kopf: "Kader", breite: schmal(40, 46), rechts: true, ...sk("kader"), render: (z: Zeile) => <span className="bc-t">{z.rosterCount}</span> } as BcTableColumn<Zeile>]),
      { key: "mw", kopf: "Marktwert", breite: phone ? "74px" : schmal(62, 84), rechts: true, ...sk("mw"), render: (z) => <span data-bc-tip={kaderTip(z, "marketValue")}>{geld(z.marketValueTotal)}</span> },
      { key: "cash", kopf: "Cash", breite: phone ? "74px" : schmal(62, 84), rechts: true, ...sk("cash"), render: (z) => z.kasse && !z.kasse.exakt ? <span title="Fremde Kasse nur als Spanne">{z.kasse.spanneText}</span> : <span className={(z.kasse?.wert ?? 0) < 0 ? "is-neg" : undefined}>{geld(z.kasse?.wert ?? null, true)}</span> },
      ...(phone ? [] : [
        ...(hatTvGeld
          ? [{ key: "tv", kopf: <span data-bc-tip="TV-Gelder der Liga: Sockel plus Preisgeld nach Platz (Ligageld)">TV-Gelder</span>, breite: schmal(62, 84), rechts: true, ...sk("tv"), render: (z: Zeile) => <span data-bc-tip={tvGeldHinweis(z)}>{geld(tvGeldVonZeile(z))}</span> } as BcTableColumn<Zeile>]
          : []),
        { key: "sponsor", kopf: "Sponsoren", breite: schmal(66, 84), rechts: true, ...sk("sponsor"), render: (z: Zeile) => geld(sponsorOhneTvGeld(z.sponsorTotal, tvGeldVonZeile(z))) } as BcTableColumn<Zeile>,
        { key: "salary", kopf: "Gehälter", breite: schmal(62, 84), rechts: true, ...sk("salary"), render: (z: Zeile) => <span data-bc-tip={kaderTip(z, "salary")}>{geld(z.salaryTotal)}</span> } as BcTableColumn<Zeile>,
        { key: "gebaeude", kopf: "Gebäude", breite: schmal(58, 76), rechts: true, ...sk("gebaeude"), render: (z: Zeile) => geld(z.buildingCost) } as BcTableColumn<Zeile>,
        { key: "transfer", kopf: "Transfers", breite: schmal(70, 84), rechts: true, ...sk("transfer"), render: (z: Zeile) => <span className="bc-t">{z.transferNet == null ? "—" : <Delta wert={z.transferNet} nk={1} suffix="C" />}</span> } as BcTableColumn<Zeile>,
        { key: "guv", kopf: "GuV", breite: schmal(80, 92), rechts: true, ...sk("guv"), render: guvZelle } as BcTableColumn<Zeile>,
      ]),
      { key: "pkt", kopf: "Pkt", breite: phone ? "52px" : schmal(30, 52), rechts: true, ...sk("points"), render: (z) => <strong className="ssm-pkt bc-t">{zahl(z.points)}</strong> },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phone, sort, aktiveLiga, isSeasonEnded, rivalTeamIds, aufstiegPlayoff, hatTvGeld]);

  const ersteZeileLiga2 = aktiveLiga === "gesamt" && hatLiga ? nachLiga.liga2[0]?.teamId : null;
  const zeilenKlasse = (z: Zeile) =>
    [
      z.isSelected ? "is-eigene" : z.teamId === kartenTeam?.teamId ? "is-karte" : "",
      bestimmeZone(z.leagueTier, z.rank, ligaGroesse, aufstiegPlayoff) ? `ssm-zone ssm-zone--${bestimmeZone(z.leagueTier, z.rank, ligaGroesse, aufstiegPlayoff)}` : "",
      sort.key === "rank" && sort.dir === "asc" && z.leagueTier === "liga1" && z.rank === (aufstiegPlayoff ? playoffPlaetze(ligaGroesse).liga1PlayoffVon - 1 : ligaGroesse - 3) ? "ssm-grenze" : "",
      sort.key === "rank" && sort.dir === "asc" && z.leagueTier === "liga2" && z.rank === (aufstiegPlayoff ? playoffPlaetze(ligaGroesse).liga2PlayoffBis : 3) ? "ssm-grenze" : "",
      z.teamId === ersteZeileLiga2 ? "ssm-ligawechsel" : "",
    ].filter(Boolean).join(" ");

  const leerHinweis = !hatWertung && !isSeasonEnded;

  const tabelle = (
    <BcPanel
      className="ssm-tafel"
      {...tastenListe('[data-testid="ssm-zeile"]', { haupt: true })}
      titel={<HausZahl text={aktiveLiga === "gesamt" && hatLiga ? `Gesamt · Platz 1 bis ${ligaGroesse * 2}` : aktiveLiga === "liga2" ? "Liga 2 · Tabelle" : hatLiga ? "Liga 1 · Tabelle" : "Tabelle"} />}
      kopfInhalt={<span className="ssm-pan-sub">{saisonAnzeige(selectedSeasonLabel)}</span>}
      aktionen={
        <BcSeg
          ariaLabel="Spaltensatz"
          wert={satz}
          onWahl={setSatz}
          optionen={[
            { id: "sport", label: "Sport", titel: "Rang, Bilanz, Form, Bereiche, Punkte" },
            { id: "verein", label: "Verein", titel: "Kader, Marktwert, Cash, Sponsoren, Gehälter, Gebäude, Transfers, GuV" },
          ]}
        />
      }
      bodyClassName="ssm-tafel__koerper"
    >
      {leerHinweis ? (
        <div className="ssm-leer" data-testid="ssm-leer">
          Noch keine Wertung in dieser Saison. Die Reihenfolge sind die Startplätze aus dem Endstand der Vorsaison.
        </div>
      ) : null}
      <BcTable
        className="ssm-tabelle"
        spalten={satz === "sport" ? spaltenSport : spaltenVerein}
        zeilen={sichtbareZeilen}
        zeilenKey={(z) => z.teamId}
        onZeile={(z) => waehleTeam(z.teamId)}
        zeilenKlasse={zeilenKlasse}
        zeilenProps={(z) => ({ "data-team-id": z.teamId, "data-testid": "ssm-zeile", "aria-current": z.teamId === kartenTeam?.teamId ? "true" : undefined } as never)}
        leer={<div className="ssm-leer">Keine Teams in dieser Ansicht.</div>}
      />
      <footer className="ssm-legende">
        {hatLiga ? (
          <>
            {zeigeLiga("liga1") ? <span><i className="ssm-leg ssm-leg--titel" /> Titel</span> : null}
            {aufstiegPlayoff ? (
              <>
                {zeigeLiga("liga2") ? <span><i className="ssm-leg ssm-leg--aufstieg" /> Aufstieg ({ligaVor(2)}Plätze 1–{playoffPlaetze(ligaGroesse).liga2AufstiegBis})</span> : null}
                <span data-testid="ssm-leg-playoff"><i className="ssm-leg ssm-leg--playoff" /> Playoff ({aktiveLiga === "liga2" ? `Plätze ${playoffPlaetze(ligaGroesse).liga2PlayoffVon}–${playoffPlaetze(ligaGroesse).liga2PlayoffBis}, gegen Liga 1` : aktiveLiga === "liga1" ? `Plätze ${playoffPlaetze(ligaGroesse).liga1PlayoffVon}–${playoffPlaetze(ligaGroesse).liga1PlayoffBis}, gegen Liga 2` : `Liga 2, Plätze ${playoffPlaetze(ligaGroesse).liga2PlayoffVon}–${playoffPlaetze(ligaGroesse).liga2PlayoffBis}, gegen Liga 1, Plätze ${playoffPlaetze(ligaGroesse).liga1PlayoffVon}–${playoffPlaetze(ligaGroesse).liga1PlayoffBis}`}, Best of 3)</span>
                {zeigeLiga("liga1") ? <span><i className="ssm-leg ssm-leg--abstieg" /> Abstieg ({ligaVor(1)}Plätze {playoffPlaetze(ligaGroesse).liga1AbstiegVon}–{ligaGroesse})</span> : null}
              </>
            ) : (
              <>
                {zeigeLiga("liga2") ? <span><i className="ssm-leg ssm-leg--aufstieg" /> Aufstieg ({ligaVor(2)}Plätze 1–{RELEGATION_COUNT})</span> : null}
                {zeigeLiga("liga1") ? <span><i className="ssm-leg ssm-leg--abstieg" /> Abstieg ({ligaVor(1)}Plätze {ligaGroesse - RELEGATION_COUNT + 1}–{ligaGroesse})</span> : null}
              </>
            )}
          </>
        ) : null}
        <span><BcMarke ton="gelb">DU</BcMarke> dein Team</span>
        {satz === "sport" && hatWertung ? (
          <>
            <span data-testid="ssm-legende-baender"><i className="ssm-leg ssm-leg--gut" /> POW/SPE/MEN/SOC Rang 1–3 · <i className="ssm-leg ssm-leg--warn" /> 4–6 · <i className="ssm-leg ssm-leg--risk" /> 7–10</span>
            {formSinnvoll ? <span><span className="ssm-form ssm-form--leg"><i className="is-s" /><i className="is-u" /><i className="is-n" /></span> Form je Spieltag: ab 3 Punkten · 2 bis unter 3 · unter 2</span> : null}
          </>
        ) : null}
        {onOpenRanks ? <button type="button" className="bc-pan__mehr" onClick={onOpenRanks}>Ranks ›</button> : null}
        {onOpenPrize ? <button type="button" className="bc-pan__mehr" onClick={onOpenPrize}>Sponsoren ›</button> : null}
      </footer>
    </BcPanel>
  );

  /* ------------------------------ Teamkarte ------------------------------ */
  const kartenLiga = ligaDerZeile(kartenTeam);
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

  const verbleibend = gesamtSpieltage > 0 ? gesamtSpieltage - gespielteAnzahl : null;
  // Ist das Duell gespielt, sagt der Satz den Ausgang; „was auf dem Spiel steht" entfällt dann.
  const duellSatz = (teamId: string) => (isSeasonEnded || isArchived ? playoffSatz(teamId, playoffDuelle) : null);
  const stehtAuf = kartenTeam && !duellSatz(kartenTeam.teamId) ? stehtAufDemSpiel(kartenTeam, kartenLiga, isSeasonEnded ? 0 : verbleibend, maxJeSpieltag, aufstiegPlayoff) : [];

  const stehtBlock = (liste: StehtAufDemSpiel[]) =>
    liste.length > 0 ? (
      <section className="ssm-karte__block" data-testid="ssm-steht-auf-dem-spiel">
        <h3 className="bc-gk">Was auf dem Spiel steht</h3>
        {liste.map((x) => (
          <div key={x.id} className="ssm-steht"><span>{x.label}</span><strong className={`bc-t${x.ton === "gut" ? " bc-delta bc-plus" : x.ton === "warn" ? " bc-delta bc-minus" : ""}`}>{x.wert}</strong></div>
        ))}
      </section>
    ) : null;

  const teamKarte = kartenTeam ? (
    <div className="ssm-karte" data-testid="ssm-teamkarte">
      <div className="ssm-karte__kopf">
        <Wappen zeile={kartenTeam} klasse="ssm-wappen ssm-wappen--gross" />
        <div style={{ minWidth: 0 }}>
          <div className="ssm-karte__name">{kartenTeam.teamName}</div>
          <div className="ssm-karte__sub">
            {kartenTeam.gmName ? <>GM {kartenTeam.gmName} · </> : null}
            {hatLiga && kartenTeam.leagueTier ? (kartenTeam.leagueTier === "liga1" ? "Liga 1" : "Liga 2") : "Liga"}
            {/* Die Lage in einem Satz steht im Kopf, wenn es das eigene Team ist: hier nur, wenn ein fremdes Team offen ist. */}
            {kartenTeam.teamId !== eigene?.teamId ? <> · {duellSatz(kartenTeam.teamId) ?? lagesatz(kartenTeam, kartenLiga, aufstiegPlayoff)}</> : null}
          </div>
        </div>
      </div>
      <dl className="ssm-karte__zahlen">
        <div><dt>Rang</dt><dd className="bc-t">{kartenTeam.rank ?? "–"}</dd></div>
        <div><dt>Punkte</dt><dd className="bc-t">{zahl(kartenTeam.points)}</dd></div>
        {formPunkteVon(kartenTeam.teamId) ? (
          <div data-bc-tip="Noch nicht eingesetzte Formpunkte (Pluskarten) von allen der Saison; ungespielte verfallen am Saisonende"><dt>Formpkt.</dt><dd className="bc-t">{zahl(formPunkteVon(kartenTeam.teamId)!.remainingPositive)} / {zahl(formPunkteVon(kartenTeam.teamId)!.poolPositive)}</dd></div>
        ) : null}
      </dl>
      {stehtBlock(stehtAuf)}
      <div className="ssm-karte__fuss">
        <button type="button" className="bc-btn" onClick={() => onOpenTeam(kartenTeam.teamId)}><BcIcon name="team" /> Teamprofil</button>
      </div>
    </div>
  ) : (
    <div className="ssm-leer">Kein Team gewählt.</div>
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
      aktionen={
        <BcSeg ariaLabel="Matrix-Modus" wert={matrixModus} onWahl={setMatrixModus} optionen={[
          { id: "punkte", label: "Punkte", titel: "Punkte je Disziplin, Farbe nach Platz in der Liga" },
          { id: "staerke", label: "Kaderstärke", titel: "Rang der Kaderstärke in der Liga (reine Kader, nicht der Saisonverlauf)" },
        ]} />
      }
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
      </div>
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
                  <Wappen zeile={z} /> <span className="ssm-team__kz">{z.teamCode}</span> {phone ? null : <PassendText as="span" className="ssm-team__name" mindest={0.7}><NamenLink als="span" onOpen={() => onOpenTeam(z.teamId)} titel={`${z.teamName} · Teamprofil öffnen`} testId="ssm-matrix-team-name">{z.teamName}</NamenLink></PassendText>}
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
    </BcPanel>
  );

  /* ------------------------------ Verlauf ------------------------------ */
  const verlaufsDaten = useMemo(() => (verlauf ? baueVerlaufsLinien(verlauf, zeilenFuer(aktiveLiga)) : null), [verlauf, zeilenFuer, aktiveLiga]);
  const verlaufAnsicht = (() => {
    if (!verlaufsDaten || verlaufsDaten.tage.length === 0) {
      return (
        <BcPanel className="ssm-tafel" titel="Saisonverlauf">
          <div className="ssm-leer" data-testid="ssm-verlauf-leer">Noch kein Spieltag gewertet — der Verlauf beginnt nach Spieltag 1.</div>
        </BcPanel>
      );
    }
    const B = 860, H = 380, L = 36, R = 120, T = 16, U = 28;
    const n = verlaufsDaten.tage.length;
    const ligaGroesse = Math.max(...verlaufsDaten.linien.map((l) => Math.max(...l.raenge.map((r) => r ?? 0))), 2);
    const werte = verlaufsDaten.linien.flatMap((l) => l.punkte.filter((p): p is number => p != null));
    const pMax = Math.max(...werte, 1);
    const x = (i: number) => L + (n === 1 ? (B - L - R) / 2 : (i / (n - 1)) * (B - L - R));
    const y = (wert: number) => (verlaufModus === "rang" ? T + ((wert - 1) / Math.max(ligaGroesse - 1, 1)) * (H - T - U) : T + (1 - wert / pMax) * (H - T - U));
    const pfad = (l: { raenge: Array<number | null>; punkte: Array<number | null> }) =>
      (verlaufModus === "rang" ? l.raenge : l.punkte).map((w, i) => (w == null ? null : `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(w).toFixed(1)}`)).filter(Boolean).join(" ");
    const markiert = new Set([eigene?.teamId, kartenTeam?.teamId].filter(Boolean) as string[]);
    const zeileVon = (id: string) => standingsRows.find((z) => z.teamId === id);
    const grenzen = aufAbGrenzen(ligaGroesse, aufstiegPlayoff);
    const zoneAbstieg = aktiveLiga === "liga1" ? grenzen.abstiegVon : null;
    return (
      <BcPanel
        className="ssm-tafel"
        titel="Saisonverlauf"
        aktionen={<BcSeg ariaLabel="Verlauf-Modus" wert={verlaufModus} onWahl={setVerlaufModus} optionen={[{ id: "rang", label: "Rang" }, { id: "punkte", label: "Punkte" }]} />}
        bodyClassName="ssm-verlauf-wrap"
      >
        <svg className="ssm-verlauf" viewBox={`0 0 ${B} ${H}`} role="img" aria-label="Saisonverlauf: Rang oder Punkte je Spieltag" data-testid="ssm-verlauf">
          {verlaufModus === "rang" && aktiveLiga === "liga2" ? <rect x={L} y={y(1) - 8} width={B - L - R} height={y(grenzen.aufstiegBis) - y(1) + 16} className="ssm-fl ssm-fl--aufstieg" /> : null}
          {verlaufModus === "rang" && aufstiegPlayoff && aktiveLiga === "liga2" ? <rect x={L} y={y(grenzen.aufstiegBis + 1) - 8} width={B - L - R} height={y(grenzen.aufstiegChanceBis) - y(grenzen.aufstiegBis + 1) + 16} className="ssm-fl ssm-fl--playoff" /> : null}
          {verlaufModus === "rang" && aufstiegPlayoff && aktiveLiga === "liga1" ? <rect x={L} y={y(grenzen.gefahrVon) - 8} width={B - L - R} height={y(grenzen.abstiegVon - 1) - y(grenzen.gefahrVon) + 16} className="ssm-fl ssm-fl--playoff" /> : null}
          {verlaufModus === "rang" && aktiveLiga === "liga1" ? (
            <>
              <rect x={L} y={y(1) - 8} width={B - L - R} height={16} className="ssm-fl ssm-fl--titel" />
              {zoneAbstieg ? <rect x={L} y={y(zoneAbstieg) - 8} width={B - L - R} height={y(ligaGroesse) - y(zoneAbstieg) + 16} className="ssm-fl ssm-fl--abstieg" /> : null}
            </>
          ) : null}
          {verlaufsDaten.tage.map((tag, i) => (
            <g key={tag}>
              <line x1={x(i)} x2={x(i)} y1={T} y2={H - U} className="ssm-raster" />
              <text x={x(i)} y={H - 8} textAnchor="middle" className="ssm-achse">{tag}</text>
            </g>
          ))}
          {verlaufsDaten.linien.filter((l) => !markiert.has(l.teamId)).map((l) => (
            <path key={l.teamId} d={pfad(l)} className="ssm-linie" />
          ))}
          {verlaufsDaten.linien.filter((l) => markiert.has(l.teamId)).map((l) => {
            const z = zeileVon(l.teamId);
            const werteL = verlaufModus === "rang" ? l.raenge : l.punkte;
            const letzter = werteL[werteL.length - 1];
            return (
              <g key={l.teamId} className={l.teamId === eigene?.teamId ? "ssm-linie-eigene" : "ssm-linie-gewaehlt"}>
                <path d={pfad(l)} className="ssm-linie ssm-linie--stark" />
                {letzter != null ? <text x={x(werteL.length - 1) + 8} y={y(letzter) + 4} className="ssm-linie-name">{z?.teamCode ?? ""} {z?.teamName ?? ""}</text> : null}
              </g>
            );
          })}
        </svg>
        <p className="ssm-fussnote">Rang innerhalb der Liga. Bei Punktgleichheit entscheidet der heutige Tabellenrang. Klick auf ein Team in der Tabelle legt es als zweite Linie fest.</p>
      </BcPanel>
    );
  })();

  const teamKurz = (id: string) => standingsRows.find((z) => z.teamId === id);
  /* ------------------------------ Bestenliste ------------------------------ */
  const teamCode = (id: string) => standingsRows.find((z) => z.teamId === id)?.teamCode ?? "";
  // Die Bestenliste folgt dem Liga-Umschalter: nur Spieler der angezeigten Liga (Gesamt/ohne Liga: alle), Ränge je Liga neu gezählt.
  const bestenTeamIds = useMemo(() => (hatLiga && aktiveLiga !== "gesamt" ? new Set(zeilenFuer(aktiveLiga).map((z) => z.teamId)) : null), [hatLiga, aktiveLiga, zeilenFuer]);
  const bestenLigaText = hatLiga && aktiveLiga !== "gesamt" ? ` · ${aktiveLiga === "liga2" ? "Liga 2" : "Liga 1"}` : "";
  const bestenMatchwinner = useMemo(() => (matchwinner ?? []).filter((m) => !bestenTeamIds || bestenTeamIds.has(m.teamId)).slice(0, 12), [matchwinner, bestenTeamIds]);
  const bestenDisziplinen = useMemo(() => besteFuerTeams(disciplineLeaders, bestenTeamIds).slice(0, 8), [disciplineLeaders, bestenTeamIds]);
  const bestenSpieler = useMemo(() => {
    const quelle = playerRows && playerRows.length > 0 ? playerRows : topPlayers;
    const gefiltert = quelle.filter((p) => !bestenTeamIds || (p.teamId != null && bestenTeamIds.has(p.teamId))).slice(0, 10);
    return gefiltert.map((p, i) => ({ ...p, rangAnzeige: bestenTeamIds ? i + 1 : p.rank }));
  }, [playerRows, topPlayers, bestenTeamIds]);
  const bestenliste = (
    <div className="ssm-best" data-testid="ssm-bestenliste">
      <BcPanel className="ssm-tafel" titel="Matchwinner" kopfInhalt={<span className="ssm-pan-sub">Teambester in einem gewonnenen Einsatz{bestenLigaText}</span>}>
        {bestenMatchwinner.length === 0 ? (
          <div className="ssm-leer">Noch keine Matchwinner{bestenLigaText ? " in dieser Liga" : ""} — sie entstehen mit dem ersten gewerteten Einsatz.</div>
        ) : (
          <ol className="ssm-liste">
            {bestenMatchwinner.map((m, i) => (
              <li key={m.playerId}>
                <div className="ssm-liste__zeile" data-player-id={m.playerId}>
                  <span className="ssm-liste__rang bc-t">{i + 1}</span>
                  <Portrait url={m.portraitUrl} name={m.name} />
                  <span className="ssm-liste__name"><NamenLink onOpen={() => onOpenPlayer(m.playerId)} titel={`${m.name} · Spielerprofil öffnen`} testId="ssm-spieler-name">{m.name}</NamenLink><em>{teamCode(m.teamId)}</em></span>
                  <span className="ssm-liste__einsaetze bc-t" data-bc-tip="Gewertete Einsätze der Saison">{m.einsaetze} Eins.</span>
                  <strong className="bc-t">{m.matchwinner}</strong>
                </div>
              </li>
            ))}
          </ol>
        )}
      </BcPanel>
      <BcPanel className="ssm-tafel" titel="Disziplin-Beste" kopfInhalt={<span className="ssm-pan-sub">höchster Beitrag je Disziplin{bestenLigaText}</span>}>
        {bestenDisziplinen.length === 0 ? (
          <div className="ssm-leer">{isArchived ? "Für diese Saison liegen keine Einsatz-Daten vor." : `Noch keine Einsatz-Daten${bestenLigaText ? " in dieser Liga" : ""} — sie entstehen mit dem ersten gewerteten Einsatz.`}</div>
        ) : (
          <ol className="ssm-liste">
            {bestenDisziplinen.map((l) => (
              <li key={l.disciplineId}>
                <div className="ssm-liste__zeile" data-player-id={l.playerId}>
                  <span className="ssm-liste__rang">{l.disciplineName}</span>
                  <span className="ssm-liste__name"><NamenLink onOpen={() => onOpenPlayer(l.playerId)} titel={`${l.playerName} · Spielerprofil öffnen`} testId="ssm-spieler-name">{l.playerName}</NamenLink><em>{l.teamCode ?? ""}</em></span>
                  <span className="ssm-liste__einsaetze bc-t">{l.appearances}×</span>
                  <strong className="bc-t">{zahl(l.totalContribution)}</strong>
                </div>
              </li>
            ))}
          </ol>
        )}
      </BcPanel>
      {bestenSpieler.length > 0 ? (
        <BcPanel className="ssm-tafel" titel="Spieler nach PPs" kopfInhalt={bestenLigaText ? <span className="ssm-pan-sub">{bestenLigaText.replace(" · ", "")}</span> : undefined}>
          <ol className="ssm-liste">
            {bestenSpieler.map((p) => (
              <li key={p.playerId}>
                <div className="ssm-liste__zeile" data-player-id={p.playerId}>
                  <span className="ssm-liste__rang bc-t">{p.rangAnzeige}</span>
                  <Portrait url={p.portraitUrl} name={p.name} />
                  <span className="ssm-liste__name"><NamenLink onOpen={() => onOpenPlayer(p.playerId)} titel={`${p.name} · Spielerprofil öffnen`} testId="ssm-spieler-name">{p.name}</NamenLink><em>{p.teamCode ?? ""}</em></span>
                  <strong className="bc-t">{zahl(p.pps)}</strong>
                </div>
              </li>
            ))}
          </ol>
        </BcPanel>
      ) : null}
    </div>
  );

  /* ------------------------------ Kopf ------------------------------ */
  const ligaReiter: Array<{ id: LigaAnsicht; eyebrow: string; titel: string; zeilen: Zeile[] }> = hatLiga
    ? [
        { id: "liga1", eyebrow: "Spitze", titel: "Liga 1", zeilen: nachLiga.liga1 },
        { id: "liga2", eyebrow: "Aufstieg", titel: "Liga 2", zeilen: nachLiga.liga2 },
      ]
    : [];

  // Der Kopf gehört zur gewählten Liga: das eigene Team in seiner Liga, in der anderen Liga deren Spitze (nie die Lage aus Liga 1 über Liga 2).
  const kopfTeam = eigeneInAktiverLiga ? eigene : ligaSpitze ?? eigene;
  const kopfLage = !kopfTeam ? null : kopfTeam.teamId === eigene?.teamId ? duellSatz(kopfTeam.teamId) ?? lagesatz(kopfTeam, ligaDerZeile(kopfTeam), aufstiegPlayoff) : `Spitze Liga ${kopfTeam.leagueTier === "liga2" ? 2 : 1} · ${zahl(kopfTeam.points)} Punkte`;
  // Je Liga gerechnet (`lib/season/title-race.ts`): Titel (Liga 1), Aufstieg (Liga 2), Abstieg (Liga 1).
  const aufstiegOffen = titleRace?.leagues.find((r) => r.promotion)?.promotion;
  const abstiegOffen = titleRace?.leagues.find((r) => r.relegation)?.relegation;
  const zaehle = (m: Map<string, string> | null | undefined, wert: string) => (m ? [...m.values()].filter((v) => v === wert).length : 0);
  const rennenTeile = [
    zeigeLiga("liga1") && titleRace && titleRace.leaderId && titleRace.contenderIds.size > 1 ? `Meisterschaftskampf: ${titleRace.contenderIds.size} Teams im Rennen` : null,
    zeigeLiga("liga2") && zaehle(aufstiegOffen, "im-rennen") > 0 ? `${aufstiegPlayoff ? "Aufstieg/Playoff" : "Aufstieg"}: ${zaehle(aufstiegOffen, "im-rennen")} Teams im Rennen` : null,
    zeigeLiga("liga1") && zaehle(abstiegOffen, "gefaehrdet") > 0 ? `${aufstiegPlayoff ? "Abstieg/Playoff" : "Abstieg"}: ${zaehle(abstiegOffen, "gefaehrdet")} Teams in Gefahr` : null,
  ].filter((t): t is string => t != null);
  const titelKampf = rennenTeile.length > 0 ? rennenTeile.join(" · ") : null;

  // Auslandswelt: Kopf, Tabelle und Bestenliste kommen aus der Schnell-Wertung der Auslandsklubs (`lib/schatten/schatten-anzeige.ts`), nie aus unseren Zeilen.
  const fremdTabelle = fremd && weltQuelle ? weltTabelle(weltQuelle, fremd.id, weltWahl.stufe) : null;
  const fremdLiga = fremd?.ligen.find((l) => l.stufe === weltWahl.stufe) ?? null;
  const fremdBis = weltQuelle ? weltGewertetBis(weltQuelle) : 0;
  const fremdFuehrer = fremdTabelle?.gewertet ? fremdTabelle.zeilen[0] : null;
  const ligaUmschalter = (
    <WeltUmschalter kontinente={kontinente} wahl={weltWahl} setze={setzeWeltWahl} />
  );

  const hero = (
    <BcHero
      wappen={fremd ? kontinentEmblem(fremd) : (kopfTeam?.logoUrl ?? null)}
      wappenAlt={fremd ? fremd.name : kopfTeam?.teamName}
      dachzeile={fremd ? <>{saisonAnzeige(selectedSeasonLabel)}{fremdBis > 0 ? ` · nach Spieltag ${fremdBis} von ${gesamtSpieltage || 20}` : " · vor Spieltag 1"}</> : <>{saisonAnzeige(selectedSeasonLabel)}{isArchived ? " · Archiv" : ""}{gesamtSpieltage > 0 ? ` · ${isSeasonEnded || (gesamtSpieltage > 0 && gespielteAnzahl >= gesamtSpieltage) ? "Endstand" : gespielteAnzahl === 0 ? `vor Spieltag 1 von ${gesamtSpieltage}` : `nach Spieltag ${gespielteAnzahl} von ${gesamtSpieltage}${spieltage?.pause && gespielteAnzahl === spieltage.pause.nachSpieltag ? " · Pause · Regeneration" : ""}`}` : ""}</>}
      titel={fremd ? fremd.name : (kopfTeam?.teamName ?? "Saisonstand")}
      untertitel={fremd ? <><b>{fremdLiga?.name ?? `Liga ${weltWahl.stufe}`}</b>{fremdFuehrer ? <> · Führt: {fremdFuehrer.name} · {fremdFuehrer.punkte} Punkte</> : <> · noch keine Wertung</>}</> : <>{kopfLage ? <b>{kopfLage}</b> : null}{titelKampf ? <> · {titelKampf}</> : null}</>}
      mitte={
        fremd ? ligaUmschalter : <>{kontinente.length > 0 ? ligaUmschalter : null}{hatLiga ? (
          (() => {
            // Ein Umschalter statt Dropdown oder zweiter Reiterzeile (Chris, 17./18.12.: höchstens Navigation links + eine
            // Reiterzeile). Er stellt die ganze Seite auf die Liga um; Teams werden nur innerhalb ihrer Liga verglichen.
            const gewaehlt = ligaReiter.find((r) => r.id === aktiveLiga) ?? ligaReiter[0];
            const fuehrer = gewaehlt?.zeilen[0];
            const mein = eigene?.teamId && gewaehlt ? gewaehlt.zeilen.find((z) => z.teamId === eigene.teamId) : null;
            const info = mein
              ? `Dein Rang ${mein.rank ?? "–"} · ${zahl(mein.points)} Punkte`
              : fuehrer
                ? `Führt: ${fuehrer.teamCode ?? fuehrer.teamName} · ${zahl(fuehrer.points)} Punkte`
                : null;
            return (
              <div className="ssm-liga-wahl" data-testid="ssm-liga-wahl" {...tastenReiter()}>
                <BcSeg
                  ariaLabel="Liga wählen"
                  wert={aktiveLiga === "liga2" ? "liga2" : "liga1"}
                  onWahl={(id) => setLiga(id)}
                  optionen={ligaReiter.map((r) => ({
                    id: r.id,
                    label: r.titel,
                    titel: `${r.titel}: ${r.id === "liga1" ? "Spitze" : aufstiegPlayoff ? `Plätze 1 bis ${aufAbGrenzen(ligaGroesse, true).aufstiegBis} steigen auf, ${aufAbGrenzen(ligaGroesse, true).aufstiegBis + 1} bis ${aufAbGrenzen(ligaGroesse, true).aufstiegChanceBis} spielen Playoff` : `Aufstieg in Liga 1 bei den Plätzen 1 bis ${RELEGATION_COUNT}`}. Teams werden nur innerhalb ihrer Liga verglichen.`,
                  }))}
                />
                {info ? <span className="ssm-liga-wahl__info">{info}</span> : null}
              </div>
            );
          })()
        ) : null}</>
      }
      rechts={
        <>
          {!fremd && naechsterGegner?.zeile ? (
            <div className="ssm-gegner" data-testid="ssm-naechster-gegner">
              <span className="bc-gk">{naechsterGegner.label} · gegen</span>
              <strong>{naechsterGegner.zeile.teamName}</strong>
            </div>
          ) : null}
          {onZurKlassik ? (
            <button type="button" className="bc-btn bc-btn--klein" onClick={onZurKlassik} data-bc-tip="Zur bisherigen Saisonstand-Ansicht wechseln" aria-label="Klassische Ansicht">
              Klassisch
            </button>
          ) : null}
        </>
      }
    />
  );

  const ansichtenReiter: Array<{ id: Ansicht; label: string }> = (
    [
      { id: "tabelle", label: "Tabelle" },
      { id: "matrix", label: "Disziplin-Matrix" },
      { id: "verlauf", label: "Saisonverlauf" },
      { id: "bestenliste", label: "Bestenliste" },
    ] as Array<{ id: Ansicht; label: string }>
  ).filter((a) => !fremd || a.id === "tabelle" || a.id === "bestenliste");
  // In einer Auslandswelt gibt es Tabelle und Bestenliste (Matrix und Verlauf brauchen Duell-Buchungen, die es nur bei uns gibt).
  const ansichtJetzt: Ansicht = fremd && ansicht !== "bestenliste" ? "tabelle" : ansicht;

  /* ------------------------------ Showdown (Forecast) ------------------------------ */
  const kurzVonKatalogId = useMemo(() => {
    const m = new Map<string, string>();
    for (const key of Object.keys(SEASON_DISCIPLINE_KEY_TO_CATALOG_ID) as SeasonDisciplineKey[]) m.set(SEASON_DISCIPLINE_KEY_TO_CATALOG_ID[key], SEASON_DISCIPLINE_LABELS[key]);
    return m;
  }, []);
  const showdownPaarungen = useMemo(() => {
    const u = naechsteUebersicht;
    if (!u || !eigene) return [];
    // Der Showdown gehört zur gewählten Liga (in Liga 2 zeigt er Liga 2, nicht das Spiel aus Liga 1).
    const tier = hatLiga && aktiveLiga !== "gesamt" ? aktiveLiga : eigene.leagueTier;
    const liste = u.paarungen.filter((p) => !tier || p.leagueTier === tier);
    const rangVon = (id: string) => standingsRows.find((z) => z.teamId === id)?.rank ?? null;
    const auswahl = waehleShowdownPaarungen(
      liste.map((p) => ({ id: p.fixtureId, rangHeim: rangVon(p.homeTeamId), rangGast: rangVon(p.awayTeamId), eigen: p.homeTeamId === eigene.teamId || p.awayTeamId === eigene.teamId })),
    );
    return auswahl.flatMap((a) => {
      const paarung = liste.find((p) => p.fixtureId === a.id);
      return paarung ? [{ tag: a.tag, paarung }] : [];
    });
  }, [naechsteUebersicht, eigene, standingsRows, hatLiga, aktiveLiga]);
  const hatShowdown = showdownPaarungen.length > 0;
  const showdownKarte = (tag: string, p: SpieltagsPaarung) => {
    const heim = teamKurz(p.homeTeamId);
    const gast = teamKurz(p.awayTeamId);
    const eigenSpiel = heim?.isSelected || gast?.isSelected;
    const seite = (z: Zeile | undefined, id: string, klasse: string) => (
      <button type="button" className={klasse} onClick={() => z && waehleTeam(z.teamId)}>
        {z ? <Wappen zeile={z} klasse="ssm-wappen ssm-wappen--mittel" /> : null}
        <b>{z ? <NamenLink als="span" onOpen={() => onOpenTeam(z.teamId)} titel={`${z.teamName} · Teamprofil öffnen`} testId="ssm-showdown-name">{z.teamName}</NamenLink> : id}</b>
        <small className="bc-t">{z?.rank != null ? `${z.rank}. · ${zahl(z.points)} Pkt` : ""}</small>
      </button>
    );
    return (
      <article key={p.fixtureId} className={`ssm-sd${eigenSpiel ? " is-eigene" : ""}`} data-testid="ssm-showdown-paarung">
        <header className="ssm-sd__kopf"><span>{tag}</span><small>{p.leagueTier === "liga1" ? "Liga 1" : p.leagueTier === "liga2" ? "Liga 2" : ""}</small></header>
        <div className="ssm-sd__par">
          {seite(heim, p.homeTeamId, "ssm-sd__team ssm-sd__team--heim")}
          <span className="ssm-sd__vs">vs</span>
          {seite(gast, p.awayTeamId, "ssm-sd__team ssm-sd__team--gast")}
        </div>
        {p.disziplinen.map((d) => {
          const pod = d.resolutionSource === "mini_dm_pod" || d.miniDmPodIdHeim != null || d.miniDmPodIdGast != null;
          const rH = staerkeInLiga(p.homeTeamId, d.disciplineId);
          const rG = staerkeInLiga(p.awayTeamId, d.disciplineId);
          const wH = teamStrengthValueByTeamId?.get(p.homeTeamId)?.[d.disciplineId];
          const wG = teamStrengthValueByTeamId?.get(p.awayTeamId)?.[d.disciplineId];
          const anteil = pod ? null : kaderStaerkeAnteil(wH, wG);
          const kurz = kurzVonKatalogId.get(d.disciplineId) ?? d.disciplineName;
          const tipp = `${d.disciplineName} · Kaderstärke${rH && rG ? `: Rang ${rH} gegen Rang ${rG}` : ""}${wH != null && wG != null ? ` (Werte ${zahl(wH)} : ${zahl(wG)})` : ""}${pod ? " · Vierer-Pod: kein Zweikampf" : ""}`;
          return (
            <div key={d.disciplineId} className="ssm-sd__pf" data-bc-tip={tipp} data-testid="ssm-showdown-zeile">
              <span className="bc-gk">{kurz}</span>
              {anteil != null ? (
                <>
                  <span className="ssm-wb" role="img" aria-label={`Kaderstärke ${heim?.teamName ?? ""} ${anteil} Prozent`}><i style={{ width: `${anteil}%` }} /></span>
                  <span className="bc-t ssm-sd__pct">{anteil} %</span>
                </>
              ) : (
                <>
                  <span className="ssm-sd__chips">{pod ? "Vierer-Pod · " : ""}Kaderstärke {rH ? `#${rH}` : "–"} · {rG ? `#${rG}` : "–"}</span>
                  <span />
                </>
              )}
            </div>
          );
        })}
      </article>
    );
  };
  const showdown = hatShowdown ? (
    <div className="ssm-showdown" data-testid="ssm-showdown">
      <h3 className="bc-gk" title="Balken = Verhältnis der Kaderstärke beider Teams (Top-6-Eignung der Disziplin), kein Ergebnis und keine Prognose.">{naechsterSpieltag?.label ?? "Nächster Spieltag"} · Kaderstärke der Disziplin</h3>
      {showdownPaarungen.map(({ tag, paarung }) => showdownKarte(tag, paarung))}
      {eigene && kartenTeam?.teamId !== eigene.teamId && !duellSatz(eigene.teamId) ? stehtBlock(stehtAufDemSpiel(eigene, ligaDerZeile(eigene), isSeasonEnded ? 0 : verbleibend, maxJeSpieltag, aufstiegPlayoff)) : null}
    </div>
  ) : null;

  /* ------------------------------ Playoff ------------------------------ */
  // Gespielte Duelle, sonst (laufende Saison mit Playoff-Regel) die Paarungen nach heutigem Stand.
  const playoffPaarungen = playoffDuelle && playoffDuelle.length > 0
    ? playoffPaarungenAusErgebnis(playoffDuelle)
    : playoffSerie && playoffSerie.length > 0
    ? playoffSerie.map((d) => ({ nr: d.nr, liga1TeamId: d.liga1TeamId, liga1Rang: d.liga1Rang, liga2TeamId: d.liga2TeamId, liga2Rang: d.liga2Rang, ergebnis: null }))
    : aufstiegPlayoff && !isArchived && !isSeasonEnded && hatLiga && hatWertung
      ? playoffPaarungenNachTabelle(standingsRows, ligaGroesse)
      : [];
  const playoffBlock = !fremd && playoffPaarungen.length > 0 ? (
    <SaisonstandPlayoff
      paarungen={playoffPaarungen}
      serie={playoffSerie}
      arena={playoffArena}
      teamVon={(id) => teamKurz(id) ?? null}
      disziplinName={(id) => playoffDisziplinNamen?.[id] ?? kurzVonKatalogId.get(id) ?? id}
      eigeneTeamId={eigene?.teamId ?? null}
      onTeam={waehleTeam}
    />
  ) : null;
  const playoffOben = Boolean(playoffDuelle?.length || playoffSerie?.length);

  const kontext = (
    <aside className="ssm-kontext" aria-label="Teamkarte und Showdown" {...tastenBereich()}>
      <BcSheet offen={blattOffen} onSchliessen={() => setBlattOffen(false)} titel={kartenTeam?.teamName ?? "Team"} className="ssm-blatt">
        {/* Keine zweite Reiterzeile (Chris, 17./18.12.): Teamkarte und Showdown stehen untereinander im selben Blatt. */}
        <div className="bc-pan__koerper">
          {teamKarte}
          {playoffOben ? playoffBlock : null}
          {showdown}
          {playoffOben ? null : playoffBlock}
        </div>
      </BcSheet>
    </aside>
  );

  return (
    <div className="bc ssm" data-testid="saisonstand-modern" aria-busy={isLoading || undefined}>
      {hero}
      <nav className="ssm-ansichten" role="tablist" aria-label="Ansicht" {...tastenReiter()}>
        {ansichtenReiter.map((a) => (
          <button key={a.id} type="button" role="tab" aria-selected={ansichtJetzt === a.id} className={ansichtJetzt === a.id ? "is-an" : undefined} onClick={() => setAnsicht(a.id)}>
            {a.label}
          </button>
        ))}
      </nav>
      <div className="ssm-arbeit">
        <div className="ssm-haupt">
          {fremd && weltQuelle ? (
            ansichtJetzt === "bestenliste" ? (
              <WeltBestenliste gameState={weltQuelle} kontinent={fremd} stufe={weltWahl.stufe} titel="Beste Spieler" onSpieler={onOpenPlayer} />
            ) : (
              <WeltTabelle gameState={weltQuelle} kontinent={fremd} stufe={weltWahl.stufe} saisonText={saisonAnzeige(selectedSeasonLabel)} />
            )
          ) : null}
          {!fremd && ansicht === "tabelle" ? tabelle : null}
          {!fremd && ansicht === "matrix" ? matrix : null}
          {!fremd && ansicht === "verlauf" ? verlaufAnsicht : null}
          {!fremd && ansicht === "bestenliste" ? bestenliste : null}
        </div>
        {fremd && weltQuelle ? (
          <aside className="ssm-kontext wlt-rand" aria-label="Auslandsliga im Überblick" data-testid="welt-rand">
            {ansichtJetzt === "bestenliste" ? (
              <WeltTabelle gameState={weltQuelle} kontinent={fremd} stufe={weltWahl.stufe} saisonText={saisonAnzeige(selectedSeasonLabel)} kompakt />
            ) : (
              <WeltBestenliste gameState={weltQuelle} kontinent={fremd} stufe={weltWahl.stufe} titel="Beste Spieler" limit={12} kompakt onSpieler={onOpenPlayer} />
            )}
          </aside>
        ) : fremd ? null : kontext}
      </div>
      <div className="bc-sr" aria-live="polite">{fremd ? `${fremd.name}, ${fremdLiga?.name ?? ""}` : kartenTeam ? `Teamkarte: ${kartenTeam.teamName}` : ""}</div>
    </div>
  );
}
