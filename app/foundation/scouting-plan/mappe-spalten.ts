import type { SpaltenBreiten, SpaltenDef } from "@/app/foundation/shared/spalten-layout";

/**
 * Spalten der Scout-Mappe (Skizze 10, 02.01.; Breiten ziehbar seit 24.12.). Maße in `u`.
 * Eine Spalte, die niemand angefasst hat, behält ihre Spur (`spur`, teilt sich den Platz); eine gezogene hat genau ihre Breite.
 */
type MappeSpalte = SpaltenDef & { spur: string; schmal: number };

const u = (x: number) => `calc(var(--u) * ${x})`;
const fest = (id: string, breite: number, min: number, max: number): MappeSpalte => ({ id, standard: breite, min, max, spur: u(breite), schmal: breite });
const bereich = (id: string, von: number, fr: number, max: number): MappeSpalte => ({ id, standard: von, min: von - 1, max, spur: `minmax(${u(von)}, ${fr}fr)`, schmal: von });

export const MAPPE_SPALTEN: MappeSpalte[] = [
  { ...fest("por", 4.2, 2.4, 10), zeilenAb: 4.2 },
  bereich("name", 10, 1.5, 40),
  fest("wissen", 4.6, 3, 8),
  bereich("staerke", 11, 1.6, 30),
  bereich("pow", 4.6, 0.7, 12),
  bereich("spe", 4.6, 0.7, 12),
  bereich("men", 4.6, 0.7, 12),
  bereich("soc", 4.6, 0.7, 12),
  bereich("marktwert", 5.2, 0.9, 14),
  bereich("gehalt", 5, 0.8, 14),
  fest("note", 4.4, 3.6, 9),
  { ...fest("stern", 3, 3, 3), fest: true },
];

/** Grid-Vorlage und die Breite, unter der die Tabelle quer scrollt (mit den Lücken zu 0,3 u). */
export function mappeSpaltenVorlage(breiten: SpaltenBreiten): { vorlage: string; minBreite: number } {
  const gezogen = (d: MappeSpalte) => breiten[d.id] !== undefined && breiten[d.id] !== d.standard;
  return {
    vorlage: MAPPE_SPALTEN.map((d) => (gezogen(d) ? u(breiten[d.id]!) : d.spur)).join(" "),
    minBreite: Math.round((MAPPE_SPALTEN.reduce((s, d) => s + (gezogen(d) ? breiten[d.id]! : d.schmal), 0) + 0.3 * (MAPPE_SPALTEN.length - 1) + 1.2) * 100) / 100,
  };
}
