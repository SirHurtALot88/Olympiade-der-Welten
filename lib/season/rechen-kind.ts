/**
 * RECHEN-KINDPROZESS für lange Läufe (KI-Käufe zum Saisonstart, Fenster zum Saisonwechsel, Kalenderwochen): eigener Node-Prozess
 * mit eigener Speichergrenze, der Server bleibt dabei erreichbar. Er meldet Zeilen auf stdout, die letzte mit `ergebnisKennung`
 * ist das Ergebnis. Höchstens einer im ganzen Server, weitere warten (`rechen-reihe.ts`).
 *
 * Gestartet wird `scripts/<skript>.ts`: in Produktion als fertige Datei `.next/<skript>-kind.cjs` (`scripts/baue-abschluss-kind.mjs`),
 * sonst bzw. ohne sie über `tsx` (Rückweg auch `OLY_ABSCHLUSS_KIND_BUENDEL=aus`).
 */
import { spawn } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import path from "node:path";

import { gebauteSchalter } from "@/lib/season/abschluss-nebenlauf";
import { nimmRechenPlatz } from "@/lib/season/rechen-reihe";

export type KindErgebnis = { ok: boolean; fehler: string | null };

export function rechenKindEinstieg(skript: string, env: NodeJS.ProcessEnv = process.env, wurzel = process.cwd()): string[] {
  const buendel = path.resolve(wurzel, ".next", `${skript}-kind.cjs`);
  const aus = env.OLY_ABSCHLUSS_KIND_BUENDEL?.trim().toLowerCase() === "aus";
  if (!aus && env.NODE_ENV === "production" && existsSync(buendel)) return [buendel];
  return ["--import", "tsx", path.resolve(wurzel, "scripts", `${skript}.ts`)];
}

type Auftrag = {
  skript: string;
  argumente: string[];
  heapMb: number;
  ergebnisKennung: string;
  zeile: (text: string) => void;
  /** Geht auf stdin an das Kind. */
  eingabe?: string;
  /** Danach wird das Kind beendet (Standard: nie). Die Wartezeit davor zählt nicht mit. */
  zeitgrenzeMs?: number;
  /** Gefragt, wenn der Lauf dran ist; ein Text heißt: nicht starten, das ist der Fehler. */
  hindernis?: () => string | null;
};

export async function starteRechenKind<E extends KindErgebnis = KindErgebnis>(input: Auftrag): Promise<E | KindErgebnis> {
  const frei = await nimmRechenPlatz();
  try {
    const fehler = input.hindernis?.() ?? null;
    return fehler ? { ok: false, fehler } : await starteProzess<E>(input);
  } finally {
    frei();
  }
}

function starteProzess<E extends KindErgebnis>(input: Auftrag): Promise<E | KindErgebnis> {
  return new Promise((resolve) => {
    // Next setzt `NEXT_PUBLIC_*` beim Bau fest ein; das Kind bekäme die Werte sonst nicht und rechnete mit anderen Schaltern.
    const env: NodeJS.ProcessEnv = { ...process.env };
    for (const [name, wert] of Object.entries(gebauteSchalter())) if (wert !== undefined) env[name] = wert;
    const kind = spawn(process.execPath, [`--max-old-space-size=${input.heapMb}`, ...rechenKindEinstieg(input.skript), ...input.argumente], {
      cwd: process.cwd(),
      env,
      stdio: ["pipe", "pipe", "pipe"],
    });
    try {
      // Wird der Speicher knapp, soll der Kern zuerst das Kind beenden, nicht den Server (nur Linux).
      writeFileSync(`/proc/${kind.pid}/oom_score_adj`, "600");
    } catch {
      // Kein Linux oder nicht erlaubt: ohne Vorrang.
    }
    const uhr = input.zeitgrenzeMs ? setTimeout(() => kind.kill("SIGKILL"), input.zeitgrenzeMs) : null;
    let rest = "";
    let ergebnis: E | null = null;
    let letzteFehlerzeile = "";
    const ende = (antwort: E | KindErgebnis) => {
      if (uhr) clearTimeout(uhr);
      resolve(antwort);
    };
    kind.stdout.on("data", (stueck: Buffer) => {
      const zeilen = (rest + stueck.toString("utf8")).split("\n");
      rest = zeilen.pop() ?? "";
      for (const text of zeilen) {
        if (text.startsWith(input.ergebnisKennung)) ergebnis = JSON.parse(text.slice(input.ergebnisKennung.length)) as E;
        else input.zeile(text);
      }
    });
    kind.stderr.on("data", (stueck: Buffer) => {
      const text = stueck.toString("utf8");
      letzteFehlerzeile = text.trim().split("\n").pop() ?? letzteFehlerzeile;
      process.stderr.write(text);
    });
    kind.stdin.on("error", () => undefined);
    kind.stdin.end(input.eingabe ?? "");
    kind.on("error", (error) => ende({ ok: false, fehler: error.message }));
    kind.on("close", (code) => ende(ergebnis ?? { ok: false, fehler: `abgebrochen (Code ${code}) ${letzteFehlerzeile}`.trim() }));
  });
}
