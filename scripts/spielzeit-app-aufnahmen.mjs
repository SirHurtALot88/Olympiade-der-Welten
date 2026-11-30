// BILDFOLGE UEBER EIN GANZES SPIEL IN DER ECHTEN APP (30.11., docs/design/lange-disziplinen-kuerzen-30-11.md Abschnitt 7).
// Dev-Server auf einer SPIELSTAND-KOPIE (scripts/spielzeit-app-lauf.sh), neues Spiel mit 32 KI-Teams, Spieltag per Quick-Sim bis zur Disziplin gebucht
// (OLY_PP_SKALA_LETZTER_OHNE_WECHSEL=1). Die Arena spielt das gebuchte Spiel mit Tempo 1x ab; alle 10 s ein Bild, dazu Fortschritt, Uhr und Stand.
//   SZ_SAVE=<saveId> SZ_TEAM=A-A SZ_DISC=gewichtheben SZ_PORT=3291 node scripts/spielzeit-app-aufnahmen.mjs <ausgabeOrdner>
// Ausgabe: <ausgabeOrdner>/app-<disc>-<nr>.png (1920x1080; mit SZ_GROSS=1 die letzten Bilder auch bei 2560x1440) und app-<disc>.jsonl.
import { chromium } from "playwright";
import { appendFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const PORT = process.env.SZ_PORT || "3291";
const SAVE = process.env.SZ_SAVE;
const TEAM = process.env.SZ_TEAM || "A-A";
const DISC = process.env.SZ_DISC || "gewichtheben";
if (!SAVE) throw new Error("SZ_SAVE fehlt");
const OUT = path.resolve(process.argv[2] || "docs/design/lange-disziplinen-kuerzen-30-11");
const LOG = path.join(OUT, `app-${DISC}.jsonl`);
mkdirSync(OUT, { recursive: true });
writeFileSync(LOG, "");
const fest = ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);
const url = (view) => `http://localhost:${PORT}/foundation?view=${view}&team=${TEAM}&saveId=${SAVE}`;

const LESE = `(() => {
  const a = window.__arena, h = a && a.hudErlebnis ? a.hudErlebnis() : null, s = a && a.anpfiffStatus ? a.anpfiffStatus() : null;
  const t = (id) => { const e = document.getElementById(id); return e ? (e.textContent || "").trim() : null; };
  const vp = document.getElementById("viertelpause");
  return { fortschritt: h ? h.fortschritt : null, stand: h ? h.stand : null, ticks: s ? s.ticks : null, done: s ? !!s.done : null, uhr: t("clock"), score: t("score"),
    pause: !!(vp && !vp.hidden && vp.offsetParent), scroll: [document.scrollingElement.scrollWidth, document.scrollingElement.scrollHeight, innerWidth, innerHeight] };
})()`;

async function weg(page) {
  for (const n of [/^Erledigt$/, /^Später$/, /^Verstanden$/, /^Schließen$/]) {
    const b = page.getByRole("button", { name: n });
    if (await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => undefined);
  }
}

const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu"] });
try {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, colorScheme: "dark" });
  const page = await ctx.newPage();
  page.setDefaultTimeout(240_000);
  await page.goto(url("matchday-arena"), { waitUntil: "domcontentloaded", timeout: 600_000 });
  await weg(page);
  const zur = page.getByText(/Zur Arena|Zur Battle Arena/i).first();
  await zur.waitFor({ state: "visible", timeout: 180_000 }).catch(() => console.log("kein 'Zur Battle Arena'"));
  await zur.click().catch(() => undefined);
  const st = page.getByTestId("arena-vorstellung-start");
  await st.waitFor({ state: "visible", timeout: 240_000 }).catch(() => console.log("keine Vorstellung"));
  // Disziplin waehlen (Auswahl im Arena-Kopf), falls der Spieltag zwei hat.
  const sel = page.getByTestId("arena-discipline-select");
  if (await sel.isVisible().catch(() => false)) {
    await sel.selectOption(DISC).catch(async () => { await sel.selectOption({ index: Number(process.env.SZ_INDEX || 0) }).catch(() => console.log("Auswahl gescheitert")); });
    await page.waitForTimeout(3000);
    await st.waitFor({ state: "visible", timeout: 120_000 }).catch(() => console.log("keine Vorstellung nach Auswahl"));
  }
  await st.click().catch(() => undefined);
  await page.waitForTimeout(2500);
  // Tempo 1x, Spiel starten.
  await page.evaluate(() => {
    const spd = document.getElementById("spd");
    for (let i = 0; i < 4 && spd && !/1/.test((spd.textContent || "").replace(/\s/g, "").slice(-3)); i += 1) spd.click();
    const play = document.getElementById("play");
    if (play && !/Pause/i.test(play.textContent || "")) play.click();
  });
  const t0 = Date.now();
  let nr = 0, ende = null;
  while (Date.now() - t0 < 14 * 60_000) {
    await page.waitForTimeout(10_000);
    const m = await page.evaluate(LESE).catch((e) => ({ fehler: String(e).slice(0, 80) }));
    nr += 1;
    await page.mouse.move(2, 2);
    await page.screenshot({ path: path.join(OUT, `app-${DISC}-${String(nr).padStart(2, "0")}.png`), timeout: 240_000 });
    appendFileSync(LOG, JSON.stringify({ nr, t: Math.round((Date.now() - t0) / 1000), ...m }) + "\n");
    console.log(nr, JSON.stringify({ f: m.fortschritt, uhr: m.uhr, score: m.score, stand: m.stand, done: m.done, pause: m.pause }));
    if (m.done || (typeof m.fortschritt === "number" && m.fortschritt >= 1)) { ende = Math.round((Date.now() - t0) / 1000); break; }
  }
  appendFileSync(LOG, JSON.stringify({ name: "ende", dauerS: ende }) + "\n");
  console.log("Spieldauer in der App (Wand, Tempo 1x, ohne Vorstellung):", ende, "s");
  if (process.env.SZ_GROSS === "1") {
    await ctx.close();
    const ctx2 = await browser.newContext({ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 1, colorScheme: "dark" });
    const p2 = await ctx2.newPage();
    p2.setDefaultTimeout(240_000);
    await p2.goto(url("matchday-arena"), { waitUntil: "domcontentloaded", timeout: 600_000 });
    await weg(p2);
    await p2.getByText(/Zur Arena|Zur Battle Arena/i).first().click().catch(() => undefined);
    await p2.getByTestId("arena-vorstellung-start").click().catch(() => undefined);
    await p2.waitForTimeout(15_000);
    await p2.screenshot({ path: path.join(OUT, `app-${DISC}-2560.png`), timeout: 240_000 });
  }
} finally {
  await browser.close();
}
