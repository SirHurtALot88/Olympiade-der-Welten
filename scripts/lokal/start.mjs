/**
 * Olympiade auf dem eigenen PC: Pakete holen, Spielstand ausleihen, bauen, Server starten, im Hintergrund abgleichen.
 * Aufgerufen von `einrichten.mjs` (Windows-Paket); laeuft genauso unter Linux:
 *
 *   node scripts/lokal/start.mjs --ordner /tmp/oly-online [--server https://...] [--port 3311] [--spiel <id>]
 */
import { spawn, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { lokaleUmgebung } from "./server-schalter.mjs";

const args = process.argv.slice(2);
const wert = (name, sonst) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : sonst);
const spiel = process.cwd();
const ordner = path.resolve(wert("ordner", path.join(os.homedir(), "Oly Online", "daten")));
const SERVER = wert("server", process.env.OLY_LOKAL_WEBSITE ?? "https://olympiade.duckdns.org").replace(/\/$/, "");
const PORT = Number(wert("port", 3311));
const ohneBrowser = args.includes("--ohne-browser") || Boolean(process.env.OLY_LOKAL_AUTO);

process.env.PLAYWRIGHT_BROWSERS_PATH ||= path.join(ordner, "browser");
// Obergrenze, kein fester Verbrauch; auf kleineren Rechnern (z. B. MacBook Air) die Haelfte des RAM.
const SPEICHER = `--max-old-space-size=${Math.min(8192, Math.max(3072, Math.round(os.totalmem() / 1024 ** 2 / 2)))}`;
const TSX = path.join("node_modules", "tsx", "dist", "cli.mjs");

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

/** Gebaut wird je Programmstand und je Regel-Schalter (`NEXT_PUBLIC_*` stecken im Bau). */
async function bauen(env) {
  const marke = path.join(spiel, ".next", ".oly-lokal");
  const stand = execFileSync("git", ["rev-parse", "HEAD"], { cwd: spiel, encoding: "utf8" }).trim();
  const oeffentlich = Object.keys(env).filter((n) => n.startsWith("NEXT_PUBLIC_OLY_") && !n.startsWith("NEXT_PUBLIC_OLY_BUILD")).sort();
  // Ohne Leerzeichen am Ende: `lese` schneidet es ab, und dann baute jeder Start neu.
  const soll = [stand, ...oeffentlich.map((n) => `${n}=${env[n]}`)].join(" ");
  if (lese(marke) === soll && existsSync(path.join(spiel, ".next", "BUILD_ID"))) return;
  schritt("Spiel bauen (nur beim ersten Mal und nach Updates, einige Minuten)");
  const beginn = Date.now();
  // Der alte Bau muss vorher weg (nur der Zwischenspeicher bleibt): `run-next-build` legt waehrend des Bauens Hilfsdateien
  // in `.next` an, und Nexts eigenes Aufraeumen bricht dann ab (ENOTEMPTY), also genau nach einem Update.
  const bau = path.join(spiel, ".next");
  for (const name of existsSync(bau) ? readdirSync(bau) : []) if (name !== "cache") rmSync(path.join(bau, name), { recursive: true, force: true, maxRetries: 5 });
  await lauf(process.execPath, [TSX, "scripts/run-next-build.ts"], {
    ...env,
    NODE_OPTIONS: SPEICHER,
    OLY_BUILD_OHNE_TYPPRUEFUNG: "1",
    NEXT_PUBLIC_OLY_BUILD_SHA: stand,
    NEXT_PUBLIC_OLY_BUILD_DATE: new Date().toISOString(),
  });
  writeFileSync(marke, soll);
  console.log(`Gebaut in ${sekunden(beginn)}.`);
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
    if (await antwortet(PORT)) return server;
    await new Promise((r) => setTimeout(r, 1000));
  }
  server.kill();
  throw new Error("Server antwortet nach 5 Minuten nicht");
}

/** Lebt der Prozess mit dieser Nummer noch? */
const lebt = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (fehler) {
    return fehler.code === "EPERM";
  }
};

/**
 * Nur ein Start je Ordner: ein zweites Fenster, waehrend das erste noch baut, wuerde beim Schliessen dessen Ausleihe
 * beenden. Liefert false, wenn schon einer laeuft. Ein Rest von vor dem letzten Hochfahren zaehlt nicht.
 */
function nimmSperre() {
  const datei = path.join(ordner, "laeuft.pid");
  for (let versuch = 0; versuch < 2; versuch += 1) {
    try {
      writeFileSync(datei, `${process.pid} ${Date.now()}`, { flag: "wx" });
      process.on("exit", () => rmSync(datei, { force: true }));
      return true;
    } catch (fehler) {
      if (fehler.code !== "EEXIST") throw fehler;
      const [pid, seit] = lese(datei).split(" ").map(Number);
      if (seit > Date.now() - os.uptime() * 1000 && lebt(pid)) return false;
      rmSync(datei, { force: true });
    }
  }
  return false;
}

function oeffne(url) {
  const [befehl, argumente] =
    // `explorer` statt `cmd /c start`: Avast hat am 24.12. eine Befehlszeile ueber cmd.exe blockiert.
    process.platform === "win32" ? ["explorer", [url]] : process.platform === "darwin" ? ["open", [url]] : ["xdg-open", [url]];
  spawn(befehl, argumente, { stdio: "ignore", detached: true }).on("error", () => undefined).unref();
}

async function main() {
  mkdirSync(ordner, { recursive: true });
  const adresse = `http://127.0.0.1:${PORT}/foundation`;
  if (await antwortet(PORT)) {
    console.log(`Das Spiel laeuft schon: ${adresse}`);
    if (!ohneBrowser) oeffne(adresse);
    return;
  }
  if (!nimmSperre()) {
    console.log("Das Spiel startet schon in einem anderen Fenster. Bitte dort warten.");
    return;
  }
  const spielstand = path.join(ordner, "spielstand", "oly-app.sqlite");
  const basisEnv = () => lokaleUmgebung({ composePfad: path.join(spiel, "deploy", "hetzner", "docker-compose.yml"), spielstand, port: PORT });
  await pakete();

  schritt("Spielstand vom Server holen");
  const commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: spiel, encoding: "utf8" }).trim();
  const gemeinsam = ["--ordner", ordner, "--server", SERVER, ...(wert("spiel") ? ["--spiel", wert("spiel")] : [])];
  const abgleichEnv = { ...basisEnv(), OLY_PC_ABGLEICH: "pc", OLY_LOKAL_COMMIT: commit, NODE_OPTIONS: SPEICHER };
  await lauf(process.execPath, [TSX, "scripts/lokal/abgleich.ts", "vorbereiten", ...gemeinsam], abgleichEnv);

  // Die Regel-Schalter des Servers gelten auch hier.
  let schalter = {};
  try {
    schalter = JSON.parse(readFileSync(path.join(ordner, "abgleich.json"), "utf8")).schalter ?? {};
  } catch {
    // ohne Angabe gelten die Standardwerte aus docker-compose.yml
  }
  const env = { ...basisEnv(), ...schalter, OLY_PC_ABGLEICH: "pc" };
  await bauen(env);

  schritt("Spiel starten");
  const beginn = Date.now();
  const server = await starteServer(env);
  console.log(`Server bereit nach ${sekunden(beginn)}.`);

  // Eigene Prozessgruppe gibt es hier absichtlich nicht: beim Schliessen des Fensters soll der Abgleich das Signal bekommen.
  let abgleich;
  let schluss = false;
  let abgleichFertig;
  const bisAbgleichEndet = new Promise((fertig) => (abgleichFertig = fertig));
  // Faellt der Abgleich unerwartet aus, startet er neu; sonst wuerde weitergespielt, ohne dass etwas ankommt.
  const starteAbgleich = () => {
    abgleich = spawn(process.execPath, ["--import", "tsx", "scripts/lokal/abgleich.ts", "begleiten", ...gemeinsam], {
      cwd: spiel,
      env: { ...abgleichEnv, ...schalter, OLY_PC_ABGLEICH: "pc" },
      stdio: ["inherit", "inherit", "inherit", "ipc"],
    });
    abgleich.once("exit", (code) => {
      if (schluss || code === 0) return abgleichFertig();
      console.log("\nDer Abgleich ist ausgefallen und wird neu gestartet.");
      setTimeout(() => (schluss ? abgleichFertig() : starteAbgleich()), 5_000);
    });
  };
  starteAbgleich();
  const beenden = () => {
    schluss = true;
    if (abgleich.connected) abgleich.send("ende");
    server.kill();
  };
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP", "SIGBREAK"]) {
    process.on(signal, () => {
      schluss = true;
      void bisAbgleichEndet.then(() => process.exit(0));
    });
  }
  server.once("exit", beenden);

  console.log(`\n  Die Olympiade laeuft auf deinem PC:  ${adresse}\n  Dieses Fenster offen lassen. Zum Beenden das Fenster schliessen.\n`);
  if (!ohneBrowser) oeffne(adresse);
  await Promise.all([new Promise((fertig) => server.once("exit", fertig)), bisAbgleichEndet]);
}

main().catch((fehler) => {
  console.error(`\nFEHLER: ${fehler instanceof Error ? fehler.message : String(fehler)}`);
  process.exitCode = 1;
});
