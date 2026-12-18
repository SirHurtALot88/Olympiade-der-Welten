/**
 * KI-TEAMS FRAGEN BEIM SPIELER KREDITE AN (18.12.), Regel `lib/resolve/ki-kredit-anfrage.ts` (Stempel `seasonState.kiKreditAnfrage`).
 *
 * CHRIS 17.12.: „und andere teams koennen ja auch beim spieler kredite anfordern, wenn er ablehnt nehmen sie ihn woanders auf -> natuerlich nur
 * wenn es sich fuer das team lohnt und der spieler das cash dafuer hat“.
 *
 * ABLAUF:
 *   1. Ein KI-Team hat sich fuer einen Kredit entschieden (`resolveAiLoanDecision`) und die Angebotsliste (`buildLoanOffers`) liegt vor.
 *      Vor dem Buchen fragt der Aufrufer `pruefeKiKreditAnfrage`: Gibt es ein menschliches Team, das billiger waere als das beste Angebot und das
 *      Geld hat? Dann steht eine Anfrage im Spielstand (`seasonState.kiKreditAnfragen`), das Postfach des Menschen zeigt sie, und dieser Durchlauf
 *      bucht fuer das Team nichts (`wartet`).
 *   2. ANNEHMEN: der Kredit wird zu den gezeigten Bedingungen gebucht (`originateLoan` mit `geberZugestimmt`, gleiche Rechnung wie das Angebot).
 *      Reicht die Kasse des Gebers inzwischen nicht mehr, gilt die Anfrage als verfallen und das KI-Team geht woanders hin.
 *   3. ABLEHNEN oder VERFALL (Abschluss des Spieltags, `verfalleKiKreditAnfragen`): das KI-Team entscheidet neu (`resolveAiLoanDecision`) und nimmt,
 *      wenn der Bedarf noch besteht, das naechstbeste Angebot ohne diesen Geber. Nie wartet ein Spieltag auf eine Antwort.
 *
 * WANN ES SICH LOHNT: der Zins beim Menschen liegt mindestens `KI_KREDIT_MIN_ERSPARNIS_SATZ` unter dem besten anderen Angebot und die Zinsen
 * ueber die Laufzeit mindestens `KI_KREDIT_MIN_ERSPARNIS_C` darunter. WANN DER MENSCH DAS CASH HAT: Kasse minus Liquiditaetspuffer
 * (`getLendableCash`) minus schon offen zugesagter Anfragen reicht fuer den Betrag.
 *
 * GRENZEN: nie fuer den Notfall bei negativer Kasse (das KI-Team darf nicht warten), je KI-Team und Saison hoechstens eine Anfrage, je Geber
 * hoechstens `KI_KREDIT_MAX_OFFEN_JE_GEBER` offene, nie an ein Team, dessen Transfers die KI fuer den Menschen erledigt, nie an einen Geber
 * mit feindlicher Beziehung (das prueft `originateLoan`). Wer Kreditbudget (`lendingBudget`) freigegeben hat, wird ohne Anfrage ueber das
 * normale Angebot genommen.
 */
import type { GameState, KiKreditAnfrageRecord } from "@/lib/data/olyDataTypes";
import { resolveAiLoanDecision, type AiLoanDecision } from "@/lib/ai/ai-loan-decision-service";
import {
  buildLoanOffers,
  getLendableCash,
  kreditKonditionen,
  originateLoan,
  type LoanOffer,
} from "@/lib/finance/loan-service";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { kiKreditAnfrageWirktFuer } from "@/lib/resolve/ki-kredit-anfrage";

/** Der Zins beim Menschen muss mindestens so viel unter dem besten anderen Angebot liegen (Anteil, 0,005 = 0,5 Prozentpunkte). */
export const KI_KREDIT_MIN_ERSPARNIS_SATZ = 0.005;
/** Und die Zinsen ueber die Laufzeit mindestens so viel (C). */
export const KI_KREDIT_MIN_ERSPARNIS_C = 0.3;
export const KI_KREDIT_MAX_OFFEN_JE_GEBER = 2;

function runde(wert: number) {
  return Number(wert.toFixed(1));
}

function anfragen(gameState: GameState): KiKreditAnfrageRecord[] {
  return gameState.seasonState.kiKreditAnfragen ?? [];
}

function ersetze(gameState: GameState, neu: KiKreditAnfrageRecord): GameState {
  return {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      kiKreditAnfragen: anfragen(gameState).map((eintrag) => (eintrag.anfrageId === neu.anfrageId ? neu : eintrag)),
    },
  };
}

export type KiKreditAnfrageWahl = {
  /** `true`: dieser Durchlauf bucht fuer das Team nichts (Anfrage laeuft oder wurde eben gestellt). */
  wartet: boolean;
  /** Der Spielstand, mit der neuen Anfrage, wenn eine gestellt wurde; sonst derselbe wie die Eingabe. */
  gameState: GameState;
  gestellt: boolean;
};

/**
 * Der Haken fuer jede Stelle, an der ein KI-Team sich fuer einen Kredit entschieden hat. Ohne Stempel „neu“, bei Notfall-Krediten und fuer
 * Teams ohne passenden Geber kommt `wartet: false` mit derselben Spielstand-Referenz zurueck: der Aufrufer bucht wie bisher.
 */
export function pruefeKiKreditAnfrage(
  gameState: GameState,
  borrowerTeamId: string,
  entscheidung: Pick<AiLoanDecision, "loanAmount" | "termSeasons" | "reason">,
  angebote: readonly LoanOffer[],
  jetzt: string = new Date().toISOString(),
): KiKreditAnfrageWahl {
  const keine: KiKreditAnfrageWahl = { wartet: false, gameState, gestellt: false };
  const matchdayId = gameState.matchdayState?.matchdayId ?? null;
  if (!kiKreditAnfrageWirktFuer(gameState, matchdayId)) return keine;
  if ((getTeamControlSettings(gameState, borrowerTeamId)?.controlMode ?? "ai") !== "ai") return keine;

  const eigene = anfragen(gameState).filter(
    (eintrag) => eintrag.borrowerTeamId === borrowerTeamId && eintrag.seasonId === gameState.season.id,
  );
  if (eigene.some((eintrag) => eintrag.status === "offen")) return { wartet: true, gameState, gestellt: false };
  if (eigene.length > 0) return keine;
  if (entscheidung.reason.includes("liquidity")) return keine;

  const beste = angebote[0] ?? null;
  if (!beste) return keine;
  // Wer sein Kreditbudget schon freigegeben hat, steht im normalen Angebot und braucht keine Anfrage.
  if (beste.lenderTeamId && getTeamControlSettings(gameState, beste.lenderTeamId)?.controlMode === "manual") return keine;

  const betrag = entscheidung.loanAmount;
  const laufzeit = entscheidung.termSeasons;
  let gewaehlt: KiKreditAnfrageRecord | null = null;
  for (const geber of gameState.teams) {
    if (geber.teamId === borrowerTeamId) continue;
    const kontrolle = getTeamControlSettings(gameState, geber.teamId);
    if (kontrolle?.controlMode !== "manual" || isBereichDelegiert(kontrolle, "transfers")) continue;
    const offene = anfragen(gameState).filter((eintrag) => eintrag.lenderTeamId === geber.teamId && eintrag.status === "offen");
    if (offene.length >= KI_KREDIT_MAX_OFFEN_JE_GEBER) continue;
    const reserviert = offene.reduce((summe, eintrag) => summe + eintrag.principal, 0);
    if (getLendableCash(gameState, geber.teamId) - reserviert < betrag) continue;

    const probe = originateLoan(
      gameState,
      { borrowerTeamId, principal: betrag, termSeasons: laufzeit, lenderType: "team", lenderTeamId: geber.teamId },
      { geberZugestimmt: true },
    );
    if (!probe.ok || !probe.loan) continue;
    const konditionen = kreditKonditionen(gameState, betrag, probe.loan.interestRatePerSeason, laufzeit);
    const ersparnisSatz = beste.interestRatePerSeason - probe.loan.interestRatePerSeason;
    const ersparnisC = beste.gesamtZinsen - konditionen.gesamtZinsen;
    if (ersparnisSatz < KI_KREDIT_MIN_ERSPARNIS_SATZ - 1e-9 || ersparnisC < KI_KREDIT_MIN_ERSPARNIS_C - 1e-9) continue;
    if (gewaehlt && ersparnisC <= beste.gesamtZinsen - gewaehlt.gesamtZinsen) continue;
    gewaehlt = {
      anfrageId: `kka:${gameState.season.id}:${borrowerTeamId}`,
      seasonId: gameState.season.id,
      matchdayId,
      borrowerTeamId,
      lenderTeamId: geber.teamId,
      principal: runde(betrag),
      termSeasons: laufzeit,
      interestRatePerSeason: probe.loan.interestRatePerSeason,
      installmentPerSeason: probe.loan.installmentPerSeason,
      ...(konditionen.rateJeSpieltag != null ? { rateJeSpieltag: konditionen.rateJeSpieltag } : {}),
      gesamtZinsen: konditionen.gesamtZinsen,
      andererSatz: beste.interestRatePerSeason,
      andereZinsen: beste.gesamtZinsen,
      status: "offen",
      erstelltAm: jetzt,
    };
  }
  if (!gewaehlt) return keine;
  return {
    wartet: true,
    gestellt: true,
    gameState: {
      ...gameState,
      seasonState: { ...gameState.seasonState, kiKreditAnfragen: [...anfragen(gameState), gewaehlt] },
    },
  };
}

type Ausgang = Pick<KiKreditAnfrageRecord, "ergebnis" | "loanId" | "anderswoVon">;

/** Das KI-Team geht woanders hin (Ablehnung, Verfall, gescheitertes Annehmen): neu entscheiden, naechstbestes Angebot ohne diesen Geber. */
function bucheAnderswo(gameState: GameState, anfrage: KiKreditAnfrageRecord): { gameState: GameState; ausgang: Ausgang } {
  const entscheidung = resolveAiLoanDecision(gameState, anfrage.borrowerTeamId);
  if (!entscheidung.shouldBorrow || entscheidung.loanAmount <= 0) return { gameState, ausgang: { ergebnis: "bedarf_entfallen" } };
  const betrag = runde(Math.min(entscheidung.loanAmount, anfrage.principal));
  const angebote = buildLoanOffers(gameState, anfrage.borrowerTeamId, betrag, entscheidung.termSeasons).filter(
    (angebot) => angebot.lenderTeamId !== anfrage.lenderTeamId,
  );
  const bestes = angebote[0] ?? null;
  if (!bestes) return { gameState, ausgang: { ergebnis: "nicht_moeglich" } };
  const kredit = originateLoan(
    gameState,
    {
      borrowerTeamId: anfrage.borrowerTeamId,
      principal: betrag,
      termSeasons: entscheidung.termSeasons,
      lenderType: bestes.lenderType,
      lenderTeamId: bestes.lenderTeamId ?? undefined,
    },
    { execute: true },
  );
  if (!kredit.ok || !kredit.loan) return { gameState, ausgang: { ergebnis: "nicht_moeglich" } };
  return { gameState: kredit.gameState, ausgang: { ergebnis: "anderswo", loanId: kredit.loan.loanId, anderswoVon: bestes.lenderName } };
}

export type KiKreditAnfrageAntwort = "annehmen" | "ablehnen";

export type KiKreditAnfrageAntwortErgebnis = {
  ok: boolean;
  reason: string | null;
  gameState: GameState;
  anfrage: KiKreditAnfrageRecord | null;
};

/**
 * Antwort des Gebers. `geberTeamId` ist das Team, fuer das der Aufrufer schreiben darf (die Route prueft den Besitz); die Anfrage muss an
 * genau dieses Team gehen. Annehmen, das nicht mehr geht (Kasse reicht nicht mehr, Kreditrahmen weg), schliesst die Anfrage als verfallen und
 * schickt das KI-Team woanders hin; `ok` ist dann `false` mit dem Grund.
 */
export function beantworteKiKreditAnfrage(
  gameState: GameState,
  anfrageId: string,
  antwort: KiKreditAnfrageAntwort,
  geberTeamId: string,
  jetzt: string = new Date().toISOString(),
): KiKreditAnfrageAntwortErgebnis {
  const anfrage = anfragen(gameState).find((eintrag) => eintrag.anfrageId === anfrageId) ?? null;
  if (!anfrage) return { ok: false, reason: "anfrage_nicht_gefunden", gameState, anfrage: null };
  if (anfrage.lenderTeamId !== geberTeamId) return { ok: false, reason: "nicht_dein_team", gameState, anfrage };
  if (anfrage.status !== "offen") return { ok: false, reason: "schon_beantwortet", gameState, anfrage };

  if (antwort === "annehmen") {
    const kredit = originateLoan(
      gameState,
      {
        borrowerTeamId: anfrage.borrowerTeamId,
        principal: anfrage.principal,
        termSeasons: anfrage.termSeasons,
        lenderType: "team",
        lenderTeamId: anfrage.lenderTeamId,
      },
      { execute: true, geberZugestimmt: true },
    );
    if (kredit.ok && kredit.loan) {
      const fertig: KiKreditAnfrageRecord = { ...anfrage, status: "angenommen", beantwortetAm: jetzt, ergebnis: "mensch", loanId: kredit.loan.loanId };
      return { ok: true, reason: null, gameState: ersetze(kredit.gameState, fertig), anfrage: fertig };
    }
    const anderswo = bucheAnderswo(gameState, anfrage);
    const fertig: KiKreditAnfrageRecord = { ...anfrage, status: "verfallen", beantwortetAm: jetzt, ...anderswo.ausgang };
    return { ok: false, reason: kredit.reason ?? "nicht_mehr_moeglich", gameState: ersetze(anderswo.gameState, fertig), anfrage: fertig };
  }

  const anderswo = bucheAnderswo(gameState, anfrage);
  const fertig: KiKreditAnfrageRecord = { ...anfrage, status: "abgelehnt", beantwortetAm: jetzt, ...anderswo.ausgang };
  return { ok: true, reason: null, gameState: ersetze(anderswo.gameState, fertig), anfrage: fertig };
}

/**
 * Abschluss eines Spieltags: was unbeantwortet blieb, verfaellt, und das KI-Team geht woanders hin. Auch Anfragen einer frueheren Saison
 * werden hier geschlossen. Ohne offene Anfrage kommt dieselbe Spielstand-Referenz zurueck.
 */
export function verfalleKiKreditAnfragen(gameState: GameState, abgeschlossenerMatchdayId: string, jetzt: string = new Date().toISOString()): GameState {
  const faellig = anfragen(gameState).filter(
    (eintrag) =>
      eintrag.status === "offen" &&
      (eintrag.seasonId !== gameState.season.id || eintrag.matchdayId == null || eintrag.matchdayId === abgeschlossenerMatchdayId),
  );
  if (faellig.length === 0) return gameState;
  let aktuell = gameState;
  for (const anfrage of faellig) {
    const anderswo = bucheAnderswo(aktuell, anfrage);
    aktuell = ersetze(anderswo.gameState, { ...anfrage, status: "verfallen", beantwortetAm: jetzt, ...anderswo.ausgang });
  }
  return aktuell;
}
