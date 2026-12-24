/**
 * SCOUT-NOTE 1+ BIS 6 IM SCOUT-PLAN (Chris, 22.12.: „fehlt hier nicht noch die Scout Note von 1+ bis 6? wo aber natürlich auch preis leistung
 * etc berücksichtigt werden?“). Stärke und Potenzial, Preis-Leistung (Gehalt und Marktwert), Bedarf und Fit im Team, Alter.
 *
 * NEBEL: gerechnet wird nur aus dem, was die Seite ohnehin zeigt (die Mitten der Spannen, der Fit, der eigene Kader), plus dem persönlichen
 * Irrtum des Scouts (`scout-irrtum.ts`). Der Scout gibt genau EINE Note (Chris, 22.12.), nie einen Bereich, und darf damit danebenliegen.
 * Die Notenstufen sind dieselben wie im Scout-Urteil (`scoreToScoutGrade`). Rein: kein Spielstand, keine Suche.
 */
import type { StufenFarbe } from "@/lib/foundation/stufen-farbe";
import { scoutSicherheit } from "@/lib/scouting/scout-irrtum";
import { scoreToScoutGrade } from "@/lib/scouting/scout-verdict-service";

type Von = { von: number; bis: number };

export type ScoutNoteFeld = { staerke: readonly number[]; potenzial: readonly number[]; gehalt: readonly number[]; marktwert: readonly number[] };

export type ScoutNoteEingabe = {
  wissen: number;
  alter: number | null;
  staerke: Von | null;
  potenzial: Von | null;
  gehalt: Von;
  marktwert: Von;
  disziplinen: Readonly<Record<string, Von>>;
  fit: number | null;
  soeldner: boolean;
  /** Klasse, die die Team-Philosophie bevorzugt. */
  bevorzugt: boolean;
  /** Rasse, die das Team meidet. */
  gemieden: boolean;
  /** Mitte der besten Disziplin-Spanne. */
  beste?: number | null;
  /** Persönlicher Irrtum des Scouts in Notenpunkten (`scoutIrrtum`). */
  irrtum?: number;
};

export type ScoutNoteRahmen = {
  /** Aufsteigend sortiert, aus dem ersten Eindruck aller fremden Spieler. */
  feld: ScoutNoteFeld;
  /** Je Disziplin der Wert des vierten eigenen Spielers; leer, solange der Kader kleiner ist. */
  eigene: Readonly<Record<string, number>>;
  gehaltDeckel: number;
  /** Ab diesem Wert in der besten Disziplin gilt jemand als Spezialist. */
  spezialist: number;
};

export type ScoutUrteilTon = "gut" | "talent" | "neutral" | "warn" | "nein";

export type ScoutNote = {
  /** Genau eine Note, „1+“ bis „6“. */
  text: string;
  /** Ganze Note (für die Farbe). */
  stufe: number;
  /** 0 bis 100 hinter der gezeigten Note, zum Sortieren. */
  punkte: number;
  /** Wie sicher sich der Scout ist. */
  sicher: string;
  /** Günstig oder teuer für die Leistung: färbt das Gehalt, aus derselben Rechnung wie „hebt“/„drückt“. */
  preis: { farbe: StufenFarbe; text: string };
  hebt: string[];
  drueckt: string[];
  /** Die Rolle („Stammspieler“, „Talent“ …) samt Grund; aus derselben Rechnung wie die Note. */
  wort: string;
  ton: ScoutUrteilTon;
  satz: string;
};

const klemme = (x: number) => Math.min(1, Math.max(0, x));

/** Anteil der Spieler im Feld, die darunter liegen. */
function rangIm(sortiert: readonly number[], x: number): number {
  let unten = 0;
  let oben = sortiert.length;
  while (unten < oben) {
    const m = (unten + oben) >> 1;
    if (sortiert[m]! < x) unten = m + 1;
    else oben = m;
  }
  return sortiert.length ? unten / sortiert.length : 0.5;
}

const mitteVon = (v: Von) => (v.von + v.bis) / 2;

function teile(r: ScoutNoteRahmen, s: ScoutNoteEingabe) {
  const staerke = s.staerke ? rangIm(r.feld.staerke, mitteVon(s.staerke)) : 0.5;
  const decke = s.potenzial ? rangIm(r.feld.potenzial, mitteVon(s.potenzial)) : staerke;
  const jugend = s.alter == null ? 0 : klemme((29 - s.alter) / 6);
  const zukunft = staerke + jugend * (decke - staerke);
  const preisRang = (rangIm(r.feld.gehalt, mitteVon(s.gehalt)) + rangIm(r.feld.marktwert, mitteVon(s.marktwert))) / 2;
  // Teuer kostet auch dann, wenn die Leistung dazu passt: ein Star frisst das Budget für andere Plätze.
  const preis = klemme(0.5 + (staerke - preisRang) - Math.max(0, preisRang - 0.5));
  const vergleich = Object.entries(s.disziplinen).filter(([id]) => r.eigene[id] != null);
  const besser = vergleich.filter(([id, v]) => mitteVon(v) > r.eigene[id]!).length;
  const bedarf = vergleich.length ? klemme((besser / vergleich.length) * 2) : null;
  const kabine = klemme(0.5 + (s.fit ?? 0) / 24);
  const team = klemme((bedarf == null ? kabine : (kabine + bedarf) / 2) + (s.bevorzugt ? 0.2 : 0));
  return { staerke, decke, jugend, zukunft, preis, preisRang, besser, bedarf, team };
}

export function scoutNotePunkte(r: ScoutNoteRahmen, s: ScoutNoteEingabe): number {
  const t = teile(r, s);
  let roh = 0.35 * t.staerke + 0.15 * t.zukunft + 0.3 * t.preis + 0.2 * t.team;
  if (s.alter != null && s.alter >= 32) roh -= Math.min(0.15, (s.alter - 31) * 0.02);
  // Gestreckt, damit die Noten streuen: ein guter, aber teurer Star ist keine 1. Darauf der Irrtum des Scouts.
  let punkte = Math.min(100, Math.max(0, 50 + (roh - 0.5) * 160 + (s.irrtum ?? 0)));
  // Zu teuer ist höchstens eine 4, eine gemiedene Rasse höchstens eine 5; daran ändert kein Irrtum etwas.
  if ((s.gehalt.von + s.gehalt.bis) / 2 > r.gehaltDeckel + 1) punkte = Math.min(punkte, 30);
  if (!s.soeldner && s.gemieden) punkte = Math.min(punkte, 16);
  return Math.round(punkte * 10) / 10;
}

/** `null`, solange der Scout zu wenig gesehen hat (dieselbe Grenze wie „Zu wenig gesehen“). */
export function scoutNote(r: ScoutNoteRahmen, s: ScoutNoteEingabe): ScoutNote | null {
  if (s.wissen < 20) return null;
  const punkte = scoutNotePunkte(r, s);
  const { label: text, whole: farbe } = scoreToScoutGrade(punkte);

  const t = teile(r, s);
  const zuTeuer = (s.gehalt.von + s.gehalt.bis) / 2 > r.gehaltDeckel + 1;
  // Die Reihenfolge zählt: das Erste steht im Satz neben dem Wort.
  const hebt: string[] = [];
  const drueckt: string[] = [];
  if (zuTeuer) drueckt.push("für uns zu teuer");
  if (!s.soeldner && s.gemieden) drueckt.push("von einer Rasse, die wir meiden");
  const preis = preisUrteil(t, zuTeuer);
  if (preis.farbe === "blau" || preis.farbe === "gruen") hebt.push(preis.text);
  if (t.staerke >= 0.85) hebt.push("sehr stark");
  else if (t.staerke <= 0.35) drueckt.push("schwach im Vergleich");
  if (!zuTeuer && (preis.farbe === "orange" || preis.farbe === "rot")) drueckt.push(preis.text);
  if (t.jugend > 0.5 && t.decke >= 0.75) hebt.push("mit viel Zukunft");
  if (s.alter != null && s.alter >= 32) drueckt.push(`schon ${s.alter} Jahre alt`);
  if (t.bedarf != null && t.bedarf >= 0.5) hebt.push(`Verstärkung in ${t.besser} Disziplinen`);
  else if (t.bedarf != null && t.bedarf <= 0.15) drueckt.push("für uns kaum eine Verstärkung");
  if ((s.fit ?? 0) >= 6) hebt.push("gut für die Kabine");
  else if ((s.fit ?? 0) <= -6) drueckt.push("schlecht für die Kabine");
  if (s.bevorzugt) hebt.push("unsere Art von Spieler");

  // WORT UND NOTE AUS EINER RECHNUNG (Koordinator, 22.12.): das Wort nennt die Rolle, der Satz den Grund, die Farbe folgt der Note.
  const talent = s.alter != null && s.alter <= 23 && t.decke - t.staerke >= 0.12;
  const wort = talent ? "Talent" : t.staerke >= 0.85 ? "Stammspieler" : s.beste != null && s.beste >= r.spezialist ? "Spezialist" : t.staerke < 0.35 ? "Kaderfüller" : "Ergänzung";
  const ton: ScoutUrteilTon = farbe >= 5 ? "nein" : farbe === 4 ? "warn" : farbe === 3 ? "neutral" : talent ? "talent" : "gut";
  const grund = [hebt.slice(0, 2).join(" und "), drueckt[0]].filter(Boolean).join(", aber ") || "solide, nichts sticht heraus";
  const satz = `${grund.charAt(0).toUpperCase()}${grund.slice(1)}.`;
  return { text, stufe: farbe, punkte, sicher: scoutSicherheit(s.wissen), preis, hebt, drueckt, wort, ton, satz };
}

const NOTEN_FARBE: readonly StufenFarbe[] = ["blau", "gruen", "gelb", "orange", "rot", "rot"];

/**
 * DIE eine Farbzuordnung der Scout-Note (Chris, 24.12.): Heat-Skala Blau > Grün > Gelb > Orange > Rot, Farben `--stufe-*`.
 * Note 1 blau, 2 grün, 3 gelb, 4 orange, 5 und 6 rot; `null` ohne Note.
 */
export function scoutNoteFarbe(stufe: number | null | undefined): StufenFarbe | null {
  return stufe == null ? null : (NOTEN_FARBE[stufe - 1] ?? null);
}

/** Preis-Urteil aus denselben Schwellen wie der Satz daneben, damit Farbe und Text sich nie widersprechen. */
function preisUrteil(t: { preis: number; preisRang: number; staerke: number }, zuTeuer: boolean): ScoutNote["preis"] {
  if (zuTeuer) return { farbe: "rot", text: "für uns zu teuer" };
  if (t.preis >= 0.8) return { farbe: "blau", text: "sehr günstig für die Leistung" };
  if (t.preis >= 0.65) return { farbe: "gruen", text: "günstig für die Leistung" };
  if (t.preis > 0.4) return { farbe: "gelb", text: "Preis passt zur Leistung" };
  // „teuer für die Leistung“ nur, wenn der Preis über der Leistung liegt; ein Star, der hält, was er kostet, ist bloß „teuer“.
  return t.preisRang - t.staerke >= 0.1 ? { farbe: "rot", text: "teuer für die Leistung" } : { farbe: "orange", text: "teuer" };
}

/** Fit auf derselben Skala; die 6 ist dieselbe Grenze wie „gut/schlecht für die Kabine“. */
export function scoutFitFarbe(fit: number): StufenFarbe {
  const f = Math.round(fit);
  return f >= 12 ? "blau" : f >= 6 ? "gruen" : f > -6 ? "gelb" : f > -12 ? "orange" : "rot";
}

/** Der Hinweis beim Überfahren. */
export function scoutNoteHinweis(n: ScoutNote): string {
  return [n.hebt.length ? `▲ ${n.hebt.join(", ")}` : "", n.drueckt.length ? `▼ ${n.drueckt.join(", ")}` : ""].filter(Boolean).join("\n") || "Guter Durchschnitt, nichts sticht heraus.";
}
