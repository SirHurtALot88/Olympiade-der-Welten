/**
 * NACHKAUF NACH DEM AUSLAND (22.12., Stempel `kaufBedarf`, Doku `docs/regeln/kauf-bedarf.md`): die Auslandsklubs bieten zuletzt im Fenster; wer dabei einen Spieler
 * abgegeben hat, sucht im selben Fenster Ersatz, erst im Ausland, dann in der eigenen Liga. Ohne Regel ein No-Op ohne Schreiben.
 */
import { fuehreAuslandsKaufRunde } from "@/lib/ai/ki-ausland-runde";
import { fuehreNachrueckRunden } from "@/lib/ai/mehr-wechsel-runden";
import type { PersistenceService } from "@/lib/persistence/types";
import { kaufBedarfAktivFuer } from "@/lib/resolve/kauf-bedarf";

export function fuehreNachkaufNachAusland(input: { saveId: string; persistence: PersistenceService }): number {
  const save = input.persistence.getSaveById(input.saveId);
  if (!save || !kaufBedarfAktivFuer(save.gameState)) return 0;
  return fuehreAuslandsKaufRunde(input).length + fuehreNachrueckRunden(input).length;
}
