// AUFNAHME SCHIRI IM ZEITFAHREN IN DER ECHTEN APP (15.12., B3 angedockt): Standbilder der Feld-Etappe mit dem echten React-HUD, 1920x1080.
//   Bilder: schiri-pfiff (Schiri am Wegrand pfeift, Arm hoch, Einblender "Verwarnung/Zeitstrafe", Kamera auf Akteur und Ziel), schiri-karte (Karte in der erhobenen Hand, kurz nach dem Pfiff),
//   schiri-strafe (ein zweites, anderes Urteil; Platzverweis, wenn einer faellt, sonst Zeitstrafe).
// Voraussetzung wie scripts/aufnahme-zeitfahren-beziehungen-app.mjs (Produktions-Build auf einer Spielstand-KOPIE, PORT=3217). Aufruf:
//   AV_SAVE=<saveId> AV_TEAM=D-P AV_PORT=3217 flock /tmp/oly-aufnahme.lock node scripts/aufnahme-zeitfahren-schiri-app.mjs <ordner> [--saat=7] [--gebiet=frostpass] [--schiri=schiri-brando] [--haerte=1.3] [--bilder=a,b]
// Der Schiri kommt ueber den Messhebel schiriQa({id,sehen:true,haerte}) (die Regel steht auf dem Server aus, der Spielstand hat keinen Stempel); der Kontakt ueber bahnKontakt("qa") (viel haeufiger als im echten Spiel).
// Reine Anzeige und Werkzeug, keine Wertung, kein Spielstand.
import { chromium } from "playwright";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pruefKader } from "./lib/pruefkader.mjs";

const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const OUT = path.resolve(args.find((a) => !a.startsWith("--")) || "/tmp/zf-schiri-app");
const PORT = process.env.AV_PORT || "3217", SAVE = process.env.AV_SAVE, TEAM = process.env.AV_TEAM || "D-P";
const SAAT = Number(flag("saat", "7")), GEBIET = flag("gebiet", "frostpass"), KONTAKT = flag("kontakt", "qa"), SCHIRI = flag("schiri", "schiri-brando"), HAERTE = Number(flag("haerte", "1.3")), ABSCHNITTE = args.includes("--abschnitte");
const KULISSE = { hoellenschlund: "etappe-vulkan", frostpass: "bergzeitfahren-alpen", wuestenpfad: "wueste-hitze", moorwald: "etappe-mittelgebirge" }[GEBIET];
const WUNSCH = flag("bilder", "schiri-pfiff,schiri-karte,schiri-strafe").split(",");
mkdirSync(OUT, { recursive: true });
const fest = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome", "/opt/pw-browsers/chromium"].find(existsSync);
const bericht = { saat: SAAT, gebiet: GEBIET, kontakt: KONTAKT, abschnitte: ABSCHNITTE, bilder: [], konsole: [] };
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
  const satz = [{ art: "feld", typ: "flach", gebiet: GEBIET, modus: "team" }, { art: "zeitfahren", typ: "flach", gebiet: "wuestenpfad", modus: "team" }, { art: "feld", typ: "kopfstein", gebiet: "moorwald", modus: "team" }];
  const fam = pruefKader();   // 15.12.: Kader MIT Bild (keine kahlen Figuren), AV_FAMILIE=<n> waehlt die Paarung
  await page.evaluate((a) => { const A = window.__arena; if (a.fam) A.kaderSetzen({ heim: a.fam.heim.slice(0, 6), gast: a.fam.gast.slice(0, 6) }); A.bahnKontakt(a.kontakt); if (a.ab) A.streckenAbschnitte(true); A.zeitfahrenRundfahrt(a.satz); A.beziehungenQa({ dicht: true }); A.schiriQa({ id: a.schiri, sehen: true, haerte: a.haerte }); A.kulisseQa(a.kulisse); A.saatQa(a.saat); }, { fam, satz, kulisse: KULISSE, ab: ABSCHNITTE, saat: SAAT, kontakt: KONTAKT, schiri: SCHIRI, haerte: HAERTE });
  await page.evaluate(() => window.__arena.setDisc("time-trial"));
  await page.waitForTimeout(1500);
  await arenaAnsehen();
  await page.evaluate(() => window.__arena.zfAnsicht("iso"));
  await page.evaluate((w) => window.__arena.zfIsoWelt(w), GEBIET);
  await page.evaluate(() => { const play = document.getElementById("play"); if (play && !/Pause/i.test(play.textContent || "")) play.click(); });
  const pause = () => page.evaluate(() => document.getElementById("play").click());
  const LIES = () => page.evaluate(() => {
    const A = window.__arena, p = A.zfProbe(), k = A.zfIsoProbe(), b = A.zfBeziehungen(), h = A.hudErlebnis(), sc = A.zfSchiri();
    return { karte: !!document.querySelector('[data-testid="arena-zf-einblender"]'), rennT: p.rennT, done: p.done, einstellung: k.einstellung, fokus: k.fokus, grund: k.grund, bild: k.bild.map((q) => [q.id, q.x, q.y]),
      schiri: sc.pfiff, schiriName: sc.schiri && sc.schiri.name, zaehler: sc.zaehler, faden: b.faden.map((f) => [f.a, f.b, f.art]),
      einb: h.zf && h.zf.regie && h.zf.regie.einb ? { art: h.zf.regie.einb.art, kopf: h.zf.regie.einb.kopf, titel: h.zf.regie.einb.titel, zeilen: h.zf.regie.einb.zeilen } : null,
      regelGrund: h.zf && h.zf.regie ? h.zf.regie.grund : "", etappe: h.zf && h.zf.rundfahrt ? h.zf.rundfahrt.etappe : null };
  });
  const im = (s, id) => { const q = s.bild.find((x) => x[0] === id); return !!q && q[1] > 80 && q[1] < 1840 && q[2] > 140 && q[2] < 760; };
  const schiess = async (name, was, extra) => { await page.mouse.move(2, 2); await page.waitForTimeout(250); const s = await LIES(); await page.screenshot({ path: path.join(OUT, `${name}.jpg`), type: "jpeg", quality: 88 }); bericht.bilder.push({ datei: `${name}.jpg`, was, rennT: +s.rennT.toFixed(2), einstellung: s.einstellung, grund: s.regelGrund || s.grund, einblender: s.einb, faden: s.faden, ...(extra || {}) }); };
  const t0 = Date.now(), fertig = new Set(), symbole = new Set();
  const braucht = (n) => WUNSCH.includes(n) && !fertig.has(n);
  const schiriEinb = (s) => s.karte && s.einb && s.einb.art === "schiri";
  let letzte = -99;
  while (Date.now() - t0 < 780000) {
    await page.waitForTimeout(100);
    if (WUNSCH.every((w) => fertig.has(w))) { console.log("alle Bilder da: " + [...fertig].join(",")); break; }
    const s = await LIES();
    if (s.done || (s.etappe != null && s.etappe > 1)) { console.log("Etappe zu Ende, Bilder: " + [...fertig].join(",")); break; }
    if (s.rennT < 1.5 || !s.schiri || !schiriEinb(s)) continue;
    const alter = s.rennT - s.schiri.t0, pfiffZeit = (s.schiri.bis - s.schiri.t0);
    const naeher = !/^Totale/.test(s.einstellung || "");
    if (!naeher || !im(s, s.fokus)) continue;
    // Pfiff: kurz nach dem Urteil, der Arm ist oben
    if (braucht("schiri-pfiff") && alter > pfiffZeit * 0.22 && alter < pfiffZeit * 0.37) { await pause(); await page.waitForTimeout(500); await page.waitForFunction(() => { const b = document.querySelector(".bbugcallout"); return !b || b.getBoundingClientRect().top >= 420 || getComputedStyle(b).opacity === "0"; }, null, { timeout: 3000 }).catch(() => bericht.konsole.push("Banner blieb oben")); await schiess("schiri-pfiff", `Pfiff: ${s.einb.kopf} · ${s.einb.titel}`, { schiri: s.schiri, schiriName: s.schiriName }); fertig.add("schiri-pfiff"); symbole.add(s.schiri.symbol + "@" + s.schiri.t0); await pause(); continue; }
    // Karte: in der erhobenen Hand, in der Mitte des Moments
    if (braucht("schiri-karte") && !symbole.has(s.schiri.symbol + "@" + s.schiri.t0) && alter > pfiffZeit * 0.5 && alter < pfiffZeit * 0.75) { await pause(); await page.waitForTimeout(400); await schiess("schiri-karte", `Karte gezeigt: ${s.einb.kopf} · ${s.einb.titel}`, { schiri: s.schiri, schiriName: s.schiriName }); fertig.add("schiri-karte"); symbole.add(s.schiri.symbol + "@" + s.schiri.t0); await pause(); continue; }
    // ein anderer Moment (anderes Urteil), Karte sichtbar
    if (braucht("schiri-strafe") && fertig.size >= 2 && s.rennT > 6 && s.einstellung !== "Spalten-Sturz" && !symbole.has(s.schiri.symbol + "@" + s.schiri.t0) && alter > pfiffZeit * 0.5 && alter < pfiffZeit * 0.75) { await pause(); await page.waitForTimeout(400); await schiess("schiri-strafe", `Weiteres Urteil: ${s.einb.kopf} · ${s.einb.titel}`, { schiri: s.schiri, schiriName: s.schiriName }); fertig.add("schiri-strafe"); await pause(); continue; }
  }
  bericht.sonde = await page.evaluate(() => { const z = window.__arena.zfSchiri(); return { zaehler: z.zaehler, protokoll: z.protokoll.map((p) => [p.art, p.entscheidung, +p.abstandM.toFixed(2)]), zuschlaege: z.zuschlaege, vomPlatz: z.vomPlatz }; });
} finally { await browser.close(); }
writeFileSync(path.join(OUT, "bericht.json"), JSON.stringify(bericht, null, 2));
console.log(JSON.stringify(bericht.bilder.map((b) => [b.datei, b.rennT, b.einstellung, b.einblender && b.einblender.kopf])), bericht.konsole.length ? bericht.konsole : "keine Konsolenfehler");
