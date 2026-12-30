/**
 * ENTWICKLUNG NEU6, JE SPIELTAG (Scheibe A2): bindet die Zahlen aus `entwicklung-alter.ts` an Spielstand und Spieler.
 *
 * Gilt nur beim Stempel `entwicklungsRegel = "neu6"`, `"neu7"` oder `"neu8"` UND wenn der Spieler einen Lebenslauf hat (Stempel `alterRegel`); sonst liefert jede Funktion `null`
 * bzw. nichts, und alles rechnet wie "neu5". Alle Zahlen einer Saison haengen am Stand ZU SAISONBEGINN (`seasonTrainingAccumulator.startAttribute`), nicht am
 * laufenden Stand: der Saison-Betrag ist fuer jeden Spieltag derselbe, gebucht, Vorschau und Prognose rechnen damit dasselbe.
 */
import { ABSCHIED_TEIL, KARRIERE_ALTER_VERDECKT } from "@/lib/alter/abschiedssaison-kern";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import type { GameState, Player, PlayerGeneratorAttributeName } from "@/lib/data/olyDataTypes";
import { alterVonSpieler, lebenslaufFuerSpieler, volkWerteFuer } from "@/lib/alter/lebenslauf";
import { entwicklungAlterNeu6Fuer, entwicklungAlterStufeFuer } from "@/lib/resolve/entwicklung-regel";
import { attributSkalaFaktorFuer, gesamtwertAufAlteSkala } from "@/lib/resolve/attribut-skala";
import { freundschaftsEinsatz } from "@/lib/klub/klub-spiel";
import { entfaltungEinsatzFuer } from "@/lib/resolve/entfaltung-einsatz";
import { ohneVerletzungsAbzug } from "@/lib/verletzung/verletzungs-abzug";
import { wachstumsBremseAktivFuer } from "@/lib/resolve/wachstums-bremse";
import { WACHSTUMS_QUELLEN } from "@/lib/training/wachstums-kurve";
import { resolvePlayerPotentialRecordForProgression } from "@/lib/scouting/player-potential-ceiling-service";
import {
  ALTERSABBAU_BODEN,
  altersAbbauSaisonNetto,
  altersAbbauStreuung,
  altersZufall,
  DECKEL_NACH_ALTER,
  einsatzFaktor,
  einsatzQuote,
  entfaltungSaisonNetto,
  gesamtwertAusAttributen,
  verteileAltersAbbau,
  verteileEntfaltung,
  WELT_GRUND_NEU8,
} from "@/lib/training/entwicklung-alter";
import { PROGRESSION_ATTRIBUTE_ORDER } from "@/lib/training/class-progression-config";
import { resolveSeasonTotalMatchdaysForProgression } from "@/lib/training/organic-season-progression";

type Attribute = Partial<Record<PlayerGeneratorAttributeName, number>>;

export type AlterSaison = {
  alter: number;
  /** Entfaltung der Saison in Netto-Punkten (>= 0, nach Alters-Deckel). */
  entfaltung: number;
  /** Altersabbau der Saison in Netto-Punkten (>= 0, bis Boden -35). */
  abbau: number;
  /** Saison-Deckel dieses Spielers (40 / 30 / 20 nach Alter). */
  deckel: number;
  /** Steht der Spieler im Abbau (Abbaustart erreicht, Karriereende nicht ueberschritten)? */
  imAbbau: boolean;
  /** Stand zu Saisonbeginn (Basis der Rechnung). */
  start: Attribute;
};

function startStand(gameState: GameState, player: Player): Attribute | null {
  const stats = player.attributeSheetStats;
  const akku = player.seasonTrainingAccumulator;
  const start = akku && akku.seasonId === gameState.season.id ? akku.startAttribute : undefined;
  const quelle = (start ?? stats) as Attribute | undefined | null;
  if (!quelle) return null;
  const aus: Attribute = {};
  for (const a of PROGRESSION_ATTRIBUTE_ORDER) {
    const w = (quelle as Record<string, unknown>)[a] ?? (stats as Record<string, unknown> | undefined)?.[a];
    if (typeof w !== "number" || !Number.isFinite(w)) return null;
    aus[a] = w;
  }
  return aus;
}

/** Die Alters-Zahlen der Saison fuer einen Spieler; `null`, wenn "neu6" nicht gilt, der Lebenslauf fehlt oder der Attributbogen unvollstaendig ist. */
export function alterSaisonFuer(gameState: GameState, player: Player): AlterSaison | null {
  if (!entwicklungAlterNeu6Fuer(gameState)) return null;
  const lb = lebenslaufFuerSpieler(gameState, player.id);
  const alter = alterVonSpieler(gameState, player.id);
  const start = startStand(gameState, player);
  if (!lb || alter == null || !start) {
    return null;
  }
  const record = resolvePlayerPotentialRecordForProgression({ gameState, player });
  // ATTRIBUT-SKALA (21.12.): der Gesamtwert aus den (gestreckten) Attributen wird auf die alte Skala zurueckgerechnet, auf der das Potenzial steht; die Netto-Punkte der Zwoelf wachsen mit dem Faktor.
  const gesamtwert = gesamtwertAufAlteSkala(gameState, gesamtwertAusAttributen(ohneVerletzungsAbzug(start, player)));
  const faktor = attributSkalaFaktorFuer(gameState);
  const potenzial = typeof record?.hiddenPotentialScore === "number" ? record.hiddenPotentialScore : gesamtwert;
  const stufe = entwicklungAlterStufeFuer(gameState) ?? "neu6";
  const entfaltung = faktor * entfaltungSaisonNetto({ alter, entwicklung: lb.entwicklung, verlauf: lb.verlauf, luecke: Math.max(0, potenzial - gesamtwert), potenzial, stufe });
  // ABSCHIEDSSAISON: der Abbau haengt nicht mehr am verdeckten Karriereende-Alter (der Browser kennt es nicht, und ein Ende des Abbaus verriete es).
  const karriereEnde = menschenTeilAktiv(gameState, ABSCHIED_TEIL) ? KARRIERE_ALTER_VERDECKT : lb.karriereEnde;
  const abbau = faktor * altersAbbauSaisonNetto({
    alter,
    abbauStart: lb.abbauStart,
    karriereEnde,
    tempo: lb.abbauTempo,
    volkVersatz: volkWerteFuer(gameState, player.id).start,
    gesamtwert,
    streuung: altersAbbauStreuung(altersZufall(player.id, gameState.season.id, "abbau")),
    stufe,
  });
  const ergebnis: AlterSaison = {
    alter,
    entfaltung,
    abbau,
    deckel: DECKEL_NACH_ALTER(alter, stufe) * faktor,
    imAbbau: alter >= lb.abbauStart && alter <= karriereEnde,
    start,
  };
  return ergebnis;
}

/** Saison-Deckel nach Alter (40 / 30 / 20) aus dem Lebenslauf allein (ohne Attribute); `null`, wenn "neu6" nicht gilt oder der Lebenslauf fehlt. */
export function deckelNachAlterFuer(gameState: GameState, playerId: string): number | null {
  if (!entwicklungAlterNeu6Fuer(gameState)) return null;
  const alter = alterVonSpieler(gameState, playerId);
  return alter == null ? null : DECKEL_NACH_ALTER(alter, entwicklungAlterStufeFuer(gameState) ?? "neu6");
}

/** Boden des Saison-Minus fuer Spieler im Abbau (-35); sonst `null` (dann gilt die weiche Bremse von "neu5"). */
export function abbauBodenFuerSpieler(gameState: GameState, player: Player): number | null {
  const s = alterSaisonFuer(gameState, player);
  return s?.imAbbau ? ALTERSABBAU_BODEN * attributSkalaFaktorFuer(gameState) : null;
}

/**
 * Einsatzquote der Saison bis jetzt (Stempel `entfaltungEinsatz`): Spieltage mit Einsatz (`y` im Trainingsverlauf) / trainierte Spieltage, ohne den Spieltag, der gerade gebucht wird
 * und ohne halb gebuchte Tage (`o`). Gezeigt = gebucht: Buchung, Vorschau und Prognose lesen denselben Verlauf. `null`, wenn die Regel nicht gilt.
 */
export function einsatzQuoteFuer(gameState: GameState, player: Player, spieltagId?: string | null): number | null {
  if (entfaltungEinsatzFuer(gameState, spieltagId) !== "neu") return null;
  const akku = player.seasonTrainingAccumulator;
  const verlauf = akku && akku.seasonId === gameState.season.id ? akku.verlauf ?? [] : [];
  let tage = 0;
  let einsaetze = 0;
  for (const e of verlauf) {
    if (e.s !== "t" || e.o || (spieltagId && e.m === spieltagId)) continue;
    tage += 1;
    if (e.y && Object.keys(e.y).length > 0) einsaetze += 1;
  }
  // Das Freundschaftsspiel (Stempel `klubAbmachungen`) zählt für junge Spieler wie ein Einsatz, nie über die trainierten Tage hinaus.
  return einsatzQuote(Math.min(tage, einsaetze + freundschaftsEinsatz(gameState, player.id)), tage);
}

/**
 * Entfaltung EINES Spieltags je Attribut (>= 0): Saison-Betrag / Spieltage, mal `modusFaktor` (Training: Hart > Mittel > Leicht), mal Einsatzfaktor (60 % fest, 40 % nach Einsatzquote,
 * nur mit Stempel `entfaltungEinsatz`), nach Luft zur Obergrenze verteilt.
 * `jetzt` = aktueller Stand, `deckel` = Obergrenze je Attribut, `schonZugewachsen` = Trainingszuwachs des Tages (nimmt Luft weg).
 */
export function entfaltungTag(input: { gameState: GameState; player: Player; modusFaktor: number; jetzt: Attribute; deckel: Attribute; schonZugewachsen?: Attribute; spieltagId?: string | null }): Attribute {
  const s = alterSaisonFuer(input.gameState, input.player);
  if (!s || s.entfaltung <= 0) return {};
  const tage = Math.max(1, resolveSeasonTotalMatchdaysForProgression(input.gameState));
  const wert: Attribute = {};
  for (const a of PROGRESSION_ATTRIBUTE_ORDER) wert[a] = (input.jetzt[a] ?? 0) + (input.schonZugewachsen?.[a] ?? 0);
  const quote = einsatzQuoteFuer(input.gameState, input.player, input.spieltagId);
  const einsatz = quote == null ? 1 : einsatzFaktor(quote);
  return verteileEntfaltung((s.entfaltung / tage) * input.modusFaktor * einsatz, wert, input.deckel);
}

/**
 * TALENT UND ALTER IM KADER (22.12., nur mit Stempel `wachstumsBremse`): ersetzt die Entfaltung des Tages. Gewichtet wird Entfaltung plus die Grundentwicklung nach der
 * Luecke zum Potenzial, die Spieler ohne Team bekommen (`weltGrundNetto`, ohne Zufall). Kaderspieler wachsen nie langsamer als ein gleich alter, gleich begabter Spieler
 * ohne Team: liegt das gewichtete Talent darunter, wird es angehoben (`WACHSTUMS_QUELLEN`). Die Wachstumskurve bremst beide danach gleich. `null` ohne Regel.
 */
export function kaderTalentTag(input: { gameState: GameState; player: Player; jetzt: Attribute; deckel: Attribute; training: Attribute; entfaltung: Attribute; spieltagId?: string | null }): Attribute | null {
  if (!wachstumsBremseAktivFuer(input.gameState, input.spieltagId ?? null) || entwicklungAlterStufeFuer(input.gameState) !== "neu8") return null;
  const s = alterSaisonFuer(input.gameState, input.player);
  if (!s) return null;
  const tage = Math.max(1, resolveSeasonTotalMatchdaysForProgression(input.gameState));
  const potenzial = resolvePlayerPotentialRecordForProgression({ gameState: input.gameState, player: input.player })?.hiddenPotentialScore;
  const luecke = typeof potenzial === "number" ? Math.max(0, potenzial - gesamtwertAufAlteSkala(input.gameState, gesamtwertAusAttributen(s.start))) : 0;
  const grund = (attributSkalaFaktorFuer(input.gameState) * (WELT_GRUND_NEU8.mittel + WELT_GRUND_NEU8.jeLuecke * luecke)) / tage;
  const summe = (w: Attribute) => Object.values(w).reduce((x: number, y) => x + (y ?? 0), 0);
  const ohneTeam = s.entfaltung / tage + grund;
  const menge = Math.max(WACHSTUMS_QUELLEN.talent * (summe(input.entfaltung) + grund), ohneTeam - WACHSTUMS_QUELLEN.bodenTraining * summe(input.training));
  const wert: Attribute = {};
  for (const a of PROGRESSION_ATTRIBUTE_ORDER) wert[a] = (input.jetzt[a] ?? 0) + (input.training[a] ?? 0);
  return verteileEntfaltung(menge, wert, input.deckel);
}

/** Altersabbau EINES Spieltags je Attribut (>= 0): Saison-Betrag / Spieltage, nach Koerper-Gewicht verteilt (Basis: aktueller Stand). */
export function altersAbbauTag(input: { gameState: GameState; player: Player; jetzt: Attribute }): Attribute {
  const s = alterSaisonFuer(input.gameState, input.player);
  if (!s || s.abbau <= 0) return {};
  const tage = Math.max(1, resolveSeasonTotalMatchdaysForProgression(input.gameState));
  return verteileAltersAbbau(s.abbau / tage, input.jetzt, entwicklungAlterStufeFuer(input.gameState) ?? "neu6");
}
