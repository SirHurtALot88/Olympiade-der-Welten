/**
 * KI-NEBEL (21.11.): Die KI bewertet Spieler beim Kaufen, Draften und für ihre Merkliste nach dem, was SIE über den Spieler
 * weiß, nicht nach den wahren Werten. Chris, 21.11., wörtlich: „bei KI -> Option A! das wäre das Ziel oder es müsste zumindest
 * leicht verschleiert sein, weil es soll ja das Draften nicht kaputt machen, aber vllt werden die Werte dann etwas schwammig“.
 *
 * WISSENSSTUFE: dieselbe Quelle wie beim Menschen, `getEffectiveScoutingLevel` (Scouting-Büro des Teams + Sicherheit aus
 * `scoutIntelByTeamId` bzw. dem automatischen Aufdecken des Potenzials). Eigener Kader und Stufe 5 sind exakt; ist der Nebel
 * per Spielstand-Einstellung aus (`scenarioMeta.scoutingNebelAus`), ist alles exakt.
 *
 * UNSCHÄRFE: ein nicht exakt bekannter Wert wird nicht auf die Bereichsmitte gesetzt, sondern deterministisch verrauscht:
 *   Sicht = wahr + (gemeinsame Verzerrung des Spielers + Rauschen je Disziplin) x Stärke
 * mit Hash über (Saison, Team, Spieler, Attribut) — kein Zufall, dieselbe Saison liefert dieselbe Sicht, eine neue Saison
 * eine neue. Amplituden je Stufe wie in der Scouting-Anzeige des Marktes (`transfermarkt-scouting.ts`: unbekannt größer als
 * beobachtet). Das Ergebnis wird auf die Stufe geklemmt, die der Mensch auf dieser Stufe sieht (10er-Bereich unbekannt,
 * 5er-Bereich beobachtet), und zwar auf den Bereich, der den wahren Wert enthält: die KI weiß nie genauer als „Bereich“.
 * Das Potenzial wird ebenso verrauscht und auf die Spanne geklemmt, die der Mensch sieht (`getScoutingUncertainty`).
 *
 * ACHSEN: ohne Scouting-Spannen exakt (der Mensch sieht POW/SPE/MEN/SOC dort als Zahl, Chris 21.11.).
 *
 * SCOUTING-SPANNEN (Chris 22.12., mit Stempel `kiKlubWissen` UND `scoutSpannen`): dann sieht der Mensch fremde Disziplinen, Potenzial und
 * POW/SPE/MEN/SOC nur als Spanne. Die KI rechnet mit der MITTE genau dieser Spanne (`scout-spanne.ts`, dieselbe Saat = Team-Id, dasselbe
 * Attribut-Wissen) — nicht mehr und nicht weniger als ein Mensch an ihrer Stelle. Das Verrauschen oben gilt dann nicht.
 *
 * Schalter: `OLY_KI_NEBEL=0` = bisheriges Verhalten bit-identisch (wahre Werte). `OLY_KI_NEBEL_STAERKE` = Zahl >= 0, Vielfaches
 * der Amplituden (Standard `KI_NEBEL_STAERKE_STANDARD`). Doku und Messung: docs/design/ki-nebel-21-11.md.
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { getFacilityLevel, getTeamFacilityState } from "@/lib/facilities/facility-effects";
import { isScoutingNebelAus } from "@/lib/market/transfermarkt-nebel-einstellung";
import { getScoutingUncertainty } from "@/lib/progression/player-potential-service";
import { kiKlubWissenAktivFuer } from "@/lib/resolve/ki-klub-wissen";
import { scoutKraftAktivFuer } from "@/lib/resolve/scout-kraft";
import { scoutSpannenAktivFuer } from "@/lib/resolve/scout-spannen";
import { mitSpannenSaat, spielSpannenSaat } from "@/lib/resolve/spannen-saat";
import { scoutKraftBekannte, scoutKraftWissen } from "@/lib/scouting/scout-kraft";
import { SCOUT_ACHSEN_DISZIPLINEN, scoutAttributWissenFuer } from "@/lib/scouting/scout-sicht";
import { attributWissenFuerAnteil, scoutStufeAusWissen, spanneMitte, spielerSpannen, type AttributWissen, type SpannenAchse } from "@/lib/scouting/scout-spanne";
import { scoutDuellSicherheiten } from "@/lib/scouting/scout-duell-wissen";
import { scoutEhemaligenStufen, scoutRecordSicherheit, scoutWissenAktivFuer } from "@/lib/scouting/scout-wissen";
import { matrixStandFuer, type MatrixStand } from "@/lib/player-generator/matrix-stand";

/** Vielfaches der Scouting-Amplituden des Marktes. Begründung und Messung: docs/design/ki-nebel-21-11.md. */
export const KI_NEBEL_STAERKE_STANDARD = 1;

/** Gemeinsame Verzerrung je Stufe (wie `getSharedBiasAmplitude` der Marktanzeige). */
const GEMEINSAM_AMPLITUDE = [3.5, 2.5, 1.75, 1, 0.5, 0] as const;
/** Rauschen je Disziplin und Stufe (wie `getDisciplineNoiseAmplitude` der Marktanzeige). */
const DISZIPLIN_AMPLITUDE = [8, 6, 4.5, 3, 1.5, 0] as const;

export function kiNebelAktiv(): boolean {
  return process.env.OLY_KI_NEBEL !== "0";
}

export function kiNebelStaerke(): number {
  const roh = process.env.OLY_KI_NEBEL_STAERKE;
  if (roh == null || roh.trim() === "") return KI_NEBEL_STAERKE_STANDARD;
  const zahl = Number(roh);
  return Number.isFinite(zahl) && zahl >= 0 ? zahl : KI_NEBEL_STAERKE_STANDARD;
}

/** Breite des Bereichs, den der Mensch sieht: 10 unbekannt, 5 beobachtet, 1 gescoutet (wie `stufenBreite` des Marktes). */
export function kiNebelBreite(stufe: number): number {
  return stufe >= 5 ? 1 : stufe <= 0 ? 10 : 5;
}

function fnv(text: string, start = 2166136261): number {
  let hash = start >>> 0;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** Zweiter Hash-Schritt: mischt einen vorberechneten Spieler-Hash mit dem Hash des Attributs (Avalanche über murmur-Finale). */
function mische(spielerHash: number, attributHash: number): number {
  let h = (spielerHash ^ Math.imul(attributHash, 0x9e3779b1)) >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

/** Gleichverteilt in [-1, 1]. */
function einheit(hash: number): number {
  return (hash / 4294967296) * 2 - 1;
}

const ATTRIBUT_HASH = new Map<string, number>();
/** Hash eines Attributs (Disziplin-Id oder Sonderschluessel mit Praefix `:`), je Prozess einmal gerechnet. */
function attributHash(schluessel: string): number {
  let hash = ATTRIBUT_HASH.get(schluessel);
  if (hash === undefined) {
    hash = fnv(schluessel, 0x811c9dc5 ^ 0x1234567);
    ATTRIBUT_HASH.set(schluessel, hash);
  }
  return hash;
}
const HASH_GEMEINSAM = attributHash(":gemeinsam");
const HASH_POTENZIAL = attributHash(":potenzial");

export type KiSichtKontext = {
  teamId: string;
  saisonId: string;
  /** Saat des Spiels vor den Lage-Schluesseln (`mitSpannenSaat`); fehlt = keine. */
  spielSaat?: number | null;
  staerke: number;
  bueroStufe: number;
  eigeneIds: ReadonlySet<string>;
  sicherheitJeSpieler: ReadonlyMap<string, number>;
  potenzialSicherheit: ReadonlyMap<string, number>;
  /** Früher eigene Spieler: Wissensstufe (5 beim Abgang, dann verblassend), nur mit Stempel „neu“. */
  ehemaligeStufe: ReadonlyMap<string, number>;
  /** Scout-Kraft (22.12.): `sicherheitJeSpieler` ist das Wissen in Prozent und allein maßgeblich. */
  kraft?: boolean;
  /** Scouting-Spannen: die KI sieht Disziplinen, Potenzial und Achsen nur als Spanne wie der Mensch (`null`/fehlt = wie oben verrauscht). */
  spannen?: KiSpannenKontext | null;
};

export type KiSpannenKontext = {
  /** Lage-Saat der Spannen: dieselbe wie beim Menschen an der Stelle dieses Teams (Team-Id mit der Saat des Spiels). */
  saat: string;
  matrixStand: MatrixStand;
  achsenDisziplinen: Record<SpannenAchse, string[]>;
  /** Attribut-Wissen des Teams ueber den Spieler (dieselbe Quelle wie beim Menschen) und ein Schluessel dafuer (Zwischenspeicher). */
  wissen: (playerId: string) => { wissen: () => AttributWissen; schluessel: string };
};

function baueKiSpannen(gameState: GameState, teamId: string, kraftProzent: ReadonlyMap<string, number> | null): KiSpannenKontext | null {
  if (!kiKlubWissenAktivFuer(gameState) || !scoutSpannenAktivFuer(gameState)) return null;
  const achsenDisziplinen = Object.fromEntries(
    (Object.entries(SCOUT_ACHSEN_DISZIPLINEN) as Array<[SpannenAchse, string]>).map(([achse, kategorie]) => [achse, gameState.disciplines.filter((d) => d.category === kategorie).map((d) => d.id)]),
  ) as Record<SpannenAchse, string[]>;
  const saat = mitSpannenSaat(gameState, teamId);
  return {
    saat,
    achsenDisziplinen,
    matrixStand: matrixStandFuer(gameState),
    wissen(playerId) {
      if (!kraftProzent) {
        const wissen = scoutAttributWissenFuer(gameState, teamId, playerId);
        return { wissen: () => wissen, schluessel: Object.entries(wissen).join(";") };
      }
      const prozent = kraftProzent.get(playerId) ?? 0;
      if (!(prozent > 0)) return { wissen: () => ({}), schluessel: "0" };
      const folge = scoutKraftWissen(gameState, teamId, playerId).folge;
      // Die Attribute erst bei einem Fehlschlag im Zwischenspeicher ausrechnen: der Schlüssel reicht zum Nachschlagen.
      return { wissen: () => attributWissenFuerAnteil(prozent, playerId, saat, [], folge), schluessel: `${prozent}|${folge.join(",")}` };
    },
  };
}

/**
 * Baut den Wissensstand eines Teams EINMAL je Plan (statt `getEffectiveScoutingLevel` je Kandidat zu rufen, das jedes Mal Kader und
 * Records durchsucht). Liefert `null`, wenn der Nebel für die KI aus ist (Schalter oder Spielstand-Einstellung).
 */
export function baueKiSichtKontext(gameState: GameState, teamId: string): KiSichtKontext | null {
  if (!kiNebelAktiv() || isScoutingNebelAus(gameState)) return null;
  const staerke = kiNebelStaerke();
  if (staerke <= 0) return null;
  const saisonId = gameState.season.id;
  const eigeneIds = new Set<string>();
  for (const eintrag of gameState.rosters ?? []) if (eintrag.teamId === teamId) eigeneIds.add(eintrag.playerId);
  // SCOUT-KRAFT (22.12.): dasselbe Wissen wie beim Menschen; Büro, Records und Zeit-Aufdeckung zählen dann nicht.
  const kraft = scoutKraftAktivFuer(gameState);
  if (kraft) {
    const bekannt = scoutKraftBekannte(gameState, teamId);
    return { teamId, saisonId, spielSaat: spielSpannenSaat(gameState), staerke, bueroStufe: 0, eigeneIds, sicherheitJeSpieler: bekannt, potenzialSicherheit: new Map(), ehemaligeStufe: new Map(), kraft: true, spannen: baueKiSpannen(gameState, teamId, bekannt) };
  }
  const sicherheitJeSpieler = new Map<string, number>();
  const wissenAktiv = scoutWissenAktivFuer(gameState);
  for (const eintrag of gameState.seasonState?.scoutIntelByTeamId?.[teamId] ?? []) {
    // Wissen für alle Gesichteten (14.12.): Aufträge-Records verblassen und gelten über die Saisongrenze (nur mit Stempel „neu“).
    const sicherheit = scoutRecordSicherheit(gameState, eintrag, wissenAktiv);
    if (sicherheit > (sicherheitJeSpieler.get(eintrag.playerId) ?? -1)) sicherheitJeSpieler.set(eintrag.playerId, sicherheit);
  }
  // KENNENLERNEN IM DUELL (21.12.): die eingesetzten Spieler der Gegner (nur mit Stempel); das Größere zählt.
  for (const [playerId, sicherheit] of scoutDuellSicherheiten(gameState, teamId)) {
    if (sicherheit > (sicherheitJeSpieler.get(playerId) ?? -1)) sicherheitJeSpieler.set(playerId, sicherheit);
  }
  const potenzialSicherheit = new Map<string, number>();
  for (const eintrag of gameState.playerPotential ?? []) potenzialSicherheit.set(eintrag.playerId, eintrag.confidence ?? 0);
  return {
    teamId,
    saisonId,
    spielSaat: spielSpannenSaat(gameState),
    staerke,
    bueroStufe: getFacilityLevel(getTeamFacilityState(gameState, teamId), "scouting_office"),
    eigeneIds,
    sicherheitJeSpieler,
    potenzialSicherheit,
    ehemaligeStufe: scoutEhemaligenStufen(gameState, teamId, wissenAktiv),
    spannen: baueKiSpannen(gameState, teamId, null),
  };
}

/** Wissensstufe 0..5 — dieselbe Rechnung wie `getEffectiveScoutingLevel`, nur mit vorberechneten Nachschlagetabellen. */
export function kiWissensStufe(kontext: KiSichtKontext, playerId: string): number {
  if (kontext.eigeneIds.has(playerId)) return 5;
  if (kontext.kraft) return scoutStufeAusWissen(kontext.sicherheitJeSpieler.get(playerId) ?? 0);
  const sicherheit = Math.max(kontext.sicherheitJeSpieler.get(playerId) ?? 0, Math.min(100, Math.max(0, kontext.potenzialSicherheit.get(playerId) ?? 0)));
  return Math.min(5, Math.max(0, kontext.bueroStufe + Math.floor(sicherheit / 25), kontext.ehemaligeStufe.get(playerId) ?? 0));
}

function verrausche(
  wahr: number,
  stufe: number,
  staerke: number,
  gemeinsam: number,
  spielerHash: number,
  schluessel: string,
  breite: number,
  gemeinsamAmplitude: number,
  disziplinAmplitude: number,
): number {
  const roh = wahr + (gemeinsam * gemeinsamAmplitude + einheit(mische(spielerHash, attributHash(schluessel))) * disziplinAmplitude) * staerke;
  // Auf den Bereich geklemmt, der den wahren Wert enthaelt (10er / 5er), nie ueber die Skala hinaus.
  const von = Math.floor(wahr / breite) * breite;
  const bis = Math.min(100, von + breite - 1);
  return Math.round(Math.min(bis, Math.max(von, roh)));
}

const SICHT_CACHE = new WeakMap<object, Map<string, { summe: number; sicht: Record<string, number> }>>();

export type KiSpielerSicht = {
  disciplineRatings: Record<string, number>;
  potential: number | null;
  /** Wissensstufe 0..5, mit der die Sicht gebaut wurde (Tests, Messung). */
  stufe: number;
  /** POW/SPE/MEN/SOC, nur wenn der Mensch sie als Spanne sieht (sonst gelten die echten Zahlen). */
  achsen?: Partial<Record<SpannenAchse, number>>;
};

type SpannenSicht = { summe: number; sicht: Record<string, number>; potential: number | null; achsen: Partial<Record<SpannenAchse, number>> };
const SPANNEN_CACHE = new WeakMap<object, Map<string, SpannenSicht>>();

/** Die Mitte der Spannen, die ein Mensch an der Stelle dieses Teams saehe. */
function kiSichtAusSpannen(
  kontext: KiSichtKontext,
  spannen: KiSpannenKontext,
  player: Pick<Player, "id" | "disciplineRatings" | "currentDisciplineValues" | "coreStats">,
  wahresPotenzial: number | null,
): Omit<KiSpielerSicht, "stufe"> {
  const wahr = player.disciplineRatings ?? {};
  const { wissen, schluessel: wissensSchluessel } = spannen.wissen(player.id);
  const schluessel = `${spannen.saat}|${wissensSchluessel}|${wahresPotenzial ?? ""}`;
  let summe = 0;
  for (const id in wahr) summe += player.currentDisciplineValues?.[id] ?? wahr[id] ?? 0;
  for (const achse in spannen.achsenDisziplinen) summe += 7 * (player.coreStats?.[achse as SpannenAchse] ?? 0);
  let jeSchluessel = SPANNEN_CACHE.get(wahr);
  const treffer = jeSchluessel?.get(schluessel);
  if (treffer && treffer.summe === summe) return { disciplineRatings: treffer.sicht, potential: treffer.potential, achsen: treffer.achsen };
  const disziplinen: Record<string, number | null> = {};
  for (const id in wahr) disziplinen[id] = player.currentDisciplineValues?.[id] ?? wahr[id] ?? null;
  const achsenWerte: Partial<Record<SpannenAchse, { wert: number | null; disziplinIds: string[] }>> = {};
  for (const achse in spannen.achsenDisziplinen) {
    const name = achse as SpannenAchse;
    achsenWerte[name] = { wert: player.coreStats?.[name] ?? null, disziplinIds: spannen.achsenDisziplinen[name] };
  }
  const roh = spielerSpannen({
    playerId: player.id,
    saat: spannen.saat,
    wissen: wissen(),
    ohneOvr: true,
    matrixStand: spannen.matrixStand,
    disziplinen,
    potenzial: wahresPotenzial != null && wahresPotenzial > 0 ? wahresPotenzial : null,
    achsen: achsenWerte,
  });
  const sicht: Record<string, number> = {};
  for (const id in wahr) sicht[id] = roh.disziplinen[id] ? Math.round(spanneMitte(roh.disziplinen[id]!)) : (wahr[id] as number);
  const potential = roh.potenzial ? Math.round(Math.min(99, Math.max(35, spanneMitte(roh.potenzial)))) : wahresPotenzial;
  const achsen: Partial<Record<SpannenAchse, number>> = {};
  for (const achse in roh.achsen) achsen[achse as SpannenAchse] = Math.round(spanneMitte(roh.achsen[achse as SpannenAchse]!));
  if (!jeSchluessel) SPANNEN_CACHE.set(wahr, (jeSchluessel = new Map()));
  jeSchluessel.set(schluessel, { summe, sicht, potential, achsen });
  return { disciplineRatings: sicht, potential, achsen };
}

/**
 * Die Sicht des Teams auf einen Spieler. Eigene Spieler und Stufe 5 liefern die wahren Werte (dasselbe Objekt, keine Kopie);
 * sonst verrauschte Disziplinwerte und ein verrauschtes Potenzial.
 */
export function kiSichtAufSpieler(
  kontext: KiSichtKontext,
  player: Pick<Player, "id" | "disciplineRatings"> & Partial<Pick<Player, "currentDisciplineValues" | "coreStats">>,
  wahresPotenzial: number | null,
): KiSpielerSicht {
  const stufe = kiWissensStufe(kontext, player.id);
  const wahr = player.disciplineRatings ?? {};
  // Spannen vor der Stufe: dort deckt das Buero keine Attribute auf, „Stufe 5“ allein macht also nichts exakt.
  if (kontext.spannen && !kontext.eigeneIds.has(player.id)) {
    return { ...kiSichtAusSpannen(kontext, kontext.spannen, player as Parameters<typeof kiSichtAusSpannen>[2], wahresPotenzial), stufe };
  }
  if (stufe >= 5) return { disciplineRatings: wahr, potential: wahresPotenzial, stufe };
  const lageSchluessel = `${kontext.spielSaat ?? ""}|${kontext.saisonId}|${kontext.teamId}`;
  // Ohne Saat bitgleich wie vorher.
  const spielerHash = fnv(kontext.spielSaat == null ? `${kontext.saisonId}|${kontext.teamId}|${player.id}` : `${lageSchluessel}|${player.id}`);
  // Zwischenspeicher je Disziplin-Objekt des Spielers: der Draft baut den Rahmen je Pick neu, die Sicht bliebe dieselbe.
  const schluessel = `${lageSchluessel}|${stufe}|${kontext.staerke}`;
  let jeSchluessel = SICHT_CACHE.get(wahr);
  // Pruefsumme der wahren Werte: wurde das Objekt veraendert, gilt der Eintrag nicht mehr.
  let summe = 0;
  for (const id in wahr) summe += wahr[id] ?? 0;
  const treffer = jeSchluessel?.get(schluessel);
  let sicht: Record<string, number>;
  if (treffer && treffer.summe === summe) {
    sicht = treffer.sicht;
  } else {
    const gemeinsam = einheit(mische(spielerHash, HASH_GEMEINSAM));
    const breite = kiNebelBreite(stufe);
    const gemeinsamAmplitude = GEMEINSAM_AMPLITUDE[stufe] ?? 3.5;
    const disziplinAmplitude = DISZIPLIN_AMPLITUDE[stufe] ?? 8;
    sicht = {};
    for (const disziplinId in wahr) {
      const wert = wahr[disziplinId];
      sicht[disziplinId] =
        typeof wert === "number" && Number.isFinite(wert)
          ? verrausche(wert, stufe, kontext.staerke, gemeinsam, spielerHash, disziplinId, breite, gemeinsamAmplitude, disziplinAmplitude)
          : (wert as number);
    }
    if (!jeSchluessel) {
      jeSchluessel = new Map();
      SICHT_CACHE.set(wahr, jeSchluessel);
    }
    jeSchluessel.set(schluessel, { summe, sicht });
  }
  let potential = wahresPotenzial;
  if (typeof potential === "number" && Number.isFinite(potential) && potential > 0) {
    const spanne = getScoutingUncertainty(stufe);
    const abweichung = einheit(mische(spielerHash, HASH_POTENZIAL)) * spanne * kontext.staerke;
    // Spanne, die der Mensch sieht: wahr +- Unsicherheit (35..99), nie darueber hinaus.
    const grenze = Math.min(spanne, Math.abs(abweichung));
    potential = Math.round(Math.min(99, Math.max(35, potential + Math.sign(abweichung) * grenze)));
  }
  return { disciplineRatings: sicht, potential, stufe };
}
