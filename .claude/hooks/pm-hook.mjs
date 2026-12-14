#!/usr/bin/env node
// Übrige Hooks des Regel-Wächters. Aufruf: node pm-hook.mjs <ende|bash|prompt|start>
//   ende   SubagentStop und PostToolUse(Agent|Task): Ende und Tokens ins Register
//   bash   PreToolUse(Bash): Messlauf in der Konzeptphase melden (blockiert nie)
//   prompt UserPromptSubmit: offene Verstöße als Kontext ausgeben
//   start  SessionStart: Sync holen, Kurzzeile, Bibel-Kern
// Fail-open: Fehler führen nie zu einem Abbruch.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import {
  agentIdAusPfad, autoVerstoesse, bibelKern, hatLaufendeHintergrundarbeit, kontextFuerVerstoesse, neuerVerstoss, ordneEndeZu, pruefeBashBefehl,
  summiereTokens, tageswarnungsVerstoss, tokensAusToolResponse,
} from "./waechter-kern.mjs";
import {
  abgleichOffene, haengeAn, leseConfig, leseRegister, leseStdin, leseVerstoesse, projektDir, protokolliereFelder, syncNachFuenfEintraegen,
  toteSitzungen, warnung,
} from "./pm-io.mjs";

const modus = process.argv[2];
const jetzt = Date.now();

function schreibeVerstoesse(neu) {
  for (const v of neu) if (v) haengeAn("verstoesse.jsonl", v);
}

function parse(raw) {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function ende(input) {
  const ereignis = input.hook_event_name || "";
  protokolliereFelder(`${ereignis}:ende`, input);
  const register = leseRegister();
  const tr = input.tool_response && typeof input.tool_response === "object" ? input.tool_response : null;
  const agentId = input.agent_id || (tr && (tr.agentId || tr.agent_id)) || "";
  const sessionId = input.session_id || "unbekannt";

  if (ereignis === "PostToolUse") {
    const istAsync = tr && (tr.isAsync || tr.status === "async_launched");
    const zu = ordneEndeZu(register, { agentId, toolUseId: input.tool_use_id });
    if (istAsync) {
      // Hintergrund-Agent gestartet, noch nicht beendet: nur Zuordnung merken.
      if (zu.start && agentId) haengeAn("register.jsonl", { typ: "zuordnung", id: zu.start.id, t: jetzt, agent_id: agentId, ausgabe: (tr && tr.outputFile) || "" });
      return;
    }
    if (!zu.start || zu.start.hatEnde) return;
    haengeAn("register.jsonl", {
      typ: "ende", id: zu.start.id, t: jetzt, session_id: sessionId, agent_id: agentId, quelle: "PostToolUse",
      tokens: tokensAusToolResponse(tr), geschaetzt: zu.geschaetzt,
    });
    return;
  }

  // SubagentStop: die Kennung kommt aus agent_id, sonst aus dem Dateinamen des Agenten-Transkripts (agent-<id>.jsonl).
  const stopId = input.agent_id || agentIdAusPfad(input.agent_transcript_path);
  const zu = ordneEndeZu(register, { agentId: stopId, toolUseId: "" });
  if (!zu.start || zu.start.hatEnde) return;
  if (hatLaufendeHintergrundarbeit(input)) {
    // Agent wartet nur auf eigene Hintergrundarbeit: noch kein Ende. Der Abgleich (Transkript) entscheidet später.
    haengeAn("register.jsonl", { typ: "stop-offen", id: zu.start.id, t: jetzt, agent_id: stopId, offen: Array.isArray(input.background_tasks) ? input.background_tasks.length : 1 });
    return;
  }
  let tokens = null;
  const pfad = input.agent_transcript_path;
  if (pfad && existsSync(pfad)) {
    try {
      tokens = summiereTokens(readFileSync(pfad, "utf8"));
    } catch {
      /* Transcript nicht lesbar */
    }
  }
  haengeAn("register.jsonl", {
    typ: "ende", id: zu.start.id, t: jetzt, session_id: sessionId, agent_id: stopId, quelle: "SubagentStop",
    tokens, geschaetzt: !tokens,
  });
}

function nachEnde(sessionId) {
  abgleichOffene(leseRegister(), jetzt);
  const register = leseRegister();
  const verstoesse = leseVerstoesse();
  const config = leseConfig();
  const neu = [];
  const w = tageswarnungsVerstoss(register, verstoesse, config, jetzt);
  if (w) neu.push(w);
  neu.push(...autoVerstoesse(register, verstoesse.concat(neu), jetzt, sessionId, toteSitzungen(register, jetzt, sessionId)));
  schreibeVerstoesse(neu);
  syncNachFuenfEintraegen();
  if (neu.length) process.stdout.write(JSON.stringify({ systemMessage: `[regel-waechter] ${neu.map((v) => v.text).join(" | ")}` }) + "\n");
}

function bash(input) {
  const befehl = input.tool_input && input.tool_input.command;
  const v = pruefeBashBefehl(befehl, leseConfig(), jetzt, input.session_id);
  if (!v) return;
  const n = neuerVerstoss(leseVerstoesse(), v, jetzt);
  if (!n) return;
  haengeAn("verstoesse.jsonl", n);
  process.stdout.write(JSON.stringify({ systemMessage: `[regel-waechter] ${n.text}` }) + "\n");
}

function prompt(sessionId) {
  abgleichOffene(leseRegister(), jetzt);
  const register = leseRegister();
  let verstoesse = leseVerstoesse();
  const neu = autoVerstoesse(register, verstoesse, jetzt, sessionId, toteSitzungen(register, jetzt, sessionId));
  const w = tageswarnungsVerstoss(register, verstoesse.concat(neu), leseConfig(), jetzt);
  if (w) neu.push(w);
  schreibeVerstoesse(neu);
  verstoesse = verstoesse.concat(neu);
  const text = kontextFuerVerstoesse(verstoesse, 10, sessionId);
  if (text) process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: "UserPromptSubmit", additionalContext: text } }) + "\n");
}

function start(sessionId) {
  const dir = projektDir();
  const skript = path.join(dir, "scripts", "pm-status.mjs");
  const zeilen = [];
  if (existsSync(skript)) {
    spawnSync(process.execPath, [skript, "--sync", "--leise"], { cwd: dir, timeout: 25000, stdio: "ignore" });
    const r = spawnSync(process.execPath, [skript, "--kurz", ...(sessionId ? ["--sitzung", sessionId] : [])], { cwd: dir, timeout: 5000, encoding: "utf8" });
    if (r.stdout && r.stdout.trim()) zeilen.push(r.stdout.trim());
  }
  // Bibel ist seit 14.12. in Themen-Dateien aufgeteilt; der Kern steht in kern-ton.md (spiel-bibel.md ist nur Verzeichnis).
  const bibel = path.join(dir, "docs/design/spiel-bibel/kern-ton.md");
  if (existsSync(bibel)) {
    const kern = bibelKern(readFileSync(bibel, "utf8"));
    if (kern) zeilen.push(kern);
  }
  if (zeilen.length) process.stdout.write(zeilen.join("\n\n") + "\n");
}

try {
  const input = modus === "start" || modus === "prompt" ? parse(leseStdin()) || {} : parse(leseStdin());
  if (modus === "ende") {
    if (!input) throw new Error("JSON unlesbar");
    ende(input);
    nachEnde(input.session_id || "");
  } else if (modus === "bash") {
    if (!input) throw new Error("JSON unlesbar");
    bash(input);
  } else if (modus === "prompt") prompt((input && input.session_id) || "");
  else if (modus === "start") start((input && input.session_id) || "");
} catch (err) {
  try {
    warnung(`fail-open (${modus}): ${err && err.message}`);
  } catch {
    /* egal */
  }
}
process.exit(0);
