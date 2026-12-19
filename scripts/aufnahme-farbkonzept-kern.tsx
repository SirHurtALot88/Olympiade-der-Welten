/**
 * Aufnahme Farbkonzept Schritt 1 (19.12.): zeigt die echten Bausteine (WertKaestchen, WertBalken, SkalaSchild) und das echte
 * CSS aus app/globals.css mit den Beispielzahlen des Mockups (Well Done, Liga 1). Kein App-Build, kein Login, kein Spielstand noetig.
 * Aufruf: npx tsx scripts/aufnahme-farbkonzept-kern.tsx [ausgabeordner]
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { chromium } from "playwright";

import { SkalaSchild, WertBalken, WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import { ATTRIBUT_GRENZEN_7, STUFE7_ART, STUFE7_FARBE, STUFE7_NAME, stufe7GrenzenAusFeld } from "@/lib/foundation/stufen-farbe";

const wurzel = process.cwd();
const aus = process.argv[2] ?? "/tmp/farbkonzept-kern";
mkdirSync(aus, { recursive: true });

const mock = readFileSync(join(wurzel, "public/mockups/farbkonzept-19-12.html"), "utf8");
const D = JSON.parse(mock.slice(mock.indexOf("const D=/*DATEN*/") + 17, mock.indexOf(";\nconst P=")));
const css = readFileSync(join(wurzel, "app/globals.css"), "utf8");
const block = (von: string, bis: string) => css.slice(css.indexOf(von), css.indexOf(bis, css.indexOf(von)));
const stil = [
  block("/* BEREICHSFARBEN (Chris, 16.12.)", ".sf-blau, .sf-gruen, .sf-gelb, .sf-orange, .sf-rot {"),
  block("/* WertKaestchen / WertBalken", "\n\n"),
].join("\n");

const ATTR = ["Power", "Health", "Stamina", "Intelligence", "Awareness", "Determination", "Speed", "Dexterity", "Charisma", "Will", "Spirit", "Torment"];
const dis: { id: string; name: string; achse: string }[] = D.dis;
const kader: { name: string; klasse: string; attr: number[]; dis: number[] }[] = D.kader.slice(0, 8);
const zeigeDis = dis.slice(0, 10);

const reihe = (...kinder: unknown[]) => h("div", { className: "reihe" }, ...(kinder as never[]));
const tafel = (titel: string, schild: unknown, ...kinder: unknown[]) =>
  h("section", { className: "tafel" }, h("header", null, h("h2", null, titel), schild as never), ...(kinder as never[]));

const absolutTafel = tafel(
  "Disziplinwerte · Absolut (alle Spieler)",
  h(SkalaSchild, { skala: "absolut" }),
  h("table", null,
    h("thead", null, h("tr", null, h("th", null, "Spieler"), ...zeigeDis.map((d) => h("th", { key: d.id }, d.name.slice(0, 5))))),
    h("tbody", null, ...kader.map((p) => h("tr", { key: p.name }, h("td", null, p.name),
      ...zeigeDis.map((d) => h("td", { key: d.id }, h(WertKaestchen, { wert: p.dis[dis.indexOf(d)], skala: "absolut", grenzen: D.weltDis[d.id] }))))))),
);
const ligaTafel = tafel(
  "Dieselben Werte · Liga 1 (beste sechs je Kader)",
  h(SkalaSchild, { skala: "liga", name: "Liga 1" }),
  h("table", null,
    h("thead", null, h("tr", null, h("th", null, "Spieler"), ...zeigeDis.map((d) => h("th", { key: d.id }, d.name.slice(0, 5))))),
    h("tbody", null, ...kader.map((p) => h("tr", { key: p.name }, h("td", null, p.name),
      ...zeigeDis.map((d) => h("td", { key: d.id }, h(WertKaestchen, { wert: p.dis[dis.indexOf(d)], skala: "liga", grenzen: stufe7GrenzenAusFeld(D.feld[d.id]), feldName: "Liga 1" }))))))),
);
const festTafel = tafel(
  "Attribute · fest 0 bis 100",
  h(SkalaSchild, { skala: "fest" }),
  ...kader.slice(0, 4).map((p) => reihe(h("b", { className: "nm" }, p.name),
    ...p.attr.map((w, i) => h("span", { key: i, className: "az" }, h("small", null, ATTR[i]!.slice(0, 4)), h(WertKaestchen, { wert: w, skala: "fest" }))))),
);
const skalaTafel = tafel(
  "Die sieben Stufen",
  h(SkalaSchild, { skala: "fest" }),
  ...[86, 74, 63, 52, 41, 33, 18].map((w, i) => reihe(
    h("span", { className: "nm" }, `${i + 1} · ${STUFE7_NAME[i]}`),
    h(WertKaestchen, { wert: w, skala: "fest", grenzen: ATTRIBUT_GRENZEN_7 }),
    h(WertBalken, { wert: w, skala: "fest" }),
    h("small", null, `${STUFE7_FARBE[i]} · ${STUFE7_ART[i]}`),
  )),
);
const teams: { name: string; kasse: number; gehalt: number }[] = D.teams;
const kassen = teams.map((t) => t.gehalt);
const teamTafel = tafel(
  "Gehalt je Team · weniger ist besser (Liga 1)",
  h(SkalaSchild, { skala: "liga", name: "Liga 1" }),
  ...[...teams].sort((a, b) => a.gehalt - b.gehalt).slice(0, 20).map((t) => reihe(
    h("span", { className: "nm" }, t.name),
    h(WertKaestchen, { wert: t.gehalt, skala: "liga", feld: kassen, wenigerIstBesser: true, text: t.gehalt.toLocaleString("de-DE", { minimumFractionDigits: 1 }), feldName: "Liga 1" }),
  )),
);

const seite = `<!doctype html><html lang="de"><head><meta charset="utf-8"><style>
@font-face{font-family:"Barlow Condensed";font-weight:500;src:url("file://${wurzel}/public/fonts/barlow-condensed-latin-500-normal.woff2")}
@font-face{font-family:"Barlow Condensed";font-weight:700;src:url("file://${wurzel}/public/fonts/barlow-condensed-latin-700-normal.woff2")}
${stil}
html{font-size:clamp(12.5px,min(.9375vw,1.6667vh),40px)}
body{margin:0;background:#06080c;color:#eef2f8;font-family:"Barlow Condensed",sans-serif;font-weight:500}
main{display:grid;grid-template-columns:1.6fr 1fr;grid-template-rows:auto auto auto;gap:.7rem;padding:.8rem 1.2rem}
.tafel{background:#0c1017;border:1px solid rgba(244,230,196,.13);border-radius:.6rem;padding:.5rem .8rem .6rem;min-width:0}
.tafel header{display:flex;align-items:baseline;justify-content:space-between;margin-bottom:.35rem}
.tafel h2{margin:0;font-size:1.15rem;color:#f4e6c4}
table{width:100%;border-collapse:collapse;font-size:1rem}th{font-size:.62rem;color:#66738a;text-transform:uppercase;letter-spacing:.06em}
td{text-align:center;padding:.04rem .08rem}td:first-child{text-align:left;color:#f4e6c4}td .wk{width:100%}
.reihe{display:flex;align-items:center;gap:.6rem;min-height:1.6rem;border-bottom:1px solid rgba(244,230,196,.1)}.nm{width:9rem;color:#f4e6c4}
.az{display:inline-flex;flex-direction:column;align-items:center;gap:.1rem;font-size:.9rem;padding:.15rem 0}.az small{font-size:.55rem;color:#66738a;line-height:1}small{color:#9aa7ba}
.fest{grid-column:1}.wk{font-size:1rem}
</style></head><body><main>
<div style="grid-column:1">${renderToStaticMarkup(absolutTafel)}</div>
<div style="grid-column:2;grid-row:1 / span 3">${renderToStaticMarkup(skalaTafel)}<div style="height:.7rem"></div>${renderToStaticMarkup(teamTafel)}</div>
<div style="grid-column:1">${renderToStaticMarkup(ligaTafel)}</div>
<div style="grid-column:1">${renderToStaticMarkup(festTafel)}</div>
</main></body></html>`;
writeFileSync(join(aus, "farbkonzept-kern.html"), seite);

async function main() {
  const browser = await chromium.launch(process.env.OLY_CHROMIUM ? { executablePath: process.env.OLY_CHROMIUM, args: ["--no-sandbox"] } : {});
  for (const [b, hoehe] of [[1920, 1080], [2560, 1440]] as const) {
    const seitePw = await browser.newPage({ viewport: { width: b, height: hoehe } });
    await seitePw.goto(`file://${join(aus, "farbkonzept-kern.html")}`);
    await seitePw.waitForTimeout(400);
    await seitePw.screenshot({ path: join(aus, `farbkonzept-kern-${b}.png`) });
    await seitePw.close();
  }
  await browser.close();
  console.log("fertig", aus);
}
main().catch((e) => { console.error(e); process.exit(1); });
