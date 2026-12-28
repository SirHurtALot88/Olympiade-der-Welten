/**
 * „Die KI soll das machen“ am Spielstand: beantwortet die offenen Angebote an das eigene Team wie ein KI-Klub und bucht, was damit zugesagt
 * ist. Eine Funktion für die Route (`/api/transfermarkt/ki-antwortet`) und für das Vorrechnen (`lib/season/markt-vorrat.ts`).
 */
import { fuehreAngeboteAus } from "@/lib/market/angebot-vorgang";
import { kiBeantwortetAnfragen } from "@/lib/market/ki-antwortet-angebote";
import { gleicheTransferGeldAbUndSpeichere } from "@/lib/market/transfer-geld-sofort";
import { gesammeltSpeichern } from "@/lib/persistence/gesammelt-speichern";
import { spielstandSchutzStufe } from "@/lib/persistence/spielstand-schutz";
import type { PersistenceService } from "@/lib/persistence/types";
import { kiBeantwortetAuslandsAngebote, vollziehAngenommene } from "@/lib/schatten/auslands-angebote";

export type KiAntwortZahlen = { geaendert: boolean; angenommen: number; gegengefordert: number; abgelehnt: number; offen: number };

export function kiAntwortetFuerTeam(input: { saveId: string; persistence: PersistenceService; teamId: string }): KiAntwortZahlen {
  const { saveId, persistence, teamId } = input;
  const save = persistence.getSaveById(saveId)!;
  const liga = kiBeantwortetAnfragen(save.gameState, saveId, teamId);
  // Auch die Angebote aus dem Ausland (Chris 28.12.: die Regeln gelten für alle).
  const ausland = kiBeantwortetAuslandsAngebote(liga.gameState, teamId);
  const antwort = { ...liga, gameState: ausland.gameState, angenommen: liga.angenommen + ausland.angenommen, abgelehnt: liga.abgelehnt + ausland.abgelehnt };
  const geaendert = antwort.gameState !== save.gameState;
  if (geaendert) {
    const schreibe = () => {
      persistence.saveSingleplayerState(saveId, antwort.gameState, { status: save.status });
      // Wie nach einem Klick auf „Annehmen“ bzw. „Verhandeln“: was zugesagt ist, läuft im offenen Fenster gleich.
      try {
        fuehreAngeboteAus({ saveId, persistence, abschluss: false });
        vollziehAngenommene({ saveId, persistence });
      } catch {
        // Die Antwort steht; die Ausführung holt der nächste Schritt nach.
      }
      gleicheTransferGeldAbUndSpeichere({ saveId, persistence });
    };
    if (spielstandSchutzStufe() === "scharf") gesammeltSpeichern(saveId, schreibe);
    else schreibe();
  }
  const { angenommen, gegengefordert, abgelehnt, offen } = antwort;
  return { geaendert, angenommen, gegengefordert, abgelehnt, offen };
}
