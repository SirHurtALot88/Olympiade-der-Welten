/* eslint-disable no-console */
/**
 * MEHRSAISONS-TEST AM ECHTEN NEUEN SPIEL (21.12.): legt ueber den echten Anlegeweg ein neues Spiel an (Stempel `neu`: Ligageld, Lohnklassen, Marktwert), laesst den Admin-Runner
 * ohne Arena (`--modus manager`, nur Ergebnisrechnung) mehrere Saisons spielen und haelt je Saison fest: Kadergroesse, Gehalt in % der Einnahmen, Pleiten (Kasse unter 0),
 * Marktwert zu Leistungswert nach Alter, Netto-Entwicklung der Staerke im Liga-Schnitt, Klassenerhalt der Aufsteiger, Sponsor- und TV-Geld.
 * Wegwerf-Datenbank, nichts geht an den Spielstand von Chris. Ergebnis als Markdown-Tabelle unter /mnt/project-files/marktwert-test/.
 *
 * SPIELER-VERFOLGUNG (21.12., `scripts/marktwert-mehrsaisons-spieler.ts`): zusaetzlich wird zu jedem Saisonstart JEDER Spieler der Welt (Kader, Auslandsklubs, freier Pool) festgehalten
 * (Staerke, Eignungspunkte, Leistungswert, Marktwert, Gehalt, Alter, Einsaetze, PP) und als zweiter Bericht `spieler-<modus>-<zeit>.md` plus `.csv` geschrieben. Dafuer laeuft der Test
 * bis zum ersten Spieltag der Saison NACH der letzten gemessenen (`--saisons 3` heisst: vier Staende, drei Uebergaenge).
 *
 * Nutzung: npx tsx scripts/marktwert-mehrsaisons.ts [--saisons 3] [--modus manager|battle] [--ticks 4000] [--verletzung 0.32] [--verletzung-bleibend 0.16] | --aus-roh <spieler-….roh.json>
 */
import fs from "node:fs";
import path from "node:path";

import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());
process.env.OLY_APP_SQLITE_PATH = `/tmp/marktwert-mehrsaisons-${Date.now()}.sqlite`;

function arg(name: string, vorgabe: string): string {
  const i = process.argv.indexOf(name);
  return i >= 0 ? (process.argv[i + 1] ?? vorgabe) : vorgabe;
}

const SAISONS = Number(arg("--saisons", "3"));
const MODUS = arg("--modus", "manager");
const MAX_TICKS = Number(arg("--ticks", "4000"));
const AUS_DIR = "/mnt/project-files/marktwert-test/";
const ZEIT = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
const AUS = `${AUS_DIR}mehrsaisons-${MODUS}-${ZEIT}.md`;
const AUS_SPIELER = `${AUS_DIR}spieler-${MODUS}-${ZEIT}`;
const VERLETZUNG_SAISON = Number(arg("--verletzung", "0.32"));
const VERLETZUNG_BLEIBEND = Number(arg("--verletzung-bleibend", "0.16"));

type Zeile = Record<string, string | number>;

/** `--aus-roh <datei.roh.json>`: wertet die gesicherten Spielerdaten eines frueheren Laufs neu aus (ohne Spiel), schreibt `<datei>.neu.md`. */
async function ausRoh(datei: string) {
  const sp = await import("./marktwert-mehrsaisons-spieler");
  const roh = JSON.parse(fs.readFileSync(datei, "utf8")) as {
    staende: Array<{ saisonNummer: number; saisonId: string; spieler: Array<import("./marktwert-mehrsaisons-spieler").SpielerStand> }>;
    kader: Array<[string, Array<[string, import("./marktwert-mehrsaisons-spieler").SpielerSaison]>]>;
    ausland: Array<[number, Array<[string, number, number, number]>]>;
  };
  const kader = new Map(roh.kader.map(([k, v]) => [k, new Map(v)] as const));
  const ausland = new Map(roh.ausland);
  const bericht = sp.baueBericht({
    staende: roh.staende.map((x) => ({ saisonNummer: x.saisonNummer, spieler: new Map(x.spieler.map((s) => [s.id, s] as const)) })),
    saisonen: roh.staende.map((x) => ({ kader: kader.get(x.saisonId) ?? new Map(), ausland: ausland.has(x.saisonNummer) ? sp.saisonAusAuslandWertung(ausland.get(x.saisonNummer)) : null })),
    verletzungSaison: VERLETZUNG_SAISON,
    verletzungBleibend: VERLETZUNG_BLEIBEND,
  });
  fs.writeFileSync(datei.replace(/\.roh\.json$/, ".neu.md"), bericht.zeilen.join("\n") + "\n");
  console.log(`geschrieben: ${datei.replace(/\.roh\.json$/, ".neu.md")}`);
}

async function main() {
  if (process.argv.includes("--aus-roh")) return ausRoh(arg("--aus-roh", ""));
  const { applyNewGameSetup, buildNewGameStateFromBaseline } = await import("@/lib/game/new-game-setup-service");
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const { startAdminSeasonSimulation, tickAdminSeasonSimulation } = await import("@/lib/admin/season-simulation-runner");
  const { marktwertFuer, staerkeVon } = await import("@/lib/marktwert/marktwert-spielstand");
  const { alterVonSpieler } = await import("@/lib/alter/lebenslauf");
  const sp = await import("./marktwert-mehrsaisons-spieler");
  type GS = import("@/lib/data/olyDataTypes").GameState;

  const persistence = createPersistenceService();
  const eingabe = { presetId: "solo_1", gameMode: MODUS, now: "2026-06-13T10:00:00.000Z" } as never;
  const vorschau = buildNewGameStateFromBaseline(eingabe);
  const angelegt = applyNewGameSetup({ ...(eingabe as object), confirmToken: vorschau.preview.confirmToken } as never, persistence);
  const saveId = angelegt.save.saveId;
  // 32 KI-Teams von Anfang an (Messlauf-Regel): das technisch noetige Menschenteam sofort auf KI, sonst blockiert der Runner an fehlender Aufstellung.
  const { applyGameModeOwnership } = await import("@/lib/foundation/team-control-settings");
  const { chooseSponsorOfferForAiTeams } = await import("@/lib/sponsor/sponsor-offer-service");
  persistence.saveSingleplayerState(
    saveId,
    chooseSponsorOfferForAiTeams(applyGameModeOwnership(persistence.getSaveById(saveId)!.gameState, { saveMode: "solo_1", chrisTeamIds: [], frankyTeamIds: [] })),
  );
  const ausgabe: string[] = [];
  const schreibe = (s: string) => {
    console.log(s);
    ausgabe.push(s);
  };

  const mittel = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
  const f = (x: number, n = 2) => (Number.isFinite(x) ? x.toFixed(n) : "–");

  type Stand = { saison: string; staerke: Map<string, number>; lw: Map<string, number> };
  const stande: Stand[] = [];

  const kaderStand = (gs: GS) => {
    const kader = new Map<string, number>();
    for (const r of gs.rosters ?? []) kader.set(r.teamId, (kader.get(r.teamId) ?? 0) + 1);
    const g = [...kader.values()];
    return { n: g.length, schnitt: mittel(g), min: g.length ? Math.min(...g) : NaN, max: g.length ? Math.max(...g) : NaN, unter12: g.filter((x) => x < 12).length };
  };

  const mwNachAlter = (gs: GS) => {
    const band: Record<string, { lw: number; mw: number }> = {};
    const gesamt = { lw: 0, mw: 0 };
    for (const p of gs.players) {
      const l = p.marketValue ?? 0;
      const m = marktwertFuer(gs, p);
      gesamt.lw += l;
      gesamt.mw += m;
      const a = alterVonSpieler(gs as never, p.id);
      if (a == null) continue;
      const b = a <= 20 ? "≤20" : a <= 23 ? "21–23" : a <= 26 ? "24–26" : a <= 29 ? "27–29" : a <= 32 ? "30–32" : a <= 35 ? "33–35" : "36+";
      (band[b] ??= { lw: 0, mw: 0 });
      band[b].lw += l;
      band[b].mw += m;
    }
    const reihenfolge = ["≤20", "21–23", "24–26", "27–29", "30–32", "33–35", "36+"];
    return `${f(gesamt.mw / Math.max(1e-9, gesamt.lw), 3)} gesamt; ` + reihenfolge.filter((b) => band[b]).map((b) => `${b} ${f(band[b]!.mw / band[b]!.lw, 2)}`).join(", ");
  };

  const merkeStand = (gs: GS): Stand => {
    const staerke = new Map<string, number>();
    const lw = new Map<string, number>();
    const imKader = new Set((gs.rosters ?? []).map((r) => r.playerId));
    for (const p of gs.players) {
      if (!imKader.has(p.id)) continue;
      const s = staerkeVon(p);
      if (s != null) staerke.set(p.id, s);
      lw.set(p.id, p.marketValue ?? 0);
    }
    return { saison: gs.season.id, staerke, lw };
  };

  const entwicklung = (a: Stand, b: Stand) => {
    const ds: number[] = [];
    const dl: number[] = [];
    for (const [id, s0] of a.staerke) {
      const s1 = b.staerke.get(id);
      if (s1 != null) ds.push(s1 - s0);
    }
    for (const [id, l0] of a.lw) {
      const l1 = b.lw.get(id);
      if (l1 != null && l0 > 0) dl.push(l1 / l0 - 1);
    }
    return { stärke: mittel(ds), n: ds.length, lwProzent: mittel(dl) * 100 };
  };

  type StandRoh = Record<string, { guvPosten?: Array<{ key: string; amount: number; counted: boolean }> | null; guv?: number | null; tvGeldCash?: number | null; sponsorSeason?: number | null; cashTotal?: number | null }>;
  const standingsJe = new Map<string, StandRoh>();
  const saisonZeile = (gs: GS, seasonId: string): Zeile | null => {
    const snap = (gs.seasonState.seasonSnapshots ?? []).find((s) => s.seasonId === seasonId);
    if (!snap) return null;
    const st = standingsJe.get(seasonId) ?? {};
    const zeilen = snap.finalStandings;
    const aus: Zeile = {};
    for (const tier of ["liga1", "liga2"]) {
      const rs = zeilen.filter((r) => (r.leagueTier ?? "liga1") === tier);
      if (!rs.length) continue;
      const posten = (r: (typeof rs)[number], key: string) => ((st[r.teamId]?.guvPosten ?? []).filter((p) => p.key === key && p.counted).reduce((a, p) => a + p.amount, 0));
      const einn = (r: (typeof rs)[number]) => (st[r.teamId]?.guvPosten ?? []).filter((p) => p.counted && p.amount > 0 && !["transfers", "kredittilgung"].includes(p.key)).reduce((a, p) => a + p.amount, 0);
      const ein = rs.reduce((x, r) => x + einn(r), 0);
      const gehalt = rs.reduce((x, r) => x - posten(r, "gehaelter"), 0);
      const hat = rs.filter((r) => (st[r.teamId]?.guvPosten ?? []).length).length;
      aus[`${tier} Teams (mit GuV)`] = `${rs.length} (${hat})`;
      aus[`${tier} Einnahmen/Team`] = f(ein / rs.length, 1);
      aus[`${tier} Gehalt %Einnahmen`] = f((gehalt / Math.max(1e-9, ein)) * 100, 0);
      aus[`${tier} Gehaltssumme/Team (Kader Ende)`] = f(mittel(rs.map((r) => r.salaryTotalEnd ?? r.salaryEnd ?? 0)), 1);
      aus[`${tier} Sponsor/Team`] = f(rs.reduce((x, r) => x + posten(r, "sponsor"), 0) / rs.length, 1);
      aus[`${tier} TV-Geld/Team`] = f(rs.reduce((x, r) => x + posten(r, "tvgeld"), 0) / rs.length, 1);
      aus[`${tier} Kasse<0 am Ende`] = rs.filter((r) => (r.cashTotal ?? r.cashEnd ?? 0) < 0).length;
      aus[`${tier} Kasse Ø / min`] = `${f(mittel(rs.map((r) => r.cashTotal ?? r.cashEnd ?? 0)), 0)} / ${f(Math.min(...rs.map((r) => r.cashTotal ?? r.cashEnd ?? 0)), 0)}`;
      aus[`${tier} GuV Ø`] = f(mittel(rs.map((r) => r.guv ?? NaN).filter(Number.isFinite)), 1);
    }
    return aus;
  };

  schreibe(`# Mehrsaisons-Test neuer Marktwert, Modus ${MODUS}, ${SAISONS} Saisons\n`);
  schreibe(`Neues Spiel über den echten Anlegeweg; Stempel: ${(() => {
    const ss = persistence.getSaveById(saveId)!.gameState.seasonState as never as Record<string, { wechsel?: Array<{ format: string }> } | undefined>;
    return `ligageld=${ss.ligageld?.wechsel?.at(-1)?.format}, lohnKlassen=${ss.lohnKlassen?.wechsel?.at(-1)?.format}, marktwertModell=${ss.marktwertModell?.wechsel?.at(-1)?.format}`;
  })()}\n`);

  const marken: string[] = [];
  // Spieler-Verfolgung: je Saisonstart alle Spieler; Saisonzahlen (Einsaetze, PP) je Saison aus Schnappschuss bzw. Auslandswertung.
  const spielerStaende: Array<{ saisonNummer: number; saisonId: string; spieler: ReturnType<typeof sp.erfasseSpieler> }> = [];
  const kaderSaison = new Map<string, ReturnType<typeof sp.saisonAusSchnappschuss>>();
  const auslandSaison = new Map<number, Array<[string, number, number, number]>>();
  const zeitStart = Date.now();
  let zustand = startAdminSeasonSimulation({ saveId, seasonCount: 5, mode: "apply", fullChurnStress: false, injuriesTestMode: false }) as Awaited<ReturnType<typeof tickAdminSeasonSimulation>>;
  let letzteSaison = "";
  let beendet = 0;
  for (let tick = 1; tick <= MAX_TICKS && zustand && zustand.status === "running"; tick++) {
    zustand = await tickAdminSeasonSimulation(zustand.runId);
    const gs = persistence.getSaveById(saveId)!.gameState;
    const snaps = gs.seasonState.seasonSnapshots ?? [];
    // Laufend die letzte Hochrechnung der GuV je Saison merken (am Saisonende ist sie die endgueltige Rechnung); erst wenn Posten da sind.
    {
      const st = (gs.seasonState.standings ?? {}) as StandRoh;
      const mitPosten = Object.values(st).filter((x) => (x.guvPosten ?? []).length > 0).length;
      if (mitPosten >= 20 && !(gs.seasonState.seasonSnapshots ?? []).some((x) => x.seasonId === gs.season.id)) {
        standingsJe.set(gs.season.id, JSON.parse(JSON.stringify(st)) as StandRoh);
      }
    }
    {
      const w = gs.schattenWelt?.wertung;
      if (w?.spieler?.length) auslandSaison.set(w.saison, w.spieler);
      const letzter = spielerStaende.at(-1);
      if (gs.season.id !== letzter?.saisonId && (gs.rosters?.length ?? 0) > 0 && (gs.seasonState.matchdayResults ?? []).some((r) => r.seasonId === gs.season.id)) {
        const nr = sp.saisonNummer(gs) ?? spielerStaende.length + 1;
        spielerStaende.push({ saisonNummer: nr, saisonId: gs.season.id, spieler: sp.erfasseSpieler(gs) });
        console.log(`Spieler-Stand ${spielerStaende.length}: Saison ${nr}, ${spielerStaende.at(-1)!.spieler.size} Spieler`);
      }
    }
    if (tick % 40 === 0) console.log(`tick ${tick} ${((Date.now() - zeitStart) / 60000).toFixed(1)} min, Saison ${gs.season.id}, Phase ${zustand?.activePhase} ${zustand?.progressPct}%, Snapshots ${snaps.length}`);
    // Erster Stand: sobald Kader da sind (nach dem Draft).
    if (!stande.length && (gs.seasonState.matchdayResults?.length ?? 0) >= 1) {
      stande.push(merkeStand(gs));
      marken.push(`Start (${gs.season.id}): Kader ${JSON.stringify(kaderStand(gs))}; MW/LW ${mwNachAlter(gs)}`);
      console.log(marken.at(-1));
    }
    if (snaps.length > beendet) {
      beendet = snaps.length;
      const abgeschlossen = snaps.at(-1)!.seasonId;
      kaderSaison.set(abgeschlossen, sp.saisonAusSchnappschuss(gs, abgeschlossen));
      if (!standingsJe.has(abgeschlossen)) standingsJe.set(abgeschlossen, JSON.parse(JSON.stringify(gs.seasonState.standings ?? {})) as StandRoh);
      stande.push(merkeStand(gs));
      const z = saisonZeile(gs, abgeschlossen);
      const ent = stande.length >= 2 ? entwicklung(stande.at(-2)!, stande.at(-1)!) : null;
      marken.push(
        `Ende ${abgeschlossen}: Kader ${JSON.stringify(kaderStand(gs))}; MW/LW ${mwNachAlter(gs)}; Entwicklung Stärke Ø ${ent ? f(ent.stärke, 2) : "–"} (n=${ent?.n ?? 0}), LW ${ent ? f(ent.lwProzent, 1) : "–"} %; ${JSON.stringify(z)}`,
      );
      console.log(marken.at(-1));
      fs.mkdirSync(AUS_DIR, { recursive: true });
      fs.writeFileSync(AUS.replace(/\.md$/, ".zwischen.txt"), marken.join("\n") + "\n");
    }
    if (spielerStaende.length >= SAISONS + 1) break;
    letzteSaison = gs.season.id;
  }
  void letzteSaison;

  const gs = persistence.getSaveById(saveId)!.gameState;
  const snaps = gs.seasonState.seasonSnapshots ?? [];
  schreibe(`Laufzeit ${((Date.now() - zeitStart) / 60000).toFixed(1)} min, Runner-Status ${zustand?.status}, Phase ${zustand?.activePhase}, Probleme ${zustand?.issues.length ?? 0}`);
  for (const i of (zustand?.issues ?? []).filter((x) => x.level === "red").slice(0, 10)) schreibe(`  [red] ${i.code} ${i.message}`);

  // Tabellen je Saison
  schreibe(`\n## Je Saison\n`);
  for (const snap of snaps.slice(0, SAISONS)) {
    const z = saisonZeile(gs, snap.seasonId);
    schreibe(`### ${snap.seasonId}\n`);
    if (z) schreibe(Object.entries(z).map(([k, v]) => `- ${k}: ${v}`).join("\n"));
  }
  schreibe(`\n## Verlauf\n`);
  for (const m of marken) schreibe(`- ${m}`);

  // Aufsteiger: Teams, die in Saison n in L2 standen und in n+1 in L1.
  schreibe(`\n## Aufsteiger und Klassenerhalt\n`);
  for (let i = 0; i + 1 < snaps.length; i++) {
    const a = snaps[i]!;
    const b = snaps[i + 1]!;
    const c = snaps[i + 2];
    const tierA = new Map(a.finalStandings.map((r) => [r.teamCode, r.leagueTier ?? "liga1"] as const));
    const auf = b.finalStandings.filter((r) => (r.leagueTier ?? "liga1") === "liga1" && tierA.get(r.teamCode) === "liga2");
    if (!auf.length) continue;
    const ranks = auf.map((r) => r.rank ?? 0);
    const halten = c ? auf.filter((r) => (c.finalStandings.find((x) => x.teamCode === r.teamCode)?.leagueTier ?? "liga1") === "liga1").length : null;
    schreibe(`- Aufstieg nach ${a.seasonId}: ${auf.length} Teams, Rang in ${b.seasonId} (Liga 1) Ø ${f(mittel(ranks), 1)}, davon ${c ? `${halten} gehalten (Klassenerhalt ${f(((halten ?? 0) / auf.length) * 100, 0)} %)` : "Folgesaison fehlt"}`);
  }

  fs.mkdirSync(AUS_DIR, { recursive: true });
  fs.writeFileSync(AUS, ausgabe.join("\n") + "\n");
  console.log(`\nErgebnis: ${AUS}`);

  if (spielerStaende.length >= 2) {
    // Rohdaten zuerst sichern, falls der Bericht an einer Besonderheit scheitert; `--aus-roh <datei>` wertet sie spaeter neu aus (siehe unten).
    fs.writeFileSync(
      `${AUS_SPIELER}.roh.json`,
      JSON.stringify({
        staende: spielerStaende.map((x) => ({ saisonNummer: x.saisonNummer, saisonId: x.saisonId, spieler: [...x.spieler.values()] })),
        kader: [...kaderSaison.entries()].map(([k, v]) => [k, [...v.entries()]]),
        ausland: [...auslandSaison.entries()],
      }),
    );
    const bericht = sp.baueBericht({
      staende: spielerStaende.map((x) => ({ saisonNummer: x.saisonNummer, spieler: x.spieler })),
      saisonen: spielerStaende.map((x) => ({
        kader: kaderSaison.get(x.saisonId) ?? new Map(),
        ausland: auslandSaison.has(x.saisonNummer) ? sp.saisonAusAuslandWertung(auslandSaison.get(x.saisonNummer)) : null,
      })),
      verletzungSaison: VERLETZUNG_SAISON,
      verletzungBleibend: VERLETZUNG_BLEIBEND,
    });
    const welt = spielerStaende[0]!.spieler;
    const orte = (st: typeof welt) => ["Kader", "Ausland", "Pool"].map((o) => `${o} ${[...st.values()].filter((x) => x.ort === o).length}`).join(", ");
    fs.writeFileSync(
      `${AUS_SPIELER}.md`,
      [
        `# Spielerentwicklung über ${spielerStaende.length - 1} Saisons, Modus ${MODUS}\n`,
        `Neues Spiel über den echten Anlegeweg, alle Teams KI, ${welt.size} Spieler in der Welt. Stände: ${spielerStaende.map((x) => `S${x.saisonNummer} (${orte(x.spieler)})`).join("; ")}.\n`,
        ...bericht.zeilen,
      ].join("\n") + "\n",
    );
    fs.writeFileSync(`${AUS_SPIELER}.csv`, bericht.csv);
    console.log(`Spielerbericht: ${AUS_SPIELER}.md`);
  } else {
    console.log("Spielerbericht: zu wenige Staende, nichts geschrieben");
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
