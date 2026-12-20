/**
 * Probe der Schnell-Wertung der Auslandsklubs (T4, 20.12.).
 * Aufruf: OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/schatten/probe-wertung.ts [saveId]
 * Nur Lesen. Zwei Teile:
 *  1. EICHUNG am eigenen Spielstand: unsere 40 Teams laufen durch dieselbe Rechnung wie die Auslandsklubs (Paarungen, Aufstellung, Tagesleistung);
 *     verglichen werden "Staerkere gewinnt", Remisquote, Median |Verhaeltnis| und die PP-Verteilung mit den echten, gebuchten Werten derselben Liga.
 *  2. WELT: die Schatten-Welt legt sich an, alle 20 Spieltage laufen; gemessen werden Zeit je Spieltag, Tabelle, PP-Verteilung und Zuwachs im Spielstand.
 */
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import type { GameState } from "@/lib/data/olyDataTypes";
import { legeSchattenWeltBeiStart, SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";
import { eignungVon, schattenErgebnisse, schattenTabelle, schattenWertungNachSpieltag } from "@/lib/schatten/schatten-wertung-spielstand";
import { buildCircleRounds } from "@/lib/season/season-fixture-schedule";
import { ppAusLeistung, referenzUnsererLiga, rechneSchattenSpieltag, stelleAuf } from "@/lib/schatten/schatten-wertung";
import { saatAus, zufall } from "@/lib/schatten/schatten-kern";
import type { SchattenTeamStamm, SchattenWeltDaten } from "@/lib/schatten/schatten-typen";
import { siegPunkteFuer } from "@/lib/resolve/drei-punkte";

const p = createPersistenceService();
const saveId = process.argv[2] ?? p.listSaves().find((s) => (p.getSaveById(s.saveId)!.gameState.teams.length ?? 0) >= 40)?.saveId ?? p.listSaves()[0]!.saveId;
let gs: GameState = p.getSaveById(saveId)!.gameState;
console.log(`Spielstand ${saveId}: Saison ${gs.season.id}, Teams ${gs.teams.length}, Spieltage ${gs.season.matchdayIds.length}`);
const ss = gs.seasonState;
const stempel = (a: "alt" | "neu") => ({ seasonId: gs.season.id, wechsel: [{ ab: null, format: a }] });
gs = { ...gs, seasonState: { ...ss, schattenWelt: stempel("neu"), schattenBremse: stempel("neu"), schattenWertung: stempel("neu"), matchdayResults: [] } } as GameState;
const spielerVon = new Map(gs.players.map((x) => [x.id, x] as const));
const q = (a: number[], f: number) => a[Math.min(a.length - 1, Math.floor(a.length * f))] ?? 0;
const mittel = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);

// ---------------------------------------------------------------- 1. Eichung an unserer Liga
{
  const teams = gs.teams.map((t) => t.teamId);
  const ligaVon = (id: string) => (gs.seasonState.leagueAssignment?.[id] ?? "liga1");
  const ligen = new Map<string, string[]>();
  for (const id of teams) ligen.set(ligaVon(id), [...(ligen.get(ligaVon(id)) ?? []), id]);
  const stamm: SchattenTeamStamm[] = teams.map((id) => ({ id, kuerzel: id, name: id, kontinent: "AUR", liga: "x", ligaName: "x", ligaStufe: ligaVon(id) === "liga2" ? 2 : 1, ruf: 50, schwerpunkt: "", story: "", farben: ["#000", "#000"] }));
  const weltTeams = teams.map((id) => ({ id, k: "AUR" as const, liga: (ligaVon(id) === "liga2" ? 2 : 1) as 1 | 2, kasse: 0, spieler: gs.rosters.filter((r) => r.teamId === id).map((r) => ({ p: r.playerId, g: 0, e: 9 })) }));
  let welt: SchattenWeltDaten = { version: 1, angelegtNach: 0, letzterAbschluss: 0, teams: weltTeams, verlauf: [] };
  const plan = gs.seasonState.disciplineSchedule!;
  const eignungenJeTeam = weltTeams.map((t) => t.spieler.map((v) => 0 + eignungVon(spielerVon.get(v.p), "x")));
  const einsaetze: Array<{ e: number; pp: number }> = [];
  let stark = 0, n = 0, remis = 0; const vs: number[] = []; const pps: number[] = []; const korrE: number[] = []; const korrP: number[] = [];
  const t0 = Date.now();
  for (let tag = 1; tag <= 20; tag += 1) {
    const e = plan[tag - 1]!;
    const dis = [e.discipline1, e.discipline2].map((d) => ({ id: d.disciplineId, slots: d.playerCount ?? 0, siegPunkte: siegPunkteFuer(gs, e.matchdayId, d.playerCount ?? 0) }));
    const paarungen = new Map<string, readonly { a: string; b: string }[]>();
    for (const [liga, ids] of ligen) { const runden = buildCircleRounds(ids); const r = runden[(tag - 1) % runden.length]!; paarungen.set(liga, r.map((x) => ({ a: x.homeTeamId, b: x.awayTeamId }))); }
    const vorher = welt.wertung?.duelle.length ?? 0;
    const eignungVonF = (pid: string, d: string) => eignungVon(spielerVon.get(pid), d);
    const ankerListe = referenzUnsererLiga(weltTeams.map((t) => t.spieler.map((v) => v.p)), dis, eignungVonF, `eichung:${tag}`);
    welt = rechneSchattenSpieltag({
      welt, stamm, saison: 1, plan: { spieltag: tag, disziplinen: dis }, seed: "eichung",
      eignung: eignungVonF, paarungen,
      anker: (d) => ankerListe[dis.findIndex((x) => x.id === d.id)] ?? null,
    });
    // Einsatz-Ebene (wie die gebuchten Zeilen im Spielstand): Eignung und PP je Einsatz, gleiche Aufstellung und Anker, eigene Ziehung.
    for (const t of weltTeams) {
      const auf = stelleAuf(t, dis, eignungVonF, (di) => zufall(saatAus(`einsatz:${tag}:${t.id}:${di}`)));
      auf.forEach((liste, di) => {
        const anker = ankerListe[di] ?? null;
        for (const x of liste) { const pp = ppAusLeistung(x.leistung, anker); einsaetze.push({ e: eignungVonF(x.spieler, dis[di]!.id), pp }); }
      });
    }
    const duelle = welt.wertung!.duelle;
    for (let i = vorher; i < duelle.length; i += 5) {
      const di = duelle[i + 1]!, a = stamm[duelle[i + 2]!]!.id, b = stamm[duelle[i + 3]!]!.id, v = duelle[i + 4]!;
      const d = dis[di]!;
      const summe = (id: string) => stelleAuf(weltTeams.find((t) => t.id === id)!, dis, eignungVonF, () => () => 0.5)[di]!.reduce((x, y) => x + eignungVonF(y.spieler, d.id), 0);
      const sa = summe(a), sb = summe(b);
      vs.push(Math.abs(v)); if (v === 0) { remis += 1; continue; }
      n += 1; if ((sa >= sb) === (v > 0)) stark += 1;
    }
  }
  vs.sort((x, y) => x - y);
  const ppE = einsaetze.map((x) => x.pp).sort((x, y) => x - y);
  const mE = mittel(einsaetze.map((x) => x.e)), mP = mittel(ppE);
  let sxy = 0, sxx = 0, syy = 0;
  for (const x of einsaetze) { sxy += (x.e - mE) * (x.pp - mP); sxx += (x.e - mE) ** 2; syy += (x.pp - mP) ** 2; }
  pps.push(...ppE);
  console.log(`\n== 1. Eichung an unserer Liga (20 Spieltage, ${Date.now() - t0} ms)`);
  console.log(`Staerkere (Eignungssumme der Besten) gewinnt: ${(stark / n).toFixed(3)}  [echt 0,83 bis 0,86]`);
  console.log(`Remisquote: ${(remis / vs.length * 100).toFixed(1)} %  [echt etwa 9 %], Median |Verhaeltnis| ${q(vs, 0.5)} [echt 3], p90 ${q(vs, 0.9)} [echt 8 bis 10]`);
  console.log(`PP je Einsatz (${pps.length} Einsaetze): Mittel ${mittel(pps).toFixed(2)}, p10 ${q(pps, 0.1).toFixed(2)}, Median ${q(pps, 0.5).toFixed(2)}, p90 ${q(pps, 0.9).toFixed(2)}, Max ${pps[pps.length - 1]!.toFixed(2)}  [echt: Mittel 1,60, p10 0,19, Median 1,09, p90 4,19, Max 4,96]`);
  console.log(`Korrelation Eignung zu PP je Einsatz: r = ${(sxy / Math.sqrt(sxx * syy)).toFixed(2)}  [echt je Disziplin 0,55 bis 0,80]`);
}

// ---------------------------------------------------------------- 2. Welt
{
  const t0 = Date.now();
  const mitWelt = legeSchattenWeltBeiStart(gs);
  if (!mitWelt.schattenWelt) { console.log("keine Welt entstanden"); process.exit(1); }
  gs = mitWelt;
  console.log(`\n== 2. Welt: ${gs.schattenWelt!.teams.length} Klubs, angelegt in ${Date.now() - t0} ms`);
  const zeiten: number[] = [];
  for (const id of gs.season.matchdayIds) {
    const t1 = Date.now();
    gs = schattenWertungNachSpieltag(gs, id);
    zeiten.push(Date.now() - t1);
  }
  const w = gs.schattenWelt!.wertung;
  if (!w) { console.log("keine Wertung entstanden"); process.exit(1); }
  console.log(`Zeit je Spieltag (ms): erster ${zeiten[0]}, Median ${q([...zeiten].sort((a, b) => a - b), 0.5)}, Max ${Math.max(...zeiten)}, gesamt ${zeiten.reduce((a, b) => a + b, 0)}`);
  console.log(`Gewertet bis Spieltag ${w.bisSpieltag}, Duelle ${w.duelle.length / 5}, Spieler mit Einsatz ${w.spieler.length}`);
  const json = JSON.stringify(w).length;
  console.log(`Zuwachs im Spielstand: ${(json / 1024).toFixed(0)} KB (Spieltag 20; je Saison, danach nur noch die Plaetze der Vorsaison)`);
  const wiederholt = schattenWertungNachSpieltag(gs, gs.season.matchdayIds[19]!);
  console.log(`Idempotent (Spieltag 20 zweimal): ${wiederholt === gs ? "ja, gleiche Referenz" : "NEIN"}`);
  for (const k of ["AUR", "SOL", "BRU", "VES"] as const) {
    for (const liga of [1, 2] as const) {
      const t = schattenTabelle(gs, k, liga);
      const stamm = SCHATTEN_STAMM.filter((s) => s.kontinent === k && s.ligaStufe === liga);
      const summe = t.reduce((a, z) => a + z.punkte, 0);
      console.log(`${k}-${liga}: ${t.length} Klubs, Spiele je Klub ${t[0]!.spiele}, Punkte Spitze ${t[0]!.punkte} / Mitte ${t[10]!.punkte} / Letzter ${t[t.length - 1]!.punkte}, Summe ${summe}, Meister ${t[0]!.name} (Ruf ${stamm.find((s) => s.id === t[0]!.klubId)!.ruf})`);
    }
  }
  const pps = w.spieler.map((z) => z[1] / z[2]).sort((a, b) => a - b);
  const alle = w.spieler.reduce((a, z) => a + z[2], 0);
  console.log(`PP je Einsatz Auslandsspieler: Mittel ${(w.spieler.reduce((a, z) => a + z[1], 0) / alle).toFixed(2)}, Median ${q(pps, 0.5).toFixed(2)}, p90 ${q(pps, 0.9).toFixed(2)}, Max ${pps[pps.length - 1]!.toFixed(2)} (Einsaetze ${alle})`);
  const e0 = schattenErgebnisse(gs, SCHATTEN_STAMM[0]!.id);
  console.log(`Ergebnisse von ${SCHATTEN_STAMM[0]!.id}: ${e0.length} Duelle (erwartet 40), Beispiel ${JSON.stringify(e0[0])}`);
}

// ---------------------------------------------------------------- 3. Staerke zum Vergleich (Gesamtstaerke `rating` der besten acht je Klub)
{
  const welt = gs.schattenWelt!;
  const top8 = (ids: string[]) => ids.map((id) => spielerVon.get(id)?.rating ?? 0).sort((a, b) => b - a).slice(0, 8);
  const unser = gs.teams.map((t) => mittel(top8(gs.rosters.filter((r) => r.teamId === t.teamId).map((r) => r.playerId))));
  console.log(`\n== 3. Staerke (Ø Gesamtstaerke der besten acht je Klub): unsere Teams ${mittel(unser).toFixed(1)} (bestes ${Math.max(...unser).toFixed(1)}, schwaechstes ${Math.min(...unser).toFixed(1)})`);
  for (const k of ["AUR", "SOL", "BRU", "VES"] as const) {
    const ts = welt.teams.filter((t) => t.k === k).map((t) => mittel(top8(t.spieler.map((v) => v.p))));
    console.log(`${k}: ${mittel(ts).toFixed(1)} (bestes ${Math.max(...ts).toFixed(1)}, schwaechstes ${Math.min(...ts).toFixed(1)})`);
  }
}
