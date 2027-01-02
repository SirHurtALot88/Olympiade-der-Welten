// Aufnahmen und Messung der Arena in der ECHTEN App fuer alle 20 Disziplinen (29.11., docs/design/arena-hud-alle-disziplinen-29-11.md).
// Je Disziplin: Spieltag 1 der SPIELSTAND-KOPIE auf diese Disziplin legen (scripts/arena-alle-disziplinen-vorbereiten.ts: KI-Aufstellungen,
// Vorlauf per Node-Quick-Sim), die Arena im Dev-Server oeffnen und bei 1920x1080, 2560x1440 und 1710x1112 aufnehmen:
// Start, laufend (Spielerkarten an), Karten aus (S), Vollbild (F), Tab-Tafel (Tab gehalten), Pause (Leertaste), Endstand.
// Dazu je Aufnahme Masse (Leinwand, HUD ausserhalb des Fensters, abgeschnittener Text, doppelte Knoepfe, Ueberlappung).
//
// Voraussetzung: Dev-Server auf der KOPIE laeuft (Port AHD_PORT, Standard 3217), z. B.
//   OLY_APP_SQLITE_PATH=<kopie> OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0 IS_WEBPACK_TEST=1 NODE_OPTIONS=--max-old-space-size=6144 PORT=3217 npm run dev
// Aufruf (nur EIN Browser zugleich):
//   AHD_SQLITE=<kopie> flock /tmp/oly-aufnahme.lock node scripts/arena-alle-disziplinen-aufnahmen.mjs <ausgabeOrdner> [disziplin,...] [schritte]
// schritte (Komma): lauf,karten,voll,tab,pause,ende  (Standard: alle)
import { chromium } from "playwright";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync, appendFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const W = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = process.env.AHD_PORT || "3217";
const SAVE = process.env.AHD_SAVE || "new-game-1795092009146-liasqn";
const TEAM = process.env.AHD_TEAM || "N-N";
const SQLITE = process.env.AHD_SQLITE || process.env.OLY_APP_SQLITE_PATH;
if (!SQLITE) throw new Error("AHD_SQLITE (Spielstand-KOPIE) fehlt");
const OUT = path.resolve(process.argv[2] || "docs/design/arena-hud-alle-disziplinen-29-11");
const ALLE = ["hockey", "basketball", "football", "tdm", "battlefield", "mini-dm", "tennis", "fechten", "breaking", "gewichtheben", "showcase", "wettessen", "speed-schach", "eiskunstlauf", "time-trial", "staffel", "spurt", "takeshis-castle", "climbing", "i-spy"];
const DISZ = (process.argv[3] && process.argv[3] !== "alle" ? process.argv[3].split(",") : ALLE);
const SCHRITTE = new Set((process.argv[4] || "pause,lauf,karten,voll,tab,hilfe,ende").split(","));
const PRAEFIX = process.env.AHD_PRAEFIX || "";
const VPS = (process.env.AHD_VPS || "1920x1080,2560x1440,1710x1112").split(",").map((x) => x.split("x").map(Number));
mkdirSync(OUT, { recursive: true });
const LOG = path.join(OUT, `${PRAEFIX}messung.jsonl`);

const fest = ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);

const MASSE = `(() => {
  const vw = innerWidth, vh = innerHeight;
  const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; };
  const sichtbar = (e) => { const b = e.getBoundingClientRect(); const st = getComputedStyle(e); return b.width > 1 && b.height > 1 && st.visibility !== "hidden" && st.display !== "none" && +st.opacity > 0.05; };
  const cv = document.querySelector("#cv") || document.querySelector("#mdffaCv");
  const hud = document.querySelector(".oly-hud-erlebnis");
  const aus = [], abgeschnitten = [];
  if (hud) {
    for (const e of hud.querySelectorAll("*")) {
      if (!sichtbar(e)) continue;
      const b = e.getBoundingClientRect();
      if (b.right > vw + 2 || b.bottom > vh + 2 || b.left < -2 || b.top < -2) { if (aus.length < 6) aus.push((e.className && e.className.baseVal === undefined ? "." + String(e.className).split(" ")[0] : e.tagName) + "@" + Math.round(b.left) + "," + Math.round(b.top) + "," + Math.round(b.right) + "," + Math.round(b.bottom)); }
      const st = getComputedStyle(e);
      if (e.children.length === 0 && (st.overflow === "hidden" || st.textOverflow === "ellipsis") && e.scrollWidth > e.clientWidth + 2 && e.textContent.trim().length > 2) { if (abgeschnitten.length < 8) abgeschnitten.push(e.textContent.trim().slice(0, 40)); }
    }
  }
  const knoepfe = Array.from(document.querySelectorAll(".oly-arena-buehne button")).filter(sichtbar).map((b) => (b.textContent || "").replace(/\\s+/g, " ").trim()).filter(Boolean);
  const dupl = knoepfe.filter((t, i) => knoepfe.indexOf(t) !== i);
  const tafeln = ["top", "kol.l", "kol.r", "bed", "blatt", "band"].map((k) => [k, r(document.querySelector(".oly-hud-erlebnis ." + k.replace(".", ".")))]).filter((x) => x[1]);
  const md = document.querySelector(".minidmffa");
  const mdKinder = md ? Array.from(md.children).filter(sichtbar).map((e) => (e.id || String(e.className).split(" ")[0]) + ":" + Math.round(e.getBoundingClientRect().top) + "-" + Math.round(e.getBoundingClientRect().bottom)) : null;
  const a = window.__arena;
  const h = a && a.hudErlebnis ? a.hudErlebnis() : null;
  // STEUERLEISTE OBEN / IMPACT-RATING (07.12.): Leiste ohne Seitwaerts-Ueberlauf, kein abgeschnittener Text, keine ueberlappenden Knoepfe, Hoehe der Rating-Leiste.
  const lei = document.querySelector(".oly-arena-buehne-leiste"), rat = document.querySelector(".oly-hud-erlebnis .rating");
  const leiAbg = [], leiKn = lei ? Array.from(lei.querySelectorAll("button,.oly-regie-schritt,.oly-regie-du,.oly-regie-ort")).filter(sichtbar) : [];
  if (lei) for (const e of lei.querySelectorAll("*")) { if (e.children.length === 0 && sichtbar(e) && e.scrollWidth > e.clientWidth + 2 && e.textContent.trim().length > 2) leiAbg.push(e.textContent.trim().slice(0, 30)); }
  const leiUeb = [];
  for (let i = 0; i < leiKn.length; i += 1) for (let j = i + 1; j < leiKn.length; j += 1) { const a = leiKn[i].getBoundingClientRect(), b = leiKn[j].getBoundingClientRect(); if (!leiKn[i].contains(leiKn[j]) && !leiKn[j].contains(leiKn[i]) && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) leiUeb.push((leiKn[i].textContent || "").trim().slice(0, 14) + "x" + (leiKn[j].textContent || "").trim().slice(0, 14)); }
  const ratAbg = rat ? Array.from(rat.querySelectorAll("b,em,strong")).filter((e) => sichtbar(e) && e.scrollWidth > e.clientWidth + 2).map((e) => e.textContent.trim()) : [];
  const steuer = lei ? Array.from(lei.querySelectorAll("#play,#spd,#ton,#finaleschalter,#mdffaStart,[data-hud-erlebnis-knopf]")).filter(sichtbar).map((e) => e.id || e.getAttribute("data-hud-erlebnis-knopf")) : [];
  // Feste Knoepfe und Anzeigen im Kopfbereich (02.01.): Rechteck je Kennung, damit man Verschiebungen zwischen Disziplinen messen kann.
  const fest = {};
  for (const e of document.querySelectorAll("[data-testid],button,#play,#spd")) {
    if (!sichtbar(e)) continue;
    const b = e.getBoundingClientRect();
    if (b.top > 150 || b.height > 200) continue;
    const k = e.getAttribute("data-testid") || e.getAttribute("data-hud-erlebnis-knopf") || e.id || (e.textContent || "").trim().slice(0, 24);
    if (k && !fest[k]) fest[k] = r(e);
  }
  return { fest, leiste: lei ? [lei.scrollWidth, lei.clientWidth, r(lei)] : null, leisteAbg: leiAbg, leisteUeber: leiUeb, rating: r(rat), ratingAbg: ratAbg, steuer, bedienUnten: !!document.querySelector(".oly-arena-buehne .arenaraum > .ctrl, .oly-arena-buehne .mdffa-leinwand > .mdffa-ctrl"), vw, vh, scroll: [document.scrollingElement.scrollWidth, document.scrollingElement.scrollHeight],
    cv: r(cv), cvAnteil: cv ? [+(cv.getBoundingClientRect().width / vw).toFixed(2), +(cv.getBoundingClientRect().height / vh).toFixed(2)] : null,
    mdKinder, mdCv: (() => { const c = document.querySelector("#mdffaCv"); if (!c) return null; const st = getComputedStyle(c); return [r(c), st.aspectRatio, st.width, st.height, st.objectFit]; })(), fortsetzung: r(document.querySelector(".oly-arena-fortsetzung")), hud: r(hud), tafeln,
    fullscreen: !!document.fullscreenElement, fsEnthaelt: !!document.fullscreenElement && !!hud && document.fullscreenElement.contains(hud) && !!document.querySelector(".ctrl,.mdffa-ctrl") && document.fullscreenElement.contains(document.querySelector(".ctrl,.mdffa-ctrl")), aus, abgeschnitten, doppelteKnoepfe: dupl,
    leisten: Array.from(document.querySelectorAll(".ctrl,.mdffa-ctrl,.bed")).filter(sichtbar).length,
    karten: document.querySelectorAll(".oly-hud-erlebnis .sk").length, blatt: (document.querySelector(".oly-hud-erlebnis .bogen") || {}).dataset ? document.querySelector(".oly-hud-erlebnis .bogen").dataset.blatt : null,
    play: (document.querySelector("#play") || document.querySelector("#mdffaStart") || {}).textContent || null,
    disc: h ? h.disc : null, stand: h ? h.stand : null, fortschritt: h ? h.fortschritt : null };
})()`;

async function main() {
  const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu"] });
  try {
    for (const d of DISZ) {
      console.log(`=== ${d}: Vorbereitung`);
      // Nach einem Quick-Sim-Ende bucht der Server noch einen Moment im Hintergrund; ein zu frueher Reset wird ueberschrieben
      // („kein_snapshot“). Dann warten und neu vorbereiten.
      let ok = false;
      for (let versuch = 0; versuch < 4 && !ok; versuch += 1) {
        const p = spawnSync("npx", ["tsx", "scripts/arena-alle-disziplinen-vorbereiten.ts", SAVE, TEAM, d], {
          cwd: W, encoding: "utf8", timeout: 900_000,
          env: { ...process.env, OLY_APP_SQLITE_PATH: SQLITE, OLY_AUTO_EXPORT_SAVES: "0", OLY_AUTO_EXPORT_PUSH: "0" },
        });
        const letzte = (p.stdout + p.stderr).trim().split("\n").slice(-1)[0];
        console.log(letzte);
        ok = p.status === 0 && /status=ready/.test(letzte);
        if (!ok) await new Promise((r) => setTimeout(r, 30_000));
      }
      if (!ok) { console.log("Vorbereitung gescheitert"); continue; }
      const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, colorScheme: "dark" });
      // HUD-Groesse fuer Sichtungsbilder (Chris 16.12.: 80 %), AHD_HUDSKALA=<Prozent>.
      if (process.env.AHD_HUDSKALA) await ctx.addInitScript((w) => { try { localStorage.setItem("oly.arena-hud.groesse.user_local", w); } catch {} }, process.env.AHD_HUDSKALA);
      const page = await ctx.newPage();
      const fehler = [];
      page.on("pageerror", (e) => fehler.push("pageerror: " + e.message.slice(0, 200) + " | " + String(e.stack || "").split("\n").slice(1, 4).join(" <- ").slice(0, 400)));
      page.on("response", (r) => { if (r.status() === 404) fehler.push("404: " + r.url().slice(0, 160)); });
      page.on("console", (m) => { if (m.type() === "error") fehler.push("console: " + m.text().slice(0, 200)); });
      const messe = async (name, extra = {}) => {
        await page.mouse.move(2, 2);
        const datei = path.join(OUT, `${PRAEFIX}${d}-${name}.png`);
        await page.screenshot({ path: datei });
        const m = await page.evaluate(MASSE).catch((e) => ({ fehler: String(e).slice(0, 120) }));
        appendFileSync(LOG, JSON.stringify({ d, name, ...extra, ...m }) + "\n");
        console.log(`  [${new Date().toISOString().slice(11,19)}] ${name}: cv=${JSON.stringify(m.cv)} anteil=${JSON.stringify(m.cvAnteil)} aus=${(m.aus || []).length} abg=${(m.abgeschnitten || []).length} dupl=${(m.doppelteKnoepfe || []).length} leisten=${m.leisten} karten=${m.karten} fs=${m.fullscreen} play=${m.play}`);
        return m;
      };
      const url = `http://localhost:${PORT}/foundation?view=matchday-arena&team=${TEAM}&saveId=${SAVE}`;
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 600_000 }).catch(async () => page.goto(url, { waitUntil: "domcontentloaded", timeout: 600_000 }));
      for (const n of [/^Erledigt$/, /^Später$/, /^Verstanden$/]) { const b = page.getByRole("button", { name: n }); if (await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => undefined); }
      const zur = page.getByText(/Zur Battle Arena/).first();
      await zur.waitFor({ state: "visible", timeout: 120_000 }).catch(() => console.log("  kein 'Zur Battle Arena'"));
      await zur.click().catch(() => undefined);
      const st = page.getByTestId("arena-vorstellung-start");
      await st.waitFor({ state: "visible", timeout: 240_000 }).catch(() => console.log("  keine Vorstellung"));
      await page.waitForTimeout(1500);
      await messe("a-vorstellung");
      for (const [w, h] of VPS.slice(1)) {
        await page.setViewportSize({ width: w, height: h });
        await page.waitForTimeout(1200);
        await messe(`a-vorstellung-${w}`);
        await page.setViewportSize({ width: 1920, height: 1080 });
        await page.waitForTimeout(800);
      }
      await st.click().catch(() => undefined);
      await page.waitForTimeout(2500);
      await page.evaluate(() => {
        // Mini-DM hat eigene Knoepfe. Das dort versteckte #play darf NICHT gedrueckt werden (kein Mensch kommt daran): es startet die
        // verdeckte Zwei-Seiten-Partie mit, die nach gut einer Minute den Endstand ueber die laufende Rundenshow legt.
        const md = document.getElementById("minidmffa");
        const mini = !!md && !md.hidden;
        const spd = document.getElementById(mini ? "mdffaSpeedBtn" : "spd");
        for (let i = 0; i < 3 && spd && !/4/.test(spd.textContent || ""); i += 1) spd.click();
        const play = document.getElementById(mini ? "mdffaStart" : "play");
        if (play && !/Pause/i.test(play.textContent || "")) play.click();
      });
      if (SCHRITTE.has("pause")) {
        await page.waitForTimeout(3500);
        const vor = await page.evaluate(`(() => ({ t: (document.querySelector("#mdffaCv:not([hidden])") && document.querySelector(".minidmffa") && document.querySelector(".minidmffa").offsetParent ? document.getElementById("mdffaStart") : document.getElementById("play")||{}).textContent||"", f: window.__arena && window.__arena.hudErlebnis ? window.__arena.hudErlebnis().fortschritt : null }))()`);
        await page.keyboard.press(" ");
        await page.waitForTimeout(900);
        const a = await page.evaluate(`(() => window.__arena && window.__arena.hudErlebnis ? window.__arena.hudErlebnis().fortschritt : null)()`);
        await page.waitForTimeout(1500);
        const b = await page.evaluate(`(() => window.__arena && window.__arena.hudErlebnis ? window.__arena.hudErlebnis().fortschritt : null)()`);
        const nach = await page.evaluate(`(() => (document.querySelector(".minidmffa") && document.querySelector(".minidmffa").offsetParent ? document.getElementById("mdffaStart") : document.getElementById("play")||{}).textContent||"")()`);
        console.log(`  pause: Knopf "${String(vor.t).trim()}" -> "${String(nach).trim()}", Fortschritt ${a} -> ${b} (steht = ${a === b})`);
        appendFileSync(LOG, JSON.stringify({ d, name: "pause", vor, nach, fortschrittA: a, fortschrittB: b, steht: a === b }) + "\n");
        await page.keyboard.press(" ");
        await page.waitForTimeout(600);
      }

      if (SCHRITTE.has("lauf")) {
        await page.waitForTimeout(5000);
        await messe("b-lauf-1920");
        for (const [w, h] of VPS.slice(1)) {
          await page.setViewportSize({ width: w, height: h });
          await page.waitForTimeout(1500);
          await messe(`b-lauf-${w}`);
        }
        await page.setViewportSize({ width: 1920, height: 1080 });
        await page.waitForTimeout(1200);
      }
      if (SCHRITTE.has("karten")) {
        await page.keyboard.press("s");
        await page.waitForTimeout(500);
        await messe("c-ohnekarten-1920");
        await page.keyboard.press("s");
        await page.waitForTimeout(400);
      }
      if (SCHRITTE.has("voll")) {
        await page.keyboard.press("f");
        await page.waitForTimeout(1200);
        const m = await messe("d-vollbild-1920");
        if (m.fullscreen) await page.keyboard.press("f"); else await page.keyboard.press("Escape");
        await page.waitForTimeout(800);
      }
      if (SCHRITTE.has("tab")) {
        await page.keyboard.down("Tab");
        await page.waitForTimeout(500);
        await messe("e-tab-1920");
        await page.keyboard.up("Tab");
        await page.waitForTimeout(400);
        await messe("e-tab-losgelassen-1920");
      }
      if (SCHRITTE.has("hilfe")) {
        await page.keyboard.press("Shift+Slash");
        await page.waitForTimeout(500);
        const sichtbar = await page.getByTestId("arena-hud-hilfe").isVisible().catch(() => false);
        await messe("h-hilfe-1920", { hilfeSichtbar: sichtbar });
        await page.keyboard.press("Shift+Slash");
        await page.waitForTimeout(300);
      }
      if (SCHRITTE.has("ende")) {
        await page.getByTestId("oly-arena-buehne-quicksim").click().catch(() => console.log("  kein Quick-Sim-Knopf"));
        await page.locator('[data-testid^="arena-spielende"], [data-testid^="oly-arena-spielende"]').first().waitFor({ state: "visible", timeout: 120_000 }).catch(() => console.log("  kein Spielende"));
        await page.waitForTimeout(2500);
        await messe("f-ende-1920");
        await page.keyboard.press("3");
        await page.waitForTimeout(600);
        await messe("g-ende-leistung-1920");
        await page.keyboard.press("3");
        for (const [w, h] of VPS.slice(1)) {
          await page.setViewportSize({ width: w, height: h });
          await page.waitForTimeout(1500);
          await messe(`f-ende-${w}`);
        }
      }
      if (fehler.length) { console.log("  Fehler:", JSON.stringify(fehler.slice(0, 5))); appendFileSync(LOG, JSON.stringify({ d, name: "fehler", fehler: fehler.slice(0, 8) }) + "\n"); }
      await ctx.close();
      await new Promise((r) => setTimeout(r, 15_000));
    }
  } finally {
    await browser.close();
  }
}
void main();
