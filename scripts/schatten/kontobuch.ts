/**
 * KONTOBUCH der Welt (Scheibe W0, 20.12.2026): Kontoauszug je Klub für unsere 40 Teams und die 160 Auslandsklubs, dazu der Wächter „Geld bleibt erhalten“.
 * Aufruf (nur lesen, auf die KOPIE des Abbilds richten):
 *   OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/schatten/kontobuch.ts [--saisons=2] [--klub=AUR-1-01,VES-2-05] [--json] [--geld-kreislauf=alt|neu]
 * `--ausland-buchung=alt|neu` setzt den Stempel `auslandBuchung` (Standard neu: Ersetzte werden verkauft, Sponsor-Topf im Ausland; alt = Rückweg).
 * `--geld-kreislauf` setzt den Stempel `geldKreislauf` der gerechneten Saison (Scheibe W1; Standard neu = der Standard im Spiel, alt = Rückweg).
 * Ablauf: erst der Stand unserer Teams (Kasse gegen Startkasse + alle Zeilen). Dann rechnet das Skript im Speicher `--saisons` Saisonenden (Standard 2:
 * Welt anlegen und EIN Jahresabschluss samt Handel; hat der Spielstand schon eine Welt, ist es nur der Abschluss) mit eingeschaltetem Kontobuch und wertet
 * jeden Schritt aus. Unsere Teams entwickeln sich dabei nicht (wie bei `bilanz.ts --saison`). Schreibt nie in den Spielstand.
 * Beendet sich mit Code 1, wenn der Wächter „Geld bleibt erhalten“ anschlägt. Löcher (Geld aus dem Nichts) sind Hinweise, kein Fehler.
 */
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { finalizeSeasonEndProgressionLeagueEconomy } from "@/lib/progression/season-end-xp-apply-service";
import { kontobuchAlsText, kontobuchAuswerten, klubAuszugAlsText, mitKontobuch, neuesKontobuch, type KontobuchAuswertung } from "@/lib/schatten/kontobuch";
import { kontobuchUns, kontobuchUnsAlsText } from "@/lib/schatten/kontobuch-uns";
import { entwickleNichtGefuehrteSpieler, schattenSaisonende } from "@/lib/schatten/schatten-spielstand";
import type { GameState } from "@/lib/data/olyDataTypes";

const args = process.argv.slice(2);
const wert = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];
const saisons = Number(wert("saisons") ?? 2);
const klubs = (wert("klub") ?? "AUR-1-01,SOL-1-01,BRU-1-01,VES-2-20").split(",").filter(Boolean);
const alsJson = args.includes("--json");
const geldKreislauf = wert("geld-kreislauf") === "alt" ? "alt" : "neu";
const auslandBuchung = wert("ausland-buchung") === "alt" ? "alt" : "neu";

const p = createPersistenceService();
let besterSave: { id: string; teams: number } | null = null;
for (const s of p.listSaves()) {
  const gs0 = p.getSaveById(s.saveId)!.gameState;
  const teams = new Set(gs0.rosters.map((r) => r.teamId)).size;
  if (wert("save") ? s.saveId === wert("save") : !besterSave || teams > besterSave.teams) besterSave = { id: s.saveId, teams };
}
if (!besterSave) throw new Error("kein Spielstand gefunden");
let gs: GameState = p.getSaveById(besterSave.id)!.gameState;
if (gs.scenarioMeta?.gameMode !== "battle") gs = { ...gs, scenarioMeta: { ...(gs.scenarioMeta as object), gameMode: "battle" } as GameState["scenarioMeta"] };

const verstoesse: string[] = [];
console.log(`Spielstand ${besterSave.id}, ${gs.season.id}, ${gs.teams.length} Teams, Welt: ${gs.schattenWelt ? `angelegt nach Saison ${gs.schattenWelt.angelegtNach}, letzter Abschluss ${gs.schattenWelt.letzterAbschluss}` : "keine"}`);

// 1. Unsere Teams: Kontoauszug aus den Ledgern, Wächter Kasse = Startkasse + Zeilen.
const uns = kontobuchUns(gs);
console.log(`\n${kontobuchUnsAlsText(uns, `Unsere Teams (${gs.season.id}, alle Saisons)`)}`);
verstoesse.push(...uns.verstoesse.map((v) => `uns: ${v}`));

// 2. Die Welt im Speicher: Saisonende mit eingeschaltetem Kontobuch.
const ergebnisse: Array<{ saison: number; auswertung: KontobuchAuswertung }> = [];
for (let i = 0; i < saisons; i += 1) {
  const t0 = Date.now();
  const vorher = gs.schattenWelt ?? null;
  const ent = entwickleNichtGefuehrteSpieler(gs);
  const fin = finalizeSeasonEndProgressionLeagueEconomy({ gameState: ent.gameState, seasonId: gs.season.id, progressedPlayerIds: ent.ids, disciplineBaselinesBefore: ent.vorher });
  // Die Welt rechnet EINEN Abschluss erst ab der Saison NACH dem letzten Abschluss: Nummer so wählen, dass genau einer fällig ist.
  const nr = vorher ? Math.max(Number(gs.season.id.match(/(\d+)$/)?.[1] ?? 1) + 1, vorher.letzterAbschluss + 1) : null;
  const mitNummer = nr ? ({ ...fin, season: { ...fin.season, id: `season-${nr}` } } as GameState) : fin;
  // Stempel der gerechneten Saison (wie ihn der Saisonwechsel setzt), damit die Messung dem Spiel entspricht.
  const gesetzt = { ...mitNummer, seasonState: { ...mitNummer.seasonState, geldKreislauf: { seasonId: mitNummer.seasonState.seasonId ?? mitNummer.season.id, wechsel: [{ ab: null, format: geldKreislauf }] }, auslandBuchung: { seasonId: mitNummer.seasonState.seasonId ?? mitNummer.season.id, wechsel: [{ ab: null, format: auslandBuchung }] }, schattenBremse: { seasonId: mitNummer.seasonState.seasonId ?? mitNummer.season.id, wechsel: [{ ab: null, format: "neu" }] } } } as GameState;
  const buch = neuesKontobuch();
  gs = mitKontobuch(buch, () => schattenSaisonende(gesetzt));
  if (!gs.schattenWelt) {
    console.log("\nKeine Welt entstanden (zu wenig Kader, Schalter alt?).");
    break;
  }
  const saison = vorher ? gs.schattenWelt.letzterAbschluss : gs.schattenWelt.angelegtNach;
  const auswertung = kontobuchAuswerten({ vorher, nachher: gs.schattenWelt, buch });
  ergebnisse.push({ saison, auswertung });
  console.log(`\n=== ${vorher ? "Jahresabschluss und Handel" : "Welt anlegen"}, Saison ${saison} (${Date.now() - t0} ms, ${buch.buchungen.length} Buchungen) ===`);
  console.log(kontobuchAlsText(auswertung, `Ausland ${saison}`));
  // Ersetzte Spieler: wie viele wurden verkauft (Ablöse, Stempel `auslandBuchung`) und wie viele in den Pool geworfen (Abfindung)?
  {
    const verkauft = buch.buchungen.filter((b) => b.art === "abloese_gezahlt" && b.gruppe?.includes(":ersetzt:")).length;
    const pool = buch.buchungen.filter((b) => b.art === "abfindung").length;
    console.log(`  Ersetzte Spieler weitergegeben (verkauft): ${verkauft}, Abfindungs-Buchungen (Pool): ${pool}`);
  }
  verstoesse.push(...auswertung.verstoesse.map((v) => `Ausland ${saison}: ${v}`));
  if (vorher) {
    // Je Kontinent und Liga: Einnahmen, Gehalt, Handgeld, Löcher.
    const jeGruppe = new Map<string, { n: number; ein: number; geh: number; hand: number; loch: number; abf: number; abl: number; kasse: number; minus: number }>();
    for (const z of auswertung.auszuege) {
      const k = z.klub.split("-").slice(0, 2).join("-");
      const g = jeGruppe.get(k) ?? { n: 0, ein: 0, geh: 0, hand: 0, loch: 0, abf: 0, abl: 0, kasse: 0, minus: 0 };
      g.n += 1;
      g.ein += z.jeArt.einnahmen ?? 0;
      g.geh += z.jeArt.gehalt ?? 0;
      g.hand += z.jeArt.handgeld ?? 0;
      g.loch += (z.jeArt.pool_erloes_rueckfederung ?? 0) + (z.jeArt.pool_erloes_notverkauf ?? 0) + (z.jeArt.pool_erloes_ersetzt ?? 0);
      g.abf += z.jeArt.abfindung ?? 0;
      g.abl += (z.jeArt.abloese_gezahlt ?? 0) + (z.jeArt.abloese_erhalten ?? 0);
      g.kasse += z.kasseNach - z.kasseVor;
      if (z.kasseNach < 0) g.minus += 1;
      jeGruppe.set(k, g);
    }
    console.log("\n  Liga   Klubs  Einnahmen  Gehälter  Handgeld  Löcher  Abfindung  Ablöse netto  Kasse Δ  im Minus");
    for (const [k, g] of [...jeGruppe].sort()) {
      console.log(`  ${k.padEnd(6)} ${String(g.n).padStart(5)} ${g.ein.toFixed(0).padStart(10)} ${g.geh.toFixed(0).padStart(9)} ${g.hand.toFixed(0).padStart(9)} ${g.loch.toFixed(0).padStart(7)} ${g.abf.toFixed(0).padStart(10)} ${g.abl.toFixed(0).padStart(13)} ${g.kasse.toFixed(0).padStart(8)} ${String(g.minus).padStart(9)}`);
    }
    for (const id of klubs) {
      const z = auswertung.auszuege.find((a) => a.klub === id);
      if (z) console.log(`\n${klubAuszugAlsText(z)}`);
    }
  }
}

if (alsJson) console.log(JSON.stringify({ uns: { quellen: uns.quellen, senken: uns.senken, loecher: uns.loecher, grenzeNetto: uns.grenzeNetto }, ausland: ergebnisse.map((e) => ({ saison: e.saison, quellen: e.auswertung.quellen, senken: e.auswertung.senken, loecher: e.auswertung.loecher, verstoesse: e.auswertung.verstoesse.length })) }, null, 1));
if (verstoesse.length > 0) {
  console.error(`\n${verstoesse.length} Verstöße gegen „Geld bleibt erhalten“.`);
  process.exit(1);
}
console.log("\nWächter „Geld bleibt erhalten“: grün.");
