/**
 * SPIELERPROFIL, STÄRKE UND POTENZIAL (20.12.): beides aus den zwölf Attributen, auf EINER Skala (Chris, 20.12.).
 *
 * - Stärke = Mittel der zwölf Attribute heute, am Anker der Welt gemessen (`lib/resolve/staerke-anker.ts`): die Mitte aller Spieler ist 60.
 *   Gestreckte Fassung (21.12.): rangtreu nach oben und unten gespreizt (p10 40, p90 80, Schwächster etwa 6, Bester etwa 98);
 *   alte Fassung: der Beste 100, linear. Nach oben Ende bei 100 = echter Schnitt 78 (22.12.). Sonst bräuchte ein Spieler in allen Attributen 100, damit er 100 hat.
 * - Potenzial = was der Spieler nach dem Potenzialwert des Spiels (Fähigkeitsskala) aus seinen Decken wirklich erreicht: jede Decke wird um
 *   t = (Potenzial − Gesamtwert) ÷ (Gesamtwert über die Decken − Gesamtwert) gestaucht (mindestens 0), Potenzial je Attribut = Wert + t × (Decke − Wert).
 *   Das reine Mittel der Decken läge im Schnitt 18 Punkte zu hoch. Das Potenzial liegt nie unter der Stärke und endet wie sie bei 100.
 *   Die gezeigten Kopfzahlen kommen aus `lib/foundation/potenzial-anzeige.ts` (dieselben in allen Listen und Tabellen).
 * - Die Bereiche POW, SPE, MEN, SOC zeigen das reine Mittel ihrer drei Attribute, nicht gestreckt (sonst verlassen sie die Skala).
 * - Der OVR der Liga ist etwas anderes (genormt aus der Leistung, hängt an PP und Form) und steht getrennt daneben. Beide sind nur
 *   berechnete Anzeigewerte, nichts davon wird gespeichert (nur der Anker liegt im Spielstand).
 *
 * Vorher verglich der Kopf den OVR (Stärke) roh mit dem Potenzial-Score der Fähigkeitsskala (84 gegen 78) und blendete „bis“ aus.
 * Ist die Decke noch verdeckt, kommt eine Spanne (Untergrenze bis Obergrenze), nie ein wahrer Wert (Scouting-Nebel).
 *
 * Reine Anzeige: nichts hier schreibt in den Spielstand oder verändert eine Wertung. React-frei, damit prüfbar
 * (`tests/spielerprofil-potenzial-modell.test.ts`).
 */
import type { GameState, PlayerGeneratorAttributeName } from "@/lib/data/olyDataTypes";
import { gesamtwertAusAttributen } from "@/lib/training/entwicklung-alter";
import { mittelDerZwoelfAttribute, staerkeAnkerFuer, staerkeAufSkala, STAERKE_GRENZE_SCHNITT, type StaerkeAnker } from "@/lib/resolve/staerke-anker";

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


const ALLE_ATTRIBUTE: readonly PlayerGeneratorAttributeName[] = BEREICH_REIHE.flatMap((id) => BEREICH_ATTRIBUTE[id]);

/* ------------------------------------------------------------------ Skala: Stärke am Anker der Welt */

export type StaerkeSkala = {
  anker: StaerkeAnker;
  /** Rohmittel auf die Skala der Stärke (Mitte 60; gestreckt rangtreu oder alt linear mit Bestem 100, ohne Kappung). */
  relativ: (roh: number) => number;
  /** Stärke jedes Spielers im Spiel (für die Stufenfarbe). */
  feld: number[];
  /** Stärke je Spieler-Id. */
  jeSpieler: Map<string, number>;
};

const SKALEN = new WeakMap<object, StaerkeSkala | null>();

/** Skala der Stärke aus dem Anker des Spielstands; je Spielstand einmal gerechnet. `null` ohne Anker (zu wenige oder gleiche Spieler). */
export function staerkeSkalaFuer(gameState: GameState): StaerkeSkala | null {
  if (SKALEN.has(gameState)) return SKALEN.get(gameState) ?? null;
  const anker = staerkeAnkerFuer(gameState);
  let skala: StaerkeSkala | null = null;
  if (anker) {
    const jeSpieler = new Map<string, number>();
    for (const player of gameState.players) {
      const m = mittelDerZwoelfAttribute(player);
      if (m != null) jeSpieler.set(player.id, staerkeAufSkala(m, anker));
    }
    skala = { anker, relativ: (roh) => staerkeAufSkala(roh, anker), feld: [...jeSpieler.values()], jeSpieler };
  }
  SKALEN.set(gameState, skala);
  return skala;
}

export type StaerkePotenzial = {
  /** Stärke auf der Skala der Welt (Mitte 60, Bester 100); `null`, wenn ein Attributwert fehlt. */
  staerke: number | null;
  /** Mittel der zwölf Attribute heute, roh (vor der Skala). */
  staerkeRoh: number | null;
  /** Potenzial roh (gestauchte Decken, Untergrenze, solange die Decke verdeckt ist); nie unter `staerkeRoh`. `null` ohne Decken. */
  potenzialRoh: number | null;
  /** Potenzial auf derselben Skala (Untergrenze, solange die Decke verdeckt ist); nie unter der Stärke. `null` ohne Decken. */
  potenzial: number | null;
  /** Obergrenze, solange die Decke noch als Spanne bekannt ist; sonst `null` (dann steht `potenzial` genau). */
  potenzialBis: number | null;
  /** Abstand von der Stärke zum Potenzial (Untergrenze), mindestens 0. */
  luft: number | null;
  /** Anker der Skala für den Erklärtext (Anzahl Spieler, roher Median und Bester, gestreckte Fassung ja/nein); `null` ohne Skala (dann gilt der Rohwert). */
  skala: { anzahl: number; median: number; best: number; gestreckt: boolean } | null;
  /** Bereiche ungestreckt: Mittel der drei Attribute, Potenzial je Bereich aus den gestauchten Decken. */
  bereiche: BereichPotenzial[];
};

/** Potenzialwert des Spiels auf der Fähigkeitsskala: genau (von = bis) oder als Spanne, solange er verdeckt ist. */
export type PotenzialWert = { von: number; bis: number };

type AttributWerte = Partial<Record<PlayerGeneratorAttributeName, number | null | undefined>>;

/** Stauchfaktor t = (Potenzial − Gesamtwert) ÷ (Gesamtwert über die Decken − Gesamtwert), mindestens 0 (kein Deckel nach oben). */
export function stauchFaktor(potenzial: number, gesamtwert: number, gesamtwertDecken: number): number {
  const nenner = gesamtwertDecken - gesamtwert;
  if (!(nenner > 0) || !Number.isFinite(potenzial)) return 0;
  return Math.max(0, (potenzial - gesamtwert) / nenner);
}

/**
 * Stärke und Potenzial aus den Attributwerten (`werte`), den Decken je Attribut (`zeilen`, `attributeCeilingPreview`) und dem Potenzialwert
 * des Spiels (`potenzialWert`, Fähigkeitsskala). Roh ist die Stärke das Mittel über die zwölf Attribute; mit `skala` liegt sie am Anker der Welt.
 * Ohne Potenzialwert gibt es kein Potenzial (das reine Mittel der Decken wäre im Schnitt 18 Punkte zu hoch).
 */
export function baueStaerkePotenzial(
  werte: AttributWerte,
  zeilen: readonly DeckeZeile[] | null | undefined,
  skala?: Pick<StaerkeSkala, "relativ" | "anker"> | null,
  potenzialWert?: PotenzialWert | null,
): StaerkePotenzial {
  const heuteWert = (attribut: PlayerGeneratorAttributeName): number | null => {
    const w = werte[attribut];
    if (typeof w === "number" && Number.isFinite(w)) return w;
    const c = zeilen?.find((z) => z.attribute === attribut)?.current;
    return typeof c === "number" && Number.isFinite(c) ? c : null;
  };
  const auf = (roh: number) => (skala ? skala.relativ(roh) : roh);
  const skalaInfo = skala ? { anzahl: skala.anker.anzahl, median: skala.anker.median, best: skala.anker.best, gestreckt: Boolean(skala.anker.knoten) } : null;
  const heute = ALLE_ATTRIBUTE.map(heuteWert);
  const staerkeRoh = mittel(heute);
  const heuteJeBereich = Object.fromEntries(BEREICH_REIHE.map((id) => [id, mittel(BEREICH_ATTRIBUTE[id].map(heuteWert))])) as Record<BereichId, number | null>;
  const leer: StaerkePotenzial = {
    staerke: staerkeRoh != null ? auf(staerkeRoh) : null,
    staerkeRoh,
    potenzialRoh: null,
    potenzial: null,
    potenzialBis: null,
    luft: null,
    skala: skalaInfo,
    // Ohne Decken (ungescouteter Spieler) stehen die Bereiche trotzdem da, nur ohne „bis“: der Hover nennt sie neben der Stärke.
    bereiche: zeilen && zeilen.length > 0
      ? baueBereichsPotenzial(zeilen, heuteJeBereich)
      : BEREICH_REIHE.map((id) => ({ id, label: BEREICH_LABEL[id], heute: heuteJeBereich[id], max: null, maxBis: null })),
  };
  if (staerkeRoh == null || !zeilen || zeilen.length === 0 || !potenzialWert) return leer;

  const heuteMap: Record<string, number> = Object.fromEntries(ALLE_ATTRIBUTE.map((a, i) => [a, heute[i] as number]));
  const gesamtwert = gesamtwertAusAttributen(heuteMap as AttributWerteZahl);
  const karte = new Map(zeilen.map((z) => [z.attribute, z] as const));
  /** Decken einer Seite (unten = Untergrenze, oben = Obergrenze der Spanne). */
  const decke = (a: PlayerGeneratorAttributeName, seite: "unten" | "oben"): number | null => {
    const z = karte.get(a);
    if (!z) return null;
    if (z.ceilingRevealed) return z.ceiling;
    return (seite === "unten" ? z.ceilingMin : z.ceilingMax) ?? z.ceiling;
  };
  const gestaucht = (seite: "unten" | "oben", punkte: number): Record<string, number> | null => {
    const decken = ALLE_ATTRIBUTE.map((a) => decke(a, seite));
    if (decken.some((d) => d == null || !Number.isFinite(d))) return null;
    const ueber = Object.fromEntries(ALLE_ATTRIBUTE.map((a, i) => [a, Math.max(heuteMap[a]!, decken[i] as number)]));
    const t = stauchFaktor(punkte, gesamtwert, gesamtwertAusAttributen(ueber as AttributWerteZahl));
    return Object.fromEntries(ALLE_ATTRIBUTE.map((a) => [a, heuteMap[a]! + t * (ueber[a]! - heuteMap[a]!)]));
  };
  const unten = gestaucht("unten", potenzialWert.von);
  const oben = gestaucht("oben", potenzialWert.bis);
  if (!unten || !oben) return leer;

  const verdichtet: DeckeZeile[] = zeilen.map((z) => {
    const a = z.attribute as PlayerGeneratorAttributeName;
    const u = unten[a];
    const o = oben[a];
    if (u == null || o == null) return z;
    return { ...z, ceiling: u, ceilingMin: u, ceilingMax: o, ceilingRevealed: o - u < 0.005 };
  });
  const bereiche = baueBereichsPotenzial(verdichtet, heuteJeBereich);
  const potenzialRoh = Math.max(mittel(ALLE_ATTRIBUTE.map((a) => unten[a]!)) ?? staerkeRoh, staerkeRoh);
  const obenRoh = Math.max(mittel(ALLE_ATTRIBUTE.map((a) => oben[a]!)) ?? potenzialRoh, potenzialRoh);
  const staerke = auf(staerkeRoh);
  const potenzial = Math.max(auf(potenzialRoh), staerke);
  const bis = Math.max(auf(obenRoh), potenzial);
  return { ...leer, bereiche, potenzialRoh, potenzial, potenzialBis: bis - potenzial >= 0.05 ? bis : null, luft: Math.max(0, potenzial - staerke) };
}

/**
 * Setzt die Kopfzahlen aus der gemeinsamen Anzeige (`potenzial-anzeige.ts`) ein, damit Profil, Listen und Tabellen dasselbe zeigen:
 * ganze Punkte, 100 = Schnitt 78. `genau` ist das ungerundete Potenzial bei vollem Wissen.
 */
export function mitPotenzialKopf(
  sp: StaerkePotenzial,
  kopf: { von: number; bis: number; exakt: boolean } | null,
  genau: number | null,
): StaerkePotenzial {
  if (!kopf || sp.staerke == null) return sp;
  const potenzial = Math.max(kopf.exakt && genau != null ? genau : kopf.von, sp.staerke);
  return {
    ...sp,
    potenzial,
    potenzialRoh: sp.potenzialRoh != null ? Math.min(STAERKE_GRENZE_SCHNITT, sp.potenzialRoh) : null,
    potenzialBis: kopf.exakt ? null : Math.max(kopf.bis, potenzial),
    luft: Math.max(0, potenzial - sp.staerke),
  };
}

type AttributWerteZahl = Parameters<typeof gesamtwertAusAttributen>[0];

/**
 * Das Wort unter der Stärke im Profilkopf (Probelauf 30.12.: „am Limit“, obwohl die Prognose +16 zeigte). Das Potenzial ist kein Deckel, sondern eine
 * weiche Bremse: wer laut Prognose noch zulegt, steht nicht am Limit.
 */
export function potenzialKurzwort(luft: number | null, bisText: string, prognoseRest: number | null): string {
  if (luft != null && luft >= 0.05) return `bis ${bisText}`;
  return prognoseRest != null && prognoseRest >= 0.5 ? "wächst noch" : "am Limit";
}
