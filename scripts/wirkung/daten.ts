/**
 * WIRKUNGS-TRACKING, DATEN (Chris, 1.1.: „1-9 fürs tracking hinzufügen, momentan lieber zu viel als zu wenig“).
 *
 * Liest alles, was ein Spielstand ueber alle Saisons noch weiss (Rueckblicke, Saison-Chronik, Buecher), in eine schlanke Form.
 * Was der Stand vergisst, haelt der Messlauf je Spieltag und Saisonende im Mitschrieb fest (`mitschrieb.ts`). Nur lesend.
 */
import Database from "better-sqlite3";

import type { GameState } from "@/lib/data/olyDataTypes";
import { leseSaisonChronik } from "@/lib/persistence/saison-chronik";

import { ATTRIBUTE } from "../saisonlauf-bericht";

type Obj = Record<string, any>;
export const saisonNr = (id: unknown): number => Number(/(\d+)\s*$/.exec(String(id ?? ""))?.[1] ?? Number.NaN);

export type Spieler = {
  teamId: string | null;
  /** Mittlere Eignung der drei besten Disziplinen. `rating` im Spielstand aendert sich nicht, taugt also nicht fuer Zuwachs. */
  klasse: number;
  marktwert: number;
  gehalt: number;
  potenzial: number | null;
  attribute: number;
  eignung: Record<string, number>;
  leben: number;
};

export type Leistung = {
  playerId: string;
  teamId: string;
  einsaetze: number;
  punkte: number;
  marktwert: number;
  gehalt: number;
  rolle: string | null;
  disziplinen: Array<{ id: string; einsaetze: number; punkte: number; wertung: number }>;
};

export type Tabellenzeile = {
  teamId: string;
  rang: number;
  liga: string;
  punkte: number;
  kaderwert: number;
  gehalt: number;
  kasse: number;
};

export type Auftritt = { spieltag: string; teamId: string; playerId: string; disziplin: string; seite: string; basis: number; /** Wertung VOR der Simulation (`finalPlayerScore`), nicht die Arena-Leistung. */ wert: number; /** Gebuchte Spielerpunkte. */ punkte: number; kapitaen: number };

export type Saison = {
  nr: number;
  id: string;
  spieler: Map<string, Spieler>;
  leistungen: Leistung[];
  tabelle: Tabellenzeile[];
  /** Wirtschaftsfaktor (Gehaltsfaktor) der Saison; `null`, wenn nicht abgelegt. */
  faktor: number | null;
  gm: Array<{ teamId: string; gmId: string; vertrauen: number | null }>;
  auftritte: Auftritt[];
  verletzungen: Array<{ playerId: string; teamId: string; spieltage: number; schwere: string }>;
};

export type WirkungDaten = {
  saisons: Saison[];
  transfers: Obj[];
  finanzen: Obj[];
  vertraege: Obj[];
  gescheitert: Obj[];
  ziele: Obj[];
  managerWechsel: Obj[];
  leihen: Obj[];
  gebaeude: Obj[];
  apron: Obj[];
  praemien: Obj[];
  scoutFunde: Array<{ teamId: string; playerId: string }>;
  beziehungen: Record<string, Record<string, { laufend: number }>>;
  auslandVerlauf: Obj[];
  /** Attributsumme der Obergrenzen (heutiger Stand des Potenzials). */
  decke: Map<string, number>;
  /** Alter in Saison `nr`; `null` ohne Lebenslauf oder nach Wiedergeburt. */
  alter: (playerId: string, nr: number, leben: number) => number | null;
};

const liste = (x: unknown): Obj[] => (Array.isArray(x) ? (x as Obj[]) : []);
const zahl = (x: unknown): number => (Number.isFinite(Number(x)) ? Number(x) : 0);

export function spielerAusChronik(z: Obj): Spieler {
  return {
    teamId: z.teamId ?? null,
    klasse: Object.values((z.disciplineRatings ?? {}) as Record<string, number>).map(zahl).sort((a, b) => b - a).slice(0, 3).reduce((a, b) => a + b, 0) / 3,
    marktwert: zahl(z.marketValue),
    gehalt: zahl(z.salary),
    potenzial: z.potenzial == null ? null : Number(z.potenzial),
    attribute: ATTRIBUTE.reduce((a, k) => a + zahl(z.attribute?.[k]), 0),
    eignung: z.disciplineRatings ?? {},
    leben: z.leben ?? 1,
  };
}

/** `chronik(art, saison)` liefert die abgelegten Zeilen; die Datenbank bleibt aussen vor, damit Tests ohne sie laufen. */
export function baueDaten(g: GameState, chronik: (art: string, seasonId: string) => Obj[]): WirkungDaten {
  const ss = g.seasonState as unknown as Obj;
  const rueckblicke = liste(ss.seasonSnapshots)
    .filter((s) => s.status !== "dry_run")
    .sort((a, b) => saisonNr(a.seasonId) - saisonNr(b.seasonId));

  const saisons: Saison[] = rueckblicke.map((s) => {
    const id = String(s.seasonId);
    return {
      nr: saisonNr(id),
      id,
      spieler: new Map(chronik("spieler", id).map((z) => [z.playerId as string, spielerAusChronik(z)])),
      leistungen: liste(s.playerPerformances).map((p) => ({
        playerId: p.playerId,
        teamId: p.teamId,
        einsaetze: zahl(p.appearances),
        punkte: zahl(p.totalPoints),
        marktwert: zahl(p.marketValue),
        gehalt: zahl(p.salary),
        rolle: p.promisedRole ?? null,
        disziplinen: liste(p.disciplineBreakdown).map((d) => ({ id: d.disciplineId, einsaetze: zahl(d.appearances), punkte: zahl(d.averageContribution), wertung: zahl(d.averageFinalScore) })),
      })),
      tabelle: liste(s.finalStandings).map((t) => ({
        teamId: t.teamId,
        rang: zahl(t.rank),
        liga: t.leagueTier ?? "?",
        punkte: zahl(t.points),
        kaderwert: zahl(t.marketValueSeasonEnd ?? t.marketValueEnd),
        gehalt: zahl(t.salarySeasonEnd ?? t.salaryEnd),
        kasse: zahl(t.cashSeasonEnd ?? t.cashEnd),
      })),
      gm: liste(s.gmAssignments).map((x) => ({ teamId: x.teamId, gmId: x.gmId, vertrauen: x.boardConfidenceValue ?? null })),
      faktor: chronik("wirtschaftsfaktoren", id).find((f) => f.seasonId === id && f.horizonIndex === 0)?.factor ?? null,
      auftritte: chronik("auftritte", id).map((a) => ({
        spieltag: String(a.matchdayResultId ?? "").split("__").at(-1) ?? "",
        teamId: a.teamId,
        playerId: a.playerId,
        disziplin: a.disciplineId,
        seite: a.disciplineSide,
        basis: zahl(a.baseValue),
        wert: zahl(a.finalPlayerScore),
        punkte: zahl(a.scoreContribution),
        kapitaen: zahl(a.wertTeile?.c),
      })),
      verletzungen: chronik("belastung", id)
        .filter((v) => v.result === "injured")
        .map((v) => ({ playerId: v.playerId, teamId: v.teamId, spieltage: zahl(v.unavailableForMatchdays), schwere: v.schwere ?? "?" })),
    };
  });

  const leihen = [...saisons.flatMap((s) => chronik("leihverlauf", s.id)), ...liste(ss.leihBuch?.verlauf)];
  const eindeutig = new Map(leihen.map((l) => [`${l.seasonId}|${l.playerId}|${l.ausleiherTeamId}`, l]));
  const leben = new Map(liste((g as unknown as Obj).playerLifecycle).map((l) => [l.playerId as string, l]));

  return {
    saisons,
    transfers: g.transferHistory as unknown as Obj[],
    finanzen: liste(ss.spieltagFinanzen),
    vertraege: liste(ss.contractEvents),
    gescheitert: liste(ss.gescheiterteVerlaengerungen),
    ziele: liste(ss.teamSeasonObjectives),
    managerWechsel: liste(ss.managerWechsel),
    leihen: [...eindeutig.values()],
    gebaeude: liste(ss.facilityEvents),
    apron: liste(ss.apronSettlementLogs),
    praemien: liste(ss.objectiveRewardApplyLogs),
    scoutFunde: Object.entries((ss.scoutAuftraegeByTeamId ?? {}) as Record<string, Obj>).flatMap(([teamId, z]) =>
      liste(z.auftraege).flatMap((a) => liste(a.funde).map((f) => ({ teamId, playerId: String(f.playerId) }))),
    ),
    beziehungen: ss.spielerBeziehungen?.von ?? {},
    auslandVerlauf: liste((g as unknown as Obj).schattenWelt?.verlauf),
    decke: new Map(
      liste((g as unknown as Obj).playerPotential)
        .filter((p) => p.hiddenAttributeCeiling)
        .map((p) => [p.playerId as string, ATTRIBUTE.reduce((a, k) => a + zahl(p.hiddenAttributeCeiling[k]), 0)]),
    ),
    alter: (playerId, nr, l) => {
      const e = leben.get(playerId);
      return !e || (e.leben ?? 1) !== l ? null : zahl(e.alterBasis) + nr - zahl(e.basisSaison);
    },
  };
}

/** Daten zu einem schon geladenen Stand; die Chronik kommt aus derselben Datenbank-Datei. */
export function datenAusStand(g: GameState, dbPfad: string, saveId: string): WirkungDaten {
  const db = new Database(dbPfad, { readonly: true });
  try {
    return baueDaten(g, (art, seasonId) => leseSaisonChronik(db, saveId, { art, seasonId }).saisons[0]?.zeilen ?? []);
  } finally {
    db.close();
  }
}

/** Aus einer Datenbank-Datei. `saveId` leer = der zuletzt geaenderte Stand. */
export async function ladeStand(dbPfad: string, saveId?: string): Promise<{ stand: GameState; saveId: string }> {
  process.env.OLY_APP_SQLITE_PATH = dbPfad;
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const db = new Database(dbPfad, { readonly: true });
  const id = saveId ?? (db.prepare("SELECT save_id FROM saves ORDER BY updated_at DESC LIMIT 1").get() as { save_id: string }).save_id;
  db.close();
  const save = createPersistenceService().getSaveById(id);
  if (!save) throw new Error(`Spielstand ${id} nicht gefunden in ${dbPfad}`);
  return { stand: save.gameState, saveId: id };
}
