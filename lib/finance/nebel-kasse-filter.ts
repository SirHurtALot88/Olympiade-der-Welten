/**
 * NEBEL-KASSE, SCHRITT 2 UND 3: AUSLIEFERUNG FILTERN UND SCHREIBWEG ABSICHERN (07.12.).
 * Plan `docs/design/offene-punkte-backlog.md` („Befund und Plan: fremde Kasse serverseitig"), Inventur `docs/design/nebel-kasse-inventur-07-12.md`,
 * Doku `docs/design/nebel-kasse-schritt2-07-12.md`.
 *
 * Entscheidungen Chris (07.12.): (a) GuV fremder Teams nur als Stufe, Transfersummen bleiben exakt oeffentlich; (b) abgeschlossene
 * Saisons bleiben exakt, die LAUFENDE Saison ist fuer fremde Teams genebelt; (c) das Startbudget (`team.budget`, `ligaDraft.startKasse`)
 * bleibt sichtbar.
 *
 * `nebelKasseFuerBrowser(gameState, ownerId)` ersetzt fuer jedes Team, das der Betrachter NICHT verwaltet (`canOwnerManageTeam`), die
 * Kassenfelder der laufenden Saison durch EINE feste Stufenzahl (`kasseStufenwert`, dieselbe Funktion wie der Slice `finanz-vergleich.ts`; nie
 * „~Zahl" um den wahren Wert) und entfernt Buchungsprotokolle, die den Kassenverlauf verraten wuerden. Bei `isScoutingNebelAus` geht alles exakt raus.
 * Das Ergebnis traegt `nebelKasse` (welche Teams in welcher Saison), damit die Anzeige aus der Stufenzahl wieder die Spanne macht.
 *
 * `uebernehmeServerKassen(vomClient, vomServer, besitzer)` ist der Gegenstueck am Schreibweg: fuer nicht verwaltete Teams gelten die Finanzfelder des
 * SERVERS, nie die des Clients (Muster `uebernehmeServerAusruestung`). Sonst landete ein vergroebert zurueckgeschickter Blob als wahre Kasse im
 * Spielstand, oder ein Client koennte fremde Kassen schreiben. Das gilt IMMER, auch bei ausgeschaltetem Nebel. `nebelKasse` wird dabei entfernt.
 *
 * Reine Funktionen, client- und serversicher (keine Server-Importe).
 */
import { exakteLigaRaenge } from "@/lib/board/exakte-raenge";
import { transferBilanzNotbremse } from "@/lib/resolve/transfer-bilanz-regel";
import { kuerzeFremdeTransferBilanz } from "@/lib/board/transfer-bilanz-ziel";
import { karriereFuerBrowser } from "@/lib/alter/abschiedssaison-sicht";
import type { GameState, SeasonSnapshotRecord } from "@/lib/data/olyDataTypes";
import { buildTeamControlSettingsMap, canOwnerManageTeam, DEFAULT_ACTIVE_OWNER_ID, ownsTeamAsSaveCreatorOnDefaultSlot } from "@/lib/foundation/team-control-settings";
import { kasseStufenwert } from "@/lib/foundation/team-seiten-ansichten";
import { isScoutingNebelAus } from "@/lib/market/transfermarkt-nebel-einstellung";

/** Kassenfelder einer Saison-Zeile (Snapshot, Standing), die auf Kassen-Skala liegen und dieselbe Stufe wie `team.cash` bekommen. */
const KASSEN_FELDER_SNAPSHOT = ["cashEnd", "cashEntry", "cashCarryOver", "cashFc", "cashSeasonEnd", "cashTotal"] as const;
const KASSEN_FELDER_STANDING = ["cash", "cashFc", "cashTotal"] as const;

/** Protokolle je Saison und Team, die den Kassenverlauf eines Teams tragen; fuer fremde Teams der laufenden Saison werden die Eintraege nicht ausgeliefert. */
const VERLAUFS_LISTEN = ["spieltagFinanzen", "sponsorPayoutLogs", "sponsorEvents", "apronSettlementLogs", "aiEmergencyCashInjections"] as const;

type Zeile = Record<string, unknown>;

/** Stufe fuer Werte auf kleiner Skala (GuV, Marketing je Saison): 10er-Stufe, Mitte der Stufe. */
export function nebelStufe10(wert: number): number {
  return 10 * Math.floor(wert / 10) + 5;
}

function istZahl(wert: unknown): wert is number {
  return typeof wert === "number" && Number.isFinite(wert);
}

/** Die Teams, die der Betrachter nicht verwaltet (nur ihre Kassen werden genebelt). `ownerId` leer = lokaler Standard-Besitzer. */
export function fremdeTeamIds(
  gameState: Pick<GameState, "teams" | "seasonState">,
  ownerId: string | null | undefined,
  /** Urheber des Spielstands (`saves.created_by`): sein Team auf dem Standard-Platz gilt als verwaltet (`ownsTeamAsSaveCreatorOnDefaultSlot`). */
  erstellerId?: string | null,
): string[] {
  const eigener = ownerId?.trim() || DEFAULT_ACTIVE_OWNER_ID;
  const kontrolle = buildTeamControlSettingsMap(gameState.teams, gameState.seasonState?.teamControlSettings);
  return gameState.teams
    .filter((team) => !canOwnerManageTeam(kontrolle[team.teamId], eigener) && !ownsTeamAsSaveCreatorOnDefaultSlot(kontrolle[team.teamId], eigener, erstellerId))
    .map((team) => team.teamId);
}

function stufeFeld(zeile: Zeile, feld: string, teamId: string, seasonId: string): Zeile {
  const wert = zeile[feld];
  return istZahl(wert) ? { ...zeile, [feld]: kasseStufenwert(wert, teamId, seasonId) } : zeile;
}

function snapshotZeilenGenebelt(zeilen: Zeile[] | undefined, fremd: Set<string>, seasonId: string): Zeile[] | undefined {
  if (!zeilen) return zeilen;
  let geaendert = false;
  const neu = zeilen.map((zeile) => {
    const teamId = zeile.teamId;
    if (typeof teamId !== "string" || !fremd.has(teamId)) return zeile;
    let z = zeile;
    for (const feld of KASSEN_FELDER_SNAPSHOT) z = stufeFeld(z, feld, teamId, seasonId);
    if (z !== zeile) geaendert = true;
    return z;
  });
  return geaendert ? neu : zeilen;
}

/** Der Spielstand fuer den Browser eines Menschen: fremde Kassen der laufenden Saison als Stufe (siehe Kopf). */
export function nebelKasseFuerBrowser<T extends GameState>(gameState: T, ownerId: string | null | undefined, erstellerId?: string | null): T {
  let ergebnis = nebelKasseFuerBrowserKern(gameState, ownerId, erstellerId);
  // ABSCHIEDSSAISON (28.12.): unangekuendigte Karriereenden verlassen den Server nicht, unabhaengig vom Kassen-Nebel.
  ergebnis = karriereFuerBrowser(ergebnis, new Set(fremdeTeamIds(ergebnis, ownerId, erstellerId)));
  // KLUB_PLAN (27.12.): der Plan eines KI-Klubs geht nie an einen Menschen, auch nicht bei ausgeschaltetem Nebel. Zurueck kommt er vom Server (unten).
  if (ergebnis.seasonState?.klubPlan) {
    const { klubPlan: _geheim, ...ohnePlan } = ergebnis.seasonState;
    ergebnis = { ...ergebnis, seasonState: ohnePlan as typeof ergebnis.seasonState };
  }
  // KI_BEOBACHTER (27.12.): wie weit ein KI-Klub noch gehen würde, geht nie an einen Menschen (die Absagen selbst schon, fürs Postfach).
  if (ergebnis.seasonState?.kiNachfassen?.length) {
    const kiNachfassen = ergebnis.seasonState.kiNachfassen.map((e) => ({ ...e, zahlung: 0, grenze: null }));
    ergebnis = { ...ergebnis, seasonState: { ...ergebnis.seasonState, kiNachfassen } };
  }
  // Notbremse `OLY_TRANSFER_BILANZ=aus-sofort` (nur Server-Variable, kein Build-Arg): der Server liefert KEINE Bilanzen aus, auch nicht die des eigenen
  // Teams und auch nicht bei ausgeschaltetem Nebel. Die Lesestelle im Browser ist nur die zweite Absicherung.
  if (transferBilanzNotbremse() && ((ergebnis.seasonState.transferBilanzen?.length ?? 0) > 0)) {
    return { ...ergebnis, seasonState: { ...ergebnis.seasonState, transferBilanzen: [] } };
  }
  return ergebnis;
}

function nebelKasseFuerBrowserKern<T extends GameState>(gameState: T, ownerId: string | null | undefined, erstellerId?: string | null): T {
  if (isScoutingNebelAus(gameState)) return gameState;
  const seasonId = gameState.season?.id;
  if (!seasonId) return gameState;
  const fremdListe = fremdeTeamIds(gameState, ownerId, erstellerId);
  if (fremdListe.length === 0) return gameState;
  const fremd = new Set(fremdListe);
  const state = gameState.seasonState;
  const sachen: Record<string, unknown> = {};

  // Teamkassen: Stufenzahl (`budget` ist das Startbudget und bleibt sichtbar, Entscheidung c).
  const teams = gameState.teams.map((team) => (fremd.has(team.teamId) && istZahl(team.cash) ? { ...team, cash: kasseStufenwert(team.cash, team.teamId, seasonId) } : team));

  // Verlaufsprotokolle der laufenden Saison fremder Teams: nicht ausliefern.
  for (const name of VERLAUFS_LISTEN) {
    const liste = (state as unknown as Record<string, Zeile[] | undefined>)[name];
    if (!liste) continue;
    const rest = liste.filter((eintrag) => !(eintrag.seasonId === seasonId && typeof eintrag.teamId === "string" && fremd.has(eintrag.teamId)));
    if (rest.length !== liste.length) sachen[name] = rest;
  }

  // Marketing-Stand: nur die Einnahmesumme ist Kasse; der Rest (Moral-Zuschlaege) bleibt.
  if (state.marketingStand) {
    let geaendert = false;
    const neu = Object.fromEntries(
      Object.entries(state.marketingStand).map(([teamId, stand]) => {
        if (!fremd.has(teamId) || stand.seasonId !== seasonId || !istZahl(stand.ansKasse)) return [teamId, stand] as const;
        geaendert = true;
        return [teamId, { ...stand, ansKasse: nebelStufe10(stand.ansKasse) }] as const;
      }),
    );
    if (geaendert) sachen.marketingStand = neu;
  }

  // Gespeicherter Saisonstand (entsteht mit der Saisonende-Buchung): Kasse und GuV fremder Teams als Stufe.
  if (state.standings) {
    let geaendert = false;
    const neu = Object.fromEntries(
      Object.entries(state.standings).map(([teamId, stand]) => {
        if (!fremd.has(teamId)) return [teamId, stand] as const;
        let z = stand as unknown as Zeile;
        for (const feld of KASSEN_FELDER_STANDING) z = stufeFeld(z, feld, teamId, seasonId);
        if (istZahl(z.guv)) z = { ...z, guv: nebelStufe10(z.guv) };
        if (z.guvPosten != null) z = { ...z, guvPosten: null };
        if (z !== (stand as unknown)) geaendert = true;
        return [teamId, z as unknown as typeof stand] as const;
      }),
    );
    if (geaendert) sachen.standings = neu;
  }

  // Saison-Snapshots: nur die der LAUFENDEN Saison (abgeschlossene bleiben exakt, Entscheidung b).
  if (state.seasonSnapshots?.some((snapshot) => snapshot.seasonId === seasonId)) {
    sachen.seasonSnapshots = state.seasonSnapshots.map((snapshot): SeasonSnapshotRecord => {
      if (snapshot.seasonId !== seasonId) return snapshot;
      return {
        ...snapshot,
        finalStandings: (snapshotZeilenGenebelt(snapshot.finalStandings as unknown as Zeile[], fremd, seasonId) ?? snapshot.finalStandings) as unknown as SeasonSnapshotRecord["finalStandings"],
        ...(snapshot.teamSnapshots
          ? { teamSnapshots: snapshotZeilenGenebelt(snapshot.teamSnapshots as unknown as Zeile[], fremd, seasonId) as unknown as SeasonSnapshotRecord["teamSnapshots"] }
          : {}),
      };
    });
  }

  // Belohnungs-Log der Vorstandsziele: Cash-Wirkung je Team, fremde Teams der laufenden Saison raus.
  if (state.objectiveRewardApplyLogs?.some((log) => log.seasonId === seasonId && log.payload?.cashDeltaByTeamId)) {
    sachen.objectiveRewardApplyLogs = state.objectiveRewardApplyLogs.map((log) => {
      const byTeam = log.payload?.cashDeltaByTeamId;
      if (log.seasonId !== seasonId || !byTeam) return log;
      const eigene = Object.fromEntries(Object.entries(byTeam).filter(([teamId]) => !fremd.has(teamId)));
      const summe = Object.values(eigene).reduce((s, v) => s + (istZahl(v) ? v : 0), 0);
      const ziele = log.payload.ziele?.filter((ziel) => !fremd.has(ziel.teamId));
      return { ...log, payload: { ...log.payload, cashDeltaByTeamId: eigene, totalCashDelta: summe, ...(ziele ? { ziele } : {}) } };
    });
  }

  // Transfer-Bilanz (07.12.): fremde Teams zeigen nur ihren Rang und die Gesamt-Stufe; die Erwartungen fremder Spieler gehen gar nicht raus.
  if (state.transferBilanzen?.some((b) => fremd.has(b.teamId))) {
    sachen.transferBilanzen = state.transferBilanzen.map((b) => (fremd.has(b.teamId) ? kuerzeFremdeTransferBilanz(b) : b));
  }
  if (state.transferErwartungen && Object.values(state.transferErwartungen).some((e) => fremd.has(e.teamId))) {
    sachen.transferErwartungen = Object.fromEntries(Object.entries(state.transferErwartungen).filter(([, e]) => !fremd.has(e.teamId)));
  }

  // Ränge, die an fremden Kassen hängen, rechnet der Server hier auf dem exakten Stand (lib/board/exakte-raenge.ts).
  const eigene = gameState.teams.map((team) => team.teamId).filter((teamId) => !fremd.has(teamId));
  const nebelKasse = { seasonId, teamIds: fremdListe, raenge: exakteLigaRaenge(gameState, eigene) };
  return {
    ...gameState,
    teams,
    nebelKasse,
    seasonState: { ...state, ...sachen },
  };
}

/** Eintraege dieser Liste, die dem Server gehoeren (laufende Saison, fremdes Team): sie ersetzen beim Speichern die des Clients. */
function ersetzeGeschuetzte(vomClient: Zeile[] | undefined, vomServer: Zeile[] | undefined, geschuetzt: (eintrag: Zeile) => boolean): Zeile[] | undefined {
  const server = vomServer ?? [];
  const einzufuegen = server.map((eintrag, index) => [eintrag, index] as const).filter(([eintrag]) => geschuetzt(eintrag));
  const client = vomClient ?? [];
  const rest = client.filter((eintrag) => !geschuetzt(eintrag));
  if (einzufuegen.length === 0 && rest.length === client.length) return vomClient;
  const ergebnis = [...rest];
  for (const [eintrag, index] of einzufuegen) ergebnis.splice(Math.min(index, ergebnis.length), 0, eintrag);
  return ergebnis;
}

function uebernehmeZeilenFelder(vomClient: Zeile[] | undefined, vomServer: Zeile[] | undefined, fremd: Set<string>, felder: readonly string[]): Zeile[] | undefined {
  if (!vomClient || !vomServer) return vomClient;
  const serverJeTeam = new Map(vomServer.filter((z) => typeof z.teamId === "string").map((z) => [z.teamId as string, z] as const));
  return vomClient.map((zeile) => {
    const teamId = zeile.teamId;
    if (typeof teamId !== "string" || !fremd.has(teamId)) return zeile;
    const server = serverJeTeam.get(teamId);
    if (!server) return zeile;
    const neu: Zeile = { ...zeile };
    for (const feld of felder) {
      if (feld in server) neu[feld] = server[feld];
      else delete neu[feld];
    }
    return neu;
  });
}

/**
 * Beim Speichern eines Browser-Spielstands: Finanzfelder nicht verwalteter Teams kommen IMMER vom Server. Verwalter ist der Besitz laut
 * Spielstand des Servers (`besitzer` = `resolveAuthoritativeWriteOwnerId()`, nie ein Feld aus dem Body). Entfernt `nebelKasse` (nur Auslieferung).
 */
export function uebernehmeServerKassen<T extends GameState>(
  vomClient: T,
  vomServer: GameState,
  besitzer: string | null | undefined,
  erstellerId?: string | null,
): T {
  const ergebnis = mitServerKlubPlan(uebernehmeServerKassenKern(vomClient, vomServer, besitzer, erstellerId), vomServer);
  // Transfer-Bilanz (07.12.): Datensaetze und Erwartungen schreibt NUR der Server (Buchungsweg, Kaufweg), fuer ALLE Teams und unabhaengig vom Nebel.
  // Aus dem Browser kommt nie ein Wert an: so laesst sich weder Vertrauen faelschen noch eine Bilanz loeschen.
  const server = vomServer.seasonState;
  const client = ergebnis.seasonState;
  if (client.transferBilanzen === server.transferBilanzen && client.transferErwartungen === server.transferErwartungen) return ergebnis;
  const { transferBilanzen: _b, transferErwartungen: _e, ...rest } = client;
  void _b;
  void _e;
  return {
    ...ergebnis,
    seasonState: {
      ...rest,
      ...(server.transferBilanzen !== undefined ? { transferBilanzen: server.transferBilanzen } : {}),
      ...(server.transferErwartungen !== undefined ? { transferErwartungen: server.transferErwartungen } : {}),
    },
  };
}

/** KLUB_PLAN (27.12.): den Plan schreibt nur der Server, der Browser bekommt ihn nie (`nebelKasseFuerBrowser`); beim Speichern gilt deshalb immer der Serverstand. */
function mitServerKlubPlan<T extends GameState>(vomClient: T, vomServer: GameState): T {
  const server = vomServer.seasonState.klubPlan;
  const nachfassen = vomServer.seasonState.kiNachfassen;
  // `verzichtStand` ist nur Anzeige fuer den Browser (lib/market/verzicht-stand.ts) und wird nie gespeichert.
  const stand = "verzichtStand" in vomClient.seasonState;
  if (vomClient.seasonState.klubPlan === server && vomClient.seasonState.kiNachfassen === nachfassen && !stand) return vomClient;
  const { klubPlan: _client, kiNachfassen: _clientNachfassen, verzichtStand: _stand, ...rest } = vomClient.seasonState as typeof vomClient.seasonState & { verzichtStand?: unknown };
  return { ...vomClient, seasonState: { ...rest, ...(server !== undefined ? { klubPlan: server } : {}), ...(nachfassen !== undefined ? { kiNachfassen: nachfassen } : {}) } };
}

function uebernehmeServerKassenKern<T extends GameState>(vomClient: T, vomServer: GameState, besitzer: string | null | undefined, erstellerId?: string | null): T {
  const { nebelKasse: _marker, ...ohneMarker } = vomClient;
  void _marker;
  const client = ohneMarker as T;
  const seasonId = vomServer.season?.id;
  if (!seasonId) return client;
  // Geschuetzt ist die Vereinigung aus den Teams, die der Server-Besitz als fremd kennt, und denen, die der Auslieferungs-Marker des Clients nennt
  // (Besitzwechsel zwischen Laden und Speichern darf nie eine Stufenzahl als Kasse speichern).
  const fremdListe = [...new Set([...fremdeTeamIds(vomServer, besitzer, erstellerId), ...(vomClient.nebelKasse?.teamIds ?? [])])];
  if (fremdListe.length === 0) return client;
  const fremd = new Set(fremdListe);
  const serverState = vomServer.seasonState;
  const clientState = client.seasonState;
  const sachen: Record<string, unknown> = {};

  // Teams: Kasse und Budget fremder Teams aus dem Server.
  const serverTeams = new Map(vomServer.teams.map((team) => [team.teamId, team] as const));
  let teamsGeaendert = false;
  const teams = client.teams.map((team) => {
    const server = serverTeams.get(team.teamId);
    if (!server || !fremd.has(team.teamId)) return team;
    if (server.cash === team.cash && server.budget === team.budget) return team;
    teamsGeaendert = true;
    return { ...team, cash: server.cash, budget: server.budget };
  });

  const istGeschuetzt = (eintrag: Zeile) => eintrag.seasonId === seasonId && typeof eintrag.teamId === "string" && fremd.has(eintrag.teamId);
  for (const name of VERLAUFS_LISTEN) {
    const neu = ersetzeGeschuetzte(
      (clientState as unknown as Record<string, Zeile[] | undefined>)[name],
      (serverState as unknown as Record<string, Zeile[] | undefined>)[name],
      istGeschuetzt,
    );
    if (neu !== (clientState as unknown as Record<string, Zeile[] | undefined>)[name]) sachen[name] = neu;
  }

  // Marketing-Stand: `ansKasse` fremder Teams der laufenden Saison vom Server.
  if (clientState.marketingStand && serverState.marketingStand) {
    let geaendert = false;
    const neu = Object.fromEntries(
      Object.entries(clientState.marketingStand).map(([teamId, stand]) => {
        const server = serverState.marketingStand?.[teamId];
        if (!fremd.has(teamId) || !server || stand.seasonId !== seasonId || stand.ansKasse === server.ansKasse) return [teamId, stand] as const;
        geaendert = true;
        return [teamId, { ...stand, ansKasse: server.ansKasse }] as const;
      }),
    );
    if (geaendert) sachen.marketingStand = neu;
  }

  // Gespeicherter Saisonstand: Kasse- und GuV-Felder fremder Teams vom Server.
  if (clientState.standings && serverState.standings) {
    let geaendert = false;
    const neu = Object.fromEntries(
      Object.entries(clientState.standings).map(([teamId, stand]) => {
        const server = serverState.standings?.[teamId] as unknown as Zeile | undefined;
        if (!fremd.has(teamId) || !server) return [teamId, stand] as const;
        const z: Zeile = { ...(stand as unknown as Zeile) };
        let anders = false;
        for (const feld of [...KASSEN_FELDER_STANDING, "guv", "guvPosten"]) {
          if (feld in server) {
            if (JSON.stringify(z[feld]) !== JSON.stringify(server[feld])) {
              z[feld] = server[feld];
              anders = true;
            }
          } else if (feld in z) {
            delete z[feld];
            anders = true;
          }
        }
        if (!anders) return [teamId, stand] as const;
        geaendert = true;
        return [teamId, z as unknown as typeof stand] as const;
      }),
    );
    if (geaendert) sachen.standings = neu;
  }

  // Snapshots der laufenden Saison: Kassenfelder fremder Teams vom Server (abgeschlossene Saisons sind exakt und werden nicht angefasst).
  if (clientState.seasonSnapshots && serverState.seasonSnapshots) {
    const serverJeSaison = new Map(serverState.seasonSnapshots.map((s) => [s.seasonId, s] as const));
    let geaendert = false;
    const neu = clientState.seasonSnapshots.map((snapshot) => {
      const server = serverJeSaison.get(snapshot.seasonId);
      if (snapshot.seasonId !== seasonId || !server) return snapshot;
      const finalStandings = uebernehmeZeilenFelder(snapshot.finalStandings as unknown as Zeile[], server.finalStandings as unknown as Zeile[], fremd, KASSEN_FELDER_SNAPSHOT);
      const teamSnapshots = uebernehmeZeilenFelder(snapshot.teamSnapshots as unknown as Zeile[] | undefined, server.teamSnapshots as unknown as Zeile[] | undefined, fremd, KASSEN_FELDER_SNAPSHOT);
      if (JSON.stringify(finalStandings) === JSON.stringify(snapshot.finalStandings) && JSON.stringify(teamSnapshots) === JSON.stringify(snapshot.teamSnapshots)) return snapshot;
      geaendert = true;
      return {
        ...snapshot,
        finalStandings: finalStandings as unknown as SeasonSnapshotRecord["finalStandings"],
        ...(teamSnapshots ? { teamSnapshots: teamSnapshots as unknown as SeasonSnapshotRecord["teamSnapshots"] } : {}),
      };
    });
    if (geaendert) sachen.seasonSnapshots = neu;
  }

  // Belohnungs-Log: Cash-Wirkung fremder Teams und die Summe vom Server.
  if (clientState.objectiveRewardApplyLogs && serverState.objectiveRewardApplyLogs) {
    const serverJeId = new Map(serverState.objectiveRewardApplyLogs.map((l) => [l.id, l] as const));
    let geaendert = false;
    const neu = clientState.objectiveRewardApplyLogs.map((log) => {
      const server = serverJeId.get(log.id);
      if (log.seasonId !== seasonId || !server) return log;
      const serverByTeam = server.payload?.cashDeltaByTeamId;
      if (!serverByTeam) return log;
      const eigene = Object.fromEntries(Object.entries(log.payload?.cashDeltaByTeamId ?? {}).filter(([teamId]) => !fremd.has(teamId)));
      const fremdeServer = Object.fromEntries(Object.entries(serverByTeam).filter(([teamId]) => fremd.has(teamId)));
      const byTeam = { ...eigene, ...fremdeServer };
      // Reihenfolge der Schluessel wie beim Server, damit der Round-Trip bitgleich bleibt.
      const geordnet = Object.fromEntries(Object.keys(serverByTeam).filter((k) => k in byTeam).map((k) => [k, byTeam[k]!]).concat(Object.entries(byTeam).filter(([k]) => !(k in serverByTeam))));
      // Festgeschriebene Ziele sind eine Server-Sache (der Browser rechnet sie nicht): der Stand des Servers gilt.
      const payload = { ...log.payload, cashDeltaByTeamId: geordnet, totalCashDelta: server.payload.totalCashDelta, ...(server.payload.ziele ? { ziele: server.payload.ziele } : {}) };
      if (JSON.stringify(payload) === JSON.stringify(log.payload)) return log;
      geaendert = true;
      return { ...log, payload };
    });
    if (geaendert) sachen.objectiveRewardApplyLogs = neu;
  }

  // Vorstandsziele der laufenden Saison und Vorstandsvertrauen fremder Teams: gehoeren dem Server (der Browser rechnet sie nie fuer Fremde).
  const objectivesNeu = ersetzeGeschuetzte(
    clientState.teamSeasonObjectives as unknown as Zeile[] | undefined,
    serverState.teamSeasonObjectives as unknown as Zeile[] | undefined,
    istGeschuetzt,
  );
  if (objectivesNeu !== (clientState.teamSeasonObjectives as unknown)) sachen.teamSeasonObjectives = objectivesNeu;
  if (clientState.boardConfidence || serverState.boardConfidence) {
    const bc: Record<string, unknown> = { ...(clientState.boardConfidence ?? {}) };
    let bcGeaendert = false;
    for (const teamId of fremd) {
      const server = (serverState.boardConfidence as Record<string, unknown> | undefined)?.[teamId];
      if (JSON.stringify(bc[teamId]) === JSON.stringify(server)) continue;
      bcGeaendert = true;
      if (server === undefined) delete bc[teamId];
      else bc[teamId] = server;
    }
    if (bcGeaendert) sachen.boardConfidence = bc;
  }

  if (!teamsGeaendert && Object.keys(sachen).length === 0) return client;
  return {
    ...client,
    ...(teamsGeaendert ? { teams } : {}),
    seasonState: { ...clientState, ...sachen },
  };
}

type StandingsItem = { teamId: string | null; cash?: number | null; cashFc?: number | null; cashTotal?: number | null; guv?: number | null; guvPosten?: unknown };

/**
 * Zeilen der Saisonstand-Feeds (`/api/season/standings-overview`, Team-Overview-Slice) fuer einen Betrachter: Kasse, Prognose und Summe fremder Teams
 * als dieselbe Stufenzahl wie im Spielstand, GuV als 10er-Stufe, Aufschluesselung der GuV weg. NUR fuer die laufende Saison (`seasonId` gleich Saison des
 * Spielstands); abgeschlossene Saisons bleiben exakt (Chris, 07.12.). Gibt die Eingabe unveraendert zurueck, wenn nichts zu tun ist.
 */
export function nebelKasseFuerZeilen<I extends StandingsItem>(
  zeilen: I[],
  gameState: Pick<GameState, "teams" | "seasonState" | "season" | "scenarioMeta">,
  ownerId: string | null | undefined,
  seasonId: string,
  erstellerId?: string | null,
): I[] {
  if (isScoutingNebelAus(gameState) || seasonId !== gameState.season?.id) return zeilen;
  const fremd = new Set(fremdeTeamIds(gameState, ownerId, erstellerId));
  if (fremd.size === 0) return zeilen;
  return zeilen.map((zeile) => {
    if (zeile.teamId == null || !fremd.has(zeile.teamId)) return zeile;
    const neu: StandingsItem = { ...zeile };
    for (const feld of KASSEN_FELDER_STANDING) {
      const wert = neu[feld];
      if (istZahl(wert)) neu[feld] = kasseStufenwert(wert, zeile.teamId, seasonId);
    }
    if (istZahl(neu.guv)) neu.guv = nebelStufe10(neu.guv);
    if (neu.guvPosten != null) neu.guvPosten = null;
    return neu as I;
  });
}

/** Schluessel fuer den ETag der Feeds: die Antwort haengt vom Betrachter ab, ein Besitzerwechsel im selben Browser darf nie 304 auf fremde Stufen geben. */
export function nebelSliceSchluessel(slice: string, ownerId: string | null | undefined): string {
  return `${slice}~${ownerId?.trim() || DEFAULT_ACTIVE_OWNER_ID}`;
}

/** Zeilen der Team-Overview-Slice: wie `nebelKasseFuerZeilen`, dazu `team.cash`. */
export function nebelKasseFuerUebersicht<I extends StandingsItem & { team: { teamId: string; cash: number } }>(
  zeilen: I[],
  gameState: Pick<GameState, "teams" | "seasonState" | "season" | "scenarioMeta">,
  ownerId: string | null | undefined,
  seasonId: string,
  erstellerId?: string | null,
): I[] {
  const genebelt = nebelKasseFuerZeilen(zeilen, gameState, ownerId, seasonId, erstellerId);
  if (genebelt === zeilen) return zeilen;
  return genebelt.map((zeile, index) => {
    const vorher = zeilen[index]!;
    if (zeile === vorher || !istZahl(zeile.team.cash)) return zeile;
    return { ...zeile, team: { ...zeile.team, cash: kasseStufenwert(zeile.team.cash, zeile.team.teamId, seasonId) } };
  });
}

/** Snapshot-Liste fuer `GET /api/season/snapshots`: nur der Snapshot der laufenden Saison wird fuer fremde Teams genebelt. */
export function nebelKasseFuerSnapshots(snapshots: SeasonSnapshotRecord[], gameState: GameState, ownerId: string | null | undefined, erstellerId?: string | null): SeasonSnapshotRecord[] {
  if (!snapshots.some((snapshot) => snapshot.seasonId === gameState.season?.id)) return snapshots;
  const probe = nebelKasseFuerBrowser({ ...gameState, seasonState: { ...gameState.seasonState, seasonSnapshots: snapshots } }, ownerId, erstellerId);
  return probe.seasonState.seasonSnapshots ?? snapshots;
}

/** Der Marker des Clients stammt aus einer anderen Saison als der Server-Stand: Speichern wuerde Stufenzahlen einer alten Saison treffen (HTTP 409). */
export function nebelKasseSaisonKonflikt(vomClient: Pick<GameState, "nebelKasse">, vomServer: Pick<GameState, "season">): boolean {
  return vomClient.nebelKasse != null && vomClient.nebelKasse.seasonId !== vomServer.season?.id;
}

/**
 * Antworten der KI-Routen (`market-plan-apply`, `roster-fill`, `picks-run`, Vorschauen) tragen Kasse vorher/nachher je KI-Team. Fuer Teams, die der
 * Betrachter nicht verwaltet, wird jede Zahl unter einem Kassen-Schluessel (`cash*`, `*Cash*`, `*Kasse*`) durch die Stufenzahl ersetzt; Eintraege
 * unterhalb einer Team-Zeile erben deren `teamId`. Bei Nebel aus oder ohne fremde Teams kommt dieselbe Referenz zurueck.
 */
export function nebelKasseFuerAntwort<T>(antwort: T, gameState: Pick<GameState, "teams" | "seasonState" | "season" | "scenarioMeta">, ownerId: string | null | undefined, erstellerId?: string | null): T {
  if (isScoutingNebelAus(gameState)) return antwort;
  const seasonId = gameState.season?.id;
  if (!seasonId) return antwort;
  const fremd = new Set(fremdeTeamIds(gameState, ownerId, erstellerId));
  if (fremd.size === 0) return antwort;
  const kassenSchluessel = /^cash|Cash|Kasse/;
  const gehe = (wert: unknown, teamId: string | null): unknown => {
    if (Array.isArray(wert)) {
      let geaendert = false;
      const neu = wert.map((x) => {
        const y = gehe(x, teamId);
        if (y !== x) geaendert = true;
        return y;
      });
      return geaendert ? neu : wert;
    }
    if (wert && typeof wert === "object") {
      const obj = wert as Record<string, unknown>;
      const eigeneId = typeof obj.teamId === "string" ? obj.teamId : teamId;
      let kopie: Record<string, unknown> | null = null;
      for (const [schluessel, x] of Object.entries(obj)) {
        let y: unknown = x;
        if (typeof x === "number" && Number.isFinite(x) && eigeneId && fremd.has(eigeneId) && kassenSchluessel.test(schluessel)) y = kasseStufenwert(x, eigeneId, seasonId);
        else if (x && typeof x === "object") y = gehe(x, eigeneId);
        if (y !== x) (kopie ??= { ...obj })[schluessel] = y;
      }
      return kopie ?? wert;
    }
    return wert;
  };
  return gehe(antwort, null) as T;
}
