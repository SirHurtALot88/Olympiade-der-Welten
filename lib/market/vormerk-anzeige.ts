/**
 * VORMERKUNGEN ANZEIGEN (Chris 19.12., Stempel `transferImmer`): EINE Rechenstelle fuer alle Orte, an denen vorgemerkte Transfers sichtbar werden
 * (Transferchronik, Finanzseite, Kader-Marker, Kopfzeile der Team-Seite, Draft). Nur Lesen und Rechnen, nichts wird gebucht.
 *
 * Client-sicher: liest `seasonState.kaufVormerkungen`, `verkaufVormerkungen` und `verlaengerungVormerkungen` direkt und nimmt nur die Fensterlogik aus
 * `vormerk-regel.ts`. Die Dienste, die ausfuehren (`kauf-vormerkung.ts`, `verlaengerung-vormerkung.ts`), ziehen node:crypto und bleiben draussen.
 * Die Liste auf dem Transfermarkt (`vormerk-liste.ts`, Server) liest dieselben Felder; `tests/vormerk-anzeige.test.ts` haelt beide gleich.
 *
 * Regeln: Je Team getrennt (nur das uebergebene Team). Ohne Stempel `transferImmer` bzw. mit `OLY_TRANSFER_IMMER=alt` gibt es keine Reservierung
 * und die Anzeige bleibt leer, soweit nichts vorgemerkt ist. Fremde Teams zeigt niemand (Nebel): die Aufrufer fragen nur das eigene Team.
 */
import { vorabGebuehr, vorabOffen } from "@/lib/finance/transfer-geld-vorab";
import { zusageWartet } from "@/lib/market/abschluss-bestaetigung";
import type { GameState, Player, RosterEntry } from "@/lib/data/olyDataTypes";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { vermittlerGebuehrVon } from "@/lib/market/vermittler-gebuehr";
import { marktAbgabeMitVerzicht } from "@/lib/market/aufloesung-verzicht";
import { buildExpectedSellValueForRosterEntry } from "@/lib/market/transfermarkt-expected-sell-value";
import { vermittlerAngebotStand } from "@/lib/market/vermittler-stand";
import { transferImmerAktiv, VORMERK_FENSTER_ZU, mitteFensterVoraus, type VormerkFenster } from "@/lib/market/vormerk-regel";
import { wechselFensterLiegtVoraus } from "@/lib/market/transfer-wechsel-fenster";
import { laufzeitAuswahlText, naechsteSaisonNummer } from "@/lib/contracts/vertragsende";

const r2 = (wert: number) => Math.round(wert * 100) / 100;

export type VormerkKauf = {
  playerId: string;
  name: string;
  /** Im Budget reservierter Betrag (nur mit Stempel), sonst 0. */
  reserviert: number;
  marktwertDamals: number | null;
  /** Geschaetztes Jahresgehalt des Zugangs (Forderung heute), `null` ohne Wert. */
  gehaltSchaetzung: number | null;
  fenster: VormerkFenster | null;
  fensterText: string;
  vonKi: boolean;
  /** Verhandelte Einigung: Ablöse und Gehalt stehen fest (`lib/market/kauf-zusage.ts`). */
  zugesagt?: boolean;
  /** ABSCHLUSS_BESTAETIGUNG: einig, aber „Akzeptieren“ fehlt noch. */
  wartet?: boolean;
};

export type VormerkVerkauf = {
  activePlayerId: string;
  playerId: string;
  name: string;
  marktwertDamals: number | null;
  /** Erwarteter Erloes heute (netto, wie der Verkaufsdialog), `null` ohne Wert oder beim Vermittler. Bei einer Aufloesung negativ (Abfindung). */
  erloesSchaetzung: number | null;
  /** Abgabe ohne Kaeufer (`marktAbgabeFuer`): kein Verkauf, der Vertrag wird aufgeloest und die Abfindung faellig. `null` sonst. */
  aufloesung: { abfindung: number } | null;
  /** Aktuelles Jahresgehalt, das mit dem Abgang wegfaellt. */
  gehalt: number;
  fenster: VormerkFenster;
  fensterText: string;
  /** Vermittler: er sucht noch, ein Angebot wartet auf die Antwort, oder es ist zugesagt. `null` ohne Vermittler. */
  lage: "sucht" | "angebot" | "zugesagt" | null;
  /** Spielervermittler: kein garantierter Verkauf, nur eine Spanne. */
  vermittler: { preisMin: number; preisMax: number } | null;
};

export type VormerkVerlaengerung = {
  activePlayerId: string;
  playerId: string;
  name: string;
  laufzeit: number;
};

export type VormerkAnzeige = {
  regelAktiv: boolean;
  kaeufe: VormerkKauf[];
  verkaeufe: VormerkVerkauf[];
  verlaengerungen: VormerkVerlaengerung[];
  /** Summe der reservierten Kaeufe (0 ohne Stempel). */
  reserviert: number;
  /** Summe der erwarteten Erloese direkter Verkaeufe (ohne Vermittler: dort gibt es keine Garantie). */
  erloesErwartet: number;
  /** Jahresgehalt aller vorgemerkten Zugaenge (Schaetzung) und aller vorgemerkten Abgaenge (aktuell). */
  gehaltZugang: number;
  gehaltAbgang: number;
  kasse: number | null;
  /** Kasse minus Reservierung, nie unter 0. */
  frei: number | null;
  /** Anzahl aller Vormerkungen dieses Teams (Kauf, Verkauf, Verlaengerung). */
  anzahl: number;
};

export function leereVormerkAnzeige(kasse: number | null = null): VormerkAnzeige {
  return { regelAktiv: false, kaeufe: [], verkaeufe: [], verlaengerungen: [], reserviert: 0, erloesErwartet: 0, gehaltZugang: 0, gehaltAbgang: 0, kasse, frei: kasse, anzahl: 0 };
}

/** Das naechste Fenster, in dem eine jetzt gemachte KAUF-Vormerkung laeuft (gleiche Antwort wie `naechstesKaufFenster`, aber client-sicher). */
function naechstesKaufFensterClient(gameState: GameState): VormerkFenster | null {
  if (mitteFensterVoraus(gameState)) return "mitte";
  if (wechselFensterLiegtVoraus(gameState)) return "wechsel";
  return null;
}

function gehaltSchaetzungFuer(spieler: Player | undefined): number | null {
  if (!spieler) return null;
  const wert = resolvePlayerEconomyContract({ player: spieler }).salary;
  return wert != null && Number.isFinite(wert) && wert > 0 ? r2(wert) : null;
}

export function vormerkAnzeigeFuer(gameState: GameState, teamId: string): VormerkAnzeige {
  const team = gameState.teams.find((eintrag) => eintrag.teamId === teamId);
  const kasse = team?.cash ?? null;
  const roh = gameState.seasonState;
  const kaufListe = (roh.kaufVormerkungen ?? []).filter((eintrag) => eintrag.teamId === teamId);
  // Nur wer noch im Kader steht: aeltere Spielstaende tragen Auftraege fuer laengst Verkaufte.
  const verkaufListe = (roh.verkaufVormerkungen ?? []).filter(
    (eintrag) => eintrag.teamId === teamId && gameState.rosters.some((r) => r.id === eintrag.activePlayerId && r.teamId === teamId),
  );
  const verlaengerungListe = (roh.verlaengerungVormerkungen ?? []).filter((eintrag) => eintrag.teamId === teamId);
  const regelAktiv = transferImmerAktiv(gameState);
  if (kaufListe.length + verkaufListe.length + verlaengerungListe.length === 0) return { ...leereVormerkAnzeige(kasse), regelAktiv };

  const spielerNach = new Map<string, Player>();
  const nameVon = (playerId: string) => {
    let spieler = spielerNach.get(playerId);
    if (!spieler) {
      spieler = gameState.players.find((eintrag) => eintrag.id === playerId);
      if (spieler) spielerNach.set(playerId, spieler);
    }
    return spieler;
  };
  const kaufFenster = naechstesKaufFensterClient(gameState);
  const verkaufFenster: VormerkFenster = mitteFensterVoraus(gameState) ? "mitte" : "wechsel";

  const kaeufe: VormerkKauf[] = kaufListe.map((k) => ({
    playerId: k.playerId,
    name: nameVon(k.playerId)?.name ?? "Spieler",
    reserviert: regelAktiv ? Math.max(0, k.reserviert ?? 0) : 0,
    marktwertDamals: k.marktwertDamals ?? null,
    gehaltSchaetzung: k.zusage ? r2(k.zusage.jahresGehaelter[0] ?? k.zusage.gehalt) : gehaltSchaetzungFuer(nameVon(k.playerId)),
    zugesagt: Boolean(k.zusage) && !zusageWartet(k),
    wartet: zusageWartet(k),
    fenster: kaufFenster,
    fensterText: kaufFenster ? VORMERK_FENSTER_ZU[kaufFenster] : "im nächsten Fenster",
    vonKi: k.quelle === "ki",
  }));

  const verkaeufe: VormerkVerkauf[] = verkaufListe.map((v) => {
    const eintrag: RosterEntry | undefined = gameState.rosters.find((r) => r.id === v.activePlayerId);
    const spieler = nameVon(v.playerId);
    let erloes: number | null = null;
    const aufloesung = !v.vermittler && eintrag ? marktAbgabeMitVerzicht(gameState, eintrag) : null;
    const stand = v.vermittler ? vermittlerAngebotStand(gameState, teamId, v.playerId) : null;
    const lage: VormerkVerkauf["lage"] = !v.vermittler ? null : !stand ? "sucht" : stand.status === "offen" ? "angebot" : "zugesagt";
    if (lage === "zugesagt") {
      // TRANSFER_GELD_SOFORT: was schon in der Kasse ist, wird nicht noch einmal erwartet.
      const art = stand!.ausland ? "ausland" : "angebot";
      erloes = stand!.betrag - vermittlerGebuehrVon(gameState, { betrag: stand!.betrag, vermittler: true }) - (vorabOffen(gameState, art, stand!.angebotId) - vorabGebuehr(gameState, art, stand!.angebotId));
    } else if (aufloesung) {
      erloes = -aufloesung.abfindung;
    } else if (!v.vermittler && eintrag && spieler) {
      try {
        erloes = buildExpectedSellValueForRosterEntry(gameState, spieler, eintrag)?.expectedSellValue ?? null;
      } catch {
        // Eine Schaetzung darf nie die Seite kosten: ohne Wert zeigt die Anzeige „—“.
        erloes = null;
      }
    }
    return {
      activePlayerId: v.activePlayerId,
      playerId: v.playerId,
      name: spieler?.name ?? "Spieler",
      marktwertDamals: v.marktwertDamals ?? null,
      lage,
      erloesSchaetzung: erloes != null ? r2(erloes) : null,
      aufloesung,
      gehalt: r2(eintrag?.salary ?? 0),
      fenster: verkaufFenster,
      fensterText: VORMERK_FENSTER_ZU[verkaufFenster],
      vermittler: v.vermittler ? { preisMin: v.vermittler.preisMin, preisMax: v.vermittler.preisMax } : null,
    };
  });

  const verlaengerungen: VormerkVerlaengerung[] = verlaengerungListe.map((l) => ({
    activePlayerId: l.activePlayerId,
    playerId: l.playerId,
    name: nameVon(l.playerId)?.name ?? "Spieler",
    laufzeit: l.laufzeit,
  }));

  const reserviert = r2(kaeufe.reduce((summe, k) => summe + k.reserviert, 0));
  return {
    regelAktiv,
    kaeufe,
    verkaeufe,
    verlaengerungen,
    reserviert,
    erloesErwartet: r2(verkaeufe.reduce((summe, v) => summe + (v.erloesSchaetzung ?? 0), 0)),
    gehaltZugang: r2(kaeufe.reduce((summe, k) => summe + (k.gehaltSchaetzung ?? 0), 0)),
    gehaltAbgang: r2(verkaeufe.filter(gehtSicher).reduce((summe, v) => summe + v.gehalt, 0)),
    kasse,
    frei: kasse != null ? Math.max(0, r2(kasse - reserviert)) : null,
    anzahl: kaeufe.length + verkaeufe.length + verlaengerungen.length,
  };
}

/** Geht der Spieler (vorgemerkt oder zugesagt)? Ein Auftrag, zu dem noch gesucht oder gefragt wird, zaehlt nicht. */
export function gehtSicher(v: Pick<VormerkVerkauf, "lage">): boolean {
  return v.lage == null || v.lage === "zugesagt";
}

/** Das Wort an der Marke bzw. Zeile: „geht“ erst nach der Zusage. */
export function verkaufsWort(v: Pick<VormerkVerkauf, "lage">): "geht" | "Vermittler sucht" | "Angebot" {
  return v.lage === "sucht" ? "Vermittler sucht" : v.lage === "angebot" ? "Angebot" : "geht";
}

/** Spieler-Marker fuer Kader-Listen: „geht“ (Verkauf vorgemerkt), „verlängert“ (Verlängerung vorgemerkt) je Kader-Eintrag. */
export type VormerkMarker = { art: "geht" | "offen" | "verlaengert"; text: string; titel: string };

export function vormerkMarkerNachEintrag(anzeige: VormerkAnzeige, gameState: GameState): Map<string, VormerkMarker> {
  const karte = new Map<string, VormerkMarker>();
  for (const l of anzeige.verlaengerungen) {
    karte.set(l.activePlayerId, {
      art: "verlaengert",
      text: "bleibt",
      titel: `Verlängerung zugesagt: ${laufzeitAuswahlText(gameState, l.laufzeit, naechsteSaisonNummer(gameState))}; läuft mit den Verträgen zum Saisonende.`,
    });
  }
  for (const v of anzeige.verkaeufe) {
    karte.set(v.activePlayerId, {
      art: gehtSicher(v) ? "geht" : "offen",
      text: verkaufsWort(v),
      titel: v.lage === "sucht"
        ? "Vermittler beauftragt: er sucht einen Klub (kein garantierter Verkauf)."
        : v.lage === "angebot"
        ? "Der Vermittler hat ein Angebot gebracht: nimm es im Postfach an oder lehne es ab."
        : v.lage === "zugesagt"
        ? `Zugesagt: geht ${v.fensterText}.`
        : v.aufloesung
          ? `Auflösung zugesagt: geht ${v.fensterText} ohne Erlös, Abfindung etwa ${v.aufloesung.abfindung.toFixed(1).replace(".", ",")} C. Bis dahin spielt er weiter.`
          : `Verkauf zugesagt: geht ${v.fensterText} zum dann gültigen Wert. Bis dahin spielt er weiter.`,
    });
  }
  return karte;
}
