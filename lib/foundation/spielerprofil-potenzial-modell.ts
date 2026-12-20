/**
 * SPIELERPROFIL, STÄRKE UND POTENZIAL (20.12.): beides aus den zwölf Attributen, auf EINER Skala (Chris, 20.12.).
 *
 * - Stärke = Mittel der zwölf Attribute heute (je Bereich das Mittel seiner drei).
 * - Potenzial = Mittel der zwölf Decken (je Bereich das Mittel seiner drei Decken); nie unter der Stärke.
 * - Der OVR der Liga ist etwas anderes (relativ zu den anderen Spielern, hängt an PP und Form) und steht getrennt daneben.
 *
 * Vorher verglich der Kopf den OVR (Stärke) roh mit dem Potenzial-Score der Fähigkeitsskala (84 gegen 78) und blendete „bis“ aus.
 * Ist die Decke noch verdeckt, kommt eine Spanne (Untergrenze bis Obergrenze), nie ein wahrer Wert (Scouting-Nebel).
 *
 * Reine Anzeige: nichts hier schreibt in den Spielstand oder verändert eine Wertung. React-frei, damit prüfbar
 * (`tests/spielerprofil-potenzial-modell.test.ts`).
 */
import type { PlayerGeneratorAttributeName } from "@/lib/data/olyDataTypes";

/* ------------------------------------------------------------------ Potenzial je Bereich */

export type BereichId = "pow" | "spe" | "men" | "soc";

/** Die Attribute je Bereich, wie das Profil sie unter POW, SPE, MEN und SOC gruppiert (`ACHSEN` in `spielerprofil-modell.ts`). */
const BEREICH_ATTRIBUTE: Record<BereichId, readonly PlayerGeneratorAttributeName[]> = {
  pow: ["power", "health", "determination"],
  spe: ["stamina", "speed", "dexterity"],
  men: ["awareness", "intelligence", "will"],
  soc: ["charisma", "spirit", "torment"],
};
const BEREICH_LABEL: Record<BereichId, string> = { pow: "POW", spe: "SPE", men: "MEN", soc: "SOC" };
const BEREICH_REIHE: readonly BereichId[] = ["pow", "spe", "men", "soc"];

export type DeckeZeile = {
  attribute: string;
  current: number | null;
  ceiling: number | null;
  ceilingMin: number | null;
  ceilingMax: number | null;
  ceilingRevealed: boolean;
};

export type BereichPotenzial = {
  id: BereichId;
  label: string;
  /** Wert heute (Mittel der Attribute des Bereichs). */
  heute: number | null;
  /** Höchstwert (Mittel der Decken); bei noch nicht aufgedeckter Decke die Untergrenze. */
  max: number | null;
  /** Obergrenze, solange die Decke noch als Spanne bekannt ist; sonst `null` (dann steht `max` genau). */
  maxBis: number | null;
};

function mittel(werte: ReadonlyArray<number | null>): number | null {
  if (werte.length === 0 || werte.some((x) => x == null || !Number.isFinite(x))) return null;
  return (werte as number[]).reduce((s, x) => s + x, 0) / werte.length;
}

/**
 * Potenzial je Bereich aus der Decke je Attribut (`attributeCeilingPreview`). Fehlt eine Zeile, bleibt der Bereich leer (`null`).
 * „Heute“ ist der Bereichswert, den das Profil im Kopf der Gruppe zeigt (`heuteJeBereich`, die Kernwerte des Spielers); fehlt er,
 * das Mittel der heutigen Attribute. Der Höchstwert eines Bereichs ist nie kleiner als sein heutiger Wert.
 */
export function baueBereichsPotenzial(
  zeilen: readonly DeckeZeile[] | null | undefined,
  heuteJeBereich?: Partial<Record<BereichId, number | null | undefined>>,
): BereichPotenzial[] {
  if (!zeilen || zeilen.length === 0) return [];
  const karte = new Map(zeilen.map((z) => [z.attribute, z] as const));
  return BEREICH_REIHE.map((id) => {
    const attribute = BEREICH_ATTRIBUTE[id].map((a) => karte.get(a) ?? null);
    const gegeben = heuteJeBereich?.[id];
    const heute = typeof gegeben === "number" && Number.isFinite(gegeben) ? gegeben : mittel(attribute.map((z) => z?.current ?? null));
    const unten = mittel(attribute.map((z) => (z ? (z.ceilingRevealed ? z.ceiling : (z.ceilingMin ?? z.ceiling)) : null)));
    const oben = mittel(attribute.map((z) => (z ? (z.ceilingRevealed ? z.ceiling : (z.ceilingMax ?? z.ceiling)) : null)));
    const max = unten != null && heute != null ? Math.max(unten, heute) : unten;
    const maxBis = oben != null && max != null && oben - max >= 0.05 ? Math.max(oben, max) : null;
    return { id, label: BEREICH_LABEL[id], heute, max, maxBis };
  });
}

export type StaerkePotenzial = {
  /** Mittel der zwölf Attribute heute; `null`, wenn ein Wert fehlt. */
  staerke: number | null;
  /** Mittel der zwölf Decken (Untergrenze, solange die Decke verdeckt ist); nie unter der Stärke. `null` ohne Decken. */
  potenzial: number | null;
  /** Obergrenze, solange die Decke noch als Spanne bekannt ist; sonst `null` (dann steht `potenzial` genau). */
  potenzialBis: number | null;
  /** Abstand von der Stärke zum Potenzial (Untergrenze), mindestens 0. */
  luft: number | null;
  bereiche: BereichPotenzial[];
};

const ALLE_ATTRIBUTE: readonly PlayerGeneratorAttributeName[] = BEREICH_REIHE.flatMap((id) => BEREICH_ATTRIBUTE[id]);

/**
 * Stärke und Potenzial aus den Attributwerten (`werte`) und den Decken je Attribut (`zeilen`, `attributeCeilingPreview`).
 * Beide Gesamtwerte sind das Mittel über die zwölf Attribute; die Bereiche (je drei Attribute) wiegen darin gleich.
 */
export function baueStaerkePotenzial(
  werte: Partial<Record<PlayerGeneratorAttributeName, number | null | undefined>>,
  zeilen: readonly DeckeZeile[] | null | undefined,
): StaerkePotenzial {
  const heuteWert = (attribut: PlayerGeneratorAttributeName): number | null => {
    const w = werte[attribut];
    if (typeof w === "number" && Number.isFinite(w)) return w;
    const c = zeilen?.find((z) => z.attribute === attribut)?.current;
    return typeof c === "number" && Number.isFinite(c) ? c : null;
  };
  const staerke = mittel(ALLE_ATTRIBUTE.map(heuteWert));
  const bereiche = baueBereichsPotenzial(
    zeilen,
    Object.fromEntries(BEREICH_REIHE.map((id) => [id, mittel(BEREICH_ATTRIBUTE[id].map(heuteWert))])) as Record<BereichId, number | null>,
  );
  const alleDa = bereiche.length === BEREICH_REIHE.length && bereiche.every((b) => b.max != null);
  if (staerke == null || !alleDa) return { staerke, potenzial: null, potenzialBis: null, luft: null, bereiche };
  // Jeder Bereich hat drei Attribute, also ist das Mittel der Bereichsdecken das Mittel der zwölf Decken.
  const unten = bereiche.reduce((s, b) => s + b.max!, 0) / bereiche.length;
  const oben = bereiche.reduce((s, b) => s + (b.maxBis ?? b.max!), 0) / bereiche.length;
  const potenzial = Math.max(unten, staerke);
  const potenzialBis = oben - potenzial >= 0.05 ? Math.max(oben, potenzial) : null;
  return { staerke, potenzial, potenzialBis, luft: Math.max(0, potenzial - staerke), bereiche };
}
