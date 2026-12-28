/**
 * AM TISCH MIT DEM SPIELER, Anschluss an den Spielstand (28.12., Schritt 6a, Teil `spieler-tisch`; Doku `docs/regeln/spieler-tisch.md`).
 *
 * Gerechnet wird nichts neu: Forderung, Alter mal Laufzeit, Rolle und Klauseln, Zwei Ja, Moral, Vorstand und „Star gibt nach“ kommen aus
 * `previewContractRenewalAction`, unterschrieben wird mit `applyContractRenewalAction` (gezeigt = gebucht). Das Gespraech selbst steht in
 * `spieler-tisch-kern.ts`. Lesen schreibt nie. Rechte (Raum, aktives Team) prueft der Aufrufer (Route, Teil 6b).
 */
import type { ContractShape, GameState } from "@/lib/data/olyDataTypes";
import { applyContractRenewalAction, previewContractRenewalAction, type ContractActionPreview } from "@/lib/contracts/contract-renewal-service";
import type { VertragsPunkteWahl } from "@/lib/contracts/vertrags-punkte";
import { darfVertragsentscheidungTrotzPhase } from "@/lib/contracts/vertragsentscheidung";
import { gespielteSpieltage, istSaisonDurchgespielt } from "@/lib/contracts/verlaengerung-in-saison";
import {
  fensterFuerSpieltag,
  gespraechImFenster,
  interessentenBoden,
  paketSchluessel,
  spielerTischRunde as rechneRunde,
  verlangtFuer,
  type SpielerTischAntwort,
  type SpielerTischFenster,
  type SpielerTischInteressent,
  type SpielerTischLage,
  type SpielerTischStand,
  type SpielerTischUrteil,
} from "@/lib/contracts/spieler-tisch-kern";
import { evaluateGamePhaseAction } from "@/lib/foundation/game-phase-action-policy";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import { VERDIKT_ABGELEHNT_BLOCKER } from "@/lib/market/contract-negotiation-preview";
import { ZWEI_JA_SPIELER_NEIN } from "@/lib/wechsel/zwei-ja-spielstand";

export const SPIELER_TISCH_TEIL = "spieler-tisch";

export function spielerTischAktiv(gameState: GameState): boolean {
  return menschenTeilAktiv(gameState, SPIELER_TISCH_TEIL);
}

/** Seine echten Interessenten. Saubere Stelle fuer Schritt 7; heute gibt es keine, und hier wird nichts erfunden. */
export function interessentenFuer(gameState: GameState, playerId: string): SpielerTischInteressent[] {
  void gameState;
  void playerId;
  return [];
}

const standSchluessel = (teamId: string, playerId: string) => `${teamId}|${playerId}`;

export function aktuellesFenster(gameState: GameState): { fenster: SpielerTischFenster; spieltag: number } {
  const spieltag = gespielteSpieltage(gameState) + 1;
  const phase = gameState.gamePhase ?? "season_active";
  const vorbei = istSaisonDurchgespielt(gameState) || (phase !== "season_active" && phase !== "preseason_management");
  return { fenster: fensterFuerSpieltag(spieltag, vorbei), spieltag };
}

export function spielerTischLage(gameState: GameState, teamId: string, playerId: string): SpielerTischLage {
  const alt = gameState.seasonState.spielerTisch?.[standSchluessel(teamId, playerId)] ?? null;
  return gespraechImFenster(alt, gameState.season.id, aktuellesFenster(gameState).fenster);
}

export type SpielerTischAngebot = {
  gehalt?: number | null;
  laufzeit: number;
  form?: ContractShape;
  wahl?: VertragsPunkteWahl | null;
};

type Eingabe = { save: PersistedSaveGame; teamId: string; playerId: string };

function vorschauFuer(e: Eingabe, a: SpielerTischAngebot, gehalt: number | null, genannt: number | null = null): ContractActionPreview {
  return previewContractRenewalAction({
    save: e.save,
    teamId: e.teamId,
    playerId: e.playerId,
    action: "renew",
    contractLength: a.laufzeit,
    offeredSalary: gehalt,
    contractShape: a.form ?? "balanced",
    vertragsPunkte: a.wahl,
    genannteForderungGehalt: genannt,
  });
}

/** Sperren, mit denen ER nein sagt (nicht Kasse, Vorstand oder Regeln des Klubs). */
const SPIELER_SPERREN = ["morale_refuses_extension", ZWEI_JA_SPIELER_NEIN, "early_renewal_player_unhappy"];
/** Sperren, die nur am zu kleinen Angebot haengen koennen. */
const ANGEBOTS_SPERREN = [...SPIELER_SPERREN, VERDIKT_ABGELEHNT_BLOCKER, "early_renewal_salary_below_current"];

function neinSatzAus(vorschau: ContractActionPreview): string | null {
  const gruende = vorschau.blockingReasons.filter((g) => SPIELER_SPERREN.includes(g));
  if (gruende.length === 0) return null;
  if (gruende.includes(ZWEI_JA_SPIELER_NEIN) && vorschau.zweiJa?.spieler.satz) return vorschau.zweiJa.spieler.satz;
  if (gruende.includes("early_renewal_player_unhappy")) return "Ich denke an Abschied. Vorzeitig verlängere ich nicht.";
  if (gruende.includes("morale_refuses_extension")) return "So wie es hier läuft, verlängere ich nicht. Zeig mir erst, dass sich etwas ändert.";
  return "Bei euch bleibe ich nicht.";
}

export type SpielerTischGrund = "regel_aus" | "nicht_im_kader" | "phase_gesperrt" | "schon_einig" | "gespraech_beendet" | "geduld_verbraucht" | "eingabe_ungueltig" | "nicht_moeglich";

export type SpielerTischOption = {
  laufzeit: number;
  forderung: number | null;
  /** Ein Star, der nachgibt, unterschreibt laenger als 2 Saisons nur zum vollen Preis. */
  nurZumVollenPreis: boolean;
  /** Laenger geht gar nicht (Moral, Regeln). */
  gesperrt: string[];
};

export type SpielerTischAnsicht = {
  lage: SpielerTischLage;
  spieltag: number;
  /** Seine Forderung fuer dieses Paket, jetzt (gebucht wird genau das Gebot). */
  verlangt: number | null;
  optionen: SpielerTischOption[];
  interessenten: SpielerTischInteressent[];
  vorschau: ContractActionPreview;
};

function pruefeZugang(e: Eingabe): SpielerTischGrund | null {
  const gameState = e.save.gameState;
  if (!spielerTischAktiv(gameState)) return "regel_aus";
  const eintrag = gameState.rosters.find((r) => r.teamId === e.teamId && r.playerId === e.playerId);
  if (!eintrag) return "nicht_im_kader";
  return evaluateGamePhaseAction(gameState, "renew_contract").allowed || darfVertragsentscheidungTrotzPhase(eintrag, gameState) ? null : "phase_gesperrt";
}

/** LESEN: so sitzt man gerade am Tisch. Aendert nichts, auch nicht bei Neuladen oder Abbrechen. */
export function spielerTischLesen(e: Eingabe & { angebot: SpielerTischAngebot; mitOptionen?: boolean }): { ok: true; ansicht: SpielerTischAnsicht } | { ok: false; grund: SpielerTischGrund } {
  const grund = pruefeZugang(e);
  if (grund) return { ok: false, grund };
  const gameState = e.save.gameState;
  const lage = spielerTischLage(gameState, e.teamId, e.playerId);
  const interessenten = interessentenFuer(gameState, e.playerId);
  const boden = interessentenBoden(interessenten);
  const verlangtBei = (laufzeit: number, vorschau: ContractActionPreview) => {
    const forderung = vorschau.negotiationPreview?.expectedSalary;
    if (forderung == null) return null;
    return verlangtFuer(lage.stand, paketVon(e.angebot, laufzeit), forderung, Math.max(boden, vorschau.gehaltsBoden ?? 0));
  };
  const vorschau = vorschauFuer(e, e.angebot, null);
  const optionen = e.mitOptionen === false
    ? []
    : [1, 2, 3, 4, 5].map((laufzeit) => {
        const v = laufzeit === e.angebot.laufzeit ? vorschau : vorschauFuer(e, { ...e.angebot, laufzeit }, null);
        return {
          laufzeit,
          forderung: verlangtBei(laufzeit, v),
          nurZumVollenPreis: laufzeit > 2 && v.negotiationPreview?.laufzeitForderung?.star === true,
          gesperrt: v.blockingReasons.filter((g) => !SPIELER_SPERREN.includes(g) && g !== VERDIKT_ABGELEHNT_BLOCKER),
        };
      });
  return { ok: true, ansicht: { lage, spieltag: aktuellesFenster(gameState).spieltag, verlangt: verlangtBei(e.angebot.laufzeit, vorschau), optionen, interessenten, vorschau } };
}

function paketVon(a: SpielerTischAngebot, laufzeit: number = a.laufzeit): string {
  return paketSchluessel({ laufzeit, form: a.form, rolle: a.wahl?.rolle, ausstieg: a.wahl?.ausstiegVielfaches, praemie: a.wahl?.einsatzPraemie });
}

function mitStand(gameState: GameState, teamId: string, playerId: string, stand: SpielerTischStand): GameState {
  // Nur laufende Gespraeche dieser Saison bleiben (Speicherrahmen): alte fallen beim ersten Schreiben der neuen Saison weg.
  const alt = Object.fromEntries(Object.entries(gameState.seasonState.spielerTisch ?? {}).filter(([, s]) => s.seasonId === gameState.season.id));
  return { ...gameState, seasonState: { ...gameState.seasonState, spielerTisch: { ...alt, [standSchluessel(teamId, playerId)]: stand } } };
}

export type SpielerTischErgebnis =
  | { ok: true; antwort: SpielerTischAntwort; /** Haette er lieber andere Konditionen: ein Wunsch, keine Bedingung. */ wunsch: NonNullable<ContractActionPreview["negotiationPreview"]>["counterConditions"] | null; verlangt: number; stand: SpielerTischStand; unterschrieben: boolean; gameState: GameState; vorschau: ContractActionPreview }
  | { ok: false; grund: SpielerTischGrund; sperren?: string[]; stand?: SpielerTischStand };

/**
 * EIN ANGEBOT HINLEGEN. Ohne Gehalt: genau seine Forderung. Zusage unterschreibt sofort ueber die bestehende Verlaengerung; jede andere Antwort
 * wird gemerkt, bevor sie zurueckgeht. Haengt es am Klub (Kasse, Vorstand, Laufzeit-Regel), passiert nichts und kostet keine Geduld.
 */
export function spielerTischBieten(
  e: Eingabe & { persistence: PersistenceService; angebot: SpielerTischAngebot; interessenten?: readonly SpielerTischInteressent[]; quelle?: "manual_contract_renewal" | "ai_contract_renewal" },
): SpielerTischErgebnis {
  const save = e.persistence.getSaveById(e.save.saveId) ?? e.save;
  const eingabe = { save, teamId: e.teamId, playerId: e.playerId };
  const zugang = pruefeZugang(eingabe);
  if (zugang) return { ok: false, grund: zugang };
  const lage = spielerTischLage(save.gameState, e.teamId, e.playerId);
  if (!lage.offen) return { ok: false, grund: lage.grund, stand: lage.stand };
  const laufzeit = Math.round(e.angebot.laufzeit);
  if (!(laufzeit >= 1 && laufzeit <= 5) || (e.angebot.gehalt != null && !(e.angebot.gehalt > 0))) return { ok: false, grund: "eingabe_ungueltig" };

  const voll = vorschauFuer(eingabe, e.angebot, null);
  const forderung = voll.negotiationPreview?.expectedSalary;
  const paket = paketVon(e.angebot);
  const interessenten = e.interessenten ?? interessentenFuer(save.gameState, e.playerId);
  const boden = interessentenBoden(interessenten);
  if (forderung == null) return { ok: false, grund: "nicht_moeglich", sperren: voll.blockingReasons };
  const verlangt = verlangtFuer(lage.stand, paket, forderung, Math.max(boden, voll.gehaltsBoden ?? 0));
  const gehalt = Math.round((e.angebot.gehalt ?? verlangt) * 100) / 100;
  // Ab voller Forderung zaehlt das echte Gebot: mehr Geld dreht ein Nein nie.
  const volleForderung = gehalt >= forderung - 0.005;
  const neinVoll = neinSatzAus(voll);
  let vorschau = vorschauFuer(eingabe, e.angebot, gehalt);
  const neinSatz = volleForderung ? neinSatzAus(vorschau) : neinVoll;
  // Volle Forderung und genannte Zahl gelten: wuerde die Rechnung sie trotzdem abweisen, geht sie als genannt durch Vorschau und Unterschrift.
  const gilt = volleForderung ? forderung : lage.stand.genannt[paket] != null && gehalt >= verlangt - 0.005 ? verlangt : null;
  let genannt: number | null = null;
  if (gilt != null && !neinSatz && !vorschau.ok && vorschau.negotiationPreview?.verdict !== "reject_not_about_money") {
    genannt = gilt;
    vorschau = vorschauFuer(eingabe, e.angebot, gehalt, genannt);
  }

  const klubSperren = vorschau.blockingReasons.filter((g) => !ANGEBOTS_SPERREN.includes(g));
  if (klubSperren.length) return { ok: false, grund: "nicht_moeglich", sperren: klubSperren };

  const np = vorschau.negotiationPreview;
  const urteil: SpielerTischUrteil = {
    forderung,
    gehaltsBoden: voll.gehaltsBoden ?? null,
    verdikt: np?.verdict ?? null,
    gegenGehalt: np?.counterSalary ?? null,
    neinSatz,
    zuWenig: !neinSatz && vorschau.blockingReasons.some((g) => ANGEBOTS_SPERREN.includes(g)),
    mindestLaufzeit: np?.laufzeitForderung?.abgelehnt ? np.laufzeitForderung.mindest : null,
  };
  const { spieltag } = aktuellesFenster(save.gameState);
  const runde = rechneRunde({ stand: lage.stand, angebot: { gehalt, laufzeit, rolle: e.angebot.wahl?.rolle ?? null, paket }, urteil, interessenten, spieltag });

  // Das Gespraech reist im Spielstand mit: bei Zusage speichert die Verlaengerung beides in EINEM Schreibvorgang.
  const mitGespraech = { ...save, gameState: mitStand(save.gameState, e.teamId, e.playerId, runde.stand) };
  const unterschrieben = runde.antwort === "zusage";
  if (unterschrieben) {
    const gebucht = applyContractRenewalAction({
      ...eingabe,
      save: mitGespraech,
      action: "renew",
      confirmToken: vorschau.confirmToken,
      persistence: e.persistence,
      contractLength: laufzeit,
      offeredSalary: gehalt,
      contractShape: e.angebot.form ?? "balanced",
      vertragsPunkte: e.angebot.wahl,
      genannteForderungGehalt: genannt,
      source: e.quelle ?? "manual_contract_renewal",
    });
    if (!gebucht.applied) return { ok: false, grund: "nicht_moeglich", sperren: gebucht.blockingReasons };
  } else {
    e.persistence.saveSingleplayerState(save.saveId, mitGespraech.gameState, { status: save.status });
  }
  const gameState = e.persistence.getSaveById(save.saveId)?.gameState ?? mitGespraech.gameState;
  return { ok: true, antwort: runde.antwort, wunsch: np?.counterConditions ?? null, verlangt: runde.verlangt, stand: runde.stand, unterschrieben, gameState, vorschau };
}

/**
 * DIE KI IN EINEM ZUG: sie legt genau seine Forderung hin. Dieselbe Funktion, also dasselbe Ergebnis wie beim Menschen, der in der ersten
 * Runde seine Forderung bietet.
 */
export function spielerTischEinZug(e: Eingabe & { persistence: PersistenceService; laufzeit: number; form?: ContractShape }): SpielerTischErgebnis {
  return spielerTischBieten({ ...e, angebot: { laufzeit: e.laufzeit, form: e.form }, quelle: "ai_contract_renewal" });
}
