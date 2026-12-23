/**
 * ANLÄSSE (rein): aus dem, was im Spiel wirklich passiert ist, werden mögliche Leiden mit Chance je Spieltag. Kein Anlass, kein Leiden
 * (bis auf die sehr seltenen Fälle in `leiden-spieltag.ts`). Jeder Anlass liefert den Satz, der in der Akte steht.
 * Nicht enthalten, weil das Spiel es nicht kennt: Mobbing, Kapitänswechsel, Doping.
 */
import type { VerletzungsArt } from "@/lib/verletzung/verletzungs-arten";
import type { LeidenId } from "./leiden-icons";

export type LeidenAnlass = { id: LeidenId; chance: number; text: string };

export type AnlassLage = {
  /** Verletzung, die an DIESEM Spieltag gebucht wurde. */
  verletzung?: { name: string | null; schwere: "leicht" | "mittel" | "schwer" | "sehr_schwer" | null; art: VerletzungsArt | null; leiden: readonly LeidenId[] } | null;
  /** Verletzungen dieser Saison einschließlich der heutigen. */
  verletzungenDieseSaison: number;
  /** Heute im Breaking angetreten; `unterlegen` = das Team hat die Disziplin verloren. */
  breaking?: { unterlegen: boolean } | null;
  wettessen?: boolean;
  /** Wie viele der letzten sechs Spieltage hart trainiert wurde, obwohl müde. */
  hartUndMuede: number;
  /** Spieltage in Folge ohne Einsatz (gesund). */
  ohneEinsatz: number;
  /** Spieltage in Folge, die das Team verloren hat (nur für Eingesetzte). */
  niederlagen: number;
  /** Gespeicherte Moral 0 bis 100. */
  moral: number | null;
  /** Vor kurzem von einem anderen Klub gekommen. */
  neuImKlub: boolean;
  /** Eigenschaften, klein geschrieben. */
  traits: ReadonlySet<string>;
  alter: number | null;
  health: number | null;
};

/** Welche Leiden eine Verletzungsart nach sich ziehen kann, wenn der Name selbst keines nennt. */
const ART_LEIDEN: Record<VerletzungsArt, readonly LeidenId[]> = {
  knieband: ["chronische-schmerzen", "grobmotorik"],
  muskelriss: ["chronische-schmerzen"],
  schulter: ["chronische-schmerzen"],
  ruecken: ["chronische-schmerzen", "grobmotorik"],
  kopf: ["konzentrationsnebel", "gleichgewicht"],
  rippen_organe: ["kreislaufschwaeche"],
  handsehne: ["feinmotorik"],
  auge: ["sehschwaeche"],
  trauma: ["ptbs"],
  gesicht: ["angststoerung", "depression"],
  folterfolge: ["ptbs"],
  magen: ["kreislaufschwaeche"],
  fuss: ["chronische-schmerzen", "gleichgewicht"],
};

/** Chancen je Spieltag VOR Veranlagung und Bremse. `wahl` (0..1) sucht bei mehreren möglichen Folgen eine aus. */
export function leidenAnlaesse(lage: AnlassLage, wahl: number): LeidenAnlass[] {
  const aus: LeidenAnlass[] = [];
  const add = (id: LeidenId, chance: number, text: string) => aus.push({ id, chance, text });
  const v = lage.verletzung;
  if (v) {
    const moeglich: readonly LeidenId[] = v.leiden.length > 0 ? v.leiden : ((v.art ? ART_LEIDEN[v.art] : undefined) ?? ["depression"]);
    const eins = moeglich[Math.min(moeglich.length - 1, Math.floor(wahl * moeglich.length))]!;
    const name = v.name ? `„${v.name}“` : "einer Verletzung";
    const chance = v.schwere === "sehr_schwer" ? 0.3 : v.schwere === "schwer" ? 0.2 : v.schwere === "mittel" && v.leiden.length > 0 ? 0.04 : 0;
    if (chance > 0) add(eins, chance, `Folge von ${name}.`);
    if (lage.verletzungenDieseSaison >= 3) {
      add(wahl < 0.6 ? "chronische-schmerzen" : "angststoerung", 0.1, `${lage.verletzungenDieseSaison}. Verletzung in dieser Saison.`);
    }
  }
  if (lage.breaking) add("ptbs", lage.breaking.unterlegen ? 0.012 : 0.003, lage.breaking.unterlegen ? "Unterlegen in der Folter beim Breaking." : "Die Folter beim Breaking.");
  if (lage.wettessen && lage.health != null && lage.health < 35) add("kreislaufschwaeche", 0.01, "Wettessen mit schwacher Gesundheit.");
  if (lage.hartUndMuede >= 4) add("auszehrung", 0.03, "Wochenlang hartes Training trotz Erschöpfung.");
  if (lage.ohneEinsatz >= 6) {
    add("depression", 0.008, `${lage.ohneEinsatz} Spieltage ohne Einsatz.`);
    add("abschottung", 0.006, `${lage.ohneEinsatz} Spieltage ohne Einsatz.`);
  }
  if (lage.niederlagen >= 4) {
    add("angststoerung", 0.015, `${lage.niederlagen} Niederlagen in Folge.`);
    add("depression", 0.008, `${lage.niederlagen} Niederlagen in Folge.`);
  }
  if (lage.moral != null && lage.moral < 35) {
    add("depression", 0.008, "Seit Längerem sehr schlechte Stimmung.");
    add("abschottung", 0.006, "Seit Längerem sehr schlechte Stimmung.");
  }
  if (lage.neuImKlub) add("heimweh", 0.008, "Neu in einem fremden Klub.");
  if (["gambler", "diva", "scandalous"].some((t) => lage.traits.has(t))) add("sucht", 0.002, "Lebenswandel abseits der Arena.");
  if (lage.alter != null && lage.alter >= 32) {
    add("sehschwaeche", 0.0015, "Das Alter.");
    add("chronische-schmerzen", 0.001, "Das Alter und viele Jahre Wettkampf.");
    add("kreislaufschwaeche", 0.001, "Das Alter.");
  }
  return aus;
}

/** Veranlagung: verschiebt die Chance, schaltet nie etwas ein oder aus. */
export function veranlagung(id: LeidenId, p: { traits: ReadonlySet<string>; torment: number | null; nervenstaerke: number | null; frueher: readonly LeidenId[] }): number {
  let f = 1;
  if (p.frueher.includes(id)) f *= 2;
  if (id === "angststoerung") {
    if (p.nervenstaerke != null && p.nervenstaerke < 40) f *= 1.5;
    if (p.traits.has("fainthearted") || p.traits.has("faintheart") || p.traits.has("timid")) f *= 1.5;
  }
  if (id === "sucht" && p.traits.has("gambler")) f *= 2;
  if ((id === "depression" || id === "angststoerung") && p.traits.has("paranoid")) f *= 1.3;
  // Wer Schmerz aushält, spürt weniger (Konzept: Torment schützt).
  if (id === "chronische-schmerzen" && p.torment != null) f *= Math.max(0.5, 1 - (p.torment - 50) / 150);
  return f;
}
