/**
 * AUSRUESTUNG: DIE WIRKUNG (Phase 2, Kern, 06.12.). EINE Funktion fuer alle Abnehmer: Buchung (Arena-Aufstellung), Einsatzliste,
 * Ausruesten-Seite. Gezeigt = gebucht: die Anzeige liest `zeilen` und `schritte`, die Buchung liest `eignungDelta`; beide kommen
 * aus demselben Aufruf und summieren sich zur selben Zahl.
 *
 * FORMEL (Bauplan 22.11., Chris' Entscheidungen 06.12.; docs/design/ausruestung-phase2-mockup-06-12.md):
 *   roh        = Summe ueber alle Affixe der getragenen Teile: Attribut-Punkte x Matrixgewicht der Disziplin / 100
 *   gerundet   = roh auf EINE Nachkommastelle
 *   nachDeckel = min(gerundet, Deckel)           (Deckel +8,0; ein Abzug zaehlt voll mit, nach unten kein Deckel)
 *   nachRegler = nachDeckel x Regler             (Regler Start 1,0, auf zwei Stellen gerundet)
 *   eignungDelta = nachRegler, in der Verletzungs-Disziplin x 0,5 (der Captain verdoppelt NICHTS: der Aufschlag ist flach)
 * Die Eignungsmatrix wird nur GELESEN (`officialDisciplineWeightMatrix`, gesperrt).
 *
 * Eingeschraenkte Affixe (`nur`) zaehlen nur in ihrer Farbe bzw. Disziplin; Pflege-Affixe tragen keine Punkte.
 * Die Wirkung gilt nur, wenn die Regel (`seasonState.ausruestungRegel`, `ausruestungWirkungAktiv`) am Spieltag "attribute" traegt.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { INJURY_PERFORMANCE_MULTIPLIER } from "@/lib/fatigue/fatigue-calibration";
import { DISZIPLIN_FARBE, FARBE_LABEL, DISZIPLIN_LABEL } from "@/lib/ausruestung/ausruestung-katalog";
import { ausruestungRegelFuer, naechsterOffenerSpieltag, AUSRUESTUNG_DECKEL_VORGABE, AUSRUESTUNG_REGLER_VORGABE } from "@/lib/ausruestung/ausruestung-regel";
import type { AusruestungAttribut, Teil, TeamAusruestung } from "@/lib/ausruestung/ausruestung-typen";
import { matrixStandFuer, matrixZeile, type MatrixStand } from "@/lib/player-generator/matrix-stand";

export type WirkungsZeile = {
  teilId: string;
  teilName: string;
  attribut: AusruestungAttribut;
  /** Attribut-Punkte des Affixes (Abzug: negativ). */
  punkte: number;
  /** Matrixgewicht des Attributs in dieser Disziplin in Prozent (0, wenn die Disziplin das Attribut nicht kennt). */
  gewicht: number;
  /** Beitrag in Eignungspunkten, ungerundet: punkte x gewicht / 100. 0, wenn das Affix hier nicht gilt. */
  beitrag: number;
  /** Zaehlt das Affix in dieser Disziplin? (Eingeschraenkte Affixe ausserhalb ihrer Farbe/Disziplin: nein.) */
  gilt: boolean;
  /** Warum es nicht gilt (fuer die Anzeige), sonst `null`. */
  grund: string | null;
  abzug: boolean;
};

export type WirkungsSchritte = {
  roh: number;
  gerundet: number;
  nachDeckel: number;
  nachRegler: number;
  /** Nach der Verletzung (halbiert), gleich `eignungDelta`. */
  nachVerletzung: number;
};

export type AusruestungWirkungErgebnis = {
  /** Wirkt Ausruesten an diesem Spieltag (Regel "attribute")? Sonst ist alles 0 und `zeilen` leer. */
  aktiv: boolean;
  deckel: number;
  regler: number;
  verletzt: boolean;
  gedeckelt: boolean;
  teile: Array<{ id: string; name: string }>;
  zeilen: WirkungsZeile[];
  /** Punkte je Attribut aus den geltenden Affixen (nur Anzeige; der Motor bekommt `eignungDelta`). */
  attributDelta: Partial<Record<AusruestungAttribut, number>>;
  schritte: WirkungsSchritte;
  /** DIE Zahl, die in die Buchung geht: Eignungs-Aufschlag dieses Spielers in dieser Disziplin. */
  eignungDelta: number;
};

export const WIRKUNG_LEER: AusruestungWirkungErgebnis = Object.freeze({
  aktiv: false,
  deckel: AUSRUESTUNG_DECKEL_VORGABE,
  regler: AUSRUESTUNG_REGLER_VORGABE,
  verletzt: false,
  gedeckelt: false,
  teile: [],
  zeilen: [],
  attributDelta: {},
  schritte: { roh: 0, gerundet: 0, nachDeckel: 0, nachRegler: 0, nachVerletzung: 0 },
  eignungDelta: 0,
}) as AusruestungWirkungErgebnis;

/** Eine Nachkommastelle, mit kleinem Aufschlag gegen Gleitkomma-Rauschen (`1,25` bleibt `1,3`). */
export function rundeEine(x: number): number {
  return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 10) / 10;
}

function rundeZwei(x: number): number {
  return Math.round((x + (x >= 0 ? 1e-9 : -1e-9)) * 100) / 100;
}

/**
 * Die Rechnung selbst, ohne Spielstand: aus getragenen Teilen, Disziplin und Regelzahlen. Rein. Die KI-Greedy-Suche und der Test der
 * Gleichheit benutzen sie direkt; `ausruestungWirkung` ist nur der Zugriff auf den Spielstand davor.
 */
export function wirkungAusTeilen(
  teile: readonly Teil[],
  disziplinId: string,
  regel: { deckel: number; regler: number },
  verletzt: boolean,
  stand: MatrixStand,
): AusruestungWirkungErgebnis {
  const matrix = matrixZeile(disziplinId, stand) as Partial<Record<AusruestungAttribut, number>>;
  const farbe = DISZIPLIN_FARBE[disziplinId];
  const zeilen: WirkungsZeile[] = [];
  const attributDelta: Partial<Record<AusruestungAttribut, number>> = {};
  let roh = 0;
  const zeile = (teil: Teil, attribut: AusruestungAttribut, punkte: number, gilt: boolean, grund: string | null) => {
    const gewicht = matrix[attribut] ?? 0;
    const beitrag = gilt ? (punkte * gewicht) / 100 : 0;
    zeilen.push({ teilId: teil.id, teilName: teil.name, attribut, punkte, gewicht, beitrag, gilt, grund, abzug: punkte < 0 });
    if (gilt) {
      roh += beitrag;
      attributDelta[attribut] = (attributDelta[attribut] ?? 0) + punkte;
    }
  };
  for (const teil of teile) {
    for (const a of teil.affixe) {
      if (a.art !== "attribut") continue;
      let gilt = true;
      let grund: string | null = null;
      if (a.nur) {
        if ("farbe" in a.nur) {
          gilt = farbe === a.nur.farbe;
          if (!gilt) grund = `nur in ${FARBE_LABEL[a.nur.farbe]}-Disziplinen`;
        } else {
          gilt = disziplinId === a.nur.disziplin;
          if (!gilt) grund = `nur in ${DISZIPLIN_LABEL[a.nur.disziplin] ?? a.nur.disziplin}`;
        }
      }
      zeile(teil, a.attribut, a.wert, gilt, grund);
      if (a.malus) zeile(teil, a.malus.attribut, a.malus.wert, true, null);
    }
  }
  const deckel = regel.deckel;
  const regler = regel.regler;
  const gerundet = rundeEine(roh);
  const nachDeckel = Math.min(gerundet, deckel);
  const nachRegler = rundeZwei(nachDeckel * regler);
  const nachVerletzung = verletzt ? rundeZwei(nachRegler * INJURY_PERFORMANCE_MULTIPLIER) : nachRegler;
  return {
    aktiv: true,
    deckel,
    regler,
    verletzt,
    gedeckelt: gerundet > deckel,
    teile: teile.map((t) => ({ id: t.id, name: t.name })),
    zeilen,
    attributDelta,
    schritte: { roh, gerundet, nachDeckel, nachRegler, nachVerletzung },
    eignungDelta: nachVerletzung,
  };
}

type BelegungsQuelle = { belegung?: Record<string, [string | null, string | null]>; getragen?: Teil[] };

/**
 * Woher die Belegung eines Teams an einem Spieltag kommt (Review 06.12., gezeigt = gebucht):
 *  - Gibt es zum Spieltag einen Schnappschuss, zaehlt NUR er; ein Team ohne Eintrag traegt dort nichts.
 *  - Ist der Spieltag gebucht, aber ohne Schnappschuss (alter Stand, abgeschnitten), traegt niemand etwas: nie auf die Live-Belegung
 *    zurueckfallen (die KI rueste danach fuer den naechsten Spieltag um). Eine Replay-Ablage der Belegung gibt es nicht; 0 ist die ehrliche Zahl.
 *  - Sonst (offener Spieltag, kein Spieltag): die Live-Belegung (eigenes Team `teams`, fremdes `offen`).
 */
export function belegungsQuelle(
  gameState: Pick<GameState, "ausruestung"> & { season?: { id?: string } | null; seasonState?: { matchdayResults?: Array<{ seasonId?: string; matchdayId?: string }> } | null },
  teamId: string,
  matchdayId?: string | null,
): BelegungsQuelle | undefined {
  const a = gameState.ausruestung;
  if (!a) return undefined;
  const saison = gameState.season?.id;
  if (matchdayId && saison) {
    const eintrag = a.schnappschuss?.[`${saison}|${matchdayId}`];
    if (eintrag) return eintrag[teamId];
    const gebucht = (gameState.seasonState?.matchdayResults ?? []).some((r) => r.matchdayId === matchdayId && (!r.seasonId || r.seasonId === saison));
    if (gebucht) return undefined;
  }
  return a.teams?.[teamId] ?? a.offen?.[teamId];
}

/** Die Teile, die `playerId` bei `teamId` gerade traegt (in Platzreihenfolge). Liest den Server-Stand oder den offenen Teil der Browser-Nutzlast. */
export function getrageneTeileVon(
  gameState: Pick<GameState, "ausruestung" | "rosters"> & { season?: { id?: string } | null; seasonState?: { matchdayResults?: Array<{ seasonId?: string; matchdayId?: string }> } | null },
  teamId: string,
  playerId: string,
  matchdayId?: string | null,
): Teil[] {
  const quelle = belegungsQuelle(gameState, teamId, matchdayId);
  const belegung = quelle?.belegung?.[playerId];
  if (!belegung) return [];
  const getragen = quelle?.getragen ?? [];
  const out: Teil[] = [];
  for (const id of belegung) {
    if (!id) continue;
    const t = getragen.find((x) => x.id === id);
    if (t) out.push(t);
  }
  if (out.length === 0) return out;
  // Nur wer noch im Kader dieses Teams steht, traegt etwas (Verkauf/Vertragsende raeumt auf, dies ist der Gurt dazu).
  return (gameState.rosters ?? []).some((r) => r.teamId === teamId && r.playerId === playerId) ? out : [];
}

/**
 * DIE EINE WAHRHEIT. Der Eignungs-Aufschlag der Ausruestung fuer einen Spieler in einer Disziplin.
 * `matchdayId` fehlt: der naechste offene Spieltag. `opts.verletzt`: der Spieler ist in dieser Disziplin heute verletzt (halbe Wirkung).
 * Ist die Regel an diesem Spieltag aus (Manager-Modus, Schalter `aus`/`besitz`, Notbremse) oder traegt der Spieler nichts, ist das
 * Ergebnis `WIRKUNG_LEER`-gleich (`eignungDelta` 0).
 */
export function ausruestungWirkung(
  gameState: GameState,
  teamId: string,
  playerId: string,
  disziplinId: string,
  matchdayId?: string | null,
  opts: { verletzt?: boolean; env?: Record<string, string | undefined> } = {},
): AusruestungWirkungErgebnis {
  if (!gameState.ausruestung) return WIRKUNG_LEER;
  const tag = matchdayId ?? naechsterOffenerSpieltag(gameState);
  const regel = ausruestungRegelFuer(gameState, tag, opts.env ?? process.env);
  if (!regel.besitz || regel.wirkung !== "attribute") return WIRKUNG_LEER;
  const teile = getrageneTeileVon(gameState, teamId, playerId, tag);
  if (teile.length === 0) return { ...WIRKUNG_LEER, aktiv: true, deckel: regel.deckel, regler: regel.regler, verletzt: opts.verletzt === true };
  return wirkungAusTeilen(teile, disziplinId, regel, opts.verletzt === true, matrixStandFuer(gameState));
}

/** Hilfsfunktion fuer Typen anderswo: das Team-Feld, falls vorhanden. */
export function leseTrageStand(gameState: Pick<GameState, "ausruestung">, teamId: string): Pick<TeamAusruestung, "belegung" | "getragen"> {
  const a = gameState.ausruestung;
  const q = a?.teams?.[teamId] ?? a?.offen?.[teamId];
  return { belegung: q?.belegung ?? {}, getragen: q?.getragen ?? [] };
}
