/**
 * EINSATZQUOTE AM ABBILD (20.12.): wie oft spielt wer? Quote = Spieltage mit Einsatz (`y` im Trainingsverlauf) / trainierte Spieltage der laufenden Saison.
 * Ausgabe: Mittel nach Rang im Kader (nach Gesamtwert), Mittel der Teamspieler, Mittel der Jungen. Eingabe: Abbild-KOPIE (`OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite`).
 *
 *   OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/entwicklung/misst-einsatzquote.ts
 */
import { gesamtwertAusAttributen } from "@/lib/training/entwicklung-alter";

async function main() {
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const p = createPersistenceService();
  const s = p.listSaves().at(-1)!;
  const gs: any = p.getSaveById(s.saveId)!.gameState;
  const team = new Map<string, string>(gs.rosters.map((r: any) => [r.playerId, r.teamId]));
  const jeTeam = new Map<string, Array<{ id: string; ovr: number; q: number | null; tage: number }>>();
  for (const pl of gs.players) {
    const t = team.get(pl.id);
    if (!t || !pl.attributeSheetStats) continue;
    const akku = pl.seasonTrainingAccumulator;
    const v = akku && akku.seasonId === gs.season.id ? (akku.verlauf ?? []).filter((e: any) => e.s === "t" && !e.o) : [];
    const einsaetze = v.filter((e: any) => e.y && Object.keys(e.y).length > 0).length;
    (jeTeam.get(t) ?? jeTeam.set(t, []).get(t)!).push({ id: pl.id, ovr: gesamtwertAusAttributen(pl.attributeSheetStats), q: v.length ? einsaetze / v.length : null, tage: v.length });
  }
  const rang: number[][] = Array.from({ length: 20 }, () => []);
  let alle: number[] = [];
  for (const [, liste] of jeTeam) {
    liste.sort((a, b) => b.ovr - a.ovr);
    liste.forEach((e, i) => {
      if (e.q == null) return;
      rang[i]!.push(e.q);
      alle.push(e.q);
    });
  }
  const m = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
  console.log(`Saison ${gs.season.id}, Teams ${jeTeam.size}, Spieler mit Verlauf ${alle.length}, Mittel Quote ${m(alle).toFixed(3)}`);
  rang.forEach((r, i) => r.length && console.log(`Rang ${i + 1}: n=${r.length} Quote ${m(r).toFixed(3)} (min ${Math.min(...r).toFixed(2)}, max ${Math.max(...r).toFixed(2)})`));
}
void main();
