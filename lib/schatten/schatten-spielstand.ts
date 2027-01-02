/**
 * SCHATTEN-WELT im Spielstand (T1, 19.12., Doku `docs/regeln/schatten-welt.md`).
 *
 * Drei Aufgaben, alle nur am SAISONWECHSEL (nie beim Klick, nie je Spieltag):
 *  1. `entwickleNichtGefuehrteSpieler`: alle Spieler ohne Kader (Ausland und freier Pool) entwickeln sich einmal je Saison mit derselben
 *     Engine wie unsere Spieler (`buildOrganicSeasonProgression`), danach auf Liga-Mittel 0 nachgeregelt. Vor der Marktwert-Neuberechnung.
 *  2. `schattenSaisonende`: Welt anlegen (erste Saison mit Stempel "neu"), Jahresabschluss der 160 Klubs, oder Welt aufloesen (Rueckweg).
 *  3. `schattenSpielerIds`: wer im Ausland unter Vertrag steht, ist fuer unseren Markt, die KI-Kaeufe und die Auffuell-Wege nicht frei.
 *
 * Stempel: `seasonState.schattenWelt` (lib/resolve/schatten-welt.ts). Am Saisonwechsel gibt es den Stempel der KOMMENDEN Saison noch
 * nicht; deshalb fragt dieser Schritt den Schalter, den der Stempel fuer die kommende Saison uebernimmt (`schattenSaisonwechselAktiv`).
 */
import { berechneStaerke } from "@/lib/market/transfermarkt-kaderstaerke";
import { aufstiegPlayoffFuer } from "@/lib/resolve/aufstieg-playoff";
import { auslandAufAbstiegAktivFuer } from "@/lib/resolve/ausland-auf-abstieg";
import { bestimmeAuslandAufAbstieg, ligaDesKlubs, stammDerWelt } from "@/lib/schatten/ausland-liga";
import { starsHaltenAktivFuer } from "@/lib/resolve/stars-halten";
import { wahreSicht } from "@/lib/resolve/potenzial-unsicher";
import { ruhestaendlerIds } from "@/lib/alter/karriere-aus-lesen";
import { abfindungAnteilFuer } from "@/lib/resolve/vertrag-aufloesen";
import { selbstAngebotAuslandFuer } from "@/lib/contracts/selbstangebot-spielstand";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { NULA_PLAYER_ID } from "@/lib/foundation/ensure-nula-on-project-suicide";
import { parseSeasonNumber } from "@/lib/season/season-economy-factors";
import { resolvePlayerPotentialRecordForProgression } from "@/lib/scouting/player-potential-ceiling-service";
import { buildOrganicSeasonProgression } from "@/lib/training/organic-season-progression";
import { schattenWeltSchalter } from "@/lib/resolve/schatten-welt";
import { auslandsAngeboteSchalter as auslandsHandelSchalter } from "@/lib/resolve/auslands-angebote";
import { schattenHandschriftSchalter } from "@/lib/resolve/schatten-handschrift";
import { weltEntwicklungFuer } from "@/lib/resolve/welt-entwicklung";
import { entwicklungAlterNeu6Fuer } from "@/lib/resolve/entwicklung-regel";
import { entwickleOhneKaderNeu } from "./welt-entwicklung-rechnung";
import { NIVEAU_SPITZE, VERWALTUNG } from "./schatten-parameter";
import { auslandNiveauFuer } from "@/lib/resolve/ausland-niveau";
import { auslandBuchungFuer } from "@/lib/resolve/ausland-buchung";
import { schattenBremseFuer } from "@/lib/resolve/schatten-bremse";
import { schattenWeltFuer } from "@/lib/resolve/schatten-welt";
import { apronRegelFuer } from "@/lib/resolve/apron-regel";
import { apronScharfFuer } from "@/lib/resolve/apron-scharf";
import { geldKreislaufFuer } from "@/lib/resolve/geld-kreislauf";
import { ligageldAktiv, ligageldLaufendAktiv, ligageldWertungAktiv } from "@/lib/sponsors/ligageld-spielstand";
import { auslandReichtumAktivFuer } from "@/lib/resolve/ausland-reichtum";
import { ligageldWertungsRaenge, ligageldWertungsZahl, LIGAGELD_WERTUNG_GEWICHTE } from "@/lib/sponsors/ligageld-modell";
import { plaetzeAusTabelle } from "./schatten-wertung";
import { mitLohnKlassen } from "./schatten-lohn";
import { kaderSicherungAktivFuer } from "@/lib/resolve/kader-sicherung";
import { kaderAmWechselFuer } from "@/lib/resolve/kader-am-wechsel";
import type { PersistenceService } from "@/lib/persistence/types";
import { saisonKreditAktivFuer } from "@/lib/resolve/saison-kredit";
import { auslandsGeldgeberFuer, verbucheKlubDarlehen } from "./klub-darlehen";
import { sichereAuslandsKader } from "./schatten-kader-sicherung";
import schattenTeamsJson from "@/data/source/schatten-teams.json";

import { auslandMarktAktivFuer } from "@/lib/resolve/ausland-markt";
import { fremdeBilder, fremdeWerte } from "@/lib/schatten/fremde-werte";
import { kaufBedarfAktivFuer } from "@/lib/resolve/kauf-bedarf";
import { normaleForderungNachKennung } from "@/lib/contracts/normale-forderung";
import { mitAuslandsChronik } from "./auslands-chronik";
import { schattenHandelsrunde } from "./auslands-kern";
import { auslandsGm, saeulenMitGm, verteileAuslandsGms, wechsleAuslandsGms } from "./auslands-gm";
import { auslandsGmAktivFuer } from "@/lib/resolve/auslands-gm";
import { resolveGmAssignmentSeedSalt } from "@/lib/foundation/team-general-managers";
import { geldVerteilungAktivFuer } from "@/lib/resolve/geld-verteilung";
import { auslandAusbauJahr } from "./auslands-ausbau";
import { holeAlleAusDemAusland } from "@/lib/leihe/leihe-ausland";
import { mitVorgemerktenGesichert, vorgemerkteAuslandSpieler } from "@/lib/market/ausland-direktkauf";
import { zugesagteSpieler } from "@/lib/market/kauf-zusage";
import { mehrWechselAktivFuer } from "@/lib/resolve/mehr-wechsel";
import { auslandsAbgabeMindestKader } from "@/lib/market/ki-direkt-ausland";
import { geldLueckenFuer } from "@/lib/resolve/geld-luecken";
import { bucheKonto, kontoSaison } from "./kontobuch";
import { runde, summeBesteSechs, auslandsEinnahmen, erzeugeSchattenWelt, schattenGuteFreieAmFenster, schattenJahresabschluss, schattenNachruecken, niveauLageMitSpitze, type NiveauEingabe, type PassungFn, type SpielerMw } from "./schatten-kern";
import { schattenJahresRaten } from "./schatten-kredit";
import { merkmaleVon, passungVon, schattenProfil, type SchattenProfil, type SpielerMerkmale } from "./schatten-profil";
import type { SchattenKontinentStamm, SchattenTeamStamm, SchattenWeltDaten } from "./schatten-typen";

export const SCHATTEN_STAMM: readonly SchattenTeamStamm[] = (schattenTeamsJson as unknown as { teams: SchattenTeamStamm[] }).teams;
export const SCHATTEN_KONTINENTE: readonly SchattenKontinentStamm[] = (schattenTeamsJson as unknown as { kontinente: SchattenKontinentStamm[] }).kontinente;

/** Der Schalter, den die kommende Saison als Stempel uebernimmt; nur Battle-Spielstaende (wie `stempleSchattenWelt`). */
export function schattenSaisonwechselAktiv(gameState: Pick<GameState, "scenarioMeta">): boolean {
  return gameState.scenarioMeta?.gameMode === "battle" && schattenWeltSchalter() === "neu";
}

/**
 * HANDSCHRIFT (20.12.): Ist die Vorliebe beim Einkauf der Auslandsklubs an? Wie bei der Welt selbst fragt der Saisonwechsel den Schalter, den der
 * Stempel der kommenden Saison uebernimmt (`seasonState.schattenHandschrift`), weil dieser Stempel am Saisonwechsel noch nicht existiert.
 */
export function schattenHandschriftSaisonwechselAktiv(gameState: Pick<GameState, "scenarioMeta">): boolean {
  return gameState.scenarioMeta?.gameMode === "battle" && schattenHandschriftSchalter() === "neu";
}

const PROFILE: ReadonlyMap<string, SchattenProfil> = new Map(SCHATTEN_STAMM.map((stamm) => [stamm.id, schattenProfil(stamm)] as const));

/** GMs der Auslandsklubs fuer ein NEUES Spiel (Stempel `auslandsGm`); je Spiel eine eigene Verteilung. `undefined` ohne die Regel. */
function neueAuslandsGms(gameState: GameState): ReadonlyMap<string, string> | undefined {
  return auslandsGmAktivFuer(gameState) ? verteileAuslandsGms(SCHATTEN_STAMM, `auslands-gm:${resolveGmAssignmentSeedSalt(gameState)}`) : undefined;
}

/** Die Passungs-Funktion fuer den Einkauf; Merkmale eines Spielers werden einmal gelesen. `undefined` ohne Handschrift. `gms`: GM je Klub, sonst wie in der Welt. */
export function baueSchattenPassung(gameState: Pick<GameState, "players" | "scenarioMeta"> & Partial<Pick<GameState, "schattenWelt">>, gms?: ReadonlyMap<string, string>): PassungFn | undefined {
  if (!schattenHandschriftSaisonwechselAktiv(gameState)) return undefined;
  const gmJeKlub = gms ?? new Map((gameState.schattenWelt?.teams ?? []).flatMap((t) => (t.gm ? [[t.id, t.gm] as const] : [])));
  // Ein Klub mit GM achtet anders auf POW/SPE/MEN/SOC (die uebrigen Vorlieben bleiben die des Klubs).
  const profile = new Map<string, SchattenProfil>();
  const profilVon = (teamId: string): SchattenProfil | undefined => {
    const basis = PROFILE.get(teamId);
    const gm = auslandsGm(gmJeKlub.get(teamId));
    if (!basis || !gm) return basis;
    let profil = profile.get(teamId);
    if (!profil) profile.set(teamId, (profil = { ...basis, saeulen: saeulenMitGm(basis.saeulen, gm), gern: { ...basis.gern, eigen: [...basis.gern.eigen, ...gm.preferredTraits] } }));
    return profil;
  };
  const spielerVon = new Map(gameState.players.map((p) => [p.id, p] as const));
  const merkmale = new Map<string, SpielerMerkmale | null>();
  return (teamId, spielerId) => {
    const profil = profilVon(teamId);
    if (!profil) return 0;
    let m = merkmale.get(spielerId);
    if (m === undefined) {
      const p = spielerVon.get(spielerId);
      m = p ? merkmaleVon(p) : null;
      merkmale.set(spielerId, m);
    }
    return m ? passungVon(profil, m) : 0;
  };
}

const idsNachWelt = new WeakMap<SchattenWeltDaten, ReadonlySet<string>>();
const KEINE: ReadonlySet<string> = new Set();

/** Spieler, die im Ausland unter Vertrag stehen. Ohne Welt leer. Gleiche Welt-Instanz = gleiches Ergebnis ohne Neurechnung. */
export function schattenSpielerIds(gameState: Pick<GameState, "schattenWelt">): ReadonlySet<string> {
  const welt = gameState.schattenWelt;
  if (!welt) return KEINE;
  let ids = idsNachWelt.get(welt);
  if (!ids) {
    ids = new Set(welt.teams.flatMap((team) => team.spieler.map((v) => v.p)));
    idsNachWelt.set(welt, ids);
  }
  return ids;
}

function rosterIdsVon(gameState: GameState): Set<string> {
  return new Set(gameState.rosters.map((entry) => entry.playerId));
}

/** Top-6-Marktwertsumme des besten eigenen Teams (Bezugsgroesse der Kappe). */
export function unserBestes6Von(gameState: GameState): number {
  const mwVon = new Map(gameState.players.map((p) => [p.id, p.marketValue] as const));
  const jeTeam = new Map<string, number[]>();
  for (const entry of gameState.rosters) {
    const liste = jeTeam.get(entry.teamId) ?? [];
    liste.push(mwVon.get(entry.playerId) ?? 0);
    jeTeam.set(entry.teamId, liste);
  }
  let best = 0;
  for (const liste of jeTeam.values()) {
    if (liste.length < 6) continue;
    const summe = [...liste].sort((a, b) => b - a).slice(0, 6).reduce((a, b) => a + b, 0);
    if (summe > best) best = summe;
  }
  return best;
}

/**
 * Das weiche Zielband der Auslandsklubs (nur mit Stempel `auslandNiveau` = "neu"), sonst `undefined`: `lage(mw)` = Anteil der Spieler OHNE Kader (freier Pool
 * und Ausland zusammen), die einen hoeheren Marktwert haben. 0 = der Staerkste, 1 = der Schwaechste.
 */
export function niveauVon(gameState: GameState): NiveauEingabe | undefined {
  if (auslandNiveauFuer(gameState) !== "neu") return undefined;
  const ros = rosterIdsVon(gameState);
  const absteigend = gameState.players.filter((p) => !ros.has(p.id)).map((p) => p.marketValue).sort((a, b) => b - a);
  if (absteigend.length < 100) return undefined;
  const n = absteigend.length - 1;
  const spitzeAb = absteigend[Math.max(0, Math.floor(NIVEAU_SPITZE * n))] ?? Number.POSITIVE_INFINITY;
  return {
    spitze: (mw) => mw >= spitzeAb,
    lage: (mw) => {
      // Anzahl der Spieler mit hoeherem Marktwert (binaere Suche in der absteigenden Liste).
      let lo = 0;
      let hi = absteigend.length;
      while (lo < hi) {
        const mitte = (lo + hi) >> 1;
        if (absteigend[mitte]! > mw) lo = mitte + 1;
        else hi = mitte;
      }
      return niveauLageMitSpitze(Math.min(1, lo / n));
    },
  };
}

export type NichtGefuehrteEntwicklung = {
  gameState: GameState;
  /** Entwickelte Spieler (fuer die Marktwert-Neuberechnung). */
  ids: string[];
  /** Disziplinwerte VOR der Entwicklung (Bezug fuer die Aenderungsspalte). */
  vorher: Map<string, Record<string, number>>;
  /** Mittlere Aenderung der Attribut-Summe vor und nach der Nachregelung (Messung). */
  mittelRoh: number;
  mittelNach: number;
};

/**
 * Entwicklung der Spieler ohne Kader. Die Engine kennt fuer sie kein Training und keine Leistung; ihr Ergebnis ist deshalb im Mittel
 * negativ (Regression). Damit die Welt nicht leise abwertet, wird die mittlere Summenaenderung gleichmaessig auf die zwoelf Attribute
 * zurueckgerechnet (Liga-Mittel 0, Chris 13.12.: Korridor -1 bis +1); die Streuung der Engine (Potenzial, Klasse, Eignung) bleibt.
 */
export function entwickleNichtGefuehrteSpieler(gameState: GameState): NichtGefuehrteEntwicklung {
  const ros = rosterIdsVon(gameState);
  // WELT-ENTWICKLUNG (21.12., Stempel `weltEntwicklung`): Alterskurve, Potenzial, Bremse und Einsatz wie bei unseren Spielern; Pool langsamer. Braucht die Alters-Regel (neu6/neu7/neu8).
  if (weltEntwicklungFuer(gameState) === "neu" && entwicklungAlterNeu6Fuer(gameState)) {
    return entwickleOhneKaderNeu(gameState, ros, schattenSpielerIds(gameState));
  }
  const kandidaten = gameState.players.filter((p) => !ros.has(p.id));
  type Zeile = { player: Player; nachher: Record<string, number>; vorher: Record<string, number>; klasse: string; summeDelta: number };
  const zeilen: Zeile[] = [];
  for (const player of kandidaten) {
    const r = buildOrganicSeasonProgression({ gameState: wahreSicht(gameState), player });
    const vorher = r.attributesBefore as unknown as Record<string, number>;
    const nachher = r.attributesAfter as unknown as Record<string, number>;
    if (!vorher || !nachher || r.warnings.some((w) => w.includes("attribute_source_missing"))) continue;
    const keys = Object.keys(nachher);
    if (keys.length === 0) continue;
    let summeDelta = 0;
    for (const key of keys) summeDelta += (nachher[key] ?? 0) - (vorher[key] ?? 0);
    zeilen.push({ player, nachher, vorher, klasse: r.classAfter, summeDelta });
  }
  const mittelRoh = zeilen.length > 0 ? zeilen.reduce((a, z) => a + z.summeDelta, 0) / zeilen.length : 0;
  const verschiebung = -mittelRoh / 12;
  const neueAttribute = new Map<string, Record<string, number>>();
  let summeNach = 0;
  for (const z of zeilen) {
    const decke = resolvePlayerPotentialRecordForProgression({ gameState: wahreSicht(gameState), player: z.player })?.hiddenAttributeCeiling ?? null;
    const neu: Record<string, number> = {};
    let delta = 0;
    for (const [key, wert] of Object.entries(z.nachher)) {
      const grenze = typeof decke?.[key as keyof typeof decke] === "number" ? Math.min(99, decke![key as keyof typeof decke] as number) : 99;
      neu[key] = Math.round(Math.min(Math.max(wert + verschiebung, 1), Math.max(grenze, z.vorher[key] ?? 1)) * 10) / 10;
      delta += neu[key]! - (z.vorher[key] ?? 0);
    }
    summeNach += delta;
    neueAttribute.set(z.player.id, neu);
  }
  const klasseVon = new Map(zeilen.map((z) => [z.player.id, z.klasse] as const));
  const vorher = new Map<string, Record<string, number>>();
  const players = gameState.players.map((player) => {
    const neu = neueAttribute.get(player.id);
    if (!neu) return player;
    vorher.set(player.id, { ...(player.disciplineRatings ?? {}) });
    return {
      ...player,
      attributeSheetStats: { ...player.attributeSheetStats, ...neu },
      className: (klasseVon.get(player.id) as Player["className"] | undefined) ?? player.className,
    } as Player;
  });
  return {
    gameState: { ...gameState, players },
    ids: [...neueAttribute.keys()],
    vorher,
    mittelRoh,
    mittelNach: zeilen.length > 0 ? summeNach / zeilen.length : 0,
  };
}

function faktorDerSaison(gameState: GameState): number {
  const f = gameState.seasonState.seasonEconomyFactors?.find((r) => r.seasonId === gameState.season.id)?.factor;
  return typeof f === "number" && Number.isFinite(f) && f > 0 ? f : 1;
}

/** Marke fuer eine neu angelegte Welt: rechnet sie das Ligageld (Stempel `ligageld` des Spielstands)? */
function ligageldMarke(gameState: GameState): { ligageld?: true; ligageldWertung?: true; ligageldLaufend?: true } {
  return ligageldAktiv(gameState) ? { ligageld: true, ...(ligageldWertungAktiv(gameState) ? { ligageldWertung: true as const } : {}), ...(ligageldLaufendAktiv(gameState) ? { ligageldLaufend: true as const } : {}) } : {};
}

/**
 * Stempelwert `wertung` (Bundesliga pur): Platz je Klub in der eigenen Liga aus der MEHRJAHRESWERTUNG (letzte abgeschlossene Saisons vor `saison`, 5:4:3:2:1, juengste zuerst), nicht aus
 * der laufenden Tabelle. Ohne eine einzige abgeschlossene Saison (erste Saison der Welt) `undefined`: dann gilt die Ligamitte fuer alle.
 * Stempelwert `laufend` (`mitLaufender`): die Schnell-Wertung der laufenden Saison zaehlt mit Gewicht 5, dazu die vier letzten Vorjahre 4:3:2:1; gibt es noch keine Tabelle der Saison,
 * fehlt sie und die Vorjahre zaehlen allein.
 */
export function ligageldWertungsPlaetzeVon(welt: NonNullable<GameState["schattenWelt"]>, saison: number, mitLaufender = false): ReadonlyMap<string, number> | undefined {
  const historie = (welt.wertung?.platzHistorie ?? [])
    .filter((h) => h.saison < saison)
    .sort((a, b) => b.saison - a.saison)
    .slice(0, mitLaufender ? LIGAGELD_WERTUNG_GEWICHTE.length - 1 : LIGAGELD_WERTUNG_GEWICHTE.length);
  const jetzt = mitLaufender ? ligageldPlaetzeVon(welt, saison) : undefined;
  if (historie.length === 0 && !jetzt) return undefined;
  const jeLiga = new Map<string, Map<string, number | null>>();
  // AUF-/ABSTIEG: wurde je gewechselt, zaehlt der Gesamtplatz (Liga 2 hinter Liga 1), sonst waere ein Meister der 2. Liga so viel wert wie einer der 1.
  const gesamt = (platz: number, s: SchattenTeamStamm, jahr: number): number =>
    welt.aufAbstieg?.length && ligaDesKlubs(welt, s, jahr) === 2 ? platz + SCHATTEN_STAMM.filter((x) => x.kontinent === s.kontinent && x.ligaStufe === 1).length : platz;
  stammDerWelt(SCHATTEN_STAMM, welt, saison).forEach((s, i) => {
    const basis = SCHATTEN_STAMM[i]!;
    const schluessel = `${s.kontinent}-${s.ligaStufe}`;
    const zahlen = jeLiga.get(schluessel) ?? new Map<string, number | null>();
    const vorjahre = historie.map((h) => ((h.platz[i] ?? 0) > 0 ? gesamt(h.platz[i]!, basis, h.saison) : null));
    const laufend = jetzt?.get(s.id);
    zahlen.set(s.id, ligageldWertungsZahl(mitLaufender ? [laufend ? gesamt(laufend, basis, saison) : null, ...vorjahre] : vorjahre));
    jeLiga.set(schluessel, zahlen);
  });
  const aus = new Map<string, number>();
  for (const zahlen of jeLiga.values()) for (const [id, rang] of ligageldWertungsRaenge(zahlen)) aus.set(id, rang);
  return aus;
}

/** Platz je Klub in der eigenen Liga aus der Schnell-Wertung der Saison (Preisgeld des Ligagelds); leer ohne Wertung dieser Saison. */
function ligageldPlaetzeVon(welt: NonNullable<GameState["schattenWelt"]>, saison: number): ReadonlyMap<string, number> | undefined {
  const w = welt.wertung;
  if (!w || w.saison !== saison || !w.tabelle?.length) return undefined;
  const plaetze = plaetzeAusTabelle(w.tabelle, stammDerWelt(SCHATTEN_STAMM, welt, saison));
  return new Map(SCHATTEN_STAMM.map((s, i) => [s.id, plaetze[i]!] as const).filter(([, p]) => p > 0));
}

/** Wer am Ende dieser Saison die Liga wechselt; `undefined` ohne Abschlusstabelle. Die Playoff-Staerke ist die der besten sechs je Disziplin, wie bei uns. */
export function auslandsAufAbVon(gameState: GameState, welt: NonNullable<GameState["schattenWelt"]>, saison: number): { auf: string[]; ab: string[] } | undefined {
  const plaetze = ligageldPlaetzeVon(welt, saison);
  if (!plaetze) return undefined;
  const spielerVon = new Map(gameState.players.map((p) => [p.id, p] as const));
  const kaderVon = new Map(welt.teams.map((t) => [t.id, t.spieler.map((v) => v.p)] as const));
  return bestimmeAuslandAufAbstieg({
    stamm: stammDerWelt(SCHATTEN_STAMM, welt, saison),
    plaetze,
    playoff: aufstiegPlayoffFuer(gameState) === "neu",
    seasonId: gameState.season.id,
    staerke: (klubId, disziplinId) =>
      berechneStaerke((kaderVon.get(klubId) ?? []).map((id) => spielerVon.get(id)?.disciplineRatings?.[disziplinId]).filter((w): w is number => typeof w === "number" && Number.isFinite(w))),
  });
}

/** Grundlage der GM-Entlassung: Platz der Saison, erwarteter Platz (Rang der Kaderstaerke der besten sechs in der Liga) und Ruf. */
function gmTabelle(welt: NonNullable<GameState["schattenWelt"]>, saison: number, mw: (id: string) => number): ReadonlyMap<string, { platz: number; erwartet: number; ruf: number }> | undefined {
  const plaetze = ligageldPlaetzeVon(welt, saison);
  if (!plaetze) return undefined;
  const ligen = new Map<string, Array<{ id: string; staerke: number }>>();
  for (const t of welt.teams) ligen.set(`${t.k}-${t.liga}`, [...(ligen.get(`${t.k}-${t.liga}`) ?? []), { id: t.id, staerke: summeBesteSechs(t.spieler.map((v) => mw(v.p))) }]);
  const erwartet = new Map([...ligen.values()].flatMap((liga) => [...liga].sort((a, b) => b.staerke - a.staerke || (a.id < b.id ? -1 : 1)).map((t, i) => [t.id, i + 1] as const)));
  return new Map(SCHATTEN_STAMM.flatMap((s) => (plaetze.has(s.id) && erwartet.has(s.id) ? [[s.id, { platz: plaetze.get(s.id)!, erwartet: erwartet.get(s.id)!, ruf: s.ruf }] as const] : [])));
}

/** Mindest-Bezugsgroesse: unter diesem Wert (Spiel ohne volle Kader) wird keine Welt angelegt. */
const MIN_BEZUG = 50;

/**
 * KADER_SICHERUNG (22.12.): nach allen Schritten eines Fensters jeden Auslandsklub auf 12 bringen und Fehlbetraege leihen (`schatten-kader-sicherung.ts`).
 * Ohne Stempel dieselbe Welt. Aufrufer: Spielstart, Jahresabschluss, Fenster zur Saisonmitte (innerhalb `mitLohnKlassen`).
 */
export function mitAuslandsKaderSicherung(gameState: GameState, welt: SchattenWeltDaten, fenster: string, saison: number): SchattenWeltDaten {
  if (!kaderSicherungAktivFuer(gameState)) return welt;
  const mwVon = new Map(gameState.players.map((p) => [p.id, p.marketValue] as const));
  return sichereAuslandsKader({
    welt,
    stamm: stammDerWelt(SCHATTEN_STAMM, welt),
    mwVon: (id) => mwVon.get(id),
    freiePool: freieNach(gameState, welt),
    saison,
    kennung: `${saison}:${fenster}`,
    seed: `schatten:${gameState.season.id}:${gameState.teams.length}`,
    buchung: auslandBuchungFuer(gameState),
    saisonKredit: saisonKreditAktivFuer(gameState),
    // Zur Saisonmitte deckt der Kredit die laufende Saison, sonst (Jahresabschluss, Start) die kommende.
    deckt: fenster === "mitte" ? saison : saison + 1,
    // Zur Gruendung der Welt (Start) verleiht niemand: das Geld gehoert dort noch dem Draft.
    geldgeber: fenster === "start" ? null : auslandsGeldgeberFuer(gameState, welt),
  }).welt;
}

/**
 * KADER_AM_WECHSEL (22.12.): nach dem Fenster zum Saisonwechsel noch einmal sichern. Erst dort gehen die vorgemerkten Abgaenge, und der Jahresabschluss
 * lief schon davor. Ohne den Stempel passiert nichts.
 */
export function fuehreAuslandsKaderSicherungAus(input: { saveId: string; persistence: PersistenceService }): void {
  const save = input.persistence.getSaveById(input.saveId);
  const welt = save?.gameState.schattenWelt;
  if (!save || !welt || kaderAmWechselFuer(save.gameState) !== "neu") return;
  const gameState = save.gameState;
  const gesichert = mitLohnKlassen(gameState, () => mitAuslandsKaderSicherung(gameState, welt, "wechsel", parseSeasonNumber(gameState.season.id)));
  if (gesichert !== welt) input.persistence.saveSingleplayerState(input.saveId, { ...gameState, schattenWelt: gesichert }, { status: save.status });
}


/**
 * GELD_LUECKEN (28.12.): Saisonwechsel. Was seit dem letzten Wechsel an Handgeld und Abfindungen im Ausland ohne Empfaenger blieb, fliesst den Klubs zurueck,
 * verteilt nach ihren Plan-Einnahmen. Auch mit der alten Regel wird der Zaehler geleert, damit ein spaeteres Einschalten nichts Altes nachzahlt. Rein.
 */
export function zahleAuslandRueckfluss(gameState: GameState): GameState {
  const welt = gameState.schattenWelt;
  if (!welt || !welt.teams.some((t) => t.ohneGegenueber != null)) return gameState;
  const summe = geldLueckenFuer(gameState) === "neu" ? Math.max(0, welt.teams.reduce((a, t) => a + (t.ohneGegenueber ?? 0), 0)) : 0;
  const stammVon = new Map(stammDerWelt(SCHATTEN_STAMM, welt).map((s) => [s.id, s] as const));
  const plan = mitLohnKlassen(gameState, () => auslandsEinnahmen({ teams: welt.teams, stammVon, faktor: 1, topfAlt: welt.topf, modus: auslandBuchungFuer(gameState), ligageld: welt.ligageld ? {} : null }).plan);
  const planSumme = welt.teams.reduce((a, t) => a + (plan.get(t.id) ?? 0), 0);
  kontoSaison(parseSeasonNumber(gameState.season.id));
  const teams = welt.teams.map(({ ohneGegenueber: _, ...t }) => {
    const anteil = planSumme > 0 ? runde((summe * (plan.get(t.id) ?? 0)) / planSumme) : 0;
    bucheKonto(t.id, "rueckfluss", anteil);
    return anteil > 0 ? { ...t, kasse: runde(t.kasse + anteil) } : t;
  });
  return { ...gameState, schattenWelt: { ...welt, teams } };
}

/** SAISON_KREDIT: was je Klub in der kommenden Saison ueber den festen Einnahmen an Gehalt, Verwaltung und Raten anfaellt (dieses Geld wird nicht verbaut). */
function auslandsSaisonLuecken(gameState: GameState, welt: SchattenWeltDaten): Map<string, number> {
  const stammVon = new Map(stammDerWelt(SCHATTEN_STAMM, welt).map((s) => [s.id, s] as const));
  const plan = auslandsEinnahmen({ teams: welt.teams, stammVon, faktor: 1, topfAlt: welt.topf, modus: auslandBuchungFuer(gameState), ligageld: welt.ligageld ? {} : null }).plan;
  return new Map(welt.teams.map((t) => {
    const einnahmen = plan.get(t.id) ?? 0;
    return [t.id, Math.max(0, t.spieler.reduce((a, v) => a + v.g, 0) + VERWALTUNG * einnahmen + schattenJahresRaten(t) - einnahmen)] as const;
  }));
}

/** Saisonende, NACH der Marktwert-Neuberechnung: Welt anlegen, Jahresabschluss oder (Rueckweg) aufloesen. Rein. */
export function schattenSaisonende(gameState: GameState): GameState {
  // LOHNKLASSEN (Stempel `lohnKlassen`): die neuen Vertraege der Auslandsklubs tragen das Niveau der Saison (ohne Stempel unveraendert).
  // CHRONIK: Wechsel und Finanzen der Auslandsklubs für die Teamseite mitschreiben (reine Mitschrift, ändert nichts).
  return mitAuslandsChronik(gameState, "ende", () => mitLohnKlassen(gameState, () => schattenSaisonendeRoh(gameState)));
}

/** Die Welt ohne Eintraege, deren Spieler es nicht mehr gibt (laufende Staende mit Altlasten aus dem Karriereende heilen sich so beim Saisonende). */
function ohneUnbekannteKennungen(gameState: GameState): GameState["schattenWelt"] {
  const welt = gameState.schattenWelt;
  if (!welt) return welt;
  const da = new Set(gameState.players.map((p) => p.id));
  if (welt.teams.every((t) => t.spieler.every((v) => da.has(v.p)))) return welt;
  return { ...welt, teams: welt.teams.map((t) => ({ ...t, spieler: t.spieler.filter((v) => da.has(v.p)) })) };
}

function schattenSaisonendeRoh(gameState: GameState): GameState {
  if (!schattenSaisonwechselAktiv(gameState)) {
    // Verliehene kommen vorher heim, sonst verschwaenden sie mit der Welt.
    return gameState.schattenWelt ? { ...holeAlleAusDemAusland(gameState), schattenWelt: undefined } : gameState;
  }
  const saison = parseSeasonNumber(gameState.season.id);
  // LIGAGELD: die Welt folgt dem Stempel (Marke je Saison neu gesetzt, damit der Rueckweg auch im Ausland wirkt).
  const gefuehrt = ohneUnbekannteKennungen(gameState);
  const welt = gameState.schattenWelt && (ligageldAktiv(gameState) !== Boolean(gameState.schattenWelt.ligageld) || ligageldWertungAktiv(gameState) !== Boolean(gameState.schattenWelt.ligageldWertung) || ligageldLaufendAktiv(gameState) !== Boolean(gameState.schattenWelt.ligageldLaufend))
    ? { ...gefuehrt!, ligageld: ligageldAktiv(gameState), ligageldWertung: ligageldWertungAktiv(gameState), ligageldLaufend: ligageldLaufendAktiv(gameState) }
    : gefuehrt;
  // KAUF_ZUSAGE: wer sich mit einem Team geeinigt hat, ist auch für das Ausland vergeben.
  const ros = new Set([...rosterIdsVon(gameState), ...zugesagteSpieler(gameState)]);
  const bezug = unserBestes6Von(gameState);
  if (bezug < MIN_BEZUG) return gameState;
  const seed = `schatten:${gameState.season.id}:${gameState.teams.length}`;
  if (!welt) {
    const weg = ruhestaendlerIds(gameState);
    const pool: SpielerMw[] = gameState.players.filter((p) => !ros.has(p.id) && !weg.has(p.id) && p.id !== NULA_PLAYER_ID).map((p) => ({ id: p.id, mw: p.marketValue }));
    const gms = neueAuslandsGms(gameState);
    const neueWelt = { ...erzeugeSchattenWelt({ stamm: SCHATTEN_STAMM, pool, unserBestes6: bezug, saison, seed, gms, passung: baueSchattenPassung(gameState, gms), bremse: schattenBremseFuer(gameState), niveau: niveauVon(gameState), ligageld: ligageldAktiv(gameState), reichtum: auslandReichtumAktivFuer(gameState) }), ...ligageldMarke(gameState) };
    return { ...gameState, schattenWelt: mitAuslandsKaderSicherung(gameState, neueWelt, "start", saison) };
  }
  const schatten = schattenSpielerIds(gameState);
  const mwVon = new Map(gameState.players.map((p) => [p.id, p.marketValue] as const));
  const weg = ruhestaendlerIds(gameState);
  const freiePool: SpielerMw[] = gameState.players.filter((p) => !ros.has(p.id) && !schatten.has(p.id) && !weg.has(p.id) && p.id !== NULA_PLAYER_ID).map((p) => ({ id: p.id, mw: p.marketValue }));
  // AUSLANDS-DIREKTKAUF: Spieler mit Einigung bleiben bis zum Fenster bei ihrem Klub.
  // AUF-/ABSTIEG (Stempel `auslandAufAbstieg`): aus der Abschlusstabelle dieser Saison, vor dem Abschluss entschieden.
  const aufAb = welt.letzterAbschluss < saison && auslandAufAbstiegAktivFuer(gameState) ? auslandsAufAbVon(gameState, welt, saison) : undefined;
  const weltNeu = mitVorgemerktenGesichert(gameState, welt, (welt) => {
    const ergebnis = schattenJahresabschluss({
      ...(aufAb ? { aufAb } : {}),
      welt,
      stamm: SCHATTEN_STAMM,
      mwVon: (id) => mwVon.get(id),
      freiePool,
      besetzt: ros,
      unserBestes6: bezug,
      faktor: faktorDerSaison(gameState),
      saison,
      seed,
      passung: baueSchattenPassung(gameState),
      geldKreislauf: geldKreislaufFuer(gameState),
      abfindungAnteil: abfindungAnteilFuer(gameState),
      bremse: schattenBremseFuer(gameState), niveau: niveauVon(gameState),
      apron: apronRegelFuer(gameState),
      apronScharf: apronScharfFuer(gameState),
      buchung: auslandBuchungFuer(gameState),
      abgabeMindestKader: auslandsAbgabeMindestKader(gameState),
      ...(welt.ligageld ? { ligageldPlaetze: welt.ligageldWertung ? ligageldWertungsPlaetzeVon(welt, saison, Boolean(welt.ligageldLaufend)) : ligageldPlaetzeVon(welt, saison) } : {}),
    });
    // HANDEL UNTER DEN AUSLANDS-KLUBS (T7, 19.12.): nach dem Jahresabschluss kaufen die kassenstaerksten Klubs je einen Spieler von einem anderen
    // Klub der Welt (Geld bleibt in der Welt). Nur mit Stempel `auslandsAngebote` und nur, wenn der Abschluss eben gerechnet hat.
    const abgeschlossen = ergebnis.welt !== welt;
    let weltNeu = ergebnis.welt;
    if (abgeschlossen && auslandsHandelSchalter() === "neu") {
      weltNeu = schattenHandelsrunde({
        welt: weltNeu,
        stamm: stammDerWelt(SCHATTEN_STAMM, weltNeu),
        mwVon: (id) => mwVon.get(id),
        unserBestes6: bezug,
        saison,
        kennung: `${saison}:ende`,
        seed,
        geldKreislauf: geldKreislaufFuer(gameState),
        abfindungAnteil: abfindungAnteilFuer(gameState),
        bremse: schattenBremseFuer(gameState),
        buchung: auslandBuchungFuer(gameState),
        mehrWechsel: mehrWechselAktivFuer(gameState),
        markt: auslandMarktAktivFuer(gameState),
        forderungVon: auslandMarktAktivFuer(gameState) ? normaleForderungNachKennung(gameState) : undefined,
        fremdMwVon: fremdeWerte((id) => mwVon.get(id)),
        bedarfBild: auslandMarktAktivFuer(gameState) && kaufBedarfAktivFuer(gameState) ? fremdeBilder(gameState) : undefined,
        abgabeMindestKader: auslandsAbgabeMindestKader(gameState),
      }).welt;
    }
    // GUTE FREIE (Stempel `schattenBremse`): wer beim Handel ersetzt wurde und gut ist, findet noch im selben Fenster einen Klub.
    if (abgeschlossen) {
      weltNeu = schattenGuteFreieAmFenster({
        welt: weltNeu,
        stamm: stammDerWelt(SCHATTEN_STAMM, weltNeu),
        mwVon: (id) => mwVon.get(id),
        freiePool: freieNach(gameState, weltNeu),
        saison,
        kennung: `${saison}:ende`,
        seed,
        geldKreislauf: geldKreislaufFuer(gameState),
        abfindungAnteil: abfindungAnteilFuer(gameState),
        bremse: schattenBremseFuer(gameState), niveau: niveauVon(gameState),
        selbstAngebot: selbstAngebotAuslandFuer(gameState),
        buchung: auslandBuchungFuer(gameState),
        passung: baueSchattenPassung(gameState),
        absagen: ergebnis.absagen,
      });
      // Nach allen Kaeufen und Verkaeufen des Fensters rueckt nach, wer noch unter seinem Zielkader liegt (nur Stempel `auslandLohn`).
      weltNeu = schattenNachruecken({
        welt: weltNeu,
        stamm: stammDerWelt(SCHATTEN_STAMM, weltNeu),
        freiePool: freieNach(gameState, weltNeu),
        saison,
        kennung: `${saison}:ende`,
        seed,
        bremse: schattenBremseFuer(gameState),
        buchung: auslandBuchungFuer(gameState),
        absagen: ergebnis.absagen,
      });
    }
    return weltNeu;
  }, { saisonende: true });
  // Nur wenn der Abschluss eben gerechnet hat (nie zweimal je Saison); erst NACH dem Zuruecklegen der vorgemerkten Spieler.
  let fertig = weltNeu;
  if (weltNeu.letzterAbschluss > welt.letzterAbschluss) {
    fertig = mitAuslandsKaderSicherung(gameState, weltNeu, "ende", saison);
    // AUSBAU (Stempel `geldVerteilung`): nach allen Transfers UND nach dem Saison-Kredit, also erst der Kader, dann die Zahlungsfaehigkeit, dann bauen.
    if (geldVerteilungAktivFuer(gameState)) fertig = auslandAusbauJahr(fertig, saison, schattenBremseFuer(gameState), saisonKreditAktivFuer(gameState) ? auslandsSaisonLuecken(gameState, fertig) : null, starsHaltenAktivFuer(gameState));
    // GM-WECHSEL (Stempel `auslandsGm`): wer ganz unten steht, trennt sich oft von seinem GM; der neue praegt ab der naechsten Saison.
    const tabelle = auslandsGmAktivFuer(gameState) ? gmTabelle(welt, saison, (id) => mwVon.get(id) ?? 0) : undefined;
    if (tabelle) fertig = { ...fertig, teams: wechsleAuslandsGms(fertig.teams, tabelle, saison, `auslands-gm:${resolveGmAssignmentSeedSalt(gameState)}`) };
  }
  return verbucheKlubDarlehen({ ...gameState, schattenWelt: fertig });
}

/** Spieler, die weder bei uns noch in der gegebenen Welt unter Vertrag stehen (der freie Pool nach dieser Welt). */
export function freieNach(gameState: Pick<GameState, "players" | "rosters"> & Partial<Pick<GameState, "seasonState">>, welt: SchattenWeltDaten): SpielerMw[] {
  // Auslandsspieler mit Einigung sind nicht frei, auch wenn die uebergebene Welt sie gerade nicht fuehrt.
  const ros = new Set([...gameState.rosters.map((r) => r.playerId), ...vorgemerkteAuslandSpieler(gameState), ...zugesagteSpieler(gameState)]);
  const sch = new Set(welt.teams.flatMap((t) => t.spieler.map((v) => v.p)));
  const weg = ruhestaendlerIds(gameState);
  return gameState.players.filter((p) => !ros.has(p.id) && !sch.has(p.id) && !weg.has(p.id) && p.id !== NULA_PLAYER_ID).map((p) => ({ id: p.id, mw: p.marketValue }));
}

/**
 * WELT SCHON BEIM SPIELSTART (Chris 20.12.): „Die Schattenligen duerfen nicht erst am Ende von Saison 1 beginnen.“ Direkt NACH dem Startdraft (KI und Mensch
 * fertig) und VOR dem ersten gebuchten Spieltag entsteht die Welt aus dem Pool, der nach dem Draft uebrig ist; sie pickt also nie vorher. Danach spielen die
 * Auslandsklubs Saison 1 mit (Vertraege laufen ab Saison 1, `angelegtNach` und `letzterAbschluss` sind 0, der Jahresabschluss kommt am Ende von Saison 1).
 * Rein und idempotent: ohne Stempel, mit Welt, mitten in der Saison oder bei laufendem Draft gibt es denselben Spielstand zurueck.
 */
export function legeSchattenWeltBeiStart(gameState: GameState): GameState {
  return mitLohnKlassen(gameState, () => legeSchattenWeltBeiStartRoh(gameState));
}

function legeSchattenWeltBeiStartRoh(gameState: GameState): GameState {
  if (gameState.schattenWelt || !gameState.seasonState || !gameState.season) return gameState;
  if (gameState.scenarioMeta?.gameMode !== "battle" || schattenWeltFuer(gameState) !== "neu") return gameState;
  if (parseSeasonNumber(gameState.season.id) !== 1) return gameState;
  if (gameState.seasonState.matchdayResults?.some((r) => r.seasonId === gameState.season.id)) return gameState;
  const draft = gameState.seasonState.ligaDraft;
  if (draft && draft.status !== "fertig") return gameState;
  if (gameState.seasonState.leagueSetupStatus === "in_progress") return gameState;
  const bezug = unserBestes6Von(gameState);
  if (bezug < MIN_BEZUG) return gameState;
  const ros = rosterIdsVon(gameState);
  const pool: SpielerMw[] = gameState.players.filter((p) => !ros.has(p.id) && p.id !== NULA_PLAYER_ID).map((p) => ({ id: p.id, mw: p.marketValue }));
  const seed = `schatten:${gameState.season.id}:${gameState.teams.length}`;
  const gms = neueAuslandsGms(gameState);
  const neueWelt = { ...erzeugeSchattenWelt({ stamm: SCHATTEN_STAMM, pool, unserBestes6: bezug, saison: 0, seed, gms, passung: baueSchattenPassung(gameState, gms), bremse: schattenBremseFuer(gameState), niveau: niveauVon(gameState), ligageld: ligageldAktiv(gameState), reichtum: auslandReichtumAktivFuer(gameState) }), ...ligageldMarke(gameState) };
  return { ...gameState, schattenWelt: mitAuslandsKaderSicherung(gameState, neueWelt, "start", 0) };
}
