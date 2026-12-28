/**
 * KLUB-BEZIEHUNG UND GEDÄCHTNIS DES MANAGERS (27.12., Paket KM1, Stempel `klubGedaechtnis`, Doku `docs/regeln/klub-gedaechtnis.md`).
 *
 * Zwei Ebenen, weil Manager wechseln:
 *   - KLUB ZU KLUB (`seasonState.klubBeziehung`, −5 bis +5 je Richtung): Startwert ist das Beziehungsblatt, Taten verschieben ihn dauerhaft,
 *     beim Saisonwechsel rutscht er ein Fünftel zurück. Nah am Rand bewegt eine Tat weniger (weiche Bremse).
 *   - DER MANAGER ERINNERT SICH (`seasonState.managerAkte[gmId]`): an der Person, nicht am Klub.
 *
 * Gebucht wird nur, was im Spielstand wirklich steht (Angebote zwischen Klubs, Kredite zwischen Klubs), jede Tat genau einmal.
 * Zwischen Menschen ändert das System keine Preise. Alle Zahlen sind ungemessene Startwerte.
 */
import type { AngebotVorgangRecord, GameState, KlubTat, LoanRecord, ManagerErinnerung } from "@/lib/data/olyDataTypes";
import { getTeamGeneralManager } from "@/lib/foundation/team-general-managers";
import { managerCharakterFuer } from "@/lib/ai/manager-charakter";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { klubGedaechtnisAktivFuer } from "@/lib/resolve/klub-gedaechtnis";
import { kreditGespraechAktivFuer } from "@/lib/resolve/kredit-gespraech";
import { getTeamRelationship } from "@/lib/rivalries/team-rivalries";

/** Wie `istKiTeam` in ki-merkliste.ts, hier eigenstaendig: jenes Modul zieht Node-Kram mit, diese Datei laeuft auch im Browser. */
export function istKiTeam(gameState: GameState, teamId: string): boolean {
  const team = gameState.teams.find((entry) => entry.teamId === teamId);
  if (!team) return false;
  return (getTeamControlSettings(gameState, teamId)?.controlMode ?? (team.humanControlled ? "manual" : "ai")) === "ai";
}

export const KLUB_GEDAECHTNIS_ZAHLEN = {
  /** Etwa drei gute Geschäfte je Stufe; ein gehaltenes größeres Wort zählt wie zwei, ein gebrochenes kostet eine ganze Stufe. */
  taten: {
    handschlag: { klub: 0.8, manager: 0.6 },
    frech: { klub: 0, manager: -0.3 },
    geplatzt: { klub: -0.6, manager: -0.5 },
    kredit_zurueck: { klub: 1.6, manager: 1.2 },
    kredit_verpasst: { klub: -2, manager: -1.5 },
    weggeschnappt: { klub: -1, manager: -1 },
    gefallen_getan: { klub: 1, manager: 1 },
    gefallen_verweigert: { klub: -1.5, manager: -2 },
    wortbruch: { klub: -3, manager: -3 },
    leihe_genutzt: { klub: 0.8, manager: 0.6 },
    leihe_sitzen: { klub: -1, manager: -1 },
  } satisfies Record<KlubTat, { klub: number; manager: number }>,
  /** Ab diesem Betrag (C) zählt ein gutes Geschäft voll, darunter quadratisch weniger: Kleinstgeschäfte kaufen keine Freundschaft. */
  volleWirkungAb: 10,
  /** Unter diesem Anteil der Forderung ist ein Gebot frech. */
  frechUnter: 0.6,
  /** Spieltags-Ereignisse („Ergebnisse verschieben sie leicht“): Anteil der Saisonsumme, der beim Saisonwechsel bleibt. */
  ergebnisAnteil: 0.15,
  /** Beim Saisonwechsel zurück zum Startwert. */
  rueckweg: 0.2,
  /** Je Saison verblasst so viel einer Erinnerung. */
  verblassen: { taktiker: 0.2, draufgaenger: 0.45, ruhig: 1 / 3, hitzkopf: 1 / 3 },
  erinnerungenMax: 12,
  /** Am Tisch: Gedächtnis zählt halb neben der Klub-Beziehung. */
  gedaechtnisAnteil: 0.5,
  aufschlagJe: 0.02,
  aufschlagMax: 0.08,
  geduld: { verfeindet: -25, angespannt: -12, befreundet: 12 },
  /** Ab wann ein Verlierer im Gebot den Verkäufer „an den Erzrivalen verkauft“ nennt. */
  erzrivaleAb: -4,
} as const;

const Z = KLUB_GEDAECHTNIS_ZAHLEN;
const r2 = (wert: number) => Math.round(wert * 100) / 100;
const skala = (wert: number) => Math.max(-5, Math.min(5, wert));
const paar = (von: string, zu: string) => `${von}>${zu}`;

export type KlubStufe = "verfeindet" | "angespannt" | "neutral" | "gut bekannt" | "befreundet";

/** Chris' Skala. „Verbündet“ gibt es erst mit dem Bündnis (KM9). */
export function klubStufe(wert: number): KlubStufe {
  if (wert <= -4) return "verfeindet";
  if (wert <= -2) return "angespannt";
  if (wert >= 3) return "befreundet";
  if (wert >= 2) return "gut bekannt";
  return "neutral";
}

export function klubStartwert(vonTeamId: string, zuTeamId: string): number {
  return getTeamRelationship(vonTeamId, zuTeamId)?.value ?? 0;
}

/** Weiche Bremse: weg von der Null wird jede Tat kleiner, je näher der Rand; zurück zur Mitte zählt sie voll. */
export function mitBremse(wert: number, delta: number): number {
  const nachAussen = Math.max(0, wert * Math.sign(delta));
  return r2(skala(wert + delta * Math.max(0.15, 1 - nachAussen / 6)));
}

/** SAISONWECHSEL (rein): Ergebnisse der alten Saison einrechnen, ein Fünftel zurück zum Startwert, Erinnerungen verblassen. */
function saisonUebergang(gameState: GameState, alteSaisonId: string): GameState {
  const beziehung = { ...(gameState.seasonState.klubBeziehung ?? {}) };
  const ergebnisse = new Map<string, number>();
  for (const event of gameState.seasonState.teamRelationshipEvents ?? []) {
    if (event.seasonId !== alteSaisonId) continue;
    const key = paar(event.fromTeamId, event.toTeamId);
    ergebnisse.set(key, (ergebnisse.get(key) ?? 0) + event.delta);
  }
  for (const key of new Set([...Object.keys(beziehung), ...ergebnisse.keys()])) {
    const [von, zu] = key.split(">") as [string, string];
    const start = klubStartwert(von, zu);
    let wert = beziehung[key] ?? start;
    const ergebnis = (ergebnisse.get(key) ?? 0) * Z.ergebnisAnteil;
    if (ergebnis !== 0) wert = mitBremse(wert, ergebnis);
    wert = r2(wert + (start - wert) * Z.rueckweg);
    if (Math.abs(wert - start) < 0.05) delete beziehung[key];
    else beziehung[key] = wert;
  }

  const teamDesManagers = new Map(Object.values(gameState.seasonState.teamGeneralManagers ?? {}).map((a) => [a.gmId, a.teamId] as const));
  const akten: NonNullable<GameState["seasonState"]["managerAkte"]> = {};
  for (const [gmId, akte] of Object.entries(gameState.seasonState.managerAkte ?? {})) {
    const teamId = teamDesManagers.get(gmId);
    const bleibt = 1 - (teamId ? Z.verblassen[managerCharakterFuer(gameState, teamId)] : 1 / 3);
    const erinnerungen = akte.erinnerungen.map((e) => ({ ...e, gewicht: r2(e.gewicht * bleibt) })).filter((e) => Math.abs(e.gewicht) >= 0.1);
    const rest = Object.fromEntries(
      Object.entries(akte.rest ?? {})
        .map(([teamId2, summe]) => [teamId2, r2(summe * bleibt)] as const)
        .filter(([, summe]) => Math.abs(summe) >= 0.1),
    );
    if (erinnerungen.length || Object.keys(rest).length) akten[gmId] = { erinnerungen, rest };
  }

  return {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      klubBeziehung: beziehung,
      managerAkte: akten,
      klubGedaechtnisStand: { seasonId: gameState.season.id, gebucht: [], kredite: gameState.seasonState.klubGedaechtnisStand?.kredite ?? [] },
    },
  };
}

const uebergangsSpeicher = new WeakMap<object, { saisonId: string; stand: GameState }>();

/** Der Stand, als wäre der Saisonwechsel schon gebucht (vor dem ersten Spieltag der neuen Saison). */
function mitUebergang(gameState: GameState): GameState {
  const stand = gameState.seasonState.klubGedaechtnisStand;
  if (!stand || stand.seasonId === gameState.season.id) return gameState;
  const gemerkt = uebergangsSpeicher.get(gameState.seasonState);
  if (gemerkt && gemerkt.saisonId === gameState.season.id) return gemerkt.stand;
  const neu = saisonUebergang(gameState, stand.seasonId);
  uebergangsSpeicher.set(gameState.seasonState, { saisonId: gameState.season.id, stand: neu });
  return neu;
}

/** Wie `von` über `zu` denkt (−5 bis +5). Ohne die Regel: das Beziehungsblatt wie bisher. */
export function klubWert(gameState: GameState, vonTeamId: string, zuTeamId: string): number {
  const start = klubStartwert(vonTeamId, zuTeamId);
  if (!klubGedaechtnisAktivFuer(gameState)) return start;
  return mitUebergang(gameState).seasonState.klubBeziehung?.[paar(vonTeamId, zuTeamId)] ?? start;
}

/** Was dieser Manager über diesen Klub im Kopf hat (Summe aus Einträgen und Älterem). */
export function gedaechtnisSumme(gameState: GameState, gmId: string, gegenTeamId: string): number {
  const akte = mitUebergang(gameState).seasonState.managerAkte?.[gmId];
  if (!akte) return 0;
  return r2(akte.erinnerungen.filter((e) => e.gegenTeamId === gegenTeamId).reduce((summe, e) => summe + e.gewicht, 0) + (akte.rest?.[gegenTeamId] ?? 0));
}

/** Die Erinnerungen des heutigen Managers von `beiTeamId` an `gegenTeamId`, jüngste zuerst. */
export function erinnerungenAn(gameState: GameState, beiTeamId: string, gegenTeamId: string): ManagerErinnerung[] {
  if (!klubGedaechtnisAktivFuer(gameState)) return [];
  const gm = getTeamGeneralManager(gameState, beiTeamId);
  if (!gm) return [];
  const akte = mitUebergang(gameState).seasonState.managerAkte?.[gm.assignment.gmId];
  return (akte?.erinnerungen ?? []).filter((e) => e.gegenTeamId === gegenTeamId).reverse();
}

export type KlubTischWirkung = {
  /** Klub-Beziehung plus halbes Gedächtnis, aus Sicht des Verkäufers. */
  stimmung: number;
  /** Aufschlag auf die Forderung (0 bis 0,08). Freundschaft gibt nie Rabatt. */
  aufschlag: number;
  /** Geduld zu Beginn (Skala 100 des Verhandlungstischs). */
  geduld: number;
};

export const KEINE_TISCH_WIRKUNG: KlubTischWirkung = { stimmung: 0, aufschlag: 0, geduld: 0 };

export function klubTischWirkung(gameState: GameState, verkaeuferTeamId: string, kaeuferTeamId: string): KlubTischWirkung {
  if (!klubGedaechtnisAktivFuer(gameState)) return KEINE_TISCH_WIRKUNG;
  // Zwischen zwei Menschen ändert das System keine Preise; ein Mensch als Verkäufer entscheidet ohnehin selbst.
  if (!istKiTeam(gameState, verkaeuferTeamId)) return KEINE_TISCH_WIRKUNG;
  const gm = getTeamGeneralManager(gameState, verkaeuferTeamId);
  const stimmung = r2(klubWert(gameState, verkaeuferTeamId, kaeuferTeamId) + (gm ? Z.gedaechtnisAnteil * gedaechtnisSumme(gameState, gm.assignment.gmId, kaeuferTeamId) : 0));
  const aufschlag = r2(Math.min(Z.aufschlagMax, Math.max(0, -stimmung - 1) * Z.aufschlagJe));
  const geduld = stimmung <= -4 ? Z.geduld.verfeindet : stimmung <= -2 ? Z.geduld.angespannt : stimmung >= 3 ? Z.geduld.befreundet : 0;
  return { stimmung, aufschlag, geduld };
}

// ---------------------------------------------------------------------------------------------------------------------------------------
// BUCHEN
// ---------------------------------------------------------------------------------------------------------------------------------------

export type KlubTatEintrag = {
  id: string;
  tat: KlubTat;
  /** Der Klub, der sich erinnert. */
  werTeamId: string;
  gegenTeamId: string;
  playerId?: string | null;
  betrag?: number | null;
  dritterTeamId?: string | null;
};

function istLigaKlub(gameState: GameState, teamId: string): boolean {
  return gameState.teams.some((t) => t.teamId === teamId);
}

function tatenAusAngeboten(gameState: GameState): KlubTatEintrag[] {
  const taten: KlubTatEintrag[] = [];
  const angebote = (gameState.seasonState.angebote ?? []).filter(
    (a) => a.seasonId === gameState.season.id && istLigaKlub(gameState, a.kaeuferTeamId) && istLigaKlub(gameState, a.verkaeuferTeamId),
  );
  const basis = (a: AngebotVorgangRecord) => ({ playerId: a.playerId, betrag: a.preis ?? a.betrag });
  for (const a of angebote) {
    const verkaeuferErinnert = { werTeamId: a.verkaeuferTeamId, gegenTeamId: a.kaeuferTeamId, ...basis(a) };
    if (a.gegenBetrag != null && a.gegenBetrag > 0 && a.betrag < Z.frechUnter * a.gegenBetrag) {
      taten.push({ id: `frech:${a.id}`, tat: "frech", ...verkaeuferErinnert });
    }
    if (a.status === "abgelehnt" && (a.grund === "verhandlung_geplatzt" || a.grund === "letztes_abgelehnt")) {
      taten.push({ id: `geplatzt:${a.id}`, tat: "geplatzt", ...verkaeuferErinnert });
    }
    if (a.status !== "ausgefuehrt") continue;
    taten.push({ id: `hand:${a.id}:v`, tat: "handschlag", ...verkaeuferErinnert });
    taten.push({ id: `hand:${a.id}:k`, tat: "handschlag", werTeamId: a.kaeuferTeamId, gegenTeamId: a.verkaeuferTeamId, ...basis(a) });
    for (const verlierer of angebote) {
      if (verlierer.playerId !== a.playerId || verlierer.kaeuferTeamId === a.kaeuferTeamId || verlierer.status === "zurueckgenommen") continue;
      if (klubWert(gameState, verlierer.kaeuferTeamId, a.kaeuferTeamId) > Z.erzrivaleAb) continue;
      taten.push({
        id: `weg:${a.id}:${verlierer.kaeuferTeamId}`,
        tat: "weggeschnappt",
        werTeamId: verlierer.kaeuferTeamId,
        gegenTeamId: a.verkaeuferTeamId,
        dritterTeamId: a.kaeuferTeamId,
        ...basis(a),
      });
    }
  }
  return taten;
}

/** Vorzeitig abgelöst zählt erst, wenn der Kredit eine halbe Saison lief (Jahresraten-Kredit: eine Rate). */
function liefLangGenug(kredit: LoanRecord): boolean {
  if (kredit.abgeloestNachRaten == null) return true;
  return kredit.abgeloestNachRaten >= Math.max(1, Math.ceil((kredit.ratenJeSaison ?? 0) / 2));
}

function tatenAusKrediten(gameState: GameState): KlubTatEintrag[] {
  const taten: KlubTatEintrag[] = [];
  // KM8 (`kreditGespraech`): sonst kauft man sich Freundschaft mit Leihen und sofort Zurückzahlen.
  const streng = kreditGespraechAktivFuer(gameState);
  // Streng: je Klubpaar und Saison zählt ein zurückgezahlter Kredit, der größte.
  const zurueck = new Map<string, KlubTatEintrag>();
  for (const kredit of gameState.seasonState.loans ?? []) {
    // Auslandskredite (KM8) sind kein Verhaeltnis zwischen zwei Klubs der Liga.
    if (kredit.lenderType !== "team" || !kredit.lenderTeamId || !gameState.teams.some((t) => t.teamId === kredit.lenderTeamId)) continue;
    const geber = { werTeamId: kredit.lenderTeamId, gegenTeamId: kredit.borrowerTeamId, betrag: kredit.principalOriginal };
    if (kredit.missedPayments > 0) taten.push({ id: `verpasst:${kredit.loanId}:${gameState.season.id}`, tat: "kredit_verpasst", ...geber });
    else if (kredit.status === "paid") {
      if (streng && !liefLangGenug(kredit)) continue;
      const id = streng && kredit.bezahltSaisonId ? `bezahlt:${kredit.lenderTeamId}>${kredit.borrowerTeamId}:${kredit.bezahltSaisonId}` : `bezahlt:${kredit.loanId}`;
      if ((zurueck.get(id)?.betrag ?? -1) < kredit.principalOriginal) zurueck.set(id, { id, tat: "kredit_zurueck", ...geber });
    }
  }
  return [...taten, ...zurueck.values()];
}

/** Wie voll eine Tat zählt: gute Taten über Geld nach ihrer Größe, Ärger immer ganz. */
function gutesGeschaeftAnteil(t: KlubTatEintrag): number {
  if ((t.tat !== "handschlag" && t.tat !== "kredit_zurueck") || t.betrag == null) return 1;
  return Math.min(1, Math.max(0, t.betrag / Z.volleWirkungAb) ** 2);
}

/**
 * Trägt neue Taten ein (und holt einen fälligen Saisonwechsel nach). Rein und idempotent; ohne die Regel oder ohne Neues dieselbe Referenz.
 * Aufrufer: die Angebots-Vorgänge (`angebot-vorgang.ts`) und der Spieltagsabschluss.
 */
export function klubGedaechtnisFortschreiben(gameState: GameState): GameState {
  if (!klubGedaechtnisAktivFuer(gameState)) return gameState;
  const basis = mitUebergang(gameState);
  return bucheKlubTaten(basis, [...tatenAusAngeboten(basis), ...tatenAusKrediten(basis)]);
}

/** Bucht fertige Taten (jede `id` genau einmal). Auch für das Klubgespräch (`klub-gespraech.ts`). */
export function bucheKlubTaten(gameState: GameState, eingang: readonly KlubTatEintrag[]): GameState {
  if (!klubGedaechtnisAktivFuer(gameState)) return gameState;
  const basis = mitUebergang(gameState);
  const stand = basis.seasonState.klubGedaechtnisStand ?? { seasonId: basis.season.id, gebucht: [], kredite: [] };
  const gebucht = new Set([...stand.gebucht, ...(stand.kredite ?? [])]);
  const neue = eingang.filter((t) => !gebucht.has(t.id));
  if (neue.length === 0) return basis;
  const beziehung = { ...(basis.seasonState.klubBeziehung ?? {}) };
  const akten = { ...(basis.seasonState.managerAkte ?? {}) };
  const saisonIds = [...stand.gebucht];
  const kreditIds = [...(stand.kredite ?? [])];
  const spieltag = Number(basis.season.currentMatchday);
  for (const t of neue) {
    // „bezahlt“ darf in keiner späteren Saison ein zweites Mal zählen.
    (t.tat === "kredit_zurueck" ? kreditIds : saisonIds).push(t.id);
    const roh = Z.taten[t.tat];
    const gross = gutesGeschaeftAnteil(t);
    const wirkung = { klub: r2(roh.klub * gross), manager: r2(roh.manager * gross) };
    if (wirkung.klub !== 0) {
      const key = paar(t.werTeamId, t.gegenTeamId);
      beziehung[key] = mitBremse(beziehung[key] ?? klubStartwert(t.werTeamId, t.gegenTeamId), wirkung.klub);
    }
    // Ein Mensch erinnert sich selbst; die Akte führen nur KI-Manager.
    const gm = istKiTeam(basis, t.werTeamId) ? getTeamGeneralManager(basis, t.werTeamId) : null;
    if (!gm) continue;
    const akte = akten[gm.assignment.gmId] ?? { erinnerungen: [] };
    const erinnerungen: ManagerErinnerung[] = [
      ...akte.erinnerungen,
      {
        id: t.id,
        tat: t.tat,
        gegenTeamId: t.gegenTeamId,
        beiTeamId: t.werTeamId,
        seasonId: basis.season.id,
        matchday: Number.isFinite(spieltag) ? spieltag : null,
        gewicht: wirkung.manager,
        ...(t.playerId ? { playerId: t.playerId } : {}),
        ...(t.betrag != null ? { betrag: t.betrag } : {}),
        ...(t.dritterTeamId ? { dritterTeamId: t.dritterTeamId } : {}),
      },
    ];
    const rest = { ...(akte.rest ?? {}) };
    while (erinnerungen.length > Z.erinnerungenMax) {
      const alt = erinnerungen.shift()!;
      rest[alt.gegenTeamId] = r2((rest[alt.gegenTeamId] ?? 0) + alt.gewicht);
    }
    akten[gm.assignment.gmId] = { erinnerungen, rest };
  }

  return {
    ...basis,
    seasonState: {
      ...basis.seasonState,
      klubBeziehung: beziehung,
      managerAkte: akten,
      klubGedaechtnisStand: { seasonId: basis.season.id, gebucht: saisonIds, kredite: kreditIds },
    },
  };
}
