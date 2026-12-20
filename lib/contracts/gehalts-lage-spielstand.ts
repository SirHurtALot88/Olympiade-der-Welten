/**
 * GEHALT AUS DER LAGE, Anbindung an den Spielstand (Scheiben G0/G1, 19.12., Doku `docs/regeln/gehalts-modell.md`).
 *
 * Holt aus dem Spielstand, was die reinen Rechenstellen (`gehalts-lage.ts`) brauchen, und antwortet NUR, wenn der Stempel `gehaltsModell` auf „lage“ steht
 * UND der Oberschalter `OLY_VERHANDLUNG=neu` gilt (`gehaltsModellAktivFuer`); sonst `null`. Bis Scheibe G3 ruft niemand im Spiel diese Funktionen
 * (nur `scripts/gehalts-lage-tabelle.ts`): das Spiel aendert sich nicht.
 *
 * Platzhalter, die spaetere Scheiben ersetzen (jeweils im Ergebnis ehrlich ausgewiesen, nicht erfunden):
 *  - Ruf-Abstand: Kaderstaerke-Rang des Teams (Ø Marktwert der besten 6) minus Marktwert-Rang des Spielers, bis die Ruf-Skala (R1b) steht.
 *  - Verlauf: Marktwert der Vorsaison und Bestwert der letzten drei Saisons werden noch nicht gemerkt (G1b); in Saison 1 gibt es sie ohnehin nicht.
 *  - Interessenten und Standzeit: 0 (V4-Zaehler und „ohne Angebot seit“ kommen mit G4); Alter: leer in den Spielerdaten.
 */
import type { GameState, Player, RosterEntry } from "@/lib/data/olyDataTypes";
import { gehaltskurvePerzentil } from "@/lib/contracts/gehaltskurve";
import {
  baueGehaltsLeiter,
  forderungFuerTeam,
  gehaltsLueckeFuer,
  marktgehaltFuer,
  type ForderungErgebnis,
  type GehaltsLeiter,
  type GehaltsLueckeStufe,
  type GehaltsPersoenlichkeit,
  type MarktgehaltErgebnis,
} from "@/lib/contracts/gehalts-lage";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { persoenlichkeitVon } from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { gehaltsModellAktivFuer } from "@/lib/resolve/gehalts-modell";

type Zustand = Pick<GameState, "players" | "rosters" | "teams" | "season" | "seasonState" | "scenarioMeta">;

type Kontext = {
  leiter: GehaltsLeiter;
  marktwerte: number[];
  marktwertJeId: Map<string, number>;
  /** Teams nach Kaderstaerke (Ø Marktwert der besten 6), Perzentil 0 bis 1. */
  teamRang: Map<string, number>;
  /** Marktwerte der Kader je Team, absteigend. */
  kaderMarktwerte: Map<string, number[]>;
  /** Das staerkste Team (Vergleich fuer die Einsatzzeit). */
  staerkstesTeamId: string | null;
};

const kontextCache = new WeakMap<object, { rosters: unknown; kontext: Kontext }>();

function kontextFuer(gameState: Zustand): Kontext {
  const liste = gameState.players ?? [];
  const rosters = gameState.rosters ?? [];
  const gemerkt = kontextCache.get(liste);
  if (gemerkt && gemerkt.rosters === rosters) return gemerkt.kontext;
  const marktwertJeId = new Map<string, number>();
  const gehaltJeId = new Map<string, number>();
  for (const player of liste) {
    const w = resolvePlayerEconomyContract({ player });
    marktwertJeId.set(player.id, w.marketValue ?? Number.NaN);
    gehaltJeId.set(player.id, w.salary ?? Number.NaN);
  }
  const eintrag = (id: string) => ({ marktwert: marktwertJeId.get(id) ?? Number.NaN, gehalt: gehaltJeId.get(id) ?? Number.NaN });
  const leiter = baueGehaltsLeiter(
    liste.map((p) => eintrag(p.id)),
    rosters.map((r) => eintrag(r.playerId)),
  );
  const marktwerte = [...marktwertJeId.values()].filter((x) => Number.isFinite(x) && x > 0).sort((a, b) => a - b);
  const kaderMarktwerte = new Map<string, number[]>();
  for (const r of rosters) {
    const mw = marktwertJeId.get(r.playerId);
    if (mw == null || !Number.isFinite(mw)) continue;
    const kader = kaderMarktwerte.get(r.teamId) ?? [];
    kader.push(mw);
    kaderMarktwerte.set(r.teamId, kader);
  }
  const staerke = [...kaderMarktwerte.entries()].map(([teamId, mws]) => {
    mws.sort((a, b) => b - a);
    const beste = mws.slice(0, 6);
    return [teamId, beste.reduce((s, x) => s + x, 0) / Math.max(1, beste.length)] as const;
  });
  const staerkeSortiert = staerke.map(([, s]) => s).sort((a, b) => a - b);
  const teamRang = new Map(staerke.map(([teamId, s]) => [teamId, gehaltskurvePerzentil(staerkeSortiert, s)] as const));
  const staerkstesTeamId = [...teamRang.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  const kontext = { leiter, marktwerte, marktwertJeId, teamRang, kaderMarktwerte, staerkstesTeamId };
  kontextCache.set(liste, { rosters, kontext });
  return kontext;
}

/** Die Gehaltsleiter dieses Spielstands (ungefroren; G3 friert sie zum Saisonbeginn ein). */
export function gehaltsLeiterFuer(gameState: Zustand): GehaltsLeiter {
  return kontextFuer(gameState).leiter;
}

/** Kaderstaerke-Perzentil des Teams (Ø Marktwert der besten 6 gegen alle Teams); 0,5 ohne Kader. */
export function teamStaerkePerzentil(gameState: Zustand, teamId: string): number {
  return kontextFuer(gameState).teamRang.get(teamId) ?? 0.5;
}

/** Rang-Perzentil (0 bis 1) eines Marktwerts unter allen Spielern der Liste (der „Anspruch“ des Spielers, Gehaltsmarkt). */
export function spielerRangPerzentil(gameState: Zustand, marktwert: number): number {
  return gehaltskurvePerzentil(kontextFuer(gameState).marktwerte, marktwert);
}

const saisonNummer = (id: string | null | undefined) => {
  const m = /(\d+)\s*$/.exec(id ?? "");
  return m ? Number(m[1]) : null;
};

export function gehaltsPersoenlichkeitVon(player: Player): GehaltsPersoenlichkeit {
  const w = persoenlichkeitVon(player).werte;
  return { EHR: w.EHR, LOY: w.LOY, RAM: w.RAM, TEA: w.TEA };
}

export type GehaltsLageOptionen = {
  /** Leistungs-Faktor im Marktwert-Bracket (0,65 bis 1,65), z. B. aus `bracketLeistungsFaktor`; fehlt = 1. */
  leistungsFaktor?: number | null;
  marktwertVorsaison?: number | null;
  marktwertBestwert3?: number | null;
  interessenten?: number;
  marktRundenOhneAngebot?: number;
  gegenangebot?: number | null;
  restgehaltBezahlt?: boolean;
  unzufrieden?: boolean;
  /** Bisheriges Gehalt, wenn der Spieler keinen Kadereintrag mehr hat (Vereinsloser). */
  altesGehalt?: number | null;
};

export type GehaltsLageErgebnis = {
  markt: MarktgehaltErgebnis;
  forderung: ForderungErgebnis;
  marktwert: number;
  altesGehalt: number | null;
  /** Nur gesetzt, wenn das Team der aktuelle Verein ist (eigenerVerein). */
  luecke: { luecke: number; stufe: GehaltsLueckeStufe } | null;
  rufAbstand: number;
  spielzeitRang: number;
};

/**
 * DIE EINE RECHENSTELLE: Marktgehalt und Forderung dieses Spielers an dieses Team. `null`, solange der Stempel `gehaltsModell` alt ist (Standard)
 * oder der Oberschalter `OLY_VERHANDLUNG=neu` fehlt.
 */
export function gehaltsLageFuer(
  gameState: Zustand,
  player: Player,
  teamId: string,
  optionen: GehaltsLageOptionen = {},
  rosterEntry?: RosterEntry | null,
): GehaltsLageErgebnis | null {
  if (!gehaltsModellAktivFuer(gameState)) return null;
  const kontext = kontextFuer(gameState);
  const marktwert = kontext.marktwertJeId.get(player.id) ?? resolvePlayerEconomyContract({ player }).marketValue ?? Number.NaN;
  if (!Number.isFinite(marktwert) || marktwert <= 0) return null;
  const eintrag = rosterEntry ?? (gameState.rosters ?? []).find((r) => r.playerId === player.id) ?? null;
  const alterRoh = (player as { age?: number | null }).age;
  const alter = typeof alterRoh === "number" && Number.isFinite(alterRoh) ? alterRoh : null;
  const markt = marktgehaltFuer(kontext.leiter, {
    marktwert,
    leistungsFaktor: optionen.leistungsFaktor ?? null,
    marktwertVorsaison: optionen.marktwertVorsaison ?? null,
    alter,
  });
  const eigenerVerein = eintrag?.teamId === teamId;
  const spielerRang = gehaltskurvePerzentil(kontext.marktwerte, marktwert);
  const rufAbstand = (kontext.teamRang.get(teamId) ?? 0.5) - spielerRang;
  const kader = kontext.kaderMarktwerte.get(teamId) ?? [];
  const spielzeitRang = kader.filter((x) => x > marktwert).length + 1;
  const spitzenKader = kontext.staerkstesTeamId ? kontext.kaderMarktwerte.get(kontext.staerkstesTeamId) : undefined;
  const referenzRang = spitzenKader ? spitzenKader.filter((x) => x > marktwert).length + 1 : null;
  const alt = optionen.altesGehalt ?? (eintrag ? (eintrag.negotiatedAnnualSalary ?? eintrag.salary ?? null) : null);
  const saisons = eigenerVerein && eintrag ? Math.max(0, (saisonNummer(gameState.season?.id) ?? 0) - (saisonNummer(eintrag.joinedSeasonId) ?? 0)) : 0;
  const persoenlichkeit = gehaltsPersoenlichkeitVon(player);
  const forderung = forderungFuerTeam({
    marktgehalt: markt.marktgehalt,
    marktwert,
    altesGehalt: alt,
    restgehaltBezahlt: optionen.restgehaltBezahlt,
    persoenlichkeit,
    alter,
    marktwertBestwert3: optionen.marktwertBestwert3 ?? null,
    team: { rufAbstand, spielzeitRang, referenzRang, eigenerVerein, saisonsImVerein: saisons, unzufrieden: optionen.unzufrieden },
    interessenten: optionen.interessenten,
    marktRundenOhneAngebot: optionen.marktRundenOhneAngebot,
    gegenangebot: optionen.gegenangebot ?? null,
  });
  const luecke = eigenerVerein && alt != null && alt > 0 ? gehaltsLueckeFuer(forderung.forderung, alt, persoenlichkeit) : null;
  return { markt, forderung, marktwert, altesGehalt: alt, luecke, rufAbstand, spielzeitRang };
}
