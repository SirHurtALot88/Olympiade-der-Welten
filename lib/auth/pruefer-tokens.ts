import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

/**
 * AGENTEN-ZUGANG (16.12., Chris): in den Einstellungen erzeugte Lese-Tokens fuer Agenten, zusaetzlich zu `OLY_PRUEFER_TOKEN` aus der .env.
 *
 * Ein Token ist `olyagent_` + 32 Zufallsbytes (base64url). Gespeichert wird NUR der SHA-256-Hash plus Beschriftung und Zeitstempel, nie der Klartext;
 * der Klartext wird genau einmal beim Erzeugen angezeigt. Ablage: `pruefer-tokens.json` neben der SQLite-Datei (Volume `oly-data`), bewusst NICHT in
 * der SQLite selbst: Spielstand-Zurueckspielen und der Spiegel auf `live-save` duerfen Zugaenge weder loeschen noch verbreiten. `proxy.ts` laeuft ohne
 * Datenbankzugriff, deshalb reicht hier eine kleine Datei (mit mtime-Zwischenspeicher).
 * Rechte sind dieselben wie beim .env-Pruefer: nur Lesen (`lib/auth/pruefer.ts`, `proxy.ts`).
 */
export const AGENT_TOKEN_PRAEFIX = "olyagent_";
const DATEI_NAME = "pruefer-tokens.json";

export type AgentTokenEintrag = {
  id: string;
  label: string;
  /** SHA-256 des Klartexts, hex. */
  hash: string;
  /** Letzte vier Zeichen des Klartexts, nur zum Wiedererkennen in der Liste. */
  ende: string;
  erstelltAm: string;
  gesperrtAm: string | null;
};

export type AgentTokenOeffentlich = Omit<AgentTokenEintrag, "hash">;

export function agentTokenDatei(env: NodeJS.ProcessEnv = process.env): string {
  if (env.OLY_PRUEFER_TOKENS_PATH) return env.OLY_PRUEFER_TOKENS_PATH;
  if (env.OLY_APP_SQLITE_PATH) return path.join(path.dirname(env.OLY_APP_SQLITE_PATH), DATEI_NAME);
  return path.join(/*turbopackIgnore: true*/ process.cwd(), "data", "persistence", DATEI_NAME);
}

const zwischenspeicher = new Map<string, { mtimeMs: number; eintraege: AgentTokenEintrag[] }>();

function lies(datei: string): AgentTokenEintrag[] {
  let stat: fs.Stats;
  try {
    stat = fs.statSync(datei);
  } catch {
    return [];
  }
  const gemerkt = zwischenspeicher.get(datei);
  if (gemerkt && gemerkt.mtimeMs === stat.mtimeMs) return gemerkt.eintraege;
  let eintraege: AgentTokenEintrag[] = [];
  try {
    const roh = JSON.parse(fs.readFileSync(datei, "utf8")) as { tokens?: unknown };
    if (Array.isArray(roh.tokens)) {
      eintraege = roh.tokens.filter(
        (t): t is AgentTokenEintrag => !!t && typeof t === "object" && typeof (t as AgentTokenEintrag).hash === "string" && typeof (t as AgentTokenEintrag).id === "string",
      );
    }
  } catch {
    eintraege = [];
  }
  zwischenspeicher.set(datei, { mtimeMs: stat.mtimeMs, eintraege });
  return eintraege;
}

function schreibe(datei: string, eintraege: AgentTokenEintrag[]) {
  fs.mkdirSync(path.dirname(datei), { recursive: true });
  const temp = `${datei}.${process.pid}.tmp`;
  fs.writeFileSync(temp, JSON.stringify({ tokens: eintraege }, null, 2), { mode: 0o600 });
  fs.renameSync(temp, datei);
  zwischenspeicher.delete(datei);
}

function hashHex(wert: string): string {
  return createHash("sha256").update(wert, "utf8").digest("hex");
}

function oeffentlich(e: AgentTokenEintrag): AgentTokenOeffentlich {
  return { id: e.id, label: e.label, ende: e.ende, erstelltAm: e.erstelltAm, gesperrtAm: e.gesperrtAm };
}

export function listeAgentTokens(env: NodeJS.ProcessEnv = process.env): AgentTokenOeffentlich[] {
  return lies(agentTokenDatei(env)).map(oeffentlich);
}

/** Erzeugt ein Token und gibt den Klartext EINMAL zurueck. */
export function erzeugeAgentToken(label: string, env: NodeJS.ProcessEnv = process.env): { klartext: string; eintrag: AgentTokenOeffentlich } {
  const datei = agentTokenDatei(env);
  const klartext = AGENT_TOKEN_PRAEFIX + randomBytes(32).toString("base64url");
  const eintrag: AgentTokenEintrag = {
    id: randomUUID(),
    label: label.trim().slice(0, 60) || "Agent",
    hash: hashHex(klartext),
    ende: klartext.slice(-4),
    erstelltAm: new Date().toISOString(),
    gesperrtAm: null,
  };
  schreibe(datei, [...lies(datei), eintrag]);
  return { klartext, eintrag: oeffentlich(eintrag) };
}

export function sperreAgentToken(id: string, env: NodeJS.ProcessEnv = process.env): boolean {
  const datei = agentTokenDatei(env);
  const alle = lies(datei);
  const ziel = alle.find((t) => t.id === id);
  if (!ziel) return false;
  if (ziel.gesperrtAm) return true;
  schreibe(
    datei,
    alle.map((t) => (t.id === id ? { ...t, gesperrtAm: new Date().toISOString() } : t)),
  );
  return true;
}

/** Zeitkonstanter Abgleich des Klartexts mit den nicht gesperrten Eintraegen. Fail closed bei fehlender Datei. */
export function agentTokenGueltig(klartext: string, env: NodeJS.ProcessEnv = process.env): boolean {
  if (!klartext.startsWith(AGENT_TOKEN_PRAEFIX)) return false;
  const eintraege = lies(agentTokenDatei(env));
  if (eintraege.length === 0) return false;
  const gesucht = Buffer.from(hashHex(klartext), "hex");
  let treffer = false;
  for (const e of eintraege) {
    if (e.gesperrtAm) continue;
    const bekannt = Buffer.from(e.hash, "hex");
    if (bekannt.length === gesucht.length && timingSafeEqual(bekannt, gesucht)) treffer = true;
  }
  return treffer;
}
