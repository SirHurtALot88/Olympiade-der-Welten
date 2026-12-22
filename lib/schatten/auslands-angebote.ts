/**
 * AUSLANDSANGEBOTE AN UNSERE TEAMS (T5 bis T7, 19.12., Stempel `seasonState.auslandsAngebote`, Doku `docs/regeln/schatten-welt.md`).
 *
 * Chris 18.12.: Auslands-Klubs machen Angebote fuer Spieler unserer Teams; starke Kontinente zahlen mehr und werben die Besten ab,
 * schwache nehmen schwaechere Spieler; ein Grossklub-Angebot senkt die Bleibe-Lust, ein verweigerter Wechsel kostet Moral. Verkaufen bleibt
 * immer erlaubt. Leitplanke: unsere Ligen duerfen nicht ausbluten, Geld nur als gedeckelter Kreislauf, nur echte Kaeufer mit Kasse.
 *
 * ABLAUF (nur beim Spieltagsabschluss, nie beim Klick):
 *   1. WELLE: nach dem 3. gebuchten Spieltag und beim Oeffnen des Fensters zur Saisonmitte entstehen hoechstens `AUSLAND_WELLE_MAX`
 *      Angebote in der ganzen Liga. Auswahl aus den besten Spielern unserer Kader (nach Marktwert, auslaufende Vertraege zaehlen mehr),
 *      Kaeufer nur, wenn `pruefeKauf` (Kasse, Kappe, Kader, Passung) ihn zulaesst. Preis = Verkaufswert (VK) mal Aufschlag des Kontinents.
 *   2. ANTWORT: Menschen sehen das Angebot im Postfach (Annehmen/Ablehnen). KI-Teams (und delegierte Teams) antworten sofort nach Regel.
 *      Angenommen heisst vorgemerkt; ausgefuehrt wird NUR, solange ein Verkaufsfenster offen ist (Saisonmitte), wie die Vormerkungen.
 *   3. VOLLZUG: der Spieler geht ueber den normalen Verkaufsweg (Restgehalt, Vorstand, Aufstellung), der Aufschlag zum VK kommt dazu;
 *      der Kaeufer wird am Stand von JETZT noch einmal geprueft (Kasse!), sonst entfaellt das Angebot ohne Geld und ohne Spieler.
 *   4. FRIST: mit dem Spieltag nach dem Fenster verfaellt, was offen oder unvollzogen ist. Unbeantwortet gilt als verweigert (Moral).
 *
 * DECKEL (gegen Ausbluten): je Team hoechstens `AUSLAND_MAX_VERKAUF_JE_TEAM` Verkauf und `AUSLAND_MAX_ANGEBOTE_JE_TEAM` Angebote je Saison;
 * in der ganzen Liga hoechstens `AUSLAND_MAX_VERKAUF_LIGA` Verkaeufe und `AUSLAND_VOLUMEN_ANTEIL` der Marktwert-Summe aller Kader.
 *
 * TRANSFERLISTE (22.12., `auslands-transferliste.ts`): wer als Mensch einen Spieler listet, bekommt dafuer Angebote, ohne diese Deckel,
 * an jedem Spieltagsabschluss bis zum Fenster zur Saisonmitte (hoechstens eines je Spieler und Saison).
 */
import { vorvertragAltersGrenzeFuer } from "@/lib/market/vorvertrag-alter";
import { legeAuslandVorvertragAn, vorvertragFensterOffen, vorvertragZugesagt } from "@/lib/market/vorvertrag-lesen";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { selbstAngebotAuslandFuer } from "@/lib/contracts/selbstangebot-spielstand";
import type { GameLogEntry, GameState, RosterEntry } from "@/lib/data/olyDataTypes";
import { getPlayerAvailabilityView } from "@/lib/fatigue/fatigue-injury-service";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { buildExpectedSellValueForRosterEntry } from "@/lib/market/transfermarkt-expected-sell-value";
import {
  createLocalTransfermarktRunContext,
  executeLocalTransfermarktSell,
  flushLocalTransfermarktRunContext,
  type LocalTransfermarktRunContext,
} from "@/lib/market/transfermarkt-local-service";
import { istMittelFensterOffen, mittelSpieltagNummer, transferMitteAktiv } from "@/lib/market/transfer-mitte-fenster";
import { isTransferSellPhaseOpen } from "@/lib/market/transfer-window-policy";
import type { PersistenceService } from "@/lib/persistence/types";
import { auslandsAngeboteFuer } from "@/lib/resolve/auslands-angebote";
import { auslandsPreisFuer } from "@/lib/resolve/auslands-preis";
import { geldKreislaufFuer } from "@/lib/resolve/geld-kreislauf";
import { schattenBremseFuer } from "@/lib/resolve/schatten-bremse";
import { parseSeasonNumber } from "@/lib/season/season-economy-factors";
import { kontoSaison } from "@/lib/schatten/kontobuch";
import { mitLohnKlassen } from "@/lib/schatten/schatten-lohn";
import { bereiteKaeufer, bucheKauf, handelAddieren, pruefeKauf, pruefeKaufMitSicht, schattenHandelsrunde } from "@/lib/schatten/auslands-kern";
import { gebuchteSpieltage } from "@/lib/schatten/auslands-moral";
import { AUSLAND_LISTE_MITGEHEN, gebotAufListe, gelisteteFuerAusland } from "@/lib/schatten/auslands-transferliste";
import { vkWegAktivFuer } from "@/lib/resolve/vk-weg";
import { auslandsKiAnnahmeSchwelle, auslandsPreisFuerSpieler, lueckenNutzen } from "@/lib/schatten/auslands-preis";
import { mitVorgemerktenGesichert, vorgemerkteAuslandSpieler } from "@/lib/market/ausland-direktkauf";
import { auslandsEinnahmen, gehaltZiel, laufzeitZiehen, runde, saatAus, schattenGuteFreieAmFenster, vermittleErsetzten, zufall } from "@/lib/schatten/schatten-kern";
import { abgangsRegelnAktivFuer } from "@/lib/resolve/abgangs-regeln";
import { auslandBuchungFuer } from "@/lib/resolve/ausland-buchung";
import {
  AUSLAND_KADER_MIN_NACH_VERKAUF,
  AUSLAND_MAX_ANGEBOTE_JE_TEAM,
  AUSLAND_MAX_VERKAUF_JE_TEAM,
  AUSLAND_MAX_VERKAUF_LIGA,
  AUSLAND_NUR_BESTE_ANTEIL,
  AUSLAND_PREIS_AUFSCHLAG,
  AUSLAND_VOLUMEN_ANTEIL,
  AUSLAND_WELLE_MAX,
  AUSLAND_WELLE_SPIELTAG,
} from "@/lib/schatten/schatten-parameter";
import { SCHATTEN_KONTINENTE, SCHATTEN_STAMM, baueSchattenPassung, freieNach, unserBestes6Von } from "@/lib/schatten/schatten-spielstand";
import type { AuslandsAngebotRecord, SchattenTeam, SchattenTeamStamm } from "@/lib/schatten/schatten-typen";

/** Gilt die Regel in diesem Spielstand UND gibt es eine Welt UND das Fenster zur Saisonmitte (ohne Fenster kein Verkauf, also kein Angebot). */
export function auslandsAngeboteWirken(gameState: GameState): boolean {
  return auslandsAngeboteFuer(gameState) === "neu" && Boolean(gameState.schattenWelt) && transferMitteAktiv(gameState);
}

export function auslandsAngebote(gameState: GameState): AuslandsAngebotRecord[] {
  return (gameState.seasonState.auslandsAngebotListe ?? []).filter((a) => a.seasonId === gameState.season.id);
}

/** Entscheidet ein Mensch fuer dieses Team? KI-Teams und an die KI delegierte Teams antworten sofort nach Regel. */
export function entscheidetMensch(gameState: GameState, teamId: string): boolean {
  const kontrolle = getTeamControlSettings(gameState, teamId);
  return kontrolle?.controlMode === "manual" && !isBereichDelegiert(kontrolle, "transfers");
}

/**
 * Waere der Kader nach diesem Verkauf zu klein? Stempel `abgangsRegeln`: ein Mensch, der selbst entscheidet, darf immer verkaufen (das Postfach warnt);
 * KI-Teams und delegierte Teams behalten die Untergrenze.
 */
function verkaufSperrtKader(gameState: GameState, teamId: string, kaderGroesse: number): boolean {
  if (abgangsRegelnAktivFuer(gameState) && entscheidetMensch(gameState, teamId)) return false;
  return kaderGroesse - 1 < AUSLAND_KADER_MIN_NACH_VERKAUF;
}

function mitListe(gameState: GameState, liste: AuslandsAngebotRecord[]): GameState {
  return { ...gameState, seasonState: { ...gameState.seasonState, auslandsAngebotListe: liste } };
}

function ersetze(gameState: GameState, neu: AuslandsAngebotRecord): GameState {
  const alle = gameState.seasonState.auslandsAngebotListe ?? [];
  return mitListe(gameState, alle.map((a) => (a.id === neu.id ? neu : a)));
}

export type AuslandsDeckel = { liga: number; volumen: number; jeTeam: Map<string, number>; angeboteJeTeam: Map<string, number>; volumenGrenze: number };

/** Was die Saison schon verbraucht hat: angenommene und vollzogene Verkaeufe (Zahl, Volumen, je Team) und die Grenze fuer das Volumen. */
export function auslandsDeckel(gameState: GameState): AuslandsDeckel {
  const jeTeam = new Map<string, number>();
  const angeboteJeTeam = new Map<string, number>();
  let liga = 0;
  let volumen = 0;
  for (const a of auslandsAngebote(gameState)) {
    if (a.verkaufsweg) continue; // gewollter Verkauf, verbraucht keinen Deckel
    angeboteJeTeam.set(a.teamId, (angeboteJeTeam.get(a.teamId) ?? 0) + 1);
    if (a.status === "angenommen" || a.status === "vollzogen") {
      liga += 1;
      volumen += a.betrag;
      jeTeam.set(a.teamId, (jeTeam.get(a.teamId) ?? 0) + 1);
    }
  }
  const mwSumme = gameState.rosters.reduce((summe, r) => summe + marktwertFuer(gameState, gameState.players.find((p) => p.id === r.playerId)), 0);
  return { liga, volumen, jeTeam, angeboteJeTeam, volumenGrenze: AUSLAND_VOLUMEN_ANTEIL * mwSumme };
}

/** Passt ein weiterer Verkauf unter den Deckel? Grund bei Nein. */
function deckelErlaubt(deckel: AuslandsDeckel, teamId: string, betrag: number): { ok: true } | { ok: false; grund: string } {
  if (deckel.liga >= AUSLAND_MAX_VERKAUF_LIGA) return { ok: false, grund: "deckel_liga" };
  if ((deckel.jeTeam.get(teamId) ?? 0) >= AUSLAND_MAX_VERKAUF_JE_TEAM) return { ok: false, grund: "deckel_team" };
  if (deckel.volumen + betrag > deckel.volumenGrenze) return { ok: false, grund: "deckel_volumen" };
  return { ok: true };
}

/** Marktwerte jetzt (die Welt und unser Markt rechnen mit denselben). */
function mwFunktion(gameState: GameState): (id: string) => number | undefined {
  // MARKTWERT-MODELL (21.12.): Auslandsangebote rechnen vom neuen Marktwert (ohne Stempel `neu` der Leistungswert wie bisher).
  const mw = new Map(gameState.players.map((p) => [p.id, marktwertFuer(gameState, p)] as const));
  return (id) => mw.get(id);
}

/** KI-Regel: ein Starter (Top 6 nach Marktwert) wird nur abgegeben, wenn sein Vertrag ausl\u00e4uft, die Kasse im Minus ist oder der Preis weit ueber dem Marktwert liegt. */
export function kiAntwortAufAngebot(gameState: GameState, angebot: AuslandsAngebotRecord, eintrag: RosterEntry): "annehmen" | "ablehnen" {
  const mw = mwFunktion(gameState);
  const kader = gameState.rosters.filter((r) => r.teamId === angebot.teamId).map((r) => mw(r.playerId) ?? 0).sort((a, b) => b - a);
  const rang = kader.filter((wert) => wert > angebot.mw).length + 1;
  const team = gameState.teams.find((t) => t.teamId === angebot.teamId);
  if (rang > 6) return "annehmen";
  if (eintrag.contractLength <= 1) return "annehmen";
  if ((team?.cash ?? 0) < 0) return "annehmen";
  const schwelle = angebot.preisRegel === "neu" ? auslandsKiAnnahmeSchwelle(angebot.mw, vkWegAktivFuer(gameState)) : 1.4 * angebot.mw;
  return angebot.betrag >= schwelle ? "annehmen" : "ablehnen";
}

type KlubKontext = {
  team: SchattenTeam;
  stamm: SchattenTeamStamm;
  mw: number;
  /** Unser Verkaufswert (nur der alte Preisweg rechnet von ihm aus). */
  vk: number;
  mwVon: (id: string) => number | undefined;
  unserBestes6: number;
  bremse: ReturnType<typeof schattenBremseFuer>;
  preisNeu: boolean;
  vkWeg: boolean;
};

/** Was dieser Klub von sich aus fuer den Spieler zahlt; `null`, wenn Kasse, Kader oder Passung nicht reichen. */
function klubSchaetzung(e: KlubKontext): { betrag: number; luecke?: number } | null {
  if (!e.preisNeu) {
    const betrag = runde(e.vk * AUSLAND_PREIS_AUFSCHLAG[e.team.k]);
    return pruefeKauf({ team: e.team, stamm: e.stamm, mw: e.mw, preis: betrag, mwVon: e.mwVon, unserBestes6: e.unserBestes6, bremse: e.bremse }).ok ? { betrag } : null;
  }
  // Preis dynamisch aus MW, Spanne und Luecke (Stempel auslandsPreis): erst mit dem Grundpreis pruefen (wer geht fuer ihn?), dann mit dem vollen.
  const sicht = bereiteKaeufer({ team: e.team, stamm: e.stamm, mwVon: e.mwVon, unserBestes6: e.unserBestes6, bremse: e.bremse });
  const grundPreis = runde(auslandsPreisFuerSpieler(e.mw, e.team.k, 0, e.vkWeg));
  const grund = pruefeKaufMitSicht(sicht, e.mw, grundPreis);
  if (!grund.ok) return null;
  const rest = sicht.aufsteigend.filter((v) => v.p !== grund.ersetzt).map((v) => v.mw);
  const luecke = lueckenNutzen(rest, e.mw);
  const voll = runde(auslandsPreisFuerSpieler(e.mw, e.team.k, luecke, e.vkWeg));
  return voll > grundPreis && pruefeKaufMitSicht(sicht, e.mw, voll).ok ? { betrag: voll, luecke } : { betrag: grundPreis, luecke: 0 };
}

/**
 * Preis eines Klubs bei einer Vorgabe des Verkaeufers (Wunschpreis der Transferliste, Spanne des Vermittlers). Kann er den hoeheren Wunsch
 * nicht bezahlen, bleibt es bei seiner Schaetzung; `null` = kein Gebot.
 */
function klubGebot(e: KlubKontext, eigen: number, vorgabe: (eigen: number) => number | null): number | null {
  const gebot = vorgabe(eigen);
  if (gebot == null || gebot === eigen) return gebot;
  if (pruefeKauf({ team: e.team, stamm: e.stamm, mw: e.mw, preis: gebot, mwVon: e.mwVon, unserBestes6: e.unserBestes6, bremse: e.bremse }).ok) return gebot;
  return gebot < eigen ? null : eigen;
}

export type AuslandsKaeufer = { klubId: string; name: string; preis: number };

/**
 * KAEUFERSUCHE IM AUSLAND fuer den Spielervermittler (22.12.): dieselbe Schaetzung und dieselbe Vorgabe-Regel wie bei den Angeboten auf die
 * Transferliste. Je Spieler die Klubs, die zahlen koennen, teuerste zuerst. Rein.
 */
export function sucheAuslandsKaeufer(
  gameState: GameState,
  ziele: ReadonlyArray<{ playerId: string; preisMin: number; preisMax: number }>,
): Map<string, AuslandsKaeufer[]> {
  const ergebnis = new Map<string, AuslandsKaeufer[]>();
  const welt = gameState.schattenWelt;
  if (!welt || ziele.length === 0 || !auslandsAngeboteWirken(gameState)) return ergebnis;
  return mitLohnKlassen(gameState, () => {
    const mwVon = mwFunktion(gameState);
    const stammVon = new Map(SCHATTEN_STAMM.map((s) => [s.id, s] as const));
    const rahmen = { mwVon, unserBestes6: unserBestes6Von(gameState), bremse: schattenBremseFuer(gameState), preisNeu: auslandsPreisFuer(gameState) === "neu", vkWeg: vkWegAktivFuer(gameState) };
    for (const ziel of ziele) {
      const eintrag = gameState.rosters.find((r) => r.playerId === ziel.playerId);
      const spieler = gameState.players.find((p) => p.id === ziel.playerId);
      if (!eintrag || !spieler || vorvertragZugesagt(gameState, spieler.id)) continue;
      const vk = buildExpectedSellValueForRosterEntry(gameState, spieler, eintrag)?.grossSalePrice ?? 0;
      const liste: AuslandsKaeufer[] = [];
      for (const team of welt.teams) {
        const stamm = stammVon.get(team.id);
        if (!stamm) continue;
        const klub: KlubKontext = { ...rahmen, team, stamm, mw: marktwertFuer(gameState, spieler), vk };
        const schaetzung = klubSchaetzung(klub);
        if (!schaetzung) continue;
        // Der Vermittler verkauft in seiner Spanne: wer mehr schaetzt, zahlt ihr oberes Ende; wer deutlich darunter liegt, nimmt ihn nicht.
        const preis = klubGebot(klub, schaetzung.betrag, (eigen) => (eigen * AUSLAND_LISTE_MITGEHEN < ziel.preisMin ? null : runde(Math.min(ziel.preisMax, Math.max(ziel.preisMin, eigen)))));
        if (preis == null || preis > ziel.preisMax || preis < ziel.preisMin - 0.05) continue;
        liste.push({ klubId: team.id, name: stamm.name, preis });
      }
      liste.sort((a, b) => b.preis - a.preis || (a.klubId < b.klubId ? -1 : 1));
      if (liste.length > 0) ergebnis.set(ziel.playerId, liste);
    }
    return ergebnis;
  });
}

export type WellenErgebnis = { gameState: GameState; neu: AuslandsAngebotRecord[] };

/**
 * Erzeugt die Welle dieses Spieltags (nur wenn eine faellig ist). Rein und deterministisch aus Spielstand und Saatwert. KI-Teams antworten
 * sofort; Menschen bekommen ein offenes Angebot.
 */
export function erzeugeAuslandsAngebote(gameState: GameState): WellenErgebnis {
  return mitLohnKlassen(gameState, () => erzeugeAuslandsAngeboteRoh(gameState));
}

function erzeugeAuslandsAngeboteRoh(gameState: GameState): WellenErgebnis {
  const keine: WellenErgebnis = { gameState, neu: [] };
  const welt = gameState.schattenWelt;
  if (!welt || !auslandsAngeboteWirken(gameState)) return keine;
  if ((gameState.gamePhase ?? "season_active") !== "season_active") return keine;
  const gebucht = gebuchteSpieltage(gameState);
  const mitte = mittelSpieltagNummer(gameState);
  const fensterWelle = mitte != null && gebucht === mitte && istMittelFensterOffen(gameState);
  const gelistet = gelisteteFuerAusland(gameState, (teamId) => entscheidetMensch(gameState, teamId));
  const nurListe = gebucht !== AUSLAND_WELLE_SPIELTAG && !fensterWelle;
  if (nurListe && (gelistet.size === 0 || mitte == null || gebucht > mitte)) return keine;
  if (auslandsAngebote(gameState).some((a) => a.erstelltSpieltag === gebucht)) return keine;

  const saison = parseSeasonNumber(gameState.season.id);
  const rng = zufall(saatAus(`${gameState.season.id}:auslandsangebote:${gebucht}:${gameState.teams.length}`));
  const mwVon = mwFunktion(gameState);
  const stammVon = new Map(SCHATTEN_STAMM.map((s) => [s.id, s] as const));
  const bezug = unserBestes6Von(gameState);
  const deckel = auslandsDeckel(gameState);
  const kaderGroesse = new Map<string, number>();
  for (const r of gameState.rosters) kaderGroesse.set(r.teamId, (kaderGroesse.get(r.teamId) ?? 0) + 1);
  const hatAngebot = new Set(auslandsAngebote(gameState).map((a) => a.playerId));
  const spielerVon = new Map(gameState.players.map((p) => [p.id, p] as const));
  const mwAlle = gameState.rosters.map((r) => marktwertFuer(gameState, spielerVon.get(r.playerId))).sort((a, b) => b - a);
  const schwelle = mwAlle[Math.max(0, Math.floor(AUSLAND_NUR_BESTE_ANTEIL * mwAlle.length) - 1)] ?? Infinity;
  const mittelMw = mwAlle.length > 0 ? mwAlle.reduce((a, b) => a + b, 0) / mwAlle.length : 1;
  const matchdayId = gameState.matchdayState.matchdayId ?? "";
  const preisNeu = auslandsPreisFuer(gameState) === "neu";
  const bremse = schattenBremseFuer(gameState);
  const vkWeg = vkWegAktivFuer(gameState);

  type Kandidat = { eintrag: RosterEntry; mw: number; schluessel: number };
  const kandidaten: Kandidat[] = [];
  for (const eintrag of gameState.rosters) {
    const spieler = spielerVon.get(eintrag.playerId);
    const spielerMw = spieler ? marktwertFuer(gameState, spieler) : 0;
    const listen = spieler ? gelistet.get(spieler.id) : undefined;
    if (!spieler || (!listen && (nurListe || spielerMw < schwelle))) continue;
    if (hatAngebot.has(spieler.id) || vorvertragZugesagt(gameState, spieler.id)) continue;
    if (!listen && (deckel.angeboteJeTeam.get(eintrag.teamId) ?? 0) >= AUSLAND_MAX_ANGEBOTE_JE_TEAM) continue;
    if (!listen && (deckel.jeTeam.get(eintrag.teamId) ?? 0) >= AUSLAND_MAX_VERKAUF_JE_TEAM) continue;
    if (verkaufSperrtKader(gameState, eintrag.teamId, kaderGroesse.get(eintrag.teamId) ?? 0)) continue;
    if (matchdayId && getPlayerAvailabilityView(gameState, spieler.id, eintrag.teamId, matchdayId).isUnavailable) continue;
    // Gewicht: teure Spieler vor allem, auslaufende Vertraege zaehlen mehr (Efraimidis-Spirakis: Schluessel = u^(1/w)).
    const gewicht = (spielerMw / mittelMw) ** 2 * (eintrag.contractLength <= 1 ? 1.3 : 1);
    kandidaten.push({ eintrag, mw: spielerMw, schluessel: Math.log(Math.max(1e-9, rng())) / Math.max(1e-6, gewicht) });
  }
  // Gelistete zuerst, damit die Zufallswelle ihnen keinen Klub wegnimmt.
  kandidaten.sort((a, b) => Number(gelistet.has(b.eintrag.playerId)) - Number(gelistet.has(a.eintrag.playerId)) || b.schluessel - a.schluessel);

  const benutzteKlubs = new Set<string>();
  const neu: AuslandsAngebotRecord[] = [];
  let aktuell = gameState;
  for (const kandidat of kandidaten) {
    const listen = gelistet.get(kandidat.eintrag.playerId);
    if (!listen && neu.filter((a) => !a.verkaufsweg).length >= AUSLAND_WELLE_MAX) break;
    const spieler = spielerVon.get(kandidat.eintrag.playerId)!;
    const vkEintrag = buildExpectedSellValueForRosterEntry(gameState, spieler, kandidat.eintrag);
    const vk = vkEintrag?.grossSalePrice;
    if (vk == null || !(vk > 0)) continue;
    let beste: { stammId: string; betrag: number; wert: number; luecke?: number } | null = null;
    for (const welt1 of welt.teams) {
      if (benutzteKlubs.has(welt1.id)) continue;
      const stamm = stammVon.get(welt1.id);
      if (!stamm) continue;
      const klub: KlubKontext = { team: welt1, stamm, mw: kandidat.mw, vk, mwVon, unserBestes6: bezug, bremse, preisNeu, vkWeg };
      const schaetzung = klubSchaetzung(klub);
      if (!schaetzung) continue;
      let { betrag, luecke } = schaetzung;
      if (listen) {
        const gebot = klubGebot(klub, betrag, (eigen) => gebotAufListe(eigen, listen.wunschpreis));
        if (gebot == null) continue;
        if (gebot !== betrag) [betrag, luecke] = [gebot, 0];
      }
      const wert = betrag * (0.9 + 0.2 * rng());
      if (!beste || wert > beste.wert) beste = { stammId: welt1.id, betrag, wert, luecke };
    }
    if (!beste) continue;
    const kaeufer = welt.teams.find((t) => t.id === beste!.stammId)!;
    benutzteKlubs.add(kaeufer.id);
    // VORVERTRAG (22.12.): laeuft der Vertrag aus, spricht der Auslandsklub ab Saisonmitte den Spieler direkt an (keine Abloese, kein Klub-Gespraech).
    if (!listen && kandidat.eintrag.contractLength === 1 && vorvertragFensterOffen(gameState)) {
      aktuell = legeAuslandVorvertragAn(aktuell, {
        klubId: kaeufer.id,
        klubName: stammVon.get(kaeufer.id)?.name ?? kaeufer.id,
        playerId: kandidat.eintrag.playerId,
        mw: kandidat.mw,
        gehalt: runde(gehaltZiel(kandidat.mw, kaeufer.k)),
        laufzeit: Math.min(laufzeitZiehen(rng), vorvertragAltersGrenzeFuer(gameState, kandidat.eintrag.playerId).maxLaufzeit),
      });
      continue;
    }
    const angebot: AuslandsAngebotRecord = {
      id: `aa:${gameState.season.id}:${gebucht}:${kandidat.eintrag.playerId}`,
      seasonId: gameState.season.id,
      teamId: kandidat.eintrag.teamId,
      activePlayerId: kandidat.eintrag.id,
      playerId: kandidat.eintrag.playerId,
      kaeuferId: kaeufer.id,
      kontinent: kaeufer.k,
      kaeuferName: stammVon.get(kaeufer.id)?.name ?? kaeufer.id,
      kontinentName: SCHATTEN_KONTINENTE.find((k) => k.id === kaeufer.k)?.name ?? kaeufer.k,
      betrag: beste.betrag,
      vk: runde(vk),
      ...(preisNeu ? { preisRegel: "neu" as const, luecke: beste.luecke ?? 0 } : {}),
      restgehalt: runde(vkEintrag?.buyoutCost ?? 0),
      mw: kandidat.mw,
      gehaltDort: runde(gehaltZiel(kandidat.mw, kaeufer.k)),
      gehaltJetzt: runde(kandidat.eintrag.salary),
      vertragsEnde: saison + laufzeitZiehen(rng),
      status: "offen",
      erstelltSpieltag: gebucht,
      ...(listen ? { verkaufsweg: { art: "transferliste" as const, wunschpreis: listen.wunschpreis } } : {}),
    };
    neu.push(angebot);
  }
  if (neu.length === 0) return aktuell === gameState ? keine : { gameState: aktuell, neu: [] };
  aktuell = mitListe(aktuell, [...(aktuell.seasonState.auslandsAngebotListe ?? []).filter((a) => a.seasonId === gameState.season.id), ...neu]);

  // KI-Teams (und delegierte) antworten sofort.
  for (const angebot of neu) {
    if (entscheidetMensch(aktuell, angebot.teamId)) continue;
    const eintrag = aktuell.rosters.find((r) => r.id === angebot.activePlayerId);
    if (!eintrag) continue;
    const antwort = kiAntwortAufAngebot(aktuell, angebot, eintrag);
    aktuell = antworteIntern(aktuell, angebot.id, antwort, "ki").gameState;
  }
  return { gameState: aktuell, neu: neu.map((a) => aktuell.seasonState.auslandsAngebotListe?.find((x) => x.id === a.id) ?? a) };
}

export type AuslandsAntwortErgebnis = { ok: boolean; reason: string | null; gameState: GameState; angebot: AuslandsAngebotRecord | null };

function antworteIntern(gameState: GameState, angebotId: string, antwort: "annehmen" | "ablehnen", wer: "mensch" | "ki"): AuslandsAntwortErgebnis {
  const angebot = auslandsAngebote(gameState).find((a) => a.id === angebotId) ?? null;
  if (!angebot) return { ok: false, reason: "angebot_nicht_gefunden", gameState, angebot: null };
  if (angebot.status !== "offen") return { ok: false, reason: "schon_beantwortet", gameState, angebot };
  const gebucht = gebuchteSpieltage(gameState);
  if (antwort === "ablehnen") {
    const fertig: AuslandsAngebotRecord = { ...angebot, status: "abgelehnt", entschiedenSpieltag: gebucht, entscheidung: wer };
    return { ok: true, reason: null, gameState: ersetze(gameState, fertig), angebot: fertig };
  }
  // Annehmen: Deckel und Kaeufer am Stand von JETZT pruefen, sonst entfaellt das Angebot (keine Geister-Zusage).
  const entfallen = (grund: string): AuslandsAntwortErgebnis => {
    const fertig: AuslandsAngebotRecord = { ...angebot, status: "entfallen", entschiedenSpieltag: gebucht, entscheidung: wer, grund };
    return { ok: false, reason: grund, gameState: ersetze(gameState, fertig), angebot: fertig };
  };
  const erlaubt = angebot.verkaufsweg ? { ok: true as const } : deckelErlaubt(auslandsDeckel(gameState), angebot.teamId, angebot.betrag);
  if (!erlaubt.ok) return entfallen(erlaubt.grund);
  const pruefung = pruefeKaeuferJetzt(gameState, angebot);
  if (!pruefung.ok) return entfallen(`kaeufer_${pruefung.grund}`);
  const fertig: AuslandsAngebotRecord = { ...angebot, status: "angenommen", entschiedenSpieltag: gebucht, entscheidung: wer };
  return { ok: true, reason: null, gameState: ersetze(gameState, fertig), angebot: fertig };
}

function pruefeKaeuferJetzt(gameState: GameState, angebot: AuslandsAngebotRecord) {
  return mitLohnKlassen(gameState, () => pruefeKaeuferJetztRoh(gameState, angebot));
}

function pruefeKaeuferJetztRoh(gameState: GameState, angebot: AuslandsAngebotRecord) {
  const team = gameState.schattenWelt?.teams.find((t) => t.id === angebot.kaeuferId);
  const stamm = SCHATTEN_STAMM.find((s) => s.id === angebot.kaeuferId);
  const mwVon = mwFunktion(gameState);
  if (!team || !stamm) return { ok: false as const, grund: "kasse" as const };
  return pruefeKauf({ team, stamm, mw: mwVon(angebot.playerId) ?? angebot.mw, preis: angebot.betrag, mwVon, unserBestes6: unserBestes6Von(gameState), bremse: schattenBremseFuer(gameState) });
}

/** Antwort des Menschen. `teamId` ist das Team, fuer das der Aufrufer schreiben darf (die Route prueft den Besitz). */
export function beantworteAuslandsAngebot(gameState: GameState, angebotId: string, antwort: "annehmen" | "ablehnen", teamId: string): AuslandsAntwortErgebnis {
  const angebot = auslandsAngebote(gameState).find((a) => a.id === angebotId) ?? null;
  if (!angebot) return { ok: false, reason: "angebot_nicht_gefunden", gameState, angebot: null };
  if (angebot.teamId !== teamId) return { ok: false, reason: "nicht_dein_team", gameState, angebot };
  return antworteIntern(gameState, angebotId, antwort, "mensch");
}

/**
 * FRIST: nach dem Fenster (mehr gebuchte Spieltage als die Saisonmitte) und beim Saisonwechsel faellt weg, was offen oder unvollzogen ist.
 * Unbeantwortet = verweigert (Moral). Ohne etwas Faelliges dieselbe Referenz.
 */
export function verfalleAuslandsAngebote(gameState: GameState): GameState {
  const alle = gameState.seasonState.auslandsAngebotListe ?? [];
  if (alle.length === 0) return gameState;
  const gebucht = gebuchteSpieltage(gameState);
  const mitte = mittelSpieltagNummer(gameState);
  const fensterVorbei = mitte == null || gebucht > mitte;
  let geaendert = false;
  const neu = alle.map((a) => {
    if (a.status !== "offen" && a.status !== "angenommen") return a;
    if (a.seasonId === gameState.season.id && !fensterVorbei) return a;
    geaendert = true;
    return a.status === "offen"
      ? ({ ...a, status: "verfallen", entschiedenSpieltag: gebucht } as AuslandsAngebotRecord)
      : ({ ...a, status: "entfallen", entschiedenSpieltag: gebucht, grund: "fenster_vorbei" } as AuslandsAngebotRecord);
  });
  return geaendert ? mitListe(gameState, neu) : gameState;
}

export type AuslandsVollzug = { angebotId: string; ergebnis: "vollzogen" | "entfallen"; grund?: string; erloes?: number };

/**
 * Vollzieht ein angenommenes Angebot. Laeuft nur, solange ein Verkaufsfenster offen ist (der Aufrufer prueft das).
 * Alle Schritte laufen im gemeinsamen Laufkontext (`ctx`): der Spielstand wird erst vom Aufrufer einmal geschrieben, nicht je Verkauf
 * zweimal (ein Schreibvorgang kostet ~1 s).
 */
function vollziehe(ctx: LocalTransfermarktRunContext, angebotId: string): AuslandsVollzug {
  return mitLohnKlassen(ctx.save.gameState, () => vollzieheRoh(ctx, angebotId));
}

function vollzieheRoh(ctx: LocalTransfermarktRunContext, angebotId: string): AuslandsVollzug {
  const saveId = ctx.save.saveId;
  const speichere = (gameState: GameState) => {
    ctx.save = { ...ctx.save, gameState };
    ctx.deferredWrites += 1;
  };
  const entfalle = (grund: string): AuslandsVollzug => {
    const a = auslandsAngebote(ctx.save.gameState).find((x) => x.id === angebotId);
    if (a) speichere(ersetze(ctx.save.gameState, { ...a, status: "entfallen", grund }));
    return { angebotId, ergebnis: "entfallen", grund };
  };
  const gs = ctx.save.gameState;
  const angebot = auslandsAngebote(gs).find((a) => a.id === angebotId);
  if (!angebot || angebot.status !== "angenommen") return { angebotId, ergebnis: "entfallen", grund: "nicht_angenommen" };
  const eintrag = gs.rosters.find((r) => r.id === angebot.activePlayerId && r.teamId === angebot.teamId);
  if (!eintrag) return entfalle("spieler_nicht_mehr_im_kader");
  if (verkaufSperrtKader(gs, angebot.teamId, gs.rosters.filter((r) => r.teamId === angebot.teamId).length)) return entfalle("kader_zu_klein");
  const pruefung = pruefeKaeuferJetzt(gs, angebot);
  if (!pruefung.ok) return entfalle(`kaeufer_${pruefung.grund}`);
  // Der eigene Eintrag zaehlt im Deckel schon als angenommen; vollzogen darf nichts ueber die Grenze heben.
  const verkauf = executeLocalTransfermarktSell({
    saveId,
    seasonId: gs.season.id,
    teamId: angebot.teamId,
    activePlayerId: angebot.activePlayerId,
    transferSource: "auslandsangebot",
    // Der Klub ist der Kaeufer: ohne zugesagten Preis buchte der Verkauf als Abgabe an den freien Markt (Stempel `abgabeAufloesung`: Abfindung obendrauf).
    vermittlerPreis: angebot.betrag,
    idempotencyKey: `auslandsangebot:${angebot.id}`,
    localRunContext: ctx,
    deferPersist: true,
  });
  if (!verkauf.activePlayerRemoved) return entfalle(verkauf.blockingReasons?.[0] ?? "verkauf_nicht_moeglich");

  const g = ctx.save.gameState;
  const brutto = verkauf.salePrice ?? angebot.vk;
  const delta = runde(angebot.betrag - brutto);
  const erloes = runde((verkauf.netProceeds ?? brutto) + delta);
  const mwVon = mwFunktion(g);
  const weltTeam = g.schattenWelt?.teams.find((t) => t.id === angebot.kaeuferId);
  let welt = g.schattenWelt;
  if (welt && weltTeam) {
    const stamm = SCHATTEN_STAMM.find((s) => s.id === angebot.kaeuferId);
    const probe = stamm ? pruefeKauf({ team: weltTeam, stamm, mw: angebot.mw, preis: angebot.betrag, mwVon, unserBestes6: unserBestes6Von(g), bremse: schattenBremseFuer(g) }) : null;
    // AUSLANDS-DIREKTKAUF: wer mit uns vereinbart ist, wird nicht ersetzt.
    const ersetzt = probe && probe.ok && !vorgemerkteAuslandSpieler(g).has(probe.ersetzt ?? "") ? probe.ersetzt : null;
    kontoSaison(parseSeasonNumber(g.season.id));
    // Stempel `auslandBuchung`: der Ersetzte wird an einen anderen Klub verkauft (Kopie der Welt, der Spielstand bleibt unberuehrt).
    const buchungNeu = auslandBuchungFuer(g) === "neu";
    const weltKopie = buchungNeu ? welt.teams.map((t) => ({ ...t, spieler: t.spieler.map((v) => ({ ...v })) })) : null;
    const stammVon = new Map(SCHATTEN_STAMM.map((x) => [x.id, x] as const));
    const planBuch = weltKopie ? auslandsEinnahmen({ teams: weltKopie, stammVon, faktor: 1, topfAlt: welt.topf, modus: "neu", ligageld: welt.ligageld ? {} : null }).plan : null;
    const gebucht = bucheKauf({
      team: weltTeam,
      spielerId: angebot.playerId,
      mw: angebot.mw,
      preis: angebot.betrag,
      ersetzt,
      vertragsEnde: angebot.vertragsEnde,
      mwVon,
      konto: { gegenpartei: `uns:${angebot.teamId}`, gruppe: `angebot:${angebot.id}` },
      geldKreislauf: geldKreislaufFuer(g),
      saison: parseSeasonNumber(g.season.id),
      ersetzenWeiter: weltKopie
        ? (verkaeufer, vertrag) =>
            vermittleErsetzten({
              teams: weltKopie,
              stammVon,
              verkaeufer,
              vertrag,
              mw: (id) => mwVon(id) ?? 0,
              einPlan: (id) => planBuch?.get(id),
              saison: parseSeasonNumber(g.season.id),
              rng: zufall(saatAus(`angebot:${angebot.id}`)),
              bremse: schattenBremseFuer(g),
            })
        : undefined,
    });
    welt = { ...welt, teams: (weltKopie ?? welt.teams).map((t) => (t.id === weltTeam.id ? gebucht.team : t)) };
    welt = handelAddieren(welt, parseSeasonNumber(g.season.id), { vonUns: 1, vonUnsVolumen: angebot.betrag });
  }
  const spieler = g.players.find((p) => p.id === angebot.playerId);
  const team = g.teams.find((t) => t.teamId === angebot.teamId);
  const kaeufer = SCHATTEN_STAMM.find((s) => s.id === angebot.kaeuferId);
  const zeile: GameLogEntry = {
    id: `auslandsangebot-log-${angebot.id}`,
    type: "transfer",
    message: `Auslandsangebot ausgefuehrt: ${spieler?.name ?? "Spieler"} wechselt von ${team?.name ?? angebot.teamId} zu ${kaeufer?.name ?? angebot.kaeuferId} (${angebot.betrag.toFixed(1)} C, Erloes nach Restgehalt ${erloes.toFixed(1)} C).`,
    createdAt: new Date().toISOString(),
  };
  const historyId = `history-idem-auslandsangebot:${angebot.id}`;
  speichere({
    ...g,
    schattenWelt: welt,
    teams: g.teams.map((t) => (t.teamId === angebot.teamId ? { ...t, cash: runde(t.cash + delta) } : t)),
    transferHistory: (g.transferHistory ?? []).map((h) =>
      h.id === historyId ? { ...h, fee: angebot.betrag, netCashImpact: runde((h.netCashImpact ?? 0) + delta) } : h,
    ),
    logs: [...g.logs, zeile],
    seasonState: {
      ...g.seasonState,
      auslandsAngebotListe: (g.seasonState.auslandsAngebotListe ?? []).map((a) =>
        a.id === angebot.id ? { ...a, status: "vollzogen", erloes, entschiedenSpieltag: a.entschiedenSpieltag } : a,
      ),
    },
  });
  return { angebotId, ergebnis: "vollzogen", erloes };
}

/** Vollzieht alle angenommenen Angebote, solange ein Verkaufsfenster offen ist. Ohne Fenster oder ohne Angenommenes passiert nichts. */
export function vollziehAngenommene(input: { saveId: string; persistence: PersistenceService }): AuslandsVollzug[] {
  const save = input.persistence.getSaveById(input.saveId);
  if (!save) return [];
  const angenommen = auslandsAngebote(save.gameState).filter((a) => a.status === "angenommen");
  if (angenommen.length === 0 || !isTransferSellPhaseOpen(save.gameState)) return [];
  // Ein Laufkontext fuer alle: ein einziger Schreibvorgang am Ende (vorher je Verkauf zwei, etwa 1,3 s).
  const ctx = createLocalTransfermarktRunContext({ save, persistence: input.persistence });
  const ergebnisse = angenommen.map((a) => vollziehe(ctx, a.id));
  if (ctx.deferredWrites > 0) flushLocalTransfermarktRunContext(ctx);
  return ergebnisse;
}

/**
 * Der Haken im Spieltagsabschluss: Frist pruefen, Welle erzeugen (KI antwortet), angenommene Angebote im Fenster vollziehen.
 * Ohne aktive Regel ein No-Op. Ein Fehler kippt den bereits gespeicherten Spieltagswechsel nicht (der Aufrufer faengt ihn ab).
 */
export function fuehreAuslandsAngeboteAus(input: { saveId: string; persistence: PersistenceService }): { neu: number; vollzogen: number } {
  const save = input.persistence.getSaveById(input.saveId);
  if (!save || !auslandsAngeboteWirken(save.gameState)) return { neu: 0, vollzogen: 0 };
  const nachFrist = verfalleAuslandsAngebote(save.gameState);
  const welle = erzeugeAuslandsAngebote(nachFrist);
  if (welle.gameState !== save.gameState) input.persistence.saveSingleplayerState(input.saveId, welle.gameState);
  // ERST die angenommenen Angebote (der Kaeufer ist auf dem Stand, auf dem er zugesagt hat), DANN der Handel unter den Klubs.
  const vollzug = vollziehAngenommene(input);
  const nachher = input.persistence.getSaveById(input.saveId);
  if (nachher?.gameState.schattenWelt && istMittelFensterOffen(nachher.gameState)) {
    const zustand = nachher.gameState;
    const saison = parseSeasonNumber(zustand.season.id);
    // AUSLANDS-DIREKTKAUF: Spieler mit Einigung bleiben bis zum Fenster bei ihrem Klub.
    const gute = mitVorgemerktenGesichert(zustand, zustand.schattenWelt!, (welt) => {
      const handel = mitLohnKlassen(zustand, () => schattenHandelsrunde({
        welt,
        stamm: SCHATTEN_STAMM,
        mwVon: mwFunktion(zustand),
        unserBestes6: unserBestes6Von(zustand),
        saison,
        kennung: `${saison}:mitte`,
        seed: `schatten:${zustand.season.id}:${zustand.teams.length}`,
        geldKreislauf: geldKreislaufFuer(zustand),
        bremse: schattenBremseFuer(zustand),
        buchung: auslandBuchungFuer(zustand),
      }));
      return mitLohnKlassen(zustand, () => schattenGuteFreieAmFenster({
        welt: handel.welt,
        stamm: SCHATTEN_STAMM,
        mwVon: mwFunktion(zustand),
        freiePool: freieNach(zustand, handel.welt),
        saison,
        kennung: `${saison}:mitte`,
        seed: `schatten:${zustand.season.id}:${zustand.teams.length}`,
        geldKreislauf: geldKreislaufFuer(zustand),
        bremse: schattenBremseFuer(zustand),
        selbstAngebot: selbstAngebotAuslandFuer(zustand),
        buchung: auslandBuchungFuer(zustand),
        passung: baueSchattenPassung(zustand),
      }));
    });
    if (gute !== zustand.schattenWelt) input.persistence.saveSingleplayerState(input.saveId, { ...zustand, schattenWelt: gute });
  }
  return { neu: welle.neu.length, vollzogen: vollzug.filter((v) => v.ergebnis === "vollzogen").length };
}

/**
 * VERKAUF DURCH DEN SPIELERVERMITTLER INS AUSLAND (22.12.), im offenen Verkaufsfenster: derselbe Vollzug wie ein angenommenes Auslandsangebot.
 * Geschrieben wird nur, wenn der Wechsel wirklich zustande kommt (Kasse, Kader am Stand von jetzt), sonst bleibt alles, wie es war.
 */
export function verkaufeUeberVermittlerInsAusland(input: {
  saveId: string;
  persistence: PersistenceService;
  teamId: string;
  activePlayerId: string;
  klubId: string;
  preis: number;
}): { erloes: number } | null {
  const save = input.persistence.getSaveById(input.saveId);
  const gs = save?.gameState;
  const eintrag = gs?.rosters.find((r) => r.id === input.activePlayerId && r.teamId === input.teamId);
  const klub = gs?.schattenWelt?.teams.find((t) => t.id === input.klubId);
  const spieler = gs?.players.find((p) => p.id === eintrag?.playerId);
  if (!save || !gs || !eintrag || !klub || !spieler || !auslandsAngeboteWirken(gs) || !isTransferSellPhaseOpen(gs)) return null;
  const vk = buildExpectedSellValueForRosterEntry(gs, spieler, eintrag);
  const mw = marktwertFuer(gs, spieler);
  const gebucht = gebuchteSpieltage(gs);
  const id = `aa:${gs.season.id}:vermittler:${eintrag.playerId}:${klub.id}`;
  const angebot: AuslandsAngebotRecord = {
    id,
    seasonId: gs.season.id,
    teamId: input.teamId,
    activePlayerId: input.activePlayerId,
    playerId: eintrag.playerId,
    kaeuferId: klub.id,
    kontinent: klub.k,
    kaeuferName: SCHATTEN_STAMM.find((s) => s.id === klub.id)?.name ?? klub.id,
    kontinentName: SCHATTEN_KONTINENTE.find((k) => k.id === klub.k)?.name ?? klub.k,
    betrag: input.preis,
    vk: runde(vk?.grossSalePrice ?? input.preis),
    restgehalt: runde(vk?.buyoutCost ?? 0),
    mw,
    gehaltDort: mitLohnKlassen(gs, () => runde(gehaltZiel(mw, klub.k))),
    gehaltJetzt: runde(eintrag.salary),
    vertragsEnde: parseSeasonNumber(gs.season.id) + laufzeitZiehen(zufall(saatAus(id))),
    status: "angenommen",
    erstelltSpieltag: gebucht,
    entschiedenSpieltag: gebucht,
    entscheidung: "mensch",
    verkaufsweg: { art: "vermittler", wunschpreis: null },
  };
  const ctx = createLocalTransfermarktRunContext({ save, persistence: input.persistence });
  ctx.save = { ...ctx.save, gameState: mitListe(gs, [...(gs.seasonState.auslandsAngebotListe ?? []), angebot]) };
  const vollzug = vollziehe(ctx, id);
  if (vollzug.ergebnis !== "vollzogen") return null;
  flushLocalTransfermarktRunContext(ctx);
  return { erloes: vollzug.erloes ?? input.preis };
}
