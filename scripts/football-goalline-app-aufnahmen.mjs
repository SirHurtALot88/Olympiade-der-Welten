// SICHTPRUEFUNG FOOTBALL GOAL-LINE-STAND IN DER ECHTEN APP (30.11., docs/design/football-goalline-bau-30-11.md Abschnitt 7).
// Spielplan (Saison-Leiste, Disziplinen-Tabelle), Einsatzliste, Arena (Vorstellung, Lauf, Tab, Vollbild, Pause, Hilfe, Endstand) bei
// 1920x1080 und 2560x1440 (und 1710x1112) auf einer SPIELSTAND-KOPIE, deren aktueller Spieltag ein Goal-Line-Spiel enthaelt und
// gebucht ist (scripts/format-varianten-sicht-vorbereiten.ts).
//   FG_SAVE=<saveId> FG_TEAM=<teamId> FG_PORT=3291 flock /tmp/oly-aufnahme.lock node scripts/football-goalline-app-aufnahmen.mjs <ausgabeOrdner> [schritte]
// schritte (Komma): spielplan,disziplinen,einsatzliste,arena  (Standard: alle)
import { chromium } from "playwright";
import { existsSync, mkdirSync, appendFileSync } from "node:fs";
import path from "node:path";

const PORT = process.env.FG_PORT || "3291";
const SAVE = process.env.FG_SAVE;
const TEAM = process.env.FG_TEAM || "A-A";
const TAG = process.env.FG_TAG || "18";
if (!SAVE) throw new Error("FG_SAVE fehlt");
const OUT = path.resolve(process.argv[2] || "docs/design/football-goalline-bau-30-11");
const SCHRITTE = new Set((process.argv[3] || "spielplan,disziplinen,einsatzliste,arena").split(","));
const VPS = (process.env.FG_VPS || "1920x1080,2560x1440").split(",").map((x) => x.split("x").map(Number));
const LOG = path.join(OUT, "app-masse.jsonl");
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);
const basis = `http://localhost:${PORT}/foundation`;
const url = (view) => `${basis}?view=${view}&team=${TEAM}&saveId=${SAVE}`;

const MASSE = `(() => {
  const r = (e) => { const b = e.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; };
  const sichtbar = (e) => e && e.offsetParent !== null;
  const cv = document.querySelector("#cv") || document.querySelector("canvas");
  const aus = Array.from(document.querySelectorAll(".oly-hud-erlebnis *, .ctrl *")).filter((e) => { if (!sichtbar(e)) return false; const b = e.getBoundingClientRect(); return b.width > 0 && (b.right > innerWidth + 1 || b.bottom > innerHeight + 1 || b.left < -1); }).length;
  const abg = Array.from(document.querySelectorAll(".oly-hud-erlebnis *, .ctrl *, [data-testid^='spielplan'], [data-testid^='elm-format']")).filter((e) => sichtbar(e) && e.children.length === 0 && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflow !== "visible").map((e) => (e.textContent || "").trim().slice(0, 40));
  const h = window.__arena && window.__arena.hudErlebnis ? window.__arena.hudErlebnis() : null;
  return {
    fullscreen: !!document.fullscreenElement,
    scroll: [document.scrollingElement.scrollWidth, document.scrollingElement.scrollHeight, innerWidth, innerHeight],
    cv: cv ? r(cv) : null, ausserhalb: aus, abgeschnitten: abg.slice(0, 6),
    marken: Array.from(document.querySelectorAll('[data-testid^="spielplan-slot-name"],[data-testid^="elm-format-"],[data-testid="spielplan-slot-format"],[data-testid$="-format"]')).map((e) => e.textContent.trim()).slice(0, 12),
    knoepfe: Array.from(document.querySelectorAll("button")).filter(sichtbar).map((b) => (b.textContent || "").replace(/\\s+/g, " ").trim().slice(0, 30)).filter(Boolean).slice(0, 16),
    kopf: (document.querySelector("[data-testid=oly-arena-spieltag] h3") || {}).textContent || null,
    disc: h ? h.disc : null, fortschritt: h ? h.fortschritt : null, footballFormat: h ? h.footballFormat : null, goalline: h ? h.goalline : null,
    stand: h ? h.stand : null,
  };
})()`;

async function weg(page) {
  for (const n of [/^Erledigt$/, /^Später$/, /^Verstanden$/, /^Schließen$/]) {
    const b = page.getByRole("button", { name: n });
    if (await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => undefined);
  }
}

async function main() {
  const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu"] });
  try {
    for (const [w, h] of VPS) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, colorScheme: "dark" });
      const page = await ctx.newPage();
      const fehler = [];
      page.on("pageerror", (e) => fehler.push("pageerror: " + e.message.slice(0, 200)));
      page.on("console", (m) => { if (m.type() === "error") fehler.push("console: " + m.text().slice(0, 160)); });
      const bild = async (name, extra = {}) => {
        const m = await page.evaluate(MASSE).catch((e) => ({ fehler: String(e).slice(0, 100) }));
        await page.mouse.move(2, 2);
        await page.screenshot({ path: path.join(OUT, `app-${name}-${w}.png`) });
        appendFileSync(LOG, JSON.stringify({ name, w, ...extra, ...m }) + "\n");
        console.log(`app-${name}-${w}`, JSON.stringify({ ...extra, scroll: m.scroll, cv: m.cv, aus: m.ausserhalb, abg: m.abgeschnitten, kopf: m.kopf, disc: m.disc, ff: m.footballFormat, fort: m.fortschritt, marken: m.marken }));
        return m;
      };
      if (SCHRITTE.has("spielplan")) {
        await page.goto(url("diszis"), { waitUntil: "domcontentloaded", timeout: 600_000 });
        await weg(page);
        await page.getByTestId("spielplan-tag-1").first().waitFor({ state: "visible", timeout: 300_000 });
        await page.waitForTimeout(2500);
        await page.getByTestId(`spielplan-tag-${TAG}`).first().click().catch(() => undefined);
        await page.waitForTimeout(1200);
        await bild("01-spielplan-saison");
      }
      if (SCHRITTE.has("disziplinen")) {
        if (!SCHRITTE.has("spielplan")) { await page.goto(url("diszis"), { waitUntil: "domcontentloaded", timeout: 600_000 }); await weg(page); }
        await page.getByTestId("spielplan-ansicht-disziplinen").click().catch(() => console.log("  kein Disziplinen-Reiter"));
        await page.waitForTimeout(2000);
        await bild("02-spielplan-disziplinen");
      }
      if (SCHRITTE.has("einsatzliste")) {
        await page.goto(url("lineup"), { waitUntil: "domcontentloaded", timeout: 600_000 });
        await weg(page);
        await page.locator('[data-testid^="elm-format-"]').first().waitFor({ state: "visible", timeout: 300_000 }).catch(() => console.log("  keine Formatmarke in der Einsatzliste"));
        await page.waitForTimeout(2500);
        await bild("03-einsatzliste");
      }
      if (SCHRITTE.has("arena")) {
        await page.goto(url("matchday-arena"), { waitUntil: "domcontentloaded", timeout: 600_000 });
        await weg(page);
        const zur = page.getByText(/Zur Battle Arena/).first();
        await zur.waitFor({ state: "visible", timeout: 120_000 }).catch(() => console.log("  kein 'Zur Battle Arena'"));
        await zur.click().catch(() => undefined);
        const st = page.getByTestId("arena-vorstellung-start");
        await st.waitFor({ state: "visible", timeout: 240_000 }).catch(() => console.log("  keine Vorstellung"));
        await page.waitForTimeout(1500);
        let m = await bild("04a-arena-erste-disziplin");
        // Ist die erste Disziplin nicht Football, wird sie ueber den Quick-Sim-Knopf beendet; danach kommt Football.
        for (let runde = 0; runde < 3 && !/football/.test(String(m.disc ?? m.kopf ?? "")) && !/Football/i.test(String(m.kopf ?? "")); runde += 1) {
          await st.click().catch(() => undefined);
          await page.waitForTimeout(2000);
          await page.getByTestId("oly-arena-buehne-quicksim").click().catch(() => console.log("  kein Quick-Sim-Knopf (erste Disziplin)"));
          await page.getByText(/Spiel zu Ende|Endstand/).first().waitFor({ state: "visible", timeout: 240_000 }).catch(() => console.log("  kein Ende der ersten Disziplin"));
          await page.waitForTimeout(2500);
          await bild(`04b-arena-erste-disziplin-ende-${runde}`);
          const weiter = page.getByRole("button", { name: /Nächste|Weiter|Football|Disziplin/i }).first();
          console.log("  weiter-Knopf sichtbar:", await weiter.isVisible().catch(() => false));
          await weiter.click().catch(() => undefined);
          await page.waitForTimeout(4000);
          await st.waitFor({ state: "visible", timeout: 60_000 }).catch(() => undefined);
          m = await page.evaluate(MASSE).catch(() => ({}));
          console.log("  nach Weiter:", JSON.stringify({ kopf: m.kopf, disc: m.disc, knoepfe: m.knoepfe }));
        }
        await bild("04c-arena-football-vorstellung");
        await st.click().catch(() => undefined);
        await page.waitForTimeout(2500);
        await page.evaluate(() => {
          const spd = document.getElementById("spd");
          for (let i = 0; i < 3 && spd && !/4/.test(spd.textContent || ""); i += 1) spd.click();
          const play = document.getElementById("play");
          if (play && !/Pause/i.test(play.textContent || "")) play.click();
        });
        await page.waitForTimeout(5000);
        await bild("05-arena-lauf-a");
        await page.waitForTimeout(6000);
        await bild("05-arena-lauf-b");
        // Pause mit der Leertaste: der Fortschritt steht.
        const f1 = await page.evaluate(`(() => window.__arena && window.__arena.hudErlebnis ? window.__arena.hudErlebnis().fortschritt : null)()`);
        await page.keyboard.press(" ");
        await page.waitForTimeout(1200);
        const f2 = await page.evaluate(`(() => window.__arena && window.__arena.hudErlebnis ? window.__arena.hudErlebnis().fortschritt : null)()`);
        await page.waitForTimeout(2000);
        const f3 = await page.evaluate(`(() => window.__arena && window.__arena.hudErlebnis ? window.__arena.hudErlebnis().fortschritt : null)()`);
        console.log(`  Leertaste: Fortschritt ${f1} -> ${f2} -> ${f3} (steht = ${f2 === f3})`);
        appendFileSync(LOG, JSON.stringify({ name: "pause", w, f1, f2, f3, steht: f2 === f3 }) + "\n");
        await bild("05b-arena-pause");
        await page.keyboard.press(" ");
        await page.waitForTimeout(1500);
        await page.keyboard.down("Tab");
        await page.waitForTimeout(600);
        await bild("06-arena-tab");
        await page.keyboard.up("Tab");
        await page.waitForTimeout(400);
        await page.keyboard.press("f");
        await page.waitForTimeout(1500);
        const mv = await bild("07-arena-vollbild");
        await page.keyboard.press(mv.fullscreen ? "f" : "Escape");
        await page.waitForTimeout(800);
        await page.keyboard.press("Shift+Slash");
        await page.waitForTimeout(500);
        await bild("08-arena-hilfe");
        await page.keyboard.press("Shift+Slash");
        await page.waitForTimeout(300);
        await page.getByTestId("oly-arena-buehne-quicksim").click().catch(() => console.log("  kein Quick-Sim-Knopf"));
        await page.getByText(/Spiel zu Ende|Endstand/).first().waitFor({ state: "visible", timeout: 240_000 }).catch(() => console.log("  kein Spielende"));
        await page.waitForTimeout(2500);
        const ende = await bild("09-arena-endstand");
        appendFileSync(LOG, JSON.stringify({ name: "endstand", w, stand: ende.stand, fortschritt: ende.fortschritt, goalline: ende.goalline }) + "\n");
      }
      if (fehler.length) { console.log("  Fehler:", JSON.stringify(fehler.slice(0, 6))); appendFileSync(LOG, JSON.stringify({ name: "fehler", w, fehler: fehler.slice(0, 8) }) + "\n"); }
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
}
void main();
