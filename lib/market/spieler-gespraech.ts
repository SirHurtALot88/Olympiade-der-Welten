/**
 * SPIELERGESPRAECH nach der Klub-Einigung (S5, 21.12., Stempel `verhandlungSpieler`, Doku `docs/regeln/verhandlung-spieler.md`).
 *
 * Chris 21.12.: Verhandlungen auf Football-Manager-Niveau. Sind sich die Klubs einig, redet der Spieler selbst mit: Gehalt, Laufzeit und Kaderrolle (Star, Schluesselspieler,
 * Stammspieler, Rotation, Ersatz, Reserve). Eine hoehere versprochene Rolle macht ihn billiger, eine tiefere teurer; das Versprechen wird am Kadereintrag gespeichert und
 * spaeter an den echten Einsaetzen gemessen (Moral, Wechselwunsch). Er darf selten auch nach der Einigung der Klubs nein sagen; dann ist das Geschaeft geplatzt und das
 * reservierte Geld frei.
 *
 * Die Antworten kommen aus der BESTEHENDEN Verhandlung (`previewLocalTransfermarktBuy` -> `buildContractNegotiationPreview`): Wechselwille, Geld-Schwelle, Trotz, Erwiderung,
 * Affront. Neu ist nur die Rolle: sie skaliert seine Gehaltsforderung (`rollenFaktor` im Kauf-Aufruf), nie das gebotene Gehalt. Das Gedaechtnis liegt wie am Tisch im
 * Verhandlungsentwurf (`contractNegotiationDrafts`).
 *
 * Alle Zahlen sind Vorschlaege (`SPIELER_GESPRAECH`), ungemessen. Mehrspieler: nur der Kaeufer-Mensch redet; delegierte Teams und KI nehmen Standard-Konditionen.
 */
import { freiwilligePunkte } from "@/lib/contracts/tisch-vertragspunkte";
import type { VertragsPunkteAnsicht } from "@/lib/contracts/vertrags-punkte";
import { mindestGehaltFuerSpieler } from "@/lib/market/wechsel-gehalt";
import type { AngebotVorgangRecord, ContractNegotiationDraft, ContractNegotiationDraftStatus, ContractShape, FreiwilligeKlauseln, GameLogEntry, GameState, KaderRolle, SpielerGespraechRecord } from "@/lib/data/olyDataTypes";
import { getPlayerRosterStrength } from "@/lib/morale/player-morale-service";
import { ANGEBOT_TRANSFER_QUELLE, kiAntwortetFuer, laufzeitWunschAus, SPIELER_GESPRAECH_FRIST, verhandlungKlauselnAktiv, verhandlungSpielerAktiv } from "@/lib/market/angebot-vorgang";
import { AUSSTIEG, ausstiegVielfachesBegrenzen } from "@/lib/market/klauseln";
import { ausstiegBetragFuer, forderungSatz, freiePraemienForderung, klauselFaktor, spielerForderungFuer, type SpielerForderung } from "@/lib/market/spieler-klauseln";
import { pronomen } from "@/lib/text/pronomen";
import { GEDULD_SPIELER, KADERROLLEN, SPIELER_NEIN_W, geduldKosten, geduldStartFuer, rollenStufen, unterbietung, hatEgoAnspruch, istKaderRolle, nimmtTieferRolleGelassen, rolleMitEgo, rolleNachRang, rollenFaktor, sollEinsaetze, type KaderRolleInfo } from "@/lib/market/kaderrolle";
import { istAuslandKlubId, sichtFuerSpieler, sichtFuerVerein } from "@/lib/market/ausland-direktkauf";
import { buildContractNegotiationDraft } from "@/lib/market/contract-negotiation-preview";
import { previewLocalTransfermarktBuy } from "@/lib/market/transfermarkt-local-service";
import type { TransfermarktBuyPreview } from "@/lib/market/transfermarkt-buy-service";
import { resolveSeasonTotalMatchdays } from "@/lib/training/matchday-training-accumulator";
import type { PersistenceService } from "@/lib/persistence/types";

/** Stellschrauben (Vorschlaege). */
export const SPIELER_GESPRAECH = {
  /** Obergrenze der Geduld; jeder Spieler startet mit seiner eigenen (`geduldStartFuer`), die Kosten je Runde stehen in `GEDULD_SPIELER` (kaderrolle.ts). */
  geduldStart: GEDULD_SPIELER.max,
} as const;

/** `klausel` (S8, Stempel `verhandlungKlauseln`): gewaehrt der Kaeufer seine Forderung (Ausstiegsklausel bzw. Einsatzpraemie)? */
/** `form` = Zahlungsplan (normal, vorne mehr, hinten mehr); ohne Angabe gilt sein Wunsch. */
export type SpielerBietet = { art: "bieten"; gehalt: number; laufzeit: number; rolle: KaderRolle; form?: ContractShape; klausel?: boolean; klauselVielfaches?: number; freiwillig?: FreiwilligeKlauseln };
export type SpielerAktion = SpielerBietet | { art: "gegen_annehmen" } | { art: "standard" };

/** Eine Zeile der Rollenauswahl: was die Rolle an Einsaetzen bedeutet und was sie an seiner Forderung aendert (nur bei der erwarteten Rolle null). */
export type RollenOption = Pick<KaderRolleInfo, "key" | "name" | "satz"> & { einsaetze: number; gehaltAbweichungProzent: number; erwartet: boolean };

export type SpielerGespraechAnsicht = {
  phase: SpielerGespraechRecord["phase"];
  spielerName: string;
  /** Sein Wunsch (Forderung, bei der erwarteten Rolle): Gehalt je Saison, Laufzeit, Form. */
  wunsch: { gehalt: number | null; laufzeit: number; form: ContractShape; mindestLaufzeit: number | null };
  /** Zahlungsplan, den der Wechsel ohne Gespraech bucht (Standard-Konditionen). */
  standardForm: ContractShape;
  /** Gebuchtes Gehalt je verhandeltem Gehalt (Werbeklausel); 1 ohne Klausel. */
  gehaltFaktor: number;
  erwartet: KaderRolle;
  /** Rang im neuen Kader mit ihm (1 = staerkster) und Kadergroesse. */
  rang: number;
  kader: number;
  rollen: RollenOption[];
  runde: number;
  geduld: number;
  gebot: SpielerGespraechRecord["gebot"] | null;
  gegen: SpielerGespraechRecord["gegen"] | null;
  einig: SpielerGespraechRecord["einig"] | null;
  antwort: SpielerGespraechRecord["antwort"] | null;
  neinGrund: SpielerGespraechRecord["neinGrund"] | null;
  fristRest: number;
  /** S8: seine zusaetzliche Forderung (Ausstiegsklausel oder Einsatzpraemie) mit Satz und Gehaltsfolge in Prozent, `null` ohne Forderung bzw. ohne Stempel. */
  forderung: {
    art: SpielerForderung["art"];
    satz: string;
    gewaehrtProzent: number;
    abgelehntProzent: number;
    /** Ausstiegsklausel: Basis (max aus Marktwert und Abloese), sein Wunsch, Grenzen und Schritt des Reglers; sonst `null`. */
    ausstieg: { basis: number; wunsch: number; min: number; max: number; schritt: number; vielfaches: number } | null;
  } | null;
  /** Was man ihm zusaetzlich von sich aus anbieten kann (ohne das, was er selbst verlangt), sonst `null`. */
  freiwillig: VertragsPunkteAnsicht | null;
};

export type SpielerGespraechErgebnis =
  | { ok: true; angebot: AngebotVorgangRecord; gameState: GameState; gespraech: SpielerGespraechAnsicht }
  | { ok: false; grund: SpielerGespraechGrund };

export type SpielerGespraechGrund =
  | "regel_aus"
  | "angebot_unbekannt"
  | "nicht_dein_angebot"
  | "kein_gespraech"
  | "spieler_unbekannt"
  | "vorschau_fehlt"
  | "eingabe_ungueltig"
  | "keine_gegenforderung"
  | "spieler_hat_abgelehnt";

function runde2(wert: number): number {
  return Math.round(wert * 100) / 100;
}

function angebotFinden(gameState: GameState, angebotId: string): AngebotVorgangRecord | null {
  return (gameState.seasonState.angebote ?? []).find((eintrag) => eintrag.id === angebotId && eintrag.seasonId === gameState.season.id) ?? null;
}

/** Die Rolle, die er im Kader des Kaeufers fordert: nach seiner Staerke im Vergleich zum Kader, Egomanen und Ehrgeizige eine Stufe hoeher. */
export function erwarteteRolleFuerWechsel(gameState: GameState, playerId: string, zielTeamId: string): { rolle: KaderRolle; nachStaerke: KaderRolle; rang: number; kader: number } | null {
  const player = gameState.players.find((eintrag) => eintrag.id === playerId);
  if (!player) return null;
  const eigener = sichtFuerSpieler(gameState, playerId).rosters.find((eintrag) => eintrag.playerId === playerId) ?? null;
  const staerke = getPlayerRosterStrength(player, eigener);
  const andere: number[] = [];
  for (const eintrag of gameState.rosters) {
    if (eintrag.teamId !== zielTeamId || eintrag.playerId === playerId) continue;
    const spieler = gameState.players.find((p) => p.id === eintrag.playerId);
    if (spieler) andere.push(getPlayerRosterStrength(spieler, eintrag));
  }
  const rang = andere.filter((wert) => wert > staerke).length + 1;
  const kader = andere.length + 1;
  const nachStaerke = rolleNachRang(rang, kader);
  return { rolle: rolleMitEgo(nachStaerke, hatEgoAnspruch(player)), nachStaerke, rang, kader };
}

function rollenOptionen(gameState: GameState, erwartet: KaderRolle, bescheiden: boolean): RollenOption[] {
  const spieltage = resolveSeasonTotalMatchdays(gameState);
  return KADERROLLEN.map((info) => ({
    key: info.key,
    name: info.name,
    satz: info.satz,
    einsaetze: sollEinsaetze(info.quote, spieltage),
    gehaltAbweichungProzent: Math.round((rollenFaktor(erwartet, info.key, bescheiden) - 1) * 1000) / 10,
    erwartet: info.key === erwartet,
  }));
}

type Vorschau = TransfermarktBuyPreview;

function vorschauFuer(
  saveId: string,
  gameState: GameState,
  angebot: AngebotVorgangRecord,
  eingabe: { gehalt?: number; laufzeit?: number; form?: ContractShape; faktor?: number },
): Vorschau | null {
  try {
    return previewLocalTransfermarktBuy({
      saveId,
      seasonId: gameState.season.id,
      teamId: angebot.kaeuferTeamId,
      playerId: angebot.playerId,
      ...(eingabe.laufzeit != null ? { contractLength: eingabe.laufzeit } : {}),
      ...(eingabe.form != null ? { contractShape: eingabe.form } : {}),
      ...(eingabe.gehalt != null ? { offeredSalary: eingabe.gehalt } : {}),
      ...(eingabe.faktor != null && eingabe.faktor !== 1 ? { rollenFaktor: eingabe.faktor } : {}),
      purchasePriceOverride: angebot.betrag,
      purchasePriceOverrideReason: ANGEBOT_TRANSFER_QUELLE,
      ...(istAuslandKlubId(angebot.verkaeuferTeamId) ? { auslandKlubId: angebot.verkaeuferTeamId, klubAbloese: true } : {}),
    });
  } catch {
    return null;
  }
}

/** Werbeklausel: um diesen Faktor liegt das gebuchte Gehalt neben dem verhandelten (1 ohne Klausel). */
export function gehaltFaktorAus(vorschau: Pick<Vorschau, "gehaltMitKlausel" | "offeredSalary" | "salary">): number {
  const basis = vorschau.offeredSalary ?? vorschau.salary;
  const mit = vorschau.gehaltMitKlausel;
  return mit != null && basis != null && basis > 0 ? Math.round((mit / basis) * 10000) / 10000 : 1;
}

/** Ein gueltiger Zahlungsplan aus der Anfrage, sonst `undefined` (dann gilt sein Wunsch). */
function zahlungsplanAus(wert: unknown): ContractShape | undefined {
  return wert === "balanced" || wert === "front_loaded" || wert === "back_loaded" ? wert : undefined;
}

function wunschAus(vorschau: Vorschau): SpielerGespraechAnsicht["wunsch"] {
  const lz = vorschau.laufzeitForderung ?? null;
  const laufzeit = laufzeitWunschAus(vorschau);
  return {
    gehalt: vorschau.expectedSalary != null ? runde2(vorschau.expectedSalary) : null,
    laufzeit,
    form: vorschau.contractPreference?.shapePreference ?? vorschau.contractShape ?? "balanced",
    mindestLaufzeit: lz?.mindest ?? null,
  };
}

/** Seine Forderung (S8) in diesem Geschaeft, nur mit Stempel `verhandlungKlauseln`. */
export function forderungImGeschaeft(gameState: GameState, angebot: Pick<AngebotVorgangRecord, "playerId" | "kaeuferTeamId" | "verkaeuferTeamId"> & { betrag?: number }): SpielerForderung | null {
  if (!verhandlungKlauselnAktiv(gameState)) return null;
  return spielerForderungFuer(sichtFuerVerein(gameState, angebot.verkaeuferTeamId), angebot.playerId, angebot.kaeuferTeamId, angebot.verkaeuferTeamId, angebot.betrag ?? null);
}

/**
 * SEINE WUENSCHE zum Anzeigen und Vorbelegen (22.12.): das Gehalt gehoert zur Wunschlaufzeit und -form. Die Vorschau ohne Laufzeit rechnet den
 * Vertragsvorschlag des Spiels (andere Laufzeit, andere Forderung), darum eine zweite mit seinem Wunsch.
 */
function wunschFuer(saveId: string, gameState: GameState, angebot: AngebotVorgangRecord, vorschau: Vorschau): SpielerGespraechAnsicht["wunsch"] {
  const wunsch = wunschAus(vorschau);
  const zumWunsch = vorschauFuer(saveId, gameState, angebot, { laufzeit: wunsch.laufzeit, form: wunsch.form });
  const gehalt = zumWunsch?.expectedSalary != null ? runde2(zumWunsch.expectedSalary) : wunsch.gehalt;
  // WECHSEL_GEHALT: er wuenscht nie weniger als das Gehalt, unter dem er nicht geht.
  const mindest = mindestGehaltFuerSpieler(gameState, angebot.playerId);
  return { ...wunsch, gehalt: mindest > 0 && (gehalt == null || gehalt < mindest) ? mindest : gehalt };
}

/** Ein Gegenvorschlag nennt nie weniger Gehalt, als gebucht werden kann (auch ein vor dem Fix gemerkter). */
function gegenMitGrenze(gegen: SpielerGespraechRecord["gegen"] | null, mindest: number): SpielerGespraechRecord["gegen"] | null {
  return gegen?.gehalt != null && gegen.gehalt < mindest ? { ...gegen, gehalt: mindest } : gegen;
}

function ansichtAus(saveId: string, gameState: GameState, angebot: AngebotVorgangRecord, vorschau: Vorschau, erwartet: { rolle: KaderRolle; rang: number; kader: number }): SpielerGespraechAnsicht {
  const player = gameState.players.find((eintrag) => eintrag.id === angebot.playerId) ?? null;
  const sp = angebot.spieler ?? null;
  const forderung = forderungImGeschaeft(gameState, angebot);
  const pr = pronomen(player);
  const gewaehltV = forderung?.art === "ausstieg" ? ausstiegVielfachesBegrenzen(sp?.gebot?.klauselVielfaches, forderung.ausstiegWunsch ?? AUSSTIEG.vielfachesMin) : null;
  const wunsch = wunschFuer(saveId, gameState, angebot, vorschau);
  return {
    phase: sp?.phase ?? "offen",
    spielerName: player?.name ?? "Spieler",
    wunsch,
    standardForm: vorschau.contractShape ?? "balanced",
    gehaltFaktor: gehaltFaktorAus(vorschau),
    erwartet: erwartet.rolle,
    rang: erwartet.rang,
    kader: erwartet.kader,
    rollen: rollenOptionen(gameState, erwartet.rolle, nimmtTieferRolleGelassen(player)),
    runde: sp?.runde ?? 1,
    geduld: sp?.geduld ?? geduldStartFuer(player, vorschau.acceptanceScore),
    gebot: sp?.gebot ?? null,
    gegen: gegenMitGrenze(sp?.gegen ?? null, mindestGehaltFuerSpieler(gameState, angebot.playerId)),
    einig: sp?.einig ?? null,
    antwort: sp?.antwort ?? null,
    neinGrund: sp?.neinGrund ?? null,
    fristRest: sp?.fristRest ?? SPIELER_GESPRAECH_FRIST,
    forderung: forderung
      ? {
          art: forderung.art,
          satz: forderungSatz(forderung, sp?.gebot?.gehalt ?? wunsch.gehalt, pr),
          ausstieg:
            forderung.art === "ausstieg" && gewaehltV != null
              ? { basis: forderung.ausstiegBasis ?? 0, wunsch: forderung.ausstiegWunsch ?? gewaehltV, min: AUSSTIEG.vielfachesMin, max: AUSSTIEG.vielfachesMax, schritt: AUSSTIEG.schritt, vielfaches: gewaehltV }
              : null,
          gewaehrtProzent: Math.round((klauselFaktor(forderung, true, gewaehltV) - 1) * 1000) / 10,
          abgelehntProzent: Math.round((forderung.faktorAbgelehnt - 1) * 1000) / 10,
        }
      : null,
    freiwillig: freiwilligImGeschaeft(gameState, angebot, forderung, sp?.gebot?.freiwillig, sp?.gebot?.laufzeit ?? wunsch.laufzeit),
  };
}

/** VERTRAGS_PUNKTE: freiwillige Klausel und Praemie in diesem Geschaeft (nie doppelt zu seiner Forderung). */
export function freiwilligImGeschaeft(
  gameState: GameState,
  angebot: Pick<AngebotVorgangRecord, "playerId" | "kaeuferTeamId" | "verkaeuferTeamId" | "betrag">,
  forderung: SpielerForderung | null,
  wahl: FreiwilligeKlauseln | null | undefined,
  laufzeit: number,
): VertragsPunkteAnsicht | null {
  const sicht = sichtFuerVerein(gameState, angebot.verkaeuferTeamId);
  const player = sicht.players.find((p) => p.id === angebot.playerId);
  if (!player) return null;
  return freiwilligePunkte(sicht, angebot.kaeuferTeamId, player, angebot.betrag ?? null, forderung?.art ?? null, wahl ? { rolle: null, ...wahl } : null, laufzeit, freiePraemienForderung(forderung));
}

function pruefe(gameState: GameState, angebot: AngebotVorgangRecord | null, kaeuferTeamId: string): SpielerGespraechGrund | null {
  if (!verhandlungSpielerAktiv(gameState)) return "regel_aus";
  if (!angebot) return "angebot_unbekannt";
  if (angebot.kaeuferTeamId !== kaeuferTeamId) return "nicht_dein_angebot";
  if (angebot.status === "gescheitert" && angebot.spieler?.phase === "nein") return "spieler_hat_abgelehnt";
  if (angebot.status !== "angenommen" || kiAntwortetFuer(gameState, kaeuferTeamId)) return "kein_gespraech";
  return null;
}

/** LESEN: so steht das Gespraech jetzt (sein Wunsch, die Rollen, die letzte Antwort). Aendert nichts. */
export function spielerGespraechLesen(gameState: GameState, saveId: string, kaeuferTeamId: string, angebotId: string): SpielerGespraechErgebnis {
  const angebot = angebotFinden(gameState, angebotId);
  const grund = pruefe(gameState, angebot, kaeuferTeamId);
  if (grund || !angebot) return { ok: false, grund: grund ?? "angebot_unbekannt" };
  const frisch = erwarteteRolleFuerWechsel(gameState, angebot.playerId, kaeuferTeamId);
  if (!frisch) return { ok: false, grund: "spieler_unbekannt" };
  const vorschau = vorschauFuer(saveId, gameState, angebot, {});
  if (!vorschau) return { ok: false, grund: "vorschau_fehlt" };
  // Seine erwartete Rolle bleibt, einmal genannt, ueber das ganze Gespraech gleich.
  return { ok: true, angebot, gameState, gespraech: ansichtAus(saveId, gameState, angebot, vorschau, { ...frisch, rolle: angebot.spieler?.erwartet ?? frisch.rolle }) };
}

function entwurfSchreiben(gameState: GameState, saveId: string, angebot: AngebotVorgangRecord, vorschau: Vorschau, status: ContractNegotiationDraftStatus): GameState {
  const alt = (gameState.seasonState.contractNegotiationDrafts ?? []).find((eintrag) => eintrag.teamId === angebot.kaeuferTeamId && eintrag.playerId === angebot.playerId);
  const entwurf: ContractNegotiationDraft = buildContractNegotiationDraft({
    saveId,
    seasonId: gameState.season.id,
    teamId: angebot.kaeuferTeamId,
    playerId: angebot.playerId,
    playerName: gameState.players.find((p) => p.id === angebot.playerId)?.name ?? "Spieler",
    priorDefianceSurchargePct: alt?.defianceSurchargePct ?? 0,
    priorGenannteZusage: alt?.genannteZusage,
    preview: {
      expectedSalary: vorschau.expectedSalary ?? null,
      baseExpectedSalary: vorschau.baseExpectedSalary ?? null,
      demandMultiplier: vorschau.demandMultiplier ?? null,
      offeredSalary: vorschau.offeredSalary ?? null,
      offerRatio: vorschau.offerRatio ?? null,
      contractLength: vorschau.contractLength,
      contractShape: vorschau.contractShape ?? "balanced",
      yearlySalarySchedule: vorschau.yearlySalarySchedule ?? [],
      totalSalary: vorschau.totalSalary ?? null,
      roundingAdjustment: vorschau.roundingAdjustment ?? null,
      buyoutCost: vorschau.buyoutCost ?? null,
      bracket: vorschau.bracket ?? null,
      teamFit: vorschau.teamFit ?? null,
      acceptanceScore: vorschau.acceptanceScore ?? null,
      acceptChance: vorschau.acceptChance ?? null,
      counterChance: vorschau.counterChance ?? null,
      rejectChance: vorschau.rejectChance ?? null,
      contractPreference: vorschau.contractPreference ?? null,
      demandBreakdown: vorschau.demandBreakdown ?? [],
      scoreBreakdown: vorschau.negotiationScoreBreakdown ?? [],
      reasons: vorschau.negotiationReasons ?? [],
      warnings: [...(vorschau.negotiationWarnings ?? [])],
      blockingReasons: vorschau.negotiationBlockingReasons ?? [],
      verdict: vorschau.verdict ?? null,
      counterSalary: vorschau.counterSalary ?? null,
      counterConditions: vorschau.counterConditions ?? null,
      pendingDefianceSurchargePct: vorschau.pendingDefianceSurchargePct ?? 0,
      status,
    },
  });
  const drafts = gameState.seasonState.contractNegotiationDrafts ?? [];
  return { ...gameState, seasonState: { ...gameState.seasonState, contractNegotiationDrafts: [entwurf, ...drafts.filter((eintrag) => eintrag.draftId !== entwurf.draftId)] } };
}

/** Wechselt er die Rolle mitten im Gespraech, beginnt die Runde sachlich neu (wie bei geaenderter Laufzeit am Tisch): sein letztes Geld-Wort faellt weg, der Trotz bleibt. */
function entwurfNeuStart(gameState: GameState, angebot: AngebotVorgangRecord): GameState {
  const drafts = gameState.seasonState.contractNegotiationDrafts ?? [];
  let geaendert = false;
  const neu = drafts.map((eintrag) => {
    if (eintrag.teamId !== angebot.kaeuferTeamId || eintrag.playerId !== angebot.playerId || eintrag.status !== "countered") return eintrag;
    geaendert = true;
    return { ...eintrag, status: "accepted_pending_confirm" as const, lastCounterSalary: null, genannteZusage: null };
  });
  return geaendert ? { ...gameState, seasonState: { ...gameState.seasonState, contractNegotiationDrafts: neu } } : gameState;
}

function mitSpieler(angebot: AngebotVorgangRecord, spieler: SpielerGespraechRecord, gameState: GameState, extra: Partial<AngebotVorgangRecord> = {}): AngebotVorgangRecord {
  return { ...angebot, ...extra, spieler, aktualisiertAm: gameState.matchdayState?.matchdayId ?? null };
}

function ersetzen(gameState: GameState, neu: AngebotVorgangRecord): GameState {
  return { ...gameState, seasonState: { ...gameState.seasonState, angebote: (gameState.seasonState.angebote ?? []).map((eintrag) => (eintrag.id === neu.id ? neu : eintrag)) } };
}

function neinLog(gameState: GameState, angebot: AngebotVorgangRecord, grund: NonNullable<SpielerGespraechRecord["neinGrund"]>): GameLogEntry {
  const spieler = gameState.players.find((p) => p.id === angebot.playerId)?.name ?? "Der Spieler";
  const nach = gameState.teams.find((t) => t.teamId === angebot.kaeuferTeamId)?.name ?? angebot.kaeuferTeamId;
  const text: Record<typeof grund, string> = {
    wille: "will nicht zu diesem Team",
    geld: "lehnt ab, am Geld liegt es nicht",
    rueckzieher: "bricht ab, weil das Angebot nach seinem Gegenvorschlag schlechter wurde",
    geduld: "hat die Geduld verloren",
  };
  return { id: `spieler-nein-${angebot.id}-${Date.now()}`, type: "transfer", message: `${spieler} ${text[grund]}: der Wechsel zu ${nach} ist geplatzt, die Einigung der Klubs fällt weg.`, createdAt: new Date().toISOString() };
}

/**
 * EINE RUNDE: bieten (Gehalt, Laufzeit, Rolle), seine Gegenforderung annehmen oder ohne Gespraech auf Standard gehen. Schreibt den Vorgang und das Gedaechtnis
 * (Verhandlungsentwurf) und speichert. Nein: Status `gescheitert`, Geld frei, Eintrag im Verlauf.
 */
export function spielerGespraechRunde(
  input: { saveId: string; persistence: PersistenceService; kaeuferTeamId: string; angebotId: string },
  aktion: SpielerAktion,
): SpielerGespraechErgebnis {
  const save = input.persistence.getSaveById(input.saveId);
  if (!save) return { ok: false, grund: "angebot_unbekannt" };
  let gs = save.gameState;
  const angebot0 = angebotFinden(gs, input.angebotId);
  const grund = pruefe(gs, angebot0, input.kaeuferTeamId);
  if (grund || !angebot0) return { ok: false, grund: grund ?? "angebot_unbekannt" };
  if ((angebot0.spieler?.phase ?? "offen") === "nein") return { ok: false, grund: "spieler_hat_abgelehnt" };
  const player = gs.players.find((eintrag) => eintrag.id === angebot0.playerId) ?? null;
  const frisch = erwarteteRolleFuerWechsel(gs, angebot0.playerId, input.kaeuferTeamId);
  if (!player || !frisch) return { ok: false, grund: "spieler_unbekannt" };
  // Seine erwartete Rolle bleibt ueber das ganze Gespraech gleich (sonst verschiebt jeder Kaderwechsel den Preis mitten in der Runde).
  const erwartet: KaderRolle = angebot0.spieler?.erwartet ?? frisch.rolle;
  const bescheiden = nimmtTieferRolleGelassen(player);
  const forderung = forderungImGeschaeft(gs, angebot0);
  const alt = angebot0.spieler ?? { phase: "offen" as const };
  const basis: SpielerGespraechRecord = { ...alt, phase: "offen", erwartet, runde: alt.runde ?? 1, geduld: alt.geduld ?? null, fristRest: alt.fristRest ?? SPIELER_GESPRAECH_FRIST };
  const speichere = (neuerStand: GameState) => input.persistence.saveSingleplayerState(input.saveId, neuerStand, { status: save.status });
  const antwort = (angebot: AngebotVorgangRecord, stand: GameState, vorschau: Vorschau): SpielerGespraechErgebnis => ({ ok: true, angebot, gameState: stand, gespraech: ansichtAus(input.saveId, stand, angebot, vorschau, { rolle: erwartet, rang: frisch.rang, kader: frisch.kader }) });

  if (aktion.art === "standard") {
    const vorschau = vorschauFuer(input.saveId, gs, angebot0, {});
    if (!vorschau) return { ok: false, grund: "vorschau_fehlt" };
    const neu = mitSpieler(angebot0, { ...basis, phase: "standard", antwort: null }, gs);
    gs = ersetzen(gs, neu);
    speichere(gs);
    return antwort(neu, gs, vorschau);
  }

  if (aktion.art === "gegen_annehmen") {
    const gegen = basis.gegen;
    const gebot = basis.gebot;
    if (!gegen || !gebot) return { ok: false, grund: "keine_gegenforderung" };
    const vorschau = vorschauFuer(input.saveId, gs, angebot0, {});
    if (!vorschau) return { ok: false, grund: "vorschau_fehlt" };
    const einig = {
      // Nie weniger annehmen, als gebucht werden kann.
      gehalt: runde2(Math.max(gegen.gehalt ?? gebot.gehalt, mindestGehaltFuerSpieler(gs, angebot0.playerId))),
      laufzeit: gegen.laufzeit ?? gebot.laufzeit,
      form: gegen.form ?? gebot.form ?? wunschAus(vorschau).form,
      rolle: gebot.rolle,
      klausel: gebot.klausel ? forderung?.art ?? null : null,
      ...(gebot.klausel && forderung?.art === "ausstieg" ? { klauselVielfaches: gebot.klauselVielfaches ?? null } : {}),
      ...(gebot.freiwillig ? { freiwillig: gebot.freiwillig } : {}),
    };
    const neu = mitSpieler(angebot0, { ...basis, phase: "einig", einig, gegen: null, antwort: "zusage" }, gs);
    gs = ersetzen(gs, neu);
    speichere(gs);
    return antwort(neu, gs, vorschau);
  }

  // BIETEN
  const gehalt = Number(aktion.gehalt);
  const laufzeit = Math.round(Number(aktion.laufzeit));
  if (!Number.isFinite(gehalt) || gehalt <= 0 || !Number.isFinite(laufzeit) || laufzeit < 1 || laufzeit > 5 || !istKaderRolle(aktion.rolle)) return { ok: false, grund: "eingabe_ungueltig" };
  // Eine frei erfüllbare Prämien-Forderung läuft über `freiwillig` (Art und Höhe), nicht über den Schalter.
  const schalterForderung = freiePraemienForderung(forderung) ? null : forderung;
  const klausel = Boolean(aktion.klausel) && schalterForderung != null;
  const vielfaches = klausel && forderung?.art === "ausstieg" ? ausstiegVielfachesBegrenzen(aktion.klauselVielfaches, forderung.ausstiegWunsch ?? AUSSTIEG.vielfachesMin) : null;
  // Freiwillig zusaetzlich: geprueft und auf das Raster gebracht durch die gemeinsame Rechnung.
  const freiAnsicht = freiwilligImGeschaeft(gs, angebot0, forderung, aktion.freiwillig, laufzeit);
  const freiwillig: FreiwilligeKlauseln | null =
    freiAnsicht && (freiAnsicht.wahl.ausstiegVielfaches != null || freiAnsicht.wahl.einsatzPraemie)
      ? { ausstiegVielfaches: freiAnsicht.wahl.ausstiegVielfaches, einsatzPraemie: freiAnsicht.wahl.einsatzPraemie, ...(freiAnsicht.wahl.praemie ? { praemie: freiAnsicht.wahl.praemie } : {}) }
      : null;
  // Ohne Angabe bleibt der Zahlungsplan beim letzten Gebot, sonst bei seinem Wunsch (wie in der Vorschau vor dem Gebot).
  let form = zahlungsplanAus(aktion.form) ?? basis.gebot?.form ?? null;
  if (!form) {
    const ausgang = vorschauFuer(input.saveId, gs, angebot0, {});
    if (!ausgang) return { ok: false, grund: "vorschau_fehlt" };
    form = wunschAus(ausgang).form;
  }
  if (basis.gebot && (basis.gebot.rolle !== aktion.rolle || Boolean(basis.gebot.klausel) !== klausel || (basis.gebot.klauselVielfaches ?? null) !== vielfaches || (basis.gebot.form != null && basis.gebot.form !== form) || JSON.stringify(basis.gebot.freiwillig ?? null) !== JSON.stringify(freiwillig))) gs = entwurfNeuStart(gs, angebot0);
  // Aenderungen am Entwurf muessen fuer die Vorschau schon gespeichert sein (sie liest den Spielstand ueber die saveId).
  if (gs !== save.gameState) speichere(gs);
  const faktor = Math.round(rollenFaktor(erwartet, aktion.rolle, bescheiden) * klauselFaktor(schalterForderung, klausel, vielfaches) * (freiAnsicht?.faktor ?? 1) * 10000) / 10000;
  const vorschau = vorschauFuer(input.saveId, gs, angebot0, { gehalt: runde2(gehalt), laufzeit, form, faktor });
  if (!vorschau) return { ok: false, grund: "vorschau_fehlt" };
  const gebot = { gehalt: runde2(gehalt), laufzeit, rolle: aktion.rolle, form, ...(schalterForderung ? { klausel } : {}), ...(vielfaches != null ? { klauselVielfaches: vielfaches } : {}), ...(freiwillig ? { freiwillig } : {}) };
  const runde = (basis.runde ?? 1) + (basis.gebot ? 1 : 0);
  const wille = vorschau.acceptanceScore ?? 100;
  // WECHSEL_GEHALT: unter seiner Untergrenze sagt er nicht zu, er nennt sie als Gegenforderung.
  const mindest = mindestGehaltFuerSpieler(gs, angebot0.playerId);
  const zuWenig = mindest > 0 && gehalt < mindest - 1e-9;
  const urteil = vorschau.verdict ?? "accept";
  const verdikt = zuWenig && (urteil === "accept" || urteil === "counter_conditions" || urteil === "counter_money") ? ("counter_money" as const) : urteil;

  const nein = (neinGrund: NonNullable<SpielerGespraechRecord["neinGrund"]>): SpielerGespraechErgebnis => {
    let stand = entwurfSchreiben(gs, input.saveId, angebot0, vorschau, "rejected_bad_experience");
    const neu = mitSpieler(angebot0, { ...basis, phase: "nein", gebot, runde, antwort: "nein", neinGrund, gegen: null }, stand, { status: "gescheitert", grund: "spieler_nein", reserviert: 0 });
    stand = ersetzen(stand, neu);
    stand = { ...stand, logs: [...stand.logs, neinLog(stand, angebot0, neinGrund)] };
    speichere(stand);
    return antwort(neu, stand, vorschau);
  };

  // Selten: ist sein Wechselwille zu klein (W unter 20), sagt er schon im ersten Gespraech nein, egal was geboten wird.
  if (wille < SPIELER_NEIN_W) return nein("wille");
  if (verdikt === "reject_not_about_money") return nein("geld");
  if (verdikt === "reject_affront") return nein("rueckzieher");

  let geduld = basis.geduld ?? geduldStartFuer(player, wille);
  // Unverschaemtheit: wie weit das Gehalt unter seiner Forderung liegt, dazu eine Rolle unter seinem Wunsch (Egomanen nehmen das doppelt krumm).
  const kostenEingabe = { unterbietung: unterbietung(vorschau.offerRatio), rollenStufenTiefer: Math.max(0, -rollenStufen(erwartet, aktion.rolle)), ego: hatEgoAnspruch(player) };
  const zuKurz = vorschau.laufzeitForderung?.abgelehnt === true;
  if (zuKurz) {
    geduld -= geduldKosten("zu_kurz", { ...kostenEingabe, fehlendeJahre: Math.max(1, (vorschau.laufzeitForderung?.mindest ?? laufzeit) - laufzeit) });
    // Liegt auch das Gehalt unter seiner Untergrenze, nennt er beides: sonst waere „annehmen“ ein Gehalt, das nie gebucht wird.
    const gegen = { gehalt: zuWenig ? mindest : null, laufzeit: vorschau.laufzeitForderung?.mindest ?? laufzeit, form: null };
    const stand = entwurfSchreiben(gs, input.saveId, angebot0, vorschau, "countered");
    const neu = mitSpieler(angebot0, { ...basis, phase: "offen", gebot, runde, geduld, antwort: zuWenig ? "gegen" : "zu_kurz", gegen }, stand);
    const fertig = ersetzen(stand, neu);
    speichere(fertig);
    return antwort(neu, fertig, vorschau);
  }
  if (verdikt === "reject_lowball") {
    geduld -= geduldKosten("lowball", kostenEingabe);
    if (geduld <= 0) return nein("geduld");
    const stand = entwurfSchreiben(gs, input.saveId, angebot0, vorschau, "rejected_bad_experience");
    const neu = mitSpieler(angebot0, { ...basis, phase: "offen", gebot, runde, geduld, antwort: "lowball", gegen: null }, stand);
    const fertig = ersetzen(stand, neu);
    speichere(fertig);
    return antwort(neu, fertig, vorschau);
  }
  if (verdikt === "counter_money" || verdikt === "counter_conditions") {
    geduld -= geduldKosten("gegen", kostenEingabe);
    if (geduld <= 0) return nein("geduld");
    const gegen =
      verdikt === "counter_money"
        ? { gehalt: runde2(Math.max(vorschau.counterSalary ?? gehalt, mindest)), laufzeit: null, form: null }
        : { gehalt: null, laufzeit: vorschau.counterConditions?.contractLength ?? laufzeit, form: vorschau.counterConditions?.contractShape ?? null };
    const stand = entwurfSchreiben(gs, input.saveId, angebot0, vorschau, "countered");
    const neu = mitSpieler(angebot0, { ...basis, phase: "offen", gebot, runde, geduld, antwort: "gegen", gegen }, stand);
    const fertig = ersetzen(stand, neu);
    speichere(fertig);
    return antwort(neu, fertig, vorschau);
  }
  // Zusage
  const stand = entwurfSchreiben(gs, input.saveId, angebot0, vorschau, "accepted_pending_confirm");
  const neu = mitSpieler(angebot0, { ...basis, phase: "einig", gebot, runde, geduld, antwort: "zusage", gegen: null, einig: { gehalt: gebot.gehalt, laufzeit: gebot.laufzeit, rolle: gebot.rolle, form: vorschau.contractShape ?? form, klausel: klausel && forderung ? forderung.art : null, ...(vielfaches != null ? { klauselVielfaches: vielfaches } : {}), ...(freiwillig ? { freiwillig } : {}) } }, stand);
  const fertig = ersetzen(stand, neu);
  speichere(fertig);
  return antwort(neu, fertig, vorschau);
}
