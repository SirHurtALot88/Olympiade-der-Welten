/**
 * ALTERN NACH VOLK (28.12., Stempel `volkAlterung`, Doku `docs/regeln/alter-nach-volk.md`). Reine Rechnung.
 *
 * Der verdeckte Lebenslauf (`lebenslauf.ts`) bleibt wie gewuerfelt; das Volk verschiebt ihn beim LESEN. So gilt die Regel auch fuer laufende
 * Spielstaende (ab dem Saisonwechsel) und der Rueckweg laesst nichts zurueck. Die persoenlichen Verlaufstypen (-6 bis +5 Jahre) bleiben staerker
 * als das Volk (hoechstens 2 Jahre). Ueber die Welt gewichtet liegt die Verschiebung bei rund null (Test `volk-alterung`).
 * Nur Abbau und Karriereende: Wachstum, Marktwert und Werte kennen kein Volk (Chris, 20.12.).
 */
export type VolkWerte = {
  /** Jahre, um die der Abbau spaeter (+) oder frueher (-) beginnt; dieselbe Zahl verschiebt die Altersstufen des Abbaus (z. B. „steiler ab 35“). */
  start: number;
  /** Jahre am Karriereende. */
  ende: number;
  /** Faktor auf das Abbautempo. */
  tempo: number;
  /** Ein Satz fuer die Akte; `null`, wenn das Volk altert wie alle. */
  satz: string | null;
};

const NORMAL: VolkWerte = { start: 0, ende: 0, tempo: 1, satz: null };

export const VOLK_ALTERUNG_TABELLE: Readonly<Record<string, VolkWerte>> = {
  Divine: { start: 2, ende: 2, tempo: 0.9, satz: "Göttliche altern spät." },
  Elf: { start: 2, ende: 1, tempo: 0.9, satz: "Elfen halten sich lange." },
  Voidborn: { start: 2, ende: 1, tempo: 0.95, satz: "Voidborn halten sich lange." },
  Dragon: { start: 1, ende: 1, tempo: 0.9, satz: "Drachen altern langsam." },
  Dwarf: { start: 1, ende: 1, tempo: 0.85, satz: "Zwerge sind zäh und bauen langsam ab." },
  Plant: { start: 1, ende: 1, tempo: 0.9, satz: "Pflanzenwesen altern langsam." },
  Gnom: { start: 1, ende: 1, tempo: 0.95, satz: "Gnome bleiben etwas länger frisch." },
  Construct: { start: 1, ende: 0, tempo: 1.3, satz: "Konstrukte halten lange, verschleißen dann aber rasch." },
  Demon: { start: 0, ende: 1, tempo: 1, satz: "Dämonen machen oft etwas länger weiter." },
  Human: NORMAL,
  Alien: { start: -1, ende: 0, tempo: 1, satz: "Aliens bauen etwas früher ab." },
  Aqua: { start: -1, ende: -1, tempo: 1, satz: "Wasserwesen bauen etwas früher ab." },
  Lizard: { start: -1, ende: -1, tempo: 1, satz: "Echsen bauen etwas früher ab." },
  Mutant: { start: -1, ende: -1, tempo: 1.1, satz: "Mutanten bauen früher ab." },
  Tauren: { start: -1, ende: -1, tempo: 1, satz: "Tauren bauen etwas früher ab." },
  Orc: { start: -2, ende: -2, tempo: 1.1, satz: "Orks verbrauchen sich früh." },
  Animal: { start: -2, ende: -2, tempo: 1.1, satz: "Tiermenschen haben eine kurze Blütezeit." },
  Goblin: { start: -2, ende: -2, tempo: 1.15, satz: "Goblins verbrauchen sich früh." },
};

/** Alte Kennungen in Spielstaenden. */
const ANDERE_NAMEN: Readonly<Record<string, string>> = { Fish: "Aqua", Gnome: "Gnom" };

export function volkWerte(volk: string | null | undefined): VolkWerte {
  if (!volk) return NORMAL;
  return VOLK_ALTERUNG_TABELLE[ANDERE_NAMEN[volk] ?? volk] ?? NORMAL;
}

type Verschiebbar = { abbauStart: number; abbauTempo: number; karriereEnde: number; alterBasis: number };

/** Der wirksame Lebenslauf eines Spielers dieses Volkes. Wer schon spielt, steht durch ein frueheres Volks-Ende nicht sofort hinter seinem Karriereende. */
export function mitVolk<T extends Verschiebbar>(eintrag: T, volk: string | null | undefined): T {
  const v = volkWerte(volk);
  if (v.start === 0 && v.ende === 0 && v.tempo === 1) return eintrag;
  return {
    ...eintrag,
    abbauStart: eintrag.abbauStart + v.start,
    abbauTempo: Math.round(eintrag.abbauTempo * v.tempo * 10000) / 10000,
    karriereEnde: Math.max(eintrag.karriereEnde + v.ende, Math.min(eintrag.karriereEnde, eintrag.alterBasis + 1)),
  };
}
