/**
 * ABLOESE IN RATEN (21.12., Stempel `abloeseRaten`, Doku `docs/regeln/abloese-raten.md`; Entscheid Chris 20.12.: Ablöse in höchstens 3 Raten).
 *
 * Chris 21.12.: „Es muss ja nicht die gesamte Ablöse passen, sondern nur der Teil, der auch in diese Saison fällt.“ Beispiel: 60 Ablöse, 30 sofort, drei Raten zu 10. Wer zum
 * Saisonstart kauft, belegt in dieser Saison 30 + 10 (die erste Rate zur Saisonmitte); die zweite und dritte Rate fallen zur Saisonmitte der beiden Folgesaisons an und
 * belegen dort das Transferbudget. Die Anzeige sagt, was in dieser Saison vom Topf abgeht.
 *
 * Aufbau:
 *  - Plan je Kauf in `seasonState.abloeseRatenPlaene` (Anzahlung `sofort` + Raten, jede mit ihrer Saisonnummer). Die Anzahlung wird beim Kauf bar gezahlt und steht als
 *    `abloeseSofort` im Transferverlauf (`fee` bleibt der volle Preis).
 *  - Faellig sind die Raten zur SAISONMITTE: sie werden beim Abschluss des Mittelspieltags gebucht (`bucheFaelligeAbloeseRaten`, idempotent je Rate), Kasse des Kaeufers runter,
 *    Kasse des Verkaeufers rauf (Kontoauszug und Kontobuch zeigen sie als eigene Zeile `abloese_rate`).
 *  - Die erste Rate faellt in die laufende Saison, wenn deren Mittelspieltag noch aussteht, sonst in die naechste.
 *  - Budget: die Vorstandsrechnung zaehlt je Saison nur Anzahlung + die Raten, die in dieser Saison faellig sind (`ratenAnteilDerSaison`, `ratenBelegung`).
 *  - KEIN harter Deckel: der Aufpreis fuer Raten (`ABLOESE_RATEN_AUFPREIS`) ist noch offen und steht auf 0; die Schutzwirkung kommt aus der Belegung der Folgesaisons.
 *
 * Reine Funktionen; nichts hier fragt `process.env` (die Regel liefert `abloeseRatenAktivFuer`).
 */
import type { AbloeseRate, AbloeseRatenPlan, GameState } from "@/lib/data/olyDataTypes";
import { mittelSpieltagNummer } from "@/lib/market/transfer-mitte-fenster";

/** Hoechstens so viele Raten je Ablöse (Chris 20.12.). */
export const ABLOESE_RATEN_MAX = 3;
/** Die Anzahlung betraegt mindestens ein Drittel (Chris 20.12.: „ein Drittel gilt sofort“). */
export const ABLOESE_ANZAHLUNG_MIN = 1 / 3;
/** Die wählbaren Anzahlungen in der Oberfläche. */
export const ABLOESE_ANZAHLUNG_STUFEN: readonly number[] = [1 / 3, 1 / 2, 2 / 3];
/** Aufpreis je Ablöse für Raten (Anteil an der Ratensumme). OFFEN, Chris hat die Höhe noch nicht entschieden: bis dahin 0. */
export const ABLOESE_RATEN_AUFPREIS = 0;

const r2 = (wert: number) => Math.round(wert * 100) / 100;

/** Saisonnummer aus „season-N“; ohne Zahl 1. */
export function abloeseSaisonNr(seasonId: string | null | undefined): number {
  const m = /season-(\d+)/.exec(String(seasonId ?? ""));
  const n = m ? Number.parseInt(m[1]!, 10) : NaN;
  return Number.isFinite(n) && n > 0 ? n : 1;
}

/** Spieltagsnummer aus der Spieltag-Id („season-1-matchday-10“); 0 ohne Zahl. */
function spieltagNr(matchdayId: string | null | undefined): number {
  const m = /matchday-(\d+)\s*$/.exec(String(matchdayId ?? ""));
  return m ? Number.parseInt(m[1]!, 10) : 0;
}

export type AbloeseRatenEingabe = {
  /** Voller Preis der Ablöse. */
  betrag: number;
  /** Anzahl der Raten, 0 = alles sofort. */
  raten: number;
  /** Anteil der Anzahlung am Preis (mindestens ein Drittel). */
  anzahlungAnteil: number;
  /** Saisonnummer der ersten Rate (die laufende, wenn deren Mitte noch aussteht, sonst die naechste). */
  ersteRateSaison: number;
};

export type AbloeseZerlegung = { sofort: number; raten: AbloeseRate[]; gesamt: number };

/** Begrenzt Raten (0 bis 3) und Anzahlung (ein Drittel bis voll); ohne Raten zahlt die Anzahlung alles. */
export function abloeseRatenBegrenzen(raten: number | null | undefined, anzahlungAnteil: number | null | undefined): { raten: number; anzahlungAnteil: number } {
  const n = Math.max(0, Math.min(ABLOESE_RATEN_MAX, Math.floor(Number.isFinite(raten ?? NaN) ? (raten as number) : 0)));
  if (n === 0) return { raten: 0, anzahlungAnteil: 1 };
  const a = Number.isFinite(anzahlungAnteil ?? NaN) ? (anzahlungAnteil as number) : ABLOESE_ANZAHLUNG_MIN;
  return { raten: n, anzahlungAnteil: Math.max(ABLOESE_ANZAHLUNG_MIN, Math.min(0.95, a)) };
}

/**
 * Zerlegt eine Ablöse in Anzahlung und Raten. Die Raten sind gleich hoch, die letzte nimmt den Rundungsrest; der Aufpreis (derzeit 0) liegt auf der Ratensumme.
 * Beispiel 60, drei Raten, Anzahlung 50 %: sofort 30, Raten 10 / 10 / 10 in den Saisons `ersteRateSaison` bis +2.
 */
export function zerlegeAbloese(eingabe: AbloeseRatenEingabe): AbloeseZerlegung {
  const betrag = Math.max(0, r2(eingabe.betrag));
  const { raten: n, anzahlungAnteil } = abloeseRatenBegrenzen(eingabe.raten, eingabe.anzahlungAnteil);
  if (n === 0 || betrag <= 0) return { sofort: betrag, raten: [], gesamt: betrag };
  const sofort = r2(betrag * anzahlungAnteil);
  const rest = r2((betrag - sofort) * (1 + ABLOESE_RATEN_AUFPREIS));
  const je = r2(rest / n);
  const raten: AbloeseRate[] = [];
  for (let i = 0; i < n; i += 1) {
    raten.push({ saison: eingabe.ersteRateSaison + i, betrag: i === n - 1 ? r2(rest - je * (n - 1)) : je });
  }
  return { sofort, raten, gesamt: r2(sofort + raten.reduce((s, r) => s + r.betrag, 0)) };
}

/** Steht der Mittelspieltag der laufenden Saison noch aus? Dann faellt die erste Rate in diese Saison, sonst in die naechste. */
export function mitteStehtNochAus(gameState: Pick<GameState, "season" | "matchdayState">): boolean {
  const mitte = mittelSpieltagNummer(gameState);
  if (mitte == null) return false;
  const aktuell = gameState.season.currentMatchday ?? spieltagNr(gameState.matchdayState?.matchdayId) ?? 1;
  return aktuell <= mitte;
}

/** Saisonnummer, in der die erste Rate eines Kaufs JETZT faellig wuerde. */
export function ersteRateSaisonJetzt(gameState: Pick<GameState, "season" | "matchdayState">): number {
  const jetzt = abloeseSaisonNr(gameState.season.id);
  return mitteStehtNochAus(gameState) ? jetzt : jetzt + 1;
}

/** Was eine Zerlegung in der Saison `saison` belegt: Anzahlung (nur in der Kaufsaison) plus die Raten dieser Saison. */
export function belegungInSaison(zerlegung: { sofort: number; raten: readonly AbloeseRate[] }, saison: number, kaufSaison: number): number {
  const rate = zerlegung.raten.filter((r) => r.saison === saison).reduce((s, r) => s + r.betrag, 0);
  return r2((saison === kaufSaison ? zerlegung.sofort : 0) + rate);
}

/** Der Teil einer Ablöse, der in der LAUFENDEN Saison vom Topf abgeht (fuer Pruefung, Reservierung und Anzeige eines Angebots). */
export function ratenAnteilDerSaison(gameState: Pick<GameState, "season" | "matchdayState">, eingabe: { betrag: number; raten?: number | null; anzahlungAnteil?: number | null }): {
  gesamt: number;
  sofort: number;
  dieseSaison: number;
  spaeter: number;
  zerlegung: AbloeseZerlegung;
} {
  const saison = abloeseSaisonNr(gameState.season.id);
  const z = zerlegeAbloese({
    betrag: eingabe.betrag,
    raten: eingabe.raten ?? 0,
    anzahlungAnteil: eingabe.anzahlungAnteil ?? 1,
    ersteRateSaison: ersteRateSaisonJetzt(gameState),
  });
  const dieseSaison = belegungInSaison(z, saison, saison);
  return { gesamt: z.gesamt, sofort: z.sofort, dieseSaison, spaeter: r2(z.gesamt - dieseSaison), zerlegung: z };
}

/** Alle Ratenplaene eines Kaeufers mit noch offenen oder in dieser Saison gebuchten Raten. */
export function ratenPlaeneFuer(gameState: Pick<GameState, "seasonState">, teamId: string, rolle: "kaeufer" | "verkaeufer" = "kaeufer"): AbloeseRatenPlan[] {
  return (gameState.seasonState?.abloeseRatenPlaene ?? []).filter((p) => (rolle === "kaeufer" ? p.kaeuferTeamId === teamId : p.verkaeuferTeamId === teamId));
}

export type RatenBelegung = {
  /** Raten, die in der laufenden Saison faellig sind und noch nicht gebucht wurden (Kasse gehoert noch dem Team). */
  offenDieseSaison: number;
  /** Raten, die in der laufenden Saison schon gebucht sind (Kasse ist schon gesunken). */
  gebuchtDieseSaison: number;
  /** Alle noch nicht gebuchten Raten spaeterer Saisons, je Saisonnummer. */
  spaeter: Array<{ saison: number; betrag: number }>;
  /** Alles, was das Team noch schuldet (offen, alle Saisons). */
  offenGesamt: number;
};

/** Die Belegung des Transferbudgets durch Raten eines Teams. Alte Saisons mit ungebuchten Raten zaehlen als faellig in der laufenden. */
export function ratenBelegung(gameState: Pick<GameState, "season" | "seasonState">, teamId: string): RatenBelegung {
  const jetzt = abloeseSaisonNr(gameState.season.id);
  let offenDieseSaison = 0;
  let gebuchtDieseSaison = 0;
  let offenGesamt = 0;
  const spaeter = new Map<number, number>();
  for (const plan of ratenPlaeneFuer(gameState, teamId)) {
    for (const rate of plan.raten) {
      if (rate.gebucht) {
        if (abloeseSaisonNr(rate.gebucht.seasonId) === jetzt) gebuchtDieseSaison += rate.betrag;
        continue;
      }
      offenGesamt += rate.betrag;
      if (rate.saison <= jetzt) offenDieseSaison += rate.betrag;
      else spaeter.set(rate.saison, (spaeter.get(rate.saison) ?? 0) + rate.betrag);
    }
  }
  return {
    offenDieseSaison: r2(offenDieseSaison),
    gebuchtDieseSaison: r2(gebuchtDieseSaison),
    spaeter: [...spaeter.entries()].sort((a, b) => a[0] - b[0]).map(([saison, betrag]) => ({ saison, betrag: r2(betrag) })),
    offenGesamt: r2(offenGesamt),
  };
}

/** Raten, die ein Team als VERKAEUFER in der laufenden Saison schon bekommen hat (Verkaufserloes, der erst nach dem Verkauf eintraf). */
export function ratenErloeseDerSaison(gameState: Pick<GameState, "season" | "seasonState">, teamId: string): number {
  const jetzt = abloeseSaisonNr(gameState.season.id);
  let summe = 0;
  for (const plan of ratenPlaeneFuer(gameState, teamId, "verkaeufer")) {
    for (const rate of plan.raten) if (rate.gebucht && abloeseSaisonNr(rate.gebucht.seasonId) === jetzt) summe += rate.betrag;
  }
  return r2(summe);
}

/** Gebuchte Raten einer bestimmten Saison, als Kaeufer (Ausgabe) und als Verkaeufer (Erloes). Fuer das Betriebsergebnis der Vorsaison. */
export function ratenGebuchtInSaison(gameState: Pick<GameState, "seasonState">, teamId: string, seasonId: string): { ausgabe: number; erloes: number } {
  let ausgabe = 0;
  let erloes = 0;
  for (const plan of gameState.seasonState?.abloeseRatenPlaene ?? []) {
    for (const rate of plan.raten) {
      if (!rate.gebucht || rate.gebucht.seasonId !== seasonId) continue;
      if (plan.kaeuferTeamId === teamId) ausgabe += rate.betrag;
      if (plan.verkaeuferTeamId === teamId) erloes += rate.betrag;
    }
  }
  return { ausgabe: r2(ausgabe), erloes: r2(erloes) };
}

/** Was bei einem Kauf wirklich bar gezahlt wurde (`abloeseSofort`, sonst der volle Preis). */
export function barBezahltBeiKauf(eintrag: { fee: number; abloeseSofort?: number | null }): number {
  return typeof eintrag.abloeseSofort === "number" && Number.isFinite(eintrag.abloeseSofort) ? eintrag.abloeseSofort : eintrag.fee;
}

/** Legt einen Plan an (Kauf mit Raten ausgefuehrt). Rein; ohne Raten dieselbe Referenz. */
export function fuegeRatenplanHinzu(
  gameState: GameState,
  plan: { id: string; playerId: string; playerName?: string | null; kaeuferTeamId: string; verkaeuferTeamId: string; zerlegung: AbloeseZerlegung },
): GameState {
  if (plan.zerlegung.raten.length === 0) return gameState;
  if ((gameState.seasonState.abloeseRatenPlaene ?? []).some((p) => p.id === plan.id)) return gameState;
  const eintrag: AbloeseRatenPlan = {
    id: plan.id,
    playerId: plan.playerId,
    ...(plan.playerName ? { playerName: plan.playerName } : {}),
    kaeuferTeamId: plan.kaeuferTeamId,
    verkaeuferTeamId: plan.verkaeuferTeamId,
    kaufSeasonId: gameState.season.id,
    kaufSaison: abloeseSaisonNr(gameState.season.id),
    gesamt: plan.zerlegung.gesamt,
    sofort: plan.zerlegung.sofort,
    raten: plan.zerlegung.raten.map((r) => ({ ...r })),
  };
  return { ...gameState, seasonState: { ...gameState.seasonState, abloeseRatenPlaene: [...(gameState.seasonState.abloeseRatenPlaene ?? []), eintrag] } };
}

/**
 * Bucht zum Abschluss des Spieltags `matchdayId` jede Rate, die faellig ist: Saisonnummer der Rate <= laufende Saison, und der Mittelspieltag dieser Saison ist erreicht (oder die Rate
 * stammt aus einer frueheren Saison). Kasse des Kaeufers runter (auch unter 0, die Notbremsen der Kasse greifen wie sonst), Kasse des Verkaeufers rauf. Idempotent je Rate.
 * Ohne Plaene dieselbe Referenz.
 */
export function bucheFaelligeAbloeseRaten(gameState: GameState, matchdayId: string, jetzt: string = new Date().toISOString()): GameState {
  const plaene = gameState.seasonState.abloeseRatenPlaene ?? [];
  if (plaene.length === 0) return gameState;
  const saison = abloeseSaisonNr(gameState.season.id);
  const mitte = mittelSpieltagNummer(gameState);
  const index = spieltagNr(matchdayId);
  const mitteErreicht = mitte != null && index >= mitte;
  const delta = new Map<string, number>();
  let geaendert = false;
  const neu = plaene.map((plan) => {
    let planGeaendert = false;
    const raten = plan.raten.map((rate) => {
      if (rate.gebucht) return rate;
      const faellig = rate.saison < saison || (rate.saison === saison && mitteErreicht);
      if (!faellig) return rate;
      planGeaendert = true;
      delta.set(plan.kaeuferTeamId, (delta.get(plan.kaeuferTeamId) ?? 0) - rate.betrag);
      delta.set(plan.verkaeuferTeamId, (delta.get(plan.verkaeuferTeamId) ?? 0) + rate.betrag);
      return { ...rate, gebucht: { seasonId: gameState.season.id, matchdayId, createdAt: jetzt } };
    });
    if (!planGeaendert) return plan;
    geaendert = true;
    return { ...plan, raten };
  });
  if (!geaendert) return gameState;
  return {
    ...gameState,
    teams: gameState.teams.map((team) => (delta.has(team.teamId) ? { ...team, cash: r2(team.cash + (delta.get(team.teamId) ?? 0)) } : team)),
    seasonState: { ...gameState.seasonState, abloeseRatenPlaene: neu },
  };
}

/** Alle gebuchten Raten als flache Liste (fuer Kontoauszug, Kontobuch und Pruefung der Kasse). */
export function gebuchteRaten(gameState: Pick<GameState, "seasonState">): Array<{
  plan: AbloeseRatenPlan;
  rate: AbloeseRate;
  seasonId: string;
  matchdayId: string;
  createdAt: string;
}> {
  const liste: Array<{ plan: AbloeseRatenPlan; rate: AbloeseRate; seasonId: string; matchdayId: string; createdAt: string }> = [];
  for (const plan of gameState.seasonState?.abloeseRatenPlaene ?? []) {
    for (const rate of plan.raten) {
      if (rate.gebucht) liste.push({ plan, rate, seasonId: rate.gebucht.seasonId, matchdayId: rate.gebucht.matchdayId, createdAt: rate.gebucht.createdAt });
    }
  }
  return liste;
}
