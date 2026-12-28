/**
 * MESSUNG DRAFT-ALTER (`docs/regeln/ki-draft-alter.md`): EIN Startdraft ohne Saison, gleiche Saat mit und ohne Alters-Gewicht.
 *
 * Aufruf (3 Saaten = 3 Ordner; `alt` und `neu` draften Kopien desselben neuen Spiels):
 *   OLY_LIGA_FORMAT=40 npx tsx scripts/miss-draft-alter.ts anlegen /tmp/alter/s1
 *   OLY_LIGA_FORMAT=40 npx tsx scripts/miss-draft-alter.ts draft /tmp/alter/s1 alt|neu
 *   npx tsx scripts/miss-draft-alter.ts vergleich /tmp/alter/s1 /tmp/alter/s2 /tmp/alter/s3
 */
import { loadEnvConfig } from "@next/env";
import fs from "node:fs";
import path from "node:path";

loadEnvConfig(process.cwd());

import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { kickoffLeagueSetupDraft } from "@/lib/game/league-setup-draft-service";
import { applyNewGameSetup, previewNewGameSetup, type NewGameSetupInput } from "@/lib/game/new-game-setup-service";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { stempleKiDraftAlterNeuesSpiel } from "@/lib/resolve/ki-draft-alter";
import { legeSchattenWeltBeiStart } from "@/lib/schatten/schatten-spielstand";

type Spieler = { id: string; ort: "uns" | "ausland" | "frei"; team: string; alter: number; staerke: number; potenzial: number; mw: number; gehalt: number; pick: number };
type Klub = { team: string; liga: string; kader: number; staerke: number; alter: number; mw: number; gehalt: number; kasse: number; abloese: number };
type Ergebnis = { sekunden: number; picks: number; spieler: Spieler[]; klubs: Klub[] };

const datei = (ordner: string, name: string) => path.join(ordner, name);
const mittel = (w: number[]) => (w.length ? w.reduce((a, b) => a + b, 0) / w.length : 0);

/** Gesamtstärke wie in der Topspieler-Auswertung vom 28.12.: die vier Achsen, stärkste zuerst gewichtet. */
function gesamtstaerke(p: Player): number {
  const a = (p.attributeSheetStats ?? {}) as Record<string, number | undefined>;
  const s = (...k: string[]) => k.reduce((sum, key) => sum + (a[key] ?? 0), 0) / k.length;
  const achsen = [s("power", "health", "stamina"), s("speed", "dexterity", "awareness"), s("intelligence", "awareness", "determination", "will"), s("charisma", "spirit", "torment")].sort((x, y) => y - x);
  const w = [0.5, 0.27, 0.15, 0.08];
  return achsen.reduce((sum, v, i) => sum + v * w[i]!, 0);
}

function anlegen(ordner: string): void {
  fs.mkdirSync(ordner, { recursive: true });
  const db = datei(ordner, "basis.sqlite");
  for (const endung of ["", "-wal", "-shm"]) fs.rmSync(db + endung, { force: true });
  process.env.OLY_APP_SQLITE_PATH = db;
  const persistence = createPersistenceService();
  const input: NewGameSetupInput = { presetId: "solo_1", gameMode: "battle", chrisTeamIds: ["M-M"], delegationByOwner: { chris: "voll_ki" }, sandbox: true, saveName: "Draftalter-Messung" };
  const preview = previewNewGameSetup(input);
  const ergebnis = applyNewGameSetup({ ...input, confirmToken: preview.confirmToken }, persistence);
  fs.writeFileSync(datei(ordner, "basis.json"), JSON.stringify({ saveId: ergebnis.save.saveId, seasonId: ergebnis.preview.seasonSetup.seasonId }));
}

function auswerten(roh: GameState, sekunden: number): Ergebnis {
  const gameState = legeSchattenWeltBeiStart(roh);
  const ort = new Map<string, { ort: Spieler["ort"]; team: string }>();
  for (const r of gameState.rosters) ort.set(r.playerId, { ort: "uns", team: r.teamId });
  for (const t of gameState.schattenWelt?.teams ?? []) for (const v of t.spieler) ort.set(v.p, { ort: "ausland", team: t.id });
  const pickVon = new Map<string, number>();
  let n = 0;
  for (const e of gameState.seasonState.ligaDraft?.verlauf ?? []) if (e.art === "pick" && e.playerId) pickVon.set(e.playerId, ++n);
  const potenzial = new Map((gameState.playerPotential ?? []).map((e) => [e.playerId, e.hiddenPotentialScore]));
  const gehalt = new Map(gameState.rosters.map((r) => [r.playerId, r.salary ?? 0]));
  const spieler: Spieler[] = gameState.players.map((p) => ({
    id: p.id,
    ort: ort.get(p.id)?.ort ?? "frei",
    team: ort.get(p.id)?.team ?? "",
    alter: alterVonSpieler(gameState, p.id) ?? 0,
    staerke: gesamtstaerke(p),
    potenzial: potenzial.get(p.id) ?? 0,
    mw: p.marketValue,
    gehalt: gehalt.get(p.id) ?? 0,
    pick: pickVon.get(p.id) ?? 0,
  }));
  const liga = gameState.seasonState.leagueByTeamId ?? {};
  const klubs: Klub[] = gameState.teams.map((t) => {
    const kader = spieler.filter((s) => s.ort === "uns" && s.team === t.teamId);
    const beste = [...kader].sort((a, b) => b.staerke - a.staerke);
    return {
      team: t.teamId,
      liga: String(liga[t.teamId] ?? "1"),
      kader: kader.length,
      staerke: mittel(beste.slice(0, 6).map((s) => s.staerke)),
      alter: mittel(kader.map((s) => s.alter)),
      mw: kader.reduce((a, s) => a + s.mw, 0),
      gehalt: kader.reduce((a, s) => a + s.gehalt, 0),
      kasse: t.cash ?? 0,
      abloese: (gameState.transferHistory ?? []).filter((h) => h.toTeamId === t.teamId).reduce((a, h) => a + (h.fee ?? 0), 0),
    };
  });
  return { sekunden, picks: n, spieler, klubs };
}

async function draft(ordner: string, variante: string): Promise<void> {
  const { saveId, seasonId } = JSON.parse(fs.readFileSync(datei(ordner, "basis.json"), "utf8")) as { saveId: string; seasonId: string };
  const db = datei(ordner, `${variante}.sqlite`);
  for (const endung of ["", "-wal", "-shm"]) {
    fs.rmSync(db + endung, { force: true });
    if (fs.existsSync(datei(ordner, "basis.sqlite") + endung)) fs.copyFileSync(datei(ordner, "basis.sqlite") + endung, db + endung);
  }
  process.env.OLY_APP_SQLITE_PATH = db;
  if (variante === "alt") process.env.OLY_KI_DRAFT_ALTER = "alt-sofort";
  const persistence = createPersistenceService();
  if (variante === "neu") {
    // Die Basis kann ohne den Stempel angelegt sein: so setzen, wie ein neues Spiel es tut.
    const save = persistence.getSaveById(saveId)!;
    const { kiDraftAlter: _, ...seasonState } = save.gameState.seasonState;
    persistence.saveSingleplayerState(saveId, stempleKiDraftAlterNeuesSpiel({ ...save.gameState, seasonState }), { status: save.status });
  }
  const uhr = Date.now();
  kickoffLeagueSetupDraft({ persistence, saveId, seasonId, excludeTeamIds: [], logPrefix: "[mess]" });
  for (;;) {
    const status = persistence.getSaveById(saveId)?.gameState.seasonState.leagueSetupStatus ?? null;
    if (status === "ready") break;
    if (status === "failed") throw new Error("Draft fehlgeschlagen");
    await new Promise((r) => setTimeout(r, 1000));
  }
  const sekunden = Math.round((Date.now() - uhr) / 1000);
  fs.writeFileSync(datei(ordner, `${variante}.json`), JSON.stringify(auswerten(persistence.getSaveById(saveId)!.gameState, sekunden)));
  console.log(ordner, variante, "Draft", sekunden, "s");
}

function kennzahlen(e: Ergebnis): Record<string, number> {
  const top = [...e.spieler].sort((a, b) => b.staerke - a.staerke).slice(0, 300);
  const topUns = top.filter((s) => s.ort === "uns");
  const topAusland = top.filter((s) => s.ort === "ausland");
  const uns = e.spieler.filter((s) => s.ort === "uns");
  const anteil = (w: Spieler[], von: number, bis: number) => (100 * w.filter((s) => s.alter >= von && s.alter <= bis).length) / Math.max(1, w.length);
  const streu = (w: number[]) => Math.sqrt(mittel(w.map((x) => (x - mittel(w)) ** 2)));
  const liga = (l: string) => e.klubs.filter((k) => k.liga === l);
  return {
    "Topspieler (beste 300) bei uns": topUns.length,
    "Topspieler bei uns: Alter": mittel(topUns.map((s) => s.alter)),
    "Topspieler bei uns: davon 33+": topUns.filter((s) => s.alter >= 33).length,
    "Topspieler Ausland: Alter": mittel(topAusland.map((s) => s.alter)),
    "Unsere Kader: Alter": mittel(uns.map((s) => s.alter)),
    "Unsere Kader: bis 23 (%)": anteil(uns, 0, 23),
    "Unsere Kader: 24 bis 29 (%)": anteil(uns, 24, 29),
    "Unsere Kader: 30 bis 32 (%)": anteil(uns, 30, 32),
    "Unsere Kader: 33+ (%)": anteil(uns, 33, 99),
    "Junge Talente bei uns (bis 23, Potenzial 70+)": uns.filter((s) => s.alter <= 23 && s.potenzial >= 70).length,
    "Stärke beste 6, Liga 1": mittel(liga("liga1").map((k) => k.staerke)),
    "Stärke beste 6, Liga 2": mittel(liga("liga2").map((k) => k.staerke)),
    "Stärke Spreizung Liga 1": streu(liga("liga1").map((k) => k.staerke)),
    "Stärke Spreizung Liga 2": streu(liga("liga2").map((k) => k.staerke)),
    "Klubalter: jüngster": Math.min(...e.klubs.map((k) => k.alter)),
    "Klubalter: ältester": Math.max(...e.klubs.map((k) => k.alter)),
    "Marktwert je Klub": mittel(e.klubs.map((k) => k.mw)),
    "Ablöse je Klub": mittel(e.klubs.map((k) => k.abloese)),
    "Gehalt je Klub": mittel(e.klubs.map((k) => k.gehalt)),
    "Kasse je Klub": mittel(e.klubs.map((k) => k.kasse)),
    "Kader je Klub": mittel(e.klubs.map((k) => k.kader)),
    "Sekunden je Pick": e.sekunden / Math.max(1, e.picks),
  };
}

function vergleich(ordner: string[]): void {
  const lies = (o: string, v: string) => kennzahlen(JSON.parse(fs.readFileSync(datei(o, `${v}.json`), "utf8")) as Ergebnis);
  const alt = ordner.map((o) => lies(o, "alt"));
  const neu = ordner.map((o) => lies(o, "neu"));
  const z = (w: number) => w.toFixed(w < 1 ? 2 : 1).replace(".", ",");
  console.log(`| Kennzahl (Mittel aus ${ordner.length} Saaten) | alt | neu | neu je Saat |\n|---|---|---|---|`);
  for (const name of Object.keys(alt[0]!)) console.log(`| ${name} | ${z(mittel(alt.map((a) => a[name]!)))} | ${z(mittel(neu.map((a) => a[name]!)))} | ${neu.map((a) => z(a[name]!)).join(" / ")} |`);
}

async function main() {
  const [modus, ordner, variante] = process.argv.slice(2);
  if (!ordner) throw new Error("Aufruf: miss-draft-alter.ts anlegen|draft <ordner> [alt|neu] bzw. vergleich <ordner…>");
  if (modus === "anlegen") anlegen(ordner);
  else if (modus === "draft") await draft(ordner, variante === "alt" ? "alt" : "neu");
  else vergleich(process.argv.slice(3));
  process.exit(0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
