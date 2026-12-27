/**
 * Macht aus einem alten Probestand (vor dem Saisonkalender) einen Messstand: Stempel `saisonKalender` und `menschenRegel`
 * wie bei einem neuen Spiel. NUR auf einer Kopie unter /tmp.
 *   OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0 npx tsx scripts/tempo/stempel-nachtragen.ts /tmp/kopie.sqlite [--nur-zeigen]
 */
import path from "node:path";
import { ladeServerSchalter, uebernimmServerSchalter } from "../server-schalter";

async function main() {
  const datei = path.resolve(process.argv[2] ?? "");
  if (!datei.startsWith("/tmp/")) throw new Error("nur Kopien unter /tmp");
  process.env.OLY_APP_SQLITE_PATH = datei;
  uebernimmServerSchalter(process.env, ladeServerSchalter());
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const { MENSCHEN_TEILE } = await import("@/lib/resolve/menschen-regel");
  const { kalenderFuer } = await import("@/lib/season/saison-kalender");
  const Database = (await import("better-sqlite3")).default;
  const db = new Database(datei, { readonly: true });
  const id = (db.prepare("select save_id from active_saves limit 1").get() as { save_id: string }).save_id;
  db.close();
  const p = createPersistenceService();
  let g = p.getSaveById(id)!.gameState;
  if (!process.argv.includes("--nur-zeigen")) {
    const { saisonKalender: _k, menschenRegel: _m, ...rest } = g.seasonState;
    // Direkt gesetzt: die Stempel-Funktionen geben einer schon ganz gewerteten Saison nur „alt“.
    const stempel = { seasonId: g.season.id, wechsel: [{ ab: null, format: "neu" as const }], ursprung: "neu" as const };
    g = { ...g, seasonState: { ...rest, saisonKalender: stempel, menschenRegel: { ...stempel, teile: [...MENSCHEN_TEILE] } } as typeof g.seasonState };
    p.saveSingleplayerState(id, g);
    g = p.getSaveById(id)!.gameState;
  }
  const k = kalenderFuer(g);
  const menschen = Object.entries(g.seasonState.teamControlSettings ?? {}).filter(([, s]) => s.controlMode === "manual").map(([t]) => t);
  console.log(JSON.stringify({ saveId: id, saison: g.season.id, spieltag: g.matchdayState.matchdayId, phase: g.gamePhase, woche: k?.aktuell ?? null, abgeschlossen: k?.abgeschlossen ?? null, gespielt: Object.keys(g.seasonState.matchdayResults ?? {}).length, menschen }));
}
void main().then(() => process.exit(0));
