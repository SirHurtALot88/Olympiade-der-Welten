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
 *
 * TRANSFERLISTE (22.12., `auslands-transferliste.ts`): wer als Mensch einen Spieler listet, bekommt dafuer Angebote, ohne diese Deckel,
 * an jedem Spieltagsabschluss bis zum Fenster zur Saisonmitte (hoechstens eines je Spieler und Saison).
 */
import { mitAuslandsChronik } from "@/lib/schatten/auslands-chronik";
import { haltefristSperrt } from "@/lib/market/haltefrist";
import { haltungHaelt } from "@/lib/market/klub-haltung";
import { stammDerWelt } from "@/lib/schatten/ausland-liga";
import { gehaltOhneKuerzung } from "@/lib/contracts/abstiegs-klausel";
import { istLinienTraeger, PHILOSOPHIE } from "@/lib/ai/klub-philosophie";
import { istTalentKern } from "@/lib/ai/ki-klub-pflege";
import { klubHaeltVorerstFest } from "@/lib/contracts/erst-verlaengern";
import { fuehreKiVerlaengerungenInSaisonAus } from "@/lib/contracts/ki-verlaengerung-in-saison";
import { abgabeMerker } from "@/lib/contracts/vertrags-mitte-merker";
import { verlaengernVorVerkaufFuer } from "@/lib/resolve/verlaengern-vor-verkauf";
import { hoechstensKaufpreis, vertragslosHoechstpreis } from "@/lib/market/schnaeppchen-weiterverkauf";
import { wechselKlubs } from "@/lib/foundation/wechsel-wege";
import { frischVerlaengertGrund, istFrischVerlaengert } from "@/lib/market/verlaengert-sperre";
import { mitAuslandKasse } from "@/lib/market/ausland-direktkauf";
import { vorabGebuehr, vorabOffen, vorabVerrechnet } from "@/lib/finance/transfer-geld-vorab";
import { beraterHaken } from "@/lib/ai/berater-haken";
import { vorvertragAltersGrenzeFuer } from "@/lib/market/vorvertrag-alter";
import { legeAuslandVorvertragAn, vorvertragFensterOffen, vorvertragZugesagt } from "@/lib/market/vorvertrag-lesen";
import { abfindungAnteilFuer } from "@/lib/resolve/vertrag-aufloesen";
import { istUnverkaeuflich, UNVERKAEUFLICH_GRUND } from "@/lib/market/unverkaeuflich";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { selbstAngebotAuslandFuer } from "@/lib/contracts/selbstangebot-spielstand";
import type { GameLogEntry, GameState, Player, RosterEntry } from "@/lib/data/olyDataTypes";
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
import { ligaAnsehenHalten } from "@/lib/liga/liga-ansehen";
import { auslandPreisGleichFuer } from "@/lib/resolve/ausland-preis-gleich";
import { handelsUntergrenze } from "@/lib/finance/handelsklub";
import { verkaeuferPreis } from "@/lib/market/angebot-preis";
import { begrenzeForderung } from "@/lib/market/forderungs-obergrenze";
import { auslandsPreisFuer } from "@/lib/resolve/auslands-preis";
import { geldKreislaufFuer } from "@/lib/resolve/geld-kreislauf";
import { schattenBremseFuer } from "@/lib/resolve/schatten-bremse";
import { parseSeasonNumber } from "@/lib/season/season-economy-factors";
import { bucheKonto, kontoSaison } from "@/lib/schatten/kontobuch";
import { mitLohnKlassen } from "@/lib/schatten/schatten-lohn";
import { mehrWechselAktivFuer } from "@/lib/resolve/mehr-wechsel";
import { verkaeuferWichtigkeitAktivFuer } from "@/lib/resolve/verkaeufer-wichtigkeit";
import { WICHTIGKEIT, wichtigkeitFuer } from "@/lib/market/spieler-wichtigkeit";
import { istFreigegeben } from "@/lib/contracts/vertrag-freigeben";
import { istGelistet } from "@/lib/market/transferliste";
import { bereiteKaeufer, bucheKauf, handelAddieren, pruefeKauf, pruefeKaufMitSicht, schattenHandelsrunde } from "@/lib/schatten/auslands-kern";
import { gebuchteSpieltage } from "@/lib/schatten/auslands-moral";
import { gelaufenerGehaltsAnteil } from "@/lib/schatten/gehalt-anteil";
import { listenAnnahmeAb, listenVerkaufFrei } from "@/lib/market/ki-markt-annahme";
import { ausgeschriebenerPreis } from "@/lib/market/transferliste-markt";
import { kiMarktListeAktivFuer } from "@/lib/resolve/ki-markt-liste";
import { AUSLAND_LISTE_MITGEHEN, gebotAufListe, gelisteteFuerAusland } from "@/lib/schatten/auslands-transferliste";
import { vkWegAktivFuer } from "@/lib/resolve/vk-weg";
import { auslandsHoechstgebot, auslandsKiAnnahmeSchwelle, auslandsPreisFuerSpieler, lueckenNutzen } from "@/lib/schatten/auslands-preis";
import { auslandsMarktpreisAktivFuer } from "@/lib/resolve/auslands-marktpreis";
import { kiErsatzLohnt } from "@/lib/contracts/handgeld-spielstand";
import { abloeseFuer, vertragsLageFaktor } from "@/lib/market/abloese-modell";
import { vermittlerKaeufer } from "@/lib/ai/kaeufer-gebot";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { bucheMoral } from "@/lib/ereignisse/anwenden";
import { umworbenReaktion } from "@/lib/market/umworben-reaktion";
import { kiBeobachterAktivFuer } from "@/lib/resolve/ki-beobachter";
import { handschlagFuer } from "@/lib/market/handschlag";
import { GEFRAGT_MW_ANTEIL, LISTE_VW_MAX, LISTE_VW_MAX_GEFRAGT, LISTE_VW_MIN, VERMITTLER_VW_MAX, VERMITTLER_VW_SCHAETZUNG, listeFindet, verkaufsChanceAus, vermittlerGebuehrAuf, type VerkaufsChance } from "@/lib/market/verkaufs-chance";
import { verkaufsWegeAktivFuer } from "@/lib/resolve/verkaufs-wege";
import { kiDirektAuslandAktivFuer } from "@/lib/resolve/ki-direkt-ausland";
import { auslandMarktAktivFuer } from "@/lib/resolve/ausland-markt";
import { spielerSagtJa } from "@/lib/wechsel/zwei-ja-spielstand";
import { angebotsGehaltBeimWechsel, wechselAusnahmeAusSpielstand } from "@/lib/market/spieler-zustimmung";
import { normaleForderungNachKennung, normaleGehaltsForderung } from "@/lib/contracts/normale-forderung";
import { istWechselFensterOffen } from "@/lib/market/transfer-wechsel-fenster";
import { kaufRolle } from "@/lib/schatten/kauf-rolle";
import { GM_MUT, gmMut, gmRollen, gmVonKlub } from "@/lib/schatten/auslands-gm";
import { stammSchutz, type Bedarf } from "@/lib/schatten/bedarf";
import { bedarfsRunde } from "@/lib/schatten/bedarf-runde";
import { kaufBedarfAktivFuer } from "@/lib/resolve/kauf-bedarf";
import { lohnFaktorLand } from "@/lib/schatten/lohn-land";
import { fremdeBilder, fremdeWerte } from "@/lib/schatten/fremde-werte";
import { mitVorgemerktenGesichert, vorgemerkteAuslandSpieler } from "@/lib/market/ausland-direktkauf";
import { auslandsEinnahmen, gehaltZiel, landLohnWirkt, laufzeitFuerKlub, laufzeitZiehen, runde, saatAus, schattenGuteFreieAmFenster, schattenNachruecken, vermittleErsetzten, zufall } from "@/lib/schatten/schatten-kern";
import { abgangsRegelnAktivFuer } from "@/lib/resolve/abgangs-regeln";
import { auslandBuchungFuer } from "@/lib/resolve/ausland-buchung";
import { auslandsAbgabeMindestKader } from "@/lib/market/ki-direkt-ausland";
import { auslandsBietRegeln } from "@/lib/schatten/auslands-regeln";
import { AUSLAND_MAX_ANGEBOTE_JE_TEAM, AUSLAND_MAX_VERKAUF_JE_TEAM, AUSLAND_MAX_VERKAUF_LIGA, AUSLAND_PREIS_AUFSCHLAG, AUSLAND_VOLUMEN_ANTEIL, AUSLAND_WELLE_MAX, AUSLAND_WELLE_SPIELTAG } from "@/lib/schatten/schatten-parameter";
import { erwarteteKaderIds, kaderAmWechselAktiv, kiAbgabeErlaubt, KI_OFFENE_LUECKEN } from "@/lib/market/erwarteter-kader";
import { verbucheKlubDarlehen } from "@/lib/schatten/klub-darlehen";
import { SCHATTEN_KONTINENTE, SCHATTEN_STAMM, baueSchattenPassung, freieNach, mitAuslandsKaderSicherung, unserBestes6Von } from "@/lib/schatten/schatten-spielstand";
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
export function verkaufSperrtKader(gameState: GameState, teamId: string, kaderGroesse: number): boolean {
  if (abgangsRegelnAktivFuer(gameState) && entscheidetMensch(gameState, teamId)) return false;
  const minimum = auslandsBietRegeln(gameState).kaderMinNachVerkauf;
  // KADER_AM_WECHSEL (22.12.): das Minimum gilt am Wechseltag (zugesagte Zu- und Abgaenge zaehlen), ein Platz darf bis dahin offen sein.
  if (kaderAmWechselAktiv(gameState)) {
    const heute = gameState.rosters.filter((r) => r.teamId === teamId).length;
    const amWechseltag = erwarteteKaderIds(gameState, teamId, { mitVielleicht: true }).size + (kaderGroesse - heute);
    return amWechseltag - 1 < minimum - KI_OFFENE_LUECKEN;
  }
  return kaderGroesse - 1 < minimum;
}

function mitListe(gameState: GameState, liste: AuslandsAngebotRecord[]): GameState {
  return { ...gameState, seasonState: { ...gameState.seasonState, auslandsAngebotListe: liste } };
}

/** Schreibt bei Verkaeufen ins Ausland den Kaeufer in die Historie, solange die Angebotsliste ihn noch kennt. */
function mitZielKlubInHistorie(gameState: GameState): GameState {
  let neu = false;
  const transferHistory = (gameState.transferHistory ?? []).map((h) => {
    if (h.source !== "auslandsangebot" || h.transferType !== "sell" || h.zielKlubId) return h;
    const zielKlubId = wechselKlubs(gameState, h).anId;
    if (!zielKlubId) return h;
    neu = true;
    return { ...h, zielKlubId };
  });
  return neu ? { ...gameState, transferHistory } : gameState;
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
    if (a.verkaufsweg) continue; // gewollter Verkauf, verbraucht keinen Deckel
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

/** Stempel `auslandsMarktpreis`: `betrag` auf das Hoechstgebot begrenzt (echter Marktwert, Kaderluecke, Vertragslage); ohne die Regel unveraendert. */
function begrenztesGebot(gameState: GameState, betrag: number, a: { mw: number; luecke?: number; lage: number; stamm?: boolean }): number {
  if (!auslandsMarktpreisAktivFuer(gameState)) return betrag;
  return Math.min(betrag, runde(auslandsHoechstgebot(a.mw, a.luecke ?? 0, a.lage, a.stamm)));
}

/** KI-Regel: ein Starter (Top 6 nach Marktwert) wird nur abgegeben, wenn sein Vertrag ausl\u00e4uft, die Kasse im Minus ist oder der Preis weit ueber dem Marktwert liegt. */
export function kiAntwortAufAngebot(gameState: GameState, angebot: AuslandsAngebotRecord, eintrag: RosterEntry): "annehmen" | "ablehnen" {
  const urteil = kiUrteil(gameState, angebot, eintrag);
  if (typeof urteil !== "number") return urteil;
  return angebot.betrag >= urteil ? "annehmen" : "ablehnen";
}

/** Die KI-Regel hinter `kiAntwortAufAngebot`: sofort entschieden, oder der Betrag, ab dem sie annimmt. */
function kiUrteil(gameState: GameState, angebot: AuslandsAngebotRecord, eintrag: RosterEntry): "annehmen" | "ablehnen" | number {
  // KI_MARKT_LISTE: Obergrenze fuer Verkaeufe aus der Liste.
  if (!listenVerkaufFrei(gameState, angebot.teamId, eintrag.playerId)) return "ablehnen";
  // HALTEFRIST: ein frischer Zugang geht nur bei Geldnot, Haendlern, Fehlkauf oder einem sehr guten Angebot.
  if (haltefristSperrt(gameState, angebot.teamId, eintrag.playerId, angebot.betrag)) return "ablehnen";
  // KLUB_HALTUNG: wer Geld hat, gibt seine Leistungstraeger nicht weiter weg (`klub-haltung.ts`).
  if (haltungHaelt(gameState, angebot.teamId, eintrag.playerId)) return "ablehnen";
  // Eine KI verkauft für ein Menschen-Team keinen frisch Vertragslosen zum gedeckelten Preis.
  if (vertragslosHoechstpreis(gameState, { teamId: angebot.teamId, playerId: eintrag.playerId }) != null) return "ablehnen";
  const mw = mwFunktion(gameState);
  const kader = gameState.rosters.filter((r) => r.teamId === angebot.teamId).map((r) => mw(r.playerId) ?? 0).sort((a, b) => b - a);
  const rang = kader.filter((wert) => wert > angebot.mw).length + 1;
  const team = gameState.teams.find((t) => t.teamId === angebot.teamId);
  // AUSLAND_PREIS_GLEICH: der Verkaeufer rechnet wie gegenueber einem Liga-Klub (Mindestkader, Aufschlag fuer Leistungstraeger).
  const gleich = auslandPreisGleichFuer(gameState) === "neu" ? ligaForderung(gameState, angebot.teamId, eintrag, rang) : null;
  if (gleich === "gesperrt") return "ablehnen";
  // Wer sonst abloesefrei ginge oder wen die Kasse braucht, wird immer abgegeben; alle anderen nur, wenn sich der Ersatz lohnt.
  // ERST_VERLAENGERN: einen auslaufenden Leistungstraeger gibt der Klub vor seiner eigenen Entscheidung nicht unter Marktwert her.
  // VERLAENGERN_VOR_VERKAUF: erst die Frage nach dem Vertrag (`frageVorDemVerkauf`), verkauft wird nur bei Nein oder fehlendem Geld und nie unter der Untergrenze.
  if (eintrag.contractLength <= 1 && angebot.fenster !== "wechsel") {
    const erstFragen = verlaengernVorVerkaufFuer(gameState) === "neu";
    if ((erstFragen || angebot.betrag < angebot.mw) && klubHaeltVorerstFest(gameState, angebot.teamId, eintrag, rang)) return "ablehnen";
    return erstFragen ? preisUntergrenze(gameState, angebot, eintrag) : "annehmen";
  }
  if ((team?.cash ?? 0) < 0) return "annehmen";
  if (!kiErsatzLohnt(gameState, angebot.teamId, angebot.playerId, angebot.betrag)) return "ablehnen";
  // KLUB_PHILOSOPHIE: wer die Linie traegt, geht auch ins Ausland nur mit deutlichem Aufpreis.
  const traeger = istLinienTraeger(gameState, angebot.teamId, eintrag.playerId) || istTalentKern(gameState, angebot.teamId, eintrag.playerId);
  const boden = handelsUntergrenze(gameState, angebot.teamId, eintrag.playerId);
  if (rang > 6 && gleich == null && !traeger) return boden ?? "annehmen";
  const basis = (angebot.preisRegel === "neu" ? auslandsKiAnnahmeSchwelle(angebot.mw, vkWegAktivFuer(gameState)) : 1.4 * angebot.mw) * vertragsLageFaktor(gameState, eintrag);
  // VERKAEUFER_WICHTIGKEIT: auch gegen das Ausland haelt der Klub wichtige Spieler fester, gedeckelt, damit ein hohes (nachgelegtes) Gebot sie noch bekommt.
  const faktor = verkaeuferWichtigkeitAktivFuer(gameState) && !istGelistet(gameState, angebot.teamId, eintrag.id) ? (wichtigkeitFuer(gameState, { verkaeuferTeamId: angebot.teamId, playerId: eintrag.playerId, willAbgeben: istFreigegeben(gameState, eintrag) })?.faktor ?? 1) : 1;
  let schwelle = basis * Math.min(WICHTIGKEIT.auslandFaktorMax, Math.max(1, faktor));
  if (traeger) schwelle *= PHILOSOPHIE.auslandSchutz;
  // KI_MARKT_LISTE: wer selbst anbietet, verlangt auch vom Ausland hoechstens seinen Preis (abzueglich der Abwaegung).
  const preisschild = ausgeschriebenerPreis(gameState, angebot.teamId, eintrag.playerId);
  if (preisschild != null && kiMarktListeAktivFuer(gameState)) schwelle = Math.min(schwelle, listenAnnahmeAb(gameState, angebot.teamId, eintrag.playerId, preisschild));
  // Nie leichter zu haben als bisher, mit der Regel aber auch nie billiger als in der Liga; ueber die Obergrenze verlangt keiner.
  if (gleich != null) schwelle = begrenzeForderung(gameState, Math.max(schwelle, gleich), angebot.mw);
  // LIGA-ANSEHEN: seine Besten gibt ein Klub erst fuer mehr ab; wer gelistet oder freigegeben ist, bleibt beim bisherigen Preis. Die Forderungs-Obergrenze gilt weiter.
  const halten = ligaAnsehenHalten(gameState);
  if (halten > 1 && preisschild == null && !istFreigegeben(gameState, eintrag)) schwelle = Math.max(schwelle, begrenzeForderung(gameState, schwelle * halten, angebot.mw));
  // HANDELSKLUB: nie unter Einstand plus Gewinn.
  return Math.max(schwelle, boden ?? 0);
}

/**
 * VERLAENGERN_VOR_VERKAUF: weniger als den Verkaufswert seiner Vertragslage (Marktwert mal Vertragslage, `docs/regeln/normal-preis.md`) nimmt die KI
 * fuer einen auslaufenden Spieler nicht. Wer ihn selbst billiger auf die Liste gesetzt hat, bleibt bei seinem Preis.
 */
function preisUntergrenze(gameState: GameState, angebot: AuslandsAngebotRecord, eintrag: RosterEntry): number {
  const wert = runde((mwFunktion(gameState)(eintrag.playerId) ?? angebot.mw) * vertragsLageFaktor(gameState, eintrag));
  const preisschild = ausgeschriebenerPreis(gameState, angebot.teamId, eintrag.playerId);
  if (preisschild == null || !kiMarktListeAktivFuer(gameState)) return wert;
  return Math.min(wert, listenAnnahmeAb(gameState, angebot.teamId, eintrag.playerId, preisschild));
}

/**
 * AUSLAND_PREIS_GLEICH: was derselbe Klub fuer diesen Spieler von einem Liga-Klub verlangt (`verkaeuferPreis`, eine Preisrechnung).
 * `"gesperrt"` = in der Liga gaebe er ihn auch nicht her (Mindestkader, Sperre). `null` = kein Aufschlag: ueberzaehlig, gelistet,
 * zur Abgabe freigegeben oder weder Stammkraft noch unter den besten sechs.
 */
function ligaForderung(gameState: GameState, teamId: string, eintrag: RosterEntry, rang: number): number | "gesperrt" | null {
  const preis = verkaeuferPreis(gameState, teamId, eintrag.playerId, null, null, null, false, verkaeuferWichtigkeitAktivFuer(gameState));
  if (!preis.ok) return preis.grund === "vertrag_endet" || preis.grund === "kein_preis" ? null : "gesperrt";
  if (istGelistet(gameState, teamId, eintrag.id) || istFreigegeben(gameState, eintrag)) return null;
  return istStammStufe(rang, preis.wichtigkeit?.stufe) ? preis.richtpreis : null;
}

function istStammStufe(rang: number, stufe: string | undefined): boolean {
  return rang <= 6 || stufe === "leistungstraeger" || stufe === "stamm";
}

const stammSicht = new WeakMap<GameState, Map<string, boolean>>();

/** Stammspieler bei uns (Stempel `auslandPreisGleich`): Stammkraft, Leistungstraeger oder unter den besten sechs; nicht gelistet, nicht freigegeben. */
function istStammBeiUns(gameState: GameState, playerId: string): boolean {
  if (auslandPreisGleichFuer(gameState) !== "neu") return false;
  let sicht = stammSicht.get(gameState);
  if (!sicht) stammSicht.set(gameState, (sicht = new Map()));
  let stamm = sicht.get(playerId);
  if (stamm === undefined) {
    const eintrag = gameState.rosters.find((r) => r.playerId === playerId);
    if (!eintrag || istGelistet(gameState, eintrag.teamId, eintrag.id) || istFreigegeben(gameState, eintrag)) stamm = false;
    else {
      const mw = mwFunktion(gameState);
      const eigen = mw(playerId) ?? 0;
      const rang = gameState.rosters.filter((r) => r.teamId === eintrag.teamId && (mw(r.playerId) ?? 0) > eigen).length + 1;
      stamm = istStammStufe(rang, verkaeuferWichtigkeitAktivFuer(gameState) ? wichtigkeitFuer(gameState, { verkaeuferTeamId: eintrag.teamId, playerId })?.stufe : undefined);
    }
    sicht.set(playerId, stamm);
  }
  return stamm;
}

/** Braucht dieser Klub den Stammspieler (er kaeme in seine besten sechs)? Nur dann gilt das hoehere Hoechstgebot. Die Kasse prueft `pruefeKauf`. */
function stammGebot(gameState: GameState, klub: SchattenTeam | undefined, playerId: string, mw: number, mwVon: (id: string) => number | undefined = mwFunktion(gameState)): boolean {
  if (!klub || !istStammBeiUns(gameState, playerId)) return false;
  return lueckenNutzen(klub.spieler.map((v) => mwVon(v.p) ?? 0), mw) > 0;
}

type KlubKontext = {
  /** NORMALPREIS: Faktor der Vertragslage (1 = voll). */
  lage: number;
  team: SchattenTeam;
  stamm: SchattenTeamStamm;
  /** Plan-Einnahmen fuer die Gehaltsgrenze (`auslandsPlanEinnahmen`). */
  einnahmenPlan: number | undefined;
  /** Was DIESER Klub ueber den Marktwert weiss (`fremde-werte.ts`). */
  mw: number;
  /** Der echte Marktwert (den wir sehen): Grundlage des Hoechstgebots (Stempel `auslandsMarktpreis`). */
  echtMw: number;
  gameState: GameState;
  /** Unser Verkaufswert (nur der alte Preisweg rechnet von ihm aus). */
  vk: number;
  mwVon: (id: string) => number | undefined;
  unserBestes6: number;
  bremse: ReturnType<typeof schattenBremseFuer>;
  preisNeu: boolean;
  vkWeg: boolean;
  /** Stempel `auslandMarkt`: Kauf nach Rolle und Gehalt, das der Spieler annimmt (`angebotsGehaltFuerKlub`). */
  markt: boolean;
  gehalt: number | undefined;
  spielerId: string;
  /** Stempel `kiDirektAusland`: wer es bezahlen kann, faengt nicht unter diesem Vielfachen des Marktwerts an (0 = keine Untergrenze). */
  preisBodenMw: number;
};

/**
 * GEHALT BEIM WECHSEL ins Ausland (Stempel `auslandMarkt`): normale Gehaltsforderung mal Lohnfaktor des Landes, mindestens so viel mehr als heute,
 * dass der Spieler geht. `undefined` = Regel aus (dann gilt die uebliche Auslandsformel). Eine Stelle fuer Welle, Transferliste und Vermittler.
 */
function angebotsGehaltFuerKlub(e: { markt: boolean; forderung: number; k: SchattenTeam["k"]; gehaltJetzt: number; ausnahme: ReturnType<typeof wechselAusnahmeAusSpielstand> }): number | undefined {
  if (!e.markt) return undefined;
  return runde(angebotsGehaltBeimWechsel({ ueblich: e.forderung * lohnFaktorLand(e.k, landLohnWirkt()), gehaltJetzt: e.gehaltJetzt, ausnahme: e.ausnahme }));
}

/** Wie `angebotsGehaltFuerKlub`, mit Forderung und Ausnahme aus dem Spielstand (Vermittler): einmal je Spieler gerechnet, dann je Land. */
export function angebotsGehaltJeLand(gameState: GameState, spieler: GameState["players"][number], eintrag: RosterEntry): (k: SchattenTeam["k"]) => number | undefined {
  if (!auslandMarktAktivFuer(gameState)) return () => undefined;
  const ausnahme = wechselAusnahmeAusSpielstand(gameState, { playerId: spieler.id, teamId: eintrag.teamId, gehaltJetzt: eintrag.salary, mw: marktwertFuer(gameState, spieler), gebuchteSpieltage: gebuchteSpieltage(gameState) });
  const forderung = normaleGehaltsForderung(gameState, spieler);
  return (k) => angebotsGehaltFuerKlub({ markt: true, forderung, k, gehaltJetzt: eintrag.salary, ausnahme });
}

function angebotsGehaltAusSpielstand(gameState: GameState, spieler: GameState["players"][number], eintrag: RosterEntry, k: SchattenTeam["k"]): number | undefined {
  return angebotsGehaltJeLand(gameState, spieler, eintrag)(k);
}

/**
 * GEHALTSGRENZE der Auslandsklubs: dieselbe Grundlage wie beim Saisonwechsel-Handel (Stempel `auslandBuchung`: Sponsor-Topf, "alt" = freie Formel).
 * Rahmt sich selbst in `mitLohnKlassen` (die Topf-Rechnung haengt an dessen Schaltern). Rein.
 */
export function auslandsPlanEinnahmen(gameState: GameState): ReadonlyMap<string, number> {
  const welt = gameState.schattenWelt;
  if (!welt) return new Map();
  const stammVon = new Map(stammDerWelt(SCHATTEN_STAMM, welt).map((s) => [s.id, s] as const));
  return mitLohnKlassen(gameState, () => auslandsEinnahmen({ teams: welt.teams, stammVon, faktor: 1, topfAlt: welt.topf, modus: auslandBuchungFuer(gameState), ligageld: welt.ligageld ? {} : null }).plan);
}

function kaufPruefung(e: KlubKontext, preis: number) {
  return pruefeKauf({ team: e.team, stamm: e.stamm, einnahmenPlan: e.einnahmenPlan, mw: e.mw, preis, mwVon: e.mwVon, unserBestes6: e.unserBestes6, bremse: e.bremse, markt: e.markt, gehalt: e.gehalt, spielerId: e.spielerId });
}

/** Was dieser Klub von sich aus fuer den Spieler zahlt; `null`, wenn Kasse, Kader, Passung oder Gehalt nicht reichen. */
function klubSchaetzung(e: KlubKontext): { betrag: number; luecke?: number; breite: boolean } | null {
  let betrag: number;
  let luecke: number | undefined;
  let breite = false;
  if (!e.preisNeu) {
    betrag = runde(e.vk * AUSLAND_PREIS_AUFSCHLAG[e.team.k]);
    if (!kaufPruefung(e, betrag).ok) return null;
  } else {
    // Preis dynamisch aus MW, Spanne und Luecke (Stempel auslandsPreis): erst mit dem Grundpreis pruefen (wer geht fuer ihn?), dann mit dem vollen.
    const sicht = bereiteKaeufer({ team: e.team, stamm: e.stamm, mwVon: e.mwVon, unserBestes6: e.unserBestes6, bremse: e.bremse, einnahmenPlan: e.einnahmenPlan, markt: e.markt });
    const grundPreis = runde(auslandsPreisFuerSpieler(e.mw, e.team.k, 0, e.vkWeg));
    const grund = pruefeKaufMitSicht(sicht, e.mw, grundPreis, e.gehalt, e.spielerId);
    if (!grund.ok) return null;
    const rest = sicht.aufsteigend.filter((v) => v.p !== grund.ersetzt).map((v) => v.mw);
    // Aufschlag nur fuer einen Stammspieler; fuer die Breite zahlt der Klub den Grundpreis.
    breite = e.markt && kaufRolle(rest, e.mw, gmRollen(gmVonKlub(e.team)).breiteUnter) === "breite";
    luecke = breite ? 0 : lueckenNutzen(rest, e.mw);
    const voll = runde(auslandsPreisFuerSpieler(e.mw, e.team.k, luecke, e.vkWeg));
    betrag = voll > grundPreis && pruefeKaufMitSicht(sicht, e.mw, voll, e.gehalt, e.spielerId).ok ? voll : grundPreis;
    if (betrag === grundPreis) luecke = 0;
  }
  // Mutig (Stempel `kiDirektAusland`): wer es bezahlen kann, faengt ueber dem Marktwert an.
  const boden = runde(e.mw * e.preisBodenMw);
  if (boden > betrag && kaufPruefung(e, boden).ok) betrag = boden;
  // GM (Stempel `auslandsGm`): der Mutige legt etwas drauf, der Vorsichtige bietet knapper; bezahlen muss er es koennen.
  const mut = gmMut(e.team);
  if (mut !== 0) {
    const mitMut = runde(betrag * (1 + GM_MUT.angebot * mut));
    if (kaufPruefung(e, mitMut).ok) betrag = mitMut;
  }
  // NORMALPREIS: laeuft der Vertrag aus, zahlt auch das Ausland nur, was die Vertragslage hergibt.
  if (e.lage < 1) betrag = runde(betrag * e.lage);
  return { betrag: begrenztesGebot(e.gameState, betrag, { mw: e.echtMw, luecke, lage: e.lage, stamm: stammGebot(e.gameState, e.team, e.spielerId, e.echtMw, e.mwVon) }), luecke, breite };
}

/**
 * Preis eines Klubs bei einer Vorgabe des Verkaeufers (Wunschpreis der Transferliste, Spanne des Vermittlers). Kann er den hoeheren Wunsch
 * nicht bezahlen, bleibt es bei seiner Schaetzung; `null` = kein Gebot.
 */
function klubGebot(e: KlubKontext, eigen: number, vorgabe: (eigen: number) => number | null): number | null {
  const gebot = vorgabe(eigen);
  if (gebot == null || gebot === eigen) return gebot;
  if (kaufPruefung(e, gebot).ok) return gebot;
  return gebot < eigen ? null : eigen;
}

export type AuslandsKaeufer = { klubId: string; name: string; preis: number; /** Nur fuer die Kaderbreite (nicht unter die besten sechs). */ breite: boolean };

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
    const stammVon = new Map(stammDerWelt(SCHATTEN_STAMM, welt).map((s) => [s.id, s] as const));
    const markt = auslandMarktAktivFuer(gameState);
    const fremd = fremdeWerte(mwVon);
    const plan = auslandsPlanEinnahmen(gameState);
    const rahmen = { mwVon, unserBestes6: unserBestes6Von(gameState), bremse: schattenBremseFuer(gameState), preisNeu: auslandsPreisFuer(gameState) === "neu", vkWeg: vkWegAktivFuer(gameState), markt, preisBodenMw: auslandsBietRegeln(gameState).preisBodenMw };
    for (const ziel of ziele) {
      const eintrag = gameState.rosters.find((r) => r.playerId === ziel.playerId);
      const spieler = gameState.players.find((p) => p.id === ziel.playerId);
      if (!eintrag || !spieler || vorvertragZugesagt(gameState, spieler.id) || istUnverkaeuflich(gameState, spieler.id) || istFrischVerlaengert(gameState, spieler.id)) continue;
      const vk = buildExpectedSellValueForRosterEntry(gameState, spieler, eintrag)?.grossSalePrice ?? 0;
      const liste: AuslandsKaeufer[] = [];
      for (const team of welt.teams) {
        const stamm = stammVon.get(team.id);
        if (!stamm) continue;
        const gehalt = angebotsGehaltAusSpielstand(gameState, spieler, eintrag, team.k);
        const klub: KlubKontext = { ...rahmen, team, stamm, einnahmenPlan: plan.get(team.id), mw: fremd(team.id, spieler.id) ?? marktwertFuer(gameState, spieler), echtMw: marktwertFuer(gameState, spieler), gameState, vk, gehalt, spielerId: spieler.id, lage: vertragsLageFaktor(gameState, eintrag) };
        const schaetzung = klubSchaetzung(klub);
        if (!schaetzung) continue;
        // Der Vermittler verkauft in seiner Spanne: wer mehr schaetzt, zahlt ihr oberes Ende; wer deutlich darunter liegt, nimmt ihn nicht.
        const gebot = klubGebot(klub, schaetzung.betrag, (eigen) => (eigen * AUSLAND_LISTE_MITGEHEN < ziel.preisMin ? null : runde(Math.min(ziel.preisMax, Math.max(ziel.preisMin, eigen)))));
        const preis = gebot == null ? null : begrenztesGebot(gameState, gebot, { mw: klub.echtMw, luecke: schaetzung.luecke, lage: klub.lage });
        if (preis == null || preis > ziel.preisMax || preis < ziel.preisMin - 0.05) continue;
        liste.push({ klubId: team.id, name: stamm.name, preis, breite: Boolean(schaetzung.breite) });
      }
      liste.sort((a, b) => b.preis - a.preis || (a.klubId < b.klubId ? -1 : 1));
      if (liste.length > 0) ergebnis.set(ziel.playerId, liste);
    }
    return ergebnis;
  });
}

/**
 * VERKAUFSWEGE: Chance je Spieler, bis zum naechsten Fenster einen Kaeufer zu finden, aus der echten Kaeufersuche (unsere Ligen und Ausland,
 * Bedarf und Geld). EINE Stelle fuer Anzeige und Buchung. Rein; ohne Verkaufswert kein Eintrag.
 */
export function verkaufsChancen(gameState: GameState, playerIds: readonly string[]): Map<string, VerkaufsChance> {
  const ergebnis = new Map<string, VerkaufsChance>();
  const ziele: Array<{ playerId: string; preisMin: number; preisMax: number; vw: number; gehalt: number; alter: number | null }> = [];
  for (const playerId of playerIds) {
    const eintrag = gameState.rosters.find((r) => r.playerId === playerId);
    const spieler = gameState.players.find((p) => p.id === playerId);
    if (!eintrag || !spieler) continue;
    const vw = abloeseFuer(gameState, spieler, eintrag, { ohneStempel: true })?.richtpreis;
    if (vw == null || !(vw > 0)) continue;
    ziele.push({ playerId, vw, preisMin: runde(vw * VERMITTLER_VW_SCHAETZUNG), preisMax: runde(vw * VERMITTLER_VW_MAX), gehalt: eintrag.salary ?? 0, alter: alterVonSpieler(gameState, playerId) });
  }
  if (ziele.length === 0) return ergebnis;
  const spielerVon = new Map(gameState.players.map((p) => [p.id, p] as const));
  const mwAlle = gameState.rosters.map((r) => marktwertFuer(gameState, spielerVon.get(r.playerId))).sort((a, b) => b - a);
  const starAb = mwAlle[Math.max(0, Math.floor(GEFRAGT_MW_ANTEIL * mwAlle.length) - 1)] ?? Infinity;
  const liga = vermittlerKaeufer(gameState, ziele);
  const ausland = sucheAuslandsKaeufer(gameState, ziele);
  for (const ziel of ziele) {
    const dort = ausland.get(ziel.playerId) ?? [];
    const auslandBreite = dort.filter((k) => k.breite).length;
    ergebnis.set(
      ziel.playerId,
      verkaufsChanceAus({
        nachfrage: { liga: liga.get(ziel.playerId)?.length ?? 0, auslandStamm: dort.length - auslandBreite, auslandBreite },
        alter: ziel.alter,
        gehalt: ziel.gehalt,
        verkaufswert: ziel.vw,
        star: marktwertFuer(gameState, spielerVon.get(ziel.playerId)) >= starAb,
      }),
    );
  }
  return ergebnis;
}

/** VERKAUFSWEGE: Preisrahmen fuer ein Angebot auf die Transferliste. */
export function listenRahmen(gameState: GameState, eintrag: RosterEntry, spieler: Player, gefragt: boolean): { min: number; max: number } | null {
  const vw = abloeseFuer(gameState, spieler, eintrag, { ohneStempel: true })?.richtpreis;
  if (vw == null || !(vw > 0)) return null;
  // ZU_HABEN: ein frisches Schnäppchen lässt sich auch nicht über die Liste mit Gewinn weitergeben.
  const deckel = (betrag: number) => hoechstensKaufpreis(gameState, eintrag.teamId, eintrag.playerId, betrag);
  return { min: deckel(runde(vw * LISTE_VW_MIN)), max: deckel(runde(vw * (gefragt ? LISTE_VW_MAX_GEFRAGT : LISTE_VW_MAX))) };
}

/** Der Angebotsdatensatz der Bedarfsrunde. */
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
    betrag: hoechstensKaufpreis(a.gameState, a.eintrag.teamId, a.eintrag.playerId, a.betrag),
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
function bedarfsAngebote(gameState: GameState, welle: readonly AuslandsAngebotRecord[], fenster: "wechsel" | undefined, deckel: AuslandsDeckel, ohneKlubs: ReadonlySet<string>, an?: AuslandsRunde["an"], hoechstens = Number.POSITIVE_INFINITY): AuslandsAngebotRecord[] {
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
  const stammVon = new Map(stammDerWelt(SCHATTEN_STAMM, welt).map((s) => [s.id, s] as const));
  const spielerVon = new Map(gameState.players.map((p) => [p.id, p] as const));
  const klubs = new Map(welt.teams.map((t) => [t.id, t] as const));
  const vormerken = (a: AuslandsAngebotRecord) => {
    const t = klubs.get(a.kaeuferId);
    // Was schon mit der Einigung bezahlt ist (`transferGeldSofort`), steht nicht mehr in der Kasse und zählt nicht ein zweites Mal.
    if (t) klubs.set(t.id, { ...t, kasse: runde(t.kasse - (a.betrag - vorabOffen(gameState, "ausland", a.id))), spieler: [...t.spieler, { p: a.playerId, g: a.gehaltDort, e: a.vertragsEnde }] });
  };
  const offen = [...auslandsAngebote(gameState), ...welle].filter((a) => a.status === "offen" || a.status === "angenommen");
  offen.forEach(vormerken);

  const angefragt = new Set([...auslandsAngebote(gameState), ...welle].map((a) => a.playerId));
  const angeboteJeTeam = new Map(deckel.angeboteJeTeam);
  const zusagen = new Map<string, number>();
  for (const a of welle.filter((x) => !x.verkaufsweg)) angeboteJeTeam.set(a.teamId, (angeboteJeTeam.get(a.teamId) ?? 0) + 1);
  for (const a of offen.filter((x) => welle.includes(x))) zusagen.set(a.teamId, (zusagen.get(a.teamId) ?? 0) + 1);
  const kaderGroesse = new Map<string, number>();
  for (const r of gameState.rosters) kaderGroesse.set(r.teamId, (kaderGroesse.get(r.teamId) ?? 0) + 1);
  const eintragVon = new Map(gameState.rosters.map((r) => [r.playerId, r] as const));
  const schutz = stammSchutz(
    gameState.rosters.map((r) => ({ teamId: r.teamId, playerId: r.playerId, mw: marktwertFuer(gameState, spielerVon.get(r.playerId)) })),
    offen,
  );
  const amWechsel = kaderAmWechselAktiv(gameState);
  const verfuegbar = (e: RosterEntry) =>
    (!an || an === "alle" || (an === "menschen") === entscheidetMensch(gameState, e.teamId)) &&
    !(an && handschlagFuer(gameState, e.playerId)) &&
    schutz.frei(e.teamId, e.playerId) &&
    !angefragt.has(e.playerId) &&
    (angeboteJeTeam.get(e.teamId) ?? 0) < regeln.angeboteJeTeam &&
    (deckel.jeTeam.get(e.teamId) ?? 0) < regeln.verkaufJeTeam &&
    // KADER_AM_WECHSEL: dann prueft `verkaufSperrtKader` allein (auf den Kader am Wechseltag, Menschen nie).
    (amWechsel || (kaderGroesse.get(e.teamId) ?? 0) - (zusagen.get(e.teamId) ?? 0) - 1 >= regeln.kaderMinNachVerkauf) &&
    !verkaufSperrtKader(gameState, e.teamId, (kaderGroesse.get(e.teamId) ?? 0) - (zusagen.get(e.teamId) ?? 0)) &&
    !vorvertragZugesagt(gameState, e.playerId) &&
    !istUnverkaeuflich(gameState, e.playerId) &&
    !istFrischVerlaengert(gameState, e.playerId) &&
    // Auslaufende Vertraege im offenen Vorvertragsfenster gehen nur ueber den Vorvertrag (keine Abloese).
    !(e.contractLength === 1 && vorvertragFensterOffen(gameState)) &&
    !(matchdayId && getPlayerAvailabilityView(gameState, e.playerId, e.teamId, matchdayId).isUnavailable);

  const bild = fremdeBilder(gameState);
  const plan = auslandsPlanEinnahmen(gameState);
  const neu: AuslandsAngebotRecord[] = [];
  bedarfsRunde({
    teams: [...klubs.values()].filter((t) => !ohneKlubs.has(t.id)),
    bild,
    ziele: gameState.rosters.map((r) => r.playerId),
    aktuell: (klubId) => klubs.get(klubId)!,
    versuche: (team, spielerId, bedarf) => {
      const eintrag = eintragVon.get(spielerId);
      const spieler = spielerVon.get(spielerId);
      const stamm = stammVon.get(team.id);
      if (neu.length >= hoechstens || !eintrag || !spieler || !stamm || !verfuegbar(eintrag)) return false;
      // Ein Jugendplatz ist kein Stammplatz: unsere besten sechs eines Teams holt sich keiner als Talent.
      if (bedarf.art === "talent" && schutz.istStamm(spielerId)) return false;
      const mw = marktwertFuer(gameState, spieler);
      const gesehen = bild(team.id, spielerId)?.mw ?? mw;
      const vkEintrag = buildExpectedSellValueForRosterEntry(gameState, spieler, eintrag);
      const vk = vkEintrag?.grossSalePrice;
      if (vk == null || !(vk > 0)) return false;
      const ausnahme = wechselAusnahmeAusSpielstand(gameState, { playerId: spielerId, teamId: eintrag.teamId, gehaltJetzt: eintrag.salary, mw, gebuchteSpieltage: gebucht });
      const gehalt = angebotsGehaltFuerKlub({ markt: true, forderung: normaleGehaltsForderung(gameState, spieler), k: team.k, gehaltJetzt: eintrag.salary, ausnahme })!;
      const sicht = bereiteKaeufer({ team, stamm, mwVon, unserBestes6: bezug, bremse, einnahmenPlan: plan.get(team.id), markt: true });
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
      const lage = vertragsLageFaktor(gameState, eintrag);
      betrag = begrenztesGebot(gameState, runde(betrag * lage), { mw, luecke, lage, stamm: stammGebot(gameState, team, spielerId, mw, mwVon) });
      if (!(betrag > 0)) return false;
      const angebot = baueAngebot({ gameState, fenster, eintrag, mw, kaeuferId: team.id, betrag, vk, restgehalt: runde(vkEintrag?.buyoutCost ?? 0), luecke, gehalt, vertragsEnde: saison + laufzeitFuerKlub(rng, { spielerId, kader: team.spieler, saison, mw: (id) => mwVon(id) ?? 0 }), bedarf });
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
 * MARKTRUNDE (28.12., Chris: „die Regeln gelten für alle, auch im Ausland“; `lib/ai/ki-markt-runde.ts`): eine Welle je Runde statt nur am
 * Saisonwechsel. `klubAnteil`: so viele der Auslandsklubs mit Geld rechnen in diesem Schritt (Rechenlast), `welleMax`: so viele Angebote
 * entstehen höchstens. Die Deckel je Team zählen über alle Runden zusammen (Fenster "wechsel").
 */
export type AuslandsRunde = { schritt: string; an: "menschen" | "alle" | "ki"; welleMax: number; klubAnteil: number };

/**
 * HANDSCHLAG RESERVIERT: der Klub, wie er nach seinen noch nicht vollzogenen Geschäften dasteht (Geld, das noch nicht gezahlt ist, und
 * Kaderplatz). `status`: welche Angebote gebunden sind.
 */
function mitReserviert(gameState: GameState, klub: SchattenTeam, status: ReadonlySet<string>, ohne?: string): SchattenTeam {
  const gebunden = auslandsAngebote(gameState).filter((a) => a.kaeuferId === klub.id && a.id !== ohne && status.has(a.status) && !klub.spieler.some((v) => v.p === a.playerId));
  if (gebunden.length === 0) return klub;
  return {
    ...klub,
    kasse: runde(klub.kasse - gebunden.reduce((summe, a) => summe + Math.max(0, a.betrag - vorabOffen(gameState, "ausland", a.id)), 0)),
    spieler: [...klub.spieler, ...gebunden.map((a) => ({ p: a.playerId, g: a.gehaltDort, e: a.vertragsEnde }))],
  };
}

const ZUGESAGT: ReadonlySet<string> = new Set(["angenommen"]);
const GEBUNDEN: ReadonlySet<string> = new Set(["offen", "angenommen"]);

/**
 * Erzeugt die Welle dieses Spieltags (nur wenn eine faellig ist). Rein und deterministisch aus Spielstand und Saatwert. KI-Teams antworten
 * sofort; Menschen bekommen ein offenes Angebot.
 */
export function erzeugeAuslandsAngebote(gameState: GameState, fenster?: "wechsel", marktRunde?: AuslandsRunde): WellenErgebnis {
  return mitLohnKlassen(gameState, () => erzeugeAuslandsAngeboteRoh(gameState, fenster, marktRunde));
}

function erzeugeAuslandsAngeboteRoh(gameState: GameState, fenster?: "wechsel", marktRunde?: AuslandsRunde): WellenErgebnis {
  const keine: WellenErgebnis = { gameState, neu: [] };
  const welt = gameState.schattenWelt;
  if (!welt || !auslandsAngeboteWirken(gameState)) return keine;
  const markt = auslandMarktAktivFuer(gameState);
  const gebucht = gebuchteSpieltage(gameState);
  const liste = gelisteteFuerAusland(gameState, (teamId) => entscheidetMensch(gameState, teamId));
  // Marktrunden: die Liste zaehlt nur fuer Menschen (ihre Chance zu rechnen ist teuer); KI-Spieler stehen wie alle anderen am Markt.
  const menschenSpieler = marktRunde ? new Set(gameState.rosters.filter((r) => entscheidetMensch(gameState, r.teamId)).map((r) => r.playerId)) : null;
  const alleGelistet = menschenSpieler ? new Map([...liste].filter(([playerId]) => menschenSpieler.has(playerId))) : liste;
  // VERKAUFSWEGE: auf die Liste meldet sich nur, wessen Wurf unter der gezeigten Chance liegt; die uebrigen stehen wie alle anderen am Markt.
  const wege = verkaufsWegeAktivFuer(gameState);
  const chancen = wege && alleGelistet.size > 0 ? verkaufsChancen(gameState, [...alleGelistet.keys()]) : null;
  const gelistet = chancen
    ? new Map([...alleGelistet].filter(([playerId]) => {
        const chance = chancen.get(playerId);
        return chance != null && listeFindet(gameState, playerId, chance);
      }))
    : alleGelistet;
  let nurListe = false;
  if (fenster === "wechsel") {
    // Stempel `auslandMarkt`: eine Welle im Fenster zum Saisonwechsel.
    const schonGerechnet = auslandsAngebote(gameState).some((a) => (marktRunde ? a.marktRunde === marktRunde.schritt : a.fenster === "wechsel"));
    if (!markt || !istWechselFensterOffen(gameState) || schonGerechnet) return keine;
  } else {
    if ((gameState.gamePhase ?? "season_active") !== "season_active") return keine;
    const mitte = mittelSpieltagNummer(gameState);
    const fensterWelle = mitte != null && gebucht === mitte && istMittelFensterOffen(gameState);
    // TRANSFERLISTE: gelistete Spieler bekommen an jedem Spieltag bis zur Saisonmitte Angebote (mit `verkaufsWege` die ganze Saison), alle anderen nur an den Wellen-Tagen.
    nurListe = gebucht !== AUSLAND_WELLE_SPIELTAG && !fensterWelle;
    if (nurListe && (gelistet.size === 0 || (!wege && (mitte == null || gebucht > mitte)))) return keine;
    if (auslandsAngebote(gameState).some((a) => a.erstelltSpieltag === gebucht)) return keine;
  }

  const saison = parseSeasonNumber(gameState.season.id);
  const marke = marktRunde ? marktRunde.schritt : fenster === "wechsel" ? "w" : String(gebucht);
  const rng = zufall(saatAus(`${gameState.season.id}:auslandsangebote:${marke}:${gameState.teams.length}`));
  const mwVon = mwFunktion(gameState);
  const stammVon = new Map(stammDerWelt(SCHATTEN_STAMM, welt).map((s) => [s.id, s] as const));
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
  const vkWeg = vkWegAktivFuer(gameState);

  type Kandidat = { eintrag: RosterEntry; mw: number; schluessel: number };
  const kandidaten: Kandidat[] = [];
  for (const eintrag of gameState.rosters) {
    const spieler = spielerVon.get(eintrag.playerId);
    const spielerMw = spieler ? marktwertFuer(gameState, spieler) : 0;
    const listen = spieler ? gelistet.get(spieler.id) : undefined;
    if (!spieler || (!listen && (nurListe || spielerMw < schwelle))) continue;
    if (hatAngebot.has(spieler.id) || vorvertragZugesagt(gameState, spieler.id) || istUnverkaeuflich(gameState, spieler.id) || istFrischVerlaengert(gameState, spieler.id)) continue;
    if (marktRunde && marktRunde.an !== "alle" && (marktRunde.an === "menschen") !== entscheidetMensch(gameState, eintrag.teamId)) continue;
    // Wer schon per Handschlag vergeben ist, wird nicht mehr umworben.
    if (marktRunde && handschlagFuer(gameState, spieler.id)) continue;
    if (!listen && (deckel.angeboteJeTeam.get(eintrag.teamId) ?? 0) >= regeln.angeboteJeTeam) continue;
    if (!listen && (deckel.jeTeam.get(eintrag.teamId) ?? 0) >= regeln.verkaufJeTeam) continue;
    if (verkaufSperrtKader(gameState, eintrag.teamId, kaderGroesse.get(eintrag.teamId) ?? 0)) continue;
    if (matchdayId && getPlayerAvailabilityView(gameState, spieler.id, eintrag.teamId, matchdayId).isUnavailable) continue;
    // Gewicht: teure Spieler vor allem, auslaufende Vertraege zaehlen mehr (Efraimidis-Spirakis: Schluessel = u^(1/w)).
    const gewicht = (spielerMw / mittelMw) ** 2 * (eintrag.contractLength <= 1 ? 1.3 : 1);
    kandidaten.push({ eintrag, mw: spielerMw, schluessel: Math.log(Math.max(1e-9, rng())) / Math.max(1e-6, gewicht) });
  }
  // Gelistete zuerst, damit die Zufallswelle ihnen keinen Klub wegnimmt.
  kandidaten.sort((a, b) => Number(gelistet.has(b.eintrag.playerId)) - Number(gelistet.has(a.eintrag.playerId)) || b.schluessel - a.schluessel);

  const fremd = fremdeWerte(mwVon);
  const plan = auslandsPlanEinnahmen(gameState);
  // In der Marktrunde rechnet nur ein gezogener Teil der Klubs, die Geld haben (Rechenlast).
  const ruhend = new Set(
    marktRunde ? welt.teams.filter((t) => !(t.kasse > 0 && zufall(saatAus(`${gameState.season.id}:${marktRunde.schritt}:${t.id}`))() < marktRunde.klubAnteil)).map((t) => t.id) : [],
  );
  const benutzteKlubs = new Set<string>(ruhend);
  const neu: AuslandsAngebotRecord[] = [];
  const angeboteInWelle = new Map<string, number>();
  let aktuell = gameState;
  // MESS-HAKEN: von Claude gefuehrte Klubs bieten ihre eigene Liste (dieselben Grenzen und Kauf-Pruefungen wie die Regel), die Regel laesst sie dann aus.
  const haken = beraterHaken();
  if (haken?.auslandBietet) {
    const angeboteInWelle = new Map<string, number>();
    for (const klub of welt.teams) {
      const gebote = haken.auslandBietet(klub.id);
      if (gebote === undefined) continue;
      benutzteKlubs.add(klub.id);
      const stamm = stammVon.get(klub.id);
      if (!stamm) continue;
      for (const gebot of gebote.slice(0, 2)) {
        const eintrag = gameState.rosters.find((r) => r.playerId === gebot.playerId);
        const spieler = spielerVon.get(gebot.playerId);
        const melde = (ergebnis: string) => haken.melde?.({ art: "welle", klubId: klub.id, playerId: gebot.playerId, betrag: gebot.betrag, ergebnis });
        if (!eintrag || !spieler) { melde("spieler_nicht_in_liga"); continue; }
        if (hatAngebot.has(spieler.id) || vorvertragZugesagt(gameState, spieler.id)) { melde("schon_umworben"); continue; }
        if (verkaufSperrtKader(gameState, eintrag.teamId, kaderGroesse.get(eintrag.teamId) ?? 0)) { melde("verkaeufer_kader_zu_klein"); continue; }
        if ((deckel.angeboteJeTeam.get(eintrag.teamId) ?? 0) + (angeboteInWelle.get(eintrag.teamId) ?? 0) >= AUSLAND_MAX_ANGEBOTE_JE_TEAM) { melde("deckel_angebote_je_team"); continue; }
        if ((deckel.jeTeam.get(eintrag.teamId) ?? 0) >= AUSLAND_MAX_VERKAUF_JE_TEAM) { melde("deckel_verkaeufe_je_team"); continue; }
        const mwWert = marktwertFuer(gameState, spieler);
        const gehalt = angebotsGehaltJeLand(gameState, spieler, eintrag)(klub.k);
        const pruefung = pruefeKauf({ team: klub, stamm, einnahmenPlan: plan.get(klub.id), mw: mwWert, preis: runde(gebot.betrag), mwVon, unserBestes6: bezug, bremse, markt, gehalt, spielerId: spieler.id });
        if (!pruefung.ok) { melde(`gesperrt_${pruefung.grund}`); continue; }
        const vkEintrag = buildExpectedSellValueForRosterEntry(gameState, spieler, eintrag);
        hatAngebot.add(spieler.id);
        // Auslaufender Vertrag im offenen Fenster: auch Claude spricht den Spieler direkt an (Vorvertrag), wie die Regel.
        if (eintrag.contractLength === 1 && vorvertragFensterOffen(gameState)) {
          aktuell = legeAuslandVorvertragAn(aktuell, {
            klubId: klub.id,
            klubName: stamm.name ?? klub.id,
            playerId: spieler.id,
            mw: mwWert,
            gehalt: runde(gehaltZiel(mwWert, klub.k, spieler.id)),
            laufzeit: Math.min(laufzeitZiehen(rng), vorvertragAltersGrenzeFuer(gameState, spieler.id).maxLaufzeit),
          });
          melde("vorvertrag_angeboten");
          continue;
        }
        angeboteInWelle.set(eintrag.teamId, (angeboteInWelle.get(eintrag.teamId) ?? 0) + 1);
        neu.push({
          id: `aa:${gameState.season.id}:${gebucht}:${eintrag.playerId}`,
          seasonId: gameState.season.id,
          teamId: eintrag.teamId,
          activePlayerId: eintrag.id,
          playerId: eintrag.playerId,
          kaeuferId: klub.id,
          kontinent: klub.k,
          kaeuferName: stamm.name ?? klub.id,
          kontinentName: SCHATTEN_KONTINENTE.find((k) => k.id === klub.k)?.name ?? klub.k,
          betrag: begrenztesGebot(gameState, runde(gebot.betrag), { mw: mwWert, lage: vertragsLageFaktor(gameState, eintrag) }),
          vk: runde(vkEintrag?.grossSalePrice ?? mwWert),
          ...(preisNeu ? { preisRegel: "neu" as const, luecke: 0 } : {}),
          restgehalt: runde(vkEintrag?.buyoutCost ?? 0),
          mw: mwWert,
          gehaltDort: gehalt ?? runde(gehaltZiel(mwWert, klub.k, eintrag.playerId)),
          ...(gehalt != null ? { gehaltFest: true } : {}),
          gehaltJetzt: runde(eintrag.salary),
          vertragsEnde: saison + laufzeitFuerKlub(rng, { spielerId: eintrag.playerId, kader: klub.spieler, saison, mw: (id) => mwVon(id) ?? 0 }),
          status: "offen",
          erstelltSpieltag: gebucht,
        });
        melde("angebot_gestellt");
      }
    }
  }
  const vonClaude = neu.length;
  for (const kandidat of kandidaten) {
    const listen = gelistet.get(kandidat.eintrag.playerId);
    // Gelistete zaehlen nicht gegen die Wellen-Grenze und die Grenze je Team (gewollter Verkauf).
    if (!listen && neu.filter((a) => !a.verkaufsweg).length - vonClaude >= (marktRunde?.welleMax ?? regeln.welleMax)) break;
    if (hatAngebot.has(kandidat.eintrag.playerId)) continue;
    if (!listen && (deckel.angeboteJeTeam.get(kandidat.eintrag.teamId) ?? 0) + (angeboteInWelle.get(kandidat.eintrag.teamId) ?? 0) >= regeln.angeboteJeTeam) continue;
    const spieler = spielerVon.get(kandidat.eintrag.playerId)!;
    const vkEintrag = buildExpectedSellValueForRosterEntry(gameState, spieler, kandidat.eintrag);
    const vk = vkEintrag?.grossSalePrice;
    if (vk == null || !(vk > 0)) continue;
    let beste: { stammId: string; betrag: number; wert: number; luecke?: number; gehalt?: number } | null = null;
    // Stempel `auslandMarkt`: der Spieler entscheidet mit; nur wer ihm genug Gehalt bieten kann, bietet ueberhaupt.
    const ausnahme = markt ? wechselAusnahmeAusSpielstand(gameState, { playerId: spieler.id, teamId: kandidat.eintrag.teamId, gehaltJetzt: kandidat.eintrag.salary, mw: kandidat.mw, gebuchteSpieltage: gebucht }) : null;
    // Das Gebot enthaelt seine normale Gehaltsforderung (wie bei uns) mal Lohnfaktor des Landes, nicht die billigere Auslandsformel.
    const forderung = markt ? normaleGehaltsForderung(gameState, spieler) : 0;
    for (const klubRoh of welt.teams) {
      if (benutzteKlubs.has(klubRoh.id)) continue;
      const welt1 = marktRunde ? mitReserviert(gameState, klubRoh, GEBUNDEN) : klubRoh;
      const stamm = stammVon.get(welt1.id);
      if (!stamm) continue;
      // Was DIESER Klub ueber den Spieler weiss (`fremde-werte.ts`).
      const gesehen = fremd(welt1.id, spieler.id) ?? kandidat.mw;
      const gehalt = angebotsGehaltFuerKlub({ markt, forderung, k: welt1.k, gehaltJetzt: kandidat.eintrag.salary, ausnahme });
      const klub: KlubKontext = { team: welt1, stamm, einnahmenPlan: plan.get(welt1.id), mw: gesehen, echtMw: kandidat.mw, gameState, vk, mwVon, unserBestes6: bezug, bremse, preisNeu, vkWeg, markt, gehalt, spielerId: spieler.id, preisBodenMw: regeln.preisBodenMw, lage: vertragsLageFaktor(gameState, kandidat.eintrag) };
      const schaetzung = klubSchaetzung(klub);
      if (!schaetzung) continue;
      let { betrag, luecke } = schaetzung;
      const { breite } = schaetzung;
      if (listen) {
        // VERKAUFSWEGE: auf die Liste wird im Normalfall hoechstens der Verkaufswert geboten (ab 90 %), bei einem gefragten Spieler bis 110 %.
        const deckelung = wege ? listenRahmen(gameState, kandidat.eintrag, spieler, chancen?.get(spieler.id)?.gefragt ?? false) : null;
        const gebot = klubGebot(klub, betrag, (eigen) => {
          if (!deckelung) return gebotAufListe(eigen, listen.wunschpreis);
          const mitWunsch = gebotAufListe(Math.min(deckelung.max, Math.max(deckelung.min, eigen)), listen.wunschpreis);
          return mitWunsch == null ? null : runde(Math.min(deckelung.max, mitWunsch));
        });
        if (gebot == null) continue;
        // Auslandsmarktpreis: auch auf die Liste hoechstens der Marktwert; die Stars-Ausnahme (gefragt, bis 110 % vom Verkaufswert) bleibt.
        const starBis = deckelung && chancen?.get(spieler.id)?.gefragt ? deckelung.max : 0;
        const begrenzt = Math.max(begrenztesGebot(gameState, gebot, { mw: kandidat.mw, luecke: 0, lage: klub.lage }), Math.min(gebot, starBis));
        if (begrenzt !== betrag) [betrag, luecke] = [begrenzt, 0];
      }
      // Ein auslaufender Vertrag ist ablösefrei: ein „Angebot über 0 C“ gibt es nicht.
      if (!(betrag > 0)) continue;
      const wert = betrag * (0.9 + 0.2 * rng()) * (breite ? 0.85 : 1);
      if (!beste || wert > beste.wert) beste = { stammId: welt1.id, betrag, wert, luecke, gehalt };
    }
    if (!beste) continue;
    const kaeufer = welt.teams.find((t) => t.id === beste!.stammId)!;
    // ZWEI JA: will der Spieler dorthin nicht, gibt es kein Angebot.
    if (!spielerSagtJa(gameState, { playerId: spieler.id, teamId: kaeufer.id, gehaltNeu: beste.gehalt ?? gehaltOhneKuerzung(kandidat.eintrag) * 1.15, gehaltMarkt: kandidat.eintrag.salary })) continue;
    benutzteKlubs.add(kaeufer.id);
    // VORVERTRAG (22.12.): laeuft der Vertrag aus, spricht der Auslandsklub ab Saisonmitte den Spieler direkt an (keine Abloese, kein Klub-Gespraech).
    if (!listen && kandidat.eintrag.contractLength === 1 && vorvertragFensterOffen(gameState)) {
      aktuell = legeAuslandVorvertragAn(aktuell, {
        klubId: kaeufer.id,
        klubName: stammVon.get(kaeufer.id)?.name ?? kaeufer.id,
        playerId: kandidat.eintrag.playerId,
        mw: kandidat.mw,
        gehalt: runde(gehaltZiel(kandidat.mw, kaeufer.k, kandidat.eintrag.playerId)),
        laufzeit: Math.min(laufzeitZiehen(rng), vorvertragAltersGrenzeFuer(gameState, kandidat.eintrag.playerId).maxLaufzeit),
      });
      continue;
    }
    angeboteInWelle.set(kandidat.eintrag.teamId, (angeboteInWelle.get(kandidat.eintrag.teamId) ?? 0) + 1);
    const angebot: AuslandsAngebotRecord = {
      id: `aa:${gameState.season.id}:${marke}:${kandidat.eintrag.playerId}`,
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
      gehaltDort: beste.gehalt ?? runde(gehaltZiel(kandidat.mw, kaeufer.k, kandidat.eintrag.playerId)),
      ...(beste.gehalt != null ? { gehaltFest: true } : {}),
      ...(fenster ? { fenster } : {}),
      gehaltJetzt: runde(kandidat.eintrag.salary),
      vertragsEnde: saison + laufzeitFuerKlub(rng, { spielerId: kandidat.eintrag.playerId, kader: kaeufer.spieler, saison, mw: (id) => mwVon(id) ?? 0 }),
      status: "offen",
      erstelltSpieltag: gebucht,
      ...(listen ? { verkaufsweg: { art: "transferliste" as const, wunschpreis: listen.wunschpreis } } : {}),
    };
    neu.push(angebot);
  }
  if (neu.length === 0) return aktuell === gameState ? keine : { gameState: aktuell, neu: [] };
  // KAUF_BEDARF: an den taeglichen Listen-Spieltagen keine Bedarfsrunde; von Claude gefuehrte Klubs bieten nur ihre eigene Liste.
  const platzInRunde = marktRunde ? Math.max(0, marktRunde.welleMax - neu.filter((a) => !a.verkaufsweg).length) : Number.POSITIVE_INFINITY;
  if (kaufBedarfAktivFuer(gameState) && markt && !nurListe && platzInRunde > 0) {
    const ohne = new Set([...ruhend, ...welt.teams.filter((t) => haken?.auslandBietet?.(t.id) !== undefined).map((t) => t.id)]);
    neu.push(...bedarfsAngebote(gameState, neu, fenster, deckel, ohne, marktRunde?.an, platzInRunde));
  }
  if (marktRunde) neu.forEach((a, i) => (neu[i] = { ...a, marktRunde: marktRunde.schritt }));
  // Die Liste kennt nur die laufende Saison: vorher den Kaeufer in die Historie schreiben, sonst hiesse der alte Verkauf wieder „Freier Markt“.
  aktuell = mitZielKlubInHistorie(aktuell);
  aktuell = mitListe(aktuell, [...(aktuell.seasonState.auslandsAngebotListe ?? []).filter((a) => a.seasonId === gameState.season.id), ...neu]);

  // KI-Teams (und delegierte) antworten sofort.
  for (const angebot of neu) {
    if (entscheidetMensch(aktuell, angebot.teamId) || wartetAufVertragsfrage(aktuell, angebot)) continue;
    aktuell = kiAntwortetMitNachlegen(aktuell, angebot);
  }
  return { gameState: aktuell, neu: neu.map((a) => aktuell.seasonState.auslandsAngebotListe?.find((x) => x.id === a.id) ?? a) };
}

/** Der KI-Verkaeufer antwortet; bei Absage legt der Kaeufer nach, solange er darf. */
function kiAntwortetMitNachlegen(gameState: GameState, angebot: AuslandsAngebotRecord): GameState {
  const eintrag = gameState.rosters.find((r) => r.id === angebot.activePlayerId);
  if (!eintrag) return gameState;
  let aktuell = gameState;
  let stand = angebot;
  let antwort = kiAntwortAufAngebot(aktuell, stand, eintrag);
  while (antwort === "ablehnen") {
    const hoeher = nachgelegtesGebot(aktuell, stand);
    if (!hoeher) break;
    stand = hoeher;
    aktuell = ersetze(aktuell, stand);
    antwort = kiAntwortAufAngebot(aktuell, stand, eintrag);
  }
  return antworteIntern(aktuell, angebot.id, antwort, "ki").gameState;
}

/** VERLAENGERN_VOR_VERKAUF: ein KI-Klub antwortet auf ein Gebot fuer einen auslaufenden Vertrag erst, wenn er den Spieler gefragt hat. */
function wartetAufVertragsfrage(gameState: GameState, angebot: AuslandsAngebotRecord): boolean {
  if (angebot.fenster === "wechsel" || verlaengernVorVerkaufFuer(gameState) !== "neu" || entscheidetMensch(gameState, angebot.teamId)) return false;
  return (gameState.rosters.find((r) => r.id === angebot.activePlayerId)?.contractLength ?? 2) <= 1;
}

/**
 * ERST FRAGEN (Stempel `verlaengernVorVerkauf`): die wartenden KI-Klubs legen jetzt ihr Verlaengerungsangebot vor (derselbe Weg wie im laufenden
 * Spiel, `fuehreKiVerlaengerungenInSaisonAus`), danach antworten sie auf das Gebot. Wer diese Saison schon ein Nein hat, wird nicht neu gefragt.
 */
function frageVorDemVerkauf(input: { saveId: string; persistence: PersistenceService }): void {
  const stand = input.persistence.getSaveById(input.saveId);
  if (!stand) return;
  const gs = stand.gameState;
  const wartende = auslandsAngebote(gs).filter((a) => a.status === "offen" && wartetAufVertragsfrage(gs, a));
  if (wartende.length === 0) return;
  const nein = new Set([
    ...abgabeMerker(gs).map((f) => `${f.teamId}:${f.playerId}`),
    ...(gs.seasonState.gescheiterteVerlaengerungen ?? []).filter((f) => f.seasonId === gs.season.id).map((f) => `${f.teamId}:${f.playerId}`),
  ]);
  const fragen = new Set(wartende.filter((a) => !nein.has(`${a.teamId}:${a.playerId}`)).map((a) => a.activePlayerId));
  try {
    if (fragen.size > 0) fuehreKiVerlaengerungenInSaisonAus({ ...input, nur: fragen });
  } catch {
    // Die Angebote werden trotzdem beantwortet; ohne Antwort des Spielers gilt, was der Spielstand sagt.
  }
  const danach = input.persistence.getSaveById(input.saveId)!.gameState;
  // Wer gerade verlaengert hat, dessen Gebot ist schon entfallen (`frisch_verlaengert`); beantwortet wird nur, was noch offen ist.
  const offen = auslandsAngebote(danach).filter((a) => a.status === "offen" && wartende.some((w) => w.id === a.id));
  if (offen.length === 0) return;
  const beantwortet = offen.reduce((zustand, a) => kiAntwortetMitNachlegen(zustand, a), danach);
  input.persistence.saveSingleplayerState(input.saveId, beantwortet);
}

/** Derselbe Klub legt nach einer Absage nach, solange die Regel es erlaubt und er es bezahlen kann; sonst `null`. */
function nachgelegtesGebot(gameState: GameState, angebot: AuslandsAngebotRecord): AuslandsAngebotRecord | null {
  const regeln = auslandsBietRegeln(gameState);
  const runden = angebot.nachgebote ?? 0;
  if (runden >= regeln.nachlegenMax) return null;
  const eintrag = gameState.rosters.find((r) => r.id === angebot.activePlayerId);
  const stamm = stammGebot(gameState, gameState.schattenWelt?.teams.find((t) => t.id === angebot.kaeuferId), angebot.playerId, angebot.mw);
  let wunsch = runde(angebot.betrag * (1 + regeln.nachlegenSchritt));
  // STAMMSPIELER: wer ihn braucht und den Preis hoert, legt gleich auf die Forderung der KI (nie mehr als noetig; ueber dem Hoechstgebot bleibt es beim Schritt).
  if (stamm && eintrag && !entscheidetMensch(gameState, angebot.teamId)) {
    const forderung = kiUrteil(gameState, angebot, eintrag);
    if (typeof forderung === "number") wunsch = Math.max(wunsch, Math.ceil(forderung * 100) / 100);
  }
  // Auch nachgelegt wird nie über den Deckel fürs frische Schnäppchen (sonst holt zweimal Ablehnen den Gewinn doch).
  const betrag = hoechstensKaufpreis(gameState, angebot.teamId, angebot.playerId, begrenztesGebot(gameState, wunsch, { mw: angebot.mw, luecke: angebot.luecke, lage: eintrag ? vertragsLageFaktor(gameState, eintrag) : 1, stamm }));
  // Am Hoechstgebot angekommen: es gibt nichts nachzulegen.
  if (!(betrag > angebot.betrag)) return null;
  const hoeher: AuslandsAngebotRecord = { ...angebot, betrag, nachgebote: runden + 1 };
  return pruefeKaeuferJetzt(gameState, hoeher).ok ? hoeher : null;
}

export type AuslandsAntwortErgebnis = { ok: boolean; reason: string | null; gameState: GameState; angebot: AuslandsAngebotRecord | null };

/** Ab diesem Vielfachen seines Gehalts reizt ihn der Wechsel ins Ausland (ungemessener Startwert). */
const AUSLAND_REIZT_AB = 1.2;

/** Was der Spieler sagt, wenn ein Auslandsklub nachlegt (Stempel `kiBeobachter`); `null`, wenn er sich diese Saison schon geaeussert hat. */
function umworbenBeimNachlegen(gameState: GameState, angebot: AuslandsAngebotRecord) {
  if (!kiBeobachterAktivFuer(gameState)) return null;
  const spieler = gameState.players.find((p) => p.id === angebot.playerId);
  const saison = gameState.season.id;
  const schon =
    auslandsAngebote(gameState).some((a) => a.seasonId === saison && a.playerId === angebot.playerId && a.reaktion) ||
    (gameState.seasonState.kiNachfassen ?? []).some((e) => e.seasonId === saison && e.playerId === angebot.playerId && e.reaktion);
  if (!spieler || schon) return null;
  const { punkte, satz } = umworbenReaktion({ spieler, klub: angebot.kaeuferName, willGehen: angebot.gehaltDort >= angebot.gehaltJetzt * AUSLAND_REIZT_AB });
  return { punkte, satz };
}

function antworteIntern(gameState: GameState, angebotId: string, antwort: "annehmen" | "ablehnen", wer: "mensch" | "ki"): AuslandsAntwortErgebnis {
  const angebot = auslandsAngebote(gameState).find((a) => a.id === angebotId) ?? null;
  if (!angebot) return { ok: false, reason: "angebot_nicht_gefunden", gameState, angebot: null };
  if (angebot.status !== "offen") return { ok: false, reason: "schon_beantwortet", gameState, angebot };
  const gebucht = gebuchteSpieltage(gameState);
  if (antwort === "ablehnen") {
    // Sagt der Mensch ab, kommt derselbe Klub mit einem hoeheren Angebot wieder; fuer die Moral zaehlt dann erst die letzte Absage.
    // Nach einer Gegenforderung hat der Klub sein letztes Wort gesprochen: kein Nachlegen mehr (sonst liesse er sich hochtreiben).
    const hoeher = wer === "mensch" && angebot.gefordert == null ? nachgelegtesGebot(gameState, angebot) : null;
    const fertig: AuslandsAngebotRecord = { ...angebot, status: "abgelehnt", entschiedenSpieltag: gebucht, entscheidung: wer, ...(hoeher ? { nachgelegt: true } : {}) };
    let neuerStand = ersetze(gameState, fertig);
    if (hoeher) {
      // Wie in der Liga: sein Spieler wird umworben und zeigt, wie er das sieht (einmal je Spieler und Saison).
      const reaktion = umworbenBeimNachlegen(neuerStand, hoeher);
      const { reaktion: _alt, ...ohne } = hoeher;
      neuerStand = mitListe(neuerStand, [
        ...(neuerStand.seasonState.auslandsAngebotListe ?? []),
        { ...ohne, id: `${angebot.id.replace(/:n\d+$/, "")}:n${hoeher.nachgebote}`, erstelltSpieltag: gebucht, ...(reaktion ? { reaktion } : {}) },
      ]);
      if (reaktion) neuerStand = bucheMoral(neuerStand, [hoeher.playerId], reaktion.punkte);
    }
    return { ok: true, reason: null, gameState: neuerStand, angebot: fertig };
  }
  // Annehmen: Deckel und Kaeufer am Stand von JETZT pruefen, sonst entfaellt das Angebot (keine Geister-Zusage).
  const hindernis = auslandsAnnahmeHindernis(gameState, angebot);
  if (hindernis) {
    const fertig: AuslandsAngebotRecord = { ...angebot, status: "entfallen", entschiedenSpieltag: gebucht, entscheidung: wer, grund: hindernis };
    return { ok: false, reason: hindernis, gameState: ersetze(gameState, fertig), angebot: fertig };
  }
  const fertig: AuslandsAngebotRecord = { ...angebot, status: "angenommen", entschiedenSpieltag: gebucht, entscheidung: wer };
  return { ok: true, reason: null, gameState: ersetze(gameState, fertig), angebot: fertig };
}

/** Warum ein offenes Angebot heute nicht mehr angenommen werden kann; `null` = geht. Dieselbe Prüfung für Antwort und Postfach. */
export function auslandsAnnahmeHindernis(gameState: GameState, angebot: AuslandsAngebotRecord): string | null {
  if (istUnverkaeuflich(gameState, angebot.playerId)) return UNVERKAEUFLICH_GRUND;
  const frisch = frischVerlaengertGrund(gameState, angebot.playerId);
  if (frisch) return frisch;
  // HANDSCHLAG: der KI-Klub hat ihn schon zugesagt.
  const vergeben = handschlagFuer(gameState, angebot.playerId);
  if (vergeben && vergeben.id !== angebot.id) return "schon_verkauft";
  const erlaubt = angebot.verkaufsweg ? { ok: true as const } : deckelErlaubt(gameState, auslandsDeckel(gameState, angebot.fenster), angebot.teamId, angebot.betrag);
  if (!erlaubt.ok) return erlaubt.grund;
  const pruefung = pruefeKaeuferJetzt(gameState, angebot);
  return pruefung.ok ? null : `kaeufer_${pruefung.grund}`;
}

export function pruefeKaeuferJetzt(gameState: GameState, angebot: AuslandsAngebotRecord) {
  return mitLohnKlassen(gameState, () => pruefeKaeuferJetztRoh(gameState, angebot));
}

function pruefeKaeuferJetztRoh(gameState: GameState, angebot: AuslandsAngebotRecord) {
  const roh = gameState.schattenWelt?.teams.find((t) => t.id === angebot.kaeuferId);
  // Aus einer Marktrunde: was der Klub schon anderen zugesagt hat, steht ihm nicht noch einmal zur Verfügung.
  const team = roh && angebot.marktRunde ? mitReserviert(gameState, roh, ZUGESAGT, angebot.id) : roh;
  const stamm = SCHATTEN_STAMM.find((s) => s.id === angebot.kaeuferId);
  const mwVon = mwFunktion(gameState);
  if (!team || !stamm) return { ok: false as const, grund: "kasse" as const };
  return pruefeKauf({ nachBedarf: Boolean(angebot.bedarf), spielerId: angebot.playerId, team, stamm, einnahmenPlan: auslandsPlanEinnahmen(gameState).get(team.id), mw: mwVon(angebot.playerId) ?? angebot.mw, preis: angebot.betrag, mwVon, unserBestes6: unserBestes6Von(gameState), bremse: schattenBremseFuer(gameState), markt: auslandMarktAktivFuer(gameState), gehalt: angebot.gehaltFest ? angebot.gehaltDort : undefined });
}

/** Antwort des Menschen. `teamId` ist das Team, fuer das der Aufrufer schreiben darf (die Route prueft den Besitz). */
export function beantworteAuslandsAngebot(gameState: GameState, angebotId: string, antwort: "annehmen" | "ablehnen", teamId: string): AuslandsAntwortErgebnis {
  const angebot = auslandsAngebote(gameState).find((a) => a.id === angebotId) ?? null;
  if (!angebot) return { ok: false, reason: "angebot_nicht_gefunden", gameState, angebot: null };
  if (angebot.teamId !== teamId) return { ok: false, reason: "nicht_dein_team", gameState, angebot };
  return antworteIntern(gameState, angebotId, antwort, "mensch");
}

/** Gegenforderung: so weit geht der Klub ueber sein Gebot hinaus (Anteil, je Angebot fest gewuerfelt). */
const GEGEN_SPIELRAUM = { min: 0.08, max: 0.3 } as const;
/** Bis zu diesem Vielfachen seiner Grenze nennt er noch sein letztes Wort; darueber steigt er aus. */
const GEGEN_AUSSTIEG_AB = 1.2;

export type AuslandsGegenAusgang = "zugesagt" | "letztes_wort" | "ausgestiegen";

/** Was der Klub hoechstens zahlt: sein Gebot plus Spielraum, begrenzt wie jedes Gebot (Hoechstpreis, Schnaeppchen-Deckel, eigene Kasse und Kader). */
function gegenGrenze(gameState: GameState, angebot: AuslandsAngebotRecord): number {
  const eintrag = gameState.rosters.find((r) => r.id === angebot.activePlayerId);
  const anteil = GEGEN_SPIELRAUM.min + (GEGEN_SPIELRAUM.max - GEGEN_SPIELRAUM.min) * zufall(saatAus(`${angebot.id}:gegen`))();
  const wunsch = hoechstensKaufpreis(
    gameState,
    angebot.teamId,
    angebot.playerId,
    begrenztesGebot(gameState, runde(angebot.betrag * (1 + anteil)), { mw: angebot.mw, luecke: angebot.luecke, lage: eintrag ? vertragsLageFaktor(gameState, eintrag) : 1, stamm: stammGebot(gameState, gameState.schattenWelt?.teams.find((t) => t.id === angebot.kaeuferId), angebot.playerId, angebot.mw) }),
  );
  if (!(wunsch > angebot.betrag)) return angebot.betrag;
  // Reicht die Kasse dafuer nicht, sucht er darunter, in Schritten.
  for (const teil of [1, 0.66, 0.33]) {
    const betrag = runde(angebot.betrag + (wunsch - angebot.betrag) * teil);
    if (pruefeKaeuferJetzt(gameState, { ...angebot, betrag }).ok) return betrag;
  }
  return angebot.betrag;
}

/**
 * GEGENFORDERUNG (Chris 28.12.: verhandeln statt nur Ja oder Nein), einmal je Angebot. Liegt sie in der Grenze des Klubs, ist der Wechsel
 * abgemacht. Etwas darueber nennt er sein letztes Wort (annehmen oder absagen, kein Nachlegen mehr). Weit darueber steigt er aus; das zaehlt
 * wie eine Absage des Verkaeufers.
 */
export function fordereAuslandsGegenangebot(
  gameState: GameState,
  angebotId: string,
  teamId: string,
  forderung: number,
): AuslandsAntwortErgebnis & { ausgang?: AuslandsGegenAusgang } {
  const angebot = auslandsAngebote(gameState).find((a) => a.id === angebotId) ?? null;
  const nein = (reason: string) => ({ ok: false, reason, gameState, angebot });
  if (!angebot) return nein("angebot_nicht_gefunden");
  if (angebot.teamId !== teamId) return nein("nicht_dein_team");
  if (angebot.status !== "offen") return nein("schon_beantwortet");
  if (angebot.gefordert != null) return nein("schon_gefordert");
  const betrag = runde(forderung);
  if (!Number.isFinite(betrag) || !(betrag > angebot.betrag)) return nein("forderung_zu_niedrig");
  const hindernis = auslandsAnnahmeHindernis(gameState, angebot);
  if (hindernis) return antworteIntern(gameState, angebotId, "annehmen", "mensch");
  const grenze = gegenGrenze(gameState, angebot);
  if (betrag <= grenze) {
    const einig = ersetze(gameState, { ...angebot, betrag, gefordert: betrag });
    return { ...antworteIntern(einig, angebotId, "annehmen", "mensch"), ausgang: "zugesagt" };
  }
  const gebucht = gebuchteSpieltage(gameState);
  if (betrag > grenze * GEGEN_AUSSTIEG_AB) {
    const fertig: AuslandsAngebotRecord = { ...angebot, gefordert: betrag, status: "abgelehnt", entschiedenSpieltag: gebucht, entscheidung: "mensch", grund: "forderung_zu_hoch" };
    return { ok: true, reason: null, gameState: ersetze(gameState, fertig), angebot: fertig, ausgang: "ausgestiegen" };
  }
  const letztes: AuslandsAngebotRecord = { ...angebot, betrag: grenze, gefordert: betrag };
  return { ok: true, reason: null, gameState: ersetze(gameState, letztes), angebot: letztes, ausgang: "letztes_wort" };
}

/** „Die KI soll das machen“: die offenen Auslandsangebote an ein Team beantwortet sie nach denselben Regeln wie ein KI-Klub. Rein. */
export function kiBeantwortetAuslandsAngebote(gameState: GameState, teamId: string): { gameState: GameState; angenommen: number; abgelehnt: number } {
  let stand = gameState;
  let angenommen = 0;
  let abgelehnt = 0;
  const offene = auslandsAngebote(gameState).filter((a) => a.teamId === teamId && a.status === "offen").sort((a, b) => b.betrag - a.betrag);
  for (const angebot of offene) {
    const eintrag = stand.rosters.find((r) => r.id === angebot.activePlayerId);
    if (!eintrag) continue;
    const antwort = antworteIntern(stand, angebot.id, kiAntwortAufAngebot(stand, angebot, eintrag), "ki");
    stand = antwort.gameState;
    if (antwort.angebot?.status === "angenommen") angenommen += 1;
    else abgelehnt += 1;
  }
  return { gameState: stand, angenommen, abgelehnt };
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
  // TRANSFER_GELD_SOFORT: was der Klub schon gezahlt hat; ist es mehr als nichts, ist der Verkauf vereinbart und wird nicht neu geprueft.
  const vorab = vorabOffen(gs, "ausland", angebot.id);
  if (vorab === 0 && istUnverkaeuflich(gs, eintrag.playerId)) return entfalle(UNVERKAEUFLICH_GRUND);
  // KI_DIREKT_AUSLAND (Chris 22.12.): hat der Mensch selbst zugesagt, darf er auch unter den Mindestkader verkaufen (er wurde gewarnt).
  const selbstVerkauft = angebot.entscheidung === "mensch" && kiDirektAuslandAktivFuer(gs);
  // KADER_AM_WECHSEL: beim Vollzug steht dieser Abgang schon in den zugesagten, gefragt wird der Kader nach dem Fenster.
  const zuKlein = kaderAmWechselAktiv(gs)
    ? !(abgangsRegelnAktivFuer(gs) && entscheidetMensch(gs, angebot.teamId)) && !kiAbgabeErlaubt(gs, angebot.teamId, eintrag.playerId, auslandsBietRegeln(gs).kaderMinNachVerkauf)
    : verkaufSperrtKader(gs, angebot.teamId, gs.rosters.filter((r) => r.teamId === angebot.teamId).length);
  // TRANSFER_GELD_SOFORT: ein bezahlter Wechsel wird nicht noch einmal geprueft.
  if (vorab === 0 && !selbstVerkauft && zuKlein) return entfalle("kader_zu_klein");
  // Fuer die Buchung zaehlt das Gezahlte wieder in seine Kasse, damit er unten den vollen Preis genau einmal zahlt.
  const mitVorab = (stand: GameState) => (vorab > 0 ? mitAuslandKasse(stand, new Map([[angebot.kaeuferId, vorab]])) : stand);
  const pruefung = pruefeKaeuferJetzt(mitVorab(gs), angebot);
  if (vorab === 0 && !pruefung.ok) return entfalle(`kaeufer_${pruefung.grund}`);
  // Der eigene Eintrag zaehlt im Deckel schon als angenommen; vollzogen darf nichts ueber die Grenze heben.
  // VERKAUFSWEGE: Vermittlergebuehr; was bei der Einigung schon abging, wird nicht noch einmal abgezogen.
  const gebuehrOffen = angebot.verkaufsweg?.art === "vermittler" && verkaufsWegeAktivFuer(gs) ? Math.max(0, runde(vermittlerGebuehrAuf(angebot.betrag) - vorabGebuehr(gs, "ausland", angebot.id))) : 0;
  const verkauf = executeLocalTransfermarktSell({
    saveId,
    seasonId: gs.season.id,
    teamId: angebot.teamId,
    activePlayerId: angebot.activePlayerId,
    transferSource: "auslandsangebot",
    // Angenommen heisst: vor einer Verlaengerung vereinbart, der Wechsel laeuft (WECHSELSPERRE).
    schonVereinbart: true,
    // Der Klub ist der Kaeufer: ohne zugesagten Preis buchte der Verkauf als Abgabe an den freien Markt (Stempel `abgabeAufloesung`: Abfindung obendrauf).
    vermittlerPreis: angebot.betrag,
    ...(vorab > 0 ? { abloeseSofort: Math.max(0, runde(angebot.betrag - vorab)), vorabVollzug: true } : {}),
    ...(gebuehrOffen > 0 ? { vermittlerGebuehr: gebuehrOffen } : {}),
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
  let welt = mitVorab(g).schattenWelt;
  const weltTeam = welt?.teams.find((t) => t.id === angebot.kaeuferId);
  if (welt && weltTeam) {
    const stamm = SCHATTEN_STAMM.find((s) => s.id === angebot.kaeuferId);
    const plan = auslandsPlanEinnahmen(g);
    const probe = stamm ? pruefeKauf({ nachBedarf: Boolean(angebot.bedarf), spielerId: angebot.playerId, team: weltTeam, stamm, einnahmenPlan: plan.get(weltTeam.id), mw: angebot.mw, preis: angebot.betrag, mwVon, unserBestes6: unserBestes6Von(g), bremse: schattenBremseFuer(g), markt: auslandMarktAktivFuer(g), gehalt: angebot.gehaltFest ? angebot.gehaltDort : undefined }) : null;
    // AUSLANDS-DIREKTKAUF: wer mit uns vereinbart ist, wird nicht ersetzt.
    const ersetzt = probe && probe.ok && !vorgemerkteAuslandSpieler(g).has(probe.ersetzt ?? "") ? probe.ersetzt : null;
    kontoSaison(parseSeasonNumber(g.season.id));
    // Stempel `auslandBuchung`: der Ersetzte wird an einen anderen Klub verkauft (Kopie der Welt, der Spielstand bleibt unberuehrt).
    const buchungNeu = auslandBuchungFuer(g) === "neu";
    const weltKopie = buchungNeu ? welt.teams.map((t) => ({ ...t, spieler: t.spieler.map((v) => ({ ...v })) })) : null;
    const stammVon = new Map(stammDerWelt(SCHATTEN_STAMM, welt).map((x) => [x.id, x] as const));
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
      abfindungAnteil: abfindungAnteilFuer(g),
      saison: parseSeasonNumber(g.season.id),
      ersetzenWeiter: weltKopie
        ? (verkaeufer, vertrag) =>
            vermittleErsetzten({
              teams: weltKopie,
              stammVon,
              verkaeufer,
              vertrag,
              mw: (id) => mwVon(id) ?? 0,
              einPlan: (id) => plan.get(id),
              saison: parseSeasonNumber(g.season.id),
              rng: zufall(saatAus(`angebot:${angebot.id}`)),
              bremse: schattenBremseFuer(g),
            })
        : undefined,
    });
    // Am Saisonende zahlt der Klub das volle Jahr, den schon gespielten Teil haben aber wir gezahlt.
    const erstattung = runde((gebucht.team.spieler.find((v) => v.p === angebot.playerId)?.g ?? 0) * gelaufenerGehaltsAnteil(g));
    bucheKonto(weltTeam.id, "gehalt", erstattung);
    const klubNeu = { ...gebucht.team, kasse: runde(gebucht.team.kasse + erstattung), spieler: gebucht.team.spieler.map((v) => (v.p === angebot.playerId ? { ...v, fest: 1 as const } : v)) };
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
  speichere(vorabVerrechnet({
    ...g,
    schattenWelt: welt,
    teams: g.teams.map((t) => (t.teamId === angebot.teamId ? { ...t, cash: runde(t.cash + delta) } : t)),
    transferHistory: (g.transferHistory ?? []).map((h) =>
      h.id === historyId ? { ...h, zielKlubId: angebot.kaeuferId, fee: angebot.betrag, netCashImpact: runde((h.netCashImpact ?? 0) + delta) } : h,
    ),
    logs: [...g.logs, zeile],
    seasonState: {
      ...g.seasonState,
      auslandsAngebotListe: (g.seasonState.auslandsAngebotListe ?? []).map((a) =>
        a.id === angebot.id ? { ...a, status: "vollzogen", erloes, entschiedenSpieltag: a.entschiedenSpieltag } : a,
      ),
    },
  }, "ausland", angebot.id, [historyId]));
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
  frageVorDemVerkauf(input);
  // ERST die angenommenen Angebote (der Kaeufer ist auf dem Stand, auf dem er zugesagt hat), DANN der Handel unter den Klubs.
  const vollzug = vollziehAngenommene(input);
  const nachher = input.persistence.getSaveById(input.saveId);
  if (nachher?.gameState.schattenWelt && istMittelFensterOffen(nachher.gameState)) {
    const zustand = nachher.gameState;
    const saison = parseSeasonNumber(zustand.season.id);
    // CHRONIK: wer in diesem Fenster wechselt, wird für die Teamseite mitgeschrieben (reine Mitschrift).
    const nachFenster = mitAuslandsChronik(zustand, "mitte", () => {
      // AUSLANDS-DIREKTKAUF: Spieler mit Einigung bleiben bis zum Fenster bei ihrem Klub.
      const gute = mitVorgemerktenGesichert(zustand, zustand.schattenWelt!, (welt) => {
        const handel = mitLohnKlassen(zustand, () => schattenHandelsrunde({
          welt,
          stamm: stammDerWelt(SCHATTEN_STAMM, welt),
          mwVon: mwFunktion(zustand),
          unserBestes6: unserBestes6Von(zustand),
          saison,
          kennung: `${saison}:mitte`,
          seed: `schatten:${zustand.season.id}:${zustand.teams.length}`,
          geldKreislauf: geldKreislaufFuer(zustand),
          abfindungAnteil: abfindungAnteilFuer(zustand),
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
          stamm: stammDerWelt(SCHATTEN_STAMM, handel.welt),
          mwVon: mwFunktion(zustand),
          freiePool: freieNach(zustand, handel.welt),
          saison,
          kennung: `${saison}:mitte`,
          seed: `schatten:${zustand.season.id}:${zustand.teams.length}`,
          geldKreislauf: geldKreislaufFuer(zustand),
          abfindungAnteil: abfindungAnteilFuer(zustand),
          bremse: schattenBremseFuer(zustand),
          selbstAngebot: selbstAngebotAuslandFuer(zustand),
          buchung: auslandBuchungFuer(zustand),
          passung: baueSchattenPassung(zustand),
        }));
        return mitLohnKlassen(zustand, () => schattenNachruecken({
          welt: frei,
          stamm: stammDerWelt(SCHATTEN_STAMM, frei),
          freiePool: freieNach(zustand, frei),
          saison,
          kennung: `${saison}:mitte`,
          seed: `schatten:${zustand.season.id}:${zustand.teams.length}`,
          bremse: schattenBremseFuer(zustand),
          buchung: auslandBuchungFuer(zustand),
        }));
      });
      // KADER_SICHERUNG: nach dem Fenster steht auch im Ausland jeder Klub bei mindestens 12.
      const gesichert = mitLohnKlassen(zustand, () => mitAuslandsKaderSicherung(zustand, gute, "mitte", saison));
      return gesichert === zustand.schattenWelt ? zustand : { ...zustand, schattenWelt: gesichert };
    });
    if (nachFenster !== zustand) input.persistence.saveSingleplayerState(input.saveId, verbucheKlubDarlehen(nachFenster));
  }
  return { neu: welle.neu.length, vollzogen: vollzug.filter((v) => v.ergebnis === "vollzogen").length };
}

/** Der Vorgang zu einem Auslandsklub aus dem Vermittler: sofort angenommen (Fenster) oder offen im Postfach. */
function vermittlerAuslandsRecord(
  gs: GameState,
  input: { teamId: string; eintrag: RosterEntry; spieler: GameState["players"][number]; klub: SchattenTeam; preis: number },
  status: "offen" | "angenommen",
): AuslandsAngebotRecord {
  const { eintrag, spieler, klub } = input;
  const vk = buildExpectedSellValueForRosterEntry(gs, spieler, eintrag);
  const mw = marktwertFuer(gs, spieler);
  const gebucht = gebuchteSpieltage(gs);
  const id = `aa:${gs.season.id}:vermittler:${eintrag.playerId}:${klub.id}`;
  const gehalt = mitLohnKlassen(gs, () => angebotsGehaltAusSpielstand(gs, spieler, eintrag, klub.k));
  return {
    id,
    seasonId: gs.season.id,
    teamId: input.teamId,
    activePlayerId: input.eintrag.id,
    playerId: eintrag.playerId,
    kaeuferId: klub.id,
    kontinent: klub.k,
    kaeuferName: SCHATTEN_STAMM.find((s) => s.id === klub.id)?.name ?? klub.id,
    kontinentName: SCHATTEN_KONTINENTE.find((k) => k.id === klub.k)?.name ?? klub.k,
    betrag: input.preis,
    vk: runde(vk?.grossSalePrice ?? input.preis),
    restgehalt: runde(vk?.buyoutCost ?? 0),
    mw,
    gehaltDort: gehalt ?? mitLohnKlassen(gs, () => runde(gehaltZiel(mw, klub.k, eintrag.playerId))),
    ...(gehalt != null ? { gehaltFest: true } : {}),
    gehaltJetzt: runde(eintrag.salary),
    vertragsEnde: parseSeasonNumber(gs.season.id) + laufzeitZiehen(zufall(saatAus(id))),
    status,
    erstelltSpieltag: gebucht,
    ...(status === "angenommen" ? { entschiedenSpieltag: gebucht, entscheidung: "mensch" as const } : {}),
    verkaufsweg: { art: "vermittler", wunschpreis: null },
    ...(verkaufsWegeAktivFuer(gs) ? { vermittlerGebuehr: vermittlerGebuehrAuf(input.preis) } : {}),
  };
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
  if (!save || !gs || !eintrag || !klub || !spieler || !auslandsAngeboteWirken(gs) || !isTransferSellPhaseOpen(gs) || istUnverkaeuflich(gs, spieler.id) || istFrischVerlaengert(gs, spieler.id)) return null;
  const angebot = vermittlerAuslandsRecord(gs, { teamId: input.teamId, eintrag, spieler, klub, preis: input.preis }, "angenommen");
  const id = angebot.id;
  const ctx = createLocalTransfermarktRunContext({ save, persistence: input.persistence });
  ctx.save = { ...ctx.save, gameState: mitListe(gs, [...(gs.seasonState.auslandsAngebotListe ?? []), angebot]) };
  const vollzug = vollziehe(ctx, id);
  if (vollzug.ergebnis !== "vollzogen") return null;
  flushLocalTransfermarktRunContext(ctx);
  return { erloes: vollzug.erloes ?? input.preis };
}

/** VERMITTLER_ANGEBOT (22.12.): ein offenes Angebot aus dem Ausland im Postfach statt des Verkaufs ohne Rueckfrage. `null`, wenn der Klub nicht (mehr) bieten darf. */
export function legeVermittlerAuslandsAngebot(gameState: GameState, input: { teamId: string; activePlayerId: string; klubId: string; preis: number }): GameState | null {
  const eintrag = gameState.rosters.find((r) => r.id === input.activePlayerId && r.teamId === input.teamId);
  const klub = gameState.schattenWelt?.teams.find((t) => t.id === input.klubId);
  const spieler = gameState.players.find((p) => p.id === eintrag?.playerId);
  if (!eintrag || !klub || !spieler || !auslandsAngeboteWirken(gameState) || istUnverkaeuflich(gameState, spieler.id) || istFrischVerlaengert(gameState, spieler.id)) return null;
  const angebot = vermittlerAuslandsRecord(gameState, { teamId: input.teamId, eintrag, spieler, klub, preis: input.preis }, "offen");
  const bisher = gameState.seasonState.auslandsAngebotListe ?? [];
  if (bisher.some((a) => a.id === angebot.id)) return null;
  return mitListe(gameState, [...bisher, angebot]);
}
