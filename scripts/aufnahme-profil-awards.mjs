// Sichtpruefung „Spielerprofil: Awards“: eigener Spieler (dazu ein Hover) und fremder Spieler, mit Scroll-/Abschneide-Messung.
// Muster: scripts/aufnahme-profil-disziplinen.mjs.
//   PA_SAVE=<saveId> PA_PORT=3297 PA_EIGEN=<spielerId> PA_EIGEN_NAME=<Name> PA_FREMD=<spielerId> PA_FREMD_NAME=<Name> \
//   flock /tmp/oly-aufnahme.lock node scripts/aufnahme-profil-awards.mjs <Zielordner>
// PA_NUR=nebel: nur der fremde Spieler; Server dafuer mit NEXT_PUBLIC_DEBUG_PLAYER_ATTRIBUTES=0 starten (sonst zeigt die Bauphase alles exakt).
// PA_PROBE=1: nur eigener Spieler, Dateinamen mit „-probe-“, dazu Blaettern zu aelteren Saisons.
import { existsSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const PORT = process.env.PA_PORT || "3297";
const SAVE = process.env.PA_SAVE;
const EIGEN = { id: process.env.PA_EIGEN, name: process.env.PA_EIGEN_NAME };
const FREMD = process.env.PA_FREMD ? { id: process.env.PA_FREMD, name: process.env.PA_FREMD_NAME } : null;
const PROBE = process.env.PA_PROBE === "1";
const OUT = path.resolve(process.argv[2] || "/tmp/profil-awards");
if (!SAVE || !EIGEN.id) throw new Error("PA_SAVE und PA_EIGEN setzen.");
mkdirSync(OUT, { recursive: true });

const fest = ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu"] });

/** Das Profil oeffnet sich nur ueber die Spielerliste: suchen, Zeile anklicken, ggf. „ganzes Profil“, dann Reiter. */
async function oeffneReiter(page, spieler) {
  await page.goto(`http://localhost:${PORT}/foundation?view=players&saveId=${SAVE}`, { waitUntil: "domcontentloaded", timeout: 600000 });
  await page.getByTestId("spieler-suche").fill(spieler.name ?? spieler.id);
  const zeile = page.locator(`[data-testid=spieler-zeile][data-player-id="${spieler.id}"]`);
  if (!(await zeile.first().waitFor({ timeout: 20000 }).then(() => true, () => false))) {
    await page.getByTestId("spieler-umfang-alle").click();
    await page.getByTestId("spieler-suche").fill(spieler.name ?? spieler.id);
    await zeile.first().waitFor();
  }
  await zeile.first().getByText(spieler.name, { exact: true }).click();
  const profil = page.getByTestId("spielerprofil-seite");
  const ganzes = page.getByTestId("spielerkurzprofil-ganzes-profil");
  await profil.or(ganzes).first().waitFor();
  if (await ganzes.isVisible()) await ganzes.click();
  await profil.waitFor();
  await page.locator(".foundation-shell-subnav").getByText("Awards", { exact: true }).click();
  await page.getByTestId("awards-tabelle").waitFor();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(2500);
}

/** Seitenscroll, inneres Scrollen und abgeschnittener Text im Reiter. */
const miss = (page) =>
  page.evaluate(() => {
    const wurzel = document.querySelector("[data-testid=spielerprofil-seite]");
    const d = document.scrollingElement;
    const sichtbar = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden";
    const kurz = (e) => `${e.tagName.toLowerCase()}.${String(e.className?.baseVal ?? e.className).split(" ")[0]} „${(e.textContent || "").trim().slice(0, 40)}“`;
    const abgeschnitten = [];
    const scroller = [];
    const aussen = [];
    for (const e of wurzel.querySelectorAll("*")) {
      if (!sichtbar(e)) continue;
      const s = getComputedStyle(e);
      const zuBreit = e.scrollWidth > e.clientWidth + 1;
      const zuHoch = e.scrollHeight > e.clientHeight + 1;
      if (s.textOverflow === "ellipsis" && e.textContent.trim()) {
        const bereich = document.createRange();
        bereich.selectNodeContents(e);
        if (bereich.getBoundingClientRect().width > e.getBoundingClientRect().width + 0.3) abgeschnitten.push(`${kurz(e)} mit Auslassungspunkten`);
      }
      if ((s.overflowX === "hidden" && zuBreit && e.textContent.trim()) || (s.overflowY === "hidden" && e.textContent.trim() && e.scrollHeight > e.clientHeight + 3)) abgeschnitten.push(`${kurz(e)} ${e.scrollWidth}/${e.clientWidth} x ${e.scrollHeight}/${e.clientHeight}`);
      if ((/auto|scroll/.test(s.overflowX) && zuBreit) || (/auto|scroll/.test(s.overflowY) && zuHoch)) scroller.push(`${kurz(e)} ${e.scrollWidth}/${e.clientWidth} x ${e.scrollHeight}/${e.clientHeight}`);
      if (!e.children.length && e.textContent.trim()) {
        const r = e.getBoundingClientRect();
        const tafel = e.closest(".spa-tafel, .spk")?.getBoundingClientRect();
        if (r.right > window.innerWidth + 1 || r.bottom > window.innerHeight + 1) aussen.push(`${kurz(e)} außerhalb Fenster`);
        else if (tafel && (r.right > tafel.right + 1 || r.bottom > tafel.bottom + 1 || r.left < tafel.left - 1)) aussen.push(`${kurz(e)} außerhalb Tafel`);
      }
    }
    const tafeln = [...wurzel.querySelectorAll(".spa-tafel")].map((t) => {
      const r = t.getBoundingClientRect();
      return `${t.getAttribute("data-testid") ?? t.className}: ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)}`;
    });
    return { seite: [d.scrollWidth, d.scrollHeight, window.innerWidth, window.innerHeight], abgeschnitten: abgeschnitten.slice(0, 15), scroller: scroller.slice(0, 8), aussen: aussen.slice(0, 15), tafeln };
  });

async function mitFenster(w, h, arbeit) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: "dark" });
  const page = await ctx.newPage();
  page.setDefaultTimeout(240000);
  const fehler = [];
  page.on("pageerror", (e) => fehler.push(String(e).slice(0, 200)));
  // Das Tutorial-Fenster verdeckt sonst die Liste; nur im Browser abschalten, der Spielstand bleibt unberuehrt.
  await page.route("**/api/team-settings/tutorial", (route) => (route.request().method() === "GET" ? route.fulfill({ json: { aktiv: false } }) : route.abort()));
  const bild = async (name, mitMaus = false) => {
    if (!mitMaus) await page.mouse.move(w - 3, h - 3);
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(OUT, `${name}-${w}.png`) });
    console.log(name, w, JSON.stringify(await miss(page)));
  };
  try {
    await arbeit(page, bild);
  } finally {
    if (fehler.length) console.log("Seitenfehler", w, fehler);
    await ctx.close();
  }
}

const p = PROBE ? "probe-" : "";
try {
  if (process.env.PA_NUR === "nebel") {
    await mitFenster(1920, 1080, async (page, bild) => {
      await oeffneReiter(page, FREMD);
      await bild("5-fremd-nebel");
      await page.getByTestId("award-schnaeppchen-jetzt").hover();
      await bild("6-fremd-nebel-hover", true);
    });
  } else {
  await mitFenster(1920, 1080, async (page, bild) => {
    await oeffneReiter(page, EIGEN);
    await bild(`1-${p}eigen`);
    if (PROBE) {
      // Hover auf eine vergangene Saison und einmal zu den aeltesten Saisons blaettern.
      await page.getByTestId("award-mvp-s8").hover();
      await bild(`2-${p}hover-saison`, true);
      const aelter = page.getByTestId("awards-aelter");
      while (await aelter.isEnabled().catch(() => false)) await aelter.click();
      await bild(`3-${p}aelteste-saisons`);
    } else {
      await page.getByTestId("award-mvp-jetzt").hover();
      await bild("2-hover", true);
      if (FREMD) {
        await oeffneReiter(page, FREMD);
        await bild("4-fremd");
      }
    }
  });
  for (const [w, h] of [[2560, 1440], [1710, 1112]]) {
    await mitFenster(w, h, async (page, bild) => {
      await oeffneReiter(page, EIGEN);
      await bild(`1-${p}eigen`);
    });
  }
  }
} finally {
  await browser.close();
}
