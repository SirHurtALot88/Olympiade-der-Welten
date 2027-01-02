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
  /** Spieler im eigenen Kader: schon bezahlt, „passt nicht“ gibt es für ihn nicht. */
  eigener?: boolean;
};

export type ScoutNoteRahmen = {
  /** Aufsteigend sortiert, aus dem ersten Eindruck aller fremden Spieler. */
  feld: ScoutNoteFeld;
  /** Je Disziplin der Wert des vierten eigenen Spielers; leer, solange der Kader kleiner ist. */
  eigene: Readonly<Record<string, number>>;
  gehaltDeckel: number;
  /** Was vom Kadergehalt noch frei ist (dieselbe Zahl wie beim Satz „zu teuer für uns“, `scout-bericht-budget.ts`); `null`/ohne: kein Rahmen. */
  restGehalt?: number | null;
  /** Höchste Ablöse, die die Kasse heute hergibt (`scout-kauf-grenze.ts`). */
  kasseFrei?: number;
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
  /** Dieselbe Rechnung in Punkten je Teil (24.12.): 50 zum Start, die Teile dazu, die Summe ergibt die Note. */
  zerlegung: ScoutNoteZerlegung;
};

export type ScoutNoteTeilId = "staerke" | "preis" | "team" | "zukunft" | "alter";

export type ScoutNoteZerlegung = {
  /** Ganze Punkte je Teil; `alter` nur ab 32. `50 + Summe` ergibt `summe`. */
  teile: Array<{ id: ScoutNoteTeilId; punkte: number }>;
  summe: number;
  /** Nur, wenn die Summe nicht die Note ist: zu teuer, gemiedene Rasse oder die Grenzen 0 und 100. */
  kappung: { auf: number; grund: string } | null;
  /** Womit die Teile belegt werden (aus denselben Mitten der Spannen wie die Note). */
  belege: { staerkeRang: number; gehaltRang: number; preisRang: number; verstaerkt: number; verglichen: number };
};

/** Gewichte der vier Teile; Summe 1. Note und Zerlegung lesen dieselben. */
export const SCOUT_NOTE_GEWICHT = { staerke: 0.35, preis: 0.3, team: 0.2, zukunft: 0.15 } as const;
const SCOUT_NOTE_STAERKE_KURVE = 1.6;
/** Anteil, mit dem ein überdurchschnittlicher Preisrang zusätzlich den Teil „Preis“ drückt. */
const SCOUT_NOTE_STAR_ABZUG = 0.5;
const altersAbzug = (alter: number | null) => (alter != null && alter >= 32 ? Math.min(0.15, (alter - 31) * 0.02) : 0);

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
  // Teuer kostet auch dann, wenn die Leistung dazu passt: ein Star frisst das Budget für andere Plätze. Nur halb (24.12.),
  // sonst kommen starke, fair bezahlte Spieler zu schlecht weg.
  const preis = klemme(0.5 + (staerke - preisRang) - SCOUT_NOTE_STAR_ABZUG * Math.max(0, preisRang - 0.5));
  const vergleich = Object.entries(s.disziplinen).filter(([id]) => r.eigene[id] != null);
  const besser = vergleich.filter(([id, v]) => mitteVon(v) > r.eigene[id]!).length;
  const bedarf = vergleich.length ? klemme((besser / vergleich.length) * 2) : null;
  const kabine = klemme(0.5 + (s.fit ?? 0) / 24);
  const team = klemme((bedarf == null ? kabine : (kabine + bedarf) / 2) + (s.bevorzugt ? 0.2 : 0));
  // In die Punkte geht die Stärke gebogen ein (02.01.): seit das Geld die Note nicht mehr deckelt, hatte gut ein Drittel der gescouteten
  // Spieler eine 1. Gebogen zählt Spitze fast voll (0,96 → 0,94), gutes Mittelfeld weniger (0,75 → 0,63), und ein starker, fair
  // bezahlter Spieler behält seine 1 (Chris, 24.12.).
  const kurve = (x: number) => x ** SCOUT_NOTE_STAERKE_KURVE;
  return { staerke, decke, jugend, zukunft, preis, preisRang, besser, bedarf, team, punkteStaerke: kurve(staerke), punkteZukunft: kurve(zukunft) };
}

/** Gehalt über dem Restgehalt oder Preis über der Kasse (Mitten der gezeigten Spannen): dann ist er keine Empfehlung zum Holen. */
/**
 * BEZAHLBAR, getrennt von der Note: passt das Gehalt (Mitte der gezeigten Spanne) ins freie Restgehalt und ins Budget je Kauf, und die
 * Ablöse in die Kasse? Nur aus dem, was die Seite zeigt. Eigene Spieler sind schon bezahlt.
 */
export function scoutBezahlbar(r: ScoutNoteRahmen, s: Pick<ScoutNoteEingabe, "gehalt" | "marktwert" | "eigener">): boolean {
  if (s.eigener) return true;
  const gehalt = mitteVon(s.gehalt);
  if (gehalt > r.gehaltDeckel + 1) return false;
  if (r.restGehalt != null && gehalt > Math.max(0, r.restGehalt)) return false;
  return r.kasseFrei == null || mitteVon(s.marktwert) <= r.kasseFrei;
}

export function scoutNotePunkte(r: ScoutNoteRahmen, s: ScoutNoteEingabe): number {
  const t = teile(r, s);
  const g = SCOUT_NOTE_GEWICHT;
  const roh = g.staerke * t.punkteStaerke + g.zukunft * t.punkteZukunft + g.preis * t.preis + g.team * t.team - altersAbzug(s.alter);
  // Gestreckt, damit die Noten streuen: ein guter, aber teurer Star ist keine 1. Darauf der Irrtum des Scouts.
  let punkte = Math.min(100, Math.max(0, 50 + (roh - 0.5) * 160 + (s.irrtum ?? 0)));
  // Eine gemiedene Rasse ist höchstens eine 5; daran ändert kein Irrtum etwas. Ob das Geld reicht, sagt die Note nicht (02.01.):
  // sie bewertet nur, wie er sportlich passt, „bezahlbar“ steht daneben (`scoutBezahlbar`).
  if (!s.soeldner && s.gemieden) punkte = Math.min(punkte, 16);
  return Math.round(punkte * 10) / 10;
}

/**
 * DIE NOTE ALS PUNKTE JE TEIL: `50 + Gewicht · (Teil − 0,5) · 160`, der Irrtum des Scouts nach Gewicht auf die vier Teile verteilt, das Alter
 * ab 32 als eigener Abzug. Gerundet so, dass 50 plus die gezeigten Teile genau die gezeigte Summe ergibt (größter Rest zuerst).
 */
export function scoutNoteZerlegung(r: ScoutNoteRahmen, s: ScoutNoteEingabe): ScoutNoteZerlegung {
  const t = teile(r, s);
  const irrtum = s.irrtum ?? 0;
  const genau: Array<{ id: ScoutNoteTeilId; p: number }> = (["staerke", "preis", "team", "zukunft"] as const).map((id) => ({
    id,
    p: SCOUT_NOTE_GEWICHT[id] * (((id === "staerke" ? t.punkteStaerke : id === "zukunft" ? t.punkteZukunft : t[id]) - 0.5) * 160 + irrtum),
  }));
  const abzug = altersAbzug(s.alter);
  if (abzug > 0) genau.push({ id: "alter", p: -abzug * 160 });
  const summe = Math.floor(Math.round((50 + genau.reduce((a, x) => a + x.p, 0)) * 10) / 10);
  const punkte = genau.map((x) => Math.floor(x.p));
  let fehlt = summe - 50 - punkte.reduce((a, x) => a + x, 0);
  for (const i of genau.map((_, i) => i).sort((a, b) => genau[b]!.p - punkte[b]! - (genau[a]!.p - punkte[a]!))) {
    if (fehlt-- <= 0) break;
    punkte[i]!++;
  }
  const gezeigt = Math.floor(scoutNotePunkte(r, s));
  const gemieden = !s.soeldner && s.gemieden;
  const grund = gemieden && gezeigt === 16 ? "von einer Rasse, die wir meiden" : summe > 100 ? "mehr als 100 gibt es nicht" : "weniger als 0 gibt es nicht";
  return {
    teile: genau.map((x, i) => ({ id: x.id, punkte: punkte[i]! })),
    summe,
    kappung: gezeigt === summe ? null : { auf: gezeigt, grund },
    belege: {
      staerkeRang: Math.round(t.staerke * 100),
      gehaltRang: Math.round(rangIm(r.feld.gehalt, mitteVon(s.gehalt)) * 100),
      preisRang: Math.round(t.preisRang * 100),
      verstaerkt: t.besser,
      verglichen: Object.keys(s.disziplinen).filter((id) => r.eigene[id] != null).length,
    },
  };
}

/** `null`, solange der Scout zu wenig gesehen hat (dieselbe Grenze wie „Zu wenig gesehen“). */
export function scoutNote(r: ScoutNoteRahmen, s: ScoutNoteEingabe): ScoutNote | null {
  if (s.wissen < 20) return null;
  const punkte = scoutNotePunkte(r, s);
  const { label: text, whole: farbe } = scoreToScoutGrade(punkte);

  const t = teile(r, s);
  // Die Reihenfolge zählt: das Erste steht im Satz neben dem Wort.
  const hebt: string[] = [];
  const drueckt: string[] = [];
  if (!s.soeldner && s.gemieden) drueckt.push("von einer Rasse, die wir meiden");
  const preis = preisUrteil(t);
  if (preis.farbe === "blau" || preis.farbe === "gruen") hebt.push(preis.text);
  if (t.staerke >= 0.85) hebt.push("sehr stark");
  else if (t.staerke <= 0.35) drueckt.push("schwach im Vergleich");
  if ((preis.farbe === "orange" || preis.farbe === "rot")) drueckt.push(preis.text);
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
  return { text, stufe: farbe, punkte, sicher: scoutSicherheit(s.wissen), preis, hebt, drueckt, wort, ton, satz, zerlegung: scoutNoteZerlegung(r, s) };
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
function preisUrteil(t: { preis: number; preisRang: number; staerke: number }): ScoutNote["preis"] {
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
