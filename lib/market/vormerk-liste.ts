/**
 * LISTE „VORGEMERKT“ (Chris 19.12., Stempel `transferImmer`): alle Vormerkungen eines Teams in einer Liste, Kauf, Verkauf und Verlaengerung,
 * jede Zeile mit dem Fenster, in dem sie laeuft, und stornierbar. Dazu die Reservierung: der Preis vorgemerkter Kaeufe zaehlt schon gegen das
 * Budget, gebucht wird erst bei der Ausfuehrung. Rein (Anzeige und Route lesen dieselbe Funktion).
 */
import { vermittlerGebuehrVon } from "@/lib/market/vermittler-gebuehr";
import { getTeamPlayerMax } from "@/lib/foundation/roster-limits";
import { angebotVomKaeuferBestaetigt, angebotWartetAufBestaetigung, zusageWartet } from "@/lib/market/abschluss-bestaetigung";
import { kaderAmWechselAktiv, kaderWechselHinweis } from "@/lib/market/erwarteter-kader";
import { vorabGebuehr, vorabOffen } from "@/lib/finance/transfer-geld-vorab";
import { vereinsName } from "@/lib/market/ausland-direktkauf";
import { festeVerkaeufeFuer, gespraechOffen } from "@/lib/market/feste-verkaeufe";
import { isTransferBuyPhaseOpen } from "@/lib/market/transfer-window-policy";
import { marktRundeVon } from "@/lib/season/markt-runden-stand";
import { verlaengerungVormerkungenFuer } from "@/lib/contracts/verlaengerung-vormerkung";
import type { AngebotStatus, GameState } from "@/lib/data/olyDataTypes";
import { ANGEBOT_STATUS_TEXT, angebotGrundText, angebotLebt, angeboteVonKaeufer, gebotText, gegenText } from "@/lib/market/angebot-lesen";
import { getPlayerPortraitBrowserUrl } from "@/lib/data/mediaAssets";
import { kaufReserviert, kaufVormerkungenFuer, naechstesKaufFenster } from "@/lib/market/kauf-vormerkung";
import { vermittlerAngebotStand } from "@/lib/market/vermittler-stand";
import { vormerkungenFuer } from "@/lib/market/verkauf-vormerkung";
import { marktAbgabeMitVerzicht } from "@/lib/market/aufloesung-verzicht";
import { naechstesVerkaufsFenster, transferImmerAktiv, VORMERK_FENSTER_ZU } from "@/lib/market/vormerk-regel";
import { laufzeitAuswahlText, naechsteSaisonNummer } from "@/lib/contracts/vertragsende";

export type VormerkArt = "kauf" | "verkauf" | "verlaengerung" | "angebot";

/** Fest (läuft sicher) · noch offen (Antwort, Gespräch, unverbindlicher Plan) · Vermittler sucht erst einen Käufer. */
export type VormerkGruppe = "zugesagt" | "offen" | "ohne_kaeufer";

export type VormerkZeile = {
  id: string;
  gruppe: VormerkGruppe;
  /** Gegenseite, ausgeschrieben („an …“, „von …“, „vereinslos“). */
  klub: string | null;
  /** ABSCHLUSS_BESTAETIGUNG: einig, aber „Akzeptieren“ fehlt noch. */
  bestaetigen?: boolean;
  /** Geld des Wechsels in C: positiv kommt rein, negativ geht raus. */
  betrag: number | null;
  /** Angenommene Verkäufe lassen sich nicht zurücknehmen. */
  ohneStorno?: boolean;
  art: VormerkArt;
  teamId: string;
  playerId: string;
  /** Kader-Eintrag (nur Verkauf und Verlaengerung). */
  activePlayerId: string | null;
  spielerName: string;
  /** Bild-URL des Spielers (Kopfbild), falls es eins gibt. */
  portraitUrl: string | null;
  /** Wann es laeuft, ausgeschrieben („zur Saisonmitte“, „zum Saisonwechsel“, „mit den Verträgen zum Saisonende“). */
  fensterText: string;
  /** Reservierter Betrag in C (nur Kauf, nur mit Stempel). */
  reserviert: number | null;
  /** Wert beim Vormerken (Kauf: Marktwert, Verkauf: Marktwert; Verlaengerung: neue Laufzeit als Text). */
  detail: string | null;
  vorgemerktAm: string | null;
  /** Nur Angebote an andere Teams (Stempel `angebotVorgang`): Kennung, Stand und Gegenforderung. */
  angebotId?: string;
  /** Abgabe ohne Käufer: in der Liste steht „Auflösung“ statt „Verkauf“. */
  aufloesung?: boolean;
  angebotStatus?: AngebotStatus;
  gegenBetrag?: number | null;
  /** Nur Käufe: verhandelte Einigung (`lib/market/kauf-zusage.ts`). */
  zugesagt?: boolean;
  /** Nur Angebote: der Verkaeufer, fuer die Anzeige „an Team X“. */
  verkaeuferName?: string;
};

export type VormerkUebersicht = {
  regelAktiv: boolean;
  zeilen: VormerkZeile[];
  reserviert: number;
  /** Erlös der festen Verkäufe (dieselbe Rechnung wie am Verhandlungstisch, `festeVerkaeufeFuer`). */
  festVerkauft: number;
  /** Davon fest gekauft (Einigungen mit Handgeld, angenommene Angebote). */
  festGekauft: number;
  kasse: number | null;
  /** Kasse minus Reservierung (nie unter 0 angezeigt). */
  frei: number | null;
  /** KADER_AM_WECHSEL: nach den vorgemerkten und zugesagten Wechseln waeren zu wenige Spieler da (mit Frist), sonst `null`. */
  kaderHinweis?: string | null;
};

function spielerName(gameState: GameState, playerId: string): string {
  return gameState.players.find((spieler) => spieler.id === playerId)?.name ?? "Spieler";
}

function portraitUrl(gameState: GameState, playerId: string): string | null {
  const spieler = gameState.players.find((eintrag) => eintrag.id === playerId);
  return spieler ? getPlayerPortraitBrowserUrl(spieler.id, spieler.portraitUrl ?? null, spieler.portraitPath ?? null) ?? null : null;
}

function deZahl(wert: number): string {
  return wert.toFixed(1).replace(".", ",");
}

/** Ein fest vereinbarter Kauf, für den heute noch kein Platz im Kader ist (er wird erst durch einen Abgang frei). */
function platzFehltHinweis(gameState: GameState, teamId: string): string | null {
  const team = gameState.teams.find((t) => t.teamId === teamId);
  const offen = (gameState.seasonState.angebote ?? []).some((a) => a.seasonId === gameState.season.id && a.kaeuferTeamId === teamId && a.status === "angenommen" && !a.tauschAbgangPlayerId);
  if (!team || !offen) return null;
  const max = getTeamPlayerMax(team, gameState.teamIdentities?.find((i) => i.teamId === teamId));
  return gameState.rosters.filter((r) => r.teamId === teamId).length >= max ? "Du brauchst bis zum Fenster noch einen freien Platz." : null;
}

export function vormerkUebersicht(gameState: GameState, teamId: string): VormerkUebersicht {
  const regelAktiv = transferImmerAktiv(gameState);
  const kaufFenster = naechstesKaufFenster(gameState);
  const verkaufFenster = naechstesVerkaufsFenster(gameState);
  const zeilen: VormerkZeile[] = [];
  const feste = festeVerkaeufeFuer(gameState, teamId);
  const erloesVon = (playerId: string) => feste.find((v) => v.playerId === playerId)?.erloes ?? null;
  const vereinName = (id: string) => gameState.teams.find((team) => team.teamId === id)?.name ?? vereinsName(gameState, id);
  const verkaufWann = isTransferBuyPhaseOpen(gameState) ? "im offenen Fenster" : VORMERK_FENSTER_ZU[verkaufFenster];
  // ANGENOMMENE VERKÄUFE: Angebote anderer Klubs, hier oder im Ausland, die wir angenommen haben.
  const angenommen = [
    ...(gameState.seasonState.angebote ?? [])
      .filter((a) => a.seasonId === gameState.season.id && a.verkaeuferTeamId === teamId && a.status === "angenommen")
      .map((a) => ({ id: a.id, playerId: a.playerId, activePlayerId: a.activePlayerId, klub: vereinName(a.kaeuferTeamId), betrag: a.betrag, schonDa: vorabOffen(gameState, "angebot", a.id) - vorabGebuehr(gameState, "angebot", a.id), gespraech: gespraechOffen(gameState, a), wartet: angebotWartetAufBestaetigung(gameState, a), am: a.gestelltAm })),
    ...(gameState.seasonState.auslandsAngebotListe ?? [])
      .filter((a) => a.seasonId === gameState.season.id && a.teamId === teamId && a.status === "angenommen")
      .map((a) => ({ id: a.id, playerId: a.playerId, activePlayerId: a.activePlayerId, klub: a.kaeuferName, betrag: a.betrag, schonDa: vorabOffen(gameState, "ausland", a.id) - vorabGebuehr(gameState, "ausland", a.id), gespraech: false, wartet: false, am: null as string | null })),
  ].filter((a) => gameState.rosters.some((eintrag) => eintrag.teamId === teamId && eintrag.playerId === a.playerId));
  for (const a of angenommen) {
    zeilen.push({
      id: a.id,
      gruppe: a.gespraech || a.wartet ? "offen" : "zugesagt",
      bestaetigen: a.wartet,
      art: "verkauf",
      teamId,
      playerId: a.playerId,
      activePlayerId: a.activePlayerId,
      spielerName: spielerName(gameState, a.playerId),
      portraitUrl: portraitUrl(gameState, a.playerId),
      klub: `an ${a.klub}`,
      // Ist alles schon geflossen, kommt im Fenster nichts mehr: dann steht dort kein „+0“.
      betrag: a.gespraech || a.wartet || (a.schonDa > 0 && !erloesVon(a.playerId)) ? null : erloesVon(a.playerId),
      ohneStorno: true,
      fensterText: verkaufWann,
      reserviert: null,
      detail: a.gespraech ? "Der Käufer spricht noch mit dem Spieler" : a.wartet ? `Einig über ${deZahl(a.betrag)} C, die Bestätigung steht noch aus` : `Angebot ${deZahl(a.betrag)} C${a.schonDa > 0 ? ` · ${deZahl(a.schonDa)} C schon erhalten` : ""}`,
      vorgemerktAm: a.am,
    });
  }
  const perAngebotVerkauft = new Set(angenommen.map((a) => a.playerId));
  for (const k of kaufVormerkungenFuer(gameState, teamId)) {
    zeilen.push({
      id: k.id,
      gruppe: k.zusage && !zusageWartet(k) ? "zugesagt" : "offen",
      bestaetigen: zusageWartet(k),
      klub: "vereinslos",
      betrag: k.zusage ? -(k.zusage.abloese + (k.zusage.handgeld?.betrag ?? 0)) : k.reserviert != null ? -k.reserviert : null,
      art: "kauf",
      teamId,
      playerId: k.playerId,
      activePlayerId: null,
      spielerName: spielerName(gameState, k.playerId),
      portraitUrl: portraitUrl(gameState, k.playerId),
      fensterText: kaufFenster ? VORMERK_FENSTER_ZU[kaufFenster] : "im nächsten Fenster",
      reserviert: regelAktiv && k.reserviert != null ? k.reserviert : null,
      // KAUF_ZUSAGE: bei einer Einigung stehen Ablöse und Gehalt fest.
      zugesagt: Boolean(k.zusage) && !zusageWartet(k),
      detail: k.zusage
        ? `${k.zusage.abloese > 0 ? `Ablöse ${deZahl(k.zusage.abloese)} C` : "ablösefrei"}${(k.zusage.handgeld?.betrag ?? 0) > 0 ? ` · Handgeld ${deZahl(k.zusage.handgeld!.betrag)} C` : ""} · Gehalt ${deZahl(k.zusage.jahresGehaelter[0] ?? k.zusage.gehalt)} C · ${k.zusage.laufzeit === 1 ? "1 Saison" : `${k.zusage.laufzeit} Saisons`}`
        : k.marktwertDamals != null ? `Marktwert ${deZahl(k.marktwertDamals)} C` : null,
      vorgemerktAm: k.vorgemerktAm,
    });
  }
  for (const v of vormerkungenFuer(gameState, teamId)) {
    // Ist er inzwischen an einen Klub verkauft (auch über den Vermittler), steht nur diese Zeile da.
    if (perAngebotVerkauft.has(v.playerId)) continue;
    const kader = v.vermittler ? undefined : gameState.rosters.find((eintrag) => eintrag.id === v.activePlayerId);
    const aufloesung = kader ? marktAbgabeMitVerzicht(gameState, kader) : null;
    const stand = v.vermittler ? vermittlerAngebotStand(gameState, teamId, v.playerId) : null;
    zeilen.push({
      id: v.id,
      gruppe: v.vermittler ? (stand ? "offen" : "ohne_kaeufer") : "zugesagt",
      klub: v.vermittler ? (stand ? `an ${stand.klubName}` : "Vermittler sucht") : aufloesung ? "ohne Käufer" : "an den Markt",
      betrag: v.vermittler ? (stand ? Math.round((stand.betrag - vermittlerGebuehrVon(gameState, { betrag: stand.betrag, vermittler: true })) * 100) / 100 : null) : aufloesung ? -aufloesung.abfindung : erloesVon(v.playerId),
      art: "verkauf",
      aufloesung: Boolean(aufloesung),
      teamId,
      playerId: v.playerId,
      activePlayerId: v.activePlayerId,
      spielerName: spielerName(gameState, v.playerId),
      portraitUrl: portraitUrl(gameState, v.playerId),
      fensterText: VORMERK_FENSTER_ZU[verkaufFenster],
      reserviert: null,
      detail: v.vermittler
        ? !stand ? "Vermittler sucht" : `${stand.status === "offen" ? "Angebot im Postfach" : "Zugesagt"}: ${stand.klubName}, ${deZahl(stand.betrag)} C`
        : aufloesung
        ? `Kein Käufer: Vertrag wird aufgelöst, kein Erlös, Abfindung etwa ${deZahl(aufloesung.abfindung)} C`
        : v.marktwertDamals != null ? `Wert bei der Planung ${deZahl(v.marktwertDamals)} C` : null,
      vorgemerktAm: v.vorgemerktAm,
    });
  }
  for (const l of verlaengerungVormerkungenFuer(gameState, teamId)) {
    zeilen.push({
      id: l.id,
      gruppe: "zugesagt",
      klub: null,
      betrag: null,
      art: "verlaengerung",
      teamId,
      playerId: l.playerId,
      activePlayerId: l.activePlayerId,
      spielerName: spielerName(gameState, l.playerId),
      portraitUrl: portraitUrl(gameState, l.playerId),
      fensterText: "mit den Verträgen zum Saisonende",
      reserviert: null,
      detail: laufzeitAuswahlText(gameState, l.laufzeit, naechsteSaisonNummer(gameState)),
      vorgemerktAm: l.vorgemerktAm,
    });
  }
  // Ist das Kauffenster offen (z. B. Winterpause), laeuft eine Zusage gleich, nicht erst zum naechsten Termin.
  const zugesagtWann = isTransferBuyPhaseOpen(gameState)
    ? marktRundeVon(gameState) != null ? "am Ende dieser Runde" : "sofort"
    : kaufFenster ? VORMERK_FENSTER_ZU[kaufFenster] : "im nächsten Fenster";
  // ANGEBOTE AN ANDERE TEAMS (Stempel `angebotVorgang`): lebendige Vorgaenge des Teams als Kaeufer, in derselben Liste, stornierbar.
  for (const a of angeboteVonKaeufer(gameState, teamId).filter(angebotLebt)) {
    const verkaeufer = vereinsName(gameState, a.verkaeuferTeamId);
    zeilen.push({
      id: a.id,
      gruppe: a.status === "angenommen" && !gespraechOffen(gameState, a) && !angebotWartetAufBestaetigung(gameState, a) ? "zugesagt" : "offen",
      bestaetigen: angebotWartetAufBestaetigung(gameState, a),
      ohneStorno: angebotVomKaeuferBestaetigt(gameState, a),
      klub: `von ${verkaeufer}`,
      // TRANSFER_GELD_SOFORT: offen ist nur noch, was nicht schon bei der Einigung gezahlt wurde.
      betrag: a.reserviert != null ? -Math.max(0, a.reserviert - vorabOffen(gameState, "angebot", a.id)) : null,
      art: "angebot",
      teamId,
      playerId: a.playerId,
      activePlayerId: a.activePlayerId,
      spielerName: spielerName(gameState, a.playerId),
      portraitUrl: portraitUrl(gameState, a.playerId),
      fensterText: a.status === "angenommen" ? zugesagtWann : "nach der Antwort",
      reserviert: a.reserviert,
      detail:
        a.status === "gegenforderung" && a.gegenBetrag != null
          ? `${verkaeufer} verlangt ${(gegenText(a, deZahl) ?? `${deZahl(a.gegenBetrag)} C`)} (geboten ${gebotText(a, deZahl)})`
          : `${gebotText(a, deZahl)} an ${verkaeufer}: ${ANGEBOT_STATUS_TEXT[a.status]}${a.grund ? `, ${angebotGrundText(a.grund)}` : ""}${vorabOffen(gameState, "angebot", a.id) > 0 ? ` · ${deZahl(vorabOffen(gameState, "angebot", a.id))} C schon gezahlt` : ""}`,
      vorgemerktAm: a.gestelltAm,
      angebotId: a.id,
      angebotStatus: a.status,
      gegenBetrag: a.gegenBetrag ?? null,
      verkaeuferName: verkaeufer,
    });
  }
  const reserviert = kaufReserviert(gameState, teamId);
  const kasse = gameState.teams.find((team) => team.teamId === teamId)?.cash ?? null;
  const r2 = (wert: number) => Math.round(wert * 100) / 100;
  const festVerkauft = r2(feste.reduce((summe, v) => summe + v.erloes, 0));
  const festGekauft = r2(
    zeilen.filter((z) => z.gruppe === "zugesagt" && (z.art === "kauf" || z.art === "angebot")).reduce((summe, z) => summe - (z.betrag ?? 0), 0),
  );
  return {
    kaderHinweis: kaderAmWechselAktiv(gameState) ? (kaderWechselHinweis(gameState, teamId) ?? platzFehltHinweis(gameState, teamId)) : null, regelAktiv, zeilen, reserviert, festVerkauft, festGekauft, kasse, frei: kasse != null ? Math.max(0, r2(kasse + festVerkauft - reserviert)) : null };
}
