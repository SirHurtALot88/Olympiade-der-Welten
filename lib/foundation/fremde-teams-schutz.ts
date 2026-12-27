/**
 * KADERSCHUTZ AM GANZ-BLOB-PUT (Backlog O1, 13.12.): fremde Teams kommen beim Speichern IMMER vom Server.
 *
 * BEFUND: `PUT /api/singleplayer-state` nahm vom Server nur Kassen (`uebernehmeServerKassen`), Ausruestung (`uebernehmeServerAusruestung`) und
 * die Transfer-Bilanz; alles andere kam aus dem Browser-Blob. Spielen Chris, Franky und Ramona gleichzeitig, konnte ein Browser mit
 * veraltetem Stand (die `expectedSaveVersion` wird vor dem Senden auf den letzten bekannten Stand angehoben, `withFreshSaveVersion`)
 * Kader, Aufstellungen, Formkarten-Plaene und Trainingsdaten FREMDER Teams ueberschreiben.
 *
 * REGEL: Aus dem Blob gilt nur, was der schreibende Besitzer verwalten darf (`canOwnerManageTeam`, Besitz laut SERVER-Spielstand und
 * angemeldeter Sitzung, nie ein Feld aus dem Body). Fuer jedes andere Team (Team eines Mitspielers, KI-Team, unbesetztes Team) gilt der
 * Server-Stand. Der Schutz greift nur im Mehrspieler-Betrieb (`istMehrspielerSchutzAktiv`): Online-Modus ODER mindestens zwei verschiedene
 * menschliche Besitzer; ohne Sitzung (Login aus) oder im Einzelspieler bleibt alles wie vorher.
 *
 * TEAM-BEZOGENE STELLEN IM GAMESTATE (die Liste, die hier ersetzt wird; alles andere bleibt unveraendert):
 *   Oberste Ebene
 *     teams, teamIdentities                         (Schluessel teamId)
 *     rosters, contracts                            (teamId)
 *     players                                       (Spieler auf einem fremden Kader laut Server: Name, Werte, Trainingsplan
 *                                                    `trainingMode`/`trainingClass`/Akkumulator, Form-Felder, Verletzung)
 *     transferListings                              (sellerTeamId)
 *     playerFormState, playerMoraleState, playerRelationshipEvents, playerDemands, teamCaptains, playerProgressionEvents (teamId)
 *     playerPotential, playerLifecycle              (Spieler auf einem fremden Kader)
 *     gameInboxItems                                (teamId)
 *     merkliste                                     (ownerId: Eintraege anderer Besitzer)
 *   seasonState, Listen mit teamId
 *     teamSeasonObjectives, transferWishlist, transferSellMarkers, scoutingWatchlist, formCards, formCardPlans (Formkarten-Plan),
 *     lineupDrafts (Aufstellungen), teamPowers, contractNegotiationDrafts, staffelWechselPaare, contractEvents, injuryEvents,
 *     facilityEvents, playerAvailabilityState, loans (borrowerTeamId)
 *   seasonState, Records mit Schluessel teamId
 *     teamIdentityOverrides (Team-Name/Identitaet), teamGeneralManagers, teamControlSettings, teamStrategyProfiles, aiPreseasonAutomationRuns,
 *     teamFacilities, gebaeudeBauten, sponsorOffersByTeamId, sponsorContractsByTeamId, sponsorBrandHistoryByTeamId,
 *     sponsorMarkenSaisonenByTeamId, sponsorLeihgabenByTeamId, sponsorUebernahmeAngeboteByTeamId, beliebtheitByTeamId,
 *     beliebtheitHistoryByTeamId, goldenSponsorHistoryByTeamId, boardConfidence, previousSeasonBoardConfidence, vorstandBudget,
 *     budgetVereinbarung, vorstandGespraeche, vorstandPraemien, vorstandPraemienLogs (Vorstands-Freigabe), marketingStand,
 *     marketingAushaengeschild, arena, scoutIntelByTeamId, scoutDuellByTeamId, scoutAuftraegeByTeamId, scoutWissen (ganz vom Server, Scouting/Fog of War), teamRosterStressByTeamId, aiManager*-Zustaende, klubPlan,
 *     aiCashBufferDipLedger, trainingIntensityConfirmations, teamDoctrines, aiSeasonStrategyState, kiMerkliste
 *   seasonState, Records mit Schluessel ownerId
 *     inboxGelesen, feierGesehen, tutorialStand     (Eintraege anderer Besitzer)
 *
 * BEWUSST NICHT ANGEFASST (ligaweit, bucht der Server selbst, nicht Teil dieses Fixes): season, matchdayState, schedule, standings,
 * Ergebnis- und Audit-Listen (matchdayResults, disciplineResults ...), transferHistory, logs, Ligadraft (`ligaDraft`), leagueByTeamId,
 * Stempel und Regeln. Beziehungen zwischen zwei Teams (`teamRelationshipEvents`) und `ausruestung` (eigene Funktion) bleiben ebenfalls aussen vor.
 *
 * TRANSFERS: Kauf, Verkauf, Vertragsverlaengerung und Aufloesung laufen ueber Server-Routen (`/api/transfermarkt/buy|sell`,
 * `/api/contracts/renewal|dissolution`), nie ueber den Blob. Trotzdem gilt als Sicherung: Ein Spieler, der laut Server auf einem FREMDEN Kader
 * steht, wird aus den Kadern verwalteter Teams des Blobs entfernt (kein Doppelbesitz durch einen veralteten Blob).
 *
 * DELEGATION: Ein delegierter Bereich eines EIGENEN Teams bleibt vom Besitzer schreibbar („Mensch ueberschreibt, KI respektiert das“);
 * KI-Teams sind nie verwaltet und kommen damit immer vom Server.
 *
 * Reine Funktion, client- und serversicher (keine Server-Importe), Muster `uebernehmeServerKassen`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { fremdeTeamIds } from "@/lib/finance/nebel-kasse-filter";
import { buildTeamControlSettingsMap } from "@/lib/foundation/team-control-settings";

type Zeile = Record<string, unknown>;

/** Listen in `seasonState` mit `teamId` (Wert = Feldname, der das Team nennt). */
const SEASON_LISTEN: ReadonlyArray<readonly [string, string]> = [
  ["teamSeasonObjectives", "teamId"],
  ["transferWishlist", "teamId"],
  ["transferSellMarkers", "teamId"],
  ["scoutingWatchlist", "teamId"],
  ["formCards", "teamId"],
  ["formCardPlans", "teamId"],
  ["lineupDrafts", "teamId"],
  ["teamPowers", "teamId"],
  ["contractNegotiationDrafts", "teamId"],
  ["staffelWechselPaare", "teamId"],
  ["contractEvents", "teamId"],
  ["managerWechsel", "teamId"],
  ["injuryEvents", "teamId"],
  ["facilityEvents", "teamId"],
  ["playerAvailabilityState", "teamId"],
  ["loans", "borrowerTeamId"],
];

/** Records in `seasonState`, Schluessel = teamId. */
const SEASON_RECORDS_JE_TEAM = [
  "teamIdentityOverrides",
  "teamGeneralManagers",
  "teamControlSettings",
  "teamStrategyProfiles",
  "aiPreseasonAutomationRuns",
  "teamFacilities",
  "gebaeudeBauten",
  "sponsorOffersByTeamId",
  "sponsorContractsByTeamId",
  "sponsorBrandHistoryByTeamId",
  "sponsorMarkenSaisonenByTeamId",
  "sponsorLeihgabenByTeamId",
  "sponsorUebernahmeAngeboteByTeamId",
  "beliebtheitByTeamId",
  "beliebtheitHistoryByTeamId",
  "goldenSponsorHistoryByTeamId",
  "boardConfidence",
  "previousSeasonBoardConfidence",
  "vorstandBudget",
  "budgetVereinbarung",
  "vorstandGespraeche",
  "vorstandPraemien",
  "vorstandPraemienLogs",
  "marketingStand",
  "marketingAushaengeschild",
  "arena",
  "scoutIntelByTeamId",
  "scoutDuellByTeamId",
  "scoutAuftraegeByTeamId",
  "teamRosterStressByTeamId",
  "aiManagerBudgetReservations",
  "klubPlan",
  "aiCashBufferDipLedger",
  "aiManagerTrainingSettings",
  "trainingIntensityConfirmations",
  "aiManagerContractStrategies",
  "aiManagerSellStrategies",
  "aiManagerMemory",
  "teamDoctrines",
  "aiSeasonStrategyState",
  "kiMerkliste",
] as const;

/** Records in `seasonState`, Schluessel = ownerId. */
const SEASON_RECORDS_JE_BESITZER = ["inboxGelesen", "feierGesehen", "tutorialStand"] as const;

/** Listen auf oberster Ebene mit teamId (Wert = Feldname). */
const OBERSTE_LISTEN: ReadonlyArray<readonly [string, string]> = [
  ["teams", "teamId"],
  ["teamIdentities", "teamId"],
  ["rosters", "teamId"],
  ["contracts", "teamId"],
  ["transferListings", "sellerTeamId"],
  ["playerFormState", "teamId"],
  ["playerMoraleState", "teamId"],
  ["playerRelationshipEvents", "teamId"],
  ["playerDemands", "teamId"],
  ["teamCaptains", "teamId"],
  ["playerProgressionEvents", "teamId"],
  ["gameInboxItems", "teamId"],
];

/**
 * Ersetzt in einer Liste alle Zeilen, die `istFremd` trifft, durch die des Servers. Die Reihenfolge bleibt stabil: eine fremde Zeile des Clients
 * wird durch die naechste fremde Zeile des Servers an derselben Stelle ersetzt, uebrige Server-Zeilen kommen hinten an. Ist der Client
 * unveraendert, kommt exakt seine Liste heraus.
 */
function ersetzeZeilen(client: unknown, server: unknown, istFremd: (zeile: Zeile) => boolean): unknown {
  if (!Array.isArray(client)) return client;
  const serverFremd = (Array.isArray(server) ? (server as Zeile[]) : []).filter(istFremd);
  const warteschlange = [...serverFremd];
  const ergebnis: unknown[] = [];
  for (const zeile of client as Zeile[]) {
    if (!istFremd(zeile)) {
      ergebnis.push(zeile);
      continue;
    }
    const naechste = warteschlange.shift();
    if (naechste !== undefined) ergebnis.push(naechste);
  }
  return [...ergebnis, ...warteschlange];
}

/** Ersetzt in einem Record alle Schluessel aus `fremd` durch den Server-Wert (fehlt er dort, faellt der Schluessel weg). */
function ersetzeSchluessel(client: unknown, server: unknown, istFremd: (schluessel: string) => boolean): unknown {
  if (client === null || typeof client !== "object" || Array.isArray(client)) return client;
  const serverRecord = server !== null && typeof server === "object" && !Array.isArray(server) ? (server as Zeile) : {};
  const ergebnis: Zeile = { ...(client as Zeile) };
  for (const schluessel of Object.keys(ergebnis)) {
    if (istFremd(schluessel) && !(schluessel in serverRecord)) delete ergebnis[schluessel];
  }
  for (const schluessel of Object.keys(serverRecord)) {
    if (istFremd(schluessel)) ergebnis[schluessel] = serverRecord[schluessel];
  }
  return ergebnis;
}

/** Verschiedene menschliche Besitzer (manual) laut Spielstand. */
export function menschlicheBesitzer(gameState: Pick<GameState, "teams" | "seasonState">): string[] {
  const kontrolle = buildTeamControlSettingsMap(gameState.teams, gameState.seasonState?.teamControlSettings);
  const besitzer = new Set<string>();
  for (const einstellung of Object.values(kontrolle)) {
    if (einstellung?.controlMode === "manual" && einstellung.ownerId) besitzer.add(einstellung.ownerId);
  }
  return [...besitzer];
}

/**
 * Greift der Schutz? Nur mit angemeldetem Besitzer UND Mehrspieler-Betrieb (Online-Modus oder mindestens zwei menschliche Besitzer).
 * `onlineModus` = `isOnlineSaveMode(resolveFoundationSaveMode(...))` des Server-Spielstands.
 */
export function istMehrspielerSchutzAktiv(
  vomServer: Pick<GameState, "teams" | "seasonState">,
  besitzer: string | null | undefined,
  onlineModus: boolean,
): boolean {
  if (!besitzer?.trim()) return false;
  return onlineModus || menschlicheBesitzer(vomServer).length >= 2;
}

/**
 * Beim Speichern eines Browser-Spielstands: alle team-bezogenen Daten der Teams, die der schreibende Besitzer NICHT verwalten darf, kommen vom
 * Server (Liste im Kopf). `besitzer` = angemeldeter Sitzungs-Besitzer (`resolveSessionOwnerId()`), nie ein Feld aus dem Body; leer = Login aus =
 * unveraendert. Gibt bei inaktivem Schutz oder ohne fremde Teams den Client-Stand zurueck.
 */
export function uebernehmeFremdeTeamsVomServer<T extends GameState>(
  vomClient: T,
  vomServer: GameState,
  besitzer: string | null | undefined,
  onlineModus: boolean,
  /** Urheber des Spielstands (`saves.created_by`); sein Team auf dem Standard-Platz (`user_local`) gilt als verwaltet, nicht als fremd. */
  erstellerId?: string | null,
): T {
  if (!istMehrspielerSchutzAktiv(vomServer, besitzer, onlineModus)) return vomClient;
  const fremdListe = fremdeTeamIds(vomServer, besitzer, erstellerId);
  if (fremdListe.length === 0) return vomClient;
  const fremd = new Set(fremdListe);
  const eigenerBesitzer = besitzer!.trim();

  const nachFeld = (feld: string) => (zeile: Zeile) => typeof zeile[feld] === "string" && fremd.has(zeile[feld] as string);

  // Spieler auf einem fremden Kader laut Server: ihre Objekte (Name, Werte, Trainingsplan) gelten vom Server.
  const fremdeSpielerIds = new Set(vomServer.rosters.filter((eintrag) => fremd.has(eintrag.teamId)).map((eintrag) => eintrag.playerId));

  const oben = vomClient as unknown as Zeile;
  const obenServer = vomServer as unknown as Zeile;
  const ergebnis: Zeile = { ...oben };

  for (const [name, feld] of OBERSTE_LISTEN) {
    if (name in oben || name in obenServer) ergebnis[name] = ersetzeZeilen(oben[name], obenServer[name], nachFeld(feld));
  }

  // Kader: ein Spieler, den der Server auf einem fremden Kader fuehrt, darf nicht zusaetzlich bei einem verwalteten Team stehen.
  if (Array.isArray(ergebnis.rosters)) {
    ergebnis.rosters = (ergebnis.rosters as Zeile[]).filter(
      (eintrag) => fremd.has(eintrag.teamId as string) || !fremdeSpielerIds.has(eintrag.playerId as string),
    );
  }

  const spielerFremd = (zeile: Zeile) => typeof zeile.id === "string" && fremdeSpielerIds.has(zeile.id);
  ergebnis.players = ersetzeZeilen(oben.players, obenServer.players, spielerFremd);
  if (oben.playerPotential || obenServer.playerPotential) {
    ergebnis.playerPotential = ersetzeZeilen(
      oben.playerPotential,
      obenServer.playerPotential,
      (zeile) => typeof zeile.playerId === "string" && fremdeSpielerIds.has(zeile.playerId),
    );
  }

  if (oben.playerLifecycle || obenServer.playerLifecycle) {
    ergebnis.playerLifecycle = ersetzeZeilen(
      oben.playerLifecycle,
      obenServer.playerLifecycle,
      (zeile) => typeof zeile.playerId === "string" && fremdeSpielerIds.has(zeile.playerId),
    );
  }

  const nichtEigenerBesitzer = (zeile: Zeile) => typeof zeile.ownerId === "string" && zeile.ownerId !== eigenerBesitzer;
  if (oben.merkliste || obenServer.merkliste) {
    ergebnis.merkliste = ersetzeZeilen(oben.merkliste, obenServer.merkliste, nichtEigenerBesitzer);
  }

  const saison: Zeile = { ...(vomClient.seasonState as unknown as Zeile) };
  const saisonServer = vomServer.seasonState as unknown as Zeile;
  for (const [name, feld] of SEASON_LISTEN) {
    if (name in saison || name in saisonServer) saison[name] = ersetzeZeilen(saison[name], saisonServer[name], nachFeld(feld));
  }
  for (const name of SEASON_RECORDS_JE_TEAM) {
    if (name in saison || name in saisonServer) saison[name] = ersetzeSchluessel(saison[name], saisonServer[name], (s) => fremd.has(s));
  }
  for (const name of SEASON_RECORDS_JE_BESITZER) {
    if (name in saison || name in saisonServer) saison[name] = ersetzeSchluessel(saison[name], saisonServer[name], (s) => s !== eigenerBesitzer);
  }
  // Scout-Kraft (`scoutWissen`): das Verzeichnis und die Einträge aller Teams schreibt nur der Server; Einträge verweisen auf die Stelle im
  // Verzeichnis, deshalb nie einzeln mischen.
  if (saisonServer.scoutWissen !== undefined) saison.scoutWissen = saisonServer.scoutWissen;
  // Start-Ziele (22.12.): beim Anlegen fuer alle Teams festgeschrieben, danach schreibt sie niemand mehr.
  if (saisonServer.startZielStand !== undefined) saison.startZielStand = saisonServer.startZielStand;
  ergebnis.seasonState = saison;

  // `undefined`-Felder (nicht vorhanden) nicht als Schluessel stehen lassen, damit die Rundreise Identitaet bleibt.
  for (const schluessel of Object.keys(ergebnis)) {
    if (ergebnis[schluessel] === undefined && !(schluessel in oben)) delete ergebnis[schluessel];
  }
  for (const schluessel of Object.keys(saison)) {
    if (saison[schluessel] === undefined && !(schluessel in (vomClient.seasonState as unknown as Zeile))) delete saison[schluessel];
  }
  return ergebnis as unknown as T;
}

/** Listen, die beim Server bleiben, auch fuer eigene Teams: Kader, Geld und Markt bucht nur der Server. */
const NUR_SERVER = new Set(["teams", "rosters", "contracts", "transferListings", "gameInboxItems", "loans"]);

/**
 * BROWSER-STAND IST HINTER DER KI-RUNDE (Saisonmitte, 23.12.): Waehrend die KI im Hintergrund kauft, kennt der Browser die neuen Kaeufe noch nicht.
 * Dann ist der SERVER die Grundlage, und vom Browser gelten nur die eigenen Eingaben (Aufstellung, Plaene, Merkliste, Vorstand ... der Teams, die der
 * Schreibende verwalten darf). Die Spiegelung von `uebernehmeFremdeTeamsVomServer`, ohne Kader, Geld und Markt.
 */
export function mischeEigeneEingabenAufServerstand<T extends GameState>(
  vomClient: T,
  vomServer: GameState,
  besitzer: string | null | undefined,
  erstellerId?: string | null,
): GameState {
  const eigene = new Set(
    besitzer?.trim()
      ? vomServer.teams.map((team) => team.teamId).filter((id) => !fremdeTeamIds(vomServer, besitzer, erstellerId).includes(id))
      : Object.entries(buildTeamControlSettingsMap(vomServer.teams, vomServer.seasonState?.teamControlSettings))
          .filter(([, einstellung]) => einstellung?.controlMode === "manual")
          .map(([teamId]) => teamId),
  );
  if (eigene.size === 0) return vomServer;
  const nachFeld = (feld: string) => (zeile: Zeile) => typeof zeile[feld] === "string" && eigene.has(zeile[feld] as string);
  const client = vomClient as unknown as Zeile;
  const ergebnis: Zeile = { ...(vomServer as unknown as Zeile) };
  for (const [name, feld] of OBERSTE_LISTEN) {
    if (!NUR_SERVER.has(name) && name in client) ergebnis[name] = ersetzeZeilen(ergebnis[name], client[name], nachFeld(feld));
  }
  // Eigene Spieler (laut Server-Kader): Trainingsplan und Name aus dem Browser.
  const eigeneSpielerIds = new Set(vomServer.rosters.filter((eintrag) => eigene.has(eintrag.teamId)).map((eintrag) => eintrag.playerId));
  const clientSpieler = new Map((vomClient.players ?? []).map((spieler) => [spieler.id, spieler] as const));
  ergebnis.players = vomServer.players.map((spieler) => (eigeneSpielerIds.has(spieler.id) ? clientSpieler.get(spieler.id) ?? spieler : spieler));
  const eigenerEintrag = (zeile: Zeile) => typeof zeile.ownerId === "string" && (!besitzer?.trim() || zeile.ownerId === besitzer.trim());
  if (client.merkliste) ergebnis.merkliste = ersetzeZeilen(ergebnis.merkliste ?? [], client.merkliste, eigenerEintrag);

  const saison: Zeile = { ...(vomServer.seasonState as unknown as Zeile) };
  const saisonClient = vomClient.seasonState as unknown as Zeile;
  for (const [name, feld] of SEASON_LISTEN) {
    if (!NUR_SERVER.has(name) && name in saisonClient) saison[name] = ersetzeZeilen(saison[name] ?? [], saisonClient[name], nachFeld(feld));
  }
  for (const name of SEASON_RECORDS_JE_TEAM) {
    if (name !== "aiPreseasonAutomationRuns" && name in saisonClient) {
      saison[name] = ersetzeSchluessel(saison[name] ?? {}, saisonClient[name], (s) => eigene.has(s));
    }
  }
  for (const name of SEASON_RECORDS_JE_BESITZER) {
    if (name in saisonClient) {
      saison[name] = ersetzeSchluessel(saison[name] ?? {}, saisonClient[name], (s) => !besitzer?.trim() || s === besitzer.trim());
    }
  }
  ergebnis.seasonState = saison;
  return ergebnis as unknown as GameState;
}
