/**
 * BAUZEIT FUER GEBAEUDE (07.12.). Regel, Stempel und Rueckweg: `lib/resolve/bauzeit-regel.ts`, Doku `docs/design/bauzeit-07-12.md`.
 *
 * Chris, 07.12.: „bitte bei den gebaeuden noch eine bauzeit mit einbauen je hoeher die stufe desto laenger dauert es“.
 *
 * WIE ES RECHNET (EINE Stelle, Anzeige und Buchung lesen dieselben Funktionen):
 *   - Bauzeit in GEBUCHTEN Spieltagen je Zielstufe (`BAUZEIT_SPIELTAGE`), nicht in Kalendertagen.
 *   - Der Baufortschritt ist eine laufende Zahl ueber alle Saisons: `bauPosition` = Saison x Spieltage je Saison + komplett gewertete
 *     Spieltage der laufenden Saison. Ein Bau merkt sich nur `fertigPos`; fertig ist er, sobald die Position diese Marke erreicht.
 *     Das ist idempotent (doppeltes Buchen eines Spieltags zaehlt nicht doppelt) und laeuft ueber den Saisonwechsel weiter.
 *   - Bezahlt wird beim Baubeginn. Die Stufe im Bestand (`teamFacilities`) bleibt bis zur Fertigstellung die alte; damit wirken
 *     Wirkung, Unterhalt, Einnahmen und Zustand der alten Stufe weiter, ohne dass irgendein Wirkungsweg etwas von Bauzeit wissen muss.
 *   - Je Team und Gebaeude hoechstens ein Bau (`seasonState.gebaeudeBauten[teamId][facilityId]`).
 *   - Fertig wird beim Buchen des Spieltags, an dem die Zeit ablaeuft (`schliesseBauzeitAb`, aufgerufen vom Spieltags-Buchen). Die neue
 *     Stufe wirkt ab dem naechsten Spieltag.
 */
import type { FacilityEventRecord, GameState } from "@/lib/data/olyDataTypes";
import { FACILITY_CATALOG_BY_ID, type FacilityId } from "@/lib/facilities/facility-catalog";
import { FACILITY_CONDITION_FULL } from "@/lib/facilities/facility-condition";
import { getMatchdayScoringProgress } from "@/lib/season/season-discipline-schedule";
import { bauzeitWirktFuer } from "@/lib/resolve/bauzeit-regel";

export { BAUZEIT_SPIELTAGE, bauzeitFuerStufe, bauzeitText } from "@/lib/facilities/bauzeit-tabelle";
import { bauzeitFuerStufe } from "@/lib/facilities/bauzeit-tabelle";

export type GebaeudeBau = {
  facilityId: string;
  /** Stufe im Bestand, solange gebaut wird. */
  vonStufe: number;
  /** Stufe, die mit der Fertigstellung gilt. */
  zielStufe: number;
  /** Bauzeit in gebuchten Spieltagen (aus der Tabelle beim Start eingefroren). */
  bauzeit: number;
  /** `bauPosition` beim Start. */
  startPos: number;
  /** Fertig, sobald `bauPosition` diese Marke erreicht. */
  fertigPos: number;
  /** Bezahlte Kosten (C), nur zur Anzeige. */
  kosten: number;
  /** Specialist Wing: die beim Baubeginn gewaehlte Variante. */
  variante?: string | null;
  gestartetAm: string;
};

export type GebaeudeBauten = Record<string, Partial<Record<string, GebaeudeBau>>>;

export type BauAnsicht = GebaeudeBau & {
  /** Noch zu buchende Spieltage bis zur Fertigstellung (mindestens 1, solange der Bau laeuft). */
  noch: number;
  /** 0..1 */
  fortschritt: number;
  fertigAn: { saisonNr: number; tag: number };
};

function saisonNummer(gameState: Pick<GameState, "season" | "seasonState">): number {
  const id = gameState.season?.id ?? gameState.seasonState?.seasonId ?? "";
  const n = Number(/season-(\d+)/i.exec(id)?.[1] ?? /(\d+)\s*$/.exec(id)?.[1]);
  return Number.isFinite(n) && n > 0 ? n : 1;
}

/** Spieltage je Saison (heute 20). */
export function bauSpieltageJeSaison(gameState: Pick<GameState, "season">): number {
  return Math.max(1, gameState.season?.matchdayIds?.length ?? 20);
}

/** Komplett gewertete Spieltage der laufenden Saison (D1 und D2 gebucht). */
export function gebuchteSpieltage(gameState: GameState): number {
  const ids = gameState.season?.matchdayIds ?? [];
  let n = 0;
  for (const id of ids) if (getMatchdayScoringProgress(gameState, id).completion === "complete") n += 1;
  return n;
}

/** Die laufende Zahl der komplett gewerteten Spieltage ueber alle Saisons. Der Bau-Takt. */
export function bauPosition(gameState: GameState): number {
  return saisonNummer(gameState) * bauSpieltageJeSaison(gameState) + gebuchteSpieltage(gameState);
}

/** Spieltage der laufenden Saison, die noch nicht komplett gewertet sind. */
export function verbleibendeSpieltage(gameState: GameState): number {
  return Math.max(0, bauSpieltageJeSaison(gameState) - gebuchteSpieltage(gameState));
}

/**
 * Taugt ein Bau mit `spieltage` Bauzeit noch in dieser Saison? Mitten in der Saison nur, wenn er VOR dem letzten Spieltag fertig wird. In der
 * Preseason (noch nichts gewertet) und zwischen den Saisons zaehlt die naechste Saison: dort immer ja. Fuer die KI-Planung.
 */
export function bauzeitPasstInSaison(gameState: GameState, spieltage: number): boolean {
  if (spieltage <= 0) return true;
  const gebucht = gebuchteSpieltage(gameState);
  const rest = bauSpieltageJeSaison(gameState) - gebucht;
  if (gebucht === 0 || rest <= 0) return true;
  return spieltage < rest;
}

/** Hat Bauzeit fuer diesen Spielstand: Stempel „neu“ und keine Notbremse. */
export function bauzeitAktiv(gameState: GameState): boolean {
  return bauzeitWirktFuer(gameState);
}

/** An welchem Spieltag (Saison, Tag 1..20) die Zeit ablaeuft: der Spieltag, dessen Buchen die Marke erreicht. */
export function fertigAnVonMarke(gameState: Pick<GameState, "season">, fertigPos: number): { saisonNr: number; tag: number } {
  const laenge = bauSpieltageJeSaison(gameState);
  const p = Math.max(0, fertigPos - 1);
  return { saisonNr: Math.floor(p / laenge), tag: (p % laenge) + 1 };
}

/** Der Bau eines Gebaeudes, falls einer laeuft (mit Restzeit und Fortschritt). Rein. */
export function leseGebaeudeBau(gameState: GameState, teamId: string, facilityId: string, positionVorgabe?: number): BauAnsicht | null {
  const bau = gameState.seasonState?.gebaeudeBauten?.[teamId]?.[facilityId];
  if (!bau) return null;
  const position = positionVorgabe ?? bauPosition(gameState);
  const noch = Math.max(1, bau.fertigPos - position);
  const fortschritt = bau.bauzeit > 0 ? Math.min(1, Math.max(0, (bau.bauzeit - noch) / bau.bauzeit)) : 1;
  return { ...bau, noch, fortschritt, fertigAn: fertigAnVonMarke(gameState, bau.fertigPos) };
}

/** Alle laufenden Bauten eines Teams. */
export function leseTeamBauten(gameState: GameState, teamId: string): BauAnsicht[] {
  const eintraege = gameState.seasonState?.gebaeudeBauten?.[teamId];
  if (!eintraege) return [];
  const position = bauPosition(gameState);
  return Object.keys(eintraege)
    .map((id) => leseGebaeudeBau(gameState, teamId, id, position))
    .filter((b): b is BauAnsicht => b != null);
}

/**
 * Was ein Ausbau auf `zielStufe` JETZT an Bauzeit braucht: `null`, wenn keine (Regel aus, Stufe 0, Notbremse). Anzeige (Seite, Vorschau) und
 * Buchung lesen dieselbe Funktion.
 */
export function planeBauzeit(gameState: GameState, zielStufe: number, positionVorgabe?: number): { spieltage: number; fertigPos: number; startPos: number; fertigAn: { saisonNr: number; tag: number } } | null {
  if (!bauzeitAktiv(gameState)) return null;
  const spieltage = bauzeitFuerStufe(zielStufe);
  if (spieltage <= 0) return null;
  const startPos = positionVorgabe ?? bauPosition(gameState);
  const fertigPos = startPos + spieltage;
  return { spieltage, startPos, fertigPos, fertigAn: fertigAnVonMarke(gameState, fertigPos) };
}

/** Text „Spieltag 7“ bzw. „Spieltag 3 der nächsten Saison“ fuer die Anzeige. */
export function fertigAnText(gameState: Pick<GameState, "season">, fertigAn: { saisonNr: number; tag: number }): string {
  const jetzt = saisonNummer(gameState as GameState);
  if (fertigAn.saisonNr === jetzt) return `Spieltag ${fertigAn.tag}`;
  if (fertigAn.saisonNr === jetzt + 1) return `Spieltag ${fertigAn.tag} der nächsten Saison`;
  return `Spieltag ${fertigAn.tag} der Saison ${fertigAn.saisonNr}`;
}

/** Schreibt einen neuen Bau in den Spielstand (ersetzt keinen vorhandenen: der Aufrufer hat das geprueft). Rein. */
export function legeBauAn(gameState: GameState, teamId: string, bau: GebaeudeBau): GameState {
  const alle = gameState.seasonState.gebaeudeBauten ?? {};
  return {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      gebaeudeBauten: { ...alle, [teamId]: { ...(alle[teamId] ?? {}), [bau.facilityId]: bau } },
    },
  };
}

/**
 * FERTIGSTELLUNG, aufgerufen beim Buchen eines Spieltags (`legacy-matchday-result-apply-service`): jeder Bau, dessen Marke erreicht ist
 * (oder bei Rueckweg/Notbremse JEDER laufende Bau), setzt die Stufe, stellt den Zustand auf 100 %, schreibt ein Ereignis und verschwindet
 * aus der Liste. Rein und idempotent: ohne laufende Bauten kommt dieselbe Referenz zurueck.
 */
export function schliesseBauzeitAb(gameState: GameState, now: string = new Date().toISOString()): GameState {
  const alle = gameState.seasonState?.gebaeudeBauten;
  if (!alle) return gameState;
  const teamIds = Object.keys(alle).filter((t) => Object.keys(alle[t] ?? {}).length > 0);
  if (teamIds.length === 0) return gameState;
  const alles = !bauzeitAktiv(gameState);
  const position = alles ? 0 : bauPosition(gameState);

  let teamFacilities = gameState.seasonState.teamFacilities ?? {};
  const rest: GebaeudeBauten = {};
  const neueEreignisse: FacilityEventRecord[] = [];
  let geaendert = false;

  for (const teamId of Object.keys(alle)) {
    const bauten = alle[teamId] ?? {};
    const bleibt: Partial<Record<string, GebaeudeBau>> = {};
    for (const [facilityId, bau] of Object.entries(bauten)) {
      if (!bau) continue;
      if (!alles && position < bau.fertigPos) {
        bleibt[facilityId] = bau;
        continue;
      }
      geaendert = true;
      const vorher = teamFacilities[teamId]?.facilities?.[facilityId];
      teamFacilities = {
        ...teamFacilities,
        [teamId]: {
          facilities: {
            ...(teamFacilities[teamId]?.facilities ?? {}),
            [facilityId]: {
              ...vorher,
              level: bau.zielStufe,
              enabled: bau.zielStufe > 0,
              conditionPct: FACILITY_CONDITION_FULL,
              activeVariant: bau.variante ?? vorher?.activeVariant,
              lastPaidSeasonId: gameState.season.id,
              disabledReason: undefined,
            },
          },
        },
      };
      neueEreignisse.push({
        eventId: `facility-event-bau-${teamId}-${facilityId}-${bau.fertigPos}`,
        seasonId: gameState.season.id,
        teamId,
        facilityId,
        previousLevel: bau.vonStufe,
        nextLevel: bau.zielStufe,
        cost: 0,
        timestamp: now,
        source: "facility_build_completed",
        previousConditionPct: vorher?.conditionPct,
        nextConditionPct: FACILITY_CONDITION_FULL,
      });
    }
    if (Object.keys(bleibt).length > 0) rest[teamId] = bleibt;
  }
  if (!geaendert) return gameState;
  return {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      teamFacilities,
      gebaeudeBauten: rest,
      facilityEvents: [...neueEreignisse, ...(gameState.seasonState.facilityEvents ?? [])],
    },
  };
}

/** Anzeigename fuer Meldungen. */
export function gebaeudeName(facilityId: string): string {
  return FACILITY_CATALOG_BY_ID[facilityId as FacilityId]?.label ?? facilityId;
}
