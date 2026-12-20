/**
 * Hover-Satz fuer die Gehaltsforderung eines Vertragslosen (Stempel `vertragsloseAngebot`, Doku `docs/regeln/gehalts-markt.md`): normal gegen jetzt.
 * Rein, eine Stelle fuer Liste und Kurzansicht.
 */
const de = (zahl: number) => zahl.toFixed(1).replace(".", ",");

export function forderungMarktHoverText(normal: number, jetzt: number): string {
  const nachlass = normal > 0 ? Math.round((1 - jetzt / normal) * 100) : 0;
  return `Normal verlangt er ${de(normal)} C je Saison. Weil ihn bisher kein Team zu diesem Gehalt wollte, ist er auf ${de(jetzt)} C heruntergegangen (−${nachlass} %). Unter seinen Wert geht er nicht.`;
}
