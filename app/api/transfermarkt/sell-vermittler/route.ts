export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import type { GameState } from "@/lib/data/olyDataTypes";
import { vermittlerAngeboteFuerBrowser } from "@/lib/market/angebote-sicht";
import { erneuereVermittlerAngebote, fuehreVermittlerAuftraegeAus, sucheVermittlerAngebote } from "@/lib/market/spielervermittler-markt";
import { VERMITTLER_GEBUEHR } from "@/lib/market/verkaufs-chance";
import { verkaufsWegeAktivFuer } from "@/lib/resolve/verkaufs-wege";
import { vermittlerBieterAnsicht } from "@/lib/market/vermittler-ansicht";
import { listenRahmen, verkaufsChancen } from "@/lib/schatten/auslands-angebote";
import { legeVermittlerAngebote, vermittlerAngebotStand, verkauftNurNachZusage } from "@/lib/market/vermittler-angebot";
import { bucheVermittler, vermittlerAktiv, vermittlerAngebotFuer, vermittlerAuftraegeFuer, VERMITTLER_MAX_JE_TEAM } from "@/lib/market/spielervermittler";
import { istMittelFensterOffen, mittelSpieltagNummer } from "@/lib/market/transfer-mitte-fenster";
import { isTransferSellPhaseOpen } from "@/lib/market/transfer-window-policy";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";
import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";

/**
 * SPIELERVERMITTLER (Chris 19.12., Stempel `spielervermittler`): „lesen“ liefert die Preisspanne eines Spielers und die Vermittler-Auftraege des Teams;
 * „buchen“ beauftragt den Vermittler (er sucht im naechsten Fenster ein echtes KI-Team, keine Garantie). Schreibweg wie der Verkauf: nur das eigene Team, frisch vom Server.
 */
type Body = {
  saveId?: string;
  teamId?: string;
  activePlayerId?: string;
  aktion?: "lesen" | "buchen";
  /** VERMITTLER_BIETER: darunter verkauft er nicht. */
  mindestPreis?: number | null;
  roomCode?: string | null;
  participantId?: string | null;
  seatToken?: string | null;
  userId?: string | null;
  activeManagerTeamId?: string | null;
  controlMode?: "human" | "ai" | "passive" | "manual" | null;
  confirmToken?: string | null;
  expectedConfirmToken?: string | null;
};

function verkaufsWegeAnzeige(stand: GameState, teamId: string, activePlayerId: string) {
  if (!verkaufsWegeAktivFuer(stand)) return null;
  const platz = stand.rosters.find((r) => r.id === activePlayerId && r.teamId === teamId);
  const spieler = stand.players.find((p) => p.id === platz?.playerId);
  if (!platz || !spieler) return null;
  const chance = verkaufsChancen(stand, [spieler.id]).get(spieler.id);
  const rahmen = chance ? listenRahmen(stand, platz, spieler, chance.gefragt) : null;
  if (!chance || !rahmen) return null;
  return { chanceVermittler: chance.vermittler, chanceListe: chance.liste, listeMin: rahmen.min, listeMax: rahmen.max, gebuehrAnteil: VERMITTLER_GEBUEHR };
}

/** `null`: er kann los. Ein laufender Auftrag ist keine Sperre, dafür zeigt die Seite sein Ergebnis. */
function vermittlerSperre(stand: GameState, teamId: string, activePlayerId: string): string | null {
  const probe = bucheVermittler(stand, { teamId, activePlayerId, quelle: "mensch" });
  return probe.ok || probe.grund === "schon_beauftragt" ? null : probe.grund;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as Body;
    const saveId = body.saveId?.trim() ?? "";
    const teamId = body.teamId?.trim() ?? "";
    const activePlayerId = body.activePlayerId?.trim() ?? "";
    const aktion = body.aktion ?? "lesen";
    if (!saveId || !teamId || (aktion === "buchen" && !activePlayerId)) {
      return NextResponse.json({ success: false, error: "saveId, teamId und (zum Buchen) activePlayerId sind noetig." }, { status: 400 });
    }
    const persistence = createPersistenceService();
    const save = persistence.getSaveById(saveId);
    if (!save) return NextResponse.json({ success: false, error: "save_not_found" }, { status: 404 });
    const gameState = save.gameState;

    const antwortLesen = (stand: typeof gameState) => ({
      regelAktiv: vermittlerAktiv(stand),
      fensterOffen: isTransferSellPhaseOpen(stand),
      fensterZurMitteOffen: istMittelFensterOffen(stand),
      mittelSpieltag: mittelSpieltagNummer(stand),
      max: VERMITTLER_MAX_JE_TEAM,
      mitZusage: verkauftNurNachZusage(stand),
      // Warum er ihn gerade nicht schicken kann, VOR dem Klick: dieselbe Buchung, nur ohne zu speichern (Prüfrun 30.12.: „Losschicken“ tat scheinbar nichts).
      sperre: activePlayerId ? vermittlerSperre(stand, teamId, activePlayerId) : null,
      auftraege: vermittlerAuftraegeFuer(stand, teamId).map((z) => ({
        activePlayerId: z.activePlayerId,
        playerId: z.playerId,
        ...z.vermittler,
        angebote: vermittlerAngeboteFuerBrowser(z.vermittler?.angebote ?? []).map((a) => ({ ...a, teamName: a.ausland ? `${a.ausland} (Ausland)` : (stand.teams.find((t) => t.teamId === a.teamId)?.name ?? a.teamId) })),
        // VERMITTLER_ANGEBOT: wird gefragt, statt automatisch zu verkaufen; dazu das Angebot im Postfach bzw. die Zusage.
        mitZusage: verkauftNurNachZusage(stand),
        imPostfach: vermittlerAngebotStand(stand, z.teamId, z.playerId),
      })),
      angebot: activePlayerId ? vermittlerAngebotFuer(stand, activePlayerId) : null,
      // VERKAUFSWEGE: beide Wege mit Chance bis zum naechsten Fenster und Betrag, aus derselben Kaeufersuche wie die Buchung.
      wege: activePlayerId ? verkaufsWegeAnzeige(stand, teamId, activePlayerId) : null,
      // VERMITTLER_BIETER (27.12.): Mindestpreis, Chance und Bieter; `null` = alter Weg.
      bieter: activePlayerId ? vermittlerBieterAnsicht(stand, teamId, activePlayerId) : null,
    });

    // VERMITTLER (30.12.): ein Angebot, das der Käufer nicht mehr halten kann, wird gar nicht erst gezeigt, der nächste rückt nach.
    const erneuert = aktion === "lesen" ? erneuereVermittlerAngebote(gameState, saveId) : gameState;
    if (aktion === "lesen" && erneuert === gameState) return NextResponse.json({ success: true, ...antwortLesen(gameState) });

    const activeOwnerId = await resolveAuthoritativeWriteOwnerId();
    const writeAuth = authorizeServerRoomWrite({
      roomCode: body.roomCode,
      participantId: body.participantId,
      seatToken: body.seatToken,
      userId: body.userId,
      saveId,
      teamId,
      action: "sell",
      source: "sqlite",
      dryRun: false,
      confirmToken: body.confirmToken,
      expectedConfirmToken: body.expectedConfirmToken,
      activeManagerTeamId: body.activeManagerTeamId,
      activeOwnerId,
      controlMode: body.controlMode,
    });
    if (aktion === "lesen") {
      // Ohne Schreibrecht bleibt es beim gespeicherten Stand.
      if (writeAuth.allowed) persistence.saveSingleplayerState(saveId, erneuert, { status: save.status });
      return NextResponse.json({ success: true, ...antwortLesen(writeAuth.allowed ? erneuert : gameState) });
    }
    if (!writeAuth.allowed) {
      return NextResponse.json({ success: false, error: writeAuth.reason, warnings: writeAuth.warnings }, { status: writeAuth.status });
    }

    const ergebnis = bucheVermittler(gameState, { teamId, activePlayerId, quelle: "mensch", mindestPreis: body.mindestPreis });
    if (!ergebnis.ok) return NextResponse.json({ success: false, error: ergebnis.grund, ...antwortLesen(gameState) }, { status: 409 });
    // Chris 19.12. 23:17: die Angebote kommen sofort, nicht erst im Fenster (danach bei jedem Spieltagsabschluss neu).
    const mitAngeboten = legeVermittlerAngebote(sucheVermittlerAngebote(ergebnis.gameState, saveId));
    persistence.saveSingleplayerState(saveId, mitAngeboten, { status: save.status });
    notifyRoomGameplayWrite(writeAuth, {
      saveId,
      teamId,
      action: "transfermarkt_sell",
      eventType: "transfer_completed",
      affectedViews: ["team", "market"],
      dryRun: false,
      success: true,
    });
    // Fenster offen ohne Zusage-Regel: der Vermittler verkauft sofort an den besten Klub; findet er keinen, faellt der Auftrag weg.
    // Mit Zusage (Chris 22.12.) steht nur das Angebot da, verkauft wird erst mit dem Klick auf Annehmen.
    let sofort: "verkauft" | "kein_kaeufer" | null = null;
    let stand = mitAngeboten;
    if (isTransferSellPhaseOpen(mitAngeboten) && !verkauftNurNachZusage(mitAngeboten)) {
      const ergebnisse = fuehreVermittlerAuftraegeAus({ saveId, persistence, nur: [activePlayerId] });
      sofort = ergebnisse.length === 0 ? null : ergebnisse.some((e) => e.ergebnis === "verkauft") ? "verkauft" : "kein_kaeufer";
      stand = persistence.getSaveById(saveId)?.gameState ?? mitAngeboten;
    }
    return NextResponse.json({ success: true, sofort, ...antwortLesen(stand) });
  } catch (error) {
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "Vermittler fehlgeschlagen." }, { status: 500 });
  }
}
