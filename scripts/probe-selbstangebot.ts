/**
 * PROBE VERTRAGSLOSE BIETEN SICH SELBST AN (20.12.): was am Abbild passieren wuerde, mit Beispielen (wer bietet sich wem zu welchem Gehalt an).
 * Stempelt gehaltsMarkt, vertragsloseAngebot und verhandlungRegel im Speicher auf neu (von Saisonbeginn an), rechnet drei Fensterenden (Lernen am Markt, dann Selbstangebot)
 * und druckt Zahlen und Beispiele. Mit `--schreiben` wird der Stand in die KOPIE zurueckgeschrieben (fuer Bilder aus der echten App).
 * Nutzung: OLY_VERHANDLUNG=neu OLY_GEHALTS_MARKT=neu OLY_VERTRAGSLOSE_ANGEBOT=neu OLY_APP_SQLITE_PATH=/tmp/probe.sqlite npx tsx scripts/probe-selbstangebot.ts [--fenster 3] [--schreiben]
 * (immer auf die KOPIE zeigen, nie auf den echten Spielstand).
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

import { aktualisiereMarktForderung } from "@/lib/contracts/gehalts-markt-spielstand";
import { aktualisiereSelbstAngebote, forderungVerhaeltnisFuer, forderungenFuer, pruefeEinigung, selbstAngebotAuslandFuer } from "@/lib/contracts/selbstangebot-spielstand";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { stempleGehaltsMarkt } from "@/lib/resolve/gehalts-markt";
import { stempleVertragsloseAngebot } from "@/lib/resolve/vertragslose-angebot";
import { stempleVerhandlungRegel } from "@/lib/resolve/verhandlung-regel";

const arg = (n: string) => {
  const i = process.argv.indexOf(n);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const fensterZahl = Number(arg("--fenster") ?? 3);
const persistence = createPersistenceService();
const save = persistence.getActiveSave();
if (!save) {
  console.error("Kein Spielstand");
  process.exit(2);
}
const gestempelt = stempleVertragsloseAngebot(stempleGehaltsMarkt(stempleVerhandlungRegel(save.gameState)));
const ab = { seasonId: gestempelt.season.id, wechsel: [{ ab: null, format: "neu" as const }] };
let gs = {
  ...gestempelt,
  seasonState: { ...gestempelt.seasonState, gehaltsMarkt: ab, vertragsloseAngebot: ab, verhandlungRegel: ab },
};
const r1 = (v: number) => Math.round(v * 10) / 10;
const frei = gs.players.filter((p) => !gs.rosters.some((r) => r.playerId === p.id));
console.log(`Spielstand ${save.saveId} | ${gs.season.id} | Spieler ${gs.players.length}, vertragslos (ohne Ausland) ${frei.length} | Menschenteams ${gs.teams.filter((t) => t.humanControlled).map((t) => t.teamId).join(", ")}`);
for (let i = 1; i <= fensterZahl; i++) {
  const t0 = Date.now();
  gs = aktualisiereSelbstAngebote(aktualisiereMarktForderung(gs));
  const b = gs.seasonState.selbstAngebote!;
  console.log(`Fensterende ${i}: ${((Date.now() - t0) / 1000).toFixed(1)} s | Anbieter ${Object.keys(b.anbieter).length} | Angebote an unsere Teams ${b.liste.length} | Auslands-Gewicht ${selbstAngebotAuslandFuer(gs)?.size ?? 0}`);
}
const b = gs.seasonState.selbstAngebote!;
const nameVon = (id: string) => gs.players.find((p) => p.id === id);
const teamName = (id: string) => gs.teams.find((t) => t.teamId === id)?.name ?? id;
console.log("\nBeispiele (Selbstangebote an unsere Teams, beste Passung zuerst):");
for (const a of [...b.liste].sort((x, y) => y.passung - x.passung).slice(0, 8)) {
  const p = nameVon(a.playerId);
  const e = pruefeEinigung(gs, a.teamId, a.playerId);
  console.log(`  ${p?.name ?? a.playerId} (MW ${a.marktwert}) -> ${teamName(a.teamId)} | Forderung jetzt ${r1(a.forderungJetzt)} C statt ${r1(a.forderungNormal)} C | Passung ${a.passung} | Grund ${a.grund} | Einigungschance ${Math.round(e.chance * 100)} %`);
}
const unser = gs.teams.find((t) => t.humanControlled)?.teamId ?? gs.teams[0]!.teamId;
console.log(`\nStaerkste Senkungen (Forderung an ${teamName(unser)}, Marktwert ab 15):`);
const senker = Object.entries(b.anbieter)
  .map(([id, a]) => ({ id, a, p: nameVon(id)! }))
  .filter((x) => x.p && (x.p.marketValue ?? 0) >= 15)
  .sort((x, y) => x.a.abschlag - y.a.abschlag)
  .slice(0, 6);
for (const { id, a, p } of senker) {
  const f = forderungenFuer(gs, p, unser);
  if (f) console.log(`  ${p.name} (MW ${r1(p.marketValue ?? 0)}) verlangt jetzt ${r1(f.jetzt)} C statt ${r1(f.normal)} C (${Math.round(a.abschlag * 100)} %), Grund ${a.grund}, Auslands-Abschlag ${Math.round(a.abschlag * 100)} %`);
  void id;
}
const verhaeltnisse = Object.keys(b.anbieter).map((id) => forderungVerhaeltnisFuer(gs, nameVon(id)!)).filter((v): v is number => v != null);
if (verhaeltnisse.length) console.log(`\nAnbieter: Forderung jetzt gegen normal im Mittel ${Math.round((verhaeltnisse.reduce((a, c) => a + c, 0) / verhaeltnisse.length) * 100)} % (niedrigster ${Math.round(Math.min(...verhaeltnisse) * 100)} %)`);
if (process.argv.includes("--schreiben")) {
  persistence.saveSingleplayerState(save.saveId, gs);
  console.log("In die Kopie geschrieben.");
}
