/**
 * SPIELER-FORDERUNGEN im Spielergespraech (S8, 21.12., Stempel `verhandlungKlauseln`, Doku `docs/regeln/verhandlung-klauseln.md`).
 *
 * Chris 21.12.: Startbedingungen je Spieler wie im Football Manager. Ein Spieler, dessen Herkunft staerker ist (Liga 1 nach Liga 2, ohne Liga-Split: viel staerkerer Kader),
 * fordert manchmal eine AUSSTIEGSKLAUSEL; ein anderer will eine EINSATZPRAEMIE (je Einsatz in den ersten 10). Jeder Spieler hat eigene Vorlieben (Traits), nie beides zugleich.
 *
 * - Gewaehrt der Kaeufer die Forderung, wird der Spieler billiger (Gehaltsfaktor unter 1). Lehnt er sie ab, wird der Spieler teurer (Aufschlag, beim Spieler gestreut).
 * - Ausstiegsklausel: bietet spaeter ein Klub mindestens den Klauselbetrag (alles sofort), wechselt der Spieler OHNE Verhandlung mit dem Verkaeufer (`legeAngebotAn`).
 * - Einsatzpraemie: der Kaeufer zahlt dem Spieler je Einsatz einen Betrag (Buchung ueber `registriereEinsatzPraemie`, Kontobuch `einsatz_praemie`).
 *
 * Alle Zahlen sind Vorschlaege (`SPIELER_KLAUSELN`), ungemessen. Die Forderung ist deterministisch (Hash aus Spieler, Kaeufer, Saison): dieselbe Frage gibt dieselbe Antwort.
 */
import type { GameState, Player, RosterEntry } from "@/lib/data/olyDataTypes";
import { registriereEinsatzPraemie } from "@/lib/finance/klauseln-buchung";
import { abloeseSaisonNr } from "@/lib/finance/abloese-raten";
import { hash01 } from "@/lib/market/angebot-verhandlung";
import { traitsVon } from "@/lib/market/kaderrolle";
import { getPlayerRosterStrength } from "@/lib/morale/player-morale-service";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";

/** Stellschrauben (Vorschlaege). */
export const SPIELER_KLAUSELN = {
  /** Grundchance, dass ein Spieler staerkerer Herkunft eine Ausstiegsklausel will; dazu Zuschlag bei ehrgeizigen Typen. */
  ausstiegChance: 0.35,
  ausstiegTraitPlus: 0.5,
  /** Grundchance auf eine Einsatzpraemie; dazu Zuschlag bei Soeldner, Fleissigen, Besessenen. */
  praemieChance: 0.25,
  praemieTraitPlus: 0.5,
  /** Klauselbetrag = so oft sein Marktwert bei der Unterschrift (auf 0,5 C gerundet), Laufzeit in Saisons. */
  ausstiegVielfaches: 1.5,
  ausstiegSaisons: 3,
  /** Einsatzpraemie: Einsaetze (je Disziplin) und Anteil seines Jahresgehalts je Einsatz, mindestens. */
  praemieEinsaetze: 10,
  praemieAnteil: 0.005,
  praemieMin: 0.05,
  /** Gewaehrt er ihm die Forderung, sinkt sein Gehalt um so viel (beide Arten). */
  rabatt: 0.03,
  /** Lehnt er sie ab, steigt es um 4 bis 8 % (je Spieler gestreut). */
  aufschlagMin: 0.04,
  aufschlagSpanne: 0.04,
  /** Ohne Liga-Split: Herkunft ist staerker, wenn die besten sechs des Verkaeufers so viel mehr Leistung haben wie die des Kaeufers. */
  staerkerFaktor: 1.2,
} as const;

const AUSSTIEG_TYPEN = new Set(["ambitious", "egomaniac", "diva", "mercenary"]);
const PRAEMIE_TYPEN = new Set(["mercenary", "diligent", "motivated", "obsessive"]);

export type SpielerForderungArt = "ausstieg" | "praemie";

export type SpielerForderung = {
  art: SpielerForderungArt;
  /** Gehaltsfaktor, wenn der Kaeufer die Forderung gewaehrt (unter 1) bzw. ablehnt (ueber 1). */
  faktorGewaehrt: number;
  faktorAbgelehnt: number;
  /** Ausstiegsklausel: Betrag und letzte Saison (Laufnummer). Praemie: nur `einsaetze`. */
  ausstiegBetrag: number | null;
  ausstiegBisSaisonNr: number | null;
  einsaetze: number;
  /** Sein Grund, den der Text nennt. */
  herkunftStaerker: boolean;
};

function r2(x: number): number {
  return Math.round(x * 100) / 100;
}

function zahl(x: number): string {
  return r2(x).toLocaleString("de-DE", { maximumFractionDigits: 2 });
}

function topSechs(gameState: GameState, teamId: string): number {
  const werte: number[] = [];
  for (const eintrag of gameState.rosters) {
    if (eintrag.teamId !== teamId) continue;
    const spieler = gameState.players.find((p) => p.id === eintrag.playerId);
    if (spieler) werte.push(getPlayerRosterStrength(spieler, eintrag));
  }
  return werte.sort((a, b) => b - a).slice(0, 6).reduce((summe, w) => summe + w, 0);
}

/** Kommt er aus staerkerem Umfeld? Mit Liga-Split: Verkaeufer in Liga 1, Kaeufer in Liga 2; ohne Split: sein Kader ist deutlich staerker. */
export function herkunftStaerker(gameState: GameState, verkaeuferTeamId: string, kaeuferTeamId: string): boolean {
  const ligen = gameState.seasonState.leagueByTeamId;
  if (ligen && Object.keys(ligen).length > 0) {
    const von = ligen[verkaeuferTeamId];
    const nach = ligen[kaeuferTeamId];
    if (von && nach) return von === "liga1" && nach === "liga2";
  }
  const a = topSechs(gameState, verkaeuferTeamId);
  const b = topSechs(gameState, kaeuferTeamId);
  return b > 0 && a >= b * SPIELER_KLAUSELN.staerkerFaktor;
}

function hatEinenVon(player: Pick<Player, "traitsPositive" | "traitsNegative">, menge: Set<string>): boolean {
  return traitsVon(player).some((trait) => menge.has(trait));
}

/** Klauselbetrag der Ausstiegsklausel, so wie sie bei der Unterschrift gaelte. */
export function ausstiegBetragFuer(gameState: GameState, player: Player): number {
  return Math.max(0.5, Math.round(marktwertFuer(gameState, player) * SPIELER_KLAUSELN.ausstiegVielfaches * 2) / 2);
}

/** Einsatzpraemie je Einsatz bei diesem Jahresgehalt (C). */
export function praemieJeEinsatz(gehalt: number): number {
  return Math.max(SPIELER_KLAUSELN.praemieMin, r2(gehalt * SPIELER_KLAUSELN.praemieAnteil));
}

/**
 * Was dieser Spieler im Gespraech zusaetzlich verlangt (hoechstens eine Forderung), oder `null`. Deterministisch.
 * Ausstieg bevorzugt, wenn beides in Frage kaeme; die Ausstiegsklausel fordert nur, wer aus staerkerer Herkunft kommt.
 */
export function spielerForderungFuer(gameState: GameState, playerId: string, kaeuferTeamId: string, verkaeuferTeamId: string): SpielerForderung | null {
  const player = gameState.players.find((p) => p.id === playerId);
  if (!player) return null;
  const schluessel = `${playerId}|${kaeuferTeamId}|${gameState.season.id}`;
  const staerker = herkunftStaerker(gameState, verkaeuferTeamId, kaeuferTeamId);
  const aufschlag = SPIELER_KLAUSELN.aufschlagMin + SPIELER_KLAUSELN.aufschlagSpanne * hash01(`aufschlag|${schluessel}`);
  const basis = {
    faktorGewaehrt: 1 - SPIELER_KLAUSELN.rabatt,
    faktorAbgelehnt: Math.round((1 + aufschlag) * 1000) / 1000,
    einsaetze: SPIELER_KLAUSELN.praemieEinsaetze,
    herkunftStaerker: staerker,
  };
  const ausstiegWahr = SPIELER_KLAUSELN.ausstiegChance + (hatEinenVon(player, AUSSTIEG_TYPEN) ? SPIELER_KLAUSELN.ausstiegTraitPlus : 0);
  if (staerker && hash01(`ausstieg|${schluessel}`) < ausstiegWahr) {
    return { art: "ausstieg", ...basis, ausstiegBetrag: ausstiegBetragFuer(gameState, player), ausstiegBisSaisonNr: abloeseSaisonNr(gameState.season.id) + SPIELER_KLAUSELN.ausstiegSaisons - 1 };
  }
  const praemieWahr = SPIELER_KLAUSELN.praemieChance + (hatEinenVon(player, PRAEMIE_TYPEN) ? SPIELER_KLAUSELN.praemieTraitPlus : 0);
  if (hash01(`praemie|${schluessel}`) < praemieWahr) {
    return { art: "praemie", ...basis, ausstiegBetrag: null, ausstiegBisSaisonNr: null };
  }
  return null;
}

/** Gehaltsfaktor aus der Forderung: gewaehrt = Rabatt, nicht gewaehrt = Aufschlag, keine Forderung = 1. */
export function klauselFaktor(forderung: SpielerForderung | null, gewaehrt: boolean): number {
  if (!forderung) return 1;
  return gewaehrt ? forderung.faktorGewaehrt : forderung.faktorAbgelehnt;
}

/** Satz fuer den Kasten (nur was der Spieler selbst wuesste, Zahlen des Klauselbetrags und der Praemie je Einsatz stehen im Vertrag). */
export function forderungSatz(forderung: SpielerForderung, gehalt: number | null): string {
  if (forderung.art === "ausstieg") {
    const herkunft = forderung.herkunftStaerker ? "Er kommt aus einem stärkeren Umfeld und will sich den Weg zurück offenhalten" : "Er will sich den Weg offenhalten";
    return `${herkunft}: eine Ausstiegsklausel über ${zahl(forderung.ausstiegBetrag ?? 0)} C, ${SPIELER_KLAUSELN.ausstiegSaisons} Saisons lang. Wer so viel auf einen Schlag bietet, holt ihn ohne Verhandlung.`;
  }
  const je = gehalt != null ? ` (${zahl(praemieJeEinsatz(gehalt))} C je Einsatz)` : "";
  return `Er will sich seinen Platz verdienen: eine Prämie für jeden Einsatz in den ersten ${forderung.einsaetze} Einsätzen${je}.`;
}

/** Ist die Ausstiegsklausel dieses Eintrags jetzt noch gueltig? */
export function ausstiegGilt(gameState: GameState, eintrag: Pick<RosterEntry, "ausstiegsKlausel">): boolean {
  const k = eintrag.ausstiegsKlausel;
  return Boolean(k && k.betrag > 0 && abloeseSaisonNr(gameState.season.id) <= k.bisSaisonNr);
}

/**
 * Nach dem Wechsel: die gewaehrte Forderung wird wirksam. Ausstiegsklausel am Kadereintrag des neuen Klubs, Praemie als Klausel-Vertrag (Zahler = Kaeufer).
 * Rein; `forderung` und Gehalt kommen aus der Einigung.
 */
export function mitGewaehrterForderung(
  gameState: GameState,
  eingabe: { angebotId: string; playerId: string; kaeuferTeamId: string; forderung: SpielerForderung; gehalt: number },
): GameState {
  const { forderung } = eingabe;
  if (forderung.art === "ausstieg") {
    const betrag = forderung.ausstiegBetrag ?? 0;
    if (!(betrag > 0)) return gameState;
    let gesetzt = false;
    const rosters = gameState.rosters.map((eintrag) => {
      if (eintrag.teamId !== eingabe.kaeuferTeamId || eintrag.playerId !== eingabe.playerId) return eintrag;
      gesetzt = true;
      return { ...eintrag, ausstiegsKlausel: { betrag, bisSaisonNr: forderung.ausstiegBisSaisonNr ?? abloeseSaisonNr(gameState.season.id), seasonId: gameState.season.id } };
    });
    return gesetzt ? { ...gameState, rosters } : gameState;
  }
  return registriereEinsatzPraemie(gameState, {
    id: `praemie:${eingabe.angebotId}`,
    playerId: eingabe.playerId,
    zahlerTeamId: eingabe.kaeuferTeamId,
    betrag: praemieJeEinsatz(eingabe.gehalt),
    einsaetze: forderung.einsaetze,
  });
}
