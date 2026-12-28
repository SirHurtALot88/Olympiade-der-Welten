/**
 * CHANCE IN WORTEN (27.12., Paket KM4). Rein, auch im Browser. Nur eine Schätzung für die Anzeige: ob wirklich jemand zahlt, entscheiden die Klubs.
 * `basis` = Chance beim Verkaufswert (`verkaufs-chance.ts`), `ernste` = Klubs, die ihn laut Interesse-Liste wollen oder bieten.
 */
export type ChanceWort = "sehr gut" | "gut" | "mäßig" | "schwach";

export function chanceWort(input: { basis: number; ernste: number; mindestPreis: number; verkaufswert: number }): ChanceWort {
  const mitInteresse = 1 - (1 - Math.max(0, Math.min(1, input.basis))) * 0.5 ** Math.max(0, input.ernste);
  const verhaeltnis = input.verkaufswert > 0 ? input.mindestPreis / input.verkaufswert : 1;
  // Ueber dem Verkaufswert wird es schnell schwer, darunter etwas leichter.
  const chance = mitInteresse * Math.exp(-5 * Math.max(0, verhaeltnis - 1)) + Math.max(0, 1 - verhaeltnis) * 0.5;
  if (chance >= 0.8) return "sehr gut";
  if (chance >= 0.5) return "gut";
  if (chance >= 0.25) return "mäßig";
  return "schwach";
}
