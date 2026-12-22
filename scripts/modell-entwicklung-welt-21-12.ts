/**
 * RECHENMODELL WELT-BILANZ DER ENTWICKLUNG (21.12. abends, Auftrag "Entwicklung auf Weltschnitt einstellen"). Kein Saisonlauf.
 * Legt ein neues Battle-Spiel an (ohne Startdraft) und rechnet den Saisonwechsel-Weg fuer ALLE Spieler ohne Kader (`entwickleOhneKaderNeu`, echte Funktionen)
 * einmal, getrennt nach Alter und Ausland/Pool. Das ist der Weg, den auch die Auslandsspieler im echten Spiel gehen.
 *   OLY_LIGA_FORMAT=40 OLY_APP_SQLITE_PATH=/tmp/ent/modell.sqlite npx tsx scripts/modell-entwicklung-welt-21-12.ts [--regel neu8|neu9]
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());
process.env.OLY_LIGA_FORMAT ??= "40";
process.env.OLY_AUTO_EXPORT_SAVES = "0";
process.env.OLY_AUTO_EXPORT_PUSH = "0";

const ATTR = ["power", "health", "stamina", "intelligence", "awareness", "determination", "speed", "dexterity", "charisma", "will", "spirit", "torment"] as const;

async function main() {
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const { applyNewGameSetup, previewNewGameSetup } = await import("@/lib/game/new-game-setup-service");
  const { schattenSpielerIds } = await import("@/lib/schatten/schatten-spielstand");
  const { entwickleOhneKaderNeu } = await import("@/lib/schatten/welt-entwicklung-rechnung");
  const { gesamtwertAusAttributen } = await import("@/lib/training/entwicklung-alter");
  const { kaderTrainingFaktor } = await import("@/lib/training/entwicklung-alter");
  const { weltGrundNetto } = await import("@/lib/schatten/welt-entwicklung-rechnung");
  const { resolvePlayerPotentialRecordForProgression } = await import("@/lib/scouting/player-potential-ceiling-service");
  const { alterVonSpieler } = await import("@/lib/alter/lebenslauf");
  const persistence = createPersistenceService();
  const eingabe = { presetId: "solo_1", gameMode: "battle", chrisTeamIds: ["M-M"], delegationByOwner: { chris: "voll_ki" }, sandbox: true, saveName: "Modell Welt" } as never;
  const vorschau = previewNewGameSetup(eingabe);
  const angelegt = applyNewGameSetup({ ...(eingabe as object), confirmToken: vorschau.confirmToken } as never, persistence);
  const gs = persistence.getSaveById(angelegt.save.saveId)!.gameState;
  console.log("Stempel entwicklungsRegel:", JSON.stringify((gs.seasonState as never as Record<string, unknown>).entwicklungsRegel));
  const ausland = schattenSpielerIds(gs);
  const ros = new Set<string>(); // alle wie ohne Kader
  const erg = entwickleOhneKaderNeu(gs, ros, ausland);
  const nachId = new Map(erg.gameState.players.map((p) => [p.id, p] as const));
  type Z = { alter: number; ausland: boolean; d: number; dg: number; g0: number; pot: number; grund: number; luecke: number };
  const zeilen: Z[] = [];
  for (const p of gs.players) {
    const n = nachId.get(p.id)!;
    const a = p.attributeSheetStats as never as Record<string, number> | undefined;
    const b = n.attributeSheetStats as never as Record<string, number> | undefined;
    if (!a || !b || ATTR.some((k) => typeof a[k] !== "number")) continue;
    const d = ATTR.reduce((s, k) => s + (b[k]! - a[k]!), 0);
    const g0 = gesamtwertAusAttributen(a as never);
    const dg = gesamtwertAusAttributen(b as never) - g0;
    const alter = alterVonSpieler(gs, p.id) ?? 0;
    const pot = resolvePlayerPotentialRecordForProgression({ gameState: gs, player: p })?.hiddenPotentialScore;
    const luecke = typeof pot === "number" ? Math.max(0, pot - g0) : 0;
    zeilen.push({ alter: alter as number, ausland: ausland.has(p.id), d, dg, g0, pot: pot ?? 0, grund: weltGrundNetto(p.id, gs.season.id, luecke), luecke });
  }
  const r = (x: number, s = 2) => Math.round(x * 10 ** s) / 10 ** s;
  const mit = (z: Z[], f: (x: Z) => number) => (z.length ? z.reduce((s, x) => s + f(x), 0) / z.length : 0);
  console.log(`Spieler gerechnet: ${zeilen.length}, Ausland ${zeilen.filter((z) => z.ausland).length}`);
  console.log("ALLE: Ø Grund", r(mit(zeilen, (z) => z.grund)), "Ø Luecke", r(mit(zeilen, (z) => z.luecke), 1), "| Ø Summe der 12 Attribute", r(mit(zeilen, (z) => z.d)), " Ø Gesamtwert", r(mit(zeilen, (z) => z.dg)), " Ø Gesamtwert vorher", r(mit(zeilen, (z) => z.g0)));
  const stufen: Array<[string, (a: number) => boolean]> = [["<=20", (a) => a <= 20], ["21-23", (a) => a >= 21 && a <= 23], ["24-27", (a) => a >= 24 && a <= 27], ["28-30", (a) => a >= 28 && a <= 30], ["31-32", (a) => a >= 31 && a <= 32], ["33-34", (a) => a >= 33 && a <= 34], [">=35", (a) => a >= 35]];
  console.log("Alter | n | Ø Summe12 | Ø Gesamtwert | Ø Gesamtwert vorher | Ø Grund(Welt) | Ø Luecke");
  for (const [name, f] of stufen) {
    const z = zeilen.filter((x) => f(x.alter));
    console.log(name.padEnd(6), String(z.length).padStart(5), String(r(mit(z, (x) => x.d))).padStart(8), String(r(mit(z, (x) => x.dg))).padStart(8), String(r(mit(z, (x) => x.g0), 1)).padStart(8), String(r(mit(z, (x) => x.grund))).padStart(8), String(r(mit(z, (x) => x.luecke), 1)).padStart(8));
  }
  // KADER (Naeherung aus dem Ein-Saison-Bericht vom 21.12. abends): Training + Einsaetze + Anlage + Team-Ausrichtung ~ +21 je Spieler und Saison in jedem Alter (G),
  // uebriger Abbau ~ -6,5 (R, Mittel Liga 1/2). Welt-Weg (Entfaltung + Alter + Grund) kommt aus dem Rechenmodell oben; Kader = Welt-Weg - Grund + (G x Fenster - R).
  const G = 21;
  const R = 6.5;
  console.log("\nKADER (Naeherung): Alter | n | Welt-Weg | Kader vorher | Kader nachher | Fenster");
  let wVor = 0;
  let wNach = 0;
  let wWelt = 0;
  for (const [name, f] of stufen) {
    const z = zeilen.filter((x) => f(x.alter));
    if (z.length === 0) continue;
    const welt = mit(z, (x) => x.d);
    const grund = mit(z, (x) => x.grund);
    const w = mit(z, (x) => kaderTrainingFaktor(x.alter));
    const vor = welt - grund + (G - R);
    const nach = welt - grund + (G * w - R);
    wVor += vor * z.length;
    wNach += nach * z.length;
    wWelt += welt * z.length;
    console.log(name.padEnd(6), String(z.length).padStart(5), String(r(welt)).padStart(8), String(r(vor)).padStart(8), String(r(nach)).padStart(8), String(r(w)).padStart(6));
  }
  // Liga 1 / Liga 2 aus den gemessenen Quellen des Ein-Saison-Tests (Summe der Attribute je Spieler und Saison): Netto 14,95 / 24,67 mit Training+Einsaetze+Anlage+Team 21,3 / 21,0.
  // Nach "neu" (Fenster, Mittel je Liga aus dem Alters-Mix der Stufe 0,62-Fenster: 0,46 / 0,55 des Fensters von #2893-Fassung 1) x Verhaeltnis neues/altes Fenster.
  const altFenster = [0.62, 0.58, 0.5, 0.42, 0.3];
  const neuFenster = [23, 27, 30, 32, 99].map((a) => kaderTrainingFaktor(a));
  const m = neuFenster.reduce((x, y) => x + y, 0) / altFenster.reduce((x, y) => x + y, 0);
  const l1 = 14.95 - 21.3 * (1 - 0.46 * m);
  const l2 = 24.67 - 21.0 * (1 - 0.55 * m);
  console.log(`Liga-Netto (Naeherung aus den Quellen, Fenster-Verhaeltnis ${r(m)} zu Fassung 1): Liga 1 ${r(l1, 1)}, Liga 2 ${r(l2, 1)}, beide zusammen ${r((l1 + l2) / 2, 1)} (Chris-Korridor -2,5 bis +5)`);
  console.log("Mittel ueber Weltalter:", "Welt-Weg", r(wWelt / zeilen.length), "Kader vorher", r(wVor / zeilen.length), "Kader nachher", r(wNach / zeilen.length));
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
