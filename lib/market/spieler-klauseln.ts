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
import type { GameState, KaderRolle, Player, RosterEntry } from "@/lib/data/olyDataTypes";
import { registriereEinsatzPraemie } from "@/lib/finance/klauseln-buchung";
import { abloeseSaisonNr } from "@/lib/finance/abloese-raten";
import { istWechselFensterOffen } from "@/lib/market/transfer-wechsel-fenster";
import { hash01 } from "@/lib/market/angebot-verhandlung";
import { ausstiegBetragAus, ausstiegRabatt, ausstiegVielfachesBegrenzen, AUSSTIEG } from "@/lib/market/klauseln";
import { rolleNachRang, rollenInfo, sollEinsaetze, traitsVon } from "@/lib/market/kaderrolle";
import { angebotsRegelAktivFuer } from "@/lib/resolve/angebots-regel";
import { resolveSeasonTotalMatchdays } from "@/lib/training/matchday-training-accumulator";
import type { Pronomen } from "@/lib/text/pronomen";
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
  /**
   * Die Ausstiegsklausel gilt ueber die GANZE Vertragslaufzeit (Chris 21.12.: ein groesserer Verein soll ihn in den naechsten Jahren auf jeden Fall rauskaufen koennen; Laufzeit 1 bis 5).
   * `ausstiegSaisons` ist nur der Ersatz, wenn die Laufzeit beim Wechsel nicht bekannt ist. Hoehe = Vielfaches von max(Marktwert, gezahlte Abloese), siehe `AUSSTIEG` in `klauseln.ts` (1,3 bis 2,0, sein Wunsch nach Staerke und Typ).
   */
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
  /** Stempel `angebotsRegel` (02.01.): Prämie je Einsatz als Anteil des Saisongehalts; Nachlass = dieser Anteil vom Wert der garantierten Einsätze. */
  praemieAnteilNeu: 0.03,
  praemieNachlassAnteil: 0.5,
} as const;

/** Wie viele Einsätze je Saison diese Rolle verspricht. */
export function garantierteEinsaetze(gameState: GameState, rolle: KaderRolle): number {
  return sollEinsaetze(rollenInfo(rolle).quote, resolveSeasonTotalMatchdays(gameState));
}

/** Gehaltsnachlass für die Prämie (Anteil): halber Wert der garantierten Einsätze. */
export function praemieNachlassNeu(einsaetze: number): number {
  return Math.round(SPIELER_KLAUSELN.praemieNachlassAnteil * einsaetze * SPIELER_KLAUSELN.praemieAnteilNeu * 10000) / 10000;
}

/** Die Rolle, die er im Kader dieses Klubs nach seiner Stärke hätte. */
export function erwarteteRolleNachStaerke(gameState: GameState, player: Player, teamId: string): KaderRolle {
  const staerke = (p: Player, r: RosterEntry | null) => getPlayerRosterStrength(p, r);
  const ich = staerke(player, gameState.rosters.find((r) => r.playerId === player.id) ?? null);
  const kader = gameState.rosters.filter((r) => r.teamId === teamId && r.playerId !== player.id);
  const byId = new Map(gameState.players.map((p) => [p.id, p] as const));
  const besser = kader.filter((r) => {
    const p = byId.get(r.playerId);
    return p != null && staerke(p, r) > ich;
  }).length;
  return rolleNachRang(besser + 1, kader.length + 1);
}

const AUSSTIEG_TYPEN = new Set(["ambitious", "egomaniac", "diva", "mercenary"]);
const PRAEMIE_TYPEN = new Set(["mercenary", "diligent", "motivated", "obsessive"]);

export type SpielerForderungArt = "ausstieg" | "praemie";

/** Stempel `angebotsRegel`: seine Prämien-Forderung erfüllt man mit frei gewählter Art und Höhe (`einsatz-praemie.ts`), nicht per Schalter. */
export function freiePraemienForderung(forderung: SpielerForderung | null | undefined): SpielerForderung | null {
  return forderung?.art === "praemie" && forderung.praemieNeu ? forderung : null;
}

export type SpielerForderung = {
  art: SpielerForderungArt;
  /** Gehaltsfaktor, wenn der Kaeufer die Forderung gewaehrt (unter 1) bzw. ablehnt (ueber 1). */
  faktorGewaehrt: number;
  faktorAbgelehnt: number;
  /** Ausstiegsklausel: Basis (max aus Marktwert und gezahlter Abloese), sein Wunsch als Vielfaches und letzte Saison (Laufnummer). Praemie: nur `einsaetze`. */
  ausstiegBasis: number | null;
  ausstiegWunsch: number | null;
  ausstiegBisSaisonNr: number | null;
  einsaetze: number;
  /** Stempel `angebotsRegel`: `einsaetze` gelten je Saison, Prämie 3 % des Gehalts. */
  praemieNeu?: boolean;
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

/** Basis der Klausel: nie unter dem Marktwert und nie unter der Abloese, die gerade fuer ihn gezahlt wird. */
export function ausstiegBasisFuer(gameState: GameState, player: Player, kaufpreis?: number | null): number {
  return Math.max(marktwertFuer(gameState, player), Number.isFinite(Number(kaufpreis)) ? Number(kaufpreis) : 0, 1);
}

/**
 * Sein Wunsch fuer die Hoehe (Vielfaches der Basis, 1,3 bis 2,0): Grundwert 1,3, +0,1 weil er aus staerkerem Umfeld kommt, dazu bis +0,4 je nachdem, wie weit er ueber dem Schnitt der besten
 * sechs des Kaeufers liegt (je 0,2 mehr Staerke +0,1), und +0,1 bei ehrgeizigen oder geldgierigen Typen.
 */
export function ausstiegWunschFuer(gameState: GameState, player: Player, kaeuferTeamId: string): number {
  const eintrag = gameState.rosters.find((r) => r.playerId === player.id) ?? null;
  const staerke = getPlayerRosterStrength(player, eintrag);
  const schnitt = topSechs(gameState, kaeuferTeamId) / 6;
  const ueber = schnitt > 0 ? Math.min(0.4, Math.max(0, Math.round((staerke / schnitt - 1) * 5) / 10)) : 0;
  const typ = hatEinenVon(player, AUSSTIEG_TYPEN) ? 0.1 : 0;
  return ausstiegVielfachesBegrenzen(AUSSTIEG.vielfachesMin + 0.1 + ueber + typ, AUSSTIEG.vielfachesMin);
}

/** Einsatzpraemie je Einsatz bei diesem Jahresgehalt (C); `neu` = Stempel `angebotsRegel`. */
export function praemieJeEinsatz(gehalt: number, neu = false): number {
  return Math.max(SPIELER_KLAUSELN.praemieMin, r2(gehalt * (neu ? SPIELER_KLAUSELN.praemieAnteilNeu : SPIELER_KLAUSELN.praemieAnteil)));
}

/**
 * Was dieser Spieler im Gespraech zusaetzlich verlangt (hoechstens eine Forderung), oder `null`. Deterministisch.
 * Ausstieg bevorzugt, wenn beides in Frage kaeme; die Ausstiegsklausel fordert nur, wer aus staerkerer Herkunft kommt.
 */
export function spielerForderungFuer(gameState: GameState, playerId: string, kaeuferTeamId: string, verkaeuferTeamId: string, kaufpreis?: number | null): SpielerForderung | null {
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
    return { art: "ausstieg", ...basis, ausstiegBasis: ausstiegBasisFuer(gameState, player, kaufpreis), ausstiegWunsch: ausstiegWunschFuer(gameState, player, kaeuferTeamId), ausstiegBisSaisonNr: abloeseSaisonNr(gameState.season.id) + SPIELER_KLAUSELN.ausstiegSaisons - 1 };
  }
  const praemieWahr = SPIELER_KLAUSELN.praemieChance + (hatEinenVon(player, PRAEMIE_TYPEN) ? SPIELER_KLAUSELN.praemieTraitPlus : 0);
  if (hash01(`praemie|${schluessel}`) < praemieWahr) {
    const neu = angebotsRegelAktivFuer(gameState);
    const einsaetze = neu ? garantierteEinsaetze(gameState, erwarteteRolleNachStaerke(gameState, player, kaeuferTeamId)) : basis.einsaetze;
    return { art: "praemie", ...basis, ...(neu ? { einsaetze, praemieNeu: true, faktorGewaehrt: Math.round((1 - praemieNachlassNeu(einsaetze)) * 10000) / 10000 } : {}), ausstiegBasis: null, ausstiegWunsch: null, ausstiegBisSaisonNr: null };
  }
  return null;
}

/**
 * Gehaltsfaktor aus der Forderung: gewaehrt = Rabatt, nicht gewaehrt = Aufschlag, keine Forderung = 1. Bei der Ausstiegsklausel haengt der Rabatt an der gewaehlten Hoehe
 * (`vielfaches`, ohne Angabe sein Wunsch): unter seinem Wunsch mehr Rabatt, darueber weniger.
 */
export function klauselFaktor(forderung: SpielerForderung | null, gewaehrt: boolean, vielfaches?: number | null): number {
  if (!forderung) return 1;
  if (!gewaehrt) return forderung.faktorAbgelehnt;
  if (forderung.art === "ausstieg" && forderung.ausstiegWunsch != null) {
    return Math.round((1 - ausstiegRabatt(ausstiegVielfachesBegrenzen(vielfaches, forderung.ausstiegWunsch), forderung.ausstiegWunsch)) * 10000) / 10000;
  }
  return forderung.faktorGewaehrt;
}

/** Der Klauselbetrag bei gewaehltem Vielfachen (ohne Angabe sein Wunsch). */
export function ausstiegBetragFuer(forderung: SpielerForderung, vielfaches?: number | null): number {
  const v = ausstiegVielfachesBegrenzen(vielfaches, forderung.ausstiegWunsch ?? AUSSTIEG.vielfachesMin);
  return ausstiegBetragAus(forderung.ausstiegBasis ?? 1, v);
}

/** Satz fuer den Kasten, nach dem Geschlecht des Spielers (`pr`). Zahlen: nur was er selbst wuesste. */
export function forderungSatz(forderung: SpielerForderung, gehalt: number | null, pr: Pronomen): string {
  if (forderung.art === "ausstieg") {
    const herkunft = forderung.herkunftStaerker ? `${pr.Er} kommt aus einem stärkeren Umfeld und will sich den Weg zurück offenhalten` : `${pr.Er} will sich den Weg offenhalten`;
    return `${herkunft}: eine Ausstiegsklausel über der Ablöse (${zahl(forderung.ausstiegBasis ?? 0)} C), über die ganze Vertragslaufzeit. ${pr.Er} wünscht sich das ${zahl(forderung.ausstiegWunsch ?? 0)}-Fache. Wer so viel auf einen Schlag bietet, holt ${pr.ihn} ohne Verhandlung.`;
  }
  const je = gehalt != null ? ` (${zahl(praemieJeEinsatz(gehalt, forderung.praemieNeu))} C je Einsatz)` : "";
  if (forderung.praemieNeu) return `${pr.Er} will sich ${pr.sein("en")} Platz verdienen: eine Prämie je Einsatz${je}, bei ${forderung.einsaetze} garantierten Einsätzen je Saison.`;
  return `${pr.Er} will sich ${pr.sein("en")} Platz verdienen: eine Prämie für jeden Einsatz in den ersten ${forderung.einsaetze} Einsätzen${je}.`;
}

/**
 * Bis zu welcher Saison (Laufnummer) gilt die Ausstiegsklausel? Ueber die ganze Vertragslaufzeit (1 bis 5 Saisons). Der Vertrag beginnt mit der Saison des Wechsels; im Fenster zum Saisonwechsel
 * mit der naechsten. Ohne bekannte Laufzeit gilt `ersatz` (die Vorgabe der Forderung).
 */
export function ausstiegBisSaisonNr(gameState: GameState, laufzeit: number | null | undefined, ersatz: number | null | undefined): number {
  const jetzt = abloeseSaisonNr(gameState.season.id);
  const l = Number(laufzeit);
  if (!Number.isFinite(l) || l < 1) return ersatz ?? jetzt;
  const start = istWechselFensterOffen(gameState) ? jetzt + 1 : jetzt;
  return start + Math.min(5, Math.round(l)) - 1;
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
  eingabe: { angebotId: string; playerId: string; kaeuferTeamId: string; forderung: SpielerForderung; gehalt: number; vielfaches?: number | null; laufzeit?: number | null },
): GameState {
  const { forderung } = eingabe;
  if (forderung.art === "ausstieg") {
    const betrag = ausstiegBetragFuer(forderung, eingabe.vielfaches);
    if (!(betrag > 0)) return gameState;
    const bis = ausstiegBisSaisonNr(gameState, eingabe.laufzeit, forderung.ausstiegBisSaisonNr);
    let gesetzt = false;
    const rosters = gameState.rosters.map((eintrag) => {
      if (eintrag.teamId !== eingabe.kaeuferTeamId || eintrag.playerId !== eingabe.playerId) return eintrag;
      gesetzt = true;
      return { ...eintrag, ausstiegsKlausel: { betrag, bisSaisonNr: bis, seasonId: gameState.season.id } };
    });
    return gesetzt ? { ...gameState, rosters } : gameState;
  }
  const jahre = forderung.praemieNeu ? Math.max(1, Math.min(5, Math.round(eingabe.laufzeit ?? 1))) : 1;
  return registriereEinsatzPraemie(gameState, {
    id: `praemie:${eingabe.angebotId}`,
    playerId: eingabe.playerId,
    zahlerTeamId: eingabe.kaeuferTeamId,
    betrag: praemieJeEinsatz(eingabe.gehalt, forderung.praemieNeu),
    einsaetze: forderung.einsaetze * jahre,
    ...(forderung.praemieNeu ? { bisSaisonNr: ausstiegBisSaisonNr(gameState, jahre, null) } : {}),
  });
}
