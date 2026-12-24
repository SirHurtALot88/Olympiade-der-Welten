/**
 * BEHANDLUNG (rein): wer im Team einen Behandlungsplatz belegt, was er kostet und wie schnell er heilt. Buchung, KI und Anzeige fragen dieselben Funktionen.
 *
 * Ohne Stempel `leidenBehandlung` (Stand 23.12.): die Reha-Plätze füllen sich von selbst und kosten nichts (`behandlungsPlan`).
 * Mit Stempel (24.12.): behandelt wird nur, wer dafür gewählt ist; die Plätze stellen Reha-Zentrum und passender Spezialtrakt, der Preis je
 * Spieltag ist ein Anteil vom Tagesgehalt und sinkt mit der Gebäudestufe.
 */
import type { GameState, Player, PlayerLeidenRecord } from "@/lib/data/olyDataTypes";
import { SPECIALIST_WING_VARIANTS, type SpecialistWingVariant } from "@/lib/facilities/facility-catalog";
import { getFacilityLevel, getTeamFacilityState, normalizeSpecialistVariant } from "@/lib/facilities/facility-effects";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { kaderJahresgehaltAmSpieltag, spieltageDerSaison } from "@/lib/finance/finanzen-je-spieltag";
import { buildTeamControlSettingsMap } from "@/lib/foundation/team-control-settings";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import type { LeidenId } from "./leiden-icons";
import {
  BEHANDLUNGS_PLAETZE,
  BEHANDLUNG_ANTEIL_REHA,
  BEHANDLUNG_ANTEIL_SPEZ,
  HEILUNG_KOERPER_JE_STUFE,
  HEILUNG_SCHONEN,
  HEILUNG_SEELE_JE_STUFE,
  KI_BEHANDLUNG_KASSE_FAKTOR,
  PSYCHOLOGISCHER_DIENST_AB,
  SPEZ_BEHANDELT,
  SPEZ_BEHANDLUNG_AB,
  SPEZ_PLAETZE,
  leidenArt,
} from "./leiden-tabelle";

export function rehaStufeVon(gameState: GameState, teamId: string): number {
  return Math.max(0, Math.min(5, Math.floor(getFacilityLevel(getTeamFacilityState(gameState, teamId), "recovery_center"))));
}

export function spezialtraktVon(gameState: GameState, teamId: string): { variante: SpecialistWingVariant; stufe: number } {
  const gebaeude = getTeamFacilityState(gameState, teamId);
  return {
    variante: normalizeSpecialistVariant(gebaeude.facilities.specialist_wing?.activeVariant),
    stufe: Math.max(0, Math.min(5, Math.floor(getFacilityLevel(gebaeude, "specialist_wing")))),
  };
}

export const behandlungsSchluessel = (playerId: string, leidenId: string) => `${playerId}|${leidenId}`;

type Kranker = Pick<Player, "id" | "leiden">;
type Fall = { playerId: string; l: PlayerLeidenRecord };

const schwersteZuerst = (a: Fall, b: Fall) =>
  b.l.stufe - a.l.stufe || (b.l.rest ?? 0) - (a.l.rest ?? 0) || behandlungsSchluessel(a.playerId, a.l.id).localeCompare(behandlungsSchluessel(b.playerId, b.l.id));

/** Heilt das Leiden überhaupt (nicht chronisch, nicht schon bleibende Folge)? Nur dann gibt es etwas zu behandeln. */
export const istBehandelbar = (l: PlayerLeidenRecord) => !l.bleibt && l.rest != null;

/**
 * STAND OHNE WAHL (23.12.): die schwersten Fälle zuerst, bei Gleichstand der ältere. Kopf und Umgang brauchen den Psychologischen Dienst
 * (ab Reha-Stufe 3). Chronische Fälle belegen keinen Platz (sie heilen nicht). Gilt auch für die Auslandsklubs.
 */
export function behandlungsPlan(spieler: ReadonlyArray<Kranker>, rehaStufe: number): Set<string> {
  const faelle = spieler
    .flatMap((p) => (p.leiden ?? []).filter(istBehandelbar).map((l) => ({ playerId: p.id, l })))
    .filter(({ l }) => leidenArt(l.id) === "koerper" || rehaStufe >= PSYCHOLOGISCHER_DIENST_AB)
    .sort(schwersteZuerst);
  return new Set(faelle.slice(0, BEHANDLUNGS_PLAETZE[rehaStufe] ?? 0).map(({ playerId, l }) => behandlungsSchluessel(playerId, l.id)));
}

/* ---- Mit Wahl (Stempel `leidenBehandlung`) ------------------------------------------------------------------------ */

export type BehandlungsGebaeude = { reha: number; spez: { variante: SpecialistWingVariant; stufe: number } };

export const behandlungsGebaeude = (gameState: GameState, teamId: string): BehandlungsGebaeude => ({
  reha: rehaStufeVon(gameState, teamId),
  spez: spezialtraktVon(gameState, teamId),
});

export type BehandlungsOrt = {
  ort: "reha" | "spez";
  /** Stufe des Gebäudes, das den Platz stellt (bestimmt den Preis). */
  stufe: number;
  /** Höchste passende Stufe (bestimmt das Tempo). */
  tempoStufe: number;
  /** Preis je Spieltag als Anteil vom Tagesgehalt. */
  anteil: number;
};

export const ortName = (ort: BehandlungsOrt, gebaeude: BehandlungsGebaeude): string =>
  ort.ort === "spez" ? `Spezialtrakt (${SPECIALIST_WING_VARIANTS[gebaeude.spez.variante].label}) Stufe ${ort.stufe}` : `Reha-Zentrum Stufe ${ort.stufe}`;

/** Wo dieses Leiden behandelt werden kann, günstigster Ort zuerst (ohne Blick auf freie Plätze). */
export function moeglicheOrte(id: LeidenId, gebaeude: BehandlungsGebaeude): BehandlungsOrt[] {
  const rehaGeht = gebaeude.reha >= 1 && (leidenArt(id) === "koerper" || gebaeude.reha >= PSYCHOLOGISCHER_DIENST_AB);
  const spezGeht = gebaeude.spez.stufe >= SPEZ_BEHANDLUNG_AB && SPEZ_BEHANDELT[gebaeude.spez.variante].includes(id);
  const tempoStufe = Math.max(rehaGeht ? gebaeude.reha : 0, spezGeht ? gebaeude.spez.stufe : 0);
  const orte: BehandlungsOrt[] = [];
  if (spezGeht) orte.push({ ort: "spez", stufe: gebaeude.spez.stufe, tempoStufe, anteil: BEHANDLUNG_ANTEIL_SPEZ[gebaeude.spez.stufe]! });
  if (rehaGeht) orte.push({ ort: "reha", stufe: gebaeude.reha, tempoStufe, anteil: BEHANDLUNG_ANTEIL_REHA[gebaeude.reha]! });
  return orte.sort((a, b) => a.anteil - b.anteil);
}

/** Heilungsschritt je Spieltag (1 = ohne Behandlung und ohne Schonen). Buchung und Anzeige rechnen hiermit. */
export function heilungsSchritt(id: LeidenId, ort: Pick<BehandlungsOrt, "tempoStufe"> | null, schont: boolean): number {
  let schritt = 1;
  if (ort) {
    schritt *= leidenArt(id) === "koerper" ? 1 + HEILUNG_KOERPER_JE_STUFE * ort.tempoStufe : 1 + HEILUNG_SEELE_JE_STUFE * Math.max(1, ort.tempoStufe - PSYCHOLOGISCHER_DIENST_AB + 1);
  }
  if (schont) schritt *= HEILUNG_SCHONEN;
  return schritt;
}

/** Geschätzte Spieltage bis zur Heilung; `null` = ohne Behandlung heilt nur die Hälfte. */
export function geschaetzteSpieltage(l: PlayerLeidenRecord, ort: Pick<BehandlungsOrt, "tempoStufe"> | null, schont: boolean): number | null {
  if (!istBehandelbar(l)) return null;
  if (!ort && l.start >= 2) return null;
  return Math.max(1, Math.ceil(l.rest! / heilungsSchritt(l.id, ort, schont) - 1e-9));
}

/** Ist diese Wahl für das Team, bei dem der Spieler heute ist, eingeschaltet? */
export const istGewaehlt = (l: PlayerLeidenRecord, teamId: string) => l.behandlung?.an === true && l.behandlung.teamId === teamId;

/** Platzvergabe für die gewählten Fälle: schwerste zuerst, je Fall der günstigste Ort mit freiem Platz. */
export function behandlungsBelegung(spieler: ReadonlyArray<Kranker>, teamId: string, gebaeude: BehandlungsGebaeude): Map<string, BehandlungsOrt> {
  const frei = { reha: BEHANDLUNGS_PLAETZE[gebaeude.reha] ?? 0, spez: SPEZ_PLAETZE[gebaeude.spez.stufe] ?? 0 };
  const faelle = spieler.flatMap((p) => (p.leiden ?? []).filter((l) => istBehandelbar(l) && istGewaehlt(l, teamId)).map((l) => ({ playerId: p.id, l }))).sort(schwersteZuerst);
  const belegt = new Map<string, BehandlungsOrt>();
  for (const { playerId, l } of faelle) {
    const ort = moeglicheOrte(l.id, gebaeude).find((o) => frei[o.ort] > 0);
    if (!ort) continue;
    frei[ort.ort] -= 1;
    belegt.set(behandlungsSchluessel(playerId, l.id), ort);
  }
  return belegt;
}

/** Jahresgehalt des Spielers bei diesem Team, geteilt durch die Spieltage. */
export function tagesgehalt(gameState: GameState, teamId: string, player: Player): number {
  const eintrag = gameState.rosters.find((r) => r.playerId === player.id && r.teamId === teamId) ?? null;
  const jahr = resolvePlayerEconomyContract({ player, rosterEntry: eintrag }).salary ?? 0;
  return jahr / Math.max(1, spieltageDerSaison(gameState));
}

export const behandlungsPreis = (gameState: GameState, teamId: string, player: Player, ort: BehandlungsOrt) => tagesgehalt(gameState, teamId, player) * ort.anteil;

/** So viel bleibt immer in der Kasse liegen: ein Spieltagsgehalt des Kaders. Damit rutscht der Klub durch Behandlungen nie ins Minus. */
export const behandlungsPuffer = (gameState: GameState, teamId: string) => kaderJahresgehaltAmSpieltag(gameState, teamId, null) / Math.max(1, spieltageDerSaison(gameState));

const kasseVon = (gameState: GameState, teamId: string) => gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0;

export type BezahlteBehandlung = { orte: Map<string, BehandlungsOrt>; pausiert: Set<string>; summe: number };

/** Belegung, davon nur was die Kasse trägt (schwerste zuerst). `orte` = wirklich behandelt und bezahlt. */
export function bezahlteBehandlung(gameState: GameState, teamId: string, spieler: ReadonlyArray<Player>): BezahlteBehandlung {
  const belegt = behandlungsBelegung(spieler, teamId, behandlungsGebaeude(gameState, teamId));
  const orte = new Map<string, BehandlungsOrt>();
  const pausiert = new Set<string>();
  let summe = 0;
  if (!belegt.size) return { orte, pausiert, summe };
  const spielraum = kasseVon(gameState, teamId) - behandlungsPuffer(gameState, teamId);
  const vonId = new Map(spieler.map((p) => [p.id, p] as const));
  for (const [schluessel, ort] of belegt) {
    const preis = behandlungsPreis(gameState, teamId, vonId.get(schluessel.split("|")[0]!)!, ort);
    if (summe + preis > spielraum) {
      pausiert.add(schluessel);
      continue;
    }
    summe += preis;
    orte.set(schluessel, ort);
  }
  return { orte, pausiert, summe };
}

/** Entscheidet für dieses Team die KI? (KI-Klub, oder ein Mensch hat „Training und Entwicklung“ abgegeben.) */
export function kiBehandelt(gameState: GameState, teamId: string): boolean {
  const settings = buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings)[teamId];
  return !settings || settings.controlMode !== "manual" || isBereichDelegiert(settings, "training");
}

/**
 * KI-ENTSCHEIDUNG nach Kasse und Wert: behandelt werden mittlere und schwere Fälle und leichte bei den teureren Spielern (ab Median-Gehalt),
 * solange die Kasse das Doppelte der erwarteten Gesamtkosten trägt. Was ein Mensch selbst gesetzt hat, bleibt stehen.
 */
export function kiBehandlungsWahl(gameState: GameState, teamId: string, spieler: ReadonlyArray<Player>): Map<string, boolean> {
  const gebaeude = behandlungsGebaeude(gameState, teamId);
  const gehaelter = gameState.rosters
    .filter((r) => r.teamId === teamId)
    .map((r) => r.salary ?? 0)
    .sort((a, b) => a - b);
  const median = gehaelter[Math.floor(gehaelter.length / 2)] ?? 0;
  let budget = kasseVon(gameState, teamId) - behandlungsPuffer(gameState, teamId);
  const faelle = spieler
    .flatMap((p) => (p.leiden ?? []).filter(istBehandelbar).map((l) => ({ playerId: p.id, l, p, tag: tagesgehalt(gameState, teamId, p) })))
    .sort((a, b) => b.l.stufe - a.l.stufe || b.tag - a.tag || behandlungsSchluessel(a.playerId, a.l.id).localeCompare(behandlungsSchluessel(b.playerId, b.l.id)));
  const wahl = new Map<string, boolean>();
  const frei = { reha: BEHANDLUNGS_PLAETZE[gebaeude.reha] ?? 0, spez: SPEZ_PLAETZE[gebaeude.spez.stufe] ?? 0 };
  for (const { playerId, l, p, tag } of faelle) {
    if (l.behandlung?.von === "mensch" && l.behandlung.teamId === teamId) continue;
    const ort = moeglicheOrte(l.id, gebaeude).find((o) => frei[o.ort] > 0);
    const wertvoll = l.stufe >= 2 || tag * spieltageDerSaison(gameState) >= median;
    const kosten = ort ? tag * ort.anteil * (geschaetzteSpieltage(l, ort, p.trainingMode === "leicht") ?? 0) : 0;
    const an = Boolean(ort && wertvoll && budget >= kosten * KI_BEHANDLUNG_KASSE_FAKTOR);
    if (an) {
      frei[ort!.ort] -= 1;
      budget -= kosten;
    }
    wahl.set(behandlungsSchluessel(playerId, l.id), an);
  }
  return wahl;
}
