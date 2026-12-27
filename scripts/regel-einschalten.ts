/**
 * SCHALTET EINZELNE „NUR NEUE SPIELE“-REGELN IN EINEM BESTEHENDEN SPIEL EIN (24.12.).
 *
 * Laufende Spiele bleiben bei solchen Regeln auf `alt`, auch wenn noch kein Spieltag gewertet ist. Solange das so ist,
 * aendert sich beim Nachtragen nichts Gebuchtes: nur der Stempel der Regel wird neu gesetzt (wie beim Anlegen eines
 * neuen Spiels). Sobald ein Spieltag der laufenden Saison gewertet ist, lehnt das Skript ab.
 *
 * ES WIRD NICHTS GESCHRIEBEN, solange `--apply` fehlt.
 *
 * Nutzung:
 *   npx tsx scripts/regel-einschalten.ts --liste
 *   npx tsx scripts/regel-einschalten.ts --save <saveId> --regel charakter,leiden-behandlung
 *   npx tsx scripts/regel-einschalten.ts --save <saveId> --regel charakter --apply
 *
 * Auf dem Server nicht von Hand starten, sondern (sichert vorher, haelt die App an):
 *   bash deploy/hetzner/regel-einschalten.sh --save <saveId> --regel charakter [--apply]
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

import type { GameState } from "@/lib/data/olyDataTypes";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { stempleCharakterAnweisungenNeuesSpiel } from "@/lib/resolve/charakter-anweisungen";
import { stempleGehaltsNachlassNeuesSpiel } from "@/lib/resolve/gehalts-nachlass";
import { stempleLeidenBehandlungNeuesSpiel } from "@/lib/resolve/leiden-behandlung";
import { stempleZinsenNeuesSpiel } from "@/lib/resolve/zinsen";
import { stempleSozialBausteinNeuesSpiel } from "@/lib/resolve/sozial-baustein";
import { stempleSpielerLeidenNeuesSpiel } from "@/lib/resolve/spieler-leiden";
import { stempleVerletzungsMomentNeuesSpiel } from "@/lib/resolve/verletzungs-moment";

export type NachtragRegel = { feld: keyof GameState["seasonState"]; stemple: (gameState: GameState) => GameState };

export const NACHTRAG_REGELN: Record<string, NachtragRegel> = {
  charakter: { feld: "charakterAnweisungen", stemple: stempleCharakterAnweisungenNeuesSpiel },
  "leiden-behandlung": { feld: "leidenBehandlung", stemple: stempleLeidenBehandlungNeuesSpiel },
  zinsen: { feld: "zinsen", stemple: stempleZinsenNeuesSpiel },
  "gehalts-nachlass": { feld: "gehaltsNachlass", stemple: stempleGehaltsNachlassNeuesSpiel },
  "spieler-leiden": { feld: "spielerLeiden", stemple: stempleSpielerLeidenNeuesSpiel },
  "sozial-baustein": { feld: "sozialBaustein", stemple: stempleSozialBausteinNeuesSpiel },
  "verletzungs-moment": { feld: "verletzungsMoment", stemple: stempleVerletzungsMomentNeuesSpiel },
};

export function gewerteteSpieltage(gameState: GameState): number {
  const saisonId = gameState.seasonState.seasonId;
  return (gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === saisonId).length;
}

/** Rein: entfernt je Regel den Stempel und setzt ihn wie beim neuen Spiel. Wirft bei unbekannter Regel oder gewertetem Spieltag. */
export function schalteRegelnEin(gameState: GameState, regeln: readonly string[]): GameState {
  if (gewerteteSpieltage(gameState) > 0) {
    throw new Error("In dieser Saison ist schon ein Spieltag gewertet. Nachtraeglich wird nichts eingeschaltet.");
  }
  return regeln.reduce((stand, name) => {
    const regel = NACHTRAG_REGELN[name];
    if (!regel) throw new Error(`Unbekannte Regel „${name}“. Moeglich: ${Object.keys(NACHTRAG_REGELN).join(", ")}`);
    const seasonState = { ...stand.seasonState };
    delete (seasonState as Record<string, unknown>)[regel.feld];
    return regel.stemple({ ...stand, seasonState });
  }, gameState);
}

function argWert(name: string): string | null {
  const i = process.argv.indexOf(name);
  return i >= 0 ? (process.argv[i + 1] ?? null) : null;
}

const zeige = (gameState: GameState, regel: string): string =>
  JSON.stringify((gameState.seasonState as unknown as Record<string, unknown>)[NACHTRAG_REGELN[regel].feld] ?? null);

async function main(): Promise<void> {
  if (process.argv.includes("--liste")) {
    console.log(Object.keys(NACHTRAG_REGELN).join("\n"));
    return;
  }
  const saveId = argWert("--save");
  const regeln = (argWert("--regel") ?? "").split(",").map((r) => r.trim()).filter(Boolean);
  if (!saveId || regeln.length === 0) {
    throw new Error("Bitte --save <saveId> und --regel <name[,name]> angeben (--liste zeigt die Namen).");
  }
  const unbekannt = regeln.filter((r) => !NACHTRAG_REGELN[r]);
  if (unbekannt.length) throw new Error(`Unbekannte Regel: ${unbekannt.join(", ")}. Moeglich: ${Object.keys(NACHTRAG_REGELN).join(", ")}`);

  const persistence = createPersistenceService();
  const save = persistence.getSaveById(saveId);
  if (!save?.gameState) throw new Error(`Spielstand ${saveId} nicht gefunden.`);
  const vorher = save.gameState as GameState;
  console.log(`Spielstand ${save.saveId} · ${vorher.seasonState.seasonId} · gewertete Spieltage: ${gewerteteSpieltage(vorher)}`);

  const nachher = schalteRegelnEin(vorher, regeln);
  for (const regel of regeln) {
    console.log(`\n${regel}\n  vorher:  ${zeige(vorher, regel)}\n  nachher: ${zeige(nachher, regel)}`);
  }

  if (!process.argv.includes("--apply")) {
    console.log("\nTROCKENLAUF: es wurde nichts geschrieben.");
    return;
  }

  persistence.saveSingleplayerState(save.saveId, nachher, { status: save.status });
  const gelesen = persistence.getSaveById(save.saveId)?.gameState as GameState | undefined;
  if (!gelesen) throw new Error("Spielstand nach dem Schreiben nicht lesbar.");
  console.log("\nGeschrieben. Nach erneutem Laden:");
  for (const regel of regeln) console.log(`  ${regel}: ${zeige(gelesen, regel)}`);
}

if (process.argv[1]?.endsWith("regel-einschalten.ts")) {
  main().catch((fehler) => {
    console.error(fehler instanceof Error ? fehler.message : fehler);
    process.exitCode = 1;
  });
}
