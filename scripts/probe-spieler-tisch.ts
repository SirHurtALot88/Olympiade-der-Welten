/**
 * PROBE SPIELER-TISCH (28.12.): fuenf Gespraeche Runde fuer Runde am Abbild, dazu Dauer, Speicherspitze und Spielstandgroesse.
 * SCHREIBT in die Datenbank, deshalb nur auf eine Kopie: OLY_APP_SQLITE_PATH=/tmp/kopie.sqlite npx tsx scripts/probe-spieler-tisch.ts
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

import { previewContractRenewalAction } from "@/lib/contracts/contract-renewal-service";
import { SPIELER_TISCH_TEIL, spielerTischBieten, spielerTischLesen } from "@/lib/contracts/spieler-tisch";
import { FENSTER_NAME } from "@/lib/contracts/spieler-tisch-kern";
import type { GameState } from "@/lib/data/olyDataTypes";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { vertragsCharakterVon, type VertragsCharakter } from "@/lib/persoenlichkeit/vertrags-charakter";

const persistence = createPersistenceService();
const aktiv = persistence.getActiveSave();
if (!aktiv || !process.env.OLY_APP_SQLITE_PATH?.startsWith("/tmp/")) throw new Error("nur auf eine Kopie unter /tmp richten");
const saveId = aktiv.saveId;
const laden = () => persistence.getSaveById(saveId)!;
const groesse = (gs: GameState) => Buffer.byteLength(JSON.stringify(gs));
const mb = (b: number) => (b / 1024 / 1024).toFixed(2);

const gs0 = aktiv.gameState;
const teile = [...new Set([...(gs0.seasonState.menschenRegel?.teile ?? []), "beziehungen", "versprechen", "zwei-ja", "herz", SPIELER_TISCH_TEIL])];
persistence.saveSingleplayerState(saveId, { ...gs0, seasonState: { ...gs0.seasonState, menschenRegel: { seasonId: gs0.season.id, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu", teile } } }, { status: aktiv.status });

const gs = laden().gameState;
const vorher = groesse(gs);
const menschen = new Set(Object.values(gs.seasonState.teamControlSettings ?? {}).filter((s) => s.controlMode === "manual").map((s) => s.teamId));
console.log("Saison", gs.season.id, "Phase", gs.gamePhase, "Menschen-Teams", [...menschen].join(", "), "Stand", mb(vorher), "MB");

// Je Charakter der erste Spieler, mit dem man ueberhaupt reden kann (menschliche Teams zuerst).
const kandidaten = [...gs.rosters].filter((r) => (r.contractLength ?? 0) === 1).sort((a, b) => Number(menschen.has(b.teamId)) - Number(menschen.has(a.teamId)) || (b.salary ?? 0) - (a.salary ?? 0));
const gesucht: VertragsCharakter[] = ["treu", "soeldner", "titeljaeger", "weltenbummler", "profi"];
/** Je Gespraech eine andere Art zu verhandeln: Anteile an SEINER jeweils genannten Forderung; 1 = einschlagen. */
const ARTEN: Record<VertragsCharakter, { laufzeit: number; art: string; anteile: number[] }> = {
  treu: { laufzeit: 3, art: "etwas darunter, dann einschlagen", anteile: [0.9, 1] },
  soeldner: { laufzeit: 2, art: "frech, dann noch frecher", anteile: [0.75, 0.65, 0.6, 1] },
  titeljaeger: { laufzeit: 4, art: "lange Laufzeit, leicht darunter", anteile: [0.95, 0.97, 1] },
  weltenbummler: { laufzeit: 2, art: "halbes Gehalt", anteile: [0.5, 0.5, 0.5, 1] },
  profi: { laufzeit: 3, art: "gleich die volle Forderung", anteile: [1] },
};

const zeiten: number[] = [];
const belegt = new Set<string>();
for (const typ of gesucht) {
  const passt = kandidaten.find((r) => {
    if (belegt.has(r.playerId)) return false;
    const p = gs.players.find((x) => x.id === r.playerId);
    if (!p || vertragsCharakterVon(p) !== typ) return false;
    const a = spielerTischLesen({ save: laden(), teamId: r.teamId, playerId: r.playerId, angebot: { laufzeit: ARTEN[typ].laufzeit }, mitOptionen: false });
    return a.ok && a.ansicht.verlangt != null && a.ansicht.vorschau.blockingReasons.length === 0;
  });
  if (!passt) {
    console.log(`\n## ${typ}: kein passender Spieler mit auslaufendem Vertrag`);
    continue;
  }
  belegt.add(passt.playerId);
  const p = gs.players.find((x) => x.id === passt.playerId)!;
  const team = gs.teams.find((t) => t.teamId === passt.teamId)!;
  const ref = { teamId: passt.teamId, playerId: passt.playerId };
  const { laufzeit, art, anteile } = ARTEN[typ];
  let t = performance.now();
  const erste = spielerTischLesen({ save: laden(), ...ref, angebot: { laufzeit } });
  zeiten.push(performance.now() - t);
  if (!erste.ok) continue;
  console.log(`\n## ${p.name} (${typ}), ${team.name}, heute ${passt.salary} C — ${art}`);
  console.log(`${FENSTER_NAME[erste.ansicht.lage.stand.fenster]}, Spieltag ${erste.ansicht.spieltag}. Er verlangt ${erste.ansicht.verlangt} C für ${laufzeit} Saisons. Je Laufzeit: ${erste.ansicht.optionen.map((o) => `${o.laufzeit}: ${o.forderung ?? "-"}${o.nurZumVollenPreis ? " (nur voll)" : ""}${o.gesperrt.length ? ` [${o.gesperrt[0]}]` : ""}`).join(", ")}`);
  let verlangt = erste.ansicht.verlangt!;
  for (const [i, anteil] of anteile.entries()) {
    const gehalt = Math.round(verlangt * anteil * 100) / 100;
    t = performance.now();
    const r = spielerTischBieten({ save: laden(), persistence, ...ref, angebot: { laufzeit, gehalt } });
    zeiten.push(performance.now() - t);
    if (!r.ok) {
      console.log(`Runde ${i + 1}: du bietest ${gehalt} → geht nicht (${r.grund} ${r.sperren?.join(",") ?? ""})`);
      break;
    }
    verlangt = r.verlangt;
    console.log(`Runde ${i + 1}: du bietest ${gehalt} → ${r.antwort}, er verlangt ${r.verlangt}, Geduld ${r.stand.geduld}/5${r.stand.satz ? ` — „${r.stand.satz}“` : ""}${r.unterschrieben ? " (unterschrieben)" : ""}`);
    if (r.antwort === "zusage" || r.antwort === "nein") break;
  }
}

// Ein ganzes Fenster: jeder auslaufende Spieler aller Klubs wird einmal gefragt (mit 5 Laufzeit-Optionen) und hört ein Angebot von 90 %.
const alle = [...laden().gameState.rosters].filter((r) => (r.contractLength ?? 0) === 1 && !belegt.has(r.playerId));
const stichprobe = alle.filter((_, i) => i % Math.max(1, Math.floor(alle.length / 40)) === 0);
let basis = 0;
let tisch = 0;
let gespraeche = 0;
for (const r of stichprobe) {
  const save = laden();
  let t = performance.now();
  previewContractRenewalAction({ save, teamId: r.teamId, playerId: r.playerId, action: "renew", contractLength: 2 });
  basis += performance.now() - t;
  const a = spielerTischLesen({ save, teamId: r.teamId, playerId: r.playerId, angebot: { laufzeit: 2 }, mitOptionen: false });
  if (!a.ok || a.ansicht.verlangt == null) continue;
  t = performance.now();
  spielerTischBieten({ save, persistence, teamId: r.teamId, playerId: r.playerId, angebot: { laufzeit: 2, gehalt: a.ansicht.verlangt * 0.9 } });
  tisch += performance.now() - t;
  gespraeche += 1;
}

const ende = laden().gameState;
const staende = ende.seasonState.spielerTisch ?? {};
console.log(`\n## Messung`);
console.log(`Vorschau wie heute je Spieler ${(basis / stichprobe.length).toFixed(0)} ms (n=${stichprobe.length}); eine Runde am Tisch samt Speichern ${(tisch / Math.max(1, gespraeche)).toFixed(0)} ms (n=${gespraeche}); Gespräche oben je Aufruf im Schnitt ${(zeiten.reduce((a, b) => a + b, 0) / Math.max(1, zeiten.length)).toFixed(0)} ms`);
console.log(`Speicherspitze ${(process.resourceUsage().maxRSS / 1024).toFixed(0)} MB`);
console.log(`Spielstand ${mb(vorher)} → ${mb(groesse(ende))} MB; davon Gespräche ${Object.keys(staende).length} Stück, ${(Buffer.byteLength(JSON.stringify(staende)) / 1024).toFixed(1)} KB (Unterschriften ändern den Rest)`);
