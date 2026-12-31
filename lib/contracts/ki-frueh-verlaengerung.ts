/**
 * KI VERLAENGERT STARS UND TALENTE VORZEITIG (Chris 23.12., Stempel `fruehVerlaengern`, Doku `docs/regeln/frueh-verlaengern.md`).
 *
 * Nicht der ganze Kader: nur die wertvollsten Spieler im vorletzten Vertragsjahr und junge Talente mit Luft nach oben. Und nur, wenn das neue
 * Gehalt passt (Kassen-Tor der KI wie bei jeder Verlaengerung, dazu die Vorstands-Freigabe im gemeinsamen Dienst). Geprueft wird jeder Spieler
 * an EINEM festen Spieltag. Wer nicht unterschreibt, bleibt einfach unter Vertrag: keine Liste, keine Freigabe, kein „gescheitert“.
 * Auslaufende Vertraege bleiben Sache von `ki-verlaengerung-in-saison.ts`.
 */
import { kiStufenProfilFuer } from "@/lib/ai/ki-stufe-werte";
import { alterVonSpieler, volkWerteFuer } from "@/lib/alter/lebenslauf";
import { altersStufe } from "@/lib/contracts/kader-ausblick";
import { istHaltenswert } from "@/lib/contracts/stamm-halten";
import { KADER_ERSATZ_ZAHLEN, kaderSparkurs } from "@/lib/contracts/kader-ersatz";
import { kaderErsatzAktivFuer } from "@/lib/resolve/kader-ersatz";
import { applyContractRenewalAction, buildAiRenewalCashGate, previewContractRenewalAction } from "@/lib/contracts/contract-renewal-service";
import { sprengtEinnahmen } from "@/lib/contracts/gehaltsmasse";
import { fruehMindestLaufzeit, fruehSperrGrund, istFruehFall, FRUEH_VERLAENGERN } from "@/lib/contracts/frueh-verlaengern";
import {
  gesamtSpieltage,
  gespielteSpieltage,
  istInSaisonModus,
  istSaisonDurchgespielt,
  kiPruefSpieltag,
  verlaengerungInSaisonAktiv,
} from "@/lib/contracts/verlaengerung-in-saison";
import { pruefSpieltagBisMitte, sprengtGehaltsbudget, UEBER_GEHALTSBUDGET, verkaufVereinbart } from "@/lib/contracts/vertrags-mitte";
import type { GameState, RosterEntry } from "@/lib/data/olyDataTypes";
import { kasseVorSpieltagsbuchungen } from "@/lib/finance/finanzen-je-spieltag";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { getTeamStrategyProfile } from "@/lib/foundation/team-strategy-profiles";
import { createCaptureBatchPersistence } from "@/lib/persistence/capture-batch-persistence";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";
import { fruehVerlaengernAktivFuer } from "@/lib/resolve/frueh-verlaengern";
import { starsHaltenAktivFuer } from "@/lib/resolve/stars-halten";
import { gestaffelteLaufzeiten, kernRang, merkeStarNein, STARS_HALTEN_WERTE } from "@/lib/market/stars-halten";
import { steuertKiTeam } from "@/lib/market/transferliste";
import { resolvePlayerPotentialScoreFromGameState } from "@/lib/scouting/player-attribute-ceiling-service";

export const KI_FRUEH = {
  /** Stars: die so vielen wertvollsten im Kader, im vorletzten Vertragsjahr, bis zu diesem Alter. */
  STAR_RANG: 3,
  STAR_BIS_ALTER: 30,
  STAR_LAUFZEIT: 4,
  /** Talente: jung, viel Potenzial, schon unter den ersten acht, hoechstens noch drei Saisons Rest. */
  TALENT_RANG: 8,
  TALENT_POTENZIAL: 70,
  TALENT_REST_BIS: 3,
  TALENT_LAUFZEIT: 5,
} as const;

export type KiFruehKandidat = { entry: RosterEntry; art: "star" | "talent" | "absicherung" };

/** Fuehrt die KI diesen Klub (KI-Team oder Mensch mit delegierten Vertraegen)? */
function kiEntscheidet(gameState: GameState, teamId: string): boolean {
  const settings = getTeamControlSettings(gameState, teamId);
  const team = gameState.teams.find((t) => t.teamId === teamId);
  const modus = settings?.controlMode ?? (team?.humanControlled ? "manual" : "ai");
  return modus === "ai" || (modus === "manual" && settings != null && isBereichDelegiert(settings, "transfers"));
}

/** Wen prueft die KI NACH dem gerade gebuchten Spieltag? Reine Funktion, schreibt nichts. */
export function ermittleKiFruehKandidaten(save: PersistedSaveGame): KiFruehKandidat[] {
  const gameState = save.gameState;
  if (!verlaengerungInSaisonAktiv() || !istInSaisonModus(gameState) || istSaisonDurchgespielt(gameState)) return [];
  if (!fruehVerlaengernAktivFuer(gameState)) return [];
  const gespielt = gespielteSpieltage(gameState);
  const gesamt = gesamtSpieltage(gameState);
  const wert = new Map(gameState.players.map((p) => [p.id, p.marketValue ?? p.displayMarketValue ?? 0] as const));
  const jeTeam = new Map<string, RosterEntry[]>();
  for (const entry of gameState.rosters) jeTeam.set(entry.teamId, [...(jeTeam.get(entry.teamId) ?? []), entry]);
  const abwandernd = new Set([
    ...(gameState.seasonState.transferliste ?? []).map((e) => e.playerId),
    ...(gameState.seasonState.verkaufVormerkungen ?? []).map((v) => v.playerId),
  ]);
  const kandidaten: KiFruehKandidat[] = [];
  for (const [teamId, kader] of jeTeam) {
    if (!kiEntscheidet(gameState, teamId)) continue;
    // KI_STUFEN: „Leichenschmaus“ fragt Stammspieler erst, wenn der Vertrag ausläuft; „Fegefeuer“ schon ein Jahr früher.
    const stufenProfil = kiStufenProfilFuer(gameState, teamId);
    if (stufenProfil && !stufenProfil.fruehVerlaengern) continue;
    const faellig = (rest: number) => rest >= 2 && rest <= (stufenProfil?.frageAbRest ?? 2);
    const sortiert = [...kader].sort((a, b) => (wert.get(b.playerId) ?? 0) - (wert.get(a.playerId) ?? 0) || (a.playerId < b.playerId ? -1 : 1));
    sortiert.forEach((entry, i) => {
      const rang = i + 1;
      const ersatzRegel = kaderErsatzAktivFuer(gameState);
      // STAMM_HALTEN: auch wertvolle Spieler ausserhalb der Raenge schon im vorletzten Jahr.
      const wertvoll = faellig(entry.contractLength) && istHaltenswert(gameState, teamId, entry.playerId);
      if (!istFruehFall(entry) || entry.contractLength > KI_FRUEH.TALENT_REST_BIS || (rang > (ersatzRegel ? KADER_ERSATZ_ZAHLEN.absichernBisRang : KI_FRUEH.TALENT_RANG) && !wertvoll)) return;
      // STARS_HALTEN: die sechs Wertvollsten werden frueh in der Saison gefragt (vor der Mitte), damit ein Nein noch zum vollen Preis verkauft.
      // Nur KI-Klubs: wer als Mensch die Vertraege delegiert, bekommt die alte Fruehverlaengerung.
      const haeltStars = starsHaltenAktivFuer(gameState) && steuertKiTeam(gameState, teamId);
      const starRang = haeltStars ? STARS_HALTEN_WERTE.kern : KI_FRUEH.STAR_RANG;
      const starTag = haeltStars && rang <= starRang && faellig(entry.contractLength);
      if ((starTag ? pruefSpieltagBisMitte(rang, kader.length, gesamt) : kiPruefSpieltag(gameState.season.id, teamId, entry.playerId, gesamt)) !== gespielt) return;
      if (abwandernd.has(entry.playerId) || verkaufVereinbart(gameState, entry.playerId) || fruehSperrGrund(gameState, entry) || entry.inSaisonVerlaengerung?.seasonId === gameState.season.id) return;
      const alter = alterVonSpieler(gameState, entry.playerId);
      const talent =
        rang <= KI_FRUEH.TALENT_RANG &&
        alter != null &&
        alter <= FRUEH_VERLAENGERN.TALENT_BIS_ALTER &&
        (resolvePlayerPotentialScoreFromGameState({ gameState, playerId: entry.playerId }) ?? 0) >= KI_FRUEH.TALENT_POTENZIAL;
      if (talent) kandidaten.push({ entry, art: "talent" });
      else if (rang <= starRang && faellig(entry.contractLength) && (alter == null || alter <= KI_FRUEH.STAR_BIS_ALTER) && !kaderSparkurs(gameState, teamId)) {
        kandidaten.push({ entry, art: "star" });
      } else if ((ersatzRegel || wertvoll) && faellig(entry.contractLength) && altersStufe(alter, volkWerteFuer(gameState, entry.playerId).start) === "niedrig") {
        // KADER_ERSATZ: laeuft naechste Saison aus und ist noch nicht alt: jetzt binden, solange er will.
        kandidaten.push({ entry, art: "absicherung" });
      }
    });
  }
  return kandidaten;
}

export type KiFruehErgebnis = {
  geprueft: number;
  verlaengert: Array<{ teamId: string; playerId: string; art: KiFruehKandidat["art"]; laufzeit: number; altesGehalt: number; neuesGehalt: number }>;
  abgelehnt: Array<{ teamId: string; playerId: string; grund: string }>;
};

export function fuehreKiFruehVerlaengerungenAus(input: { saveId: string; persistence?: PersistenceService }): KiFruehErgebnis {
  const ergebnis: KiFruehErgebnis = { geprueft: 0, verlaengert: [], abgelehnt: [] };
  const basis = input.persistence ?? createPersistenceService();
  const seed = basis.getSaveById(input.saveId);
  if (!seed) return ergebnis;
  const kandidaten = ermittleKiFruehKandidaten(seed);
  if (kandidaten.length === 0) return ergebnis;

  const deferred = createCaptureBatchPersistence({ delegate: basis, saveId: input.saveId, seed });
  const persistence = deferred.persistence;
  for (const { entry, art } of kandidaten) {
    const save = persistence.getSaveById(input.saveId);
    if (!save) break;
    ergebnis.geprueft += 1;
    const { teamId, playerId } = entry;
    const mindest = fruehMindestLaufzeit(entry);
    const ziel = art === "talent" ? KI_FRUEH.TALENT_LAUFZEIT : art === "absicherung" ? mindest : Math.max(KI_FRUEH.STAR_LAUFZEIT, mindest);
    // Erst die lange Bindung, sonst die kuerzeste, die der Spieler vielleicht noch nimmt.
    let grund = "blockiert";
    const hoechst = art === "talent" || (starsHaltenAktivFuer(save.gameState) && steuertKiTeam(save.gameState, teamId)) ? KI_FRUEH.TALENT_LAUFZEIT : KI_FRUEH.STAR_LAUFZEIT;
    const erste = art === "absicherung" ? [Math.max(ziel, mindest)] : gestaffelteLaufzeiten(save.gameState, teamId, playerId, Math.max(ziel, mindest), mindest, Math.max(mindest, hoechst)).slice(0, 2);
    for (const laufzeit of [...new Set([...erste, mindest])]) {
      const vorschau = previewContractRenewalAction({ save, teamId, playerId, action: "renew", contractLength: laufzeit });
      const gehalt = vorschau.moraleAdjustedExpectedSalary;
      if (!vorschau.ok || gehalt == null) {
        grund = vorschau.blockingReasons[0] ?? "blockiert";
        continue;
      }
      const team = save.gameState.teams.find((t) => t.teamId === teamId) ?? null;
      const kasse = buildAiRenewalCashGate({
        gameState: save.gameState,
        team: team ? { ...team, cash: kasseVorSpieltagsbuchungen(save.gameState, teamId, team.cash) } : null,
        teamId,
        currentSalary: entry.salary,
        renewalSalary: gehalt,
        playerId,
        profile: getTeamStrategyProfile(save.gameState, teamId),
      });
      if (!kasse.canRenew) {
        grund = "cash_gate";
        break;
      }
      // Wie bei den auslaufenden Vertraegen (`vertrags-mitte.md`): die KI verlaengert sich nicht weiter ueber ihr Gehaltsbudget.
      if (sprengtGehaltsbudget(save.gameState, teamId, entry.salary ?? 0, vorschau.inSaison?.neuesGehaltSaison ?? gehalt)) {
        grund = UEBER_GEHALTSBUDGET;
        continue;
      }
      // KI_VERTRAGS_MASS: vorzeitig verlaengern ist freiwillig, ueber den festen Einnahmen wartet der Klub.
      if (sprengtEinnahmen(save.gameState, { teamId, playerId, neuesGehalt: vorschau.inSaison?.neuesGehaltSaison ?? gehalt, wichtig: art === "star" })) {
        grund = "ueber_einnahmen";
        continue;
      }
      const angewendet = applyContractRenewalAction({
        save,
        teamId,
        playerId,
        action: "renew",
        confirmToken: vorschau.confirmToken,
        persistence,
        contractLength: laufzeit,
        source: "ai_contract_renewal",
      });
      if (!angewendet.applied) {
        grund = angewendet.blockingReasons[0] ?? "nicht_angewendet";
        continue;
      }
      ergebnis.verlaengert.push({ teamId, playerId, art, laufzeit, altesGehalt: entry.salary, neuesGehalt: vorschau.inSaison?.neuesGehaltSaison ?? gehalt });
      grund = "";
      break;
    }
    if (grund) {
      ergebnis.abgelehnt.push({ teamId, playerId, grund });
      // STARS_HALTEN: das Nein eines Stars steht im Spielstand, nur er kommt zum Verkauf.
      const stand = persistence.getSaveById(input.saveId);
      if (stand && art !== "absicherung" && entry.contractLength === 2 && kernRang(stand.gameState, teamId, playerId) != null) {
        const gameState = merkeStarNein(stand.gameState, teamId, playerId);
        if (gameState !== stand.gameState) persistence.saveSingleplayerState(input.saveId, gameState);
      }
    }
  }
  deferred.flush();
  return ergebnis;
}
