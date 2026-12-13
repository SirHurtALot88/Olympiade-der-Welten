#!/usr/bin/env node
// Regel-Wächter-Status (Chris, 08.12.): Agenten, Tokens, Verstöße. Doku: docs/regeln/arbeitsweise.md, Abschnitt "Regel-Wächter (12.12.)".
//   node scripts/pm-status.mjs                       Gesamtbild
//   node scripts/pm-status.mjs --alle                alle Sitzungen (Standard: nur die eigene, CLAUDE_CODE_SESSION_ID bzw. --sitzung <id>)
//   node scripts/pm-status.mjs --kurz                eine Zeile (SessionStart)
//   node scripts/pm-status.mjs --verwerfen-alt       verwaiste Einträge (ohne Ende, älter als 6 h oder Sitzung läuft nicht mehr) als beendet abschließen
//   node scripts/pm-status.mjs --nachtrag <agent-id|beschreibung> <tokens>
//   node scripts/pm-status.mjs --verwerfen <start-id-anfang> "<grund>"   Start (z. B. Testdaten) als nie gewesen markieren
//   node scripts/pm-status.mjs --verstoss "<text>"
//   node scripts/pm-status.mjs --erledigt <id> "<was getan>"
//   node scripts/pm-status.mjs --sync [--leise]      Branch pm-waechter holen, zusammenführen, pushen (fail-open)
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const hierDir = path.dirname(fileURLToPath(import.meta.url));
const projekt = process.env.CLAUDE_PROJECT_DIR || path.resolve(hierDir, "..");
const hooks = path.join(projekt, ".claude", "hooks");
const kern = await import(path.join(hooks, "waechter-kern.mjs"));
const io = await import(path.join(hooks, "pm-io.mjs"));
const jetzt = Date.now();
const args = process.argv.slice(2);
const leise = args.includes("--leise");
const sitzungArg = args.includes("--sitzung") ? args[args.indexOf("--sitzung") + 1] : "";
// Standard: die eigene Sitzung. Ohne Kennung (z. B. von Hand in einer fremden Shell) alle.
const sitzung = args.includes("--alle") ? "" : sitzungArg || process.env.CLAUDE_CODE_SESSION_ID || "";
const BRANCH = "pm-waechter";
const DATEIEN = ["register.jsonl", "verstoesse.jsonl"];

const fmt = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} Mio` : n >= 1e3 ? `${Math.round(n / 1e3)} k` : String(n));
const zeit = (t) => new Date(t).toTimeString().slice(0, 5);

function holeBericht(fuerSitzung = sitzung) {
  io.abgleichOffene(io.leseRegister(), jetzt);
  const register = io.leseRegister();
  const tot = io.toteSitzungen(register, jetzt, fuerSitzung);
  return { register, tot, b: kern.bericht(register, io.leseVerstoesse(), io.leseConfig(), jetzt, fuerSitzung, tot) };
}

function zeigeBericht() {
  const { b } = holeBericht();
  const out = [];
  const wer = sitzung ? `Sitzung ${sitzung.slice(0, 8)}` : "alle Sitzungen";
  out.push(`Aktive Agenten: ${b.aktiv.length}/${kern.MAX_AGENTEN} (${wer}; Grenze gilt je Sitzung${sitzung && b.andereSitzungenAktiv ? `; in ${b.andereSitzungenAktiv} anderen Sitzungen laufen ebenfalls welche, --alle zeigt sie` : ""})`);
  for (const a of b.aktiv) out.push(`  ${a.id.slice(0, 12)}  ${a.modell.padEnd(7)} seit ${zeit(a.t)}  [${a.bereich}] ${a.beschreibung}${sitzung ? "" : `  (${String(a.session_id).slice(0, 8)})`}`);
  if (b.verwaist.length) {
    out.push(`Verwaist (nicht mitgezaehlt, ohne Ende; --verwerfen-alt raeumt auf): ${b.verwaist.length}`);
    for (const a of b.verwaist) out.push(`  ${a.id.slice(0, 12)}  ${a.modell.padEnd(7)} seit ${new Date(a.t).toISOString().slice(5, 16).replace("T", " ")}  (${String(a.session_id).slice(0, 8)}) ${a.beschreibung}`);
  }
  out.push(`Opus/Fable heute: ${b.opusFableHeute.length}`);
  for (const a of b.opusFableHeute) out.push(`  ${a.modell} ${zeit(a.t)} ${a.beschreibung} -- Grund: ${a.grund || "(KEINER)"}`);
  const pct = b.anteilHeute === null ? "Kontingent nicht gesetzt (config.json, legt Chris fest)" : `${Math.round(b.anteilHeute * 100)} % des Kontingents`;
  out.push(`Tokens heute: ${fmt(b.tokensHeute)} (${pct}); Woche: ${fmt(b.tokensWoche)}`);
  if (b.stufe) out.push(`  WARNUNG: Tagesverbrauch >= ${Math.round(b.stufe * 100)} %`);
  out.push("Je Bereich (heute / Woche):");
  const bereiche = new Set([...Object.keys(b.bereichHeute), ...Object.keys(b.bereichWoche)]);
  for (const k of bereiche) out.push(`  ${k.padEnd(16)} ${fmt(b.bereichHeute[k] || 0).padStart(8)} / ${fmt(b.bereichWoche[k] || 0).padStart(8)}`);
  out.push("Je Agent (Woche):");
  for (const a of b.wocheListe) {
    const tk = a.tokens ? fmt(a.tokens.gesamt) + (a.geschaetzt ? " (geschaetzt)" : "") + (a.manuell ? " (von Hand)" : "") : "?";
    out.push(`  ${a.id.slice(0, 12)}  ${a.modell.padEnd(7)} ${tk.padStart(18)}  ${a.beschreibung}${a.hatEnde ? "" : "  [laeuft]"}`);
  }
  out.push(`Offene Verstoesse: ${b.offen.length}`);
  for (const v of b.offen) out.push(`  ${v.id} [${v.art}] ${v.text}`);
  console.log(out.join("\n"));
}

function verwerfenAlt() {
  // Immer über alle Sitzungen: Verwaiste stammen meist aus fremden oder beendeten Sitzungen.
  const { b } = holeBericht("");
  for (const a of b.verwaist) {
    io.haengeAn("register.jsonl", { typ: "ende", id: a.id, t: jetzt, session_id: a.session_id, agent_id: a.agent_id || "", quelle: "verwaist", tokens: null, geschaetzt: true });
  }
  console.log(`Verwaiste Eintraege abgeschlossen: ${b.verwaist.length} (Register bleibt erhalten, sie stehen nun als beendet ohne Tokens).`);
}

function zeigeKurz() {
  const { b } = holeBericht();
  const anteil = b.anteilHeute === null ? "Kontingent offen" : `${Math.round(b.anteilHeute * 100)} %`;
  console.log(
    `[regel-waechter] Agenten aktiv ${b.aktiv.length}/${kern.MAX_AGENTEN}, Opus/Fable heute ${b.opusFableHeute.length}, Tokens heute ${fmt(b.tokensHeute)} (${anteil}), offene Verstoesse ${b.offen.length}. Regeln 08.12.: max. 5 Agenten, Umsetzung Sonnet, Modell-Grund fuer Opus/Fable.`,
  );
}

function nachtrag(ziel, tokensText) {
  const m = /^(\d+(?:[.,]\d+)?)\s*(k|m|mio)?$/i.exec(String(tokensText || "").trim());
  const tokens = m ? Math.round(Number(m[1].replace(",", ".")) * ({ k: 1e3, m: 1e6, mio: 1e6 }[(m[2] || "").toLowerCase()] || 1)) : NaN;
  if (!ziel || !Number.isFinite(tokens) || tokens <= 0) throw new Error('Aufruf: --nachtrag <agent-id|beschreibung> <tokens>');
  const liste = kern.agentenListe(io.leseRegister());
  const z = ziel.toLowerCase();
  const treffer = liste.filter((a) => a.id.toLowerCase().startsWith(z) || (a.agent_id || "").toLowerCase().startsWith(z)).concat(
    liste.filter((a) => (a.beschreibung || "").toLowerCase().includes(z)),
  );
  const a = treffer.sort((x, y) => y.t - x.t)[0];
  if (!a) throw new Error(`Kein Agent gefunden fuer "${ziel}"`);
  io.haengeAn("register.jsonl", { typ: "nachtrag", id: a.id, t: jetzt, tokens: { ...kern.leereTokens(), gesamt: tokens }, manuell: true });
  console.log(`Nachgetragen: ${a.id} (${a.beschreibung}) = ${fmt(tokens)} Tokens`);
}

function verstoss(text) {
  if (!text) throw new Error('Aufruf: --verstoss "<text>"');
  const v = kern.neuerVerstoss([], { art: "manuell", text, session_id: "manuell" }, jetzt);
  io.haengeAn("verstoesse.jsonl", v);
  console.log(`Verstoss eingetragen: ${v.id}`);
}

function verwerfen(id, grund) {
  if (!id || !grund) throw new Error('Aufruf: --verwerfen <start-id-anfang> "<grund>"');
  const a = kern.agentenListe(io.leseRegister()).find((x) => x.id.startsWith(id));
  if (!a) throw new Error(`Kein Start "${id}"`);
  io.haengeAn("register.jsonl", { typ: "verworfen", id: a.id, t: jetzt, grund });
  console.log(`Verworfen: ${a.id} (${a.beschreibung})`);
}

function erledigt(id, was) {
  if (!id || !was) throw new Error('Aufruf: --erledigt <id> "<was getan>"');
  const offen = kern.offeneVerstoesse(io.leseVerstoesse());
  const v = offen.find((x) => x.id === id) || offen.find((x) => x.id.startsWith(id));
  if (!v) throw new Error(`Kein offener Verstoss "${id}"`);
  io.haengeAn("verstoesse.jsonl", { typ: "erledigt", id: v.id, t: jetzt, was });
  console.log(`Abgehakt: ${v.id}`);
}

// ---------- Sync mit dem Branch pm-waechter (ohne Arbeitsbaum: nur Plumbing, wie bei bug-reports) ----------

function git(argv, opt = {}) {
  return execFileSync("git", ["-C", projekt, ...argv], { encoding: "utf8", stdio: ["pipe", "pipe", "pipe"], timeout: 20000, ...opt });
}

function remoteDatei(name) {
  try {
    return git(["show", `origin/${BRANCH}:${name}`]);
  } catch {
    return "";
  }
}

function sync() {
  const dir = io.pmDir();
  try {
    git(["fetch", "--quiet", "origin", `+refs/heads/${BRANCH}:refs/remotes/origin/${BRANCH}`]);
  } catch {
    /* Branch noch nicht vorhanden oder kein Netz: lokal weitermachen */
  }
  let elternSha = "";
  try {
    elternSha = git(["rev-parse", "--verify", "--quiet", `origin/${BRANCH}`]).trim();
  } catch {
    elternSha = "";
  }
  const inhalt = {};
  for (const name of DATEIEN) {
    const lokal = existsSync(path.join(dir, name)) ? readFileSync(path.join(dir, name), "utf8") : "";
    const gemerged = kern.mergeJsonlText(lokal, elternSha ? remoteDatei(name) : "");
    writeFileSync(path.join(dir, name), gemerged);
    inhalt[name] = gemerged;
  }
  const lokalConfig = path.join(dir, "config.json");
  inhalt["config.json"] = existsSync(lokalConfig) ? readFileSync(lokalConfig, "utf8") : elternSha ? remoteDatei("config.json") : "";
  if (inhalt["config.json"] && !existsSync(lokalConfig)) writeFileSync(lokalConfig, inhalt["config.json"]);

  const zeilen = [];
  for (const [name, text] of Object.entries(inhalt)) {
    if (!text) continue;
    const sha = git(["hash-object", "-w", "--stdin"], { input: text }).trim();
    zeilen.push(`100644 blob ${sha}\t${name}`);
  }
  if (!zeilen.length) return "Sync: nichts zu schreiben.";
  const tree = git(["mktree"], { input: zeilen.join("\n") + "\n" }).trim();
  if (elternSha) {
    const alt = git(["rev-parse", `${elternSha}^{tree}`]).trim();
    if (alt === tree) return "Sync: Branch pm-waechter ist aktuell.";
  }
  const env = { ...process.env, GIT_AUTHOR_NAME: "pm-waechter", GIT_AUTHOR_EMAIL: "pm-waechter@invalid", GIT_COMMITTER_NAME: "pm-waechter", GIT_COMMITTER_EMAIL: "pm-waechter@invalid" };
  const commit = git(["commit-tree", tree, ...(elternSha ? ["-p", elternSha] : []), "-m", `pm-waechter: Register ${new Date(jetzt).toISOString()}`], { env }).trim();
  // Nur auf pm-waechter pushen, nie erzwingen.
  git(["push", "--quiet", "origin", `${commit}:refs/heads/${BRANCH}`], { timeout: 30000 });
  git(["update-ref", `refs/remotes/origin/${BRANCH}`, commit]);
  return `Sync: ${BRANCH} aktualisiert (${commit.slice(0, 9)}).`;
}

try {
  if (args.includes("--sync")) {
    let meldung;
    try {
      meldung = sync();
    } catch (e) {
      meldung = `Sync fehlgeschlagen (fail-open, lokal alles intakt): ${String(e && e.message).split("\n")[0]}`;
    }
    if (!leise) console.log(meldung);
  } else if (args.includes("--verwerfen-alt")) verwerfenAlt();
  else if (args.includes("--kurz")) zeigeKurz();
  else if (args.includes("--nachtrag")) {
    const i = args.indexOf("--nachtrag");
    nachtrag(args[i + 1], args[i + 2]);
  } else if (args.includes("--verstoss")) verstoss(args[args.indexOf("--verstoss") + 1]);
  else if (args.includes("--verwerfen")) {
    const i = args.indexOf("--verwerfen");
    verwerfen(args[i + 1], args[i + 2]);
  } else if (args.includes("--erledigt")) {
    const i = args.indexOf("--erledigt");
    erledigt(args[i + 1], args[i + 2]);
  } else zeigeBericht();
} catch (e) {
  console.error(`pm-status: ${e.message}`);
  process.exitCode = 1;
}
