/**
 * SCOUT-NOTE 1+ BIS 6: WAS BRINGT DER SPIELER DIESEM TEAM? (Chris, 02.01.: „nicht ist der Spieler insgesamt geil, sondern wie gut passt der in
 * dein Team“.) Vier Wege führen zu einer guten Note: er schließt eine LÜCKE, ist in einzelnen Disziplinen SPITZE für uns, hilft in der BREITE
 * oder hat ZUKUNFT. Der stärkste Weg zählt fast ganz, die anderen legen etwas drauf: ein Weg allein reicht für eine 1. Dazu kommen
 * Preis-Leistung (auch: wie viel vom eigenen Gehaltsrahmen er frisst), Kabine und Alter.
 *
 * Gemessen wird gegen den EIGENEN Kader, mit festen Maßen: ein schwaches Team findet darum mehr Einser als ein starkes, ganz ohne Kontingent,
 * und nie zählt ein Rang innerhalb der Mappe. Messwerte und Wortlaut: `docs/regeln/scouting-kraft.md`.
 *
 * NEBEL: gerechnet wird nur aus dem, was die Seite ohnehin zeigt (die Mitten der Spannen, der Fit, der eigene Kader, die Kaderstärken der Liga),
 * plus dem persönlichen Irrtum des Scouts (`scout-irrtum.ts`). Der Scout gibt genau EINE Note, nie einen Bereich. Rein: kein Spielstand.
 */
import type { StufenFarbe } from "@/lib/foundation/stufen-farbe";
import { wirkungMitKandidat, type TeamVorbereitung } from "@/lib/market/transfermarkt-kaderstaerke";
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
  /** Was er an Ablöse kostet, so wie die Seite es zeigt (0 = ablösefrei); ohne: der Marktwert. */
  abloese?: Von;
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
  /**
   * Je Disziplin die Messlatte „spielt bei uns“: der letzte eigene Startplatz, mindestens aber knapp unter dem Mittel der Liga. Wer nur ein
   * Loch auf Kreisklasse-Niveau stopft, ist noch kein Gewinn.
   */
  startplatz: Readonly<Record<string, number>>;
  /** Je Disziplin die Messlatte „Spitze bei uns“: der beste eigene Wert, mindestens klar über dem Mittel der Liga. */
  spitze: Readonly<Record<string, number>>;
  /** Je Disziplin die mittlere Kaderstärke der Liga. */
  ligaMitte: Readonly<Record<string, number>>;
  /** Kaderstärken der Liga für „hebt uns von Platz 18 auf 5“; `null`, solange der eigene Kader im Aufbau ist. */
  liga: TeamVorbereitung | null;
  /** Kader im Aufbau (Draft): „unsere Nummer 1“ wäre dort jeder, die Sätze sagen dann, worin er herausragt. */
  imAufbau?: boolean;
  /** Gesamtstärke unseres drittbesten Spielers (mindestens das Mittel der Liga): daran misst sich das Potenzial. */
  leistungstraeger: number;
  /** Marktwert unseres ganzen Kaders: daran misst sich, wie groß eine Ablöse für uns ist. */
  kaderwert: number;
  /** Was wir insgesamt an Gehalt zahlen können (Gehälter plus Restgehalt). */
  gehaltRahmen: number;
  namen: Readonly<Record<string, string>>;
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
  /** Warum es diese Note ist, in ein bis zwei Sätzen: der stärkste Weg, dazu das Geld, wenn es auffällt. */
  grund: string;
  /** Derselbe Grund für die enge Spalte der Mappe: Kopf und eine Zeile, aus derselben Rechnung. */
  kurz: { kopf: string; zeile: string };
  /** Dieselbe Rechnung in Punkten je Teil; die Teile zusammen ergeben die Note. */
  zerlegung: ScoutNoteZerlegung;
};

export type ScoutNoteWeg = "luecke" | "spitze" | "breite" | "zukunft";
export type ScoutNoteTeilId = ScoutNoteWeg | "preis" | "kabine" | "alter";

export type ScoutNoteZerlegung = {
  /** Ganze Punkte je Teil; der stärkste Weg zuerst, `alter` nur ab 32 (Abzug). Die Summe der Teile ist `summe`. */
  teile: Array<{ id: ScoutNoteTeilId; punkte: number }>;
  summe: number;
  /** Nur, wenn die Summe nicht die Note ist: 1+ ohne Nachweis, gemiedene Rasse oder die Grenzen 0 und 100. */
  kappung: { auf: number; grund: string } | null;
  /** Womit die Teile belegt werden (aus denselben Mitten der Spannen wie die Note). */
  belege: { staerkeRang: number; gehaltRang: number; preisRang: number; verstaerkt: number; klar: number; verglichen: number };
};

export const SCOUT_NOTE_TEIL_NAME: Record<ScoutNoteTeilId, string> = { luecke: "Lücke", spitze: "Spitze", breite: "Breite", zukunft: "Zukunft", preis: "Preis", kabine: "Kabine", alter: "Alter" };

/** Punkte für den stärksten, zweiten, dritten und vierten Weg, wenn er sein Maß voll erreicht. */
export const SCOUT_NOTE_WEG_PUNKTE = [74, 9, 4, 2] as const;

/**
 * Was ein Weg für „voll“ verlangt (Stellschrauben, am Live-Stand vom 02.01. gelegt):
 * - luecke: Plätze, die uns der Spieler in den drei besten schwachen Disziplinen (untere Ligahälfte) zusammen hebt
 * - spitze: Punkte über unserer Nummer 1, beste Disziplin zu 60 %, zweitbeste zu 40 %
 * - breite: Punkte über unserem Startplatz, über alle Disziplinen, je Disziplin höchstens 14 (Breite, nicht Stärke)
 * - zukunft: Potenzial über unseren Leistungsträgern, voll bis 21 Jahre, ab 26 keine
 */
export const SCOUT_NOTE_MASS: Record<ScoutNoteWeg, number> = { luecke: 31, spitze: 34, breite: 200, zukunft: 22 };
const WEG_MAX = 1.06;
const BREITE_JE_DISZIPLIN = 14;
/** Preis-Leistung bis ±10; ab 10 % unseres Gehaltsrahmens oder Kaderwerts (das Teurere zählt) bis zu 30 Punkte Abzug, voll bei 50 %. */
const PREIS_MAX = 10;
const LAST_MAX = 30;
const LAST_AB = 0.1;
const LAST_VOLL = 0.5;
const KABINE_MAX = 5;

/** Feste Schwellen: sie hängen weder an der Mappe noch an der Welt von heute. */
export const SCOUT_NOTE_SCHWELLEN: ReadonlyArray<readonly [number, string]> = [
  [91, "1+"], [83, "1"], [76, "1−"], [70, "2+"], [64, "2"], [57, "2−"], [51, "3+"], [44, "3"], [37, "3−"], [31, "4+"], [25, "4"], [19, "4−"], [14, "5+"], [10, "5"], [6, "5−"], [0, "6"],
];
export const scoutNoteAusPunkten = (punkte: number) => {
  const text = SCOUT_NOTE_SCHWELLEN.find(([ab]) => punkte >= ab)?.[1] ?? "6";
  return { text, stufe: Number.parseInt(text, 10) };
};
/** Punkte über unserem Startplatz, ab denen „klar besser“ gilt. */
const KLAR_BESSER = 8;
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

type Sprung = { id: string; vorher: number; nachher: number };

function teile(r: ScoutNoteRahmen, s: ScoutNoteEingabe) {
  const staerke = s.staerke ? rangIm(r.feld.staerke, mitteVon(s.staerke)) : 0.5;
  const decke = s.potenzial ? rangIm(r.feld.potenzial, mitteVon(s.potenzial)) : staerke;
  const jugend = s.alter == null ? 0 : klemme((26 - s.alter) / 5);

  const werte = Object.entries(s.disziplinen).flatMap(([id, v]) => (r.startplatz[id] == null ? [] : [{ id, m: mitteVon(v) }]));
  const vorsprung = werte.map(({ id, m }) => m - r.startplatz[id]!);
  const ueberNummer1 = werte
    // Je weiter über dem Ligamittel, desto mehr zählt es: eine Nummer 1 auf Liga-Durchschnitt ist keine Spitze.
    .map(({ id, m }) => ({ id, plus: Math.max(0, m - r.spitze[id]!) * klemme((m - r.ligaMitte[id]!) / 35) }))
    .sort((a, b) => b.plus - a.plus);
  const teams = r.liga ? Object.keys(r.liga.staerken).length : 0;
  const spruenge: Sprung[] = r.liga
    ? werte
        .flatMap(({ id, m }) => {
          const w = wirkungMitKandidat(r.liga!, id, { von: m, mitte: m, bis: m });
          return w.vorher > teams / 2 && w.nachherBest < w.vorher ? [{ id, vorher: w.vorher, nachher: w.nachherBest }] : [];
        })
        .sort((a, b) => b.vorher - b.nachher - (a.vorher - a.nachher))
        .slice(0, 3)
    : [];
  // Ein Rohdiamant, der heute noch weit weg ist, zählt etwas weniger als einer, der schon mithält.
  const reife = s.staerke ? Math.min(1, 0.5 + (0.5 * mitteVon(s.staerke)) / Math.max(1, r.leistungstraeger)) : 1;
  const roh: Record<ScoutNoteWeg, number> = {
    luecke: spruenge.reduce((a, x) => a + x.vorher - x.nachher, 0),
    spitze: 0.6 * (ueberNummer1[0]?.plus ?? 0) + 0.4 * (ueberNummer1[1]?.plus ?? 0),
    breite: vorsprung.reduce((a, x) => a + Math.min(BREITE_JE_DISZIPLIN, Math.max(0, x)), 0),
    zukunft: s.potenzial ? (mitteVon(s.potenzial) - r.leistungstraeger) * jugend * reife : 0,
  };
  const wege = (Object.keys(roh) as ScoutNoteWeg[])
    .map((id) => ({ id, voll: Math.min(WEG_MAX, Math.max(0, roh[id] / SCOUT_NOTE_MASS[id])) }))
    .sort((a, b) => b.voll - a.voll)
    .map((w, i) => ({ ...w, punkte: w.voll * SCOUT_NOTE_WEG_PUNKTE[i]! }));

  // PREIS-LEISTUNG: die Leistung ist, was er kann oder was er uns bringt (das Höhere); ein hoher Preis zählt auch für sich etwas.
  const nutzen = klemme(wege.reduce((a, w) => a + w.punkte, 0) / 85);
  const preisRang = (rangIm(r.feld.gehalt, mitteVon(s.gehalt)) + rangIm(r.feld.marktwert, mitteVon(s.abloese ?? s.marktwert))) / 2;
  const leistung = Math.max(staerke, nutzen);
  const preis = Math.max(-1, Math.min(1, (leistung - preisRang - 0.5 * Math.max(0, preisRang - 0.5)) / 0.4));
  // Der eigene Spieler ist schon bezahlt.
  const gehaltAnteil = s.eigener ? 0 : mitteVon(s.gehalt) / Math.max(10, r.gehaltRahmen);
  const abloeseAnteil = s.eigener ? 0 : mitteVon(s.abloese ?? s.marktwert) / Math.max(40, r.kaderwert);
  const last = klemme((Math.max(gehaltAnteil, abloeseAnteil) - LAST_AB) / (LAST_VOLL - LAST_AB));
  return {
    staerke, decke, jugend, preis, preisRang, leistung, gehaltAnteil, abloeseAnteil, last, wege, spruenge, ueberNummer1,
    besser: vorsprung.filter((x) => x > 0).length,
    klar: vorsprung.filter((x) => x >= KLAR_BESSER).length,
    verglichen: vorsprung.length,
  };
}

/** Die Teile in Punkten, der stärkste Weg zuerst; der Irrtum des Scouts steckt im stärksten Weg, dort irrt er sich am ehesten. */
function punkteTeile(s: ScoutNoteEingabe, t: ReturnType<typeof teile>): Array<{ id: ScoutNoteTeilId; p: number }> {
  // `scoutIrrtum` ist für eine Skala gebaut, die um 1,6 gestreckt war.
  const irrtum = (s.irrtum ?? 0) / 1.6;
  const liste: Array<{ id: ScoutNoteTeilId; p: number }> = t.wege.map((w, i) => ({ id: w.id, p: i === 0 ? Math.max(0, w.punkte + irrtum) : w.punkte }));
  liste.push({ id: "preis", p: PREIS_MAX * t.preis - LAST_MAX * t.last });
  liste.push({ id: "kabine", p: Math.max(-KABINE_MAX, Math.min(KABINE_MAX, (s.fit ?? 0) / 3 + (s.bevorzugt ? 2 : 0))) });
  const abzug = altersAbzug(s.alter);
  if (abzug > 0) liste.push({ id: "alter", p: -abzug });
  return liste;
}

/** Was die Note unter ihre Punkte drückt; `null`: nichts. */
function grenze(s: ScoutNoteEingabe, summe: number): { auf: number; grund: string } | null {
  // Eine gemiedene Rasse ist höchstens eine 5; daran ändert kein Irrtum etwas.
  if (!s.soeldner && s.gemieden && summe > 10) return { auf: 10, grund: "von einer Rasse, die wir meiden" };
  // 1+ nur mit Nachweis: halb bekannt und keiner, der die Kabine stört.
  const einsPlus = SCOUT_NOTE_SCHWELLEN[0]![0];
  if (summe >= einsPlus) {
    const fehlt = s.wissen < 50 ? "für eine 1+ müssen wir ihn mindestens halb kennen" : (s.fit ?? 0) < 0 ? "für eine 1+ passt er nicht gut genug zu uns" : null;
    if (fehlt) return { auf: einsPlus - 1, grund: fehlt };
  }
  if (summe > 100) return { auf: 100, grund: "mehr als 100 gibt es nicht" };
  if (summe < 0) return { auf: 0, grund: "weniger als 0 gibt es nicht" };
  return null;
}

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
  const summe = punkteTeile(s, t).reduce((a, x) => a + x.p, 0);
  return Math.round((grenze(s, summe)?.auf ?? summe) * 10) / 10;
}

/** DIE NOTE ALS PUNKTE JE TEIL, gerundet so, dass die gezeigten Teile genau die gezeigte Summe ergeben (größter Rest zuerst). */
export function scoutNoteZerlegung(r: ScoutNoteRahmen, s: ScoutNoteEingabe): ScoutNoteZerlegung {
  const t = teile(r, s);
  const genau = punkteTeile(s, t);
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
    kappung: grenze(s, summe),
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

const ANTEIL_WORT: ReadonlyArray<readonly [number, string]> = [[0.45, "fast die Hälfte"], [0.3, "ein Drittel"], [0.22, "ein Viertel"], [0.17, "ein Fünftel"]];

/**
 * Worin ein Talent einmal am meisten bringt: seine Disziplinen von heute plus der Abstand von Stärke zu Potenzial, alles aus den Mitten der
 * gezeigten Spannen. `nr1`: käme über unseren Besten; sonst die Disziplin mit dem größten Vorsprung auf unseren Startplatz.
 */
function zukunftZiel(r: ScoutNoteRahmen, s: ScoutNoteEingabe): { id: string; id2: string | null; nr1: boolean } | null {
  if (!s.potenzial || !s.staerke) return null;
  const plus = Math.max(0, mitteVon(s.potenzial) - mitteVon(s.staerke));
  const ziele = (latte: Readonly<Record<string, number>>) =>
    Object.entries(s.disziplinen)
      .flatMap(([id, v]) => (latte[id] == null ? [] : [{ id, ueber: Math.min(100, mitteVon(v) + plus) - latte[id]! }]))
      .filter((x) => x.ueber > 0)
      .sort((a, b) => b.ueber - a.ueber);
  const spitze = ziele(r.spitze);
  if (spitze[0]) return { id: spitze[0].id, id2: spitze[1]?.id ?? null, nr1: true };
  const start = ziele(r.startplatz);
  return start[0] ? { id: start[0].id, id2: start[1]?.id ?? null, nr1: false } : null;
}

/** Der Satz zum stärksten Weg. */
function wegSatz(r: ScoutNoteRahmen, s: ScoutNoteEingabe, t: ReturnType<typeof teile>): string {
  const weg = t.wege[0]!;
  const name = (id: string) => r.namen[id] ?? id;
  const ca = s.wissen >= 100 ? "" : "etwa ";
  const wo = t.besser === 1 ? "1 Disziplin" : `${t.besser} Disziplinen`;
  const breit = !t.besser ? null : t.klar === t.besser ? `Verstärkt uns klar in ${wo}` : `Verstärkt uns in ${wo}${t.klar ? `, in ${t.klar} davon klar` : ", aber nur knapp"}`;
  if (!t.verglichen && weg.id !== "zukunft") return `Stärker als ${Math.min(99, Math.floor(t.staerke * 100))} % aller Spieler`;
  // Unter einem Viertel trägt kein Weg die Note: dann offen sagen, wie wenig es ist.
  if (weg.voll < 0.25) return breit ?? "Bringt uns auf dem Platz nichts Neues";
  if (weg.id === "luecke") {
    const [a, b] = t.spruenge;
    return `Schließt eine Lücke: hebt uns in ${name(a!.id)} von Platz ${a!.vorher} auf ${ca}${a!.nachher}${b ? `, in ${name(b.id)} von ${b.vorher} auf ${ca}${b.nachher}` : ""}`;
  }
  if (weg.id === "spitze") {
    const [a, b] = t.ueberNummer1;
    if (r.imAufbau) return `Ragt in ${name(a!.id)}${b && b.plus >= 5 ? ` und ${name(b.id)}` : ""} ${a!.plus >= 20 ? "weit " : ""}heraus`;
    return `Wäre sofort unsere Nummer 1 in ${name(a!.id)}${b && b.plus >= 5 ? ` und ${name(b.id)}` : ""}${a!.plus >= 20 ? ", mit großem Abstand" : ""}`;
  }
  if (weg.id === "zukunft") {
    const ziel = zukunftZiel(r, s);
    const wofuer = ziel ? `könnte ${ziel.nr1 ? "" : "uns "}in ${name(ziel.id)}${ziel.id2 ? ` und ${name(ziel.id2)}` : ""} ${ziel.nr1 ? r.imAufbau ? "richtig stark werden" : "unsere Nummer 1 werden" : "verstärken"}` : r.imAufbau ? "kann richtig stark werden" : "kann besser werden als unsere Leistungsträger";
    return `${weg.voll >= 0.7 ? "Riesiges" : "Viel"} Potenzial mit ${s.alter} Jahren: ${wofuer}`;
  }
  return breit!;
}

/** Warum diese Note: der stärkste Weg, dazu das Geld, wenn es die Note spürbar bewegt. */
function grundSatz(r: ScoutNoteRahmen, s: ScoutNoteEingabe, t: ReturnType<typeof teile>): string {
  const alt = s.alter != null && s.alter >= 32 ? `, ist aber schon ${s.alter}` : "";
  const anteil = ANTEIL_WORT.find(([ab]) => t.gehaltAnteil >= ab)?.[1];
  const geld = s.eigener ? "" : t.abloeseAnteil > t.gehaltAnteil && t.abloeseAnteil >= 0.22 ? " Aber die Ablöse ist für uns ein Brocken." : anteil ? ` Frisst ${anteil === "fast die Hälfte" && t.gehaltAnteil >= 0.55 ? "über die Hälfte" : anteil} unseres Gehalts.` : t.preis >= 0.6 ? " Und das für wenig Geld." : t.preis <= -0.6 ? " Dafür zu teuer." : "";
  return `${wegSatz(r, s, t)}${alt}.${geld}`;
}

const ANTEIL_KURZ: Record<string, string> = { "fast die Hälfte": "fast ½", "ein Drittel": "⅓", "ein Viertel": "¼", "ein Fünftel": "⅕" };

/** Der Grund in zwei kurzen Zeilen für die Mappe; der volle Satz steht im Hover und im Bericht. */
function grundKurz(r: ScoutNoteRahmen, s: ScoutNoteEingabe, t: ReturnType<typeof teile>): ScoutNote["kurz"] {
  const weg = t.wege[0]!;
  const name = (id: string) => r.namen[id] ?? id;
  const anteil = ANTEIL_WORT.find(([ab]) => t.gehaltAnteil >= ab)?.[1];
  const geld = s.eigener ? null : t.abloeseAnteil > t.gehaltAnteil && t.abloeseAnteil >= 0.22 ? "hohe Ablöse" : anteil ? (t.gehaltAnteil >= 0.55 ? "über ½ unseres Gehalts" : `${ANTEIL_KURZ[anteil] ?? anteil} unseres Gehalts`) : t.preis >= 0.6 ? "günstig" : t.preis <= -0.6 ? "zu teuer" : null;
  const alt = s.alter != null && s.alter >= 32 ? `schon ${s.alter}` : null;
  const mit = (kopf: string, ...rest: Array<string | null>) => {
    const zeile = [...rest, alt, geld].filter(Boolean).join(", ");
    return { kopf, zeile: zeile.charAt(0).toUpperCase() + zeile.slice(1) };
  };
  if (!t.verglichen && weg.id !== "zukunft") return mit(`Besser als ${Math.min(99, Math.floor(t.staerke * 100))} %`, "aller Spieler");
  if (weg.voll >= 0.25 && weg.id === "luecke") return mit(`Lücke: ${name(t.spruenge[0]!.id)}`, `Platz ${t.spruenge[0]!.vorher} auf ${s.wissen >= 100 ? "" : "etwa "}${t.spruenge[0]!.nachher}`);
  if (weg.voll >= 0.25 && weg.id === "spitze") return r.imAufbau ? mit(`Stark: ${name(t.ueberNummer1[0]!.id)}`, t.ueberNummer1[0]!.plus >= 20 ? "ragt weit heraus" : "ragt heraus") : mit(`Nr. 1: ${name(t.ueberNummer1[0]!.id)}`, t.ueberNummer1[0]!.plus >= 20 ? "großer Abstand" : null);
  if (weg.voll >= 0.25 && weg.id === "zukunft") {
    const ziel = zukunftZiel(r, s);
    return mit(`${weg.voll >= 0.7 ? "Riesiges" : "Viel"} Potenzial`, ziel ? (ziel.nr1 ? (r.imAufbau ? `kann in ${name(ziel.id)} stark werden` : `Nr. 1 in ${name(ziel.id)} möglich`) : `hilft später in ${name(ziel.id)}`) : `erst ${s.alter} Jahre`);
  }
  return t.besser ? mit(`Hilft in ${t.besser} ${t.besser === 1 ? "Disziplin" : "Disziplinen"}`, t.klar ? `${t.klar} davon klar` : "aber nur knapp") : mit("Nichts Neues für uns");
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
  const weg = (id: ScoutNoteWeg) => t.wege.find((w) => w.id === id)!.voll;
  const name = (id: string) => r.namen[id] ?? id;
  if (weg("luecke") >= 0.5) hebt.push(`schließt eine Lücke in ${name(t.spruenge[0]!.id)}`);
  if (weg("spitze") >= 0.5) hebt.push(`Spitze in ${name(t.ueberNummer1[0]!.id)}`);
  if (weg("breite") >= 0.4) hebt.push(`Verstärkung in ${t.besser} Disziplinen`);
  else if (t.verglichen && t.besser <= 1) drueckt.push("für uns kaum eine Verstärkung");
  if (weg("zukunft") >= 0.4) hebt.push("mit viel Zukunft");
  // Der stärkste Weg steht vorn.
  const rang = t.wege.map((w) => w.id);
  const wegVon = (x: string): ScoutNoteWeg => (x.startsWith("schließt") ? "luecke" : x.startsWith("Spitze") ? "spitze" : x.startsWith("Verst") ? "breite" : "zukunft");
  hebt.sort((a, b) => rang.indexOf(wegVon(a)) - rang.indexOf(wegVon(b)));
  if (!hebt.length && t.staerke >= 0.85) hebt.push("sehr stark");
  if (t.staerke <= 0.35) drueckt.push("schwach im Vergleich");
  if (t.last >= 0.15) drueckt.push(t.abloeseAnteil > t.gehaltAnteil ? "hohe Ablöse für unsere Verhältnisse" : "teuer für unseren Gehaltsrahmen");
  else if (preis.farbe === "rot") drueckt.push(preis.text);
  else if (preis.farbe === "blau") hebt.push(preis.text);
  if (s.alter != null && s.alter >= 32) drueckt.push(`schon ${s.alter} Jahre alt`);
  if ((s.fit ?? 0) >= 6) hebt.push("gut für die Kabine");
  else if ((s.fit ?? 0) <= -6) drueckt.push("schlecht für die Kabine");
  if (s.bevorzugt) hebt.push("unsere Art von Spieler");

  // WORT UND NOTE AUS EINER RECHNUNG (Koordinator, 22.12.): das Wort nennt die Rolle, der Satz den Grund, die Farbe folgt der Note.
  const talent = s.alter != null && s.alter <= 23 && (t.decke - t.staerke >= 0.12 || t.wege[0]!.id === "zukunft");
  const wort = talent ? "Talent" : t.staerke >= 0.85 ? "Stammspieler" : s.beste != null && s.beste >= r.spezialist ? "Spezialist" : t.staerke < 0.35 ? "Kaderfüller" : "Ergänzung";
  const ton: ScoutUrteilTon = farbe >= 5 ? "nein" : farbe === 4 ? "warn" : farbe === 3 ? "neutral" : talent ? "talent" : "gut";
  const stichworte = [hebt.slice(0, 2).join(" und "), drueckt[0]].filter(Boolean).join(", aber ") || "solide, nichts sticht heraus";
  const satz = `${stichworte.charAt(0).toUpperCase()}${stichworte.slice(1)}.`;
  return { text, stufe: farbe, punkte, sicher: scoutSicherheit(s.wissen), preis, hebt, drueckt, wort, ton, satz, grund: grundSatz(r, s, t), kurz: grundKurz(r, s, t), zerlegung: scoutNoteZerlegung(r, s) };
}

const NOTEN_FARBE: readonly StufenFarbe[] = ["blau", "gruen", "gelb", "orange", "rot", "rot"];

/**
 * DIE eine Farbzuordnung der Scout-Note (Chris, 24.12.): Heat-Skala Blau > Grün > Gelb > Orange > Rot, Farben `--stufe-*`.
 * Note 1 blau, 2 grün, 3 gelb, 4 orange, 5 und 6 rot; `null` ohne Note.
 */
export function scoutNoteFarbe(stufe: number | null | undefined): StufenFarbe | null {
  return stufe == null ? null : (NOTEN_FARBE[stufe - 1] ?? null);
}

/** Preis-Urteil aus derselben Rechnung wie der Teil „Preis“, damit Farbe und Text sich nie widersprechen. */
function preisUrteil(t: { preis: number; preisRang: number; leistung: number }): ScoutNote["preis"] {
  if (t.preis >= 0.75) return { farbe: "blau", text: "sehr günstig für die Leistung" };
  if (t.preis >= 0.37) return { farbe: "gruen", text: "günstig für die Leistung" };
  if (t.preis > -0.25) return { farbe: "gelb", text: "Preis passt zur Leistung" };
  // „teuer für die Leistung“ nur, wenn der Preis über der Leistung liegt; ein Star, der hält, was er kostet, ist bloß „teuer“.
  return t.preisRang - t.leistung >= 0.1 ? { farbe: "rot", text: "teuer für die Leistung" } : { farbe: "orange", text: "teuer" };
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
