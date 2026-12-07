// Aufnahmen für docs/design/draft-ux-07-12/ (Sichtprüfung am aktuellen Spielstand, Prod-Server auf eigenem Port).
// Aufruf: flock -w 1800 /tmp/oly-aufnahme.lock timeout 1800 node scripts/aufnahme-draft-ux-07-12.mjs <url> <saveId> <teamId> <ausgabe>
import { chromium } from "playwright";
import { existsSync, mkdirSync } from "node:fs";

const [URL_BASIS, SAVE, TEAM, OUT] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu"] });
const bericht = [];
const log = (s) => { bericht.push(s); console.log(s); };

for (const [w, h] of [[1920, 1080], [2560, 1440], [1710, 1112]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => log(`[${w}] pageerror ${e.message}`));
  const tag = `${w}`;
  const snap = (n) => page.screenshot({ path: `${OUT}/${n}-${tag}.png` });
  await page.goto(`${URL_BASIS}/foundation?view=homeV2&saveId=${SAVE}&team=${TEAM}`, { waitUntil: "domcontentloaded", timeout: 300000 });
  await page.waitForSelector('[data-testid="draft-live"]', { timeout: 180000 }).catch(() => log(`[${w}] kein Draft sichtbar`));
  await page.waitForTimeout(2500);
  await snap("01-draft");
  // Danach am Zug: scrollbar
  const liste = page.locator('[data-testid="draft-danach-liste"]');
  if (await liste.count()) {
    const m = await liste.evaluate((el) => ({ sh: el.scrollHeight, ch: el.clientHeight, n: el.querySelectorAll(".nx").length }));
    log(`[${w}] Danach-Liste scrollHeight=${m.sh} clientHeight=${m.ch} Zeilen=${m.n}`);
    await liste.evaluate((el) => { el.scrollTop = el.scrollHeight; });
    await page.waitForTimeout(300);
    await snap("02-danach-gescrollt");
  }
  const seitenscroll = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, sh: document.documentElement.scrollHeight, ch: document.documentElement.clientHeight }));
  log(`[${w}] Seitenscroll ${JSON.stringify(seitenscroll)}`);
  // Filter setzen
  await page.fill('[data-testid="draft-suche"]', "a").catch(() => log(`[${w}] Suche fehlt`));
  const leistbar = page.getByRole("button", { name: /leistbar/i }).first();
  if (await leistbar.count()) await leistbar.click().catch(() => {});
  await page.waitForTimeout(400);
  const vorher = await page.locator('[data-testid="draft-suche"]').inputValue().catch(() => null);
  const anzahlVorher = await page.locator('[data-testid="draft-zeile"]').count();
  // Profil öffnen
  const link = page.locator('[data-testid="draft-zeile"] [data-testid="draft-profil-link"]').first();
  await link.click(); // wählt aus
  await link.click().catch(() => {}); // öffnet das Profil
  await page.waitForSelector('[data-testid="draft-profil"]', { timeout: 30000 }).catch(() => log(`[${w}] Profil öffnet nicht`));
  await page.waitForTimeout(2500);
  await snap("03-profil");
  await page.locator('[data-testid="draft-profil-zu"]').click().catch(() => log(`[${w}] Zurück-Knopf fehlt`));
  await page.waitForTimeout(800);
  // Profil eines eigenen Spielers mit Pixel-Figur (Mein Kader, rechts)
  const eigene = page.locator('[data-testid="mein-kader-liste"] .mkr[data-player-id]');
  for (let i = 0; i < Math.min(5, await eigene.count()); i++) {
    await eigene.nth(i).click().catch(() => {});
    await page.waitForSelector('[data-testid="draft-profil"]', { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(2200);
    const mitFigur = await page.locator('[data-testid="spielerprofil-figur-klein"]').count();
    if (mitFigur || i === 4) {
      log(`[${w}] eigenes Profil ${i}: Figur klein=${mitFigur}`);
      await snap("03b-profil-mit-figur");
      await page.locator('[data-testid="draft-profil-zu"]').click().catch(() => {});
      await page.waitForTimeout(800);
      break;
    }
    await page.locator('[data-testid="draft-profil-zu"]').click().catch(() => {});
    await page.waitForTimeout(600);
  }
  await page.waitForTimeout(1200);
  const nachher = await page.locator('[data-testid="draft-suche"]').inputValue().catch(() => null);
  const anzahlNachher = await page.locator('[data-testid="draft-zeile"]').count();
  const imDraft = await page.locator('[data-testid="draft-live"]').count();
  log(`[${w}] Filter nach Profil: Suche "${vorher}" -> "${nachher}", Zeilen ${anzahlVorher} -> ${anzahlNachher}, Draft sichtbar=${imDraft}`);
  await snap("04-zurueck-im-draft");
  // Reload: Filter gespeichert?
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-testid="draft-live"]', { timeout: 180000 }).catch(() => {});
  await page.waitForTimeout(2000);
  log(`[${w}] nach Reload Suche = "${await page.locator('[data-testid="draft-suche"]').inputValue().catch(() => null)}"`);
  // Rechte Spalte (Ausgewählt)
  await snap("05-nach-reload");
  // Liga & Ränge
  const reiterLiga = page.getByRole("button", { name: /Liga/ }).first();
  if (await reiterLiga.count()) {
    await reiterLiga.click().catch(() => {});
    await page.waitForTimeout(1500);
    await page.locator('[data-testid="draft-liga-ansicht-vergleich"]').click().catch(() => log(`[${w}] Liga-Vergleich-Knopf fehlt`));
    await page.waitForTimeout(800);
    await snap("06-draft-liga-vergleich");
  }
  // Verlassen und Transfermarkt
  await page.evaluate(() => { history.replaceState({}, ""); window.dispatchEvent(new PopStateEvent("popstate")); });
  await page.waitForTimeout(800);
  await page.locator('[data-testid="foundation-nav-marketV2"]').click({ timeout: 20000 }).catch(() => log(`[${w}] Markt-Schiene nicht klickbar`));
  await page.mouse.move(Math.floor(w / 2), Math.floor(h / 2));
  await page.waitForSelector('[data-testid="transfermarkt-modern"]', { timeout: 120000 }).catch(() => log(`[${w}] Transfermarkt nicht sichtbar`));
  await page.waitForTimeout(3500);
  await snap("07-markt-kaderstaerke");
  const ks = page.locator('[data-testid="tm-kaderstaerke"]');
  if (await ks.count()) {
    const m = await ks.evaluate((el) => ({ sh: el.scrollHeight, ch: el.clientHeight, zeile: el.querySelector(".kz:not(.kopf)")?.getBoundingClientRect().height }));
    log(`[${w}] Kaderstärke scrollHeight=${m.sh} clientHeight=${m.ch} Zeilenhöhe=${m.zeile}`);
  }
  await page.locator('[data-testid="tm-staerke-sort-liste"]').click().catch(() => {});
  await page.waitForTimeout(500);
  await snap("08-kaderstaerke-matrix");
  await page.locator('[data-testid="tm-staerke-ansicht-liga"]').click().catch(() => log(`[${w}] Liga-Vergleich (Markt) fehlt`));
  await page.waitForTimeout(800);
  await snap("09-markt-liga-vergleich");
  await page.locator('[data-testid="tm-staerke-ansicht-kader"]').click().catch(() => {});
  // Ersten Markteintrag wählen -> Fokus-Bühne
  await page.locator('[data-testid="tm-zeile"], .mz[data-player-id]').first().click().catch(() => {});
  await page.waitForTimeout(1500);
  await snap("10-markt-fokus-portrait");
  await ctx.close();
}
await browser.close();
