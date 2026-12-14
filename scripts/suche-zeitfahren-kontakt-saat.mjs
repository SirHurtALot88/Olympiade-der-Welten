// Sucht in der echten App (Spielstand-KOPIE, Produktions-Server auf AV_PORT) Spielsaaten, in denen das Zeitfahren mit der echten Kontakt-Regel ("neu", ohne Messhebel qa) eine Begegnung
// hat, und listet sie je Art (raus, sturz, ueberholt ...). Aufruf: AV_SAVE=<saveId> AV_TEAM=D-P AV_PORT=3391 flock /tmp/oly-aufnahme.lock node scripts/suche-zeitfahren-kontakt-saat.mjs [anzahl=120]
import { chromium } from "playwright";
import { existsSync } from "node:fs";
const fest = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome"].find(existsSync);
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu", "--no-sandbox"] });
const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage(); page.setDefaultTimeout(240000);
await page.goto(`http://localhost:${process.env.AV_PORT || "3391"}/foundation?view=matchday-arena&team=${process.env.AV_TEAM || "D-P"}&saveId=${process.env.AV_SAVE}`, { waitUntil: "domcontentloaded", timeout: 600000 });
for (const n of [/^Erledigt$/, /^Später$/, /^Verstanden$/]) { const b = page.getByRole("button", { name: n }); if (await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => undefined); }
const zur = page.getByText(/Zur (Battle )?Arena/i).first(); await zur.waitFor({ state: "visible", timeout: 120000 }); await zur.click();
const st = page.getByTestId("arena-vorstellung-start");
await Promise.race([st.waitFor({ state: "visible", timeout: 120000 }), page.getByTestId("arena-hud-erlebnis").waitFor({ state: "visible", timeout: 120000 })]).catch(() => undefined);
if (await st.isVisible().catch(() => false)) { await st.click(); await page.waitForTimeout(2500); }
await page.waitForFunction(() => window.__arena && window.__arena.zfProbe, null, { timeout: 120000 });
await page.evaluate(() => window.__arena.setDisc("time-trial")); await page.waitForTimeout(1500);
const n = +(process.argv[2] ?? 120);
const aus = await page.evaluate((n) => { const A = window.__arena; A.bahnKontakt("neu"); const o = {}; const alle = [];
  for (let s = 1; s <= n; s++) { A.spieleBahn("time-trial", s); const l = A.bahnKontaktStand().log; for (const e of l) { alle.push(e.art + ":" + e.abstandM); (o[e.art] ||= []).push(s); } }
  A.bahnKontakt(null); return { o, anzahl: alle.length }; }, n);
console.log(JSON.stringify(aus));
await browser.close();
