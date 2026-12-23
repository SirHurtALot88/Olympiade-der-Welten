/**
 * SCHREIBSPERRE JE SPIELSTAND (23.12.): waehrend das Transferfenster zum Saisonwechsel im Hintergrund gerechnet wird
 * (`lib/season/wechsel-fenster-lauf.ts`), schreibt der Server diesen Spielstand nicht. Sonst verwuerfe der Lauf am Ende sein
 * Ergebnis, weil sich der Stand unter ihm geaendert hat.
 *
 * Auf `globalThis`: `server.ts` (tsx) und die Next-Routen laden Module getrennt, die Sperre muss fuer beide gelten.
 */
import { KoopSchreibkonfliktError } from "@/lib/persistence/koop-schreibkonflikt";

const speicher = globalThis as typeof globalThis & { __olySchreibsperren?: Map<string, string> };
const sperren = (speicher.__olySchreibsperren ??= new Map<string, string>());

export function sperreSpielstand(saveId: string, grund: string): void {
  sperren.set(saveId, grund);
}

export function entsperreSpielstand(saveId: string): void {
  sperren.delete(saveId);
}

export const SCHREIBSPERRE_CODE = "save_locked";

/** Schreibversuch auf einen gesperrten Spielstand (im Unterschied zum veralteten Stand zweier Mitspieler). */
export function istSchreibsperre(error: unknown): boolean {
  return error instanceof Error && (error as { sperre?: unknown }).sperre === true;
}

/** Meldung der laufenden Sperre, sonst `null`. */
export function schreibsperreGrund(saveId: string): string | null {
  return sperren.get(saveId) ?? null;
}

/** Wirft, solange der Spielstand gesperrt ist. Die Routen antworten darauf wie auf einen Schreibkonflikt (409 mit Meldung). */
export function pruefeSchreibsperre(saveId: string): void {
  const grund = sperren.get(saveId);
  if (!grund) return;
  const fehler = new KoopSchreibkonfliktError({ saveId, geleseneVersion: 0, gespeicherteVersion: 0 });
  fehler.message = grund;
  throw Object.assign(fehler, { sperre: true });
}
