/**
 * DAS KI-KAUFFENSTER ZUM SAISONSTART IM NEBENLAUF (23.12.). Nach „Neue Saison starten" planen, verkaufen und kaufen die
 * KI-Klubs rund zwei Minuten am Stueck. Im Server-Prozess stand dabei alles, auch die Antwort auf den Knopf. Deshalb rechnet
 * ein eigener Prozess (`scripts/saisonstart-kauflauf.ts`, dieselbe Funktion `fuehreKiPreseasonLaufAus`).
 *
 *  - SPERRE: solange er rechnet, schreibt der Server diesen Spielstand nicht (`lib/persistence/schreibsperre.ts`).
 *  - ALLES ODER NICHTS: der Lauf rechnet im Speicher und schreibt einmal am Ende. Stirbt er oder der Server mittendrin, ist die
 *    neue Saison unveraendert da und der Lauf kann neu gestartet werden (Knopf, oder die Oberflaeche stoesst ihn beim Laden an).
 *  - RUECKWEG: `OLY_SAISONSTART_NEBENLAUF=aus`, außerhalb von `NODE_ENV=production` nur mit `=an`. Zu wenig Speicher
 *    (unter 1300 MB frei) oder aus: der bisherige Lauf im Server-Prozess.
 */
import { spawn } from "node:child_process";
import path from "node:path";

import { freierSpeicherMb } from "@/lib/persistence/speicher-frei-geben";
import { pruefeKiSaisonstartKaufLauf, type KiPreseasonLaufScope } from "@/lib/ai/ai-preseason-background-service";
import { entsperreSpielstand, sperreSpielstand } from "@/lib/persistence/schreibsperre";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import type { PersistenceService } from "@/lib/persistence/types";
import { gebauteSchalter } from "@/lib/season/abschluss-nebenlauf";

export const SAISONSTART_KAUF_MELDUNG = "Die KI-Klubs stellen gerade ihre Kader auf. Bitte warte, bis sie fertig sind.";
export const SAISONSTART_SCHRITT_KENNUNG = "SAISONSTART_SCHRITT ";
export const SAISONSTART_ERGEBNIS_KENNUNG = "SAISONSTART_ERGEBNIS ";
/** Gemessen lokal mit 40 Klubs: rund 1,1 GB in der Spitze (Kindprozess samt Starter). */
const MIN_FREI_MB_STANDARD = 1300;

export type SaisonstartKaufStand = {
  status: "laeuft" | "fertig" | "fehler";
  seasonId: string;
  gestartetAm: string;
  /** 1-basiert, Index in `SAISONSTART_KAUF_SCHRITTE`. */
  schritt: number;
  fehler: string | null;
};

type Ergebnis = { ok: boolean; fehler: string | null };
type Starter = (input: { saveId: string; scope: KiPreseasonLaufScope; zeile: (text: string) => void }) => Promise<Ergebnis>;

const speicher = globalThis as typeof globalThis & { __olySaisonstartLaeufe?: Map<string, SaisonstartKaufStand> };
const laeufe = (speicher.__olySaisonstartLaeufe ??= new Map<string, SaisonstartKaufStand>());

export function saisonstartNebenlaufAktiv(env: NodeJS.ProcessEnv = process.env): boolean {
  const schalter = env.OLY_SAISONSTART_NEBENLAUF?.trim().toLowerCase();
  if (schalter === "aus") return false;
  return schalter === "an" || env.NODE_ENV === "production";
}

function genugSpeicher(): boolean {
  const noetig = Number(process.env.OLY_SAISONSTART_NEBENLAUF_MIN_FREI_MB?.trim() || MIN_FREI_MB_STANDARD);
  const frei = freierSpeicherMb(noetig);
  if (frei >= noetig) return true;
  console.warn(`[saisonstart-kauflauf] zu wenig Speicher frei (${frei} von ${noetig} MB), bisheriger Weg`);
  return false;
}

/** Der echte Starter: ein eigener Node-Prozess mit dem ganzen Quelltext (wie beim Fenster zum Saisonwechsel). */
const starteProzess: Starter = ({ saveId, scope, zeile }) =>
  new Promise((resolve) => {
    const wurzel = process.cwd();
    const env: NodeJS.ProcessEnv = { ...process.env };
    for (const [name, wert] of Object.entries(gebauteSchalter())) if (wert !== undefined) env[name] = wert;
    const kind = spawn(
      process.execPath,
      [path.join(wurzel, "node_modules", "tsx", "dist", "cli.mjs"), "--max-old-space-size=2048", path.join(wurzel, "scripts", "saisonstart-kauflauf.ts"), saveId],
      { cwd: wurzel, env, stdio: ["pipe", "pipe", "pipe"] },
    );
    let rest = "";
    let ergebnis: Ergebnis | null = null;
    let letzteFehlerzeile = "";
    kind.stdout.on("data", (stueck: Buffer) => {
      const zeilen = (rest + stueck.toString("utf8")).split("\n");
      rest = zeilen.pop() ?? "";
      for (const text of zeilen) {
        if (text.startsWith(SAISONSTART_ERGEBNIS_KENNUNG)) ergebnis = JSON.parse(text.slice(SAISONSTART_ERGEBNIS_KENNUNG.length)) as Ergebnis;
        else zeile(text);
      }
    });
    kind.stderr.on("data", (stueck: Buffer) => {
      const text = stueck.toString("utf8");
      letzteFehlerzeile = text.trim().split("\n").pop() ?? letzteFehlerzeile;
      process.stderr.write(text);
    });
    kind.stdin.on("error", () => undefined);
    kind.stdin.end(JSON.stringify(scope));
    kind.on("error", (error) => resolve({ ok: false, fehler: error.message }));
    kind.on("close", (code) => resolve(ergebnis ?? { ok: false, fehler: `abgebrochen (Code ${code}) ${letzteFehlerzeile}`.trim() }));
  });

/** Stand des Laufs dieses Spielstands in diesem Server-Prozess. */
export function saisonstartKaufStand(saveId: string): SaisonstartKaufStand | null {
  return laeufe.get(saveId) ?? null;
}

/**
 * Startet den Lauf im Nebenprozess (oder haengt sich an den laufenden). `null`: nicht moeglich oder nicht noetig, der Aufrufer nimmt den
 * bisherigen Weg (der selbst noch einmal prueft).
 */
export function starteSaisonstartKaufNebenlauf(input: {
  saveId: string;
  scope: KiPreseasonLaufScope;
  persistence?: PersistenceService;
  starter?: Starter;
  onFertig?: () => void;
}): { stand: SaisonstartKaufStand; fertig: Promise<void> } | null {
  const { saveId } = input;
  const laeuft = laeufe.get(saveId);
  if (laeuft?.status === "laeuft") return { stand: laeuft, fertig: Promise.resolve() };
  if (!input.starter && (!saisonstartNebenlaufAktiv() || !genugSpeicher())) return null;
  const persistence = input.persistence ?? createPersistenceService();
  const pruefung = pruefeKiSaisonstartKaufLauf(saveId, persistence);
  if (!pruefung.ok) return null;

  const stand: SaisonstartKaufStand = { status: "laeuft", seasonId: pruefung.seasonId, gestartetAm: new Date().toISOString(), schritt: 1, fehler: null };
  laeufe.set(saveId, stand);
  sperreSpielstand(saveId, SAISONSTART_KAUF_MELDUNG);

  const fertig = (input.starter ?? starteProzess)({
    saveId,
    scope: input.scope,
    zeile: (text) => {
      if (text.startsWith(SAISONSTART_SCHRITT_KENNUNG)) stand.schritt = Number(text.slice(SAISONSTART_SCHRITT_KENNUNG.length)) || stand.schritt;
    },
  })
    .catch((error) => ({ ok: false, fehler: error instanceof Error ? error.message : String(error) }))
    .then((ergebnis) => {
      entsperreSpielstand(saveId);
      stand.status = ergebnis.ok ? "fertig" : "fehler";
      stand.fehler = ergebnis.fehler;
      if (!ergebnis.ok) console.error(`[saisonstart-kauflauf] ${saveId}: ${ergebnis.fehler}`);
      else input.onFertig?.();
    });
  return { stand, fertig };
}
