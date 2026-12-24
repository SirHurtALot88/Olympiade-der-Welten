/**
 * DRAFT AM STÜCK MIT MERKLISTE (Chris 24.12.): wenig warten, ohne dass die KI die Gemerkten wegpickt.
 *
 * Die KI pickt ganz normal in ihrer Reihenfolge (dieselben Picks wie sonst). Am eigenen Zug nimmt der Lauf von oben den ersten
 * Gemerkten, der frei und bezahlbar ist, zum Wunsch des Spielers bei Laufzeit und Gehalt. Geht nichts, hält der Lauf an und der Mensch
 * wählt selbst. Gebucht wird über `bucheMenschPick`, also mit denselben Sperren wie ein Pick von Hand; zusätzlich muss das Gehalt in
 * den Gehaltsrahmen passen und für die fehlenden Pflichtplätze genug bleiben.
 */
import type { GameState, LigaDraftWunschLauf, LigaDraftWunschSperre, Player } from "@/lib/data/olyDataTypes";
import type { PersistenceService } from "@/lib/persistence/types";
import {
  beendeWunschLauf,
  bucheMenschPick,
  istHintergrundLaufAktiv,
  laufeKiImHintergrund,
  LigaDraftFehler,
  LIGA_DRAFT_REST_HAPPEN_BUDGET_MS,
  LIGA_DRAFT_VOR_JE_HAPPEN,
  reserveFuerPflichtplaetzeVerletzt,
} from "@/lib/draft/liga-draft-dienst";
import { draftAbgesagteSpieler } from "@/lib/draft/draft-verhandlung";
import { draftGehaltFuer } from "@/lib/draft/draft-gehalt";
import { draftLaufzeitStandard, gueltigeDraftLaufzeit } from "@/lib/draft/draft-laufzeit";
import { ligaDraftDieserSaison, wartetAufStartWahl, werIstDran } from "@/lib/draft/liga-draft-modell";
import { freieSpieler } from "@/lib/draft/liga-draft-ki";
import { wunschLaeuft, wunschReihenfolge } from "@/lib/draft/wunsch-reihenfolge";
import { anzeigeBudgetStand, draftKasseAus, draftKasseMehr } from "@/lib/finance/draft-kassen-anzeige";
import { kaufRahmen } from "@/lib/finance/vorstand-budgetfreigabe";
import type { TransfermarktBuyParams, TransfermarktBuyPreview } from "@/lib/market/transfermarkt-buy-service";
import { createLocalTransfermarktRunContext, previewLocalTransfermarktBuy } from "@/lib/market/transfermarkt-local-service";
import { preisWertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { draftLaufzeitAktivFuer } from "@/lib/resolve/draft-laufzeit";
import { draftVerhandlungAktivFuer } from "@/lib/resolve/draft-verhandlung";

type Eingabe = { persistence: PersistenceService; saveId: string; logPrefix: string };

/** Passt das Gehalt in den Rahmen, den die Draft-Seite zeigt, und bleibt für die übrigen Pflichtplätze genug? */
export function gehaltsrahmenReicht(gameState: GameState, teamId: string, input: { preis: number; gehalt: number; reserveGehalt: number }): boolean {
  const rahmen = kaufRahmen(gameState, teamId);
  if (!rahmen.gedeckelt) return true;
  const kasse = draftKasseAus(gameState, rahmen.stand);
  // Gemeinsame Kasse im Startdraft: Ablöse und der Gehaltsteil über dem Sockel kommen aus demselben Topf.
  if (kasse) return input.preis + draftKasseMehr(kasse, rahmen.stand.gehalt.ausgegeben, input.gehalt + input.reserveGehalt) <= kasse.frei + 0.005;
  return input.gehalt + input.reserveGehalt <= anzeigeBudgetStand(gameState, rahmen.stand).gehalt.frei + 0.005;
}

/** Was die billigsten Spieler für die nach diesem Pick noch fehlenden Pflichtplätze an Gehalt kosten. */
function pflichtGehalt(gameState: GameState, teamId: string, minKader: number, ohnePlayerId: string): number {
  const kader = gameState.rosters.filter((eintrag) => eintrag.teamId === teamId).length;
  const fehlen = Math.max(0, minKader - (kader + 1));
  if (fehlen === 0) return 0;
  return freieSpieler(gameState)
    .filter((spieler) => spieler.id !== ohnePlayerId)
    .map((spieler) => ({ spieler, preis: preisWertFuer(gameState, spieler) }))
    .filter((eintrag) => eintrag.preis > 0)
    .sort((a, b) => a.preis - b.preis)
    .slice(0, fehlen)
    .reduce((summe, eintrag) => summe + (draftGehaltFuer(gameState, eintrag.spieler) ?? 0), 0);
}

type Angebot =
  | { ok: true; contractLength: number; gehalt: number; verhandelt: NonNullable<Parameters<typeof bucheMenschPick>[0]["verhandelt"]> | null }
  | { ok: false; grund: LigaDraftWunschSperre };

function sperreAus(vorschau: TransfermarktBuyPreview): LigaDraftWunschSperre {
  if (vorschau.verdict?.startsWith("reject_")) return "will_nicht";
  const gruende = vorschau.blockingReasons.join(" ");
  if (/gehaltsbudget/.test(gruende)) return "gehalt";
  if (/insufficient_cash|vorstand_/.test(gruende)) return "zu_teuer";
  return "nicht_kaufbar";
}

function gehaltAus(vorschau: TransfermarktBuyPreview): number {
  return vorschau.yearlySalarySchedule?.[0]?.salary ?? vorschau.offeredSalary ?? vorschau.salary ?? 0;
}

/**
 * Der Wunsch des Spielers: seine Wunschlänge zu seiner Forderung. Mit Verhandlung (`draftVerhandlung`) kommt dieselbe Vorschau wie am
 * Tisch; nennt er andere Konditionen oder mehr Geld, gilt das als sein Wunsch. Sagt er ab, wird nichts gebucht.
 */
function wunschAngebot(input: { persistence: PersistenceService; saveId: string; teamId: string; spieler: Player }): Angebot {
  const save = input.persistence.getSaveById(input.saveId);
  if (!save) return { ok: false, grund: "nicht_kaufbar" };
  const gameState = save.gameState;
  const laufzeit = draftLaufzeitAktivFuer(gameState) ? draftLaufzeitStandard(gameState, input.teamId, input.spieler) : 1;
  const verhandlung = draftVerhandlungAktivFuer(gameState);
  const ctx = createLocalTransfermarktRunContext({ save, persistence: input.persistence });
  const vorschau = (extra: Partial<TransfermarktBuyParams>) =>
    previewLocalTransfermarktBuy({
      saveId: input.saveId,
      seasonId: gameState.season.id,
      teamId: input.teamId,
      playerId: input.spieler.id,
      transferSource: "manual_transfermarkt_buy",
      contractLength: laufzeit,
      draftFestkonditionen: true,
      ...(verhandlung ? { draftVerhandlung: true } : { draftLaufzeitPreis: draftLaufzeitAktivFuer(gameState) }),
      localRunContext: ctx,
      ...extra,
    });

  let beste = vorschau({});
  if (verhandlung && (beste.verdict === "counter_conditions" || beste.verdict === "reject_not_about_money") && beste.counterConditions) {
    const gegen = vorschau({
      contractLength: gueltigeDraftLaufzeit(beste.counterConditions.contractLength) ?? laufzeit,
      contractShape: beste.counterConditions.contractShape,
    });
    if (gegen.canBuy) beste = gegen;
  }
  if (verhandlung && beste.verdict === "counter_money" && (beste.counterSalary ?? 0) > (beste.offeredSalary ?? 0)) {
    const gegen = vorschau({ contractLength: beste.contractLength, contractShape: beste.contractShape, offeredSalary: beste.counterSalary! });
    if (gegen.canBuy) beste = gegen;
  }
  if (!beste.canBuy) return { ok: false, grund: sperreAus(beste) };
  return {
    ok: true,
    contractLength: beste.contractLength,
    gehalt: gehaltAus(beste),
    verhandelt: verhandlung ? { contractShape: beste.contractShape, offeredSalary: beste.offeredSalary ?? undefined } : null,
  };
}

/**
 * Der eigene Zug: nimmt den obersten freien und bezahlbaren Gemerkten. `true` = gebucht. Sonst endet der Lauf mit Grund und der
 * Mensch wählt selbst.
 */
export function nimmVonDerMerkliste(input: Eingabe & { teamId: string }): boolean {
  const { persistence, saveId, teamId } = input;
  const save = persistence.getSaveById(saveId);
  const draft = save ? ligaDraftDieserSaison(save.gameState) : null;
  if (!save || !draft || !wunschLaeuft(draft.teams[teamId])) return false;
  const gameState = save.gameState;
  const vergeben = new Set(gameState.rosters.map((eintrag) => eintrag.playerId));
  const spielerById = new Map(gameState.players.map((spieler) => [spieler.id, spieler]));
  const frei = wunschReihenfolge(gameState, teamId, draft.teams[teamId]!.wunschReihenfolge).filter((id) => !vergeben.has(id) && spielerById.has(id));
  const ende = (halt: Parameters<typeof beendeWunschLauf>[0]["halt"], uebersprungen: LigaDraftWunschLauf["uebersprungen"] = []) => {
    beendeWunschLauf({ persistence, saveId, teamId, halt, uebersprungen });
    return false;
  };
  if (frei.length === 0) return ende("liste_leer");

  const abgesagt = draftAbgesagteSpieler(draft, teamId);
  const kasse = gameState.teams.find((eintrag) => eintrag.teamId === teamId)?.cash ?? 0;
  const uebersprungen: LigaDraftWunschLauf["uebersprungen"] = [];
  for (const playerId of frei) {
    const weiter = (grund: LigaDraftWunschSperre) => uebersprungen.push({ playerId, grund });
    const spieler = spielerById.get(playerId)!;
    const preis = preisWertFuer(gameState, spieler);
    if (abgesagt.has(playerId)) {
      weiter("abgesagt");
      continue;
    }
    if (preis > kasse) {
      weiter("zu_teuer");
      continue;
    }
    if (reserveFuerPflichtplaetzeVerletzt(gameState, draft, teamId, spieler, abgesagt)) {
      weiter("reserve");
      continue;
    }
    const angebot = wunschAngebot({ persistence, saveId, teamId, spieler });
    if (!angebot.ok) {
      weiter(angebot.grund);
      continue;
    }
    const reserveGehalt = pflichtGehalt(gameState, teamId, draft.regeln.minKader, playerId);
    if (!gehaltsrahmenReicht(gameState, teamId, { preis, gehalt: angebot.gehalt, reserveGehalt })) {
      weiter("gehalt");
      continue;
    }
    try {
      bucheMenschPick({
        persistence,
        saveId,
        teamId,
        playerId,
        erwarteteNr: draft.verlauf.length,
        contractLength: angebot.contractLength,
        verhandelt: angebot.verhandelt,
        grund: "wunschliste",
      });
      return true;
    } catch (error) {
      if (!(error instanceof LigaDraftFehler)) throw error;
      if (error.code === "kader_voll" || error.code === "roster_limit_reached") return ende("kader_voll", uebersprungen);
      weiter(/gehaltsbudget/.test(error.code) ? "gehalt" : /insufficient_cash|vorstand_|reserve/.test(error.code) ? "zu_teuer" : "nicht_kaufbar");
    }
  }
  return ende("nichts_bezahlbar", uebersprungen);
}

/** Die zwei Haken des Hintergrundlaufs: eigener Zug und Ende des Drafts. */
export function wunschHaken(input: Eingabe) {
  const draftJetzt = () => {
    const save = input.persistence.getSaveById(input.saveId);
    return save ? ligaDraftDieserSaison(save.gameState) : null;
  };
  const beendeAlle = (halt: "draft_ende" | "fehler") => {
    for (const team of Object.values(draftJetzt()?.teams ?? {})) {
      if (team.wunschLauf?.an) beendeWunschLauf({ ...input, teamId: team.teamId, halt });
    }
  };
  return {
    beiMenschAmZug: (): boolean => {
      const draft = draftJetzt();
      const zug = draft ? werIstDran(draft) : null;
      if (!draft || !zug || !wunschLaeuft(draft.teams[zug.teamId])) return false;
      try {
        return nimmVonDerMerkliste({ ...input, teamId: zug.teamId });
      } catch (error) {
        console.error(`${input.logPrefix} Merklisten-Pick fehlgeschlagen:`, error);
        beendeWunschLauf({ ...input, teamId: zug.teamId, halt: "fehler" });
        return false;
      }
    },
    beiEnde: (halt: string) => {
      if (halt === "draft_vorbei") beendeAlle("draft_ende");
    },
  };
}

export function starteWunschHintergrund(input: Eingabe): void {
  // Kurze Happen mit Pausen, damit „Anhalten“ und die Seite zwischendurch drankommen.
  void laufeKiImHintergrund({
    persistence: input.persistence,
    saveId: input.saveId,
    logPrefix: input.logPrefix,
    jeHappen: LIGA_DRAFT_VOR_JE_HAPPEN,
    happenBudgetMs: LIGA_DRAFT_REST_HAPPEN_BUDGET_MS,
    ...wunschHaken(input),
  }).catch(() => undefined);
}

/** Verlaufsstand, zu dem zuletzt von selbst fortgesetzt wurde: ein dauerhaft scheiternder Lauf startet nicht in Schleife neu. */
const fortgesetztBei = new Map<string, number>();

/**
 * Ein eingeschalteter Lauf, den gerade niemand rechnet: nach dem Pick eines Mitspielers oder nach einem Neustart des Servers.
 * Ist der Draft inzwischen vorbei, bekommt der Lauf sein Ende.
 */
export function setzeWunschLaufFort(input: Eingabe & { gameState: GameState }): void {
  const draft = ligaDraftDieserSaison(input.gameState);
  const laufend = Object.values(draft?.teams ?? {}).filter((team) => team.wunschLauf?.an);
  if (!draft || laufend.length === 0 || istHintergrundLaufAktiv(input.saveId)) return;
  if (draft.status !== "laeuft") {
    for (const team of laufend) beendeWunschLauf({ ...input, teamId: team.teamId, halt: "draft_ende" });
    return;
  }
  if (wartetAufStartWahl(draft)) return;
  const zug = werIstDran(draft);
  if (!zug || (!zug.automatisch && !wunschLaeuft(draft.teams[zug.teamId]))) return;
  if (!laufend.some(wunschLaeuft)) return;
  if (fortgesetztBei.get(input.saveId) === draft.verlauf.length) return;
  fortgesetztBei.set(input.saveId, draft.verlauf.length);
  starteWunschHintergrund(input);
}
