import type { SpaltenBreiten, SpaltenDef } from "@/app/foundation/shared/spalten-layout";

/**
 * Spalten der Scout-Mappe (Chris, 24.12.: Spalten größer und kleiner ziehen, vor allem die Bilder). Maße in `u`.
 * Eine Spalte, die niemand angefasst hat, behält ihre alte Spur (`spur`, teilt sich den Platz); eine gezogene hat genau ihre Breite.
 */
type MappeSpalte = SpaltenDef & { spur: string; schmal: number };

const u = (x: number) => `calc(var(--u) * ${x})`;
const fest = (id: string, breite: number, min: number, max: number): MappeSpalte => ({ id, standard: breite, min, max, spur: u(breite), schmal: breite });
const bereich = (id: string, von: number, bis: number, max: number): MappeSpalte => ({ id, standard: bis, min: von, max, spur: `minmax(${u(von)}, ${u(bis)})`, schmal: von });
const anteil = (id: string, ab: number, fr: number, max: number): MappeSpalte => ({ id, standard: ab, min: ab - 1, max, spur: `minmax(${u(ab)}, ${fr}fr)`, schmal: ab });

export const MAPPE_SPALTEN: MappeSpalte[] = [
  { ...fest("stern", 1.3, 1.3, 1.3), fest: true },
  { ...fest("por", 2.6, 1.8, 10), zeilenAb: 2.6 },
  anteil("name", 7, 1.2, 40),
  fest("alter", 1.9, 1.9, 6),
  fest("wissen", 2.6, 2.6, 6),
  bereich("staerke", 3.3, 3.6, 10),
  bereich("potenzial", 3.3, 3.6, 10),
  bereich("pow", 3.3, 3.6, 10),
  bereich("spe", 3.3, 3.6, 10),
  bereich("men", 3.3, 3.6, 10),
  bereich("soc", 3.3, 3.6, 10),
  bereich("verein", 5.6, 7.4, 16),
  bereich("marktwert", 4.4, 4.8, 10),
  bereich("abloese", 4.4, 4.8, 10),
  bereich("beste", 5, 6.4, 14),
  bereich("gehalt", 4, 4.6, 10),
  fest("bezahlbar", 3.4, 3, 6),
  fest("fit", 2.6, 2.6, 6),
  fest("note", 4.6, 3.6, 9),
  { ...anteil("urteil", 8, 1.6, 40), fest: true },
];

/** Grid-Vorlage und die Breite, unter der die Tabelle quer scrollt (mit den Lücken zu 0,3 u). */
export function mappeSpaltenVorlage(breiten: SpaltenBreiten, ohne: readonly string[] = []): { vorlage: string; minBreite: number } {
  const spalten = MAPPE_SPALTEN.filter((d) => !ohne.includes(d.id));
  const gezogen = (d: MappeSpalte) => breiten[d.id] !== undefined && breiten[d.id] !== d.standard;
  return {
    vorlage: spalten.map((d) => (gezogen(d) ? u(breiten[d.id]!) : d.spur)).join(" "),
    minBreite: Math.round((spalten.reduce((s, d) => s + (gezogen(d) ? breiten[d.id]! : d.schmal), 0) + 0.3 * (spalten.length - 1)) * 100) / 100,
  };
}
