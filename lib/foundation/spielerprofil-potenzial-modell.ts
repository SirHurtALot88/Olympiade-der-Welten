/**
 * SPIELERPROFIL, POTENZIAL (20.12.): Stärke und Potenzial auf EINER Skala, dazu das Potenzial je Bereich (POW, SPE, MEN, SOC).
 *
 * Warum: Das Spiel führt zwei Skalen. „Stärke“ im Profilkopf ist der OVR (`ovrNormalized`, Quadratwurzel-Verteilung über alle Spieler, 100 = Bester).
 * Das Potenzial (`hiddenPotentialScore`) liegt dagegen auf der Fähigkeitsskala (`computeCurrentAbilityScore` aus den vier Achsen). Wer beide
 * einfach vergleicht, sieht bei einem Spieler mit Stärke 84 ein „Potenzial“ von 78 und blendet „bis …“ aus (Amber, Well Done).
 *
 * Umrechnung: Quantil-Kennlinie. Die Fähigkeitswerte aller Spieler und die OVR-Werte aller Spieler werden je sortiert; ein Fähigkeitswert
 * landet dort auf der OVR-Skala, wo er im Feld der Fähigkeiten steht (gleicher Anteil der Spieler darunter). Das Potenzial wird so zum
 * „Potenzial-Gleichwert“: der OVR, den ein Spieler mit dieser Fähigkeit im Feld hat. „bis …“ steht, wenn dieser Wert über der Stärke liegt;
 * sonst ist der Spieler mit seiner Stärke schon auf dem Niveau seines Potenzials (typisch bei heißer Form, denn der OVR hängt stark an
 * PP und MVS der Saison, die Fähigkeit nicht). Nach oben nicht gedeckelt (über dem höchsten Wert im Feld wird mit der Steigung der
 * obersten Spieler weitergerechnet; keine harten Deckel, Chris 20.12.).
 *
 * Reine Anzeige: nichts hier schreibt in den Spielstand oder verändert eine Wertung. React-frei, damit prüfbar
 * (`tests/spielerprofil-potenzial-modell.test.ts`).
 */
import type { GameState, Player, PlayerGeneratorAttributeName } from "@/lib/data/olyDataTypes";
import { computeCurrentAbilityScore } from "@/lib/scouting/current-ability-score";

/* ------------------------------------------------------------------ Kennlinie Fähigkeit → OVR */

export type OvrKennlinie = {
  /** Fähigkeitswert (absolute Skala) auf die OVR-Skala des Spiels legen. */
  vonFaehigkeit: (faehigkeit: number) => number;
};

function sortiert(werte: readonly number[]): number[] {
  return [...werte].filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
}

/** Erste Stelle, an der `aufsteigend[i] >= x` gilt (links) bzw. `> x` (rechts). */
function grenze(aufsteigend: readonly number[], x: number, rechts: boolean): number {
  let unten = 0;
  let oben = aufsteigend.length;
  while (unten < oben) {
    const mitte = (unten + oben) >> 1;
    const v = aufsteigend[mitte]!;
    if (rechts ? v <= x : v < x) unten = mitte + 1;
    else oben = mitte;
  }
  return unten;
}

/**
 * Baut die Kennlinie aus den Fähigkeits- und OVR-Werten derselben Spielermenge. Bei weniger als zwei Werten gibt es keine Kennlinie (`null`).
 */
export function baueOvrKennlinie(faehigkeiten: readonly number[], ovrWerte: readonly number[]): OvrKennlinie | null {
  const ca = sortiert(faehigkeiten);
  const ovr = sortiert(ovrWerte);
  const n = Math.min(ca.length, ovr.length);
  if (n < 2) return null;
  // Gleich lange Felder: beide auf die gemeinsame Länge bringen (die obersten n Werte), sonst verschöbe sich der Anteil.
  const caN = ca.slice(ca.length - n);
  const ovrN = ovr.slice(ovr.length - n);
  const spitze = Math.max(1, Math.floor(n * 0.05));
  const dCa = caN[n - 1]! - caN[n - 1 - spitze]!;
  const dOvr = ovrN[n - 1]! - ovrN[n - 1 - spitze]!;
  const steigungOben = dCa > 1e-9 && dOvr > 0 ? dOvr / dCa : 1;
  return {
    vonFaehigkeit(x: number) {
      if (!Number.isFinite(x)) return ovrN[0]!;
      if (x > caN[n - 1]!) return ovrN[n - 1]! + (x - caN[n - 1]!) * steigungOben;
      if (x <= caN[0]!) return ovrN[0]!;
      // Mittlere Stelle unter gleichen Werten, dazwischen linear: kein Sprung bei vielen gleichen Fähigkeiten.
      const links = grenze(caN, x, false);
      const rechtsG = grenze(caN, x, true);
      if (rechtsG > links) return ovrN[Math.min(n - 1, Math.floor((links + rechtsG - 1) / 2))]!;
      const unten = Math.max(0, links - 1);
      const oben = Math.min(n - 1, links);
      const spanne = caN[oben]! - caN[unten]!;
      const anteil = spanne > 0 ? (x - caN[unten]!) / spanne : 0;
      return ovrN[unten]! + anteil * (ovrN[oben]! - ovrN[unten]!);
    },
  };
}

/** Kennlinien je Spielstand merken; die Felder ändern sich nur, wenn sich der Spielstand ändert. */
const KENNLINIEN = new WeakMap<object, { schluessel: object; kennlinie: OvrKennlinie | null }>();

export function ovrKennlinieFuer(gameState: GameState, ovrVon: (playerId: string) => number | null | undefined, schluessel: object): OvrKennlinie | null {
  const gemerkt = KENNLINIEN.get(gameState);
  if (gemerkt && gemerkt.schluessel === schluessel) return gemerkt.kennlinie;
  const ca: number[] = [];
  const ovr: number[] = [];
  for (const player of gameState.players) {
    const o = ovrVon(player.id);
    const c = computeCurrentAbilityScore(player.coreStats);
    if (typeof o === "number" && Number.isFinite(o) && typeof c === "number" && Number.isFinite(c)) {
      ca.push(c);
      ovr.push(o);
    }
  }
  const kennlinie = baueOvrKennlinie(ca, ovr);
  KENNLINIEN.set(gameState, { schluessel, kennlinie });
  return kennlinie;
}

/**
 * Das Potenzial auf der Skala der Stärke. `gleichwert` ist das Potenzial als OVR; `luft` ist der Abstand zur Stärke (0, wenn der Spieler
 * schon darüber liegt). `null`, wenn eine Quelle fehlt. Das Potenzial zählt nie unter der heutigen Fähigkeit.
 */
export function potenzialAufOvrSkala(input: {
  ovr: number | null | undefined;
  faehigkeit: number | null | undefined;
  potenzial: number | null | undefined;
  kennlinie: OvrKennlinie | null;
}): { gleichwert: number; luft: number } | null {
  const { ovr, faehigkeit, potenzial, kennlinie } = input;
  if (!kennlinie || typeof ovr !== "number" || !Number.isFinite(ovr)) return null;
  if (typeof faehigkeit !== "number" || !Number.isFinite(faehigkeit) || typeof potenzial !== "number" || !Number.isFinite(potenzial)) return null;
  const gleichwert = kennlinie.vonFaehigkeit(Math.max(potenzial, faehigkeit));
  return { gleichwert, luft: Math.max(0, gleichwert - ovr) };
}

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

/** Fähigkeit heute eines Spielers (absolute Skala, aus den Kernwerten). */
export function faehigkeitVon(player: Pick<Player, "coreStats"> | null | undefined): number | null {
  return player ? computeCurrentAbilityScore(player.coreStats) : null;
}
