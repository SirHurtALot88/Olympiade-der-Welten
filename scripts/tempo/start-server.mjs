// Startet den Spielserver (Produktionsbau) wie auf dem echten Server: Schalter-Standards aus der compose-Datei, ohne Auto-Export.
//   node scripts/tempo/start-server.mjs --db /tmp/kopie.sqlite [--port 3311] [--kerne 0,1] [--log /tmp/tempo-server.log]
// Stoppen: kill -- -<ausgegebene PID>. Nur Kopien unter /tmp.
import { spawn } from "node:child_process";
import { openSync } from "node:fs";
import path from "node:path";

import { serverUmgebung } from "./schalter.mjs";

const args = Object.fromEntries(process.argv.slice(2).reduce((l, w, i, a) => (w.startsWith("--") ? [...l, [w.slice(2), a[i + 1]]] : l), []));
const db = path.resolve(args.db ?? "");
if (!db.startsWith("/tmp/")) throw new Error("--db muss eine Kopie unter /tmp sein");
const env = serverUmgebung();
Object.assign(env, {
  PORT: args.port ?? "3311",
  OLY_APP_SQLITE_PATH: db,
  // Heap-Grenze wie Node sie auf einem 4-GB-Rechner etwa selbst wählt.
  NODE_OPTIONS: "--max-old-space-size=2048",
});
const log = openSync(args.log ?? "/tmp/tempo-server.log", "a");
const befehl = ["npx", "tsx", "server.ts"];
if (args.kerne) befehl.unshift("taskset", "-c", args.kerne);
const kind = spawn(befehl[0], befehl.slice(1), { env, detached: true, stdio: ["ignore", log, log] });
kind.unref();
console.log(kind.pid);
