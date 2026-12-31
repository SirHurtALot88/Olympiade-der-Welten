/**
 * WACHSTUMSFORMEL AM SPIELSTAND (22.12., Stempel `wachstumsFormel`, Zahlen und Kurven in `wachstums-formel.ts`). Eine Stelle fuer Buchung, Prognose und Anzeige.
 */
import type { GameState, Player, PlayerGeneratorAttributeName } from "@/lib/data/olyDataTypes";
import { ohneVerletzungsAbzug } from "@/lib/verletzung/verletzungs-abzug";
import { alterVonSpieler, lebenslaufFuerSpieler } from "@/lib/alter/lebenslauf";
import { getCachedPlayerRatingContractMap, getMarketValueBracketId, type PlayerRatingContractRow } from "@/lib/foundation/player-rating-contract";
import { ligaAnsehenAusbildung } from "@/lib/liga/liga-ansehen";
import { attributSkalaFaktorFuer, gesamtwertAufAlteSkala } from "@/lib/resolve/attribut-skala";
import { nachwuchsSchubFuer } from "@/lib/resolve/nachwuchs-schub";
import { wachstumsBremseAktivFuer } from "@/lib/resolve/wachstums-bremse";
import { wachstumsFormelAktivFuer } from "@/lib/resolve/wachstums-formel";
import { resolvePlayerPotentialRecordForProgression } from "@/lib/scouting/player-potential-ceiling-service";
import { PROGRESSION_ATTRIBUTE_ORDER } from "@/lib/training/class-progression-config";
import { EINSATZ_QUOTE_MITTEL, gesamtwertAusAttributen, verteileEntfaltung } from "@/lib/training/entwicklung-alter";
import { verteileLeistung } from "@/lib/training/entwicklung-tag";
import { erwarteteSpielGuete, spielGueten } from "@/lib/training/leistung-je-spiel-guete";
import { resolveSeasonTotalMatchdaysForProgression } from "@/lib/training/organic-season-progression";
import { WACHSTUMS_FORMEL, alterFaktor, gueteFaktor, nachwuchsSchub, potenzialFaktor } from "@/lib/training/wachstums-formel";
import { matrixStandFuer } from "@/lib/player-generator/matrix-stand";

type Attribute = Partial<Record<PlayerGeneratorAttributeName, number>>;

export type WachstumsFaktoren = {
  /** Altersfaktor (jung hoch, dann fallend), Lerntempo schon eingerechnet. */
  alter: number;
  /** Dieselbe Zahl getrennt nach Alterskurve und Lerntempo (`alter` = `alterKurve` x `lerntempo`); nur Anzeige. */
  alterKurve: number;
  lerntempo: number;
  /** Potenzialbremse (1 bei viel Luft, 0 am Potenzial). */
  potenzial: number;
  /** Liga-Ansehen (1 ohne; nur unsere Kaderspieler). */
  ansehen: number;
  gesamt: number;
};

/** Gilt die Formel? Nur zusammen mit der Wachstumsbremse (und damit Entwicklung "neu8"). */
export function formelAktivFuer(gameState: GameState, spieltagId?: string | null): boolean {
  return wachstumsFormelAktivFuer(gameState, spieltagId ?? null) && wachstumsBremseAktivFuer(gameState, spieltagId ?? null);
}

/** Die zwei Faktoren eines Spielers zum Stand `attribute` (ohne Angabe: jetzt); `null` ohne Regel oder ohne Alter. */
export function wachstumsFaktorenFuer(gameState: GameState, player: Player, attribute?: Attribute | null, spieltagId?: string | null): WachstumsFaktoren | null {
  if (!formelAktivFuer(gameState, spieltagId)) return null;
  const alter = alterVonSpieler(gameState, player.id);
  if (alter == null) return null;
  const lauf = lebenslaufFuerSpieler(gameState, player.id);
  const stand = (attribute ?? (player.attributeSheetStats as unknown as Attribute | undefined)) ?? {};
  const potenzial = resolvePlayerPotentialRecordForProgression({ gameState, player })?.hiddenPotentialScore;
  const staerke = gesamtwertAufAlteSkala(gameState, gesamtwertAusAttributen(ohneVerletzungsAbzug(stand, player)));
  const schub = nachwuchsSchubFuer(gameState, spieltagId ?? null) === "neu" ? nachwuchsSchub(alter, lauf?.entwicklung) : 1;
  const a = alterFaktor(alter, lauf?.verlauf, lauf?.entwicklung) * schub;
  const tempo = WACHSTUMS_FORMEL.lerntempo[(lauf?.entwicklung ?? "normal") as keyof typeof WACHSTUMS_FORMEL.lerntempo] ?? 1;
  const p = typeof potenzial === "number" ? potenzialFaktor(potenzial - staerke) : 1;
  const ansehen = ligaAnsehenAusbildung(gameState, player.id, spieltagId ?? null);
  return { alter: a, alterKurve: tempo > 0 ? a / tempo : a, lerntempo: tempo, potenzial: p, ansehen, gesamt: a * p * ansehen };
}

const saisonTage = (gameState: GameState) => Math.max(1, resolveSeasonTotalMatchdaysForProgression(gameState));

/** Sockel EINES Spieltags je Attribut (vor den Faktoren), nach Luft zur Obergrenze verteilt. */
export function sockelTag(gameState: GameState, jetzt: Attribute, deckel: Attribute, schonZugewachsen: Attribute): Attribute {
  const wert: Attribute = {};
  for (const a of PROGRESSION_ATTRIBUTE_ORDER) wert[a] = (jetzt[a] ?? 0) + (schonZugewachsen[a] ?? 0);
  return verteileEntfaltung((attributSkalaFaktorFuer(gameState) * WACHSTUMS_FORMEL.sockel) / saisonTage(gameState), wert, deckel);
}

const rangCache = new WeakMap<object, Map<string, { rang: number; von: number }>>();

/**
 * MVS-Rang in der Marktwert-Klasse, dieselbe Ordnung wie die Klassenwertung der Spielerwertung (`player-rating-contract`: MVS, dann PPs, dann Name, nur Kader mit MVS).
 */
export function mvsKlassenRaenge(gameState: GameState): Map<string, { rang: number; von: number }> {
  let raenge = rangCache.get(gameState);
  if (raenge) return raenge;
  const wertung = getCachedPlayerRatingContractMap(gameState);
  const imKader = new Set(gameState.rosters.map((r) => r.playerId));
  const namen = new Map(gameState.players.map((p) => [p.id, p.name]));
  const jeKlasse = new Map<number, PlayerRatingContractRow[]>();
  for (const zeile of wertung.values()) {
    if (!imKader.has(zeile.playerId) || !((zeile.mvs ?? 0) > 0)) continue;
    const klasse = getMarketValueBracketId(zeile.marketValue);
    jeKlasse.set(klasse, [...(jeKlasse.get(klasse) ?? []), zeile]);
  }
  raenge = new Map();
  for (const liste of jeKlasse.values()) {
    liste.sort((a, b) => (b.mvs ?? 0) - (a.mvs ?? 0) || (b.ppsSeason ?? 0) - (a.ppsSeason ?? 0) || (namen.get(a.playerId) ?? "").localeCompare(namen.get(b.playerId) ?? "", "de"));
    for (const [i, zeile] of liste.entries()) raenge.set(zeile.playerId, { rang: i + 1, von: liste.length });
  }
  rangCache.set(gameState, raenge);
  return raenge;
}

/** Guete eines Spielers nach seinem heutigen MVS-Rang; neutral (1) ohne Rang. */
export function gueteFuerSpieler(gameState: GameState, playerId: string): number {
  const stand = mvsKlassenRaenge(gameState).get(playerId);
  return gueteFaktor(stand?.rang, stand?.von ?? 0);
}

export type LeistungFormel = {
  /** Leistung eines Einsatztages vor der Guete (mit Alter und Potenzial). */
  basis: number;
  guete: number;
  /** Stempel `leistungJeSpiel`: Guete je Disziplin aus dem Spiel dieses Tages; ersetzt `guete`. */
  jeDisziplin?: Map<string, number>;
};

/** Leistung EINES Einsatztages; `null` ohne Regel, `basis` 0 ab dem `einsaetzeVoll`-ten Einsatz der Saison. */
export function leistungFormelFuerTag(gameState: GameState, player: Player, verlauf: ReadonlyArray<{ m: string; s: string; y?: Record<string, number> }> | undefined, spieltagId: string): LeistungFormel | null {
  const faktoren = wachstumsFaktorenFuer(gameState, player, null, spieltagId);
  if (!faktoren) return null;
  const bisher = (verlauf ?? []).filter((e) => e.m !== spieltagId && e.s === "t" && e.y && Object.keys(e.y).length > 0).length;
  const basis = bisher >= WACHSTUMS_FORMEL.einsaetzeVoll ? 0 : ((attributSkalaFaktorFuer(gameState) * WACHSTUMS_FORMEL.leistungVoll) / WACHSTUMS_FORMEL.einsaetzeVoll) * faktoren.gesamt;
  return { basis, guete: gueteFuerSpieler(gameState, player.id), jeDisziplin: spielGueten(gameState, player.id, spieltagId) ?? undefined };
}

/**
 * Erwartete Leistung JE SPIELTAG fuer Prognosen (nur Formel): Einsatzquote, Guete und Disziplinen aus der Vorsaison, ohne Vorsaison das Liga-Mittel (nur im Kader) bei
 * durchschnittlicher Guete, gleich auf alle Attribute. Nie mehr als `einsaetzeVoll` Einsaetze je Saison. `null` ohne Regel.
 */
export function leistungErwartungFormelJeTag(gameState: GameState, player: Player, annahme?: { quote?: number; guete?: number }): Attribute | null {
  const faktoren = wachstumsFaktorenFuer(gameState, player);
  if (!faktoren) return null;
  const tage = saisonTage(gameState);
  const e = player.leistungsErwartung;
  const eintraege = e && e.tage > 0 ? Object.entries(e.jeDisziplin).filter(([, z]) => z.n > 0) : [];
  const einsaetze = eintraege.reduce((a, [, z]) => a + z.n, 0);
  const imKader = gameState.rosters.some((r) => r.playerId === player.id);
  const quote = annahme?.quote ?? Math.min(einsaetze > 0 ? einsaetze / e!.tage : imKader ? EINSATZ_QUOTE_MITTEL : 0, WACHSTUMS_FORMEL.einsaetzeVoll / tage);
  if (quote <= 0) return {};
  // Guete: der heutige MVS-Rang; ohne Rang (Saisonbeginn) die mittlere Guete der Vorsaison (`summe` haelt Guete - 1 je Einsatz).
  const heute = mvsKlassenRaenge(gameState).get(player.id);
  const guete = annahme?.guete ?? erwarteteSpielGuete(gameState, player) ?? (heute ? gueteFaktor(heute.rang, heute.von) : 1 + (einsaetze > 0 ? eintraege.reduce((a, [, x]) => a + x.summe, 0) / einsaetze : 0));
  const menge = quote * ((attributSkalaFaktorFuer(gameState) * WACHSTUMS_FORMEL.leistungVoll) / WACHSTUMS_FORMEL.einsaetzeVoll) * faktoren.gesamt * guete;
  if (einsaetze <= 0) return Object.fromEntries(PROGRESSION_ATTRIBUTE_ORDER.map((a) => [a, menge / PROGRESSION_ATTRIBUTE_ORDER.length])) as Attribute;
  return verteileLeistung(new Map(eintraege.map(([id, x]) => [id, (menge * x.n) / einsaetze])), matrixStandFuer(gameState));
}
