/**
 * POOL-PRUEFUNG der Tabellen-Nachschaerfung (Stempel `kiDraftTabelle`, 20.12.): "Lenken, nicht sperren". Zaehlt je schwerem Team, wie viele
 * Spieler des Pools nach der Tabelle noch passen, und ob die Zahl der guten Treffer gegen vorher gleich bleibt oder waechst.
 *
 * Aufruf (Abbild einer Liga mit Spielern, z. B. der Draft-Spielstand aus der Lernschleife):
 *   OLY_LIGA_FORMAT=40 npx tsx scripts/pruefe-draft-tabelle-pool.ts <sqlite> [saveId] [--teams D-P,C-S,S-S,P-S,H-T]
 * Je Team und Regel (alt/neu): ausgeschlossen, Passung >= 1 (guter Fit), davon kaufbar (OVR >= 35, Gehalt <= 8; Peaches-Band 5 bis 8 aus dem Bericht),
 * Zahl der Kaderplaetze (13) und der Faktor "gute kaufbare je Platz". Faellt die Zahl unter 3 je Platz, warnt das Skript. Nur Lesen: arbeitet auf einer Kopie.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const argv = process.argv.slice(2);
const pos = argv.filter((a) => !a.startsWith("--"));
const sqliteArg = pos[0];
const saveId = pos[1] ?? "ki-draft-vergleich";
const ti = argv.indexOf("--teams");
const TEAMS = (ti >= 0 ? argv[ti + 1]! : "D-P,C-S,S-S,P-S,H-T").split(",");
const OVR_MIN = 35;
const GEHALT_MAX = 8;
const PLAETZE = 13;

async function main() {
  if (!sqliteArg) throw new Error("Aufruf: pruefe-draft-tabelle-pool.ts <sqlite> [saveId] [--teams ...]");
  const kopie = path.join(os.tmpdir(), `tabelle-pool-${process.pid}.sqlite`);
  fs.copyFileSync(sqliteArg, kopie);
  process.env.OLY_APP_SQLITE_PATH = kopie;
  process.env.OLY_AUTO_EXPORT_SAVES = "0";
  process.env.OLY_AUTO_EXPORT_PUSH = "0";
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const story = await import("@/lib/ai/organic-squad/draft-story");
  const gs = createPersistenceService().getSaveById(saveId)!.gameState as { players: Array<Record<string, any>>; seasonState: Record<string, any>; season?: unknown };
  const optik = story.ladeSpielerOptik();
  const stempel = (wert: "alt" | "neu") => ({ seasonId: gs.seasonState.seasonId ?? "x", wechsel: [{ ab: null, format: wert }] });
  let warnung = false;
  console.log(`Pool: ${gs.players.length} Spieler; kaufbar = OVR >= ${OVR_MIN} und Gehalt <= ${GEHALT_MAX}; Kaderplaetze ${PLAETZE}`);
  for (const teamId of TEAMS) {
    for (const regel of ["alt", "neu"] as const) {
      // eigene Spielstand-Huelle je Regel, damit der Kontext-Zwischenspeicher nicht vermischt
      const huelle = { ...gs, seasonState: { ...gs.seasonState, kiDraftTabelle: stempel(regel) } } as never;
      const k = story.baueStoryKontext(huelle, teamId);
      let ausg = 0, gut = 0, gutKaufbar = 0;
      for (const p of gs.players) {
        const { posten, summe } = story.storyPosten(k, p as never, optik);
        if (posten.some((x) => x.art === "ausschluss")) { ausg++; continue; }
        if (summe >= 1) {
          gut++;
          if ((p.rating ?? 0) >= OVR_MIN && (p.salaryDemand ?? 99) <= GEHALT_MAX) gutKaufbar++;
        }
      }
      const je = gutKaufbar / PLAETZE;
      if (regel === "neu" && je < 3) warnung = true;
      console.log(`${teamId.padEnd(4)} ${regel}: ausgeschlossen ${String(ausg).padStart(4)} | guter Fit ${String(gut).padStart(4)} | davon kaufbar ${String(gutKaufbar).padStart(4)} | je Platz ${je.toFixed(1)}`);
    }
  }
  console.log(warnung ? "WARNUNG: mindestens ein Team hat weniger als 3 gute kaufbare Spieler je Platz." : "OK: jedes Team hat mindestens 3 gute kaufbare Spieler je Kaderplatz.");
}
main().catch((e) => { console.error(e); process.exit(1); });
