// Dateizugriff des Regel-Wächters (lokal unter .claude/pm/, Sync auf Branch pm-waechter via scripts/pm-status.mjs).
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import os from "node:os";
import { leseJsonl } from "./waechter-kern.mjs";

export function projektDir() {
  return process.env.CLAUDE_PROJECT_DIR || process.cwd();
}

export function pmDir() {
  // Tests (Vitest) schreiben nie ins echte Register: ohne OLY_PM_DIR landen sie in einem Temp-Verzeichnis.
  const imTest = !!(process.env.VITEST || process.env.NODE_ENV === "test");
  const d =
    process.env.OLY_PM_DIR ||
    (imTest ? path.join(os.tmpdir(), "oly-pm-test") : path.join(projektDir(), ".claude", "pm"));
  mkdirSync(d, { recursive: true });
  return d;
}

const STANDARD_CONFIG = {
  _kommentar: "legt Chris fest: tageskontingent_tokens = geschaetzter Tagesverbrauch (input+output+cache_creation) = 100 %. 0 = Warnung aus.",
  tageskontingent_tokens: 0,
  phase: "konzept",
};

export function leseConfig() {
  const p = path.join(pmDir(), "config.json");
  if (!existsSync(p)) {
    try {
      writeFileSync(p, JSON.stringify(STANDARD_CONFIG, null, 2) + "\n");
    } catch {
      /* egal */
    }
    return { ...STANDARD_CONFIG };
  }
  try {
    return { ...STANDARD_CONFIG, ...JSON.parse(readFileSync(p, "utf8")) };
  } catch {
    return { ...STANDARD_CONFIG };
  }
}

export function leseDatei(name) {
  const p = path.join(pmDir(), name);
  return existsSync(p) ? readFileSync(p, "utf8") : "";
}

export function leseRegister() {
  return leseJsonl(leseDatei("register.jsonl"));
}

export function leseVerstoesse() {
  return leseJsonl(leseDatei("verstoesse.jsonl"));
}

export function haengeAn(name, objekt) {
  appendFileSync(path.join(pmDir(), name), JSON.stringify(objekt) + "\n");
}

// Nach jedem 5. Registereintrag Sync im Hintergrund anstoßen (fail-open, ohne Warten).
export function syncNachFuenfEintraegen() {
  try {
    if (process.env.VITEST || process.env.NODE_ENV === "test") return;
    const n = leseRegister().length;
    if (n > 0 && n % 5 === 0) {
      const skript = path.join(projektDir(), "scripts", "pm-status.mjs");
      if (!existsSync(skript)) return;
      const kind = spawn(process.execPath, [skript, "--sync", "--leise"], {
        detached: true,
        stdio: "ignore",
        cwd: projektDir(),
        env: process.env,
      });
      kind.unref();
    }
  } catch {
    /* fail-open */
  }
}

// Schlüsselnamen der Hook-Eingabe protokollieren (höchstens 3 je Ereignis), damit man sieht, was wirklich ankommt.
export function protokolliereFelder(ereignis, input) {
  try {
    const p = path.join(pmDir(), "hook-felder.jsonl");
    const bisher = existsSync(p) ? leseJsonl(readFileSync(p, "utf8")).filter((x) => x.ereignis === ereignis).length : 0;
    if (bisher >= 3) return;
    const felder = Object.keys(input || {});
    const antwort = input && input.tool_response && typeof input.tool_response === "object" ? Object.keys(input.tool_response) : undefined;
    appendFileSync(p, JSON.stringify({ ereignis, t: Date.now(), felder, tool_response_felder: antwort }) + "\n");
  } catch {
    /* egal */
  }
}

export function leseStdin() {
  try {
    return readFileSync(0, "utf8");
  } catch {
    return "";
  }
}

export function warnung(text) {
  process.stdout.write(JSON.stringify({ systemMessage: `[regel-waechter] ${text}` }) + "\n");
}
