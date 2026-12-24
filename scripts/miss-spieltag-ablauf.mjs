#!/usr/bin/env node
/**
 * Spieltag-Ablauf wie im Browser, gegen einen laufenden Server (Produktionsbau) auf einer KOPIE des Spielstands.
 * Misst je Schritt die Wartezeit, die längste Zeit ohne Antwort (nebenher `/api/health` alle 100 ms) und die Speicherspitze.
 *
 *   npm run build
 *   cp abbild.sqlite /tmp/kopie.sqlite        (vorher alte -wal/-shm daneben löschen)
 *   NODE_ENV=production OLY_APP_SQLITE_PATH=/tmp/kopie.sqlite OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0 PORT=3311 npx tsx server.ts
 *   node scripts/miss-spieltag-ablauf.mjs --save <saveId> --spieltage 1 --pid <Server-PID> --out /tmp/ablauf.json
 *
 * Nie gegen den echten Server laufen lassen: es bucht Spieltage.
 */
import { readFileSync, writeFileSync, readdirSync } from "node:fs";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((liste, wert, i, alle) => (wert.startsWith("--") ? [...liste, [wert.slice(2), alle[i + 1] ?? "1"]] : liste), []),
);
const BASIS = args.base ?? "http://localhost:3311";
if (!/^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(BASIS)) throw new Error("nur gegen localhost");
const saveId = args.save;
if (!saveId) throw new Error("--save fehlt");
const anzahl = Number(args.spieltage ?? 1);
const serverPid = args.pid ? Number(args.pid) : null;
/** Wie lange „zugeschaut“ wird, bevor gebucht wird (nur beim Weg mit Vorrechnen). */
const zuschauMs = Number(args.zuschau ?? 15_000);

/** Pause nach dem Abgeben (z. B. Einsatzliste noch ansehen); 0 = sofort weiterklicken. */
const nachAbgabeMs = Number(args.nachAbgabe ?? 0);
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- Nebenher: Antwortzeit und Speicher --------------------------------------------------------
let laengsteStille = 0;
let speicherSpitzeMb = 0;
let fertig = false;
async function pulsSchleife() {
  while (!fertig) {
    const t = performance.now();
    try {
      await (await fetch(`${BASIS}/api/health`, { cache: "no-store" })).arrayBuffer();
    } catch {
      /* Server gerade weg */
    }
    laengsteStille = Math.max(laengsteStille, performance.now() - t);
    await pause(100);
  }
}
function prozessBaum(pid) {
  const eltern = new Map();
  for (const eintrag of readdirSync("/proc")) {
    if (!/^\d+$/.test(eintrag)) continue;
    try {
      const stat = readFileSync(`/proc/${eintrag}/stat`, "utf8");
      eltern.set(Number(eintrag), Number(stat.slice(stat.lastIndexOf(")") + 2).split(" ")[1]));
    } catch {
      /* Prozess gerade beendet */
    }
  }
  const baum = [pid];
  for (let i = 0; i < baum.length; i += 1) for (const [kind, elter] of eltern) if (elter === baum[i]) baum.push(kind);
  return baum;
}
async function speicherSchleife() {
  while (serverPid && !fertig) {
    let kb = 0;
    for (const pid of prozessBaum(serverPid)) {
      try {
        kb += Number(/VmRSS:\s+(\d+)/.exec(readFileSync(`/proc/${pid}/status`, "utf8"))?.[1] ?? 0);
      } catch {
        /* weg */
      }
    }
    speicherSpitzeMb = Math.max(speicherSpitzeMb, kb / 1024);
    await pause(250);
  }
}

// ---- Anfragen ----------------------------------------------------------------------------------
const messungen = [];
async function ruf(pfad, { method = "GET", body } = {}) {
  const t = performance.now();
  const antwort = await fetch(`${BASIS}${pfad}`, {
    method,
    cache: "no-store",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await antwort.text();
  const ms = performance.now() - t;
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* kein JSON */
  }
  if (process.env.MESS_LAUT) console.error(`    ${method} ${pfad.split("?")[0]} ${antwort.status} ${Math.round(ms)} ms ${text.length} B`);
  return { status: antwort.status, json, ms, bytes: text.length, text };
}

async function schritt(spieltag, name, fn) {
  laengsteStille = 0;
  speicherSpitzeMb = 0;
  if (args.profil) await fetch(`${args.profil}/start`);
  const t = performance.now();
  const notiz = await fn();
  const dauer = performance.now() - t;
  if (args.profil) await fetch(`${args.profil}/stop?out=${encodeURIComponent(`${args.profilOrdner ?? "."}/md${spieltag}-${name.replace(/[^a-z0-9]+/gi, "_")}.cpuprofile`)}`);
  const zeile = {
    spieltag,
    name,
    ms: Math.round(dauer),
    stilleMs: Math.round(laengsteStille),
    speicherMb: Math.round(speicherSpitzeMb),
    ...(notiz ? { notiz } : {}),
  };
  messungen.push(zeile);
  console.log(`MD${spieltag} ${name.padEnd(38)} ${String(zeile.ms).padStart(7)} ms  still ${String(zeile.stilleMs).padStart(6)} ms  ${zeile.speicherMb} MB${notiz ? `  ${notiz}` : ""}`);
}

const q = (o) => new URLSearchParams(o).toString();

async function ladeStand() {
  const r = await ruf(`/api/singleplayer-state?${q({ saveId, compact: "foundation-initial" })}`);
  if (!r.json?.save) throw new Error(`Stand nicht ladbar: ${r.status} ${r.text.slice(0, 200)}`);
  return r;
}

/** Was die Oberfläche nach einer Buchung neu lädt (loadSave + drei Vorschauen, parallel). */
async function nachladen(scope) {
  const p = q({ ...scope, source: "sqlite" });
  await Promise.all([
    ladeStand().then(() => ruf(`/api/season/warmup-derivations?${q({ saveId })}`, { method: "POST" })),
    ruf(`/api/resolve/legacy-matchday-preview?${p}`),
    ruf(`/api/standings/preview?${p}`),
    ruf(`/api/season/prize-preview?${q({ saveId, seasonId: scope.seasonId, matchdayId: scope.matchdayId })}`),
  ]);
}

async function wartenAufVorlauf(scope, teamId) {
  const basis = { ...scope, teamId, source: "sqlite" };
  for (let i = 0; i < 600; i += 1) {
    const r = await ruf(`/api/matchday/arena-base?${q({ ...basis, includeDetails: "0" })}`);
    const status = r.json?.arenaVorlauf?.status ?? null;
    if (status !== "in_progress") return status;
    await pause(i < 20 ? 1000 : 4000);
  }
  return "timeout";
}

async function bucheDisziplin(scope, side, { quickSim }) {
  const body = {
    ...scope,
    source: "sqlite",
    dryRun: false,
    execute: true,
    confirmToken: "RUN_LOCAL_MATCHDAY_AUTO",
    options: {
      includeWarningLineups: false,
      overwriteExistingLineups: false,
      stopOnTie: false,
      advanceAfterCashApply: false,
      commitThroughSide: side,
      submittedPreview: null,
      ...(quickSim ? { arenaQuickSim: true } : {}),
    },
  };
  for (let versuch = 0; versuch < 200; versuch += 1) {
    const r = await ruf("/api/season/matchday-auto-run", { method: "POST", body: versuch === 0 ? body : { ...body, options: { ...body.options, arenaQuickSim: undefined } } });
    const summary = r.json?.summary;
    if (summary?.summary?.standingsApplyAllowed ?? summary?.standingsApplyAllowed) return versuch ? `${versuch} Nachfragen` : "";
    const gruende = [...(summary?.blockingReasons ?? []), ...(summary?.steps ?? []).flatMap((s) => s.blockingReasons ?? [])];
    if (gruende.some((g) => ["arena_vorlauf_laeuft", "arena_eingabe_divergenz", "ki_mittelrunde_laeuft"].includes(g))) {
      await pause(2000);
      continue;
    }
    return `BLOCKIERT ${r.status} ${gruende.slice(0, 4).join(",") || JSON.stringify(summary?.summary ?? summary).slice(0, 300)}`;
  }
  return "BLOCKIERT timeout";
}

async function spieltag() {
  const stand = (await ladeStand()).json.save.gameState;
  const seasonId = stand.season.id;
  const matchdayId = stand.matchdayState.matchdayId;
  const mdNr = (stand.season.matchdayIds ?? []).indexOf(matchdayId) + 1;
  const scope = { saveId, seasonId, matchdayId };
  const settings = stand.seasonState.teamControlSettings ?? {};
  const teamId = args.team ?? Object.keys(settings).find((id) => settings[id]?.controlMode === "manual") ?? stand.teams[0].teamId;
  const lineupQuery = q({ ...scope, teamId, source: "sqlite" });

  let preview = null;
  await schritt(mdNr, "Einsatzliste öffnen", async () => {
    await ladeStand();
    await Promise.all([
      ruf(`/api/lineups/legacy/lab-context?${lineupQuery}`),
      ruf(`/api/lineups/legacy/batch?${lineupQuery}`),
      ruf(`/api/lineups/legacy?${lineupQuery}`),
    ]);
    const r = await ruf(`/api/lineups/legacy/ai-preview?${lineupQuery}`);
    preview = r.json?.preview ?? null;
    return preview ? "" : `ohne Vorschlag ${r.status}`;
  });

  await schritt(mdNr, "Aufstellung abgeben", async () => {
    const entries = (preview?.entries ?? []).map((e) => ({
      disciplineId: e.disciplineId,
      disciplineSide: e.disciplineSide,
      slotIndex: e.slotIndex,
      playerId: e.playerId,
      activePlayerId: e.activePlayerId,
      ...(e.isCaptain ? { isCaptain: true } : {}),
    }));
    const modifiers = preview?.modifiers ?? {};
    await ruf(`/api/lineups/legacy?${lineupQuery}`, { method: "PUT", body: { entries, modifiers, confirmLock: false, nurNachfragen: true } });
    const r = await ruf(`/api/lineups/legacy?${lineupQuery}`, { method: "PUT", body: { entries, modifiers, confirmLock: true, nurNachfragen: false } });
    await ladeStand();
    return r.status === 200 ? "" : `Status ${r.status} ${r.text.slice(0, 200)}`;
  });

  await pause(nachAbgabeMs);
  // Stand direkt nach dem Abgeben stehen lassen (für Messungen an der Buchung selbst).
  if (args.nurAbgabe) return false;

  // Wie die Oberfläche: nur wenn noch KI-Aufstellungen fehlen (sonst hat das Vorwärmen sie schon gerechnet).
  const nachAbgabe = (await ladeStand()).json.save.gameState;
  const mitAufstellung = new Set((nachAbgabe.seasonState.lineupDrafts ?? []).filter((d) => d.matchdayId === matchdayId).map((d) => d.teamId));
  const fehlend = nachAbgabe.teams.filter((t) => !mitAufstellung.has(t.teamId)).length;
  if (fehlend > 0) await schritt(mdNr, "Arena: Feld fertig aufstellen", async () => {
    const r = await ruf(`/api/lineups/legacy/ai-batch-apply?${q({ ...scope, source: "sqlite" })}`, {
      method: "POST",
      body: { dryRun: false, confirm: true, includeWarningTeams: true, overwriteExisting: false, forceAiTeams: true },
    });
    await ladeStand();
    return r.status === 200 ? `${fehlend} fehlten` : `Status ${r.status} ${r.text.slice(0, 200)}`;
  });

  await schritt(mdNr, "Disziplin 1 laden (Arena-Daten)", async () => {
    const r = await ruf(`/api/matchday/arena-base?${q({ ...scope, teamId, source: "sqlite", includeDetails: "1" })}`);
    return r.json?.arenaVorlauf?.status ?? `ohne Vorlauf ${r.status}`;
  });

  await schritt(mdNr, "D1 sofort Quick-Sim buchen", () => bucheDisziplin(scope, "d1", { quickSim: true }));
  await schritt(mdNr, "D1 Seite neu laden", () => nachladen(scope));

  await schritt(mdNr, "Disziplin 2 laden (Arena-Daten)", async () => {
    await ruf(`/api/matchday/arena-base?${q({ ...scope, teamId, source: "sqlite", includeDetails: "1" })}`);
    return (await wartenAufVorlauf(scope, teamId)) ?? "";
  });

  // `--d2Quick 1`: die zweite Disziplin ohne Zuschauen (Quick-Sim), sonst wie die Arena mit Vorrechnen.
  if (!args.d2Quick) {
    await ruf("/api/season/matchday-auto-run", {
      method: "POST",
      body: {
        ...scope, source: "sqlite", dryRun: false, execute: true, confirmToken: "RUN_LOCAL_MATCHDAY_AUTO",
        options: { includeWarningLineups: false, overwriteExistingLineups: false, stopOnTie: false, advanceAfterCashApply: false, commitThroughSide: "d2", submittedPreview: null, vorbereiten: true },
      },
    });
    await pause(zuschauMs);
  }
  await schritt(mdNr, "D2 nach dem Zuschauen buchen", () => bucheDisziplin(scope, "d2", { quickSim: Boolean(args.d2Quick) }));
  await schritt(mdNr, "D2 Seite neu laden", () => nachladen(scope));

  // Der Spieler liest das Ergebnisbild; der Server rechnet den Abschluss vor.
  await pause(Number(args.lesen ?? 20_000));

  // Stand unmittelbar vor dem Abschluss stehen lassen (für Messungen am Abschluss selbst).
  if (args.ohneAbschluss) return false;

  let ergebnis = null;
  await schritt(mdNr, "Spieltag abschließen (Klick)", async () => {
    const r = await ruf("/api/season/advance-matchday", {
      method: "POST",
      body: { saveId, seasonId, source: "sqlite", dryRun: false, execute: true, confirm: "ADVANCE_LOCAL_MATCHDAY" },
    });
    ergebnis = r.json;
    return r.json?.applied ? "" : `BLOCKIERT ${r.status} ${(r.json?.blockingReasons ?? [r.text.slice(0, 200)]).join(",")}`;
  });
  if (!ergebnis?.applied) return false;

  const neu = (await ladeStand()).json.save.gameState;
  const neuerScope = { saveId, seasonId: neu.season.id, matchdayId: neu.matchdayState.matchdayId };
  await schritt(mdNr, "Nachladen + KI-Aufstellungen", async () => {
    await Promise.all([
      nachladen(neuerScope),
      ruf(`/api/lineups/legacy/ai-batch-prewarm?${q({ saveId, seasonId: neuerScope.seasonId })}`, { method: "POST", body: {} }),
    ]);
    await ladeStand();
    return "";
  });
  // Nachlaufende Hintergrundarbeit (KI-Runde zur Saisonmitte u. a.) mitmessen.
  await schritt(mdNr, "danach 15 s Bereitschaft", async () => {
    await pause(15_000);
    return "";
  });
  return true;
}

const puls = pulsSchleife();
const speicher = speicherSchleife();
try {
  for (let i = 0; i < anzahl; i += 1) if (!(await spieltag())) break;
} finally {
  fertig = true;
  await Promise.all([puls, speicher]);
  if (args.out) writeFileSync(args.out, JSON.stringify(messungen, null, 1));
}
