/**
 * WISSEN FÜR ALLE GESICHTETEN (Chris, 14.12.): Leser des Scouting-Wissens aus den Aufträgen, mit Verblassen.
 *
 * Jeder vom Scout gesichtete Spieler bringt den Kurzbericht (eine Wissensstufe, 25 Sicherheit), auch wenn er nicht zum Auftrag passt. Das Wissen
 * hängt am Spieler, nicht am Auftrag: es gilt für alle Aufträge, die Wunschliste und die Anzeige. Es verblasst langsam: je
 * `SCOUT_VERBLASSEN_ANTEIL` einer Saison ohne neue Sichtung geht eine Wissensstufe verloren, also sind die Bereiche etwa nach einer Saison wieder
 * unscharf (stufenweise breiter). Das gilt für Menschen- und KI-Teams gleich; Funde in der Fundliste werden vom Auftrag laufend gepflegt.
 *
 * Blatt-Modul (nur Typen, Tabelle und der Stempel), damit `scouting-reveal-state.ts` und `lib/ai/ki-nebel.ts` es ohne Importkreis lesen.
 * Rückweg: `OLY_SCOUT_AUFTRAEGE=aus` (ohne Stempel „neu“ zählt dieses Wissen nicht, wie vorher).
 */
import type { GameState, PlayerScoutIntelRecord } from "@/lib/data/olyDataTypes";
import { scoutAuftragRegelFuer } from "@/lib/resolve/scout-auftrag-regel";
import { SCOUT_VERBLASSEN_ANTEIL, SCOUT_WISSENSSTUFE } from "@/lib/scouting/scout-auftrag-tabelle";

export function scoutWissenAktivFuer(gameState: GameState): boolean {
  return Boolean(gameState.seasonState?.scoutAuftragRegel) && scoutAuftragRegelFuer(gameState) === "neu";
}

function spieltageJeSaison(gameState: GameState): number {
  return Math.max(1, gameState.season.totalMatchdays ?? gameState.season.matchdayIds?.length ?? 20);
}

function saisonNummer(gameState: GameState): number {
  const treffer = gameState.season.id.match(/(\d+)\D*$/);
  return treffer ? Number(treffer[1]) : gameState.season.year;
}

/** Zeitstempel einer Sichtung bzw. Pflege (Saison-Nummer und Spieltag), so wie die Records ihn tragen. */
export function scoutSichtStempel(gameState: GameState): { sichtJahr: number; sichtSpieltag: number } {
  return { sichtJahr: saisonNummer(gameState), sichtSpieltag: gameState.season.currentMatchday };
}

/** Vergangene Spieltage seit der Sichtung (über Saisongrenzen). */
export function scoutWissenAlter(gameState: GameState, record: Pick<PlayerScoutIntelRecord, "sichtJahr" | "sichtSpieltag">): number {
  if (record.sichtJahr == null || record.sichtSpieltag == null) return 0;
  const alter = (saisonNummer(gameState) - record.sichtJahr) * spieltageJeSaison(gameState) + (gameState.season.currentMatchday - record.sichtSpieltag);
  return Math.max(0, alter);
}

/** Verlorene Wissensstufen eines Records (ganze Stufen, daher „stufenweise breiter“). */
export function scoutWissenVerlorenStufen(gameState: GameState, record: Pick<PlayerScoutIntelRecord, "sichtJahr" | "sichtSpieltag">): number {
  return Math.floor(scoutWissenAlter(gameState, record) / Math.max(1, spieltageJeSaison(gameState) * SCOUT_VERBLASSEN_ANTEIL));
}

/**
 * Die Sicherheit, die ein Record JETZT noch trägt. Records der Aufträge mit Zeitstempel verblassen und zählen über die Saisongrenze hinaus;
 * alle anderen Records bleiben bei ihrer Sicherheit (und gelten wie bisher nur in ihrer Saison, das prüft der Aufrufer).
 */
export function scoutWissenSicherheit(gameState: GameState, record: PlayerScoutIntelRecord): number {
  if (record.source !== "auftrag" || record.sichtJahr == null) return record.certainty ?? 0;
  return Math.max(0, (record.certainty ?? 0) - scoutWissenVerlorenStufen(gameState, record) * SCOUT_WISSENSSTUFE);
}

/** Zählt der Record für die Anzeige und die KI-Sicht dieser Saison? Aufträge mit Zeitstempel auch aus früheren Saisons (verblasst), sonst nur diese Saison. */
export function scoutRecordGiltJetzt(gameState: GameState, record: PlayerScoutIntelRecord, aktiv: boolean = scoutWissenAktivFuer(gameState)): boolean {
  if (record.seasonId === gameState.season.id) return true;
  return aktiv && record.source === "auftrag" && record.sichtJahr != null;
}

/** Sicherheit des Spielers aus allen Records dieses Teams (höchster Wert); `aktiv` einmal je Plan berechnen. */
export function scoutRecordSicherheit(gameState: GameState, record: PlayerScoutIntelRecord, aktiv: boolean): number {
  if (!scoutRecordGiltJetzt(gameState, record, aktiv)) return 0;
  return aktiv ? scoutWissenSicherheit(gameState, record) : record.certainty ?? 0;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Eigene Spieler, die das Team verlassen haben (Chris, 14.12.): man kennt sie zunächst zu 100 %, danach verschwimmt das Wissen wie jedes andere.
// Abgeleitet aus `transferHistory` (Verkauf oder Vertragsende mit diesem Team als Abgeber), nicht aus einem eigenen Zustand: keine neue
// Spielstand-Größe, und jeder Abgangsweg ist abgedeckt, der in der Historie steht.
// ---------------------------------------------------------------------------------------------------------------------------------

type Abgang = { saison: number; spieltag: number };

const ABGANG_CACHE = new WeakMap<object, Map<string, Map<string, Abgang>>>();

function endzahl(text: string | null | undefined): number | null {
  const treffer = typeof text === "string" ? text.match(/(\d+)\D*$/) : null;
  return treffer ? Number(treffer[1]) : null;
}

function abgaengeJeTeam(gameState: GameState): Map<string, Map<string, Abgang>> {
  const historie = gameState.transferHistory ?? [];
  const zwischen = ABGANG_CACHE.get(historie);
  if (zwischen) return zwischen;
  const ids = gameState.season.matchdayIds ?? [];
  const karte = new Map<string, Map<string, Abgang>>();
  for (const eintrag of historie) {
    if ((eintrag.transferType !== "sell" && eintrag.transferType !== "contract_exit") || !eintrag.fromTeamId) continue;
    const saison = endzahl(eintrag.seasonId);
    if (saison == null) continue;
    const index = eintrag.matchdayId ? ids.indexOf(eintrag.matchdayId) : -1;
    const spieltag = index >= 0 ? index + 1 : endzahl(eintrag.matchdayId) ?? 1;
    const jeSpieler = karte.get(eintrag.fromTeamId) ?? new Map<string, Abgang>();
    const alt = jeSpieler.get(eintrag.playerId);
    // Der jüngste Abgang zählt.
    if (!alt || saison > alt.saison || (saison === alt.saison && spieltag >= alt.spieltag)) jeSpieler.set(eintrag.playerId, { saison, spieltag });
    karte.set(eintrag.fromTeamId, jeSpieler);
  }
  ABGANG_CACHE.set(historie, karte);
  return karte;
}

/**
 * Wissensstufe (0 bis 5) über einen früheren eigenen Spieler: 5 (exakt) beim Abgang, danach je verblasster Stufe eine weniger.
 * 0, wenn er nie zum Team gehörte, wieder im Kader steht oder die Regel aus ist. Der Aufrufer nimmt das Maximum mit der übrigen Stufe.
 */
export function scoutEhemaligenStufe(gameState: GameState, teamId: string, playerId: string, aktiv: boolean = scoutWissenAktivFuer(gameState)): number {
  if (!aktiv) return 0;
  const abgang = abgaengeJeTeam(gameState).get(teamId)?.get(playerId);
  if (!abgang) return 0;
  const aktuell = saisonNummer(gameState);
  const je = spieltageJeSaison(gameState);
  const alter = Math.max(0, (aktuell - abgang.saison) * je + (gameState.season.currentMatchday - abgang.spieltag));
  const verloren = Math.floor(alter / Math.max(1, je * SCOUT_VERBLASSEN_ANTEIL));
  return Math.max(0, 5 - verloren);
}

/** Alle Spieler, die dieses Team früher abgegeben hat, mit ihrer Wissensstufe jetzt (nur Stufen über 0). Für die KI-Sicht, die einmal je Plan baut. */
export function scoutEhemaligenStufen(gameState: GameState, teamId: string, aktiv: boolean = scoutWissenAktivFuer(gameState)): Map<string, number> {
  const ergebnis = new Map<string, number>();
  if (!aktiv) return ergebnis;
  for (const playerId of abgaengeJeTeam(gameState).get(teamId)?.keys() ?? []) {
    const stufe = scoutEhemaligenStufe(gameState, teamId, playerId, true);
    if (stufe > 0) ergebnis.set(playerId, stufe);
  }
  return ergebnis;
}
