/**
 * Auswertung Draft-Lernschleife: Code (Lauf A) gegen Claude (Lauf B), je Team, mit Merkmalen aus der Bildbeschreibung.
 * Nur Messwerkzeug (liest die Lauf-Dateien von `scripts/vergleiche-ki-draft.ts`, aendert nichts am Spiel).
 *
 * Aufruf: node scripts/auswerte-draft-lauf-ab.mjs <arbeitsordner> [--team C-S,S-S,...] [--out bericht.md]
 * Der Arbeitsordner enthaelt `lauf-a.json` und `lauf-b.json`. Ausgabe: Markdown mit je Team
 *  - Uebereinstimmung (gleiche Spieler im Kader),
 *  - Merkmals-Verteilung (Wesen, Waffenart, Geschlecht, Ruestung) Claude gegen Code,
 *  - "nur Claude" und "nur Code" mit Begruendung von Claude (aus den Pick-Protokollen).
 */
import fs from "node:fs";
import path from "node:path";

const argv = process.argv.slice(2);
const ordner = argv.find((a) => !a.startsWith("--"));
if (!ordner) {
  console.error("Aufruf: node scripts/auswerte-draft-lauf-ab.mjs <arbeitsordner> [--team A-A,B-B] [--out datei.md]");
  process.exit(1);
}
const opt = (n) => {
  const i = argv.indexOf(`--${n}`);
  return i >= 0 ? argv[i + 1] : null;
};
const nurTeams = (opt("team") || "").split(",").filter(Boolean);
const lies = (n) => JSON.parse(fs.readFileSync(path.join(ordner, n), "utf8"));
const A = lies("lauf-a.json");
const B = lies("lauf-b.json");
const optik = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data/generated/spieler-optik.json"), "utf8"));

const waffenArt = (id) => {
  const o = optik[id];
  const w = (o?.waffen || []).map((x) => String(x?.art || x || "").toLowerCase());
  const t = w.join(" ");
  if (!t) return "unbewaffnet";
  if (/katana|säbel|rapier|degen|schwert|klinge|dolch|messer/.test(t)) return "Klinge";
  if (/axt|hammer|keule|streitkolben/.test(t)) return "Wucht";
  if (/bogen|armbrust|gewehr|pistole|revolver|kanone|blaster/.test(t)) return "Fernwaffe";
  if (/stab|zauber|buch|orb/.test(t)) return "Magie";
  return "sonstige";
};
const merkmale = (id) => {
  const o = optik[id] || {};
  return { wesen: o.wesen || "?", geschlecht: o.geschlecht || "?", waffe: waffenArt(id), ruestung: o.ruestung?.art || "?" };
};
const zaehle = (ids, f) => {
  const m = {};
  for (const id of ids) m[f(merkmale(id))] = (m[f(merkmale(id))] || 0) + 1;
  return Object.entries(m).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${v}`).join(", ");
};

const kader = (lauf, teamId) => (lauf.teams.find((t) => t.teamId === teamId)?.spieler || []).map((s) => s.playerId);
const pickInfo = (lauf, teamId, id) => lauf.picks.find((p) => p.teamId === teamId && p.playerId === id);
const staerke = (lauf, teamId) => lauf.teams.find((t) => t.teamId === teamId)?.staerke ?? 0;

const teams = A.teams.filter((t) => !nurTeams.length || nurTeams.includes(t.teamId));
const zeilen = ["# Draft Code gegen Claude (je Team)", ""];
let gleichSum = 0;
let n = 0;
zeilen.push("| Team | Kader A/B | gleich | Stärke A | Stärke B |", "|---|---|---|---|---|");
for (const t of teams) {
  const a = kader(A, t.teamId);
  const b = kader(B, t.teamId);
  const g = a.filter((x) => b.includes(x)).length;
  gleichSum += g / Math.max(1, Math.max(a.length, b.length));
  n++;
  zeilen.push(`| ${t.teamName} (${t.teamId}) | ${a.length}/${b.length} | ${g} | ${staerke(A, t.teamId)} | ${staerke(B, t.teamId)} |`);
}
zeilen.push("", `Mittlere Übereinstimmung: ${(100 * gleichSum / Math.max(1, n)).toFixed(1)} %`, "");
for (const t of teams) {
  const a = kader(A, t.teamId);
  const b = kader(B, t.teamId);
  const nurB = b.filter((x) => !a.includes(x));
  const nurA = a.filter((x) => !b.includes(x));
  zeilen.push(`## ${t.teamName} (${t.teamId})`, "");
  zeilen.push(`- Wesen Code: ${zaehle(a, (m) => m.wesen)}`, `- Wesen Claude: ${zaehle(b, (m) => m.wesen)}`);
  zeilen.push(`- Waffe Code: ${zaehle(a, (m) => m.waffe)}`, `- Waffe Claude: ${zaehle(b, (m) => m.waffe)}`);
  zeilen.push(`- Geschlecht Code: ${zaehle(a, (m) => m.geschlecht)}`, `- Geschlecht Claude: ${zaehle(b, (m) => m.geschlecht)}`);
  zeilen.push(`- Rüstung Code: ${zaehle(a, (m) => m.ruestung)}`, `- Rüstung Claude: ${zaehle(b, (m) => m.ruestung)}`, "");
  const zeige = (ids, lauf, titel) => {
    zeilen.push(`**${titel}**`);
    for (const id of ids) {
      const s = lauf.teams.find((x) => x.teamId === t.teamId)?.spieler.find((x) => x.playerId === id);
      const p = pickInfo(lauf, t.teamId, id);
      const m = merkmale(id);
      zeilen.push(`- ${s?.name || id} (${s?.klasse}/${s?.rasse}, OVR ${s?.ovr}; ${m.wesen}, ${m.waffe}, ${m.geschlecht})${p?.begruendung ? ` – ${String(p.begruendung).slice(0, 160)}` : ""}`);
    }
    zeilen.push("");
  };
  zeige(nurB, B, "Nur Claude");
  zeige(nurA, A, "Nur Code");
}
const out = opt("out");
const text = zeilen.join("\n");
if (out) fs.writeFileSync(out, text);
else console.log(text);
