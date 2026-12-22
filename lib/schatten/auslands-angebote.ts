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
 * Mit Stempel `kiDirektAusland` (22.12.) bieten die Klubs mutig (`AUSLAND_MUT`, `auslands-regeln.ts`): mehr Angebote ueber Marktwert, Nachlegen nach Absage,
 * kein Deckel fuer Liga und Volumen; die Kasse der Klubs ist die Grenze.
 */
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
import { bucheKonto, kontoSaison } from "@/lib/schatten/kontobuch";
import { mitLohnKlassen } from "@/lib/schatten/schatten-lohn";
import { mehrWechselAktivFuer } from "@/lib/resolve/mehr-wechsel";
import { bereiteKaeufer, bucheKauf, handelAddieren, pruefeKauf, pruefeKaufMitSicht, schattenHandelsrunde } from "@/lib/schatten/auslands-kern";
import { gebuchteSpieltage } from "@/lib/schatten/auslands-moral";
import { gelaufenerGehaltsAnteil } from "@/lib/schatten/gehalt-anteil";
import { vkWegAktivFuer } from "@/lib/resolve/vk-weg";
import { auslandsKiAnnahmeSchwelle, auslandsPreisFuerSpieler, lueckenNutzen } from "@/lib/schatten/auslands-preis";
import { kiDirektAuslandAktivFuer } from "@/lib/resolve/ki-direkt-ausland";
import { auslandMarktAktivFuer } from "@/lib/resolve/ausland-markt";
import { angebotsGehaltBeimWechsel, wechselAusnahmeAusSpielstand } from "@/lib/market/spieler-zustimmung";
import { normaleForderungNachKennung, normaleGehaltsForderung } from "@/lib/contracts/normale-forderung";
import { istWechselFensterOffen } from "@/lib/market/transfer-wechsel-fenster";
import { kaufRolle } from "@/lib/schatten/kauf-rolle";
import { stammSchutz, type Bedarf } from "@/lib/schatten/bedarf";
import { bedarfsRunde } from "@/lib/schatten/bedarf-runde";
import { kaufBedarfAktivFuer } from "@/lib/resolve/kauf-bedarf";
import { lohnFaktorLand } from "@/lib/schatten/lohn-land";
import { fremdeBilder, fremdeWerte } from "@/lib/schatten/fremde-werte";
import { mitVorgemerktenGesichert, vorgemerkteAuslandSpieler } from "@/lib/market/ausland-direktkauf";
import { auslandsEinnahmen, gehaltZiel, landLohnWirkt, laufzeitZiehen, runde, saatAus, schattenGuteFreieAmFenster, schattenNachruecken, vermittleErsetzten, zufall } from "@/lib/schatten/schatten-kern";
import { auslandBuchungFuer } from "@/lib/resolve/ausland-buchung";
import { auslandsAbgabeMindestKader } from "@/lib/market/ki-direkt-ausland";
import { auslandsBietRegeln } from "@/lib/schatten/auslands-regeln";
import { AUSLAND_PREIS_AUFSCHLAG, AUSLAND_WELLE_SPIELTAG } from "@/lib/schatten/schatten-parameter";
import { SCHATTEN_KONTINENTE, SCHATTEN_STAMM, baueSchattenPassung, freieNach, unserBestes6Von } from "@/lib/schatten/schatten-spielstand";
import type { AuslandsAngebotRecord } from "@/lib/schatten/schatten-typen";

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

function mitListe(gameState: GameState, liste: AuslandsAngebotRecord[]): GameState {
  return { ...gameState, seasonState: { ...gameState.seasonState, auslandsAngebotListe: liste } };
}

function ersetze(gameState: GameState, neu: AuslandsAngebotRecord): GameState {
  const alle = gameState.seasonState.auslandsAngebotListe ?? [];
  return mitListe(gameState, alle.map((a) => (a.id === neu.id ? neu : a)));
}

export type AuslandsDeckel = { liga: number; volumen: number; jeTeam: Map<string, number>; angeboteJeTeam: Map<string, number>; volumenGrenze: number };

/** Was die Saison schon verbraucht hat: angenommene und vollzogene Verkaeufe (Zahl, Volumen, je Team) und die Grenze fuer das Volumen. Das Fenster zum Saisonwechsel zaehlt fuer sich. */
export function auslandsDeckel(gameState: GameState, fenster?: "wechsel"): AuslandsDeckel {
  const jeTeam = new Map<string, number>();
  const angeboteJeTeam = new Map<string, number>();
  let liga = 0;
  let volumen = 0;
  for (const a of auslandsAngebote(gameState).filter((x) => x.fenster === fenster)) {
    angeboteJeTeam.set(a.teamId, (angeboteJeTeam.get(a.teamId) ?? 0) + 1);
    if (a.status === "angenommen" || a.status === "vollzogen") {
      liga += 1;
      volumen += a.betrag;
      jeTeam.set(a.teamId, (jeTeam.get(a.teamId) ?? 0) + 1);
    }
  }
  const mwSumme = gameState.rosters.reduce((summe, r) => summe + marktwertFuer(gameState, gameState.players.find((p) => p.id === r.playerId)), 0);
  return { liga, volumen, jeTeam, angeboteJeTeam, volumenGrenze: auslandsBietRegeln(gameState).volumenAnteil * mwSumme };
}

/** Passt ein weiterer Verkauf unter den Deckel? Grund bei Nein. */
function deckelErlaubt(gameState: GameState, deckel: AuslandsDeckel, teamId: string, betrag: number): { ok: true } | { ok: false; grund: string } {
  const regeln = auslandsBietRegeln(gameState);
  if (deckel.liga >= regeln.verkaufLiga) return { ok: false, grund: "deckel_liga" };
  if ((deckel.jeTeam.get(teamId) ?? 0) >= regeln.verkaufJeTeam) return { ok: false, grund: "deckel_team" };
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
  if (eintrag.contractLength <= 1 && angebot.fenster !== "wechsel") return "annehmen";
  if ((team?.cash ?? 0) < 0) return "annehmen";
  const schwelle = angebot.preisRegel === "neu" ? auslandsKiAnnahmeSchwelle(angebot.mw, vkWegAktivFuer(gameState)) : 1.4 * angebot.mw;
  return angebot.betrag >= schwelle ? "annehmen" : "ablehnen";
}

/** Der Angebotsdatensatz, fuer die Welle nach Marktwert und die Bedarfsrunde derselbe. */
function baueAngebot(a: {
  gameState: GameState;
  fenster: "wechsel" | undefined;
  eintrag: RosterEntry;
  mw: number;
  kaeuferId: string;
  betrag: number;
  vk: number;
  restgehalt: number;
  luecke?: number;
  gehalt?: number;
  vertragsEnde: number;
  bedarf?: Bedarf;
}): AuslandsAngebotRecord {
  const kaeufer = a.gameState.schattenWelt!.teams.find((t) => t.id === a.kaeuferId)!;
  const gebucht = gebuchteSpieltage(a.gameState);
  return {
    id: `aa:${a.gameState.season.id}:${a.fenster === "wechsel" ? "w" : String(gebucht)}:${a.eintrag.playerId}`,
    seasonId: a.gameState.season.id,
    teamId: a.eintrag.teamId,
    activePlayerId: a.eintrag.id,
    playerId: a.eintrag.playerId,
    kaeuferId: kaeufer.id,
    kontinent: kaeufer.k,
    kaeuferName: SCHATTEN_STAMM.find((s) => s.id === kaeufer.id)?.name ?? kaeufer.id,
    kontinentName: SCHATTEN_KONTINENTE.find((k) => k.id === kaeufer.k)?.name ?? kaeufer.k,
    betrag: a.betrag,
    vk: runde(a.vk),
    ...(auslandsPreisFuer(a.gameState) === "neu" ? { preisRegel: "neu" as const, luecke: a.luecke ?? 0 } : {}),
    restgehalt: a.restgehalt,
    mw: a.mw,
    gehaltDort: a.gehalt ?? runde(gehaltZiel(a.mw, kaeufer.k, a.eintrag.playerId)),
    ...(a.gehalt != null ? { gehaltFest: true } : {}),
    ...(a.fenster ? { fenster: a.fenster } : {}),
    ...(a.bedarf ? { bedarf: a.bedarf.art, ...(a.bedarf.art === "spezialist" ? { bedarfKern: a.bedarf.kern } : {}) } : {}),
    gehaltJetzt: runde(a.eintrag.salary),
    vertragsEnde: a.vertragsEnde,
    status: "offen",
    erstelltSpieltag: gebucht,
  };
}

/**
 * BEDARFSRUNDE AN UNSERE SPIELER (Stempel `kaufBedarf`): nach der Welle nach Marktwert geht jeder Klub seine Luecken durch (`bedarf-runde.ts`). Was er in dieser
 * Saison schon angeboten hat (offen oder angenommen), zaehlt wie gekauft, damit er nichts doppelt sucht und nicht mehr verspricht, als er hat.
 * Schutz unserer Teams wie bei der Welle: Angebote und Verkaeufe je Team, Mindestkader, keine Verletzten; wer verkauft, entscheidet weiter der Verkaeufer.
 */
function bedarfsAngebote(gameState: GameState, welle: readonly AuslandsAngebotRecord[], fenster: "wechsel" | undefined, deckel: AuslandsDeckel): AuslandsAngebotRecord[] {
  const welt = gameState.schattenWelt!;
  const regeln = auslandsBietRegeln(gameState);
  const mwVon = mwFunktion(gameState);
  const bezug = unserBestes6Von(gameState);
  const bremse = schattenBremseFuer(gameState);
  const preisNeu = auslandsPreisFuer(gameState) === "neu";
  const vkWeg = vkWegAktivFuer(gameState);
  const gebucht = gebuchteSpieltage(gameState);
  const saison = parseSeasonNumber(gameState.season.id);
  const rng = zufall(saatAus(`${gameState.season.id}:bedarf:${fenster ?? gebucht}:${gameState.teams.length}`));
  const matchdayId = gameState.matchdayState.matchdayId ?? "";
  const stammVon = new Map(SCHATTEN_STAMM.map((s) => [s.id, s] as const));
  const spielerVon = new Map(gameState.players.map((p) => [p.id, p] as const));
  const klubs = new Map(welt.teams.map((t) => [t.id, t] as const));
  const vormerken = (a: AuslandsAngebotRecord) => {
    const t = klubs.get(a.kaeuferId);
    if (t) klubs.set(t.id, { ...t, kasse: runde(t.kasse - a.betrag), spieler: [...t.spieler, { p: a.playerId, g: a.gehaltDort, e: a.vertragsEnde }] });
  };
  const offen = [...auslandsAngebote(gameState), ...welle].filter((a) => a.status === "offen" || a.status === "angenommen");
  offen.forEach(vormerken);

  const angefragt = new Set([...auslandsAngebote(gameState), ...welle].map((a) => a.playerId));
  const angeboteJeTeam = new Map(deckel.angeboteJeTeam);
  const zusagen = new Map<string, number>();
  for (const a of welle) angeboteJeTeam.set(a.teamId, (angeboteJeTeam.get(a.teamId) ?? 0) + 1);
  for (const a of offen.filter((x) => welle.includes(x))) zusagen.set(a.teamId, (zusagen.get(a.teamId) ?? 0) + 1);
  const kaderGroesse = new Map<string, number>();
  for (const r of gameState.rosters) kaderGroesse.set(r.teamId, (kaderGroesse.get(r.teamId) ?? 0) + 1);
  const eintragVon = new Map(gameState.rosters.map((r) => [r.playerId, r] as const));
  const schutz = stammSchutz(
    gameState.rosters.map((r) => ({ teamId: r.teamId, playerId: r.playerId, mw: marktwertFuer(gameState, spielerVon.get(r.playerId)) })),
    offen,
  );
  const verfuegbar = (e: RosterEntry) =>
    schutz.frei(e.teamId, e.playerId) &&
    !angefragt.has(e.playerId) &&
    (angeboteJeTeam.get(e.teamId) ?? 0) < regeln.angeboteJeTeam &&
    (deckel.jeTeam.get(e.teamId) ?? 0) < regeln.verkaufJeTeam &&
    (kaderGroesse.get(e.teamId) ?? 0) - (zusagen.get(e.teamId) ?? 0) - 1 >= regeln.kaderMinNachVerkauf &&
    !(matchdayId && getPlayerAvailabilityView(gameState, e.playerId, e.teamId, matchdayId).isUnavailable);

  const bild = fremdeBilder(gameState);
  const neu: AuslandsAngebotRecord[] = [];
  bedarfsRunde({
    teams: [...klubs.values()],
    bild,
    ziele: gameState.rosters.map((r) => r.playerId),
    aktuell: (klubId) => klubs.get(klubId)!,
    versuche: (team, spielerId, bedarf) => {
      const eintrag = eintragVon.get(spielerId);
      const spieler = spielerVon.get(spielerId);
      const stamm = stammVon.get(team.id);
      if (!eintrag || !spieler || !stamm || !verfuegbar(eintrag)) return false;
      // Ein Jugendplatz ist kein Stammplatz: unsere besten sechs eines Teams holt sich keiner als Talent.
      if (bedarf.art === "talent" && schutz.istStamm(spielerId)) return false;
      const mw = marktwertFuer(gameState, spieler);
      const gesehen = bild(team.id, spielerId)?.mw ?? mw;
      const vkEintrag = buildExpectedSellValueForRosterEntry(gameState, spieler, eintrag);
      const vk = vkEintrag?.grossSalePrice;
      if (vk == null || !(vk > 0)) return false;
      const ausnahme = wechselAusnahmeAusSpielstand(gameState, { playerId: spielerId, teamId: eintrag.teamId, gehaltJetzt: eintrag.salary, mw, gebuchteSpieltage: gebucht });
      const gehalt = runde(angebotsGehaltBeimWechsel({ ueblich: normaleGehaltsForderung(gameState, spieler) * lohnFaktorLand(team.k, landLohnWirkt()), gehaltJetzt: eintrag.salary, ausnahme }));
      const sicht = bereiteKaeufer({ team, stamm, mwVon, unserBestes6: bezug, bremse, markt: true });
      const passt = (preis: number) => pruefeKaufMitSicht(sicht, gesehen, preis, gehalt, spielerId, true);
      let betrag = preisNeu ? runde(auslandsPreisFuerSpieler(gesehen, team.k, 0, vkWeg)) : runde(vk * AUSLAND_PREIS_AUFSCHLAG[team.k]);
      const grund = passt(betrag);
      if (!grund.ok) return false;
      let luecke = 0;
      // Fuer den Nachfolger eines Stars zahlt der Klub wie fuer einen Stammspieler.
      if (preisNeu && bedarf.art === "nachfolge") {
        const rest = sicht.aufsteigend.filter((v) => v.p !== grund.ersetzt).map((v) => v.mw);
        const stammLuecke = lueckenNutzen(rest, gesehen);
        const voll = runde(auslandsPreisFuerSpieler(gesehen, team.k, stammLuecke, vkWeg));
        if (voll > betrag && passt(voll).ok) [betrag, luecke] = [voll, stammLuecke];
      }
      const boden = runde(gesehen * regeln.preisBodenMw);
      if (boden > betrag && passt(boden).ok) betrag = boden;
      const angebot = baueAngebot({ gameState, fenster, eintrag, mw, kaeuferId: team.id, betrag, vk, restgehalt: runde(vkEintrag?.buyoutCost ?? 0), luecke, gehalt, vertragsEnde: saison + laufzeitZiehen(rng), bedarf });
      neu.push(angebot);
      vormerken(angebot);
      angefragt.add(spielerId);
      angeboteJeTeam.set(eintrag.teamId, (angeboteJeTeam.get(eintrag.teamId) ?? 0) + 1);
      zusagen.set(eintrag.teamId, (zusagen.get(eintrag.teamId) ?? 0) + 1);
      schutz.merke(eintrag.teamId, spielerId);
      return true;
    },
  });
  return neu;
}

export type WellenErgebnis = { gameState: GameState; neu: AuslandsAngebotRecord[] };

/**
 * Erzeugt die Welle dieses Spieltags (nur wenn eine faellig ist). Rein und deterministisch aus Spielstand und Saatwert. KI-Teams antworten
 * sofort; Menschen bekommen ein offenes Angebot.
 */
export function erzeugeAuslandsAngebote(gameState: GameState, fenster?: "wechsel"): WellenErgebnis {
  return mitLohnKlassen(gameState, () => erzeugeAuslandsAngeboteRoh(gameState, fenster));
}

function erzeugeAuslandsAngeboteRoh(gameState: GameState, fenster?: "wechsel"): WellenErgebnis {
  const keine: WellenErgebnis = { gameState, neu: [] };
  const welt = gameState.schattenWelt;
  if (!welt || !auslandsAngeboteWirken(gameState)) return keine;
  const markt = auslandMarktAktivFuer(gameState);
  const gebucht = gebuchteSpieltage(gameState);
  if (fenster === "wechsel") {
    // Stempel `auslandMarkt`: eine Welle im Fenster zum Saisonwechsel.
    if (!markt || !istWechselFensterOffen(gameState) || auslandsAngebote(gameState).some((a) => a.fenster === "wechsel")) return keine;
  } else {
    if ((gameState.gamePhase ?? "season_active") !== "season_active") return keine;
    const mitte = mittelSpieltagNummer(gameState);
    const fensterWelle = mitte != null && gebucht === mitte && istMittelFensterOffen(gameState);
    if (gebucht !== AUSLAND_WELLE_SPIELTAG && !fensterWelle) return keine;
    if (auslandsAngebote(gameState).some((a) => a.erstelltSpieltag === gebucht)) return keine;
  }

  const saison = parseSeasonNumber(gameState.season.id);
  const marke = fenster === "wechsel" ? "w" : String(gebucht);
  const rng = zufall(saatAus(`${gameState.season.id}:auslandsangebote:${marke}:${gameState.teams.length}`));
  const mwVon = mwFunktion(gameState);
  const stammVon = new Map(SCHATTEN_STAMM.map((s) => [s.id, s] as const));
  const bezug = unserBestes6Von(gameState);
  const deckel = auslandsDeckel(gameState, fenster);
  const regeln = auslandsBietRegeln(gameState);
  const kaderGroesse = new Map<string, number>();
  for (const r of gameState.rosters) kaderGroesse.set(r.teamId, (kaderGroesse.get(r.teamId) ?? 0) + 1);
  const hatAngebot = new Set(auslandsAngebote(gameState).map((a) => a.playerId));
  const spielerVon = new Map(gameState.players.map((p) => [p.id, p] as const));
  const mwAlle = gameState.rosters.map((r) => marktwertFuer(gameState, spielerVon.get(r.playerId))).sort((a, b) => b - a);
  const schwelle = mwAlle[Math.max(0, Math.floor(regeln.nurBesteAnteil * mwAlle.length) - 1)] ?? Infinity;
  const mittelMw = mwAlle.length > 0 ? mwAlle.reduce((a, b) => a + b, 0) / mwAlle.length : 1;
  const matchdayId = gameState.matchdayState.matchdayId ?? "";
  const preisNeu = auslandsPreisFuer(gameState) === "neu";
  const bremse = schattenBremseFuer(gameState);

  type Kandidat = { eintrag: RosterEntry; mw: number; schluessel: number };
  const kandidaten: Kandidat[] = [];
  for (const eintrag of gameState.rosters) {
    const spieler = spielerVon.get(eintrag.playerId);
    const spielerMw = spieler ? marktwertFuer(gameState, spieler) : 0;
    if (!spieler || spielerMw < schwelle) continue;
    if (hatAngebot.has(spieler.id)) continue;
    if ((deckel.angeboteJeTeam.get(eintrag.teamId) ?? 0) >= regeln.angeboteJeTeam) continue;
    if ((deckel.jeTeam.get(eintrag.teamId) ?? 0) >= regeln.verkaufJeTeam) continue;
    if ((kaderGroesse.get(eintrag.teamId) ?? 0) - 1 < regeln.kaderMinNachVerkauf) continue;
    if (matchdayId && getPlayerAvailabilityView(gameState, spieler.id, eintrag.teamId, matchdayId).isUnavailable) continue;
    // Gewicht: teure Spieler vor allem, auslaufende Vertraege zaehlen mehr (Efraimidis-Spirakis: Schluessel = u^(1/w)).
    const gewicht = (spielerMw / mittelMw) ** 2 * (eintrag.contractLength <= 1 ? 1.3 : 1);
    kandidaten.push({ eintrag, mw: spielerMw, schluessel: Math.log(Math.max(1e-9, rng())) / Math.max(1e-6, gewicht) });
  }
  kandidaten.sort((a, b) => b.schluessel - a.schluessel);

  const fremd = fremdeWerte(mwVon);
  const benutzteKlubs = new Set<string>();
  const neu: AuslandsAngebotRecord[] = [];
  const angeboteInWelle = new Map<string, number>();
  let aktuell = gameState;
  for (const kandidat of kandidaten) {
    if (neu.length >= regeln.welleMax) break;
    if ((deckel.angeboteJeTeam.get(kandidat.eintrag.teamId) ?? 0) + (angeboteInWelle.get(kandidat.eintrag.teamId) ?? 0) >= regeln.angeboteJeTeam) continue;
    const spieler = spielerVon.get(kandidat.eintrag.playerId)!;
    const vkEintrag = buildExpectedSellValueForRosterEntry(gameState, spieler, kandidat.eintrag);
    const vk = vkEintrag?.grossSalePrice;
    if (vk == null || !(vk > 0)) continue;
    let beste: { stammId: string; betrag: number; wert: number; luecke?: number; gehalt?: number } | null = null;
    // Stempel `auslandMarkt`: der Spieler entscheidet mit; nur wer ihm genug Gehalt bieten kann, bietet ueberhaupt.
    const ausnahme = markt ? wechselAusnahmeAusSpielstand(gameState, { playerId: spieler.id, teamId: kandidat.eintrag.teamId, gehaltJetzt: kandidat.eintrag.salary, mw: kandidat.mw, gebuchteSpieltage: gebucht }) : null;
    // Das Gebot enthaelt seine normale Gehaltsforderung (wie bei uns) mal Lohnfaktor des Landes, nicht die billigere Auslandsformel.
    const forderung = markt ? normaleGehaltsForderung(gameState, spieler) : 0;
    for (const welt1 of welt.teams) {
      if (benutzteKlubs.has(welt1.id)) continue;
      const stamm = stammVon.get(welt1.id);
      if (!stamm) continue;
      // Was DIESER Klub ueber den Spieler weiss (`fremde-werte.ts`).
      const gesehen = fremd(welt1.id, spieler.id) ?? kandidat.mw;
      let betrag = runde(vk * AUSLAND_PREIS_AUFSCHLAG[welt1.k]);
      let luecke: number | undefined;
      const gehalt = markt ? runde(angebotsGehaltBeimWechsel({ ueblich: forderung * lohnFaktorLand(welt1.k, landLohnWirkt()), gehaltJetzt: kandidat.eintrag.salary, ausnahme })) : undefined;
      let breite = false;
      if (preisNeu) {
        // Preis dynamisch aus MW, Spanne und Luecke (Stempel auslandsPreis): erst mit dem Grundpreis pruefen (wer geht fuer ihn?), dann mit dem vollen.
        const sicht = bereiteKaeufer({ team: welt1, stamm, mwVon, unserBestes6: bezug, bremse, markt });
        const grundPreis = runde(auslandsPreisFuerSpieler(gesehen, welt1.k, 0, vkWegAktivFuer(gameState)));
        const grund = pruefeKaufMitSicht(sicht, gesehen, grundPreis, gehalt, spieler.id);
        if (!grund.ok) continue;
        const rest = sicht.aufsteigend.filter((v) => v.p !== grund.ersetzt).map((v) => v.mw);
        // Aufschlag nur fuer einen Stammspieler; fuer die Breite zahlt der Klub den Grundpreis.
        breite = markt && kaufRolle(rest, gesehen) === "breite";
        luecke = breite ? 0 : lueckenNutzen(rest, gesehen);
        const voll = runde(auslandsPreisFuerSpieler(gesehen, welt1.k, luecke, vkWegAktivFuer(gameState)));
        betrag = voll > grundPreis && pruefeKaufMitSicht(sicht, gesehen, voll, gehalt, spieler.id).ok ? voll : grundPreis;
        if (betrag === grundPreis) luecke = 0;
      } else {
        const pruefung = pruefeKauf({ team: welt1, stamm, mw: gesehen, preis: betrag, mwVon, unserBestes6: bezug, bremse, markt, gehalt, spielerId: spieler.id });
        if (!pruefung.ok) continue;
      }
      // Mutig (Stempel `kiDirektAusland`): wer es bezahlen kann, faengt ueber dem Marktwert an.
      const boden = runde(gesehen * regeln.preisBodenMw);
      if (boden > betrag && pruefeKauf({ team: welt1, stamm, mw: gesehen, preis: boden, mwVon, unserBestes6: bezug, bremse, markt, gehalt, spielerId: spieler.id }).ok) betrag = boden;
      const wert = betrag * (0.9 + 0.2 * rng()) * (breite ? 0.85 : 1);
      if (!beste || wert > beste.wert) beste = { stammId: welt1.id, betrag, wert, luecke, gehalt };
    }
    if (!beste) continue;
    benutzteKlubs.add(beste.stammId);
    angeboteInWelle.set(kandidat.eintrag.teamId, (angeboteInWelle.get(kandidat.eintrag.teamId) ?? 0) + 1);
    neu.push(baueAngebot({ gameState, fenster, eintrag: kandidat.eintrag, mw: kandidat.mw, kaeuferId: beste.stammId, betrag: beste.betrag, vk, restgehalt: runde(vkEintrag?.buyoutCost ?? 0), luecke: beste.luecke, gehalt: beste.gehalt, vertragsEnde: saison + laufzeitZiehen(rng) }));
  }
  if (kaufBedarfAktivFuer(gameState) && markt) neu.push(...bedarfsAngebote(gameState, neu, fenster, deckel));
  if (neu.length === 0) return keine;
  aktuell = mitListe(aktuell, [...(aktuell.seasonState.auslandsAngebotListe ?? []).filter((a) => a.seasonId === gameState.season.id), ...neu]);

  // KI-Teams (und delegierte) antworten sofort.
  for (const angebot of neu) {
    if (entscheidetMensch(aktuell, angebot.teamId)) continue;
    const eintrag = aktuell.rosters.find((r) => r.id === angebot.activePlayerId);
    if (!eintrag) continue;
    let stand = angebot;
    let antwort = kiAntwortAufAngebot(aktuell, stand, eintrag);
    while (antwort === "ablehnen") {
      const hoeher = nachgelegtesGebot(aktuell, stand);
      if (!hoeher) break;
      stand = hoeher;
      aktuell = ersetze(aktuell, stand);
      antwort = kiAntwortAufAngebot(aktuell, stand, eintrag);
    }
    aktuell = antworteIntern(aktuell, angebot.id, antwort, "ki").gameState;
  }
  return { gameState: aktuell, neu: neu.map((a) => aktuell.seasonState.auslandsAngebotListe?.find((x) => x.id === a.id) ?? a) };
}

/** Derselbe Klub legt nach einer Absage nach, solange die Regel es erlaubt und er es bezahlen kann; sonst `null`. */
function nachgelegtesGebot(gameState: GameState, angebot: AuslandsAngebotRecord): AuslandsAngebotRecord | null {
  const regeln = auslandsBietRegeln(gameState);
  const runden = angebot.nachgebote ?? 0;
  if (runden >= regeln.nachlegenMax) return null;
  const hoeher: AuslandsAngebotRecord = { ...angebot, betrag: runde(angebot.betrag * (1 + regeln.nachlegenSchritt)), nachgebote: runden + 1 };
  return pruefeKaeuferJetzt(gameState, hoeher).ok ? hoeher : null;
}

export type AuslandsAntwortErgebnis = { ok: boolean; reason: string | null; gameState: GameState; angebot: AuslandsAngebotRecord | null };

function antworteIntern(gameState: GameState, angebotId: string, antwort: "annehmen" | "ablehnen", wer: "mensch" | "ki"): AuslandsAntwortErgebnis {
  const angebot = auslandsAngebote(gameState).find((a) => a.id === angebotId) ?? null;
  if (!angebot) return { ok: false, reason: "angebot_nicht_gefunden", gameState, angebot: null };
  if (angebot.status !== "offen") return { ok: false, reason: "schon_beantwortet", gameState, angebot };
  const gebucht = gebuchteSpieltage(gameState);
  if (antwort === "ablehnen") {
    // Sagt der Mensch ab, kommt derselbe Klub mit einem hoeheren Angebot wieder; fuer die Moral zaehlt dann erst die letzte Absage.
    const hoeher = wer === "mensch" ? nachgelegtesGebot(gameState, angebot) : null;
    const fertig: AuslandsAngebotRecord = { ...angebot, status: "abgelehnt", entschiedenSpieltag: gebucht, entscheidung: wer, ...(hoeher ? { nachgelegt: true } : {}) };
    let neuerStand = ersetze(gameState, fertig);
    if (hoeher) {
      neuerStand = mitListe(neuerStand, [...(neuerStand.seasonState.auslandsAngebotListe ?? []), { ...hoeher, id: `${angebot.id.replace(/:n\d+$/, "")}:n${hoeher.nachgebote}`, erstelltSpieltag: gebucht }]);
    }
    return { ok: true, reason: null, gameState: neuerStand, angebot: fertig };
  }
  // Annehmen: Deckel und Kaeufer am Stand von JETZT pruefen, sonst entfaellt das Angebot (keine Geister-Zusage).
  const entfallen = (grund: string): AuslandsAntwortErgebnis => {
    const fertig: AuslandsAngebotRecord = { ...angebot, status: "entfallen", entschiedenSpieltag: gebucht, entscheidung: wer, grund };
    return { ok: false, reason: grund, gameState: ersetze(gameState, fertig), angebot: fertig };
  };
  const deckel = auslandsDeckel(gameState, angebot.fenster);
  const erlaubt = deckelErlaubt(gameState, deckel, angebot.teamId, angebot.betrag);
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
  return pruefeKauf({ nachBedarf: Boolean(angebot.bedarf), spielerId: angebot.playerId, team, stamm, mw: mwVon(angebot.playerId) ?? angebot.mw, preis: angebot.betrag, mwVon, unserBestes6: unserBestes6Von(gameState), bremse: schattenBremseFuer(gameState), markt: auslandMarktAktivFuer(gameState), gehalt: angebot.gehaltFest ? angebot.gehaltDort : undefined });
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
  // KI_DIREKT_AUSLAND (Chris 22.12.): hat der Mensch selbst zugesagt, darf er auch unter den Mindestkader verkaufen (er wurde gewarnt).
  const selbstVerkauft = angebot.entscheidung === "mensch" && kiDirektAuslandAktivFuer(gs);
  if (!selbstVerkauft && gs.rosters.filter((r) => r.teamId === angebot.teamId).length - 1 < auslandsBietRegeln(gs).kaderMinNachVerkauf) return entfalle("kader_zu_klein");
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
    const probe = stamm ? pruefeKauf({ nachBedarf: Boolean(angebot.bedarf), spielerId: angebot.playerId, team: weltTeam, stamm, mw: angebot.mw, preis: angebot.betrag, mwVon, unserBestes6: unserBestes6Von(g), bremse: schattenBremseFuer(g), markt: auslandMarktAktivFuer(g), gehalt: angebot.gehaltFest ? angebot.gehaltDort : undefined }) : null;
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
      gehalt: angebot.gehaltFest ? angebot.gehaltDort : undefined,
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
    // Am Saisonende zahlt der Klub das volle Jahr, den schon gespielten Teil haben aber wir gezahlt.
    const erstattung = runde((gebucht.team.spieler.find((v) => v.p === angebot.playerId)?.g ?? 0) * gelaufenerGehaltsAnteil(g));
    bucheKonto(weltTeam.id, "gehalt", erstattung);
    const klubNeu = { ...gebucht.team, kasse: runde(gebucht.team.kasse + erstattung) };
    welt = { ...welt, teams: (weltKopie ?? welt.teams).map((t) => (t.id === weltTeam.id ? klubNeu : t)) };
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
 * Fenster zum Saisonwechsel (Stempel `auslandMarkt`): eine Welle an unsere Spieler, KI antwortet sofort, Angenommenes laeuft gleich.
 * Die Klubs untereinander handeln schon beim Jahresabschluss der Welt.
 */
export function fuehreAuslandsWechselFensterAus(input: { saveId: string; persistence: PersistenceService }): { neu: number; vollzogen: number } {
  const save = input.persistence.getSaveById(input.saveId);
  if (!save || !auslandsAngeboteWirken(save.gameState)) return { neu: 0, vollzogen: 0 };
  const welle = erzeugeAuslandsAngebote(save.gameState, "wechsel");
  if (welle.gameState === save.gameState) return { neu: 0, vollzogen: 0 };
  input.persistence.saveSingleplayerState(input.saveId, welle.gameState, { status: save.status });
  const vollzug = vollziehAngenommene(input);
  return { neu: welle.neu.length, vollzogen: vollzug.filter((v) => v.ergebnis === "vollzogen").length };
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
        mehrWechsel: mehrWechselAktivFuer(zustand),
        markt: auslandMarktAktivFuer(zustand),
        forderungVon: auslandMarktAktivFuer(zustand) ? normaleForderungNachKennung(zustand) : undefined,
        fremdMwVon: fremdeWerte(mwFunktion(zustand)),
        bedarfBild: auslandMarktAktivFuer(zustand) && kaufBedarfAktivFuer(zustand) ? fremdeBilder(zustand) : undefined,
        abgabeMindestKader: auslandsAbgabeMindestKader(zustand),
      }));
      const frei = mitLohnKlassen(zustand, () => schattenGuteFreieAmFenster({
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
      return mitLohnKlassen(zustand, () => schattenNachruecken({
        welt: frei,
        stamm: SCHATTEN_STAMM,
        freiePool: freieNach(zustand, frei),
        saison,
        kennung: `${saison}:mitte`,
        seed: `schatten:${zustand.season.id}:${zustand.teams.length}`,
        bremse: schattenBremseFuer(zustand),
        buchung: auslandBuchungFuer(zustand),
      }));
    });
    if (gute !== zustand.schattenWelt) input.persistence.saveSingleplayerState(input.saveId, { ...zustand, schattenWelt: gute });
  }
  return { neu: welle.neu.length, vollzogen: vollzug.filter((v) => v.ergebnis === "vollzogen").length };
}
