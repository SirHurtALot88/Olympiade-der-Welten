// AUFNAHMEN DES ARENA-HUD IM NACHBAU DER SPIELTAGS-ARENA (28.11., docs/design/arena-hud-bau-28-11.md).
// Voraussetzung: scripts/arena-hud-nachbau-daten.ts hat <arbeitsordner>/daten.json geschrieben.
// Aufruf (unter flock /tmp/oly-aufnahme.lock): npx tsx scripts/arena-hud-nachbau-foto.ts <arbeitsordner> <ausgabeOrdner> <szenen> [viewports]
//   szene = <name>:<disziplin>:<schritte>, schritte durch "+" getrennt: start, warte<ms>, blatt<1-4>, hud, karten, pause, ende, foto
// Bündelt scripts/arena-hud-nachbau-seite.tsx mit esbuild, startet einen kleinen Dateiserver (public/ + Arbeitsordner) und
// fotografiert mit Chromium.
import { build } from "esbuild";
import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { chromium } from "@playwright/test";

const ARBEIT = path.resolve(process.argv[2] ?? "/tmp/hud-nachbau");
const OUT = path.resolve(process.argv[3] ?? "docs/design/arena-hud-bau-28-11");
const SZENEN = (process.argv[4] ?? "tt:time-trial:start+warte8000+foto").split(",");
const VPS = (process.argv[5] ?? "1920x1080,2560x1440").split(",").map((v) => v.split("x").map(Number) as [number, number]);
const PORT = Number(process.env.NACHBAU_PORT ?? 3241);
const OEFFENTLICH = path.resolve("public");

const SEITE = `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Arena-HUD Nachbau</title>
<style>
@font-face{font-family:"RaniraSeason";src:url("/fonts/ranira-bold-italic.otf") format("opentype");font-style:italic;font-weight:700;font-display:swap}
@font-face{font-family:"Barlow Condensed";src:url("/fonts/barlow-condensed-latin-500-normal.woff2") format("woff2");font-weight:500;font-display:swap}
@font-face{font-family:"Barlow Condensed";src:url("/fonts/barlow-condensed-latin-600-normal.woff2") format("woff2");font-weight:600;font-display:swap}
@font-face{font-family:"Barlow Condensed";src:url("/fonts/barlow-condensed-latin-700-normal.woff2") format("woff2");font-weight:700;font-display:swap}
:root{--schrift-haus:"RaniraSeason",Georgia,"Times New Roman",serif;--schrift-zahl:"Barlow Condensed","Roboto Condensed","Arial Narrow",Arial,sans-serif}
html,body{margin:0;height:100%;overflow:hidden;background:#07090d;color:#eef2f8;font-family:var(--schrift-zahl)}
.schiene{position:fixed;left:0;top:0;bottom:0;width:64px;background:#0b0e14;border-right:1px solid rgba(255,255,255,.08)}
.oly-arena-buehne{--arena-links:72px}
.oly-battle-arena.im-spieltag .tabs,.oly-battle-arena.im-spieltag .lede{display:none!important}
.oly-arena-buehne-leiste .nb{font-weight:700;letter-spacing:.06em;text-transform:uppercase}
</style>
<link rel="stylesheet" href="/nachbau/seite.css"></head><body>
<div class="schiene"></div>
<div class="oly-arena-buehne" id="buehne" data-voll="0" data-spieltag="1">
  <div class="oly-arena-buehne-leiste" role="toolbar"><span class="oly-arena-buehne-titel nb" id="titel">Battle Arena</span><span class="oly-arena-buehne-luecke"></span><button type="button" class="ist-akzent">⏩ Quick-Sim</button><button type="button">⤓ Seite</button></div>
  <div class="oly-arena-buehne-koerper"><div id="container"></div></div>
</div>
<script src="/nachbau/seite.js"></script></body></html>`;

const TYPEN: Record<string, string> = { ".js": "text/javascript", ".css": "text/css", ".html": "text/html", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".otf": "font/otf", ".webp": "image/webp" };

async function main() {
  await fs.mkdir(OUT, { recursive: true });
  await build({
    entryPoints: [path.resolve("scripts/arena-hud-nachbau-seite.tsx")],
    bundle: true,
    outfile: path.join(ARBEIT, "seite.js"),
    format: "iife",
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
    inject: [],
    banner: { js: "window.process=window.process||{env:{}};" },
    loader: { ".png": "file", ".jpg": "file", ".svg": "file" },
    logLevel: "warning",
  });
  await fs.writeFile(path.join(ARBEIT, "seite.html"), SEITE);
  const server = http.createServer(async (req, res) => {
    const pfad = decodeURIComponent((req.url ?? "/").split("?")[0]!);
    const datei = pfad.startsWith("/nachbau/") ? path.join(ARBEIT, pfad.slice(9)) : path.join(OEFFENTLICH, pfad);
    try {
      const inhalt = await fs.readFile(datei);
      res.writeHead(200, { "content-type": TYPEN[path.extname(datei)] ?? "application/octet-stream" });
      res.end(inhalt);
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise<void>((r) => server.listen(PORT, r));
  const browser = await chromium.launch({
    args: ["--disable-dev-shm-usage", "--disable-gpu", "--autoplay-policy=no-user-gesture-required"],
    ...(process.env.HUD_CHROMIUM ? { executablePath: process.env.HUD_CHROMIUM } : {}),
  });
  try {
    for (const szene of SZENEN) {
      const [name, disc, schritteText] = szene.split(":");
      for (const [w, h] of VPS) {
        const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
        const fehler: string[] = [];
        page.on("pageerror", (e) => fehler.push(e.message));
        page.on("console", (m) => {
          if (m.type() === "error" && !/Failed to load resource/.test(m.text())) fehler.push(m.text().slice(0, 200));
        });
        page.on("response", (r) => {
          if (r.status() >= 400) fehler.push(`${r.status()} ${r.url().replace(/^https?:\/\/[^/]+/, "")}`);
        });
        await page.goto(`http://localhost:${PORT}/nachbau/seite.html?d=${disc}`);
        await page.waitForFunction("window.__nachbauBereit === true", null, { timeout: 60_000 });
        await page.waitForTimeout(1500);
        for (const s of (schritteText ?? "foto").split("+")) {
          if (s === "start") {
            await page.evaluate(`(() => { const spd = document.getElementById("spd"); for (let i = 0; i < 3 && spd && !/4/.test(spd.textContent || ""); i += 1) spd.click();
              const play = document.getElementById("${disc === "mini-dm" ? "mdffaStart" : "play"}"); if (play) play.click(); })()`);
          } else if (s.startsWith("warte")) {
            await page.waitForTimeout(Number(s.slice(5)) || 1000);
          } else if (s.startsWith("blatt")) {
            await page.keyboard.press(s.slice(5) || "1");
            await page.waitForTimeout(500);
          } else if (s === "hud") {
            await page.keyboard.press("h");
            await page.waitForTimeout(400);
          } else if (s === "karten") {
            // Spielerkarten ein-/ausblenden (Taste S, 29.11.).
            await page.keyboard.press("s");
            await page.waitForTimeout(400);
          } else if (s.startsWith("klick=")) {
            // Bedienleiste pruefen (29.11.): Klick auf ein Element der Leiste, per #id oder per Knopftext ("klick=t=Spieler").
            const ziel = s.slice(6);
            const treffer = await page.evaluate(`(() => { const z = ${JSON.stringify(ziel)}; let e = null;
              if (z.startsWith("o=")) e = Array.from(document.querySelectorAll(".ohe-knopf")).find((b) => (b.textContent || "").trim().toLowerCase().startsWith(z.slice(2).toLowerCase()));
              else if (z.startsWith("t=")) e = Array.from(document.querySelectorAll(".ctrl button,.ctrl [role=button],.hud-bedien button,.oly-hud-erlebnis button")).find((b) => (b.textContent || "").trim().toLowerCase().startsWith(z.slice(2).toLowerCase()));
              else e = document.querySelector(z);
              if (e) { e.click(); return e.outerHTML.slice(0, 120); } console.error("klick: nichts gefunden " + z); return null; })()`);
            console.log(`[klick] ${ziel} -> ${treffer}`);
            await page.waitForTimeout(600);
          } else if (s.startsWith("disz=")) {
            // Disziplinwechsel im selben Fenster (Motor-Hebel setDisc), danach Leiste messen.
            await page.evaluate(`window.__arena.setDisc(${JSON.stringify(s.slice(5))})`);
            await page.waitForTimeout(2500);
          } else if (s.startsWith("taste=")) {
            await page.keyboard.press(s.slice(6));
            await page.waitForTimeout(500);
          } else if (s === "leiste") {
            const l = await page.evaluate(`(() => { const c = document.querySelector(".arenaraum>.ctrl"); const b = c ? c.getBoundingClientRect() : null;
              return { play: (document.getElementById("play") || {}).textContent, spd: (document.getElementById("spd") || {}).textContent, ls: (document.getElementById("lsKnopf") || {}).textContent,
                rect: b ? [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)] : null,
                knoepfe: c ? Array.from(c.querySelectorAll("button")).filter((x) => x.getBoundingClientRect().width > 0).map((x) => (x.textContent || "").trim().replace(/\s+/g, " ")) : [],
                aktiv: Array.from(document.querySelectorAll(".ctrl .on,.ctrl [aria-pressed=true],.ctrl .aktiv,.ctrl .act")).map((x) => (x.textContent || "").trim().slice(0, 20)),
                kolL: !!(document.querySelector(".oly-hud-erlebnis .kol.l") && document.querySelector(".oly-hud-erlebnis .kol.l").offsetParent), hudAn: !!document.querySelector(".oly-hud-erlebnis .top") && !!document.querySelector(".oly-hud-erlebnis .top").offsetParent,
                vollbild: !!document.fullscreenElement }; })()`);
            console.log(`[leiste] ${name} ${w} ${JSON.stringify(l)}`);
          } else if (s === "pause") {
            await page.keyboard.press(" ");
            await page.waitForTimeout(400);
          } else if (s === "kurve") {
            // Gegenprobe am Ende: gezeigte PP (gebucht, falls vorhanden) gegen die Buchungskurve auf dem Rohwert des Motors.
            const k = await page.evaluate(`Array.from(document.querySelectorAll(".oly-hud-erlebnis .sk")).map((e) => [e.querySelector(".na b") ? e.querySelector(".na b").textContent : "?", Number(e.getAttribute("data-pp")), Number(e.getAttribute("data-pp-kurve"))])`);
            console.log(`[kurve] ${name} ${w} ${JSON.stringify(k)}`);
          } else if (s === "ende") {
            await page.evaluate(`(async () => { const a = window.__arena; if (a && a.schnellDurch) await a.schnellDurch(); })()`);
            await page.waitForTimeout(2500);
          } else if (s.startsWith("foto")) {
            await page.mouse.move(w - 2, 2);
            const zusatz = s.slice(4);
            const datei = path.join(OUT, `app-${name}${zusatz ? "-" + zusatz : ""}-${w}.png`);
            await page.screenshot({ path: datei });
            const mass = await page.evaluate(`(() => {
              function r(sel) { const e = document.querySelector(sel); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; }
              function sichtbar(e) { const b = e.getBoundingClientRect(); const st = getComputedStyle(e); return b.width > 0 && b.height > 0 && st.visibility !== "hidden" && st.display !== "none"; }
              const s = window.__arena && window.__arena.hudErlebnis ? window.__arena.hudErlebnis() : null;
              const ueberlauf = Array.from(document.querySelectorAll(".oly-hud-erlebnis .hud")).filter((e) => { const b = e.getBoundingClientRect(); return b.right > innerWidth + 1 || b.bottom > innerHeight + 1 || b.left < -1 || b.top < -1; }).map((e) => e.className);
              return { seite: [document.scrollingElement.scrollWidth, document.scrollingElement.scrollHeight, innerWidth, innerHeight], cv: r("#cv"), stand: r('[data-testid="arena-hud-stand"]'), ctrl: r(".arenaraum>.ctrl"), top: r(".oly-hud-erlebnis .top"), kolL: r(".oly-hud-erlebnis .kol.l"), kolR: r(".oly-hud-erlebnis .kol.r"), fortsetzung: r(".oly-arena-fortsetzung"), mdffa: r("#mdffaCv"),
                leisten: Array.from(document.querySelectorAll(".ctrl,.mdffa-ctrl,.bed")).filter(sichtbar).length, karten: document.querySelectorAll(".oly-hud-erlebnis .sk").length, ueberlauf,
                motor: s ? { disc: s.disc, stand: s.stand, p: Math.round(s.fortschritt * 100) / 100, done: s.done } : null };
            })()`);
            console.log(`[foto] ${path.basename(datei)} ${JSON.stringify(mass)}`);
          }
        }
        if (fehler.length) console.log(`[foto] Fehler ${name} ${w}: ${JSON.stringify(fehler.slice(0, 6))}`);
        await page.close();
      }
    }
  } finally {
    await browser.close();
    server.close();
  }
}

void main();
