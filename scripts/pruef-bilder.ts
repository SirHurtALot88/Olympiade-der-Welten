/* eslint-disable no-console */
// Prüfbilder (19.12.): Dev-Server auf einer KOPIE (SHOT_SQLITE), Bilder 1920x1080 nach SHOT_OUT, Konsolenfehler werden gezählt.
import { spawn } from "node:child_process";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import { chromium, type Page } from "@playwright/test";

const PORT = process.env.SCREENSHOT_PORT ?? "3231";
const BASE = `http://localhost:${PORT}`;
const OUT = process.env.SHOT_OUT ?? "/tmp/pruef-bilder";
const SAVE = process.env.SHOT_SAVE!;
const TEAM = process.env.SHOT_TEAM ?? "M-M";

async function main() {
  const server = spawn("npm", ["run", "dev"], {
    env: { ...process.env, OLY_APP_SQLITE_PATH: process.env.SHOT_SQLITE!, PORT, OLY_AUTO_EXPORT_SAVES: "0", OLY_AUTO_EXPORT_PUSH: "0" },
    stdio: ["ignore", "pipe", "pipe"],
    detached: true,
  });
  server.stderr?.on("data", (c) => process.stderr.write(`[dev] ${c}`));
  try {
    for (let i = 0; i < 300; i += 1) {
      try {
        const r = await fetch(`${BASE}/foundation`, { cache: "no-store" });
        if (r.status < 500) break;
      } catch {}
      await delay(3000);
    }
    const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN, args: ["--disable-dev-shm-usage", "--disable-gpu"] });
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const fehler: string[] = [];
    page.on("pageerror", (e) => fehler.push(`pageerror: ${e.message.slice(0, 200)}`));
    page.on("console", (m) => { if (m.type() === "error") fehler.push(`console: ${m.text().slice(0, 200)}`); });
    const geh = async (view: string, extra: Record<string, string> = {}) => {
      const url = new URL("/foundation", BASE);
      url.searchParams.set("view", view);
      url.searchParams.set("saveId", SAVE);
      url.searchParams.set("team", TEAM);
      for (const [k, v] of Object.entries(extra)) url.searchParams.set(k, v);
      await page.goto(url.toString(), { waitUntil: "domcontentloaded", timeout: 240_000 });
      await briefing(page);
    };
    await geh("marketV2");
    await page.getByTestId("transfermarkt-modern").waitFor({ state: "visible", timeout: 240_000 });
    await page.getByTestId("tm-zeile").first().waitFor({ state: "visible", timeout: 120_000 }).catch(() => undefined);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: path.join(OUT, "markt-fenster-offen-1920.png") });
    await page.screenshot({ path: path.join(OUT, "markt-mit-geld-1920.png") });
    let knopf = page.getByTestId("tm-zeile-verhandeln").first();
    const alle = await page.getByTestId("tm-zeile-verhandeln").all();
    for (const k of alle) if (await k.isEnabled().catch(() => false)) { knopf = k; break; }
    const rechts = page.getByRole("button", { name: /^Verhandeln$/i }).first();
    if (await rechts.isVisible().catch(() => false)) knopf = rechts;
    if (await knopf.isEnabled().catch(() => false)) {
      await knopf.click();
      await page.mouse.move(5, 5); await page.waitForTimeout(5000);
      await page.screenshot({ path: path.join(OUT, "verhandlungstisch-fix-1920.png") });
      const info = await page.evaluate(() => {
        const wk = document.querySelector(".wk-tab") as HTMLElement | null;
        if (!wk) return "kein .wk-tab";
        const out: string[] = [];
        let el: HTMLElement | null = wk;
        for (let i = 0; i < 5 && el; i += 1) {
          const cs = getComputedStyle(el);
          const r = el.getBoundingClientRect();
          out.push(`H=${cs.height} MH=${cs.maxHeight} flex=${cs.flex} contain=${cs.contain} ${el.tagName}.${el.className} pos=${cs.position} ov=${cs.overflowY} disp=${cs.display} y=${Math.round(r.top)} h=${Math.round(r.height)} shrink=${cs.flexShrink} mh=${cs.minHeight}`);
          el = el.parentElement;
        }
        const sib = [...(wk.parentElement?.children ?? [])].map((c) => { const r = (c as HTMLElement).getBoundingClientRect(); return `${c.tagName}.${(c as HTMLElement).className.toString().slice(0,20)} y=${Math.round(r.top)} h=${Math.round(r.height)}`; });
        const wkEl = wk.parentElement as HTMLElement; const wcs = getComputedStyle(wkEl);
        out.push(`WK jc=${wcs.justifyContent} ai=${wcs.alignItems} off=${wkEl.offsetHeight} scroll=${wkEl.scrollHeight} cv=${wcs.contentVisibility} cis=${wcs.containIntrinsicSize} box=${wcs.boxSizing} pad=${wcs.paddingTop} anim=${wcs.animationName} tr=${wcs.transform} wh=${wcs.willChange} len=${wkEl.children.length} cls=${wkEl.className}`);
        const dsp = wk.closest(".dsp");
        const kinder = [...(dsp?.children ?? [])].map((c) => { const r = (c as HTMLElement).getBoundingClientRect(); const cs = getComputedStyle(c as HTMLElement); return `${c.tagName}.${(c as HTMLElement).className.toString().slice(0,14)} y=${Math.round(r.top)} h=${Math.round(r.height)} fs=${cs.flexShrink} H=${cs.height}`; });
        return "DSP-KINDER\n" + kinder.join("\n") + "\n" + out.join("\n") + "\nGESCHWISTER\n" + sib.join("\n");
      });
      console.log("DOM", info);
    } else console.log("Verhandeln-Knopf gesperrt oder nicht da");
    await geh("marketV2");
    await page.waitForTimeout(500);
    await geh("finances");
    await page.waitForTimeout(4000);
    await page.screenshot({ path: path.join(OUT, "finanzen-1920.png") });
    console.log("FEHLER", fehler.length, fehler.slice(0, 8).join(" || "));
    await browser.close();
  } finally {
    try { process.kill(-server.pid!, "SIGTERM"); } catch {}
  }
}
async function briefing(page: Page) {
  const h = page.getByTestId("season-briefing-backdrop");
  await h.waitFor({ state: "visible", timeout: 10_000 }).catch(() => undefined);
  if (!(await h.isVisible().catch(() => false))) return;
  for (const name of [/^Erledigt$/, /^Später$/]) {
    const k = page.getByRole("button", { name });
    if (await k.isVisible().catch(() => false)) { await k.click(); break; }
  }
  await h.waitFor({ state: "hidden", timeout: 30_000 }).catch(() => undefined);
}
main().catch((e) => { console.error(e); process.exit(1); });
