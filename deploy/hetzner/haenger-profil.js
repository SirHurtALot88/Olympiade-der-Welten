// Haenger-Messung (01.01.): laeuft IM oly-app-Container, wartet auf einen Haenger und schreibt auf, was der Server dann rechnet.
// Nur lesend: kein Neustart, keine Spielstand-Daten. Aufruf auf dem Server (im Repo-Ordner):
//   git fetch -q origin <branch> && git show FETCH_HEAD:deploy/hetzner/haenger-profil.js | docker exec -i hetzner-oly-app-1 node -
const fs = require("node:fs");
const GESUND = "http://127.0.0.1:" + (process.env.PORT || 3000) + "/api/health";
const GEDULD_MS = Number(process.env.GEDULD_MS || 6000);
const MESSEN_MS = Number(process.env.MESSEN_MS || 15000);
const warte = (ms) => new Promise((r) => setTimeout(r, ms));
const uhr = () => new Date().toISOString().slice(11, 19) + " UTC";

function serverPid() {
  if (process.env.ZIEL_PID) return Number(process.env.ZIEL_PID);
  for (const d of fs.readdirSync("/proc")) {
    if (!/^\d+$/.test(d) || Number(d) === process.pid) continue;
    let c = "";
    try { c = fs.readFileSync(`/proc/${d}/cmdline`, "utf8"); } catch { continue; }
    if (c.includes("preflight.cjs") && c.includes("server.ts")) return Number(d);
  }
  throw new Error("Server-Prozess nicht gefunden");
}

async function verbinde() {
  process.kill(serverPid(), "SIGUSR1");
  for (let i = 0; i < 40; i++) {
    try {
      const liste = await (await fetch("http://127.0.0.1:9229/json/list")).json();
      const ws = new WebSocket(liste[0].webSocketDebuggerUrl);
      await new Promise((ok, nein) => { ws.onopen = ok; ws.onerror = nein; });
      const offen = new Map();
      let nr = 0;
      ws.onmessage = (e) => { const m = JSON.parse(e.data); offen.get(m.id)?.(m); offen.delete(m.id); };
      return (method, params) => new Promise((ok) => { offen.set(++nr, ok); ws.send(JSON.stringify({ id: nr, method, params })); });
    } catch { await warte(500); }
  }
  throw new Error("Messanschluss nicht erreichbar");
}

function ausschnitt(f) {
  try {
    const pfad = f.url.replace(/^file:\/\//, "");
    const zeile = fs.readFileSync(pfad, "utf8").split("\n")[f.lineNumber] || "";
    return zeile.slice(Math.max(0, f.columnNumber - 20), f.columnNumber + 140);
  } catch { return ""; }
}

function bericht(p) {
  const nachId = new Map(p.nodes.map((n) => [n.id, n]));
  const eltern = new Map();
  for (const n of p.nodes) for (const k of n.children || []) eltern.set(k, n.id);
  const selbst = new Map(), gesamt = new Map();
  const name = (f) => `${f.functionName || "(ohne Name)"} ${f.url.replace("file:///app/", "")}:${f.lineNumber + 1}:${f.columnNumber + 1}`;
  p.samples.forEach((id, i) => {
    const ms = (p.timeDeltas[i] || 0) / 1000;
    let n = nachId.get(id);
    const s = name(n.callFrame);
    selbst.set(s, { ms: (selbst.get(s)?.ms || 0) + ms, f: n.callFrame });
    const gesehen = new Set();
    while (n) {
      const g = name(n.callFrame);
      if (!gesehen.has(g)) { gesehen.add(g); gesamt.set(g, { ms: (gesamt.get(g)?.ms || 0) + ms, f: n.callFrame }); }
      n = nachId.get(eltern.get(n.id));
    }
  });
  const zeilen = (m, anzahl, mitCode) => [...m].sort((a, b) => b[1].ms - a[1].ms).slice(0, anzahl)
    .map(([k, v]) => `${Math.round(v.ms)} ms  ${k}` + (mitCode && v.f.url ? `\n        ${ausschnitt(v.f)}` : "")).join("\n");
  return `--- selbst gerechnet ---\n${zeilen(selbst, 12, true)}\n--- samt Aufgerufenem ---\n${zeilen(gesamt, 35, false)}`;
}

async function main() {
  console.log(`${uhr()} Messung bereit. Fenster offen lassen und normal spielen. Beenden mit Strg+C.`);
  let treffer = 0;
  while (treffer < 2) {
    let haengt = false;
    try { await fetch(GESUND, { signal: AbortSignal.timeout(GEDULD_MS) }); } catch (e) { haengt = e.name === "TimeoutError"; }
    if (!haengt) { await warte(2000); continue; }
    console.log(`${uhr()} Server antwortet nicht, messe ${MESSEN_MS / 1000} s ...`);
    const sende = await verbinde();
    await sende("Profiler.enable");
    await sende("Profiler.setSamplingInterval", { interval: 5000 });
    await sende("Profiler.start");
    await warte(MESSEN_MS);
    const { result } = await sende("Profiler.stop");
    console.log(bericht(result.profile));
    console.log(`${uhr()} Messung ${++treffer} fertig. Bitte alles ab "Server antwortet nicht" kopieren und schicken.`);
    await warte(20000);
  }
  process.exit(0);
}
main().catch((e) => { console.error(e.message); process.exit(1); });
