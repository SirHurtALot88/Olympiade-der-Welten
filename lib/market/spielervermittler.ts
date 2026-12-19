/**
 * SPIELERVERMITTLER (Chris 19.12., Stempel `seasonState.spielervermittler`, Regel `lib/resolve/spielervermittler.ts`, Doku `docs/regeln/spielervermittler.md`).
 *
 * Wie im Football Manager: ein Vermittler nimmt einen Spieler ab, zu einem Preis am UNTEREN Ende des Marktwerts. Der Verkauf ist GARANTIERT
 * und geht im naechsten Transferfenster raus (Saisonmitte oder Saisonende); Sofort-Verkauf gibt es nicht (Chris 18.12.).
 *
 * Aufbau auf der Verkaufs-Vormerkung (`verkauf-vormerkung.ts`): derselbe Eintrag in `seasonState.verkaufVormerkungen`, nur mit dem Feld `vermittler`.
 * Der Unterschied zur normalen Vormerkung ist die ZUSAGE:
 *   - Der Preis steht beim Buchen fest: `mwFix` (Marktwert HEUTE) x `faktor`. Faellt der Wert bis zum Fenster (Entwicklung, Verletzung), zahlt der
 *     Vermittler trotzdem; steigt er, ist es der Preis fuer die Sicherheit.
 *   - Verbindlich: kein Zuruecknehmen (sonst waere es eine kostenlose Verkaufsoption).
 * Der Faktor liegt im Bereich 55 bis 75 Prozent und haengt von der Restlaufzeit ab (lange Vertraege sind mehr wert). Das Alter fliesst ein,
 * sobald es im Spiel gefuehrt wird (`altersZuschlag`, heute 0). Die Spanne ist vier Prozentpunkte breit; wo der Faktor darin landet, wird
 * deterministisch aus dem Spielerplatz gezogen (kein Wuerfel, kein Wiederholen bis es passt).
 *
 * Verletzte nimmt der Vermittler nicht (sonst koennte man Verletzte zum Gesundenpreis abgeben, Meta-Gaming).
 * Mehrspieler: je Team getrennt, hoechstens `VERMITTLER_MAX_JE_TEAM` zugleich.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { restSaisonenMitBruchteil } from "@/lib/market/abloese-modell";
import { kiListenKandidaten, steuertKiTeam } from "@/lib/market/transferliste";
import { buildTransfermarktSaleFactorBreakdown } from "@/lib/market/transfermarkt-sale-factor";
import { isTransferSellPhaseOpen } from "@/lib/market/transfer-window-policy";
import { transferMitteAktiv } from "@/lib/market/transfer-mitte-fenster";
import { istVerletzt } from "@/lib/marketing/marketing-kontext";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { spielervermittlerFuer } from "@/lib/resolve/spielervermittler";
import type { VerkaufVormerkung } from "@/lib/market/verkauf-vormerkung";

/** Untergrenze des Preisfaktors (Restlaufzeit bis 1 Saison). */
export const VERMITTLER_FAKTOR_MIN = 0.55;
/** Obergrenze des Preisfaktors (Restlaufzeit 5 und mehr Saisons, obere Kante der Spanne). */
export const VERMITTLER_FAKTOR_MAX = 0.75;
/** Breite der gezeigten Spanne in Faktor-Punkten (0,04 = vier Prozentpunkte vom Marktwert). */
export const VERMITTLER_SPANNE = 0.04;
/** Je Saison Restlaufzeit mehr Faktor (1 Saison = Untergrenze, 5 Saisons = obere Spanne bis 0,75). */
export const VERMITTLER_SCHRITT_JE_SAISON = 0.04;
/** Hoechstens so viele Vermittler-Zusagen je Team gleichzeitig. */
export const VERMITTLER_MAX_JE_TEAM = 3;

export type VermittlerAngebot = {
  /** Marktwert heute (so wird er festgeschrieben). */
  mwFix: number;
  faktorMin: number;
  faktorMax: number;
  /** Zugesagter Mindestpreis (untere Kante der Spanne). */
  preisMin: number;
  /** Obere Kante der Spanne. */
  preisMax: number;
  /** Restlaufzeit in Saisons (aufgerundet, 1 bis 5), die den Faktor bestimmt. */
  restSaisons: number;
};

export type VermittlerAblehnung =
  | "regel_aus"
  | "fenster_offen_direkt_verkaufen"
  | "spieler_nicht_im_team"
  | "verletzt"
  | "schon_zugesagt"
  | "zu_viele"
  | "kein_marktwert";

export type VermittlerErgebnis =
  | { ok: true; gameState: GameState; vormerkung: VerkaufVormerkung }
  | { ok: false; grund: VermittlerAblehnung };

/** Gilt der Vermittler fuer diesen Spielstand und Spieltag? Eigener Stempel UND Fenster-Regel (`transferMitte`). */
export function vermittlerAktiv(gameState: GameState, matchdayId?: string | null): boolean {
  return spielervermittlerFuer(gameState, matchdayId) === "neu" && transferMitteAktiv(gameState);
}

/** Heute noch 0: das Spiel fuehrt noch kein Alter (Thread „Alter einfuehren“). Der Haken steht, damit dort nur diese Zahl dazukommt. */
export function altersZuschlag(_gameState: GameState, _playerId: string): number {
  return 0;
}

function rest1bis5(gameState: GameState, rosterEntry: Parameters<typeof restSaisonenMitBruchteil>[1]): number {
  const rest = restSaisonenMitBruchteil(gameState, rosterEntry);
  const ganz = rest == null ? 1 : Math.ceil(rest - 1e-9);
  return Math.min(5, Math.max(1, ganz));
}

function rundeC(wert: number): number {
  return Math.round(wert * 100) / 100;
}

function runde3(wert: number): number {
  return Math.round(wert * 1000) / 1000;
}

/** Preisspanne fuer einen Kaderplatz. Rein; `null` ohne Marktwert oder Kaderplatz. */
export function vermittlerAngebotFuer(gameState: GameState, activePlayerId: string): VermittlerAngebot | null {
  const eintrag = gameState.rosters.find((r) => r.id === activePlayerId);
  if (!eintrag) return null;
  const spieler = gameState.players.find((p) => p.id === eintrag.playerId) ?? null;
  const wirtschaft = resolvePlayerEconomyContract({ player: spieler, rosterEntry: eintrag });
  // Derselbe Marktwert wie im Verkaufspfad (eingefrorener MW im Freeze-Fenster), sonst der Vertragswert.
  const mw = buildTransfermarktSaleFactorBreakdown(gameState, spieler, eintrag).baseMarketValue ?? wirtschaft.marketValue ?? null;
  if (mw == null || !Number.isFinite(mw) || mw <= 0) return null;
  const restSaisons = rest1bis5(gameState, eintrag);
  const faktorMin = Math.min(
    VERMITTLER_FAKTOR_MAX - VERMITTLER_SPANNE,
    VERMITTLER_FAKTOR_MIN + VERMITTLER_SCHRITT_JE_SAISON * (restSaisons - 1) + altersZuschlag(gameState, eintrag.playerId),
  );
  const faktorMax = faktorMin + VERMITTLER_SPANNE;
  return {
    mwFix: rundeC(mw),
    faktorMin: runde3(faktorMin),
    faktorMax: runde3(faktorMax),
    preisMin: rundeC(mw * faktorMin),
    preisMax: rundeC(mw * faktorMax),
    restSaisons,
  };
}

/** Deterministische Zahl 0 bis 1 aus Text (kein Wuerfel): derselbe Platz in derselben Saison landet immer an derselben Stelle der Spanne. */
function streuung(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

export function vermittlerZusagenFuer(gameState: GameState, teamId: string): VerkaufVormerkung[] {
  return (gameState.seasonState.verkaufVormerkungen ?? []).filter((v) => v.teamId === teamId && v.vermittler);
}

/**
 * Bucht die Zusage. Rein. Ist der Spieler schon normal vorgemerkt, wird dieselbe Vormerkung zur Zusage (ein Eintrag je Spieler).
 * Im offenen Fenster gibt es keinen Vermittler: dort verkauft man direkt zum normalen Preis.
 */
export function bucheVermittler(
  gameState: GameState,
  input: { teamId: string; activePlayerId: string; quelle: "mensch" | "ki" },
): VermittlerErgebnis {
  if (!vermittlerAktiv(gameState)) return { ok: false, grund: "regel_aus" };
  if (isTransferSellPhaseOpen(gameState)) return { ok: false, grund: "fenster_offen_direkt_verkaufen" };
  const platz = gameState.rosters.find((r) => r.id === input.activePlayerId);
  if (!platz || platz.teamId !== input.teamId) return { ok: false, grund: "spieler_nicht_im_team" };
  if (istVerletzt(gameState, platz.playerId, input.teamId)) return { ok: false, grund: "verletzt" };
  const bisher = gameState.seasonState.verkaufVormerkungen ?? [];
  if (bisher.some((v) => v.teamId === input.teamId && v.activePlayerId === input.activePlayerId && v.vermittler)) {
    return { ok: false, grund: "schon_zugesagt" };
  }
  if (vermittlerZusagenFuer(gameState, input.teamId).length >= VERMITTLER_MAX_JE_TEAM) return { ok: false, grund: "zu_viele" };
  const angebot = vermittlerAngebotFuer(gameState, input.activePlayerId);
  if (!angebot) return { ok: false, grund: "kein_marktwert" };
  const faktor =
    runde3(angebot.faktorMin + (angebot.faktorMax - angebot.faktorMin) * streuung(`${gameState.season.id}:${platz.id}:${platz.playerId}`));
  const vermittler = {
    mwFix: angebot.mwFix,
    faktorMin: angebot.faktorMin,
    faktorMax: angebot.faktorMax,
    faktor,
    preis: rundeC(angebot.mwFix * faktor),
    quelle: input.quelle,
  };
  const vorhanden = bisher.find((v) => v.teamId === input.teamId && v.activePlayerId === input.activePlayerId);
  const vormerkung: VerkaufVormerkung = vorhanden
    ? { ...vorhanden, vermittler }
    : {
        id: `vormerkung-${input.teamId}-${input.activePlayerId}`,
        teamId: input.teamId,
        activePlayerId: input.activePlayerId,
        playerId: platz.playerId,
        seasonId: gameState.season.id,
        vorgemerktAm: gameState.matchdayState.matchdayId ?? null,
        marktwertDamals: angebot.mwFix,
        vermittler,
      };
  const liste = vorhanden ? bisher.map((v) => (v === vorhanden ? vormerkung : v)) : [...bisher, vormerkung];
  return {
    ok: true,
    vormerkung,
    gameState: { ...gameState, seasonState: { ...gameState.seasonState, verkaufVormerkungen: liste } },
  };
}

/** Eine Zusage ist verbindlich; die normale Vormerkung darf nicht zurueckgenommen werden, solange das Feld steht. */
export function istVermittlerZusage(gameState: GameState, teamId: string, activePlayerId: string): boolean {
  return (gameState.seasonState.verkaufVormerkungen ?? []).some((v) => v.teamId === teamId && v.activePlayerId === activePlayerId && v.vermittler);
}

/**
 * KI-SEITE (Spieltagsabschluss, nie beim Klick): ein KI-Team mit ZU VOLLEM Kader (ueber dem Wunschkader `playerOpt`) schickt seine
 * Ueberzaehligen zum Vermittler, die schwaechsten ausserhalb des Kerns zuerst (dieselbe Auswahl wie die Transferliste, Grund „ueberzaehlig“).
 * Hoechstens die Zahl der Ueberzaehligen, nie ueber die Obergrenze je Team; Menschen-Teams fasst die KI nicht an.
 */
export function kiVermittlerAbschluss(gameState: GameState, matchdayId?: string | null): GameState {
  if (!vermittlerAktiv(gameState, matchdayId) || isTransferSellPhaseOpen(gameState)) return gameState;
  let stand = gameState;
  for (const team of gameState.teams) {
    if (!steuertKiTeam(stand, team.teamId)) continue;
    const kandidaten = kiListenKandidaten(stand, team.teamId).filter((k) => k.grund === "ueberzaehlig");
    for (const kandidat of kandidaten) {
      const ergebnis = bucheVermittler(stand, { teamId: team.teamId, activePlayerId: kandidat.activePlayerId, quelle: "ki" });
      if (ergebnis.ok) stand = ergebnis.gameState;
    }
  }
  return stand;
}
