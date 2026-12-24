export const dynamic = "force-dynamic";

/**
 * LIGA-DRAFT IM EINZELSCHRITT — Lese- und Schreibroute (Draft-Neubau, Stufe Kern, 18.11.).
 * Schnittstelle: docs/design/draft-neubau-kern-18-11.md, Abschnitt 5.
 *
 *   GET  /api/draft?saveId=…&teamId=…&vorschau=6&verlauf=40&roomCode/participantId/seatToken/userId…
 *        -> { ansicht: LigaDraftAnsicht | null, hintergrundLaeuft }
 *   POST /api/draft { saveId, teamId, aktion, erwarteteNr, … , roomCode/participantId/seatToken/userId }
 *
 * Aktionen: `ki_schritt` (maxPicks, Standard 1, hoechstens 8), `ki_anhalten` (Hintergrundlauf nach dem Schub anhalten), `ki_hintergrund` (KI faehrt im Hintergrund bis zum
 * naechsten Menschen), `vorrechnen` (playerId: waehrend des eigenen Zugs die folgenden KI-Zuege vorrechnen, ohne playerId aufhoeren), `pick` (playerId), `auslassen`, `fertig`, `ueberspringen` (variante "A" | "B"), `auto_pick` (an,
 * optional zielTeamId: fuer ein fremdes Team nur der Gastgeber), `starten` (Gastgeber; legt den Draft an, falls keiner
 * laeuft), `abbrechen` (Gastgeber; Draft -> fertig, Marktsperre weg), `wunsch_reihenfolge` (eigene Merkliste ordnen), `wunsch_lauf`
 * (an/aus: Draft am Stueck mit Merkliste, `lib/draft/draft-wunschlauf.ts`).
 *
 * SCHALTER (Review #1619, S1): mit `OLY_LIGA_DRAFT_MODUS=block` (Rueckweg; Standard seit der Abnahme 19.11. ist der
 * Einzelschritt) schreibt diese Route NICHTS — ausser `abbrechen`, dem Ausweg fuer einen Draft, der aus einer Zeit mit Schalter an
 * liegengeblieben ist. Alle Aktionen ausser
 * `starten` und `abbrechen` brauchen einen laufenden Draft dieser Saison (`ligaDraftLaeuft`), und jede ausser `starten`
 * nennt `erwarteteNr` (= `ansicht.stand`, Schutz vor Doppelklick/Wettlauf; A6).
 *
 * RECHTE wie bei den anderen Schreibrouten: `authorizeServerRoomWrite` mit `resolveAuthoritativeWriteOwnerId`, jeder
 * Schreibweg liest frisch (der Dienst liest den Spielstand je Aktion neu). Team-Aktionen brauchen ein EIGENES Team
 * (`teamId`); das Vorspulen der KI braucht ebenfalls ein eigenes Team, als Nachweis des Sitzes. `starten`, `abbrechen`
 * und Auto-Pick fuer ein fremdes Team sind Gastgeber-Aktionen. Die private Sicht `mein` (Vorschlag des GM, Kasse,
 * Reserve) gibt es nur fuer ein Team, fuer das der Aufrufer dasselbe Schreibrecht hat (A7) — sonst nur die oeffentliche.
 */
import { teamsOhneStartSponsor } from "@/lib/board/start-schritte";
import type { GameState } from "@/lib/data/olyDataTypes";
import { teamsOhneVereinbarung } from "@/lib/finance/vorstand-budget-gespraech";
import { NextResponse } from "next/server";

import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import {
  brecheLigaDraftAb,
  bucheMenschAuslassen,
  bucheMenschFertig,
  bucheMenschPick,
  frageDraftLaufzeit,
  frageDraftPreis,
  bucheMenschUeberspringen,
  halteHintergrundLaufAn,
  istHintergrundLaufAktiv,
  laufeKiImHintergrund,
  laufeKiZuegeMitClaude,
  liesHintergrundFortschritt,
  LigaDraftFehler,
  LIGA_DRAFT_REST_HAPPEN_BUDGET_MS,
  LIGA_DRAFT_VOR_HAPPEN_BUDGET_MS,
  LIGA_DRAFT_VOR_JE_HAPPEN,
  setzeMenschAutoPick,
  setzeDraftWunschliste,
  setzeWunschReihenfolge,
  starteWunschLaufZustand,
  beendeWunschLauf,
  setzeLiegengebliebenenLaufFort,
  setzeMenschStartWahl,
  spieltNochEinMensch,
  starteLigaDraft,
} from "@/lib/draft/liga-draft-dienst";
import { starteDraftVorrechnung, stoppeDraftVorrechnung } from "@/lib/draft/draft-vorrechnen";
import { istEinzelschrittDraftAktiv, ligaDraftDieserSaison, ligaDraftLaeuft, wartetAufStartWahl } from "@/lib/draft/liga-draft-modell";
import { setzeWunschLaufFort, starteWunschHintergrund, wunschHaken } from "@/lib/draft/draft-wunschlauf";
import { baueLigaDraftAnsicht, fuelleDraftVorschau } from "@/lib/draft/liga-draft-ansicht";
import { draftStandKennung } from "@/lib/draft/draft-vorrechnen-speicher";
import { laufUebernahmeAktiv } from "@/lib/draft/draft-lauf-uebernahme";
import { draftVerhandlungAktivFuer } from "@/lib/resolve/draft-verhandlung";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { laufeScoutVorDraft } from "@/lib/scouting/scout-auftraege";
import { koopSchreibkonfliktAntwort } from "@/lib/persistence/koop-schreibkonflikt-antwort";
import { getHumanControlledTeamIds } from "@/lib/room/ai-bulk-team-write-scope";
import { parseRoomWriteContextFromRequest } from "@/lib/room/parse-room-write-context";
import { notifyRoomGameplayWrite } from "@/lib/room/room-gameplay-write-notifier";
import { authorizeServerRoomWrite } from "@/lib/room/server-authoritative-write-guard";

type DraftAktion =
  | "ki_schritt"
  | "ki_hintergrund"
  | "ki_anhalten"
  | "vorrechnen"
  | "pick"
  | "preis_fragen"
  | "laufzeit_fragen"
  | "auslassen"
  | "fertig"
  | "ueberspringen"
  | "auto_pick"
  | "starten"
  | "startwahl"
  | "wunschliste"
  | "wunsch_reihenfolge"
  | "wunsch_lauf"
  | "abbrechen";

const AKTIONEN = new Set<DraftAktion>([
  "ki_schritt",
  "ki_hintergrund",
  "ki_anhalten",
  "vorrechnen",
  "pick",
  "preis_fragen",
  "laufzeit_fragen",
  "auslassen",
  "fertig",
  "ueberspringen",
  "auto_pick",
  "starten",
  "startwahl",
  "wunschliste",
  "wunsch_reihenfolge",
  "wunsch_lauf",
  "abbrechen",
]);

/**
 * SCHNELLER PICK (24.12., Chris: „unter 10 Sekunden“). Rückweg `OLY_DRAFT_SCHNELLER_PICK=aus`: jede Antwort rechnet wieder alle Top 3
 * sofort, und die Seite lädt den Spielstand im Draft wieder alle 5 s nach.
 */
function schnellerPickAn(): boolean {
  return process.env.OLY_DRAFT_SCHNELLER_PICK?.trim().toLowerCase() !== "aus";
}

/** Obergrenze fuer `maxPicks` je `ki_schritt` (Review #1619, A3): ein Aufruf rechnet synchron, ~0,1–0,2 s je Pick. */
const LIGA_DRAFT_MAX_PICKS_JE_SCHRITT = 8;
/**
 * SCHNELLER TAKT (24.12.): das Tempo 3× fragt 6 Züge an und deckt nur den letzten auf. Jeder Schritt lädt, schreibt und baut die Ansicht neu
 * (~1 s), das Buchen ist der kleinere Teil. Statt nach 6 Zügen endet er deshalb nach dieser Zeit; ein fertig vorgerechneter Lauf passt
 * ganz hinein, ein fast fertiger auch. Rückweg `OLY_DRAFT_LAUF_UEBERNEHMEN=aus`.
 */
const LIGA_DRAFT_SCHNELL_AB_PICKS = 6;
const LIGA_DRAFT_SCHNELL_BUDGET_MS = 3000;

type DraftRequestBody = {
  saveId?: string;
  teamId?: string;
  aktion?: string;
  playerId?: string;
  variante?: string;
  an?: boolean;
  zielTeamId?: string;
  maxPicks?: number;
  /** Antwort ohne die Top 3 der weiter hinten liegenden Züge (die Seite holt sie nach). */
  vorschauSpaeter?: boolean;
  /** `ki_hintergrund`: Vor-Modus mit grossen Happen (Tempo, 19.11.). */
  schnell?: boolean;
  erwarteteNr?: number;
  /** `startwahl`: "spielen" | "selbst". */
  wahl?: string;
  /** `pick`: gewählte Vertragslänge 1 bis 5 (Regel `draftLaufzeit`). */
  contractLength?: number;
  /** `wunsch_reihenfolge`: die gemerkten Spieler-Ids in der neuen Reihenfolge. */
  reihenfolge?: unknown[];
  /** `wunschliste`: Anzeigewerte des Spielers aus dem Brett. */
  eintrag?: Record<string, unknown> | null;
  idempotencyKey?: string;
  roomCode?: string | null;
  participantId?: string | null;
  seatToken?: string | null;
  userId?: string | null;
  activeManagerTeamId?: string | null;
};

/** Der Scout-Lauf vor dem Draft für alle Teams, die noch nicht waren. Ein Fehler hält den Draft nie auf. */
function holeScoutVorDraftNach(persistence: ReturnType<typeof createPersistenceService>, saveId: string): void {
  try {
    const save = persistence.getSaveById(saveId);
    if (!save) return;
    const next = laufeScoutVorDraft(save.gameState, null, true);
    if (next !== save.gameState) persistence.saveSingleplayerState(saveId, next);
  } catch (error) {
    console.warn("[api/draft] Scout-Lauf vor dem Draft ausgefallen:", error instanceof Error ? error.message : error);
  }
}

/**
 * Ging der Server zwischen Startwahl und Scout-Lauf neu an (24.12.), kommt keine Startwahl mehr. Darum vor dem ersten Pick noch
 * einmal nachsehen; war der Lauf schon da, ändert das nichts.
 */
function holeScoutVorDraftNachVorErstemPick(persistence: ReturnType<typeof createPersistenceService>, saveId: string, gameState: GameState): void {
  const draft = ligaDraftDieserSaison(gameState);
  if (draft && draft.verlauf.length === 0 && !wartetAufStartWahl(draft)) holeScoutVorDraftNach(persistence, saveId);
}

function zahl(wert: string | null, standard: number): number {
  const n = Number(wert);
  return Number.isFinite(n) ? n : standard;
}

function fehler(code: string, status: number) {
  return NextResponse.json({ success: false, error: code }, { status });
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const saveId = url.searchParams.get("saveId")?.trim() ?? "";
    if (!saveId) return NextResponse.json({ error: "saveId_fehlt" }, { status: 400 });
    // Fortschritts-Takt waehrend des KI-Laufs: nur Zaehler aus dem Speicher, ohne den Spielstand zu lesen (24.12.). Laeuft nichts,
    // antwortet die volle Abfrage unten (und setzt einen liegengebliebenen Lauf fort).
    if (url.searchParams.get("nur") === "fortschritt") {
      return NextResponse.json({ hintergrundLaeuft: istHintergrundLaufAktiv(saveId), fortschritt: liesHintergrundFortschritt(saveId) });
    }
    // Aufbau-Stand fuer den Poller der Shell (24.12.): vorher lud er alle 5 s den ganzen Spielstand (15 MB), um dieses Feld zu lesen.
    if (url.searchParams.get("nur") === "status" && istHintergrundLaufAktiv(saveId)) {
      return NextResponse.json({ leagueSetupStatus: "in_progress" });
    }
    const persistence = createPersistenceService();
    const save = persistence.getSaveById(saveId);
    if (!save) return NextResponse.json({ error: "save_not_found" }, { status: 404 });
    if (url.searchParams.get("nur") === "status") {
      return NextResponse.json({ leagueSetupStatus: save.gameState.seasonState.leagueSetupStatus ?? null });
    }
    if (istEinzelschrittDraftAktiv()) {
      // Zuerst der Merklisten-Lauf: er faehrt wie der einfache Lauf und nimmt zusaetzlich am eigenen Zug.
      setzeWunschLaufFort({ persistence, saveId, gameState: save.gameState, logPrefix: "[api/draft]" });
      setzeLiegengebliebenenLaufFort({ persistence, saveId, gameState: save.gameState, logPrefix: "[api/draft]" });
    }
    // `mein` (Vorschlag des eigenen GM, Kasse, Pflichtreserve) ist privat: nur fuer ein Team, fuer das der Aufrufer
    // dasselbe Recht hat wie zum Picken (`draft_pick`). Sonst die oeffentliche Sicht ohne `mein` (Review #1619, A7).
    const angefragtesTeam = url.searchParams.get("teamId")?.trim() || null;
    let betrachterTeamId: string | null = null;
    if (angefragtesTeam) {
      const raum = parseRoomWriteContextFromRequest(request);
      const recht = authorizeServerRoomWrite({
        roomCode: raum.roomCode,
        participantId: raum.participantId,
        seatToken: raum.seatToken,
        userId: raum.userId,
        saveId,
        teamId: angefragtesTeam,
        action: "draft_pick",
        source: "sqlite",
        dryRun: false,
        activeManagerTeamId: raum.activeManagerTeamId,
        activeOwnerId: await resolveAuthoritativeWriteOwnerId(),
      });
      if (recht.allowed) betrachterTeamId = angefragtesTeam;
    }
    const schnell = schnellerPickAn();
    const vorschau = zahl(url.searchParams.get("vorschau"), 6);
    const sofort = schnell && url.searchParams.get("vorschau_spaeter") === "1";
    // Nachholen: in Häppchen, damit ein Pick nicht auf alle Bewertungen wartet. Geht der Stand weiter, ist die Antwort überholt.
    if (sofort && url.searchParams.get("vorschau_voll") === "1") {
      const kennung = draftStandKennung(saveId);
      const fertig = await fuelleDraftVorschau({ gameState: save.gameState, saveId, betrachterTeamId, vorschau, vorbei: () => draftStandKennung(saveId) !== kennung });
      if (!fertig) return NextResponse.json({ ansicht: null, ueberholt: true });
    }
    const ansicht = baueLigaDraftAnsicht({
      gameState: save.gameState,
      saveId,
      betrachterTeamId,
      vorschau,
      verlaufLimit: zahl(url.searchParams.get("verlauf"), 40),
      ...(sofort && url.searchParams.get("vorschau_voll") !== "1" ? { vorschauSpaeter: true } : {}),
    });
    return NextResponse.json({ ansicht, hintergrundLaeuft: istHintergrundLaufAktiv(saveId), fortschritt: liesHintergrundFortschritt(saveId), ...(schnell ? { schnellerPick: true } : {}) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "draft_lesen_fehlgeschlagen" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  /** Fürs Protokoll: welche Aktion an welchem Spielstand gescheitert ist. */
  let wobei = "";
  try {
    const body = (await request.json().catch(() => ({}))) as DraftRequestBody;
    const saveId = body.saveId?.trim() ?? "";
    const teamId = body.teamId?.trim() ?? "";
    const aktion = body.aktion as DraftAktion;
    wobei = `${String(aktion)} (${saveId}, ${teamId})`;
    if (!saveId || !AKTIONEN.has(aktion)) return fehler("saveId_oder_aktion_fehlt", 400);

    // Schalter (Review #1619, S1): ohne ihn ist die Route stumm — nur `abbrechen` bleibt als Ausweg.
    if (aktion !== "abbrechen" && !istEinzelschrittDraftAktiv()) return fehler("liga_draft_modus_aus", 409);

    const persistence = createPersistenceService();
    const vorher = persistence.getSaveById(saveId);
    if (!vorher) return fehler("save_not_found", 404);
    if (aktion === "abbrechen") {
      if (!ligaDraftDieserSaison(vorher.gameState)) return fehler("liga_draft_fehlt", 404);
    } else if (aktion !== "starten" && !ligaDraftLaeuft(vorher.gameState)) {
      // Reine Abfrage nach dem letzten Pick (23.12.): es gibt nichts mehr anzubieten, das ist kein Fehler.
      if (aktion === "laufzeit_fragen") return NextResponse.json({ success: true, angebot: null });
      if (aktion === "vorrechnen") return NextResponse.json({ success: true, laeuft: false });
      return fehler("draft_laeuft_nicht", 409);
    }

    // BUDGET-GESPRAECH (23.11.): in Saison 1 wartet der Draft, bis alle Menschen, die selbst verhandeln, unterschrieben haben.
    if (aktion !== "starten" && aktion !== "abbrechen" && aktion !== "wunschliste" && aktion !== "wunsch_reihenfolge" && aktion !== "laufzeit_fragen" && aktion !== "vorrechnen") {
      const wartet = teamsOhneVereinbarung(vorher.gameState);
      if (wartet.length > 0) {
        return NextResponse.json({ success: false, error: "budget_vereinbarung_fehlt", wartetAuf: wartet }, { status: 409 });
      }
      // START-ZIELE (22.12.): nach dem Vorstand kommt der Sponsor, erst dann wird gezogen.
      const ohneSponsor = teamsOhneStartSponsor(vorher.gameState);
      if (ohneSponsor.length > 0) {
        return NextResponse.json({ success: false, error: "sponsor_wahl_fehlt", wartetAuf: ohneSponsor }, { status: 409 });
      }
    }

    // A6: jede schreibende Aktion ausser `starten` nennt den Stand, den sie gesehen hat.
    const erwarteteNr = typeof body.erwarteteNr === "number" && Number.isInteger(body.erwarteteNr) ? body.erwarteteNr : null;
    if (aktion !== "starten" && aktion !== "abbrechen" && aktion !== "laufzeit_fragen" && aktion !== "vorrechnen" && erwarteteNr == null) return fehler("erwarteteNr_fehlt", 400);
    /**
     * STANDUNABHAENGIGE AKTIONEN (Abnahme 19.11., Fehler F2, docs/design/abnahme-saison-19-11.md): Ueberspringen, Auto-Pick und
     * „Ich bin fertig“ haengen nicht am Platz im Draft. Waehrend die KI im Hintergrund pickt (0,1–0,2 s je Pick), war jeder
     * gesehene Stand beim Eintreffen schon veraltet — „Ueberspringen“ scheiterte mehrfach still (gemessen: 3 Klicks). Fuer
     * diese Aktionen prueft der Dienst den Stand nicht; `erwarteteNr` bleibt Pflicht (A6, Protokoll), Doppelklick ist harmlos
     * (Auto-Pick/Variante B setzen denselben Zustand, Variante A und „fertig“ lehnt der Dienst beim zweiten Mal ab).
     */
    const standFuerDienst = aktion === "ueberspringen" || aktion === "startwahl" || aktion === "wunschliste" || aktion === "preis_fragen" || aktion === "auto_pick" || aktion === "fertig" ? null : erwarteteNr;

    // Gastgeber-Aktionen: Draft anlegen/abbrechen, Auto-Pick fuer ein fremdes Team (Konzept Frage 7: „Auto-Pick
    // auslösen“ für einen Abwesenden, mit Rueckfrage in der Seite und Eintrag im Verlauf).
    const zielTeamId = body.zielTeamId?.trim() || teamId;
    const gastgeberAktion =
      aktion === "starten" || aktion === "abbrechen" || (aktion === "auto_pick" && zielTeamId !== teamId);
    if (!gastgeberAktion && !teamId) return fehler("teamId_fehlt", 400);
    const activeOwnerId = await resolveAuthoritativeWriteOwnerId();
    const rechtFuer = (zielTeam: string | null, recht: "draft_pick" | "ai_picks_run_execute") =>
      authorizeServerRoomWrite({
        roomCode: body.roomCode,
        participantId: body.participantId,
        seatToken: body.seatToken,
        userId: body.userId,
        saveId,
        teamId: zielTeam,
        action: recht,
        source: "sqlite",
        dryRun: false,
        activeManagerTeamId: body.activeManagerTeamId,
        activeOwnerId,
      });
    const writeAuth = gastgeberAktion ? rechtFuer(null, "ai_picks_run_execute") : rechtFuer(teamId, "draft_pick");
    if (!writeAuth.allowed) {
      return NextResponse.json({ success: false, error: writeAuth.reason, warnings: writeAuth.warnings }, { status: writeAuth.status });
    }
    // Die Antwort traegt `mein` nur fuer ein Team, das der Aufrufer auch als Team schreiben darf (A7).
    const meinTeamId = !teamId ? null : !gastgeberAktion || rechtFuer(teamId, "draft_pick").allowed ? teamId : null;

    // VERTRAGSLÄNGE (23.12.): reine Auskunft, schreibt nichts und meldet deshalb auch nichts an den Raum.
    if (aktion === "laufzeit_fragen") {
      if (!body.playerId) return fehler("playerId_fehlt", 400);
      return NextResponse.json({ success: true, angebot: frageDraftLaufzeit({ persistence, saveId, teamId, playerId: body.playerId }) });
    }

    // Pause bzw. „Immer vorspulen“ aus: schreibt nichts, der laufende Vorlauf hört nach seinem Schub auf.
    if (aktion === "ki_anhalten") {
      halteHintergrundLaufAn(saveId);
      return NextResponse.json({ success: true });
    }

    // VORRECHNEN (24.12.): schreibt nichts. Ohne Spieler (Draft-Seite verlassen) hört es auf.
    if (aktion === "vorrechnen") {
      if (!body.playerId) stoppeDraftVorrechnung(saveId);
      const laeuft = body.playerId ? starteDraftVorrechnung({ persistence, saveId, teamId, playerId: body.playerId }) : false;
      return NextResponse.json({ success: true, laeuft });
    }
    // Alles, was außer Picks und KI-Zügen am Draft ändert, macht das Vorgerechnete wertlos.
    if (aktion !== "pick" && aktion !== "preis_fragen" && aktion !== "ki_hintergrund" && aktion !== "ki_schritt") stoppeDraftVorrechnung(saveId);

    let ergebnis: Record<string, unknown> = {};
    switch (aktion) {
      case "starten": {
        // Menschliche Teams picken selbst (S1) — Auto-Pick nur mit delegiertem Draft (`draft: "ki"`), s. Dienst.
        const selbstPickendeTeamIds = [...getHumanControlledTeamIds({ gameState: vorher.gameState, room: writeAuth.room ?? null })];
        ergebnis = { draft: starteLigaDraft({ persistence, saveId, selbstPickendeTeamIds }) };
        break;
      }
      case "abbrechen":
        // Standunabhaengig (21.11.): `erwarteteNr` wird nicht geprueft — die KI pickt im Hintergrund, der gesehene Stand ist veraltet.
        ergebnis = { draft: brecheLigaDraftAb({ persistence, saveId }) };
        break;
      case "ki_schritt": {
        holeScoutVorDraftNachVorErstemPick(persistence, saveId, vorher.gameState);
        const maxPicks = Math.max(1, Math.min(LIGA_DRAFT_MAX_PICKS_JE_SCHRITT, Math.floor(Number(body.maxPicks) || 1)));
        const schnell = maxPicks >= LIGA_DRAFT_SCHNELL_AB_PICKS && laufUebernahmeAktiv();
        ergebnis = await laufeKiZuegeMitClaude({
          persistence,
          saveId,
          erwarteteNr,
          ...(schnell ? { maxPicks: LIGA_DRAFT_VOR_JE_HAPPEN, zeitBudgetMs: LIGA_DRAFT_SCHNELL_BUDGET_MS } : { maxPicks }),
        });
        break;
      }
      case "ki_hintergrund": {
        if (ligaDraftDieserSaison(vorher.gameState)?.verlauf.length !== erwarteteNr) {
          throw new LigaDraftFehler("draft_stand_veraltet");
        }
        holeScoutVorDraftNachVorErstemPick(persistence, saveId, vorher.gameState);
        // Kehrt sofort zurueck; den Fortschritt liest die Seite ueber GET (Variante A/B: „KI pickt fertig“).
        // `schnell`: „Vor zu meinem Pick“ — grosse Happen, ein Schreiben je ~1 s Picks (Dienst: LIGA_DRAFT_VOR_HAPPEN_BUDGET_MS).
        // Spielt kein Mensch mehr mit (Nachzug), rechnet die KI lange: dann kurze Happen (24.12.).
        const stand = ligaDraftDieserSaison(vorher.gameState);
        const happenBudgetMs = stand && spieltNochEinMensch(stand) ? LIGA_DRAFT_VOR_HAPPEN_BUDGET_MS : LIGA_DRAFT_REST_HAPPEN_BUDGET_MS;
        void laufeKiImHintergrund({
          persistence,
          saveId,
          logPrefix: "[api/draft]",
          ...(body.schnell === true ? { jeHappen: LIGA_DRAFT_VOR_JE_HAPPEN, happenBudgetMs } : {}),
          ...wunschHaken({ persistence, saveId, logPrefix: "[api/draft]" }),
        }).catch(() => undefined);
        ergebnis = { gestartet: true };
        break;
      }
      case "pick":
        if (!body.playerId) return fehler("playerId_fehlt", 400);
        // DRAFT_VERHANDLUNG (24.12.): der Pick laeuft ueber den Verhandlungstisch (`/api/transfermarkt/buy`). Eine offene alte Seite, die noch
        // direkt pickt, bekommt den Hinweis zum Neuladen statt eines Vertrags zu Festkonditionen.
        if (draftVerhandlungAktivFuer(vorher.gameState)) return fehler("draft_nur_mit_verhandlung", 409);
        ergebnis = bucheMenschPick({
          persistence,
          saveId,
          teamId,
          playerId: body.playerId,
          erwarteteNr,
          idempotencyKey: body.idempotencyKey,
          contractLength: typeof body.contractLength === "number" ? body.contractLength : null,
        });
        break;
      case "preis_fragen":
        if (!body.playerId) return fehler("playerId_fehlt", 400);
        ergebnis = frageDraftPreis({ persistence, saveId, teamId, playerId: body.playerId });
        break;
      case "startwahl": {
        const wahl = body.wahl === "selbst" ? "selbst" : body.wahl === "spielen" ? "spielen" : null;
        if (!wahl) return fehler("wahl_fehlt", 400);
        const draft = setzeMenschStartWahl({ persistence, saveId, teamId, wahl });
        // Scout-Plan (22.12.): bevor gepickt wird, hat jedes Team seinen Lauf vor dem Draft bekommen, auch wer ihn nicht selbst gestartet hat.
        if (!wartetAufStartWahl(draft)) holeScoutVorDraftNach(persistence, saveId);
        // „Selbst kaufen“: die KI pickt sofort durch (Hintergrundlauf), sobald alle gewaehlt haben und kein Mensch mehr
        // mitspielt. Spielt noch einer, treibt dessen Seite den Takt.
        if (wahl === "selbst" && !wartetAufStartWahl(draft) && !spieltNochEinMensch(draft)) {
          // Kurze Happen mit Pausen, damit die Seite waehrenddessen antwortet (24.12.).
          void laufeKiImHintergrund({
            persistence,
            saveId,
            logPrefix: "[api/draft]",
            jeHappen: LIGA_DRAFT_VOR_JE_HAPPEN,
            happenBudgetMs: LIGA_DRAFT_REST_HAPPEN_BUDGET_MS,
          }).catch(() => undefined);
        }
        ergebnis = { draft };
        break;
      }
      case "wunschliste": {
        if (!body.playerId) return fehler("playerId_fehlt", 400);
        const e = body.eintrag ?? {};
        const text = (k: string) => (typeof e[k] === "string" ? (e[k] as string) : undefined);
        const zahl = (k: string) => (typeof e[k] === "number" && Number.isFinite(e[k] as number) ? (e[k] as number) : null);
        const anzahl = setzeDraftWunschliste({
          persistence,
          saveId,
          teamId,
          playerId: body.playerId,
          an: body.an !== false,
          eintrag: {
            playerName: text("playerName"),
            className: text("className"),
            race: text("race"),
            marketValue: zahl("marketValue"),
            salary: zahl("salary"),
            bracket: zahl("bracket"),
            pow: zahl("pow"),
            spe: zahl("spe"),
            men: zahl("men"),
            soc: zahl("soc"),
          },
        });
        ergebnis = { wunschlisteAnzahl: anzahl };
        break;
      }
      case "wunsch_reihenfolge":
        setzeWunschReihenfolge({ persistence, saveId, teamId, reihenfolge: (body.reihenfolge ?? []).filter((id): id is string => typeof id === "string") });
        break;
      case "wunsch_lauf":
        if (body.an === false) {
          beendeWunschLauf({ persistence, saveId, teamId, halt: "angehalten" });
          halteHintergrundLaufAn(saveId);
        } else {
          starteWunschLaufZustand({ persistence, saveId, teamId });
          holeScoutVorDraftNachVorErstemPick(persistence, saveId, vorher.gameState);
          starteWunschHintergrund({ persistence, saveId, logPrefix: "[api/draft]" });
        }
        break;
      case "auslassen":
        ergebnis = { draft: bucheMenschAuslassen({ persistence, saveId, teamId, erwarteteNr }) };
        break;
      case "fertig": {
        const draft = bucheMenschFertig({ persistence, saveId, teamId, erwarteteNr: standFuerDienst });
        // 07.12. (Chris: „wenn meine teams fertig gemeldet sind dann soll die ki bis zum ende berechnen automatisch“): spielt danach
        // kein Mensch mehr mit, rechnet die KI den Rest sofort durch — wie bei „Selbst kaufen“, ein Happen, ein Schreiben.
        if (draft.status === "laeuft" && !wartetAufStartWahl(draft) && !spieltNochEinMensch(draft)) {
          void laufeKiImHintergrund({
            persistence,
            saveId,
            logPrefix: "[api/draft]",
            jeHappen: LIGA_DRAFT_VOR_JE_HAPPEN,
            happenBudgetMs: LIGA_DRAFT_REST_HAPPEN_BUDGET_MS,
          }).catch(() => undefined);
        }
        ergebnis = { draft };
        break;
      }
      case "ueberspringen": {
        const variante = body.variante === "B" ? "B" : body.variante === "A" ? "A" : null;
        if (!variante) return fehler("variante_fehlt", 400);
        ergebnis = { draft: bucheMenschUeberspringen({ persistence, saveId, teamId, variante, erwarteteNr: standFuerDienst }) };
        break;
      }
      case "auto_pick":
        ergebnis = { draft: setzeMenschAutoPick({ persistence, saveId, teamId: zielTeamId, an: body.an !== false, erwarteteNr: standFuerDienst }) };
        break;
    }

    // Ein Pick eines Mitspielers kann den eigenen Zug eines laufenden Merklisten-Drafts freigeben.
    if (aktion !== "wunsch_lauf" && aktion !== "wunsch_reihenfolge") {
      const nachher = persistence.getSaveById(saveId);
      if (nachher) setzeWunschLaufFort({ persistence, saveId, gameState: nachher.gameState, logPrefix: "[api/draft]" });
    }

    notifyRoomGameplayWrite(writeAuth, {
      saveId,
      teamId: zielTeamId || null,
      action: `liga_draft_${aktion}`,
      eventType: "roster_updated",
      affectedViews: ["draft", "market", "team"],
      dryRun: false,
      success: true,
    });

    const save = persistence.getSaveById(saveId);
    const schnell = schnellerPickAn();
    const ansicht = save
      // Voller Verlauf wie der Abruf der Seite (verlauf=0): sonst rechnet das Draft-Ergebnis nach dem letzten Klick nur aus den letzten 40 Einträgen (Picks, teuerster Pick, „noch frei“).
      ? baueLigaDraftAnsicht({ gameState: save.gameState, saveId, betrachterTeamId: meinTeamId, vorschau: 12, verlaufLimit: 0, ...(schnell && body.vorschauSpaeter === true ? { vorschauSpaeter: true } : {}) })
      : null;
    // Den rohen Draft-Zustand nicht doppelt schicken — die Sicht traegt alles, was die Seite braucht.
    const { draft: _draft, ...rest } = ergebnis as { draft?: unknown };
    return NextResponse.json({ success: true, ...rest, ansicht, ...(schnell ? { schnellerPick: true } : {}) });
  } catch (error) {
    if (error instanceof LigaDraftFehler) {
      return NextResponse.json({ success: false, error: error.code }, { status: error.status });
    }
    const koopKonflikt = koopSchreibkonfliktAntwort(error);
    if (koopKonflikt) return koopKonflikt;
    console.error(`[api/draft] ${wobei} fehlgeschlagen:`, error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "draft_aktion_fehlgeschlagen" },
      { status: 500 },
    );
  }
}
