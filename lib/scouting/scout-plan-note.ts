/**
 * SCOUT-NOTE 1+ BIS 6 IM SCOUT-PLAN (Chris, 22.12. und 02.01.: „es gibt natürlich nur wenig Spieler, die wirklich mal eine 1 haben … muss
 * ja dann auch begründet sein“). Sie sagt, was der Spieler DIESEM Klub sportlich bringt: Stärke in der Welt, Nutzen im eigenen Kader, Zukunft,
 * Kabine, Alter. FESTER MASSSTAB: Punkte 0 bis 100 und feste Schwellen, nie ein Rang innerhalb der Mappe. Das Geld drückt die Note nicht, es
 * steht daneben (`preis`, `scoutBezahlbar`).
 *
 * NEBEL: gerechnet wird nur aus dem, was die Seite ohnehin zeigt (die Mitten der Spannen, der Fit, der eigene Kader), plus dem persönlichen
 * Irrtum des Scouts (`scout-irrtum.ts`). Der Scout gibt genau EINE Note, nie einen Bereich. Rein: kein Spielstand, keine Suche.
 */
import type { StufenFarbe } from "@/lib/foundation/stufen-farbe";
import { scoutSicherheit } from "@/lib/scouting/scout-irrtum";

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
  /** Je Disziplin der Wert des letzten eigenen Startplatzes: wer darüber liegt, spielt bei uns. Fehlt, solange wir die Plätze nicht füllen. */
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
  /** Warum es diese Note ist, in einem Satz. */
  grund: string;
  /** Dieselbe Rechnung in Punkten je Teil; die Teile zusammen ergeben die Note. */
  zerlegung: ScoutNoteZerlegung;
};

export type ScoutNoteTeilId = "staerke" | "team" | "zukunft" | "kabine" | "alter";

export type ScoutNoteZerlegung = {
  /** Ganze Punkte je Teil; `alter` nur ab 32 (Abzug). Die Summe der Teile ist `summe`. */
  teile: Array<{ id: ScoutNoteTeilId; punkte: number }>;
  summe: number;
  /** Nur, wenn die Summe nicht die Note ist: 1+ ohne Nachweis, gemiedene Rasse oder die Grenzen 0 und 100. */
  kappung: { auf: number; grund: string } | null;
  /** Womit die Teile belegt werden (aus denselben Mitten der Spannen wie die Note). */
  belege: { staerkeRang: number; gehaltRang: number; preisRang: number; verstaerkt: number; klar: number; verglichen: number };
};

/** Höchstpunkte je Teil, zusammen 100. Note und Zerlegung lesen dieselben. */
export const SCOUT_NOTE_MAX = { staerke: 45, team: 30, zukunft: 15, kabine: 10 } as const;

/**
 * Feste Schwellen (02.01.), einmal so gelegt, dass unter allen Spielern der Welt aus Sicht eines mittleren Klubs rund 3 % im Einser-Bereich
 * liegen, unter 1 % eine 1+ bekommen und gut jeder Zehnte eine 2. Danach fest: sie hängen weder an der Mappe noch an der Welt von heute.
 */
export const SCOUT_NOTE_SCHWELLEN: ReadonlyArray<readonly [number, string]> = [
  [96, "1+"], [93, "1"], [91, "1−"], [86, "2+"], [78, "2"], [69, "2−"], [59, "3+"], [49, "3"], [40, "3−"], [31, "4+"], [24, "4"], [18, "4−"], [13, "5+"], [9, "5"], [6, "5−"], [0, "6"],
];
export const scoutNoteAusPunkten = (punkte: number) => {
  const text = SCOUT_NOTE_SCHWELLEN.find(([ab]) => punkte >= ab)?.[1] ?? "6";
  return { text, stufe: Number.parseInt(text, 10) };
};
/** Wert in der besten Disziplin-Spanne über unserem letzten Startplatz, ab dem „klar besser“ gilt. */
const KLAR_BESSER = 8;
/** So viele Disziplinen muss ein Spieler für eine 1+ klar verbessern. */
const EINS_PLUS_KLAR = 3;
const STAERKE_KURVE = 1.6;
const altersAbzug = (alter: number | null) => (alter != null && alter >= 32 ? Math.min(15, (alter - 31) * 2) : 0);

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
  const preis = klemme(0.5 + (staerke - preisRang) - 0.5 * Math.max(0, preisRang - 0.5));
  const vorsprung = Object.entries(s.disziplinen).flatMap(([id, v]) => (r.eigene[id] == null ? [] : [mitteVon(v) - r.eigene[id]!]));
  const besser = vorsprung.filter((x) => x > 0).length;
  const klar = vorsprung.filter((x) => x >= KLAR_BESSER).length;
  // Nutzen: je Disziplin bis 1 für 15 Punkte Vorsprung, voll ab 14 solchen Disziplinen. Ohne Vergleich (leerer Kader) zählt die Stärke.
  const nutzen = vorsprung.length ? klemme(vorsprung.reduce((a, x) => a + klemme(x / 15), 0) / 14) : staerke ** STAERKE_KURVE;
  const kabine = klemme(0.5 + (s.fit ?? 0) / 24 + (s.bevorzugt ? 0.2 : 0));
  return { staerke, decke, jugend, zukunft, preis, preisRang, besser, klar, verglichen: vorsprung.length, nutzen, kabine };
}

/** Die Teile in Punkten, der Irrtum des Scouts nach Gewicht darauf verteilt; jedes Teil bleibt zwischen 0 und seinem Höchstwert. */
function punkteTeile(r: ScoutNoteRahmen, s: ScoutNoteEingabe, t = teile(r, s)): Array<{ id: ScoutNoteTeilId; p: number }> {
  // `scoutIrrtum` ist für eine Skala gebaut, die um 1,6 gestreckt war.
  const irrtum = (s.irrtum ?? 0) / 1.6;
  const anteil = { staerke: t.staerke ** STAERKE_KURVE, team: t.nutzen, zukunft: t.zukunft ** STAERKE_KURVE, kabine: t.kabine };
  const liste: Array<{ id: ScoutNoteTeilId; p: number }> = (["staerke", "team", "zukunft", "kabine"] as const).map((id) => ({
    id,
    p: Math.min(SCOUT_NOTE_MAX[id], Math.max(0, SCOUT_NOTE_MAX[id] * anteil[id] + (irrtum * SCOUT_NOTE_MAX[id]) / 100)),
  }));
  const abzug = altersAbzug(s.alter);
  if (abzug > 0) liste.push({ id: "alter", p: -abzug });
  return liste;
}

/** Was die Note unter ihre Punkte drückt; `null`: nichts. */
function grenze(s: ScoutNoteEingabe, t: ReturnType<typeof teile>, summe: number): { auf: number; grund: string } | null {
  // Eine gemiedene Rasse ist höchstens eine 5; daran ändert kein Irrtum etwas.
  if (!s.soeldner && s.gemieden && summe > 10) return { auf: 10, grund: "von einer Rasse, die wir meiden" };
  // 1+ nur mit Nachweis: halb bekannt, in mehreren Disziplinen klar besser als unsere Leute, passt in die Kabine.
  const einsPlus = SCOUT_NOTE_SCHWELLEN[0]![0];
  if (summe >= einsPlus) {
    const fehlt =
      s.wissen < 50 ? "für eine 1+ müssen wir ihn mindestens halb kennen"
      : (s.fit ?? 0) < 0 ? "für eine 1+ passt er nicht gut genug zu uns"
      : (t.verglichen ? t.klar < EINS_PLUS_KLAR : t.staerke < 0.99) ? `für eine 1+ müsste er uns in ${EINS_PLUS_KLAR} Disziplinen klar verbessern`
      : null;
    if (fehlt) return { auf: einsPlus - 1, grund: fehlt };
  }
  if (summe > 100) return { auf: 100, grund: "mehr als 100 gibt es nicht" };
  if (summe < 0) return { auf: 0, grund: "weniger als 0 gibt es nicht" };
  return null;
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
  const summe = punkteTeile(r, s, t).reduce((a, x) => a + x.p, 0);
  return Math.round((grenze(s, t, summe)?.auf ?? summe) * 10) / 10;
}

/** DIE NOTE ALS PUNKTE JE TEIL, gerundet so, dass die gezeigten Teile genau die gezeigte Summe ergeben (größter Rest zuerst). */
export function scoutNoteZerlegung(r: ScoutNoteRahmen, s: ScoutNoteEingabe): ScoutNoteZerlegung {
  const t = teile(r, s);
  const genau = punkteTeile(r, s, t);
  const summe = Math.floor(Math.round(genau.reduce((a, x) => a + x.p, 0) * 10) / 10);
  const punkte = genau.map((x) => Math.floor(x.p));
  let fehlt = summe - punkte.reduce((a, x) => a + x, 0);
  for (const i of genau.map((_, i) => i).sort((a, b) => genau[b]!.p - punkte[b]! - (genau[a]!.p - punkte[a]!))) {
    if (fehlt-- <= 0) break;
    punkte[i]!++;
  }
  return {
    teile: genau.map((x, i) => ({ id: x.id, punkte: punkte[i]! })),
    summe,
    kappung: grenze(s, t, summe),
    belege: {
      staerkeRang: Math.round(t.staerke * 100),
      gehaltRang: Math.round(rangIm(r.feld.gehalt, mitteVon(s.gehalt)) * 100),
      preisRang: Math.round(t.preisRang * 100),
      verstaerkt: t.besser,
      klar: t.klar,
      verglichen: t.verglichen,
    },
  };
}

/** Der Satz zur Note: was er auf dem Platz bei uns ändert. */
function grundSatz(s: ScoutNoteEingabe, t: ReturnType<typeof teile>): string {
  const alt = s.alter != null && s.alter >= 32 ? `, aber schon ${s.alter}` : "";
  if (!t.verglichen) return `Stärker als ${Math.min(99, Math.floor(t.staerke * 100))} % aller Spieler${alt}.`;
  if (!t.besser) return `Bringt uns auf dem Platz nichts Neues${alt}.`;
  const wo = t.besser === 1 ? "1 Disziplin" : `${t.besser} Disziplinen`;
  return `Verstärkt uns in ${wo}${t.klar ? `, in ${t.klar} davon klar` : ", aber nur knapp"}${alt}.`;
}

/** `null`, solange der Scout zu wenig gesehen hat (dieselbe Grenze wie „Zu wenig gesehen“). */
export function scoutNote(r: ScoutNoteRahmen, s: ScoutNoteEingabe): ScoutNote | null {
  if (s.wissen < 20) return null;
  const punkte = scoutNotePunkte(r, s);
  const { text, stufe: farbe } = scoutNoteAusPunkten(punkte);

  const t = teile(r, s);
  // Die Reihenfolge zählt: das Erste steht im Satz neben dem Wort.
  const hebt: string[] = [];
  const drueckt: string[] = [];
  if (!s.soeldner && s.gemieden) drueckt.push("von einer Rasse, die wir meiden");
  const preis = preisUrteil(t);
  if (t.staerke >= 0.85) hebt.push("sehr stark");
  else if (t.staerke <= 0.35) drueckt.push("schwach im Vergleich");
  if (t.jugend > 0.5 && t.decke >= 0.75) hebt.push("mit viel Zukunft");
  if (s.alter != null && s.alter >= 32) drueckt.push(`schon ${s.alter} Jahre alt`);
  if (t.besser >= 4) hebt.push(`Verstärkung in ${t.besser} Disziplinen`);
  else if (t.verglichen && t.besser <= 1) drueckt.push("für uns kaum eine Verstärkung");
  if ((s.fit ?? 0) >= 6) hebt.push("gut für die Kabine");
  else if ((s.fit ?? 0) <= -6) drueckt.push("schlecht für die Kabine");
  if (s.bevorzugt) hebt.push("unsere Art von Spieler");

  // WORT UND NOTE AUS EINER RECHNUNG (Koordinator, 22.12.): das Wort nennt die Rolle, der Satz den Grund, die Farbe folgt der Note.
  const talent = s.alter != null && s.alter <= 23 && t.decke - t.staerke >= 0.12;
  const wort = talent ? "Talent" : t.staerke >= 0.85 ? "Stammspieler" : s.beste != null && s.beste >= r.spezialist ? "Spezialist" : t.staerke < 0.35 ? "Kaderfüller" : "Ergänzung";
  const ton: ScoutUrteilTon = farbe >= 5 ? "nein" : farbe === 4 ? "warn" : farbe === 3 ? "neutral" : talent ? "talent" : "gut";
  const stichworte = [hebt.slice(0, 2).join(" und "), drueckt[0]].filter(Boolean).join(", aber ") || "solide, nichts sticht heraus";
  const satz = `${stichworte.charAt(0).toUpperCase()}${stichworte.slice(1)}.`;
  return { text, stufe: farbe, punkte, sicher: scoutSicherheit(s.wissen), preis, hebt, drueckt, wort, ton, satz, grund: grundSatz(s, t), zerlegung: scoutNoteZerlegung(r, s) };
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
