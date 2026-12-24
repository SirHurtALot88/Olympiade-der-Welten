/**
 * TABELLE ZUM GEHALTSNACHLASS (24.12., `docs/regeln/gehalts-nachlass.md`): zehn echte Spieler aus Sicht eines Teams (Forderung, erreichbares Gehalt
 * ohne/mit Regel, Grund) und die Gehaltssumme der KI-Klubs mit dem Nachlass, als wäre der Kaderaufbau mit der Regel gelaufen.
 * Kein Messlauf: nur Lesen und Rechnen an einer KOPIE des Spielstands.
 *
 *   npx tsx scripts/gehalts-nachlass-tabelle.ts --abbild /tmp/abbild.sqlite [--team S-C] [--liste]
 */
import { copyFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { GameState, Player } from "@/lib/data/olyDataTypes";

const arg = (name: string) => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const abbild = arg("--abbild");
if (!abbild) {
  console.error("Aufruf: npx tsx scripts/gehalts-nachlass-tabelle.ts --abbild /tmp/abbild.sqlite [--team S-C]");
  process.exit(1);
}
// Arbeitskopie: die Regel wird darin abwechselnd aus- und eingeschaltet, das Abbild selbst bleibt unberührt.
const kopie = join(tmpdir(), "nachlass-arbeitskopie.sqlite");
copyFileSync(abbild, kopie);
process.env.OLY_APP_SQLITE_PATH = kopie;
process.env.OLY_AUTO_EXPORT_SAVES = "0";
process.env.OLY_AUTO_EXPORT_PUSH = "0";

async function main() {
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const { previewLocalTransfermarktBuy } = await import("@/lib/market/transfermarkt-local-service");
  const { previewContractRenewalAction } = await import("@/lib/contracts/contract-renewal-service");
  const { stempleGehaltsNachlass, stempleGehaltsNachlassNeuesSpiel } = await import("@/lib/resolve/gehalts-nachlass");
  const { gehaltsNachlassKontext, gehaltsNachlassVon, kiSchliesstAb } = await import("@/lib/contracts/gehalts-nachlass-spielstand");
  const { calculateTransfermarktFit } = await import("@/lib/market/transfermarkt-fit");

  const persistenz = createPersistenceService();
  const save = persistenz.getActiveSave();
  if (!save) throw new Error("Kein aktiver Spielstand im Abbild.");
  const roh = save.gameState as GameState;
  const seasonState = { ...roh.seasonState } as Record<string, unknown>;
  delete seasonState.gehaltsNachlass;
  const neuStand = stempleGehaltsNachlassNeuesSpiel({ ...roh, seasonState: seasonState as GameState["seasonState"] });
  // „alt“: ohne die Marke „neues Spiel“ bleibt die Regel aus, genau wie im laufenden Spiel auf dem Server.
  const altStand = stempleGehaltsNachlass({ ...roh, seasonState: seasonState as GameState["seasonState"] });
  const schreibe = (g: GameState) => persistenz.saveSingleplayerState(save.saveId, g, { status: save.status });
  schreibe(neuStand);
  const stand = persistenz.getSaveById(save.saveId)!.gameState as GameState;
  const teamCode = arg("--team") ?? stand.teams.find((t) => t.humanControlled)?.teamId ?? stand.teams[0]!.teamId;
  const byId = new Map(stand.players.map((p) => [p.id, p] as const));
  const kaderVon = (teamId: string) =>
    stand.rosters.filter((r) => r.teamId === teamId).map((r) => byId.get(r.playerId)).filter((p): p is Player => Boolean(p));
  const nachlassVon = (teamId: string, p: Player) => {
    const kontext = gehaltsNachlassKontext(stand, teamId)!;
    const kader = kaderVon(teamId);
    const teamFit = calculateTransfermarktFit(p, kader.filter((x) => x.id !== p.id), { teamId }).teamFit;
    return { teamFit, ...gehaltsNachlassVon(kontext, p, { teamFit, rosterPlayers: kader }) };
  };

  // --- Gehaltssumme der KI-Klubs ---------------------------------------------------------------
  let summeAlt = 0;
  let summeNeu = 0;
  let kiTeams = 0;
  const stufen: Record<string, number> = {};
  const jeTeam: number[] = [];
  for (const t of stand.teams) {
    if (!kiSchliesstAb(stand, t.teamId)) continue;
    kiTeams += 1;
    let alt = 0;
    let neu = 0;
    for (const r of stand.rosters.filter((x) => x.teamId === t.teamId)) {
      const p = byId.get(r.playerId);
      if (!p) continue;
      const n = nachlassVon(t.teamId, p);
      stufen[n.stufe] = (stufen[n.stufe] ?? 0) + 1;
      alt += r.salary ?? 0;
      neu += (r.salary ?? 0) * (1 - n.anteil);
    }
    summeAlt += alt;
    summeNeu += neu;
    if (alt > 0) jeTeam.push(1 - neu / alt);
  }
  jeTeam.sort((a, b) => a - b);
  const pct = (x: number) => `${(100 * x).toFixed(1).replace(".", ",")} %`;
  const zahl = (x: number) => x.toFixed(2).replace(".", ",");
  console.log(`Spielstand ${save.name ?? save.saveId}, Sicht ${teamCode}`);
  console.log(`KI-Klubs: ${kiTeams}. Gehaltssumme je Saison alt ${zahl(summeAlt)} C, mit Nachlass ${zahl(summeNeu)} C (${pct(summeNeu / summeAlt - 1)}).`);
  console.log(`Je Klub: kleinster ${pct(-jeTeam[jeTeam.length - 1]!)}, Mitte ${pct(-jeTeam[Math.floor(jeTeam.length / 2)]!)}, größter ${pct(-jeTeam[0]!)}. Spieler je Stufe: ${JSON.stringify(stufen)}`);

  // --- Zehn Spieler ----------------------------------------------------------------------------
  const vergeben = new Set(stand.rosters.map((r) => r.playerId));
  const eigene = kaderVon(teamCode).map((p) => ({ p, n: nachlassVon(teamCode, p) })).sort((a, b) => b.n.anteil - a.n.anteil);
  const freie = stand.players
    .filter((p) => !vergeben.has(p.id) && p.ovr != null)
    .sort((a, b) => (b.ovr ?? 0) - (a.ovr ?? 0))
    .slice(0, 400)
    .map((p) => ({ p, n: nachlassVon(teamCode, p) }))
    .sort((a, b) => b.n.anteil - a.n.anteil);
  const gierig = (p: Player) => [...p.traitsPositive, ...p.traitsNegative].some((t) => /mercenary|egomaniac|diva/i.test(t));
  const einmal = <T extends { p: Player }>(liste: T[]) => [...new Map(liste.map((x) => [x.p.id, x])).values()];
  const wahlEigene = einmal([eigene[0]!, eigene[1]!, eigene.find((x) => gierig(x.p)) ?? eigene[2]!, eigene[Math.floor(eigene.length / 2)]!, eigene[eigene.length - 1]!]).slice(0, 5);
  const wahlFreie = einmal([freie[0]!, freie[5]!, freie.find((x) => gierig(x.p) && x.n.teamFit > 12) ?? freie[10]!, freie[Math.floor(freie.length * 0.3)]!, freie[freie.length - 1]!]).slice(0, 5);

  const rechne = (p: Player, art: "Verlängern" | "Kauf") => {
    if (art === "Kauf") {
      const basis = { saveId: save.saveId, seasonId: stand.season.id, teamId: teamCode, playerId: p.id };
      const erste = previewLocalTransfermarktBuy(basis);
      const laenge = erste.laufzeitForderung?.wunsch ?? erste.contractPreference?.idealLength ?? 2;
      const form = erste.contractPreference?.shapePreference ?? "balanced";
      const v = previewLocalTransfermarktBuy({ ...basis, contractLength: laenge, contractShape: form });
      return { forderung: v.expectedSalary ?? null, ab: v.acceptThresholdSalary ?? null, laenge };
    }
    const v = previewContractRenewalAction({ save: persistenz.getSaveById(save.saveId)!, teamId: teamCode, playerId: p.id, action: "renew", contractLength: 3 });
    return { forderung: v.negotiationPreview?.expectedSalary ?? null, ab: v.negotiationPreview?.acceptThresholdSalary ?? null, laenge: 3 };
  };
  const faelle = [...wahlEigene.map((x) => ({ ...x, art: "Verlängern" as const })), ...wahlFreie.map((x) => ({ ...x, art: "Kauf" as const }))];
  schreibe(altStand);
  const alt = faelle.map((x) => rechne(x.p, x.art));
  schreibe(neuStand);
  const neu = faelle.map((x) => rechne(x.p, x.art));
  const unter = (v: number | null, f: number | null) => (v == null || f == null ? "–" : `${zahl(v)} (${pct(v / f - 1)})`);
  console.log("\n| Spieler | Geschäft | Forderung | sagt zu ab (alt) | sagt zu ab (neu) | Grund |\n|---|---|---|---|---|---|");
  faelle.forEach((x, i) => {
    const titel = x.n.stufe === "nichts" ? "gibt nichts nach" : x.n.gruende.map((g) => g.text).join(", ");
    console.log(`| ${x.p.name} | ${x.art} ${neu[i]!.laenge} J. | ${neu[i]!.forderung == null ? "–" : zahl(neu[i]!.forderung!)} | ${unter(alt[i]!.ab, alt[i]!.forderung)} | ${unter(neu[i]!.ab, neu[i]!.forderung)} | ${titel} |`);
  });
}

void main();
