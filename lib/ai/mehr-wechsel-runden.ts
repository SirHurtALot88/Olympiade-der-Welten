/**
 * MEHR_WECHSEL (Stempel `mehrWechsel`), NACHRUECKEN IM OFFENEN FENSTER: ist nach den Wechseln das Fenster noch offen, rechnen die KI-Klubs neu (ohne die schon versuchten Spieler),
 * bieten auf das naechstbeste Ziel, die Verkaeufer antworten und die Wechsel laufen. So scheitert ein Klub nicht an EINEM Gebot, und wer eben verkauft hat, fuellt nach.
 * Ohne die Regel ein No-Op ohne Schreiben. Ein Fehler kippt nie den Spieltagsabschluss (der Aufrufer faengt ihn ab).
 */
import { aktualisiereKaeuferGebote, kaeuferGebotAktiv } from "@/lib/ai/kaeufer-gebot";
import { MW_PARAMETER } from "@/lib/ai/mehr-wechsel-parameter";
import { fuehreAngeboteAus } from "@/lib/market/angebot-vorgang";
import { fuehreKiAngeboteAus } from "@/lib/market/ki-angebote";
import { legeKiAngeboteImAbschluss } from "@/lib/market/ki-kaeufer-ablauf";
import { istMittelFensterOffen } from "@/lib/market/transfer-mitte-fenster";
import { istWechselFensterOffen } from "@/lib/market/transfer-wechsel-fenster";
import type { PersistenceService } from "@/lib/persistence/types";
import { mehrWechselAktivFuer } from "@/lib/resolve/mehr-wechsel";

export function fuehreNachrueckRunden(input: { saveId: string; persistence: PersistenceService }): ReturnType<typeof fuehreAngeboteAus> {
  const wechsel: ReturnType<typeof fuehreAngeboteAus> = [];
  for (let runde = 0; runde < MW_PARAMETER.fensterRunden; runde += 1) {
    const save = input.persistence.getSaveById(input.saveId);
    if (!save) break;
    const gs = save.gameState;
    if (!mehrWechselAktivFuer(gs) || !kaeuferGebotAktiv(gs) || !(istMittelFensterOffen(gs) || istWechselFensterOffen(gs))) break;
    const neu = aktualisiereKaeuferGebote(gs, input.saveId);
    if (neu === gs || (neu.seasonState.kiGebote?.gebote.length ?? 0) === 0) break;
    input.persistence.saveSingleplayerState(input.saveId, neu, { status: save.status });
    fuehreKiAngeboteAus(input);
    legeKiAngeboteImAbschluss(input);
    const ergebnis = fuehreAngeboteAus({ ...input, abschluss: false });
    wechsel.push(...ergebnis);
    if (!ergebnis.some((e) => e.ergebnis === "ausgefuehrt")) break;
  }
  return wechsel;
}
