/**
 * KAUF VORMERKEN (Chris 18.12., Stempel `seasonState.transferMitte`, Regel `lib/resolve/transfer-mitte.ts`).
 *
 * Gegenstueck zu `verkauf-vormerkung.ts`. Es gibt keinen Sofort-Kauf (und keinen Sofort-Verkauf): wer sofort kaufen und verkaufen koennte,
 * koennte verletzte Spieler kaufen oder abgeben, wann es ihm passt. Ausserhalb eines Fensters merkt man einen freien Spieler also nur vor.
 *
 * Eine Vormerkung ist reine Absicht: nichts wird bezahlt, der Spieler bleibt auf dem Markt (und kann bis dahin von der KI geholt werden).
 * Sobald das Fenster zur Saisonmitte offen ist (`fuehreKaufVormerkungenAus`, gerufen nach dem Spieltagsabschluss, VOR dem KI-Lauf),
 * laeuft der normale Kaufweg zum Preis dieses Zeitpunkts mit den Standard-Konditionen. Geht es nicht, faellt die Vormerkung mit einer Zeile
 * im Verlauf weg. Vormerken geht in der ersten Saisonhaelfte (naechstes Fenster: Saisonmitte) und, mit dem Stempel `transferWechsel`
 * (Chris 19.12.), auch in der zweiten (naechstes Fenster: Saisonwechsel, `transfer-wechsel-fenster.ts`). Ohne den Stempel kommt nach
 * der Haelfte in dieser Saison kein Kauffenster mehr.
 *
 * KAUF-ZUSAGE (Chris 22.12., `lib/market/kauf-zusage.ts`): traegt die Vormerkung eine `zusage`, ist sie eine verhandelte Einigung. Ablöse und
 * Gehalt stehen fest, der Spieler ist vergeben, das Geld reserviert, und die Ausfuehrung bucht genau diese Konditionen.
 */
import { kaufOptionReserviert } from "@/lib/leihe/leihe-gehalt";
import { vorabHandgeldReserviert } from "@/lib/finance/transfer-geld-vorab";
import { abschlussAktiv, menschEntscheidet, zusageWartet } from "@/lib/market/abschluss-bestaetigung";
import type { GameLogEntry, GameState } from "@/lib/data/olyDataTypes";
import { merkeGescheitert, pruefeEinigung } from "@/lib/contracts/selbstangebot-spielstand";
import { kaderVollFuerKauf } from "@/lib/foundation/entwicklungsplaetze-kader";
import { getTeamPlayerMax } from "@/lib/foundation/roster-limits";
import { angebotReserviert } from "@/lib/market/angebot-lesen";
import { festeVerkaeufeFuer } from "@/lib/market/feste-verkaeufe";
import { kaderAmWechselAktiv, kaderBewegungenFuer } from "@/lib/market/erwarteter-kader";
import { istMittelFensterOffen, transferMitteAktiv } from "@/lib/market/transfer-mitte-fenster";
import { istWechselFensterOffen, wechselFensterLiegtVoraus } from "@/lib/market/transfer-wechsel-fenster";
import { executeLocalTransfermarktBuy } from "@/lib/market/transfermarkt-local-service";
import { getSoldPlayerSeasonBan } from "@/lib/market/transfer-sold-cooldown";
import { transferImmerAktiv, vormerkGrundText } from "@/lib/market/vormerk-regel";
import { kiVormerkenFuer } from "@/lib/resolve/ki-vormerken";
import { isTransferBuyPhaseOpen } from "@/lib/market/transfer-window-policy";
import {
  kaufZusageAktiv,
  naechstesKaufFenster,
  zugesagtAnderswo,
  ZUGESAGT_ANDERSWO_GRUND, ZUSAGE_GEPLATZT_KENNUNG,
  type KaufZusageKonditionen,
} from "@/lib/market/kauf-zusage";
import type { PersistenceService } from "@/lib/persistence/types";

export type KaufVormerkung = NonNullable<GameState["seasonState"]["kaufVormerkungen"]>[number];

export { mittelFensterLiegtVoraus, naechstesKaufFenster, type NaechstesKaufFenster } from "@/lib/market/kauf-zusage";

export type KaufVormerkenAblehnung =
  | "regel_aus"
  | "fenster_offen_direkt_kaufen"
  | "kein_kauffenster_mehr_in_dieser_saison"
  | "spieler_nicht_frei"
  | "schon_vorgemerkt"
  /** Stempel `transferImmer`: der Spieler ist nach seinem Abgang gesperrt, bis das Fenster der naechsten Saison offen ist (Chris 22.11.). */
  | "player_sold_this_season_unavailable"
  /** Stempel `transferImmer`: Kasse minus bereits reservierte Betraege reicht fuer die Preisschaetzung nicht. */
  | "budget_reicht_nicht"
  /** KAUF_ZUSAGE: ein anderes Team hat sich mit ihm schon geeinigt. */
  | typeof ZUGESAGT_ANDERSWO_GRUND;

export type KaufVormerkenErgebnis =
  | { ok: true; gameState: GameState; vormerkung: KaufVormerkung }
  | { ok: false; grund: KaufVormerkenAblehnung };

export function kaufVormerkungenFuer(gameState: GameState, teamId: string): KaufVormerkung[] {
  return (gameState.seasonState.kaufVormerkungen ?? []).filter((eintrag) => eintrag.teamId === teamId);
}

/**
 * RESERVIERT (Stempel `transferImmer`): Summe der Preisschaetzungen aller Kauf-Vormerkungen eines Teams. Gebucht wird erst bei der Ausfuehrung,
 * aber der Betrag zaehlt schon jetzt gegen das Budget: eine weitere Vormerkung muss in Kasse minus Reserviert passen. Ohne den Stempel 0.
 */
export function kaufReserviert(gameState: GameState, teamId: string): number {
  if (!transferImmerAktiv(gameState)) return 0;
  // Dazu das Geld lebendiger Angebote an andere Teams (Stempel `angebotVorgang`, `lib/market/angebot-lesen.ts`): offen, Gegenforderung, angenommen.
  return (
    kaufVormerkungenFuer(gameState, teamId).reduce((summe, eintrag) => summe + Math.max(0, eintrag.reserviert ?? 0), 0) +
    angebotReserviert(gameState, teamId) +
    vorabHandgeldReserviert(gameState, teamId) +
    kaufOptionReserviert(gameState.rosters, teamId)
  );
}

export function istKaufVorgemerkt(gameState: GameState, teamId: string, playerId: string): boolean {
  return kaufVormerkungenFuer(gameState, teamId).some((eintrag) => eintrag.playerId === playerId);
}

/** Merkt einen freien Spieler zum Kauf vor. Rein. Im offenen Fenster wird nicht vorgemerkt, sondern direkt gekauft. */
export function merkeKaufVor(
  gameState: GameState,
  input: {
    teamId: string;
    playerId: string;
    marktwert?: number | null;
    /** Preisschaetzung von heute (Kaufvorschau) und Kasse des Teams: mit dem Stempel `transferImmer` wird der Preis reserviert. */
    preisSchaetzung?: number | null;
    kasse?: number | null;
    /** KAUF_ZUSAGE: die verhandelte Einigung. Reserviert wird dann Ablöse plus Handgeld, eine blosse Vormerkung desselben Spielers wird ersetzt. */
    zusage?: KaufZusageKonditionen | null;
    /** ABSCHLUSS_BESTAETIGUNG: „sofort“ = beim Akzeptieren buchen (offenes Fenster oder Vertragslose sofort). Ohne Angabe beim nächsten Fenster. */
    wann?: "sofort" | "fenster";
  },
): KaufVormerkenErgebnis {
  // ABSCHLUSS_BESTAETIGUNG: eine Einigung, die erst bestaetigt werden muss, wartet auch bei offenem Fenster hier.
  const bestaetigen = Boolean(input.zusage) && abschlussAktiv(gameState) && menschEntscheidet(gameState, input.teamId);
  if (!(bestaetigen && input.wann === "sofort")) {
    if (!transferMitteAktiv(gameState) && !wechselFensterLiegtVoraus(gameState)) return { ok: false, grund: "regel_aus" };
    if (isTransferBuyPhaseOpen(gameState)) return { ok: false, grund: "fenster_offen_direkt_kaufen" };
    if (naechstesKaufFenster(gameState) == null) return { ok: false, grund: "kein_kauffenster_mehr_in_dieser_saison" };
  }
  const spielerBekannt = gameState.players.some((spieler) => spieler.id === input.playerId);
  const vergeben = gameState.rosters.some((roster) => roster.playerId === input.playerId);
  if (!spielerBekannt || vergeben) return { ok: false, grund: "spieler_nicht_frei" };
  if (zugesagtAnderswo(gameState, input.teamId, input.playerId)) return { ok: false, grund: ZUGESAGT_ANDERSWO_GRUND };
  const zusage = input.zusage ?? null;
  if (zusage && !kaufZusageAktiv(gameState)) return { ok: false, grund: "regel_aus" };
  const bisher = kaufVormerkungenFuer(gameState, input.teamId).find((eintrag) => eintrag.playerId === input.playerId) ?? null;
  if (bisher && (!zusage || bisher.zusage)) return { ok: false, grund: "schon_vorgemerkt" };
  const immer = transferImmerAktiv(gameState);
  // Gesperrte nach Abgang (Chris 22.11., global): bis zum Fenster der naechsten Saison ginge der Kauf in jedem Fall schief, also ehrlich vorab.
  if (immer && Array.isArray(gameState.transferHistory) && getSoldPlayerSeasonBan({ gameState, playerId: input.playerId, teamId: input.teamId })) return { ok: false, grund: "player_sold_this_season_unavailable" };
  const schaetzung = zusage ? zusage.abloese + (zusage.handgeld?.betrag ?? 0) : input.preisSchaetzung;
  const preis = immer && schaetzung != null && Number.isFinite(schaetzung) ? Math.max(0, schaetzung) : null;
  // Die Einigung ersetzt die bisherige Vormerkung desselben Spielers: deren Reservierung wird wieder frei.
  const frei = input.kasse == null ? null : input.kasse - kaufReserviert(gameState, input.teamId) + Math.max(0, bisher?.reserviert ?? 0);
  if (immer && preis != null && frei != null && preis > frei + 1e-9) {
    return { ok: false, grund: "budget_reicht_nicht" };
  }
  const vormerkung: KaufVormerkung = {
    id: `kaufvormerkung-${input.teamId}-${input.playerId}`,
    teamId: input.teamId,
    playerId: input.playerId,
    seasonId: gameState.season.id,
    vorgemerktAm: gameState.matchdayState.matchdayId ?? null,
    marktwertDamals: input.marktwert ?? null,
    ...(preis != null ? { reserviert: Math.round(preis * 100) / 100 } : {}),
    ...(zusage ? { zusage: { ...zusage, zugesagtAm: gameState.matchdayState.matchdayId ?? undefined } } : {}),
    ...(bestaetigen ? { bestaetigung: "offen" as const, wann: input.wann ?? "fenster" } : {}),
  };
  return {
    ok: true,
    vormerkung,
    gameState: {
      ...gameState,
      seasonState: {
        ...gameState.seasonState,
        kaufVormerkungen: [...(gameState.seasonState.kaufVormerkungen ?? []).filter((eintrag) => eintrag.id !== vormerkung.id), vormerkung],
      },
    },
  };
}

/** Nimmt eine Kauf-Vormerkung zurueck. Rein; dieselbe Referenz, wenn nichts vorgemerkt war. */
export function nimmKaufVormerkungZurueck(gameState: GameState, teamId: string, playerId: string): GameState {
  if (!istKaufVorgemerkt(gameState, teamId, playerId)) return gameState;
  return {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      kaufVormerkungen: (gameState.seasonState.kaufVormerkungen ?? []).filter(
        (eintrag) => !(eintrag.teamId === teamId && eintrag.playerId === playerId),
      ),
    },
  };
}

/** Reihenfolge der Ausfuehrung: Hoechstgebot zuerst, bei Gleichstand der Mensch vor der KI, dann die Reihenfolge der Vormerkung (stabil). */
export function sortiereNachGebot(vormerkungen: readonly KaufVormerkung[]): KaufVormerkung[] {
  return vormerkungen
    .map((eintrag, index) => ({ eintrag, index }))
    .sort(
      (a, b) =>
        (b.eintrag.reserviert ?? 0) - (a.eintrag.reserviert ?? 0) ||
        (a.eintrag.quelle === "ki" ? 1 : 0) - (b.eintrag.quelle === "ki" ? 1 : 0) ||
        a.index - b.index,
    )
    .map((zeile) => zeile.eintrag);
}

export type KaufVormerkungAusfuehrung = {
  teamId: string;
  playerId: string;
  ergebnis: "gekauft" | "entfallen";
  grund?: string;
  preis?: number;
};

/** KADER_AM_WECHSEL: ist das Team jetzt voll, hat aber zugesagte Abgaenge, die noch nicht gebucht sind? */
function wartetAufPlatz(gameState: GameState, teamId: string, playerId: string): boolean {
  if (!kaderAmWechselAktiv(gameState)) return false;
  const team = gameState.teams.find((t) => t.teamId === teamId);
  if (!team) return false;
  const identitaet = gameState.teamIdentities?.find((i) => i.teamId === teamId);
  const groesse = gameState.rosters.filter((r) => r.teamId === teamId).length;
  if (!kaderVollFuerKauf(gameState, teamId, playerId, groesse, getTeamPlayerMax(team, identitaet))) return false;
  return kaderBewegungenFuer(gameState, teamId).abgaenge.length > 0;
}

/**
 * Fuehrt alle Kauf-Vormerkungen aus, sobald das Fenster zur Saisonmitte oder zum Saisonwechsel offen ist. Jede Vormerkung ist danach erledigt: gekauft oder mit
 * einer Zeile im Verlauf entfallen (bis zum naechsten Kauffenster waere sie vom Marktwert und vom Kader her ohnehin veraltet).
 * Vormerkungen aus frueheren Saisons fallen still weg. Ohne offenes Fenster oder ohne Vormerkung passiert nichts.
 */
export function fuehreKaufVormerkungenAus(input: {
  saveId: string;
  persistence: PersistenceService;
  /**
   * FESTE VERKÄUFE (22.12.): angenommene Angebote laufen erst NACH den Vormerkungen. „vor_angeboten“ lässt deshalb die Einigungen eines
   * Teams liegen, das noch auf so einen Verkauf wartet; „nach_angeboten“ holt genau diese nach.
   */
  durchgang?: "vor_angeboten" | "nach_angeboten";
  /**
   * KADER_AM_WECHSEL (22.12.): nach diesem Lauf werden noch Abgaenge gebucht (Angebote, Auslandswechsel) und dann folgt ein zweiter Lauf.
   * Ein Kauf, der nur am vollen Kader haengt, waehrend das Team noch abgibt, bleibt bis dahin stehen.
   */
  abgangFolgt?: boolean;
}): KaufVormerkungAusfuehrung[] {
  const save = input.persistence.getSaveById(input.saveId);
  if (!save) return [];
  // ABSCHLUSS_BESTAETIGUNG: Unbestätigtes wartet auf den Menschen (verfällt am Fensterende, `verfalleUnbestaetigte`).
  const unsortiert = (save.gameState.seasonState.kaufVormerkungen ?? []).filter((v) => !(zusageWartet(v) && v.seasonId === save.gameState.season.id));
  // KONFLIKTE (Stempel `kiVormerken`, Chris 19.12.): wollen mehrere Teams denselben Spieler, gewinnt das HOECHSTGEBOT (hoechste Reservierung),
  // bei Gleichstand der Mensch vor der KI, dann die Reihenfolge der Vormerkung. Ohne den Stempel bleibt die Reihenfolge wie vorher.
  const nachGebot = kiVormerkenFuer(save.gameState) === "neu" && transferImmerAktiv(save.gameState) ? sortiereNachGebot(unsortiert) : unsortiert;
  // KAUF_ZUSAGE: Einigungen zuerst, sie sind vergeben (eine blosse Vormerkung anderer kommt nie dazwischen).
  const alle = [...nachGebot.filter((v) => v.zusage), ...nachGebot.filter((v) => !v.zusage)];
  const offene =
    input.durchgang === "nach_angeboten"
      ? alle.filter((v) => v.zusage)
      : input.durchgang === "vor_angeboten"
        ? alle.filter((v) => !(v.zusage && festeVerkaeufeFuer(save.gameState, v.teamId).some((f) => f.quelle !== "vormerkung")))
        : alle;
  // Ausgefuehrt wird, sobald ein Kauffenster offen ist: Saisonmitte oder Saisonwechsel (Station nach den Vertraegen, Stempel `transferWechsel`).
  if (offene.length === 0 || !(istMittelFensterOffen(save.gameState) || istWechselFensterOffen(save.gameState))) return [];

  const ergebnisse: KaufVormerkungAusfuehrung[] = [];
  /** Wer in diesem Durchgang welchen Spieler bekommen hat (mit Gebot): erklaert den Verlierern, warum sie leer ausgehen. */
  const genommen = new Map<string, number>();
  const zugesagtVergeben = new Set<string>();
  /** Spieler, bei denen in diesem Durchgang eine Einigung gescheitert ist (kommt ins Buch der Vertragslosen). */
  const gescheiterteEinigungen = new Set<string>();
  /** KADER_AM_WECHSEL: Spieler, deren bestes Gebot noch auf einen Platz wartet; niedrigere Gebote kommen ihm nicht zuvor. */
  const wartend = new Set<string>();
  for (const vormerkung of offene) {
    const aktuell = input.persistence.getSaveById(input.saveId);
    if (!aktuell) break;
    const seasonId = aktuell.gameState.season.id;
    if (vormerkung.seasonId !== seasonId) {
      ergebnisse.push({ teamId: vormerkung.teamId, playerId: vormerkung.playerId, ergebnis: "entfallen", grund: "alte_saison" });
      continue;
    }
    if (aktuell.gameState.rosters.some((roster) => roster.playerId === vormerkung.playerId)) {
      const siegerGebot = genommen.get(vormerkung.playerId);
      const grund = zugesagtVergeben.has(vormerkung.playerId) ? ZUGESAGT_ANDERSWO_GRUND :
        siegerGebot == null ? "spieler_nicht_mehr_frei" : siegerGebot > (vormerkung.reserviert ?? 0) + 1e-9 ? "ueberboten" : "anderes_team_zuerst";
      ergebnisse.push({ teamId: vormerkung.teamId, playerId: vormerkung.playerId, ergebnis: "entfallen", grund });
      continue;
    }
    if (input.abgangFolgt && (wartend.has(vormerkung.playerId) || wartetAufPlatz(aktuell.gameState, vormerkung.teamId, vormerkung.playerId))) {
      wartend.add(vormerkung.playerId);
      continue;
    }
    // EINIGUNG (Stempel `vertragsloseAngebot`, Chris 20.12.): das Hoechstgebot bekommt den Spieler nicht automatisch. Scheitert die Einigung, ist der Naechste dran
    // (der Spieler bleibt frei, die Schleife geht mit der naechsten Vormerkung weiter). Ohne aktive Regel gelingt sie immer.
    // KAUF_ZUSAGE: eine verhandelte Einigung steht, da wird nicht noch einmal gewuerfelt.
    const einigung = vormerkung.zusage ? { gelingt: true } : pruefeEinigung(aktuell.gameState, vormerkung.teamId, vormerkung.playerId);
    if (!einigung.gelingt) {
      gescheiterteEinigungen.add(vormerkung.playerId);
      ergebnisse.push({ teamId: vormerkung.teamId, playerId: vormerkung.playerId, ergebnis: "entfallen", grund: "einigung_gescheitert" });
      continue;
    }
    try {
      const kauf = executeLocalTransfermarktBuy({
        saveId: input.saveId,
        seasonId,
        teamId: vormerkung.teamId,
        playerId: vormerkung.playerId,
        idempotencyKey: `kaufvormerkung:${vormerkung.id}:${seasonId}`,
        ...(vormerkung.zusage ? { zusage: vormerkung.zusage } : {}),
      });
      if (kauf.activePlayerCreated) genommen.set(vormerkung.playerId, vormerkung.reserviert ?? 0);
      if (kauf.activePlayerCreated && vormerkung.zusage) zugesagtVergeben.add(vormerkung.playerId);
      ergebnisse.push(
        kauf.activePlayerCreated
          ? { teamId: vormerkung.teamId, playerId: vormerkung.playerId, ergebnis: "gekauft", preis: kauf.purchasePrice ?? undefined }
          : {
              teamId: vormerkung.teamId,
              playerId: vormerkung.playerId,
              ergebnis: "entfallen",
              grund: kauf.blockingReasons?.[0] ?? "kauf_nicht_moeglich",
            },
      );
    } catch (error) {
      ergebnisse.push({
        teamId: vormerkung.teamId,
        playerId: vormerkung.playerId,
        ergebnis: "entfallen",
        grund: error instanceof Error ? error.message : "kauf_nicht_moeglich",
      });
    }
  }

  // Alle bearbeiteten Vormerkungen raus (auch die entfallenen); je Kauf bzw. Ausfall eine Zeile im Verlauf.
  const nachher = input.persistence.getSaveById(input.saveId);
  if (!nachher) return ergebnisse;
  const bearbeitet = new Set(ergebnisse.map((e) => `${e.teamId}:${e.playerId}`));
  const kiTeamVormerkungen = new Set(offene.filter((v) => v.quelle === "ki").map((v) => `${v.teamId}:${v.playerId}`));
  const zusageTeamVormerkungen = new Set(offene.filter((v) => v.zusage).map((v) => `${v.teamId}:${v.playerId}`));
  const zeilen: GameLogEntry[] = ergebnisse
    // KI-Vormerkungen schreiben keine Verlaufszeile (kein Laerm; der Kauf steht in der Transferchronik).
    .filter((e) => e.grund !== "alte_saison" && !kiTeamVormerkungen.has(`${e.teamId}:${e.playerId}`))
    .map((e) => {
      const spieler = nachher.gameState.players.find((p) => p.id === e.playerId);
      const team = nachher.gameState.teams.find((t) => t.teamId === e.teamId);
      const wer = `${spieler?.name ?? "Spieler"} (${team?.name ?? e.teamId})`;
      return {
        // Eine geplatzte Einigung bekommt zusätzlich eine Postfach-Meldung (`buildZusageGeplatztMeldungen` liest diese Kennung).
        id: zusageTeamVormerkungen.has(`${e.teamId}:${e.playerId}`) && e.ergebnis !== "gekauft"
          ? `${ZUSAGE_GEPLATZT_KENNUNG}${nachher.gameState.season.id}--${e.teamId}--${e.playerId}-${Date.now()}`
          : `kaufvormerkung-log-${e.teamId}-${e.playerId}-${Date.now()}`,
        type: "transfer" as const,
        message: zusageTeamVormerkungen.has(`${e.teamId}:${e.playerId}`)
          ? e.ergebnis === "gekauft"
            ? `Neuzugang wie vereinbart: ${wer}${e.preis != null ? ` (Ablöse ${e.preis.toFixed(1)} C)` : ""}.`
            : `Zugesagter Wechsel geplatzt: ${wer}, ${vormerkGrundText(e.grund)}.`
          : e.ergebnis === "gekauft"
            ? `Geplanter Kauf ausgeführt: ${wer}${e.preis != null ? ` (Preis ${e.preis.toFixed(1)} C)` : ""}.`
            : transferImmerAktiv(nachher.gameState)
              ? `Geplanter Kauf entfallen: ${wer}, ${vormerkGrundText(e.grund)}.`
              : `Geplanter Kauf nicht möglich: ${wer} (${e.grund ?? "unbekannt"}).`,
        createdAt: new Date().toISOString(),
      };
    });
  const mitBuch = merkeGescheitert(nachher.gameState, [...gescheiterteEinigungen]);
  input.persistence.saveSingleplayerState(input.saveId, {
    ...mitBuch,
    logs: [...mitBuch.logs, ...zeilen],
    seasonState: {
      ...mitBuch.seasonState,
      kaufVormerkungen: (mitBuch.seasonState.kaufVormerkungen ?? []).filter(
        (v) => !bearbeitet.has(`${v.teamId}:${v.playerId}`),
      ),
    },
  });
  return ergebnisse;
}
