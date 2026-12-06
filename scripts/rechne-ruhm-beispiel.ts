// Beispielrechnung Ruhm-Regel 2 am Spielstand-Abbild (05.12.), mit dem ECHTEN Code (`zerlegeRuhmSeite`) statt von Hand: die gewerteten Spieltage seit
// Start der Ausruestung (Saison 1 ab Spieltag 12 aus dem Archiv, dazu die laufende Saison). Der eingefrorene Erwartungsrang der Saison 1 steht im
// Abbild nicht mehr; die Favoritensiege rechnen deshalb mit dem Erwartungsrang von heute (Naeherung, in der Doku so genannt).
// Aufruf: OLY_APP_SQLITE_PATH=<kopie> npx tsx scripts/rechne-ruhm-beispiel.ts <saveId> <teamId> ...
import { zerlegeRuhmSeite, ruhmFuerErgebnis } from "@/lib/ausruestung/ausruestung-ruhm";
import { leseSaisonSchnappschuesse } from "@/lib/persistence/foundation-season-history-projection";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { berechneErwartungsraenge } from "@/lib/sponsors/sponsor-topf-eingaben";

const [saveId, ...teams] = process.argv.slice(2);
const gs = createPersistenceService().getSaveById(saveId!)!.gameState;
const erwartung = berechneErwartungsraenge(gs);
const quellen = [
  ...leseSaisonSchnappschuesse(gs).map((s) => ({ name: s.seasonId, mrs: s.matchdayResults ?? [], rows: s.disciplineResults ?? [], ab: 12 })),
  { name: gs.season.id, mrs: gs.seasonState.matchdayResults ?? [], rows: gs.seasonState.disciplineResults ?? [], ab: 1 },
];
const nr = (id: string) => Number(/(\d+)$/.exec(id)?.[1] ?? 0);
for (const teamId of teams) {
  let antritt = 0, punkte = 0, favorit = 0, heute = 0, tage = 0;
  for (const q of quellen) {
    for (const mr of q.mrs) {
      if (nr(mr.matchdayId) < q.ab) continue;
      const zeilen = q.rows.filter((r) => r.matchdayResultId === mr.id);
      let dabei = false;
      for (const seite of ["d1", "d2"] as const) {
        if (!zeilen.some((z) => z.disciplineSide === seite && z.teamId === teamId)) continue;
        dabei = true;
        const z = zerlegeRuhmSeite(zeilen, seite, teamId, true, erwartung);
        antritt += z.antritt; punkte += z.punkte; favorit += z.favorit;
        heute += zeilen.filter((r) => r.disciplineSide === seite && r.teamId === teamId).reduce((a, r) => a + ruhmFuerErgebnis(r), 0);
      }
      if (dabei) tage += 1;
    }
  }
  console.log(`${teamId}: ${tage} Spieltage, erwartet ${erwartung[teamId]?.toFixed(1)}, heute ${heute}, Antritt ${antritt}, Punkte ${punkte}, Favorit ${favorit}, Regel 2 ${antritt + punkte + favorit}`);
}
