/**
 * RECHENMODELL WACHSTUM (22.12., Auftrag Chris: "Spielerwachstum staerker bremsen"). Kein Saisonlauf.
 * Startet vom Abbild eines laufenden Spiels und rechnet N Saisonwechsel mit den echten Funktionen: Karriereenden, Wiedergeburten und der gemeinsame
 * Entwicklungsweg (`entwickleOhneKaderNeu`) fuer ALLE Spieler (im Lauf 7 wuchsen Kader und Ausland je Alter fast gleich). Misst je Saison den Welt-Schnitt
 * der zwoelf Attribute, den Zuwachs der Weiterspielenden je Alter und die Verteilung. Das Abbild wird nicht veraendert.
 *
 *   OLY_APP_SQLITE_PATH=/tmp/x.sqlite npx tsx scripts/modell-wachstum-bremse-22-12.ts --save <id> [--saisons 8] [--variante alt|neu] [--mul 0.5] [--start-von 0.62 --start-bis 0.8]
 */
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { entscheideKarriereEnden, fuehreKarriereEndenAus, gebeWiedergeburten } from "@/lib/alter/karriere-ende";
import { entwickleOhneKaderNeu } from "@/lib/schatten/welt-entwicklung-rechnung";
import { schattenSpielerIds } from "@/lib/schatten/schatten-spielstand";
import { entwicklungAlterStufeFuer } from "@/lib/resolve/entwicklung-regel";
import { wachstumsBremseAktivFuer } from "@/lib/resolve/wachstums-bremse";
import { KARRIERE_ZAHLEN } from "@/lib/alter/karriere-ende";
import { WACHSTUMS_BREMSE } from "@/lib/training/entwicklung-alter";
import type { GameState, Player } from "@/lib/data/olyDataTypes";

const ATTR = ["power", "health", "stamina", "intelligence", "awareness", "determination", "speed", "dexterity", "charisma", "will", "spirit", "torment"] as const;
const GRUPPEN: Array<[string, (a: number) => boolean]> = [["<=20", (a) => a <= 20], ["21-23", (a) => a >= 21 && a <= 23], ["24-27", (a) => a >= 24 && a <= 27], ["28-30", (a) => a >= 28 && a <= 30], ["31-32", (a) => a >= 31 && a <= 32], ["33+", (a) => a >= 33]];

function arg(name: string, standard: string): string {
  const i = process.argv.indexOf(name);
  return i >= 0 ? (process.argv[i + 1] ?? standard) : standard;
}

const summe12 = (p: Player) => ATTR.reduce((s, a) => s + ((p.attributeSheetStats as unknown as Record<string, number>)?.[a] ?? 0), 0);
const mittel = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);
const quantil = (l: number[], q: number) => [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(q * l.length))] ?? 0;
const r = (x: number, n = 1) => Math.round(x * 10 ** n) / 10 ** n;

function naechsteSaison(g: GameState): GameState {
  const n = Number(/\d+$/.exec(g.season.id)![0]) + 1;
  const id = g.season.id.replace(/\d+$/, String(n));
  return { ...g, season: { ...g.season, id }, seasonState: { ...g.seasonState, seasonId: id, entwicklungsRegel: { ...g.seasonState.entwicklungsRegel!, seasonId: id } } };
}

function main() {
  const saveId = arg("--save", "");
  const persistence = createPersistenceService();
  const save = persistence.getSaveById(saveId);
  if (!save) throw new Error(`Spielstand ${saveId} nicht gefunden`);
  let g = save.gameState;
  const saisons = Number(arg("--saisons", "8"));
  // Variante "neu" setzt den Stempel wie beim Anlegen eines neuen Spiels; die Regler lassen sich zum Eichen ueberschreiben (nur in diesem Prozess).
  const variante = arg("--variante", "alt");
  const starts = arg("--start", "");
  if (starts) WACHSTUMS_BREMSE.start = starts.split(",").map((v, i) => [[21, 23, Infinity][i]!, Number(v)]);
  const karriere = KARRIERE_ZAHLEN.wachstumsBremse as { startVon: number; startBis: number };
  karriere.startVon = Number(arg("--start-von", String(karriere.startVon)));
  karriere.startBis = Number(arg("--start-bis", String(karriere.startBis)));
  if (variante === "neu") {
    g = { ...g, seasonState: { ...g.seasonState, wachstumsBremse: { seasonId: g.season.id, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } } };
  }
  console.log("Variante", variante, "Bremse ab", JSON.stringify(WACHSTUMS_BREMSE.start.map(([, v]) => v)), "Wiedergeburt-Start", karriere.startVon, karriere.startBis, "aktiv", wachstumsBremseAktivFuer(g));
  console.log("Stufe", entwicklungAlterStufeFuer(g), "Start", g.season.id);
  console.log("Saison | Welt-Schnitt | p10 | p50 | p90 | Top300 | Weiterspielende | <=20 | 21-23 | 24-27 | 28-30 | 31-32 | 33+ | >+30 | >+50 | Wiedergeburten | Verlust je");
  for (let k = 0; k < saisons; k += 1) {
    const vorher = new Map(g.players.map((p) => [p.id, summe12(p)] as const));
    const alterVorher = new Map(g.players.map((p) => [p.id, alterVonSpieler(g, p.id) ?? 0] as const));
    g = fuehreKarriereEndenAus(saveId, entscheideKarriereEnden(saveId, g, { erzwingen: true }));
    const enden = new Set((g.seasonState.karriereBuch?.entscheidungen ?? []).filter((e) => e.ende).map((e) => e.playerId));
    g = entwickleOhneKaderNeu(g, enden, schattenSpielerIds(g)).gameState;
    g = naechsteSaison(g);
    if (entwicklungAlterStufeFuer(g) !== "neu8") throw new Error("Stempel entwicklungsRegel ging beim Saisonwechsel verloren");
    g = gebeWiedergeburten(saveId, g).gameState;
    const d = new Map(g.players.map((p) => [p.id, summe12(p) - vorher.get(p.id)!] as const));
    const weiter = g.players.filter((p) => !enden.has(p.id));
    const zuwachs = weiter.map((p) => d.get(p.id)!);
    const jeAlter = GRUPPEN.map(([, f]) => r(mittel(weiter.filter((p) => f(alterVorher.get(p.id)!)).map((p) => d.get(p.id)!))));
    const alle = g.players.map(summe12);
    const top = [...alle].sort((a, b) => b - a).slice(0, 300);
    const verlust = mittel([...enden].map((id) => -(d.get(id) ?? 0)));
    console.log(
      [g.season.id, r(mittel(alle)), r(quantil(alle, 0.1), 0), r(quantil(alle, 0.5), 0), r(quantil(alle, 0.9), 0), r(mittel(top), 0), r(mittel(zuwachs)), ...jeAlter,
        `${r((100 * zuwachs.filter((x) => x > 30).length) / zuwachs.length, 0)}%`, `${r((100 * zuwachs.filter((x) => x > 50).length) / zuwachs.length, 0)}%`, enden.size, r(verlust, 0)].join(" | "),
    );
  }
}
main();
