// SICHTPRUEFUNG DAUER BREAKING/I-SPY IN DER ECHTEN APP (01.12., docs/design/dauer-breaking-ispy-01-12.md Abschnitt 8).
// Spielt EIN Spiel der Foundation-Arena in Echtzeit bei Tempo 1x vom Anpfiff bis zum Endstand durch (Spielstand-KOPIE mit gebuchtem Spieltag,
// scripts/dauer-sicht-vorbereiten.ts), nimmt eine Bildfolge auf (alle BILD_ALLE Sekunden, jede Zwischenstand-Tafel, Endstand) und prueft:
//   - Dauer (Echtzeit vom ersten Tick bis `done`) im Band,
//   - die Tafel haelt an (Zeiger der Warteschlange steht, solange sie steht),
//   - der Endstand im Kopf = Endstand der Sonde `buehneInhaltSonde` (= die gebuchte Rechnung, gleiche Saat und Kader),
//   - der Umschlag traegt die Regel (`formatByDisciplineId.dauer`).
//   DA_SAVE=<saveId> DA_TEAM=<teamId> DA_PORT=3292 DA_DISZ=i-spy DA_INDEX=1 flock /tmp/oly-aufnahme.lock node scripts/dauer-app-aufnahmen.mjs <ausgabeOrdner>
import { chromium } from "playwright";
import { existsSync, mkdirSync, appendFileSync } from "node:fs";
import path from "node:path";

const PORT = process.env.DA_PORT || "3292";
const SAVE = process.env.DA_SAVE;
const TEAM = process.env.DA_TEAM || "A-A";
const DISZ = process.env.DA_DISZ || "i-spy";
const INDEX = Number(process.env.DA_INDEX || 1);
const BAND = (process.env.DA_BAND || "220,280").split(",").map(Number);
const BILD_ALLE = Number(process.env.DA_BILD_ALLE || 60);
const VP = (process.env.DA_VP || "1920x1080").split("x").map(Number);
if (!SAVE) throw new Error("DA_SAVE fehlt");
const OUT = path.resolve(process.argv[2] || "docs/design/dauer-breaking-ispy-01-12");
mkdirSync(OUT, { recursive: true });
const LOG = path.join(OUT, `app-${DISZ}.jsonl`);
const fest = ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);
const url = `http://localhost:${PORT}/foundation?view=matchday-arena&team=${TEAM}&saveId=${SAVE}`;

async function weg(page) {
  for (const n of [/^Erledigt$/, /^Später$/, /^Verstanden$/, /^Schließen$/]) {
    const b = page.getByRole("button", { name: n });
    if (await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => undefined);
  }
}

const STAND = `(() => {
  const A = window.__arena; if (!A) return null;
  const s = A.buehneLaufStand(), st = A.anpfiffStatus();
  let kopf = null;
  for (const el of document.querySelectorAll("div,span,b,strong")) {
    if (el.children.length === 0 && /^\\s*[\\d.,]+\\s*:\\s*[\\d.,]+\\s*$/.test(el.textContent || "")) { kopf = el.textContent.trim(); break; }
  }
  const h = A.hudErlebnis ? A.hudErlebnis() : null;
  return { t: s.t, anzeigeT: s.anzeigeT, done: s.done, zeiger: s.zeiger, laenge: s.laenge, pause: s.pause, tafel: s.zwischenstand ? s.zwischenstand.titel : null,
    tafelStand: s.zwischenstand ? s.zwischenstand.stand : null, laeuft: st.laeuft, ticks: st.ticks, kopf, disc: h ? h.disc : null, fortschritt: h ? h.fortschritt : null,
    dauerRegel: (window.__olyArenaKader && window.__olyArenaKader.formatByDisciplineId && window.__olyArenaKader.formatByDisciplineId.dauer) || null,
    scroll: [document.scrollingElement.scrollWidth, document.scrollingElement.scrollHeight, innerWidth, innerHeight] };
})()`;

async function main() {
  const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu"] });
  const bericht = { disz: DISZ, vp: VP.join("x"), bilder: [], pruefungen: {}, fehler: [] };
  try {
    const ctx = await browser.newContext({ viewport: { width: VP[0], height: VP[1] }, deviceScaleFactor: 1, colorScheme: "dark" });
    const page = await ctx.newPage();
    page.setDefaultTimeout(240_000);
    page.on("pageerror", (e) => bericht.fehler.push("pageerror: " + e.message.slice(0, 200)));
    page.on("console", (m) => { if (m.type() === "error") bericht.fehler.push("console: " + m.text().slice(0, 160)); });
    const bild = async (name, extra = {}) => {
      const m = await page.evaluate(STAND).catch((e) => ({ fehler: String(e).slice(0, 100) }));
      await page.mouse.move(2, 2);
      const datei = `app-${DISZ}-${name}.jpg`;
      await page.screenshot({ path: path.join(OUT, datei), type: "jpeg", quality: 72, timeout: 240_000 });
      bericht.bilder.push({ datei, ...extra });
      appendFileSync(LOG, JSON.stringify({ name, ...extra, ...m }) + "\n");
      console.log(datei, JSON.stringify({ ...extra, t: m && m.t, tafel: m && m.tafel, kopf: m && m.kopf, scroll: m && m.scroll }));
      return m;
    };
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 600_000 });
    await weg(page);
    // Auf einer KI-Mannschaft (Ansicht ohne Besitzer) laedt die Arena ohne den Knopf "Zur Battle Arena"; mit Knopf wird er geklickt.
    const zur = page.getByText(/Zur Battle Arena/).first();
    const st = page.getByTestId("arena-vorstellung-start");
    if (await zur.isVisible({ timeout: 20_000 }).catch(() => false)) await zur.click().catch(() => undefined);
    await st.waitFor({ state: "visible", timeout: 420_000 }).catch(() => console.log("  keine Vorstellung"));
    await page.waitForTimeout(1500);
    await page.getByTestId("arena-discipline-select").selectOption({ index: INDEX }).catch((e) => console.log("  Auswahl gescheitert", String(e).slice(0, 100)));
    await page.waitForTimeout(3000);
    await st.waitFor({ state: "visible", timeout: 180_000 }).catch(() => console.log("  keine Vorstellung der Disziplin"));
    await bild("01-vorstellung");
    await st.click().catch(() => undefined);
    await page.waitForTimeout(2500);
    // Tempo 1x
    const tempo = await page.evaluate(() => {
      const spd = document.getElementById("spd");
      for (let i = 0; i < 8 && spd && !/(^|\D)1\s*[x×]/i.test(spd.textContent || ""); i += 1) spd.click();
      const play = document.getElementById("play");
      if (play && !/Pause/i.test(play.textContent || "")) play.click();
      return spd ? spd.textContent : null;
    });
    bericht.tempo = tempo;
    console.log("Tempo:", tempo);
    const start = Date.now();
    let t0 = null, tafelBilder = 0, letztesBild = -1e9, ende = null, vorher = null, zeigerBewegtInPause = 0, pausenSek = 0;
    for (let i = 0; i < 700; i += 1) {
      await page.waitForTimeout(1000);
      const s = await page.evaluate(STAND).catch(() => null);
      if (!s) continue;
      if (t0 == null && (s.ticks > 0 || s.t > 0)) t0 = Date.now();
      if (t0 == null) continue;
      const rel = (Date.now() - t0) / 1000;
      if (s.pause && vorher && vorher.pause) { pausenSek += 1; if (s.zeiger !== vorher.zeiger) zeigerBewegtInPause += 1; }
      if (s.tafel && s.pause && tafelBilder < 4 && !(vorher && vorher.tafel === s.tafel && vorher.pause)) {
        tafelBilder += 1;
        await page.waitForTimeout(600);
        await bild(`tafel-${tafelBilder}`, { rel: +rel.toFixed(1), tafel: s.tafel, tafelStand: s.tafelStand });
      } else if (rel - letztesBild >= BILD_ALLE) {
        letztesBild = rel;
        await bild(`lauf-${String(Math.round(rel)).padStart(3, "0")}`, { rel: +rel.toFixed(1) });
      }
      vorher = s;
      if (s.done) { ende = rel; break; }
    }
    await page.waitForTimeout(2500);
    const fin = await bild("ende", { rel: ende });
    const sonde = await page.evaluate((d) => { const A = window.__arena; const k = window.__olyArenaKader; const saat = k && k.seedByDisciplineId ? k.seedByDisciplineId[d] : 1; const r = A.buehneInhaltSonde(d, saat); return r ? { seiten: r.seiten, bloecke: r.bloecke, saat } : null; }, DISZ).catch((e) => ({ fehler: String(e).slice(0, 100) }));
    bericht.pruefungen = {
      dauerEchtzeitSek: ende == null ? null : +ende.toFixed(1), imBand: ende != null && ende >= BAND[0] && ende <= BAND[1],
      zeigerBewegtInPause, pausenSek, tafeln: tafelBilder, endstandKopf: fin && fin.kopf, endstandSonde: sonde, dauerRegelImUmschlag: fin && fin.dauerRegel,
    };
    console.log(JSON.stringify(bericht.pruefungen));
    appendFileSync(LOG, JSON.stringify({ name: "bericht", ...bericht }) + "\n");
    void start;
    await ctx.close();
  } finally {
    await browser.close();
  }
}
void main();
