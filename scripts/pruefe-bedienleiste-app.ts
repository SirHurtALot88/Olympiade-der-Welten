// Pruefung Climbing + Bedienleiste in der ECHTEN App (29.11., docs/design/climbing-bedienleiste-pruefung-29-11.md).
// Voraussetzung: Produktions-Server (npm start) auf einer SQLite-KOPIE des live-save-Abbilds, ohne Login.
// Aufruf unter `flock /tmp/oly-aufnahme.lock`:
//   PRF_PORT=3231 PRF_SAVE=<id> npx tsx scripts/pruefe-bedienleiste-app.ts <ordner> <modus> <breite>x<hoehe>
// modus: climbing | leiste
import fs from "node:fs/promises";
import path from "node:path";
import { chromium, type Page } from "@playwright/test";

const BASE = `http://localhost:${process.env.PRF_PORT ?? "3231"}`;
const OUT = path.resolve(process.argv[2] ?? "docs/design/climbing-bedienleiste-pruefung-29-11");
const MODUS = process.argv[3] ?? "climbing";
const [W, H] = (process.argv[4] ?? "1920x1080").split("x").map(Number);

// Als Text, nicht als Funktion (tsx haengt sonst __name-Helfer an, die es im Browser nicht gibt).
const MESS = `(() => {
  function r(sel){const e=document.querySelector(sel);if(!e)return null;const b=e.getBoundingClientRect();return [Math.round(b.left),Math.round(b.top),Math.round(b.width),Math.round(b.height)];}
  function sichtbar(e){const b=e.getBoundingClientRect();const st=getComputedStyle(e);return b.width>0&&b.height>0&&st.visibility!=="hidden"&&st.display!=="none";}
  const a=window.__arena;
  return {cv:r("#cv"),ctrl:r(".arenaraum>.ctrl"),dock:r("#hudDock"),
    leisten:Array.from(document.querySelectorAll(".ctrl,.mdffa-ctrl,.bed,#hudBedien,.fbar")).filter(sichtbar).map(e=>(e.className||e.id)+":"+Math.round(e.getBoundingClientRect().left)+","+Math.round(e.getBoundingClientRect().top)+","+Math.round(e.getBoundingClientRect().width)+"x"+Math.round(e.getBoundingClientRect().height)),
    play:(document.getElementById("play")||{}).textContent,spd:(document.getElementById("spd")||{}).textContent,
    scroll:[document.scrollingElement.scrollWidth,document.scrollingElement.scrollHeight,innerWidth,innerHeight],
    hud:a&&a.hudErlebnis?a.hudErlebnis():null};
})()`;

async function dismiss(page: Page) {
  for (const name of [/^Erledigt$/, /^Später$/, /^Schließen$/, /^Verstanden$/]) {
    const b = page.getByRole("button", { name });
    if (await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => undefined);
  }
}

async function main() {
  await fs.mkdir(OUT, { recursive: true });
  const browser = await chromium.launch({ args: ["--disable-dev-shm-usage", "--disable-gpu"], ...(process.env.PRF_CHROMIUM ? { executablePath: process.env.PRF_CHROMIUM } : {}) });
  try {
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, colorScheme: "dark" });
    const page = await ctx.newPage();
    const fehler: string[] = [];
    page.on("pageerror", (e) => fehler.push(`pageerror: ${e.message}`));
    page.on("console", (m) => {
      if (m.type() === "error") fehler.push(`console: ${m.text().slice(0, 200)}`);
    });
    // Admin-Testmodus der Buehne (freie Disziplinwahl): Flag aus localStorage, nicht ?dev (die URL wird vom Router umgeschrieben).
    if (process.env.PRF_DEV !== "0") await page.addInitScript(() => { try { localStorage.setItem("oly-stage-dev", "1"); } catch { /* ohne */ } });
    const url = new URL("/foundation", BASE);
    url.searchParams.set("view", "matchday-arena");
    if (process.env.PRF_TEAM) url.searchParams.set("team", process.env.PRF_TEAM);
    if (process.env.PRF_SAVE) url.searchParams.set("saveId", process.env.PRF_SAVE);
    await page.goto(url.toString(), { waitUntil: "domcontentloaded", timeout: 300_000 });
    await page.waitForTimeout(4000);
    await dismiss(page);
    const zur = page.getByText(/Zur Battle Arena/).first();
    if (await zur.isVisible().catch(() => false)) await zur.click().catch(() => undefined);
    const foto = async (n: string) => {
      await page.mouse.move(W - 2, 60);
      await page.screenshot({ path: path.join(OUT, `${n}-${W}.png`) });
      console.log(`[prf] ${n} ${JSON.stringify(await page.evaluate(MESS))}`);
    };
    const select = page.getByTestId("arena-discipline-select");
    const optionen = await select.locator("option").allTextContents().catch(() => [] as string[]);
    console.log("[prf] disziplinen:", JSON.stringify(optionen));
    if (process.env.PRF_DISZ) {
      await select.selectOption({ label: process.env.PRF_DISZ }, { force: true }).catch((e) => console.log("[prf] select:", String(e).split("\n")[0]));
      await page.waitForTimeout(2500);
    }
    await foto(`${MODUS}-00-vor-start`);
    const st = page.getByTestId("arena-vorstellung-start");
    await st.waitFor({ state: "visible", timeout: Number(process.env.PRF_WARTE ?? 60_000) }).catch(() => console.log("[prf] keine Vorstellung"));
    await st.click().catch(() => undefined);
    await page.waitForTimeout(2500);
    await foto(`${MODUS}-01-nach-vorstellung`);
    if (MODUS === "climbing") {
      await page.evaluate(() => {
        const p = document.getElementById("play");
        if (p && !/Pause/i.test(p.textContent ?? "")) p.click();
      });
      for (let i = 1; i <= 40; i += 1) {
        await page.waitForTimeout(3000);
        await foto(`${MODUS}-t${String(i).padStart(2, "0")}`);
        if (await page.getByText(/Spiel zu Ende/).first().isVisible().catch(() => false)) {
          console.log("[prf] Ende erkannt");
          break;
        }
      }
    }
    console.log("[prf] Fehler:", JSON.stringify(fehler.slice(0, 8)));
    await ctx.close();
  } finally {
    await browser.close();
  }
}
void main();
