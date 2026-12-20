/**
 * Tabelle zur Laufzeit-Tendenz (20.12.): wie oft lehnte die alte Regel ab, was kostet eine kurze Laufzeit jetzt, je Team.
 * Aufruf: npx tsx scripts/laufzeit-tendenz-tabelle.ts --abbild /tmp/abbild.sqlite [--team W-D --team G-G]
 * Nur Lesen und Rechnen an der KOPIE des Spielstands (CLAUDE.md „Spielstände holen“), keine Messläufe. Spieler: alle freien (nicht im Kader)
 * der Marktklassen Star und Superstar (Marktwert-Perzentil ab 0,87 in der ganzen Liste). Für jedes angefragte Team gilt dasselbe Spielerfeld.
 * Lade-Hülle der Spieler im Abbild ist `{storage, player}`; Lesen mit node:sqlite.
 */
import type { GameState, Player, RosterEntry, Team } from "@/lib/data/olyDataTypes";
import { bewerteLaufzeit } from "@/lib/contracts/laufzeit-forderung";
import { laufzeitFensterFuer, laufzeitTeamFit, marktwertPerzentil } from "@/lib/contracts/laufzeit-forderung-spielstand";
import { stempleHandgeldRegel } from "@/lib/resolve/handgeld-regel";
import { stempleLaufzeitTendenz } from "@/lib/resolve/laufzeit-tendenz";
import { stempleVerhandlungRegel } from "@/lib/resolve/verhandlung-regel";
import { wirtschaftsRegelnFuerNeueSaison } from "@/lib/resolve/wirtschafts-regeln";

const abbildIndex = process.argv.indexOf("--abbild");
if (abbildIndex < 0) {
  console.error("Aufruf: npx tsx scripts/laufzeit-tendenz-tabelle.ts --abbild /tmp/abbild.sqlite [--team W-D --team G-G]");
  process.exit(1);
}
const teamCodes = process.argv.flatMap((a, i) => (a === "--team" ? [process.argv[i + 1]!] : []));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { DatabaseSync } = require("node:sqlite") as { DatabaseSync: new (pfad: string, optionen: { readOnly: boolean }) => { prepare: (sql: string) => { all: (...a: unknown[]) => unknown[] } } };
const db = new DatabaseSync(process.argv[abbildIndex + 1]!, { readOnly: true });
const saveId = (db.prepare("select save_id from teams group by save_id order by count(*) desc limit 1").all()[0] as { save_id: string }).save_id;
const zeilen = <T>(tabelle: string): T[] => (db.prepare(`select payload_json from ${tabelle} where save_id = ?`).all(saveId) as Array<{ payload_json: string }>).map((r) => JSON.parse(r.payload_json) as T);

const players = zeilen<{ player?: Player }>("players").map((h) => h.player as Player).filter(Boolean);
const rosters = zeilen<RosterEntry>("rosters");
const teams = zeilen<Team>("teams");

/** Der echte Saisonstand (mit eingefrorenem Sponsor-Ruf) liegt im Abbild gepackt (gzip als Byte-Objekt im JSON); sonst ein leerer Stand ohne Ruf. */
function seasonStateAusAbbild(): Record<string, unknown> | null {
  const roh = (db.prepare("select payload_json from season_states where save_id = ?").all(saveId)[0] as { payload_json: unknown } | undefined)?.payload_json;
  if (roh == null) return null;
  try {
    const obj = typeof roh === "string" ? (JSON.parse(roh) as unknown) : roh;
    if (obj && typeof obj === "object" && !Array.isArray(obj) && "0" in (obj as object)) {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      return JSON.parse((require("node:zlib") as typeof import("node:zlib")).gunzipSync(Buffer.from(Object.values(obj as Record<string, number>))).toString("utf8")) as Record<string, unknown>;
    }
    return obj as Record<string, unknown>;
  } catch {
    return null;
  }
}
const echterStand = seasonStateAusAbbild();
const seasonId = String((echterStand as { seasonId?: string } | null)?.seasonId ?? "season-1");
const seasonState = { ...(echterStand ?? {}), seasonId, matchdayResults: (echterStand as { matchdayResults?: unknown[] } | null)?.matchdayResults ?? [], wirtschaftsRegeln: wirtschaftsRegelnFuerNeueSaison(seasonId) };
const grundstand = { scenarioMeta: { gameMode: "battle" }, season: { id: seasonId, matchdayIds: ["md-1"] }, seasonState, players, rosters, teams };
process.env.OLY_VERHANDLUNG = "neu";
process.env.OLY_HANDGELD = "neu";
const alt = (() => {
  process.env.OLY_LAUFZEIT_TENDENZ = "alt";
  return stempleLaufzeitTendenz(stempleHandgeldRegel(stempleVerhandlungRegel(grundstand as never)));
})() as unknown as GameState;
const neu = (() => {
  process.env.OLY_LAUFZEIT_TENDENZ = "neu";
  return stempleLaufzeitTendenz(stempleHandgeldRegel(stempleVerhandlungRegel(grundstand as never)));
})() as unknown as GameState;

const imKader = new Set(rosters.map((r) => r.playerId));
const feld = players.filter((p) => !imKader.has(p.id) && marktwertPerzentil(neu, p) >= 0.87);
const wahl = (teamCodes.length > 0 ? teamCodes : ["W-D", "G-G"]).map((c) => teams.find((t) => t.teamId === c || t.shortCode === c)).filter((t): t is Team => Boolean(t));
console.log(`Abbild ${saveId}: ${teams.length} Teams, Feld = ${feld.length} freie Spieler der Klassen Star und Superstar (Teamruf aus dem Sponsor-Stempel: ${Object.keys((seasonState as { sponsorRegel?: { ruf?: object } }).sponsorRegel?.ruf ?? {}).length > 0 ? "vorhanden" : "FEHLT, dann zählt nur der Fit"})`);
console.log("Team | Ø Fit | Ø Anziehung | alt: 1 Jahr abgelehnt | alt: 2 Jahre abgelehnt | neu: Ø +% bei 1 Jahr | neu: Ø +% bei 2 Jahren | Mindest tiefer | Wunsch tiefer");
const pct = (x: number) => `${(100 * x).toFixed(0)} %`;
for (const team of wahl) {
  let n = 0, fitSumme = 0, anzSumme = 0, a1 = 0, a2 = 0, p1 = 0, p2 = 0, tiefer = 0, kurz = 0;
  for (const p of feld) {
    const fa = laufzeitFensterFuer(alt, p, { teamId: team.teamId });
    const fn = laufzeitFensterFuer(neu, p, { teamId: team.teamId });
    if (!fa || !fn?.tendenz) continue;
    n += 1;
    fitSumme += laufzeitTeamFit(neu, team.teamId, p) ?? 0;
    anzSumme += fn.tendenz.anziehung;
    if (bewerteLaufzeit(fa, 1).abgelehnt) a1 += 1;
    if (bewerteLaufzeit(fa, 2).abgelehnt) a2 += 1;
    p1 += bewerteLaufzeit(fn, 1).aufschlagPct;
    p2 += bewerteLaufzeit(fn, 2).aufschlagPct;
    if (fn.tendenz.mindestMinus > 0) tiefer += 1;
    if (fn.tendenz.wunschMinus > 0) kurz += 1;
  }
  console.log(`${team.name} | ${(fitSumme / n).toFixed(1)} | ${(anzSumme / n).toFixed(2)} | ${pct(a1 / n)} | ${pct(a2 / n)} | ${pct(p1 / n)} | ${pct(p2 / n)} | ${pct(tiefer / n)} | ${pct(kurz / n)}`);
}
