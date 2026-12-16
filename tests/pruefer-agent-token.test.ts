import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

import { pruefTokenGueltig } from "@/lib/auth/pruefer";
import { agentTokenGueltig, erzeugeAgentToken, listeAgentTokens, sperreAgentToken } from "@/lib/auth/pruefer-tokens";
import { proxy } from "@/proxy";

let ordner: string;
let datei: string;
let env: NodeJS.ProcessEnv;
const ENV_TOKEN = "e".repeat(40);

beforeEach(() => {
  ordner = fs.mkdtempSync(path.join(os.tmpdir(), "oly-agent-"));
  datei = path.join(ordner, "pruefer-tokens.json");
  env = { OLY_PRUEFER_TOKENS_PATH: datei } as unknown as NodeJS.ProcessEnv;
});
afterEach(() => {
  vi.unstubAllEnvs();
  fs.rmSync(ordner, { recursive: true, force: true });
});

describe("Agenten-Zugang: in den Einstellungen erzeugte Tokens", () => {
  it("erzeugt olyagent_-Token, speichert nur den Hash und zeigt den Klartext nur einmal", () => {
    const { klartext, eintrag } = erzeugeAgentToken("Prüfer Cloud", env);
    expect(klartext).toMatch(/^olyagent_[A-Za-z0-9_-]{43}$/);
    const roh = fs.readFileSync(datei, "utf8");
    expect(roh).not.toContain(klartext);
    expect(roh).toContain(eintrag.id);
    expect(JSON.stringify(listeAgentTokens(env))).not.toContain("hash");
    expect(agentTokenGueltig(klartext, env)).toBe(true);
    expect(agentTokenGueltig(klartext + "x", env)).toBe(false);
    expect(agentTokenGueltig("olyagent_falsch", env)).toBe(false);
  });

  it("Sperren macht das Token sofort ungueltig, ein zweites bleibt gueltig", () => {
    const a = erzeugeAgentToken("A", env);
    const b = erzeugeAgentToken("B", env);
    expect(sperreAgentToken(a.eintrag.id, env)).toBe(true);
    expect(agentTokenGueltig(a.klartext, env)).toBe(false);
    expect(agentTokenGueltig(b.klartext, env)).toBe(true);
    expect(sperreAgentToken("gibt-es-nicht", env)).toBe(false);
    expect(listeAgentTokens(env).find((t) => t.id === a.eintrag.id)?.gesperrtAm).toBeTruthy();
  });

  it("ohne Datei ist alles zu (fail closed)", () => {
    expect(agentTokenGueltig("olyagent_irgendwas", env)).toBe(false);
  });

  it("pruefTokenGueltig nimmt beide Wege: .env-Token und erzeugtes Token", () => {
    const { klartext } = erzeugeAgentToken("A", env);
    const beide = { ...env, OLY_PRUEFER_TOKEN: ENV_TOKEN } as unknown as NodeJS.ProcessEnv;
    expect(pruefTokenGueltig(`Bearer ${ENV_TOKEN}`, beide)).toBe(true);
    expect(pruefTokenGueltig(`Bearer ${klartext}`, beide)).toBe(true);
    expect(pruefTokenGueltig(`Bearer ${klartext}`, env)).toBe(true);
    expect(pruefTokenGueltig(`Bearer ${ENV_TOKEN}`, env)).toBe(false);
    expect(pruefTokenGueltig(`Bearer ${klartext}y`, beide)).toBe(false);
  });

  it(".env-Token mit Leerzeichen oder Zeilenumbruch am Ende und \"bearer\" klein/gross geht", () => {
    const env2 = { ...env, OLY_PRUEFER_TOKEN: `${ENV_TOKEN}\r\n` } as unknown as NodeJS.ProcessEnv;
    expect(pruefTokenGueltig(`Bearer ${ENV_TOKEN}`, env2)).toBe(true);
    expect(pruefTokenGueltig(`BEARER ${ENV_TOKEN} `, env2)).toBe(true);
    expect(pruefTokenGueltig(` Bearer   ${ENV_TOKEN}`, env2)).toBe(true);
  });

  it("proxy: erzeugtes Token liest die API, schreiben wird abgelehnt", () => {
    const { klartext } = erzeugeAgentToken("A", env);
    vi.stubEnv("OLY_AUTH_ENABLED", "1");
    vi.stubEnv("OLY_AUTH_SECRET", "test-secret");
    vi.stubEnv("OLY_PRUEFER_TOKENS_PATH", datei);
    const kopf = { authorization: `Bearer ${klartext}` };
    expect(proxy(new NextRequest("http://x/api/singleplayer-state", { headers: kopf })).status).toBe(200);
    expect(proxy(new NextRequest("http://x/api/singleplayer-state", { method: "POST", headers: kopf })).status).toBe(403);
    sperreAgentToken(listeAgentTokens(env)[0].id, env);
    expect(proxy(new NextRequest("http://x/api/singleplayer-state", { headers: kopf })).status).toBe(401);
  });
});
