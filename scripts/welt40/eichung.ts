/**
 * Eichung: das Modell mit den alten Regeln und den Weltfaktoren aus Messlauf 7 (Saison 2 bis 5) gegen die gemessenen Saisonenden.
 * Aufruf: npx tsx scripts/welt40/eichung.ts [Zufallsstarts]
 */
import { ladeStart, mittel, REGELN_ALT, simuliere, type LigaWert } from "@/scripts/welt40/modell";

/** Gemessen in Messlauf 7 (Saisonende 2 bis 5): Kadergröße, Kasse, Gehalt, Kader-Marktwert. */
export const LAUF7: Record<string, Array<[number, number, number, number]>> = {
  OLY1: [[13.9, 47, 71.9, 343], [14.4, 55.6, 59.1, 340.9], [14.8, 65.3, 54.1, 337], [15.5, 75.6, 51.7, 352.5]],
  OLY2: [[14.6, 39.7, 40, 248], [13.9, 35.5, 37, 239], [14, 40.7, 32.8, 218.2], [13.5, 46.3, 32.4, 209.4]],
  AUR1: [[16.5, 196.1, 167.7, 846], [15.6, 228.6, 150.4, 817.6], [15.7, 266.3, 149, 859.4], [15.6, 326.4, 143.9, 863.1]],
  AUR2: [[14.6, 98, 81.1, 458], [14.1, 93.6, 76.3, 465.8], [13.9, 111.6, 72.3, 465.6], [14, 133, 70.5, 475.5]],
  SOL1: [[16.6, 133, 107, 591], [16.1, 129, 103, 619.5], [15, 144.6, 93.4, 598.7], [15.6, 174.6, 92.9, 618.1]],
  SOL2: [[14.3, 75.8, 57.3, 399], [12.9, 79, 54.1, 369.9], [13.2, 93.1, 53.9, 384.4], [13, 108.5, 52.6, 381.6]],
  BRU1: [[14.6, 53.4, 48.7, 407], [15, 50.9, 47.1, 408], [13.8, 44.3, 41.7, 365.2], [13.8, 31.9, 39.9, 357.4]],
  BRU2: [[12.8, 39.5, 23.1, 276], [12.4, 38.1, 24, 265.8], [11.2, 39.1, 24.5, 252.1], [10.7, 40.6, 24.9, 242.5]],
  VES1: [[15.8, 38.2, 29.2, 359], [16.7, 39.6, 31.2, 370], [16, 32.9, 32.6, 375.8], [14.7, 29.2, 33.5, 358.5]],
  VES2: [[13.5, 37.6, 14.6, 241], [14.6, 32.9, 17.4, 263], [13.4, 28.9, 18.6, 258.1], [11.3, 32.8, 19.1, 232.7]],
};
/** Weltfaktor der Spiel-Saisons 2 bis 5 in Messlauf 7. */
export const LAUF7_FAKTOREN = [0.83, 0.87, 0.93, 0.96];

export function eichung(starts = 12) {
  const start = ladeStart();
  const laeufe = Array.from({ length: starts }, (_, i) => simuliere(start, { ...REGELN_ALT, faktoren: LAUF7_FAKTOREN }, 4, i + 1));
  const felder: Array<[string, keyof LigaWert]> = [["Kader", "kader"], ["Kasse", "kasse"], ["Gehalt", "gehalt"], ["Marktwert", "mw"]];
  const zeilen = Object.entries(LAUF7).map(([liga, soll]) => {
    const ist = soll.map((_, s) => felder.map(([, f]) => mittel(laeufe.map((l) => l.saisons[s]!.ligen[liga]![f]))));
    return { liga, soll, ist };
  });
  const abweichung = felder.map(([name], i) => {
    const d = zeilen.flatMap((z) => z.soll.map((v, s) => Math.abs(z.ist[s]![i]! / v[i]! - 1)));
    return [name, mittel(d), Math.max(...d)] as const;
  });
  const entwicklung = [0, 1, 2, 3].map((s) => mittel(laeufe.map((l) => l.saisons[s]!.entwicklung)) * 1.707);
  const wechsel = [0, 1, 2, 3].map((s) => mittel(laeufe.map((l) => l.saisons[s]!.wechselMitAbloese)));
  return { zeilen, abweichung, entwicklung, wechsel };
}

if (process.argv[1]?.endsWith("eichung.ts")) {
  const e = eichung(Number(process.argv[2] ?? 12));
  for (const z of e.zeilen) console.log(z.liga, z.soll.map((v, s) => `S${s + 2} ` + z.ist[s]!.map((x, i) => `${x.toFixed(i ? 0 : 1)}/${v[i]!.toFixed(i ? 0 : 1)}`).join(" ")).join(" | "));
  console.log("mittlere / größte Abweichung:", e.abweichung.map(([n, m, x]) => `${n} ${(100 * m).toFixed(0)} % / ${(100 * x).toFixed(0)} %`).join(", "));
  console.log("Entwicklung je Saison (Spiel-Punkte):", e.entwicklung.map((x) => x.toFixed(1)).join(" "), "| gemessen 5.3 7.5 9.8 11.4");
  console.log("Wechsel mit Ablöse:", e.wechsel.map((x) => x.toFixed(0)).join(" "), "| gemessen 9 4 8 12");
}
