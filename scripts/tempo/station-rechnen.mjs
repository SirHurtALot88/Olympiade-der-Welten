// Starter für station-rechnen.ts: legt eine eigene Kopie der Datenbank an und setzt die Schalter des echten Servers.
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { serverUmgebung } from "./schalter.mjs";

const args = Object.fromEntries(process.argv.slice(2).reduce((l, w, i, a) => (w.startsWith("--") ? [...l, [w.slice(2), a[i + 1]]] : l), []));
if (!args.db || !args.station) throw new Error("--db und --station fehlen");
const ordner = mkdtempSync(path.join(os.tmpdir(), "oly-station-"));
const kopie = path.join(ordner, "kopie.sqlite");
const py = "import sqlite3,sys;a=sqlite3.connect('file:'+sys.argv[1]+'?mode=ro',uri=True);b=sqlite3.connect(sys.argv[2]);a.backup(b);print(b.execute(\"select save_id from saves where status='active' order by updated_at desc\").fetchone()[0])";
const aktiv = execFileSync("python3", ["-I", "-c", py, path.resolve(args.db), kopie], { encoding: "utf8" }).trim();
const env = { ...serverUmgebung(), OLY_APP_SQLITE_PATH: kopie };
const profil = args.profil ? ["--cpu-prof", `--cpu-prof-dir=${args.profil}`, "--cpu-prof-interval=2000"] : [];
const befehl = [...profil, "--max-old-space-size=2048", "--import", "tsx", "scripts/tempo/station-rechnen.ts", args.save ?? aktiv, args.station, ...(args.stand ? [args.stand] : [])];
const ergebnis = spawnSync(process.execPath, befehl, { env, stdio: "inherit" });
rmSync(ordner, { recursive: true, force: true });
process.exit(ergebnis.status ?? 1);
