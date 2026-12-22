import {
  applyContractRenewalAction,
  bewerteVertraegeFuerKi,
  previewContractRenewalAction,
} from "@/lib/contracts/contract-renewal-service";
import { gibSpielerFrei, istFreigegeben } from "@/lib/contracts/vertrag-freigeben";
import {
  gesamtSpieltage,
  gespielteSpieltage,
  istDraftPickFestkonditionen,
  istInSaisonModus,
  istSaisonDurchgespielt,
  IN_SAISON_MINDEST_LAUFZEIT,
  kiPruefSpieltag,
  kiPruefSpieltagNachRang,
  verlaengerungInSaisonAktiv,
} from "@/lib/contracts/verlaengerung-in-saison";
import { mitGescheiterterVerlaengerung, scheiterGrundDerZeile } from "@/lib/contracts/verlaengerung-scheitern";
import type { GameState, RosterEntry } from "@/lib/data/olyDataTypes";
import { vorvertragOffeneAngebote, vorvertragZugesagt } from "@/lib/market/vorvertrag-lesen";
import { createCaptureBatchPersistence } from "@/lib/persistence/capture-batch-persistence";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";
import { verlaengerungPlanAktivFuer } from "@/lib/resolve/verlaengerung-plan";

/** So viele Spieler behaelt ein KI-Klub mindestens ohne Freigabe (Spielerschnitt 14 bis 15). */
const FREIGABE_KADER_UNTEN = 14;

/**
 * KI-VERLAENGERUNG MITTEN IN DER SAISON (Chris 21.11., docs/design/verlaengerung-in-saison-21-11.md).
 *
 * KEINE NEUE HEURISTIK. Die Entscheidung „verlaengern oder nicht“ ist die Zeile des Saisonende-Ticks
 * (`bewerteVertraegeFuerKi` -> `buildPreviewRow`: Kassenlage, Rest-Kader, Moral, TCO, Strategie). Neu ist nur der
 * Zeitpunkt, und er ist eng gefasst:
 *   - nur Vertraege, die mit dieser Saison auslaufen (Laufzeit 1);
 *   - nur KI-Teams und Menschen-Teams mit delegiertem Bereich „Kaeufe, Verkaeufe, Vertraege“ (`controlMode: "ai"` der Zeile);
 *   - nur Verlaengern, nie Freigeben (wer am Saisonende gehen wuerde, wird hier nicht angefasst);
 *   - einmal je Spieler und Saison (Vermerk am Rostereintrag) und je Spieler an EINEM festen Spieltag (Hash), damit
 *     nicht jeder Spieltagsabschluss die ganze Liga neu durchrechnet;
 *   - Mindestlaufzeit 2, Saison-1-Draft-Picks ausgenommen, Vorstands-Gehaltstopf hart — das alles prueft der
 *     gemeinsame Dienst (`previewContractRenewalAction`), derselbe wie beim Menschen.
 *
 * VERLAENGERUNG-PLAN (Stempel `verlaengerungPlan`, Chris 22.12., docs/regeln/verlaengerung-plan.md): auch Draft-Picks in Saison 1, je Klub die wichtigsten
 * zuerst statt an einem Zufalls-Spieltag, und was der Klub wollte, aber nicht bekam, wird mitgezaehlt.
 */

export type KiVerlaengerungInSaisonErgebnis = {
  geprueft: number;
  verlaengert: Array<{ teamId: string; playerId: string; laufzeit: number; altesGehalt: number; neuesGehalt: number }>;
  abgelehnt: Array<{ teamId: string; playerId: string; grund: string }>;
  /** Wollte der Klub, bekam er aber nicht (Kasse, Forderung, Spieler lehnt ab, Gehaltstopf). */
  freigegeben: Array<{ teamId: string; playerId: string }>;
  gescheitert: Array<{ teamId: string; playerId: string; grund: string }>;
};

/** Welche Vertraege prueft die KI NACH dem gerade gebuchten Spieltag? Reine Funktion, schreibt nichts. */
export function ermittleKiKandidatenInSaison(save: PersistedSaveGame): RosterEntry[] {
  const gameState = save.gameState;
  if (!verlaengerungInSaisonAktiv() || !istInSaisonModus(gameState) || istSaisonDurchgespielt(gameState)) return [];
  const gespielt = gespielteSpieltage(gameState);
  const gesamt = gesamtSpieltage(gameState);
  const plan = verlaengerungPlanAktivFuer(gameState);
  const rang = plan ? rangImKader(gameState) : null;
  return gameState.rosters.filter((entry) => {
    if ((entry.contractLength ?? 0) !== 1) return false;
    if (entry.inSaisonVerlaengerung?.seasonId === gameState.season.id) return false;
    if (!plan && istDraftPickFestkonditionen(gameState, entry)) return false;
    // VORVERTRAG (22.12.): um Spieler mit fremden Angeboten kaempft der eigene Klub erst, wenn sie entscheiden (`fuehreVorvertraegeAus`).
    if (vorvertragZugesagt(gameState, entry.playerId) || vorvertragOffeneAngebote(gameState, entry.playerId).length > 0) return false;
    const platz = rang?.get(entry.id);
    if (platz) return kiPruefSpieltagNachRang(platz.rang, platz.kader, gesamt) === gespielt;
    return kiPruefSpieltag(gameState.season.id, entry.teamId, entry.playerId, gesamt) === gespielt;
  });
}

/** Je Rostereintrag der Rang im eigenen Kader nach Marktwert (1 = wichtigster) und die Kadergroesse. */
function rangImKader(gameState: GameState): Map<string, { rang: number; kader: number }> {
  const wert = new Map(gameState.players.map((p) => [p.id, p.marketValue ?? p.displayMarketValue ?? 0] as const));
  const jeTeam = new Map<string, RosterEntry[]>();
  for (const entry of gameState.rosters) jeTeam.set(entry.teamId, [...(jeTeam.get(entry.teamId) ?? []), entry]);
  const raenge = new Map<string, { rang: number; kader: number }>();
  for (const kader of jeTeam.values()) {
    [...kader]
      .sort((a, b) => (wert.get(b.playerId) ?? 0) - (wert.get(a.playerId) ?? 0) || (a.playerId < b.playerId ? -1 : 1))
      .forEach((entry, i) => raenge.set(entry.id, { rang: i + 1, kader: kader.length }));
  }
  return raenge;
}

export function fuehreKiVerlaengerungenInSaisonAus(input: {
  saveId: string;
  persistence?: PersistenceService;
}): KiVerlaengerungInSaisonErgebnis {
  const ergebnis: KiVerlaengerungInSaisonErgebnis = { geprueft: 0, verlaengert: [], abgelehnt: [], gescheitert: [], freigegeben: [] };
  const basis = input.persistence ?? createPersistenceService();
  const seed = basis.getSaveById(input.saveId);
  if (!seed) return ergebnis;
  const kandidaten = ermittleKiKandidatenInSaison(seed);
  if (kandidaten.length === 0) return ergebnis;

  const deferred = createCaptureBatchPersistence({ delegate: basis, saveId: input.saveId, seed });
  const persistence = deferred.persistence;
  const zeilen = bewerteVertraegeFuerKi(seed, kandidaten);

  const gibFreiWennEntbehrlich = (teamId: string, playerId: string) => {
    const stand = persistence.getSaveById(input.saveId);
    if (!stand) return;
    const kader = stand.gameState.rosters.filter((r) => r.teamId === teamId);
    const bleibende = kader.filter((r) => !istFreigegeben(stand.gameState, r));
    if (bleibende.length <= FREIGABE_KADER_UNTEN) return;
    const mw = new Map(stand.gameState.players.map((p) => [p.id, p.marketValue ?? 0] as const));
    const eigener = mw.get(playerId) ?? 0;
    if (kader.filter((r) => (mw.get(r.playerId) ?? 0) > eigener).length < 6) return;
    const frei = gibSpielerFrei(stand.gameState, { teamId, playerId, von: "ki", spieltag: gespielteSpieltage(stand.gameState) });
    if (!frei.ok) return;
    persistence.saveSingleplayerState(input.saveId, frei.gameState);
    ergebnis.freigegeben.push({ teamId, playerId });
  };

  for (const zeile of zeilen) {
    const save = persistence.getSaveById(input.saveId);
    if (!save) break;
    if (zeile.controlMode !== "ai") continue;
    ergebnis.geprueft += 1;
    const gescheitert = (grund: string | null) => {
      if (grund) ergebnis.gescheitert.push({ teamId: zeile.teamId, playerId: zeile.playerId, grund });
    };
    if (zeile.recommendedAction !== "renew" || !zeile.canRenewEffective) {
      gescheitert(scheiterGrundDerZeile(zeile.renewalBlockReason));
      // FREIGEBEN (Chris 22.12.): wen die KI aus Wertgruenden nicht behalten will, dem sagt sie es; nie einem der sechs Wertvollsten, nie bei Geldmangel.
      if (zeile.renewalBlockReason === "heuristic" || zeile.renewalBlockReason === "bad_value") gibFreiWennEntbehrlich(zeile.teamId, zeile.playerId);
      continue;
    }
    const laufzeit = zeile.recommendedLength;
    if (laufzeit < IN_SAISON_MINDEST_LAUFZEIT) continue;
    const eintrag = save.gameState.rosters.find((e) => e.teamId === zeile.teamId && e.playerId === zeile.playerId);
    if (!eintrag) continue;
    const vorschau = previewContractRenewalAction({
      save,
      teamId: zeile.teamId,
      playerId: zeile.playerId,
      action: "renew",
      contractLength: laufzeit,
      offeredSalary: zeile.renewalSalaryPreview,
      contractShape: zeile.recommendedContractShape,
    });
    if (!vorschau.ok) {
      ergebnis.abgelehnt.push({ teamId: zeile.teamId, playerId: zeile.playerId, grund: vorschau.blockingReasons[0] ?? "blockiert" });
      gescheitert(vorschau.blockingReasons[0] ?? "blockiert");
      continue;
    }
    const angewendet = applyContractRenewalAction({
      save,
      teamId: zeile.teamId,
      playerId: zeile.playerId,
      action: "renew",
      confirmToken: vorschau.confirmToken,
      persistence,
      contractLength: laufzeit,
      offeredSalary: zeile.renewalSalaryPreview,
      contractShape: zeile.recommendedContractShape,
      source: "ai_contract_renewal",
    });
    if (!angewendet.applied) {
      ergebnis.abgelehnt.push({ teamId: zeile.teamId, playerId: zeile.playerId, grund: angewendet.blockingReasons[0] ?? "nicht_angewendet" });
      gescheitert(angewendet.blockingReasons[0] ?? "nicht_angewendet");
      continue;
    }
    ergebnis.verlaengert.push({
      teamId: zeile.teamId,
      playerId: zeile.playerId,
      laufzeit,
      altesGehalt: eintrag.salary,
      neuesGehalt: vorschau.inSaison?.neuesGehaltSaison ?? eintrag.salary,
    });
  }

  const stand = persistence.getSaveById(input.saveId);
  if (stand && ergebnis.gescheitert.length > 0 && verlaengerungPlanAktivFuer(stand.gameState)) {
    const spieltag = gespielteSpieltage(stand.gameState);
    const gameState = ergebnis.gescheitert.reduce(
      (zustand, f) => mitGescheiterterVerlaengerung(zustand, { ...f, spieltag }),
      stand.gameState,
    );
    persistence.saveSingleplayerState(input.saveId, gameState);
  }

  deferred.flush();
  return ergebnis;
}
