/**
 * Stößt das Vorrechnen des Spieltags an, sobald jemand die Taktik öffnet (`arena-rechen-vorrat.ts`). Erst nach der Antwort und mit etwas
 * Abstand, damit die Seite zuerst steht; höchstens einmal je Spieltag und halber Minute und nie zwei nebeneinander.
 */
import { rechneArenaImVoraus } from "@/lib/battle/arena-vorlauf-service";
import type { MatchdayResolveScope } from "@/lib/foundation/matchday-resolve-snapshot";

const ABSTAND_MS = 30_000;
const WARTEN_MS = 1_500;

const zuletzt = new Map<string, number>();
let laeuft = false;

export function stosseArenaVorrechnenBeimAufstellenAn(scope: MatchdayResolveScope): void {
  if (process.env.NODE_ENV === "test") return;
  const schluessel = `${scope.saveId}|${scope.seasonId}|${scope.matchdayId}`;
  if (laeuft || Date.now() - (zuletzt.get(schluessel) ?? 0) < ABSTAND_MS) return;
  laeuft = true;
  zuletzt.set(schluessel, Date.now());
  setTimeout(() => {
    void rechneArenaImVoraus(scope)
      .catch((error) => console.warn("[arena-vorrechnen] abgebrochen:", error instanceof Error ? error.message : error))
      .finally(() => {
        laeuft = false;
      });
  }, WARTEN_MS).unref();
}
