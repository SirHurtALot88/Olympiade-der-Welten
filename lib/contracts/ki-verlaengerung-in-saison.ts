import { verkaufStattVerlaengern } from "@/lib/contracts/kader-ersatz";
import { gestaffelteLaufzeiten } from "@/lib/market/stars-halten";
import { klubPlanZeileFuer } from "@/lib/ai/klub-plan-lesen";
import {
  applyContractRenewalAction,
  bewerteVertraegeFuerKi,
  previewContractRenewalAction,
} from "@/lib/contracts/contract-renewal-service";
import { gibSpielerFrei, istFreigegeben } from "@/lib/contracts/vertrag-freigeben";
import { istWichtig, sprengtEinnahmen } from "@/lib/contracts/gehaltsmasse";
import {
  bezahlbarerErsatz,
  entscheidungsSpieltag,
  freieSpieler,
  istErgaenzung,
  klubHaeltIhn,
  nachleseSpieltag,
  pruefSpieltagBisMitte,
  sprengtGehaltsbudget,
  UEBER_GEHALTSBUDGET,
  verkaufVereinbart,
  VERTRAGS_MITTE,
  vertragsMitteFristenGelten,
} from "@/lib/contracts/vertrags-mitte";
import { mitAbgabeMerker, ohneAbgabeMerker } from "@/lib/contracts/vertrags-mitte-merker";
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
import { merkeVertragsGespraech } from "@/lib/morale/versprechen";
import { faelligeGespraeche } from "@/lib/morale/versprechen-kern";
import { createCaptureBatchPersistence } from "@/lib/persistence/capture-batch-persistence";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";
import { kiVertragsMassFuer } from "@/lib/resolve/ki-vertrags-mass";
import { verlaengerungPlanAktivFuer } from "@/lib/resolve/verlaengerung-plan";

/** So viele Spieler behaelt ein KI-Klub mindestens ohne Freigabe (Spielerschnitt 14 bis 15). */
const FREIGABE_KADER_UNTEN = 14;

/** KI_VERTRAGS_MASS: Grund, wenn die Gehaltssumme der naechsten Saison ueber den festen Einnahmen laege. */
export const UEBER_EINNAHMEN = "ueber_einnahmen";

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
 *
 * VERTRAGS-MITTE (Stempel `vertragsMitte`, Chris 23.12., docs/regeln/vertrags-mitte.md): Sterne nach ein paar Spieltagen, alle anderen kurz danach.
 * Wen der Klub nicht verlaengert, der kommt gleich auf die Transferliste; an der Saisonmitte wird jeder noch offene Vertrag ein zweites Mal entschieden.
 * Der Spielervermittler kommt erst nach allen Angeboten des Mitte-Fensters (`fuehreVertragsMitteAbgabenAus`). Ergaenzungsspieler werden bis zur Mitte
 * angeboten statt verlaengert; am Spieltag nach dem Fenster (Nachlese) verlaengert der Klub, wen er noch hat und nicht besser ersetzen kann.
 */

export type KiVerlaengerungInSaisonErgebnis = {
  geprueft: number;
  verlaengert: Array<{ teamId: string; playerId: string; laufzeit: number; altesGehalt: number; neuesGehalt: number }>;
  abgelehnt: Array<{ teamId: string; playerId: string; grund: string }>;
  /** Wollte der Klub, bekam er aber nicht (Kasse, Forderung, Spieler lehnt ab, Gehaltstopf). */
  freigegeben: Array<{ teamId: string; playerId: string }>;
  gescheitert: Array<{ teamId: string; playerId: string; grund: string }>;
  /** VERTRAGS_MITTE: nicht verlaengert und auf die Transferliste gemerkt. */
  zurListe: Array<{ teamId: string; playerId: string }>;
};

/** Laeuft dieser Vertrag aus und ist noch nichts anderes vereinbart? Gilt vor jeder Frage nach dem richtigen Spieltag. */
function kommtInFrage(gameState: GameState, entry: RosterEntry, plan: boolean): boolean {
  if ((entry.contractLength ?? 0) !== 1) return false;
  if (entry.inSaisonVerlaengerung?.seasonId === gameState.season.id) return false;
  if (!plan && istDraftPickFestkonditionen(gameState, entry)) return false;
  // VORVERTRAG (22.12.): um Spieler mit fremden Angeboten kaempft der eigene Klub erst, wenn sie entscheiden (`fuehreVorvertraegeAus`).
  if (vorvertragZugesagt(gameState, entry.playerId) || vorvertragOffeneAngebote(gameState, entry.playerId).length > 0) return false;
  return !verkaufVereinbart(gameState, entry.playerId);
}

/** Welche Vertraege prueft die KI NACH dem gerade gebuchten Spieltag? Reine Funktion, schreibt nichts. */
export function ermittleKiKandidatenInSaison(save: PersistedSaveGame, nur?: ReadonlySet<string>): RosterEntry[] {
  const gameState = save.gameState;
  if (!verlaengerungInSaisonAktiv() || !istInSaisonModus(gameState) || istSaisonDurchgespielt(gameState)) return [];
  const gespielt = gespielteSpieltage(gameState);
  const gesamt = gesamtSpieltage(gameState);
  const plan = verlaengerungPlanAktivFuer(gameState);
  const mitte = vertragsMitteFristenGelten(gameState);
  // Nach der Nachlese (ein Spieltag nach der Mitte) ist alles entschieden.
  if (mitte && gespielt > nachleseSpieltag(gesamt)) return [];
  // VERLAENGERN_VOR_VERKAUF: ein Auslandsangebot wartet, diese Spieler (Rostereintraege) werden jetzt gefragt, nicht erst an ihrem Spieltag.
  if (nur) return gameState.rosters.filter((entry) => nur.has(entry.id) && kommtInFrage(gameState, entry, plan));
  const rang = plan || mitte ? rangImKader(gameState) : null;
  // VERSPRECHEN (M8): wem ein Vertragsgespraech zugesagt ist, den prueft der Klub sofort.
  const zugesagt = faelligeGespraeche(gameState);
  return gameState.rosters.filter((entry) => {
    if (!kommtInFrage(gameState, entry, plan)) return false;
    if (zugesagt.has(`${entry.teamId}:${entry.playerId}`)) return true;
    const platz = rang?.get(entry.id);
    if (platz && mitte) return gespielt >= entscheidungsSpieltag(gesamt) || pruefSpieltagBisMitte(platz.rang, platz.kader, gesamt) === gespielt;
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

/**
 * VERSPRECHEN (M8): wuerde `fuehreKiVerlaengerungenInSaisonAus` diesem Spieler nach diesem Spieltag wirklich ein Angebot vorlegen? Dieselben
 * Pruefungen in derselben Reihenfolge, ohne zu buchen. Ein KI-Klub, der Wort haelt, sagt ein Vertragsgespraech nur dann zu.
 */
export function kiWuerdeAngebotVorlegen(stand: Pick<PersistedSaveGame, "saveId" | "gameState">, teamId: string, playerId: string): boolean {
  const gameState = stand.gameState;
  if (!verlaengerungInSaisonAktiv() || !istInSaisonModus(gameState) || istSaisonDurchgespielt(gameState)) return false;
  const mitte = vertragsMitteFristenGelten(gameState);
  if (mitte && gespielteSpieltage(gameState) > nachleseSpieltag(gesamtSpieltage(gameState))) return false;
  // KI_VERTRAGS_MASS: das Angebot kommt erst nach dem naechsten Spieltag; dann muss die KI noch verlaengern duerfen.
  if (kiVertragsMassFuer(gameState) === "neu") {
    const naechste = gespielteSpieltage(gameState) + 1;
    if (naechste >= gesamtSpieltage(gameState) || (mitte && naechste > nachleseSpieltag(gesamtSpieltage(gameState)))) return false;
  }
  const entry = gameState.rosters.find((r) => r.teamId === teamId && r.playerId === playerId);
  if (!entry || !kommtInFrage(gameState, entry, verlaengerungPlanAktivFuer(gameState))) return false;
  const urteil = klubPlanZeileFuer(gameState, teamId, playerId)?.urteil;
  if (urteil === "abgeben") return false;
  // KADER_ERSATZ: nur bis zur Mitte; in der Nachlese verlaengert der Klub, wen er nicht losgeworden ist.
  const angebotsTag = gespielteSpieltage(gameState) + (kiVertragsMassFuer(gameState) === "neu" ? 1 : 0);
  if (mitte && angebotsTag <= entscheidungsSpieltag(gesamtSpieltage(gameState)) && verkaufStattVerlaengern(gameState, teamId, playerId, rangImKader(gameState).get(entry.id)?.rang ?? 99)) return false;
  // Ergaenzungsspieler bietet der Klub bis zur Mitte anderen an, statt zu verlaengern; danach nur ohne besseren Ersatz, also nichts zum Versprechen.
  if (mitte && urteil !== "verlaengern" && istErgaenzung(gameState, teamId, playerId, rangImKader(gameState).get(entry.id)?.rang ?? 99)) return false;
  // Der Vertragsdienst liest nur Kennung und Spielstand; Name und Status kennt der Schritt nach dem Spieltag nicht.
  const save = stand as PersistedSaveGame;
  const zeile = bewerteVertraegeFuerKi(save, [entry])[0];
  if (!zeile || zeile.controlMode !== "ai" || zeile.recommendedAction !== "renew" || !zeile.canRenewEffective) return false;
  if (zeile.recommendedLength < IN_SAISON_MINDEST_LAUFZEIT) return false;
  const vorschau = previewContractRenewalAction({
    save,
    teamId,
    playerId,
    action: "renew",
    contractLength: zeile.recommendedLength,
    offeredSalary: zeile.renewalSalaryPreview,
    contractShape: zeile.recommendedContractShape,
  });
  // Ein Angebot, das der Spieler ablehnt, ist trotzdem ein gefuehrtes Gespraech.
  if (!vorschau.ok) return true;
  const neuesGehalt = vorschau.inSaison?.neuesGehaltSaison ?? entry.salary ?? 0;
  if (sprengtEinnahmen(gameState, { teamId, playerId, neuesGehalt, wichtig: istWichtig(gameState, teamId, playerId, rangImKader(gameState).get(entry.id)?.rang ?? 99) })) return false;
  return !mitte || !sprengtGehaltsbudget(gameState, teamId, entry.salary ?? 0, vorschau.inSaison?.neuesGehaltSaison ?? entry.salary ?? 0);
}

export function fuehreKiVerlaengerungenInSaisonAus(input: {
  saveId: string;
  persistence?: PersistenceService;
  /** Nur diese Rostereintraege, sofort statt an ihrem Pruef-Spieltag; dieselben Pruefungen wie sonst. */
  nur?: ReadonlySet<string>;
}): KiVerlaengerungInSaisonErgebnis {
  const ergebnis: KiVerlaengerungInSaisonErgebnis = { geprueft: 0, verlaengert: [], abgelehnt: [], gescheitert: [], freigegeben: [], zurListe: [] };
  const basis = input.persistence ?? createPersistenceService();
  const seed = basis.getSaveById(input.saveId);
  if (!seed) return ergebnis;
  const kandidaten = ermittleKiKandidatenInSaison(seed, input.nur);
  if (kandidaten.length === 0) return ergebnis;

  const deferred = createCaptureBatchPersistence({ delegate: basis, saveId: input.saveId, seed });
  const persistence = deferred.persistence;
  const zeilen = bewerteVertraegeFuerKi(seed, kandidaten);
  // VERTRAGS_MITTE: vor der Saisonmitte ist ein Nein nur „noch nicht“; an der Mitte zaehlt es, die wertvollsten zuerst (Kasse, Vermittler-Plaetze).
  const mitteRegel = vertragsMitteFristenGelten(seed.gameState);
  const endgueltig = !mitteRegel || gespielteSpieltage(seed.gameState) >= entscheidungsSpieltag(gesamtSpieltage(seed.gameState));
  const raenge = new Map<string, number>();
  if (mitteRegel) {
    const alle = rangImKader(seed.gameState);
    for (const entry of kandidaten) raenge.set(`${entry.teamId}:${entry.playerId}`, alle.get(entry.id)?.rang ?? 99);
    zeilen.sort((a, b) => raenge.get(`${a.teamId}:${a.playerId}`)! - raenge.get(`${b.teamId}:${b.playerId}`)!);
  }
  // KLUB_PLAN (27.12.): wen der Plan verlaengern will, der kommt zuerst an Kasse und Gehaltstopf (stabil, sonst bleibt die Reihenfolge).
  const planUrteil = (teamId: string, playerId: string) => klubPlanZeileFuer(seed.gameState, teamId, playerId)?.urteil ?? null;
  zeilen.sort((a, b) => Number(planUrteil(b.teamId, b.playerId) === "verlaengern") - Number(planUrteil(a.teamId, a.playerId) === "verlaengern"));

  // VERTRAGS_MITTE: wer nicht verlaengert wird, kommt auf die Transferliste (ausser der Klub haelt ihn, weil nur die Kasse fehlt).
  const merkeAbgabe = (zeile: (typeof zeilen)[number], grund: string | null) => {
    if (!mitteRegel) return;
    const stand = persistence.getSaveById(input.saveId);
    if (!stand) return;
    const fall = {
      teamId: zeile.teamId,
      playerId: zeile.playerId,
      rang: raenge.get(`${zeile.teamId}:${zeile.playerId}`) ?? 99,
      grund,
      willVerlaengern: zeile.willVerlaengern === true,
      neuesGehalt: zeile.renewalSalaryPreview,
    };
    const gameState = klubHaeltIhn(stand.gameState, fall) ? ohneAbgabeMerker(stand.gameState, fall.teamId, fall.playerId) : mitAbgabeMerker(stand.gameState, fall);
    if (gameState === stand.gameState) return;
    persistence.saveSingleplayerState(input.saveId, gameState);
    if (!klubHaeltIhn(stand.gameState, fall)) ergebnis.zurListe.push({ teamId: fall.teamId, playerId: fall.playerId });
  };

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

  // VERTRAGS_MITTE: Ergaenzungsspieler erst anbieten. Ein freier Spieler rechtfertigt je Lauf nur einen Abgang.
  const spieltagJetzt = gespielteSpieltage(seed.gameState);
  const nachlese = mitteRegel && spieltagJetzt > entscheidungsSpieltag(gesamtSpieltage(seed.gameState));
  const freie = nachlese ? freieSpieler(seed.gameState) : [];
  const belegt = new Set<string>();
  const gibtBesseren = (stand: GameState, teamId: string, playerId: string, rang: number) => {
    const vertrag = stand.rosters.find((r) => r.teamId === teamId && r.playerId === playerId);
    const abgang = stand.players.find((p) => p.id === playerId);
    if (!vertrag || !abgang) return false;
    const ersatz = bezahlbarerErsatz(stand, { teamId, abgang, vertrag, rang, erloes: 0, freie, belegt, mindestAnteil: VERTRAGS_MITTE.ERSATZ_MW_BESSER });
    if (ersatz) belegt.add(ersatz.spieler.id);
    return ersatz !== null;
  };

  // VERSPRECHEN (M8): wem hier wirklich ein Angebot vorgelegt wird; vermerkt am Ende, damit das Unterschreiben den Vermerk nicht ueberschreibt.
  const angeboten: Array<{ teamId: string; playerId: string }> = [];
  for (const zeile of zeilen) {
    const save = persistence.getSaveById(input.saveId);
    if (!save) break;
    if (zeile.controlMode !== "ai") continue;
    ergebnis.geprueft += 1;
    const gescheitert = (grund: string | null) => {
      if (grund && endgueltig) ergebnis.gescheitert.push({ teamId: zeile.teamId, playerId: zeile.playerId, grund });
    };
    if (zeile.recommendedAction !== "renew" || !zeile.canRenewEffective) {
      merkeAbgabe(zeile, zeile.renewalBlockReason);
      if (!endgueltig) continue;
      gescheitert(scheiterGrundDerZeile(zeile.renewalBlockReason));
      // FREIGEBEN (Chris 22.12.): wen die KI aus Wertgruenden nicht behalten will, dem sagt sie es; nie einem der sechs Wertvollsten, nie bei Geldmangel.
      // KLUB_PLAN: wen der Plan halten will, dem sagt er nicht ab.
      const will = planUrteil(zeile.teamId, zeile.playerId);
      if (will !== "halten" && will !== "verlaengern" && (zeile.renewalBlockReason === "heuristic" || zeile.renewalBlockReason === "bad_value")) {
        gibFreiWennEntbehrlich(zeile.teamId, zeile.playerId);
      }
      continue;
    }
    // KADER_ERSATZ: alter Star mit sicherem Ersatzgeld (oder im Sparkurs jeder Aeltere) wird bis zur Mitte angeboten statt verlaengert.
    if (mitteRegel && !nachlese && verkaufStattVerlaengern(save.gameState, zeile.teamId, zeile.playerId, raenge.get(`${zeile.teamId}:${zeile.playerId}`) ?? 99)) {
      merkeAbgabe(zeile, "kader_ersatz");
      continue;
    }
    const urteil = planUrteil(zeile.teamId, zeile.playerId);
    // KLUB_PLAN: wen der Klub laut Plan abgibt, verlaengert er nicht; er kommt wie jeder Nicht-Verlaengerte auf die Liste.
    if (urteil === "abgeben") {
      merkeAbgabe(zeile, "klub_plan");
      continue;
    }
    const rang = raenge.get(`${zeile.teamId}:${zeile.playerId}`) ?? 99;
    if (mitteRegel && urteil !== "verlaengern" && istErgaenzung(save.gameState, zeile.teamId, zeile.playerId, rang)) {
      if (!nachlese) {
        merkeAbgabe(zeile, "ergaenzung");
        continue;
      }
      if (gibtBesseren(save.gameState, zeile.teamId, zeile.playerId, rang)) continue;
    }
    // STARS_HALTEN: Stars so verlaengern, dass nicht alle im selben Jahr auslaufen (hoechstens ein Jahr neben der Empfehlung).
    const empfohlen = zeile.recommendedLength;
    let laufzeit = empfohlen < IN_SAISON_MINDEST_LAUFZEIT ? empfohlen : gestaffelteLaufzeiten(save.gameState, zeile.teamId, zeile.playerId, empfohlen, Math.max(IN_SAISON_MINDEST_LAUFZEIT, empfohlen - 1), Math.min(5, empfohlen + 1))[0]!;
    // Nur ein Jahr empfohlen (Alter): das verlaengert der Saisonwechsel, kein Fall fuer die Liste.
    if (laufzeit < IN_SAISON_MINDEST_LAUFZEIT) continue;
    const eintrag = save.gameState.rosters.find((e) => e.teamId === zeile.teamId && e.playerId === zeile.playerId);
    if (!eintrag) continue;
    const anfrage = { save, teamId: zeile.teamId, playerId: zeile.playerId, action: "renew" as const, contractShape: zeile.recommendedContractShape };
    let angebot = zeile.renewalSalaryPreview;
    if (laufzeit !== empfohlen) {
      // Gestaffelte Laufzeit: ihr Gehalt neu rechnen; nimmt er sie nicht (Moralgrenze), gilt die Empfehlung.
      const gestaffelt = previewContractRenewalAction({ ...anfrage, contractLength: laufzeit });
      angebot = gestaffelt.moraleAdjustedExpectedSalary ?? angebot;
      if (!previewContractRenewalAction({ ...anfrage, contractLength: laufzeit, offeredSalary: angebot }).ok) {
        laufzeit = empfohlen;
        angebot = zeile.renewalSalaryPreview;
      }
    }
    const vorschau = previewContractRenewalAction({ ...anfrage, contractLength: laufzeit, offeredSalary: angebot });
    if (!vorschau.ok) {
      angeboten.push({ teamId: zeile.teamId, playerId: zeile.playerId });
      ergebnis.abgelehnt.push({ teamId: zeile.teamId, playerId: zeile.playerId, grund: vorschau.blockingReasons[0] ?? "blockiert" });
      gescheitert(vorschau.blockingReasons[0] ?? "blockiert");
      merkeAbgabe(zeile, vorschau.blockingReasons[0] ?? "blockiert");
      continue;
    }
    if (mitteRegel && sprengtGehaltsbudget(save.gameState, zeile.teamId, eintrag.salary ?? 0, vorschau.inSaison?.neuesGehaltSaison ?? eintrag.salary ?? 0)) {
      ergebnis.abgelehnt.push({ teamId: zeile.teamId, playerId: zeile.playerId, grund: UEBER_GEHALTSBUDGET });
      gescheitert(UEBER_GEHALTSBUDGET);
      merkeAbgabe(zeile, UEBER_GEHALTSBUDGET);
      continue;
    }
    const platz = raenge.get(`${zeile.teamId}:${zeile.playerId}`) ?? rangImKader(save.gameState).get(eintrag.id)?.rang ?? 99;
    const neuesGehalt = vorschau.inSaison?.neuesGehaltSaison ?? eintrag.salary ?? 0;
    if (sprengtEinnahmen(save.gameState, { teamId: zeile.teamId, playerId: zeile.playerId, neuesGehalt, wichtig: istWichtig(save.gameState, zeile.teamId, zeile.playerId, platz) })) {
      ergebnis.abgelehnt.push({ teamId: zeile.teamId, playerId: zeile.playerId, grund: UEBER_EINNAHMEN });
      gescheitert(UEBER_EINNAHMEN);
      // Zu teuer: rechtzeitig anbieten statt ablösefrei gehen lassen. Einen Wichtigen erst an der Mitte, vorher kann sich die Kasse noch erholen.
      if (endgueltig || platz > VERTRAGS_MITTE.STERN_RANG) merkeAbgabe(zeile, UEBER_EINNAHMEN);
      continue;
    }
    angeboten.push({ teamId: zeile.teamId, playerId: zeile.playerId });
    const angewendet = applyContractRenewalAction({
      save,
      teamId: zeile.teamId,
      playerId: zeile.playerId,
      action: "renew",
      confirmToken: vorschau.confirmToken,
      persistence,
      contractLength: laufzeit,
      offeredSalary: angebot,
      contractShape: zeile.recommendedContractShape,
      source: "ai_contract_renewal",
    });
    if (!angewendet.applied) {
      ergebnis.abgelehnt.push({ teamId: zeile.teamId, playerId: zeile.playerId, grund: angewendet.blockingReasons[0] ?? "nicht_angewendet" });
      gescheitert(angewendet.blockingReasons[0] ?? "nicht_angewendet");
      merkeAbgabe(zeile, angewendet.blockingReasons[0] ?? "nicht_angewendet");
      continue;
    }
    ergebnis.verlaengert.push({
      teamId: zeile.teamId,
      playerId: zeile.playerId,
      laufzeit,
      altesGehalt: eintrag.salary,
      neuesGehalt: vorschau.inSaison?.neuesGehaltSaison ?? eintrag.salary,
    });
    if (mitteRegel) {
      // Doch verlaengert: runter vom Merker (die Transferliste wird im selben Abschluss neu geschrieben).
      const jetzt = persistence.getSaveById(input.saveId);
      const gameState = jetzt ? ohneAbgabeMerker(jetzt.gameState, zeile.teamId, zeile.playerId) : null;
      if (jetzt && gameState !== jetzt.gameState) persistence.saveSingleplayerState(input.saveId, gameState!);
    }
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

  const nachAngeboten = persistence.getSaveById(input.saveId);
  if (nachAngeboten) {
    const vermerkt = angeboten.reduce((zustand, a) => merkeVertragsGespraech(zustand, a.teamId, a.playerId), nachAngeboten.gameState);
    if (vermerkt !== nachAngeboten.gameState) persistence.saveSingleplayerState(input.saveId, vermerkt);
  }

  deferred.flush();
  return ergebnis;
}
