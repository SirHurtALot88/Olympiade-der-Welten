/**
 * SPIELERVERMITTLER (Chris 19.12., Stempel `seasonState.spielervermittler`, Regel `lib/resolve/spielervermittler.ts`, Doku `docs/regeln/spielervermittler.md`).
 *
 * Wie im Football Manager: ein Vermittler bietet den Spieler an und sucht ihm im naechsten Transferfenster (Saisonmitte oder Saisonende) ein Team,
 * zu einem Preis am UNTEREN Ende des Marktwerts. Sofort-Verkauf gibt es nicht (Chris 18.12.).
 * Chris 19.12. 17:35: KEIN garantierter Verkauf und KEIN Geister-Transfer. Der Vermittler muss ein Team finden, das den Spieler REAL abnimmt.
 *
 * Aufbau auf der Verkaufs-Vormerkung (`verkauf-vormerkung.ts`): derselbe Eintrag in `seasonState.verkaufVormerkungen`, nur mit dem Feld `vermittler`.
 * Im Fenster (`spielervermittler-markt.ts`) sucht der Vermittler unter den KI-Teams einen Kaeufer mit BEDARF (Nutzen der Kaeufer-Bewertung KB1a)
 * und GELD (Kaufbudget, Vorstand, Kaderplatz). Nur wenn der Kauf wirklich durchgeht, wechselt der Spieler zu diesem Team, zum Preis in der Spanne
 * (so hoch wie der Kaeufer zahlen will, hoechstens das obere Ende). Findet sich keiner, bleibt der Spieler und es gibt eine Meldung; kein Pool,
 * kein Systemkaeufer. Menschen-Teams sind nie Kaeufer. Zuruecknehmen geht bis dahin jederzeit.
 *
 * Spanne: 55 bis 75 Prozent des Marktwerts je nach Restlaufzeit (lange Vertraege sind mehr wert), vier Prozentpunkte breit. Das Alter fliesst ein,
 * sobald es im Spiel gefuehrt wird (`altersZuschlag`, heute 0). Verletzte nimmt der Vermittler nicht (Meta-Gaming).
 * Mehrspieler: je Team getrennt, hoechstens `VERMITTLER_MAX_JE_TEAM` zugleich.
 */
import { haltefristSperrt } from "@/lib/market/haltefrist";
import { haltungHaelt } from "@/lib/market/klub-haltung";
import { handelsUntergrenze } from "@/lib/finance/handelsklub";
import { merkeVermittlerVersuch } from "@/lib/market/vermittler-bieter";
import { frischVerlaengertGrund, type FrischVerlaengertGrund } from "@/lib/market/verlaengert-sperre";
import type { GameState } from "@/lib/data/olyDataTypes";
import { VERMITTLER_VW_MAX, VERMITTLER_VW_MIN, VERMITTLER_VW_SCHAETZUNG, vermittlerGebuehrAuf } from "@/lib/market/verkaufs-chance";
import { mindestVorschlag, vermittlerBieterRegel } from "@/lib/market/vermittler-bieter";
import { kiErsatzLohnt } from "@/lib/contracts/handgeld-spielstand";
import { verkaufsWegeAktivFuer } from "@/lib/resolve/verkaufs-wege";
import { abloeseFuer, restSaisonenMitBruchteil, inGeldnot } from "@/lib/market/abloese-modell";
import { normalPreisAktivFuer } from "@/lib/resolve/normal-preis";
import { alleTransferlisten, kiListenKandidaten, steuertKiTeam } from "@/lib/market/transferliste";
import { spieltageSeit, listenKaderFrei } from "@/lib/market/ki-markt-annahme";
import { vertragsMitteAktivFuer } from "@/lib/resolve/vertrags-mitte";
import { kiMarktListeAktivFuer } from "@/lib/resolve/ki-markt-liste";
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
/** NORMALPREIS: der Vermittler liegt immer unter dem Verkaufswert, rund 80 %. */
export const VERMITTLER_VERKAUFSWERT_MIN = 0.78;
export const VERMITTLER_VERKAUFSWERT_MAX = 0.82;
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
  /** VERKAUFSWEGE: was der Vermittler erwartet ("etwa"); das Angebot streut darum. */
  schaetzung?: number;
  /** NORMALPREIS: die Faktoren gelten auf den Verkaufswert statt auf den Marktwert. */
  basis?: "verkaufswert";
};

export type VermittlerAblehnung =
  | "regel_aus"
  | "spieler_nicht_im_team"
  | "verletzt"
  | "schon_beauftragt"
  | "zu_viele"
  | "kein_marktwert"
  | "haltefrist"
  | FrischVerlaengertGrund;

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
  if (spieler && normalPreisAktivFuer(gameState)) {
    // Wer den Vermittler fragt, bietet selbst an: kein Abschlag fuer „überzählig“ (ausser Geldnot), auch bei der KI schon vor dem Auftrag.
    const anbieter = verkaufsWegeAktivFuer(gameState) && !inGeldnot(gameState, eintrag.teamId) ? { abgabedruck: 0 } : {};
    const normal = abloeseFuer(gameState, spieler, eintrag, { ohneStempel: true, ...anbieter })?.richtpreis;
    if (normal != null && normal > 0) {
      const wege = verkaufsWegeAktivFuer(gameState);
      const min = wege ? VERMITTLER_VW_MIN : VERMITTLER_VERKAUFSWERT_MIN;
      const max = wege ? VERMITTLER_VW_MAX : VERMITTLER_VERKAUFSWERT_MAX;
      return {
        mwFix: rundeC(mw),
        faktorMin: min,
        faktorMax: max,
        preisMin: rundeC(normal * min),
        preisMax: rundeC(normal * max),
        ...(wege ? { schaetzung: rundeC(normal * VERMITTLER_VW_SCHAETZUNG) } : {}),
        restSaisons,
        basis: "verkaufswert",
      };
    }
  }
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

/** Ohne eigene Angabe: der Mensch beim Verkaufswert, die KI am unteren Ende ihrer Spanne. */
function mindestPreisFuer(angebot: VermittlerAngebot, input: { quelle: "mensch" | "ki"; mindestPreis?: number | null }): number {
  if (input.mindestPreis != null && Number.isFinite(input.mindestPreis) && input.mindestPreis > 0) return rundeC(input.mindestPreis);
  return input.quelle === "ki" ? angebot.preisMin : mindestVorschlag(vermittlerVerkaufswert(angebot));
}

/** Der Verkaufswert hinter der Spanne. */
export function vermittlerVerkaufswert(angebot: VermittlerAngebot): number {
  return angebot.basis === "verkaufswert" && angebot.faktorMax > 0 ? rundeC(angebot.preisMax / angebot.faktorMax) : angebot.mwFix;
}

export function vermittlerAuftraegeFuer(gameState: GameState, teamId: string): VerkaufVormerkung[] {
  // Verkaufte Spieler zaehlen nicht mehr gegen die Grenze.
  return (gameState.seasonState.verkaufVormerkungen ?? []).filter((v) => v.teamId === teamId && v.vermittler && gameState.rosters.some((r) => r.id === v.activePlayerId));
}

/**
 * Bucht den Vermittler-Auftrag. Rein. Ist der Spieler schon normal vorgemerkt, wird dieselbe Vormerkung zum Vermittler-Auftrag (ein Eintrag je Spieler).
 * Im offenen Fenster geht das auch (Chris 22.12.: kein Sofortverkauf an niemanden mehr): die Route fuehrt den Auftrag dann gleich aus.
 */
export function bucheVermittler(
  gameState: GameState,
  input: { teamId: string; activePlayerId: string; quelle: "mensch" | "ki"; mindestPreis?: number | null },
): VermittlerErgebnis {
  if (!vermittlerAktiv(gameState)) return { ok: false, grund: "regel_aus" };
  const platz = gameState.rosters.find((r) => r.id === input.activePlayerId);
  if (!platz || platz.teamId !== input.teamId) return { ok: false, grund: "spieler_nicht_im_team" };
  if (istVerletzt(gameState, platz.playerId, input.teamId)) return { ok: false, grund: "verletzt" };
  const frisch = frischVerlaengertGrund(gameState, platz.playerId);
  if (frisch) return { ok: false, grund: frisch };
  const bisher = gameState.seasonState.verkaufVormerkungen ?? [];
  if (bisher.some((v) => v.teamId === input.teamId && v.activePlayerId === input.activePlayerId && v.vermittler)) {
    return { ok: false, grund: "schon_beauftragt" };
  }
  if (vermittlerAuftraegeFuer(gameState, input.teamId).length >= VERMITTLER_MAX_JE_TEAM) return { ok: false, grund: "zu_viele" };
  const roh = vermittlerAngebotFuer(gameState, input.activePlayerId);
  if (!roh) return { ok: false, grund: "kein_marktwert" };
  if (input.quelle === "ki" && (haltefristSperrt(gameState, input.teamId, platz.playerId, roh.preisMin) || haltungHaelt(gameState, input.teamId, platz.playerId))) return { ok: false, grund: "haltefrist" };
  // HANDELSKLUB: auch ueber den Vermittler nie unter seiner Untergrenze.
  const boden = input.quelle === "ki" ? handelsUntergrenze(gameState, input.teamId, platz.playerId) : null;
  const angebot = boden != null && boden > roh.preisMin ? { ...roh, preisMin: boden, preisMax: Math.max(roh.preisMax, boden) } : roh;
  const vermittler = {
    mwFix: angebot.mwFix,
    faktorMin: angebot.faktorMin,
    faktorMax: angebot.faktorMax,
    preisMin: angebot.preisMin,
    preisMax: angebot.preisMax,
    quelle: input.quelle,
    // VERMITTLER_BIETER (27.12.): nur Auftraege mit Mindestpreis laufen ueber die Bieter; alte Auftraege behalten ihren Weg.
    ...(vermittlerBieterRegel(gameState) ? { mindestPreis: mindestPreisFuer(angebot, input) } : {}),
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
  const zaehle = (stand: GameState) => (vermittler.mindestPreis != null ? merkeVermittlerVersuch(stand, platz.playerId) : stand);
  return {
    ok: true,
    vormerkung,
    gameState: zaehle({ ...gameState, seasonState: { ...gameState.seasonState, verkaufVormerkungen: liste } }),
  };
}

/**
 * KI-SEITE (Spieltagsabschluss, nie beim Klick): ein KI-Team mit ZU VOLLEM Kader (ueber dem Wunschkader `playerOpt`) schickt seine
 * Ueberzaehligen zum Vermittler, die schwaechsten ausserhalb des Kerns zuerst (dieselbe Auswahl wie die Transferliste, Grund „ueberzaehlig“).
 * Hoechstens die Zahl der Ueberzaehligen, nie ueber die Obergrenze je Team; Menschen-Teams fasst die KI nicht an.
 */
export function kiVermittlerAbschluss(gameState: GameState, matchdayId?: string | null): GameState {
  if (!vermittlerAktiv(gameState, matchdayId) || isTransferSellPhaseOpen(gameState)) return gameState;
  if (kiMarktListeAktivFuer(gameState, matchdayId)) return kiVermittlerAusDerListe(gameState);
  let stand = gameState;
  for (const team of gameState.teams) {
    if (!steuertKiTeam(stand, team.teamId)) continue;
    const kandidaten = kiListenKandidaten(stand, team.teamId).filter((k) => k.grund === "ueberzaehlig");
    for (const kandidat of kandidaten) {
      if (!kiVermittlerLohnt(stand, team.teamId, kandidat.activePlayerId)) continue;
      const ergebnis = bucheVermittler(stand, { teamId: team.teamId, activePlayerId: kandidat.activePlayerId, quelle: "ki" });
      if (ergebnis.ok) stand = ergebnis.gameState;
    }
  }
  return stand;
}

/** Handgeld nach Marktwert: die KI beauftragt den Vermittler nur, wenn sein Nettoerloes (Schaetzung minus Gebuehr) den Ersatz samt Handgeld lohnt. */
function kiVermittlerLohnt(gameState: GameState, teamId: string, activePlayerId: string): boolean {
  const eintrag = gameState.rosters.find((r) => r.id === activePlayerId);
  const angebot = vermittlerAngebotFuer(gameState, activePlayerId);
  if (!eintrag || !angebot) return true;
  const schaetzung = angebot.schaetzung ?? (angebot.preisMin + angebot.preisMax) / 2;
  return kiErsatzLohnt(gameState, teamId, eintrag.playerId, schaetzung - vermittlerGebuehrAuf(schaetzung));
}

/** Ab dieser Dringlichkeit geht der Klub sofort zum Vermittler; darunter erst nach einigen erfolglosen Spieltagen (etwa ab Spieltag 9). */
export const KI_VERMITTLER = { sofortAb: 0.75, spaeterAb: 0.45, abSpieltag: 9, wartezeit: 4 } as const;

/**
 * KI_MARKT_LISTE (Chris 22.12.: „erstmal auf die Transferliste … wenn das nicht funktioniert … Spielervermittler an Spieltag 9 oder 10“):
 * je Klub hoechstens EINEN Spieler je Abschluss, den dringendsten; wer viel Risiko sieht, gibt also einen ab und behaelt die uebrigen auf der Liste.
 */
function kiVermittlerAusDerListe(gameState: GameState): GameState {
  const spieltag = (gameState.season.matchdayIds ?? []).indexOf(gameState.matchdayState.matchdayId ?? "") + 1;
  const umworben = new Set((gameState.seasonState.angebote ?? []).filter((a) => a.seasonId === gameState.season.id && (a.status === "offen" || a.status === "angenommen")).map((a) => a.playerId));
  // VERTRAGS_MITTE: ueber auslaufende Vertraege entscheidet erst das Ende des Mitte-Fensters (`fuehreVertragsMitteAbgabenAus`).
  const mitte = vertragsMitteAktivFuer(gameState);
  const faellig = alleTransferlisten(gameState)
    .filter((e) => e.quelle === "ki" && steuertKiTeam(gameState, e.teamId) && !umworben.has(e.playerId) && !(mitte && e.grund === "letztes-jahr"))
    .filter((e) => {
      const drang = e.drang ?? 0;
      return drang >= KI_VERMITTLER.sofortAb || (drang >= KI_VERMITTLER.spaeterAb && spieltag >= KI_VERMITTLER.abSpieltag && spieltageSeit(gameState, e.seit, e.seasonId) >= KI_VERMITTLER.wartezeit);
    })
    .sort((a, b) => (b.drang ?? 0) - (a.drang ?? 0) || (b.chance ?? 0) - (a.chance ?? 0) || a.activePlayerId.localeCompare(b.activePlayerId));
  let stand = gameState;
  const versorgt = new Set<string>();
  for (const eintrag of faellig) {
    if (versorgt.has(eintrag.teamId) || !listenKaderFrei(stand, eintrag.teamId, eintrag.playerId)) continue;
    if (!kiVermittlerLohnt(stand, eintrag.teamId, eintrag.activePlayerId)) continue;
    const ergebnis = bucheVermittler(stand, { teamId: eintrag.teamId, activePlayerId: eintrag.activePlayerId, quelle: "ki" });
    if (ergebnis.ok || ergebnis.grund === "schon_beauftragt") versorgt.add(eintrag.teamId);
    if (ergebnis.ok) stand = ergebnis.gameState;
  }
  return stand;
}
