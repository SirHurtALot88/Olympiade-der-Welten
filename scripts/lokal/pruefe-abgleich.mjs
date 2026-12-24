/**
 * PC-Abgleich mit zwei ECHTEN Servern auf einer KOPIE des Spielstands: „Website“ (Anmeldung an) und „PC“ (ueber
 * `start.mjs`, wie bei Chris), dazwischen ein Netz, das sich stoeren laesst. Nie gegen den echten Server.
 *
 *   npm run build   (im Repo; der PC-Ordner ist ein zweiter Checkout DESSELBEN Commits)
 *   npx tsx scripts/lokal/pruefe-abgleich.mjs --db <abbild.sqlite> --pc-spiel <checkout> --arbeit <leerer ordner> [--spiel <saveId>] [--bilder <ordner>]
 *
 * Windows (`lokal-windows.yml`): `--paket <Ordner „Oly Online“>` statt `--pc-spiel` startet ueber „Olympiade starten.cmd“.
 * Ein Fenster laesst sich dort nicht sauber schliessen; der PC wird hart beendet (wie Absturz oder Strom weg).
 */
import { execFileSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { copyFileSync, createWriteStream, mkdirSync, openSync, rmSync } from "node:fs";
import http from "node:http";
import path from "node:path";
import { pathToFileURL } from "node:url";

import Database from "better-sqlite3";

import { leseVerzeichnis, pruefsummeAus } from "@/lib/pc-abgleich/stand";

import { lokaleUmgebung } from "./server-schalter.mjs";

const args = process.argv.slice(2);
const wert = (name, sonst) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : sonst);
const arbeit = path.resolve(wert("arbeit"));
const paket = wert("paket") ? path.resolve(wert("paket")) : null;
const pcSpiel = paket ? process.cwd() : path.resolve(wert("pc-spiel"));
const pcDaten = paket ? path.join(paket, "daten") : path.join(arbeit, "pc");
const WINDOWS = process.platform === "win32";
let saveId = wert("spiel");
const bilder = wert("bilder") ? path.resolve(wert("bilder")) : null;
const serverDb = path.join(arbeit, "server", "oly-app.sqlite");
const pcDb = path.join(pcDaten, "spielstand", "oly-app.sqlite");
const [SERVER_PORT, NETZ_PORT, PC_PORT] = [3300, 3400, 3311];
const SERVER = `http://127.0.0.1:${SERVER_PORT}`;
const PC = `http://127.0.0.1:${PC_PORT}`;
const passwort = randomBytes(12).toString("hex");
const commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: pcSpiel, encoding: "utf8" }).trim();

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const ergebnisse = [];
function pruefe(name, ok, info = "") {
  ergebnisse.push({ name, ok: Boolean(ok) });
  console.log(`${ok ? "OK    " : "FEHLER"} ${name}${info ? `  (${info})` : ""}`);
}

async function bis(was, probe, hoechstens = 90_000) {
  const beginn = Date.now();
  for (;;) {
    const gut = await probe().catch(() => false);
    if (gut) return Date.now() - beginn;
    if (Date.now() - beginn > hoechstens) throw new Error(`Zeit abgelaufen: ${was}`);
    await pause(1000);
  }
}

function abdruck(datei, id = saveId) {
  const db = new Database(datei, { readonly: true });
  try {
    return pruefsummeAus(leseVerzeichnis(db, id));
  } finally {
    db.close();
  }
}
function zeile(datei, sql, ...werte) {
  const db = new Database(datei, { readonly: true });
  try {
    return db.prepare(sql).get(...werte);
  } finally {
    db.close();
  }
}
const gleich = () => abdruck(serverDb) === abdruck(pcDb);
const ausleihe = () => zeile(serverDb, "SELECT * FROM pc_ausleihen WHERE save_id = ?", saveId);

// ---- Netz zwischen PC und Server ---------------------------------------------------------------
let netz = "normal"; // "weg" | "abschneiden"
let abgeschnitten = 0;
const zwischen = http.createServer((anfrage, antwort) => {
  if (netz === "weg") return void anfrage.socket.destroy();
  const weiter = http.request(`${SERVER}${anfrage.url}`, { method: anfrage.method, headers: anfrage.headers }, (vom) => {
    antwort.writeHead(vom.statusCode, vom.headers);
    vom.pipe(antwort);
  });
  weiter.on("error", () => antwort.socket?.destroy());
  if (netz === "abschneiden" && anfrage.url.includes("zurueckschreiben")) {
    const halb = Number(anfrage.headers["content-length"] ?? 0) / 2;
    let gesendet = 0;
    anfrage.on("data", (stueck) => {
      if (gesendet >= halb) return;
      const teil = stueck.subarray(0, Math.ceil(halb - gesendet));
      gesendet += teil.length;
      weiter.write(teil);
      if (gesendet >= halb) {
        abgeschnitten += 1;
        setTimeout(() => {
          weiter.destroy();
          anfrage.socket.destroy();
        }, 200);
      }
    });
    return;
  }
  anfrage.pipe(weiter);
});

// ---- Die zwei Server ---------------------------------------------------------------------------
const protokoll = (name) => createWriteStream(path.join(arbeit, `${name}.log`), { flags: "a" });
let server = null;
async function starteServer() {
  const env = {
    ...lokaleUmgebung({ composePfad: "deploy/hetzner/docker-compose.yml", spielstand: serverDb, port: SERVER_PORT }),
    OLY_PC_ABGLEICH: "an",
    OLY_AUTH_ENABLED: "1",
    OLY_AUTH_SECRET: "nur-test-" + passwort,
    OLY_USER_CHRIS_PASSWORD: passwort,
    OLY_FEHLERPROTOKOLL: "aus",
    NEXT_PUBLIC_OLY_BUILD_SHA: commit,
    NODE_OPTIONS: "--max-old-space-size=4096",
  };
  server = spawn(process.execPath, ["--import", "tsx", "--import", "./scripts/lokal/nur-lokal.mjs", "server.ts"], { env, stdio: ["ignore", "pipe", "pipe"] });
  const log = protokoll("server");
  server.stdout.pipe(log);
  server.stderr.pipe(log);
  await bis("Server antwortet", async () => (await fetch(`${SERVER}/api/health`)).ok, 180_000);
}
const beendeServer = async (signal) => {
  const ende = new Promise((r) => server.once("exit", r));
  server.kill(signal);
  await ende;
};

let pc = null;
let pcText = "";
async function startePc(hoechstens = 1_200_000) {
  const env = { ...process.env, NODE_OPTIONS: "", OLY_PC_BENUTZER: "chris", OLY_PC_PASSWORT: passwort, OLY_LOKAL_AUTO: "1", OLY_FEHLERPROTOKOLL: "aus" };
  pcText = "";
  const netzAdresse = `http://127.0.0.1:${NETZ_PORT}`;
  if (paket) {
    // Wie ein Doppelklick: nur die .cmd-Datei, alles Weitere macht das Paket selbst (Pfad mit Leerzeichen).
    Object.assign(env, { OLY_LOKAL_WEBSITE: netzAdresse, OLY_LOKAL_REPO: pathToFileURL(process.cwd()).href, OLY_LOKAL_ZWEIG: "pruefung" });
    pc = spawn("cmd.exe", ["/d", "/s", "/c", `""${path.join(paket, "Olympiade starten.cmd")}""`], { env, stdio: ["ignore", "pipe", "pipe"], windowsVerbatimArguments: true });
  } else {
    pc = spawn(
      process.execPath,
      ["scripts/lokal/start.mjs", "--ordner", pcDaten, "--server", netzAdresse, "--port", String(PC_PORT), "--spiel", saveId],
      { cwd: pcSpiel, env, stdio: ["ignore", "pipe", "pipe"], detached: true },
    );
  }
  const log = protokoll("pc");
  for (const strom of [pc.stdout, pc.stderr]) {
    strom.on("data", (d) => (pcText += d));
    strom.pipe(log, { end: false });
  }
  await bis("PC-Spiel laeuft", async () => pc.exitCode !== null || pcText.includes("laeuft auf deinem PC"), hoechstens);
  if (!pcText.includes("laeuft auf deinem PC")) throw new Error("PC-Start abgebrochen (siehe pc.log)");
}
/** Wie Fenster schliessen: das Signal geht an die ganze Gruppe. */
async function schliessePc(signal = "SIGINT") {
  const ende = new Promise((r) => (pc.exitCode === null && pc.signalCode === null ? pc.once("exit", r) : r()));
  if (WINDOWS) execFileSync("taskkill", ["/pid", String(pc.pid), "/T", "/F"], { stdio: "ignore" });
  else process.kill(-pc.pid, signal);
  await Promise.race([ende, pause(20_000)]);
  await bis("PC-Port frei", async () => !(await fetch(`${PC}/api/health`).then(() => true, () => false)), 30_000);
}

// ---- Aktionen ----------------------------------------------------------------------------------
let cookie = "";
async function ruf(basis, pfad, body) {
  const antwort = await fetch(`${basis}${pfad}`, {
    method: body ? "POST" : "GET",
    headers: { "content-type": "application/json", ...(basis === SERVER && cookie ? { cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(300_000),
  });
  return { status: antwort.status, daten: await antwort.json().catch(() => null), kopf: antwort.headers };
}

let merkNummer = 0;
let ziel = null; // { teamId, saisonId, spieler: [] }
/** Eine kleine echte Aktion: Spieler auf die Wunschliste des eigenen Teams. */
async function merke(basis) {
  const playerId = ziel.spieler[merkNummer++];
  const schluessel = JSON.stringify([ziel.teamId, ziel.saisonId, playerId, ""]);
  const zeilen = [{ teamId: ziel.teamId, seasonId: ziel.saisonId, playerId, createdAt: new Date().toISOString() }];
  return ruf(basis, "/api/singleplayer-state/teil", { saveId, teamId: ziel.teamId, teil: { saisonId: ziel.saisonId, ops: [{ liste: "transferWishlist", schluessel, zeilen }] } });
}

async function main() {
  rmSync(arbeit, { recursive: true, force: true });
  mkdirSync(path.dirname(serverDb), { recursive: true });
  copyFileSync(path.resolve(wert("db")), serverDb);
  saveId ||= zeile(serverDb, "SELECT save_id FROM active_saves WHERE owner_id = 'user_local'")?.save_id;
  if (bilder) mkdirSync(bilder, { recursive: true });
  await new Promise((r) => zwischen.listen(NETZ_PORT, "127.0.0.1", r));
  await starteServer();
  const login = await ruf(SERVER, "/api/auth/login", { username: "chris", password: passwort });
  cookie = (login.kopf.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).join("; ");
  pruefe("Website: ohne Anmeldung keine Anzeige-Daten", (await fetch(`${SERVER}/api/ausleihe`)).status === 401);
  pruefe("PC-Schnittstelle: ohne Schluessel abgewiesen", (await fetch(`${SERVER}/api/pc-abgleich/spiele`)).status === 401);

  const voll = (await ruf(SERVER, `/api/singleplayer-state?saveId=${saveId}`)).daten;
  const gs = voll?.save?.gameState ?? voll?.gameState;
  const eigenes = Object.values(gs.seasonState.teamControlSettings ?? {}).find((s) => s.ownerId === "user_local");
  ziel = { teamId: eigenes.teamId, saisonId: gs.season.id, spieler: gs.players.filter((p) => !gs.rosters.some((r) => r.playerId === p.id)).slice(0, 30).map((p) => p.id) };

  let beginn = Date.now();
  await startePc();
  pruefe("PC-Start: Spiel geholt, Server laeuft", true, `${Math.round((Date.now() - beginn) / 1000)} s samt Bauen`);
  pruefe("Rundreise: PC-Stand = Server-Stand", gleich());
  pruefe("Website: Ausleihe aktiv", ausleihe()?.status === "aktiv", ausleihe()?.geraet);

  const vorher = abdruck(serverDb);
  const amWeb = await merke(SERVER);
  pruefe("Website waehrend der Ausleihe: Aendern abgewiesen", amWeb.status === 409 && abdruck(serverDb) === vorher, `${amWeb.status} ${amWeb.daten?.message ?? amWeb.daten?.error ?? ""}`.slice(0, 160));
  if (bilder) await fotografiere("website-laeuft-auf-dem-pc", SERVER, "text=Dieses Spiel läuft gerade auf dem PC");

  // Ein ganzer Spieltag am PC.
  beginn = Date.now();
  execFileSync(process.execPath, ["scripts/miss-spieltag-ablauf.mjs", "--base", PC, "--save", saveId, "--spieltage", "1", "--zuschau", "0", "--out", path.join(arbeit, "ablauf.json")], {
    stdio: ["ignore", protokollDatei("ablauf"), protokollDatei("ablauf")],
    timeout: 600_000,
  });
  pruefe("PC: ganzer Spieltag gespielt", abdruck(pcDb) !== vorher, `${Math.round((Date.now() - beginn) / 1000)} s`);
  let dauer = await bis("Abgleich nach Spieltag", async () => gleich(), 180_000);
  const kb = [...pcText.matchAll(/abgeglichen \((\d+) KB\)/g)].map((m) => Number(m[1]));
  pruefe("Spieltag kommt ohne Unterschied an", gleich(), `${Math.round(dauer / 1000)} s nach Ende, Pakete ${kb.join("/")} KB`);
  if (bilder) await fotografiere("pc-abgeglichen", PC, "text=Auf diesem PC");

  // Internet weg.
  netz = "weg";
  const ohneNetz = abdruck(serverDb);
  await merke(PC);
  await pause(15_000);
  pruefe("Internet weg: am PC geht es weiter, Server unveraendert", abdruck(serverDb) === ohneNetz && !gleich());
  pruefe("Internet weg: PC sagt es", zeile(pcDb, "SELECT netz FROM pc_ausleihen WHERE save_id = ?", saveId)?.netz === "offline");
  if (bilder) await fotografiere("pc-kein-netz", PC, "text=Kein Netz");
  await merke(PC);
  netz = "normal";
  dauer = await bis("Nachreichen", async () => gleich(), 120_000);
  pruefe("Internet wieder da: alles nachgereicht", gleich(), `${Math.round(dauer / 1000)} s`);

  // Abbruch mitten in der Uebertragung.
  netz = "abschneiden";
  const vorAbbruch = abdruck(serverDb);
  await merke(PC);
  await bis("Abbruch passiert", async () => abgeschnitten > 0, 60_000);
  await pause(2000);
  pruefe("Abbruch mitten drin: Server unveraendert", abdruck(serverDb) === vorAbbruch, `${abgeschnitten}x abgeschnitten`);
  netz = "normal";
  await bis("Nach Abbruch", async () => gleich(), 120_000);
  pruefe("Nach dem Abbruch kommt alles an", gleich());

  // Server-Neustart (hart).
  await beendeServer("SIGKILL");
  await merke(PC);
  await pause(8000);
  await starteServer();
  dauer = await bis("Nach Server-Neustart", async () => gleich(), 120_000);
  pruefe("Server-Neustart: Ausleihe bleibt, alles kommt an", gleich() && ausleihe()?.status === "aktiv", `${Math.round(dauer / 1000)} s`);

  // Fenster zu und wieder auf.
  await schliessePc();
  if (WINDOWS) {
    pruefe("PC hart beendet: Ausleihe bleibt, nichts verloren", ausleihe()?.status === "aktiv" && gleich());
    await ruf(SERVER, "/api/ausleihe", { aktion: "uebernehmen", saveId });
  } else pruefe("Fenster zu: zurueckgegeben, Website frei", ausleihe()?.status === "zurueckgegeben");
  pruefe("Website kann danach aendern", (await merke(SERVER)).status === 200);
  beginn = Date.now();
  await startePc();
  pruefe("Zweiter Start: holt den Website-Stand", gleich(), `${Math.round((Date.now() - beginn) / 1000)} s`);

  // Uebernahme mitten im Spiel.
  await merke(PC);
  await bis("abgeglichen", async () => gleich(), 60_000);
  await pause(2000);
  const uebernommen = await ruf(SERVER, "/api/ausleihe", { aktion: "uebernehmen", saveId });
  pruefe("Website: Hier weiterspielen", uebernommen.status === 200 && ausleihe()?.status === "uebernommen");
  await merke(SERVER);
  const webStand = abdruck(serverDb);
  await merke(PC);
  await bis("PC merkt die Uebernahme", async () => zeile(pcDb, "SELECT status FROM pc_ausleihen WHERE save_id = ?", saveId)?.status === "uebernommen", 90_000);
  const neben = ausleihe()?.nebenstand_save_id;
  pruefe("Uebernahme: PC ueberschreibt den Website-Stand nicht", abdruck(serverDb) === webStand);
  pruefe("Uebernahme: PC-Stand liegt als zweiter Spielstand da", neben && zeile(serverDb, "SELECT name FROM saves WHERE save_id = ?", neben), ausleihe()?.nebenstand_name);
  const gesperrt = await merke(PC);
  pruefe("Uebernahme: PC ist gesperrt und sagt warum", gesperrt.status === 409, `${gesperrt.daten?.message ?? gesperrt.daten?.error ?? ""}`.slice(0, 160));
  if (bilder) {
    await fotografiere("pc-gesperrt", PC, "text=Auf der Website weitergespielt");
    await fotografiere("website-zwei-staende", SERVER, "text=Zwei Spielstände");
  }

  // Unerlaubt: "Alle PCs abmelden".
  await ruf(SERVER, "/api/ausleihe", { aktion: "geraete-sperren", saveId });
  await schliessePc();
  await ruf(SERVER, "/api/ausleihe", { aktion: "nebenstand-gesehen", saveId });
  await startePc();
  pruefe("Nach dem Abmelden meldet sich der PC neu an und holt den Website-Stand", gleich() && ausleihe()?.status === "aktiv");
  await schliessePc();
}

const offeneProtokolle = new Map();
function protokollDatei(name) {
  if (!offeneProtokolle.has(name)) offeneProtokolle.set(name, openSync(path.join(arbeit, `${name}.log`), "a"));
  return offeneProtokolle.get(name);
}

/** Bildschirmfoto der gezeigten Meldung in den zwei Zielgroessen. */
async function fotografiere(name, basis, warteAuf) {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch();
  try {
    for (const [breite, hoehe] of [
      [1920, 1080],
      [2560, 1440],
    ]) {
      const kontext = await browser.newContext({ viewport: { width: breite, height: hoehe } });
      const seite = await kontext.newPage();
      if (basis === SERVER) await kontext.request.post(`${SERVER}/api/auth/login`, { data: { username: "chris", password: passwort } });
      await seite.goto(`${basis}/foundation?saveId=${saveId}`, { waitUntil: "domcontentloaded", timeout: 180_000 });
      await seite.locator(warteAuf).first().waitFor({ timeout: 120_000 });
      await pause(8000);
      await seite.screenshot({ path: path.join(bilder, `${name}-${breite}x${hoehe}.png`) });
      await kontext.close();
    }
  } catch (fehler) {
    pruefe(`Bild ${name}`, false, fehler.message.slice(0, 200));
  } finally {
    await browser.close();
  }
}

try {
  await main();
} catch (fehler) {
  pruefe("Ablauf ohne Abbruch", false, fehler.stack);
} finally {
  if (pc && pc.exitCode === null) await schliessePc("SIGKILL").catch(() => undefined);
  if (server && server.exitCode === null) server.kill();
  zwischen.close();
  const rot = ergebnisse.filter((e) => !e.ok).length;
  console.log(`\n${ergebnisse.length - rot} von ${ergebnisse.length} bestanden.`);
  process.exit(rot ? 1 : 0);
}
