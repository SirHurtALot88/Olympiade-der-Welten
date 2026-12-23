/**
 * VERKAUF VORMERKEN (Chris 18.12., Stempel `seasonState.transferMitte`, Regel `lib/resolve/transfer-mitte.ts`).
 *
 * Chris: Spieler soll man zu JEDER Zeit verkaufen koennen — dann muss aber eine Warnung kommen, dass sie erst zum naechsten Fenster
 * (Saisonmitte oder Saisonende) gehen, und zu dem Wert, den sie DANN haben. So verhindert das Spiel, dass man einen Spieler
 * rauswirft, nachdem eine Disziplin gerade super lief (Meta-Gaming); wer ihn wirklich los werden will, merkt ihn vor. Einen Sofort-Verkauf
 * (mit Abschlag) gibt es nicht (Chris 18.12. 22:04): sonst koennte man verletzte Spieler abgeben, wann es passt. Der „Abschlag“ ist die
 * Restlaufzeit, die der Verkaeufer bis zum Fenster weiterzahlt. Kaeufe: `kauf-vormerkung.ts`.
 *
 * Eine Vormerkung ist reine Absicht: der Spieler bleibt im Kader, spielt weiter, wird weiter bezahlt. Erst wenn das Fenster offen ist
 * (`fuehreVerkaufsVormerkungenAus`, gerufen nach dem Spieltagsabschluss), laeuft der normale Verkaufsweg zum Preis dieses Zeitpunkts.
 * Je Team getrennt; zurueckgenommen werden darf jederzeit bis dahin.
 */
import { frischVerlaengertGrund, type FrischVerlaengertGrund } from "@/lib/market/verlaengert-sperre";
import { hatZugesagtenWechsel } from "@/lib/market/angebot-lesen";
import { istUnverkaeuflich } from "@/lib/market/unverkaeuflich";
import type { GameLogEntry, GameState } from "@/lib/data/olyDataTypes";
import { transferMitteAktiv } from "@/lib/market/transfer-mitte-fenster";
import { zieheVermittlerAngeboteZurueck } from "@/lib/market/vermittler-angebot";
import { fuehreVermittlerAuftraegeAus } from "@/lib/market/spielervermittler-markt";
import { executeLocalTransfermarktSell } from "@/lib/market/transfermarkt-local-service";
import type { PersistenceService } from "@/lib/persistence/types";
import { isTransferSellPhaseOpen } from "@/lib/market/transfer-window-policy";
import { transferImmerAktiv, vormerkGrundText } from "@/lib/market/vormerk-regel";

export type VerkaufVormerkung = NonNullable<GameState["seasonState"]["verkaufVormerkungen"]>[number];

export type VormerkenErgebnis =
  | { ok: true; gameState: GameState; vormerkung: VerkaufVormerkung }
  | { ok: false; grund: VormerkenAblehnung };

export type VormerkenAblehnung =
  | "regel_aus"
  | "fenster_offen_direkt_verkaufen"
  | "spieler_nicht_im_team"
  | "schon_vorgemerkt"
  | "unverkaeuflich"
  | FrischVerlaengertGrund;

export function vormerkungenFuer(gameState: GameState, teamId: string): VerkaufVormerkung[] {
  // Wer das Team schon verlassen hat (z. B. ueber ein angenommenes Angebot), ist nicht mehr vorgemerkt.
  return (gameState.seasonState.verkaufVormerkungen ?? []).filter((eintrag) => eintrag.teamId === teamId && gameState.rosters.some((r) => r.id === eintrag.activePlayerId));
}

export function istVorgemerkt(gameState: GameState, teamId: string, activePlayerId: string): boolean {
  return vormerkungenFuer(gameState, teamId).some((eintrag) => eintrag.activePlayerId === activePlayerId);
}

/** Merkt einen Spieler zum Verkauf vor. Rein; im offenen Fenster wird nicht vorgemerkt, sondern direkt verkauft. */
export function merkeVerkaufVor(
  gameState: GameState,
  input: { teamId: string; activePlayerId: string; marktwert?: number | null },
): VormerkenErgebnis {
  if (!transferMitteAktiv(gameState)) return { ok: false, grund: "regel_aus" };
  if (isTransferSellPhaseOpen(gameState)) return { ok: false, grund: "fenster_offen_direkt_verkaufen" };
  const eintrag = gameState.rosters.find((roster) => roster.id === input.activePlayerId);
  if (!eintrag || eintrag.teamId !== input.teamId) return { ok: false, grund: "spieler_nicht_im_team" };
  if (istUnverkaeuflich(gameState, eintrag.playerId)) return { ok: false, grund: "unverkaeuflich" };
  const frisch = frischVerlaengertGrund(gameState, eintrag.playerId);
  if (frisch) return { ok: false, grund: frisch };
  if (istVorgemerkt(gameState, input.teamId, input.activePlayerId)) return { ok: false, grund: "schon_vorgemerkt" };
  const vormerkung: VerkaufVormerkung = {
    id: `vormerkung-${input.teamId}-${input.activePlayerId}`,
    teamId: input.teamId,
    activePlayerId: input.activePlayerId,
    playerId: eintrag.playerId,
    seasonId: gameState.season.id,
    vorgemerktAm: gameState.matchdayState.matchdayId ?? null,
    marktwertDamals: input.marktwert ?? null,
  };
  return {
    ok: true,
    vormerkung,
    gameState: {
      ...gameState,
      seasonState: {
        ...gameState.seasonState,
        verkaufVormerkungen: [...(gameState.seasonState.verkaufVormerkungen ?? []), vormerkung],
      },
    },
  };
}

/** Nimmt eine Vormerkung zurueck. Rein; dieselbe Referenz, wenn nichts vorgemerkt war. */
export function nimmVormerkungZurueck(gameState: GameState, teamId: string, activePlayerId: string): GameState {
  if (!istVorgemerkt(gameState, teamId, activePlayerId)) return gameState;
  return {
    // Mit dem Auftrag endet auch ein noch unbeantwortetes Angebot des Vermittlers (eine Zusage bleibt).
    ...zieheVermittlerAngeboteZurueck(gameState, teamId, activePlayerId),
    seasonState: {
      ...zieheVermittlerAngeboteZurueck(gameState, teamId, activePlayerId).seasonState,
      verkaufVormerkungen: (gameState.seasonState.verkaufVormerkungen ?? []).filter(
        (eintrag) => !(eintrag.teamId === teamId && eintrag.activePlayerId === activePlayerId),
      ),
    },
  };
}

export type VormerkungAusfuehrung = {
  teamId: string;
  activePlayerId: string;
  ergebnis: "verkauft" | "entfallen" | "nicht_moeglich";
  erloes?: number;
  /** Grund-Code, warum der Verkauf nicht ging (Stempel `transferImmer`: dann faellt die Vormerkung mit diesem Grund weg). */
  grund?: string;
};

/**
 * Fuehrt alle Vormerkungen aus, sobald ein Verkaufsfenster offen ist (Saisonmitte oder Saisonende). Wird nach dem Spieltagsabschluss
 * gerufen; ohne offenes Fenster oder ohne Vormerkung passiert nichts. Verkauft ueber den normalen Weg (Preis, Vorstand, Aufstellung wie ein
 * Handverkauf). Ein Spieler, der nicht mehr im Team ist, faellt weg; ein Verkauf, der nicht geht, bleibt vorgemerkt.
 */
export function fuehreVerkaufsVormerkungenAus(input: {
  saveId: string;
  persistence: PersistenceService;
}): VormerkungAusfuehrung[] {
  const save = input.persistence.getSaveById(input.saveId);
  if (!save) return [];
  const alle = save.gameState.seasonState.verkaufVormerkungen ?? [];
  if (alle.length === 0 || !isTransferSellPhaseOpen(save.gameState)) return [];
  // SPIELERVERMITTLER: die Auftraege mit Feld `vermittler` sucht `fuehreVermittlerAuftraegeAus` ein echtes Team (unten); hier laufen nur die normalen.
  const offene = alle.filter((eintrag) => !eintrag.vermittler);

  const ergebnisse: VormerkungAusfuehrung[] = [];
  for (const vormerkung of offene) {
    const aktuell = input.persistence.getSaveById(input.saveId);
    if (!aktuell) break;
    const imKader = aktuell.gameState.rosters.some(
      (roster) => roster.id === vormerkung.activePlayerId && roster.teamId === vormerkung.teamId,
    );
    if (!imKader) {
      ergebnisse.push({ teamId: vormerkung.teamId, activePlayerId: vormerkung.activePlayerId, ergebnis: "entfallen" });
      continue;
    }
    // Schon an ein anderes Team zugesagt: nicht an den freien Markt geben. Die Vormerkung bleibt, bis der Wechsel gebucht ist (dann entfaellt sie).
    if (hatZugesagtenWechsel(aktuell.gameState, vormerkung.teamId, vormerkung.playerId)) continue;
    const verkauf = executeLocalTransfermarktSell({
      saveId: input.saveId,
      seasonId: aktuell.gameState.season.id,
      teamId: vormerkung.teamId,
      activePlayerId: vormerkung.activePlayerId,
      transferSource: "verkauf_vormerkung",
      idempotencyKey: `vormerkung:${vormerkung.id}:${aktuell.gameState.season.id}:${aktuell.gameState.season.currentMatchday}`,
    });
    ergebnisse.push({
      teamId: vormerkung.teamId,
      activePlayerId: vormerkung.activePlayerId,
      ergebnis: verkauf.activePlayerRemoved ? "verkauft" : "nicht_moeglich",
      erloes: verkauf.netProceeds ?? undefined,
      grund: verkauf.activePlayerRemoved ? undefined : verkauf.blockingReasons?.[0] ?? "verkauf_nicht_moeglich",
    });
  }

  // Erledigte und entfallene Vormerkungen raus, die nicht ausfuehrbaren bleiben; je Verkauf eine Zeile im Verlauf.
  const nachher = input.persistence.getSaveById(input.saveId);
  if (!nachher) return ergebnisse;
  // Stempel `transferImmer`: nichts bleibt liegen. Was im Fenster nicht geht, faellt mit Begruendung weg (eine Zeile im Verlauf).
  const immer = transferImmerAktiv(nachher.gameState);
  const erledigt = new Set(
    ergebnisse.filter((e) => immer || e.ergebnis !== "nicht_moeglich").map((e) => `${e.teamId}:${e.activePlayerId}`),
  );
  const zeilen: GameLogEntry[] = ergebnisse
    .filter((e) => immer || e.ergebnis === "verkauft")
    .map((e) => {
      const vormerkung = offene.find((v) => v.teamId === e.teamId && v.activePlayerId === e.activePlayerId);
      const spieler = nachher.gameState.players.find((p) => p.id === vormerkung?.playerId);
      const team = nachher.gameState.teams.find((t) => t.teamId === e.teamId);
      return {
        id: `vormerkung-log-${e.teamId}-${e.activePlayerId}-${Date.now()}`,
        type: "transfer" as const,
        message:
          e.ergebnis !== "verkauft"
            ? `Zugesagter Verkauf geplatzt: ${spieler?.name ?? "Spieler"} (${team?.name ?? e.teamId}), ${vormerkGrundText(e.ergebnis === "entfallen" ? "spieler_nicht_im_team" : e.grund)}.`
            : `Zugesagter Verkauf ausgeführt: ${spieler?.name ?? "Spieler"} verlässt ${team?.name ?? e.teamId}${
          e.erloes != null ? ` (Erlös ${e.erloes.toFixed(1)} C)` : ""
        }.`,
        createdAt: new Date().toISOString(),
      };
    });
  input.persistence.saveSingleplayerState(input.saveId, {
    ...nachher.gameState,
    logs: [...nachher.gameState.logs, ...zeilen],
    seasonState: {
      ...nachher.gameState.seasonState,
      verkaufVormerkungen: (nachher.gameState.seasonState.verkaufVormerkungen ?? []).filter(
        (v) => !erledigt.has(`${v.teamId}:${v.activePlayerId}`),
      ),
    },
  });
  // SPIELERVERMITTLER (19.12.): nach den normalen Verkaeufen (Kasse) sucht der Vermittler fuer seine Auftraege ein echtes KI-Team.
  fuehreVermittlerAuftraegeAus(input);
  return ergebnisse;
}
