/**
 * REITER "TV-GELDER" (22.12., Konzept `docs/design/marketing-preisgeld-konzept-21-12.md`, Scheibe S1, Mockup `public/mockups/marketing-preisgeld-21-12.html`).
 * Reine Anzeige: alles wird aus denselben Funktionen gelesen, die auch buchen (`ligageld-spielstand.ts`, `tv-geld.ts`). Ohne Ligageld nach der Wertung `null` (der Reiter erscheint nicht).
 */
import { faktorVorhersage, spanneText } from "@/lib/season/season-economy-factors";
import { geldRestAnzeigeSicht } from "@/lib/sponsors/geld-rest-anzeige";
import { geldRestStandVon } from "@/lib/sponsors/geld-rest-stand";
import type { GameState } from "@/lib/data/olyDataTypes";
import { getStaticTeamLogoUrl } from "@/lib/data/mediaAssets";
import { spieltageDerSaison } from "@/lib/finance/finanzen-je-spieltag";
import { einnahmenFaktorAktiv, einnahmenFaktorFuer } from "@/lib/resolve/sponsor-regel";
import { weltBoerseFuer } from "@/lib/resolve/welt-boerse";
import { getLeagueOf } from "@/lib/season/league-split";
import { LIGAGELD, ligageldGesamt } from "@/lib/sponsors/ligageld-modell";
import {
  ligageldHatWertung,
  ligageldLaufendAktiv,
  ligageldLaufendJahr,
  ligageldTeam,
  ligageldWertungAktiv,
  ligageldGewichte,
  ligageldWertungsRang,
  type LigageldTeam,
} from "@/lib/sponsors/ligageld-spielstand";
import { topfStandFuer } from "@/lib/sponsors/sponsor-topf-buchung";
import { tvKorrekturStand, type TvKorrekturStand } from "@/lib/sponsors/tv-geld";

export type TvGelderKlub = {
  teamId: string;
  name: string;
  logo: string | null;
  /** Rang in der Wertung innerhalb der Liga (1 = bester; Bruchzahl bei Gleichstand), `null` ohne Wertung. */
  rang: number | null;
  sockel: number;
  leistung: number;
  saison: number;
  jeSpieltag: number;
  eigen: boolean;
};

export type TvGelderLiga = {
  liga: 1 | 2;
  klubs: number;
  mitte: number;
  sockelJeKlub: number;
  sockelSumme: number;
  leistungSumme: number;
  summe: number;
  /** Betrag des Letzten und des Besten der Liga (Sockel plus Leistung). */
  min: number;
  max: number;
  tabelle: TvGelderKlub[];
};

export type TvGelderFaktor = {
  /** 1 ohne Liga-Faktor-Regel. */
  faktor: number;
  aktiv: boolean;
  boerse: boolean;
  /** TV-Gelder je Klub im Mittel beider Ligen: ohne und mit Faktor. */
  jeKlubOhne: number;
  jeKlub: number;
  fenster: Array<{ saison: number; faktor: number; stand: "jetzt" | "fest" | "prognose"; spanne: string | null; wort: string | null }>;
};

export type TvGelderSeite = {
  saison: number;
  spieltageGesamt: number;
  liga: 1 | 2;
  klubsGesamt: number;
  /** Die laufende Saison zaehlt mit (Stempel `laufend`), sonst nur die Vorjahre. */
  laufend: boolean;
  gewichte: readonly number[];
  /** Die laufende Saison zaehlt mit, aber noch ist kein Spieltag gewertet (reine Anzeige). */
  ohneTabelle: boolean;
  /** `ohneTabelle` und auch keine Vorjahre: der Klub hat noch keinen Platz, sicher ist nur der Sockel, die Leistung ist eine Spanne. */
  offen: boolean;
  faktor: TvGelderFaktor;
  ligen: TvGelderLiga[];
  gesamt: number;
  /** GELD_REST: TV-Geld und feste Sponsoren zahlen den Rest; `stichtag` sagt, ob der Betrag schon fest ist. Fehlt ohne die Regel. */
  restRegel?: { fest: boolean };
  eigeneSponsoren: number | null;
  team: {
    name: string;
    rang: number | null;
    hatWertung: boolean;
    klubs: number;
    sockel: number;
    leistung: number;
    saison: number;
    jeSpieltag: number;
    jePlatz: number;
    min: number;
    max: number;
    /** Anspruch bei Rang 10 (nur ohne Korrektur-Regel gezeigt). */
    beiPlatzZehn: number;
    korrektur: TvKorrekturStand | null;
  };
};

const r1 = (v: number) => Math.round(v * 10) / 10;

function saisonNummer(id: string): number {
  return Number(id.replace(/\D+/g, "")) || 1;
}

export function baueTvGelderSeite(spielstand: GameState, teamId: string): TvGelderSeite | null {
  if (!ligageldWertungAktiv(spielstand)) return null;
  // Vor und im Startdraft zeigt die Seite, was nach dem Draft kommt (reine Anzeige).
  const gameState = geldRestAnzeigeSicht(spielstand);
  const eigen = ligageldTeam(gameState, teamId);
  if (!eigen) return null;
  const n = Math.max(1, spieltageDerSaison(gameState));
  const saison = saisonNummer(gameState.season.id);

  const proLiga = new Map<1 | 2, Array<{ klub: TvGelderKlub; t: LigageldTeam }>>();
  for (const team of gameState.teams) {
    const t = ligageldTeam(gameState, team.teamId);
    if (!t) continue;
    const jahr = ligageldLaufendJahr(gameState, team.teamId);
    const rang = ligageldHatWertung(gameState) ? ligageldWertungsRang(gameState, team.teamId) : null;
    const klub: TvGelderKlub = {
      teamId: team.teamId,
      name: team.name,
      logo: getStaticTeamLogoUrl(team.teamId) ?? team.logoPath ?? null,
      rang,
      sockel: t.sockel,
      leistung: r1(jahr - t.sockel),
      saison: jahr,
      jeSpieltag: jahr / n,
      eigen: team.teamId === teamId,
    };
    const liga = getLeagueOf(gameState, team.teamId) === "liga2" ? 2 : 1;
    (proLiga.get(liga) ?? proLiga.set(liga, []).get(liga)!).push({ klub, t });
  }

  const ligen: TvGelderLiga[] = ([1, 2] as const).flatMap((liga) => {
    const liste = proLiga.get(liga);
    if (!liste?.length) return [];
    const t = liste[0]!.t;
    const summe = r1(liste.reduce((s, x) => s + x.klub.saison, 0));
    const sockelSumme = r1(t.sockel * liste.length);
    return [
      {
        liga,
        klubs: liste.length,
        mitte: t.mitte,
        sockelJeKlub: t.sockel,
        sockelSumme,
        leistungSumme: r1(summe - sockelSumme),
        summe,
        min: ligageldGesamt(t.mitte, t.ligaGroesse, t.ligaGroesse),
        max: ligageldGesamt(t.mitte, 1, t.ligaGroesse),
        tabelle: liste.map((x) => x.klub).sort((a, b) => (a.rang ?? 0) - (b.rang ?? 0) || b.saison - a.saison || a.name.localeCompare(b.name)),
      },
    ];
  });

  const faktorAktiv = einnahmenFaktorAktiv(gameState);
  const faktor = einnahmenFaktorFuer(gameState);
  const fensterRoh = [...(gameState.seasonState.seasonEconomyFactors ?? [])].sort((a, b) => a.horizonIndex - b.horizonIndex);
  const basis = fensterRoh[0]?.factor;
  const verhaeltnis = faktorAktiv && basis && basis > 0 ? faktor / basis : 1;
  const fenster = faktorAktiv
    ? fensterRoh.map((e, i) => {
        const v = faktorVorhersage(fensterRoh, e);
        return {
          saison: saison + i,
          faktor: i === 0 ? faktor : e.factor * verhaeltnis,
          stand: i === 0 ? ("jetzt" as const) : v ? ("prognose" as const) : ("fest" as const),
          spanne: v ? spanneText(v, verhaeltnis) : null,
          wort: v?.wort ?? null,
        };
      })
    : [];

  const meineLiga = ligen.find((l) => l.liga === eigen.liga) ?? ligen[0]!;
  const meins = meineLiga.tabelle.find((k) => k.eigen)!;
  const klubsGesamt = ligen.reduce((s, l) => s + l.klubs, 0);
  const stand = topfStandFuer(gameState);
  const eigeneSponsoren = stand
    ? r1(Object.values(stand.teams).reduce((s, x) => s + x.grundbetrag + x.treue, 0) + 4 * (stand.farbTopf[0]! + stand.farbTopf[1]!))
    : null;

  const ohneTabelle =
    ligageldLaufendAktiv(gameState) && !(gameState.seasonState.matchdayResults ?? []).some((r) => r.seasonId === gameState.seasonState.seasonId);

  return {
    ohneTabelle,
    offen: ohneTabelle && !ligageldHatWertung(gameState),
    saison,
    spieltageGesamt: n,
    liga: eigen.liga,
    klubsGesamt,
    laufend: ligageldLaufendAktiv(gameState),
    gewichte: ligageldGewichte(gameState),
    faktor: {
      faktor,
      aktiv: faktorAktiv,
      boerse: weltBoerseFuer(gameState) === "neu",
      jeKlubOhne: LIGAGELD.summeJeKlub,
      jeKlub: r1(LIGAGELD.summeJeKlub * faktor),
      fenster,
    },
    ligen,
    gesamt: r1(ligen.reduce((s, l) => s + l.summe, 0)),
    ...(geldRestStandVon(gameState) ? { restRegel: { fest: geldRestStandVon(gameState)!.stichtag != null } } : {}),
    eigeneSponsoren,
    team: {
      name: meins.name,
      rang: meins.rang,
      hatWertung: ligageldHatWertung(gameState),
      klubs: meineLiga.klubs,
      sockel: meins.sockel,
      leistung: meins.leistung,
      saison: meins.saison,
      jeSpieltag: meins.jeSpieltag,
      jePlatz: meineLiga.klubs > 1 ? r1(((1 - LIGAGELD.sockelAnteil) * meineLiga.mitte * 2) / (meineLiga.klubs - 1)) : 0,
      min: meineLiga.min,
      max: meineLiga.max,
      beiPlatzZehn: ligageldGesamt(meineLiga.mitte, Math.min(10, meineLiga.klubs), meineLiga.klubs),
      korrektur: tvKorrekturStand(gameState, teamId),
    },
  };
}
