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
 * LAGE (CLAUDE.md „Scouting-Nebel“): der wahre Wert liegt immer in der Spanne, aber an einer festen, nicht mittigen Stelle je Spieler, Größe
 * und `saat` (Team). Weil die Stelle nicht von der Breite abhängt, liegt die engere Spanne immer in der weiteren (kein Widerspruch beim Scouten).
 * Ein Teil der Verschiebung ist je Spieler gemeinsam, damit sich der Fehler nicht durch Mitteln vieler Disziplinen wegrechnen lässt.
 */
import { resolveDisciplineWeightProfile, type DisciplineWeightProfile } from "@/lib/player-generator/spiel-eignung-overrides";
import { playerGeneratorAttributeKeys, type PlayerGeneratorAttributeKey } from "@/lib/player-generator/official-discipline-weights";

/** Wie gut ein Attribut bekannt ist: gar nicht, als Bereich („A-B“), als Note („A“) oder mit genauem Wert. */
export type AttributStand = "unbekannt" | "bereich" | "note" | "genau";
/** Fehlende Attribute gelten als unbekannt. */
export type AttributWissen = Partial<Record<PlayerGeneratorAttributeKey, AttributStand>>;

/**
 * STELLSCHRAUBE: Breiten in Punkten (voll unbekannt bzw. Rest, der auch bei vollem Wissen bleibt). Chris, 22.12.: „ok dann nimm 20“ für Stärke
 * und Eignung je Disziplin; Potenzial 30 als Startwert, mit der Restspanne 7 vom 21.12.
 */
export const SCOUT_SPANNEN = {
  staerke: { ohneWissen: 20, rest: 2 },
  eignung: { ohneWissen: 20, rest: 0 },
  potenzial: { ohneWissen: 30, rest: 7 },
} as const;

/** Welcher Anteil der Unsicherheit eines Attributs je Wissensstand bleibt. */
export const SCOUT_ATTRIBUT_UNSICHERHEIT: Record<AttributStand, number> = { unbekannt: 1, bereich: 0.5, note: 0.2, genau: 0 };

/** Je Wissensstufe 0..5: wie viele Attribute aufgedeckt sind und wie genau. */
export const SCOUT_AUFDECKPLAN: ReadonlyArray<{ anzahl: number; stand: AttributStand }> = [
  { anzahl: 0, stand: "bereich" },
  { anzahl: 4, stand: "bereich" },
  { anzahl: 8, stand: "bereich" },
  { anzahl: 12, stand: "bereich" },
  { anzahl: 12, stand: "note" },
  { anzahl: 12, stand: "genau" },
];

export type Spanne = { von: number; bis: number; exakt: boolean };

function fnv(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  // Abschlussmischung: ohne sie liegen Schlüssel, die sich nur im letzten Zeichen unterscheiden, dicht beieinander.
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b);
  hash ^= hash >>> 13;
  return (hash >>> 0) / 4294967296;
}

/**
 * Stelle des wahren Werts in der Spanne (0 = am unteren Rand, 1 = am oberen), nie genau mittig. `gemeinsam` hängt nur an Spieler und Team,
 * `eigen` zusätzlich an der Größe.
 */
export function spannenLage(playerId: string, groesse: string, saat = ""): number {
  const gemeinsam = fnv(`${saat}|${playerId}|scout-spanne`) - 0.5;
  const eigen = fnv(`${saat}|${playerId}|${groesse}|scout-spanne`) - 0.5;
  const abstand = gemeinsam * 0.5 + eigen * 0.34; // -0,42 bis +0,42
  // Aus der Mitte geschoben (stetig, damit nicht viele Größen auf denselben zwei Stellen landen).
  return 0.5 + (abstand < 0 ? -1 : 1) * (0.07 + Math.abs(abstand) * 0.85);
}

/**
 * Die Spanne der Breite `breite` um `wahr`. Bleibt zwischen 0 und 100 (Werte über 100 sind möglich: dann gibt es oben keine Grenze); am Rand
 * verschiebt sie sich, statt schmaler zu werden.
 */
export function spanneUm(wahr: number, breite: number, lage: number): Spanne {
  const wert = Math.round(wahr);
  if (!(breite >= 1)) return { von: wert, bis: wert, exakt: true };
  let von = wahr - lage * breite;
  let bis = wahr + (1 - lage) * breite;
  if (von < 0) {
    bis -= von;
    von = 0;
  }
  if (bis > 100 && wahr <= 100) {
    von = Math.max(0, von - (bis - 100));
    bis = 100;
  }
  return { von: Math.min(wert, Math.floor(von)), bis: Math.max(wert, Math.ceil(bis)), exakt: false };
}

/** Anteil (0..1) der Gewichte, über die noch Unsicherheit besteht. Ohne Gewichte zählt alles als unbekannt. */
export function unsicherheitsAnteil(wissen: AttributWissen, gewichte: DisziplinGewichte): number {
  let summe = 0;
  let offen = 0;
  for (const [attribut, gewicht] of Object.entries(gewichte) as Array<[PlayerGeneratorAttributeKey, number]>) {
    if (!(gewicht > 0)) continue;
    summe += gewicht;
    offen += gewicht * SCOUT_ATTRIBUT_UNSICHERHEIT[wissen[attribut] ?? "unbekannt"];
  }
  return summe > 0 ? offen / summe : 1;
}

export type DisziplinGewichte = DisciplineWeightProfile;

const GLEICHE_GEWICHTE: DisziplinGewichte = Object.fromEntries(playerGeneratorAttributeKeys.map((a) => [a, 1]));

export function spannenBreite(art: keyof typeof SCOUT_SPANNEN, anteil: number): number {
  const { ohneWissen, rest } = SCOUT_SPANNEN[art];
  return rest + (ohneWissen - rest) * Math.min(1, Math.max(0, anteil));
}

/**
 * Der Wissensstand auf Stufe 0..5: die Attribute werden in fester Reihenfolge je Spieler und `saat` aufgedeckt (Plan `SCOUT_AUFDECKPLAN`).
 * `bekannt` sind zusätzlich bekannte Attribute (zum Beispiel aus einem Grundwissen), sie zählen mindestens als Note.
 */
export function attributWissenFuerStufe(stufe: number, playerId: string, saat = "", bekannt: readonly PlayerGeneratorAttributeKey[] = []): AttributWissen {
  const s = Math.max(0, Math.min(5, Math.floor(Number.isFinite(stufe) ? stufe : 0)));
  const plan = SCOUT_AUFDECKPLAN[s]!;
  const reihe = [...playerGeneratorAttributeKeys].sort((a, b) => fnv(`${saat}|${playerId}|${a}|aufdecken`) - fnv(`${saat}|${playerId}|${b}|aufdecken`));
  const wissen: AttributWissen = {};
  reihe.forEach((attribut, index) => {
    wissen[attribut] = index < plan.anzahl ? plan.stand : "unbekannt";
  });
  for (const attribut of bekannt) if (wissen[attribut] !== "genau") wissen[attribut] = "note";
  return wissen;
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
};

export type SpielerSpannen = {
  disziplinen: Record<string, Spanne>;
  staerke: Spanne | null;
  potenzial: Spanne | null;
  achsen: Partial<Record<SpannenAchse, Spanne>>;
};

const endlich = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);

export function disziplinSpanne(eingabe: { playerId: string; saat?: string; disziplinId: string; wert: number; wissen: AttributWissen }): Spanne {
  const anteil = unsicherheitsAnteil(eingabe.wissen, resolveDisciplineWeightProfile(eingabe.disziplinId));
  return spanneUm(eingabe.wert, spannenBreite("eignung", anteil), spannenLage(eingabe.playerId, eingabe.disziplinId, eingabe.saat));
}

/** Alle Spannen eines Spielers aus einem Wissensstand. */
export function spielerSpannen(eingabe: SpielerSpannenEingabe): SpielerSpannen {
  const { playerId, saat, wissen } = eingabe;
  const disziplinen: Record<string, Spanne> = {};
  for (const [disziplinId, wert] of Object.entries(eingabe.disziplinen)) {
    if (endlich(wert)) disziplinen[disziplinId] = disziplinSpanne({ playerId, saat, disziplinId, wert, wissen });
  }
  const gesamtAnteil = unsicherheitsAnteil(wissen, GLEICHE_GEWICHTE);
  const staerke = endlich(eingabe.staerke) ? spanneUm(eingabe.staerke, spannenBreite("staerke", gesamtAnteil), spannenLage(playerId, "staerke", saat)) : null;
  let potenzial = endlich(eingabe.potenzial) ? spanneUm(eingabe.potenzial, spannenBreite("potenzial", gesamtAnteil), spannenLage(playerId, "potenzial", saat)) : null;
  // Potenzial heißt „mindestens so viel wie heute“ (Chris, 18.12.): die Untergrenze liegt nie unter der der Stärke.
  if (potenzial && staerke) {
    const von = Math.max(potenzial.von, staerke.von);
    potenzial = { ...potenzial, von, bis: Math.max(von, potenzial.bis) };
  }
  const achsen: Partial<Record<SpannenAchse, Spanne>> = {};
  for (const [achse, angabe] of Object.entries(eingabe.achsen ?? {}) as Array<[SpannenAchse, { wert: number | null | undefined; disziplinIds: readonly string[] }]>) {
    if (!endlich(angabe.wert) || angabe.disziplinIds.length === 0) continue;
    const breite = angabe.disziplinIds.reduce((s, id) => s + spannenBreite("eignung", unsicherheitsAnteil(wissen, resolveDisciplineWeightProfile(id))), 0) / angabe.disziplinIds.length;
    achsen[achse] = spanneUm(angabe.wert, breite, spannenLage(playerId, `achse:${achse}`, saat));
  }
  return { disziplinen, staerke, potenzial, achsen };
}
