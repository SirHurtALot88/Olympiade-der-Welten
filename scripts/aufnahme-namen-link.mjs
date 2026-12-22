// Sichtprüfung Namen-Link (21.12.): Dev-Server mit Abbild auf :3000, dann `node scripts/aufnahme-namen-link.mjs <ausgabeOrdner> <vorher|nachher>`.
// Navigation über data-testid foundation-nav-*, Tutorial wird weggeklickt; saveId steht fest (Abbild CF new).
import { createRequire } from "node:module";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
const require = createRequire("/home/user/Olympiade-der-Welten/package.json");
const { chromium } = require("playwright");
const OUT = process.argv[2]; const WAS = process.argv[3] || "nachher";
mkdirSync(OUT, { recursive: true });
const SAVE = "new-game-1797673557541-u8vat6";
const fest = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu", "--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, colorScheme: "dark" });
const page = await ctx.newPage(); page.setDefaultTimeout(90000);
const log = (...a) => console.log(...a);
await page.goto(`http://localhost:3000/foundation?saveId=${SAVE}`, { waitUntil: "domcontentloaded", timeout: 600000 });
await page.waitForTimeout(15000);
log("url", page.url(), await page.title());
await page.getByText("Tutorial nie wieder zeigen").click().catch(()=>{});
await page.getByText("Kapitel überspringen").click().catch(()=>{});
await page.waitForTimeout(1500);
const NAV = { Team: "teams", Saisonstand: "seasonV2", Spielplan: "diszis", Transfermarkt: "marketV2", Scouting: "scoutingCenterV2", Inbox: "inboxV2", Taktik: "lineup" };
const nav = async (text) => {
  const el = page.getByTestId(`foundation-nav-${NAV[text]}`);
  const ok = await el.count();
  if (!ok) { log("kein Menü", text); return false; }
  await el.click({ timeout: 20000 }).catch((e) => log("klick fehlt", text, String(e).slice(0, 80)));
  await page.waitForTimeout(3500);
  return true;
};
const bild = async (name, hoverSel) => {
  if (hoverSel) {
    await page.mouse.move(1000, 5);
    const alle = page.locator(hoverSel);
    const n = await alle.count();
    let ziel = null;
    for (let i = 0; i < Math.min(n, 60); i++) { const b = await alle.nth(i).boundingBox(); if (b && b.x > 80 && b.y > 160 && b.y < 980 && b.width > 20) { ziel = alle.nth(i); break; } }
    if (ziel) { await ziel.hover({ timeout: 8000 }).catch((e) => log("hover fehlt", name)); await page.waitForTimeout(500); }
    else log("kein sichtbarer Namen-Link", name, hoverSel, n);
  }
  await page.screenshot({ path: path.join(OUT, `${WAS}-${name}.png`) });
};
const klickText = async (text) => { const e = page.locator("button, [role=tab], a").filter({ hasText: new RegExp(`^\\s*${text}`) }).first(); if (await e.count()) { await e.click().catch(()=>{}); await page.waitForTimeout(1500); return true; } log("kein Knopf", text); return false; };
await bild("0-start");
if (await nav("Team")) {
  await bild("team-karten", "[data-testid=team-karte-name]");
  await klickText("Liste") || await page.getByTestId("team-ansicht-liste").click().catch(()=>{}); await page.waitForTimeout(1200);
  await bild("team-liste", "[data-testid=team-liste-name]");
  for (const [reiter, sel] of [["Depth Chart", "[data-testid=depth-name]"], ["Einsätze", "[data-testid=team-einsaetze-name]"], ["Verträge", "[data-testid=team-vertrag-name]"], ["Transfers", "[data-testid=team-transfer-name]"]]) {
    if (await klickText(reiter)) await bild("team-" + reiter.toLowerCase().replace("ä", "ae"), sel);
  }
}
if (await nav("Saisonstand")) await bild("saisonstand", "[data-testid=ssm-team-name]");
if (await nav("Spielplan")) await bild("spielplan", "[data-testid=spielplan-team-name]");
if (await nav("Transfermarkt")) await bild("transfermarkt", "[data-testid=tm-profil-link]");
if (await nav("Scouting")) await bild("scouting", "[data-testid=scouting-name]");
if (await nav("Inbox")) await bild("inbox", "[data-testid=postfach-brief-spieler-name]");
if (await nav("Taktik")) await bild("einsatzliste", "[data-testid=elm-slot-name]");
await browser.close();
