/**
 * ABSCHLUSS-BESTÄTIGUNG: was nach „Akzeptieren“ passiert. Im offenen Fenster (oder bei „sofort“) wird gleich gebucht, sonst beim nächsten Fenster.
 */
import { abschlussAktiv, bestaetigeAbschluss, brecheAbschlussAb, offeneBestaetigungenFuer, type AbschlussArt } from "@/lib/market/abschluss-bestaetigung";
import { fuehreAngeboteAus } from "@/lib/market/angebot-vorgang";
import { istMittelFensterOffen } from "@/lib/market/transfer-mitte-fenster";
import { istWechselFensterOffen } from "@/lib/market/transfer-wechsel-fenster";
import { isTransferBuyPhaseOpen } from "@/lib/market/transfer-window-policy";
import { executeLocalTransfermarktBuy } from "@/lib/market/transfermarkt-local-service";
import type { PersistenceService } from "@/lib/persistence/types";

export type AbschlussAntwort = { ok: true; gebucht: boolean } | { ok: false; grund: string };

export function akzeptiereAbschluss(input: { persistence: PersistenceService; saveId: string; teamId: string; art: AbschlussArt; id: string }): AbschlussAntwort {
  const { persistence, saveId, teamId, art, id } = input;
  const save = persistence.getSaveById(saveId);
  if (!save || !abschlussAktiv(save.gameState)) return { ok: false, grund: "nicht_mehr_offen" };
  const gameState = save.gameState;
  const fensterOffen = istMittelFensterOffen(gameState) || istWechselFensterOffen(gameState);

  if (art === "zusage") {
    const offen = offeneBestaetigungenFuer(gameState, teamId).find((e) => e.art === "zusage" && e.id === id);
    if (!offen || offen.art !== "zusage") return { ok: false, grund: "nicht_mehr_offen" };
    const eintrag = offen.zusage;
    if (fensterOffen || eintrag.wann === "sofort") {
      // Erst buchen, dann den Eintrag entfernen: scheitert der Kauf, bleibt die Bestätigung offen (abbrechen geht weiter).
      const kauf = executeLocalTransfermarktBuy({
        saveId,
        seasonId: gameState.season.id,
        teamId,
        playerId: eintrag.playerId,
        zusage: eintrag.zusage!,
        sofort: !isTransferBuyPhaseOpen(gameState),
        idempotencyKey: `abschluss:${eintrag.id}:${gameState.season.id}:${eintrag.zusage!.zugesagtAm ?? ""}`,
      });
      if (!kauf.activePlayerCreated) return { ok: false, grund: kauf.blockingReasons?.[0] ?? "kauf_nicht_moeglich" };
      const nachher = persistence.getSaveById(saveId);
      if (nachher) {
        persistence.saveSingleplayerState(saveId, {
          ...nachher.gameState,
          seasonState: { ...nachher.gameState.seasonState, kaufVormerkungen: (nachher.gameState.seasonState.kaufVormerkungen ?? []).filter((v) => v.id !== eintrag.id) },
        }, { status: save.status });
      }
      return { ok: true, gebucht: true };
    }
  }

  const ergebnis = bestaetigeAbschluss(gameState, teamId, art, id);
  if (!ergebnis.ok) return ergebnis;
  persistence.saveSingleplayerState(saveId, ergebnis.gameState, { status: save.status });
  if (art !== "angebot" || !fensterOffen) return { ok: true, gebucht: false };
  const ausgefuehrt = fuehreAngeboteAus({ saveId, persistence, abschluss: false }).find((e) => e.angebotId === id);
  if (ausgefuehrt?.ergebnis === "gescheitert") return { ok: false, grund: ausgefuehrt.grund ?? "kauf_nicht_moeglich" };
  return { ok: true, gebucht: ausgefuehrt?.ergebnis === "ausgefuehrt" };
}

export function brecheAbschluss(input: { persistence: PersistenceService; saveId: string; teamId: string; art: AbschlussArt; id: string }): AbschlussAntwort {
  const save = input.persistence.getSaveById(input.saveId);
  if (!save) return { ok: false, grund: "nicht_mehr_offen" };
  const ergebnis = brecheAbschlussAb(save.gameState, input.teamId, input.art, input.id);
  if (!ergebnis.ok) return ergebnis;
  input.persistence.saveSingleplayerState(input.saveId, ergebnis.gameState, { status: save.status });
  return { ok: true, gebucht: false };
}
