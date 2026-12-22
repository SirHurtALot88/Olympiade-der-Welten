/**
 * KI-TAUSCH, Ausfuehrung (Stempel `kiAngebote`, Teil von `lib/ai/ki-tausch.ts`): im Wechsel, NACH dem Verkauf des Ziels und VOR dem Kauf, geht der gekoppelte Abgang
 * des Kaeufers (1) als echter Tausch an den Verkaeufer (Preis = sein Marktwert, beide Buchungen wie ein normaler Wechsel) oder, wenn der Verkaeufer ihn nicht nehmen kann,
 * (2) an den freien Markt, aber nur wenn die Abfindung (seit `abgabeAufloesung` verdient dort niemand etwas) noch in den Spielraum der KI passt (Zahlungsbereitschaft minus Gebot).
 * Wirft, wenn beides nicht geht oder der Verkaeufer unter den Mindestkader fiele; der Aufrufer (`fuehreEinsAus`) nimmt dann alles auf den Stand davor zurueck.
 */
import { rosterMaxFuer, rosterMinFuer } from "@/lib/ai/organic-squad/types";
import type { AngebotVorgangRecord, GameState } from "@/lib/data/olyDataTypes";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { executeLocalTransfermarktBuy, executeLocalTransfermarktSell } from "@/lib/market/transfermarkt-local-service";
import type { PersistenceService } from "@/lib/persistence/types";
import { gehaltPufferAktivFuer } from "@/lib/resolve/gehalt-puffer";
import { kaderMinPlusFuer, kaderPlusFuer } from "@/lib/resolve/kader-regel";

const TAUSCH_QUELLE = "angebot_vorgang";

export type TauschWeg = { weg: "tausch" | "markt" | null; /** Gehalt des abgegebenen Spielers: der Kauf des Ziels rechnet es netto (`tauschGehalt`). */ gehaltAbgang: number };

export function fuehreTauschAbgangAus(
  input: { saveId: string; persistence: PersistenceService },
  angebot: Pick<AngebotVorgangRecord, "id" | "kaeuferTeamId" | "verkaeuferTeamId" | "playerId" | "tauschAbgangPlayerId" | "betrag" | "kiGrenze" | "kiZahlung">,
  schluessel: string,
  /** Gehalt des Ziels beim Verkaeufer (der Verkauf ist schon gebucht, der Eintrag nicht mehr da). */
  gehaltZiel: number,
): TauschWeg {
  const abgang = angebot.tauschAbgangPlayerId;
  if (!abgang) return { weg: null, gehaltAbgang: 0 };
  const vorher = input.persistence.getSaveById(input.saveId);
  if (!vorher) throw new Error("tausch_kein_spielstand");
  const g: GameState = vorher.gameState;
  const roster = g.rosters.find((eintrag) => eintrag.teamId === angebot.kaeuferTeamId && eintrag.playerId === abgang);
  if (!roster) throw new Error("tausch_abgang_nicht_mehr_im_kader");
  const spieler = g.players.find((eintrag) => eintrag.id === abgang);
  const gehaltAbgang = roster.salary ?? 0;
  const preis = Math.round(marktwertFuer(g, spieler) * 100) / 100;
  const verkaeuferKader = g.rosters.filter((eintrag) => eintrag.teamId === angebot.verkaeuferTeamId).length;

  // ERSTE WAHL: echter Tausch mit dem Verkaeufer.
  if (preis > 0) {
    try {
      const verkauf = executeLocalTransfermarktSell({
        saveId: input.saveId,
        seasonId: g.season.id,
        teamId: angebot.kaeuferTeamId,
        activePlayerId: roster.id,
        transferSource: TAUSCH_QUELLE,
        vermittlerPreis: preis,
        idempotencyKey: `${schluessel}:tausch-verkauf`,
      });
      if (verkauf.activePlayerRemoved) {
        const kauf = executeLocalTransfermarktBuy({
          saveId: input.saveId,
          seasonId: g.season.id,
          teamId: angebot.verkaeuferTeamId,
          playerId: abgang,
          transferSource: TAUSCH_QUELLE,
          purchasePriceOverride: preis,
          purchasePriceOverrideReason: TAUSCH_QUELLE,
          klubAbloese: true,
          bypassSoldThisSeasonCooldown: true,
          // Der Verkaeufer hat das Ziel schon abgegeben: sein Gehalt zaehlt netto gegen das, was er zuruecknimmt.
          ...(gehaltZiel > 0 ? { tauschGehalt: gehaltZiel } : {}),
          idempotencyKey: `${schluessel}:tausch-kauf`,
        });
        if (kauf.activePlayerCreated) return { weg: "tausch", gehaltAbgang };
      }
    } catch {
      // weiter zur zweiten Wahl, nach Rueckkehr zum Stand davor
    }
    input.persistence.saveSingleplayerState(input.saveId, g, { status: vorher.status });
  }

  // VOLLTAUSCH (Stempel `gehaltPuffer`): bei vollem Kader ist der Tausch ein Direktgeschaeft zwischen den Klubs, nie ueber den freien Markt.
  if (gehaltPufferAktivFuer(g) && g.rosters.filter((eintrag) => eintrag.teamId === angebot.kaeuferTeamId).length >= rosterMaxFuer(kaderPlusFuer(g))) {
    throw new Error("tausch_nur_direkt");
  }

  // ZWEITE WAHL: freier Markt, nur wenn der Verkaeufer dadurch nicht unter den Mindestkader faellt und die Abfindung in den Spielraum passt.
  if (verkaeuferKader < rosterMinFuer(kaderMinPlusFuer(g))) throw new Error("tausch_verkaeufer_unter_mindestkader");
  const verkauf = executeLocalTransfermarktSell({
    saveId: input.saveId,
    seasonId: g.season.id,
    teamId: angebot.kaeuferTeamId,
    activePlayerId: roster.id,
    transferSource: TAUSCH_QUELLE,
    idempotencyKey: `${schluessel}:tausch-markt`,
  });
  if (!verkauf.activePlayerRemoved) throw new Error("tausch_abgang_nicht_verkaeuflich");
  const abfindung = Math.max(0, -(verkauf.netProceeds ?? 0));
  const spielraum = Math.max(0, (angebot.kiGrenze ?? angebot.kiZahlung ?? angebot.betrag) - angebot.betrag);
  if (abfindung > spielraum + 1e-9) throw new Error("tausch_abfindung_zu_teuer");
  return { weg: "markt", gehaltAbgang };
}
