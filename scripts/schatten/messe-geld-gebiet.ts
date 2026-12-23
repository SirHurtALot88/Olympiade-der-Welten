/* eslint-disable no-console */
/**
 * MESSUNG (21.12., Stempel `geldGebiet`): Auslandswelt nach dem ECHTEN Startdraft je Gebiet: Kader je Liga (Ø, Klubs unter 12), Ø Gehalt je Spieler, freier Pool, Staerke-Verhaeltnis zu unserer oberen Haelfte.
 *
 * Zwei Schritte, damit man die Start-Hoehen in Sekunden eichen kann:
 *   1. OLY_GELD_DB=/tmp/geld-draft.sqlite npx tsx scripts/schatten/messe-geld-gebiet.ts --draft
 *      legt ueber den echten Anlegeweg ein Battle-Spiel mit 32 KI-Teams an, laesst den Startdraft laufen (rund 3,5 Minuten) und druckt die Tabelle. Der Schalter OLY_GELD_GEBIET (alt|neu) gilt fuer die Welt, die dabei entsteht.
 *   2. OLY_GELD_DB=/tmp/geld-draft.sqlite npx tsx scripts/schatten/messe-geld-gebiet.ts --welt=alt|neu [--start=AUR:1.2,SOL:1.1,BRU:0.9,VES:0.9] [--tv=3.3,2,0.55,0.3]
 *      Weitere Schalter: `--draft-geld=1.3,1.6` (Faktor Liga 1, Liga 2, nur mit `--draft`, Stempel `draftGeld`), `--kader=alt|neu` (Stempel `auslandKader` fuer die neu angelegte Welt), `--soll=AUR:16.5/14.5,...` (Zielkader je Gebiet fuer diesen Lauf), `--reichtum=liga2:0.6,ruf:0.2,breite:0.1,AUR:1.6,...` (Reichtums-Zahlen der Erstverteilung).
 *      nimmt den Spielstand NACH dem Draft, wirft die Welt weg und legt sie mit dem gewaehlten Stempel neu an (gleicher Draft). `--start` ueberschreibt `LOHN_GEBIET.start`, `--tv` die TV-Vielfachen
 *      (AUR,SOL,BRU,VES) fuer diesen Lauf. `--voll=alt|neu` (Stempel `auslandVolleKader`, volle Kader in Liga 1) legt die Welt mit diesem Stempel neu an; dazu eine Tabelle je Liga (Kader, MW, Kasse) und der freie Markt.
 *      `--beste=alt|neu` (Stempel `auslandBesteFreie`, die besten bezahlbaren Freien zuerst) legt die Welt mit diesem Stempel neu an.
 *      `--saisonende` rechnet danach den Jahresabschluss der Welt (ohne gespielte Saison) und zaehlt die Klubs im Minus.
 *      `--lohn=alt|neu` (Stempel `auslandLohn`, Lohn je Land) legt die Welt mit diesem Stempel neu an; `--tv-lohn=a,b,c,d` ueberschreibt dessen TV-Vielfache. Olympiade (OLY) in `--start` aendert den Draft selbst und braucht einen neuen Schritt 1.
 * Wegwerf-Datenbank, nichts geht an einen echten Spielstand.
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());
const args = process.argv.slice(2);
const opt = (name: string): string | undefined => args.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];
process.env.OLY_APP_SQLITE_PATH = process.env.OLY_GELD_DB ?? `/tmp/geld-gebiet-${Date.now()}.sqlite`;

async function main() {
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const { getLeagueOf } = await import("@/lib/season/league-split");
  const { schattenSpielerIds, legeSchattenWeltBeiStart } = await import("@/lib/schatten/schatten-spielstand");
  const { LOHN_GEBIET } = await import("@/lib/contracts/gehaltskurve");
  const { AUSLAND_TV_GEBIET } = await import("@/lib/schatten/schatten-parameter");
  // Start-Hoehen VOR dem Draft setzen: die Olympiade (OLY) bestimmt schon den Draft unserer Teams.
  const { DRAFT_GELD } = await import("@/lib/resolve/draft-geld");
  const dg = opt("draft-geld");
  if (dg) [DRAFT_GELD.liga1, DRAFT_GELD.liga2] = dg.split(",").map(Number) as [number, number];
  const { KADER_ZIEL_GEBIET } = await import("@/lib/schatten/schatten-parameter");
  const soll = opt("soll");
  if (soll) for (const e of soll.split(",")) { const [k, v] = e.split(":"); const [a, b] = v!.split("/").map(Number); (KADER_ZIEL_GEBIET as Record<string, readonly number[]>)[k!] = [a!, b!]; }
  const { REICHTUM, REICHTUM_NIVEAU } = await import("@/lib/schatten/schatten-parameter");
  const rp = opt("reichtum");
  if (rp) for (const e of rp.split(",")) { const [k, v] = e.split(":"); if (k! in REICHTUM) (REICHTUM as Record<string, number>)[k!] = Number(v); else (REICHTUM_NIVEAU as Record<string, number>)[k!] = Number(v); }
  const start = opt("start");
  if (start) for (const [g, v] of start.split(",").map((x) => x.split(":"))) (LOHN_GEBIET.start as Record<string, number>)[g!] = Number(v);
  const persistence = createPersistenceService();
  let saveId: string;
  if (args.includes("--draft")) {
    const { kickoffLeagueSetupDraft } = await import("@/lib/game/league-setup-draft-service");
    const { applyNewGameSetup, previewNewGameSetup } = await import("@/lib/game/new-game-setup-service");
    const input = { presetId: "solo_1", gameMode: "battle", chrisTeamIds: ["M-M"], delegationByOwner: { chris: "voll_ki" }, sandbox: true, saveName: "Draftmessung" } as never;
    const vorschau = previewNewGameSetup(input);
    const angelegt = applyNewGameSetup({ ...(input as object), confirmToken: vorschau.confirmToken } as never, persistence);
    saveId = angelegt.save.saveId;
    kickoffLeagueSetupDraft({ persistence, saveId, seasonId: angelegt.preview.seasonSetup.seasonId, excludeTeamIds: [], logPrefix: "[mess]" });
    for (let i = 0; i < 900; i += 1) {
      const st = persistence.getSaveById(saveId)?.gameState.seasonState.leagueSetupStatus ?? null;
      if (st === "ready" || st === "failed") {
        console.log("Draft", st, "nach", i, "s");
        break;
      }
      await new Promise((r) => setTimeout(r, 1000));
    }
  } else {
    saveId = (persistence.listSaves().find((s) => s.name === "Draftmessung") ?? persistence.listSaves()[0]!).saveId;
  }
  let gs = persistence.getSaveById(saveId)!.gameState;
  const welt = opt("welt");
  const lohn = opt("lohn");
  const tvLohn = opt("tv-lohn");
  const { AUSLAND_TV_LANDLOHN } = await import("@/lib/schatten/schatten-parameter");
  if (tvLohn) {
    const [a, b, c, d] = tvLohn.split(",").map(Number);
    Object.assign(AUSLAND_TV_LANDLOHN, { AUR: a, SOL: b, BRU: c, VES: d });
  }
  const tv = opt("tv");
  if (tv) {
    const [a, b, c, d] = tv.split(",").map(Number);
    Object.assign(AUSLAND_TV_GEBIET, { AUR: a, SOL: b, BRU: c, VES: d });
  }
  if (welt) {
    const stempel = { seasonId: gs.season.id, wechsel: [{ ab: null, format: welt }], ursprung: "neu" };
    const kader = opt("kader");
    const voll = opt("voll");
    const beste = opt("beste");
    gs = { ...gs, schattenWelt: undefined, seasonState: { ...gs.seasonState, geldGebiet: stempel, ...(lohn ? { auslandLohn: { seasonId: gs.season.id, wechsel: [{ ab: null, format: lohn }], ursprung: "neu" } } : {}), ...(kader ? { auslandKader: { seasonId: gs.season.id, wechsel: [{ ab: null, format: kader }], ursprung: "neu" } } : {}), ...(voll ? { auslandVolleKader: { seasonId: gs.season.id, wechsel: [{ ab: null, format: voll }], ursprung: "neu" } } : {}), ...(beste ? { auslandBesteFreie: { seasonId: gs.season.id, wechsel: [{ ab: null, format: beste }], ursprung: "neu" } } : {}) } as never };
    // `--unsere=16`: unsere Kader fuer die Messung mit Bankspielern auffuellen (nimmt dem freien Markt so viele weg wie ein voller Draft bei uns).
    const unsereZiel = Number(opt("unsere") ?? 0);
    let welten = gs;
    if (unsereZiel) {
      const zahl = new Map<string, number>();
      for (const r of gs.rosters) zahl.set(r.teamId, (zahl.get(r.teamId) ?? 0) + 1);
      const drin = new Set(gs.rosters.map((r) => r.playerId));
      const bank = gs.players.filter((p) => !drin.has(p.id) && (p.marketValue ?? 0) < 30).sort((a, b) => (a.id < b.id ? -1 : 1));
      const plus = [...zahl].flatMap(([teamId, n]) => Array.from({ length: Math.max(0, unsereZiel - n) }, () => bank.pop()!).map((p) => ({ ...gs.rosters[0]!, id: `messung-${p.id}`, teamId, playerId: p.id })));
      welten = { ...gs, rosters: [...gs.rosters, ...plus] };
      console.log(`Unsere Kader fuer die Messung auf ${unsereZiel} gefuellt: +${plus.length}`);
    }
    gs = legeSchattenWeltBeiStart(welten);
    if (!gs.schattenWelt) throw new Error("keine Welt angelegt");
  }
  const ss = gs.seasonState as unknown as Record<string, unknown>;
  console.log("Stempel geldGebiet:", JSON.stringify(ss.geldGebiet ?? null), "| lohnGebiet:", JSON.stringify(ss.lohnGebiet ?? null), "| auslandGeld:", JSON.stringify(ss.auslandGeld ?? null));
  console.log("LOHN_GEBIET.start:", JSON.stringify(LOHN_GEBIET.start), "| TV:", JSON.stringify(AUSLAND_TV_GEBIET), "| auslandLohn:", JSON.stringify(ss.auslandLohn ?? null), "| TV Lohn je Land:", JSON.stringify(AUSLAND_TV_LANDLOHN));
  const sw = gs.schattenWelt!;
  const mw = new Map(gs.players.map((p) => [p.id, p.marketValue ?? 0] as const));
  const top6 = (ids: string[]) => ids.map((i) => mw.get(i) ?? 0).sort((a, b) => b - a).slice(0, 6).reduce((a, b) => a + b, 0);
  const mittel = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  const jeTeam = new Map<string, string[]>();
  for (const r of gs.rosters) jeTeam.set(r.teamId, [...(jeTeam.get(r.teamId) ?? []), r.playerId]);
  const unsere = [...jeTeam.entries()].map(([teamId, ids]) => ({ teamId, t: top6(ids), n: ids.length }));
  const sortiert = [...unsere].sort((a, b) => b.t - a.t);
  const obereHaelfte = mittel(sortiert.slice(0, Math.ceil(sortiert.length / 2)).map((u) => u.t));
  const unsereL1 = unsere.filter((u) => getLeagueOf(gs, u.teamId) === "liga1");
  const unsereL2 = unsere.filter((u) => getLeagueOf(gs, u.teamId) === "liga2");
  const unter12 = (l: number[]) => l.filter((x) => x < 12).length;
  const f = (x: number, n = 1) => x.toFixed(n);
  console.log(`\n| Gebiet | Kader L1 | unter 12 | Kader L2 | unter 12 | Ø Gehalt | Stärke L1 (zu unserer oberen Hälfte ${f(obereHaelfte, 0)}) | Stärke L2 | Kasse Ø |`);
  console.log("|---|---|---|---|---|---|---|---|---|");
  console.log(`| Olympiade | ${f(mittel(unsereL1.map((u) => u.n)))} | ${unter12(unsereL1.map((u) => u.n))}/${unsereL1.length} | ${f(mittel(unsereL2.map((u) => u.n)))} | ${unter12(unsereL2.map((u) => u.n))}/${unsereL2.length} | - | ${f(mittel(unsereL1.map((u) => u.t)) / obereHaelfte, 2)} | ${f(mittel(unsereL2.map((u) => u.t)) / obereHaelfte, 2)} | - |`);
  for (const k of ["AUR", "SOL", "BRU", "VES"] as const) {
    const t1 = sw.teams.filter((t) => t.k === k && t.liga === 1);
    const t2 = sw.teams.filter((t) => t.k === k && t.liga === 2);
    const g = sw.teams.filter((t) => t.k === k).flatMap((t) => t.spieler.map((v) => v.g));
    const n1 = t1.map((t) => t.spieler.length);
    const n2 = t2.map((t) => t.spieler.length);
    console.log(`| ${k} | ${f(mittel(n1))} | ${unter12(n1)}/${n1.length} | ${f(mittel(n2))} | ${unter12(n2)}/${n2.length} | ${f(mittel(g), 2)} | ${f(mittel(t1.map((t) => top6(t.spieler.map((v) => v.p)))) / obereHaelfte, 2)} | ${f(mittel(t2.map((t) => top6(t.spieler.map((v) => v.p)))) / obereHaelfte, 2)} | ${f(mittel(sw.teams.filter((t) => t.k === k).map((t) => t.kasse)), 0)} |`);
  }
  // Gehalt gegen feste Einnahmen je Gebiet und Liga, dazu Gehalt je C Marktwert.
  const { auslandsEinnahmen } = await import("@/lib/schatten/schatten-kern");
  const { mitLohnKlassen } = await import("@/lib/schatten/schatten-lohn");
  const { SCHATTEN_STAMM } = await import("@/lib/schatten/schatten-spielstand");
  const stammVon = new Map(SCHATTEN_STAMM.map((s) => [s.id, s] as const));
  const fest = mitLohnKlassen(gs, () => auslandsEinnahmen({ teams: sw.teams, stammVon, faktor: 1, topfAlt: sw.topf, modus: "neu", ligageld: sw.ligageld ? {} : null }).plan);
  console.log("\n| Gebiet/Liga | Gehaltssumme Ø | Gehalt je C MW | feste Einnahmen Ø | Gehalt/fest | Kader Ø |");
  console.log("|---|---|---|---|---|---|");
  for (const k of ["AUR", "SOL", "BRU", "VES"] as const)
    for (const l of [1, 2] as const) {
      const t = sw.teams.filter((x) => x.k === k && x.liga === l);
      const g = mittel(t.map((x) => x.spieler.reduce((a, v) => a + v.g, 0)));
      const m = mittel(t.map((x) => x.spieler.reduce((a, v) => a + (mw.get(v.p) ?? 0), 0)));
      const e = fest ? mittel(t.map((x) => fest.get(x.id) ?? 0)) : 0;
      console.log(`| ${k}${l} | ${f(g)} | ${f(g / m, 3)} | ${e ? f(e) : "-"} | ${e ? f((100 * g) / e, 0) + " %" : "-"} | ${f(mittel(t.map((x) => x.spieler.length)))} |`);
    }
  const ros = new Set(gs.rosters.map((r) => r.playerId));
  const belegt = schattenSpielerIds(gs);
  const alle = [...mw.entries()].sort((a, b) => b[1] - a[1]);
  const ort = new Map<string, string>();
  for (const r of gs.rosters) ort.set(r.playerId, "OLY");
  for (const t of sw.teams) for (const v of t.spieler) ort.set(v.p, t.k);
  const verteile = (liste: string[]) => ["OLY", "AUR", "SOL", "BRU", "VES", "frei"].map((o) => `${o} ${liste.filter((x) => (ort.get(x) ?? "frei") === o).length}`).join("  ");
  const ab40 = alle.filter(([, v]) => v >= 40).map(([id]) => id);
  console.log(`\nSpieler ab MW 40: ${ab40.length} (${verteile(ab40)}); Anteil OLY ${((100 * ab40.filter((x) => ort.get(x) === "OLY").length) / ab40.length).toFixed(1)} %`);
  console.log(`Top 30: ${verteile(alle.slice(0, 30).map(([id]) => id))} | Top 100: ${verteile(alle.slice(0, 100).map(([id]) => id))}`);
  const starsJe = (teams: Array<{ spieler: Array<{ p: string }> }>) => (teams.length ? teams.reduce((a, t) => a + t.spieler.filter((v) => (mw.get(v.p) ?? 0) >= 40).length, 0) / teams.length : 0);
  console.log(`Stars (MW >= 40) je Klub: OLY L1 ${f(mittel(unsereL1.map((u) => (jeTeam.get(u.teamId) ?? []).filter((i) => (mw.get(i) ?? 0) >= 40).length)), 2)}, L2 ${f(mittel(unsereL2.map((u) => (jeTeam.get(u.teamId) ?? []).filter((i) => (mw.get(i) ?? 0) >= 40).length)), 2)}` + (["AUR", "SOL", "BRU", "VES"] as const).map((k) => ` | ${k} L1 ${f(starsJe(sw.teams.filter((t) => t.k === k && t.liga === 1)), 2)} L2 ${f(starsJe(sw.teams.filter((t) => t.k === k && t.liga === 2)), 2)}`).join(""));
  console.log("\nFreier Pool (Spieler ohne Klub):", gs.players.filter((p) => !ros.has(p.id) && !belegt.has(p.id)).length);
  // Je Auslandsliga: Spieler, Staerke, Marktwert, Kasse; dazu der freie Markt (Zahl und Marktwerte).
  console.log("\n| Liga | Spieler Ø | min | max | Stärke (beste 6, zu unserer oberen Hälfte) | MW Kader Ø | MW je Spieler | Kasse Ø |");
  console.log("|---|---|---|---|---|---|---|---|");
  for (const k of ["AUR", "SOL", "BRU", "VES"] as const)
    for (const l of [1, 2] as const) {
      const t = sw.teams.filter((x) => x.k === k && x.liga === l);
      const n = t.map((x) => x.spieler.length);
      const summe = t.map((x) => x.spieler.reduce((a, v) => a + (mw.get(v.p) ?? 0), 0));
      console.log(`| ${k}${l} | ${f(mittel(n))} | ${Math.min(...n)} | ${Math.max(...n)} | ${f(mittel(t.map((x) => top6(x.spieler.map((v) => v.p)))) / obereHaelfte, 2)} | ${f(mittel(summe))} | ${f(mittel(summe) / mittel(n))} | ${f(mittel(t.map((x) => x.kasse)))} |`);
    }
  for (const [name, liste] of [["Unsere L1", unsereL1], ["Unsere L2", unsereL2]] as const) {
    const summe = liste.map((u) => (jeTeam.get(u.teamId) ?? []).reduce((a, id) => a + (mw.get(id) ?? 0), 0));
    const n = liste.map((u) => u.n);
    console.log(`| ${name} | ${f(mittel(n))} | ${Math.min(...n)} | ${Math.max(...n)} | ${f(mittel(liste.map((u) => u.t)) / obereHaelfte, 2)} | ${f(mittel(summe))} | ${f(mittel(summe) / mittel(n))} | - |`);
  }
  const freiMw = gs.players.filter((p) => !ros.has(p.id) && !belegt.has(p.id)).map((p) => mw.get(p.id) ?? 0).sort((a, b) => a - b);
  const q = (x: number) => f(freiMw[Math.min(freiMw.length - 1, Math.floor(x * freiMw.length))] ?? 0);
  const rostered = [...mw.entries()].filter(([id]) => ros.has(id) || belegt.has(id)).map(([, v]) => v);
  console.log(`Freier Markt: ${freiMw.length} Spieler, MW 10%/50%/90%: ${q(0.1)} / ${q(0.5)} / ${q(0.9)}; unsere Kader zusammen ${ros.size}, Ausland ${belegt.size}, alle Spieler ${gs.players.length}; beste 20 Freie im Schnitt ${f(mittel(freiMw.slice(-20)))} (Spitze ${f(freiMw[freiMw.length - 1] ?? 0)}); MW-Median aller Kaderspieler ${f(rostered.sort((a, b) => a - b)[Math.floor(rostered.length / 2)] ?? 0)}`);
  // `--saisonende`: rechnet den Jahresabschluss der eben angelegten Welt (dieselbe Funktion wie im Spiel, ohne gespielte Saison) und zaehlt Klubs im Minus.
  if (args.includes("--saisonende")) {
    const { schattenSaisonende } = await import("@/lib/schatten/schatten-spielstand");
    const nach = schattenSaisonende(gs).schattenWelt!;
    console.log("\n| Liga | Kasse Start min | Kasse nach Saisonende min | Ø | Klubs im Minus | Kader Ø danach |");
    console.log("|---|---|---|---|---|---|");
    for (const k of ["AUR", "SOL", "BRU", "VES"] as const)
      for (const l of [1, 2] as const) {
        const vor = sw.teams.filter((x) => x.k === k && x.liga === l);
        const t = nach.teams.filter((x) => x.k === k && x.liga === l);
        console.log(`| ${k}${l} | ${f(Math.min(...vor.map((x) => x.kasse)))} | ${f(Math.min(...t.map((x) => x.kasse)))} | ${f(mittel(t.map((x) => x.kasse)))} | ${t.filter((x) => x.kasse < 0).length} | ${f(mittel(t.map((x) => x.spieler.length)))} |`);
      }
    console.log("Klubs im Minus gesamt:", nach.teams.filter((x) => x.kasse < 0).length, "| Abschluss gerechnet:", nach.letzterAbschluss !== sw.letzterAbschluss);
  }
  console.log("Buch lohnNiveau:", JSON.stringify(gs.seasonState.lohnNiveau ?? null));
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
