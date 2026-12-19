// SICHTPRUEFUNG SHOWCASE DOPPELBUEHNE IN DER ECHTEN APP (S2, 18.12.): Produktions-Server (`npm run build`, `npm run start`) auf einer SPIELSTAND-KOPIE, Testansicht
// der Battle-Arena mit dem HUD "Spielerlebnis" (HUD-Groesse 80 %, Chris' Regel fuer Bilder). Die Disziplin wird per setDisc("showcase") in die Arena gelegt, die Regel per
// showcaseRegel("neu") gesetzt (der laufende Spielstand hat den Stempel noch nicht, Aufnahme-Artefakt wie bei arenaKern("neu") im TDM-Skript).
// Aufruf: AV_SAVE=<saveId> AV_TEAM=D-P AV_PORT=3217 flock -w 3600 /tmp/oly-aufnahme.lock node scripts/aufnahme-showcase-doppel-app-s2.mjs <ordner> [--k=6] [--zeiten=1,r2,w,e3] [--vp=1920x1080] [--regel=neu|alt] [--praefix=app]
// Zeiten: Zahl = Sekunde der Buehnenuhr, "rN" = Runde N hat begonnen, "eN" = Runde N ist zu Ende gespielt, "w" = Fuehrungswechsel gerade passiert,
//   "weit" = Totale (Regie-Zoom 1) mitten in einer Runde,
//   "h" = (Nachbesserung S2) Hover am Etikett des Kopfbands (Erklaerung der Doppelbuehne), "h2" = Hover am Stand (Runden und Gunst); beide am jetzigen Stand, Spiel pausiert.
import { chromium } from "playwright";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pruefKader } from "./lib/pruefkader.mjs";
import { sendungsrahmenAus, warteAufAnpfiff } from "./lib/arena-anpfiff.mjs";

const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const OUT = args.find((a) => !a.startsWith("--"));
const PORT = process.env.AV_PORT || "3217", SAVE = process.env.AV_SAVE, TEAM = process.env.AV_TEAM || "D-P";
const K = Number(flag("k", "6")), REGEL = flag("regel", "neu"), PRAEFIX = flag("praefix", "app");
const [VW, VH] = flag("vp", "1920x1080").split("x").map(Number);
const HUD = flag("hud", "80");
const SCHIRI = flag("schiri", "aus") === "an";   // S3: Schiri-Kern an (Hebel showcaseSchiri)
const ZEITEN = flag("zeiten", "1,r2,w,e3").split(",").filter(Boolean);
if (!SAVE || !OUT) throw new Error("AV_SAVE und Ordner noetig");
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome"].find(existsSync);
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu", "--no-sandbox"] });
const konsole = [];
try {
  const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1, colorScheme: "dark" });
  const page = await ctx.newPage();
  page.setDefaultTimeout(240000);
  page.on("pageerror", (e) => konsole.push("pageerror: " + e.message));
  page.on("console", (m) => { if (m.type() === "error") konsole.push(m.text().slice(0, 200)); });
  await page.addInitScript(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined; });
  await page.goto(`http://localhost:${PORT}/foundation?view=battleArena&team=${TEAM}&saveId=${SAVE}`, { waitUntil: "domcontentloaded", timeout: 600000 });
  for (const n of [/^Erledigt$/, /^Später$/, /^Verstanden$/]) { const b = page.getByRole("button", { name: n }); if (await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => undefined); }
  // Testansicht: in den Reiter ARENA wechseln (die Disziplin kommt per setDisc, nicht ueber die Knoepfe der Aufstellung) (dort steht Leinwand und HUD "Spielerlebnis")
  const arenaTab = page.getByRole("tab", { name: /^Arena$/i }).first();
  await arenaTab.waitFor({ state: "visible", timeout: 180000 });
  await page.waitForTimeout(2500);
  await arenaTab.click();
  await page.waitForTimeout(1500);
  await page.waitForFunction(() => window.__arena && window.__arena.setDisc && window.__arena.showcaseRegel, null, { timeout: 180000 });
  await page.getByTestId("arena-hud-erlebnis").waitFor({ state: "visible", timeout: 60000 }).catch(() => konsole.push("kein arena-hud-erlebnis sichtbar"));
  const fam = pruefKader();
  await page.evaluate(([k, regel, fam, schiri]) => {
    const a = window.__arena;
    if (a.showcaseSchiri) a.showcaseSchiri(schiri ? true : null);
    if (a.arenaKern) a.arenaKern("neu");
    a.showcaseRegel(regel);
    if (fam) a.kaderSetzen({ heim: fam.heim.slice(0, 6), gast: fam.gast.slice(0, 6) });
    a.setDisc("showcase");
    a.buehneJeSeiteQa(k);
  }, [K, REGEL, fam, SCHIRI]);
  await sendungsrahmenAus(page, { countdown: true, finale: true, nachlauf: true });
  if (HUD !== "aus") {
    const knopf = page.locator('[data-hud-erlebnis-knopf="groesse"]');
    if (await knopf.first().isVisible({ timeout: 8000 }).catch(() => false)) { await knopf.click(); await page.getByTestId("arena-hud-groesse-regler").fill(HUD); await page.keyboard.press("Escape"); }
  }
  await page.mouse.move(2, 2);
  await page.waitForTimeout(2000);
  const cdp = await ctx.newCDPSession(page);
  const lies = () => page.evaluate(() => (window.__showcaseIsoQa ? window.__showcaseIsoQa() : null));
  const knipp = async (name) => {
    await page.waitForTimeout(350);
    const r = await cdp.send("Page.captureScreenshot", { format: "png" });
    const ziel = path.join(OUT, `${PRAEFIX}-${name}.png`);
    writeFileSync(ziel, Buffer.from(r.data, "base64"));
    const q = await lies();
    console.log("bild", ziel, JSON.stringify(q && q.doppel ? { t: q.t, zoom: q.zoom, regie: q.regie, runde: q.doppel.runde, tt: q.doppel.t, gunst: q.doppel.gunst, nah: q.doppel.ensembleNah, maxAbst: q.doppel.ensembleMaxAbstand } : q));
    return q;
  };
  const pausiert = () => page.evaluate(() => { const p = document.getElementById("play"); return !!p && !/Pause/i.test(p.textContent || ""); });
  const setzePlay = async (an) => { if ((await pausiert()) === an) await page.evaluate(() => document.getElementById("play").click()); };
  const tempo = () => page.evaluate(() => (document.getElementById("spd").textContent || "").trim());
  const stelle = async (z) => { for (let i = 0; i < 6 && !(await tempo()).includes(z); i++) await page.evaluate(() => document.getElementById("spd").click()); };
  await knipp(`k${K}-start`);
  await page.evaluate(() => document.getElementById("play").click());
  await warteAufAnpfiff(page);
  await stelle("1×");
  const num = (z) => /^[0-9.]+$/.test(z);
  const erreicht = (z, q) => {
    if (!q) return false;
    if (num(z)) return q.t >= Number(z);
    const d = q.doppel; if (!d) return false;
    // S3: "cutN" = der Augenblick des Kappens (Seil noch gespannt, Schnitt an der Hand), "sabN" = der N-te Sabotage-Versuch ist eingeschlagen, "pfN" = Urteil des Schiris dazu, "wfN" = der N-te Wurf des Publikums
    if (/^(sab|cut|pf|wf)[0-9]+$/.test(z)) { const n = Number(z.replace(/^[a-z]+/, "")) - 1, liste = z.startsWith("wf") ? d.wuerfe : d.sab, e = liste && liste[n]; if (!e) return true; const rt = z.startsWith("wf") ? e.t : z.startsWith("pf") ? e.t0 + 1 : e.t0, ph = z.startsWith("wf") ? 0.32 : z.startsWith("pf") ? 0.3 : z.startsWith("cut") ? 0.16 : 0.62; return d.runde - 1 > e.runde || (d.runde - 1 === e.runde && (d.t - 1 > rt || (d.t - 1 === rt && d.phase >= ph))); }
    if (z === "w") return d.wechselVor >= 0.5 && d.wechselVor < 2.5;
    if (z === "weit") return q.zoom <= 1.05 && q.t > 8 && d.t >= 3;   // Totale mitten in einer Runde (die Regie zeigt beide Acts)
    if (z[0] === "r") return d.runde > Number(z.slice(1)) || (d.runde === Number(z.slice(1)) && d.t >= 4);
    if (z[0] === "e") return d.runde > Number(z.slice(1)) || (d.runde === Number(z.slice(1)) && d.t >= d.N);
    return false;
  };
  for (const z of ZEITEN) {
    if (z === "h" || z === "h2") {
      await setzePlay(false);
      await page.getByTestId(z === "h" ? "arena-hud-showcase-etikett" : "arena-hud-showcase-stand").hover();
      await knipp(`k${K}-hover${z === "h" ? "-etikett" : "-stand"}`);
      await page.mouse.move(2, 2);
      await setzePlay(true);
      continue;
    }
    for (let n = 0; n < 8000; n += 1) {
      const q = await lies();
      if (erreicht(z, q)) break;
      let fern = num(z) ? Number(z) - (q ? q.t : 0) > 3 : (z !== "w" && z !== "weit");
      if (!num(z) && q && q.doppel && /^(sab|cut|pf|wf)[0-9]+$/.test(z)) { const nn = Number(z.replace(/^[a-z]+/, "")) - 1, li = z.startsWith("wf") ? q.doppel.wuerfe : q.doppel.sab, ee = li && li[nn]; fern = !ee || q.doppel.runde - 1 < ee.runde || (q.doppel.runde - 1 === ee.runde && (z.startsWith("wf") ? ee.t : ee.t0) - (q.doppel.t - 1) > 3); }
      await stelle(fern ? "4×" : "1×");
      await page.waitForTimeout(fern ? 250 : 60);
    }
    await stelle("1×");
    await setzePlay(false);
    await knipp(`k${K}-${num(z) ? "t" + String(Math.round(Number(z) * 10)).padStart(4, "0") : z}`);
    await setzePlay(true);
  }
  const stand = await lies();
  if (stand) writeFileSync(path.join(OUT, `${PRAEFIX}-k${K}-stand.json`), JSON.stringify(stand, null, 1));
} finally { await browser.close(); }
console.log("konsole", JSON.stringify(konsole.slice(0, 8)));
