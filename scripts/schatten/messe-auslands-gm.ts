/**
 * Vorher/nachher fuer die GMs der Auslandsklubs (22.12., `docs/regeln/auslands-gm.md`).
 * Aufruf: OLY_APP_SQLITE_PATH=/tmp/kopie.sqlite npx tsx scripts/schatten/messe-auslands-gm.ts <start|ende> [start.json]
 *   start: Stand nach dem Startdraft; die Welt entsteht einmal ohne und einmal mit GMs.
 *   ende:  Stand am Ende von Saison 1; Jahresabschluss und Angebotswelle zum Saisonwechsel einmal ohne und einmal mit GMs.
 *          Mit der JSON des start-Laufs bekommt die GM-Variante zusaetzlich den Kassen-Unterschied aus dem Start mit
 *          (Naeherung fuer "von Anfang an mit GMs gespielt").
 * Nur Lesen, gibt eine JSON-Zeile aus. Nur auf Kopien richten.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { readFileSync } from "node:fs";

import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { auslandsGm, verteileAuslandsGms } from "@/lib/schatten/auslands-gm";
import { erzeugeAuslandsAngebote } from "@/lib/schatten/auslands-angebote";
import { legeSchattenWeltBeiStart, schattenSaisonende, SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";

const modus = process.argv[2] === "ende" ? "ende" : "start";
const persistence = createPersistenceService();
const saves = persistence.listSaves();
const saveId = saves.find((s) => (persistence.getSaveById(s.saveId)!.gameState.teams.length ?? 0) >= 40)?.saveId ?? saves[0]!.saveId;
const basis: GameState = persistence.getSaveById(saveId)!.gameState;

const startLauf = process.argv[3] ? (JSON.parse(readFileSync(process.argv[3], "utf8")) as { alt: { klubs: { kasse: number }[] }; neu: { klubs: { kasse: number }[] } }) : null;

function variante(mitGm: boolean) {
  let gs: GameState = {
    ...basis,
    seasonState: { ...basis.seasonState, auslandsGm: { seasonId: basis.season.id, wechsel: [{ ab: null, format: mitGm ? "neu" : "alt" }], ...(mitGm ? { ursprung: "neu" } : {}) } },
  } as GameState;
  const mw = new Map(gs.players.map((p) => [p.id, p.marketValue] as const));
  let vorherKader = new Map<string, Set<string>>();
  let angebote = { neu: 0, angenommen: 0, volumen: 0 };
  if (modus === "start") {
    gs = legeSchattenWeltBeiStart({ ...gs, schattenWelt: undefined });
  } else {
    const gms = verteileAuslandsGms(SCHATTEN_STAMM, `mess:${saveId}`);
    const welt = gs.schattenWelt!;
    const teams = welt.teams.map((t, i) => (mitGm ? { ...t, gm: gms.get(t.id)!, kasse: t.kasse + (startLauf ? startLauf.neu.klubs[i]!.kasse - startLauf.alt.klubs[i]!.kasse : 0) } : t));
    gs = { ...gs, schattenWelt: { ...welt, teams } };
    vorherKader = new Map(welt.teams.map((t) => [t.id, new Set(t.spieler.map((v) => v.p))] as const));
    gs = schattenSaisonende(gs);
    // Alte Messstaende stehen vor dem Fenster und ohne Stempel `auslandMarkt`: beides fuer BEIDE Varianten setzen.
    const imFenster = { ...gs, gamePhase: "transfer_sell_phase", seasonState: { ...gs.seasonState, auslandMarkt: { seasonId: gs.season.id, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" } } } as GameState;
    const welle = erzeugeAuslandsAngebote(imFenster, "wechsel");
    angebote = { neu: welle.neu.length, angenommen: welle.neu.filter((a) => a.status === "angenommen").length, volumen: Math.round(welle.neu.filter((a) => a.status === "angenommen").reduce((s, a) => s + a.betrag, 0)) };
  }
  const klubs = (gs.schattenWelt?.teams ?? []).map((t) => {
    const werte = t.spieler.map((v) => mw.get(v.p) ?? 0).sort((a, b) => b - a);
    const alt = vorherKader.get(t.id);
    const gm = auslandsGm(t.gm);
    return {
      liga: `${t.k}-${t.liga}`,
      typ: gm?.archetype ?? "-",
      kasse: t.kasse,
      kader: t.spieler.length,
      gehalt: t.spieler.reduce((a, v) => a + v.g, 0),
      top6: werte.slice(0, 6).reduce((a, b) => a + b, 0),
      neue: alt ? t.spieler.filter((v) => !alt.has(v.p)).length : 0,
      neueMw: alt ? t.spieler.filter((v) => !alt.has(v.p)).reduce((a, v) => a + (mw.get(v.p) ?? 0), 0) : 0,
      ausbau: t.ausbau ?? 0,
      gmNeu: t.gmSeit ? 1 : 0,
    };
  });
  return { klubs, angebote };
}

console.log(JSON.stringify({ saveId, modus, saison: basis.season.id, alt: variante(false), neu: variante(true) }));
