/**
 * MARKTWERT IM SPIELSTAND (21.12., Marktwert-Rework Fassung 2, Stempel `marktwertModell`, Doku `docs/regeln/marktwert.md`).
 *
 * Bindet den reinen Kern (`marktwert-kern.ts`) an Spielstand und Spieler. EINE Abfrage fuer jeden Preis-Leser: `marktwertFuer(gameState, spieler)`.
 *   Stempel `alt` (laufende Spielstaende, Rueckweg, Notbremse): der Leistungswert, also `player.marketValue`, wie heute.
 *   Stempel `neu`: der gezeigte Marktwert aus dem Buch (`seasonState.marktwertBuch`), ohne Buchzeile der Zielwert direkt gerechnet (Spielstart, Draft).
 * Der Leistungswert `player.marketValue` bleibt, was er ist (Backup, wird weiter am Saisonende aus den Ranglisten gerechnet); Gehalt, Lohnklasse und Kaderstaerke lesen ihn
 * ueber `leistungswertFuer`, nie den Marktwert.
 *
 * Eingaben je Spieler: Staerke = Gesamtwert aus den zwoelf Attributen (jetzt), Alter (Lebenslauf, gleitend ueber die Saison), Potenzial (`playerPotential`, Luecke zur Staerke),
 * Schwung (Zuwachs der letzten Saison aus dem Buch), gezeigte Leistung (Einheiten `y` der letzten Spieltage im Trainingsverlauf), Ruf (bis M7 neutral).
 */
import { marktwertVerletzungFuer } from "@/lib/resolve/marktwert-verletzung";
import { spieltagNummer as spieltagNummer_ } from "@/lib/season/spieltag-kennung";
import { gemerktJe, preisMerkerAktiv } from "@/lib/foundation/rechen-merker";
import type { GameState, Player, PlayerGeneratorAttributeName } from "@/lib/data/olyDataTypes";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { marktwertAufschlagAktivFuer } from "@/lib/resolve/marktwert-aufschlag";
import { marktwertNebelAktivFuer } from "@/lib/resolve/marktwert-nebel";
import { marktwertModellAktivFuer } from "@/lib/resolve/marktwert-modell";
import { potenzialUnsicherFuer } from "@/lib/resolve/potenzial-unsicher";
import { altersZufall, gesamtwertAusAttributen } from "@/lib/training/entwicklung-alter";
import { gesamtwertAufAlteSkala } from "@/lib/resolve/attribut-skala";
import {
  MW_ZAHLEN,
  MW_ZAHLEN_UNSICHER,
  aufschlagFaktorFuer,
  baueLwKurve,
  bekanntheitFuer,
  gedaempft,
  marktLueckeFuer,
  marktTempoFuer,
  marktwertTeileFuer,
  type MwTeile,
  type MwZahlen,
} from "@/lib/marktwert/marktwert-kern";

/** Neutraler Ruf (Faktor 1), bis der Ruf aus den Erfolgen gebaut ist (M7). */
export const RUF_NEUTRAL = 0.25;

/** Zeile des Buchs je Spieler: `[gezeigter Marktwert, Zielwert, Staerke zu Beginn der Saison, Staerke zu Beginn der Vorsaison oder null]`. */
export type MwBuchZeile = [number, number, number, number | null];

/** `seasonState.marktwertBuch`: gezeigter Marktwert, Zielwert und die Staerke-Anker je Spieler. `tag` = Spieltage, die schon fortgeschrieben sind (je Spieltag genau einmal). */
export type MarktwertBuch = {
  saison: string;
  tag: number;
  letzter?: string | null;
  werte: Record<string, MwBuchZeile>;
  /** Verlauf der laufenden Saison (Chris, 25.12.): Nummern der fortgeschriebenen Spieltage … */
  tage?: number[];
  /** … und je Kaderspieler der gezeigte Wert dieser Tage (eine Stelle), hinten bündig zu `tage`. Fehlt in alten Spielständen. */
  verlauf?: Record<string, number[]>;
};

type Quelle = Pick<GameState, "players" | "season" | "seasonState" | "rosters"> & {
  playerLifecycle?: GameState["playerLifecycle"];
  playerPotential?: GameState["playerPotential"];
  playerFormState?: GameState["playerFormState"];
  scenarioMeta?: { gameMode?: string | null } | null;
};

const ATTRIBUTE: PlayerGeneratorAttributeName[] = [
  "power", "health", "stamina", "speed", "dexterity", "awareness", "intelligence", "determination", "will", "charisma", "spirit", "torment",
];

/** Der Leistungswert: der heutige `player.marketValue` (Rang je Disziplin). Quelle fuer Gehalt, Lohnklasse, Kaderstaerke, Saisonziele. */
export const leistungswertFuer = (spieler: Pick<Player, "marketValue"> | null | undefined): number => Math.max(0, spieler?.marketValue ?? 0);

/** Staerke (Gesamtwert) jetzt; `null` ohne vollen Attributbogen. */
export function staerkeVon(spieler: Pick<Player, "attributeSheetStats">): number | null {
  const s = spieler.attributeSheetStats as Partial<Record<PlayerGeneratorAttributeName, number>> | undefined | null;
  if (!s) return null;
  const w: Partial<Record<PlayerGeneratorAttributeName, number>> = {};
  for (const a of ATTRIBUTE) {
    const x = s[a];
    if (typeof x !== "number" || !Number.isFinite(x)) return null;
    w[a] = x;
  }
  return gesamtwertAusAttributen(w);
}

/** Anteil der Saison, der schon gespielt ist (0 bis 1): das Alter gleitet je Spieltag um ein Zwanzigstel statt in einer Klippe am Saisonwechsel. */
export function saisonAnteil(gameState: Pick<GameState, "season" | "seasonState">): number {
  const ids = new Set((gameState.seasonState?.matchdayResults ?? []).filter((r) => r.seasonId === gameState.season.id).map((r) => r.matchdayId));
  const gesamt = Math.max(1, Math.floor(gameState.season.totalMatchdays ?? gameState.season.matchdayIds?.length ?? 10));
  return Math.min(1, ids.size / gesamt);
}

const weltCache = new WeakMap<object, { n: number; welt: (staerke: number) => number }>();
const potenzialCache = new WeakMap<object, Map<string, number>>();

/** Kurve Staerke -> Leistungswert aus allen Spielern der Welt (je Spielerliste einmal gebaut). */
export function lwKurveVon(gameState: Quelle): (staerke: number) => number {
  const liste = gameState.players;
  const hit = weltCache.get(liste);
  if (hit && hit.n === liste.length) return hit.welt;
  const punkte: Array<{ staerke: number; lw: number }> = [];
  for (const p of liste) {
    const s = staerkeVon(p);
    if (s != null && p.marketValue > 0) punkte.push({ staerke: s, lw: p.marketValue });
  }
  const kurve = baueLwKurve(punkte);
  weltCache.set(liste, { n: liste.length, welt: kurve });
  return kurve;
}

export function potenzialKarte(gameState: Quelle): Map<string, number> {
  const liste = gameState.playerPotential ?? [];
  let m = potenzialCache.get(liste);
  if (!m) {
    m = new Map();
    for (const r of liste) if (typeof r.hiddenPotentialScore === "number" && Number.isFinite(r.hiddenPotentialScore)) m.set(r.playerId, r.hiddenPotentialScore);
    potenzialCache.set(liste, m);
  }
  return m;
}

const einsatzCache = new WeakMap<object, Map<string, number>>();

/** Einsaetze (Spieltage mit Einsatz, ganze Laufbahn) je Spieler aus dem Formstand (`playerFormState.appearances`); je Liste einmal gebaut. Wer keinen Eintrag hat, hat noch nie gespielt (0). */
export function einsaetzeKarte(gameState: Pick<Quelle, "playerFormState">): Map<string, number> {
  const liste = gameState.playerFormState ?? [];
  let m = einsatzCache.get(liste);
  if (!m) {
    m = new Map();
    for (const r of liste) if (typeof r.appearances === "number" && Number.isFinite(r.appearances)) m.set(r.playerId, Math.max(m.get(r.playerId) ?? 0, r.appearances));
    einsatzCache.set(liste, m);
  }
  return m;
}

/** Das Buch, wie es im Spielstand steht (ohne Buch: `null`). Es kann noch aus der Vorsaison stammen: `schreibeMarktwertBuchFort` rollt es beim ersten Spieltag der neuen Saison weiter und behaelt bis dahin den zuletzt gezeigten Wert. */
export function marktwertBuchVon(gameState: Pick<GameState, "seasonState">): MarktwertBuch | null {
  return ((gameState.seasonState as { marktwertBuch?: MarktwertBuch | null } | undefined)?.marktwertBuch ?? null) as MarktwertBuch | null;
}

/** Gezeigte Leistung (-1 bis +1, darueber weich) aus den Einheiten `y` der letzten vier Spieltage mit Einsatz im Trainingsverlauf der Saison; ohne Einsatz 0 (neutral). */
export const LEISTUNG_TAGE = 4;
export const LEISTUNG_SKALA = 2;
export function leistungVon(spieler: Pick<Player, "seasonTrainingAccumulator">, saisonId: string): number {
  const akku = spieler.seasonTrainingAccumulator;
  if (!akku || akku.seasonId !== saisonId) return 0;
  const werte: number[] = [];
  for (const e of akku.verlauf ?? []) {
    if (e.s !== "t" || !e.y) continue;
    const summe = Object.values(e.y).reduce((a, b) => a + b, 0);
    if (Object.keys(e.y).length > 0) werte.push(summe);
  }
  const letzte = werte.slice(-LEISTUNG_TAGE);
  if (letzte.length === 0) return 0;
  const mittel = letzte.reduce((a, b) => a + b, 0) / letzte.length;
  // keine harte Klammer (Fassung 2c): ueber +-1 bremst der Leistungsfaktor weich (Logarithmus), `weichUeberEins` im Kern.
  return mittel / LEISTUNG_SKALA;
}

export type MarktwertZerlegung = MwTeile & {
  /** Leistungswert (Basis). */
  lw: number;
  /** Alter, mit dem gerechnet wurde (gleitend), und Staerke, Luecke zum Potenzial. */
  alter: number | null;
  staerke: number | null;
  luecke: number;
};

/** Die Marktwert-Zahlen des Spielstands (mit unsicherem Potenzial die verdoppelte Wachstumstabelle). */
export function mwZahlenFuer(gameState: Quelle): MwZahlen {
  return potenzialUnsicherFuer(gameState as never) === "neu" ? MW_ZAHLEN_UNSICHER : MW_ZAHLEN;
}

/** Zielwert und die drei Faktoren eines Spielers (ohne Daempfung). Ohne Alter oder Attributbogen: Zukunft 1 (der Leistungswert traegt allein). */
export function marktwertZerlegungFuer(gameState: Quelle, spieler: Player, Z: MwZahlen = mwZahlenFuer(gameState), anker?: { g0: number | null; g1: number | null; anteil?: number }): MarktwertZerlegung {
  const lw = leistungswertFuer(spieler);
  const leistung = leistungVon(spieler, gameState.season.id);
  const staerke = staerkeVon(spieler);
  const alterBasis = alterVonSpieler(gameState as never, spieler.id);
  if (staerke == null || alterBasis == null || lw <= 0) {
    const teile = marktwertTeileFuer({ lw, alter: 26, rating: staerke ?? 50, marktLuecke: 0, leistung, ruf: RUF_NEUTRAL, lwVon: () => Math.max(1, lw) }, Z);
    return { ...teile, zukunft: 1, aufschlag: 1, ziel: lw * teile.leistung * teile.ruf, lw, alter: alterBasis, staerke, luecke: 0 };
  }
  const alter = alterBasis + (anker?.anteil ?? saisonAnteil(gameState));
  const pot = potenzialKarte(gameState).get(spieler.id);
  // ATTRIBUT-SKALA (21.12.): Potenzial steht auf der alten Skala, die Staerke wird dorthin zurueckgerechnet (ohne Stempel unveraendert).
  const wahreLuecke = pot == null ? 0 : Math.max(0, pot - gesamtwertAufAlteSkala(gameState as never, staerke));
  const hype01 = altersZufall(spieler.id, "mw", "hype");
  const marktLuecke = marktLueckeFuer({ alter, wahreLuecke, hype01 }, Z);
  const zeile = marktwertBuchVon(gameState)?.werte[spieler.id];
  const g1 = anker ? anker.g1 : zeile ? zeile[3] : null;
  const g0 = anker ? anker.g0 : zeile ? zeile[2] : null;
  const zuwachs = g1 != null && g0 != null ? g0 - g1 : null;
  const tempo = marktTempoFuer({ zuwachs, marktLuecke, alter }, Z === MW_ZAHLEN_UNSICHER ? MW_ZAHLEN : Z);
  // Zukunftsaufschlag (Stempel `marktwertAufschlag`, nur neue Spiele): Wunderkinder unter 24 mit grosser Potenzial-Luecke; nur der Marktwert, nie das Gehalt.
  // Mit Stempel `marktwertNebel` sieht der Markt davon nur den bekannten Teil (Einsaetze, gezeigte Leistung, Ruf); ohne ihn der volle Aufschlag wie bisher.
  const tage = Math.max(1, Math.floor(gameState.season.totalMatchdays ?? gameState.season.matchdayIds?.length ?? 10));
  const bekanntheit = marktwertNebelAktivFuer(gameState as never)
    ? bekanntheitFuer({ einsaetze: einsaetzeKarte(gameState).get(spieler.id) ?? 0, leistung, ruf: RUF_NEUTRAL, tage }, Z)
    : undefined;
  const aufschlag = marktwertAufschlagAktivFuer(gameState as never) ? aufschlagFaktorFuer({ alter, rating: staerke, wahreLuecke, hype01, bekanntheit }, Z) : 1;
  const teile = marktwertTeileFuer({ lw, alter, rating: staerke, marktLuecke, tempo, leistung, ruf: RUF_NEUTRAL, lwVon: lwKurveVon(gameState), aufschlag }, Z);
  return { ...teile, lw, alter, staerke, luecke: marktLuecke };
}

/**
 * DER MARKTWERT (EINE Abfrage fuer jeden Preis-Leser). `alt` = Leistungswert. `neu` = gezeigter Wert aus dem Buch, ohne Buchzeile der Zielwert (Spielstart, Draft, neue Spieler).
 * Immer endlich und >= 0.
 */
export function marktwertFuer(gameState: Quelle | null | undefined, spieler: Player | null | undefined, matchdayId?: string | null): number {
  if (!spieler) return 0;
  if (!gameState || !marktwertModellAktivFuer(gameState as never, matchdayId)) return leistungswertFuer(spieler);
  const zeile = marktwertBuchVon(gameState)?.werte[spieler.id];
  if (zeile && Number.isFinite(zeile[0])) return Math.max(0, zeile[0]);
  const rechne = () => {
    const z = marktwertZerlegungFuer(gameState, spieler).ziel;
    return Number.isFinite(z) ? Math.max(0, z) : leistungswertFuer(spieler);
  };
  if (zielwertSpeicher) return gemerktUeberStaende(zielwertSpeicher, gameState, spieler, rechne);
  return preisMerkerAktiv() ? gemerktJe("marktwert-ziel", gameState, spieler, rechne) : rechne();
}

/**
 * ZIELWERT-SPEICHER UEBER MEHRERE STAENDE (KI-Picks im Draft): jeder Pick erzeugt neue Spielstand-Objekte, aber nichts, woraus der Zielwert
 * entsteht. Gemerkt wird je Spieler-Objekt, und nur solange die uebrigen Eingaben gleich sind. Die Regel-Stempel stehen nicht darin: sie
 * wechseln nur mit der Saison, und der Block ist ein synchroner Lauf auf einem geladenen Spielstand.
 */
type ZielwertEingaben = Pick<Quelle, "playerLifecycle" | "playerPotential" | "playerFormState" | "season"> & { welt: object; results: unknown; buch: MarktwertBuch | null };
type ZielwertZeile = { eingaben: ZielwertEingaben; wert: number };
type WeltMarke = { liste: Player[]; boegen: unknown[]; werte: unknown[]; marke: object };
export type ZielwertSpeicher = { zeilen: WeakMap<Player, ZielwertZeile>; welt: WeltMarke | null };
let zielwertSpeicher: ZielwertSpeicher | null = null;

/** Für einen Lauf, der zwischen zwei Blöcken Luft holt (Draft vorrechnen) und seinen Speicher behält. */
export function neuerZielwertSpeicher(): ZielwertSpeicher {
  return { zeilen: new WeakMap(), welt: null };
}

/**
 * Die Welt-Kurve (`lwKurveVon`) haengt an Attributbogen und Leistungswert aller Spieler. Ein Kauf erzeugt eine neue Spielerliste (Trainingsvorgaben
 * des Gekauften), an beidem aber nichts: dann bleibt die Marke dieselbe.
 */
function weltMarke(speicher: NonNullable<typeof zielwertSpeicher>, liste: Player[]): object {
  const alt = speicher.welt;
  if (alt?.liste === liste) return alt.marke;
  const gleich = alt != null && alt.liste.length === liste.length && liste.every((p, i) => p.attributeSheetStats === alt.boegen[i] && p.marketValue === alt.werte[i]);
  speicher.welt = { liste, boegen: liste.map((p) => p.attributeSheetStats), werte: liste.map((p) => p.marketValue), marke: gleich ? alt.marke : {} };
  return speicher.welt.marke;
}

function gemerktUeberStaende(speicher: NonNullable<typeof zielwertSpeicher>, g: Quelle, spieler: Player, rechne: () => number): number {
  const welt = weltMarke(speicher, g.players);
  const results = g.seasonState?.matchdayResults;
  const buch = marktwertBuchVon(g);
  const zeile = speicher.zeilen.get(spieler);
  const e = zeile?.eingaben;
  if (e && e.welt === welt && e.playerLifecycle === g.playerLifecycle && e.playerPotential === g.playerPotential && e.playerFormState === g.playerFormState && e.season === g.season && e.results === results && e.buch === buch) return zeile!.wert;
  const wert = rechne();
  speicher.zeilen.set(spieler, { eingaben: { welt, playerLifecycle: g.playerLifecycle, playerPotential: g.playerPotential, playerFormState: g.playerFormState, season: g.season, results, buch }, wert });
  return wert;
}

/** `ablauf` muss synchron sein. */
export function mitZielwertSpeicher<T>(ablauf: () => T, speicher: ZielwertSpeicher = neuerZielwertSpeicher()): T {
  if (zielwertSpeicher) return ablauf();
  zielwertSpeicher = speicher;
  try {
    return ablauf();
  } finally {
    zielwertSpeicher = null;
  }
}

/** Wie `marktwertFuer`, aber mit der Spieler-Kennung (sucht den Spieler im Spielstand; fehlt er: 0). */
export function marktwertFuerId(gameState: Quelle | null | undefined, playerId: string, matchdayId?: string | null): number {
  const spieler = gameState?.players.find((p) => p.id === playerId);
  return marktwertFuer(gameState, spieler, matchdayId);
}

/** Auf zwei Stellen gerundet (Buch klein halten). */
const r2 = (x: number) => Math.round(x * 100) / 100;

/** Eine Verletzung ab so vielen Spieltagen Ausfall zaehlt als schwer (Ereignis im Marktwert). */
export const SCHWERE_VERLETZUNG_TAGE = 2;

/**
 * EREIGNISSE EINES SPIELTAGS (Papier Abschnitt 6 „Wann der Marktwert sich bewegt“): wer in diesem Spieltag den Verein gewechselt hat (Kauf, Verkauf, Vertragsende in der
 * Transfer-Historie dieses Spieltags) oder sich schwer verletzt hat (Ausfall ab `SCHWERE_VERLETZUNG_TAGE` Spieltagen), geht mit dem Sprung (halbe Luecke) statt der Daempfung.
 * Talentsprung und Einbruch erkennt das Buch selbst (`sprungSchwelle`); Medaille, Rekord und Titel kommen mit dem Ruf (M7).
 */
export function ereignisseDesSpieltags(gameState: Pick<GameState, "season" | "seasonState" | "transferHistory">, matchdayId: string): Set<string> {
  const ids = new Set<string>();
  for (const t of gameState.transferHistory ?? []) {
    if (t.matchdayId === matchdayId && (t.transferType === "buy" || t.transferType === "sell")) ids.add(t.playerId);
  }
  // Verletzung nur mit Stempel `marktwertVerletzung` neu. Die Dauer steht im Verletzungs-Ereignis selbst, nicht in der Kennung.
  if (marktwertVerletzungFuer(gameState as never, matchdayId) !== "neu") return ids;
  for (const e of gameState.seasonState?.injuryEvents ?? []) {
    if (e.result !== "injured" || e.matchdayId !== matchdayId || e.seasonId !== gameState.season.id) continue;
    if ((e.unavailableForMatchdays ?? 1) >= SCHWERE_VERLETZUNG_TAGE) ids.add(e.playerId);
  }
  return ids;
}

/**
 * FORTSCHREIBUNG JE SPIELTAG (M2): bei Stempel `neu` geht der gezeigte Marktwert jedes Spielers um 20 % der Luecke auf den Zielwert zu, bei einem Ereignis (Talentsprung, Wechsel,
 * schwere Verletzung) um die Haelfte; das Alter gleitet mit dem Saisonanteil. Je Spieltag genau einmal (`letzter`), rein, idempotent, ohne Stempel `neu` dieselbe Referenz.
 * Zu Beginn einer neuen Saison wandern die Staerke-Anker (`g0` -> `g1`).
 */
export function schreibeMarktwertBuchFort<T extends Quelle>(gameState: T, matchdayId: string, ereignisIds?: ReadonlySet<string>, Z: MwZahlen = MW_ZAHLEN): T {
  if (!gameState?.seasonState || !marktwertModellAktivFuer(gameState as never, matchdayId)) return gameState;
  const buch = marktwertBuchVon(gameState);
  if (buch && buch.saison === gameState.season.id && buch.letzter === matchdayId) return gameState;
  const neueSaison = !buch || buch.saison !== gameState.season.id;
  const anteil = saisonAnteil(gameState);
  const werte: Record<string, MwBuchZeile> = {};
  // Verlauf je Spieltag nur für Kaderspieler; frühere Saisons behalten nur ihren Endwert im Archiv, deshalb beginnt er je Saison neu.
  const nr = spieltagNummer_(matchdayId);
  const imKader = new Set(nr != null ? (gameState.rosters ?? []).map((r) => r.playerId) : []);
  const altTage = neueSaison ? [] : (buch?.tage ?? []);
  const verlauf: Record<string, number[]> = {};
  for (const p of gameState.players) {
    const lw = leistungswertFuer(p);
    if (lw <= 0) continue;
    const alt = buch?.werte[p.id];
    const staerke = staerkeVon(p);
    const g0 = neueSaison ? (staerke ?? alt?.[2] ?? 0) : (alt?.[2] ?? staerke ?? 0);
    const g1 = neueSaison ? (alt ? alt[2] : null) : (alt ? alt[3] : null);
    const ziel = marktwertZerlegungFuer(gameState, p, Z, { g0, g1, anteil }).ziel;
    const ereignis = ereignisIds?.has(p.id) || (alt != null && alt[0] > 0 && Math.abs(ziel / alt[0] - 1) >= Z.sprungSchwelle);
    const gezeigt = alt ? gedaempft(alt[0], ziel, ereignis ? Z.sprung : Z.daempfung) : ziel;
    werte[p.id] = [r2(gezeigt), r2(ziel), r2(g0), g1 == null ? null : r2(g1)];
    if (imKader.has(p.id)) verlauf[p.id] = [...(neueSaison ? [] : (buch?.verlauf?.[p.id] ?? [])), Math.round(gezeigt * 10) / 10];
  }
  const neu: MarktwertBuch = { saison: gameState.season.id, tag: (neueSaison ? 0 : buch!.tag) + 1, letzter: matchdayId, werte, tage: nr != null ? [...altTage, nr] : altTage, verlauf };
  return { ...gameState, seasonState: { ...gameState.seasonState, marktwertBuch: neu } } as T;
}

/**
 * PREIS-LESER (M4): der Marktwert, wenn der Stempel `neu` gilt, sonst `null` (dann rechnet der Aufrufer wie bisher mit dem Wert aus dem Vertrag `resolvePlayerEconomyContract`).
 * So bleibt der alte Weg bit-gleich und der neue Weg hat EINE Quelle.
 */
export function marktwertUeberschreibung(gameState: Quelle | null | undefined, spieler: Player | null | undefined, matchdayId?: string | null): number | null {
  if (!gameState || !spieler || !marktwertModellAktivFuer(gameState as never, matchdayId)) return null;
  return marktwertFuer(gameState, spieler, matchdayId);
}

/**
 * DRAFT- UND KI-PREIS (M9): der Preis eines Spielers als Zahl. Im neuen Modell der Marktwert, sonst der Wert wie bisher (`marketValue`, ersatzweise `displayMarketValue`).
 * Ohne Spielstand (oder ohne Stempel) immer der alte Weg, bit-gleich.
 */
export function preisWertFuer(gameState: Quelle | null | undefined, spieler: Pick<Player, "marketValue" | "displayMarketValue"> & Partial<Player>): number {
  const mw = marktwertUeberschreibung(gameState, spieler as Player);
  return mw ?? Math.max(0, spieler.marketValue ?? spieler.displayMarketValue ?? 0);
}

/** Der Wirtschafts-Vertrag eines Spielers mit dem Marktwert als `marketValue` (nur wenn `neu` gilt); Gehalt und alles andere im Vertrag bleiben unveraendert (Leistungswert). */
export function preisVertragFuer(gameState: Quelle | null | undefined, spieler: Player | null | undefined, rosterEntry?: Parameters<typeof resolvePlayerEconomyContract>[0]["rosterEntry"]): ReturnType<typeof resolvePlayerEconomyContract> {
  const vertrag = resolvePlayerEconomyContract({ player: spieler ?? null, rosterEntry });
  const mw = marktwertUeberschreibung(gameState, spieler);
  return mw == null ? vertrag : { ...vertrag, marketValue: mw };
}
