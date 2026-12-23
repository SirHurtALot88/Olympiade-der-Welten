/**
 * RECHENMODELL WACHSTUM (22.12., Auftrag Chris: "Spielerwachstum staerker bremsen"). Kein Saisonlauf.
 * Startet vom Abbild eines laufenden Spiels und rechnet N Saisonwechsel mit den echten Funktionen: Karriereenden, Wiedergeburten und der gemeinsame
 * Entwicklungsweg (`entwickleOhneKaderNeu`) fuer ALLE Spieler (im Lauf 7 wuchsen Kader und Ausland je Alter fast gleich). Misst je Saison den Welt-Schnitt
 * der zwoelf Attribute, den Zuwachs der Weiterspielenden je Alter und die Verteilung. Das Abbild wird nicht veraendert.
 *
 * "Normale" = nie wiedergeboren (erstes Leben). Mit `--verlauf 99` bekommen die Wiedergeborenen des ERSTEN Wechsels alle dieses Potenzial; ausgegeben wird ihr Weg von 18 an.
 *
 *   OLY_APP_SQLITE_PATH=/tmp/x.sqlite npx tsx scripts/modell-wachstum-bremse-22-12.ts --save <id> [--saisons 8] [--verlauf 99] [--variante alt|neu] [--gestreckt] [--start-von 0.58 --start-bis 0.63]
 */
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { entscheideKarriereEnden, fuehreKarriereEndenAus, gebeWiedergeburten } from "@/lib/alter/karriere-ende";
import { entwickleOhneKaderNeu } from "@/lib/schatten/welt-entwicklung-rechnung";
import { schattenSpielerIds } from "@/lib/schatten/schatten-spielstand";
import { entwicklungAlterStufeFuer } from "@/lib/resolve/entwicklung-regel";
import { gesamtwertAufAlteSkala, gesamtwertAufNeueSkala } from "@/lib/resolve/attribut-skala";
import { gesamtwertAusAttributen } from "@/lib/training/entwicklung-alter";
import { wachstumsBremseAktivFuer } from "@/lib/resolve/wachstums-bremse";
import { KARRIERE_ZAHLEN } from "@/lib/alter/karriere-ende";
import { WACHSTUMS_KURVE } from "@/lib/training/wachstums-kurve";
import type { GameState, Player } from "@/lib/data/olyDataTypes";

const ATTR = ["power", "health", "stamina", "intelligence", "awareness", "determination", "speed", "dexterity", "charisma", "will", "spirit", "torment"] as const;
const GRUPPEN: Array<[string, (a: number) => boolean]> = [["<=20", (a) => a <= 20], ["21-23", (a) => a >= 21 && a <= 23], ["24-27", (a) => a >= 24 && a <= 27], ["28-30", (a) => a >= 28 && a <= 30], ["31-32", (a) => a >= 31 && a <= 32], ["33+", (a) => a >= 33]];

function arg(name: string, standard: string): string {
  const i = process.argv.indexOf(name);
  return i >= 0 ? (process.argv[i + 1] ?? standard) : standard;
}

/** Klubs nehmen Junge mit Luft lieber: Bonus auf die Rangfolge. */
const jung = (g: GameState, p: Player) => Math.max(0, 24 - (alterVonSpieler(g, p.id) ?? 30)) * 24;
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
  // Ohne `--gestreckt` ein neues Spiel ohne Streckung (Chris, 22.12.): Grundwerte der Datenbank als Start, kein Anker.
  if (!process.argv.includes("--gestreckt")) {
    const grund = new Map((g.playerBaselines ?? []).map((b) => [b.playerId, b.attributes] as const));
    g = {
      ...g,
      players: g.players.map((p) => ({ ...p, attributeSheetStats: { ...p.attributeSheetStats, ...grund.get(p.id) } as Player["attributeSheetStats"] })),
      playerPotential: (g.playerPotential ?? []).map(({ hiddenAttributeCeiling: _d, ...r }) => r),
      seasonState: { ...g.seasonState, attributSkalaAnker: null },
    };
  }
  // Variante "neu" setzt den Stempel wie beim Anlegen eines neuen Spiels; die Regler lassen sich zum Eichen ueberschreiben (nur in diesem Prozess).
  const variante = arg("--variante", "alt");
  const karriere = KARRIERE_ZAHLEN.wachstumsBremse as { startVon: number; startBis: number };
  karriere.startVon = Number(arg("--start-von", String(karriere.startVon)));
  karriere.startBis = Number(arg("--start-bis", String(karriere.startBis)));
  const wunder = KARRIERE_ZAHLEN.wunder as unknown as { chance: number; von: number; bis: number };
  const wunderAlt = { ...wunder };
  const ausnahme = arg("--ausnahme", "");
  if (ausnahme) {
    const [ziel, chance] = ausnahme.split(",").map(Number) as [number, number];
    WACHSTUMS_KURVE.ausnahme.ziel = ziel;
    (KARRIERE_ZAHLEN.wachstumsBremse as { wunderChance?: number }).wunderChance = chance;
  }
  // Eichhilfe: ueberschreibt den Regler `hebung` der Foerderung (nur in diesem Prozess).
  if (process.argv.includes("--foerderung")) WACHSTUMS_KURVE.foerderung.hebung = Number(arg("--foerderung", "1"));
  const verlaufPotenzial = Number(arg("--verlauf", "0"));
  let kohorte: string[] = [];
  const weg: string[] = [];
  const zeile = (spielstand: GameState) => {
    const staerke = kohorte.map((id) => gesamtwertAufAlteSkala(spielstand, gesamtwertAusAttributen(spielstand.players.find((p) => p.id === id)!.attributeSheetStats as never)));
    const gezeigt = staerke.map((x) => gesamtwertAufNeueSkala(spielstand, x));
    weg.push([alterVonSpieler(spielstand, kohorte[0]!), r(mittel(staerke)), r(quantil(staerke, 0.1)), r(quantil(staerke, 0.9)), r(mittel(gezeigt))].join(" | "));
  };
  const normal: number[][] = [];
  if (variante === "neu") {
    g = { ...g, seasonState: { ...g.seasonState, wachstumsBremse: { seasonId: g.season.id, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } } };
  }
  // `--formel`: dazu die Wachstumsformel (22.12., Training und Leistung mal Alter mal Potenzial).
  if (process.argv.includes("--formel")) {
    g = { ...g, seasonState: { ...g.seasonState, wachstumsFormel: { seasonId: g.season.id, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } } };
  }
  console.log("Variante", variante, "Wiedergeburt-Start", karriere.startVon, karriere.startBis, "aktiv", wachstumsBremseAktivFuer(g));
  console.log("Stufe", entwicklungAlterStufeFuer(g), "Start", g.season.id);
  console.log("Saison | Welt-Schnitt | p10 | p50 | p90 | Top300 | Weiterspielende | <=20 | 21-23 | 24-27 | 28-30 | 31-32 | 33+ | >+30 | >+50 | Wiedergeburten | Verlust je");
  const verteilung: number[][] = [];
  const messe = (s: GameState) => {
    const l = s.players.map((p) => summe12(p) / 12);
    verteilung.push([r(mittel(l)), r(Math.max(...l), 2), l.filter((x) => x > 70).length, l.filter((x) => x > 73).length, l.filter((x) => x > 75).length, l.filter((x) => x > 78.05).length]);
  };
  messe(g);
  const plaetzeKader = g.rosters.length;
  const plaetzeAusland = schattenSpielerIds(g).size;
  for (let k = 0; k < saisons; k += 1) {
    const vorher = new Map(g.players.map((p) => [p.id, summe12(p)] as const));
    const alterVorher = new Map(g.players.map((p) => [p.id, alterVonSpieler(g, p.id) ?? 0] as const));
    g = fuehreKarriereEndenAus(saveId, entscheideKarriereEnden(saveId, g, { erzwingen: true }));
    const enden = new Set((g.seasonState.karriereBuch?.entscheidungen ?? []).filter((e) => e.ende).map((e) => e.playerId));
    // Die Klubs fuellen ihre Plaetze jede Saison neu (sonst leeren sich Kader und Ausland ueber die Karriereenden): die Staerksten in den Kader, die naechsten ins Ausland, der Rest ist vereinslos.
    // Kaderspieler haben Einsaetze (je ein Drittel viel / mittel / wenig; `--einsatz viel` = alle viel, der Ernstfall fuer die Grenze 78), das Ausland zaehlt wie mittel.
    const rang = [...g.players].sort((a, b) => summe12(b) + jung(g, b) - (summe12(a) + jung(g, a))).map((p) => p.id);
    const kader = new Set(rang.slice(0, plaetzeKader));
    const ausland = rang.slice(plaetzeKader, plaetzeKader + plaetzeAusland);
    const einsatzAlle = arg("--einsatz", "");
    const einsaetze = (id: string) => (einsatzAlle === "viel" ? 9 : [9, 5, 1][[...id].reduce((s, c) => s + c.charCodeAt(0), 0) % 3]!);
    const saisonNr = Number(/\d+$/.exec(g.season.id)![0]);
    g = { ...g, seasonState: { ...g.seasonState, entfaltungEinsatz: { seasonId: g.season.id, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } } as never, schattenWelt: { ...(g.schattenWelt ?? {}), wertung: { saison: saisonNr, bisSpieltag: 10, spieler: [...[...kader].map((id) => [id, 0, einsaetze(id)]), ...ausland.map((id) => [id, 0, 6])] } } as never };
    g = entwickleOhneKaderNeu(g, enden, new Set([...kader, ...ausland])).gameState;
    if (k === 0) console.log("Plaetze Kader", plaetzeKader, "Ausland", plaetzeAusland, "vereinslos", g.players.length - plaetzeKader - plaetzeAusland);
    g = naechsteSaison(g);
    if (entwicklungAlterStufeFuer(g) !== "neu8") throw new Error("Stempel entwicklungsRegel ging beim Saisonwechsel verloren");
    if (verlaufPotenzial && k === 0) Object.assign(wunder, { chance: 1, von: verlaufPotenzial, bis: verlaufPotenzial });
    const geburt = gebeWiedergeburten(saveId, g);
    g = geburt.gameState;
    if (verlaufPotenzial) {
      if (k === 0) {
        kohorte = geburt.ids;
        Object.assign(wunder, wunderAlt);
      }
      zeile(g);
    }
    messe(g);
    if (process.env["WACHSTUM_HOCH"]) for (const p of g.players) if (summe12(p) / 12 > 80) {
      const l = (g.playerLifecycle ?? []).find((x) => x.playerId === p.id);
      console.error("hoch", k + 1, p.name, r(summe12(p) / 12), "leben", l?.leben, "alter", alterVonSpieler(g, p.id), l?.entwicklung);
    }
    const d = new Map(g.players.map((p) => [p.id, summe12(p) - vorher.get(p.id)!] as const));
    const weiter = g.players.filter((p) => !enden.has(p.id));
    const zuwachs = weiter.map((p) => d.get(p.id)!);
    const jeAlter = GRUPPEN.map(([, f]) => r(mittel(weiter.filter((p) => f(alterVorher.get(p.id)!)).map((p) => d.get(p.id)!))));
    const erstesLeben = new Set((g.playerLifecycle ?? []).filter((l) => (l.leben ?? 1) <= 1).map((l) => l.playerId));
    const normale = weiter.filter((p) => erstesLeben.has(p.id));
    normal.push([r(mittel(normale.map((p) => d.get(p.id)!))), ...GRUPPEN.map(([, f]) => r(mittel(normale.filter((p) => f(alterVorher.get(p.id)!)).map((p) => d.get(p.id)!)))), normale.length]);
    const alle = g.players.map(summe12);
    const top = [...alle].sort((a, b) => b - a).slice(0, 300);
    const verlust = mittel([...enden].map((id) => -(d.get(id) ?? 0)));
    console.log(
      [g.season.id, r(mittel(alle)), r(quantil(alle, 0.1), 0), r(quantil(alle, 0.5), 0), r(quantil(alle, 0.9), 0), r(mittel(top), 0), r(mittel(zuwachs)), ...jeAlter,
        `${r((100 * zuwachs.filter((x) => x > 30).length) / zuwachs.length, 0)}%`, `${r((100 * zuwachs.filter((x) => x > 50).length) / zuwachs.length, 0)}%`, enden.size, r(verlust, 0)].join(" | "),
    );
  }
  console.log("Schnitt der zwoelf Attribute je Spieler: Wechsel | Weltschnitt | hoechster | ueber 70 | ueber 73 | ueber 75 | ueber 78");
  verteilung.forEach((z, i) => [0, 1, 5, 10, 20, 30, 40].includes(i) && console.log([i, ...z].join(" | ")));
  console.log("Normale (nie wiedergeboren): Schnitt | <=20 | 21-23 | 24-27 | 28-30 | 31-32 | 33+ | Anzahl");
  normal.forEach((z, i) => console.log(`Wechsel ${i + 1} | ${z.join(" | ")}`));
  if (weg.length) console.log(`Verlauf Potenzial ${verlaufPotenzial} (${kohorte.length} Spieler): Alter | Staerke (Potenzial-Skala) Mittel | p10 | p90 | angezeigte Staerke; Potenzial ${verlaufPotenzial} wird angezeigt als ${r(gesamtwertAufNeueSkala(g, verlaufPotenzial))}\n${weg.join("\n")}`);
}


main();
