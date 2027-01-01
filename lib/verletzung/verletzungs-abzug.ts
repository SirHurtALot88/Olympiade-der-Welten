/** Was Verletzungen gerade vom Attributbogen abgezogen haben (Abzug-Konto, Quelle "verletzung"). Rein, ohne Importe: Entwicklung und Wachstum rechnen ihre Luft zum Potenzial damit. */
import type { Player, PlayerGeneratorAttributeName } from "@/lib/data/olyDataTypes";

type Werte = Partial<Record<PlayerGeneratorAttributeName, number>>;

/**
 * `werte` plus die Verletzungs-Abzuege: der Stand ohne Verletzung. So holt Entfaltung einen Verlust nicht nach (sonst waere die Narbe nach einer Saison weg).
 * Was schon ins Potenzial gewandert ist (`imPotenzial`), zaehlt nicht dazu: dort ist die Grenze selbst gesunken, sonst gaelte der Verlust doppelt.
 * Ohne Abzug dieselbe Referenz.
 */
export function ohneVerletzungsAbzug<T extends Werte>(werte: T, player: Pick<Player, "attributAbzuege" | "verletzungsSchaeden">): T {
  const zeilen = (player.attributAbzuege ?? []).filter((z) => z.quelle === "verletzung");
  if (!zeilen.length) return werte;
  const aus = { ...werte } as Record<string, number>;
  for (const zeile of zeilen) {
    for (const [a, punkte] of Object.entries(zeile.werte)) {
      if (typeof aus[a] === "number") aus[a] += punkte ?? 0;
    }
  }
  for (const eintrag of player.verletzungsSchaeden ?? []) {
    for (const [a, punkte] of Object.entries(eintrag.imPotenzial ?? {})) {
      if (typeof aus[a] === "number") aus[a] -= punkte ?? 0;
    }
  }
  return aus as T;
}
