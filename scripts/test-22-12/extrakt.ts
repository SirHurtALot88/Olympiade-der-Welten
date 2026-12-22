/**
 * AUSZUG JE STAND für `auswertung.ts` (Testläufe 22.12.): lädt EINEN Spielstand (eigener Prozess, weil die Datenbank je Prozess feststeht) und schreibt alles,
 * was die Auswertung braucht, als JSON. Nur lesend im Spiel-Sinn: geladen wird eine entpackte Wegwerf-Kopie.
 *
 * Aufruf (macht `auswertung.ts` selbst): `OLY_APP_SQLITE_PATH=<kopie> npx tsx scripts/test-22-12/extrakt.ts --nach <datei.json> [--save <id>]`
 */
import fs from "node:fs";
import zlib from "node:zlib";

import Database from "better-sqlite3";

import type { GameState } from "@/lib/data/olyDataTypes";

process.env.OLY_LIGA_FORMAT ??= "40";
process.env.OLY_AUTO_EXPORT_SAVES = "0";
process.env.OLY_AUTO_EXPORT_PUSH = "0";

const ATTRIBUTE = ["power", "health", "stamina", "intelligence", "awareness", "determination", "speed", "dexterity", "charisma", "will", "spirit", "torment"] as const;

const args = process.argv.slice(2);
const opt = (name: string): string | null => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1]! : null;
};

async function main() {
  const dbPfad = process.env.OLY_APP_SQLITE_PATH;
  const nach = opt("nach");
  if (!dbPfad || !nach) throw new Error("OLY_APP_SQLITE_PATH und --nach nötig");

  // Save-Id und die ROHEN Stempel zuerst: das Laden über die Persistenz trägt fehlende Stempel nach und würde die Stempelprüfung verfälschen.
  const roh = new Database(dbPfad);
  const saveId =
    opt("save") ??
    (roh.prepare("select save_id from saves where name = 'Saisonlauf echt' order by updated_at desc limit 1").get() as { save_id: string } | undefined)?.save_id ??
    (roh.prepare("select save_id from saves order by updated_at desc limit 1").get() as { save_id: string }).save_id;
  const payload = (roh.prepare("select payload_json from season_states where save_id = ?").get(saveId) as { payload_json: string | Buffer }).payload_json;
  const seasonRoh = JSON.parse(
    typeof payload === "string" ? payload : (payload[0] === 0x1f && payload[1] === 0x8b ? zlib.gunzipSync(payload) : payload).toString("utf8"),
  ) as Record<string, unknown>;
  roh.close();

  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const { getLeagueOf } = await import("@/lib/season/league-split");
  const { festeEinnahmenFuer } = await import("@/lib/finance/gehalt-nach-einnahmen");
  const { kontobuchUns, UNS_ARTEN } = await import("@/lib/schatten/kontobuch-uns");
  const { alterVonSpieler } = await import("@/lib/alter/lebenslauf");
  const { auslandsEinnahmen } = await import("@/lib/schatten/schatten-kern");
  const { SCHATTEN_STAMM, SCHATTEN_KONTINENTE } = await import("@/lib/schatten/schatten-spielstand");
  const { mitLohnKlassen } = await import("@/lib/schatten/schatten-lohn");
  const { auslandBuchungFuer } = await import("@/lib/resolve/ausland-buchung");

  const save = createPersistenceService().getSaveById(saveId);
  if (!save) throw new Error(`Spielstand ${saveId} nicht gefunden`);
  const g: GameState = save.gameState;
  const ss = g.seasonState;
  const warnungen: string[] = [];

  const mw = new Map(g.players.map((p) => [p.id, p.marketValue ?? 0] as const));
  const spieler: Record<string, [string, number, number | null, number | null]> = {};
  for (const p of g.players) {
    const st = p.attributeSheetStats as unknown as Record<string, number | null | undefined> | undefined;
    const werte = ATTRIBUTE.map((a) => st?.[a]).filter((x): x is number => typeof x === "number");
    spieler[p.id] = [p.name, p.marketValue ?? 0, alterVonSpieler(g, p.id), werte.length === ATTRIBUTE.length ? werte.reduce((a, b) => a + b, 0) / werte.length : null];
  }

  const teams = g.teams.map((t) => {
    let fest: number | null = null;
    try {
      fest = festeEinnahmenFuer(g, t.teamId);
    } catch (e) {
      warnungen.push(`feste Einnahmen ${t.teamId}: ${(e as Error).message}`);
    }
    const kader = g.rosters
      .filter((r) => r.teamId === t.teamId)
      .map((r) => ({ p: r.playerId, g: r.salary ?? 0, len: r.contractLength ?? null }));
    return { id: t.teamId, name: t.name, liga: getLeagueOf(g, t.teamId) ?? null, mensch: Boolean(t.humanControlled), kasse: t.cash ?? 0, fest, kader };
  });

  const welt = g.schattenWelt;
  let ausland: Array<{ id: string; name: string; k: string; liga: number; kasse: number; fest: number | null; ausbau: number; spieler: Array<{ p: string; g: number; e: number }>; kredite: Array<{ rest: number; rate: number; saison?: number }> | null }> | null = null;
  if (welt) {
    const stammVon = new Map(SCHATTEN_STAMM.map((s) => [s.id, s] as const));
    let plan: Map<string, number> | null = null;
    try {
      plan = mitLohnKlassen(g, () =>
        auslandsEinnahmen({ teams: welt.teams, stammVon, faktor: 1, topfAlt: welt.topf, modus: auslandBuchungFuer(g), ligageld: welt.ligageld ? {} : null }).plan,
      );
    } catch (e) {
      warnungen.push(`Einnahmen Ausland: ${(e as Error).message}`);
    }
    ausland = welt.teams.map((t) => ({
      id: t.id,
      name: stammVon.get(t.id)?.name ?? t.id,
      k: t.k,
      liga: t.liga,
      kasse: t.kasse,
      fest: plan?.get(t.id) ?? null,
      ausbau: t.ausbau ?? 0,
      spieler: t.spieler,
      // Bankkredite der Auslandsklubs (erst mit #2964, Feld `kredite`).
      kredite: (t as unknown as { kredite?: Array<{ rest: number; rate: number; saison?: number }> }).kredite ?? null,
    }));
  }

  let konto: { teams: Array<{ teamId: string; jeArt: Record<string, number> }>; klasse: Record<string, string>; verstoesse: string[] } | null = null;
  try {
    const k = kontobuchUns(g);
    konto = {
      teams: k.teams.map((t) => ({ teamId: t.teamId, jeArt: t.jeArt as Record<string, number> })),
      klasse: Object.fromEntries(Object.entries(UNS_ARTEN).map(([art, info]) => [art, info.klasse])),
      verstoesse: k.verstoesse,
    };
  } catch (e) {
    warnungen.push(`Kontobuch unserer Teams: ${(e as Error).message}`);
  }

  const auszug = {
    saveId,
    seasonId: g.season.id,
    spieltag: g.season.currentMatchday ?? null,
    phase: g.gamePhase ?? null,
    stempel: seasonRoh,
    faktoren: (ss.seasonEconomyFactors ?? []).map((f) => ({ seasonId: f.seasonId, factor: f.factor })),
    gebiete: Object.fromEntries(SCHATTEN_KONTINENTE.map((k) => [k.id, k.name])),
    teams,
    ausland,
    spieler,
    mwSumme: [...mw.values()].reduce((a, b) => a + b, 0),
    transfers: (g.transferHistory ?? []).map((e) => ({
      id: e.id, p: e.playerId, saison: e.seasonId, typ: e.transferType, von: e.fromTeamId, nach: e.toTeamId, fee: e.fee ?? 0, buyout: e.buyoutCost ?? 0,
      quelle: e.source ?? null, grund: e.grund ?? null, aufloesung: Boolean(e.aufloesung), mw: e.marketValue ?? null, matchdayId: e.matchdayId ?? null,
    })),
    angebote: (ss.angebote ?? []).map((a) => ({
      id: a.id, saison: a.seasonId, art: a.anbieterart, kaeufer: a.kaeuferTeamId, verkaeufer: a.verkaeuferTeamId, p: a.playerId, betrag: a.betrag, status: a.status,
      tausch: a.tauschAbgangPlayerId ?? null, grund: (a as unknown as { grund?: string | null }).grund ?? null,
    })),
    auslandsAngebote: (ss.auslandsAngebotListe ?? []).map((a) => ({ id: a.id, saison: a.seasonId, team: a.teamId, p: a.playerId, klub: a.kaeuferId, betrag: a.betrag, mw: a.mw, status: a.status })),
    zaehler: ss.verhandlungsZaehler ?? [],
    vertragsEreignisse: (ss.contractEvents ?? []).map((e) => ({ id: e.eventId, saison: e.seasonId, team: e.teamId, p: e.playerId, typ: e.eventType, grund: e.decisionReason ?? null, quelle: e.source })),
    kredite: (ss.loans ?? []).map((l) => ({ id: l.loanId, team: l.borrowerTeamId, geber: l.lenderType, summe: l.principalOriginal, rest: l.principalOutstanding, rate: l.installmentPerSeason, status: l.status, seit: l.originatedSeasonId, zweck: l.zweck ?? null })),
    vorvertraege: (ss.vorvertraege ?? []).map((v) => ({ id: v.id, saison: v.seasonId, von: v.vonTeamId, ziel: v.zielTeamId, p: v.playerId, ausland: Boolean(v.ausland), status: v.status, grund: v.grund ?? null })),
    laufWarnungen: Object.entries(ss.aiPreseasonAutomationRuns ?? {}).flatMap(([k, l]) => [...(l.warnings ?? []), ...(l.blockingReasons ?? [])].map((text) => ({ lauf: k, text }))),
    karriereEnden: (ss.karriereBuch?.entscheidungen ?? []).filter((e) => e.ende).map((e) => e.playerId),
    konto,
    warnungen,
  };
  fs.writeFileSync(nach, JSON.stringify(auszug));
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
