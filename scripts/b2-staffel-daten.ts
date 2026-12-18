// Daten fuer die B2-Aufnahme (Grosse Staffel, halbe Punkte): ECHTER Spielstand (Kopie, OLY_APP_SQLITE_PATH) plus SYNTHETISCHES Staffel-Rennen mit 16 Teams.
//   OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/b2-staffel-daten.ts <aus.json>
// Synthetisch ("Testdaten Staffel"): Spieltag 9: das Hockey-Duell wird zum Staffel-Rennen (Plaetze 1 bis 16, Leiter 4,5 ... 0,5, je Liga ein Rennen);
// Spieltag 2: die echte Staffel (Vierergruppen; Stempel staffelFormat ist aus) werden entfernt; Tabellenpunkte entsprechend nachgezogen und Raenge je Liga neu sortiert.
import { writeFileSync } from "node:fs";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { buildSpieltagsUebersicht, type SpieltagsUebersicht, type SpieltagsMiniDmPod } from "@/lib/foundation/season-matchday-fixtures-overview";
import { baueStartseiteModern, type StartseiteStandRow } from "@/lib/foundation/startseite-modern";
import { getTeamLogoModel } from "@/lib/data/mediaAssets";
import { getLeagueOf } from "@/lib/season/league-split";
import { bilanzNachVierteln, leiterPunkte, STAFFEL_TEAMS } from "@/lib/standings/punkte-format";

const aus = process.argv[2];
if (!aus) throw new Error("Nutzung: tsx b2-staffel-daten.ts <aus.json>");
const p: any = createPersistenceService();
const saveId: string = p.listSaves()[0].saveId;
const gs: any = p.getSaveById(saveId)!.gameState;
const eigen: string = gs.teams.find((t: any) => t.humanControlled).teamId;
const ids: string[] = gs.season.matchdayIds;
const SPIELTAG_RENNEN = "matchday-9";
const SPIELTAG_DUELL = "matchday-2";
const st = gs.seasonState.standings as Record<string, any>;
const tierVon = (id: string) => getLeagueOf(gs, id);

// echte Uebersichten Spieltag 1 bis 10
const uebersichten: Record<string, SpieltagsUebersicht> = {};
for (const id of ids.slice(0, 10)) {
  const u = buildSpieltagsUebersicht(gs, id, { saveId });
  if (u) uebersichten[id] = JSON.parse(JSON.stringify(u));
}

// Rennen je Liga: Platz nach echtem Tabellenrang, das eigene Team auf Platz 1 (Testdaten)
const teamsJeLiga = new Map<string, string[]>();
for (const t of gs.teams) { const tier = String(tierVon(t.teamId)); teamsJeLiga.set(tier, [...(teamsJeLiga.get(tier) ?? []), t.teamId]); }
const podJeLiga = new Map<string, SpieltagsMiniDmPod>();
const platzVon = new Map<string, number>();
for (const [tier, teams] of teamsJeLiga) {
  if (teams.length !== STAFFEL_TEAMS) throw new Error(`Liga ${tier} hat ${teams.length} Teams`);
  const sortiert = [...teams].sort((a, b) => (a === eigen ? -1 : b === eigen ? 1 : 0) || (st[a]?.rank ?? 99) - (st[b]?.rank ?? 99));
  sortiert.forEach((t, i) => platzVon.set(t, i + 1));
  podJeLiga.set(tier, {
    podId: `staffel-gross-${tier}`, leagueTier: tier as any, disciplineId: "staffel", disciplineName: "Staffel", disciplineSide: "d2", gespielt: true,
    mitglieder: sortiert.map((t, i) => ({ teamId: t, platz: i + 1, teamPoints: leiterPunkte(i + 1, STAFFEL_TEAMS), wert: null })),
  });
}
const delta = new Map<string, number>(); // Aenderung der Tabellenpunkte je Team
const buchen = (t: string, d: number) => delta.set(t, (delta.get(t) ?? 0) + d);
// Spieltag 2: echte Staffel-Duelle raus
for (const pa of uebersichten[SPIELTAG_DUELL].paarungen) {
  for (const d of pa.disziplinen) if (d.disciplineId === "staffel") { buchen(pa.homeTeamId, -(d.punkteHeim ?? 0)); buchen(pa.awayTeamId, -(d.punkteGast ?? 0)); }
  pa.disziplinen = pa.disziplinen.filter((d) => d.disciplineId !== "staffel");
}
// die echte Staffel lief als Vierergruppe: die Pods (Quelle der Matrix-Punkte) ebenfalls raus
uebersichten[SPIELTAG_DUELL].miniDmPods = uebersichten[SPIELTAG_DUELL].miniDmPods.filter((pod) => pod.disciplineId !== "staffel");
// Spieltag 9: Hockey-Duell wird zum Staffel-Rennen
const u9 = uebersichten[SPIELTAG_RENNEN];
let ersetzt = 0;
for (const pa of u9.paarungen) {
  for (const d of pa.disziplinen) {
    if (d.disciplineId !== "hockey") continue;
    buchen(pa.homeTeamId, -(d.punkteHeim ?? 0)); buchen(pa.awayTeamId, -(d.punkteGast ?? 0));
    const tier = String(tierVon(pa.homeTeamId));
    const pod = podJeLiga.get(tier)!;
    d.disciplineId = "staffel"; d.disciplineName = "Staffel";
    d.miniDmPodIdHeim = pod.podId; d.miniDmPodIdGast = pod.podId;
    d.punkteHeim = pod.mitglieder.find((m) => m.teamId === pa.homeTeamId)!.teamPoints;
    d.punkteGast = pod.mitglieder.find((m) => m.teamId === pa.awayTeamId)!.teamPoints;
    d.seiten = null; d.ergebnisNormiert = null; d.verhaeltnisHeim = null; d.verhaeltnisGast = null;
    ersetzt++;
  }
}
u9.miniDmPods = [...(u9.miniDmPods ?? []), ...podJeLiga.values()];
for (const pod of podJeLiga.values()) for (const m of pod.mitglieder) buchen(m.teamId, m.teamPoints ?? 0);
console.log("Hockey-Duelle ersetzt:", ersetzt, "Rennen:", [...podJeLiga.keys()].join(","));

// Zeilen des Spielstands (nur diese Kopie im Speicher): Bilanz, Disziplin-Kacheln und Startseite lesen dieselben Buchungen wie die Uebersicht
const mdVonErgebnis = new Map<string, string>((gs.seasonState.matchdayResults ?? []).map((r: any) => [r.id, r.matchdayId]));
gs.seasonState.disciplineResults = gs.seasonState.disciplineResults.filter((r: any) => !(r.disciplineId === "staffel" && mdVonErgebnis.get(r.matchdayResultId) === SPIELTAG_DUELL));
for (const r of gs.seasonState.disciplineResults) {
  if (r.disciplineId !== "hockey" || mdVonErgebnis.get(r.matchdayResultId) !== SPIELTAG_RENNEN) continue;
  const pod = podJeLiga.get(String(tierVon(r.teamId)))!;
  const m = pod.mitglieder.find((x) => x.teamId === r.teamId)!;
  r.disciplineId = "staffel";
  r.id = String(r.id).replace("hockey", "staffel");
  r.teamPoints = m.teamPoints;
  r.resolutionSource = "mini_dm_pod";
  r.miniDmPod = { podId: pod.podId, platz: m.platz, teamIds: pod.mitglieder.map((x) => x.teamId), wert: 0, bilanz: bilanzNachVierteln(m.platz!, STAFFEL_TEAMS) };
}

// Tabelle: echte Punkte plus Aenderung, Rang je Liga neu
const zeilen: StartseiteStandRow[] = gs.teams.map((t: any) => {
  const logo = getTeamLogoModel(t);
  const s = st[t.teamId] ?? {};
  return { teamId: t.teamId, teamName: t.name, teamCode: t.shortCode, rank: s.rank ?? null, points: Math.round(((s.points ?? 0) + (delta.get(t.teamId) ?? 0)) * 2) / 2, verhaeltnis: s.verhaeltnis ?? null, logoUrl: logo.src, logoInitials: logo.initials, leagueTier: tierVon(t.teamId) };
});
for (const tier of teamsJeLiga.keys()) {
  const liga = zeilen.filter((z) => String(z.leagueTier) === tier).sort((a, b) => (b.points ?? 0) - (a.points ?? 0) || (b.verhaeltnis ?? 0) - (a.verhaeltnis ?? 0) || (a.rank ?? 99) - (b.rank ?? 99));
  liga.forEach((z, i) => (z.rank = i + 1));
}
const startseite = baueStartseiteModern({ gameState: gs, teamId: eigen, saveId, rows: zeilen, verlauf: null, uebersichtFuer: (m) => uebersichten[m] ?? null });
const gm = (id: string) => gs.seasonState.teamGeneralManagers?.[id]?.profile ?? null;
writeFileSync(aus, JSON.stringify({ saveId, eigen, ids, uebersichten, zeilen, startseite, teams: gs.teams.map((t: any) => ({ teamId: t.teamId, name: t.name })), meta: { team: gs.teams.find((t: any) => t.teamId === eigen).name, saison: gs.season.name ?? gs.season.id } }));
console.log("geschrieben", aus, "eigen", eigen, "Platz Staffel", platzVon.get(eigen), "Letzter Spieltag:", JSON.stringify(startseite.letzterSpieltag));
