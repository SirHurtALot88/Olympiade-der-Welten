// WERTUNG "EIN MASS" AM SPIELSTAND-ABBILD NACHRECHNEN (0b/0h, 28.11., docs/design/wertung-ein-mass-28-11.md).
//
// NUR LESEN: oeffnet die SQLite schreibgeschuetzt und bucht NICHTS um. Listet jede gebuchte Begegnung der betroffenen
// Disziplinen, deren Ausgang nach der Regel "neu" anders waere -- soweit das aus den gespeicherten Feldern geht:
//
//   - Gewichtheben: `duellSeiten` sind die gewonnenen Duelle; 3 : 3 mit 2/0-Buchung war ein kg-Tiebreak -> neu Remis. EXAKT.
//   - Breaking (Tag-Team): `duellSeiten` mit ,5 war der Rest-HP-Zuschlag bei Gleichstand -> neu Remis. EXAKT.
//   - Zeitfahren: neu entscheidet die Punktesumme (Rang 80 % + Zeitabstand 20 % je Fahrer, `bahnRangliste()`). Gespeichert
//     sind nur die Spieler-PP (streng monoton in diesen Punkten) und -- seit 21.11. -- die Zeitsummen. Die Reihenfolge der
//     Fahrer ist damit bekannt, der Zeitanteil nur in Grenzen: das Skript rechnet die kleinste und groesste moegliche
//     Punktedifferenz (Zeitpunkte monoton zur Reihenfolge, Bester N, Letzter 1). Haben beide Grenzen dasselbe Vorzeichen,
//     steht der neue Ausgang fest ("sicher"), sonst "offen".
//   - Fechten, Tennis: neu entscheiden die Bahnen bzw. der Punktestand je Platz. Die Einzelergebnisse je Bahn/Platz sind
//     NICHT gespeichert (nur Treffer- bzw. Rubbersumme) -> nicht nachrechenbar; das Skript nennt die Begegnungen nur.
//
// Aufruf: node scripts/pruefe-wertung-ein-mass-am-abbild.mjs <abbild.sqlite> [saveId]   (ohne saveId: aktiver Spielstand
//         von user_local)
import Database from "better-sqlite3";
import zlib from "node:zlib";

const [pfad, saveIdArg] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const ALS_JSON = process.argv.includes("--json");
if (!pfad) { console.error("Aufruf: node scripts/pruefe-wertung-ein-mass-am-abbild.mjs <abbild.sqlite> [saveId] [--json]"); process.exit(2); }
const db = new Database(pfad, { readonly: true, fileMustExist: true });
const saveId = saveIdArg ?? db.prepare("select save_id from active_saves where owner_id = 'user_local'").get()?.save_id;
if (!saveId) { console.error("kein Spielstand"); process.exit(2); }
const ssRoh = db.prepare("select payload_json from season_states where save_id = ?").get(saveId).payload_json;
// gepackte Zeile (OLY_BLOB_ABLAGE=gz, lib/persistence/blob-ablage.ts) oder Text
const ss = JSON.parse(typeof ssRoh === "string" ? ssRoh : zlib.gunzipSync(ssRoh).toString("utf8"));
const namen = new Map();
for (const r of db.prepare("select team_id, payload_json from teams where save_id = ?").all(saveId)) {
  const p = JSON.parse(r.payload_json);
  namen.set(r.team_id, p.name ?? p.displayName ?? p.teamName ?? r.team_id);
}
db.close();
const name = (id) => namen.get(id) ?? id;

const quellen = [
  ...(ss.seasonSnapshots ?? []).map((s) => ({ seasonId: s.seasonId, dr: s.disciplineResults ?? [], pp: s.playerDisciplinePerformances ?? [] })),
  { seasonId: ss.seasonId, dr: ss.disciplineResults ?? [], pp: ss.playerDisciplinePerformances ?? [] },
];
const DISZ = new Set(["fechten", "tennis", "gewichtheben", "breaking", "time-trial"]);
const ausgang = (p) => (p === 2 ? "S" : p === 1 ? "U" : "N");
const spieltag = (mrId) => mrId.split("__").slice(-1)[0];

const anders = [], offen = [], nichtNachrechenbar = [];
let geprueft = 0;
for (const q of quellen) {
  const gesehen = new Set();
  for (const z of q.dr) {
    if (!DISZ.has(z.disciplineId) || !z.opponentTeamId || !Array.isArray(z.duellSeiten)) continue;
    const key = `${z.matchdayResultId}|${z.disciplineId}|${z.disciplineSide}|${[z.teamId, z.opponentTeamId].sort().join("-")}`;
    if (gesehen.has(key)) continue;
    gesehen.add(key);
    const g = q.dr.find((x) => x.matchdayResultId === z.matchdayResultId && x.disciplineId === z.disciplineId && x.teamId === z.opponentTeamId);
    if (!g) continue;
    geprueft += 1;
    const basis = { saison: q.seasonId, spieltag: spieltag(z.matchdayResultId), disziplin: z.disciplineId, seite: z.disciplineSide,
      teams: `${name(z.teamId)} – ${name(g.teamId)}`, gebucht: `${ausgang(z.teamPoints)} ${z.teamPoints}:${g.teamPoints}`, seiten: z.duellSeiten.join(":") };
    const [a, b] = z.duellSeiten;
    if (z.disciplineId === "gewichtheben" || z.disciplineId === "breaking") {
      const kern = z.disciplineId === "breaking" ? [Math.floor(a), Math.floor(b)] : [a, b];
      if (kern[0] === kern[1] && z.teamPoints !== 1) {
        anders.push({ ...basis, richtig: "U 1:1", diff: `${name(z.teamId)} ${1 - z.teamPoints >= 0 ? "+" : ""}${1 - z.teamPoints}, ${name(g.teamId)} ${1 - g.teamPoints >= 0 ? "+" : ""}${1 - g.teamPoints}`, sicher: "exakt" });
      }
      continue;
    }
    if (z.disciplineId === "fechten" || z.disciplineId === "tennis") { nichtNachrechenbar.push(basis); continue; }
    // Zeitfahren: Grenzen der Punktedifferenz aus der Fahrer-Reihenfolge.
    const fahrer = q.pp.filter((p) => p.matchdayResultId === z.matchdayResultId && p.disciplineId === "time-trial" && p.disciplineSide === z.disciplineSide
      && (p.teamId === z.teamId || p.teamId === g.teamId));
    const N = fahrer.length;
    if (N < 2) continue;
    const reihe = [...fahrer].sort((x, y) => (y.scoreContribution ?? 0) - (x.scoreContribution ?? 0));
    // Rangpunkte N..1, Gleichstand gemittelt.
    const rang = new Map();
    for (let i = 0; i < N;) {
      let j = i; while (j + 1 < N && reihe[j + 1].scoreContribution === reihe[i].scoreContribution) j += 1;
      const mittel = (N - i + N - j) / 2;
      for (let k = i; k <= j; k += 1) rang.set(reihe[k], mittel);
      i = j + 1;
    }
    const kH = reihe.filter((p) => p.teamId === z.teamId).length, kG = N - kH;
    const rDiff = reihe.reduce((s, p) => s + (p.teamId === z.teamId ? 1 : -1) * rang.get(p), 0);
    let lo = Infinity, hi = -Infinity, hJ = 0, gJ = 0;
    for (let j = 1; j < N; j += 1) {
      if (reihe[j - 1].teamId === z.teamId) hJ += 1; else gJ += 1;
      const mDiff = (kH - kG) + (N - 1) * (hJ - gJ);
      const d = 0.8 * rDiff + 0.2 * mDiff;
      lo = Math.min(lo, d); hi = Math.max(hi, d);
    }
    const neu = lo > 0 ? 2 : hi < 0 ? 0 : null;
    const zeile = { ...basis, fahrer: `${kH}:${kG}`, punkteDiff: `${lo.toFixed(1)} .. ${hi.toFixed(1)}` };
    if (neu === null) { if (z.teamPoints !== 1) offen.push({ ...zeile, sicher: "offen (Zeitanteil nicht gespeichert)" }); continue; }
    if (neu !== z.teamPoints) {
      const gNeu = 2 - neu;
      anders.push({ ...zeile, richtig: `${ausgang(neu)} ${neu}:${gNeu}`,
        diff: `${name(z.teamId)} ${neu - z.teamPoints > 0 ? "+" : ""}${neu - z.teamPoints}, ${name(g.teamId)} ${gNeu - g.teamPoints > 0 ? "+" : ""}${gNeu - g.teamPoints}`, sicher: "sicher" });
    }
  }
}

if (ALS_JSON) { console.log(JSON.stringify({ saveId, geprueft, anders, offen, nichtNachrechenbar }, null, 1)); process.exit(0); }
console.log(`Spielstand ${saveId}: ${geprueft} Begegnungen geprueft (Fechten, Tennis, Gewichtheben, Breaking, Zeitfahren)`);
console.log(`\nANDERER AUSGANG NACH NEUER REGEL (${anders.length}):`);
for (const x of anders) console.log(`  ${x.saison} ${x.spieltag} ${x.disziplin} ${x.seite} | ${x.teams} | gebucht ${x.gebucht} (Seiten ${x.seiten}${x.fahrer ? `, Fahrer ${x.fahrer}, Punktediff ${x.punkteDiff}` : ""}) | richtig ${x.richtig} | ${x.diff} | ${x.sicher}`);
console.log(`\nZEITFAHREN OFFEN (Ausgang haengt am nicht gespeicherten Zeitanteil, ${offen.length}):`);
for (const x of offen) console.log(`  ${x.saison} ${x.spieltag} ${x.seite} | ${x.teams} | gebucht ${x.gebucht} | Fahrer ${x.fahrer} | Punktediff ${x.punkteDiff}`);
console.log(`\nNICHT NACHRECHENBAR (Fechten/Tennis, Einzelergebnisse je Bahn/Platz nicht gespeichert, ${nichtNachrechenbar.length}):`);
for (const x of nichtNachrechenbar) console.log(`  ${x.saison} ${x.spieltag} ${x.disziplin} | ${x.teams} | gebucht ${x.gebucht} (Seiten ${x.seiten})`);
