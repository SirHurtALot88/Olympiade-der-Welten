/**
 * FESTE VERKÄUFE (22.12.): Verkäufe eines Teams, die im nächsten Fenster sicher laufen, zählen schon beim Einigen als Geld, Gehaltsplatz und Kaderplatz.
 *
 * Fest heißt: ein angenommenes Angebot (Klub hier oder im Ausland; kein offenes Spielergespräch und keine offene Bestätigung mehr) oder ein vorgemerkter Verkauf an den Markt.
 * Nicht fest: Transferliste, Wunschpreis, offene Angebote, Vermittler-Auftrag, Auflösung ohne Käufer.
 *
 * Geld, das mit der Bestätigung schon geflossen ist (`transfer-geld-sofort`), zählt hier nicht noch einmal.
 * Nur Lesen und Rechnen, nichts wird gebucht. Browser-tauglich wie `vormerk-anzeige.ts`.
 */
import type { GameState, Player, RosterEntry, TransferHistoryEntry } from "@/lib/data/olyDataTypes";
import { ersteRateSaisonFuerAngebot, ratenAnteilDerSaison } from "@/lib/finance/abloese-raten";
import { vorabGebuehr, vorabOffen } from "@/lib/finance/transfer-geld-vorab";
import { vermittlerGebuehrVon } from "@/lib/market/vermittler-gebuehr";
import { vermittlerBieterAktivFuer } from "@/lib/resolve/vermittler-bieter";
import { marktAbgabeFuer } from "@/lib/market/abgabe-aufloesung";
import { angebotWartetAufBestaetigung, gespraechOffen } from "@/lib/market/abschluss-bestaetigung";
import { buildExpectedSellValueForRosterEntry } from "@/lib/market/transfermarkt-expected-sell-value";

export type FesterVerkauf = {
  teamId: string;
  playerId: string;
  activePlayerId: string;
  name: string;
  /** Was diese Saison in die Kasse kommt (netto, bei Raten nur der Anteil dieser Saison). Beim Marktverkauf die Schätzung von heute. */
  erloes: number;
  quelle: "angebot" | "auslandsangebot" | "vormerkung";
  /** Vermittlergebühr, die in `erloes` schon abgezogen ist. */
  gebuehr?: number;
};

const r2 = (wert: number) => Math.round(wert * 100) / 100;

export { gespraechOffen };

export function festeVerkaeufeFuer(gameState: GameState, teamId: string): FesterVerkauf[] {
  const seasonId = gameState.season.id;
  const angebote = (gameState.seasonState.angebote ?? []).filter(
    (a) => a.seasonId === seasonId && a.verkaeuferTeamId === teamId && a.status === "angenommen" && !gespraechOffen(gameState, a) && !angebotWartetAufBestaetigung(gameState, a),
  );
  const ausland = (gameState.seasonState.auslandsAngebotListe ?? []).filter((a) => a.seasonId === seasonId && a.teamId === teamId && a.status === "angenommen");
  const vormerkungen = (gameState.seasonState.verkaufVormerkungen ?? []).filter((v) => v.teamId === teamId && !v.vermittler);
  if (angebote.length + ausland.length + vormerkungen.length === 0) return [];

  const liste: FesterVerkauf[] = [];
  const nimm = (playerId: string, quelle: FesterVerkauf["quelle"], brutto: number | null, schonDa = 0, gebuehr = 0) => {
    if (liste.some((v) => v.playerId === playerId)) return;
    const eintrag: RosterEntry | undefined = gameState.rosters.find((r) => r.teamId === teamId && r.playerId === playerId);
    const spieler: Player | undefined = gameState.players.find((p) => p.id === playerId);
    if (!eintrag || !spieler) return;
    if (quelle === "vormerkung" && marktAbgabeFuer(gameState, eintrag)) return;
    let schaetzung: ReturnType<typeof buildExpectedSellValueForRosterEntry> = null;
    try {
      schaetzung = buildExpectedSellValueForRosterEntry(gameState, spieler, eintrag);
    } catch {
      schaetzung = null;
    }
    // Angebot: der vereinbarte Preis, abzüglich derselben Ausstiegskosten wie jeder Verkauf.
    const erloes = brutto == null ? (schaetzung?.expectedSellValue ?? null) : brutto - gebuehr - (schaetzung?.buyoutCost ?? 0);
    if (erloes == null || !Number.isFinite(erloes)) return;
    // TRANSFER_GELD_SOFORT: was schon in der Kasse ist, kommt im Fenster nicht noch einmal.
    liste.push({ teamId, playerId, activePlayerId: eintrag.id, name: spieler.name, erloes: r2(schonDa > 0 ? Math.max(0, erloes - schonDa) : erloes), quelle, ...(gebuehr > 0 ? { gebuehr } : {}) });
  };

  for (const a of angebote) {
    const anteil = ratenAnteilDerSaison(gameState, { betrag: a.betrag, raten: a.raten, sofort: a.sofort, ersteRateSaison: ersteRateSaisonFuerAngebot(gameState) });
    nimm(a.playerId, "angebot", anteil.dieseSaison, vorabOffen(gameState, "angebot", a.id) - vorabGebuehr(gameState, "angebot", a.id), vermittlerGebuehrVon(gameState, a));
  }
  for (const a of ausland) nimm(a.playerId, "auslandsangebot", a.betrag, vorabOffen(gameState, "ausland", a.id) - vorabGebuehr(gameState, "ausland", a.id), vermittlerGebuehrVon(gameState, a));
  for (const v of vormerkungen) nimm(v.playerId, "vormerkung", null);
  return liste;
}

/**
 * Der Spielstand, als wären die festen Verkäufe schon gebucht: Spieler weg, Erlös in der Kasse und als Verkauf im Protokoll (für den Vorstandstopf).
 * NUR zum Prüfen, ob ein Kauf bezahlbar ist, nie speichern.
 */
export function standMitFestenVerkaeufen(gameState: GameState, teamId: string): { gameState: GameState; verkaeufe: FesterVerkauf[] } {
  const verkaeufe = festeVerkaeufeFuer(gameState, teamId);
  if (verkaeufe.length === 0) return { gameState, verkaeufe };
  const weg = new Set(verkaeufe.map((v) => v.activePlayerId));
  // Ohne die Regel `vermittlerBieter` prüft der Kauf wie bisher ohne Abzug der Gebühr (laufende Spielstände buchen gleich).
  const zurueck = vermittlerBieterAktivFuer(gameState) ? 0 : 1;
  const summe = verkaeufe.reduce((s, v) => s + v.erloes + zurueck * (v.gebuehr ?? 0), 0);
  const buchungen = verkaeufe.map(
    (v) =>
      ({
        id: `fest-${v.activePlayerId}`,
        seasonId: gameState.season.id,
        matchdayId: gameState.matchdayState?.matchdayId ?? null,
        transferType: "sell",
        fromTeamId: teamId,
        toTeamId: null,
        playerId: v.playerId,
        fee: v.erloes + zurueck * (v.gebuehr ?? 0),
        netCashImpact: v.erloes + zurueck * (v.gebuehr ?? 0),
      }) as unknown as TransferHistoryEntry,
  );
  return {
    verkaeufe,
    gameState: {
      ...gameState,
      teams: gameState.teams.map((t) => (t.teamId === teamId ? { ...t, cash: r2((t.cash ?? 0) + summe) } : t)),
      rosters: gameState.rosters.filter((r) => !weg.has(r.id)),
      // Die Vormerkung ist damit verbraucht, sonst zöge `kaderMitZusagen` denselben Platz ein zweites Mal ab.
      seasonState: { ...gameState.seasonState, verkaufVormerkungen: (gameState.seasonState.verkaufVormerkungen ?? []).filter((v) => !(v.teamId === teamId && verkaeufe.some((f) => f.playerId === v.playerId))) },
      transferHistory: [...(gameState.transferHistory ?? []), ...buchungen],
    },
  };
}
