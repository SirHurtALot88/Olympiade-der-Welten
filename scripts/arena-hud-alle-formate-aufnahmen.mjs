// SICHTPRUEFUNG ARENA-HUD IN ALLEN 20 DISZIPLINEN UND ALLEN FORMAT-VARIANTEN (07.12., docs/design/arena-hud-alle-formate-07-12.md).
// Chris 07.12.: „basketball plötzlich mit altem HUD? … bitte auch sauber updaten! mit sicht check“.
//
// Je Paar (Disziplin 1 / Disziplin 2 eines Spieltags, Formate fest in der Ziehung) wird der Spieltag auf einer SPIELSTAND-KOPIE
// vorbereitet (scripts/arena-alle-disziplinen-vorbereiten.ts mit AHD_D2/AHD_FORMATE), dann in der echten App:
//   Disziplin 1: Vorstellung -> Zur Arena -> mitten im Spiel (1920x1080 und 2560x1440) -> Quick-Sim bis zum Ende;
//   Wechsel: Paar "chris" genau wie Chris (Zur Seite -> Seite mit zugeklappter Arena -> Weiter auf der Seite), sonst der Knopf
//            „Weiter: Disziplin 2“ in der Kopfleiste der Vollflaeche;
//   Disziplin 2: Vorstellung -> Zur Arena -> mitten im Spiel (beide Groessen).
// Zu jeder Aufnahme Messwerte (Vollflaeche an, HUD an, alte Kaesten sichtbar, Seitenscroll, abgeschnittener Text).
//
// Voraussetzung: App auf der KOPIE (Port AHF_PORT, Standard 3377), z. B. Produktions-Build:
//   OLY_APP_SQLITE_PATH=<kopie> OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0 NODE_ENV=production PORT=3377 npx tsx server.ts
// Aufruf (nur EIN Browser zugleich):
//   AHF_SQLITE=<kopie> AHF_BASIS=<unberuehrte kopie> AHF_SAVE=<saveId> AHF_TEAM=D-P AHF_MATCHDAY=matchday-2 \
//     flock -w 1800 /tmp/oly-aufnahme.lock timeout 7200 node scripts/arena-hud-alle-formate-aufnahmen.mjs <ausgabeOrdner> [paar,...]
import { chromium } from "playwright";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, appendFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const W = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = process.env.AHF_PORT || "3377";
const SAVE = process.env.AHF_SAVE;
const TEAM = process.env.AHF_TEAM || "D-P";
const SQLITE = process.env.AHF_SQLITE;
const BASIS = process.env.AHF_BASIS;
const MD = process.env.AHF_MATCHDAY || "matchday-1";
if (!SAVE || !SQLITE || !BASIS) throw new Error("AHF_SAVE, AHF_SQLITE (Kopie) und AHF_BASIS (unberuehrte Kopie) setzen");
const OUT = path.resolve(process.argv[2] || "docs/design/arena-hud-alle-formate-07-12");
mkdirSync(OUT, { recursive: true });
const LOG = path.join(OUT, "messung.jsonl");

// 27 Kombinationen: 13 Formate in 6 Disziplinen + 14 Disziplinen mit einem Format.
const PAARE = [
  { id: "chris", d1: "football", d2: "basketball", formate: "football:goalline,basketball:dreier", wie: "seite" },
  { id: "p02", d1: "football", d2: "basketball", formate: "football:spiel,basketball:spiel" },
  { id: "p03", d1: "hockey", d2: "breaking", formate: "hockey:feld,breaking:tagteam" },
  { id: "p04", d1: "hockey", d2: "breaking", formate: "hockey:shootout,breaking:gauntlet" },
  { id: "p05", d1: "gewichtheben", d2: "spurt", formate: "gewichtheben:hantel,spurt:klassisch" },
  { id: "p06", d1: "gewichtheben", d2: "spurt", formate: "gewichtheben:schicht,spurt:hatz" },
  { id: "p07", d1: "tdm", d2: "spurt", formate: "spurt:hyrox" },
  { id: "p08", d1: "battlefield", d2: "mini-dm", formate: "" },
  { id: "p09", d1: "tennis", d2: "fechten", formate: "" },
  { id: "p10", d1: "showcase", d2: "wettessen", formate: "" },
  { id: "p11", d1: "speed-schach", d2: "eiskunstlauf", formate: "" },
  { id: "p12", d1: "time-trial", d2: "staffel", formate: "" },
  { id: "p13", d1: "takeshis-castle", d2: "climbing", formate: "" },
  { id: "p14", d1: "i-spy", d2: "football", formate: "football:goalline" },
  // Stichprobe Bahn -> Buehne in einem Spieltag (Wechsel ueber den Knopf in der Kopfleiste).
  { id: "stich", d1: "staffel", d2: "tennis", formate: "" },
];
const NUR_1920 = process.env.AHF_NUR_1920 === "1";
const WAHL = process.argv[3] ? new Set(process.argv[3].split(",")) : null;
const fest = ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);

const MASSE = `(() => {
  const vw = innerWidth, vh = innerHeight;
  const sichtbar = (e) => { if (!e) return false; const b = e.getBoundingClientRect(); const st = getComputedStyle(e); return b.width > 1 && b.height > 1 && st.visibility !== "hidden" && st.display !== "none"; };
  const buehne = document.querySelector(".oly-arena-buehne");
  const wurzel = document.querySelector(".oly-battle-arena");
  const hud = document.querySelector(".oly-hud-erlebnis");
  const abgeschnitten = [];
  if (hud) for (const e of hud.querySelectorAll("*")) {
    if (!sichtbar(e) || e.children.length) continue;
    const st = getComputedStyle(e);
    if ((st.overflow === "hidden" || st.textOverflow === "ellipsis") && e.scrollWidth > e.clientWidth + 2 && e.textContent.trim().length > 2 && abgeschnitten.length < 8) abgeschnitten.push(e.textContent.trim().slice(0, 40));
  }
  const alt = {
    kastenBattleArena: Array.from(document.querySelectorAll("h3")).some((h) => sichtbar(h) && /^Battle Arena ·/.test(h.textContent.trim())),
    untenraum: sichtbar(document.querySelector("#p2 .frame>.untenraum")),
    ticker: sichtbar(document.querySelector("#p2 .tickerbox")),
    spielaufbau: sichtbar(document.querySelector("#p2 .arenaHaupt>.scoreline")) || sichtbar(document.querySelector("#p2 .arenaHaupt>.hud-kopf")),
    alteLeiste: sichtbar(document.querySelector("#p2 .ctrl>#reset")),
  };
  const a = window.__arena; const h = a && a.hudErlebnis ? a.hudErlebnis() : null;
  const spieltag = document.querySelector('[data-testid="oly-arena-spieltag"]');
  return { vw, vh, scroll: [document.scrollingElement.scrollWidth, document.scrollingElement.scrollHeight],
    voll: buehne ? buehne.getAttribute("data-voll") : null, seiteZu: buehne ? buehne.getAttribute("data-seite-zu") : null,
    hudErlebnis: wurzel ? wurzel.getAttribute("data-hud-erlebnis") : null, hudSichtbar: sichtbar(hud),
    karten: document.querySelectorAll(".oly-hud-erlebnis .sk").length, duSteuerst: sichtbar(document.querySelector('[data-testid="arena-regie-du"]')),
    weiterKnopf: sichtbar(document.querySelector('[data-testid="oly-arena-buehne-weiter"]')), alt, abgeschnitten,
    disc: h ? h.disc : null, stand: h ? h.stand : null, uhr: h ? h.uhr : null, fortschritt: h ? h.fortschritt : null,
    spielEnde: spieltag ? spieltag.getAttribute("data-spiel-ende") : null };
})()`;

function vorbereiten(paar) {
  for (let versuch = 0; versuch < 3; versuch += 1) {
    const p = spawnSync("npx", ["tsx", "scripts/arena-alle-disziplinen-vorbereiten.ts", SAVE, TEAM, paar.d1], {
      cwd: W, encoding: "utf8", timeout: 1_200_000,
      env: { ...process.env, OLY_APP_SQLITE_PATH: SQLITE, AHD_BASIS: BASIS, AHD_MATCHDAY: MD, AHD_D2: paar.d2, AHD_FORMATE: paar.formate,
        OLY_AUTO_EXPORT_SAVES: "0", OLY_AUTO_EXPORT_PUSH: "0" },
    });
    const letzte = (p.stdout + p.stderr).trim().split("\n").slice(-1)[0];
    console.log(`  vorbereitet: ${letzte}`);
    if (p.status === 0 && /status=ready/.test(letzte)) return true;
  }
  return false;
}

async function main() {
  const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu"] });
  try {
    for (const paar of PAARE) {
      if (WAHL && !WAHL.has(paar.id)) continue;
      console.log(`=== ${paar.id}: ${paar.d1} / ${paar.d2} (${paar.formate || "Standard"})`);
      if (!vorbereiten(paar)) { console.log("  Vorbereitung gescheitert"); continue; }
      const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, colorScheme: "dark" });
      const page = await ctx.newPage();
      const fehler = [];
      page.on("pageerror", (e) => fehler.push("pageerror: " + e.message.slice(0, 200)));
      const messe = async (name) => {
        await page.mouse.move(2, 2);
        await page.screenshot({ path: path.join(OUT, `${paar.id}-${name}.png`) });
        const m = await page.evaluate(MASSE).catch((e) => ({ fehler: String(e).slice(0, 160) }));
        appendFileSync(LOG, JSON.stringify({ paar: paar.id, name, ...m }) + "\n");
        console.log(`  ${name}: voll=${m.voll} seiteZu=${m.seiteZu} hud=${m.hudErlebnis}/${m.hudSichtbar} karten=${m.karten} du=${m.duSteuerst} weiter=${m.weiterKnopf} alt=${JSON.stringify(m.alt)} scroll=${JSON.stringify(m.scroll)} abg=${(m.abgeschnitten || []).length} disc=${m.disc} stand=${m.stand} uhr=${m.uhr}`);
        return m;
      };
      const beideGroessen = async (name) => {
        await messe(`${name}-1920`);
        if (NUR_1920) return;
        await page.setViewportSize({ width: 2560, height: 1440 });
        await page.waitForTimeout(1800);
        await messe(`${name}-2560`);
        await page.setViewportSize({ width: 1920, height: 1080 });
        await page.waitForTimeout(1200);
      };
      const spielAnsehen = async (teil, disc) => {
        const st = page.getByTestId("arena-vorstellung-start");
        await st.waitFor({ state: "visible", timeout: 300_000 }).catch(() => console.log(`  keine Vorstellung (${disc})`));
        await page.waitForTimeout(1200);
        await messe(`${teil}-${disc}-vorstellung-1920`);
        await st.click().catch(() => undefined);
        await page.waitForTimeout(2000);
        // Spiel starten, falls der Motor auf den Start wartet; Tempo bleibt natuerlich (keine Zeitlupe, kein Vorspulen).
        await page.evaluate(() => {
          const play = document.getElementById("play");
          const md = document.querySelector(".minidmffa");
          const mdStart = document.getElementById("mdffaStart");
          if (md && md.offsetParent && mdStart && !/Pause/i.test(mdStart.textContent || "")) mdStart.click();
          else if (play && !/Pause/i.test(play.textContent || "")) play.click();
        });
        await page.waitForTimeout(9000);
        await beideGroessen(`${teil}-${disc}-lauf`);
      };
      const url = `http://localhost:${PORT}/foundation?view=matchdayArena&team=${TEAM}&saveId=${SAVE}`;
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 600_000 });
      for (const n of [/^Erledigt$/, /^Später$/, /^Verstanden$/]) { const b = page.getByRole("button", { name: n }); if (await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => undefined); }
      // „Vor dem Anpfiff“: erst „Zur Battle Arena“ (isVisible wartet nicht, deshalb waitFor).
      const zur = page.getByText(/Zur Battle Arena/).first();
      await zur.waitFor({ state: "visible", timeout: 120_000 }).then(() => zur.click()).catch(() => console.log("  kein 'Zur Battle Arena'"));

      await spielAnsehen("d1", paar.d1);
      await page.getByTestId("oly-arena-buehne-quicksim").click().catch(() => console.log("  kein Quick-Sim-Knopf"));
      await page.waitForFunction(() => { const e = document.querySelector('[data-testid="oly-arena-spieltag"]'); return !!e && !!e.getAttribute("data-spiel-ende"); }, null, { timeout: 300_000 })
        .catch(() => console.log("  kein Spielende"));
      // Buchung abwarten: erst danach erscheint „Weiter: Disziplin 2“.
      await page.getByTestId("oly-arena-buehne-weiter").waitFor({ state: "visible", timeout: 120_000 }).catch(() => console.log("  kein Weiter-Knopf in der Kopfleiste"));
      await page.waitForTimeout(1500);
      await beideGroessen(`d1-${paar.d1}-ende`);

      if (paar.wie === "seite") {
        await page.getByTestId("oly-arena-vollflaeche-aus").click().catch(() => console.log("  kein Knopf 'Seite'"));
        await page.waitForTimeout(1500);
        await page.getByTestId("oly-arena-buehne-zurueck").scrollIntoViewIfNeeded().catch(() => undefined);
        await messe("w-seite-zugeklappt-1920");
        const weiter = page.getByTestId("arena-wechsel-weiter");
        await weiter.scrollIntoViewIfNeeded().catch(() => undefined);
        await page.waitForTimeout(600);
        await messe("w-seite-wechsel-1920");
        await weiter.click().catch(() => console.log("  kein Weiter auf der Seite"));
      } else {
        await page.getByTestId("oly-arena-buehne-weiter").click().catch(() => console.log("  kein Weiter in der Kopfleiste"));
      }
      await page.waitForTimeout(2500);
      await spielAnsehen("d2", paar.d2);
      if (fehler.length) { console.log("  Fehler:", JSON.stringify(fehler.slice(0, 5))); appendFileSync(LOG, JSON.stringify({ paar: paar.id, name: "fehler", fehler: fehler.slice(0, 8) }) + "\n"); }
      await ctx.close();
      await new Promise((r) => setTimeout(r, 8000));
    }
  } finally {
    await browser.close();
  }
}
void main();
