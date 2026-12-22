/**
 * LISTE „VORGEMERKT“ (Chris 19.12., Stempel `transferImmer`): alle Vormerkungen eines Teams in einer Liste, Kauf, Verkauf und Verlaengerung,
 * jede Zeile mit dem Fenster, in dem sie laeuft, und stornierbar. Dazu die Reservierung: der Preis vorgemerkter Kaeufe zaehlt schon gegen das
 * Budget, gebucht wird erst bei der Ausfuehrung. Rein (Anzeige und Route lesen dieselbe Funktion).
 */
import { vereinsName } from "@/lib/market/ausland-direktkauf";
import { verlaengerungVormerkungenFuer } from "@/lib/contracts/verlaengerung-vormerkung";
import type { AngebotStatus, GameState } from "@/lib/data/olyDataTypes";
import { ANGEBOT_STATUS_TEXT, angebotGrundText, angebotLebt, angeboteVonKaeufer, gebotText, gegenText } from "@/lib/market/angebot-lesen";
import { getPlayerPortraitBrowserUrl } from "@/lib/data/mediaAssets";
import { kaufReserviert, kaufVormerkungenFuer, naechstesKaufFenster } from "@/lib/market/kauf-vormerkung";
import { vermittlerAngebotStand } from "@/lib/market/vermittler-stand";
import { vormerkungenFuer } from "@/lib/market/verkauf-vormerkung";
import { marktAbgabeFuer } from "@/lib/market/abgabe-aufloesung";
import { naechstesVerkaufsFenster, transferImmerAktiv, VORMERK_FENSTER_ZU } from "@/lib/market/vormerk-regel";
import { laufzeitAuswahlText, naechsteSaisonNummer } from "@/lib/contracts/vertragsende";

export type VormerkArt = "kauf" | "verkauf" | "verlaengerung" | "angebot";

export type VormerkZeile = {
  id: string;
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
  /** Vermittler ohne Zusage (er sucht oder ein Angebot wartet): steht in der Liste, zaehlt aber nicht an der Plakette. */
  offen?: boolean;
  /** Angebot angenommen: laeuft im Fenster, nicht mehr stornierbar. */
  fest?: boolean;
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
  kasse: number | null;
  /** Kasse minus Reservierung (nie unter 0 angezeigt). */
  frei: number | null;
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

export function vormerkUebersicht(gameState: GameState, teamId: string): VormerkUebersicht {
  const regelAktiv = transferImmerAktiv(gameState);
  const kaufFenster = naechstesKaufFenster(gameState);
  const verkaufFenster = naechstesVerkaufsFenster(gameState);
  const zeilen: VormerkZeile[] = [];
  for (const k of kaufVormerkungenFuer(gameState, teamId)) {
    zeilen.push({
      id: k.id,
      art: "kauf",
      teamId,
      playerId: k.playerId,
      activePlayerId: null,
      spielerName: spielerName(gameState, k.playerId),
      portraitUrl: portraitUrl(gameState, k.playerId),
      fensterText: kaufFenster ? VORMERK_FENSTER_ZU[kaufFenster] : "im nächsten Fenster",
      reserviert: regelAktiv && k.reserviert != null ? k.reserviert : null,
      // KAUF_ZUSAGE: bei einer Einigung stehen Ablöse und Gehalt fest.
      zugesagt: Boolean(k.zusage),
      detail: k.zusage
        ? `Ablöse ${deZahl(k.zusage.abloese)} C · Gehalt ${deZahl(k.zusage.jahresGehaelter[0] ?? k.zusage.gehalt)} C · ${k.zusage.laufzeit === 1 ? "1 Saison" : `${k.zusage.laufzeit} Saisons`}`
        : k.marktwertDamals != null ? `Marktwert ${deZahl(k.marktwertDamals)} C` : null,
      vorgemerktAm: k.vorgemerktAm,
    });
  }
  for (const v of vormerkungenFuer(gameState, teamId)) {
    const kader = v.vermittler ? undefined : gameState.rosters.find((eintrag) => eintrag.id === v.activePlayerId);
    const aufloesung = kader ? marktAbgabeFuer(gameState, kader) : null;
    const stand = v.vermittler ? vermittlerAngebotStand(gameState, teamId, v.playerId) : null;
    const offen = Boolean(v.vermittler) && stand?.status !== "angenommen";
    zeilen.push({
      id: v.id,
      offen,
      fest: stand?.status === "angenommen",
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
        : v.marktwertDamals != null ? `Wert beim Vormerken ${deZahl(v.marktwertDamals)} C` : null,
      vorgemerktAm: v.vorgemerktAm,
    });
  }
  for (const l of verlaengerungVormerkungenFuer(gameState, teamId)) {
    zeilen.push({
      id: l.id,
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
  // ANGEBOTE AN ANDERE TEAMS (Stempel `angebotVorgang`): lebendige Vorgaenge des Teams als Kaeufer, in derselben Liste, stornierbar.
  for (const a of angeboteVonKaeufer(gameState, teamId).filter(angebotLebt)) {
    const verkaeufer = vereinsName(gameState, a.verkaeuferTeamId);
    zeilen.push({
      id: a.id,
      art: "angebot",
      teamId,
      playerId: a.playerId,
      activePlayerId: a.activePlayerId,
      spielerName: spielerName(gameState, a.playerId),
      portraitUrl: portraitUrl(gameState, a.playerId),
      fensterText: a.status === "angenommen" ? (kaufFenster ? VORMERK_FENSTER_ZU[kaufFenster] : "im offenen Fenster") : "nach der Antwort",
      reserviert: a.reserviert,
      detail:
        a.status === "gegenforderung" && a.gegenBetrag != null
          ? `${verkaeufer} verlangt ${(gegenText(a, deZahl) ?? `${deZahl(a.gegenBetrag)} C`)} (geboten ${gebotText(a, deZahl)})`
          : `${gebotText(a, deZahl)} an ${verkaeufer}: ${ANGEBOT_STATUS_TEXT[a.status]}${a.grund ? `, ${angebotGrundText(a.grund)}` : ""}`,
      vorgemerktAm: a.gestelltAm,
      angebotId: a.id,
      angebotStatus: a.status,
      gegenBetrag: a.gegenBetrag ?? null,
      verkaeuferName: verkaeufer,
    });
  }
  const reserviert = kaufReserviert(gameState, teamId);
  const kasse = gameState.teams.find((team) => team.teamId === teamId)?.cash ?? null;
  return { regelAktiv, zeilen, reserviert, kasse, frei: kasse != null ? Math.max(0, kasse - reserviert) : null };
}
