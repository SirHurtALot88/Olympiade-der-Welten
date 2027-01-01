/**
 * KI-ANGEBOTE (V3 der Angebote zwischen Teams, 21.12., Stempel `seasonState.kiAngebote`, Regel `lib/resolve/ki-angebote.ts`, Doku `docs/regeln/ki-angebote.md`).
 *
 * Chris 19.12.: „KI kann auch immer Angebote machen und erhalten und annehmen ... GENAU wie der Spieler“; 21.12.: Spieler muessen direkt von Team zu Team wechseln, nicht ueber den freien Markt.
 * Die Gebote der KI-Teams (`seasonState.kiGebote`, KB1a/KB1b) wurden berechnet und nie gebucht. Hier werden sie zu echten Angeboten im Angebots-Vorgang (`legeAngebotAn`, `anbieterart: "ki"`):
 *   - Wann: im Spieltagsabschluss, nachdem die Gebote gerechnet sind (nach dem mittleren und dem letzten Spieltag), vor dem Antworten und Ausfuehren der Vorgaenge (`fuehreAngeboteAus`).
 *   - Betrag = Gebot, aber nie mehr, als das Team nach Liquiditaetsreserve und schon reserviertem Geld ausgeben darf (dieselbe Zahl wie der Kauf im Fenster, `resolveTransferBuyAffordabilityCash`).
 *   - Kaderplatz: ein Team mit vollem Kader bietet nicht.
 *   - Die Antwort des Verkaeufers (KI sofort, Mensch im Postfach), die Fristen, das Ausfuehren im Fenster (Hoechstgebot zuerst) und die Gegenforderung (der KI-Kaeufer nimmt bis zu seiner
 *     Zahlungsbereitschaft `kiGrenze` an) sind der bestehende Vorgang aus V1.
 * Verhandelt der KI-Kaeufer (Stempel `kiKaeufer`, S6), uebernimmt `ki-kaeufer-ablauf.ts` das Anlegen; dieser Weg hier ist dann ein No-Op.
 * Ohne den Stempel oder ohne `angebotVorgang` ein No-Op. Ein Fehler kippt nie den Spieltagsabschluss (der Aufrufer faengt ihn ab).
 */
import { istKiTeam } from "@/lib/ai/ki-merkliste";
import { rosterMaxFuer } from "@/lib/ai/organic-squad/types";
import { kaderAmWechselAktiv, platzAmWechsel } from "@/lib/market/erwarteter-kader";
import type { GameState, KiGebot } from "@/lib/data/olyDataTypes";
import { ANGEBOT_TRANSFER_QUELLE, angebotVorgangAktiv, kaufReserviertGesamt, kiAntwortetFuer, kiKaeuferAktiv, legeAngebotAn } from "@/lib/market/angebot-vorgang";
import { klubPreisGrenze } from "@/lib/market/stars-halten";
import { resolveTransferBuyAffordabilityCash } from "@/lib/market/transfermarkt-local-service";
import type { PersistenceService } from "@/lib/persistence/types";
import { kaderPlusFuer } from "@/lib/resolve/kader-regel";
import { kiAngeboteAktivFuer } from "@/lib/resolve/ki-angebote";

/** Einen Cent Spielraum gegen Rundung bei der Kassenpruefung. */
const KASSE_TOLERANZ = 0.01;

export type KiAngeboteBericht = {
  /** Wie viele Angebote neu angelegt wurden. */
  angelegt: number;
  /** Wie viele Gebote nicht zu einem Angebot wurden, nach Grund (`kasse`, `kader_voll`, `schon_angeboten`, sonst der Grund aus `legeAngebotAn`). */
  uebersprungen: Record<string, number>;
};

function zaehle(bericht: KiAngeboteBericht, grund: string): void {
  bericht.uebersprungen[grund] = (bericht.uebersprungen[grund] ?? 0) + 1;
}

/** Die Gebote, die jetzt gelten: nur die des laufenden Spieltags dieser Saison (ein altes Gebot rechnet mit einem alten Stand). */
function geltendeGebote(gameState: GameState): KiGebot[] {
  const stand = gameState.seasonState.kiGebote;
  if (!stand || stand.seasonId !== gameState.season.id) return [];
  if ((stand.matchdayId ?? null) !== (gameState.matchdayState?.matchdayId ?? null)) return [];
  return stand.gebote ?? [];
}

/**
 * Legt aus den geltenden Geboten der KI-Teams Angebote an. Rein (liefert den neuen Spielstand und den Bericht). Die Reihenfolge der Gebote bleibt die der Rechnung
 * (je Team nach Vorsprung des Kaufnutzens); `legeAngebotAn` begrenzt auf 3 offene je Kaeufer und prueft Kasse und Vorstandsrahmen.
 * Das Gehaltsbudget des Vorstands wird erst beim Wechsel geprueft (Probe 21.12.: 2 von 11 scheitern dort mit `vorstand_gehalt`, das Geld wird dann frei).
 */
export function legeKiAngeboteAn(gameState: GameState): { gameState: GameState; bericht: KiAngeboteBericht } {
  const bericht: KiAngeboteBericht = { angelegt: 0, uebersprungen: {} };
  // Mit KI_KAEUFER (S6) legt `ki-kaeufer-ablauf.ts` die Angebote an (Eroeffnung unter dem Richtpreis, Hin und Her); hier dann nichts, sonst gaebe es je Gebot zwei Wege.
  if (!angebotVorgangAktiv(gameState) || !kiAngeboteAktivFuer(gameState) || kiKaeuferAktiv(gameState)) return { gameState, bericht };
  let stand = gameState;
  const grenze = rosterMaxFuer(kaderPlusFuer(gameState));
  for (const gebot of geltendeGebote(gameState)) {
    const team = stand.teams.find((eintrag) => eintrag.teamId === gebot.teamId);
    if (!team || !istKiTeam(stand, gebot.teamId) || !kiAntwortetFuer(stand, gebot.teamId)) continue;
    if (gebot.verfuegbarkeit === "nicht-zu-haben") {
      zaehle(bericht, "nicht_zu_haben");
      continue;
    }
    // KADER_AM_WECHSEL (22.12.): Platz gerechnet auf den Kader am Wechseltag (mit den Entwicklungsplaetzen).
    const kader = stand.rosters.filter((roster) => roster.teamId === gebot.teamId).length;
    const voll = kaderAmWechselAktiv(stand) ? !platzAmWechsel(stand, gebot.teamId, gebot.playerId) : kader >= grenze;
    // KI-TAUSCH: mit gekoppeltem Abgang bleibt der Kader gleich gross, ein volles Team darf bieten.
    if (voll && !gebot.tauschAbgangPlayerId) {
      zaehle(bericht, "kader_voll");
      continue;
    }
    // Nicht zweimal im selben Abschluss (Wiederholung eines Laufs): ein Angebot dieses Teams fuer diesen Spieler von heute ist schon da, auch ein schon beantwortetes.
    const heute = stand.matchdayState?.matchdayId ?? null;
    const schonAngeboten = (stand.seasonState.angebote ?? []).some(
      (eintrag) => eintrag.seasonId === stand.season.id && eintrag.kaeuferTeamId === gebot.teamId && eintrag.playerId === gebot.playerId && eintrag.gestelltAm === heute,
    );
    if (schonAngeboten) {
      zaehle(bericht, "schon_angeboten");
      continue;
    }
    // Liquiditaetsreserve der KI: dieselbe Obergrenze wie beim Kauf im Fenster, minus das, was Angebote und Vormerkungen schon festhalten.
    const verfuegbar =
      resolveTransferBuyAffordabilityCash({
        gameState: stand,
        teamId: gebot.teamId,
        teamCash: team.cash,
        rosterBefore: kader,
        playerMin: null,
        seasonId: stand.season.id,
        transferSource: ANGEBOT_TRANSFER_QUELLE,
      }) - kaufReserviertGesamt(stand, gebot.teamId);
    if (gebot.betrag > verfuegbar + KASSE_TOLERANZ) {
      zaehle(bericht, "kasse");
      continue;
    }
    const ergebnis = legeAngebotAn(stand, { kaeuferTeamId: gebot.teamId, playerId: gebot.playerId, betrag: gebot.betrag, anbieterart: "ki", gehaltFaktor: gebot.gehaltFaktor ?? null });
    if (!ergebnis.ok) {
      zaehle(bericht, ergebnis.grund);
      continue;
    }
    // Die Zahlungsbereitschaft merkt der Vorgang: so weit geht der KI-Kaeufer bei einer Gegenforderung mit (aber nie ueber die Kasse hinaus, das prueft die Annahme).
    const mitGrenze = { ...ergebnis.angebot, kiGrenze: Math.min(klubPreisGrenze(stand, gebot.teamId, gebot.besitzerTeamId, gebot.playerId), Math.max(gebot.betrag, gebot.zahlungsbereitschaft)), ...(gebot.tauschAbgangPlayerId ? { tauschAbgangPlayerId: gebot.tauschAbgangPlayerId } : {}) };
    stand = {
      ...ergebnis.gameState,
      seasonState: {
        ...ergebnis.gameState.seasonState,
        angebote: (ergebnis.gameState.seasonState.angebote ?? []).map((eintrag) => (eintrag.id === mitGrenze.id ? mitGrenze : eintrag)),
      },
    };
    bericht.angelegt += 1;
  }
  return { gameState: stand, bericht };
}

/**
 * Hook des Spieltagsabschlusses (nach den Kauf-Vormerkungen, VOR `fuehreAngeboteAus`): legt die KI-Angebote an und speichert. Ohne Regel, ohne Gebote oder ohne neues Angebot ein No-Op
 * ohne Schreiben.
 */
export function fuehreKiAngeboteAus(input: { saveId: string; persistence: PersistenceService }): KiAngeboteBericht {
  const leer: KiAngeboteBericht = { angelegt: 0, uebersprungen: {} };
  const save = input.persistence.getSaveById(input.saveId);
  if (!save) return leer;
  const matchdayId = save.gameState.matchdayState?.matchdayId ?? null;
  if (!kiAngeboteAktivFuer(save.gameState, matchdayId) || !angebotVorgangAktiv(save.gameState, matchdayId)) return leer;
  if (geltendeGebote(save.gameState).length === 0) return leer;
  const { gameState, bericht } = legeKiAngeboteAn(save.gameState);
  if (gameState !== save.gameState) input.persistence.saveSingleplayerState(input.saveId, gameState, { status: save.status });
  return bericht;
}
