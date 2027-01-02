/**
 * VORVERTRAG (22.12., Stempel `vorvertrag`, Doku `docs/regeln/vorvertrag.md`). Chris: laeuft ein Vertrag am Saisonende aus, verhandelt ein anderer Klub direkt
 * mit dem Spieler (kein Klub-Gespraech, keine Abloese). Der Spieler entscheidet zwischen den Angeboten und seinem eigenen Klub und wechselt beim
 * Saisonwechsel direkt (`vorvertrag-vollzug.ts`); er ist dazwischen nie vereinslos.
 *
 * Die Antwort des Spielers kommt aus der BESTEHENDEN Verhandlung (`kaufAntwortDesSpielers` aus der Kaufvorschau: Wechselwille und Verdikt); angeboten werden kann nur, was
 * er annehmen wuerde. Mehrere Angebote und der eigene Klub werden ueber Punkte verglichen (`vorvertragPunkte`), der eigene Klub gewinnt bei Gleichstand.
 */
import { spielerSagtJa } from "@/lib/wechsel/zwei-ja-spielstand";
import { spielerSchonBezahlt } from "@/lib/finance/transfer-geld-vorab";
import { abschlussAktiv, menschEntscheidet } from "@/lib/market/abschluss-bestaetigung";
import { istFreigegeben } from "@/lib/contracts/vertrag-freigeben";
import type { GameLogEntry, GameState, Player, RosterEntry, VorvertragRecord } from "@/lib/data/olyDataTypes";
import { bewerteVertraegeFuerKi, applyContractRenewalAction, previewContractRenewalAction } from "@/lib/contracts/contract-renewal-service";
import { IN_SAISON_MINDEST_LAUFZEIT, gesamtSpieltage, gespielteSpieltage } from "@/lib/contracts/verlaengerung-in-saison";
import { handgeldBuchung, handgeldFuerKauf } from "@/lib/contracts/handgeld-spielstand";
import { aufschlagBetrag, handgeldBonusFuer } from "@/lib/market/handgeld-aufschlag";
import { angebotsRegelAktivFuer } from "@/lib/resolve/angebots-regel";
import { handgeldAufschlagAktivFuer } from "@/lib/resolve/handgeld-aufschlag";
import { klubPlanRegelAktivFuer } from "@/lib/resolve/klub-plan";
import { kassenPrognose } from "@/lib/finance/saison-kredit";
import { kaufRahmen } from "@/lib/finance/vorstand-budgetfreigabe";
import { getTeamPlayerMax } from "@/lib/foundation/roster-limits";
import { kaderAmWechselAktiv, kaderBewegungenFuer, passtInKader } from "@/lib/market/erwarteter-kader";
import { kaufReserviertGesamt, kiAntwortetFuer } from "@/lib/market/angebot-vorgang";
import { vorvertragAltersGrenzeFuer } from "@/lib/market/vorvertrag-alter";
import { kaufAntwortDesSpielers } from "@/lib/market/transfermarkt-local-service";
import {
  VORVERTRAG,
  mitVorvertraegen,
  vorvertraegeDerSaison,
  vorvertragAnsprechbar,
  vorvertragFensterOffen,
  vorvertragId,
  vorvertragOffeneAngebote,
  vorvertragPunkte,
  vorvertragZugesagt,
} from "@/lib/market/vorvertrag-lesen";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";
import { vorvertragAktivFuer } from "@/lib/resolve/vorvertrag";

export type VorvertragGrund =
  | "kein_fenster"
  | "team_unbekannt"
  | "nicht_ansprechbar"
  | "eigenes_team"
  | "schon_angeboten"
  | "zu_viele_offene"
  | "eingabe_ungueltig"
  | "kader_voll"
  | "vorstand_gehalt"
  | "budget_reicht_nicht"
  | "gehalt_zu_niedrig"
  | "laufzeit_passt_nicht"
  | "lehnt_ab";

export type VorvertragWunsch = {
  gehalt: number | null;
  laufzeit: number;
  referenz: number;
  handgeld: number;
  /** EXTRA-HANDGELD (22.12.): gibt es den Regler hier, und welchen Anteil des Jahresgehalts verlangt er ohnehin als Handgeld? */
  aufschlagMoeglich: boolean;
  handgeldAnteil: number;
  /** Stempel `angebotsRegel`: womit das Extra umgerechnet wird; `null` = alte Zahlen. */
  handgeldWert?: { vorneSchwer: boolean } | null;
};

export type VorvertragErgebnis =
  | { ok: true; gameState: GameState; angebot: VorvertragRecord }
  | { ok: false; grund: VorvertragGrund; erwartet?: number | null };

function runde(wert: number): number {
  return Math.round(wert * 100) / 100;
}

function vorschau(gameState: GameState, saveId: string, teamId: string, playerId: string, eingabe: { gehalt?: number; laufzeit?: number; aufschlag?: number }) {
  try {
    return kaufAntwortDesSpielers({
      saveId,
      seasonId: gameState.season.id,
      teamId,
      playerId,
      ...(eingabe.laufzeit != null ? { contractLength: eingabe.laufzeit } : {}),
      ...(eingabe.gehalt != null ? { offeredSalary: eingabe.gehalt } : {}),
      ...(eingabe.aufschlag ? { handgeldAufschlag: eingabe.aufschlag } : {}),
      purchasePriceOverride: 0,
      purchasePriceOverrideReason: "vorvertrag",
    });
  } catch {
    return null;
  }
}

function wunschLaufzeit(v: NonNullable<ReturnType<typeof vorschau>>): number {
  const laufzeit = v.laufzeitForderung?.wunsch ?? v.contractPreference?.idealLength ?? v.contractLength ?? 2;
  return Math.max(1, Math.min(5, Math.round(laufzeit)));
}

/** Das Handgeld der bestehenden Regel: der Wechsel ist abloesefrei, also wie bei einem Vertragslosen. */
function handgeldInfoFuer(gameState: GameState, player: Player, jahresgehalt: number, laufzeit: number, aufschlag = 0) {
  const ohneKader = { ...gameState, rosters: gameState.rosters.filter((r) => r.playerId !== player.id) };
  return handgeldFuerKauf(ohneKader, player, { jahresgehalt, laufzeit, aufschlag });
}

function handgeldFuer(gameState: GameState, player: Player, jahresgehalt: number, laufzeit: number, aufschlag = 0) {
  return handgeldBuchung(handgeldInfoFuer(gameState, player, jahresgehalt, laufzeit, aufschlag));
}

/** Seine Wuensche an diesen Klub (nur lesen, fuer das Formular). */
export function vorvertragWunsch(gameState: GameState, saveId: string, teamId: string, playerId: string, laufzeit?: number): VorvertragWunsch | null {
  const player = gameState.players.find((p) => p.id === playerId);
  let v = player ? vorschau(gameState, saveId, teamId, playerId, { laufzeit }) : null;
  if (!player || !v) return null;
  const lz = laufzeit ?? wunschLaufzeit(v);
  // Seine Forderung hängt an der Laufzeit (kurze Verträge kosten mehr). Ohne Vorgabe rechnet die Vorschau mit ihrer Standardlänge: dann mit der
  // Wunschlaufzeit neu rechnen, sonst steht die Zwei-Jahres-Forderung neben „3 Saisons“ (22.12.: 37,7 statt 26,8).
  if (laufzeit == null && v.contractLength !== lz) v = vorschau(gameState, saveId, teamId, playerId, { laufzeit: lz }) ?? v;
  const gehalt = v.expectedSalary != null ? runde(v.expectedSalary) : null;
  const info = gehalt != null ? handgeldInfoFuer(gameState, player, gehalt, lz) : null;
  return {
    gehalt,
    laufzeit: lz,
    referenz: runde(v.salary ?? gehalt ?? 0),
    handgeld: info?.betrag ?? 0,
    aufschlagMoeglich: handgeldAufschlagAktivFuer(gameState),
    handgeldAnteil: info?.anteil ?? 0,
    handgeldWert: angebotsRegelAktivFuer(gameState) ? { vorneSchwer: v.contractPreference?.shapePreference === "front_loaded" } : null,
  };
}

/**
 * Gibt der Vorstand das Gehalt frei? Das Gehalt faellt erst naechste Saison an, dann sind die auslaufenden frei: die weiterlaufenden Vertraege plus alle
 * eigenen Vorvertraege plus dieses Angebot muessen in das heutige Gehaltsbudget passen (bis zum Pflichtkader nie gesperrt).
 */
function vorstandGibtGehaltFrei(gameState: GameState, teamId: string, gehalt: number): boolean {
  const rahmen = kaufRahmen(gameState, teamId);
  if (!rahmen.gedeckelt) return true;
  const bleiben = gameState.rosters.filter((r) => r.teamId === teamId && r.contractLength > 1);
  const geholt = vorvertraegeDerSaison(gameState).filter((v) => v.zielTeamId === teamId && (v.status === "offen" || v.status === "zugesagt"));
  if (bleiben.length + geholt.length < rahmen.pflichtKader) return true;
  const gebunden = bleiben.reduce((summe, r) => summe + (r.salary ?? 0), 0) + geholt.reduce((summe, v) => summe + v.gehalt, 0);
  // GEHALT_AUS_KASSE: das Gehalt faellt erst naechste Saison an, der Zuschlag aus der Kasse gilt nur fuer diese.
  return gebunden + gehalt <= rahmen.stand.gehalt.gesamt - (rahmen.stand.gehalt.ausKasse?.zuschlag ?? 0) + 1e-9;
}

export function legeVorvertragAn(
  gameState: GameState,
  input: {
    saveId: string;
    zielTeamId: string;
    playerId: string;
    gehalt: number;
    laufzeit: number;
    anbieterart?: "mensch" | "ki";
    /** EXTRA-HANDGELD (Stempel `handgeldAufschlag`): freiwillig mehr Handgeld, um sich abzusetzen. Ohne Regel ignoriert. */
    handgeldAufschlag?: number;
    nachgelegt?: boolean;
  },
): VorvertragErgebnis {
  if (!vorvertragFensterOffen(gameState)) return { ok: false, grund: "kein_fenster" };
  const team = gameState.teams.find((t) => t.teamId === input.zielTeamId);
  if (!team) return { ok: false, grund: "team_unbekannt" };
  const eintrag = gameState.rosters.find((r) => r.playerId === input.playerId);
  const player = gameState.players.find((p) => p.id === input.playerId);
  if (!eintrag || !player || !vorvertragAnsprechbar(gameState, eintrag) || spielerSchonBezahlt(gameState, input.playerId)) return { ok: false, grund: "nicht_ansprechbar" };
  if (eintrag.teamId === input.zielTeamId) return { ok: false, grund: "eigenes_team" };
  const laufzeit = Math.round(input.laufzeit);
  if (!Number.isFinite(input.gehalt) || input.gehalt <= 0 || laufzeit < 1 || laufzeit > 5) return { ok: false, grund: "eingabe_ungueltig" };
  // NACHBESSERN (mit dem Extra-Handgeld, 22.12.): ein noch offenes eigenes Angebot wird ersetzt. Alle Prüfungen rechnen ohne das alte; lehnt er das
  // neue ab, bleibt das alte liegen. Die schon vergangene Bedenkzeit läuft weiter.
  const aktivHandgeld = handgeldAufschlagAktivFuer(gameState);
  const altes = aktivHandgeld
    ? (vorvertragOffeneAngebote(gameState, input.playerId).find((v) => v.zielTeamId === input.zielTeamId) ?? null)
    : null;
  const basis = altes ? mitVorvertraegen(gameState, (gameState.seasonState.vorvertraege ?? []).filter((v) => v !== altes)) : gameState;
  const meine = vorvertraegeDerSaison(basis).filter((v) => v.zielTeamId === input.zielTeamId && (v.status === "offen" || v.status === "zugesagt"));
  if (meine.some((v) => v.playerId === input.playerId)) return { ok: false, grund: "schon_angeboten" };
  if (meine.filter((v) => v.status === "offen").length >= VORVERTRAG.maxOffenJeTeam) return { ok: false, grund: "zu_viele_offene" };
  // Kaderplatz in der kommenden Saison: eigene auslaufende Vertraege zaehlen nicht mit, Zusagen und offene Angebote schon.
  if (kaderAmWechselAktiv(basis)) {
    // KADER_AM_WECHSEL (22.12.): zugesagte Abgaenge machen den Platz frei, zugesagte Zugaenge belegen ihn; darueber die Entwicklungsplaetze.
    const bewegung = kaderBewegungenFuer(basis, input.zielTeamId);
    const gehen = new Set(bewegung.abgaenge);
    const amWechseltag = new Set(basis.rosters.filter((r) => r.teamId === input.zielTeamId && r.contractLength > 1 && !gehen.has(r.playerId)).map((r) => r.playerId));
    for (const id of bewegung.zugaenge) amWechseltag.add(id);
    for (const v of meine) amWechseltag.add(v.playerId);
    if (!passtInKader(basis, input.zielTeamId, input.playerId, [...amWechseltag])) return { ok: false, grund: "kader_voll" };
  } else {
    const bleibt = basis.rosters.filter((r) => r.teamId === input.zielTeamId && r.contractLength > 1).length;
    if (bleibt + meine.length + 1 > getTeamPlayerMax(team)) return { ok: false, grund: "kader_voll" };
  }
  const gehalt = runde(input.gehalt);
  if (!vorstandGibtGehaltFrei(basis, input.zielTeamId, gehalt)) return { ok: false, grund: "vorstand_gehalt" };
  const aufschlag = aktivHandgeld ? aufschlagBetrag(input.handgeldAufschlag) : 0;
  const handgeld = handgeldFuer(basis, player, gehalt, laufzeit, aufschlag);
  if ((handgeld?.betrag ?? 0) > 0 && handgeld!.betrag > team.cash - kaufReserviertGesamt(basis, input.zielTeamId) + 1e-9) {
    return { ok: false, grund: "budget_reicht_nicht" };
  }
  const v = vorschau(basis, input.saveId, input.zielTeamId, input.playerId, { gehalt, laufzeit, aufschlag });
  if (!v) return { ok: false, grund: "nicht_ansprechbar" };
  if (v.verdict !== "accept") {
    const grund: VorvertragGrund =
      v.verdict === "reject_not_about_money" ? "lehnt_ab" : v.verdict === "counter_conditions" ? "laufzeit_passt_nicht" : "gehalt_zu_niedrig";
    return { ok: false, grund, erwartet: v.expectedSalary ?? null };
  }
  // ZWEI JA: will er zu diesem Klub nicht, hilft auch das Gehalt nicht.
  if (!spielerSagtJa(basis, { playerId: input.playerId, teamId: input.zielTeamId, gehaltNeu: gehalt, gehaltMarkt: v.expectedSalary })) return { ok: false, grund: "lehnt_ab" };
  // KI-Klubs (Stempel `klubPlanRegel`, nur neue Spiele): das Handgeld wird erst beim Wechsel gebucht, nach Saisonabrechnung und Apron.
  // Es muss auch dann noch da sein (27.12.: ein Klub rutschte so ins Minus). Zuletzt geprüft, weil die Vorschau rechnet.
  if (
    (handgeld?.betrag ?? 0) > 0 &&
    input.anbieterart === "ki" &&
    klubPlanRegelAktivFuer(basis) &&
    handgeld!.betrag > kassenPrognose(basis, input.zielTeamId).tief - kaufReserviertGesamt(basis, input.zielTeamId) + 1e-9
  ) {
    return { ok: false, grund: "budget_reicht_nicht" };
  }
  const referenzGehalt = runde(v.salary ?? v.expectedSalary ?? gehalt);
  const angebot: VorvertragRecord = {
    id: vorvertragId(basis, input.zielTeamId, input.playerId),
    seasonId: basis.season.id,
    playerId: input.playerId,
    vonTeamId: eintrag.teamId,
    zielTeamId: input.zielTeamId,
    anbieterart: input.anbieterart ?? "mensch",
    gehalt,
    laufzeit,
    handgeld,
    ...(aufschlag > 0 ? { handgeldAufschlag: aufschlag } : {}),
    ...(input.nachgelegt ? { nachgelegt: true } : {}),
    referenzGehalt,
    // Das Extra-Handgeld zählt auch im Vergleich der Angebote wie etwas mehr Gehalt.
    punkte: vorvertragPunkte(v.acceptanceScore ?? VORVERTRAG.auslandWechselwille, gehalt * (1 + handgeldBonusFuer(aufschlag, gehalt, v.handgeldLaufzeit)), referenzGehalt),
    abschluesse: altes?.abschluesse ?? 0,
    erstelltSpieltag: altes?.erstelltSpieltag ?? gespielteSpieltage(basis),
    status: "offen",
  };
  return { ok: true, angebot, gameState: mitVorvertraegen(basis, [...(basis.seasonState.vorvertraege ?? []), angebot]) };
}

export function zieheVorvertragZurueck(gameState: GameState, teamId: string, id: string): GameState | null {
  const liste = gameState.seasonState.vorvertraege ?? [];
  if (!liste.some((v) => v.id === id && v.zielTeamId === teamId && v.status === "offen")) return null;
  return mitVorvertraegen(gameState, liste.map((v) => (v.id === id ? { ...v, status: "zurueckgezogen" as const } : v)));
}

/** Ein Spieltagsabschluss vergeht: Bedenkzeit laeuft, erledigte Lagen (verlaengert, nicht mehr im Kader) fallen weg. */
export function vergeheAbschluss(gameState: GameState): GameState {
  const liste = gameState.seasonState.vorvertraege ?? [];
  if (!liste.some((v) => v.seasonId === gameState.season.id && v.status === "offen")) return gameState;
  return mitVorvertraegen(
    gameState,
    liste.map((v) => {
      if (v.seasonId !== gameState.season.id || v.status !== "offen") return v;
      const eintrag = gameState.rosters.find((r) => r.playerId === v.playerId);
      if (!eintrag || eintrag.teamId !== v.vonTeamId) return { ...v, status: "gescheitert" as const, grund: "nicht_mehr_im_kader" };
      if (eintrag.contractLength !== 1) return { ...v, status: "abgelehnt" as const, grund: "verlaengert" };
      return { ...v, abschluesse: v.abschluesse + 1 };
    }),
  );
}

/** Spieler, die JETZT entscheiden: Bedenkzeit vorbei oder nur noch ein Spieltag offen (der eigene Klub kann dann noch in der Saison dagegenhalten). */
export function faelligeSpieler(gameState: GameState): string[] {
  const durch = gespielteSpieltage(gameState) >= gesamtSpieltage(gameState) - 1;
  const offen = vorvertraegeDerSaison(gameState).filter((v) => v.status === "offen");
  return [...new Set(offen.map((v) => v.playerId))].filter((id) => durch || offen.some((v) => v.playerId === id && v.abschluesse >= VORVERTRAG.bedenkzeit));
}

/** Die faelligen Spieler waehlen: hoechste Punkte gewinnt. Die Verlaengerung durch den eigenen Klub ist vorher schon passiert (oder nicht). */
export function entscheideVorvertraege(gameState: GameState): GameState {
  const faellig = new Set(faelligeSpieler(gameState));
  if (faellig.size === 0) return gameState;
  const spieltag = gespielteSpieltage(gameState);
  const gewaehlt = new Map<string, string>();
  for (const playerId of faellig) {
    const beste = vorvertragOffeneAngebote(gameState, playerId).reduce<VorvertragRecord | null>((b, v) => (!b || v.punkte > b.punkte ? v : b), null);
    if (beste && !vorvertragZugesagt(gameState, playerId)) gewaehlt.set(playerId, beste.id);
  }
  const zeilen: GameLogEntry[] = [];
  const liste = (gameState.seasonState.vorvertraege ?? []).map((v) => {
    if (v.seasonId !== gameState.season.id || v.status !== "offen" || !faellig.has(v.playerId)) return v;
    if (gewaehlt.get(v.playerId) !== v.id) return { ...v, status: "abgelehnt" as const, grund: "anderes_angebot", entschiedenSpieltag: spieltag };
    const spieler = gameState.players.find((p) => p.id === v.playerId)?.name ?? "Spieler";
    const ziel = v.ausland?.name ?? gameState.teams.find((t) => t.teamId === v.zielTeamId)?.name ?? v.zielTeamId;
    zeilen.push({
      id: `vorvertrag-log-${v.id}`,
      type: "transfer",
      message: `${spieler} einigt sich mit ${ziel} und wechselt zum Saisonende ablösefrei (${v.gehalt.toFixed(1)} C je Saison).`,
      createdAt: new Date().toISOString(),
    });
    // ABSCHLUSS_BESTAETIGUNG: ein Mensch drueckt noch „Akzeptieren“, bevor der Vorvertrag fest ist.
    const bestaetigen = !v.ausland && abschlussAktiv(gameState) && menschEntscheidet(gameState, v.zielTeamId);
    return { ...v, status: "zugesagt" as const, entschiedenSpieltag: spieltag, ...(bestaetigen ? { bestaetigungOffen: true } : {}) };
  });
  const neu = mitVorvertraegen(gameState, liste);
  return { ...neu, logs: [...neu.logs, ...zeilen] };
}

function saat(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * KI-Klubs sprechen an: je Abschluss ungefaehr jedes dritte KI-Team, hoechstens ein neues Angebot, nie mehr als zwei offene. Ziel sind auslaufende Spieler
 * anderer Teams, die den eigenen Kader verbessern (ueber dem mittleren Marktwert), hoechstens drei Vorschauen je Team.
 */
export function kiSprichtAn(gameState: GameState, saveId: string): GameState {
  // Nach dem vorletzten Spieltag keine neuen KI-Angebote mehr: der eigene Klub haette keine Zeit zu reagieren.
  if (!vorvertragFensterOffen(gameState) || gespielteSpieltage(gameState) > gesamtSpieltage(gameState) - 2) return gameState;
  const mwVon = new Map(gameState.players.map((p) => [p.id, marktwertFuer(gameState, p)] as const));
  // Freigegebene zuerst (22.12.): wer bekannt geht, ist fuer die KI der naheliegende Kandidat. Das Fenster bleibt das normale.
  const ansprechbar = gameState.rosters
    .filter((r) => vorvertragAnsprechbar(gameState, r))
    .sort((a, b) => Number(istFreigegeben(gameState, b)) - Number(istFreigegeben(gameState, a)) || (mwVon.get(b.playerId) ?? 0) - (mwVon.get(a.playerId) ?? 0) || a.playerId.localeCompare(b.playerId));
  const spieltag = gespielteSpieltage(gameState);
  let aktuell = gameState;
  for (const team of gameState.teams) {
    if (!kiAntwortetFuer(aktuell, team.teamId)) continue;
    if (saat(`${gameState.season.id}:${team.teamId}:${spieltag}`) % 3 !== 0) continue;
    const offen = vorvertraegeDerSaison(aktuell).filter((v) => v.zielTeamId === team.teamId && v.status === "offen").length;
    if (offen >= 2) continue;
    const eigene = aktuell.rosters.filter((r) => r.teamId === team.teamId).map((r) => mwVon.get(r.playerId) ?? 0).sort((a, b) => a - b);
    const mittel = eigene.length > 0 ? eigene[Math.floor(eigene.length / 2)]! : 0;
    let vorschauen = 0;
    for (const eintrag of ansprechbar) {
      if (vorschauen >= 3) break;
      if (eintrag.teamId === team.teamId || (mwVon.get(eintrag.playerId) ?? 0) < mittel) continue;
      if (vorvertragOffeneAngebote(aktuell, eintrag.playerId).some((v) => v.zielTeamId === team.teamId)) continue;
      if (vorvertragZugesagt(aktuell, eintrag.playerId)) continue;
      // Versetzt: nicht jedes Team greift nach denselben Spitzen.
      if (saat(`${team.teamId}:${eintrag.playerId}`) % 4 !== 0) continue;
      vorschauen += 1;
      // Alte und Spieler im Abbau: die KI zahlt weniger ueber Marktgehalt und bindet sich kuerzer (`vorvertrag-alter.ts`).
      const grenze = vorvertragAltersGrenzeFuer(aktuell, eintrag.playerId);
      let wunsch = vorvertragWunsch(aktuell, saveId, team.teamId, eintrag.playerId);
      if (wunsch && wunsch.laufzeit > grenze.maxLaufzeit) wunsch = vorvertragWunsch(aktuell, saveId, team.teamId, eintrag.playerId, grenze.maxLaufzeit);
      if (!wunsch || wunsch.gehalt == null || wunsch.gehalt > wunsch.referenz * grenze.faktor) continue;
      const angaben = { saveId, zielTeamId: team.teamId, playerId: eintrag.playerId, gehalt: wunsch.gehalt, laufzeit: wunsch.laufzeit, anbieterart: "ki" as const };
      // EXTRA-HANDGELD in Maßen: nur wenn schon andere werben, ein Zehntel oder Fünftel eines Jahresgehalts, und nur mit dreifacher Deckung.
      const extra =
        wunsch.aufschlagMoeglich && vorvertragOffeneAngebote(aktuell, eintrag.playerId).length > 0
          ? runde(wunsch.gehalt * (saat(`${eintrag.playerId}:${team.teamId}`) % 2 === 0 ? KI_HANDGELD.klein : KI_HANDGELD.gross))
          : 0;
      const leistbar = extra > 0 && kiHandgeldLeistbar(aktuell, team, wunsch.gehalt * wunsch.handgeldAnteil + extra);
      const ergebnis = legeVorvertragAn(aktuell, leistbar ? { ...angaben, handgeldAufschlag: extra } : angaben);
      if (ergebnis.ok) {
        aktuell = ergebnis.gameState;
        break;
      }
    }
  }
  return aktuell;
}

/** Wie großzügig die KI mit dem Extra-Handgeld ist (Anteil eines Jahresgehalts; `deckung`: so oft muss die freie Kasse das ganze Handgeld tragen). */
export const KI_HANDGELD = { klein: 0.1, gross: 0.2, deckung: 3 } as const;

function kiHandgeldLeistbar(gameState: GameState, team: GameState["teams"][number], handgeld: number, schonReserviert = 0): boolean {
  return team.cash - (kaufReserviertGesamt(gameState, team.teamId) - schonReserviert) >= handgeld * KI_HANDGELD.deckung;
}

/**
 * KI-Klubs legen nach (Stempel `handgeldAufschlag`): liegt ihr offenes Angebot hinten, erhöht ungefähr jeder zweite Klub einmal das Extra-Handgeld,
 * wenn er es sich leisten kann. Gehalt und Laufzeit bleiben, die Entscheidung fällt nach denselben Punkten wie beim Menschen.
 */
export function kiLegtNach(gameState: GameState, saveId: string): GameState {
  if (!vorvertragFensterOffen(gameState) || !handgeldAufschlagAktivFuer(gameState)) return gameState;
  let aktuell = gameState;
  for (const angebot of vorvertraegeDerSaison(gameState)) {
    if (angebot.status !== "offen" || angebot.anbieterart !== "ki" || angebot.ausland || angebot.nachgelegt) continue;
    const team = aktuell.teams.find((t) => t.teamId === angebot.zielTeamId);
    if (!team || !kiAntwortetFuer(aktuell, team.teamId)) continue;
    const vorn = vorvertragOffeneAngebote(aktuell, angebot.playerId).some((v) => v.zielTeamId !== team.teamId && v.punkte > angebot.punkte);
    if (!vorn || saat(`nach:${team.teamId}:${angebot.playerId}`) % 2 !== 0) continue;
    const extra = runde((angebot.handgeldAufschlag ?? 0) + angebot.gehalt * KI_HANDGELD.gross);
    const bisher = angebot.handgeld?.betrag ?? 0;
    if (!kiHandgeldLeistbar(aktuell, team, bisher - (angebot.handgeldAufschlag ?? 0) + extra, bisher)) continue;
    const ergebnis = legeVorvertragAn(aktuell, {
      saveId,
      zielTeamId: team.teamId,
      playerId: angebot.playerId,
      gehalt: angebot.gehalt,
      laufzeit: angebot.laufzeit,
      anbieterart: "ki",
      handgeldAufschlag: extra,
      nachgelegt: true,
    });
    if (ergebnis.ok) aktuell = ergebnis.gameState;
  }
  return aktuell;
}

/** Der eigene KI-Klub darf vor der Entscheidung mitbieten: seine normale Verlaengerung; die Sperre in ihr laesst nur ein mindestens gleich gutes Angebot durch. */
function kiEigenerKlubVerlaengert(saveId: string, persistence: PersistenceService, save: PersistedSaveGame, faellig: string[]): void {
  const entries = save.gameState.rosters.filter((r: RosterEntry) => faellig.includes(r.playerId) && r.contractLength === 1 && kiAntwortetFuer(save.gameState, r.teamId));
  if (entries.length === 0) return;
  for (const zeile of bewerteVertraegeFuerKi(save, entries)) {
    if (zeile.recommendedAction !== "renew" || !zeile.canRenewEffective || zeile.recommendedLength < IN_SAISON_MINDEST_LAUFZEIT) continue;
    const stand = persistence.getSaveById(saveId);
    if (!stand) return;
    const angaben = {
      save: stand,
      teamId: zeile.teamId,
      playerId: zeile.playerId,
      action: "renew" as const,
      contractLength: zeile.recommendedLength,
      offeredSalary: zeile.renewalSalaryPreview,
      contractShape: zeile.recommendedContractShape,
    };
    const geprueft = previewContractRenewalAction(angaben);
    if (!geprueft.ok) continue;
    applyContractRenewalAction({ ...angaben, confirmToken: geprueft.confirmToken, persistence, source: "ai_contract_renewal" });
  }
}

/**
 * Der Haken im Spieltagsabschluss: Bedenkzeit laeuft, eigene KI-Klubs halten dagegen, faellige Spieler entscheiden, KI-Klubs sprechen neue an.
 * Ohne aktive Regel ein No-Op; ein Fehler kippt den bereits gespeicherten Spieltagswechsel nicht (der Aufrufer faengt ihn ab).
 */
export function fuehreVorvertraegeAus(input: { saveId: string; persistence: PersistenceService }): boolean {
  const start = input.persistence.getSaveById(input.saveId);
  if (!start || !vorvertragAktivFuer(start.gameState)) return false;
  const nachFrist = vergeheAbschluss(start.gameState);
  if (nachFrist !== start.gameState) input.persistence.saveSingleplayerState(input.saveId, nachFrist);
  const faellig = faelligeSpieler(nachFrist);
  const save = input.persistence.getSaveById(input.saveId);
  if (!save) return false;
  if (faellig.length > 0) kiEigenerKlubVerlaengert(input.saveId, input.persistence, save, faellig);
  const nachKlub = input.persistence.getSaveById(input.saveId);
  if (!nachKlub) return false;
  // Verlaengerte fallen aus der Wahl (Abschlusszaehler nicht noch einmal erhoehen).
  const gefiltert = mitVorvertraegen(
    nachKlub.gameState,
    (nachKlub.gameState.seasonState.vorvertraege ?? []).map((v) =>
      v.status === "offen" && faellig.includes(v.playerId) && nachKlub.gameState.rosters.some((r) => r.playerId === v.playerId && r.contractLength !== 1)
        ? { ...v, status: "abgelehnt" as const, grund: "verlaengert" }
        : v,
    ),
  );
  const entschieden = entscheideVorvertraege(gefiltert);
  const danach = kiSprichtAn(kiLegtNach(entschieden, input.saveId), input.saveId);
  if (danach !== nachKlub.gameState) input.persistence.saveSingleplayerState(input.saveId, danach);
  return true;
}
