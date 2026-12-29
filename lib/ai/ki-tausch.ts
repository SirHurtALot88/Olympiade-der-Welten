/**
 * OHNE TAUSCH (Chris 22.12., Stempel `kiOhneTausch`, `lib/resolve/ki-ohne-tausch.ts`): Spieler gegen Spieler gibt es nicht. Die Auswahl hier bleibt (welcher eigene Spieler geht), er wird aber
 * NORMAL an einen dritten Klub verkauft, nie an den Verkaeufer des Ziels und nie an den freien Markt. Das folgende gilt ohne den Stempel.
 *
 * KI-TAUSCH (Chris 21.12., Stempel `kiAngebote`): ein KI-Team, dessen Gehaltsrahmen nach dem Draft voll oder ueberzogen ist, darf einen fremden Spieler
 * trotzdem holen, wenn dafuer ein eigener Spieler geht, der das Gehalt deckt. Der Kauf rechnet dann mit dem Rahmen PLUS dem Gehalt des Abgangs,
 * dieselbe Rechnung wie der Vorstand beim Kauf nach dem Abgang. Der Abgang ist FEST an den Kauf gekoppelt: er wird erst im Wechsel selbst
 * verkauft (vor dem Kauf, am freien Markt), scheitert der Kauf, wird alles zurueckgenommen. So steigt das Gesamtgehalt nie ueber den Rahmen.
 * ERSTE WAHL ist ein echter Tausch: der VERKAEUFER uebernimmt den Abgang (Marktwert als Preis, sein Gehalt muss in den Rahmen des Verkaeufers nach dem Abgang des
 * Ziels passen), dann bleiben beide Kader gleich gross und der Mindestkader des Verkaeufers sperrt nicht. Passt das nicht, geht der Abgang notfalls an den freien Markt
 * (Ausfuehrung: `lib/market/ki-tausch-ausfuehrung.ts`). Gehoert das Ziel einem Menschen, gibt es keinen Tausch, nur Geld (kein ungefragter Tauschspieler).
 * Der Kader des Kaeufers bleibt gleich gross (1 gegen 1), ein volles Kaeufer-Team darf deshalb auch bieten. Rein, ohne Zustand; je eine Zeile in `kaeufer-gebot.ts`,
 * `ki-angebote.ts`, `ki-kaeufer-ablauf.ts` und `angebot-vorgang.ts` ruft diese Dateien.
 */
import { haltefristSperrt } from "@/lib/market/haltefrist";
import { haltefristAktivFuer } from "@/lib/resolve/haltefrist";
import { istFrischVerlaengert } from "@/lib/market/verlaengert-sperre";
import { gemerktJe, spielerJeKennung } from "@/lib/foundation/rechen-merker";
import { buildSoldPlayerSeasonBans } from "@/lib/market/transfer-sold-cooldown";
import { istUnverkaeuflich } from "@/lib/market/unverkaeuflich";
import type { GameState } from "@/lib/data/olyDataTypes";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { kaufRahmen } from "@/lib/finance/vorstand-budgetfreigabe";
import { rosterMaxFuer } from "@/lib/ai/organic-squad/types";
import { mehrWechselAktivFuer } from "@/lib/resolve/mehr-wechsel";
import { gehaltPufferTeam } from "@/lib/resolve/gehalt-puffer";
import { kaderPlusFuer } from "@/lib/resolve/kader-regel";
import { kiAngeboteAktivFuer } from "@/lib/resolve/ki-angebote";

/** Die besten so vielen Spieler (nach Marktwert) gibt ein Team nie als Abgang her (Kaderstaerke zaehlt die besten 6). */
const TAUSCH_GESCHUETZT = 6;

export type TauschAbgang = { playerId: string; salary: number };

/** VOLLTAUSCH (Stempel `gehaltPuffer`): der Neue muss so viel mehr Marktwert haben als der Abgang (dieselbe Marke wie das Aufruesten im Ausland). */
export const TAUSCH_KLAR_BESSER = 1.15;

/**
 * VOLLTAUSCH (Stempel `gehaltPuffer`, 22.12.): ein KI-Klub mit vollem Kader darf fuer einen klar besseren Spieler einen eigenen abgeben, auch wenn sein Gehaltsrahmen noch Platz hat.
 * Bezahlt wird wie jeder Kauf aus dem Puffer; der Abgang geht direkt an den Verkaeufer (nie an den freien Markt).
 */
export function volltauschFuer(gameState: GameState, teamId: string): boolean {
  if (!(gehaltPufferTeam(gameState, teamId) || mehrWechselAktivFuer(gameState)) || !kiTauschAktivFuer(gameState)) return false;
  return gameState.rosters.filter((eintrag) => eintrag.teamId === teamId).length >= rosterMaxFuer(kaderPlusFuer(gameState));
}

/** MEHR WECHSEL: wer in dieser Saison schon abgegeben wurde, zieht nicht noch einmal um (weder als Abgang noch als Ziel). Ohne den Stempel leer. */
export function schonGewechselt(gameState: GameState): ReadonlySet<string> {
  if (!mehrWechselAktivFuer(gameState)) return new Set();
  // Nur Abgaben DIESER Saison: die Kaufsperre reicht sonst auch ins Vorjahresfenster und legte zu viele Spieler still.
  return new Set([...buildSoldPlayerSeasonBans(gameState, gameState.season.id).values()].filter((b) => b.verkauftInSaison === gameState.season.id).map((b) => b.playerId));
}

/** Die Abgaenge, die ueberhaupt in Frage kommen (nicht unter den besten sechs), billigster Marktwert zuerst. */
export function tauschKandidaten(gameState: GameState, teamId: string) {
  // Im Spieltagsabschluss je Spielstand und Team einmal: jedes Kaufziel fragt erneut (nur lesen, die Liste ist geteilt).
  return gemerktJe("tausch-kandidaten", gameState, teamId, () => tauschKandidatenRoh(gameState, teamId));
}

function tauschKandidatenRoh(gameState: GameState, teamId: string) {
  const spielerJeId = spielerJeKennung(gameState.players);
  const gewechselt = schonGewechselt(gameState);
  return gameState.rosters
    .filter((eintrag) => eintrag.teamId === teamId)
    .map((eintrag) => ({ eintrag, wert: marktwertFuer(gameState, spielerJeId.get(eintrag.playerId)) }))
    .sort((a, b) => b.wert - a.wert || (a.eintrag.playerId < b.eintrag.playerId ? -1 : 1))
    .slice(TAUSCH_GESCHUETZT)
    .filter((zeile) => !gewechselt.has(zeile.eintrag.playerId) && !istUnverkaeuflich(gameState, zeile.eintrag.playerId) && !istFrischVerlaengert(gameState, zeile.eintrag.playerId) && !haltefristSperrt(gameState, zeile.eintrag.teamId, zeile.eintrag.playerId))
    .sort((a, b) => a.wert - b.wert || (a.eintrag.playerId < b.eintrag.playerId ? -1 : 1));
}

/** Gilt der Tausch in diesem Spielstand? Hinter `kiAngebote` (Rueckweg `OLY_KI_ANGEBOTE=alt`). */
export function kiTauschAktivFuer(gameState: GameState): boolean {
  return kiAngeboteAktivFuer(gameState);
}

/**
 * Der Spieler, den `teamId` fuer ein Ziel mit `zielGehalt` abgibt: nicht unter den besten sechs, nicht schon vergeben, sein Gehalt deckt das, was am Rahmen fehlt
 * (`zielGehalt - frei`). Unter den passenden der mit dem kleinsten Marktwert (Gleichstand nach Kennung). `null`, wenn keiner passt.
 */
export function waehleTauschAbgang(
  gameState: GameState,
  teamId: string,
  zielGehalt: number,
  frei: number,
  vergeben: ReadonlySet<string>,
  /** Das Verkaeufer-Team: sein Rahmen nach dem Abgang des Ziels bestimmt, welches Gehalt es zuruecknehmen kann (`null` = unbegrenzt). */
  verkaeuferKapazitaet: number | null = null,
  /** VOLLTAUSCH: Marktwert des Ziels. Gesetzt, muss das Ziel klar besser sein und der Verkaeufer den Abgang nehmen koennen (Direktgeschaeft). */
  volltauschZielwert: number | null = null,
  /** OHNE TAUSCH: nur Spieler, für die es einen Abnehmer gibt (`ki-tausch-abnehmer.ts`). Wird erst zuletzt gefragt, billigster zuerst. */
  abnehmbar: ((playerId: string) => boolean) | null = null,
  /** HALTEFRIST: Marktwert des Ziels. Ein Tausch muss sich lohnen: der Neue klar wertvoller oder klar billiger als der Abgang. */
  zielwert: number | null = null,
): TauschAbgang | null {
  const noetig = zielGehalt - frei;
  const passend = tauschKandidaten(gameState, teamId).filter(
    (zeile) =>
      !vergeben.has(zeile.eintrag.playerId) &&
      (zeile.eintrag.salary ?? 0) >= noetig - 1e-9 &&
      (volltauschZielwert == null || volltauschZielwert >= TAUSCH_KLAR_BESSER * zeile.wert - 1e-9) &&
      (zielwert == null || !haltefristAktivFuer(gameState) || zielwert >= TAUSCH_KLAR_BESSER * zeile.wert - 1e-9 || zielGehalt <= (zeile.eintrag.salary ?? 0) / TAUSCH_KLAR_BESSER + 1e-9),
  );
  if (passend.length === 0) return null;
  // Erste Wahl: der Verkaeufer kann ihn nehmen; sonst der billigste, der das Gehalt deckt (Ausfuehrung dann notfalls ueber den freien Markt, nie beim Volltausch).
  const beimVerkaeufer = verkaeuferKapazitaet == null ? passend : passend.filter((zeile) => (zeile.eintrag.salary ?? 0) <= verkaeuferKapazitaet + 1e-9);
  if (volltauschZielwert != null && beimVerkaeufer.length === 0) return null;
  const reihe = beimVerkaeufer.length > 0 ? beimVerkaeufer : passend;
  const wahl = abnehmbar ? reihe.find((zeile) => abnehmbar(zeile.eintrag.playerId)) : reihe[0];
  if (!wahl) return null;
  return { playerId: wahl.eintrag.playerId, salary: wahl.eintrag.salary ?? 0 };
}

/** Das Gehalt, das der Verkaeufer nach dem Abgang von `zielGehalt` noch aufnehmen kann (`null` = Rahmen nicht gedeckelt). */
export function verkaeuferKapazitaetFuer(gameState: GameState, verkaeuferTeamId: string, zielGehalt: number): number | null {
  const rahmen = kaufRahmen(gameState, verkaeuferTeamId);
  if (!rahmen.gedeckelt) return null;
  return Math.max(0, rahmen.gehaltFrei + zielGehalt);
}

/** Haengt den gekoppelten Abgang an einen eben angelegten Vorgang (die Angebotswege kennen kein Feld dafuer). Ohne Abgang dieselbe Referenz. */
export function mitTauschAbgang(gameState: GameState, angebotId: string, abgang: string | null | undefined): GameState {
  if (!abgang) return gameState;
  return {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      angebote: (gameState.seasonState.angebote ?? []).map((eintrag) => (eintrag.id === angebotId ? { ...eintrag, tauschAbgangPlayerId: abgang } : eintrag)),
    },
  };
}
