// PRUEFER-BILD (16.12.): ein Bild direkt von der Live-Seite, ohne die App selbst zu bauen. Kein Login, keine Zugangsdaten im Skript:
// der Agent-Proxy haengt den Pruefer-Token (Netzwerk-Secret, `Authorization: Bearer ...`) selbst an jede Anfrage an die Live-Seite.
// Der Pruefer darf nur ansehen (lib/auth/pruefer.ts, docs/regeln/server-betrieb.md). HUD-Groesse in der Arena standardmaessig 80 %.
//
// Aufruf: node scripts/pruefer-screenshot.mjs <pfad-oder-url> <ausgabe.png> [--vp=1920x1080] [--hud=80|aus] [--klick=Text ...] [--warte=ms]
// Beispiel Testarena: node scripts/pruefer-screenshot.mjs "/foundation?view=battleArena&team=D-P&saveId=<saveId>" /tmp/tdm.png --klick=TDM --klick=Arena --klick="Kampf starten" --warte=8000
// Umgebung (nur zum Testen gegen einen eigenen Server): OLY_PRUEFER_BASIS (Standard https://olympiade.duckdns.org), OLY_PRUEFER_TOKEN
// (wird nur gesendet, wenn gesetzt; auf der Live-Seite nicht noetig).
import { chromium } from "playwright";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const flags = args.filter((a) => a.startsWith("--"));
const [ziel, ausgabe] = args.filter((a) => !a.startsWith("--"));
if (!ziel || !ausgabe) {
  console.error("Aufruf: node scripts/pruefer-screenshot.mjs <pfad-oder-url> <ausgabe.png> [--vp=1920x1080] [--hud=80|aus] [--klick=Text ...] [--warte=ms]");
  process.exit(2);
}
const flag = (n, d) => { const a = flags.find((x) => x.startsWith(`--${n}=`)); return a ? a.slice(n.length + 3) : d; };
const klicks = flags.filter((x) => x.startsWith("--klick=")).map((x) => x.slice(8));
const [breite, hoehe] = flag("vp", "1920x1080").split("x").map(Number);
const hud = flag("hud", "80");
const warte = Number(flag("warte", "3000"));
const basis = (process.env.OLY_PRUEFER_BASIS || "https://olympiade.duckdns.org").replace(/\/+$/, "");
const url = /^https?:\/\//.test(ziel) ? ziel : `${basis}${ziel.startsWith("/") ? "" : "/"}${ziel}`;
const token = process.env.OLY_PRUEFER_TOKEN;

mkdirSync(path.dirname(path.resolve(ausgabe)), { recursive: true });
const fest = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome"].find(existsSync);
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu", "--no-sandbox"] });
try {
  const ctx = await browser.newContext({
    viewport: { width: breite, height: hoehe },
    deviceScaleFactor: 1,
    colorScheme: "dark",
    ...(token ? { extraHTTPHeaders: { Authorization: `Bearer ${token}` } } : {}),
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(120000);
  const antwort = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 180000 });
  if (page.url().includes("/login") || (antwort && antwort.status() === 401)) {
    console.error("Nicht angemeldet: der Pruefer-Token fehlt oder passt nicht zum Server (Anleitung: docs/regeln/server-betrieb.md).");
    process.exit(3);
  }
  for (const n of [/^Erledigt$/, /^Später$/, /^Verstanden$/]) {
    const b = page.getByRole("button", { name: n });
    if (await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => undefined);
  }
  for (const text of klicks) {
    const ziel = page.getByRole("button", { name: text }).first();
    const treffer = (await ziel.isVisible().catch(() => false)) ? ziel : page.getByText(text, { exact: false }).first();
    await treffer.waitFor({ state: "visible", timeout: 60000 });
    await treffer.click();
    await page.waitForTimeout(800);
  }
  if (hud !== "aus") {
    const knopf = page.locator('[data-hud-erlebnis-knopf="groesse"]');
    if (await knopf.first().isVisible({ timeout: 8000 }).catch(() => false)) {
      await knopf.click();
      await page.getByTestId("arena-hud-groesse-regler").fill(hud);
      await page.keyboard.press("Escape");
      await page.mouse.move(2, 2);
    }
  }
  await page.waitForTimeout(warte);
  await page.screenshot({ path: ausgabe });
  console.log(`Bild: ${ausgabe} (${breite}x${hoehe}, HUD ${hud === "aus" ? "unveraendert" : hud + " %"})`);
} finally {
  await browser.close();
}
