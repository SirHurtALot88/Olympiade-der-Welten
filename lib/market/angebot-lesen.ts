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
export function angebotGrundText(grund: string | null | undefined): string {
  const code = (grund ?? "").trim();
  if (!code) return "";
  if (code === "ki_bleibt") return "Mehr bieten sie nicht";
  if (code === "klein_abgesagt") return "Weit unter Marktwert: die Assistentin hat abgesagt";
  if (code === "nicht_zu_haben") return "Das Team gibt ihn nicht her";
  if (code === "tisch_geplatzt") return "Die Gegenseite ist vom Tisch aufgestanden";
  if (code === "unverkaeuflich") return "Unverkäuflich: das Team gibt diesen Spieler nie her";
  if (istFrischVerlaengertGrund(code)) return frischVerlaengertText(code);
  if (code === "kader_am_minimum") return "Das Team hat nur den Mindestkader und gibt keinen Spieler ab";
  if (code === "zu_niedrig") return "Das Angebot liegt zu weit unter dem, was das Team verlangt";
  if (code === "ki_zu_teuer") return "Das Team ist ausgestiegen: der Preis liegt über dem, was es zahlen will";
  if (code === "ki_keine_kasse") return "Das Team ist ausgestiegen: seine Kasse oder der Vorstand tragen den Preis nicht";
  if (code === "verhandlung_geplatzt") return "Die Verhandlung ist geplatzt, das Team spricht eine Weile nicht mit dir";
  if (code === "spieler_nein") return "Der Spieler hat abgelehnt, das Geschäft ist geplatzt";
  if (code === "letztes_abgelehnt") return "Du hast das letzte Angebot des Teams abgelehnt";
  if (code === "vertrag_endet") return "Der Vertrag läuft aus, der Spieler ist bald ablösefrei";
  if (code === "keine_antwort") return "Es kam keine Antwort bis zum Spieltagsabschluss";
  if (code === "spieler_nicht_mehr_im_kader") return "Der Spieler ist inzwischen nicht mehr bei diesem Team";
  if (code === "budget_reicht_nicht") return "Das Budget reicht nicht (abzüglich anderer Zusagen und Pläne)";
  if (code === "vorstand_transferbudget_nicht_freigegeben" || code === "vorstand_budget") return "Der Vorstand gibt dafür nicht genug Transferbudget frei";
  if (code === "vorstand_gehalt") return "Der Vorstand gibt dafür nicht genug Gehaltsbudget frei";
  if (code === "insufficient_cash") return "Die Kasse reicht nicht";
  if (code === "ueberboten") return "Ein anderes Team hat für ihn mehr geboten";
  if (code === "schon_verkauft") return "Der Spieler ist schon fest an einen anderen Klub vergeben";
  if (code === "verletzt") return "Der Spieler ist verletzt";
  if (code === "kader_voll") return "Der Kader ist voll";
  if (code === "kauf_nicht_moeglich") return "Der Kauf ging nicht";
  if (code === "verkauf_nicht_moeglich") return "Der Verkauf ging nicht";
  return code;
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
