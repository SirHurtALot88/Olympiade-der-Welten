// Pruefung der Arena-PAUSEN in der ECHTEN App (30.11., docs/design/arena-pausen-30-11.md).
// Zwei Arten von Pause, je Disziplin:
//   1. Leertaste: Spiel steht (Leinwand pixelgleich, Fortschritt/Uhr unveraendert), zweiter Druck setzt fort. Varianten: Fokus auf
//      dem Spiel (Standard), Fokus auf einem ANDEREN Knopf (Tempo), Vollbild.
//   2. Spielpause (Viertel/Drittel/Halbzeit) in Basketball, Hockey, Football: Tafel erscheint, das Spiel steht, danach geht es weiter.
//
// Voraussetzung wie scripts/arena-alle-disziplinen-aufnahmen.mjs (Dev-Server auf der SPIELSTAND-KOPIE, Port AHD_PORT):
//   AHD_SQLITE=<kopie> AHD_BASIS=<basis> flock /tmp/oly-aufnahme.lock node scripts/pruefe-arena-pausen.mjs <ausgabeOrdner> [disziplin,...] [schritte]
// schritte (Komma): leer,knopf,voll,spielpause  (Standard: leer,knopf,spielpause; voll nur auf Wunsch oder fuer die Stichproben)
import { chromium } from "playwright";
import sharp from "sharp";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, appendFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const W = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = process.env.AHD_PORT || "3217";
const SAVE = process.env.AHD_SAVE || "new-game-1795092009146-liasqn";
const TEAM = process.env.AHD_TEAM || "N-N";
const SQLITE = process.env.AHD_SQLITE || process.env.OLY_APP_SQLITE_PATH;
if (!SQLITE) throw new Error("AHD_SQLITE (Spielstand-KOPIE) fehlt");
const OUT = path.resolve(process.argv[2] || "docs/design/arena-pausen-30-11");
const ALLE = ["hockey", "basketball", "football", "tdm", "battlefield", "mini-dm", "tennis", "fechten", "breaking", "gewichtheben", "showcase", "wettessen", "speed-schach", "eiskunstlauf", "time-trial", "staffel", "spurt", "takeshis-castle", "climbing", "i-spy"];
const DISZ = process.argv[3] && process.argv[3] !== "alle" ? process.argv[3].split(",") : ALLE;
const SCHRITTE = new Set((process.argv[4] || "leer,knopf,spielpause").split(","));
const PRAEFIX = process.env.AHD_PRAEFIX || "";
const SPIELPAUSE = new Set(["basketball", "hockey", "football"]);
const VOLL_STICHPROBE = new Set(["basketball", "mini-dm", "spurt", "hockey"]);
mkdirSync(OUT, { recursive: true });
const LOG = path.join(OUT, `${PRAEFIX}pausen.jsonl`);
const fest = ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);

const LESE = `(() => {
  const a = window.__arena;
  const h = a && a.hudErlebnis ? a.hudErlebnis() : null;
  const txt = (id) => { const e = document.getElementById(id); return e ? (e.textContent || "").trim() : null; };
  const vp = document.getElementById("viertelpause");
  const md = document.querySelector(".minidmffa") && document.querySelector(".minidmffa").offsetParent;
  const play = (md ? document.getElementById("mdffaStart") : document.getElementById("play")) || {};
  return { f: h ? h.fortschritt : null, uhr: txt("clock"), score: txt("score"), play: (play.textContent || "").trim(),
    vp: !!(vp && !vp.hidden), vpTitel: vp ? txt("vpTitel") : null, vpSub: vp ? txt("vpUntertitel") : null, vpZahl: vp ? txt("vpCountdown") : null,
    ticker: (document.querySelector("#feed, #mdffaTicker, #protokoll") || { children: [] }).children.length };
})()`;

async function roh(buf) {
  const r = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return r;
}
// Anteil der Pixel, die sich merklich unterscheiden.
async function diff(a, b) {
  const x = await roh(a), y = await roh(b);
  if (x.info.width !== y.info.width || x.info.height !== y.info.height) return 1;
  let n = 0;
  const px = x.info.width * x.info.height;
  for (let i = 0; i < px; i += 1) {
    const o = i * 4;
    if (Math.abs(x.data[o] - y.data[o]) + Math.abs(x.data[o + 1] - y.data[o + 1]) + Math.abs(x.data[o + 2] - y.data[o + 2]) > 36) n += 1;
  }
  return n / px;
}

async function main() {
  const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu"] });
  const tabelle = [];
  try {
    for (const d of DISZ) {
      console.log(`=== ${d}: Vorbereitung`);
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
      const page = await ctx.newPage();
      const fehler = [];
      page.on("pageerror", (e) => fehler.push("pageerror: " + e.message.slice(0, 200)));
      const lese = () => page.evaluate(LESE);
      const leinwand = () => page.locator("#mdffaCv:visible, #cv:visible").first();
      const knipse = async (name) => {
        await page.mouse.move(2, 2);
        const buf = await leinwand().screenshot().catch(() => page.screenshot());
        if (name) writeFileSync(path.join(OUT, `${PRAEFIX}${d}-${name}.png`), buf);
        return buf;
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
      await st.click().catch(() => undefined);
      await page.waitForTimeout(2500);
      await page.evaluate((schnell) => {
        const spd = document.getElementById("spd") || document.getElementById("mdffaSpeedBtn");
        for (let i = 0; schnell && i < 3 && spd && !/4|2/.test(spd.textContent || ""); i += 1) spd.click();
        const md = document.querySelector(".minidmffa") && document.querySelector(".minidmffa").offsetParent;
        const play = md ? document.getElementById("mdffaStart") : document.getElementById("play") || document.getElementById("mdffaStart");
        if (play && !/Pause/i.test(play.textContent || "")) play.click();
      }, process.env.AHD_TEMPO !== "1"); // AHD_TEMPO=1: Tempo 1x lassen (kurze Spiele wie TDM wuerden bei 4x vor dem Test enden)
      await page.waitForTimeout(3500);

      const zeile = { disziplin: d, haelt: null, setztFort: null, knopfHaelt: null, knopfFort: null, vollHaelt: null, vollFort: null, spielpause: SPIELPAUSE.has(d) ? null : "entfaellt", notiz: [] };
      // Eine Runde "anhalten und fortsetzen" ab dem aktuellen Zustand. `taste` loest die Pause aus (Standard: Leertaste).
      const runde = async (name, vorher) => {
        const v1 = await lese();
        await page.waitForTimeout(1200);
        const v2 = await lese();
        const lief = v1.f !== v2.f || v1.uhr !== v2.uhr || v1.ticker !== v2.ticker || v1.score !== v2.score;
        const l1 = await knipse();
        await page.waitForTimeout(500);
        const bildLief = (await diff(l1, await knipse())) > 0.0008;
        if (vorher) await vorher();
        await page.keyboard.press(" ");
        await page.waitForTimeout(3000);
        const a = await lese();
        const bildA = await knipse(`${name}-a`);
        await page.waitForTimeout(2000);
        const b = await lese();
        const bildB = await knipse(`${name}-b`);
        const dif = await diff(bildA, bildB);
        const haelt = a.f === b.f && a.uhr === b.uhr && a.score === b.score && a.ticker === b.ticker && dif < 0.0015;
        await page.keyboard.press(" ");
        await page.waitForTimeout(2500);
        const c = await lese();
        const bildC = await knipse(`${name}-c`);
        const difC = await diff(bildB, bildC);
        const fort = c.f !== b.f || c.uhr !== b.uhr || c.ticker !== b.ticker || difC > 0.0008;
        const eintrag = { d, name, lieflVorher: lief || bildLief, v1, v2, a, b, c, diffAB: +dif.toFixed(5), diffBC: +difC.toFixed(5), haelt, fort, playNachPause: b.play, playNachFort: c.play };
        appendFileSync(LOG, JSON.stringify(eintrag) + "\n");
        console.log(`  ${name}: lief vorher=${lief || bildLief} haelt=${haelt} (diff ${dif.toFixed(5)}, f ${a.f}->${b.f}, uhr ${a.uhr}->${b.uhr}) setzt fort=${fort} (diff ${difC.toFixed(5)}, play "${b.play}" -> "${c.play}")`);
        if (!(lief || bildLief)) zeile.notiz.push(`${name}: Spiel lief vorher nicht (ungueltiger Versuch)`);
        return { haelt, fort };
      };

      if (SCHRITTE.has("leer")) {
        const r = await runde("leertaste", null);
        zeile.haelt = r.haelt; zeile.setztFort = r.fort;
      }
      if (SCHRITTE.has("knopf")) {
        // Fokus auf einem anderen Knopf (Tempo): Leertaste darf nicht dessen Klick ausloesen, sondern pausiert.
        const r = await runde("leertaste-knopffokus", async () => {
          const ok = await page.evaluate(() => {
            const sichtbar = (e) => { const b = e.getBoundingClientRect(); return b.width > 1 && b.height > 1 && getComputedStyle(e).visibility !== "hidden"; };
            const alle = Array.from(document.querySelectorAll("button")).filter(sichtbar);
            const k = alle.find((b) => /Tempo|^\s*\d\s*[×x]/.test(b.textContent || "") && b.id !== "play") || alle.find((b) => b.id === "spd" || b.id === "mdffaSpeedBtn") || alle.find((b) => /Tasten|Spieler|Stand/.test(b.textContent || ""));
            if (!k) return false;
            k.focus();
            return document.activeElement === k;
          });
          if (!ok) zeile.notiz.push("kein Tempo-Knopf fokussierbar");
        });
        zeile.knopfHaelt = r.haelt; zeile.knopfFort = r.fort;
        await page.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
      }
      if (SCHRITTE.has("voll") && VOLL_STICHPROBE.has(d)) {
        await page.keyboard.press("f");
        await page.waitForTimeout(1500);
        const istVoll = await page.evaluate(() => !!document.fullscreenElement);
        const r = await runde("leertaste-vollbild", null);
        zeile.vollHaelt = r.haelt; zeile.vollFort = r.fort;
        if (!istVoll) zeile.notiz.push("Vollbild-API in Headless nicht aktiv (Vollbildzustand nicht erreicht)");
        await page.keyboard.press("f");
        await page.waitForTimeout(800);
      }
      if (SCHRITTE.has("spielpause") && SPIELPAUSE.has(d)) {
        // Auf die Tafel warten (Tempo 4: Viertel/Drittel laufen schnell durch), dann: steht das Spiel, solange sie da ist?
        const erschienen = await page.waitForFunction(() => { const v = document.getElementById("viertelpause"); return !!(v && !v.hidden); }, null, { timeout: 240_000, polling: 40 }).then(() => true).catch(() => false);
        if (!erschienen) { zeile.spielpause = false; zeile.notiz.push("Tafel nie erschienen"); }
        else {
          const t0 = Date.now();
          const p0 = await lese();
          // Nur Lesungen im Fenster (keine Aufnahmen: ein Screenshot haelt die Bilder an, die Wandzeit der Tafel laeuft weiter).
          await page.waitForTimeout(350);
          const p1 = await lese();
          await page.waitForTimeout(500);
          const p2 = await lese();
          const fensterOk = p0.vp && p1.vp && p2.vp;
          const stand = fensterOk && p0.f === p1.f && p1.f === p2.f && p0.uhr === p1.uhr && p1.uhr === p2.uhr && p0.score === p2.score;
          const dif = 0;
          await page.screenshot({ path: path.join(OUT, `${PRAEFIX}${d}-spielpause-seite.png`) }).catch(() => undefined);
          // bis die Tafel weg ist, dann weiter?
          const weg = await page.waitForFunction(() => { const v = document.getElementById("viertelpause"); return !v || v.hidden; }, null, { timeout: 20_000, polling: 40 }).then(() => true).catch(() => false);
          const sichtMs = Date.now() - t0;
          await page.waitForTimeout(2500);
          const p3 = await lese();
          const weiter = p3.f !== p2.f || p3.uhr !== p2.uhr;
          zeile.spielpause = { tafel: `${p0.vpTitel}: ${p0.vpSub}`, spielStand: stand, tafelWeg: weg, sichtbarMs: sichtMs, spielGehtWeiter: weiter, fensterOk };
          appendFileSync(LOG, JSON.stringify({ d, name: "spielpause", p0, p1, p2, p3, ...zeile.spielpause }) + "\n");
          console.log(`  spielpause: "${p0.vpTitel}" "${p0.vpSub}" Spiel steht waehrend Tafel=${stand} (f ${p1.f}->${p2.f}, uhr ${p1.uhr}->${p2.uhr}, diff ${dif.toFixed(5)}), Tafel weg=${weg} nach ${sichtMs} ms, danach weiter=${weiter}`);
        }
      }
      tabelle.push(zeile);
      appendFileSync(LOG, JSON.stringify({ d, name: "zeile", ...zeile }) + "\n");
      if (fehler.length) console.log("  Fehler:", JSON.stringify(fehler.slice(0, 4)));
      await ctx.close();
      await new Promise((r) => setTimeout(r, 8_000));
    }
  } finally {
    await browser.close();
    console.log(JSON.stringify(tabelle, null, 1));
  }
}
void main();
