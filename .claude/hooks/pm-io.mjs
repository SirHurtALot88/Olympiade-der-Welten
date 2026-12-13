// Dateizugriff des Regel-Wächters (lokal unter .claude/pm/, Sync auf Branch pm-waechter via scripts/pm-status.mjs).
import { appendFileSync, closeSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, readSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import os from "node:os";
import { agentenListe, leseJsonl, summiereTokens, transkriptKandidaten, transkriptZustand } from "./waechter-kern.mjs";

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

// Hook-Eingaben protokollieren (höchstens 8 je Ereignis), damit man sieht, was wirklich ankommt: Feldnamen plus ein paar
// unkritische Werte (Kennungen, Typen, Anzahl/Art der Hintergrundaufgaben, Dateiname des Agenten-Transkripts). Nie Prompt- oder Antworttexte.
export function protokolliereFelder(ereignis, input) {
  try {
    const p = path.join(pmDir(), "hook-felder.jsonl");
    const bisher = existsSync(p) ? leseJsonl(readFileSync(p, "utf8")).filter((x) => x.ereignis === ereignis).length : 0;
    if (bisher >= 8) return;
    const felder = Object.keys(input || {});
    const tr = input && input.tool_response && typeof input.tool_response === "object" ? input.tool_response : null;
    const bt = input && input.background_tasks;
    const werte = {
      session_id: input && input.session_id,
      agent_id: input && input.agent_id,
      agent_type: input && input.agent_type,
      tool_use_id: input && input.tool_use_id,
      agent_transcript: input && input.agent_transcript_path ? path.basename(String(input.agent_transcript_path)) : undefined,
      background_tasks: Array.isArray(bt) ? { anzahl: bt.length, felder: bt[0] && typeof bt[0] === "object" ? Object.keys(bt[0]) : undefined } : bt === undefined ? undefined : typeof bt,
      tr_agentId: tr ? tr.agentId : undefined,
      tr_outputFile: tr && tr.outputFile ? path.basename(String(tr.outputFile)) : undefined,
    };
    appendFileSync(p, JSON.stringify({ ereignis, t: Date.now(), felder, tool_response_felder: tr ? Object.keys(tr) : undefined, werte }) + "\n");
  } catch {
    /* egal */
  }
}

// ---------- Ende über das Transkript, Sitzungen, die nicht mehr laufen ----------

const SITZUNG_STILL_MS = 60 * 60 * 1000;

function mtimeOder0(p) {
  try {
    return statSync(p).mtimeMs;
  } catch {
    return 0;
  }
}

// true/false = Sitzungs-Transkript samt Agenten-Transkripten zuletzt vor kurzer Zeit/lange nicht geschrieben; null = nicht prüfbar (Datei nicht auf dieser Maschine).
export function sitzungLebt(transcriptPfad, jetzt) {
  try {
    if (!transcriptPfad || !existsSync(transcriptPfad)) return null;
    let neueste = mtimeOder0(transcriptPfad);
    const dir = path.join(String(transcriptPfad).replace(/\.jsonl$/, ""), "subagents");
    if (existsSync(dir)) for (const f of readdirSync(dir)) neueste = Math.max(neueste, mtimeOder0(path.join(dir, f)));
    return jetzt - neueste < SITZUNG_STILL_MS;
  } catch {
    return null;
  }
}

// Menge der Sitzungen mit offenen Einträgen, die erkennbar nicht mehr laufen (eigene Sitzung nie).
export function toteSitzungen(register, jetzt, eigeneSitzung) {
  const tot = new Set();
  try {
    const pfade = new Map();
    for (const a of agentenListe(register)) if (!a.hatEnde && a.session_id !== eigeneSitzung && a.transcript_pfad) pfade.set(a.session_id, a.transcript_pfad);
    for (const [sid, pfad] of pfade) if (sitzungLebt(pfad, jetzt) === false) tot.add(sid);
  } catch {
    /* fail-open: nichts als tot melden */
  }
  return tot;
}

function leseEnde(pfad, bytes) {
  const fd = openSync(pfad, "r");
  try {
    const groesse = statSync(pfad).size;
    const n = Math.min(groesse, bytes);
    const buf = Buffer.alloc(n);
    readSync(fd, buf, 0, n, groesse - n);
    return buf.toString("utf8");
  } finally {
    closeSync(fd);
  }
}

// Abgleich: offene Starts mit bekannter Agent-ID anhand ihres Transkripts als beendet erkennen und ein Ende ins Register schreiben.
// Fängt Enden, die SubagentStop/PostToolUse nicht geliefert haben. Fail-open; gibt die Zahl neu erkannter Enden zurück.
export function abgleichOffene(register, jetzt) {
  let n = 0;
  try {
    for (const a of agentenListe(register)) {
      if (a.hatEnde || !a.agent_id || jetzt - a.t > 24 * 3600 * 1000) continue;
      try {
        const pfad = transkriptKandidaten(a).find((x) => existsSync(x));
        if (!pfad) continue;
        const zustand = transkriptZustand(leseEnde(pfad, 256 * 1024), mtimeOder0(pfad), jetzt);
        if (zustand === "laeuft") continue;
        let tokens = null;
        try {
          if (statSync(pfad).size < 40 * 1024 * 1024) tokens = summiereTokens(readFileSync(pfad, "utf8"));
        } catch {
          /* Tokens unbekannt */
        }
        haengeAn("register.jsonl", {
          typ: "ende", id: a.id, t: jetzt, session_id: a.session_id, agent_id: a.agent_id, quelle: "Abgleich", grund: zustand,
          tokens, geschaetzt: !tokens,
        });
        n++;
      } catch {
        /* dieser Agent nicht prüfbar */
      }
    }
  } catch {
    /* fail-open */
  }
  return n;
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
