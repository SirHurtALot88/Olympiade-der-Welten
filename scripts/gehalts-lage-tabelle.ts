/**
 * Tabelle zum Gehalts-Modell „Lage“ (Scheiben G0/G1, 19.12.): Marktgehalt und Forderung am Abbild des Spielstands, für den Kader des
 * menschlichen Teams und als Liga-Überblick. Nur Lesen und Rechnen, kein Messlauf, nichts wird geschrieben.
 *
 * Aufruf:  npx tsx scripts/gehalts-lage-tabelle.ts --abbild /tmp/abbild.sqlite [--save <save_id>] [--team <teamId>] [--leistung aus] [--md]
 *   --save     Spielstand im Abbild (Standard: der aktive Spielstand aus `active_saves`)
 *   --team     Team, dessen Kader gezeigt wird (Standard: das erste menschlich geführte Team)
 *   --leistung aus   Leistungs-Faktor nicht aus dem Bracket rechnen (Faktor 1); Standard: für den gezeigten Kader gerechnet, für die Liga neutral
 *   --md       Markdown-Tabellen statt Textspalten
 * Die Lade-Hülle der Spieler im Abbild ist `{storage, player}`; Lesen mit node:sqlite (better-sqlite3 hat in der Cloud kein Binding).
 *
 * Was hier NICHT gerechnet ist (steht in der Ausgabe): Marktwert der Vorsaison und Bestwert (in Saison 1 gibt es sie nicht), Alter (leer in den
 * Spielerdaten), Interessenten, Standzeit, Ruf-Skala (Platzhalter: Kaderstärke-Rang des Teams minus Marktwert-Rang des Spielers).
 */
import type { GameState, Player, RosterEntry, Team, TeamIdentity } from "@/lib/data/olyDataTypes";
import { bracketLeistungsFaktor } from "@/lib/contracts/vertragswert-spielstand";
import { gehaltsLeiterFuer, gehaltsLageFuer, teamStaerkePerzentil, type GehaltsLageErgebnis } from "@/lib/contracts/gehalts-lage-spielstand";
import { GEHALTS_LUECKE_WORT } from "@/lib/contracts/gehalts-lage";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { persoenlichkeitVon } from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { stempleGehaltsModell } from "@/lib/resolve/gehalts-modell";
import { stempleVerhandlungRegel } from "@/lib/resolve/verhandlung-regel";

process.env.OLY_VERHANDLUNG = "neu";
process.env.OLY_GEHALTSMODELL = "lage";

const args = process.argv.slice(2);
const wertNach = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const abbild = wertNach("--abbild");
if (!abbild) {
  console.error("Aufruf: npx tsx scripts/gehalts-lage-tabelle.ts --abbild /tmp/abbild.sqlite [--save <id>] [--team <teamId>] [--leistung aus] [--md]");
  process.exit(1);
}
const markdown = args.includes("--md");
const ohneLeistung = wertNach("--leistung") === "aus";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { DatabaseSync } = require("node:sqlite") as { DatabaseSync: new (pfad: string, optionen: { readOnly: boolean }) => AbbildDb };
type AbbildDb = { prepare: (sql: string) => { all: (...p: unknown[]) => unknown[]; get: (...p: unknown[]) => unknown } };
const db = new DatabaseSync(abbild, { readOnly: true });
const aktiv = (db.prepare("select save_id from active_saves limit 1").get() as { save_id?: string } | undefined)?.save_id;
const saveId = wertNach("--save") ?? aktiv ?? (db.prepare("select save_id from saves limit 1").get() as { save_id: string }).save_id;
const zeilen = <T>(tabelle: string): T[] =>
  (db.prepare(`select payload_json from ${tabelle} where save_id = ?`).all(saveId) as Array<{ payload_json: string }>).map((r) => JSON.parse(r.payload_json) as T);

/** `season_states` liegt im Abbild gepackt (gzip, als Byte-Objekt im JSON). */
function seasonStateAusAbbild(): GameState["seasonState"] | null {
  const roh = (db.prepare("select payload_json from season_states where save_id = ?").all(saveId) as Array<{ payload_json: unknown }>)[0]?.payload_json;
  if (roh == null) return null;
  try {
    const obj = typeof roh === "string" ? (JSON.parse(roh) as unknown) : roh;
    if (obj && typeof obj === "object" && !Array.isArray(obj) && "0" in (obj as object)) {
      const bytes = Buffer.from(Object.values(obj as Record<string, number>));
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      return JSON.parse((require("node:zlib") as typeof import("node:zlib")).gunzipSync(bytes).toString("utf8")) as GameState["seasonState"];
    }
    return obj as GameState["seasonState"];
  } catch {
    return null;
  }
}

const players = zeilen<{ player?: Player }>("players").map((h) => h.player as Player).filter(Boolean);
const rosters = zeilen<RosterEntry>("rosters");
const teams = zeilen<Team>("teams");
const teamIdentities = zeilen<TeamIdentity>("team_identities");
const disciplines = zeilen<GameState["disciplines"][number]>("disciplines");
const season = zeilen<{ id: string; name: string; matchdayIds: string[] }>("seasons")[0]!;
const aktuellerSpieltag = zeilen<{ matchdayId: string }>("matchday_states")[0]?.matchdayId ?? null;
const gewertet = aktuellerSpieltag ? Math.max(0, season.matchdayIds.indexOf(aktuellerSpieltag)) : 0;

const roh = {
  scenarioMeta: { gameMode: "battle" },
  season,
  seasonState:
    seasonStateAusAbbild() ?? {
      seasonId: season.id,
      matchdayResults: season.matchdayIds.slice(0, gewertet).map((matchdayId) => ({ seasonId: season.id, matchdayId })),
    },
  players,
  rosters,
  teams,
  teamIdentities,
  disciplines,
} as unknown as GameState;
const gs = stempleGehaltsModell(stempleVerhandlungRegel(roh));

const spielerNachId = new Map(players.map((p) => [p.id, p] as const));
const teamName = new Map(teams.map((t) => [t.teamId, t.name] as const));
const eigenesTeam = wertNach("--team") ?? teams.find((t) => (t as { humanControlled?: boolean }).humanControlled)?.teamId ?? teams[0]!.teamId;

const f1 = (x: number) => (Number.isFinite(x) ? x.toFixed(1) : "-");
const f2 = (x: number) => (Number.isFinite(x) ? x.toFixed(2) : "-");
const pct = (x: number) => `${x >= 0 ? "+" : ""}${Math.round(x * 100)} %`;
const tabelle = (kopf: string[], reihen: string[][]) => {
  if (markdown) return ["", `| ${kopf.join(" | ")} |`, `|${kopf.map(() => "---").join("|")}|`, ...reihen.map((r) => `| ${r.join(" | ")} |`)].join("\n");
  const breite = kopf.map((k, i) => Math.max(k.length, ...reihen.map((r) => (r[i] ?? "").length)));
  const zeile = (r: string[]) => r.map((c, i) => (i === 0 ? c.padEnd(breite[i]!) : c.padStart(breite[i]!))).join("  ");
  return [zeile(kopf), zeile(breite.map((b) => "-".repeat(b))), ...reihen.map(zeile)].join("\n");
};
const ueberschrift = (t: string) => console.log(`\n${markdown ? "## " : ""}${t}\n`);

console.log(`${markdown ? "# " : ""}Gehalt aus der Lage: Rechnung am Abbild`);
console.log(`\nSpielstand ${saveId} | ${season.id} | gewertete Spieltage ${gewertet} | Teams ${teams.length} | Spieler ${players.length} | gezeigtes Team ${teamName.get(eigenesTeam) ?? eigenesTeam} (${eigenesTeam})`);
console.log("Nur Rechnung (Stempel und Oberschalter im Skript gesetzt), nichts geschrieben, kein Messlauf. Beträge in C je Saison.");

// ---------------------------------------------------------------- Leiter
const leiter = gehaltsLeiterFuer(gs);
ueberschrift("1. Gehaltsleiter (aus den heutigen Forderungen geeicht, mit Gehaltskurve, Summe bleibt gleich)");
console.log(tabelle(["Marktwert", "Gehalt Leiter", "Gehalt ÷ MW"], leiter.stuetzen.map((s) => [f1(s.marktwert), f2(s.gehalt), f2(s.gehalt / s.marktwert)])));
console.log(`\nNormierung ${leiter.norm.toFixed(4)}`);

// ---------------------------------------------------------------- Liga
const rosterMitSpieler = rosters.map((r) => ({ r, p: spielerNachId.get(r.playerId)! })).filter((x) => x.p);
const ligaErgebnisse: Array<{ r: RosterEntry; p: Player; e: GehaltsLageErgebnis }> = [];
for (const { r, p } of rosterMitSpieler) {
  const e = gehaltsLageFuer(gs, p, r.teamId, {}, r);
  if (e) ligaErgebnisse.push({ r, p, e });
}
const summe = (liste: number[]) => liste.reduce((s, x) => s + x, 0);
const heuteSumme = summe(ligaErgebnisse.map((x) => x.r.salary));
const marktSumme = summe(ligaErgebnisse.map((x) => x.e.markt.marktgehalt));
const forderungSumme = summe(ligaErgebnisse.map((x) => x.e.forderung.forderung));
ueberschrift("2. Liga: alle Spieler unter Vertrag (Leistung neutral gerechnet, Verlauf in Saison 1 leer)");
console.log(`Spieler unter Vertrag ${ligaErgebnisse.length}`);
const basisSumme = summe(ligaErgebnisse.map((x) => resolvePlayerEconomyContract({ player: x.p }).salary ?? 0));
const leiterSumme = summe(ligaErgebnisse.map((x) => x.e.markt.leiter));
console.log(`Gegenprobe der Leiter: Summe Basis-Gehalt dieser Spieler (heutige Forderung ohne Lage) ${f1(basisSumme)}, Summe Leiter ${f1(leiterSumme)} (${pct(leiterSumme / basisSumme - 1)}). Gebuchte Gehälter gegen dieses Basis-Gehalt: ${pct(heuteSumme / basisSumme - 1)}.`);
console.log(`Summe heutige Gehälter ${f1(heuteSumme)} | Summe Marktgehalt ${f1(marktSumme)} (${pct(marktSumme / heuteSumme - 1)}) | Summe Forderung an den eigenen Verein ${f1(forderungSumme)} (${pct(forderungSumme / heuteSumme - 1)})`);
const stufen = new Map<string, number>();
for (const x of ligaErgebnisse) if (x.e.luecke) stufen.set(x.e.luecke.stufe, (stufen.get(x.e.luecke.stufe) ?? 0) + 1);
console.log(`\nGehaltslücke (Forderung an den eigenen Verein ÷ heutiges Gehalt), Spieler je Stufe:`);
console.log(
  tabelle(
    ["Stufe", "Spieler", "Anteil"],
    (["gutBezahlt", "zufrieden", "unterbezahlt", "nachverhandeln", "dringend"] as const).map((s) => [GEHALTS_LUECKE_WORT[s], String(stufen.get(s) ?? 0), `${Math.round(((stufen.get(s) ?? 0) / ligaErgebnisse.length) * 100)} %`]),
  ),
);
// Team-Summen gegen die Apron-Linien (1,2 und 1,4 x Median der Team-Summen).
const jeTeam = new Map<string, { heute: number; markt: number }>();
for (const x of ligaErgebnisse) {
  const t = jeTeam.get(x.r.teamId) ?? { heute: 0, markt: 0 };
  t.heute += x.r.salary;
  t.markt += x.e.markt.marktgehalt;
  jeTeam.set(x.r.teamId, t);
}
const median = (liste: number[]) => [...liste].sort((a, b) => a - b)[Math.floor(liste.length / 2)] ?? 0;
const linien = (werte: number[]) => {
  const m = median(werte);
  return { m, l1: 1.2 * m, l2: 1.4 * m, ueber1: werte.filter((w) => w > 1.2 * m).length, ueber2: werte.filter((w) => w > 1.4 * m).length };
};
const lh = linien([...jeTeam.values()].map((t) => t.heute));
const lm = linien([...jeTeam.values()].map((t) => t.markt));
console.log(`\nTeam-Gehaltssummen gegen die Apron-Linien (1,2 und 1,4 × Median), ${jeTeam.size} Teams:`);
console.log(
  tabelle(
    ["Rechnung", "Median", "Linie 1", "Linie 2", "Teams über 1", "Teams über 2"],
    [
      ["heutige Gehälter", f1(lh.m), f1(lh.l1), f1(lh.l2), String(lh.ueber1), String(lh.ueber2)],
      ["Marktgehalt", f1(lm.m), f1(lm.l1), f1(lm.l2), String(lm.ueber1), String(lm.ueber2)],
    ],
  ),
);

// ---------------------------------------------------------------- Kader
const rangTeams = [...teams].map((t) => ({ id: t.teamId, rang: teamStaerkePerzentil(gs, t.teamId) })).filter((t) => t.id !== eigenesTeam);
const naechstes = (ziel: number) => rangTeams.reduce((b, t) => (Math.abs(t.rang - ziel) < Math.abs(b.rang - ziel) ? t : b), rangTeams[0]!);
const spitze = naechstes(0.95);
const klein = naechstes(0.25);
const eigenesRang = teamStaerkePerzentil(gs, eigenesTeam);
ueberschrift(`3. Kader ${teamName.get(eigenesTeam) ?? eigenesTeam} (Kaderstärke-Rang ${Math.round(eigenesRang * 100)} von 100)`);
console.log(`Vergleichsteams: Spitzenteam ${teamName.get(spitze.id)} (Rang ${Math.round(spitze.rang * 100)}), kleines Team ${teamName.get(klein.id)} (Rang ${Math.round(klein.rang * 100)}). Leistung: ${ohneLeistung ? "neutral (1,00)" : "aus dem Marktwert-Bracket gerechnet"}.`);
const kader = rosterMitSpieler.filter((x) => x.r.teamId === eigenesTeam).sort((a, b) => (resolveMw(b.p) - resolveMw(a.p)));
function resolveMw(p: Player) {
  return p.marketValue ?? 0;
}
const reihen: string[][] = [];
const tipps: string[] = [];
for (const { r, p } of kader) {
  const leistungsFaktor = ohneLeistung ? null : bracketLeistungsFaktor(gs, p, r);
  const o = { leistungsFaktor };
  const e = gehaltsLageFuer(gs, p, eigenesTeam, o, r);
  if (!e) continue;
  const eSpitze = gehaltsLageFuer(gs, p, spitze.id, o, r)!;
  const eKlein = gehaltsLageFuer(gs, p, klein.id, o, r)!;
  // Untergrenze in der Verhandlung: dieselbe Forderung nach 3 und nach 7 Marktrunden ohne Angebot (dann ist der Stolz ganz weggeschmolzen).
  const nach3 = gehaltsLageFuer(gs, p, eigenesTeam, { ...o, marktRundenOhneAngebot: 3 }, r)!;
  const nach7 = gehaltsLageFuer(gs, p, eigenesTeam, { ...o, marktRundenOhneAngebot: 7 }, r)!;
  reihen.push([
    p.name,
    persoenlichkeitVon(p).begriff,
    f1(e.marktwert),
    f2(r.salary),
    f2(e.markt.marktgehalt),
    `${f2(e.markt.leiter)} × ${e.markt.leistung.toFixed(2)}`,
    f2(e.forderung.forderung),
    e.luecke ? `${e.luecke.luecke.toFixed(2)} ${GEHALTS_LUECKE_WORT[e.luecke.stufe]}` : "-",
    `${f2(nach3.forderung.forderung)} / ${f2(nach7.forderung.forderung)}`,
    f2(eSpitze.forderung.forderung),
    f2(eKlein.forderung.forderung),
  ]);
  if (e.forderung.zeilen.length > 0) tipps.push(`${p.name}: ${e.forderung.zeilen.map((z) => `${z.name} ${z.anteil >= 0 ? "+" : ""}${z.anteil} % (${z.grund})`).join("; ")}`);
}
console.log(
  tabelle(["Spieler", "Typ", "MW", "Gehalt heute", "Marktgehalt", "Leiter × Leistung", "Forderung (eigenes Team)", "Lücke", "Untergrenze: nach 3 / nach 7 Runden", "an Spitzenteam", "an kleines Team"], reihen),
);
console.log(
  "\nUntergrenze in der Verhandlung: was er nach 3 bzw. 7 Marktrunden ohne Angebot noch fordert. Der Stolz auf das alte Gehalt schmilzt mit der Standzeit (Runde 3 bis 7), danach bleibt nur noch das Marktgehalt mit Reiz, Nachfrage und Ego; erst ab Runde 8 sinkt es weiter (je Runde 3 %, Boden 60 % des Marktgehalts). Die Zahl gilt, wenn er am Markt stünde (Vereinsloser oder Gelisteter), nicht mitten im laufenden Vertrag.",
);
if (tipps.length) {
  console.log("\nZeilen der Forderung an das eigene Team (nur wo etwas wirkt, Besitzstand erst ab 5 %):");
  for (const t of tipps) console.log(`- ${t}`);
}
const kaderSummeHeute = summe(kader.map((x) => x.r.salary));
console.log(`\nKader-Summe: heute ${f1(kaderSummeHeute)}, Marktgehalt ${f1(summe(reihen.map((r) => Number(r[4]))))}.`);

// ---------------------------------------------------------------- Waage große gegen kleine Teams
// Chris 19.12.: heute zahlen kleine Teams im Schnitt mehr als große; das soll sich die Waage halten. Gemessen wird die Forderung ÷ Marktgehalt
// aller Spieler unter Vertrag an die 10 stärksten und die 10 schwächsten Teams (nach Kaderstärke), ohne das Team, bei dem er schon spielt.
const nachStaerke = [...teams].map((t) => ({ id: t.teamId, rang: teamStaerkePerzentil(gs, t.teamId) })).sort((a, b) => b.rang - a.rang);
const top10 = nachStaerke.slice(0, 10).map((t) => t.id);
const unten10 = nachStaerke.slice(-10).map((t) => t.id);
const mwSortiert = ligaErgebnisse.map((x) => x.e.marktwert).sort((a, b) => a - b);
const starSchwelle = mwSortiert[Math.floor(mwSortiert.length * 0.9)] ?? Infinity;
type Gruppe = { name: string; top: number[]; unten: number[]; spieler: number };
const gruppen: Gruppe[] = ["alle", "Stars (oberste 10 % nach Marktwert)", "will spielen (Ehrgeiz ab 60, kein Ego-Typ)", "übrige"].map((name) => ({ name, top: [], unten: [], spieler: 0 }));
for (const { r, p, e: eigen } of ligaErgebnisse) {
  const pers = persoenlichkeitVon(p).werte;
  const willSpielen = pers.EHR >= 60 && !(pers.RAM >= 60 && pers.TEA <= 40);
  const star = eigen.marktwert >= starSchwelle;
  const ziele = [gruppen[0]!];
  if (star) ziele.push(gruppen[1]!);
  if (willSpielen) ziele.push(gruppen[2]!);
  if (!star && !willSpielen) ziele.push(gruppen[3]!);
  for (const g of ziele) g.spieler++;
  const faktorAn = (ids: string[]) =>
    ids
      .filter((id) => id !== r.teamId)
      .map((id) => gehaltsLageFuer(gs, p, id, {}, r)!.forderung.faktor);
  for (const g of ziele) {
    g.top.push(...faktorAn(top10));
    g.unten.push(...faktorAn(unten10));
  }
}
const mittel = (liste: number[]) => (liste.length ? liste.reduce((s, x) => s + x, 0) / liste.length : NaN);
ueberschrift("4. Waage: Forderung an die 10 stärksten gegen die 10 schwächsten Teams (Forderung ÷ Marktgehalt)");
console.log(
  tabelle(
    ["Gruppe", "Spieler", "Ø an Top 10", "Ø an untere 10", "Unterschied (Top gegen unten)"],
    gruppen.map((g) => [g.name, String(g.spieler), mittel(g.top).toFixed(3), mittel(g.unten).toFixed(3), `${mittel(g.top) / mittel(g.unten) - 1 >= 0 ? "+" : ""}${((mittel(g.top) / mittel(g.unten) - 1) * 100).toFixed(1)} %`]),
  ),
);
console.log("\nZiel: ungefähr gleich, große Teams für Stars eher leicht teurer. Aufschlag für zu kleine Teams (Ruf) gegen Einsatzzeit-Rabatt (Stammplatz statt Bank im stärksten Team, nur wer spielen will).");
