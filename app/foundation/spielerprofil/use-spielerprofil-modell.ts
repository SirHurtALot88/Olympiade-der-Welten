"use client";

import { gesamtwertAufNeueSkala } from "@/lib/resolve/attribut-skala";
import { useMemo } from "react";

import type { GameState } from "@/lib/data/olyDataTypes";
import { useFoundationStateOptional } from "@/lib/foundation/foundation-state-context";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { getCachedPlayerRatingContractMap } from "@/lib/foundation/player-rating-contract";
import {
  attributWerteAusDaten,
  baueLigaFelder,
  baueMatchdayPpReihe,
  berechneSpielerRaenge,
  besteDisziplinId,
  bestimmeExperte,
  bestimmeVerletzung,
  hatNebel,
  grobBereich, nebelBreite,
  type ExperteIn,
  type LigaFelder,
  type PpSpieltag,
  type SpielerRaenge,
  type VerletzungsAnzeige,
} from "@/lib/foundation/spielerprofil-modell";
import { marketabilityFuerSpieler, type MarktMarketabilitySicht } from "@/lib/marketing/marketing-markt";
import { baueFormMoralAnzeige, moralUrsachen, type FormMoralAnzeige } from "@/lib/lineups/form-moral-anzeige";
import { moralGrundText } from "@/lib/morale/moral-grund-text";
import { einsatzlisteKulisseBild } from "@/lib/lineups/einsatzliste-kulisse-bild";
import type { PlayerGeneratorAttributeKey } from "@/lib/player-generator/official-discipline-weights";
import { vertragsCharakterText, vertragsCharakterVon } from "@/lib/persoenlichkeit/vertrags-charakter";
import { leistungsGehaltAktivFuer } from "@/lib/resolve/leistungs-gehalt";
import { charakterAnzeigeFuer, type CharakterAnzeige } from "@/lib/persoenlichkeit/persoenlichkeit-anzeige";
import { persoenlichkeitsRegelFuer } from "@/lib/resolve/persoenlichkeits-regel";
import { gehaltImNebelFuer } from "@/app/foundation/spieler-modern/spieler-modell";
import { gehaltsLageFuer, type GehaltsLageErgebnis } from "@/lib/contracts/gehalts-lage-spielstand";
import { bracketLeistungsFaktor } from "@/lib/contracts/vertragswert-spielstand";
import { alterAnzeigeFuerSpieler, type AlterWorte, KEINE_ALTER_WORTE } from "@/lib/alter/alter-anzeige";
import { bereichLigaFelder, bereichSkalaFuer, type BereichLigaFelder } from "@/lib/foundation/bereich-relativ";
import { baueStaerkePotenzial, mitPotenzialKopf, staerkeSkalaFuer, type StaerkePotenzial } from "@/lib/foundation/spielerprofil-potenzial-modell";
import { anzeigeText, potenzialAnzeigeFuer } from "@/lib/foundation/potenzial-anzeige";
import { ligaFeldJeKader } from "@/lib/foundation/team-seite-modell";
import { marktwertSpanneDerSaison } from "@/lib/foundation/spielerprofil-marktwert";
import { mitSpannenSaat } from "@/lib/resolve/spannen-saat";
import { potenzialUnsicherFuer } from "@/lib/resolve/potenzial-unsicher";
import { potenzialSpanneFuerSpieler } from "@/lib/scouting/scout-potenzial";
import { computeCurrentAbilityScore } from "@/lib/scouting/current-ability-score";
import type { MwAnzeige } from "@/lib/marktwert/marktwert-anzeige";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { scoutFundWissensStufe } from "@/lib/scouting/scout-auftraege";
import { matrixStandFuer } from "@/lib/player-generator/matrix-stand";

export type SpielerprofilModell = {
  gameState: GameState | null;
  nebel: boolean;
  /** Breite der Bereiche im Nebel: 10 unbekannt, 5 beobachtet. */
  nebelBreite: 0 | 5 | 10;
  /** Scouting-Spannen eines fremden Spielers (Stempel `scoutSpannen`); dann zeigen Disziplinen, Stärke und Potenzial diese statt Zahlen. */
  spannen: PlayerDetailDrawerData["scoutSpannen"];
  verletzung: VerletzungsAnzeige;
  raenge: SpielerRaenge | null;
  /** Vergleichsfelder „Liga“ fuer die Stufenfarben (Farbkonzept); `null` ohne Spielstand. */
  liga: LigaFelder | null;
  ppReihe: PpSpieltag[];
  form: FormMoralAnzeige | null;
  /** Fremder Spieler: seine Moral kennt nur sein Klub. `form.moral` ist dann `null`, `moralGruende` leer; die Ansicht zeigt „?“. */
  moralVerdeckt: boolean;
  moralGruende: Array<{ id: string; label: string; delta: number }>;
  /** Marketability für das aktive Team (Stufe nach Scouting), dieselbe Rechnung wie im Transfermarkt; `null`, wenn Marketing nicht gilt. */
  marketability: MarktMarketabilitySicht | null;
  experte: ExperteIn[];
  werte: Partial<Record<PlayerGeneratorAttributeKey, number | null>>;
  besteDisziplin: string | null;
  kulisseUrl: string | null;
  disziplinLabel: (id: string) => string;
  /** Kollegen im Kader (für Blättern), in Kaderreihenfolge. */
  kaderIds: string[];
  /**
   * Charakter des Spielers (Persönlichkeitswerte, Scheibe A, 16.12.): `null`, solange die Regel `persoenlichkeitsRegel` im Spielstand nicht „neu“ ist
   * (dann sieht das Profil aus wie bisher). Zahlen nur bei Spielern des Teams des aktiven Managers, fremde je nach Aufdeckung nur Begriff und Beiwort.
   */
  charakter: CharakterAnzeige | null;
  /** Vertrags-Charakter (nur neue Spiele): eigene Spieler immer, fremde erst nach dem Scouting, „Profi“ nie. */
  vertragsCharakter: { wort: string; satz: string } | null;
  /**
   * Gehalt aus der Lage (Scheibe G2, 19.12., nur Anzeige): Marktgehalt, Forderung an das eigene Team und Gehaltslücke. `null`, solange der Stempel
   * `gehaltsModell` nicht „lage“ ist (oder der Oberschalter fehlt) und für fremde Spieler (deren Forderung ist nicht bekannt, Scheibe N1).
   */
  gehaltsLage: GehaltsLageErgebnis | null;
  /** Verdecktes Gehalt eines fremden Spielers im Spannen-Spiel: dieselbe Stufe wie in der Liste „Spieler“. */
  gehaltNebel: { text: string; jeSpieltag: string } | null;
  /** Alter in Jahren (Regel `alterRegel`); `null`, solange es keins gibt (Regel aus, Spielstand ohne Lebenslauf, kein Spielstand-Kontext). */
  alter: number | null;
  /** Verlaufs- und Risiko-Wort zum Alter; nur bei voller Aufdeckung oder eigenem Spieler gefuellt (`lib/alter/alter-anzeige.ts`). */
  alterWorte: AlterWorte;
  /**
   * Stärke und Potenzial aus den zwölf Attributen (20.12.): Stärke = Mittel der Attribute heute, Potenzial = Mittel der Decken, je Bereich das Mittel von drei.
   * Das Potenzial gibt es nur bei sichtbarer Decke (eigener Spieler); im Nebel ist alles leer. Der OVR der Liga ist davon getrennt (`data.ovr`).
   */
  staerkePotenzial: StaerkePotenzial;
  /** Stärke und Potenzial als Text für Reiter Entwicklung und Kurzprofil (dieselbe Skala wie der Kopf, im Nebel als Bereich). */
  potenzialReiter: { staerke: string | null; potenzial: string | null; luecke: number | null; lueckeBis: number | null };
  /** Rohmittel auf die Skala der Stärke (Bereichswerte im Überblick); ohne Anker der Rohwert. */
  staerkeRelativ: (roh: number) => number;
  /** Vergleichsfelder der Stärke für die Stufenfarbe: alle Spieler im Spiel (Absolut) und die besten sechs je Kader der Liga (Liga). */
  staerkeFelder: { absolut: number[]; liga: number[] };
  /** Farbe von POW bis SOC: beste sechs je Kader der Liga (dieselbe wie bei den Disziplinen). */
  bereichFelder?: BereichLigaFelder | null;
  /** Gehört der Spieler einem Team, das der Betrachter nicht steuert? Dann heißt es „bei X-Y“ statt „im Kader“; sonst `null`. */
  fremdesTeam: { name: string; kurz: string } | null;
  /** Spanne für den Marktwert einer Saison-Zeile; `null` = genaue Zahl zeigen (`spielerprofil-marktwert.ts`). */
  marktwertSpanneSaison: (wert: number | null | undefined, laeuft: boolean) => MwAnzeige | null;
};

/** Moral sieht nur der eigene Klub. Ohne aktives Team (kein Spielkontext) wird nichts verdeckt. */
export function istMoralVerdeckt(teamId: string | null | undefined, betrachterTeamId: string | null | undefined): boolean {
  return Boolean(betrachterTeamId) && teamId !== betrachterTeamId;
}

/**
 * Profildaten ohne das, was nur der Klub des Spielers weiss: bei fremden Spielern faellt `morale` (Wert, Gruende, Stimmung zum Vertrag) weg.
 * Seite und Kurzprofil reichen DIESE Daten an alle Reiter weiter, damit kein Reiter die Moral einzeln verdecken muss.
 */
export function useMoralSicht(data: PlayerDetailDrawerData): PlayerDetailDrawerData {
  const betrachterTeamId = useFoundationStateOptional()?.activeManagerTeamId ?? null;
  const verdeckt = istMoralVerdeckt(data.teamId, betrachterTeamId);
  return useMemo(() => (verdeckt ? { ...data, morale: null } : data), [data, verdeckt]);
}

/**
 * Alles, was Seite und Kurzprofil zusätzlich zum `PlayerDetailDrawerData` brauchen und aus dem GameState kommt.
 * Ohne GameState (Kontext fehlt) bleiben Ränge, PP-Reihe und Form leer; die Ansicht blendet sie aus.
 */
export function useSpielerprofilModell(data: PlayerDetailDrawerData): SpielerprofilModell {
  const kontext = useFoundationStateOptional();
  const gameState = kontext?.gameState ?? null;
  const betrachterTeamId = kontext?.activeManagerTeamId ?? null;
  const steuerbareTeamIds = kontext?.foundationManageableTeamIds;
  return useMemo(() => {
    const nebel = hatNebel(data);
    const breite = nebelBreite(data);
    const verletzung = bestimmeVerletzung(data, gameState);
    const ids = data.disciplineValues.map((zeile) => zeile.id);
    const raenge = gameState ? berechneSpielerRaenge(gameState, data.playerId, ids, betrachterTeamId) : null;
    const ligaBezug = data.teamId ?? betrachterTeamId;
    const ovrKarte = gameState ? getCachedPlayerRatingContractMap(gameState) : null;
    const liga = gameState ? baueLigaFelder(gameState, ligaBezug, ids, (id) => ovrKarte?.get(id)?.ovrNormalized) : null;
    const ppReihe = gameState ? baueMatchdayPpReihe(gameState, data.playerId) : [];
    const moralVerdeckt = istMoralVerdeckt(data.teamId, betrachterTeamId);
    const rohForm = gameState ? baueFormMoralAnzeige(gameState, data.playerId) : null;
    const form = rohForm && moralVerdeckt ? { ...rohForm, moral: null, moralPct: 0 } : rohForm;
    const moralGruende = gameState && !nebel && !moralVerdeckt ? moralUrsachen(gameState, data.playerId, data.teamId, 4).map((g) => ({ ...g, label: moralGrundText(g.id, g.label) })) : [];
    const marketability = gameState ? marketabilityFuerSpieler(gameState, betrachterTeamId, data.playerId, breite) : null;
    const experte = bestimmeExperte(data, 6, matrixStandFuer(gameState));
    const werte = attributWerteAusDaten(data);
    const beste = besteDisziplinId(data);
    const namen = new Map(data.disciplineValues.map((zeile) => [zeile.id, zeile.label] as const));
    const kaderIds =
      gameState && data.teamId
        ? gameState.rosters.filter((eintrag) => eintrag.teamId === data.teamId).map((eintrag) => eintrag.playerId)
        : [];
    const regelAn = gameState ? persoenlichkeitsRegelFuer(gameState) === "neu" : false;
    const spieler = regelAn ? gameState?.players.find((eintrag) => eintrag.id === data.playerId) ?? null : null;
    const eigen = Boolean(data.teamId && betrachterTeamId && data.teamId === betrachterTeamId);
    const charakter = spieler ? charakterAnzeigeFuer(spieler, eigen, data.revealConfidencePct) : null;
    const vertragsCharakter =
      spieler && charakter && charakter.stufe > 0 && leistungsGehaltAktivFuer(gameState)
        ? vertragsCharakterText(vertragsCharakterVon(spieler), charakter.gender === "f")
        : null;
    const gehaltsSpieler = gameState && eigen ? gameState.players.find((eintrag) => eintrag.id === data.playerId) ?? null : null;
    const gehaltsEintrag = gehaltsSpieler && gameState ? gameState.rosters.find((eintrag) => eintrag.playerId === gehaltsSpieler.id && eintrag.teamId === data.teamId) ?? null : null;
    const gehaltsLage =
      gameState && gehaltsSpieler && gehaltsEintrag && betrachterTeamId
        ? gehaltsLageFuer(gameState, gehaltsSpieler, betrachterTeamId, { leistungsFaktor: bracketLeistungsFaktor(gameState, gehaltsSpieler, gehaltsEintrag) }, gehaltsEintrag)
        : null;
    const { alter, worte: alterWorte } = gameState ? alterAnzeigeFuerSpieler(gameState, data.playerId, eigen, data.revealConfidencePct) : { alter: null, worte: KEINE_ALTER_WORTE };
    const staerkeSkala = gameState ? staerkeSkalaFuer(gameState) : null;
    // Potenzialwert des Spiels (Fähigkeitsskala): genau beim eigenen Spieler mit Scouting 5, sonst die Spanne des Scouts (nie der wahre Wert).
    // UNSICHERES POTENZIAL: beim eigenen Spieler dieselbe Spanne wie Listen und Scouting (`potenzialSpanne` mit Mindestbreite), nie eine Einzelzahl.
    const eigenerSpieler =
      gameState && !data.scoutSpannen && data.teamId && data.teamId === betrachterTeamId && potenzialUnsicherFuer(gameState) === "neu"
        ? (gameState.players.find((eintrag) => eintrag.id === data.playerId) ?? null)
        : null;
    const eigeneSpanne = gameState && eigenerSpieler ? potenzialSpanneFuerSpieler(gameState, eigenerSpieler, 100, Math.round(computeCurrentAbilityScore(eigenerSpieler.coreStats) ?? 0)) : null;
    const bereich = eigeneSpanne ? { min: eigeneSpanne.von, max: eigeneSpanne.bis } : data.scoutPotential?.potentialRange;
    const potenzialRoh =
      !eigeneSpanne && typeof data.potential === "number" && Number.isFinite(data.potential)
        ? { von: data.potential, bis: data.potential }
        : bereich && Number.isFinite(bereich.min) && Number.isFinite(bereich.max)
          ? { von: bereich.min, bis: bereich.max }
          : null;
    // ATTRIBUT-SKALA (21.12.): das Potenzial steht auf der alten Skala, die Attribute (und damit der Gesamtwert) auf der gestreckten; ohne Stempel unveraendert.
    const potenzialWert = potenzialRoh && gameState ? { von: gesamtwertAufNeueSkala(gameState, potenzialRoh.von), bis: gesamtwertAufNeueSkala(gameState, potenzialRoh.bis) } : potenzialRoh;
    // Kopfzahlen des Potenzials aus der gemeinsamen Anzeige (`potenzial-anzeige.ts`), damit Profil und Listen dasselbe zeigen.
    const anzeige = gameState ? potenzialAnzeigeFuer(gameState, data.playerId) : null;
    const potenzialKopf = anzeige && potenzialRoh ? anzeige.potenzialSpanne(potenzialRoh.von, potenzialRoh.bis) : null;
    const staerkePotenzial: StaerkePotenzial = nebel || data.scoutSpannen
      ? { staerke: null, staerkeRoh: null, potenzialRoh: null, potenzial: null, potenzialBis: null, luft: null, skala: null, bereiche: [] }
      : mitPotenzialKopf(baueStaerkePotenzial(werte, data.attributeCeilingPreview, staerkeSkala, potenzialWert), potenzialKopf, anzeige?.potenzial ?? null);
    // Die Reiter Entwicklung und Kurzprofil zeigen dieselben Zahlen wie der Kopf; im Nebel Bereich statt Zahl.
    const insightSpanne = data.developmentInsight?.potentialRangeDisplay;
    const potenzialSpanneReiter = nebel && anzeige && insightSpanne ? anzeige.potenzialSpanne(insightSpanne.min, insightSpanne.max) : potenzialKopf;
    const potenzialReiter = {
      staerke: nebel ? grobBereich(anzeige ? Math.min(99, anzeige.staerke) : null, nebelBreite(data) || 5) : staerkePotenzial.staerke != null ? String(Math.round(staerkePotenzial.staerke)) : null,
      // Eigene Spieler: wie im Kopf, die untere Zahl der Spanne liegt nie unter der heutigen Stärke.
      potenzial: potenzialSpanneReiter
        ? anzeigeText(
            !nebel && staerkePotenzial.staerke != null
              ? { ...potenzialSpanneReiter, von: Math.min(potenzialSpanneReiter.bis, Math.max(potenzialSpanneReiter.von, Math.round(staerkePotenzial.staerke))) }
              : potenzialSpanneReiter,
          )
        : null,
      luecke: !nebel && staerkePotenzial.luft != null ? staerkePotenzial.luft : null,
      // Nur unsicheres Potenzial: oberes Ende der Luft, damit auch sie eine Spanne ist.
      lueckeBis:
        !nebel && gameState && potenzialUnsicherFuer(gameState) === "neu" && staerkePotenzial.potenzialBis != null && staerkePotenzial.staerke != null
          ? Math.max(0, staerkePotenzial.potenzialBis - staerkePotenzial.staerke)
          : null,
    };
    const staerkeFelder = {
      absolut: staerkeSkala?.feld ?? [],
      liga: gameState && staerkeSkala ? ligaFeldJeKader(gameState, ligaBezug ?? "", (id) => staerkeSkala.jeSpieler.get(id)) : [],
    };
    const eigeneTeamIds = [...(steuerbareTeamIds ?? []), ...(betrachterTeamId ? [betrachterTeamId] : [])];
    const fremd = Boolean(gameState && data.teamId && eigeneTeamIds.length > 0 && !eigeneTeamIds.includes(data.teamId));
    const fremdesTeam = fremd
      ? { name: data.teamName ?? "anderem Team", kurz: gameState?.teams.find((team) => team.teamId === data.teamId)?.shortCode ?? data.teamName ?? "anderem Team" }
      : null;
    const nebelMarkt = Boolean(data.marktwertSpanne && !data.marktwertSpanne.exakt);
    const marktwertSicht = {
      playerId: data.playerId,
      lageSchluessel: gameState ? mitSpannenSaat(gameState, data.playerId) : data.playerId,
      spanne: data.marktwertSpanne ?? null,
      stufe: nebelMarkt && gameState ? eigeneTeamIds.reduce((m, teamId) => Math.max(m, scoutFundWissensStufe(gameState, teamId, data.playerId)), 0) : 0,
      alter: nebelMarkt && gameState ? alterVonSpieler(gameState, data.playerId) : null,
    };
    return {
      gameState,
      fremdesTeam,
      marktwertSpanneSaison: (wert: number | null | undefined, laeuft: boolean) => marktwertSpanneDerSaison(marktwertSicht, wert, laeuft),
      nebel,
      nebelBreite: breite,
      spannen: data.scoutSpannen ?? null,
      // Unter den Spannen verriete jeder Disziplin-Rang (auch grob) mehr als die Spanne selbst; PP-Raenge sind Ergebnisse und bleiben.
      verletzung,
      raenge: data.scoutSpannen && nebel && raenge ? { ...raenge, disziplinen: new Map(), kaderStaerkeBeste6: new Map() } : raenge,
      liga,
      ppReihe,
      form,
      moralVerdeckt,
      moralGruende,
      marketability,
      experte,
      werte,
      besteDisziplin: beste,
      kulisseUrl: einsatzlisteKulisseBild(beste),
      disziplinLabel: (id: string) => namen.get(id) ?? id,
      kaderIds,
      charakter,
      vertragsCharakter,
      gehaltsLage,
      gehaltNebel: gameState && data.salary == null && data.scoutSpannen ? gehaltImNebelFuer(gameState, betrachterTeamId, data.playerId, data.teamId) : null,
      alter,
      alterWorte,
      staerkePotenzial,
      potenzialReiter,
      // Bereichswerte (POW bis SOC) stehen im Profil auf derselben Skala wie die Stärke (Chris, 22.12.); ohne Anker der Rohwert.
      staerkeRelativ: bereichSkalaFuer(gameState),
      bereichFelder: gameState ? bereichLigaFelder(gameState, ligaBezug) : null,
      staerkeFelder,
    };
  }, [data, gameState, betrachterTeamId, steuerbareTeamIds]);
}
