/**
 * Probe der Handschrift der Auslandsklubs (20.12.): derselbe Start, einmal ohne (`alt`) und einmal mit Handschrift (`neu`), danach
 * Passung der Spieler zu ihren Klubs je Kontinent, Wirtschaft und Verteilung der Rassen. Nur Lesen am Abbild, keine Messung ueber viele Saisons.
 * Aufruf: OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/schatten/probe-handschrift.ts [saisons=3]
 */
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { finalizeSeasonEndProgressionLeagueEconomy } from "@/lib/progression/season-end-xp-apply-service";
import { entwickleNichtGefuehrteSpieler, SCHATTEN_STAMM, schattenSaisonende, schattenSpielerIds, unserBestes6Von } from "@/lib/schatten/schatten-spielstand";
import { merkmaleVon, passungVon, schattenProfil } from "@/lib/schatten/schatten-profil";
import type { GameState } from "@/lib/data/olyDataTypes";

const saisons = Number(process.argv[2] ?? 3);
const p = createPersistenceService();
let start: GameState | null = null;
for (const s of p.listSaves()) {
  const gs = p.getSaveById(s.saveId)!.gameState;
  const teams = new Set(gs.rosters.map((r) => r.teamId)).size;
  if (!start || teams > new Set(start.rosters.map((r) => r.teamId)).size) start = gs;
}
if (!start) throw new Error("kein Spielstand");
if (start.scenarioMeta?.gameMode !== "battle") start = { ...start, scenarioMeta: { ...(start.scenarioMeta as object), gameMode: "battle" } as GameState["scenarioMeta"] };
const profile = new Map(SCHATTEN_STAMM.map((s) => [s.id, schattenProfil(s)] as const));

function lauf(modus: "alt" | "neu"): void {
  process.env.OLY_SCHATTEN_HANDSCHRIFT = modus;
  let gs = start!;
  const t0 = Date.now();
  for (let i = 0; i <= saisons; i += 1) {
    if (i > 0) gs = { ...gs, season: { ...gs.season, id: `season-${Number(gs.season.id.match(/(\d+)$/)?.[1] ?? 1) + 1}` } as GameState["season"] };
    const ent = entwickleNichtGefuehrteSpieler(gs);
    const fin = finalizeSeasonEndProgressionLeagueEconomy({ gameState: ent.gameState, seasonId: gs.season.id, progressedPlayerIds: ent.ids, disciplineBaselinesBefore: ent.vorher });
    gs = schattenSaisonende(fin);
  }
  const welt = gs.schattenWelt!;
  const spielerVon = new Map(gs.players.map((x) => [x.id, x] as const));
  const bezug = unserBestes6Von(gs);
  console.log(`\n===== ${modus.toUpperCase()}: ${saisons + 1} Saisonenden, ${(Date.now() - t0) / 1000} s =====`);
  const rasseJe = new Map<string, { n: number; summe: number; heimat: number }>();
  for (const k of ["AUR", "SOL", "BRU", "VES"] as const) {
    const ts = welt.teams.filter((t) => t.k === k);
    let n = 0, summe = 0, treffer = 0, fehl = 0, achseHaupt = 0;
    for (const t of ts) {
      const profil = profile.get(t.id)!;
      const haupt = (Object.entries(profil.saeulen).sort((a, b) => b[1] - a[1])[0]![0]);
      for (const v of t.spieler) {
        const sp = spielerVon.get(v.p);
        if (!sp) continue;
        const m = merkmaleVon(sp);
        const pa = passungVon(profil, m);
        n += 1; summe += pa;
        if (pa >= 0.3) treffer += 1;
        if (pa <= -0.5) fehl += 1;
        if (m.achse === haupt) achseHaupt += 1;
        const r = rasseJe.get(sp.race) ?? { n: 0, summe: 0, heimat: 0 };
        r.n += 1; r.summe += pa; if (pa >= 0.3) r.heimat += 1;
        rasseJe.set(sp.race, r);
      }
    }
    const t6 = ts.map((t) => t.spieler.map((v) => spielerVon.get(v.p)?.marketValue ?? 0).sort((a, b) => b - a).slice(0, 6).reduce((a, b) => a + b, 0) / bezug).sort((a, b) => b - a);
    const minus = ts.filter((t) => t.kasse < 0).length;
    console.log(
      `${k}: Spieler ${n}, Ø Passung ${(summe / n).toFixed(2)}, Treffer(>=0,3) ${(100 * treffer / n).toFixed(0)} %, Fehlgriffe(<=-0,5) ${(100 * fehl / n).toFixed(0)} %, Achse = Hauptsaeule ${(100 * achseHaupt / n).toFixed(0)} %` +
        ` | Kader Ø ${(n / ts.length).toFixed(1)}, Top-6 bester ${t6[0]!.toFixed(2)} Schnitt ${(t6.reduce((a, b) => a + b, 0) / t6.length).toFixed(2)}, Kasse Ø ${(ts.reduce((a, t) => a + t.kasse, 0) / ts.length).toFixed(0)}, im Minus ${minus}`,
    );
  }
  const ros = new Set(gs.rosters.map((r) => r.playerId));
  const sch = schattenSpielerIds(gs);
  const frei = gs.players.filter((x) => !ros.has(x.id) && !sch.has(x.id)).length;
  console.log(`Ausland ${sch.size} Spieler, frei ${frei}`);
  console.log("Rassen (Spieler im Ausland, Ø Passung, Treffer-Anteil):");
  console.log([...rasseJe].sort((a, b) => b[1].n - a[1].n).map(([r, x]) => `${r} ${x.n} / ${(x.summe / x.n).toFixed(2)} / ${(100 * x.heimat / x.n).toFixed(0)} %`).join(" | "));
  const verlauf = welt.verlauf.filter((z) => z.saison === welt.letzterAbschluss).map((z) => `${z.k} Gehalt/Ein ${z.gehaltsquote} Schulden ${z.schulden.toFixed(0)} im Minus ${z.imMinus}`).join(" | ");
  console.log(`Verlauf letzte Saison: ${verlauf}`);
}

lauf("alt");
lauf("neu");
