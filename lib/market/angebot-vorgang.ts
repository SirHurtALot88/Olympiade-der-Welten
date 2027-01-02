/**
 * ANGEBOTE ZWISCHEN TEAMS, V1 (Chris 19.12.: „KI kann auch immer Angebote machen und erhalten und annehmen ... GENAU wie der Spieler“;
 * Stempel `seasonState.angebotVorgang`, Regel `lib/resolve/angebot-vorgang.ts`, Doku `docs/regeln/angebote.md`, Plan `transferwelt/angebote-v1-plan.md`).
 *
 * EIN VORGANG: ein Team bietet einen Betrag fuer einen Spieler MIT Vertrag bei einem anderen Team (`seasonState.angebote`).
 *   - JEDERZEIT anlegen und zuruecknehmen; der Betrag ist im Budget des Kaeufers reserviert (`angebotReserviert`, zaehlt in `kaufReserviert`).
 *   - ANTWORT DER VERKAEUFER-KI im Spieltagsabschluss, ohne Wuerfel: Betrag >= Richtpreis (`verkaeuferPreis`) = Annahme; im Band
 *     `ANGEBOT_BAND_UNTEN` bis 100 % darunter = Gegenforderung in Hoehe des Richtpreises; sonst Absage. Absage auch bei „nicht zu haben“ und am
 *     Mindestkader. Ein menschliches Team als Verkaeufer antwortet im Postfach (Annehmen, Gegenforderung, Ablehnen), ausser es hat den Bereich
 *     Transfers an die KI delegiert. Nie wartet ein Spieltag: unbeantwortet verfaellt ein Vorgang nach `ANGEBOT_FRIST_ABSCHLUESSE` Abschluessen.
 *   - AUSFUEHRUNG nur im offenen Fenster (Saisonmitte, Saisonwechsel; kein Sofort, kein Abschlag), Hoechstgebot zuerst, bei Gleichstand der Mensch
 *     vor der KI. Zwei echte Buchungen wie beim Spielervermittler: Verkauf zum Betrag (Erloes abzueglich Restgehalt wie jeder Verkauf), Kauf zum
 *     selben Betrag (Kasse, Vorstand, Kaderplatz, Gehalt wie jeder Kauf). Geht der Kauf nicht, wird der Verkauf zurueckgenommen, der Vorgang
 *     faellt mit Grund weg. Ist das Fenster beim Anlegen schon offen, laeuft Antwort und Wechsel sofort danach (`fuehreAngeboteAus`).
 * V1 kennt keine Zusage des Spielers (V2) und keine KI als Anbieter (V3); `anbieterart: "ki"` und die Wege dafuer sind vorbereitet.
 */
import { ueberhangFensterOffen } from "@/lib/market/fenster-ueberhang-lage";
import { zusagenReserviert } from "@/lib/market/kauf-zusage";
import { haltefristSperrt, kiRueckholSperre } from "@/lib/market/haltefrist";
import { haltungHaelt } from "@/lib/market/klub-haltung";
import { beginneVorgemerkt, gehaltOhneKuerzung } from "@/lib/contracts/abstiegs-klausel";
import { abloeseFuerMitStufe } from "@/lib/market/abloese-modell";
import { handelsUntergrenze } from "@/lib/finance/handelsklub";
import { begrenzeForderung } from "@/lib/market/forderungs-obergrenze";
import { meldeWechselAnteil } from "@/lib/season/wechsel-fortschritt";
import { vollzugsTaktVoll, zaehleVollzug } from "@/lib/market/vollzugs-takt";
import { frischVerlaengertGrund, type FrischVerlaengertGrund } from "@/lib/market/verlaengert-sperre";
import { beraterHaken } from "@/lib/ai/berater-haken";
import { angebotVomKaeuferBestaetigt, angebotWartetAufBestaetigung } from "@/lib/market/abschluss-bestaetigung";
import { nurNochAbloesefrei } from "@/lib/market/vorvertrag-lesen";
import { istUnverkaeuflich, UNVERKAEUFLICH_GRUND } from "@/lib/market/unverkaeuflich";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { istKiTeam } from "@/lib/ai/ki-merkliste";
import { kaderVollFuerKauf } from "@/lib/foundation/entwicklungsplaetze-kader";
import { kaderAmWechselAktiv, kaderBewegungenFuer, kiAbgabeErlaubt, wartetAufAuslandsVerkauf } from "@/lib/market/erwarteter-kader";
import { MW_PARAMETER } from "@/lib/ai/mehr-wechsel-parameter";
import { mehrWechselAktivFuer } from "@/lib/resolve/mehr-wechsel";
import { neuerKvCache } from "@/lib/ai/kaeufer-verfuegbarkeit";
import { standMitFestenVerkaeufen } from "@/lib/market/feste-verkaeufe";
import { vermittlerBieterAktivFuer } from "@/lib/resolve/vermittler-bieter";
import { sichereHandschlaege, zusageHindernis } from "@/lib/market/handschlag-pruefung";
import { rosterMaxFuer, rosterMinFuer } from "@/lib/ai/organic-squad/types";
import type { AngebotKlauseln, AngebotStatus, AngebotVorgangRecord, GameLogEntry, GameState, KaderRolle, Player } from "@/lib/data/olyDataTypes";
import {
  ABLOESE_ABZINSUNG,
  abloeseRatenBegrenzen,
  ersteRateSaisonFuerAngebot,
  fuegeRatenplanHinzu,
  ratenAnteilDerSaison,
  ratenFaktor,
  verkaeuferKassenlage,
  verkaeuferRatenUrteil,
} from "@/lib/finance/abloese-raten";
import { kaderJahresgehaltAmSpieltag } from "@/lib/finance/finanzen-je-spieltag";
import { abloeseGrenze, kaufRahmen } from "@/lib/finance/vorstand-budgetfreigabe";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { angebotLebt, angeboteVonKaeufer } from "@/lib/market/angebot-lesen";
import { ANGEBOT_MAX_OFFEN_JE_KAEUFER, gespraechGrund } from "@/lib/market/angebot-gespraech";
import { ANGEBOT_MAX_VIELFACHES_MW, kaufReserviertGesamt, vorstandGibtAbloeseFrei } from "@/lib/market/kauf-reserve";
export { ANGEBOT_MAX_VIELFACHES_MW, kaufReserviertGesamt, vorstandGibtAbloeseFrei };
import { verkaeuferPreis } from "@/lib/market/angebot-preis";
import { hoechstensKaufpreis, vertragslosHoechstpreis } from "@/lib/market/schnaeppchen-weiterverkauf";
import { klubPreisGrenze } from "@/lib/market/stars-halten";
import { auslandVertragVon, istAuslandKlubId, sichtFuerSpieler, sichtFuerVerein, vereinsName } from "@/lib/market/ausland-direktkauf";
import { istMittelFensterOffen } from "@/lib/market/transfer-mitte-fenster";
import { istWechselFensterOffen } from "@/lib/market/transfer-wechsel-fenster";
import { isTransferBuyPhaseOpen } from "@/lib/market/transfer-window-policy";
import { executeLocalTransfermarktBuy, executeLocalTransfermarktSell, previewLocalTransfermarktBuy, resolveTransferBuyAffordabilityCash } from "@/lib/market/transfermarkt-local-service";
import { transferImmerAktiv } from "@/lib/market/vormerk-regel";
import type { PersistenceService } from "@/lib/persistence/types";
import { VERHANDLUNG, schreibeVerhandlungsStand, verhandlungsKontext, verhandlungsAbstand, verhandlungsStandFuer, verhandlungsUrteil, verhandlungsWunsch, type AngebotPaket, type VerhandlungsKontext, type VerhandlungsWunsch } from "@/lib/market/angebot-verhandlung";
import { vorliebeHinweis } from "@/lib/market/angebot-verhandlung-text";
import { zaehleVerhandlung, type VerhandlungsEreignis } from "@/lib/market/verhandlung-zaehler";
import { kiOhneTauschAktivFuer } from "@/lib/resolve/ki-ohne-tausch";
import { ZWEI_JA_KLUB_NEIN, ZWEI_JA_SPIELER_NEIN, zweiJaFuerKauf } from "@/lib/wechsel/zwei-ja-spielstand";
import { gehaltAusJahresplan } from "@/lib/foundation/player-economy-contract";
import { mindestGehaltFuerSpieler, mindestGehaltImWechsel, mitWechselGehalt } from "@/lib/market/wechsel-gehalt";
import { fuehreTauschAbgangAus } from "@/lib/market/ki-tausch-ausfuehrung";
import { OHNE_TAUSCH_MINDESTKADER } from "@/lib/resolve/ki-ohne-tausch";
import { vermittlerGebuehrAuf } from "@/lib/market/verkaufs-chance";
import { handschlagFuer, meldeGeplatzteEinigungen } from "@/lib/market/handschlag";
import { verkaufsWegeAktivFuer } from "@/lib/resolve/verkaufs-wege";
import { abloeseRatenAktivFuer } from "@/lib/resolve/abloese-raten";
import { SCHON_VERKAUFT_GRUND, verrechneVorab, vorabGebuehr, vorabOffen, vorabVerrechnet } from "@/lib/finance/transfer-geld-vorab";
import { ANGEBOT_FRIST_ABSCHLUESSE, angebotVorgangFuer } from "@/lib/resolve/angebot-vorgang";
import { kiAngeboteAktivFuer } from "@/lib/resolve/ki-angebote";
import { kaderMinPlusFuer, kaderPlusFuer } from "@/lib/resolve/kader-regel";
import { verhandlungGeduldAktivFuer } from "@/lib/resolve/verhandlung-geduld";
import { verhandlungSpielraumAktivFuer } from "@/lib/resolve/verhandlung-spielraum";
import { klubGedaechtnisFortschreiben } from "@/lib/klub/klub-beziehung";
import { merkeAbsagen } from "@/lib/market/ki-nachfassen-merken";
import { verhandlungInteressenAktivFuer } from "@/lib/resolve/verhandlung-interessen";
import { verhandlungSpielerAktivFuer } from "@/lib/resolve/verhandlung-spieler";
import { klauselRueckkaufAktivFuer } from "@/lib/resolve/klausel-rueckkauf";
import { loeseRueckkaufEin } from "@/lib/market/rueckkauf-vertrag";
import { verhandlungKlauselnAktivFuer } from "@/lib/resolve/verhandlung-klauseln";
import { einsatzBoniAktivFuer } from "@/lib/resolve/einsatz-boni";
import { hatKlauseln, klauselnBegrenzen, klauselWertWort, type KlauselWertWort } from "@/lib/market/klauseln";
import { klauselnWertFuer, richtpreisMitKlauseln } from "@/lib/market/klauseln-wert";
import { listenAnnahmeAb, listenVerkaufFrei } from "@/lib/market/ki-markt-annahme";
import { ausgeschriebenerPreis } from "@/lib/market/transferliste-markt";
import { registriereGehaltZuschuss, registriereKlauselVertraege } from "@/lib/finance/klauseln-buchung";
import { altePromisedRole, nimmtTieferRolleGelassen, rollenFaktor, rollenInfo } from "@/lib/market/kaderrolle";
import { ausstiegWirktOhneKlauselStempel } from "@/lib/resolve/vertrags-punkte";
import { freiwilligePunkte } from "@/lib/contracts/tisch-vertragspunkte";
import { wendeVertragsPunkteAn } from "@/lib/contracts/vertrags-punkte-rechnung";
import { ausstiegBisSaisonNr, ausstiegGilt, freiePraemienForderung, klauselFaktor, mitGewaehrterForderung, spielerForderungFuer } from "@/lib/market/spieler-klauseln";
import { verhandlungNeuFuer } from "@/lib/resolve/verhandlung-regel";
import { verkaeuferWichtigkeitAktivFuer } from "@/lib/resolve/verkaeufer-wichtigkeit";
import { istGelistet } from "@/lib/market/transferliste";
import { merkeAngebotVersuche } from "@/lib/market/angebot-versuche";
import { kiKaeuferAktivFuer } from "@/lib/resolve/ki-kaeufer";
import { klubHandelFortschreiben } from "@/lib/klub/klub-handel-folgen";
import { kiGebotGesperrt, vorkaufHaelt } from "@/lib/klub/klub-handel-lesen";
import { KI_KAEUFER, kiKaeuferEntscheidung } from "@/lib/market/ki-kaeufer";

/** Je Kaeufer hoechstens so viele lebendige Angebote gleichzeitig. */
export { ANGEBOT_MAX_OFFEN_JE_KAEUFER };
/** Ab diesem Anteil des Richtpreises antwortet der Verkaeufer mit einer Gegenforderung statt mit einer Absage. */
export const ANGEBOT_BAND_UNTEN = 0.85;
/** So viele Spieltagsabschluesse wartet ein Vorgang auf einen Menschen, dann verfaellt er. */
export { ANGEBOT_FRIST_ABSCHLUESSE };
/** Erledigte Vorgaenge einer Saison, die im Spielstand bleiben (juengste zuerst), fuer Liste und Postfach. */
export const ANGEBOT_ARCHIV_MAX = 40;
/** Quelle der Buchungen im Transferverlauf. */
export const ANGEBOT_TRANSFER_QUELLE = "angebot_vorgang";
/** KI_KAEUFER (S6): so viele Antworten wechseln Verkaeufer-KI und Kaeufer-KI hoechstens je Vorgang und Durchgang (Eroeffnung, zwei Nachbesserungen, jeweils die Antwort dazu). */
const KI_RUNDEN_JE_DURCHGANG = 8;

type PersistedSave = NonNullable<ReturnType<PersistenceService["getSaveById"]>>;

function runde(wert: number): number {
  return Math.round(wert * 100) / 100;
}

/** Gilt die Regel? Oberschalter `verhandlungRegel`, eigener Stempel UND `transferImmer` (ohne Fenster zum Ausfuehren gibt es nichts anzulegen). */
export function angebotVorgangAktiv(gameState: GameState, matchdayId?: string | null): boolean {
  return (
    verhandlungNeuFuer(gameState, matchdayId) &&
    angebotVorgangFuer(gameState, matchdayId) === "neu" &&
    transferImmerAktiv(gameState)
  );
}

/** Verhandelt der Verkaeufer in mehreren Runden mit Geduld (Stempel `verhandlungGeduld`, setzt den Angebots-Vorgang voraus)? */
export function verhandlungGeduldAktiv(gameState: GameState, matchdayId?: string | null): boolean {
  return angebotVorgangAktiv(gameState, matchdayId) && verhandlungGeduldAktivFuer(gameState, matchdayId);
}

/** Verhandelt der Verkaeufer mit verdecktem Spielraum und beweglichem Gegenangebot (Stempel `verhandlungSpielraum`, setzt `verhandlungGeduld` voraus)? */
export function verhandlungSpielraumAktiv(gameState: GameState, matchdayId?: string | null): boolean {
  return verhandlungGeduldAktiv(gameState, matchdayId) && verhandlungSpielraumAktivFuer(gameState, matchdayId);
}

/** Zaehlen Mitbieter, Rivale und Wechselwunsch im Preis (Stempel `verhandlungInteressen`, setzt `verhandlungSpielraum` voraus)? */
export function verhandlungInteressenAktiv(gameState: GameState, matchdayId?: string | null): boolean {
  return verhandlungSpielraumAktiv(gameState, matchdayId) && verhandlungInteressenAktivFuer(gameState, matchdayId);
}

/** VERHANDLUNG-KLAUSELN (S7/S8): Weiterverkaufsanteil, Einsatz-Bonus im Gebot, Ausstiegsklausel und Einsatzpraemie des Spielers (setzt die Verhandlung mit Spielraum voraus). */
export function verhandlungKlauselnAktiv(gameState: GameState, matchdayId?: string | null): boolean {
  return verhandlungSpielraumAktiv(gameState, matchdayId) && verhandlungKlauselnAktivFuer(gameState, matchdayId);
}

/** EINSATZ_BONI (22.12.): Bonus je Spieltag im Klub-Angebot; baut auf den Klauseln auf. */
export function einsatzBoniAktiv(gameState: GameState, matchdayId?: string | null): boolean {
  return verhandlungKlauselnAktiv(gameState, matchdayId) && einsatzBoniAktivFuer(gameState, matchdayId);
}

/**
 * KI_KAEUFER (S6): verhandeln KI-Klubs als Kaeufer (legen Angebote an, antworten auf Gegenforderungen, koennen scheitern)? Setzt `verhandlungSpielraum` voraus und den direkten Handel
 * zwischen Teams (`kiAngebote`, V3): `OLY_KI_ANGEBOTE=alt` stellt alle KI-Angebote ab, `OLY_KI_KAEUFER=alt` faellt auf das einfache V3-Angebot zurueck (Gebot, ja oder nein).
 */
export function kiKaeuferAktiv(gameState: GameState, matchdayId?: string | null): boolean {
  return verhandlungSpielraumAktiv(gameState, matchdayId) && kiAngeboteAktivFuer(gameState, matchdayId) && kiKaeuferAktivFuer(gameState, matchdayId);
}

/** Fuehrt diesen Vorgang die KI-Kaeufer-Verhandlung (S6)? Sonst antwortet ein KI-Kaeufer einfach nach seiner Grenze (V3). */
function verhandeltAlsKiKaeufer(gameState: GameState, angebot: AngebotVorgangRecord): boolean {
  return angebot.kiZahlung != null && kiKaeuferAktiv(gameState);
}

/** Redet der Spieler nach der Klub-Einigung selbst mit (Stempel `verhandlungSpieler`, setzt `verhandlungSpielraum` voraus)? */
export function verhandlungSpielerAktiv(gameState: GameState, matchdayId?: string | null): boolean {
  return verhandlungSpielraumAktiv(gameState, matchdayId) && verhandlungSpielerAktivFuer(gameState, matchdayId);
}

/** So viele Spieltagsabschluesse bei offenem Fenster wartet ein Spieler auf das Gespraech, dann nimmt er seine Standard-Konditionen (nie wartet ein Spieltag auf einen Menschen). */
export const SPIELER_GESPRAECH_FRIST = 2;

/** Wartet das angenommene Geschaeft eines Menschen noch auf das Gespraech mit dem Spieler? Delegierte Teams und KI reden nie mit ihm (Standard-Konditionen). */
export function spielerGespraechOffen(gameState: GameState, angebot: AngebotVorgangRecord): boolean {
  if (angebot.status !== "angenommen" || !verhandlungSpielerAktiv(gameState)) return false;
  if (kiAntwortetFuer(gameState, angebot.kaeuferTeamId)) return false;
  return (angebot.spieler?.phase ?? "offen") === "offen" && (angebot.spieler?.fristRest ?? SPIELER_GESPRAECH_FRIST) > 0;
}

/** Der Preis des Verkaeufers fuer DIESEN Kaeufer (mit Interessen der Gegenseite, wenn der Stempel gilt). Eine Stelle fuer Wunsch und Antwort. */
export function preisFuerKaeufer(gameState: GameState, kaeuferTeamId: string, verkaeuferTeamId: string, playerId: string, saveId: string | null, kvCache: ReturnType<typeof neuerKvCache> | null = null, mitTausch = false) {
  const wichtig = verkaeuferWichtigkeitAktivFuer(gameState) && kiAntwortetFuer(gameState, verkaeuferTeamId);
  return verkaeuferPreis(gameState, verkaeuferTeamId, playerId, saveId, kvCache, verhandlungInteressenAktiv(gameState) ? { kaeuferTeamId } : null, mitTausch, wichtig, kaeuferTeamId);
}

/** Antwortet die KI fuer dieses Team? KI-Teams immer, menschliche Teams nur mit Bereich Transfers = KI (`isBereichDelegiert`). */
export function kiAntwortetFuer(gameState: GameState, teamId: string): boolean {
  // Auslandsklubs verhandeln immer selbst.
  if (istAuslandKlubId(teamId) || istKiTeam(gameState, teamId)) return true;
  return isBereichDelegiert(getTeamControlSettings(gameState, teamId), "transfers");
}

function jetzt(gameState: GameState): string | null {
  return gameState.matchdayState?.matchdayId ?? null;
}

function ersetzeAngebote(gameState: GameState, angebote: AngebotVorgangRecord[]): GameState {
  return { ...gameState, seasonState: { ...gameState.seasonState, angebote } };
}

/** KI_KAEUFER (S6): haengt eine Zeile an den Verlauf eines KI-Angebots (nur dort; hoechstens 12 Zeilen). */
function mitSpur(angebot: AngebotVorgangRecord, zeile: NonNullable<AngebotVorgangRecord["kiVerlauf"]>[number]): AngebotVorgangRecord {
  if (angebot.kiZahlung == null) return angebot;
  return { ...angebot, kiVerlauf: [...(angebot.kiVerlauf ?? []), zeile].slice(-12) };
}

function mitStatus(angebot: AngebotVorgangRecord, gameState: GameState, status: AngebotStatus, extra: Partial<AngebotVorgangRecord> = {}): AngebotVorgangRecord {
  const lebt = status === "offen" || status === "gegenforderung" || status === "angenommen";
  return { ...angebot, ...extra, status, reserviert: lebt ? (extra.reserviert ?? angebot.reserviert) : 0, aktualisiertAm: jetzt(gameState) };
}

export type AngebotAnlegenGrund =
  | "regel_aus"
  | "kein_fenster"
  | "team_unbekannt"
  | "eigenes_team"
  | "spieler_nicht_im_kader"
  | "betrag_ungueltig"
  | "betrag_zu_hoch"
  | "vertrag_endet"
  | "schon_offen_fuer_spieler"
  | "zu_viele_offene"
  | "player_sold_this_season_unavailable"
  | "budget_reicht_nicht"
  | "vorstand_budget"
  | "verhandlung_gesperrt"
  | "kader_voll"
  | typeof ZWEI_JA_SPIELER_NEIN
  | typeof ZWEI_JA_KLUB_NEIN
  | "unverkaeuflich"
  | "schon_verkauft"
  | "abmachung"
  | FrischVerlaengertGrund;

export type AngebotAnlegenErgebnis =
  | { ok: true; gameState: GameState; angebot: AngebotVorgangRecord }
  | { ok: false; grund: AngebotAnlegenGrund };

/** FESTE VERKÄUFE (22.12.): bei geschlossenem Fenster zählt beim Bieten mit, was sicher verkauft wird. Nur zum Prüfen, nie speichern. */
function rechenStandFuerKauf(gameState: GameState, teamId: string): GameState {
  return isTransferBuyPhaseOpen(gameState) ? gameState : standMitFestenVerkaeufen(gameState, teamId).gameState;
}

/** NACHLEGEN: das zugesagte Mindestgehalt eines KI-Angebots (0 ohne Nachlegen). */
function nachgelegtesGehalt(gameState: GameState, angebot: AngebotVorgangRecord): number {
  const roster = angebot.gehaltFaktor ? sichtFuerSpieler(gameState, angebot.playerId).rosters.find((r) => r.playerId === angebot.playerId) : null;
  return roster ? gehaltOhneKuerzung(roster) * angebot.gehaltFaktor! : 0;
}

/** ZWEI JA vor einem Angebot: er wird wie beim Wechsel mit dem Mindestaufschlag gerechnet, verhandelt wird erst danach. */
function zweiJaFuerAngebot(gameState: GameState, kaeuferTeamId: string, roster: GameState["rosters"][number], betrag: number | null, mensch: boolean, gehaltFaktor: number = 1.15) {
  const gehaltJetzt = roster.salary ?? 0;
  return zweiJaFuerKauf(gameState, {
    playerId: roster.playerId,
    teamId: kaeuferTeamId,
    gehaltNeu: Math.max(mindestGehaltImWechsel(gameState, roster), gehaltOhneKuerzung(roster) * gehaltFaktor),
    gehaltMarkt: gehaltJetzt,
    abloese: betrag,
    mensch,
  });
}

/** So viel darf dieses Team für ein Gebot noch aus der Kasse nehmen (dieselbe Rechnung wie beim Anlegen; das eigene laufende Gebot zählt zurück). */
export function kasseFreiFuerKauf(gameState: GameState, teamId: string, eigeneReservierung = 0): number {
  const cash = rechenStandFuerKauf(gameState, teamId).teams.find((team) => team.teamId === teamId)?.cash ?? 0;
  return runde(cash - kaufReserviertGesamt(gameState, teamId) + eigeneReservierung);
}

/** Obergrenze der Ablöse laut Vorstand (dieselbe Prüfung wie beim Anlegen), `null` ohne Deckel. Nur Anzeige. */
export function vorstandAbloeseFrei(gameState: GameState, teamId: string): number | null {
  const rechen = rechenStandFuerKauf(gameState, teamId);
  const rahmen = kaufRahmen(rechen, teamId);
  const kader = rechen.rosters.filter((eintrag) => eintrag.teamId === teamId).length;
  if (!rahmen.gedeckelt || kader < rahmen.pflichtKader) return null;
  return runde(abloeseGrenze(rahmen, kader, true));
}

/** Legt ein Angebot an. Rein. Der Betrag wird im Budget des Kaeufers reserviert (Kasse minus schon Reserviertes muss reichen). */
export function legeAngebotAn(
  gameState: GameState,
  input: { kaeuferTeamId: string; playerId: string; betrag: number; anbieterart?: "mensch" | "ki"; raten?: number | null; sofort?: number | null; klauseln?: AngebotKlauseln | null; kiZahlung?: number | null; kiLernGrenze?: number | null; vermittler?: boolean; gehaltFaktor?: number | null },
): AngebotAnlegenErgebnis {
  if (!angebotVorgangAktiv(gameState)) return { ok: false, grund: "regel_aus" };
  const kaeufer = gameState.teams.find((team) => team.teamId === input.kaeuferTeamId);
  if (!kaeufer) return { ok: false, grund: "team_unbekannt" };
  // Fenster, Sperren und Zusagen: dieselbe Antwort wie der Knopf „An den Tisch“ (`angebot-gespraech.ts`).
  const nein = gespraechGrund(gameState, input.kaeuferTeamId, input.playerId, { vermittler: input.vermittler });
  if (nein) return { ok: false, grund: nein };
  // AUSLANDS-DIREKTKAUF: steht er bei einem Auslandsklub, ist dieser der Verkaeufer (Sicht nur zum Rechnen, gespeichert wird `gameState`).
  const roster = sichtFuerSpieler(gameState, input.playerId).rosters.find((eintrag) => eintrag.playerId === input.playerId);
  const spieler = gameState.players.find((eintrag) => eintrag.id === input.playerId);
  if (!roster || !spieler) return { ok: false, grund: "spieler_nicht_im_kader" };
  // KLUB_GESPRAECH (KM5): ein KI-Klub hält seine Zusage; ein Mensch darf sie brechen (mit Warnung und Folge).
  if (input.anbieterart === "ki" && kiGebotGesperrt(gameState, input.kaeuferTeamId, roster.teamId, input.playerId)) return { ok: false, grund: "abmachung" };
  // ZWEI JA (28.12.): wer nicht will, mit dem wird gar nicht verhandelt; ein KI-Klub sagt auch als Klub nein.
  const zweiJa = zweiJaFuerAngebot(gameState, input.kaeuferTeamId, roster, input.betrag, input.anbieterart !== "ki", input.gehaltFaktor ?? undefined);
  if (zweiJa?.sperren.length) return { ok: false, grund: zweiJa.sperren[0] as typeof ZWEI_JA_SPIELER_NEIN | typeof ZWEI_JA_KLUB_NEIN };
  if (!Number.isFinite(input.betrag) || input.betrag <= 0) return { ok: false, grund: "betrag_ungueltig" };
  // ZU_HABEN: für ein frisches Schnäppchen zahlt ein KI-Klub höchstens den Kaufpreis (keine Geldmaschine).
  const vonKi = input.anbieterart === "ki";
  // STARS_HALTEN: unter unseren KI-Klubs nie weit ueber Marktwert (`stars-halten.ts`).
  const klubGrenze = vonKi ? klubPreisGrenze(gameState, input.kaeuferTeamId, roster.teamId, input.playerId) : Infinity;
  const betrag = vonKi ? Math.min(klubGrenze, hoechstensKaufpreis(gameState, roster.teamId, input.playerId, runde(input.betrag))) : runde(input.betrag);
  // HALTEFRIST: unter KI-Klubs wird ein frischer Zugang nicht weitergereicht und ein gerade Verkaufter nicht zurueckgeholt.
  if (vonKi && (kiRueckholSperre(gameState, input.kaeuferTeamId, input.playerId) || haltefristSperrt(gameState, roster.teamId, input.playerId, betrag) || haltungHaelt(gameState, roster.teamId, input.playerId))) return { ok: false, grund: "unverkaeuflich" };
  const marktwert = marktwertFuer(gameState, spieler);
  if (marktwert > 0 && betrag > marktwert * ANGEBOT_MAX_VIELFACHES_MW) return { ok: false, grund: "betrag_zu_hoch" };
  // VERHANDLUNG-GEDULD: Geduld des Gegenübers für die erste Runde.
  const stand = verhandlungGeduldAktiv(gameState) ? verhandlungsStandFuer(gameState, input.kaeuferTeamId, roster.teamId) : null;
  const eigene = (gameState.seasonState.angebote ?? []).filter(
    (eintrag) => eintrag.seasonId === gameState.season.id && eintrag.kaeuferTeamId === input.kaeuferTeamId && angebotLebt(eintrag),
  );
  if (eigene.some((eintrag) => eintrag.playerId === input.playerId)) return { ok: false, grund: "schon_offen_fuer_spieler" };
  const maxOffen = input.anbieterart === "ki" && mehrWechselAktivFuer(gameState) ? MW_PARAMETER.maxOffenKi : ANGEBOT_MAX_OFFEN_JE_KAEUFER;
  if (eigene.length >= maxOffen) return { ok: false, grund: "zu_viele_offene" };
  // ABLOESE-RATEN (21.12.): nur der Teil dieser Saison (Sofortbetrag plus Rate dieser Saison) muss in die Kasse und in die Vorstandsfreigabe passen.
  const ratenPlan = ratenFuerAngebot(gameState, betrag, input.raten, input.sofort);
  const rechen = rechenStandFuerKauf(gameState, input.kaeuferTeamId);
  const frei = (rechen.teams.find((team) => team.teamId === input.kaeuferTeamId)?.cash ?? kaeufer.cash) - kaufReserviertGesamt(gameState, input.kaeuferTeamId);
  if (ratenPlan.dieseSaison > frei + 1e-9) return { ok: false, grund: "budget_reicht_nicht" };
  if (!vorstandGibtAbloeseFrei(rechen, input.kaeuferTeamId, ratenPlan.dieseSaison)) return { ok: false, grund: "vorstand_budget" };
  // VERHANDLUNG-KLAUSELN (S7): Weiterverkaufsanteil und Einsatz-Bonus nur mit Stempel, in die erlaubte Form gebracht.
  const klauseln = verhandlungKlauselnAktiv(gameState) ? klauselnBegrenzen(input.klauseln, marktwert, einsatzBoniAktiv(gameState), klauselRueckkaufAktivFuer(gameState)) : null;
  // VERHANDLUNG-KLAUSELN (S8): erreicht das Gebot die Ausstiegsklausel des Spielers (alles sofort), ist es sofort angenommen, ohne Antwort des Verkaeufers.
  const klausel = roster.ausstiegsKlausel;
  const ausstieg = (verhandlungKlauselnAktiv(gameState) || ausstiegWirktOhneKlauselStempel(gameState)) && ausstiegGilt(gameState, roster) && klausel != null && betrag >= klausel.betrag - 1e-9 && ratenPlan.raten === 0;
  // Hoechste vergebene Nummer + 1: die Liste wird gekappt, ihre Laenge wiederholt sich also und gaebe zwei Angeboten dieselbe Kennung.
  const nummer = (gameState.seasonState.angebote ?? []).filter((eintrag) => eintrag.seasonId === gameState.season.id).reduce((max, eintrag) => Math.max(max, Number(eintrag.id.slice(eintrag.id.lastIndexOf("-") + 1)) || 0), 0) + 1;
  const angebot: AngebotVorgangRecord = {
    id: `angebot-${gameState.season.id}-${input.kaeuferTeamId}-${input.playerId}-${nummer}`,
    seasonId: gameState.season.id,
    anbieterart: input.anbieterart ?? "mensch",
    ...(input.vermittler ? { vermittler: true } : {}),
    ...(input.gehaltFaktor ? { gehaltFaktor: input.gehaltFaktor } : {}),
    kaeuferTeamId: input.kaeuferTeamId,
    verkaeuferTeamId: roster.teamId,
    playerId: input.playerId,
    activePlayerId: roster.id,
    betrag,
    ...(ratenPlan.raten > 0 ? { raten: ratenPlan.raten, sofort: ratenPlan.sofort } : {}),
    ...(klauseln ? { klauseln } : {}),
    ...(input.kiZahlung != null && input.kiZahlung > 0 ? { kiZahlung: Math.min(klubGrenze, hoechstensKaufpreis(gameState, roster.teamId, input.playerId, runde(input.kiZahlung))) } : {}),
    ...(input.kiLernGrenze != null && input.kiLernGrenze > 0 ? { kiLernGrenze: Math.min(klubGrenze, hoechstensKaufpreis(gameState, roster.teamId, input.playerId, runde(input.kiLernGrenze))) } : {}),
    ...(input.kiZahlung != null && input.kiZahlung > 0 ? { kiVerlauf: [{ von: "kaeufer" as const, art: "gebot" as const, betrag }] } : {}),
    gestelltAm: jetzt(gameState),
    status: ausstieg ? "angenommen" : "offen",
    ...(ausstieg ? { ausstieg: true } : {}),
    reserviert: ratenPlan.dieseSaison,
    fristAbschluesse: ANGEBOT_FRIST_ABSCHLUESSE,
    ...(stand ? { runde: 1, geduld: stand.geduld } : {}),
    aktualisiertAm: jetzt(gameState),
  };
  const mitAngebot = ersetzeAngebote(gameState, [...(gameState.seasonState.angebote ?? []), angebot]);
  // HANDSCHLAG: die Klausel ist sofort verbindlich, also nur, wenn der Käufer sie neben seinen Zusagen halten kann.
  const hindert = ausstieg ? zusageHindernis(mitAngebot, angebot) : null;
  if (hindert) return { ok: false, grund: hindert === "vorstand_gehalt" ? "vorstand_budget" : hindert };
  return { ok: true, angebot, gameState: verhandlungSpielraumAktiv(gameState) ? zaehleVerhandlung(mitAngebot, "angebot") : mitAngebot };
}

/** Sofortbetrag und Raten eines Angebots, soweit die Regel `abloeseRaten` gilt (sonst alles sofort), samt dem Teil, der in dieser Saison vom Topf abgeht. */
export function ratenFuerAngebot(gameState: GameState, betrag: number, raten?: number | null, sofort?: number | null): { raten: number; sofort: number; dieseSaison: number } {
  const begrenzt = abloeseRatenAktivFuer(gameState) ? abloeseRatenBegrenzen(raten, sofort, betrag) : { raten: 0, sofort: betrag };
  // ZEITVERSATZ-FIX: die erste Rate faellt dort, wo der Kauf spaeter wirklich ausgefuehrt wird (`ersteRateSaisonFuerAngebot`), nicht dort, wo gerade geantwortet wird.
  const anteil = ratenAnteilDerSaison(gameState, { betrag, raten: begrenzt.raten, sofort: begrenzt.sofort, ersteRateSaison: ersteRateSaisonFuerAngebot(gameState) });
  return { raten: begrenzt.raten, sofort: anteil.sofort, dieseSaison: anteil.dieseSaison };
}

export type AngebotAenderungGrund =
  | "schon_verkauft"
  | "angebot_unbekannt"
  | "nicht_dein_angebot"
  | "nicht_mehr_offen"
  | "betrag_ungueltig"
  | "betrag_zu_hoch"
  | "budget_reicht_nicht"
  | "vorstand_budget"
  | "letztes_angebot"
  | "regel_aus"
  | "unverkaeuflich"
  | "kader_voll"
  | "kaeufer_kein_platz"
  | "kaeufer_kein_geld"
  | FrischVerlaengertGrund;

export type AngebotAenderungErgebnis =
  | { ok: true; gameState: GameState; angebot: AngebotVorgangRecord }
  | { ok: false; grund: AngebotAenderungGrund };

function finde(gameState: GameState, angebotId: string): AngebotVorgangRecord | null {
  return (gameState.seasonState.angebote ?? []).find((eintrag) => eintrag.id === angebotId && eintrag.seasonId === gameState.season.id) ?? null;
}

function aendere(gameState: GameState, neu: AngebotVorgangRecord): AngebotAenderungErgebnis {
  return {
    ok: true,
    angebot: neu,
    gameState: ersetzeAngebote(
      gameState,
      (gameState.seasonState.angebote ?? []).map((eintrag) => (eintrag.id === neu.id ? neu : eintrag)),
    ),
  };
}

/** Der Kaeufer nimmt sein Angebot zurueck (auch ein angenommenes, solange es nicht ausgefuehrt ist). Das Geld ist sofort wieder frei. */
export function nimmAngebotZurueck(gameState: GameState, kaeuferTeamId: string, angebotId: string): AngebotAenderungErgebnis {
  const angebot = finde(gameState, angebotId);
  if (!angebot) return { ok: false, grund: "angebot_unbekannt" };
  if (angebot.kaeuferTeamId !== kaeuferTeamId) return { ok: false, grund: "nicht_dein_angebot" };
  // ABSCHLUSS_BESTAETIGUNG: nach „Akzeptieren“ ist der Wechsel fest.
  if (!angebotLebt(angebot) || angebotVomKaeuferBestaetigt(gameState, angebot) || vorabOffen(gameState, "angebot", angebot.id) > 0) return { ok: false, grund: "nicht_mehr_offen" };
  return aendere(gameState, mitStatus(angebot, gameState, "zurueckgenommen", { grund: null }));
}

export type VerkaeuferAntwort = { art: "annehmen" } | { art: "ablehnen" } | { art: "gegenfordern"; betrag: number };

/** Ein menschlicher Verkaeufer antwortet (Postfach). Annehmen gilt zum gebotenen Betrag; eine Gegenforderung muss ueber dem Gebot liegen. */
export function antworteAlsVerkaeufer(gameState: GameState, verkaeuferTeamId: string, angebotId: string, antwort: VerkaeuferAntwort): AngebotAenderungErgebnis {
  if (!angebotVorgangAktiv(gameState)) return { ok: false, grund: "regel_aus" };
  const angebot = finde(gameState, angebotId);
  if (!angebot) return { ok: false, grund: "angebot_unbekannt" };
  if (angebot.verkaeuferTeamId !== verkaeuferTeamId) return { ok: false, grund: "nicht_dein_angebot" };
  if (angebot.status !== "offen") return { ok: false, grund: "nicht_mehr_offen" };
  if (antwort.art !== "ablehnen" && istUnverkaeuflich(gameState, angebot.playerId)) return { ok: false, grund: UNVERKAEUFLICH_GRUND };
  const frisch = antwort.art === "ablehnen" ? null : frischVerlaengertGrund(gameState, angebot.playerId);
  if (frisch) return { ok: false, grund: frisch };
  if (antwort.art === "annehmen") {
    // HANDSCHLAG: hat der Käufer inzwischen keinen Platz oder kein Geld mehr, gibt es gar keine Zusage (statt später zu platzen).
    const hindert = zusageHindernis(gameState, angebot);
    if (hindert) return { ok: false, grund: hindert === "kader_voll" ? "kaeufer_kein_platz" : "kaeufer_kein_geld" };
    return aendere(gameState, mitStatus(angebot, gameState, "angenommen", { grund: null }));
  }
  if (antwort.art === "ablehnen") return aendere(gameState, mitStatus(angebot, gameState, "abgelehnt", { grund: null }));
  // Beim Vermittler nur mit `verkaufsWege` und wenn der Klub weiss, was er hoechstens zahlt (Klubs unserer Ligen).
  if (angebot.vermittler && !(verkaufsWegeAktivFuer(gameState) && angebot.kiZahlung != null && kiKaeuferAktiv(gameState))) return { ok: false, grund: "nicht_mehr_offen" };
  // ZU_HABEN: mehr als den Kaufpreis fordert man von einem KI-Klub für ein frisches Schnäppchen nicht nach.
  const gegen = angebot.anbieterart === "ki" ? hoechstensKaufpreis(gameState, verkaeuferTeamId, angebot.playerId, runde(antwort.betrag)) : runde(antwort.betrag);
  if (!Number.isFinite(gegen) || gegen <= angebot.betrag) return { ok: false, grund: "betrag_ungueltig" };
  // Ein Mensch fordert mehr bei gleicher Zahlweise (gleicher Sofortbetrag, gleiche Ratenzahl, hoehere Ratensumme).
  return aendere(
    gameState,
    mitStatus(angebot, gameState, "gegenforderung", { gegenBetrag: gegen, gegenSofort: angebot.sofort ?? null, gegenRaten: angebot.raten ?? null, grund: null, fristAbschluesse: ANGEBOT_FRIST_ABSCHLUESSE }),
  );
}

/** Der Kaeufer antwortet auf eine Gegenforderung: Annehmen setzt den Betrag auf die Gegenforderung (das Budget muss reichen). */
export function antworteAufGegenforderung(gameState: GameState, kaeuferTeamId: string, angebotId: string, antwort: "annehmen" | "ablehnen"): AngebotAenderungErgebnis {
  const angebot = finde(gameState, angebotId);
  if (!angebot) return { ok: false, grund: "angebot_unbekannt" };
  if (angebot.kaeuferTeamId !== kaeuferTeamId) return { ok: false, grund: "nicht_dein_angebot" };
  if (angebot.status !== "gegenforderung" || angebot.gegenBetrag == null) return { ok: false, grund: "nicht_mehr_offen" };
  if (antwort === "ablehnen") {
    // VERHANDLUNG-GEDULD: wer das „letzte Angebot“ ausschlaegt, muss einen Spieltag warten, bevor er dieses Team wieder anspricht.
    if (angebot.letztes) {
      const stand = verhandlungsStandFuer(gameState, kaeuferTeamId, angebot.verkaeuferTeamId);
      const gesperrt0 = schreibeVerhandlungsStand(gameState, kaeuferTeamId, angebot.verkaeuferTeamId, { geduld: stand.geduld, sperreSpieltage: VERHANDLUNG.sperreSpieltageAbgelehnt });
      const gesperrt = verhandlungSpielraumAktiv(gameState) ? zaehleVerhandlung(gesperrt0, "abgelehnt") : gesperrt0;
      return aendere(gesperrt, mitStatus(angebot, gesperrt, "abgelehnt", { grund: "letztes_abgelehnt" }));
    }
    return aendere(gameState, mitStatus(angebot, gameState, "abgelehnt", { grund: "zu_niedrig" }));
  }
  const vergeben = handschlagFuer(gameState, angebot.playerId);
  if (vergeben && vergeben.id !== angebot.id) return { ok: false, grund: SCHON_VERKAUFT_GRUND };
  const kaeufer = gameState.teams.find((team) => team.teamId === kaeuferTeamId);
  const rechen = rechenStandFuerKauf(gameState, kaeuferTeamId);
  const frei = (rechen.teams.find((team) => team.teamId === kaeuferTeamId)?.cash ?? 0) - (kaufReserviertGesamt(gameState, kaeuferTeamId) - angebot.reserviert);
  // Die Gegenforderung kann die Zahlweise aendern („alles sofort“ bei Geldnot des Verkaeufers); sonst gilt die des Gebots.
  const gegenRaten = angebot.gegenRaten ?? angebot.raten ?? null;
  const gegenSofort = angebot.gegenRaten != null || angebot.gegenSofort != null ? (angebot.gegenSofort ?? null) : (angebot.sofort ?? null);
  const ratenPlan = ratenFuerAngebot(gameState, angebot.gegenBetrag, gegenRaten, gegenSofort);
  if (ratenPlan.dieseSaison > frei + 1e-9) return { ok: false, grund: "budget_reicht_nicht" };
  // HANDSCHLAG: ein Mensch sagt nur zu, was er neben seinen anderen Zusagen halten kann (die KI prüft `sichereHandschlaege`).
  const hindert = kiAntwortetFuer(gameState, kaeuferTeamId) ? null : zusageHindernis(gameState, { ...angebot, reserviert: ratenPlan.dieseSaison });
  if (hindert) return { ok: false, grund: hindert === "vorstand_gehalt" ? "vorstand_budget" : hindert === "kader_voll" ? "kader_voll" : "budget_reicht_nicht" };
  return aendere(
    gameState,
    mitStatus(angebot, gameState, "angenommen", {
      betrag: angebot.gegenBetrag,
      raten: ratenPlan.raten > 0 ? ratenPlan.raten : null,
      sofort: ratenPlan.raten > 0 ? ratenPlan.sofort : null,
      reserviert: ratenPlan.dieseSaison,
      gegenBetrag: null,
      gegenSofort: null,
      gegenRaten: null,
      grund: null,
      // ABSCHLUSS_BESTAETIGUNG: der Verkaeufer hat sein letztes Wort noch nicht gesagt, ein Mensch bestaetigt am Ende auch.
      gegenAngenommen: true,
      // RUECKKAUF: verlangt die Gegenforderung das Recht, gehoert es mit der Zusage dazu.
      ...(angebot.gegenRueckkauf ? { klauseln: { ...(angebot.klauseln ?? {}), rueckkauf: angebot.gegenRueckkauf }, gegenRueckkauf: null } : {}),
    }),
  );
}

/**
 * VERHANDLUNG-GEDULD: der Kaeufer verhandelt nach. Auf eine Gegenforderung (nicht auf das „letzte Angebot“) legt er ein neues Gebot (Betrag, Sofortbetrag, Raten); der Vorgang geht
 * als neue Runde zurueck an den Verkaeufer (Status `offen`), der Betrag wird neu reserviert. Rein.
 */
export function bessereAngebotNach(
  gameState: GameState,
  kaeuferTeamId: string,
  angebotId: string,
  input: { betrag: number; raten?: number | null; sofort?: number | null; klauseln?: AngebotKlauseln | null },
): AngebotAenderungErgebnis {
  if (!verhandlungGeduldAktiv(gameState)) return { ok: false, grund: "regel_aus" };
  const angebot = finde(gameState, angebotId);
  if (!angebot) return { ok: false, grund: "angebot_unbekannt" };
  if (angebot.kaeuferTeamId !== kaeuferTeamId) return { ok: false, grund: "nicht_dein_angebot" };
  if (angebot.status !== "gegenforderung") return { ok: false, grund: "nicht_mehr_offen" };
  if (angebot.letztes) return { ok: false, grund: "letztes_angebot" };
  if (!Number.isFinite(input.betrag) || input.betrag <= 0) return { ok: false, grund: "betrag_ungueltig" };
  const betrag = angebot.anbieterart === "ki" ? Math.min(klubPreisGrenze(gameState, angebot.kaeuferTeamId, angebot.verkaeuferTeamId, angebot.playerId), hoechstensKaufpreis(gameState, angebot.verkaeuferTeamId, angebot.playerId, runde(input.betrag))) : runde(input.betrag);
  const spieler = gameState.players.find((eintrag) => eintrag.id === angebot.playerId);
  const marktwert = spieler ? marktwertFuer(gameState, spieler) : 0;
  if (marktwert > 0 && betrag > marktwert * ANGEBOT_MAX_VIELFACHES_MW) return { ok: false, grund: "betrag_zu_hoch" };
  const ratenPlan = ratenFuerAngebot(gameState, betrag, input.raten, input.sofort);
  const kaeufer = gameState.teams.find((team) => team.teamId === kaeuferTeamId);
  const rechen = rechenStandFuerKauf(gameState, kaeuferTeamId);
  const frei = (rechen.teams.find((team) => team.teamId === kaeuferTeamId)?.cash ?? 0) - (kaufReserviertGesamt(gameState, kaeuferTeamId) - angebot.reserviert);
  if (ratenPlan.dieseSaison > frei + 1e-9) return { ok: false, grund: "budget_reicht_nicht" };
  if (!vorstandGibtAbloeseFrei(rechen, kaeuferTeamId, ratenPlan.dieseSaison)) return { ok: false, grund: "vorstand_budget" };
  return aendere(
    gameState,
    mitStatus(angebot, gameState, "offen", {
      betrag,
      sofort: ratenPlan.raten > 0 ? ratenPlan.sofort : null,
      raten: ratenPlan.raten > 0 ? ratenPlan.raten : null,
      reserviert: ratenPlan.dieseSaison,
      // VERHANDLUNG-KLAUSELN: ohne neue Angabe bleiben die Klauseln der letzten Runde; mit Angabe (auch leer) gilt die neue.
      ...(input.klauseln !== undefined ? { klauseln: verhandlungKlauselnAktiv(gameState) ? klauselnBegrenzen(input.klauseln, marktwert, einsatzBoniAktiv(gameState), klauselRueckkaufAktivFuer(gameState)) : null } : {}),
      gegenBetrag: null,
      gegenSofort: null,
      gegenRaten: null,
      gegenRueckkauf: null,
      letztes: null,
      grund: null,
      runde: (angebot.runde ?? 1) + 1,
      fristAbschluesse: ANGEBOT_FRIST_ABSCHLUESSE,
    }),
  );
}

/**
 * KI_KAEUFER (S6): was ein KI-Kaeufer fuer seine Verhandlung frei hat. `kasseFrei` = Kasse minus alles andere Festgehaltene (ohne das, was dieser Vorgang schon reserviert), `jahresRahmen` = was der Vorstand
 * dieses Jahr fuer Abloesen freigibt (ohne Deckel: die freie Kasse). Eine Rechenstelle fuer Anlegen (Ablauf) und Antworten.
 */
export function kiKaeuferBudget(gameState: GameState, teamId: string, eigeneReservierung = 0): { kasseFrei: number; jahresRahmen: number } {
  const rechen = rechenStandFuerKauf(gameState, teamId);
  const kasse = rechen.teams.find((team) => team.teamId === teamId)?.cash ?? 0;
  const kader = rechen.rosters.filter((eintrag) => eintrag.teamId === teamId).length;
  // Liquiditaetsreserve der KI: dieselbe Obergrenze wie beim Kauf im Fenster (und wie beim V3-Angebot), nie die ganze Kasse.
  const ausgebbar = resolveTransferBuyAffordabilityCash({ gameState, teamId, teamCash: kasse, rosterBefore: kader, playerMin: null, seasonId: gameState.season.id, transferSource: ANGEBOT_TRANSFER_QUELLE });
  const kasseFrei = Math.max(0, ausgebbar - (kaufReserviertGesamt(gameState, teamId) - eigeneReservierung));
  const rahmen = kaufRahmen(rechen, teamId);
  if (!rahmen.gedeckelt) return { kasseFrei, jahresRahmen: kasseFrei };
  return { kasseFrei, jahresRahmen: Math.max(0, abloeseGrenze(rahmen, kader, true)) };
}

/**
 * KI_KAEUFER (S6): der KI-Kaeufer antwortet auf die Gegenforderung eines Verkaeufers (KI oder Mensch). Er nimmt an, bessert nach (hoechstens zwei eigene Runden, Zahlweise nach der Vorliebe des
 * Verkaeufers, bei Talenten statt Bargeld ein Weiterverkaufsanteil) oder geht; jedes Ergebnis zaehlt im Verhandlungs-Zaehler. Rein. `gameState` fuehrt den Vorgang in `seasonState.angebote`.
 * `null`, wenn die Regel aus ist oder der Vorgang nicht aus der KI-Planung stammt (keine Zahlungsbereitschaft vermerkt).
 */
export function kiKaeuferAntwortet(gameState: GameState, angebotId: string): { gameState: GameState; angebot: AngebotVorgangRecord; art: "angenommen" | "nachgebessert" | "abgelehnt" } | null {
  if (!kiKaeuferAktiv(gameState)) return null;
  const angebot = finde(gameState, angebotId);
  if (!angebot || angebot.status !== "gegenforderung" || angebot.kiZahlung == null) return null;
  const budget = kiKaeuferBudget(gameState, angebot.kaeuferTeamId, angebot.reserviert);
  const entscheidung = kiKaeuferEntscheidung(gameState, angebot, { ...budget, klauselnErlaubt: verhandlungKlauselnAktiv(gameState) });
  if (!entscheidung) return null;
  const ablehnen = (grund: "zu_teuer" | "keine_kasse") => {
    const aus = antworteAufGegenforderung(gameState, angebot.kaeuferTeamId, angebot.id, "ablehnen");
    if (!aus.ok) return null;
    // Das „letzte Angebot“ auszuschlagen zaehlt schon der Vorgang (und sperrt das Paar einen Spieltag); sonst zaehlt es hier.
    const gezaehlt = angebot.letztes ? aus.gameState : zaehleVerhandlung(aus.gameState, "abgelehnt");
    const mitGrund = { ...aus.angebot, grund: `ki_${grund}` };
    return { gameState: ersetzeAngebote(gezaehlt, (gezaehlt.seasonState.angebote ?? []).map((eintrag) => (eintrag.id === mitGrund.id ? mitGrund : eintrag))), angebot: mitGrund, art: "abgelehnt" as const };
  };
  if (entscheidung.art === "ablehnen") return ablehnen(entscheidung.grund);
  if (entscheidung.art === "annehmen") {
    // Wie ein Mensch: Budget und Vorstand muessen die Gegenforderung tragen, sonst scheitert der Kauf spaeter im Fenster.
    const raten = angebot.gegenRaten ?? angebot.raten ?? null;
    const sofort = angebot.gegenRaten != null || angebot.gegenSofort != null ? (angebot.gegenSofort ?? null) : (angebot.sofort ?? null);
    const plan = ratenFuerAngebot(gameState, angebot.gegenBetrag ?? angebot.betrag, raten, sofort);
    if (!vorstandGibtAbloeseFrei(rechenStandFuerKauf(gameState, angebot.kaeuferTeamId), angebot.kaeuferTeamId, plan.dieseSaison)) return ablehnen("keine_kasse");
    const ok = antworteAufGegenforderung(gameState, angebot.kaeuferTeamId, angebot.id, "annehmen");
    if (!ok.ok) return ablehnen("keine_kasse");
    return { gameState: zaehleVerhandlung(ok.gameState, "angenommen"), angebot: ok.angebot, art: "angenommen" };
  }
  const besser = bessereAngebotNach(gameState, angebot.kaeuferTeamId, angebot.id, {
    betrag: entscheidung.betrag,
    sofort: entscheidung.sofort,
    raten: entscheidung.raten,
    ...(entscheidung.klauseln ? { klauseln: entscheidung.klauseln } : {}),
  });
  if (!besser.ok) return ablehnen("keine_kasse");
  return { gameState: besser.gameState, angebot: besser.angebot, art: "nachgebessert" };
}

/**
 * VERHANDLUNG-GEDULD: der Wunschvorschlag des Verkaeufers fuer einen Spieler (Richtpreis, alles sofort), dazu Kassenlage und Abzinsungssatz des Verkaeufers (damit der Kasten die Raten
 * so bewerten kann wie das Team) und die Geduld und Sperre des Teams gegenueber diesem Kaeufer. Rein; der Richtpreis ist ab jetzt Teil des Vorschlags und nicht mehr verdeckt.
 */
export type { VerhandlungsWunsch };

/** Die Laufzeit, die der Spieler sich wuenscht: EINE Quelle fuer die Zeile am Gebot und das Spielergespraech. */
export function laufzeitWunschAus(vorschau: Pick<ReturnType<typeof previewLocalTransfermarktBuy>, "laufzeitForderung" | "contractPreference" | "contractLength">): number {
  return vorschau.laufzeitForderung?.wunsch ?? vorschau.contractPreference?.idealLength ?? vorschau.contractLength;
}

/**
 * S1 (21.12.): der Spieler im Angebotskasten. Was er bei diesem Wechsel wollen wuerde (Gehalt je Saison, Laufzeit, Handgeld) aus derselben Vorschau wie der echte Kauf (`previewLocalTransfermarktBuy`,
 * Standard-Konditionen, die der Wechsel im Fenster bucht), dazu die freie Kasse des Kaeufers und die Grenzen, die der Vorstand fuer diese Saison freigibt. Der Kasten rechnet damit die
 * Paket-Zeile „Abloese plus Handgeld dieser Saison“ und warnt rot, wenn Kasse oder Vorstand nicht reichen. Rein lesend; `null`, wenn die Vorschau nicht rechnen kann.
 */
export function angebotPaketFuer(
  gameState: GameState,
  saveId: string,
  kaeuferTeamId: string,
  playerId: string,
  richtpreis: number,
  localRunContext?: Parameters<typeof previewLocalTransfermarktBuy>[0]["localRunContext"],
): AngebotPaket | null {
  try {
    const paramsFuer = (contractLength?: number): Parameters<typeof previewLocalTransfermarktBuy>[0] => ({
        saveId,
        seasonId: gameState.season.id,
        teamId: kaeuferTeamId,
        playerId,
        purchasePriceOverride: richtpreis,
        purchasePriceOverrideReason: ANGEBOT_TRANSFER_QUELLE,
        klubAbloese: true,
        ...(contractLength != null ? { contractLength } : {}),
        ...(auslandVertragVon(gameState, playerId) ? { auslandKlubId: auslandVertragVon(gameState, playerId)!.klub.id } : {}),
        ...(localRunContext ? { localRunContext } : {}),
    });
    const rechne = (contractLength?: number) => previewLocalTransfermarktBuy(paramsFuer(contractLength));
    // Gezeigt = gebucht (27.12.): Gehalt und Handgeld gehören zur Wunschlaufzeit, mit der „Standardvertrag“ auch gebucht wird.
    const entwurf = rechne();
    const wunschLaufzeit = laufzeitWunschAus(entwurf);
    let vorschau = wunschLaufzeit === entwurf.contractLength ? entwurf : rechne(wunschLaufzeit);
    // WECHSEL_GEHALT: unter diesem Gehalt geht er nicht. Gerechnet wie beim Kauf (`mitWechselGehalt`), damit Gehalt UND Handgeld die gebuchten sind.
    const mindest = mindestGehaltFuerSpieler(gameState, playerId);
    if (mindest > 0) {
      const params = { ...paramsFuer(wunschLaufzeit), contractShape: vorschau.contractShape };
      const angehoben = mitWechselGehalt(params, mindest);
      if (angehoben !== params) vorschau = previewLocalTransfermarktBuy(angehoben);
    }
    const gehalt = vorschau.gehaltMitKlausel ?? vorschau.salary ?? vorschau.expectedSalary;
    if (typeof gehalt !== "number" || !Number.isFinite(gehalt)) return null;
    const rechen = rechenStandFuerKauf(gameState, kaeuferTeamId);
    const kaeufer = rechen.teams.find((team) => team.teamId === kaeuferTeamId);
    const kader = rechen.rosters.filter((eintrag) => eintrag.teamId === kaeuferTeamId).length;
    const rahmen = kaufRahmen(rechen, kaeuferTeamId);
    // Offene Zusagen belegen schon Platz, Transfertopf und Gehaltstopf (Probelauf 30.12.), wie in der Markt-Leiste.
    const gebunden = zusagenReserviert(gameState, kaeuferTeamId, playerId);
    const grenze = rahmen.gedeckelt ? rahmen.grenzeFuer(kader + gebunden.kader, 0, 0) : null;
    return {
      gehalt: runde(Math.max(gehalt, mindest)),
      laufzeit: wunschLaufzeit,
      form: vorschau.contractPreference?.shapePreference ?? vorschau.contractShape ?? "balanced",
      standardForm: vorschau.contractShape ?? "balanced",
      handgeld: runde(vorschau.handgeld?.betrag ?? 0),
      handgeldKlasse: vorschau.handgeld?.klasse ?? null,
      kasseFrei: runde((kaeufer?.cash ?? 0) - kaufReserviertGesamt(gameState, kaeuferTeamId)),
      // Aus demselben Stand wie `kasseFrei`, damit die Anzeige nie alte freie Kasse und neue Reservierung mischt.
      eigenReserviert: runde(
        angeboteVonKaeufer(gameState, kaeuferTeamId)
          .filter((angebot) => angebot.playerId === playerId && angebotLebt(angebot))
          .reduce((summe, angebot) => summe + (angebot.reserviert ?? 0), 0),
      ),
      rahmen: rahmen.gedeckelt && grenze ? { abloeseFrei: runde(Math.max(0, abloeseGrenze(rahmen, kader, true) - gebunden.abloese)), gehaltFrei: runde(Math.max(0, Math.max(rahmen.gehaltFrei, grenze.salary) - gebunden.gehalt)) } : null,
      unterPflichtkader: kader + gebunden.kader < rahmen.pflichtKader,
    };
  } catch {
    return null;
  }
}

/** Kassenlage, Vorliebe, Abzinsungssatz und verdeckter Spielraum des Verkaeufers fuer dieses Geschaeft (eine Rechenstelle fuer Wunsch und Antwort). */
export function kontextFuer(
  gameState: GameState,
  geschaeft: { kaeuferTeamId: string; verkaeuferTeamId: string; playerId: string },
  preis: { richtpreis: number; sicht: { zuHaben: boolean; abgabedruck: number } | null; interessen?: { spielraumFaktor: number; druck: boolean } | null },
): VerhandlungsKontext {
  const verkaeufer = gameState.teams.find((team) => team.teamId === geschaeft.verkaeuferTeamId);
  return verhandlungsKontext({
    neu: verhandlungSpielraumAktiv(gameState),
    richtpreis: preis.richtpreis,
    kasse: verkaeufer?.cash ?? 0,
    jahresgehalt: kaderJahresgehaltAmSpieltag(gameState, geschaeft.verkaeuferTeamId, null),
    verkaeuferTeamId: geschaeft.verkaeuferTeamId,
    kaeuferTeamId: geschaeft.kaeuferTeamId,
    playerId: geschaeft.playerId,
    seasonId: gameState.season.id,
    druck: (preis.sicht != null && (preis.sicht.zuHaben || preis.sicht.abgabedruck > 0)) || preis.interessen?.druck === true,
    spielraumFaktor: preis.interessen?.spielraumFaktor ?? 1,
  });
}

export function verhandlungsWunschFuer(
  gameState: GameState,
  kaeuferTeamId: string,
  playerId: string,
  saveId: string | null = null,
  /** S7: die Klauseln, die der Kasten gerade eingestellt hat (und der gebotene Gesamtpreis); der Wunsch nennt dazu WORTE, wie viel sie dem Verkaeufer wert sind (nie Zahlen). */
  klauselnProbe: { klauseln: AngebotKlauseln | null | undefined; betrag?: number | null } | null = null,
): VerhandlungsWunsch {
  if (!verhandlungGeduldAktiv(gameState)) return { ok: false, grund: "regel_aus" };
  gameState = sichtFuerSpieler(gameState, playerId); // Auslandsklub als Verkaeufer; diese Funktion liest nur
  const roster = gameState.rosters.find((eintrag) => eintrag.playerId === playerId);
  if (!roster) return { ok: false, grund: "spieler_nicht_im_kader" };
  if (roster.teamId === kaeuferTeamId) return { ok: false, grund: "eigenes_team" };
  if (istUnverkaeuflich(gameState, playerId)) return { ok: false, grund: UNVERKAEUFLICH_GRUND };
  const frisch = frischVerlaengertGrund(gameState, playerId);
  if (frisch) return { ok: false, grund: frisch };
  if (nurNochAbloesefrei(gameState, roster)) return { ok: false, grund: "vertrag_endet" };
  const stand = verhandlungsStandFuer(gameState, kaeuferTeamId, roster.teamId);
  if (stand.sperreRest > 0) return { ok: false, grund: "verhandlung_gesperrt", sperreRest: stand.sperreRest };
  // ZWEI JA: er will nicht, also gar nicht erst zum Angebot; der Satz sagt warum.
  const zweiJa = zweiJaFuerAngebot(gameState, kaeuferTeamId, roster, null, true);
  if (zweiJa?.sperren.length) return { ok: false, grund: zweiJa.sperren[0]!, satz: zweiJa.anzeige.spieler.satz };
  const preis = preisFuerKaeufer(gameState, kaeuferTeamId, roster.teamId, playerId, saveId);
  if (!preis.ok) return { ok: false, grund: preis.grund === "kein_preis" ? "nicht_zu_haben" : preis.grund };
  const kontext = kontextFuer(gameState, { kaeuferTeamId, verkaeuferTeamId: roster.teamId, playerId }, preis);
  const hinweis = kontext.neu ? vorliebeHinweis(kontext.vorliebe, kontext.lage === "geldnot", roster.teamId) : null;
  let klauselWorte: { weiterverkauf: KlauselWertWort | null; bonus: KlauselWertWort | null; spieltag: KlauselWertWort | null } | null = null;
  if (klauselnProbe && verhandlungKlauselnAktiv(gameState)) {
    const probe = klauselnBegrenzen(klauselnProbe.klauseln, marktwertFuer(gameState, gameState.players.find((p) => p.id === playerId)), einsatzBoniAktiv(gameState), klauselRueckkaufAktivFuer(gameState));
    const betrag = Number.isFinite(Number(klauselnProbe.betrag)) && Number(klauselnProbe.betrag) > 0 ? Number(klauselnProbe.betrag) : preis.richtpreis;
    const werte = klauselnWertFuer(gameState, { playerId, kaeuferTeamId, betrag, klauseln: probe });
    klauselWorte = {
      weiterverkauf: probe?.weiterverkaufProzent ? klauselWertWort(werte.weiterverkauf, preis.richtpreis) : null,
      bonus: probe?.einsatzBonus ? klauselWertWort(werte.bonus, preis.richtpreis) : null,
      spieltag: probe?.spieltagBonus ? klauselWertWort(werte.spieltag, preis.richtpreis) : null,
    };
  }
  return { ok: true, richtpreis: preis.richtpreis, wunsch: verhandlungsWunsch(preis.richtpreis), lage: kontext.lage, satz: kontext.satz, geduld: stand.geduld, sperreRest: 0, vorliebe: kontext.vorliebe, hinweis, interessen: [...(preis.interessen?.gruende ?? []), ...(preis.wichtigkeit && preis.wichtigkeit.faktor > 1 ? [{ art: "wichtigkeit" as const, text: preis.wichtigkeit.satz }] : [])], ...(klauselWorte ? { klauselWorte } : {}), ...((verhandlungKlauselnAktiv(gameState) || ausstiegWirktOhneKlauselStempel(gameState)) && ausstiegGilt(gameState, roster) && roster.ausstiegsKlausel ? { ausstieg: { betrag: roster.ausstiegsKlausel.betrag, bisSaisonNr: roster.ausstiegsKlausel.bisSaisonNr } } : {}) };
}

/** Die Antwort der Verkaeufer-KI auf ein offenes Angebot. Rein, ohne Wuerfel. */
export function antwortDerVerkaeuferKi(
  gameState: GameState,
  angebot: AngebotVorgangRecord,
  saveId: string | null,
  kvCache: ReturnType<typeof neuerKvCache> | null = null,
): ReturnType<typeof antwortDerVerkaeuferKiRoh> {
  const antwort = antwortDerVerkaeuferKiRoh(gameState, angebot, saveId, kvCache);
  // HANDELSKLUB: unter seiner Untergrenze (Einstand plus Gewinn, nie unter Marktwert) sagt er nie Ja, er nennt sie als Forderung.
  const boden = antwort.status === "abgelehnt" ? null : handelsUntergrenze(gameState, angebot.verkaeuferTeamId, angebot.playerId);
  if (boden != null) {
    const zuWenig = antwort.status === "angenommen" ? angebotWert(angebot) < boden - 0.05 : (antwort.gegenBetrag ?? boden) < boden - 0.05;
    if (zuWenig) return { ...antwort, status: "gegenforderung", gegenBetrag: boden, gegenSofort: boden, gegenRaten: 0, forderung: boden };
  }
  if (antwort.status !== "gegenforderung" || antwort.gegenBetrag == null) return antwort;
  // FORDERUNGS_GRENZE (Chris 28.12.): auch eine Gegenforderung der KI liegt nie ueber der Obergrenze (mit Raten kann die Summe sonst darueber rutschen).
  const sicht = sichtFuerVerein(gameState, angebot.verkaeuferTeamId);
  const spieler = sicht.players.find((p) => p.id === angebot.playerId);
  const platz = sicht.rosters.find((r) => r.teamId === angebot.verkaeuferTeamId && r.playerId === angebot.playerId);
  const marktwert = spieler && platz ? (abloeseFuerMitStufe(sicht, spieler, platz, { ohneStempel: true, saveId })?.ergebnis.marktwert ?? 0) : 0;
  const betrag = begrenzeForderung(gameState, antwort.gegenBetrag, marktwert);
  if (betrag >= antwort.gegenBetrag) return antwort;
  return {
    ...antwort,
    gegenBetrag: betrag,
    ...(antwort.gegenSofort != null ? { gegenSofort: Math.min(antwort.gegenSofort, betrag) } : {}),
    ...(antwort.forderung != null ? { forderung: Math.min(antwort.forderung, betrag) } : {}),
  };
}

function antwortDerVerkaeuferKiRoh(
  gameState: GameState,
  angebot: AngebotVorgangRecord,
  saveId: string | null,
  kvCache: ReturnType<typeof neuerKvCache> | null = null,
): {
  status: "angenommen" | "gegenforderung" | "abgelehnt";
  gegenBetrag?: number;
  gegenSofort?: number;
  gegenRaten?: number;
  grund?: string;
  /** VERHANDLUNG-GEDULD: Geduld nach dieser Antwort, „letztes Angebot“, Barwert des beurteilten Gebots und ob das Team abbricht (Sperre). */
  geduld?: number;
  letztes?: boolean;
  barwert?: number;
  abbruch?: boolean;
  /** VERHANDLUNG-SPIELRAUM: seine Forderung (Sofortgeld) nach dieser Antwort; von dort gibt er in der naechsten Runde nach. */
  forderung?: number;
  /** VERHANDLUNG-INTERESSEN: echte Mitbieter und Rivale beim Urteil (der Verkaeufer verweist darauf). */
  mitbieter?: number;
  rivale?: boolean;
  /** VERKAEUFER_WICHTIGKEIT: der Grund, wenn die Wichtigkeit des Spielers den Preis gehoben hat. */
  wichtigkeit?: string;
} {
  const frisch = frischVerlaengertGrund(gameState, angebot.playerId);
  if (frisch) return { status: "abgelehnt", grund: frisch };
  // MESS-HAKEN: verkauft ein von Claude gefuehrter Auslandsklub, gilt sein Mindestpreis.
  if (istAuslandKlubId(angebot.verkaeuferTeamId)) {
    const ab = beraterHaken()?.auslandVerkauftAb?.(angebot.verkaeuferTeamId, angebot.playerId);
    if (ab !== undefined) {
      const ergebnis = ab === null ? "unverkaeuflich" : angebot.betrag >= ab - 1e-9 ? "angenommen" : "gegenforderung";
      beraterHaken()?.melde?.({ art: "verkauf", klubId: angebot.verkaeuferTeamId, playerId: angebot.playerId, betrag: angebot.betrag, ergebnis });
      if (ab === null) return { status: "abgelehnt", grund: "nicht_zu_haben" };
      if (angebot.betrag >= ab - 1e-9) return { status: "angenommen" };
      return { status: "gegenforderung", gegenBetrag: runde(ab) };
    }
  }
  const sicht = sichtFuerVerein(gameState, angebot.verkaeuferTeamId);
  if (sicht !== gameState) kvCache = null; // der Zwischenspeicher kennt den Klub nicht
  gameState = sicht;
  // KI_MARKT_LISTE: aus der Liste gibt ein Klub je Fenster nur begrenzt ab, damit ihn niemand halb leer kauft.
  if (!listenVerkaufFrei(gameState, angebot.verkaeuferTeamId, angebot.playerId)) return { status: "abgelehnt", grund: "nicht_zu_haben" };
  // Eine KI verkauft für ein Menschen-Team (delegiert) keinen frisch Vertragslosen zum gedeckelten Preis.
  if (vertragslosHoechstpreis(gameState, { teamId: angebot.verkaeuferTeamId, playerId: angebot.playerId }) != null) return { status: "abgelehnt", grund: "nicht_zu_haben" };
  // MEHR_WECHSEL (Chris 22.12.): ein Angebot klar ueber Marktwert nimmt ein KI-Verkaeufer an, auch wenn er den Spieler sonst nicht hergaebe; nur der Mindestkader schuetzt.
  // VERKAEUFER_WICHTIGKEIT: dann rechnet sich „klar ueber Marktwert“ erst nach dem Preis und steigt mit der Wichtigkeit.
  const nachWichtigkeit = verkaeuferWichtigkeitAktivFuer(gameState) && !spielerIstGelistet(gameState, angebot.verkaeuferTeamId, angebot.playerId);
  if (!nachWichtigkeit && angebotUeberWert(gameState, angebot)) return { status: "angenommen" };
  const preisOhneKlauseln = preisFuerKaeufer(gameState, angebot.kaeuferTeamId, angebot.verkaeuferTeamId, angebot.playerId, saveId, kvCache, Boolean(angebot.tauschAbgangPlayerId) && !kiOhneTauschAktivFuer(gameState));
  if (!preisOhneKlauseln.ok) return { status: "abgelehnt", grund: preisOhneKlauseln.grund === "kein_preis" ? "nicht_zu_haben" : preisOhneKlauseln.grund };
  const wichtig = preisOhneKlauseln.wichtigkeit ?? null;
  if (nachWichtigkeit && angebotUeberWert(gameState, angebot, wichtig?.faktor ?? 1)) return { status: "angenommen" };
  const grundSatz = wichtig && wichtig.faktor > 1 ? { wichtigkeit: wichtig.satz } : {};
  // VERHANDLUNG-KLAUSELN (S7): Weiterverkaufsanteil und Einsatz-Bonus sind dem Verkaeufer etwas wert (nach Alter, Potenzial und Kaderrang); so viel weniger Geld verlangt er.
  const klauselWerte =
    verhandlungKlauselnAktiv(gameState) && hatKlauseln(angebot.klauseln)
      ? klauselnWertFuer(gameState, { playerId: angebot.playerId, kaeuferTeamId: angebot.kaeuferTeamId, betrag: angebot.betrag, klauseln: angebot.klauseln })
      : null;
  const preis = klauselWerte && klauselWerte.summe > 0 ? { ...preisOhneKlauseln, richtpreis: richtpreisMitKlauseln(preisOhneKlauseln.richtpreis, klauselWerte) } : preisOhneKlauseln;
  // Raten bewertet der Verkaeufer dynamisch (Abzinsung nach seiner Kassenlage, bei Geldnot nur Sofortzahlung); ohne Raten bleibt es beim Richtpreis.
  const verkaeufer = gameState.teams.find((team) => team.teamId === angebot.verkaeuferTeamId);
  const lage = verkaeuferKassenlage(verkaeufer?.cash ?? 0, kaderJahresgehaltAmSpieltag(gameState, angebot.verkaeuferTeamId, null));
  const kontext = kontextFuer(gameState, angebot, preis);
  const ersteRate = ersteRateSaisonFuerAngebot(gameState);
  // TRANSFERLISTE (22.12.): wer einen Spieler ausschreibt, sagt Ja, sobald das Gebot (in Raten: sein Barwert) den ausgeschriebenen Preis erreicht.
  // KI_MARKT_LISTE: der gelistete KI-Klub waegt beim konkreten Angebot ab und nimmt auch etwas unter seinem Preis (`ki-markt-annahme.ts`).
  const preisschild = ausgeschriebenerPreis(gameState, angebot.verkaeuferTeamId, angebot.playerId);
  const ausgeschrieben = preisschild == null ? null : listenAnnahmeAb(gameState, angebot.verkaeuferTeamId, angebot.playerId, preisschild);
  if (ausgeschrieben != null) {
    const a = verhandlungsAbstand(gameState, {
      betrag: angebot.betrag,
      sofort: abloeseRatenAktivFuer(gameState) ? angebot.sofort : null,
      raten: abloeseRatenAktivFuer(gameState) ? angebot.raten : 0,
      richtpreis: klauselWerte && klauselWerte.summe > 0 ? richtpreisMitKlauseln(ausgeschrieben, klauselWerte) : ausgeschrieben,
      lage,
      satz: kontext.satz,
      ersteRateSaison: ersteRate,
    });
    // Bei Geldnot nimmt das Team keine Raten: dort muss der Sofortbetrag reichen.
    if (a.abstand <= 1e-9 && !(lage === "geldnot" && a.mitRaten && a.sofortAbstand > 1e-9)) {
      return verhandlungGeduldAktiv(gameState)
        ? { status: "angenommen", geduld: verhandlungsStandFuer(gameState, angebot.kaeuferTeamId, angebot.verkaeuferTeamId).geduld, barwert: a.barwert }
        : { status: "angenommen" };
    }
  }
  // VERHANDLUNG-GEDULD (21.12.): mehrere Runden, Abstand kostet Geduld, „letztes Angebot“, Scheitern. Ohne den Stempel bleibt es bei der einen Antwort unten.
  if (verhandlungGeduldAktiv(gameState)) {
    const stand = verhandlungsStandFuer(gameState, angebot.kaeuferTeamId, angebot.verkaeuferTeamId);
    const v = verhandlungsUrteil(gameState, {
      betrag: angebot.betrag,
      sofort: abloeseRatenAktivFuer(gameState) ? angebot.sofort : null,
      raten: abloeseRatenAktivFuer(gameState) ? angebot.raten : 0,
      richtpreis: preis.richtpreis,
      lage,
      geduld: stand.geduld,
      vorherBarwert: angebot.verhandlungBarwert ?? null,
      kontext,
      vorherForderung: angebot.verhandlungForderung ?? null,
      ersteRateSaison: ersteRate,
    });
    if (v.art === "annehmen") return { status: "angenommen", geduld: stand.geduld, barwert: v.barwert };
    // KI_KLUB_WISSEN: lag der KI-Kaeufer nur daneben, weil er zu niedrig geschaetzt hat, nennt der Verkaeufer seine Forderung statt abzubrechen; passt sie in seine Spanne, legt er nach.
    if (v.art === "scheitert" && (angebot.runde ?? 1) <= KI_KAEUFER.nachbessernRunden && preis.richtpreis <= (angebot.kiLernGrenze ?? 0)) {
      const forderung = runde(preis.richtpreis);
      return { status: "gegenforderung", gegenBetrag: forderung, gegenSofort: forderung, gegenRaten: 0, geduld: Math.max(1, stand.geduld - VERHANDLUNG.kostenMittel), barwert: v.barwert, ...grundSatz };
    }
    if (v.art === "scheitert") return { status: "abgelehnt", grund: "verhandlung_geplatzt", geduld: VERHANDLUNG.geduldNachAbbruch, barwert: v.barwert, abbruch: true, ...grundSatz };
    return {
      status: "gegenforderung",
      gegenBetrag: v.gegen.betrag,
      gegenSofort: v.gegen.sofort,
      gegenRaten: v.gegen.raten,
      geduld: v.geduld,
      letztes: v.art === "letztes",
      barwert: v.barwert,
      ...(v.forderung != null ? { forderung: v.forderung } : {}),
      ...(preis.interessen ? { mitbieter: preis.interessen.mitbieter, rivale: preis.interessen.rivale } : {}),
      ...grundSatz,
    };
  }
  const urteil = verkaeuferRatenUrteil(gameState, {
    betrag: angebot.betrag,
    // Nach der Notbremse (`alt-sofort`) oder dem Rueckweg gilt ein altes Gebot als Sofortzahlung (so wird es auch gebucht).
    sofort: abloeseRatenAktivFuer(gameState) ? angebot.sofort : null,
    raten: abloeseRatenAktivFuer(gameState) ? angebot.raten : 0,
    richtpreis: preis.richtpreis,
    lage,
    bandUnten: ANGEBOT_BAND_UNTEN,
    ersteRateSaison: ersteRate,
  });
  if (urteil.art === "annehmen") return { status: "angenommen" };
  if (urteil.art === "gegenfordern") return { status: "gegenforderung", gegenBetrag: runde(urteil.betrag), gegenSofort: urteil.sofort, gegenRaten: urteil.raten, ...grundSatz };
  return { status: "abgelehnt", grund: "zu_niedrig", ...grundSatz };
}

function spielerIstGelistet(gameState: GameState, teamId: string, playerId: string): boolean {
  const platz = gameState.rosters.find((r) => r.teamId === teamId && r.playerId === playerId);
  return platz != null && istGelistet(gameState, teamId, platz.id);
}

/** MEHR_WECHSEL: liegt das Gebot (in Sofortgeld) so weit ueber Marktwert, dass ein KI-Verkaeufer es ohne Feilschen annimmt? */
function angebotUeberWert(gameState: GameState, angebot: AngebotVorgangRecord, wichtigkeitFaktor = 1): boolean {
  if (angebot.anbieterart !== "ki" || !mehrWechselAktivFuer(gameState) || !istKiTeam(gameState, angebot.verkaeuferTeamId)) return false;
  const spieler = gameState.players.find((p) => p.id === angebot.playerId);
  const marktwert = spieler ? marktwertFuer(gameState, spieler) : 0;
  if (!(marktwert > 0) || angebotWert(angebot) < MW_PARAMETER.ueberWert * Math.max(1, wichtigkeitFaktor) * marktwert - 0.01) return false;
  const roster = gameState.rosters.find((r) => r.teamId === angebot.verkaeuferTeamId && r.playerId === angebot.playerId);
  if (!roster || !((roster.contractLength ?? 0) > 0)) return false;
  if (Boolean(angebot.tauschAbgangPlayerId) && !kiOhneTauschAktivFuer(gameState)) return true;
  // KADER_AM_WECHSEL (22.12.): das Minimum gilt am Wechseltag, ein Platz darf bis dahin offen sein.
  if (kaderAmWechselAktiv(gameState)) return kiAbgabeErlaubt(gameState, angebot.verkaeuferTeamId, angebot.playerId);
  return kaderGroesse(gameState, angebot.verkaeuferTeamId) > verkaeuferMindestKader(gameState);
}

/** MEHR_WECHSEL: unter diesen Kader gibt ein KI-Klub niemanden ab. */
export function verkaeuferMindestKader(gameState: GameState): number {
  return Math.max(MW_PARAMETER.mindestKader, rosterMinFuer(kaderMinPlusFuer(gameState)));
}

/**
 * KI_ANGEBOTE (V3, 21.12.): ein KI-Team als KAEUFER antwortet auf die Gegenforderung des Verkaeufers. Annehmen, wenn der Gegenbetrag unter seiner Zahlungsbereitschaft liegt (`kiGrenze`,
 * bei Alt-Vorgaengen ohne Grenze 10 % ueber dem eigenen Gebot), sonst ablehnen. Rein; `ok: false` = die Antwort ging nicht (z. B. Kasse), der Vorgang verfaellt dann mit dem Grund.
 */
export function kiAngebotsKaeuferAntwortet(gameState: GameState, angebot: AngebotVorgangRecord): AngebotAenderungErgebnis {
  const gegen = angebot.gegenBetrag ?? Number.POSITIVE_INFINITY;
  const grenze = angebot.kiGrenze ?? angebot.kiZahlung ?? angebot.betrag * 1.1;
  return antworteAufGegenforderung(gameState, angebot.kaeuferTeamId, angebot.id, gegen <= grenze + 1e-9 ? "annehmen" : "ablehnen");
}

/** WINTERPAUSE (P5): ab diesem Vielfachen des Marktwerts ist ein genannter Preis klar ueberzogen, der KI-Kaeufer steigt aus. */
export const WINTER_PREIS_UEBERZOGEN = 1.5;

/**
 * WINTERPAUSE (P5): der KI-Kaeufer auf den Preis, den ein Mensch nennt. Klar ueberzogen steigt er aus. Liegt der Preis darunter, aber ueber dem,
 * was er zahlen will, bietet er einmal dagegen (hoechstens die halbe Strecke), statt abzubrechen. `null`: der normale Weg entscheidet (annehmen oder
 * entgegenkommen). Rein.
 */
export function winterKaeuferAntwortet(gameState: GameState, angebot: AngebotVorgangRecord): AngebotVorgangRecord | null {
  const gegen = angebot.gegenBetrag;
  const spieler = gameState.players.find((eintrag) => eintrag.id === angebot.playerId);
  const marktwert = spieler ? marktwertFuer(gameState, spieler) : 0;
  if (gegen == null || !(marktwert > 0)) return null;
  const leer = { gegenBetrag: null, gegenSofort: null, gegenRaten: null };
  if (gegen > marktwert * WINTER_PREIS_UEBERZOGEN + 1e-9) return mitStatus(angebot, gameState, "abgelehnt", { ...leer, grund: "ki_zu_teuer" });
  if ((angebot.runde ?? 1) > 1) return null;
  const grenze = angebot.kiZahlung != null ? Math.max(angebot.kiZahlung, angebot.kiLernGrenze ?? 0) : (angebot.kiGrenze ?? angebot.betrag * 1.1);
  if (gegen <= grenze + 1e-9) return null;
  // Hat er zu seiner Grenze noch Luft, nennt sie ihm der normale Weg.
  if (angebot.kiZahlung != null && angebot.betrag < grenze * 0.995) return null;
  const wunsch = Math.min((angebot.betrag + gegen) / 2, Math.max(grenze, angebot.betrag * 1.1));
  const budget = kiKaeuferBudget(gameState, angebot.kaeuferTeamId, angebot.reserviert);
  // Hoeher nur, so weit seine Kasse traegt (bei Raten gar nicht); sonst bleibt er bei seinem Gebot, aber am Tisch.
  const ziel = angebot.raten ? angebot.betrag : Math.floor(Math.min(wunsch, budget.kasseFrei) * 10) / 10;
  const hoeher = ziel > angebot.betrag;
  return mitStatus(angebot, gameState, "offen", {
    ...leer,
    ...(hoeher ? { betrag: ziel, reserviert: ziel } : {}),
    letztes: null,
    grund: hoeher ? null : "ki_bleibt",
    runde: (angebot.runde ?? 1) + 1,
    fristAbschluesse: ANGEBOT_FRIST_ABSCHLUESSE,
  });
}

/**
 * Pflegt alle Vorgaenge der Saison: Spieler weg = verfallen, die Verkaeufer-KI beantwortet offene Angebote, im Spieltagsabschluss (`abschluss`)
 * laeuft die Frist der Menschen, Vorgaenge fruehere Saisons und ein Ueberhang an erledigten fallen weg. Rein; dieselbe Referenz ohne Aenderung.
 */
export function verwalteAngebote(gameState: GameState, opt: { abschluss: boolean; saveId?: string | null; kiAntworten?: boolean }): GameState {
  // KLUB_GEDAECHTNIS (27.12.): was eben beantwortet wurde, merken sich die Manager; vor dem Kappen der erledigten Vorgänge.
  // KLUB_GESPRAECH (KM5): gebrochene Zusagen, Vorkaufsrecht und Anrufe folgen danach auf demselben Stand.
  // KI_BEOBACHTER (K3): Absagen an KI-Klubs festhalten, ebenfalls vor dem Kappen; entschieden wird beim naechsten Schritt (`ki-nachfassen.ts`).
  const neu = klubHandelFortschreiben(merkeAbsagen(klubGedaechtnisFortschreiben(verwalteOhneGedaechtnis(gameState, opt))), {
    abschluss: opt.abschluss,
    legeAn: (stand, input) => legeAngebotAn(stand, input),
  });
  return meldeGeplatzteEinigungen(gameState, neu);
}

function verwalteOhneGedaechtnis(gameState: GameState, opt: { abschluss: boolean; saveId?: string | null; kiAntworten?: boolean }): GameState {
  const alle = gameState.seasonState.angebote ?? [];
  if (alle.length === 0) return gameState;
  const saison = gameState.season.id;
  let geaendert = false;
  const kvCache = neuerKvCache(gameState);
  // VERHANDLUNG-GEDULD: Geduld und Sperre je Paar werden waehrend des Durchgangs fortgeschrieben (zwei Vorgaenge desselben Paars sehen den Stand des ersten).
  let arbeit = gameState;
  const neu: AngebotVorgangRecord[] = [];
  for (const [index, eintrag] of alle.entries()) {
    if (eintrag.seasonId !== saison) {
      geaendert = true;
      continue;
    }
    let angebot = eintrag;
    // HANDSCHLAG: wer noch wartet, waehrend der KI-Klub den Spieler schon einem anderen zugesagt hat, bekommt die Absage.
    if (angebot.status === "offen" || angebot.status === "gegenforderung") {
      const vergeben = handschlagFuer(ersetzeAngebote(arbeit, [...neu, ...alle.slice(index)]), angebot.playerId);
      if (vergeben && vergeben.id !== angebot.id) angebot = mitStatus(angebot, gameState, "abgelehnt", { grund: SCHON_VERKAUFT_GRUND });
    }
    let winter: AngebotVorgangRecord | null = null;
    // KI_KAEUFER (S6): Verkaeufer-KI und Kaeufer-KI antworten im Wechsel, bis jemand annimmt, abbricht oder ein Mensch dran ist (hoechstens `KI_RUNDEN_JE_DURCHGANG` Schritte).
    for (let schritt = 0; schritt < KI_RUNDEN_JE_DURCHGANG && angebotLebt(angebot); schritt += 1) {
      const imKader = sichtFuerVerein(gameState, angebot.verkaeuferTeamId).rosters.some((roster) => roster.teamId === angebot.verkaeuferTeamId && roster.playerId === angebot.playerId);
      let beantwortet = false;
      if (!imKader) {
        angebot = mitStatus(angebot, gameState, "verfallen", { grund: "spieler_nicht_mehr_im_kader" });
      } else if (angebot.status === "offen" && kiAntwortetFuer(gameState, angebot.verkaeuferTeamId) && !vorkaufHaelt(arbeit, angebot)) {
        beantwortet = true;
        const antwort = antwortDerVerkaeuferKi(arbeit, angebot, opt.saveId ?? null, kvCache);
        const verhandlung = antwort.geduld != null
          ? {
              runde: angebot.runde ?? 1,
              geduld: antwort.geduld,
              letztes: antwort.letztes ? true : null,
              verhandlungBarwert: antwort.barwert ?? null,
              ...(antwort.forderung != null ? { verhandlungForderung: antwort.forderung } : {}),
              ...(antwort.mitbieter != null ? { verhandlungMitbieter: antwort.mitbieter, verhandlungRivale: antwort.rivale ? true : null } : {}),
            }
          : {};
        const begruendung = antwort.wichtigkeit ? { verkaeuferWichtigkeitSatz: antwort.wichtigkeit } : {};
        if (antwort.geduld != null) {
          arbeit = schreibeVerhandlungsStand(arbeit, angebot.kaeuferTeamId, angebot.verkaeuferTeamId, {
            geduld: antwort.geduld,
            sperreSpieltage: antwort.abbruch ? VERHANDLUNG.sperreSpieltageAbbruch : null,
          });
          geaendert = true;
          if (verhandlungSpielraumAktiv(arbeit)) {
            const art: VerhandlungsEreignis =
              antwort.status === "angenommen" ? "angenommen" : antwort.status === "gegenforderung" ? (antwort.letztes ? "letztes" : "gegenangebot") : antwort.abbruch ? "gescheitert" : "abgelehnt";
            arbeit = zaehleVerhandlung(arbeit, art);
          }
        } else if (antwort.status === "abgelehnt" && verhandlungSpielraumAktiv(arbeit)) {
          // Absage ohne Verhandlung (nicht zu haben, Mindestkader): zaehlt als Antwort mit Absage.
          arbeit = zaehleVerhandlung(arbeit, "abgelehnt");
        }
        angebot =
          antwort.status === "angenommen"
            ? mitStatus(angebot, gameState, "angenommen", { grund: null, verkaeuferWichtigkeitSatz: undefined, ...verhandlung })
            : antwort.status === "gegenforderung"
              ? mitStatus(angebot, gameState, "gegenforderung", {
                  gegenBetrag: antwort.gegenBetrag ?? null,
                  gegenSofort: antwort.gegenSofort ?? null,
                  gegenRaten: antwort.gegenRaten ?? null,
                  grund: null,
                  fristAbschluesse: ANGEBOT_FRIST_ABSCHLUESSE,
                  ...verhandlung,
                  ...begruendung,
                })
              : mitStatus(angebot, gameState, "abgelehnt", { grund: antwort.grund ?? "zu_niedrig", ...verhandlung, ...begruendung });
        angebot = mitSpur(angebot, {
          von: "verkaeufer",
          art: antwort.status === "angenommen" ? "angenommen" : antwort.status === "gegenforderung" ? (antwort.letztes ? "letztes" : "gegenforderung") : antwort.abbruch ? "gescheitert" : "abgelehnt",
          betrag: antwort.status === "gegenforderung" ? (antwort.gegenBetrag ?? null) : antwort.status === "angenommen" ? angebot.betrag : null,
        });
        // KI_ANGEBOTE (V3): ein KI-Kaeufer ohne Verhandlung (`kiAngebote` ohne `kiKaeufer`) antwortet auf die Gegenforderung gleich im selben Durchgang, damit der Wechsel im offenen Fenster nicht einen Spieltag warten muss.
        if (angebot.status === "gegenforderung" && !verhandeltAlsKiKaeufer(arbeit, angebot) && kiAngeboteAktivFuer(arbeit) && kiAntwortetFuer(arbeit, angebot.kaeuferTeamId)) {
          const arbeitsStand: GameState = ersetzeAngebote(arbeit, alle.map((e) => (e.id === angebot.id ? angebot : e)));
          const kaeufer = kiAngebotsKaeuferAntwortet(arbeitsStand, angebot);
          if (kaeufer.ok) {
            arbeit = kaeufer.gameState;
            angebot = kaeufer.angebot;
          } else {
            angebot = mitStatus(angebot, gameState, "verfallen", { grund: kaeufer.grund });
          }
        }
      } else if (
        opt.kiAntworten && angebot.status === "gegenforderung" && !kiAntwortetFuer(gameState, angebot.verkaeuferTeamId) && kiAntwortetFuer(gameState, angebot.kaeuferTeamId) && (winter = winterKaeuferAntwortet(arbeit, angebot))
      ) {
        angebot = winter;
        geaendert = true;
      } else if (angebot.status === "gegenforderung" && angebot.kiZahlung != null && kiKaeuferAktiv(arbeit) && kiAntwortetFuer(gameState, angebot.kaeuferTeamId)) {
        // KI_KAEUFER (S6): der Kaeufer antwortet auf die Gegenforderung, auf dem Stand des Durchgangs (Vorgang und Nachbarn in der Liste, wie sie jetzt sind).
        const stand = ersetzeAngebote(arbeit, [...neu, angebot, ...alle.slice(index + 1)]);
        const antwort = kiKaeuferAntwortet(stand, angebot.id);
        if (antwort) {
          beantwortet = true;
          angebot = mitSpur(antwort.angebot, {
            von: "kaeufer",
            art: antwort.art === "angenommen" ? "angenommen" : antwort.art === "nachgebessert" ? "gebot" : "abgelehnt",
            betrag: antwort.art === "abgelehnt" ? null : antwort.angebot.betrag,
          });
          arbeit = { ...antwort.gameState, seasonState: { ...antwort.gameState.seasonState, angebote: arbeit.seasonState.angebote } };
          geaendert = true;
        } else {
          angebot = mitStatus(angebot, gameState, "verfallen", { grund: "keine_antwort" });
        }
      } else if (opt.abschluss && angebot.status === "angenommen" && spielerGespraechOffen(arbeit, angebot) && fensterOffen(arbeit)) {
        // VERHANDLUNG-SPIELER: der Spieler wartet nur bei offenem Fenster; dann nimmt er seine Standard-Konditionen.
        const rest = (angebot.spieler?.fristRest ?? SPIELER_GESPRAECH_FRIST) - 1;
        angebot = { ...angebot, spieler: { ...(angebot.spieler ?? { phase: "offen" }), phase: rest <= 0 ? "standard" : "offen", fristRest: Math.max(0, rest) } };
      } else if (
        (opt.abschluss && (angebot.status === "offen" || angebot.status === "gegenforderung")) ||
        // WINTERPAUSE (P5): die Kaeufer-KI antwortet beim Wochenende auf den genannten Preis, ohne dass eine Frist weiterzaehlt.
        (opt.kiAntworten && angebot.status === "gegenforderung" && kiAngeboteAktivFuer(arbeit) && kiAntwortetFuer(gameState, angebot.kaeuferTeamId))
      ) {
        // Wartet auf einen Menschen (Verkaeufer bzw. Kaeufer der Gegenforderung); eine KI als Kaeufer antwortet mit dem Stempel `kiAngebote` (V3) selbst, sonst verfaellt es.
        const wartetAufKi = angebot.status === "gegenforderung" && kiAntwortetFuer(gameState, angebot.kaeuferTeamId);
        const rest = (angebot.fristAbschluesse ?? ANGEBOT_FRIST_ABSCHLUESSE) - 1;
        if (wartetAufKi && kiAngeboteAktivFuer(arbeit)) {
          // KI_ANGEBOTE (V3): die KI als Kaeufer antwortet auf eine noch offene Gegenforderung (Rest aus einem frueheren Abschluss).
          const arbeitsStand: GameState = ersetzeAngebote(arbeit, alle.map((e) => (e.id === angebot.id ? angebot : e)));
          const kaeufer = kiAngebotsKaeuferAntwortet(arbeitsStand, angebot);
          if (kaeufer.ok) {
            arbeit = kaeufer.gameState;
            angebot = kaeufer.angebot;
          } else {
            angebot = mitStatus(angebot, gameState, "verfallen", { grund: kaeufer.grund });
          }
        } else {
          angebot = rest <= 0 || wartetAufKi ? mitStatus(angebot, gameState, "verfallen", { grund: "keine_antwort" }) : { ...angebot, fristAbschluesse: rest };
        }
      }
      const weiter =
        angebot.status === "offen"
          ? kiAntwortetFuer(gameState, angebot.verkaeuferTeamId)
          : angebot.status === "gegenforderung" && angebot.kiZahlung != null && kiKaeuferAktiv(arbeit) && kiAntwortetFuer(gameState, angebot.kaeuferTeamId);
      if (!beantwortet || !weiter) break;
    }
    // WINTERPAUSE (P5): steigt der Kaeufer auf einen genannten Preis aus, heisst der Grund aus Sicht des Verkaeufers, nicht „Angebot zu niedrig“.
    if (opt.kiAntworten && eintrag.status === "gegenforderung" && angebot.status === "abgelehnt" && angebot.grund === "zu_niedrig") angebot = { ...angebot, grund: "ki_zu_teuer" };
    if (angebot !== eintrag) geaendert = true;
    // KADER_AM_WECHSEL: eine eben gegebene Zusage zaehlt fuer die folgenden Antworten mit (sonst sagte ein Klub zweimal auf denselben freien Platz zu).
    if (angebot.status === "angenommen" && eintrag.status !== "angenommen" && kaderAmWechselAktiv(arbeit)) {
      arbeit = ersetzeAngebote(arbeit, (arbeit.seasonState.angebote ?? []).map((e) => (e.id === angebot.id ? angebot : e)));
    }
    neu.push(angebot);
  }
  // ANGEBOTS_STREUUNG: Spieltag und Ausgang jedes Versuchs festhalten, bevor gekappt wird.
  const mitVersuchen = merkeAngebotVersuche(arbeit, neu);
  if (mitVersuchen !== arbeit) {
    arbeit = mitVersuchen;
    geaendert = true;
  }
  // Ueberhang an Erledigten kappen (die juengsten bleiben).
  const erledigt = neu.filter((eintrag) => !angebotLebt(eintrag));
  const behalten = new Set(erledigt.slice(-ANGEBOT_ARCHIV_MAX));
  const gekappt = neu.filter((eintrag) => angebotLebt(eintrag) || behalten.has(eintrag));
  if (gekappt.length !== neu.length) geaendert = true;
  return geaendert ? ersetzeAngebote(arbeit, gekappt) : gameState;
}

/** Wert eines Gebots in Sofortgeld bei mittlerem Abzinsungssatz (Sofortbetrag voll, Raten abgezinst): ein Gebot mit Raten ist weniger wert als gleich viel sofort. */
export function angebotWert(angebot: Pick<AngebotVorgangRecord, "betrag" | "sofort" | "raten">): number {
  const b = abloeseRatenBegrenzen(angebot.raten, angebot.sofort, angebot.betrag);
  if (b.raten === 0) return angebot.betrag;
  return b.sofort + (angebot.betrag - b.sofort) * ratenFaktor(b.raten, ABLOESE_ABZINSUNG.satzNormal, 0);
}

/** Reihenfolge der Ausfuehrung: Hoechstgebot (in Sofortgeld gerechnet) zuerst, bei Gleichstand der Mensch vor der KI, dann die Reihenfolge des Anlegens. */
export function sortiereAngebote(angebote: readonly AngebotVorgangRecord[]): AngebotVorgangRecord[] {
  return angebote
    .map((eintrag, index) => ({ eintrag, index }))
    .sort((a, b) => angebotWert(b.eintrag) - angebotWert(a.eintrag) || (a.eintrag.anbieterart === "ki" ? 1 : 0) - (b.eintrag.anbieterart === "ki" ? 1 : 0) || a.index - b.index)
    .map((zeile) => zeile.eintrag);
}

export type AngebotAusfuehrung = {
  angebotId: string;
  ergebnis: "ausgefuehrt" | "gescheitert";
  grund?: string;
  preis?: number;
};

/** KADER_AM_WECHSEL: Ergebnis eines Versuchs. „aufgeschoben“ = dem Kaeufer fehlt noch der Platz oder das Geld aus seinem zugesagten, noch nicht gebuchten Abgang. */
type AngebotVersuch = AngebotAusfuehrung | { angebotId: string; ergebnis: "aufgeschoben"; grund?: string };

/** Gruende, die der Erloes (bzw. das frei werdende Gehalt) des eigenen Abgangs noch beheben kann. */
const GELD_GRUENDE: ReadonlySet<string> = new Set(["budget_reicht_nicht", "vorstand_budget", "vorstand_gehalt"]);

function fensterOffen(gameState: GameState): boolean {
  return istMittelFensterOffen(gameState) || istWechselFensterOffen(gameState);
}

function kaderGroesse(gameState: GameState, teamId: string): number {
  return gameState.rosters.filter((roster) => roster.teamId === teamId).length;
}

function grundAusKauf(blockierungen: readonly string[] | undefined): string {
  const code = blockierungen?.[0] ?? "";
  if (!code) return "kauf_nicht_moeglich";
  if (code.includes("gehaltsbudget")) return "vorstand_gehalt";
  if (code.includes("vorstand")) return "vorstand_budget";
  if (code.includes("cash") || code.includes("budget") || code.includes("insufficient") || code.includes("afford")) return "budget_reicht_nicht";
  if (code.includes("roster_full") || code.includes("roster_max")) return "kader_voll";
  return code;
}

/**
 * Hook des Spieltagsabschlusses (`abschluss: true`) und des Fensterwechsels bzw. der Route (`abschluss: false`): pflegt die Vorgaenge (Antworten der
 * Verkaeufer-KI, Fristen) und fuehrt, wenn ein Kauffenster offen ist, die angenommenen aus. Ohne aktive Regel oder ohne Vorgaenge ein No-Op
 * ohne Schreiben. Ein Fehler kippt den bereits persistierten Spieltagswechsel nicht (der Aufrufer faengt ihn ab).
 */
export function fuehreAngeboteAus(input: {
  saveId: string;
  persistence: PersistenceService;
  abschluss?: boolean;
  /** KADER_AM_WECHSEL: danach laufen noch die Auslandswechsel und ein Nachlauf. Ein Kauf, der erst nach einem Auslandsverkauf Platz hat, bleibt bis dahin offen. */
  auslandFolgt?: boolean;
  /** Winterpause: die Kaeufer-KI antwortet auch ohne Spieltagsabschluss auf Preise (keine Fristen). */
  kiAntworten?: boolean;
  /** KADER_AM_WECHSEL: Nachlauf, fuehrt nur noch die offenen Zusagen aus (keine neuen Antworten, keine Fristen). */
  nurAusfuehren?: boolean;
}): AngebotAusfuehrung[] {
  const save = input.persistence.getSaveById(input.saveId);
  if (!save) return [];
  if (!angebotVorgangAktiv(save.gameState, save.gameState.matchdayState?.matchdayId ?? null)) return [];
  if ((save.gameState.seasonState.angebote ?? []).length === 0) return [];

  const gepflegt = input.nurAusfuehren
    ? save.gameState
    : sichereHandschlaege(save.gameState, verwalteAngebote(save.gameState, { abschluss: input.abschluss === true, saveId: input.saveId, kiAntworten: input.kiAntworten }));
  if (gepflegt !== save.gameState) input.persistence.saveSingleplayerState(input.saveId, gepflegt, { status: save.status });
  if (!fensterOffen(gepflegt)) return [];

  // RUECKKAUF: das gezogene Recht verfaellt nicht am Saisonwechsel. Hat der Kaeufer bis dahin nicht mit dem Spieler gesprochen, nimmt dieser die Standardbedingungen.
  const saisonwechsel = input.auslandFolgt === true || input.nurAusfuehren === true;
  const angenommene = sortiereAngebote(
    (gepflegt.seasonState.angebote ?? []).filter((eintrag) => eintrag.seasonId === gepflegt.season.id && eintrag.status === "angenommen" && (!spielerGespraechOffen(gepflegt, eintrag) || (saisonwechsel && Boolean(eintrag.rueckkaufVertragId))) && !angebotWartetAufBestaetigung(gepflegt, eintrag)),
  );
  if (angenommene.length === 0) return [];
  // HANDSCHLAG: was ein Mensch zugesagt hat oder bekommt, wird zuerst gebucht.
  if (vermittlerBieterAktivFuer(gepflegt)) {
    const mensch = (a: AngebotVorgangRecord) => Number(!kiAntwortetFuer(gepflegt, a.kaeuferTeamId) || !kiAntwortetFuer(gepflegt, a.verkaeuferTeamId));
    angenommene.sort((a, b) => mensch(b) - mensch(a));
  }
  angenommene.sort((a, b) => Number(Boolean(b.rueckkaufVertragId)) - Number(Boolean(a.rueckkaufVertragId)));
  // TRANSFER_GELD_SOFORT: fuer wen schon Geld geflossen ist, der wechselt zuerst (Kaderplatz und Kasse gehoeren ihm).
  angenommene.sort((a, b) => Number(vorabOffen(gepflegt, "angebot", b.id) > 0) - Number(vorabOffen(gepflegt, "angebot", a.id) > 0));

  const ergebnisse: AngebotAusfuehrung[] = [];
  /** Wer in diesem Durchgang welchen Spieler bekommen hat: erklaert den Verlierern, warum sie leer ausgehen. */
  const genommen = new Set<string>();
  // KADER_AM_WECHSEL (22.12.): die Buchungsreihenfolge darf keinen Wechsel kippen. Wer in diesem Fenster noch abgibt und dessen Kauf am vollen Kader oder am
  // Geld haengt, kommt nach seinem Verkauf noch einmal dran; geht nichts mehr voran, scheitert der Kauf mit diesem Grund.
  const gruende = new Map<string, string>();
  let offen = angenommene;
  let gebremst = false;
  while (offen.length > 0) {
    const verschoben: typeof angenommene = [];
    for (const angebot of offen) {
      const vorher = input.persistence.getSaveById(input.saveId);
      if (!vorher) break;
      meldeWechselAnteil(ergebnisse.length, angenommene.length);
      // OHNE TAUSCH: zwei KI-Klubs kaufen nicht im selben Fenster gegenseitig voneinander, das saehe aus wie Spieler gegen Spieler.
      if (vorabOffen(vorher.gameState, "angebot", angebot.id) === 0 && gegengeschaeft(vorher.gameState, angebot, ergebnisse)) {
        ergebnisse.push({ angebotId: angebot.id, ergebnis: "gescheitert", grund: "kein_tausch" });
        continue;
      }
      // VOLLZUGS-TAKT der Marktrunden: weitere reine KI-Geschäfte warten auf den nächsten Schritt (bezahlte und Menschen nie).
      if (vollzugsTaktVoll() && vorabOffen(vorher.gameState, "angebot", angebot.id) === 0 && istKiTeam(vorher.gameState, angebot.kaeuferTeamId) && istKiTeam(vorher.gameState, angebot.verkaeuferTeamId)) {
        gebremst = true;
        continue;
      }
      const versuch = fuehreEinsAus(input, vorher, angebot, genommen);
      if (versuch.ergebnis === "aufgeschoben") {
        verschoben.push(angebot);
        gruende.set(angebot.id, versuch.grund ?? "kader_voll");
      } else {
        ergebnisse.push(versuch);
        if (versuch.ergebnis === "ausgefuehrt") zaehleVollzug();
      }
    }
    // Wartet ein Kauf vielleicht auf einen zurückgestellten Verkauf, scheitert er nicht.
    if (gebremst && verschoben.length === offen.length) break;
    if (verschoben.length === offen.length) {
      const nach = input.persistence.getSaveById(input.saveId);
      for (const angebot of verschoben) {
        const wartet = input.auslandFolgt === true && nach != null && wartetAufAuslandsVerkauf(nach.gameState, angebot.kaeuferTeamId);
        if (!wartet) ergebnisse.push({ angebotId: angebot.id, ergebnis: "gescheitert", grund: gruende.get(angebot.id) });
      }
      break;
    }
    offen = verschoben;
  }

  // Alle bearbeiteten Vorgaenge bekommen ihr Ende, je Wechsel mit Beteiligung eines Menschen eine Zeile im Verlauf.
  const stand = input.persistence.getSaveById(input.saveId);
  if (!stand) return ergebnisse;
  const nachId = new Map(ergebnisse.map((e) => [e.angebotId, e] as const));
  const zeilen: GameLogEntry[] = [];
  const neueListe = (stand.gameState.seasonState.angebote ?? []).map((eintrag) => {
    const e = nachId.get(eintrag.id);
    if (!e) return eintrag;
    const mensch = !kiAntwortetFuer(stand.gameState, eintrag.kaeuferTeamId) || !kiAntwortetFuer(stand.gameState, eintrag.verkaeuferTeamId);
    if (mensch) zeilen.push(logZeile(stand.gameState, eintrag, e, zeilen.length));
    return mitStatus(eintrag, stand.gameState, e.ergebnis, { grund: e.ergebnis === "gescheitert" ? (e.grund ?? "kauf_nicht_moeglich") : null, preis: e.preis ?? null });
  });
  input.persistence.saveSingleplayerState(
    input.saveId,
    meldeGeplatzteEinigungen(stand.gameState, klubGedaechtnisFortschreiben({ ...merkeAngebotVersuche(ersetzeAngebote(stand.gameState, neueListe), neueListe), logs: [...stand.gameState.logs, ...zeilen] })),
    { status: stand.status },
  );
  return ergebnisse;
}

/** OHNE TAUSCH (Stempel `kiOhneTausch`): hat der Verkaeufer in diesem Fenster (frueherer Durchgang oder eben) schon von diesem Kaeufer gekauft? Nur zwischen zwei KI-Klubs. */
export function gegengeschaeft(gameState: GameState, angebot: AngebotVorgangRecord, ebenAusgefuehrt: ReadonlyArray<{ angebotId: string; ergebnis: string }>): boolean {
  if (!kiOhneTauschAktivFuer(gameState) || !istKiTeam(gameState, angebot.kaeuferTeamId) || !istKiTeam(gameState, angebot.verkaeuferTeamId)) return false;
  const eben = new Set(ebenAusgefuehrt.filter((e) => e.ergebnis === "ausgefuehrt").map((e) => e.angebotId));
  const fenster = jetzt(gameState);
  return (gameState.seasonState.angebote ?? []).some(
    (a) =>
      a.seasonId === gameState.season.id &&
      a.kaeuferTeamId === angebot.verkaeuferTeamId &&
      a.verkaeuferTeamId === angebot.kaeuferTeamId &&
      (eben.has(a.id) || (a.status === "ausgefuehrt" && a.aktualisiertAm === fenster)),
  );
}

function logZeile(gameState: GameState, angebot: AngebotVorgangRecord, e: AngebotAusfuehrung, laufend: number): GameLogEntry {
  const spieler = gameState.players.find((p) => p.id === angebot.playerId)?.name ?? "Spieler";
  const von = vereinsName(gameState, angebot.verkaeuferTeamId);
  const nach = gameState.teams.find((t) => t.teamId === angebot.kaeuferTeamId)?.name ?? angebot.kaeuferTeamId;
  return {
    id: `angebot-log-${angebot.id}-${Date.now()}-${laufend}`,
    type: "transfer" as const,
    message:
      e.ergebnis === "ausgefuehrt"
        ? `Angebot ausgeführt: ${spieler} wechselt von ${von} zu ${nach} für ${(e.preis ?? angebot.betrag).toFixed(1)} C.`
        : `Angebot gescheitert: ${spieler} (${von} an ${nach}), ${gruendeText(e.grund)}.`,
    createdAt: new Date().toISOString(),
  };
}

function gruendeText(grund: string | undefined): string {
  switch (grund) {
    case "spieler_nicht_mehr_im_kader":
      return "der Spieler ist nicht mehr beim Verkäufer";
    case "ueberboten":
      return "ein anderes Team hat für ihn mehr geboten";
    case "unverkaeuflich":
      return "der Spieler ist unverkäuflich";
    case "kader_am_minimum":
      return "der Verkäufer hat nur den Mindestkader";
    case "budget_reicht_nicht":
      return "die Kasse des Käufers reicht nicht";
    case "kader_voll":
      return "der Kader des Käufers ist voll";
    case "vorstand_budget":
      return "der Vorstand des Käufers gibt nicht genug Transferbudget frei";
    case "vorstand_gehalt":
      return "der Vorstand des Käufers gibt nicht genug Gehaltsbudget frei";
    case "gehalt_zu_niedrig":
      return "der Spieler wechselt nur für deutlich mehr Gehalt";
    case "kein_tausch":
      return "die beiden Klubs haben in diesem Fenster schon in die andere Richtung gehandelt";
    case "tausch_kein_abnehmer":
      return "der Käufer findet keinen Abnehmer für den Spieler, den er vorher verkaufen muss";
    default:
      return grund ?? "der Wechsel ging nicht";
  }
}

/** Die Kauf-Bedingungen aus der Einigung mit dem Spieler (Buchung und Anzeige). */
function einigKaufParams(
  angebot: AngebotVorgangRecord,
  einig: NonNullable<NonNullable<AngebotVorgangRecord["spieler"]>["einig"]>,
  spieler: Player | null,
  forderung: ReturnType<typeof spielerForderungFuer> | null,
  freiwillig: ReturnType<typeof freiwilligePunkte> | null,
) {
  return {
    offeredSalary: einig.gehalt,
    contractLength: einig.laufzeit,
    contractShape: einig.form,
    promisedRole: altePromisedRole(einig.rolle),
    rollenFaktor: Math.round(rollenFaktor(angebot.spieler?.erwartet ?? einig.rolle, einig.rolle, nimmtTieferRolleGelassen(spieler)) * klauselFaktor(freiePraemienForderung(forderung) && einig.klausel !== "praemie" ? null : forderung, Boolean(einig.klausel), einig.klauselVielfaches) * (freiwillig?.faktor ?? 1) * (freiwillig?.erfolg?.faktor ?? 1) * 10000) / 10000,
  };
}

/**
 * GEZEIGT = GEBUCHT: zu diesen Bedingungen wird ein vereinbartes Angebot unterschrieben (Einigung mit dem Spieler, sonst Standardvertrag),
 * gerechnet mit denselben Kauf-Angaben wie die Buchung. `gehalt` = vereinbartes Gehalt je Saison, `ersteSaison` = Rate der laufenden Saison
 * nach dem Zahlungsplan. `null`, wenn nichts gerechnet werden kann.
 */
export function angebotBuchungsKonditionen(gameState: GameState, saveId: string, angebot: AngebotVorgangRecord): { gehalt: number; ersteSaison: number; laufzeit: number; handgeld: number } | null {
  const einig = verhandlungSpielerAktiv(gameState) && angebot.spieler?.phase === "einig" ? (angebot.spieler.einig ?? null) : null;
  const paket = einig ? null : angebotPaketFuer(gameState, saveId, angebot.kaeuferTeamId, angebot.playerId, runde(angebot.betrag));
  if (!einig && !paket) return null;
  try {
    const sicht = sichtFuerVerein(gameState, angebot.verkaeuferTeamId);
    const forderung = einig && verhandlungKlauselnAktiv(gameState) ? spielerForderungFuer(sicht, angebot.playerId, angebot.kaeuferTeamId, angebot.verkaeuferTeamId, angebot.betrag) : null;
    const freiForderung = einig?.klausel === "praemie" ? null : freiePraemienForderung(forderung);
    const freiSpieler = einig && (einig.freiwillig || freiForderung) ? sicht.players.find((p) => p.id === angebot.playerId) ?? null : null;
    const freiwillig = freiSpieler && einig ? freiwilligePunkte(sicht, angebot.kaeuferTeamId, freiSpieler, angebot.betrag, forderung?.art ?? null, { rolle: null, ausstiegVielfaches: null, einsatzPraemie: false, ...einig.freiwillig }, einig.laufzeit, freiForderung) : null;
    const params: Parameters<typeof previewLocalTransfermarktBuy>[0] = {
      saveId,
      seasonId: gameState.season.id,
      teamId: angebot.kaeuferTeamId,
      playerId: angebot.playerId,
      purchasePriceOverride: runde(angebot.betrag),
      purchasePriceOverrideReason: ANGEBOT_TRANSFER_QUELLE,
      klubAbloese: true,
      ...(istAuslandKlubId(angebot.verkaeuferTeamId) ? { auslandKlubId: angebot.verkaeuferTeamId } : {}),
      ...(einig
        ? einigKaufParams(angebot, einig, gameState.players.find((p) => p.id === angebot.playerId) ?? null, forderung, freiwillig)
        : { contractLength: paket!.laufzeit, contractShape: paket!.standardForm }),
    };
    const vorschau = previewLocalTransfermarktBuy(mitWechselGehalt(params, einig ? 0 : Math.max(mindestGehaltFuerSpieler(gameState, angebot.playerId), nachgelegtesGehalt(gameState, angebot))));
    const gehalt = vorschau.gehaltMitKlausel ?? vorschau.offeredSalary ?? vorschau.salary;
    if (typeof gehalt !== "number") return null;
    return {
      gehalt: runde(gehalt),
      ersteSaison: runde(gehaltAusJahresplan(vorschau.yearlySalarySchedule, gehalt)),
      laufzeit: einig?.laufzeit ?? paket!.laufzeit,
      handgeld: runde(vorschau.handgeld?.betrag ?? 0),
    };
  } catch {
    return null;
  }
}

/** LIGAKLAUSEL: vor dem Auf-/Abstieg zugesagt, der neue Vertrag beginnt mit dem Gehalt der neuen Liga. */
function stelleNachBewegung(input: { saveId: string; persistence: PersistenceService }, angebot: AngebotVorgangRecord): void {
  const heim = angebot.klauselHeimLiga;
  const nach = heim ? input.persistence.getSaveById(input.saveId) : null;
  if (!nach || !heim) return;
  const gs = nach.gameState;
  const rosters = gs.rosters.map((r) => (r.teamId === angebot.kaeuferTeamId && r.playerId === angebot.playerId ? beginneVorgemerkt(gs, r, heim) : r));
  input.persistence.saveSingleplayerState(input.saveId, { ...gs, rosters }, { status: nach.status });
}

/** Das Rollen-Versprechen steht am Kadereintrag des neuen Klubs (VERHANDLUNG-SPIELER); die Einsaetze der Saison messen spaeter, ob es gehalten wird. */
function speichereRollenVersprechen(input: { saveId: string; persistence: PersistenceService }, angebot: AngebotVorgangRecord, rolle: KaderRolle): void {
  const nach = input.persistence.getSaveById(input.saveId);
  if (!nach) return;
  const gs = nach.gameState;
  const info = rollenInfo(rolle);
  let gesetzt = false;
  const rosters = gs.rosters.map((eintrag) => {
    if (eintrag.teamId !== angebot.kaeuferTeamId || eintrag.playerId !== angebot.playerId) return eintrag;
    gesetzt = true;
    return { ...eintrag, rollenVersprechen: { rolle, quote: info.quote, seasonId: gs.season.id, gegebenAm: gs.matchdayState?.matchdayId ?? null } };
  });
  if (gesetzt) input.persistence.saveSingleplayerState(input.saveId, { ...gs, rosters }, { status: nach.status });
}

function fuehreEinsAus(
  input: { saveId: string; persistence: PersistenceService },
  vorher: PersistedSave,
  angebot: AngebotVorgangRecord,
  genommen: Set<string>,
): AngebotVersuch {
  const snapshot = vorher.gameState;
  const aktuell = (snapshot.seasonState.angebote ?? []).find((eintrag) => eintrag.id === angebot.id);
  if (!aktuell || aktuell.status !== "angenommen") return { angebotId: angebot.id, ergebnis: "gescheitert", grund: "nicht_mehr_offen" };
  // AUSLANDS-DIREKTKAUF: beim Auslandsklub gibt es keinen Verkaufsweg, der Kauf selbst loest dort den Vertrag.
  const ausland = istAuslandKlubId(angebot.verkaeuferTeamId) ? angebot.verkaeuferTeamId : null;
  const sicht = sichtFuerVerein(snapshot, angebot.verkaeuferTeamId);
  const roster = sicht.rosters.find((eintrag) => eintrag.teamId === angebot.verkaeuferTeamId && eintrag.playerId === angebot.playerId);
  if (!roster) {
    return { angebotId: angebot.id, ergebnis: "gescheitert", grund: genommen.has(angebot.playerId) ? "ueberboten" : "spieler_nicht_mehr_im_kader" };
  }
  // TRANSFER_GELD_SOFORT: ist schon gezahlt, ist der Wechsel vereinbart. Kaderplatz, Mindestkader, Vorstand, Kasse und Gehalt wurden bei der
  // Zahlung geprueft und stoppen ihn jetzt nicht mehr (unter 12 fuellt der Verkaeufer nach, `kader-minimum.md`).
  const vorab = vorabOffen(snapshot, "angebot", angebot.id);
  const bezahlt = vorab > 0;
  if (!bezahlt && istUnverkaeuflich(snapshot, angebot.playerId)) return { angebotId: angebot.id, ergebnis: "gescheitert", grund: UNVERKAEUFLICH_GRUND };
  const grenze = rosterMaxFuer(kaderPlusFuer(snapshot));
  const amWechsel = kaderAmWechselAktiv(snapshot);
  // TRANSFER_GELD_SOFORT: die Kaderpruefungen beider Seiten lagen bei einem bezahlten Wechsel vor der Zahlung.
  if (!bezahlt) {
    const kaeuferKader = kaderGroesse(snapshot, angebot.kaeuferTeamId);
    if (!aktuell.tauschAbgangPlayerId) {
      // KADER_AM_WECHSEL (22.12.): Hoechstkader mit den Entwicklungsplaetzen; wer noch abgibt, wartet auf seinen Verkauf.
      const voll = amWechsel || ueberhangFensterOffen(snapshot) ? kaderVollFuerKauf(snapshot, angebot.kaeuferTeamId, angebot.playerId, kaeuferKader, grenze) : kaeuferKader >= grenze;
      if (voll) {
        if (amWechsel && kaderBewegungenFuer(snapshot, angebot.kaeuferTeamId).abgaenge.length > 0) return { angebotId: angebot.id, ergebnis: "aufgeschoben" };
        return { angebotId: angebot.id, ergebnis: "gescheitert", grund: "kader_voll" };
      }
    }
    const amMinimum: AngebotAusfuehrung = { angebotId: angebot.id, ergebnis: "gescheitert", grund: "kader_am_minimum" };
    // VERHANDLUNGSTISCH: beim Tausch vom Tisch kommt ein Spieler zurueck, der Kader des Verkaeufers bleibt gleich gross.
    const tischTausch = Boolean(aktuell.tisch && aktuell.tauschAbgangPlayerId);
    if (kaderGroesse(sicht, angebot.verkaeuferTeamId) <= 0) return amMinimum;
    if (tischTausch) {
      // Kadergroesse unveraendert: keine Mindestkader-Pruefung.
    } else if (amWechsel) {
      // Gerechnet auf den Kader nach dem Fenster (samt noch nicht gebuchter Zugaenge): die Reihenfolge der Buchungen entscheidet nicht.
      // Geschuetzt wird wie bisher: Auslandsklubs immer, KI-Teams mit MEHR_WECHSEL bzw. OHNE TAUSCH.
      const geschuetzt =
        ausland != null ||
        (istKiTeam(snapshot, angebot.verkaeuferTeamId) && ((mehrWechselAktivFuer(snapshot) && !aktuell.tauschAbgangPlayerId) || kiOhneTauschAktivFuer(snapshot)));
      if (geschuetzt && !kiAbgabeErlaubt(snapshot, angebot.verkaeuferTeamId, angebot.playerId)) return amMinimum;
    } else {
      if (ausland && kaderGroesse(sicht, angebot.verkaeuferTeamId) <= rosterMinFuer(kaderMinPlusFuer(snapshot))) return amMinimum;
      // MEHR_WECHSEL: mehrere Verkaeufe im selben Fenster bringen einen KI-Klub nie unter den Mindestkader.
      if (mehrWechselAktivFuer(snapshot) && !aktuell.tauschAbgangPlayerId && istKiTeam(snapshot, angebot.verkaeuferTeamId) && kaderGroesse(snapshot, angebot.verkaeuferTeamId) <= verkaeuferMindestKader(snapshot)) return amMinimum;
      // OHNE TAUSCH: ein KI-Klub gibt nichts mehr ab, wenn er dadurch unter 12 Spieler faellt (es kommt ja kein Spieler zurueck).
      if (kiOhneTauschAktivFuer(snapshot) && istKiTeam(snapshot, angebot.verkaeuferTeamId) && kaderGroesse(snapshot, angebot.verkaeuferTeamId) <= OHNE_TAUSCH_MINDESTKADER) return amMinimum;
    }
  }
  const preis = runde(angebot.betrag);
  // ABLOESE-RATEN (21.12.): jetzt, im offenen Fenster, ist klar, in welche Saison die erste Rate faellt; Sofortbetrag und Saisonanteil rechnen auf diesem Stand.
  const rate = ratenFuerAngebot(snapshot, preis, angebot.raten, angebot.sofort);
  const zerlegung = ratenAnteilDerSaison(snapshot, { betrag: preis, raten: rate.raten, sofort: rate.sofort, ersteRateSaison: ersteRateSaisonFuerAngebot(snapshot) });
  const mitRaten = rate.raten > 0 && zerlegung.zerlegung.raten.length > 0;
  // TRANSFER_GELD_SOFORT: was mit der Bestaetigung schon geflossen ist, wird jetzt nicht noch einmal gebucht.
  const rest = verrechneVorab(zerlegung.zerlegung, zerlegung.dieseSaison, vorab);
  const mitAnzahlung = mitRaten || vorab > 0;
  // VERKAUFSWEGE: Vermittlergebuehr; was bei der Einigung schon abging, wird nicht noch einmal abgezogen.
  const gebuehrOffen = angebot.vermittler && verkaufsWegeAktivFuer(snapshot) ? Math.max(0, runde(vermittlerGebuehrAuf(preis) - vorabGebuehr(snapshot, "angebot", angebot.id))) : 0;
  const schluessel = `angebot:${angebot.id}:${snapshot.season.id}:${snapshot.season.currentMatchday}`;
  // VERHANDLUNG-SPIELER (S5): hat der Mensch mit dem Spieler verhandelt, wird zu DEN Bedingungen gebucht (Gehalt, Laufzeit, Form, Rolle); sonst Standard wie bisher.
  const einig = verhandlungSpielerAktiv(snapshot) && aktuell.spieler?.phase === "einig" ? aktuell.spieler.einig ?? null : null;
  const spielerObjekt = einig ? snapshot.players.find((p) => p.id === angebot.playerId) ?? null : null;
  // WECHSEL_GEHALT: unter diesem Gehalt geht er nicht (gerechnet vor dem Verkauf, mit seinem heutigen Vertrag).
  const mindestGehalt = mindestGehaltImWechsel(snapshot, roster);
  // VERHANDLUNG-KLAUSELN (S8): seine Forderung (Ausstiegsklausel, Einsatzpraemie) wirkt auf sein Gehalt: gewaehrt billiger, abgelehnt teurer (wie im Gespraech gezeigt).
  const forderung = einig && verhandlungKlauselnAktiv(snapshot) ? spielerForderungFuer(sicht, angebot.playerId, angebot.kaeuferTeamId, angebot.verkaeuferTeamId, angebot.betrag) : null;
  // VERTRAGS_PUNKTE: was der Mensch ihm von sich aus angeboten hat (gerechnet auf dem Stand vor dem Verkauf, wie im Gespraech).
  const freiForderung = einig?.klausel === "praemie" ? null : freiePraemienForderung(forderung);
    const freiSpieler = einig && (einig.freiwillig || freiForderung) ? sicht.players.find((p) => p.id === angebot.playerId) ?? null : null;
  const freiwillig = freiSpieler && einig ? freiwilligePunkte(sicht, angebot.kaeuferTeamId, freiSpieler, angebot.betrag, forderung?.art ?? null, { rolle: null, ausstiegVielfaches: null, einsatzPraemie: false, ...einig.freiwillig }, einig.laufzeit, freiForderung) : null;
  // STANDARDVERTRAG: ein Mensch bekommt genau die Laufzeit, die ihm vorher gezeigt wurde (gerechnet, solange er noch beim alten Klub ist).
  // Ohne diese Angabe buchte der Kauf den Vertragsvorschlag des Spiels (gezeigt 2 Saisons, gebucht 1). Die KI bleibt beim Vorschlag.
  const standard = !einig && !kiAntwortetFuer(snapshot, angebot.kaeuferTeamId) ? angebotPaketFuer(snapshot, input.saveId, angebot.kaeuferTeamId, angebot.playerId, preis) : null;
  try {
    const verkauf = ausland ? { activePlayerRemoved: true } : executeLocalTransfermarktSell({
      saveId: input.saveId,
      seasonId: snapshot.season.id,
      teamId: angebot.verkaeuferTeamId,
      activePlayerId: roster.id,
      transferSource: ANGEBOT_TRANSFER_QUELLE,
      // Angenommen heisst: vor einer Verlaengerung vereinbart, der Wechsel laeuft (WECHSELSPERRE).
      schonVereinbart: true,
      vermittlerPreis: preis,
      ...(mitAnzahlung ? { abloeseSofort: rest.sofort } : {}),
      ...(bezahlt ? { vorabVollzug: true } : {}),
      ...(gebuehrOffen > 0 ? { vermittlerGebuehr: gebuehrOffen } : {}),
      idempotencyKey: `${schluessel}:verkauf`,
    });
    if (!verkauf.activePlayerRemoved) return { angebotId: angebot.id, ergebnis: "gescheitert", grund: "verkauf_nicht_moeglich" };
    // Auch beim Kauf im Ausland geht der gekoppelte Abgang (sonst bliebe der Kader zu gross), nur nie zurueck an den Auslandsklub.
    const vorTausch = input.persistence.getSaveById(input.saveId);
    let tausch: ReturnType<typeof fuehreTauschAbgangAus> = { weg: null, gehaltAbgang: 0 };
    try {
      tausch = fuehreTauschAbgangAus(input, aktuell, schluessel, roster.salary ?? 0, ausland != null);
    } catch (fehler) {
      // TRANSFER_GELD_SOFORT: ein bezahlter Wechsel platzt nicht daran, dass der Kaeufer seinen Tauschspieler nicht losbekommt.
      if (!bezahlt || !vorTausch) throw fehler;
      input.persistence.saveSingleplayerState(input.saveId, vorTausch.gameState, { status: vorTausch.status, restoresPreviousState: true });
    }
    const kaufParams = {
      saveId: input.saveId,
      seasonId: snapshot.season.id,
      teamId: angebot.kaeuferTeamId,
      playerId: angebot.playerId,
      // Menschen kaufen wie bei der Kauf-Vormerkung (Standard-Konditionen, Handgeld); die KI bucht als Systemquelle.
      ...(kiAntwortetFuer(snapshot, angebot.kaeuferTeamId) ? { transferSource: ANGEBOT_TRANSFER_QUELLE } : {}),
      purchasePriceOverride: preis,
      purchasePriceOverrideReason: ANGEBOT_TRANSFER_QUELLE,
      klubAbloese: true,
      ...(ausland ? { auslandKlubId: ausland } : {}),
      ...(mitAnzahlung ? { abloeseRaten: { sofort: rest.sofort, saisonAnteil: rest.saisonAnteil } } : {}),
      ...(einig
        ? einigKaufParams(aktuell, einig, spielerObjekt, forderung, freiwillig)
        : standard
          ? { contractLength: standard.laufzeit, contractShape: standard.standardForm }
          : {}),
      bypassSoldThisSeasonCooldown: true,
      // RUECKKAUF: die Rueckkaufsperre macht genau fuer diese Klausel eine Ausnahme.
      ...(aktuell.rueckkaufVertragId ? { allowRecentlySoldRebuyOverride: true } : {}),
      ...(bezahlt ? { vereinbart: true } : {}),
      ...(tausch.gehaltAbgang > 0 ? { tauschGehalt: tausch.gehaltAbgang } : {}),
      idempotencyKey: `${schluessel}:kauf`,
    };
    if (!bezahlt && einig && mindestGehalt > 0 && einig.gehalt < mindestGehalt - 1e-9) {
      input.persistence.saveSingleplayerState(input.saveId, snapshot, { status: vorher.status, restoresPreviousState: true });
      return { angebotId: angebot.id, ergebnis: "gescheitert", grund: "gehalt_zu_niedrig" };
    }
    const kauf = executeLocalTransfermarktBuy(mitWechselGehalt(kaufParams, einig ? 0 : Math.max(mindestGehalt, nachgelegtesGehalt(snapshot, angebot))));
    if (!kauf.activePlayerCreated) {
      // Der Kaeufer kann doch nicht (Kasse, Vorstand, Kaderplatz): der Verkauf wird zurueckgenommen, kein Geisterwechsel.
      input.persistence.saveSingleplayerState(input.saveId, snapshot, { status: vorher.status, restoresPreviousState: true });
      const grund = grundAusKauf(kauf.blockingReasons);
      // KADER_AM_WECHSEL: das Geld aus dem eigenen Verkauf kommt erst noch.
      if (amWechsel && GELD_GRUENDE.has(grund) && kaderBewegungenFuer(snapshot, angebot.kaeuferTeamId).abgaenge.length > 0) return { angebotId: angebot.id, ergebnis: "aufgeschoben", grund };
      return { angebotId: angebot.id, ergebnis: "gescheitert", grund };
    }
    if (mitRaten) {
      // Der Ratenplan steht erst, wenn beide Buchungen durch sind; er faellt mit dem Kauf zusammen (gleiche Idempotenz).
      const nach = input.persistence.getSaveById(input.saveId);
      if (nach) {
        const spielerName = nach.gameState.players.find((p) => p.id === angebot.playerId)?.name ?? null;
        const mitPlan = fuegeRatenplanHinzu(nach.gameState, {
          id: `abloese-raten:${angebot.id}`,
          playerId: angebot.playerId,
          playerName: spielerName,
          kaeuferTeamId: angebot.kaeuferTeamId,
          verkaeuferTeamId: angebot.verkaeuferTeamId,
          zerlegung: { gesamt: zerlegung.zerlegung.gesamt, sofort: rest.sofort, raten: rest.raten },
        });
        if (mitPlan !== nach.gameState) input.persistence.saveSingleplayerState(input.saveId, mitPlan, { status: nach.status });
      }
    }
    if (vorab > 0) {
      const nach = input.persistence.getSaveById(input.saveId);
      if (nach) {
        const verrechnet = vorabVerrechnet(nach.gameState, "angebot", angebot.id, [`history-idem-${schluessel}:verkauf`, `history-idem-${schluessel}:kauf`]);
        input.persistence.saveSingleplayerState(input.saveId, verrechnet, { status: nach.status });
      }
    }
    stelleNachBewegung(input, angebot);
    if (einig) speichereRollenVersprechen(input, angebot, einig.rolle);
    // VERHANDLUNG-KLAUSELN (S8): gewaehrte Forderung des Spielers wird jetzt wirksam (Klausel am Kadereintrag, Einsatzpraemie als Vertrag).
    if (einig && forderung && einig.klausel === forderung.art) {
      const nach = input.persistence.getSaveById(input.saveId);
      if (nach) {
        const mitForderung = mitGewaehrterForderung(nach.gameState, { angebotId: angebot.id, playerId: angebot.playerId, kaeuferTeamId: angebot.kaeuferTeamId, forderung, gehalt: einig.gehalt, vielfaches: einig.klauselVielfaches ?? null, laufzeit: einig.laufzeit });
        if (mitForderung !== nach.gameState) input.persistence.saveSingleplayerState(input.saveId, mitForderung, { status: nach.status });
      }
    }
    if (einig && freiwillig) {
      const nach = input.persistence.getSaveById(input.saveId);
      if (nach) {
        const mitFreiwillig = wendeVertragsPunkteAn(nach.gameState, {
          playerId: angebot.playerId,
          teamId: angebot.kaeuferTeamId,
          ansicht: freiwillig,
          gehalt: einig.gehalt,
          bisSaisonNr: ausstiegBisSaisonNr(nach.gameState, einig.laufzeit, null),
          praemieId: `praemie:frei-${angebot.id}`,
        });
        if (mitFreiwillig !== nach.gameState) input.persistence.saveSingleplayerState(input.saveId, mitFreiwillig, { status: nach.status });
      }
    }
    // VERHANDLUNG-KLAUSELN (S7): erst jetzt, wo der Wechsel steht, gelten Weiterverkaufsanteil und Einsatz-Bonus; sie werden spaeter automatisch gebucht.
    if (verhandlungKlauselnAktiv(snapshot) && hatKlauseln(aktuell.klauseln)) {
      const nach = input.persistence.getSaveById(input.saveId);
      if (nach) {
        const mitVertraegen = registriereKlauselVertraege(nach.gameState, aktuell, preis);
        if (mitVertraegen !== nach.gameState) input.persistence.saveSingleplayerState(input.saveId, mitVertraegen, { status: nach.status });
      }
    }
    if (aktuell.rueckkaufVertragId) {
      const nach = input.persistence.getSaveById(input.saveId);
      if (nach) input.persistence.saveSingleplayerState(input.saveId, loeseRueckkaufEin(nach.gameState, aktuell.rueckkaufVertragId), { status: nach.status });
    }
    // VERHANDLUNGSTISCH: zugesagter Gehaltszuschuss des Verkaeufers, je Spieltag bis Saisonende.
    if ((aktuell.tisch?.zuschussAnteil ?? 0) > 0) {
      const nach = input.persistence.getSaveById(input.saveId);
      const gehalt = nach?.gameState.rosters.find((r) => r.teamId === angebot.kaeuferTeamId && r.playerId === angebot.playerId)?.salary ?? 0;
      if (nach) {
        const mitZuschuss = registriereGehaltZuschuss(nach.gameState, aktuell, { anteil: aktuell.tisch!.zuschussAnteil, gehalt });
        if (mitZuschuss !== nach.gameState) input.persistence.saveSingleplayerState(input.saveId, mitZuschuss, { status: nach.status });
      }
    }
    genommen.add(angebot.playerId);
    return { angebotId: angebot.id, ergebnis: "ausgefuehrt", preis };
  } catch (error) {
    input.persistence.saveSingleplayerState(input.saveId, snapshot, { status: vorher.status, restoresPreviousState: true });
    return { angebotId: angebot.id, ergebnis: "gescheitert", grund: error instanceof Error ? error.message : "kauf_nicht_moeglich" };
  }
}
