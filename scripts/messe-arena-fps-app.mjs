// BILDRATE DER ARENA IN DER ECHTEN APP (16.12.): wie scripts/messe-arena-fps.mjs, aber in der gebauten App (npm run build, npm run start, Spielstand-Kopie),
// Testansicht ?view=battleArena, damit das HUD (React, Glasflaechen, Fortsetzung) mitgemessen wird.
//   node scripts/messe-arena-fps-app.mjs --port=3217 --disz=time-trial|tdm [--breite=1920] [--dpr=1] [--sek=12] [--hud=80|aus] [--css="..."] [--bild=<datei.png>] [--spur] [--taste=p]
// --profil druckt die teuersten JS-Funktionen (Eigenzeit; erzwungenes Layout/Stil-Neuberechnen zaehlt zur aufrufenden Funktion).
// --regeln-weg=<regex> entfernt zur Laufzeit alle CSS-Regeln, deren Selektor passt (nur zum Eingrenzen, z. B. ":has\\(").
// --spur schreibt eine Chrome-Spur nach /tmp/fps/spur-app.json und druckt die Hauptfaden-Zeiten (Layout, Paint, JS, Commit).
import { existsSync, writeFileSync } from "node:fs";
const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const hat = (n) => args.includes("--" + n);
const PORT = flag("port", "3217"), DISZ = flag("disz", "time-trial"), VW = Number(flag("breite", "1920")), VH = Math.round(VW * 9 / 16), DPR = Number(flag("dpr", "1")), SEK = Number(flag("sek", "12"));
const { chromium } = await import("playwright");
const FEST = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome", "/opt/pw-browsers/chromium"].find(existsSync);
const browser = await chromium.launch({ ...(FEST ? { executablePath: FEST } : {}), args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"] });
try {
  const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: DPR, colorScheme: "dark" });
  const s = await ctx.newPage();
  s.setDefaultTimeout(120000);
  await s.addInitScript(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined; });
  await s.goto(`http://localhost:${PORT}/foundation?view=battleArena`, { waitUntil: "domcontentloaded", timeout: 180000 });
  for (const n of [/^Erledigt$/, /^Später$/, /^Verstanden$/]) { const b = s.getByRole("button", { name: n }); if (await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => undefined); }
  const knopf = s.getByRole("button", { name: DISZ === "tdm" ? /^TDM/i : /^Time-Trial/i }).first();
  await knopf.waitFor({ state: "visible", timeout: 120000 });
  await knopf.click();
  await s.waitForTimeout(800);
  await s.locator("button.tab", { hasText: /^Arena$/ }).first().click();
  await s.waitForFunction(() => window.__arena && window.__arena.hudErlebnis, null, { timeout: 120000 });
  await s.waitForTimeout(2500);
  if (flag("css", "")) await s.addStyleTag({ content: flag("css", "") });
  if (flag("regeln-weg", "")) { const n = await s.evaluate((re) => { const R = new RegExp(re); let z = 0; const rek = (liste) => { for (let i = liste.length - 1; i >= 0; i--) { const r = liste[i]; if (r.cssRules && !r.selectorText) { rek(r.cssRules); continue; } if (r.selectorText && R.test(r.selectorText)) { liste.deleteRule ? liste.deleteRule(i) : r.parentRule?.deleteRule(i); z++; } } }; for (const b of document.styleSheets) { try { const rr = b.cssRules; for (let i = rr.length - 1; i >= 0; i--) { const r = rr[i]; if (r.selectorText) { if (R.test(r.selectorText)) { b.deleteRule(i); z++; } } else if (r.cssRules) { for (let j = r.cssRules.length - 1; j >= 0; j--) { const q = r.cssRules[j]; if (q.selectorText && R.test(q.selectorText)) { r.deleteRule(j); z++; } } } } } catch {} } return z; }, flag("regeln-weg", "")); console.log("Regeln entfernt:", n); }
  const hud = flag("hud", "80");
  if (hud !== "aus") { const k = s.locator('[data-hud-erlebnis-knopf="groesse"]'); if (await k.first().isVisible({ timeout: 8000 }).catch(() => false)) { await k.click(); const o = s.getByRole("button", { name: new RegExp("^" + hud + "\\s*%") }).first(); if (await o.isVisible().catch(() => false)) await o.click(); else await s.keyboard.press("Escape"); } }
  await s.evaluate(() => { const sp = document.getElementById("spd"); for (let i = 0; i < 8 && !/1×/.test(sp?.textContent || ""); i++) sp?.click(); });
  await s.evaluate(() => document.getElementById("play").click());
  await s.waitForFunction(() => { const a = window.__arena; if (!a?.anpfiffStatus) return true; const q = a.anpfiffStatus(); return q.done || (q.laeuft && q.ticks > 0 && !q.stinger); }, null, { timeout: 60000, polling: 100 });
  await s.waitForTimeout(3000);
  if (flag("taste", "")) { await s.keyboard.press(flag("taste", "")); await s.waitForTimeout(3000); } // z. B. --taste=p schaltet die Bildraten-Anzeige ein
  await s.evaluate(() => { const S = (window.__fps = { t: [] }); const f = (ts) => { S.t.push(ts); requestAnimationFrame(f); }; requestAnimationFrame(f); });
  const cdp = hat("profil") ? await ctx.newCDPSession(s) : null;
  if (cdp) { await cdp.send("Profiler.enable"); await cdp.send("Profiler.setSamplingInterval", { interval: 500 }); await cdp.send("Profiler.start"); }
  if (hat("spur")) await browser.startTracing(s, { categories: ["devtools.timeline", "disabled-by-default-devtools.timeline", "disabled-by-default-devtools.timeline.invalidationTracking"] });
  await s.waitForTimeout(SEK * 1000);
  if (hat("spur")) writeFileSync("/tmp/fps/spur-app.json", await browser.stopTracing());
  if (cdp) {
    const prof = (await cdp.send("Profiler.stop")).profile, knoten = new Map(prof.nodes.map((n) => [n.id, n])), selbst = new Map();
    prof.samples.forEach((id, i) => selbst.set(id, (selbst.get(id) || 0) + (prof.timeDeltas[i] || 0)));
    const je = new Map(); for (const [id, us] of selbst) { const c = knoten.get(id).callFrame; const k = `${c.functionName || "(anonym)"} ${c.url.split("/").slice(-2).join("/")}:${c.lineNumber + 1}`; je.set(k, (je.get(k) || 0) + us); }
    const gesamt = [...je.values()].reduce((a, b) => a + b, 0);
    console.log("Eigenzeit je Funktion (Anteil an allen Proben):");
    [...je.entries()].sort((a, b) => b[1] - a[1]).slice(0, 22).forEach(([k, us]) => console.log(`  ${(100 * us / gesamt).toFixed(1).padStart(5)} %  ${k}`));
  }
  const t = await s.evaluate(() => window.__fps.t);
  const cv = await s.evaluate(() => { const c = document.getElementById("cv"); return c ? { w: c.width, h: c.height, css: c.getBoundingClientRect().width } : null; });
  const dts = t.slice(1).map((x, i) => x - t[i]).sort((a, b) => a - b);
  const mittel = (t.at(-1) - t[0]) / (t.length - 1);
  console.log(`APP ${DISZ} ${VW}x${VH} dpr${DPR} HUD ${hud}: ${(1000 / mittel).toFixed(1)} Bilder/s (Mittel ${mittel.toFixed(1)} ms, p95 ${dts[Math.floor(dts.length * 0.95)].toFixed(1)} ms, max ${dts.at(-1).toFixed(0)} ms, ${t.length} Bilder) Leinwand ${JSON.stringify(cv)}`);
  if (flag("bild", "")) { await s.mouse.move(2, 2); const c = await ctx.newCDPSession(s); const r = await c.send("Page.captureScreenshot", { format: "png" }); writeFileSync(flag("bild", ""), Buffer.from(r.data, "base64")); }
} finally { await browser.close(); }
