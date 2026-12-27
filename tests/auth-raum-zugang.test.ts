/**
 * Der Online-Raum (`lib/socket/server.ts`) mit Anmeldung: nur Angemeldete, nur an eigene Spielstände, nur auf den eigenen Platz.
 */
import { mkdtempSync } from "node:fs";
import { createServer, type Server as HttpServer } from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";

import { io, type Socket } from "socket.io-client";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { authPasswordEnvVarName, AUTH_USERNAMES } from "@/lib/auth/config";
import { createSessionCookieValue, SESSION_COOKIE_NAME } from "@/lib/auth/session-cookie";
import {
  createChrisFrankyTeamControlSetting,
  DEFAULT_ACTIVE_OWNER_ID,
  FRANKY_OWNER_ID,
} from "@/lib/foundation/team-control-settings";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { resetDatabaseForTests } from "@/lib/persistence/sqlite";
import { resetRuntimeRoomsForTests } from "@/lib/room/room-store";
import { ensureSocketServer } from "@/lib/socket/server";

const [VERWALTER, FRANKY] = AUTH_USERNAMES;
let http: HttpServer;
let adresse: string;
let saveVonChris: string;
let saveVonFranky: string;
const offen: Socket[] = [];

beforeAll(async () => {
  vi.stubEnv("OLY_AUTH_ENABLED", "1");
  vi.stubEnv("OLY_AUTH_SECRET", "test-geheimnis");
  vi.stubEnv("OLY_ZUGAENGE_PATH", path.join(mkdtempSync(path.join(os.tmpdir(), "oly-raum-")), "zugaenge.json"));
  for (const name of AUTH_USERNAMES) vi.stubEnv(authPasswordEnvVarName(name), `test-${name}`);
  resetDatabaseForTests();
  resetRuntimeRoomsForTests();
  const persistence = createPersistenceService();
  const anlegen = (name: string, ownerId: string) => {
    const save = persistence.createFreshSeasonOneSave({ name, ownerId });
    const team = save.gameState.teams[0]!;
    persistence.saveSingleplayerState(save.saveId, {
      ...save.gameState,
      seasonState: {
        ...save.gameState.seasonState,
        teamControlSettings: { [team.teamId]: createChrisFrankyTeamControlSetting(team, "chris") },
      },
    });
    return save.saveId;
  };
  saveVonChris = anlegen("Chris", DEFAULT_ACTIVE_OWNER_ID);
  saveVonFranky = anlegen("Franky", FRANKY_OWNER_ID);
  http = createServer();
  globalThis.__olyIo = undefined;
  ensureSocketServer(http);
  await new Promise<void>((fertig) => http.listen(0, fertig));
  adresse = `http://127.0.0.1:${(http.address() as AddressInfo).port}`;
}, 120_000);

afterEach(() => offen.splice(0).forEach((socket) => socket.disconnect()));
afterAll(async () => {
  await new Promise<void>((fertig) => void globalThis.__olyIo?.close(() => fertig()));
  globalThis.__olyIo = undefined;
  vi.unstubAllEnvs();
});

/** Sitzung wie nach der Anmeldung; Mitspieler brauchen dafür ein eigenes Passwort, hier zählt nur die Kennung. */
const cookie = (name: (typeof AUTH_USERNAMES)[number]) => `${SESSION_COOKIE_NAME}=${createSessionCookieValue(name)!}`;

function verbinde(kopf?: string) {
  const socket = io(adresse, { transports: ["websocket"], reconnection: false, extraHeaders: kopf ? { cookie: kopf } : {} });
  offen.push(socket);
  return new Promise<Socket>((ok, fehler) => {
    socket.on("connect", () => ok(socket));
    socket.on("connect_error", fehler);
  });
}

function antwort(socket: Socket, ereignis: string, daten: unknown) {
  return new Promise<{ art: "ok" | "fehler"; daten: any }>((fertig) => {
    socket.once("roomJoined", (daten) => fertig({ art: "ok", daten }));
    socket.once("roomError", (daten) => fertig({ art: "fehler", daten }));
    socket.emit(ereignis, daten);
  });
}

describe("Online-Raum mit Anmeldung", () => {
  it("lässt ohne Sitzung und mit kaputtem Cookie niemanden herein", async () => {
    await expect(verbinde()).rejects.toThrow("nicht_angemeldet");
    await expect(verbinde(`${SESSION_COOKIE_NAME}=unsinn`)).rejects.toThrow("nicht_angemeldet");
    await expect(verbinde(`${SESSION_COOKIE_NAME}=%E0%A4%A`)).rejects.toThrow("nicht_angemeldet");
  });

  it("bindet keinen fremden Spielstand an den Raum, den eigenen schon; der Verwalter darf beide", async () => {
    // Franky hat hier kein eigenes Passwort gesetzt; die Sitzung entsteht deshalb erst nach dem Einrichten.
    await richteEin(FRANKY);
    const franky = await verbinde(cookie(FRANKY));
    const gebunden = async (socket: Socket, saveId: string) =>
      (await antwort(socket, "createRoom", { saveId })).daten.state.multiplayerRoom.saveId;
    expect(await gebunden(franky, saveVonChris)).not.toBe(saveVonChris);
    expect(await gebunden(await verbinde(cookie(FRANKY)), saveVonFranky)).toBe(saveVonFranky);
    expect(await gebunden(await verbinde(cookie(VERWALTER)), saveVonChris)).toBe(saveVonChris);
    // Auch wer dort nur ein Team führt, öffnet keinen zweiten Raum darauf.
    const persistence = createPersistenceService();
    const save = persistence.getSaveById(saveVonChris)!;
    const team = save.gameState.teams[1]!;
    persistence.saveSingleplayerState(saveVonChris, {
      ...save.gameState,
      seasonState: {
        ...save.gameState.seasonState,
        teamControlSettings: {
          ...save.gameState.seasonState.teamControlSettings,
          [team.teamId]: createChrisFrankyTeamControlSetting(team, "franky"),
        },
      },
    });
    expect(await gebunden(await verbinde(cookie(FRANKY)), saveVonChris)).not.toBe(saveVonChris);
  });

  it("ein fremdes Sitz-Token reicht nicht", async () => {
    await richteEin(FRANKY);
    const chris = await verbinde(cookie(VERWALTER));
    const raum = await antwort(chris, "createRoom", {});
    const franky = await verbinde(cookie(FRANKY));
    const versuch = await antwort(franky, "rejoinRoom", { roomCode: raum.daten.roomCode, seatToken: raum.daten.seatToken });
    expect(versuch.art).toBe("fehler");
    expect((await antwort(franky, "joinRoom", { roomCode: raum.daten.roomCode })).art).toBe("ok");
  });

  it("eine ungültig gewordene Sitzung endet auch in der offenen Verbindung", async () => {
    const chris = await verbinde(cookie(VERWALTER));
    vi.stubEnv("OLY_AUTH_SECRET", "neues-geheimnis");
    const getrennt = new Promise<string>((fertig) => chris.once("disconnect", fertig));
    chris.emit("createRoom", {});
    expect(await getrennt).toBe("io server disconnect");
    vi.stubEnv("OLY_AUTH_SECRET", "test-geheimnis");
  });
});

/** Eigenes Passwort setzen, damit die Sitzung des Mitspielers gilt. */
async function richteEin(name: (typeof AUTH_USERNAMES)[number]) {
  const { legeZugangFest, oeffneFenster, zugang } = await import("@/lib/auth/zugaenge");
  oeffneFenster(name, "start-wort");
  const nr = zugang(name).fenster?.nr;
  if (!nr || !legeZugangFest(name, "eigenes-test-wort", "a@example.org", nr)) throw new Error("Zugang nicht angelegt");
}
