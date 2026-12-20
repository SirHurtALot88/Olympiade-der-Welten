"use client";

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
  nebelBreite,
  type ExperteIn,
  type LigaFelder,
  type PpSpieltag,
  type SpielerRaenge,
  type VerletzungsAnzeige,
} from "@/lib/foundation/spielerprofil-modell";
import { marketabilityFuerSpieler, type MarktMarketabilitySicht } from "@/lib/marketing/marketing-markt";
import { baueFormMoralAnzeige, moralUrsachen, type FormMoralAnzeige } from "@/lib/lineups/form-moral-anzeige";
import { einsatzlisteKulisseBild } from "@/lib/lineups/einsatzliste-kulisse-bild";
import type { PlayerGeneratorAttributeKey } from "@/lib/player-generator/official-discipline-weights";
import { charakterAnzeigeFuer, type CharakterAnzeige } from "@/lib/persoenlichkeit/persoenlichkeit-anzeige";
import { persoenlichkeitsRegelFuer } from "@/lib/resolve/persoenlichkeits-regel";
import { gehaltsLageFuer, type GehaltsLageErgebnis } from "@/lib/contracts/gehalts-lage-spielstand";
import { bracketLeistungsFaktor } from "@/lib/contracts/vertragswert-spielstand";
import { alterAnzeigeFuerSpieler, type AlterWorte, KEINE_ALTER_WORTE } from "@/lib/alter/alter-anzeige";
import {
  baueBereichsPotenzial,
  faehigkeitVon,
  ovrKennlinieFuer,
  potenzialAufOvrSkala,
  type BereichPotenzial,
} from "@/lib/foundation/spielerprofil-potenzial-modell";

export type SpielerprofilModell = {
  gameState: GameState | null;
  nebel: boolean;
  /** Breite der Bereiche im Nebel: 10 unbekannt, 5 beobachtet. */
  nebelBreite: 0 | 5 | 10;
  verletzung: VerletzungsAnzeige;
  raenge: SpielerRaenge | null;
  /** Vergleichsfelder „Liga“ fuer die Stufenfarben (Farbkonzept); `null` ohne Spielstand. */
  liga: LigaFelder | null;
  ppReihe: PpSpieltag[];
  form: FormMoralAnzeige | null;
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
  /**
   * Gehalt aus der Lage (Scheibe G2, 19.12., nur Anzeige): Marktgehalt, Forderung an das eigene Team und Gehaltslücke. `null`, solange der Stempel
   * `gehaltsModell` nicht „lage“ ist (oder der Oberschalter fehlt) und für fremde Spieler (deren Forderung ist nicht bekannt, Scheibe N1).
   */
  gehaltsLage: GehaltsLageErgebnis | null;
  /** Alter in Jahren (Regel `alterRegel`); `null`, solange es keins gibt (Regel aus, Spielstand ohne Lebenslauf, kein Spielstand-Kontext). */
  alter: number | null;
  /** Verlaufs- und Risiko-Wort zum Alter; nur bei voller Aufdeckung oder eigenem Spieler gefuellt (`lib/alter/alter-anzeige.ts`). */
  alterWorte: AlterWorte;
  /**
   * Potenzial auf der Skala der Stärke (20.12.): Gleichwert, „bis“ und Luft im Kopf, dazu das Potenzial je Bereich für die Hover-Karte.
   * Nur bei sichtbarem Potenzial (eigener Spieler mit voll aufgedecktem Potenzial); sonst leer. `bis` nur, wenn der Gleichwert über der Stärke liegt.
   */
  potenzial: { gleichwert: number | null; bis: number | null; luft: number | null; bereiche: BereichPotenzial[] };
};

/**
 * Alles, was Seite und Kurzprofil zusätzlich zum `PlayerDetailDrawerData` brauchen und aus dem GameState kommt.
 * Ohne GameState (Kontext fehlt) bleiben Ränge, PP-Reihe und Form leer; die Ansicht blendet sie aus.
 */
export function useSpielerprofilModell(data: PlayerDetailDrawerData): SpielerprofilModell {
  const kontext = useFoundationStateOptional();
  const gameState = kontext?.gameState ?? null;
  const betrachterTeamId = kontext?.activeManagerTeamId ?? null;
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
    const form = gameState ? baueFormMoralAnzeige(gameState, data.playerId) : null;
    const moralGruende = gameState && !nebel ? moralUrsachen(gameState, data.playerId, data.teamId, 4) : [];
    const marketability = gameState ? marketabilityFuerSpieler(gameState, betrachterTeamId, data.playerId, breite) : null;
    const experte = bestimmeExperte(data, 6);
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
    const gehaltsSpieler = gameState && eigen ? gameState.players.find((eintrag) => eintrag.id === data.playerId) ?? null : null;
    const gehaltsEintrag = gehaltsSpieler && gameState ? gameState.rosters.find((eintrag) => eintrag.playerId === gehaltsSpieler.id && eintrag.teamId === data.teamId) ?? null : null;
    const gehaltsLage =
      gameState && gehaltsSpieler && gehaltsEintrag && betrachterTeamId
        ? gehaltsLageFuer(gameState, gehaltsSpieler, betrachterTeamId, { leistungsFaktor: bracketLeistungsFaktor(gameState, gehaltsSpieler, gehaltsEintrag) }, gehaltsEintrag)
        : null;
    const { alter, worte: alterWorte } = gameState ? alterAnzeigeFuerSpieler(gameState, data.playerId, eigen, data.revealConfidencePct) : { alter: null, worte: KEINE_ALTER_WORTE };
    const potenzialSpieler = gameState?.players.find((eintrag) => eintrag.id === data.playerId) ?? null;
    const kennlinie = gameState && ovrKarte ? ovrKennlinieFuer(gameState, (id) => ovrKarte.get(id)?.ovrNormalized, ovrKarte) : null;
    const aufOvr = nebel
      ? null
      : potenzialAufOvrSkala({
          ovr: data.ovr != null && data.ovr > 0 ? data.ovr : null,
          faehigkeit: faehigkeitVon(potenzialSpieler) ?? data.developmentInsight?.currentRating ?? null,
          potenzial: data.potential,
          kennlinie,
        });
    const potenzial = {
      gleichwert: aufOvr?.gleichwert ?? null,
      bis: aufOvr && aufOvr.luft >= 0.05 ? aufOvr.gleichwert : null,
      luft: aufOvr && aufOvr.luft >= 0.05 ? aufOvr.luft : null,
      bereiche: nebel || data.potential == null ? [] : baueBereichsPotenzial(data.attributeCeilingPreview, Object.fromEntries(data.axisCards.map((karte) => [karte.id, karte.value]))),
    };
    return {
      gameState,
      nebel,
      nebelBreite: breite,
      verletzung,
      raenge,
      liga,
      ppReihe,
      form,
      moralGruende,
      marketability,
      experte,
      werte,
      besteDisziplin: beste,
      kulisseUrl: einsatzlisteKulisseBild(beste),
      disziplinLabel: (id: string) => namen.get(id) ?? id,
      kaderIds,
      charakter,
      gehaltsLage,
      alter,
      alterWorte,
      potenzial,
    };
  }, [data, gameState, betrachterTeamId]);
}
