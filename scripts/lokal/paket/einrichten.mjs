/**
 * Liegt im Ordner „Oly Online“ neben `Olympiade starten.cmd`. Holt beim ersten Mal das Spiel (git), bringt es danach auf
 * denselben Stand wie der Server und startet `scripts/lokal/start.mjs`. Bewusst ohne Herunterladen-und-Ausfuehren von
 * Skripten: alles, was laeuft, ist ein Programm mit Signatur (node, git) oder liegt im geklonten Spiel.
 */
import { spawnSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ordner = path.dirname(fileURLToPath(import.meta.url));
const spiel = path.join(ordner, "spiel");
const SERVER = (process.env.OLY_LOKAL_WEBSITE ?? "https://olympiade.duckdns.org").replace(/\/$/, "");
const REPO = process.env.OLY_LOKAL_REPO ?? "https://github.com/SirHurtALot88/Olympiade-der-Welten.git";
const ZWEIG = process.env.OLY_LOKAL_ZWEIG ?? "main";

const gitOrdner = path.join(ordner, "werkzeug", "git", "cmd");
const env = { ...process.env, GIT_TERMINAL_PROMPT: "0" };
const pfadName = Object.keys(env).find((n) => n.toUpperCase() === "PATH") ?? "PATH";
env[pfadName] = [path.dirname(process.execPath), gitOrdner, env[pfadName]].join(path.delimiter);
const GIT = existsSync(path.join(gitOrdner, "git.exe")) ? path.join(gitOrdner, "git.exe") : "git";

function git(args, optionen = {}) {
  const lauf = spawnSync(GIT, ["-c", "core.autocrlf=false", "-c", "core.longpaths=true", ...args], { env, stdio: "inherit", ...optionen });
  return lauf.status === 0;
}

function pruefe(ok, was) {
  if (!ok) throw new Error(`${was} hat nicht geklappt.`);
}

async function serverStand() {
  try {
    const antwort = await fetch(`${SERVER}/api/health`, { signal: AbortSignal.timeout(15_000) });
    return (await antwort.json()).commit || "";
  } catch {
    return "";
  }
}

async function main() {
  const fertig = path.join(spiel, ".git", "oly-geholt");
  if (!existsSync(fertig)) {
    console.log("\n=== Spiel herunterladen (rund 1 GB, nur beim ersten Mal) ===");
    rmSync(spiel, { recursive: true, force: true });
    pruefe(git(["clone", "--depth", "1", "--filter=blob:none", "--no-checkout", "--branch", ZWEIG, REPO, spiel]), "Herunterladen");
    const hier = { cwd: spiel };
    git(["config", "core.autocrlf", "false"], hier);
    git(["config", "core.longpaths", "true"], hier);
    // Von hier wird nie etwas hochgeladen.
    git(["remote", "set-url", "--push", "origin", "gesperrt"], hier);
    pruefe(git(["sparse-checkout", "set", "--no-cone", "/*", "!/outputs/", "!/docs/", "!/tmp-ux-audit/"], hier), "Herunterladen");
    pruefe(git(["checkout", "-f"], hier), "Herunterladen");
    const { writeFileSync } = await import("node:fs");
    writeFileSync(fertig, "ok");
  }

  // Auf den Programmstand des Servers, damit beide gleich rechnen.
  const commit = await serverStand();
  if (commit) {
    console.log("\n=== Nach Updates schauen ===");
    const hier = { cwd: spiel };
    if (git(["fetch", "--depth", "200", "origin", ZWEIG], hier)) {
      if (!git(["checkout", "-f", "--detach", commit], hier)) git(["checkout", "-f", "--detach", "FETCH_HEAD"], hier);
    } else console.log("Update klappt nicht, es bleibt beim vorhandenen Stand.");
  }

  const lauf = spawnSync(process.execPath, ["scripts/lokal/start.mjs", "--ordner", path.join(ordner, "daten"), "--server", SERVER, ...process.argv.slice(2)], {
    cwd: spiel,
    env,
    stdio: "inherit",
  });
  process.exitCode = lauf.status ?? 1;
}

// Beim Schliessen des Fensters warten, bis `start.mjs` fertig uebertragen hat.
for (const signal of ["SIGINT", "SIGHUP", "SIGBREAK"]) process.on(signal, () => undefined);

main().catch((fehler) => {
  console.error(`\nFEHLER: ${fehler.message}\nBitte ein Foto von diesem Fenster schicken.`);
  process.exitCode = 1;
});
