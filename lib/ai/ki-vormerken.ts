/**
 * KI VORMERKT WIE DER SPIELER (Chris 19.12.: „KI kann auch immer Angebote machen und erhalten ... nicht nur im Fenster, GENAU wie der
 * Spieler“; Stempel `seasonState.kiVormerken`, Regel `lib/resolve/ki-vormerken.ts`, Doku `docs/regeln/ki-vormerken.md`).
 *
 * Die KI-Teams merken freie Spieler auf ihrer Merkliste (`aktualisiereKiMerkliste`, Nutzen per `buyUtility`) in DERSELBEN Liste vor wie der
 * Mensch (`seasonState.kaufVormerkungen`, Feld `quelle: "ki"`). Ausgefuehrt wird wie bei Menschen erst im Fenster (`fuehreKaufVormerkungenAus`,
 * Konflikte dort: Hoechstgebot, dann Mensch vor KI, dann Reihenfolge). Der schwere KI-Fensterlauf bleibt unveraendert und fuellt danach auf.
 *
 * GEDROSSELT, NIE BEIM KLICK: gerufen im Spieltagsabschluss (`matchday-progress-service`), und nur, solange KEIN Kauffenster offen ist (im
 * offenen Fenster kauft der Fensterlauf direkt). Je Team hoechstens `KI_VORMERKEN_NEU_JE_LAUF` neue und `KI_VORMERKEN_OFFEN_MAX` offene
 * Vormerkungen, hoechstens `KI_VORMERKEN_PRUEFEN_MAX` Preisabfragen je Team. Bestehende KI-Vormerkungen bleiben, solange der Spieler frei und
 * auf der Merkliste ist; sonst fallen sie still weg. Menschen-Eintraege werden nie angefasst. NEBEL: die Merkliste ist schon nach dem Wissen
 * des Teams gerechnet, hier kommt nichts dazu. Kasse: Preis muss in Kasse minus bereits Reserviertes passen (wie beim Menschen).
 */
import { entwicklungsVormerkungGueltig, entwicklungsWuensche, freieJungeSpieler, KI_ENTWICKLUNG_PRUEFEN_MAX } from "@/lib/ai/ki-entwicklungsplaetze";
import { kiMerklisteFuerTeam } from "@/lib/ai/ki-merkliste-lesen";
import { entwicklungsplaetzeAnzahl } from "@/lib/foundation/entwicklungsplaetze-kader";
import { istKiTeam } from "@/lib/ai/ki-merkliste";
import { resolvePlannerRosterTargets } from "@/lib/foundation/roster-limits";
import { kiNachwuchsAktivFuer } from "@/lib/resolve/ki-nachwuchs";
import type { GameState } from "@/lib/data/olyDataTypes";
import { naechstesKaufFenster } from "@/lib/market/kauf-vormerkung";
import { zugesagteSpieler } from "@/lib/market/kauf-zusage";
import { getSoldPlayerSeasonBan } from "@/lib/market/transfer-sold-cooldown";
import { kaufPreisUndKasse } from "@/lib/market/transfermarkt-local-service";
import { isTransferBuyPhaseOpen } from "@/lib/market/transfer-window-policy";
import { transferImmerAktiv } from "@/lib/market/vormerk-regel";
import type { PersistenceService } from "@/lib/persistence/types";
import { kiVormerkenFuer } from "@/lib/resolve/ki-vormerken";
import { klubWissenFuer } from "@/lib/scouting/klub-wissen";

export const KI_VORMERKEN_NEU_JE_LAUF = 2;
export const KI_VORMERKEN_OFFEN_MAX = 3;
export const KI_VORMERKEN_PRUEFEN_MAX = 6;

type KaufVormerkung = NonNullable<GameState["seasonState"]["kaufVormerkungen"]>[number];

export type KiVormerkPreis = { preis: number; kasse: number };

export type KiVormerkenErgebnis = { gameState: GameState; neu: number; entfernt: number; geprueft: number };

/** Gilt die Regel? Stempel `kiVormerken` neu UND `transferImmer` aktiv (ohne Fenster zum Ausfuehren gibt es nichts vorzumerken). */
export function kiVormerkenAktiv(gameState: GameState, matchdayId?: string | null): boolean {
  return kiVormerkenFuer(gameState, matchdayId) === "neu" && transferImmerAktiv(gameState);
}

/**
 * Rein: erneuert die KI-Vormerkungen. `preisFuer` liefert Preisschaetzung und Kasse (oder `null`: nicht kaufbar). Ohne aktive Regel, bei offenem
 * Kauffenster oder ohne naechstes Kauffenster dieselbe Referenz.
 */
export function planeKiVormerkungen(
  gameState: GameState,
  preisFuer: (teamId: string, playerId: string) => KiVormerkPreis | null,
): KiVormerkenErgebnis {
  const keine: KiVormerkenErgebnis = { gameState, neu: 0, entfernt: 0, geprueft: 0 };
  if (!kiVormerkenAktiv(gameState, gameState.matchdayState?.matchdayId ?? null)) return keine;
  if (isTransferBuyPhaseOpen(gameState) || naechstesKaufFenster(gameState) == null) return keine;

  const seasonId = gameState.season.id;
  const vorhanden = gameState.seasonState.kaufVormerkungen ?? [];
  // KAUF_ZUSAGE: wer sich schon mit einem Team geeinigt hat, ist vergeben wie ein Spieler mit Vertrag.
  const besetzt = new Set([...gameState.rosters.map((roster) => roster.playerId), ...zugesagteSpieler(gameState)]);
  const spielerIds = new Set(gameState.players.map((spieler) => spieler.id));
  const matchdayId = gameState.matchdayState?.matchdayId ?? null;

  let neu = 0;
  let entfernt = 0;
  let geprueft = 0;
  const behalten: KaufVormerkung[] = vorhanden.filter((eintrag) => eintrag.quelle !== "ki");
  const kiVorher = vorhanden.filter((eintrag) => eintrag.quelle === "ki");

  const kiTeams = gameState.teams.filter((team) => istKiTeam(gameState, team.teamId));
  // KI_NACHWUCHS (22.12.): Vereinslose kosten 0 Abloese und galten hier als „nicht kaufbar“, die KI merkte deshalb nie jemanden vor. Mit der Regel zaehlt Preis 0,
  // aber nur, solange der Hauptkader (`playerOpt`) noch nicht voll ist (sonst wuerde jeder Klub mit freien Wunschzielen den Kader bis zum Maximum fuellen).
  const nachwuchsRegel = kiNachwuchsAktivFuer(gameState);
  // Entwicklungsplaetze (20.12.): junge freie Spieler einmal je Lauf ordnen, nur wenn die Regel gilt. Mit KI_NACHWUCHS holt sie `ai-nachwuchs-service` (nur mit Klub-Wissen).
  const freieJunge = !nachwuchsRegel && entwicklungsplaetzeAnzahl(gameState) > 0 ? freieJungeSpieler(gameState, besetzt) : [];
  for (const team of kiTeams) {
    const liste = kiMerklisteFuerTeam(gameState, team.teamId);
    const freieWunschziele = liste
      .filter((eintrag) => eintrag.besitzerTeamId == null && !besetzt.has(eintrag.playerId) && spielerIds.has(eintrag.playerId))
      .sort((a, b) => b.stufe - a.stufe || b.vorsprung - a.vorsprung || (a.playerId < b.playerId ? -1 : 1));
    const wunschIds = new Set(freieWunschziele.map((eintrag) => eintrag.playerId));
    // Bestehende KI-Vormerkungen bleiben, solange sie noch Sinn haben (gleiche Saison, Spieler frei und noch Wunschziel).
    const eigene: KaufVormerkung[] = [];
    for (const eintrag of kiVorher.filter((zeile) => zeile.teamId === team.teamId)) {
      const entwicklungGilt = eintrag.zweck === "entwicklung" && entwicklungsVormerkungGueltig(gameState, eintrag.playerId, besetzt);
      if (eintrag.seasonId === seasonId && (wunschIds.has(eintrag.playerId) || entwicklungGilt)) eigene.push(eintrag);
      else entfernt += 1;
    }
    const menschlicheDesTeams = new Set(behalten.filter((zeile) => zeile.teamId === team.teamId).map((zeile) => zeile.playerId));
    const schonDa = new Set([...eigene.map((zeile) => zeile.playerId), ...menschlicheDesTeams]);
    let reserviert = [...eigene, ...behalten.filter((zeile) => zeile.teamId === team.teamId)].reduce((summe, zeile) => summe + Math.max(0, zeile.reserviert ?? 0), 0);
    let neuHier = 0;
    let pruefen = 0;
    const kaderJetzt = nachwuchsRegel ? gameState.rosters.filter((roster) => roster.teamId === team.teamId).length : 0;
    const playerOpt = nachwuchsRegel ? resolvePlannerRosterTargets(gameState, team.teamId).playerOpt : 0;
    for (const ziel of freieWunschziele) {
      if (neuHier >= KI_VORMERKEN_NEU_JE_LAUF || eigene.length >= KI_VORMERKEN_OFFEN_MAX || pruefen >= KI_VORMERKEN_PRUEFEN_MAX) break;
      if (schonDa.has(ziel.playerId)) continue;
      if (getSoldPlayerSeasonBan({ gameState, playerId: ziel.playerId, teamId: team.teamId })) continue;
      pruefen += 1;
      geprueft += 1;
      const preis = preisFuer(team.teamId, ziel.playerId);
      const abloesefrei = nachwuchsRegel && preis?.preis === 0 && kaderJetzt + eigene.length + menschlicheDesTeams.size < playerOpt;
      if (!preis || !Number.isFinite(preis.preis) || (preis.preis <= 0 && !abloesefrei)) continue;
      if (preis.preis > preis.kasse - reserviert + 1e-9) continue;
      const spieler = gameState.players.find((eintrag) => eintrag.id === ziel.playerId);
      const vormerkung: KaufVormerkung = {
        id: `kaufvormerkung-${team.teamId}-${ziel.playerId}`,
        teamId: team.teamId,
        playerId: ziel.playerId,
        seasonId,
        vorgemerktAm: matchdayId,
        marktwertDamals: spieler?.marketValue ?? null,
        reserviert: Math.round(preis.preis * 100) / 100,
        quelle: "ki",
      };
      eigene.push(vormerkung);
      schonDa.add(ziel.playerId);
      reserviert += vormerkung.reserviert ?? 0;
      neuHier += 1;
      neu += 1;
    }
    // Entwicklungsplatz: hoechstens eine offene Entwicklungs-Vormerkung je Team, Preisabfragen zaehlen mit.
    if (freieJunge.length > 0 && !eigene.some((zeile) => zeile.zweck === "entwicklung") && neuHier < KI_VORMERKEN_NEU_JE_LAUF) {
      const klubWissen = klubWissenFuer(gameState, team.teamId);
      const wuensche = entwicklungsWuensche(
        gameState,
        team.teamId,
        klubWissen ? () => freieJungeSpieler(gameState, besetzt, klubWissen) : freieJunge,
        eigene.length + menschlicheDesTeams.size,
      );
      let entwPruefen = 0;
      for (const playerId of wuensche) {
        if (entwPruefen >= KI_ENTWICKLUNG_PRUEFEN_MAX || pruefen >= KI_VORMERKEN_PRUEFEN_MAX + KI_ENTWICKLUNG_PRUEFEN_MAX) break;
        if (schonDa.has(playerId) || getSoldPlayerSeasonBan({ gameState, playerId, teamId: team.teamId })) continue;
        entwPruefen += 1;
        pruefen += 1;
        geprueft += 1;
        const preis = preisFuer(team.teamId, playerId);
        if (!preis || !Number.isFinite(preis.preis) || preis.preis <= 0) continue;
        if (preis.preis > preis.kasse - reserviert + 1e-9) continue;
        const spieler = gameState.players.find((eintrag) => eintrag.id === playerId);
        eigene.push({
          id: `kaufvormerkung-${team.teamId}-${playerId}`,
          teamId: team.teamId,
          playerId,
          seasonId,
          vorgemerktAm: matchdayId,
          marktwertDamals: spieler?.marketValue ?? null,
          reserviert: Math.round(preis.preis * 100) / 100,
          quelle: "ki",
          zweck: "entwicklung",
        });
        schonDa.add(playerId);
        reserviert += preis.preis;
        neu += 1;
        break;
      }
    }
    behalten.push(...eigene);
  }
  // KI-Eintraege von Teams, die gar keine KI mehr sind (Steuerung gewechselt), fallen weg.
  for (const eintrag of kiVorher) if (!kiTeams.some((team) => team.teamId === eintrag.teamId)) entfernt += 1;

  if (neu === 0 && entfernt === 0) return { gameState, neu, entfernt, geprueft };
  return { gameState: { ...gameState, seasonState: { ...gameState.seasonState, kaufVormerkungen: behalten } }, neu, entfernt, geprueft };
}

/**
 * Spieltagsabschluss: plant mit der echten Kaufvorschau als Preis und schreibt zurueck. Ein Fehler kippt den bereits persistierten
 * Spieltagswechsel nicht (der Aufrufer faengt ihn ab).
 */
export function fuehreKiVormerkenAus(input: { saveId: string; persistence: PersistenceService }): KiVormerkenErgebnis | null {
  const save = input.persistence.getSaveById(input.saveId);
  if (!save) return null;
  const gameState = save.gameState;
  if (!kiVormerkenAktiv(gameState, gameState.matchdayState?.matchdayId ?? null)) return null;
  const ergebnis = planeKiVormerkungen(gameState, (teamId, playerId) => {
    try {
      const vorschau = kaufPreisUndKasse({ saveId: input.saveId, seasonId: gameState.season.id, teamId, playerId });
      if (vorschau.purchasePrice == null || vorschau.cashBefore == null) return null;
      return { preis: vorschau.purchasePrice, kasse: vorschau.cashBefore };
    } catch {
      return null;
    }
  });
  if (ergebnis.gameState !== gameState) input.persistence.saveSingleplayerState(input.saveId, ergebnis.gameState, { status: save.status });
  return ergebnis;
}
