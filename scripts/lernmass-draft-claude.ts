/**
 * LERNMASS Draft: Wie oft wuerde der Code denselben Spieler waehlen wie Claude? Ohne neuen Draft, ohne API, in Sekunden.
 *
 * Idee: Lauf B (`vergleiche-ki-draft.ts`) hat je Pick die Code-Favoritenliste (Top 10, mit `nutzen`) und Claudes Wahl gespeichert.
 * Aendert man die Story-Regel (`lib/ai/organic-squad/draft-story.ts`), verschiebt sich nur der Story-Anteil jedes Kandidaten
 * (1 themeFit-Punkt = 12 Nutzenpunkte). Das Lernmass rechnet die Top 10 jedes Picks mit dem neuen Anteil neu und zaehlt, wie oft
 * Claudes Pick jetzt vorne liegt. Naeherung: nur Kandidaten der gespeicherten Top 10 koennen aufsteigen, die themeFit-Grenzen
 * (Boden -4) werden nicht nachgebildet.
 *
 * Aufruf (Arbeitsordner mit basis.sqlite und lauf-b.json aus Lauf B):
 *   OLY_LIGA_FORMAT=40 npx tsx scripts/lernmass-draft-claude.ts <arbeitsordner> --basis-schreiben    (Regel VOR der Aenderung)
 *   OLY_LIGA_FORMAT=40 npx tsx scripts/lernmass-draft-claude.ts <arbeitsordner> [--team C-S,D-P] [--pruef-teams gerade|ungerade]
 * Die Basis (Story-Anteil der alten Regel je Pick und Kandidat) liegt in `<arbeitsordner>/lernmass-basis.json`.
 * Nur Messwerkzeug: kopiert die SQLite, fasst nie den Live-Spielstand an.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

type Eintrag = { nr: number; teamId: string; teamName: string; playerId: string | null; quelle: string; codeTop: Array<{ playerId: string; name: string; nutzen: number }> };

const argv = process.argv.slice(2);
const ordner = path.resolve(argv.find((a) => !a.startsWith("--")) ?? "");
const hat = (n: string) => argv.includes(`--${n}`);
const opt = (n: string) => {
  const i = argv.indexOf(`--${n}`);
  return i >= 0 ? argv[i + 1] : null;
};
const PUNKT = 12;
const GAIN = Number(opt("gain") ?? "1");

async function main() {
  const kopie = path.join(os.tmpdir(), `lernmass-${process.pid}.sqlite`);
  fs.copyFileSync(path.join(ordner, "basis.sqlite"), kopie);
  process.env.OLY_APP_SQLITE_PATH = kopie;
  process.env.OLY_AUTO_EXPORT_SAVES = "0";
  process.env.OLY_AUTO_EXPORT_PUSH = "0";
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const story = await import("@/lib/ai/organic-squad/draft-story");
  const gs = createPersistenceService().getSaveById(process.env.OLY_LERNMASS_SAVE_ID ?? "ki-draft-vergleich")!.gameState as any;
  const byId = new Map<string, any>(gs.players.map((p: any) => [p.id, p]));
  const optik = story.ladeSpielerOptik();
  const lauf = JSON.parse(fs.readFileSync(path.join(ordner, "lauf-b.json"), "utf8")) as { picks: Eintrag[] };
  const picks = lauf.picks.filter((p) => p.quelle === "claude" && p.playerId && p.codeTop?.length);
  const kontexte = new Map<string, any>();
  const kt = (t: string) => kontexte.get(t) ?? (kontexte.set(t, story.baueStoryKontext(gs, t)), kontexte.get(t));
  const sd = (teamId: string, id: string): number => {
    const p = byId.get(id);
    return p ? story.storyDelta(kt(teamId), p, optik) : 0;
  };

  const merkDatei = opt("merkmale-schreiben");
  if (merkDatei) {
    // Merkmale je Kandidat (fuer die Anpassung der Gewichte an Claudes Wahl, ausserhalb dieses Skripts)
    const zeilen: unknown[] = [];
    for (const p of picks) {
      const kand = p.codeTop.map((c) => {
        const sp = byId.get(c.playerId);
        const { posten, summe } = sp ? story.storyPosten(kt(p.teamId), sp, optik) : { posten: [], summe: 0 };
        const kat: Record<string, number> = {};
        for (const x of posten) {
          const q = x.quelle.split(" ")[0]!;
          const k = `${x.art}:${q}`;
          kat[k] = (kat[k] ?? 0) + x.wert;
        }
        const o = (optik as unknown as Map<string, string> | null)?.get(c.playerId) ?? "";
        return { id: c.playerId, nutzen: c.nutzen, sd: summe, kat, ovr: sp?.rating ?? 0, mw: sp?.marketValue ?? 0, wesenText: o.slice(0, 0) };
      });
      zeilen.push({ nr: p.nr, teamId: p.teamId, gewaehlt: p.playerId, kand });
    }
    fs.writeFileSync(merkDatei, JSON.stringify(zeilen));
    console.log(`Merkmale: ${zeilen.length} Picks -> ${merkDatei}`);
    return;
  }
  const basisPfad = path.join(ordner, "lernmass-basis.json");
  if (hat("basis-schreiben")) {
    const basis: Record<string, number> = {};
    for (const p of picks) for (const c of p.codeTop) basis[`${p.nr}:${c.playerId}`] = sd(p.teamId, c.playerId);
    fs.writeFileSync(basisPfad, JSON.stringify(basis));
    console.log(`Basis geschrieben: ${Object.keys(basis).length} Werte (${picks.length} Picks)`);
    return;
  }
  const basis = JSON.parse(fs.readFileSync(basisPfad, "utf8")) as Record<string, number>;
  const nurTeams = (opt("team") ?? "").split(",").filter(Boolean);
  const teamIds = [...new Set(picks.map((p) => p.teamId))].sort();
  const pruef = opt("pruef-teams");
  const inPruef = (t: string) => !pruef || (teamIds.indexOf(t) % 2 === 0) === (pruef === "gerade");

  const je: Record<string, { n: number; platz1: number; top3: number; rangSumme: number }> = {};
  const gesamt = { n: 0, platz1: 0, top3: 0, rangSumme: 0 };
  for (const p of picks) {
    if (nurTeams.length && !nurTeams.includes(p.teamId)) continue;
    if (!inPruef(p.teamId)) continue;
    const neu = p.codeTop
      .map((c) => ({ id: c.playerId, wert: c.nutzen + PUNKT * (GAIN * sd(p.teamId, c.playerId) - (basis[`${p.nr}:${c.playerId}`] ?? 0)) }))
      .sort((a, b) => b.wert - a.wert);
    const rang = neu.findIndex((x) => x.id === p.playerId) + 1;
    if (rang <= 0) continue;
    for (const z of [gesamt, (je[p.teamId] ??= { n: 0, platz1: 0, top3: 0, rangSumme: 0 })]) {
      z.n++;
      if (rang === 1) z.platz1++;
      if (rang <= 3) z.top3++;
      z.rangSumme += rang;
    }
  }
  const pr = (z: typeof gesamt) => `${z.n} Picks | Platz 1: ${((100 * z.platz1) / z.n).toFixed(1)} % | Top 3: ${((100 * z.top3) / z.n).toFixed(1)} % | Ø Rang ${(z.rangSumme / z.n).toFixed(2)}`;
  console.log(`LERNMASS gesamt${pruef ? ` (${pruef}e Teams)` : ""}: ${pr(gesamt)}`);
  if (nurTeams.length || hat("je-team"))
    for (const [t, z] of Object.entries(je).sort()) console.log(`  ${t.padEnd(5)} ${pr(z)}`);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
