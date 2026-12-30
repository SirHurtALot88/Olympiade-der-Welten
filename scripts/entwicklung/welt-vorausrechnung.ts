/**
 * WELT-VORAUSRECHNUNG (29.12.): zehn Saisonwechsel ohne Spieltage, um die Weltstaerke zu schaetzen. Nur auf einer KOPIE eines Spielstands.
 *
 *   OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/entwicklung/welt-vorausrechnung.ts [--saisons=10]
 *
 * Liga-Ansehen: mit `--ansehen` bekommt das Spiel den Teil und schreibt ihn je Wechsel fort; die Zeile `#LIGA` zeigt je Saison die Spieler ab 40 Mio. und die 300 Staerksten bei uns.
 * Vorher/nachher: Regelschalter davorsetzen, z. B. `OLY_NACHWUCHS_SCHUB=alt` (wirkt bei Spielstaenden ohne diesen Stempel).
 *
 * Je Saison: Entwicklung aller Spieler (Kader wie Ausland, `entwickleOhneKaderNeu`; der Waechter `ausland-entwicklung-verteilung` haelt beide Wege gleich),
 * Karriereende-Entscheidung, Wiedergeburt. Vereinfachungen: jeder bleibt auf seiner Seite (Kader, Ausland, Pool), ein Neuling uebernimmt den Platz seines
 * Vorgaengers; Einsaetze und Leistungsrang werden aus der Staerke innerhalb der Seite verteilt. Kein Ersatz fuer einen Saisonlauf.
 */
import { writeFileSync } from "node:fs";
import { createSaveRepository } from "@/lib/persistence/save-repository";
import { entwickleOhneKaderNeu } from "@/lib/schatten/welt-entwicklung-rechnung";
import { schattenSpielerIds } from "@/lib/schatten/schatten-spielstand";
import { entscheideKarriereEnden, fuehreKarriereEndenAus } from "@/lib/alter/karriere-ende";
import { gebeWiedergeburtenMitNeuberechnung } from "@/lib/alter/karriere-ende-saisonwechsel";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { ligaAnsehenZahlen, schreibeLigaAnsehenFort, LIGA_ANSEHEN_TEIL } from "@/lib/liga/liga-ansehen";
import { volkAlterungFuer } from "@/lib/resolve/volk-alterung";
import { finalizeSeasonEndProgressionLeagueEconomy } from "@/lib/progression/season-end-xp-apply-service";
import { altersZufall, gesamtwertAusAttributen } from "@/lib/training/entwicklung-alter";
import { applySeasonEndPotentialUpdates } from "@/lib/progression/player-potential-service";
import { stemplePotenzialUnsicher, stemplePotenzialUnsicherNeuesSpiel } from "@/lib/resolve/potenzial-unsicher";
import { gesamtwertAufAlteSkala } from "@/lib/resolve/attribut-skala";
import { potenzialSpanneFuerSpieler } from "@/lib/scouting/scout-potenzial";
import { marktwertZerlegungFuer } from "@/lib/marktwert/marktwert-spielstand";
import type { GameState, Player } from "@/lib/data/olyDataTypes";

const SAISONS = Number(process.argv.find((a) => a.startsWith("--saisons="))?.split("=")[1] ?? 10);
const A = "power health stamina intelligence awareness determination speed dexterity charisma will spirit torment".split(" ");
const summe = (p: Player) => A.reduce((s, a) => s + ((p.attributeSheetStats as unknown as Record<string, number>)?.[a] ?? 0), 0);
const mittel = (x: number[]) => (x.length ? x.reduce((s, v) => s + v, 0) / x.length : 0);

async function main() {
  const repo = createSaveRepository();
  const rows = repo.listSaves() as unknown as Array<{ saveId?: string; save_id?: string }>;
  const saveId = (rows[0]!.saveId ?? rows[0]!.save_id)!;
  let gs = repo.getSaveById(saveId)!.gameState as GameState;
  const mitAnsehen = process.argv.includes("--ansehen");
  if (mitAnsehen) {
    const m = gs.seasonState.menschenRegel!;
    gs = { ...gs, seasonState: { ...gs.seasonState, menschenRegel: { ...m, teile: [...new Set([...(m.teile ?? []), LIGA_ANSEHEN_TEIL])] } } };
  }
  // `--unsicher`: die Regel "unsicheres Potenzial" ab dem Start (ohne den Schalter: der Stand, wie er ist).
  const mitUnsicher = process.argv.includes("--unsicher");
  if (mitUnsicher) gs = stemplePotenzialUnsicherNeuesSpiel(gs, saveId);
  const verlaeufe: Array<Record<string, unknown>> = [];
  const merkeVerlauf = () => {
    if (!ausgabe) return;
    const neu = finalizeSeasonEndProgressionLeagueEconomy({ gameState: gs, seasonId: gs.season.id, progressedPlayerIds: gs.players.map((p) => p.id), disciplineBaselinesBefore: new Map() });
    const pot = new Map((gs.playerPotential ?? []).map((r) => [r.playerId, r] as const));
    verlaeufe.push(
      Object.fromEntries(
        neu.players.map((p) => {
          const r = pot.get(p.id);
          const staerke = gesamtwertAufAlteSkala(gs, gesamtwertAusAttributen(p.attributeSheetStats as never));
          const spanne = potenzialSpanneFuerSpieler(gs, p, 100);
          return [p.id, [alterVonSpieler(gs, p.id), staerke, r?.hiddenPotentialScore ?? null, p.marketValue, r?.wahresPotenzial ?? null, r?.potenzialKlarheit ?? null, spanne?.von ?? null, spanne?.bis ?? null, p.name, r?.potenzialTrend?.grund ?? null, marktwertZerlegungFuer(neu, p).ziel, kader.has(p.id) ? "K" : ausland.has(p.id) ? "A" : "F"]];
        }),
      ),
    );
  };
  const ausgabe = process.argv.find((a) => a.startsWith("--verlauf="))?.split("=")[1];

  const liga = (name: string) => {
    const neu = finalizeSeasonEndProgressionLeagueEconomy({ gameState: gs, seasonId: gs.season.id, progressedPlayerIds: gs.players.map((p) => p.id), disciplineBaselinesBefore: new Map() });
    const z = ligaAnsehenZahlen(neu);
    console.log(`#LIGA ${name}: Stufe ${gs.seasonState.ligaAnsehen?.stufe ?? 0}, beste300 bei uns ${z.beste}, ab40 uns ${z.teuerUns}, ab40 andere ${z.teuerAndere}`);
  };
  const kader = new Set(gs.rosters.map((r) => r.playerId));
  const ausland = new Set(schattenSpielerIds(gs));
  const start = Number(gs.season.id.split("-")[1]);
  const spieltage = gs.season.matchdayIds?.length || 20;
  // Einsaetze der letzten echten Auslandswertung als Verteilung (stark = mehr Einsaetze).
  const echt = (gs.schattenWelt?.wertung?.spieler ?? []).map((z) => z[2] as number).sort((a, b) => b - a);
  const einsatzBei = (i: number, n: number) => (echt.length ? echt[Math.min(echt.length - 1, Math.floor((i / n) * echt.length))]! : Math.round(spieltage * Math.max(0, 1 - i / n)));

  const jung = new Set(gs.players.filter((p) => (alterVonSpieler(gs, p.id) ?? 99) <= 20).map((p) => p.id));
  // Marktwert-Probe: wer heute bis 22 ist und unter 20 Mio. steht.
  const talente = new Set(gs.players.filter((p) => (alterVonSpieler(gs, p.id) ?? 99) <= 22 && (p.marketValue ?? 0) < 20).map((p) => p.id));
  const marktwerte = (name: string) => {
    const neu = finalizeSeasonEndProgressionLeagueEconomy({ gameState: gs, seasonId: gs.season.id, progressedPlayerIds: gs.players.map((p) => p.id), disciplineBaselinesBefore: new Map() });
    const mw = neu.players.filter((p) => talente.has(p.id)).map((p) => p.marketValue ?? 0);
    const alle = neu.players.map((p) => p.marketValue ?? 0);
    console.log(`#MW ${name}: Talente ${talente.size}, ueber 30: ${mw.filter((x) => x > 30).length}, ueber 50: ${mw.filter((x) => x > 50).length}, ueber 80: ${mw.filter((x) => x > 80).length}, ueber 90: ${mw.filter((x) => x > 90).length}, ueber 100: ${mw.filter((x) => x > 100).length}, hoechster ${Math.max(...mw).toFixed(0)}; Welt ueber 50: ${alle.filter((x) => x > 50).length}, ueber 80: ${alle.filter((x) => x > 80).length}`);
  };
  // Je Volk: Aenderung der Weiterspielenden ab 31 und Alter beim Karriereende.
  const abbauJe = new Map<string, number[]>();
  const endeJe = new Map<string, number[]>();
  const merke = (m: Map<string, number[]>, k: string, v: number) => (m.get(k) ?? m.set(k, []).get(k)!).push(v);
  let vorher = new Map<string, { s: number; alter: number }>();
  const zeile = (name: string, enden: number) => {
    const alle = gs.players.map((p) => ({ s: summe(p), alter: alterVonSpieler(gs, p.id) ?? 0, seite: kader.has(p.id) ? "K" : ausland.has(p.id) ? "A" : "F" }));
    const top = [...alle].sort((a, b) => b.s - a.s);
    const jetzt = new Map(gs.players.map((p) => [p.id, { s: summe(p), alter: alterVonSpieler(gs, p.id) ?? 0 }]));
    const bleiber = [...vorher].filter(([id, v]) => (jetzt.get(id)?.alter ?? -1) > v.alter);
    const netto = mittel(bleiber.filter(([id]) => kader.has(id)).map(([id, v]) => jetzt.get(id)!.s - v.s));
    const jungPlus = bleiber.filter(([, v]) => v.alter <= 23).map(([id, v]) => jetzt.get(id)!.s - v.s).sort((a, b) => a - b);
    const q = (x: number) => (jungPlus.length ? jungPlus[Math.floor(x * (jungPlus.length - 1))]!.toFixed(0) : "0");
    for (const [id, v] of bleiber) if (v.alter >= 31) merke(abbauJe, gs.players.find((p) => p.id === id)?.race ?? "?", jetzt.get(id)!.s - v.s);
    vorher = jetzt;
    const top50 = new Set([...jetzt].sort((a, b) => b[1].s - a[1].s).slice(0, 50).map(([id]) => id));
    const seite = (k: string) => mittel(alle.filter((r) => r.seite === k).map((r) => r.s)).toFixed(1);
    console.log(
      [name, mittel(alle.map((r) => r.s)).toFixed(1), seite("K"), seite("A"), seite("F"), mittel(alle.map((r) => r.alter)).toFixed(1),
        mittel(top.slice(0, 50).map((r) => r.s)).toFixed(0), mittel(top.slice(0, 50).map((r) => r.alter)).toFixed(1), mittel(top.slice(0, 300).map((r) => r.s)).toFixed(0), enden, netto.toFixed(1), q(0.5), q(0.9), q(0.99), [...jung].filter((id) => top50.has(id)).length].join("\t"),
    );
  };
  console.log(["Start", "Welt", "Kader", "Ausland", "Pool", "Alter", "Top50", "Top50-Alter", "Top300", "Enden", "Kader-Netto", "bis23-p50", "bis23-p90", "bis23-p99", "Jg18-20 in Top50"].join("\t"));
  zeile(`S${start}`, 0);
  marktwerte(`S${start}`);
  merkeVerlauf();
  liga(`S${start}`);

  for (let n = start; n < start + SAISONS; n += 1) {
    const spieler = new Set([...kader, ...ausland]);
    const reihe = gs.players.filter((p) => spieler.has(p.id)).sort((a, b) => summe(b) - summe(a) + 0 || a.id.localeCompare(b.id));
    const wertung = reihe.map((p, i) => {
      // Rang mit Rauschen, damit nicht immer dieselben spielen.
      const j = Math.max(0, Math.min(reihe.length - 1, Math.round(i + (altersZufall(p.id, gs.season.id, "voraus") - 0.5) * reihe.length * 0.6)));
      return [p.id, summe(p) * (0.7 + 0.6 * altersZufall(p.id, gs.season.id, "voraus-pp")), einsatzBei(j, reihe.length), 0];
    });
    gs = { ...gs, schattenWelt: { ...gs.schattenWelt!, wertung: { saison: n, bisSpieltag: spieltage, tabelle: [], duelle: [], spieler: wertung as never } } };
    gs = entwickleOhneKaderNeu(gs, new Set(), spieler).gameState;
    // Potenzial am Saisonende wie im Spiel (mit der Regel: Verschiebung aus Gruenden, sonst der alte Drift).
    if (!process.argv.includes("--ohne-drift")) gs = { ...gs, playerPotential: applySeasonEndPotentialUpdates({ saveId, seasonId: gs.season.id, gameState: gs }) };
    gs = entscheideKarriereEnden(saveId, gs, { erzwingen: true });
    // Kader und Ausland bleiben besetzt: die Austritte selbst werden nicht gebucht, nur das Buch geschlossen.
    const buch = fuehreKarriereEndenAus(saveId, gs).seasonState.karriereBuch!;
    const enden = buch.entscheidungen.filter((e) => e.ende).length;
    for (const e of buch.entscheidungen) if (e.ende) merke(endeJe, gs.players.find((p) => p.id === e.playerId)?.race ?? "?", alterVonSpieler(gs, e.playerId) ?? 0);
    gs = { ...gs, season: { ...gs.season, id: `season-${n + 1}` }, seasonState: { ...gs.seasonState, karriereBuch: buch } };
    const altIds = gs.players.map((p) => p.id);
    gs = gebeWiedergeburtenMitNeuberechnung(saveId, gs);
    // Neulinge koennen neue Kennungen bekommen: sie uebernehmen den Platz ihres Vorgaengers.
    {
      const da = new Set(gs.players.map((p) => p.id));
      const alt = new Set(altIds);
      const weg = altIds.filter((id) => !da.has(id));
      const dazu = gs.players.map((p) => p.id).filter((id) => !alt.has(id));
      dazu.forEach((id, i) => {
        const v = weg[i];
        if (v && kader.has(v)) kader.add(id);
        if (v && ausland.has(v)) ausland.add(id);
      });
      for (const id of weg) {
        kader.delete(id);
        ausland.delete(id);
      }
    }
    if (mitUnsicher) gs = stemplePotenzialUnsicherNeuesSpiel(gs, saveId);
    if (mitAnsehen) gs = schreibeLigaAnsehenFort(gs);
    zeile(`S${n + 1}`, enden);
    liga(`S${n + 1}`);
    merkeVerlauf();
    if (n + 1 === start + 5 || n + 1 === start + 10) marktwerte(`S${n + 1}`);
  }
  console.log(`#STEMPEL volkAlterung=${volkAlterungFuer(gs)}`);
  console.log("#VOLK\tSpieler\tAenderung ab 31 je Saison\tKarriereende mit");
  const zahlJe = new Map<string, number>();
  for (const p of gs.players) zahlJe.set(p.race ?? "?", (zahlJe.get(p.race ?? "?") ?? 0) + 1);
  for (const [volk, n] of [...zahlJe].sort((a, b) => b[1] - a[1])) console.log(`#VOLK\t${volk}\t${n}\t${mittel(abbauJe.get(volk) ?? []).toFixed(1)}\t${mittel(endeJe.get(volk) ?? []).toFixed(1)}`);
  console.log(`#VOLK\talle\t${gs.players.length}\t${mittel([...abbauJe.values()].flat()).toFixed(1)}\t${mittel([...endeJe.values()].flat()).toFixed(1)}`);
  if (ausgabe) writeFileSync(ausgabe, JSON.stringify(verlaeufe));
  process.exit(0);
}
void main();
