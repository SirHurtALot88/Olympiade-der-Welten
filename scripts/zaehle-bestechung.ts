/**
 * ZAEHLT, wie viele Kaderspieler fuer eine Bestechung in Frage kommen und wie oft die Rechnung zuschlaegt (nur lesen).
 *   OLY_APP_SQLITE_PATH=/tmp/kopie.sqlite npx tsx scripts/zaehle-bestechung.ts
 * Annahme der Hochrechnung: jeder Spieltag hat Disziplinen mit Schiri, aufgestellt ist der ganze Kader, der Schiri wird gezogen.
 */
import { BESTECHUNG, BESTECHUNG_DISZIPLINEN, istBestechungsKandidat, rechneBestechung, type BestechungsSpieler } from "@/lib/bestechung/bestechung";
import { persoenlichkeitVon } from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { waehleSchiri } from "@/lib/resolve/schiri-kern";

const gameState = createPersistenceService().getActiveSave()?.gameState;
if (!gameState) throw new Error("Kein aktiver Spielstand.");
const spieler = new Map(gameState.players.map((p) => [p.id, p]));
const kader = gameState.teams.map((t) =>
  gameState.rosters
    .filter((r) => r.teamId === t.teamId)
    .flatMap((r) => {
      const p = spieler.get(r.playerId);
      if (!p) return [];
      const w = persoenlichkeitVon(p).werte;
      return [{ id: p.id, fairness: w.FAI, ehrgeiz: w.EHR, betruegerisch: (p.traitsNegative ?? []).includes("Cheater"), gehaltC: r.salary ?? 0 } satisfies BestechungsSpieler];
    }),
);
const kandidaten = kader.map((k) => k.filter(istBestechungsKandidat).length).sort((a, b) => a - b);
const summe = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
// Anlaesse entstehen nur im Spiel: gezaehlt werden die Einsaetze in Disziplinen mit Schiri oder Jury, auf 20 Spieltage hochgerechnet.
const gewertet = gameState.seasonState.matchdayResults?.length ?? 0;
const einsaetze = new Map<string, number>();
for (const z of gameState.seasonState.playerDisciplinePerformances ?? []) {
  if (BESTECHUNG_DISZIPLINEN.has(z.disciplineId)) einsaetze.set(z.playerId, (einsaetze.get(z.playerId) ?? 0) + 1);
}
const jeSaisonEinsaetze = gameState.rosters.map((r) => ((einsaetze.get(r.playerId) ?? 0) * 20) / Math.max(1, gewertet)).sort((a, b) => a - b);
const anteil = (q: number) => Math.round(jeSaisonEinsaetze[Math.floor(q * (jeSaisonEinsaetze.length - 1))] ?? 0);
console.log(`Einsaetze mit Schiri je Spieler und Saison: Viertel ${anteil(0.25)}, Mitte ${anteil(0.5)}, oberes Viertel ${anteil(0.75)}`);
console.log(`Teams ${kader.length}, Kaderspieler ${summe(kader.map((k) => k.length))}, Kandidaten ${summe(kandidaten)}`);
console.log(`je Team: min ${kandidaten[0]}, Mitte ${kandidaten[Math.floor(kandidaten.length / 2)]}, max ${kandidaten.at(-1)}, ohne ${kandidaten.filter((n) => n === 0).length}`);

const SAISONS = 200;
const jeSaison = [0, 0, 0];
const ausgang: Record<string, number> = {};
let imSpiel = 0;
let faelle = 0;
for (let s = 0; s < SAISONS; s++) {
  kader.forEach((k, t) => {
    let bisher = 0;
    for (let tag = 1; tag <= 20; tag++) {
      const fall = rechneBestechung({
        saat: `zaehlung-${s}`, teamId: `t${t}`, seasonId: "s", matchdayId: `md-${tag}`, bisherInSaison: bisher, zuletztVerloren: tag % 2 === 0,
        gelegenheiten: ["hockey", "showcase"].map((disziplinId) => ({ disziplinId, schiri: waehleSchiri({ saat: `zaehlung-${s}`, disziplinId, spieltagId: `md-${tag}` }), spieler: k })),
      });
      if (!fall) continue;
      bisher++;
      faelle++;
      if (fall.zeitpunkt === "im-spiel") imSpiel++;
      const a = fall.ausgang === "wirkt" && fall.spaeterAufgeflogen ? "wirkt, fliegt spaeter auf" : fall.ausgang;
      ausgang[a] = (ausgang[a] ?? 0) + 1;
    }
    jeSaison[bisher]!++;
  });
}
const pz = (n: number, von: number) => `${Math.round((100 * n) / von)} %`;
const teamSaisons = SAISONS * kader.length;
console.log(`je Team und Saison (max ${BESTECHUNG.maxJeSaison}): 0 ${pz(jeSaison[0]!, teamSaisons)}, 1 ${pz(jeSaison[1]!, teamSaisons)}, 2 ${pz(jeSaison[2]!, teamSaisons)}; Schnitt ${(faelle / teamSaisons).toFixed(2)}`);
console.log(`Ausgang: ${Object.entries(ausgang).map(([a, n]) => `${a} ${pz(n, faelle)}`).join(", ")}; im Spiel ${pz(imSpiel, faelle)}`);
