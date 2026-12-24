/**
 * Olympiade auf dem eigenen PC: Pakete holen, bauen, KOPIE des Spielstands holen, Server starten.
 * Aufgerufen von `lokal.ps1` (Windows); laeuft genauso unter Linux:
 *
 *   node scripts/lokal/start.mjs --ordner /tmp/olylokal [--modus spielen|stoppuhr|website|messen] [--frisch]
 *
 * Nichts geht zurueck auf den Server oder nach GitHub (siehe server-schalter.mjs).
 */
import { spawn, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createWriteStream, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createGunzip } from "node:zlib";

import { lokaleUmgebung } from "./server-schalter.mjs";

const args = process.argv.slice(2);
const wert = (name, sonst) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : sonst);
const spiel = process.cwd();
const ordner = path.resolve(wert("ordner", path.join(os.homedir(), "OlyLokal")));
const modus = wert("modus", "spielen");
const frisch = args.includes("--frisch");
const ohneBrowser = args.includes("--ohne-browser");
const WEBSITE = process.env.OLY_LOKAL_WEBSITE ?? "https://olympiade.duckdns.org";
const PORT = Number(wert("port", modus === "messen" ? 3312 : 3311));
const STAND_URL = "https://raw.githubusercontent.com/SirHurtALot88/Olympiade-der-Welten/live-save/data/online-saves/hetzner-live.sqlite.gz";

process.env.PLAYWRIGHT_BROWSERS_PATH ||= path.join(ordner, "browser");
// Obergrenze, kein fester Verbrauch; auf kleineren Rechnern (z. B. MacBook Air) die Haelfte des RAM.
const SPEICHER = `--max-old-space-size=${Math.min(8192, Math.max(3072, Math.round(os.totalmem() / 1024 ** 2 / 2)))}`;

const schritt = (text) => console.log(`\n=== ${text} ===`);
const sekunden = (seit) => `${Math.round((Date.now() - seit) / 1000)} s`;

function lauf(befehl, argumente, env = process.env) {
  return new Promise((fertig, fehler) => {
    const kind = spawn(befehl, argumente, { cwd: spiel, env, stdio: "inherit" });
    kind.once("error", fehler);
    kind.once("exit", (code) => (code === 0 ? fertig() : fehler(new Error(`${path.basename(argumente[0] ?? befehl)} endete mit ${code}`))));
  });
}

/** npm ueber dieselbe Node ausfuehren (unter Windows ist `npm` eine .cmd-Datei, die spawn nicht startet). */
function npmCli() {
  const basis = path.dirname(process.execPath);
  const orte = [path.join(basis, "node_modules", "npm", "bin", "npm-cli.js"), path.join(basis, "..", "lib", "node_modules", "npm", "bin", "npm-cli.js")];
  const treffer = orte.find(existsSync);
  if (!treffer) throw new Error("npm nicht gefunden");
  return treffer;
}

const lese = (datei) => {
  try {
    return readFileSync(datei, "utf8").trim();
  } catch {
    return "";
  }
};

async function pakete() {
  const marke = path.join(spiel, "node_modules", ".oly-lokal");
  const soll = `${process.version} ${createHash("sha256").update(readFileSync(path.join(spiel, "package-lock.json"))).digest("hex")}`;
  if (lese(marke) !== soll) {
    schritt("Programmpakete holen (nur beim ersten Mal und nach Updates, einige Minuten)");
    await lauf(process.execPath, [npmCli(), "ci", "--no-audit", "--no-fund"]);
    await lauf(process.execPath, [path.join("node_modules", "prisma", "build", "index.js"), "generate"]);
    writeFileSync(marke, soll);
  }
  if (process.env.OLY_LOKAL_OHNE_ARENA_BROWSER) return;
  schritt("Arena-Browser pruefen");
  // Nur der Notweg der Arena braucht ihn (sonst rechnet Node): klappt der Download nicht, laeuft das Spiel trotzdem.
  await lauf(process.execPath, [path.join("node_modules", "playwright", "cli.js"), "install", "chromium"]).catch((fehler) => console.warn(`Ohne Arena-Browser weiter: ${fehler.message}`));
}

async function bauen(env) {
  const marke = path.join(spiel, ".next", ".oly-lokal");
  const stand = execFileSync("git", ["rev-parse", "HEAD"], { cwd: spiel, encoding: "utf8" }).trim();
  if (lese(marke) === stand && existsSync(path.join(spiel, ".next", "BUILD_ID"))) return;
  schritt("Spiel bauen (nur beim ersten Mal und nach Updates, einige Minuten)");
  const beginn = Date.now();
  rmSync(marke, { force: true });
  await lauf(process.execPath, [path.join("node_modules", "tsx", "dist", "cli.mjs"), "scripts/run-next-build.ts"], {
    ...env,
    NODE_OPTIONS: SPEICHER,
    OLY_BUILD_OHNE_TYPPRUEFUNG: "1",
    NEXT_PUBLIC_OLY_BUILD_SHA: stand.slice(0, 7),
    NEXT_PUBLIC_OLY_BUILD_DATE: new Date().toISOString(),
  });
  writeFileSync(marke, stand);
  console.log(`Gebaut in ${sekunden(beginn)}.`);
}

/** Holt das aktuelle Abbild vom Branch `live-save` und entpackt es nach `ziel` (alte Nebendateien weg). */
async function holeSpielstand(ziel) {
  schritt("Kopie deines Spielstands holen");
  const antwort = await fetch(STAND_URL, { cache: "no-store" });
  if (!antwort.ok) throw new Error(`Spielstand nicht ladbar (${antwort.status})`);
  mkdirSync(path.dirname(ziel), { recursive: true });
  await pipeline(Readable.fromWeb(antwort.body), createGunzip(), createWriteStream(`${ziel}.neu`));
  for (const rest of ["", "-wal", "-shm"]) rmSync(`${ziel}${rest}`, { force: true });
  renameSync(`${ziel}.neu`, ziel);
}

async function antwortet(port) {
  try {
    const r = await fetch(`http://127.0.0.1:${port}/api/health`, { signal: AbortSignal.timeout(5000) });
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}

async function starteServer(env) {
  const server = spawn(process.execPath, ["--import", "tsx", "--import", "./scripts/lokal/nur-lokal.mjs", "server.ts"], {
    cwd: spiel,
    env: { ...env, NODE_OPTIONS: SPEICHER },
    stdio: "inherit",
  });
  let beendet = null;
  server.once("exit", (code) => (beendet = code ?? 1));
  for (let i = 0; i < 300; i += 1) {
    if (beendet !== null) throw new Error(`Server ist beim Start beendet (${beendet})`);
    const gesund = await antwortet(PORT);
    if (gesund) return { server, gesund };
    await new Promise((r) => setTimeout(r, 1000));
  }
  server.kill();
  throw new Error("Server antwortet nach 5 Minuten nicht");
}

function oeffne(url) {
  const [befehl, argumente] =
    process.platform === "win32" ? ["cmd", ["/c", "start", "", url]] : process.platform === "darwin" ? ["open", [url]] : ["xdg-open", [url]];
  spawn(befehl, argumente, { stdio: "ignore", detached: true }).on("error", () => undefined).unref();
}

async function main() {
  mkdirSync(ordner, { recursive: true });
  if (modus === "website") {
    // Stoppuhr auf der Website: nur Zuschauen, kein eigener Server.
    await pakete();
    const { messfenster } = await import("./messfenster.mjs");
    await messfenster({ basis: WEBSITE, ordner, art: "website" });
    return;
  }
  const adresse = `http://127.0.0.1:${PORT}/foundation`;
  if (await antwortet(PORT)) {
    console.log(`Das Spiel laeuft schon: ${adresse}`);
    if (modus === "messen") throw new Error("Bitte das andere Mess-Fenster schliessen.");
    if (!ohneBrowser) oeffne(adresse);
    return;
  }
  // Die Messung arbeitet IMMER auf einer eigenen, frischen Kopie, nie auf der Spiel-Kopie.
  const spielstand = modus === "messen" ? path.join(ordner, "messung", "mess.sqlite") : path.join(ordner, "spielstand", "oly-app.sqlite");
  const env = lokaleUmgebung({ composePfad: path.join(spiel, "deploy", "hetzner", "docker-compose.yml"), spielstand, port: PORT });
  if (modus === "messen") env.OLY_TUTORIAL = "aus";

  await pakete();
  await bauen(env);
  if (modus === "messen" || frisch || !existsSync(spielstand)) await holeSpielstand(spielstand);

  schritt("Spiel starten");
  const beginn = Date.now();
  const { server, gesund } = await starteServer(env);
  console.log(`Server bereit nach ${sekunden(beginn)}.`);

  if (modus === "messen") {
    try {
      const { messen } = await import("./messen.mjs");
      await messen({ port: PORT, ordner, saveId: gesund.database?.activeSaveId, commit: gesund.commit, oeffnen: !ohneBrowser });
    } finally {
      server.kill();
    }
    return;
  }

  if (modus === "stoppuhr") {
    try {
      const { messfenster } = await import("./messfenster.mjs");
      await messfenster({ basis: `http://127.0.0.1:${PORT}`, ordner, art: "pc" });
    } finally {
      server.kill();
    }
    return;
  }

  console.log(`\n  Die Olympiade laeuft auf deinem PC:  ${adresse}\n  Dieses Fenster offen lassen. Zum Beenden einfach schliessen.\n`);
  if (!ohneBrowser) oeffne(adresse);
  await new Promise((fertig) => server.once("exit", fertig));
}

main().catch((fehler) => {
  console.error(`\nFEHLER: ${fehler instanceof Error ? fehler.message : String(fehler)}`);
  process.exitCode = 1;
});
