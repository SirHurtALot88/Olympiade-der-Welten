/**
 * SCOUTING-SPANNEN AUS ATTRIBUT-WISSEN (Chris, 22.12.): „wenn langsam Attribute aufgedeckt werden, wird immer klarer, welche Disziplinen gut
 * sind, mit Fokus auf denen, wo die echten Attribute schon aufgedeckt sind. Wenn ich Power und Health von nem Spieler kenne, ist die Range,
 * wie gut er in ner Diszi ist, wo das Faktoren sind, schon deutlich kleiner als zu Beginn.“ Und: Stärke, Potenzial usw. decken sich mit auf.
 *
 * DIE EINE RECHENSTELLE für „wie breit ist die Spanne“ bei Disziplin-Eignung, Stärke, Potenzial und den Achsen POW/SPE/MEN/SOC, für Mensch
 * und KI gleich. REIN: kein Spielstand, keine Suche. Eingabe sind die wahren Werte eines Spielers und der Wissensstand (welches Attribut wie
 * gut bekannt ist); woher das Wissen kommt (Scouting-Büro, Aufträge, Duelle, Liga und Geld eines Auslandsklubs), entscheidet der Aufrufer.
 *
 * BREITE = Rest + (Breite ohne Wissen − Rest) × Anteil der Matrixgewichte, die noch unbekannt sind. Gewichte je Disziplin aus
 * `resolveDisciplineWeightProfile` (Matrix bzw. Override, NUR gelesen); Stärke und Potenzial gewichten die zwölf Attribute gleich.
 *
 * LAGE (Chris, 22.12.: „es muss darunter wirklich auch mal ein 33er und ein 58er fallen“ bei 30–60): der wahre Wert liegt immer in der Spanne,
 * an jeder Stelle gleich wahrscheinlich, auch ganz am Rand. Die Stelle wird je Team (`saat`), Spieler und Größe eigenständig gezogen, die
 * Attribute geben nur die BREITE. Beim Aufdecken wird die Spanne nur enger und liegt in der vorigen; aus zwei Stufen lässt sich der wahre Wert
 * nicht zurückrechnen (Punkte unterhalb werden einzeln gezogen, siehe `punkteDarunter`).
 */
import { resolveDisciplineWeightProfile, type DisciplineWeightProfile } from "@/lib/player-generator/spiel-eignung-overrides";
import { playerGeneratorAttributeKeys, type PlayerGeneratorAttributeKey } from "@/lib/player-generator/official-discipline-weights";
import { type MatrixStand } from "@/lib/player-generator/matrix-stand";

/** Wie gut ein Attribut bekannt ist: gar nicht, als Bereich („A-B“), als Note („A“) oder mit genauem Wert. */
export type AttributStand = "unbekannt" | "bereich" | "note" | "genau";
/** Fehlende Attribute gelten als unbekannt. */
export type AttributWissen = Partial<Record<PlayerGeneratorAttributeKey, AttributStand>>;

/**
 * STELLSCHRAUBE: Breiten in Punkten (voll unbekannt bzw. Rest, der auch bei vollem Wissen bleibt). Chris, 22.12.: „ok dann nimm 20“ für Stärke
 * und Eignung je Disziplin; Potenzial 30 als Startwert, mit der Restspanne 7 vom 21.12.
 */
export const SCOUT_SPANNEN = {
  staerke: { ohneWissen: 20, rest: 0 },
  eignung: { ohneWissen: 20, rest: 0 },
  potenzial: { ohneWissen: 30, rest: 7 },
} as const;

/** STELLSCHRAUBE: Breite der Zahlenspanne eines Attributs je Wissensstand („genau“ ist der Wert selbst, „unbekannt“ zeigt nichts). */
export const SCOUT_ATTRIBUT_BREITE = { bereich: 20, note: 8 } as const;

/** Welcher Anteil der Unsicherheit eines Attributs je Wissensstand bleibt. */
export const SCOUT_ATTRIBUT_UNSICHERHEIT: Record<AttributStand, number> = { unbekannt: 1, bereich: 0.5, note: 0.2, genau: 0 };

/**
 * Die Schnittstelle zum Scouting ist EINE Zahl: wie viel Prozent (0..100) ein Team von einem Spieler weiß. Bis 75 % werden die zwölf Attribute
 * nacheinander als Bereich aufgedeckt, bis 90 % nacheinander als Note, bis 100 % nacheinander genau.
 */
export const SCOUT_AUFDECK_GRENZEN = { bereich: 75, note: 90, genau: 100 } as const;

/** Welche Aufdeckung (Prozent) eine Wissensstufe 0..5 meint. */
export const SCOUT_STUFE_AB = [0, 25, 50, 75, 90, 100] as const;

/** Wissensstufe 0..5 zu einem Wissen in Prozent (Stufe 5 nur bei 100). */
export function scoutStufeAusWissen(prozent: number): number {
  let stufe = 0;
  SCOUT_STUFE_AB.forEach((ab, index) => {
    if (prozent >= ab) stufe = index;
  });
  return stufe;
}

export type Spanne = { von: number; bis: number; exakt: boolean };

/** FNV-Zustand nach `text`, fortsetzbar: `fnvWeiter(fnvWeiter(FNV_START, a), b)` ist derselbe Zustand wie `fnvWeiter(FNV_START, a + b)`. */
function fnvWeiter(hash: number, text: string): number {
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash;
}
const FNV_START = 2166136261;

function mischeFnv(hash: number): number {
  // Abschlussmischung: ohne sie liegen Schlüssel, die sich nur im letzten Zeichen unterscheiden, dicht beieinander.
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b);
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0xc2b2ae35);
  hash ^= hash >>> 16;
  return (hash >>> 0) / 4294967296;
}

/**
 * Wie oft ein Wert die Lage-Neigung seines Spielers übernimmt statt eine eigene zu ziehen. Jede Spanne bleibt für sich gleichverteilt; weil die
 * Hälfte gemeinsam neigt, lässt sich die Stärke nicht durch Mitteln von zwanzig Disziplin-Mitten genau herleiten.
 */
export const SCOUT_LAGE_GEMEINSAM = 0.5;

/**
 * Wie viele der `punkte` Punkte einer Spanne unter dem wahren Wert liegen: 0..punkte, jede Zahl gleich wahrscheinlich. Jeder Punkt wird einzeln
 * mit derselben, gleichverteilt gezogenen Neigung entschieden (Pólya-Urne): eine engere Spanne nimmt die ersten Punkte derselben Folge und liegt
 * deshalb in der weiteren, ohne dass aus zwei Breiten die genaue Stelle folgt.
 */
export function punkteDarunter(playerId: string, groesse: string, punkte: number, saat = ""): number {
  return darunterFuer(spielerSchluessel(playerId, saat), groesse, punkte);
}

/** Der Teil der Schlüssel, der für alle Größen eines Spielers gleich ist: wird je Spieler nur einmal gehasht. */
type SpielerSchluessel = { zustand: number; neigung: number };

function spielerSchluessel(playerId: string, saat: string): SpielerSchluessel {
  const zustand = fnvWeiter(FNV_START, `${saat}|${playerId}|scout-spanne|`);
  return { zustand, neigung: mischeFnv(fnvWeiter(zustand, "neigung")) };
}

function darunterFuer(spieler: SpielerSchluessel, groesse: string, punkte: number): number {
  const eigen = fnvWeiter(spieler.zustand, groesse);
  const neigung = mischeFnv(fnvWeiter(eigen, "|quelle")) < SCOUT_LAGE_GEMEINSAM ? spieler.neigung : mischeFnv(fnvWeiter(eigen, "|neigung"));
  // mulberry32: kleine, feste Zufallsfolge je Saat. Direkt in der Schleife, weil das im Spieltagsabschluss millionenfach läuft.
  let zustand = Math.floor(mischeFnv(fnvWeiter(eigen, "|punkte")) * 4294967296) >>> 0;
  let darunter = 0;
  for (let i = 0; i < punkte; i += 1) {
    zustand = (zustand + 0x6d2b79f5) >>> 0;
    let t = Math.imul(zustand ^ (zustand >>> 15), zustand | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    if (((t ^ (t >>> 14)) >>> 0) / 4294967296 < neigung) darunter += 1;
  }
  return darunter;
}

/** Die vermeintliche Mitte einer Spanne: sie bestimmt die Farbe (Chris 22.12.), 30–60 ist gefärbt wie eine 45. */
export const spanneMitte = (spanne: Pick<Spanne, "von" | "bis">) => (spanne.von + spanne.bis) / 2;

/**
 * Echter Höchstwert der Skala (gemessen 22.12. an 2984 Spielern: Attribute 99, Eignung 100, Stärke und Achsen 98).
 * Potenzial endet seit 22.12. wie die Stärke bei 100 (`potenzial-anzeige.ts`), seine Spanne darf also nicht darüber reichen.
 * Feste Zahlen, damit Server (Markt) und Browser (Profil, der nicht alle Spieler hat) dieselbe Spanne rechnen.
 */
export const SCOUT_SKALA_OBEN = 100;
export const SCOUT_POTENZIAL_OBEN = 100;

/**
 * Die ganzzahlige Spanne der Breite `breite` um `wahr` für diesen Wert. Ragt sie über die Skala (unter 0 oder über `oben`), wird sie
 * VERSCHOBEN, nicht abgeschnitten: die Breite bleibt, sonst verriete eine schmalere Randspanne den Wert. `oben` ist der Höchstwert
 * der Skala; ein Wert, der selbst darüber liegt, bleibt unverschoben (keine harten Deckel).
 */
export function spanneUm(wahr: number, breite: number, schluessel: { playerId: string; groesse: string; saat?: string; oben?: number }): Spanne {
  return spanneMitSchluessel(wahr, breite, spielerSchluessel(schluessel.playerId, schluessel.saat ?? ""), schluessel.groesse, schluessel.oben);
}

function spanneMitSchluessel(wahr: number, breite: number, spieler: SpielerSchluessel, groesse: string, obenAngabe?: number): Spanne {
  const wert = Math.round(wahr);
  if (!(breite >= 1)) return { von: wert, bis: wert, exakt: true };
  const punkte = Math.ceil(breite - 1e-9);
  const oben = obenAngabe ?? SCOUT_SKALA_OBEN;
  let von = wert - darunterFuer(spieler, groesse, punkte);
  if (wert <= oben) von = Math.min(von, oben - punkte);
  von = Math.max(von, Math.min(0, wert));
  return { von, bis: von + punkte, exakt: false };
}

/** Anteil (0..1) der Gewichte, über die noch Unsicherheit besteht. Ohne Gewichte zählt alles als unbekannt. */
export function unsicherheitsAnteil(wissen: AttributWissen, gewichte: DisziplinGewichte): number {
  return anteilAus(wissen, Object.entries(gewichte) as GewichtListe);
}

type GewichtListe = ReadonlyArray<[PlayerGeneratorAttributeKey, number]>;

/** Gewichte je Disziplin einmal als Liste: Matrix und Overrides sind feste Konstanten, je Aufruf zu kopieren war ein Hauptposten. */
const GEWICHT_LISTEN = new Map<string, GewichtListe>();
function gewichtListeFuer(disziplinId: string, stand: MatrixStand): GewichtListe {
  const schluessel = `${stand}|${disziplinId}`;
  let liste = GEWICHT_LISTEN.get(schluessel);
  if (!liste) GEWICHT_LISTEN.set(schluessel, (liste = Object.entries(resolveDisciplineWeightProfile(disziplinId, stand)) as GewichtListe));
  return liste;
}

function anteilAus(wissen: AttributWissen, gewichte: GewichtListe): number {
  let summe = 0;
  let offen = 0;
  for (const [attribut, gewicht] of gewichte) {
    if (!(gewicht > 0)) continue;
    summe += gewicht;
    offen += gewicht * SCOUT_ATTRIBUT_UNSICHERHEIT[wissen[attribut] ?? "unbekannt"];
  }
  return summe > 0 ? offen / summe : 1;
}

export type DisziplinGewichte = DisciplineWeightProfile;

const GLEICHE_GEWICHTE: GewichtListe = playerGeneratorAttributeKeys.map((a) => [a, 1]);

export function spannenBreite(art: keyof typeof SCOUT_SPANNEN, anteil: number): number {
  const { ohneWissen, rest } = SCOUT_SPANNEN[art];
  return rest + (ohneWissen - rest) * Math.min(1, Math.max(0, anteil));
}

/**
 * Die Reihenfolge, in der die zwölf Attribute eines Spielers für `saat` aufgedeckt werden: `folge` (was Duell oder Suche zuerst gezeigt haben,
 * `scout-kraft.ts`) steht vorn, der Rest in fester Zufallsreihenfolge.
 */
export function aufdeckReihenfolge(playerId: string, saat = "", folge: readonly PlayerGeneratorAttributeKey[] = []): PlayerGeneratorAttributeKey[] {
  // Je Attribut nur einmal hashen (Kopf des Schlüssels einmal je Spieler): im Vergleich selbst gehasht war es ein Hauptposten im Abschluss.
  const kopf = fnvWeiter(FNV_START, `${saat}|${playerId}|`);
  const reihe = playerGeneratorAttributeKeys
    .map((attribut) => ({ attribut, los: mischeFnv(fnvWeiter(fnvWeiter(kopf, attribut), "|aufdecken")) }))
    .sort((a, b) => a.los - b.los)
    .map((zeile) => zeile.attribut);
  if (folge.length === 0) return reihe;
  const vorn = [...new Set(folge)];
  return [...vorn, ...reihe.filter((a) => !vorn.includes(a))];
}

/** Wie viele Attribute bei `prozent` mindestens als Bereich sichtbar sind (die ersten der Reihenfolge). */
export function aufdeckAnzahl(prozent: number): number {
  return Math.max(0, Math.min(playerGeneratorAttributeKeys.length, Math.floor((prozent / SCOUT_AUFDECK_GRENZEN.bereich) * playerGeneratorAttributeKeys.length + 1e-9)));
}

/**
 * Der Wissensstand bei `prozent` Aufdeckung: die Attribute kommen in fester Reihenfolge je Spieler und `saat`, mehr Prozent nehmen nie etwas
 * zurück. `bekannt` sind zusätzlich bekannte Attribute (Grundwissen), sie zählen mindestens als Note; `folge` siehe `aufdeckReihenfolge`.
 */
export function attributWissenFuerAnteil(
  prozent: number,
  playerId: string,
  saat = "",
  bekannt: readonly PlayerGeneratorAttributeKey[] = [],
  folge: readonly PlayerGeneratorAttributeKey[] = [],
): AttributWissen {
  const p = Math.max(0, Math.min(100, Number.isFinite(prozent) ? prozent : 0));
  const reihe = aufdeckReihenfolge(playerId, saat, folge);
  const { bereich, note, genau } = SCOUT_AUFDECK_GRENZEN;
  const wissen: AttributWissen = {};
  reihe.forEach((attribut, index) => {
    const anteil = (index + 1) / reihe.length;
    wissen[attribut] =
      p >= note + anteil * (genau - note) - 1e-9 ? "genau" : p >= bereich + anteil * (note - bereich) - 1e-9 ? "note" : p >= anteil * bereich - 1e-9 ? "bereich" : "unbekannt";
  });
  for (const attribut of bekannt) if (wissen[attribut] !== "genau") wissen[attribut] = "note";
  return wissen;
}

export function attributWissenFuerStufe(stufe: number, playerId: string, saat = "", bekannt: readonly PlayerGeneratorAttributeKey[] = []): AttributWissen {
  const s = Math.max(0, Math.min(5, Math.floor(Number.isFinite(stufe) ? stufe : 0)));
  return attributWissenFuerAnteil(SCOUT_STUFE_AB[s]!, playerId, saat, bekannt);
}

/** Die Zahlenspanne eines Attributs; `null`, solange es unbekannt ist. „note“ liegt immer in der Spanne von „bereich“. */
export function attributSpanne(eingabe: { playerId: string; saat?: string; attribut: PlayerGeneratorAttributeKey; wert: number; stand: AttributStand }): Spanne | null {
  if (eingabe.stand === "unbekannt") return null;
  const breite = eingabe.stand === "genau" ? 0 : SCOUT_ATTRIBUT_BREITE[eingabe.stand];
  return spanneUm(eingabe.wert, breite, { playerId: eingabe.playerId, groesse: `attribut:${eingabe.attribut}`, saat: eingabe.saat });
}

/** Die Achsen sind je der Schnitt der Disziplinen ihrer Kategorie (`buildCoreStatsFromDisciplineRatings`). */
export type SpannenAchse = "pow" | "spe" | "men" | "soc";

export type SpielerSpannenEingabe = {
  playerId: string;
  /** Saat der Lage, in der Regel die Id des Teams, das schaut. */
  saat?: string;
  wissen: AttributWissen;
  /** Wahre Disziplinwerte (heute gültige, `currentDisciplineValues ?? disciplineRatings`). */
  disziplinen: Readonly<Record<string, number | null | undefined>>;
  staerke?: number | null;
  potenzial?: number | null;
  /** Wahre Achsenwerte und die Disziplinen je Achse. */
  achsen?: Partial<Record<SpannenAchse, { wert: number | null | undefined; disziplinIds: readonly string[] }>>;
  /** Die zweite Lesart derselben Achsen: Schnitt ihrer drei Attribute (Profil, Attribute-Kasten) und welche Attribute das sind. */
  attributAchsen?: Partial<Record<SpannenAchse, { wert: number | null | undefined; attribute: readonly PlayerGeneratorAttributeKey[] }>>;
  /** Die Gesamt-Spanne (`ovr`) weglassen, wenn der Aufrufer sie nicht liest (KI-Sicht); dann ist sie `null`. */
  ohneOvr?: boolean;
  matrixStand: MatrixStand;
};

export type SpielerSpannen = {
  disziplinen: Record<string, Spanne>;
  staerke: Spanne | null;
  potenzial: Spanne | null;
  achsen: Partial<Record<SpannenAchse, Spanne>>;
  attributAchsen: Partial<Record<SpannenAchse, Spanne>>;
  ovr: Spanne | null;
};

const endlich = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);

export function disziplinSpanne(eingabe: { playerId: string; saat?: string; disziplinId: string; wert: number; wissen: AttributWissen; matrixStand: MatrixStand }): Spanne {
  const anteil = anteilAus(eingabe.wissen, gewichtListeFuer(eingabe.disziplinId, eingabe.matrixStand));
  return spanneUm(eingabe.wert, spannenBreite("eignung", anteil), { playerId: eingabe.playerId, groesse: eingabe.disziplinId, saat: eingabe.saat });
}

/** Alle Spannen eines Spielers aus einem Wissensstand. */
export function spielerSpannen(eingabe: SpielerSpannenEingabe): SpielerSpannen {
  const { playerId, saat = "", wissen } = eingabe;
  const spieler = spielerSchluessel(playerId, saat);
  // Je Disziplin nur einmal rechnen: die Achsen fragen dieselben Anteile wie die Disziplin-Spannen.
  const anteile = new Map<string, number>();
  // Ohne jedes Wissen (erster Eindruck, Draft-Start) ist jeder Anteil genau 1: dann gar nicht erst über die Gewichte laufen.
  const ohneWissen = Object.keys(wissen).length === 0;
  const anteilVon = (disziplinId: string): number => {
    let anteil = anteile.get(disziplinId);
    if (anteil === undefined) anteile.set(disziplinId, (anteil = ohneWissen ? 1 : anteilAus(wissen, gewichtListeFuer(disziplinId, eingabe.matrixStand))));
    return anteil;
  };
  const disziplinen: Record<string, Spanne> = {};
  // `for…in` statt `Object.entries`: läuft im Abschluss je Team über den ganzen Markt, gleiche Reihenfolge ohne die Zwischenliste.
  for (const disziplinId in eingabe.disziplinen) {
    const wert = eingabe.disziplinen[disziplinId];
    if (endlich(wert)) disziplinen[disziplinId] = spanneMitSchluessel(wert, spannenBreite("eignung", anteilVon(disziplinId)), spieler, disziplinId);
  }
  const gesamtAnteil = ohneWissen ? 1 : anteilAus(wissen, GLEICHE_GEWICHTE);
  const staerke = endlich(eingabe.staerke) ? spanneMitSchluessel(eingabe.staerke, spannenBreite("staerke", gesamtAnteil), spieler, "staerke") : null;
  let potenzial = endlich(eingabe.potenzial) ? spanneMitSchluessel(eingabe.potenzial, spannenBreite("potenzial", gesamtAnteil), spieler, "potenzial", SCOUT_POTENZIAL_OBEN) : null;
  // Potenzial heißt „mindestens so viel wie heute“ (Chris, 18.12.): die Untergrenze liegt nie unter der der Stärke.
  if (potenzial && staerke) {
    const von = Math.max(potenzial.von, staerke.von);
    potenzial = { ...potenzial, von, bis: Math.max(von, potenzial.bis) };
  }
  const achsen: Partial<Record<SpannenAchse, Spanne>> = {};
  for (const [achse, angabe] of Object.entries(eingabe.achsen ?? {}) as Array<[SpannenAchse, { wert: number | null | undefined; disziplinIds: readonly string[] }]>) {
    if (!endlich(angabe.wert) || angabe.disziplinIds.length === 0) continue;
    const breite = angabe.disziplinIds.reduce((s, id) => s + spannenBreite("eignung", anteilVon(id)), 0) / angabe.disziplinIds.length;
    achsen[achse] = spanneMitSchluessel(angabe.wert, breite, spieler, `achse:${achse}`);
  }
  // Wo ein Kasten den Schnitt der drei Attribute zeigt, muss auch die Spanne um diesen Schnitt liegen, sonst springt die Zahl beim Aufdecken aus ihr heraus.
  const attributAchsen: Partial<Record<SpannenAchse, Spanne>> = {};
  for (const [achse, angabe] of Object.entries(eingabe.attributAchsen ?? {}) as Array<[SpannenAchse, { wert: number | null | undefined; attribute: readonly PlayerGeneratorAttributeKey[] }]>) {
    if (!endlich(angabe.wert) || angabe.attribute.length === 0) continue;
    const breite = spannenBreite("eignung", unsicherheitsAnteil(wissen, Object.fromEntries(angabe.attribute.map((a) => [a, 1]))));
    attributAchsen[achse] = spanneMitSchluessel(angabe.wert, breite, spieler, `attribut-achse:${achse}`);
  }
  // Gesamt-Eignung (Draft-Brett, OVR): eigene Spanne um den wahren Schnitt. Der Schnitt der Spannen-Mitten verriete ihn fast genau.
  const ids = eingabe.ohneOvr ? [] : Object.keys(disziplinen);
  const ovr = ids.length
    ? spanneMitSchluessel(
        ids.reduce((s, id) => s + (eingabe.disziplinen[id] as number), 0) / ids.length,
        ids.reduce((s, id) => s + spannenBreite("eignung", anteilVon(id)), 0) / ids.length,
        spieler,
        "ovr",
      )
    : null;
  return { disziplinen, staerke, potenzial, achsen, attributAchsen, ovr };
}
