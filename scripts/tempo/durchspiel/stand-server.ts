// Gehört zu fahrer.mjs (liest nur). OLY_APP_SQLITE_PATH=<db> npx tsx scripts/tempo/durchspiel/stand-server.ts  → :3198  /stand  /kennzahlen  /backup?ziel=
import http from "node:http";
import Database from "better-sqlite3";
import { createPersistenceService } from "../../../lib/persistence/persistence-service";
import { kalenderFuer } from "../../../lib/season/saison-kalender";
import { kalenderHaltStand } from "../../../lib/season/kalender-halt";
const g = () => createPersistenceService().getActiveSave()!;
http.createServer(async (q, res) => {
  try {
    const url = new URL(q.url!, "http://x");
    if (url.pathname === "/backup") {
      const db = new (Database as any)(process.env.OLY_APP_SQLITE_PATH, { readonly: true });
      await db.backup(url.searchParams.get("ziel")); db.close(); res.end("ok"); return;
    }
    const save = g(); const s = save.gameState as any;
    if (url.pathname === "/stand") {
      const k = kalenderFuer(s); const h = kalenderHaltStand(s);
      res.end(JSON.stringify({ save: (save as any).saveId, nr: k?.aktuell.nr, art: k?.aktuell.art, im: k?.aktuell.imBlock, spieltag: k?.aktuell.spieltag, fertig: k?.abgeschlossen, season: s.season.id, phase: s.gamePhase, halt: h?.menschen.map((m) => m.status), kal: s.seasonState.kalender, draft: s.seasonState.draftStatus ?? s.seasonState.leagueSetupDraft?.status }));
      return;
    }
    const settings = s.seasonState.teamControlSettings ?? {};
    const liste = s.teams.map((t: any) => {
      const r = s.rosters.filter((x: any) => x.teamId === t.teamId);
      const gehalt = r.reduce((a: number, x: any) => a + (x.salary ?? s.players.find((p: any) => p.id === x.playerId)?.salary ?? 0), 0);
      return { teamId: t.teamId, mensch: settings[t.teamId]?.controlMode === "manual", kasse: +(+t.cash).toFixed(2), kader: r.length, gehalt: +gehalt.toFixed(2) };
    });
    const hist = (s.transferHistory ?? []).map((e: any) => ({ id: e.id, s: e.seasonId, md: e.matchdayId ?? null, phase: e.phase ?? null, src: e.source ?? null, typ: e.transferType, von: e.fromTeamId, zu: e.toTeamId, fee: e.fee }));
    const extra = { angebote: (s.seasonState.angebote ?? []).length, verl: undefined as any };
    res.end(JSON.stringify({ liste, hist, extra, seasonStateKeys: Object.keys(s.seasonState) }));
  } catch (e) { res.statusCode = 500; res.end(String((e as Error).stack)); }
}).listen(Number(process.env.STAND_PORT ?? 3198), "localhost");
