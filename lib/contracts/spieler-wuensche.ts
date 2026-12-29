/**
 * WÜNSCHE AM VERHANDLUNGSTISCH (29.12., Stempel `spielerWuensche`; Doku `docs/regeln/spieler-wuensche.md`). Reine Rechnung, Browser-tauglich.
 *
 * Chris 29.12.: „wenn du auf sie eingehst. Oder vielleicht sagt sie, ja, ich will auf jeden Fall frontloaded, ich brauche jetzt die Kohle und
 * mindestens einen 3-Season-Vertrag und dafür wird dann der Vertrag dann auch um x% günstiger.“
 *
 * Jeder Spieler hat zwei bis drei eigene Wünsche (Alter, Charakter, Rolle). Wer einen erfüllt, zahlt weniger; dazu kommt „Will unbedingt
 * bleiben“ (`gehalts-nachlass.ts`) oben drauf. Stars und Unzufriedene geben weniger. Die Summe hat einen weichen Rahmen (`DECKEL`).
 */
import type { ContractShape, KaderRolle } from "@/lib/data/olyDataTypes";
import { KADERROLLEN, rollenIndex, rollenInfo } from "@/lib/market/kaderrolle";

export const WUENSCHE = {
  /** Was alle Wünsche zusammen höchstens bringen: je nach Person 12 bis 22 %. */
  BASIS: 0.12,
  SPANNE: 0.1,
  SOELDNER_PLUS: 0.02,
  /** Stars geben je Wunsch deutlich weniger. */
  STAR_FAKTOR: 0.38,
  UNZUFRIEDEN_FAKTOR: 0.5,
  /** Anteile der Wünsche an der Summe, der Herzenswunsch zuerst. */
  GEWICHTE_DREI: [0.5, 0.3, 0.2],
  GEWICHTE_ZWEI: [0.62, 0.38],
  /** „Will unbedingt bleiben“ als Abschlag auf die Forderung: so viel vom Gehaltsnachlass (`gehalts-nachlass.ts`), bei Stars weniger. */
  BLEIBE_ANTEIL: 0.7,
  BLEIBE_ANTEIL_STAR: 0.55,
  /** Wünsche und „Will bleiben“ zusammen: höchstens so viel. */
  DECKEL: 0.3,
  DECKEL_STAR: 0.25,
  /** Ab diesem Platz in der Tabelle glaubt ein Titeljäger an die Titelchance. */
  TITELCHANCE_PLATZ: 4,
} as const;

export type WunschKey = "lang" | "kurz" | "geld_vorne" | "gleich" | "rolle" | "praemie" | "ausstieg" | "titel";

export type Wunsch = {
  key: WunschKey;
  /** Anteil der Forderung, den dieser Wunsch bringt. */
  anteil: number;
  /** `lang`: mindestens, `kurz`: höchstens so viele Saisons. */
  saisons?: number;
  /** `rolle`: diese Rolle oder höher. */
  rolle?: KaderRolle;
};

export type WunschPerson = {
  playerId: string;
  traits: readonly string[];
  alter: number | null;
  idealLength: number;
  shapePreference: ContractShape;
  /** Rolle, die er erwartet; `null` = an diesem Tisch gibt es keine Zusagen (dann keine Rollen-, Prämien- oder Klauselwünsche). */
  erwartet: KaderRolle | null;
};

const norm = (t: string) => t.toLowerCase().replace(/[^a-z]/g, "");

function zufall(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
}

/** WELCHE Wünsche er hat (ohne Größen): hängt nur an der Person, nie am Angebot. */
export function wunschWahlFuer(p: WunschPerson): Array<Pick<Wunsch, "key" | "saisons" | "rolle">> {
  const t = new Set(p.traits.map(norm));
  const hat = (...namen: string[]) => namen.some((n) => t.has(n));
  const alter = p.alter;
  const alt = alter != null && alter >= 30;
  const jung = alter != null && alter <= 23;
  const gierig = hat("mercenary", "egomaniac", "opportunist", "manipulative", "devious");
  const mitPunkten = p.erwartet != null;
  const unterStamm = p.erwartet != null && rollenIndex(p.erwartet) > rollenIndex("stamm");
  const jitter = (key: string) => zufall(`${p.playerId}:wunsch:${key}`);

  const kandidaten: Array<{ key: WunschKey; punkte: number; saisons?: number; rolle?: KaderRolle }> = [];
  const nimm = (key: WunschKey, punkte: number, extra: { saisons?: number; rolle?: KaderRolle } = {}) => {
    if (punkte > 0) kandidaten.push({ key, punkte: punkte + jitter(key), ...extra });
  };
  // Laufzeit: Sicherheit oder Freiheit, nie beides.
  if (p.idealLength >= 3) nimm("lang", 3 + (alt ? 2 : 0) + (hat("loyal", "disciplined", "stable", "fainthearted") ? 1 : 0), { saisons: Math.min(3, p.idealLength) });
  else nimm("kurz", 2.5 + (hat("mercenary", "independent") ? 1 : 0) + (jung ? 1 : 0), { saisons: 2 });
  // Geld: am Anfang oder gleichmäßig.
  if (p.shapePreference === "front_loaded") nimm("geld_vorne", 4 + (gierig ? 2 : 0) + (alt ? 1 : 0));
  else if (gierig || alt) nimm("geld_vorne", gierig ? 3 : 2);
  else nimm("gleich", 0.6 + (hat("disciplined", "diligent", "stable") ? 1 : 0));
  if (mitPunkten) {
    // Er will eine Stufe mehr, als er ohnehin bekäme: das muss man versprechen und halten.
    const hoeher = rollenIndex(p.erwartet!) > 0 ? KADERROLLEN[rollenIndex(p.erwartet!) - 1]!.key : null;
    if (hoeher) nimm("rolle", 2.8 + (jung ? 1 : 0) + (unterStamm ? 1 : 0) + (hat("ambitious", "leader", "royalty", "lord") ? 1 : 0), { rolle: hoeher });
    nimm("praemie", 1 + (hat("mercenary") ? 2 : 0) + (unterStamm ? 1.5 : 0));
    nimm("ausstieg", 0.8 + (hat("ambitious", "motivated") ? 2 : 0) + (jung ? 1.5 : 0));
  }
  if (hat("ambitious", "motivated", "leader")) nimm("titel", hat("ambitious") ? 3.2 : 2);

  const sortiert = kandidaten.sort((a, b) => b.punkte - a.punkte);
  const anzahl = zufall(`${p.playerId}:wunsch:anzahl`) > 0.4 ? 3 : 2;
  return sortiert.slice(0, anzahl).map(({ key, saisons, rolle }) => ({ key, ...(saisons ? { saisons } : {}), ...(rolle ? { rolle } : {}) }));
}

/** Seine Wünsche mit Größen, der Herzenswunsch zuerst. */
export function wuenscheFuer(p: WunschPerson, lage: { star: boolean; unzufrieden: boolean }): Wunsch[] {
  const wahl = wunschWahlFuer(p);
  let summe = WUENSCHE.BASIS + WUENSCHE.SPANNE * zufall(`${p.playerId}:wunsch:groesse`);
  if (p.traits.map(norm).includes("mercenary")) summe += WUENSCHE.SOELDNER_PLUS;
  if (lage.star) summe *= WUENSCHE.STAR_FAKTOR;
  if (lage.unzufrieden) summe *= WUENSCHE.UNZUFRIEDEN_FAKTOR;
  const gewichte = wahl.length >= 3 ? WUENSCHE.GEWICHTE_DREI : WUENSCHE.GEWICHTE_ZWEI;
  return wahl.map((w, i) => ({ ...w, anteil: Math.max(0.01, Math.round(summe * gewichte[i]! * 100) / 100) }));
}

export type WunschAngebot = {
  laufzeit: number;
  form: ContractShape;
  rolle: KaderRolle | null;
  praemie: boolean;
  ausstieg: boolean;
  /** Platz des Klubs in seiner Tabelle, sonst `null`. */
  tabellenPlatz: number | null;
};

export function wunschErfuellt(w: Pick<Wunsch, "key" | "saisons" | "rolle">, a: WunschAngebot): boolean {
  switch (w.key) {
    case "lang":
      return a.laufzeit >= (w.saisons ?? 3);
    case "kurz":
      return a.laufzeit <= (w.saisons ?? 2);
    case "geld_vorne":
      return a.form === "front_loaded";
    case "gleich":
      return a.form === "balanced";
    case "rolle":
      return a.rolle != null && w.rolle != null && rollenIndex(a.rolle) <= rollenIndex(w.rolle);
    case "praemie":
      return a.praemie;
    case "ausstieg":
      return a.ausstieg;
    case "titel":
      return a.tabellenPlatz != null && a.tabellenPlatz <= WUENSCHE.TITELCHANCE_PLATZ;
  }
}

export function wunschTitel(w: Pick<Wunsch, "key" | "saisons" | "rolle">): string {
  switch (w.key) {
    case "lang":
      return `Mindestens ${w.saisons} Saisons`;
    case "kurz":
      return `Höchstens ${w.saisons} Saisons`;
    case "geld_vorne":
      return "Das meiste Geld gleich am Anfang";
    case "gleich":
      return "Jede Saison gleich viel";
    case "rolle":
      return `Feste Rolle: ${rollenInfo(w.rolle!).name}`;
    case "praemie":
      return "Prämie für Einsätze";
    case "ausstieg":
      return "Ausstiegsklausel";
    case "titel":
      return "Ein Klub, der um Titel spielt";
  }
}

/** Der Haken dieses Wunsches, in der Du-Form. `er` = Fürwort im Akkusativ (ihn, sie, es). */
export function wunschHaken(w: Pick<Wunsch, "key" | "saisons">, ihn: string): string {
  switch (w.key) {
    case "lang":
      return `Du bist so lange an ${ihn} gebunden.`;
    case "kurz":
      return "Du musst bald wieder verhandeln, dann zu neuen Preisen.";
    case "geld_vorne":
      return "Die erste Saison wird teurer.";
    case "gleich":
      return "Kein Aufschieben: auch die erste Saison zahlst du voll.";
    case "rolle":
      return "Du musst Wort halten, sonst gibt es Ärger.";
    case "praemie":
      return "Jeder Einsatz kostet extra.";
    case "ausstieg":
      return "Wer die Summe zahlt, darf ihn holen.";
    case "titel":
      return "Das bestimmt die Tabelle, nicht dein Angebot.";
  }
}

/** Was an der Forderung geändert wird: Bleibewillen und Wünsche, gemeinsam gedeckelt. */
export type WunschRechnung = {
  bleibe: number;
  wuensche: number;
  faktor: number;
};

export function wunschRechnung(bleibeAnteil: number, erfuellt: readonly Wunsch[], star: boolean): WunschRechnung {
  const deckel = star ? WUENSCHE.DECKEL_STAR : WUENSCHE.DECKEL;
  const bleibe = Math.min(deckel, Math.max(0, bleibeAnteil) * (star ? WUENSCHE.BLEIBE_ANTEIL_STAR : WUENSCHE.BLEIBE_ANTEIL));
  const roh = erfuellt.reduce((s, w) => s + w.anteil, 0);
  const rest = 1 - (1 - deckel) / (1 - bleibe);
  const wuensche = Math.min(roh, Math.max(0, rest));
  return { bleibe, wuensche, faktor: (1 - bleibe) * (1 - wuensche) };
}
