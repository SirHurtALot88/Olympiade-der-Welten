/**
 * ANGEBOTE ZWISCHEN TEAMS, LESEN (20.12., Stempel `angebotVorgang`, Doku `docs/regeln/angebote.md`). Nur Typen und reine Lesefunktionen ohne schwere
 * Abhaengigkeiten: Postfach, Profil und Liste duerfen dieses Modul im Browser laden. Gerechnet und gebucht wird in `angebot-vorgang.ts`.
 */
import { rueckkaufSatz } from "@/lib/market/rueckkauf";
import { frischVerlaengertText, istFrischVerlaengertGrund } from "@/lib/market/verlaengert-sperre";
import type { AngebotStatus, AngebotVorgangRecord, GameState } from "@/lib/data/olyDataTypes";
import { abloeseRatenBegrenzen, ratenAngebotText } from "@/lib/finance/abloese-raten";
import { klauselSaetze } from "@/lib/market/klauseln";
import { vorabOffen } from "@/lib/finance/transfer-geld-vorab";

export type { AngebotStatus, AngebotVorgangRecord };

/** Quelle der Postfach-Meldungen zu Angeboten. */
export const ANGEBOT_QUELLE = "angebot_vorgang";

/** Offene Vorgaenge: noch nicht entschieden oder noch nicht ausgefuehrt; sie halten Geld im Budget des Kaeufers fest. */
const LEBENDIG: ReadonlySet<AngebotStatus> = new Set(["offen", "gegenforderung", "angenommen"]);

export function angebotLebt(angebot: Pick<AngebotVorgangRecord, "status">): boolean {
  return LEBENDIG.has(angebot.status);
}

export function angeboteDerSaison(gameState: Pick<GameState, "seasonState" | "season">): AngebotVorgangRecord[] {
  return (gameState.seasonState.angebote ?? []).filter((eintrag) => eintrag.seasonId === gameState.season.id);
}

/**
 * Ist der Spieler dieses Verkaeufers schon zugesagt (angenommenes Angebot, noch nicht gebucht)? Dann darf ihn kein anderer Weg
 * (Verkaufs-Vormerkung, Vermittler, KI-Verkaufsrunde) an den freien Markt geben: sonst verfaellt die Zusage ohne Abloese.
 */
export function hatZugesagtenWechsel(
  gameState: Pick<GameState, "seasonState" | "season">,
  verkaeuferTeamId: string,
  playerId: string,
): boolean {
  return angeboteDerSaison(gameState).some(
    (eintrag) => eintrag.status === "angenommen" && eintrag.verkaeuferTeamId === verkaeuferTeamId && eintrag.playerId === playerId,
  );
}

/** Alle Angebote, die ein Team gemacht hat (lebendig zuerst, dann die jüngsten erledigten). */
export function angeboteVonKaeufer(gameState: Pick<GameState, "seasonState" | "season">, teamId: string): AngebotVorgangRecord[] {
  return sortiere(angeboteDerSaison(gameState).filter((eintrag) => eintrag.kaeuferTeamId === teamId));
}

/** Alle Angebote, die an ein Team gegangen sind. */
export function angeboteAnVerkaeufer(gameState: Pick<GameState, "seasonState" | "season">, teamId: string): AngebotVorgangRecord[] {
  return sortiere(angeboteDerSaison(gameState).filter((eintrag) => eintrag.verkaeuferTeamId === teamId));
}

function sortiere(liste: AngebotVorgangRecord[]): AngebotVorgangRecord[] {
  return liste
    .map((eintrag, index) => ({ eintrag, index }))
    .sort((a, b) => Number(angebotLebt(b.eintrag)) - Number(angebotLebt(a.eintrag)) || b.index - a.index)
    .map((zeile) => zeile.eintrag);
}

/** Das Geld, das ein Team fuer lebendige Angebote im Budget festhaelt. */
export function angebotReserviert(gameState: Pick<GameState, "seasonState" | "season">, teamId: string): number {
  return angeboteDerSaison(gameState)
    .filter((eintrag) => eintrag.kaeuferTeamId === teamId && angebotLebt(eintrag))
    .reduce((summe, eintrag) => summe + Math.max(0, (eintrag.reserviert ?? 0) - vorabOffen(gameState, "angebot", eintrag.id)), 0);
}

export const ANGEBOT_STATUS_TEXT: Record<AngebotStatus, string> = {
  offen: "wartet auf Antwort",
  gegenforderung: "Gegenforderung",
  angenommen: "angenommen, läuft im Fenster",
  abgelehnt: "abgelehnt",
  verfallen: "verfallen",
  ausgefuehrt: "ausgeführt",
  gescheitert: "gescheitert",
  zurueckgenommen: "zurückgenommen",
};

/** Ein Satz je Grund-Code (Absage, Verfall, Scheitern). */
/** Jeder Grund, den ein Angebot tragen oder eine Anfrage zurückbekommen kann, als deutscher Satz. Der Rohcode erscheint nie. */
const GRUND_TEXTE: Readonly<Record<string, string>> = {
  ki_bleibt: "Mehr bieten sie nicht",
  kaeufer_kein_platz: "Der Klub hat inzwischen keinen Kaderplatz mehr frei",
  kaeufer_kein_geld: "Dem Klub fehlt inzwischen das Geld dafür",
  klein_abgesagt: "Weit unter Marktwert: die Assistentin hat abgesagt",
  nicht_zu_haben: "Das Team gibt diesen Spieler nicht her",
  tisch_geplatzt: "Die Gegenseite ist vom Tisch aufgestanden",
  unverkaeuflich: "Unverkäuflich: das Team gibt diesen Spieler nie her",
  kader_am_minimum: "Das Team hat nur den Mindestkader und gibt keinen Spieler ab",
  zu_niedrig: "Das Angebot liegt zu weit unter dem, was das Team verlangt",
  zu_teuer: "Der Preis liegt über dem, was das Team zahlen will",
  keine_kasse: "Die Kasse des Teams trägt den Preis nicht",
  ki_zu_teuer: "Das Team ist ausgestiegen: der Preis liegt über dem, was es zahlen will",
  ki_keine_kasse: "Das Team ist ausgestiegen: seine Kasse oder der Vorstand tragen den Preis nicht",
  verhandlung_geplatzt: "Die Verhandlung ist geplatzt, das Team spricht eine Weile nicht mit dir",
  verhandlung_gesperrt: "Das Team spricht noch eine Weile nicht mit dir",
  spieler_nein: "Der Spieler hat abgelehnt, das Geschäft ist geplatzt",
  letztes_abgelehnt: "Du hast das letzte Angebot des Teams abgelehnt",
  letztes_angebot: "Das war ihr letztes Angebot",
  vertrag_endet: "Der Vertrag läuft aus, der Spieler ist bald ablösefrei",
  keine_antwort: "Es kam keine Antwort bis zum Spieltagsabschluss",
  spieler_nicht_mehr_im_kader: "Der Spieler ist inzwischen nicht mehr bei diesem Team",
  spieler_nicht_im_kader: "Der Spieler steht nicht in einem Kader",
  gehalt_zu_niedrig: "Der Spieler wechselt nur für mehr Gehalt als vereinbart",
  salary_demand_missing: "Für den Spieler liegt keine Gehaltsforderung vor",
  budget_reicht_nicht: "Das Budget reicht nicht (abzüglich anderer Zusagen und Pläne)",
  vorstand_transferbudget_nicht_freigegeben: "Der Vorstand gibt dafür nicht genug Transferbudget frei",
  vorstand_budget: "Der Vorstand gibt dafür nicht genug Transferbudget frei",
  vorstand_gehalt: "Der Vorstand gibt dafür nicht genug Gehaltsbudget frei",
  insufficient_cash: "Die Kasse reicht nicht",
  ueberboten: "Ein anderes Team hat für ihn mehr geboten",
  schon_verkauft: "Der Spieler ist schon fest an einen anderen Klub vergeben",
  player_sold_this_season_unavailable: "Du hast ihn in dieser Saison selbst abgegeben, er kommt nicht zurück",
  verletzt: "Der Spieler ist verletzt",
  kader_voll: "Der Kader ist voll",
  kein_tausch: "Die beiden Klubs haben in diesem Fenster schon in die andere Richtung gehandelt",
  tausch_kein_abnehmer: "Der Käufer findet keinen Abnehmer für den Spieler, den er vorher abgeben muss",
  tausch_abgang_nicht_verkaeuflich: "Der Tauschspieler lässt sich gerade nicht abgeben",
  tausch_kauf_nicht_moeglich: "Der Tausch ging nicht",
  kauf_nicht_moeglich: "Der Kauf ging nicht",
  verkauf_nicht_moeglich: "Der Verkauf ging nicht",
  regel_aus: "Angebote gibt es in diesem Spielstand nicht",
  kein_fenster: "Gerade ist kein Transferfenster offen",
  team_unbekannt: "Das Team gibt es nicht",
  eigenes_team: "Der Spieler gehört schon dir",
  betrag_ungueltig: "Der Betrag passt nicht",
  betrag_zu_hoch: "Der Betrag ist viel zu hoch",
  schon_offen_fuer_spieler: "Für ihn läuft schon ein Angebot von dir",
  zu_viele_offene: "Du hast zu viele offene Angebote",
  abmachung: "Eine Abmachung zwischen den Klubs verbietet das",
  angebot_unbekannt: "Das Angebot gibt es nicht mehr",
  nicht_dein_angebot: "Das ist nicht dein Angebot",
  nicht_mehr_offen: "Das Angebot ist nicht mehr offen",
};

export function angebotGrundText(grund: string | null | undefined): string {
  const code = (grund ?? "").trim();
  if (!code) return "";
  if (istFrischVerlaengertGrund(code)) return frischVerlaengertText(code);
  return GRUND_TEXTE[code] ?? "Das Geschäft kam nicht zustande";
}

export function angebotRolle(angebot: AngebotVorgangRecord, teamId: string): "kaeufer" | "verkaeufer" | null {
  if (angebot.kaeuferTeamId === teamId) return "kaeufer";
  if (angebot.verkaeuferTeamId === teamId) return "verkaeufer";
  return null;
}

/** Zahlweise des Gebots (Gesamtpreis, Sofortbetrag, Ratenzahl). */
export function gebotZahlweise(angebot: Pick<AngebotVorgangRecord, "betrag" | "sofort" | "raten">): { betrag: number; sofort: number; raten: number } {
  const b = abloeseRatenBegrenzen(angebot.raten, angebot.sofort, angebot.betrag);
  return { betrag: angebot.betrag, sofort: b.sofort, raten: b.raten };
}

/** Zahlweise der Gegenforderung; fehlen `gegenSofort`/`gegenRaten`, gilt die des Gebots (hoehere Ratensumme bei gleichem Sofortbetrag). */
export function gegenZahlweise(angebot: Pick<AngebotVorgangRecord, "betrag" | "sofort" | "raten" | "gegenBetrag" | "gegenSofort" | "gegenRaten">): { betrag: number; sofort: number; raten: number } | null {
  if (angebot.gegenBetrag == null) return null;
  const eigen = angebot.gegenRaten != null || angebot.gegenSofort != null;
  const b = abloeseRatenBegrenzen(eigen ? angebot.gegenRaten : angebot.raten, eigen ? angebot.gegenSofort : angebot.sofort, angebot.gegenBetrag);
  return { betrag: angebot.gegenBetrag, sofort: b.sofort, raten: b.raten };
}

/**
 * Ein Gebot oder eine Gegenforderung als Text im Football-Manager-Stil. Ohne Raten nur der Betrag („60 C“), mit Raten „30 C sofort + 40 C in 3 Raten“ bzw. „80 C in 4 Raten“.
 * `zahl` formatiert die Zahl ohne Einheit (die Aufrufer haben je ihr Zahlenformat).
 */
export function zahlweiseText(zahlweise: { betrag: number; sofort: number; raten: number }, zahl: (wert: number) => string): string {
  if (zahlweise.raten === 0) return `${zahl(zahlweise.betrag)} C`;
  return ratenAngebotText(zahlweise, (wert) => `${zahl(wert)} C`);
}

/** Das Gebot als Text (`zahlweiseText`). */
export function gebotText(angebot: Pick<AngebotVorgangRecord, "betrag" | "sofort" | "raten"> & { klauseln?: AngebotVorgangRecord["klauseln"] }, zahl: (wert: number) => string): string {
  // VERHANDLUNG-KLAUSELN (S7): Weiterverkaufsanteil und Einsatz-Bonus gehoeren zum Gebot und stehen ueberall dahinter, wo das Gebot steht (Postfach, Vorgemerkt, Kasten).
  const klauseln = klauselSaetze(angebot.klauseln, zahl);
  return `${zahlweiseText(gebotZahlweise(angebot), zahl)}${klauseln.length > 0 ? ` + ${klauseln.join(" + ")}` : ""}`;
}

/**
 * Die Gegenforderung als Text. Hatte das Gebot Raten und fordert der Verkaeufer alles sofort (Geldnot), steht dort „60 C sofort“ statt nur „60 C“, damit klar ist,
 * dass sich die Zahlweise geaendert hat. Ohne Gegenforderung `null`.
 */
export function gegenText(
  angebot: Pick<AngebotVorgangRecord, "betrag" | "sofort" | "raten" | "gegenBetrag" | "gegenSofort" | "gegenRaten" | "gegenRueckkauf">,
  zahl: (wert: number) => string,
): string | null {
  const z = gegenZahlweise(angebot);
  if (!z) return null;
  const dazu = angebot.gegenRueckkauf ? ` und ${rueckkaufSatz(angebot.gegenRueckkauf)}` : "";
  if (z.raten === 0 && gebotZahlweise(angebot).raten > 0) return `${zahl(z.betrag)} C sofort${dazu}`;
  return zahlweiseText(z, zahl) + dazu;
}
