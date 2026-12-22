#!/usr/bin/env node
// Baut aus docs/stand/disziplin-matrix.json die Lesefassungen:
//   docs/stand/disziplin-matrix.md          (Matrix, Prozente, Zusatzaufgaben)
//   docs/stand/disziplin-matrix-belege.md   (Beleg je Zelle)
//   <html-pfad>                             (farbige Tabelle, Standard /mnt/project-files/disziplin-matrix/disziplin-matrix.html)
// Pflege: Zelle in der JSON ändern (Status E/T/O/N plus Beleg), dieses Skript laufen lassen.
// Aufruf: node scripts/baue-disziplin-matrix.mjs [html-pfad]
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const wurzel = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const jsonPfad = resolve(wurzel, "docs/stand/disziplin-matrix.json");
const htmlPfad = process.argv[2] || "/mnt/project-files/disziplin-matrix/disziplin-matrix.html";
const daten = JSON.parse(readFileSync(jsonPfad, "utf8"));
const { spalten, gruppen, disziplinen, messlatte20_12: messlatte } = daten;

const WERT = { E: 1, T: 0.5, O: 0 };
const SYM = { E: "✅", T: "🟡", O: "⬜", N: "➖" };
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function prozent(d) {
  let summe = 0;
  let n = 0;
  for (const s of spalten) {
    const st = d.zellen[s.key][0];
    if (st === "N") continue;
    summe += WERT[st];
    n += 1;
  }
  return n ? Math.round((summe / n) * 100) : 0;
}
function zaehle(d) {
  const z = { E: 0, T: 0, O: 0, N: 0 };
  for (const s of spalten) z[d.zellen[s.key][0]] += 1;
  return z;
}
function spaltenProzent(key) {
  let summe = 0;
  let n = 0;
  for (const id of Object.keys(disziplinen)) {
    const st = disziplinen[id].zellen[key][0];
    if (st === "N") continue;
    summe += WERT[st];
    n += 1;
  }
  return n ? Math.round((summe / n) * 100) : 0;
}

// Reihenfolge: nach Gruppen wie in der Messlatte
const reihe = [];
for (const [gruppe, ids] of Object.entries(gruppen)) for (const id of ids) reihe.push({ id, gruppe, d: disziplinen[id] });
for (const r of reihe) {
  r.p = prozent(r.d);
  r.z = zaehle(r.d);
}
const mittel = Math.round(reihe.reduce((a, r) => a + r.p, 0) / reihe.length);
const mittelMessl = Math.round(Object.values(messlatte).reduce((a, b) => a + b, 0) / Object.keys(messlatte).length);
const rang = [...reihe].sort((a, b) => b.p - a.p);
const spaltenRang = spalten.map((s) => ({ ...s, p: spaltenProzent(s.key) })).sort((a, b) => a.p - b.p);

// ---------------- Markdown: Matrix ----------------
const md = [];
md.push("# Disziplin-Matrix: wie weit ist jede der 20 Disziplinen?");
md.push("");
md.push(`Stand ${daten.stand}. Quelle: ${daten.quelle}`);
md.push("");
md.push(`**Gesamtstand: ${mittel} %** (Mittel über alle 20). Die Zahl ist nicht mit der Messlatte vom 20.12. (${mittelMessl} %) vergleichbar, siehe Abschnitt „So wird gerechnet“.`);
md.push("");
md.push("Legende: ✅ erledigt (im Standardpfad des Spiels, belegt) · 🟡 teilweise (gebaut, aber hinter Schalter, nur Teilumfang, nicht gesichtet oder mit Mangel) · ⬜ offen (nur Konzept oder gar nichts) · ➖ trifft nicht zu.");
md.push("");
md.push("## Die Matrix");
md.push("");
const kopf = ["Disziplin", "Stand", ...spalten.map((s) => s.kurz)];
md.push("| " + kopf.join(" | ") + " |");
md.push("|" + kopf.map((_, i) => (i < 1 ? "---" : ":---:")).join("|") + "|");
let letzteGruppe = "";
for (const r of reihe) {
  if (r.gruppe !== letzteGruppe) {
    md.push(`| **${r.gruppe}** |` + " |".repeat(kopf.length - 1));
    letzteGruppe = r.gruppe;
  }
  md.push(`| ${r.d.name} | **${r.p} %** | ` + spalten.map((s) => SYM[r.d.zellen[s.key][0]]).join(" | ") + " |");
}
md.push("| **Mittel je Schritt** | **" + mittel + " %** | " + spalten.map((s) => spaltenProzent(s.key) + "").join(" | ") + " |");
md.push("");
md.push("Prozent je Disziplin = (erledigt + ½ × teilweise) ÷ Zahl der zutreffenden Schritte. Mittel je Schritt: dieselbe Rechnung über alle 20 Disziplinen (in Prozent).");
md.push("");
md.push("## Rangliste");
md.push("");
md.push("| Rang | Disziplin | Stand | ✅ | 🟡 | ⬜ | Messlatte 20.12. |");
md.push("|---:|---|---:|---:|---:|---:|---:|");
rang.forEach((r, i) => md.push(`| ${i + 1} | ${r.d.name} | **${r.p} %** | ${r.z.E} | ${r.z.T} | ${r.z.O} | ${messlatte[r.id]} % |`));
md.push("");
md.push("## Wo uns am meisten fehlt (Schritte nach Mittelwert, schwächste zuerst)");
md.push("");
for (const s of spaltenRang.slice(0, 8)) md.push(`- **${s.kurz}: ${s.p} %**. ${s.kriterium}`);
md.push("");
md.push("## Letzter Stand und freie Zusatzaufgaben je Disziplin");
md.push("");
md.push("Die Zusatzaufgaben stehen nicht in den 22 Schritten, weil sie nur zu dieser Disziplin passen. „(Frage an Chris)“ heißt: der Bau wartet auf eine Entscheidung.");
md.push("");
for (const r of reihe) {
  md.push(`### ${r.d.name} (${r.p} %)`);
  md.push("");
  md.push(`*Zuletzt und nächste Lücke:* ${r.d.stand}`);
  md.push("");
  for (const z of r.d.zusatz) md.push(`- [ ] ${z}`);
  md.push("");
}
md.push("## Die 22 Schritte");
md.push("");
md.push("| Nr | Gruppe | Schritt | Wann ✅ |");
md.push("|---:|---|---|---|");
spalten.forEach((s, i) => md.push(`| ${i + 1} | ${s.gruppe} | ${s.kurz} | ${s.kriterium} |`));
md.push("");
md.push("## So wird gerechnet");
md.push("");
md.push("- **Statusregel (für alle gleich):** ✅ nur, wenn die Sache im Standardpfad des Spiels läuft (Server-Standard in `deploy/hetzner/docker-compose.yml`, leer heißt aus) **und** belegt ist (Code, Test, Messung oder gesichtete Aufnahme). 🟡, wenn sie gebaut ist, aber hinter einem Schalter mit Standard aus liegt, nur teilweise gilt, einen bekannten Mangel hat oder nicht gesichtet ist. Ein Mockup allein ist immer ⬜.");
md.push("- **Jede Zelle hat einen Beleg** in `docs/stand/disziplin-matrix-belege.md`. Wo nichts belegbar war, steht ⬜; es wurde nicht geraten.");
md.push("- **Unterschied zur Messlatte** (`plan/disziplin-vision-20-12.md`, 9 Bereiche, rund 150 Punkte je Disziplin gegen die volle Vision): Die Matrix zählt nur die 22 gemeinsamen Bauschritte, alle gleich gewichtet, und fragt „läuft im Standard und ist belegt“, nicht „ist die ganze Vision erreicht“. Darum liegen die Prozente höher. Die Messlatte bleibt die strengere Zahl für die Vision, die Matrix ist die Arbeitsliste.");
md.push("- **Grenzen:** Die Belege stammen aus Code, Tests, Stempeln, Doku und vorhandenen Abnahmepaketen. Es wurden keine Tests und keine Messläufe gefahren und nichts neu im Spiel gesichtet. Zellen zu Bildqualität (Kamera, Figuren, Umgebung) stützen sich auf frühere Aufnahmen, nicht auf ein neues Hinsehen.");
md.push("");
md.push("## Pflege");
md.push("");
md.push("Wer einen Schritt abschließt, ändert die Zelle in `docs/stand/disziplin-matrix.json` (Status `E`, `T`, `O`, `N` und Beleg mit PR-Nummer oder Aufnahme) und ruft `node scripts/baue-disziplin-matrix.mjs` auf. Das Skript schreibt diese Datei, die Belege-Datei und die farbige HTML-Tabelle neu. Neue Schritte: in `spalten` ergänzen und in jeder Disziplin eine Zelle nachtragen; die Prozente sinken dann ehrlich.");
md.push("");
writeFileSync(resolve(wurzel, "docs/stand/disziplin-matrix.md"), md.join("\n"));

// ---------------- Markdown: Belege ----------------
const bl = [];
bl.push("# Belege zur Disziplin-Matrix");
bl.push("");
bl.push(`Stand ${daten.stand}. Erzeugt aus \`docs/stand/disziplin-matrix.json\` (nicht von Hand ändern, siehe \`docs/stand/disziplin-matrix.md\`, Abschnitt Pflege).`);
bl.push("");
for (const r of reihe) {
  bl.push(`## ${r.d.name} (${r.p} %)`);
  bl.push("");
  bl.push("| Schritt | Status | Beleg |");
  bl.push("|---|:---:|---|");
  for (const s of spalten) {
    const [st, beleg] = r.d.zellen[s.key];
    bl.push(`| ${s.kurz} | ${SYM[st]} | ${String(beleg).replace(/\|/g, "/")} |`);
  }
  bl.push("");
}
writeFileSync(resolve(wurzel, "docs/stand/disziplin-matrix-belege.md"), bl.join("\n"));

// ---------------- HTML ----------------
const gruppenKopf = [];
for (const s of spalten) {
  const letzte = gruppenKopf[gruppenKopf.length - 1];
  if (letzte && letzte.name === s.gruppe) letzte.n += 1;
  else gruppenKopf.push({ name: s.gruppe, n: 1 });
}
const farbe = (p) => {
  const t = Math.max(0, Math.min(100, p)) / 100;
  const h = Math.round(10 + t * 120);
  return `hsl(${h} 55% 42%)`;
};
let zeilen = "";
let gl = "";
for (const r of reihe) {
  if (r.gruppe !== gl) {
    zeilen += `<tr class="gr"><td colspan="${spalten.length + 4}">${esc(r.gruppe)}</td></tr>`;
    gl = r.gruppe;
  }
  const zellen = spalten
    .map((s) => {
      const [st, beleg] = r.d.zellen[s.key];
      const txt = st === "E" ? "✓" : st === "T" ? "½" : st === "N" ? "–" : "";
      return `<td class="z z${st}" title="${esc(s.kurz + ": " + beleg)}">${txt}</td>`;
    })
    .join("");
  const zusatz = r.d.zusatz.map((z) => `<li>${esc(z)}</li>`).join("");
  zeilen +=
    `<tr data-p="${r.p}"><th class="nm" title="${esc(r.d.stand)}">${esc(r.d.name)}</th>` +
    `<td class="pz"><div class="bar"><i style="width:${r.p}%;background:${farbe(r.p)}"></i><b>${r.p} %</b></div></td>` +
    zellen +
    `<td class="ml">${messlatte[r.id]} %</td><td class="zu"><ul>${zusatz}</ul></td></tr>`;
}
const mittelZeile =
  `<tr class="mi"><th class="nm">Mittel je Schritt</th><td class="pz"><b>${mittel} %</b></td>` +
  spalten.map((s) => `<td class="z mp">${spaltenProzent(s.key)}</td>`).join("") +
  `<td class="ml">${mittelMessl} %</td><td></td></tr>`;
const html = `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><title>Disziplin-Matrix ${esc(daten.stand)}</title>
<style>
:root{color-scheme:dark}
body{margin:0;background:#12151c;color:#dfe3ec;font:13px/1.35 "Barlow Condensed",system-ui,sans-serif}
h1{font-size:22px;margin:14px 16px 2px}
p.k{margin:0 16px 10px;color:#9aa3b5;font-size:13px}
.leg span{display:inline-block;padding:1px 8px;margin-right:6px;border-radius:3px;color:#fff}
.wrap{overflow:auto;padding:0 12px 16px}
table{border-collapse:separate;border-spacing:0;min-width:100%}
th,td{padding:3px 4px;border-bottom:1px solid #232937}
thead th{position:sticky;top:0;background:#1a1f2b;z-index:2;font-weight:600}
.gk th{text-align:center;border-bottom:2px solid #2d3548;font-size:12px;color:#9aa3b5}
.sp{height:132px;vertical-align:bottom}
.sp div{writing-mode:vertical-rl;transform:rotate(180deg);white-space:nowrap;padding:4px 0;margin:0 auto}
th.nm{text-align:left;position:sticky;left:0;background:#12151c;z-index:1;white-space:nowrap;padding-right:10px;font-size:14px}
thead th.nm{z-index:3;background:#1a1f2b}
tr.gr td{background:#1a1f2b;font-weight:700;color:#9aa3b5;text-transform:uppercase;letter-spacing:.06em;font-size:11px}
td.z{width:26px;min-width:26px;text-align:center;font-weight:700;color:#fff;border-left:1px solid #12151c;cursor:help}
.zE{background:#2e8b57}.zT{background:#b7842a}.zO{background:#262c3b}.zN{background:#3b3f4a;color:#aaa}
td.mp{background:#1a1f2b;color:#9aa3b5;font-weight:600}
td.pz{min-width:104px}
.bar{position:relative;height:20px;background:#262c3b;border-radius:3px;overflow:hidden}
.bar i{position:absolute;left:0;top:0;bottom:0}
.bar b{position:relative;display:block;text-align:center;line-height:20px;color:#fff;text-shadow:0 0 3px #000}
td.ml{text-align:center;color:#9aa3b5;white-space:nowrap;padding:0 8px}
td.zu{min-width:420px;max-width:560px;font-size:12px;color:#c3c9d8}
td.zu ul{margin:0;padding-left:16px}
tr.mi th,tr.mi td{border-top:2px solid #2d3548;font-weight:700}
thead th.srt{cursor:pointer;text-decoration:underline dotted}
</style></head><body>
<h1>Disziplin-Matrix: wie weit ist jede der 20 Disziplinen? (Stand ${esc(daten.stand)})</h1>
<p class="k">Gesamt ${mittel} %. <span class="leg"><span class="zE">✓ erledigt</span><span class="zT">½ teilweise</span><span class="zO">leer = offen</span></span> Mauszeiger auf eine Zelle zeigt den Beleg. Klick auf „Stand“ sortiert nach Prozent. Die Spalte „Messlatte“ ist die strengere Vision-Zahl vom 20.12. und nicht direkt vergleichbar.</p>
<div class="wrap"><table id="t"><thead>
<tr class="gk"><th></th><th></th>${gruppenKopf.map((g) => `<th colspan="${g.n}">${esc(g.name)}</th>`).join("")}<th></th><th></th></tr>
<tr><th class="nm">Disziplin</th><th class="srt" id="srt">Stand</th>${spalten.map((s) => `<th class="sp" title="${esc(s.kriterium)}"><div>${esc(s.kurz)}</div></th>`).join("")}<th class="sp"><div>Messlatte 20.12.</div></th><th>Freie Zusatzaufgaben</th></tr>
</thead><tbody>${zeilen}${mittelZeile}</tbody></table></div>
<script>
(function(){var b=document.querySelector("#t tbody"),an=false;
document.getElementById("srt").addEventListener("click",function(){
var rows=[].slice.call(b.querySelectorAll("tr[data-p]"));
an=!an;
rows.sort(function(x,y){return an?(y.dataset.p-x.dataset.p):0});
if(!an){location.reload();return}
var mi=b.querySelector("tr.mi");rows.forEach(function(r){b.insertBefore(r,mi)});
b.querySelectorAll("tr.gr").forEach(function(g){g.remove()});
});})();
</script></body></html>`;
mkdirSync(dirname(htmlPfad), { recursive: true });
writeFileSync(htmlPfad, html);
console.log(`Gesamt ${mittel} %; geschrieben: docs/stand/disziplin-matrix.md, docs/stand/disziplin-matrix-belege.md, ${htmlPfad}`);
