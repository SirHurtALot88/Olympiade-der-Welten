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
  /** Was alle Wünsche zusammen bringen: je nach Person 12 bis 22 %, bei wenigen bis 30 %. */
  BASIS: 0.12,
  SPANNE: 0.1,
  /** Jeder Zehnte etwa gibt noch mehr. */
  GROSSZUEGIG_AB: 0.9,
  GROSSZUEGIG_PLUS: 0.08,
  SOELDNER_PLUS: 0.02,
  /** Stars geben weniger, aber alle Wünsche zusammen immer mindestens 10 %. */
  STAR_BASIS: 0.105,
  STAR_SPANNE: 0.035,
  UNZUFRIEDEN_FAKTOR: 0.5,
  /** Anteile der Wünsche an der Summe, der Herzenswunsch zuerst. */
  GEWICHTE_DREI: [0.5, 0.3, 0.2],
  GEWICHTE_ZWEI: [0.62, 0.38],
  /** Ein Star, der für mehr als 2 Saisons bleibt, gibt vom Gehaltsnachlass (`gehalts-nachlass.ts`) nur so viel: rund 13 %. */
  BLEIBE_ANTEIL_STAR_LANG: 0.55,
  /** „Will bleiben“ und Wünsche zusammen: höchstens so viel. */
  DECKEL: 0.38,
  DECKEL_STAR: 0.33,
  /** Bleibewille und Wünsche drücken nie unter diesen Anteil seines heutigen Gehalts (außer er ist im Abstieg seiner Karriere). */
  UNTERGRENZE_GEHALT: 0.8,
  /** Verlangt er ohnehin schon weniger als das, kommt höchstens dieser Nachlass dazu. */
  NACHLASS_WENN_SCHON_NIEDRIG: 0.1,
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
  /** Seine Mindest- und Höchstlaufzeit (`laufzeit-forderung.ts`): ein Wunsch widerspricht ihr nie. */
  mindestLaufzeit?: number | null;
  hoechstLaufzeit?: number | null;
  /** Kürzeste Laufzeit, die sein Vertrag jetzt überhaupt zulässt (vorzeitig: eine mehr als die Restlaufzeit). */
  kuerzesteLaufzeit?: number | null;
};

const norm = (t: string) => t.toLowerCase().replace(/[^a-z]/g, "");

function zufall(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
}

/** WELCHE Wünsche er hat (ohne Größen): hängt nur an der Person, nie am Angebot. */
export function wunschWahlFuer(p: WunschPerson): Array<Pick<Wunsch, "key" | "saisons" | "rolle">> {
  const mindest = p.mindestLaufzeit ?? 1;
  const hoechst = p.hoechstLaufzeit ?? 5;
  const kuerzeste = p.kuerzesteLaufzeit ?? 1;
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
  if (p.idealLength >= 3 && hoechst >= 3 && kuerzeste < 3) nimm("lang", 3 + (alt ? 2 : 0) + (hat("loyal", "disciplined", "stable", "fainthearted") ? 1 : 0), { saisons: 3 });
  else if (p.idealLength < 3 && mindest <= 2 && kuerzeste <= 2) nimm("kurz", 2.5 + (hat("mercenary", "independent") ? 1 : 0) + (jung ? 1 : 0), { saisons: 2 });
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
  // „Titelchance“ wird nicht gezogen: am Tisch kann man sie weder zusagen noch ablehnen.

  const sortiert = kandidaten.sort((a, b) => b.punkte - a.punkte);
  const anzahl = zufall(`${p.playerId}:wunsch:anzahl`) > 0.4 ? 3 : 2;
  return sortiert.slice(0, anzahl).map(({ key, saisons, rolle }) => ({ key, ...(saisons ? { saisons } : {}), ...(rolle ? { rolle } : {}) }));
}

/** Seine Wünsche mit Größen, der Herzenswunsch zuerst. */
export function wuenscheFuer(p: WunschPerson, lage: { star: boolean; unzufrieden: boolean }): Wunsch[] {
  const wahl = wunschWahlFuer(p);
  const groesse = zufall(`${p.playerId}:wunsch:groesse`);
  let summe: number = WUENSCHE.BASIS + WUENSCHE.SPANNE * groesse;
  if (zufall(`${p.playerId}:wunsch:grosszuegig`) > WUENSCHE.GROSSZUEGIG_AB) summe += WUENSCHE.GROSSZUEGIG_PLUS;
  if (p.traits.map(norm).includes("mercenary")) summe += WUENSCHE.SOELDNER_PLUS;
  if (lage.unzufrieden) summe *= WUENSCHE.UNZUFRIEDEN_FAKTOR;
  if (lage.star) summe = WUENSCHE.STAR_BASIS + WUENSCHE.STAR_SPANNE * groesse;
  const roh = wahl.length >= 3 ? WUENSCHE.GEWICHTE_DREI : wahl.length === 2 ? WUENSCHE.GEWICHTE_ZWEI : [1];
  return wahl.map((w, i) => ({ ...w, anteil: Math.max(0.01, Math.round(summe * roh[i]! * 1000) / 1000) }));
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
      return `Wer die Summe zahlt, darf ${ihn} holen.`;
    case "titel":
      return "Das bestimmt die Tabelle, nicht dein Angebot.";
  }
}

/** Warum er das will, in einem Satz (Er-Form, der Aufrufer passt das Fürwort an). */
export function wunschGrund(w: Pick<Wunsch, "key">, p: { alter: number | null; traits: readonly string[] }): string {
  const t = new Set(p.traits.map(norm));
  const alt = p.alter != null && p.alter >= 30;
  const jung = p.alter != null && p.alter <= 23;
  switch (w.key) {
    case "lang":
      return alt ? "In seinem Alter will er Sicherheit." : "Er will wissen, wo er in ein paar Jahren steht.";
    case "kurz":
      return jung ? "Er ist jung und will bald neu verhandeln." : "Er will sich nicht lange festlegen.";
    case "geld_vorne":
      return t.has("mercenary") || t.has("egomaniac") ? "Er will sein Geld sehen, und zwar jetzt." : alt ? "Wer weiß, wie lange er noch spielt." : "Er hat lieber früh etwas in der Hand.";
    case "gleich":
      return "Er mag klare Verhältnisse.";
    case "rolle":
      return jung ? "Er will spielen, um zu wachsen." : "Er will zeigen, dass er mehr kann.";
    case "praemie":
      return "Er will für jeden Einsatz etwas haben.";
    case "ausstieg":
      return "Er will sich eine Tür offen halten.";
    case "titel":
      return "Er will gewinnen.";
  }
}

export type WunschRechnung = { bleibe: number; wuensche: number; faktor: number };

/**
 * WAS AUF DIE HEUTIGE FORDERUNG KOMMT. Nie teurer als heute: `bleibe` ist mindestens `bleibeHeute` (was heute schon in der Forderung
 * steckt), und von den Wünschen zählt nur, was über die schon eingerechneten Abschläge (`schonDrin`, Faktor <= 1) hinausgeht.
 */
export function wunschRechnung(e: { bleibe: number; bleibeHeute: number; erfuellt: readonly Wunsch[]; schonDrin: number; star: boolean }): WunschRechnung {
  const deckel = e.star ? WUENSCHE.DECKEL_STAR : WUENSCHE.DECKEL;
  const bleibe = Math.max(e.bleibeHeute, Math.min(deckel, Math.max(0, e.bleibe)));
  const roh = e.erfuellt.reduce((s, w) => s + w.anteil, 0);
  const darueber = 1 - (1 - roh) / Math.min(1, Math.max(0.5, e.schonDrin));
  const platz = 1 - (1 - deckel) / (1 - Math.min(bleibe, deckel));
  const wuensche = Math.max(0, Math.min(darueber, platz));
  return { bleibe, wuensche, faktor: (1 - bleibe) * (1 - wuensche) };
}

/**
 * DIE UNTERGRENZE (Koordinator, 29.12.): so weit herunter dürfen Bleibewille und Wünsche seine Forderung höchstens drücken.
 * `ohneAlles` = was er ohne jeden Nachlass verlangt, `gehalt` = was er heute verdient.
 */
export function wunschUntergrenze(e: { ohneAlles: number; gehalt: number; laesstNach: boolean }): number {
  const boden = WUENSCHE.UNTERGRENZE_GEHALT * Math.max(0, e.gehalt);
  if (boden <= 0) return 0;
  if (e.ohneAlles < boden) return e.ohneAlles * (1 - WUENSCHE.NACHLASS_WENN_SCHON_NIEDRIG);
  return e.laesstNach ? 0 : boden;
}
