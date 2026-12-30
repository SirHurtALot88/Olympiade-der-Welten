/**
 * PERSOENLICHKEITSWERTE, KERN (16.12., Konzept docs/design/persoenlichkeitswerte-16-12.md, PR #2370; Scheibe P1).
 *
 * Chris am 16.12.: „versteckte Stats wie Professionalitaet, Aggressivitaet [...] aus den Attributen, den Unterklassen und vor allen Dingen den
 * Traits. Renegade oder Scandalous ist ein guter Trait, um eine hoehere Aggressivitaet zu haben. [...] einen Begriff finden fuer den Spieler,
 * der am ehesten dazu passt.“ Entscheidungen 16.12.: neun Werte von 1 bis 100 passen, Hitzkopf erst ab Aggressivitaet 80, Fuehrung fliesst in
 * die Kapitaenswahl, Zahlen nie per Scouting (nur im eigenen Kader, spaeter), Nervenstaerke nur Verhalten.
 *
 * REIN: ein Spieler rein, Werte und Begriff raus. Kein Spielstand, keine Regel; die Veranlagung wird gerechnet, nur die Praegung
 * (Scheibe P6, `player.praegung`, `praegung.ts`) liegt im Spielstand und wird hier addiert. Die Matrix steht als Daten in `data/source/persoenlichkeit-matrix.json`,
 * Aenderungswuensche an einzelnen Traits sind eine Zeile dort.
 *
 *   Wert = 50 + Traits + Attribute + Unterklassen + Klasse + Gesinnung      (begrenzt auf 1 bis 100)
 *
 * Attribute zaehlen nicht mit ihrer Hoehe, sondern mit dem ABSTAND zum eigenen Schnitt der zwoelf Attribute (sonst waere jeder Star automatisch
 * nervenstark und fuehrungsstark). Die Rechnung ist 1:1 die Wegwerf-Rechnung des Konzepts (`rechne.py`), ein Test haelt die Zeilen aus dem
 * Konzept (Abschnitt 6) fest.
 *
 * GRUNDREGEL: Persoenlichkeit bestimmt, WAS jemand tut, nie WIE GUT. Dieses Modul beruehrt keine Wertung.
 */
import matrixJson from "@/data/source/persoenlichkeit-matrix.json";
import type { Player, PlayerAttributeSheetStats } from "@/lib/data/olyDataTypes";

export const PERSOENLICHKEITS_WERTE = ["AGG", "PRO", "EHR", "NER", "FAI", "LOY", "TEA", "RAM", "FUE"] as const;
export type PersoenlichkeitsWert = (typeof PERSOENLICHKEITS_WERTE)[number];
export type PersoenlichkeitsWerte = Record<PersoenlichkeitsWert, number>;
/** Am Spieler festgelegte Achsen (`Player.persoenlichkeit`), 1 bis 100. */
export type PersoenlichkeitsFestlegung = Partial<PersoenlichkeitsWerte>;

export const PERSOENLICHKEITS_WERT_NAME: Readonly<Record<PersoenlichkeitsWert, string>> = {
  AGG: "Aggressivität",
  PRO: "Professionalität",
  EHR: "Ehrgeiz",
  NER: "Nervenstärke",
  FAI: "Fairness",
  LOY: "Loyalität",
  TEA: "Teamgeist",
  RAM: "Rampenlicht",
  FUE: "Führung",
};

/** Beiwort je Wert: [hoch, niedrig]. */
const BEIWORT: Readonly<Record<PersoenlichkeitsWert, readonly [string, string]>> = {
  AGG: ["hitzig", "sanft"],
  PRO: ["fleißig", "lässig"],
  EHR: ["ehrgeizig", "genügsam"],
  NER: ["nervenstark", "nervös"],
  FAI: ["fair", "dreckig"],
  LOY: ["treu", "wechselwillig"],
  TEA: ["teamdienlich", "eigensinnig"],
  RAM: ["laut", "scheu"],
  FUE: ["führungsstark", "Mitläufer"],
};

type Matrix = {
  traits: Record<string, Partial<PersoenlichkeitsWerte>>;
  klassen: Record<string, Partial<PersoenlichkeitsWerte>>;
  unterklassen: Record<string, Partial<PersoenlichkeitsWerte>>;
  attribute: Record<string, Array<{ wert: PersoenlichkeitsWert; anteil: number }>>;
  attributTeiler: number;
  attributDeckel: number;
  unterklassenDeckel: number;
  gesinnung: { recht: Record<string, Partial<PersoenlichkeitsWerte>>; moral: Record<string, Partial<PersoenlichkeitsWerte>> };
  begriffe: Array<{ name: string; merkmale: Array<{ wert: PersoenlichkeitsWert; richtung: 1 | -1; gewicht: number }> }>;
  begriffVoll: number;
  auffaellig: number;
  mindestPassung: number;
  schwellen: Record<string, Partial<Record<PersoenlichkeitsWert, { min?: number; max?: number }>>>;
};

const M = matrixJson as unknown as Matrix;

/** Streckung neuer Spiele (Chris 29.12., `lib/alter/attribut-verteilung.ts`): Abstand zur Mitte 50 nach oben bzw. unten mal Faktor. */
export const STRECKUNG_HOCH = 1.2;
export const STRECKUNG_TIEF: Readonly<Record<PersoenlichkeitsWert, number>> = { AGG: 1.5, PRO: 1.9, EHR: 1.9, NER: 1.9, FAI: 1.2, LOY: 1.5, TEA: 1.75, RAM: 1.9, FUE: 1.9 };
/** Ausnahme von der mitwandernden Schwelle: Hitzkopf bleibt so häufig wie zuvor (rund 10 %, Chris 29.12.; am Startstand 9,5 %). */
const GESTRECKTE_SCHWELLE: Readonly<Record<string, number>> = { Hitzkopf: 82 };
export const streckePersoenlichkeit = (k: PersoenlichkeitsWert, wert: number): number =>
  Math.max(1, Math.min(100, Math.round(50 + (wert - 50) * (wert > 50 ? STRECKUNG_HOCH : STRECKUNG_TIEF[k]))));

/** Wert eines Spielers 1 bis 100 gilt als auffaellig ab 63 bzw. unter 37. */
export const PERSOENLICHKEIT_AUFFAELLIG = M.auffaellig;
export const UNAUFFAELLIG = "Unauffällig";
export const PERSOENLICHKEITS_BEGRIFFE: readonly string[] = [UNAUFFAELLIG, ...M.begriffe.map((b) => b.name)];

/** Kaufmaennisch auf gerade (wie `round` in der Wegwerf-Rechnung des Konzepts), damit die Zahlen im Konzept 1:1 stimmen. */
const rundeGerade = (x: number) => {
  const r = Math.round(x);
  return Math.abs(x % 1) === 0.5 && r % 2 !== 0 ? r - 1 : r;
};
const klemme = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x));
const norm = (t: string | null | undefined) => String(t ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "");
const normUnterklasse = (t: string | null | undefined) => String(t ?? "").toLowerCase().trim();
/** Schreibfehler im Bestand (wie `kapitaens-profil-rechner`, `TRAIT_ALIAS`). */
const TRAIT_ALIAS: Record<string, string> = { maniupulative: "manipulative" };

export type PersoenlichkeitsSpieler = Pick<Player, "traitsPositive" | "traitsNegative"> &
  Partial<Pick<Player, "className" | "subclasses" | "alignment" | "persoenlichkeit" | "persoenlichkeitVersatz" | "praegung">> & { attributeSheetStats?: PlayerAttributeSheetStats | null };

function leer(): PersoenlichkeitsWerte {
  return { AGG: 0, PRO: 0, EHR: 0, NER: 0, FAI: 0, LOY: 0, TEA: 0, RAM: 0, FUE: 0 };
}

function addiere(summe: PersoenlichkeitsWerte, tab: Partial<PersoenlichkeitsWerte> | undefined): void {
  if (!tab) return;
  for (const k of PERSOENLICHKEITS_WERTE) summe[k] += tab[k] ?? 0;
}

/** Woher ein Wert kommt (Anzeige per Hover im eigenen Kader): Basis 50 plus die fuenf Quellen, dann geklemmt auf 1 bis 100. */
export type WertHerleitung = {
  basis: number;
  traits: number;
  klasse: number;
  unterklassen: number;
  attribute: number;
  gesinnung: number;
  /** Ausprägung neuer Spiele (Streckung beim Anlegen); 0 ohne. */
  auspraegung: number;
  /** Praegung durch das Erlebte (`lib/persoenlichkeit/praegung.ts`), ganze Punkte; 0 ohne. Kommt auch auf festgelegte Werte. */
  praegung: number;
  /** Am Spieler festgelegte Zahl; dann ist `wert` sie (plus Praegung) und nicht die Summe der Quellen. */
  festgelegt?: number;
  /** Einzelne Traits, die diesen Wert bewegen (groesster Ausschlag zuerst). */
  traitBeitraege: Array<{ name: string; delta: number }>;
  wert: number;
};
export type PersoenlichkeitsHerleitung = Record<PersoenlichkeitsWert, WertHerleitung>;

function rechneQuellen(p: PersoenlichkeitsSpieler) {
  const traits = leer();
  const klasse = leer();
  const beitraege: Record<PersoenlichkeitsWert, Array<{ name: string; delta: number }>> = { AGG: [], PRO: [], EHR: [], NER: [], FAI: [], LOY: [], TEA: [], RAM: [], FUE: [] };
  for (const roh of [...(p.traitsPositive ?? []), ...(p.traitsNegative ?? [])]) {
    const k = norm(roh);
    const tab = M.traits[TRAIT_ALIAS[k] ?? k];
    addiere(traits, tab);
    if (tab) for (const w of PERSOENLICHKEITS_WERTE) if (tab[w]) beitraege[w].push({ name: String(roh), delta: tab[w] as number });
  }
  addiere(klasse, M.klassen[norm(p.className)]);

  const sub = leer();
  for (const u of p.subclasses ?? []) addiere(sub, M.unterklassen[normUnterklasse(u)]);
  const unterklassen = leer();
  for (const k of PERSOENLICHKEITS_WERTE) unterklassen[k] = klemme(sub[k], -M.unterklassenDeckel, M.unterklassenDeckel);

  const attribute = leer();
  const a = p.attributeSheetStats as unknown as Record<string, unknown> | null | undefined;
  if (a) {
    const zahlen = Object.keys(a)
      .filter((k) => k !== "height" && typeof a[k] === "number" && Number.isFinite(a[k] as number))
      .map((k) => a[k] as number);
    if (zahlen.length > 0) {
      const mittel = zahlen.reduce((s, x) => s + x, 0) / zahlen.length;
      const at = leer();
      for (const [attr, ziele] of Object.entries(M.attribute)) {
        const x = a[attr];
        if (typeof x !== "number" || !Number.isFinite(x)) continue;
        for (const z of ziele) at[z.wert] += (z.anteil * (x - mittel)) / M.attributTeiler;
      }
      for (const k of PERSOENLICHKEITS_WERTE) {
        const y = klemme(at[k], -M.attributDeckel, M.attributDeckel);
        if (Math.abs(y) >= 0.5) attribute[k] = y;
      }
    }
  }

  const gesinnung = leer();
  const g = String(p.alignment ?? "");
  if (g.includes("-")) {
    const [recht, moral] = g.split("-");
    addiere(gesinnung, M.gesinnung.recht[recht]);
    addiere(gesinnung, M.gesinnung.moral[moral]);
  }
  return { traits, klasse, unterklassen, attribute, gesinnung, beitraege, fest: p.persoenlichkeit, versatz: p.persoenlichkeitVersatz, praegung: p.praegung };
}

/** Die neun Werte 1 bis 100 (50 = Mitte). Fehlende Felder zaehlen als nicht vorhanden, nie als Fehler. */
export function berechnePersoenlichkeitsWerte(p: PersoenlichkeitsSpieler): PersoenlichkeitsWerte {
  return herleitungsWerte(rechneQuellen(p));
}

function herleitungsWerte(q: ReturnType<typeof rechneQuellen>): PersoenlichkeitsWerte {
  const aus = leer();
  for (const k of PERSOENLICHKEITS_WERTE) {
    // Reihenfolge der Summanden wie bisher (Traits, Klasse, Unterklassen, Attribute, Gesinnung), damit die Rundung nie abweicht.
    const v = q.traits[k] + q.klasse[k] + q.unterklassen[k] + q.attribute[k] + q.gesinnung[k];
    const ohne = q.fest?.[k] ?? klemme(rundeGerade(klemme(50 + v, 1, 100)) + (q.versatz?.[k] ?? 0), 1, 100);
    const praegung = Math.round(q.praegung?.[k] ?? 0);
    aus[k] = praegung ? klemme(ohne + praegung, 1, 100) : ohne;
  }
  return aus;
}

/** Aufteilung je Wert fuer den Hover im Profil (nur eigener Kader). Reine Rechnung auf denselben Quellen wie `berechnePersoenlichkeitsWerte`. */
export function persoenlichkeitsHerleitung(p: PersoenlichkeitsSpieler): PersoenlichkeitsHerleitung {
  const q = rechneQuellen(p);
  const werte = herleitungsWerte(q);
  const aus = {} as PersoenlichkeitsHerleitung;
  for (const k of PERSOENLICHKEITS_WERTE) {
    aus[k] = {
      basis: 50,
      traits: q.traits[k],
      klasse: q.klasse[k],
      unterklassen: q.unterklassen[k],
      attribute: Math.round(q.attribute[k] * 10) / 10,
      gesinnung: q.gesinnung[k],
      auspraegung: q.versatz?.[k] ?? 0,
      praegung: Math.round(q.praegung?.[k] ?? 0),
      traitBeitraege: [...q.beitraege[k]].sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta)),
      ...(q.fest?.[k] === undefined ? {} : { festgelegt: q.fest[k] }),
      wert: werte[k],
    };
  }
  return aus;
}

export type BegriffPassung = { name: string; passung: number };

/** Die besten Begriffe (hoechstens drei, beste zuerst); „Unauffällig“ nur, wenn nichts auffaellt oder nichts passt. */
export function passendeBegriffe(werte: PersoenlichkeitsWerte, gestreckt = false): BegriffPassung[] {
  if (PERSOENLICHKEITS_WERTE.every((k) => Math.abs(werte[k] - 50) < M.auffaellig)) return [{ name: UNAUFFAELLIG, passung: 0 }];
  const zeilen = M.begriffe.map((b, i) => {
    const teil = (m: { wert: PersoenlichkeitsWert; richtung: number }) => klemme((m.richtung * (werte[m.wert] - 50)) / M.begriffVoll, 0, 1);
    const gewichte = b.merkmale.reduce((s, m) => s + m.gewicht, 0);
    const passung = b.merkmale.reduce((s, m) => s + m.gewicht * teil(m), 0) / gewichte;
    const maxG = Math.max(...b.merkmale.map((m) => m.gewicht));
    const haupt = Math.max(...b.merkmale.filter((m) => m.gewicht === maxG).map(teil));
    return { name: b.name, passung, haupt, i };
  });
  zeilen.sort((x, y) => y.passung - x.passung || y.haupt - x.haupt || x.i - y.i);
  const erlaubt = zeilen.filter((z) => {
    // Mindestschwellen (Chris 16.12.: kein Begriff ueber etwa 10 %): Hitzkopf erst ab AGG 80, Schlitzohr nur bis FAI 27.
    const s = M.schwellen[z.name];
    if (!s) return true;
    return (Object.entries(s) as Array<[PersoenlichkeitsWert, { min?: number; max?: number }]>).every(
      // In gestreckten Spielen wandert die Schwelle mit, damit ein Begriff wie Hitzkopf nicht häufiger wird.
      ([k, g]) => {
        const schwelle = (x: number) => (gestreckt ? (GESTRECKTE_SCHWELLE[z.name] ?? streckePersoenlichkeit(k, x)) : x);
        return (g.min === undefined || werte[k] >= schwelle(g.min)) && (g.max === undefined || werte[k] <= schwelle(g.max));
      },
    );
  });
  const treffer = erlaubt.filter((z) => z.passung >= M.mindestPassung).slice(0, 3).map((z) => ({ name: z.name, passung: Math.round(z.passung * 100) / 100 }));
  return treffer.length > 0 ? treffer : [{ name: UNAUFFAELLIG, passung: 0 }];
}

/* ------------------------------------------------------------------ Lesehilfen fuer den Reiter „Charakter“ (nur Anzeige, aendern keine Rechnung) */

export type BegriffMerkmal = { wert: PersoenlichkeitsWert; richtung: 1 | -1; gewicht: number };

/** Die Merkmale eines Begriffs laut Matrix; leer bei „Unauffaellig“ und unbekannten Namen. */
export function begriffMerkmale(begriff: string): BegriffMerkmal[] {
  return M.begriffe.find((b) => b.name === begriff)?.merkmale ?? [];
}

/** Wie gut neun Werte zu einem Begriff passen (0..1), dieselbe Rechnung wie in `passendeBegriffe`. `spiegeln` = gegen die Richtungen (Gegenpol). */
export function begriffPassung(werte: PersoenlichkeitsWerte, begriff: string, spiegeln = false): number {
  const merkmale = begriffMerkmale(begriff);
  const gewichte = merkmale.reduce((s, m) => s + m.gewicht, 0);
  if (gewichte === 0) return 0;
  const vz = spiegeln ? -1 : 1;
  return merkmale.reduce((s, m) => s + m.gewicht * klemme((vz * m.richtung * (werte[m.wert] - 50)) / M.begriffVoll, 0, 1), 0) / gewichte;
}

/** Ab dieser Passung traegt ein Spieler den Begriff (Matrix). */
export const PERSOENLICHKEIT_MINDEST_PASSUNG = M.mindestPassung;

/**
 * Was JEDER Traeger des Begriffs zwangslaeufig hat: die Richtung eines Merkmals, ohne die die Passung selbst mit allen anderen Merkmalen am Anschlag
 * unter der Mindestpassung bliebe. Nur diese Achsen darf ein fremdes Profil als „hoch“/„niedrig“ nennen.
 */
export function sichereMerkmale(begriff: string): BegriffMerkmal[] {
  const merkmale = begriffMerkmale(begriff);
  const gewichte = merkmale.reduce((s, m) => s + m.gewicht, 0);
  return merkmale.filter((m) => (gewichte - m.gewicht) / gewichte < M.mindestPassung);
}

/** Wohin ein Wesenszug die neun Werte zieht (Matrix), groesster Ausschlag zuerst. */
export function traitPraegung(trait: string): Array<{ wert: PersoenlichkeitsWert; delta: number }> {
  const k = norm(trait);
  const tab = M.traits[TRAIT_ALIAS[k] ?? k];
  if (!tab) return [];
  return PERSOENLICHKEITS_WERTE.filter((w) => tab[w])
    .map((w) => ({ wert: w, delta: tab[w] as number }))
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
}

/** Beiwort: der auffaelligste Wert, der nicht schon im Begriff steckt (ab 13 Punkten Abstand zur Mitte); sonst `null`. */
export function beiwortFuer(werte: PersoenlichkeitsWerte, begriff: string): string | null {
  const imBegriff = new Set((M.begriffe.find((b) => b.name === begriff)?.merkmale ?? []).map((m) => m.wert));
  let beste: { k: PersoenlichkeitsWert; d: number } | null = null;
  for (const k of PERSOENLICHKEITS_WERTE) {
    if (imBegriff.has(k)) continue;
    const d = Math.abs(werte[k] - 50);
    if (d >= M.auffaellig && (!beste || d > beste.d)) beste = { k, d };
  }
  return beste ? BEIWORT[beste.k][werte[beste.k] >= 50 ? 0 : 1] : null;
}

export type Persoenlichkeit = {
  werte: PersoenlichkeitsWerte;
  /** Der beste Begriff („Hitzkopf“). */
  begriff: string;
  /** „laut“, „treu“ ... oder `null`. */
  beiwort: string | null;
  /** Bis zu drei passende Begriffe, beste zuerst. */
  begriffe: BegriffPassung[];
};

/** Mittlerer Abstand zweier Charaktere ueber die neun Werte (0 = gleich). Kabine-Tafel und Passung lesen dieselbe Zahl. */
export function charakterAbstand(a: PersoenlichkeitsWerte, b: PersoenlichkeitsWerte): number {
  return PERSOENLICHKEITS_WERTE.reduce((s, k) => s + Math.abs(a[k] - b[k]), 0) / PERSOENLICHKEITS_WERTE.length;
}

const cache = new WeakMap<object, Persoenlichkeit>();

/** Werte, Begriff und Beiwort eines Spielers (je Spielerobjekt einmal gerechnet; nichts wird am Objekt vermerkt). */
export function persoenlichkeitVon(p: PersoenlichkeitsSpieler): Persoenlichkeit {
  const bekannt = cache.get(p);
  if (bekannt) return bekannt;
  const werte = berechnePersoenlichkeitsWerte(p);
  const begriffe = passendeBegriffe(werte, Boolean(p.persoenlichkeitVersatz));
  const begriff = begriffe[0].name;
  const ergebnis: Persoenlichkeit = { werte, begriff, beiwort: beiwortFuer(werte, begriff), begriffe };
  cache.set(p, ergebnis);
  return ergebnis;
}

/** Kurzschrift „Hitzkopf, laut“. */
export function persoenlichkeitsText(x: Pick<Persoenlichkeit, "begriff" | "beiwort">): string {
  return x.beiwort ? `${x.begriff}, ${x.beiwort}` : x.begriff;
}

/**
 * KAPITAENSWAHL (Chris 16.12.: „Fuehrung koennte man mit einarbeiten in die Auswahl vom Team-Captain“; Konzept Abschnitt 9: Fuehrung zuerst,
 * Teamgeist als Zweites). Zuschlag auf die gewichtete Summe der Wirkungsstufen (`gewichteteKapitaensSumme`, Skala −2 bis +5 je Wirkung):
 * je 10 Punkte Fuehrung ueber der Mitte eine Stufe, Teamgeist halb so viel. Fuehrung 84 gibt +3,4, Teamgeist 87 dazu +1,9; Fuehrung 20 gibt −3,0.
 */
export const KAPITAEN_FUEHRUNG_JE_ZEHN = 1;
export const KAPITAEN_TEAMGEIST_JE_ZEHN = 0.5;

export function kapitaensFuehrungsZuschlag(p: PersoenlichkeitsSpieler): number {
  const { FUE, TEA } = persoenlichkeitVon(p).werte;
  return Math.round(((FUE - 50) / 10 * KAPITAEN_FUEHRUNG_JE_ZEHN + (TEA - 50) / 10 * KAPITAEN_TEAMGEIST_JE_ZEHN) * 100) / 100;
}
