/* eslint-disable no-console */
/**
 * Auswertung Käufe/Verkäufe der KI-Teams zwischen zwei Abbildern desselben Spiels (Chris 20.12.): passen die neuen Spieler zur
 * Team-Geschichte? Misst je Team Zugänge und Abgänge mit der Story-Wertung (`storyDelta`, Stempel `kiDraftLore`) und die
 * Entwicklung (Training) der Spieler, die geblieben sind. Dazu Gruppen: Ligen-Teams, freier Pool, Schatten-Welt je Kontinent.
 * Nur Messwerkzeug, liest zwei KOPIEN.
 *
 * Aufruf (zwei Schritte, weil ein Prozess nur eine SQLite öffnet):
 *   npx tsx scripts/auswerte-kaeufe-lore.ts <saveId> <vorher.sqlite> --dump vorher.json
 *   npx tsx scripts/auswerte-kaeufe-lore.ts <saveId> <nachher.sqlite> --vorher vorher.json [--team P-S,C-S] [--json datei]
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const argv = process.argv.slice(2);
const [saveId, sqlitePfad] = argv.filter((a, i) => !a.startsWith("--") && !(argv[i - 1] ?? "").startsWith("--"));
const opt = (n: string) => {
  const i = argv.indexOf(`--${n}`);
  return i >= 0 ? argv[i + 1] : null;
};
if (!saveId || !sqlitePfad) {
  console.error("Aufruf: siehe Kopf der Datei");
  process.exit(1);
}
const nurTeams = (opt("team") ?? "").split(",").filter(Boolean);
const z2 = (n: number) => Math.round(n * 100) / 100;
const mittel = (a: number[]) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);

async function lade(pfad: string): Promise<any> {
  const kopie = path.join(os.tmpdir(), `kl-${process.pid}.sqlite`);
  fs.copyFileSync(pfad, kopie);
  for (const x of ["-wal", "-shm"]) if (fs.existsSync(pfad + x)) fs.copyFileSync(pfad + x, kopie + x);
  process.env.OLY_APP_SQLITE_PATH = kopie;
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  return createPersistenceService().getSaveById(saveId!)!.gameState;
}

async function main() {
  process.env.OLY_AUTO_EXPORT_SAVES = "0";
  process.env.OLY_AUTO_EXPORT_PUSH = "0";
  const story = await import("@/lib/ai/organic-squad/draft-story");
  const nach = await lade(sqlitePfad!);
  const dump = opt("dump");
  if (dump) {
    fs.writeFileSync(
      dump,
      JSON.stringify({
        teams: nach.teams.map((t: any) => ({ teamId: t.teamId, name: t.name, cash: t.cash })),
        players: nach.players.map((p: any) => ({ id: p.id, name: p.name, rating: p.rating, marketValue: p.marketValue, race: p.race, className: p.className, subclasses: p.subclasses, traitsPositive: p.traitsPositive, traitsNegative: p.traitsNegative, alignment: p.alignment, attributeSheetStats: p.attributeSheetStats ? { height: p.attributeSheetStats.height } : undefined, disciplineRatings: p.disciplineRatings })),
        rosters: nach.rosters.map((r: any) => ({ teamId: r.teamId, playerId: r.playerId })),
      }),
    );
    console.log(`Abbild gesichert: ${dump}`);
    return;
  }
  const vor = JSON.parse(fs.readFileSync(opt("vorher")!, "utf8")) as any;
  const optik = story.ladeSpielerOptik();
  const namen = new Map<string, string>(nach.teams.map((t: any) => [t.teamId, t.name]));
  const spielerNach = new Map<string, any>(nach.players.map((p: any) => [p.id, p]));
  const spielerVor = new Map<string, any>(vor.players.map((p: any) => [p.id, p]));
  const kt = (gs: any, teamId: string) => story.baueStoryKontext(gs, teamId);

  const bei = (gs: any) => {
    const m = new Map<string, Set<string>>();
    for (const r of gs.rosters) (m.get(r.teamId) ?? m.set(r.teamId, new Set()).get(r.teamId)!).add(r.playerId);
    return m;
  };
  const kaderVor = bei(vor);
  const kaderNach = bei(nach);
  const zeilen: any[] = [];
  for (const t of nach.teams as any[]) {
    if (nurTeams.length && !nurTeams.includes(t.teamId)) continue;
    const a = kaderVor.get(t.teamId) ?? new Set<string>();
    const b = kaderNach.get(t.teamId) ?? new Set<string>();
    const zu = [...b].filter((x) => !a.has(x));
    const ab = [...a].filter((x) => !b.has(x));
    const geblieben = [...a].filter((x) => b.has(x));
    const sd = (ids: string[], gs: any, karte: Map<string, any>) => mittel(ids.map((id) => (karte.get(id) ? story.storyDelta(kt(gs, t.teamId), karte.get(id), optik) : 0)));
    const entw = geblieben.map((id) => (spielerNach.get(id)?.rating ?? 0) - (spielerVor.get(id)?.rating ?? 0));
    zeilen.push({
      teamId: t.teamId,
      team: namen.get(t.teamId),
      kaderVor: a.size,
      kaderNach: b.size,
      zugaenge: zu.length,
      abgaenge: ab.length,
      fitZugang: z2(sd(zu, nach, spielerNach)),
      fitAbgang: z2(sd(ab, nach, spielerVor)),
      fitKaderVor: z2(sd([...a], nach, spielerVor)),
      fitKaderNach: z2(sd([...b], nach, spielerNach)),
      entwicklungOvr: z2(mittel(entw)),
      kasseVor: z2(vor.teams.find((x: any) => x.teamId === t.teamId)?.cash ?? 0),
      kasseNach: z2(t.cash ?? 0),
      zugaengeNamen: zu.map((id) => spielerNach.get(id)?.name),
      abgaengeNamen: ab.map((id) => spielerVor.get(id)?.name),
    });
  }
  console.log("Team                      Kader v->n  +/-   Fit Zugang  Fit Abgang  Fit Kader v->n   dOVR   Kasse v->n");
  for (const r of zeilen.sort((x, y) => x.team.localeCompare(y.team)))
    console.log(`${String(r.team).padEnd(25)} ${String(r.kaderVor).padStart(3)}->${String(r.kaderNach).padEnd(3)} ${String(r.zugaenge).padStart(3)}/${String(r.abgaenge).padEnd(3)} ${String(r.fitZugang).padStart(9)} ${String(r.fitAbgang).padStart(11)}  ${String(r.fitKaderVor).padStart(6)}->${String(r.fitKaderNach).padEnd(6)} ${String(r.entwicklungOvr).padStart(6)}  ${String(r.kasseVor).padStart(6)}->${r.kasseNach}`);
  const alle = zeilen.filter((r) => r.zugaenge + r.abgaenge > 0);
  console.log(`\nLiga: Zugänge ${zeilen.reduce((s, r) => s + r.zugaenge, 0)}, Abgänge ${zeilen.reduce((s, r) => s + r.abgaenge, 0)} | Ø Fit Zugang ${z2(mittel(alle.map((r) => r.fitZugang)))} | Ø Fit Abgang ${z2(mittel(alle.map((r) => r.fitAbgang)))} | Fit Kader ${z2(mittel(zeilen.map((r) => r.fitKaderVor)))} -> ${z2(mittel(zeilen.map((r) => r.fitKaderNach)))} | Ø Entwicklung OVR ${z2(mittel(zeilen.map((r) => r.entwicklungOvr)))}`);

  // Gruppen: Ligen-Teams, Ausland je Kontinent, freier Pool (nur Entwicklung des Marktwerts und der OVR)
  const inLiga = new Set<string>();
  for (const s of kaderNach.values()) for (const id of s) inLiga.add(id);
  const ausland = new Map<string, string>();
  const welt = nach.schattenWelt as { klubs?: Array<{ k: string; spieler: Array<{ p: string }> }> } | undefined;
  for (const k of welt?.klubs ?? []) for (const sp of k.spieler) ausland.set(sp.p, k.k);
  const gruppen = new Map<string, number[]>();
  const wert = new Map<string, number[]>();
  for (const [id, pn] of spielerNach) {
    const pv = spielerVor.get(id);
    if (!pv) continue;
    const g = inLiga.has(id) ? "Ligen (40 Teams)" : ausland.has(id) ? `Ausland ${ausland.get(id)}` : "frei";
    (gruppen.get(g) ?? gruppen.set(g, []).get(g)!).push((pn.rating ?? 0) - (pv.rating ?? 0));
    (wert.get(g) ?? wert.set(g, []).get(g)!).push((pn.marketValue ?? 0) - (pv.marketValue ?? 0));
  }
  console.log("\nGruppe                 Spieler   Ø OVR-Änderung   Ø Marktwert-Änderung");
  for (const [g, a] of [...gruppen].sort()) console.log(`${g.padEnd(22)} ${String(a.length).padStart(6)} ${String(z2(mittel(a))).padStart(14)} ${String(z2(mittel(wert.get(g)!))).padStart(20)}`);
  const verlauf = (nach.schattenWelt as { verlauf?: unknown[] } | undefined)?.verlauf;
  if (verlauf?.length) console.log("\nSchatten-Verlauf (letzte Zeilen):", JSON.stringify(verlauf.slice(-4)));
  const json = opt("json");
  if (json) fs.writeFileSync(json, JSON.stringify({ zeilen, gruppen: Object.fromEntries([...gruppen].map(([g, a]) => [g, { n: a.length, ovr: z2(mittel(a)) }])) }, null, 1));
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
