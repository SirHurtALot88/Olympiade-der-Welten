/**
 * ATEMPAUSE DER KI-RUNDE (23.12.): Die Einkaufsrunde zur Saisonmitte rechnet minutenlang im Serverprozess. Ohne Pause beantwortet der Server solange
 * keine einzige Anfrage. Nach jedem Klub wird deshalb gespeichert, kurz abgegeben und geprüft, ob jemand anderes (Mensch, Mitspieler) inzwischen
 * gespeichert hat. Dann rechnet die Runde auf dessen Stand weiter, statt ihn mit ihrem alten zu überschreiben.
 *
 * Gebuchtes liegt vor der Pause auf der Platte: ein Neustart verliert höchstens den Klub, der gerade rechnet. Hat der Klub nichts gebucht, wird nicht
 * geschrieben (ein Schreibvorgang kostet rund 0,4 s).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { istNurImSpeicher } from "@/lib/persistence/gesammelt-speichern";
import { flushLocalTransfermarktRunContext, type LocalTransfermarktRunContext } from "@/lib/market/transfermarkt-local-service";

/** So lange bleibt der Server frei: genug für die mehrstufige Bearbeitung einer Anfrage, zusammen nur wenige Sekunden je Runde. */
export const KI_ATEMPAUSE_MS = 40;

/** Laenger rechnet die Runde nicht am Stueck; dazu kommt hoechstens ein Schreibvorgang (~0,4 s), zusammen rund eine Sekunde. */
export const KI_HAEPPCHEN_MS = 350;

/** Kurz die Kontrolle abgeben, damit wartende Anfragen drankommen. Nur dort, wo nichts Ungespeichertes im Speicher liegt. */
export const kiLuftHolen = () =>
  new Promise((resolve) => (istNurImSpeicher() ? setImmediate(resolve) : setTimeout(resolve, KI_ATEMPAUSE_MS)));

export async function kiAtempause(context: LocalTransfermarktRunContext, vorDemSpeichern?: (gameState: GameState) => GameState) {
  if (context.deferredWrites > 0) {
    if (vorDemSpeichern) context.save = { ...context.save, gameState: vorDemSpeichern(context.save.gameState) };
    flushLocalTransfermarktRunContext(context);
  }
  await kiLuftHolen();
  const stand = context.persistence.getSaveVersionMetadata(context.save.saveId);
  if (stand && stand.updatedAt !== context.save.updatedAt) {
    context.save = context.persistence.getSaveById(context.save.saveId) ?? context.save;
  }
}
