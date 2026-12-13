/**
 * O25 "Spielstand verkleinern": WAS blaeht den Spielstand auf?
 *
 *     node scripts/messe-spielstand-blob.mjs <abbild.sqlite> [saveId] [tiefe=2] [mindestMB=0.3]
 *
 * Liest nur (Kopie des Live-Abbilds, `git show origin/live-save:data/online-saves/hetzner-live.sqlite.gz`),
 * zeigt je Spielstand die Groesse der grossen Tabellen und fuer EINEN Spielstand die Schluessel des
 * `season_states`-Blobs nach Groesse. Versteht Text und gepackte Zeilen (`OLY_BLOB_ABLAGE=gz`).
 */
import { DatabaseSync } from "node:sqlite";
import zlib from "node:zlib";

const [pfad, saveIdArg, tiefeArg, minArg] = process.argv.slice(2);
if (!pfad) {
  console.error("Aufruf: node scripts/messe-spielstand-blob.mjs <abbild.sqlite> [saveId] [tiefe=2] [mindestMB=0.3]");
  process.exit(2);
}
const db = new DatabaseSync(pfad, { readOnly: true });
const mb = (n) => `${(n / 1e6).toFixed(2)} MB`;
const text = (roh) => (typeof roh === "string" ? roh : zlib.gunzipSync(roh).toString("utf8"));
const bytes = (roh) => (typeof roh === "string" ? Buffer.byteLength(roh) : roh.length);

console.log("== je Spielstand: Zeilengroesse in der Datenbank (gespeichert) und als JSON (ausgepackt)");
for (const s of db.prepare("SELECT save_id, name, season_id, matchday_id FROM saves ORDER BY updated_at DESC").all()) {
  const zeile = (t) => db.prepare(`SELECT payload_json FROM ${t} WHERE save_id = ?`).get(s.save_id)?.payload_json;
  const ss = zeile("season_states");
  const gm = zeile("game_metadata");
  const pl = db.prepare("SELECT COUNT(*) AS n, SUM(LENGTH(payload_json)) AS b FROM players WHERE save_id = ?").get(s.save_id);
  console.log(
    `${s.save_id}  ${s.season_id}/${s.matchday_id}  season_states ${mb(bytes(ss))}${typeof ss === "string" ? " (Text)" : " (gepackt)"}` +
      `  game_metadata ${mb(bytes(gm))}  players ${pl.n} Zeilen ${mb(Number(pl.b))}  [${s.name}]`,
  );
}

const saveId = saveIdArg ?? db.prepare("SELECT save_id FROM active_saves WHERE owner_id = 'user_local'").get()?.save_id;
if (!saveId) process.exit(0);
const zeile = db.prepare("SELECT payload_json FROM season_states WHERE save_id = ?").get(saveId);
const blob = JSON.parse(text(zeile.payload_json));
const groesse = (o) => Buffer.byteLength(JSON.stringify(o));
const gesamt = groesse(blob);
const tiefe = Number(tiefeArg ?? 2);
const min = Number(minArg ?? 0.3) * 1e6;
console.log(`\n== season_states von ${saveId}: ${mb(gesamt)} als JSON, gepackt (gzip 6) ${mb(zlib.gzipSync(JSON.stringify(blob)).length)}`);
function geh(o, ebene) {
  if (!o || typeof o !== "object" || Array.isArray(o)) return;
  const posten = Object.entries(o).map(([k, v]) => [k, groesse(v), v]).sort((a, b) => b[1] - a[1]);
  for (const [k, g, v] of posten.slice(0, 12)) {
    if (g < min) continue;
    console.log(`${"  ".repeat(ebene)}${k}: ${mb(g)} (${Math.round((g / gesamt) * 100)} %)${Array.isArray(v) ? ` [${v.length} Eintraege]` : ""}`);
    if (ebene < tiefe) geh(v, ebene + 1);
  }
}
geh(blob, 0);
