// AUFNAHME RUNDFAHRT R7 IN DER ECHTEN APP (15.12.): Standbilder der Feld-Etappe mit dem echten React-HUD (Gruppenleiste, Rangband, Einblender), 1920x1080.
//   Bilder: feld (Gruppenbild mit Gruppenleiste), regie-spitze, regie-feld, regie-verfolger (drei Einstellungen der Regie), abloesung (Zweier-Einstellung mit Einblender), angriff-einblender (R6 in der App).
// Voraussetzung: Produktions-Build laeuft auf einer Spielstand-KOPIE (OLY_APP_SQLITE_PATH=<kopie>, PORT=3217, kein Login). Aufruf:
//   AV_SAVE=<saveId> AV_TEAM=D-P AV_PORT=3217 flock /tmp/oly-aufnahme.lock node scripts/aufnahme-zeitfahren-feld-r7-app.mjs <ordner> [--saat=7] [--gebiet=frostpass] [--typ=flach] [--modus=team|solo] [--abschnitte]
// Reine Anzeige und Werkzeug, keine Wertung, kein Spielstand (der Rundfahrt-Satz kommt ueber den Messhebel zeitfahrenRundfahrt im Browser).
import { chromium } from "playwright";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const OUT = path.resolve(args.find((a) => !a.startsWith("--")) || "/tmp/feld-r7-app");
const PORT = process.env.AV_PORT || "3217", SAVE = process.env.AV_SAVE, TEAM = process.env.AV_TEAM || "D-P";
const SAAT = Number(flag("saat", "7")), GEBIET = flag("gebiet", "frostpass"), TYP = flag("typ", "flach"), MODUS = flag("modus", "team"), ABSCHNITTE = args.includes("--abschnitte");
const KULISSE = { hoellenschlund: "etappe-vulkan", frostpass: "bergzeitfahren-alpen", wuestenpfad: "wueste-hitze", moorwald: "etappe-mittelgebirge" }[GEBIET];
const WUNSCH = (flag("bilder", "feld,regie,abloesung,frei-abloesung,angriff")).split(",");
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome", "/opt/pw-browsers/chromium"].find(existsSync);
const bericht = { saat: SAAT, gebiet: GEBIET, typ: TYP, modus: MODUS, abschnitte: ABSCHNITTE, bilder: [], konsole: [] };
const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu", "--no-sandbox"] });
try {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, colorScheme: "dark" });
  const page = await ctx.newPage();
  page.setDefaultTimeout(240000);
  page.on("pageerror", (e) => bericht.konsole.push("pageerror: " + e.message));
  page.on("console", (m) => { if (m.type() === "error") bericht.konsole.push(m.text().slice(0, 200)); });
  await page.addInitScript(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined; });
  await page.goto(`http://localhost:${PORT}/foundation?view=matchday-arena&team=${TEAM}&saveId=${SAVE}`, { waitUntil: "domcontentloaded", timeout: 600000 });
  for (const n of [/^Erledigt$/, /^Später$/, /^Verstanden$/]) { const b = page.getByRole("button", { name: n }); if (await b.first().isVisible().catch(() => false)) await b.first().click().catch(() => undefined); }
  const zur = page.getByText(/Zur (Battle )?Arena/i).first();
  await zur.waitFor({ state: "visible", timeout: 120000 }).catch(() => console.log("kein Zur-Arena-Knopf"));
  await zur.click().catch(() => undefined);
  const st = page.getByTestId("arena-vorstellung-start");
  await Promise.race([st.waitFor({ state: "visible", timeout: 120000 }), page.getByTestId("arena-hud-erlebnis").waitFor({ state: "visible", timeout: 120000 })]).catch(() => undefined);
  if (await st.isVisible().catch(() => false)) { await st.click().catch(() => undefined); await page.waitForTimeout(2500); }
  await page.getByTestId("arena-hud-erlebnis").waitFor({ state: "visible", timeout: 120000 }).catch(() => undefined);
  const arenaAnsehen = async () => { const b = page.getByText(/Arena ansehen/).first(); if (await b.isVisible().catch(() => false)) { await b.click().catch(() => undefined); await page.waitForTimeout(800); } };
  await arenaAnsehen();
  await page.waitForFunction(() => window.__arena && window.__arena.zfProbe, null, { timeout: 120000 });
  const satz = [{ art: "feld", typ: TYP, gebiet: GEBIET, modus: MODUS }, { art: "zeitfahren", typ: "flach", gebiet: "wuestenpfad", modus: MODUS }, { art: "feld", typ: "kopfstein", gebiet: "moorwald", modus: MODUS }];
  await page.evaluate((a) => { const A = window.__arena; A.bahnKontakt("neu"); if (a.ab) A.streckenAbschnitte(true); A.zeitfahrenRundfahrt(a.satz); A.kulisseQa(a.kulisse); A.saatQa(a.saat); }, { satz, kulisse: KULISSE, ab: ABSCHNITTE, saat: SAAT });
  await page.evaluate(() => window.__arena.setDisc("time-trial"));
  await page.waitForTimeout(1500);
  await arenaAnsehen();
  await page.evaluate(() => window.__arena.zfAnsicht("iso"));
  await page.evaluate((w) => window.__arena.zfIsoWelt(w), GEBIET);
  await page.evaluate(() => { const play = document.getElementById("play"); if (play && !/Pause/i.test(play.textContent || "")) play.click(); });
  const pause = () => page.evaluate(() => document.getElementById("play").click());
  const LIES = () => page.evaluate(() => {
    const A = window.__arena, p = A.zfProbe(), k = A.zfIsoProbe(), f = A.zfFeld(), h = A.hudErlebnis();
    return { karte: !!document.querySelector('[data-testid="arena-zf-einblender"]'), rennT: p.rennT, done: p.done, einstellung: k.einstellung, stufe: k.stufe, fokus: k.fokus, grund: k.grund, bild: k.bild.map((q) => [q.id, q.x, q.y]), gruppen: f.gruppen, faktor: f.faktor,
      einb: h.zf && h.zf.regie && h.zf.regie.einb ? { art: h.zf.regie.einb.art, kopf: h.zf.regie.einb.kopf, titel: h.zf.regie.einb.titel } : null, regelGrund: h.zf && h.zf.regie ? h.zf.regie.grund : "", etappe: h.zf && h.zf.rundfahrt ? h.zf.rundfahrt.etappe : null };
  });
  const im = (s, id) => { const q = s.bild.find((x) => x[0] === id); return !!q && q[1] > 60 && q[1] < 1180 && q[2] > 100 && q[2] < 372; };
  const schiess = async (name, was, extra) => { await page.mouse.move(2, 2); await page.waitForTimeout(250); const s = await LIES(); await page.screenshot({ path: path.join(OUT, `${name}.jpg`), type: "jpeg", quality: 88 }); bericht.bilder.push({ datei: `${name}.jpg`, was, rennT: +s.rennT.toFixed(2), einstellung: s.einstellung, grund: s.regelGrund || s.grund, gruppen: s.gruppen && s.gruppen.map((g) => ({ name: g.name, n: g.n, ab: g.ab })), einblender: s.einb, ...(extra || {}) }); };
  const t0 = Date.now(), fertig = new Set();
  const braucht = (n) => WUNSCH.some((w) => n.startsWith(w)) && !fertig.has(n);
  let letzte = null;
  while (Date.now() - t0 < 600000) {
    await page.waitForTimeout(120);
    if (WUNSCH.every((w) => [...fertig].some((f) => f.startsWith(w)))) { console.log("alle Bilder da: " + [...fertig].join(",")); break; }
    const s = await LIES();
    if (s.done || (s.etappe != null && s.etappe > 1)) { console.log("Etappe zu Ende, Bilder: " + [...fertig].join(",")); break; }
    if (s.rennT < 1.5) continue;
    const gr = s.gruppen || [];
    // 1) Feld: Gruppen-Einstellung, groesste Gruppe mindestens fuenf, fast alle im Bild
    if (braucht("feld") && s.einstellung === "Gruppenbild") {
      const g = gr.slice().sort((a, b) => b.n - a.n)[0];
      if (g && g.n >= 5 && g.mitglieder.filter((m) => im(s, m.id)).length >= Math.ceil(0.85 * g.n)) { await pause(); await schiess("feld", `Hauptfeld (${g.n} Läufer) im Bild, darüber die Gruppenleiste mit allen Gruppen und den Abständen`, { gruppe: { name: g.name, n: g.n } }); fertig.add("feld"); await pause(); continue; }
    }
    // 2) Regie: drei verschiedene Einstellungen (Spitze, Hauptfeld/Feld, Verfolger), je ein Bild
    if (s.einstellung === "Gruppenbild") {
      const art = /^Spitze/.test(s.regelGrund) ? "regie-spitze" : /^(Hauptfeld|Feld)/.test(s.regelGrund) ? "regie-feld" : /^Verfolger/.test(s.regelGrund) ? "regie-verfolger" : null;
      if (art && braucht(art) && im(s, s.fokus) && s.rennT - (letzte || 0) > 0.4) { await pause(); await schiess(art, `Regie: ${s.regelGrund}`); fertig.add(art); letzte = s.rennT; await pause(); continue; }
    }
    // 3) Abloesung: Zweier-Einstellung mit dem Einblender
    if (braucht("abloesung") && /^Ablösung/.test(s.regelGrund) && s.karte && s.einb && /Ablösung/.test(s.einb.kopf || "") && im(s, s.fokus)) { await pause(); await page.waitForTimeout(900); await schiess("abloesung", `Ablösung: ${s.regelGrund}`); fertig.add("abloesung"); await pause(); continue; }
    // 3b) Abloesung ohne Einblender (freie Sicht auf den, der ausschert, und den, der vorbeizieht)
    if (braucht("frei-abloesung") && /^Ablösung/.test(s.regelGrund) && !s.einb && im(s, s.fokus)) { await pause(); await schiess("frei-abloesung", `Ablösung ohne Einblender: ${s.regelGrund}`); fertig.add("frei-abloesung"); await pause(); continue; }
    // 4) R6-Einblender (Angriff) in der App
    if (braucht("angriff") && s.einb && s.einb.art === "angriff" && /^Angriff/.test(s.einb.kopf || "")) { await pause(); await schiess("angriff-einblender", `R6-Einblender in der App: ${s.einb.kopf} · ${s.einb.titel}`); fertig.add("angriff-einblender"); await pause(); continue; }
  }
  bericht.sonde = await page.evaluate(() => { const f = window.__arena.zfFeld(); return { zaehler: f.zaehler }; });
} finally { await browser.close(); }
writeFileSync(path.join(OUT, "bericht.json"), JSON.stringify(bericht, null, 2));
console.log(JSON.stringify(bericht.bilder.map((b) => [b.datei, b.rennT, b.einstellung, b.grund])), bericht.konsole.length ? bericht.konsole : "keine Konsolenfehler");
