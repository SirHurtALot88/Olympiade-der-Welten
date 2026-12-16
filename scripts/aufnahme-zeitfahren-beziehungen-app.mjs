// AUFNAHME PERSOENLICHKEIT UND BEZIEHUNGEN IM ZEITFAHREN IN DER ECHTEN APP (15.12., B3b): Standbilder der Feld-Etappe mit dem echten React-HUD, 1920x1080.
//   Bilder: persoenlichkeit (Angriff: Etikett mit Persoenlichkeitswort ueber dem Kopf, Einblender "Draufgaenger X greift an"), faden-freund (hellblauer Faden zwischen Freunden), faden-rivale (roter Faden),
//   beziehung-einblender (Einblender mit der Zeile "Beziehung"), kontakt (nur mit --kontakt=qa: Einblender nach Tackle/Anschieben zwischen Freunden und Rivalen).
// Voraussetzung: Produktions-Build laeuft auf einer Spielstand-KOPIE (OLY_APP_SQLITE_PATH=<kopie>, PORT=3217, kein Login). Aufruf:
//   AV_SAVE=<saveId> AV_TEAM=D-P AV_PORT=3217 flock /tmp/oly-aufnahme.lock node scripts/aufnahme-zeitfahren-beziehungen-app.mjs <ordner> [--saat=7] [--gebiet=frostpass] [--kontakt=neu|qa] [--bilder=a,b] [--abschnitte]
// Die Beziehungen kommen ueber den Messhebel beziehungenQa({dicht:true}) (jeder haelt von jedem etwas, im Wechsel Freund, Rivale, Bund, Erzfeind), weil die Regel auf dem Server aus ist und der Spielstand noch keine hat.
// Reine Anzeige und Werkzeug, keine Wertung, kein Spielstand.
import { chromium } from "playwright";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pruefKader } from "./lib/pruefkader.mjs";

const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const OUT = path.resolve(args.find((a) => !a.startsWith("--")) || "/tmp/zf-beziehungen-app");
const PORT = process.env.AV_PORT || "3217", SAVE = process.env.AV_SAVE, TEAM = process.env.AV_TEAM || "D-P";
const SAAT = Number(flag("saat", "7")), GEBIET = flag("gebiet", "frostpass"), KONTAKT = flag("kontakt", "neu"), ABSCHNITTE = args.includes("--abschnitte");
const KULISSE = { hoellenschlund: "etappe-vulkan", frostpass: "bergzeitfahren-alpen", wuestenpfad: "wueste-hitze", moorwald: "etappe-mittelgebirge" }[GEBIET];
const WUNSCH = flag("bilder", KONTAKT === "qa" ? "kontakt" : "persoenlichkeit,faden-freund,faden-rivale,beziehung").split(",");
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
  await page.evaluate((a) => { const A = window.__arena; if (a.fam) A.kaderSetzen({ heim: a.fam.heim.slice(0, 6), gast: a.fam.gast.slice(0, 6) }); A.bahnKontakt(a.kontakt); if (a.ab) A.streckenAbschnitte(true); A.zeitfahrenRundfahrt(a.satz); A.beziehungenQa({ dicht: true }); A.kulisseQa(a.kulisse); A.saatQa(a.saat); }, { fam, satz, kulisse: KULISSE, ab: ABSCHNITTE, saat: SAAT, kontakt: KONTAKT });
  await page.evaluate(() => window.__arena.setDisc("time-trial"));
  await page.waitForTimeout(1500);
  await arenaAnsehen();
  await page.evaluate(() => window.__arena.zfAnsicht("iso"));
  await page.evaluate((w) => window.__arena.zfIsoWelt(w), GEBIET);
  await page.evaluate(() => { const play = document.getElementById("play"); if (play && !/Pause/i.test(play.textContent || "")) play.click(); });
  const pause = () => page.evaluate(() => document.getElementById("play").click());
  const LIES = () => page.evaluate(() => {
    const A = window.__arena, p = A.zfProbe(), k = A.zfIsoProbe(), b = A.zfBeziehungen(), h = A.hudErlebnis();
    const id = {}; for (const q of b.pers) id[q.n] = q.id;
    return { karte: !!document.querySelector('[data-testid="arena-zf-einblender"]'), rennT: p.rennT, done: p.done, einstellung: k.einstellung, fokus: k.fokus, grund: k.grund, bild: k.bild.map((q) => [q.id, q.x, q.y]),
      faden: b.faden.map((f) => ({ ...f, ida: id[f.a], idb: id[f.b] })), pers: b.pers,
      einb: h.zf && h.zf.regie && h.zf.regie.einb ? { art: h.zf.regie.einb.art, kopf: h.zf.regie.einb.kopf, titel: h.zf.regie.einb.titel, zeilen: h.zf.regie.einb.zeilen } : null,
      regelGrund: h.zf && h.zf.regie ? h.zf.regie.grund : "", etappe: h.zf && h.zf.rundfahrt ? h.zf.rundfahrt.etappe : null };
  });
  const im = (s, id) => { const q = s.bild.find((x) => x[0] === id); return !!q && q[1] > 80 && q[1] < 1840 && q[2] > 140 && q[2] < 760; };
  const schiess = async (name, was, extra) => { await page.mouse.move(2, 2); await page.waitForTimeout(250); const s = await LIES(); await page.screenshot({ path: path.join(OUT, `${name}.jpg`), type: "jpeg", quality: 88 }); bericht.bilder.push({ datei: `${name}.jpg`, was, rennT: +s.rennT.toFixed(2), einstellung: s.einstellung, grund: s.regelGrund || s.grund, einblender: s.einb, faden: s.faden, ...(extra || {}) }); };
  const t0 = Date.now(), fertig = new Set();
  const braucht = (n) => WUNSCH.includes(n) && !fertig.has(n);
  let letzte = -99;
  while (Date.now() - t0 < 780000) {
    await page.waitForTimeout(120);
    if (WUNSCH.every((w) => fertig.has(w))) { console.log("alle Bilder da: " + [...fertig].join(",")); break; }
    const s = await LIES();
    if (s.done || (s.etappe != null && s.etappe > 1)) { console.log("Etappe zu Ende, Bilder: " + [...fertig].join(",")); break; }
    if (s.rennT < 1.5 || s.rennT - letzte < 0.4) continue;
    const naeher = !/^Totale/.test(s.einstellung || "");   // in der Totale sind Etiketten und Faden-Wort absichtlich aus
    // Faden: beide Figuren im Bild, Faden voll eingeblendet (nach 0,6 s)
    for (const f of s.faden) {
      const alter = s.rennT - f.t0, rest = f.bis - s.rennT, name = f.art === "freund" ? "faden-freund" : "faden-rivale";   // Rennzeit in Rechensekunden: der Faden lebt nur etwa 0,6 davon
      if (braucht(name) && naeher && alter > 0.12 && rest > 0.2 && im(s, f.ida) && im(s, f.idb)) { await pause(); await schiess(name, `Faden ${f.wort}: ${f.a} und ${f.b}`); fertig.add(name); letzte = s.rennT; await pause(); break; }
    }
    // Einblender mit Beziehung (Zeile) oder eigener Beziehungs-Einblender
    if (braucht("beziehung") && naeher && s.karte && s.einb && (s.einb.art === "freund" || s.einb.art === "rivale" || (s.einb.zeilen || []).some((z) => z[0] === "Beziehung")) && im(s, s.fokus)) { await pause(); await page.waitForTimeout(700); await schiess("beziehung", `Einblender mit Beziehung: ${s.einb.kopf} · ${s.einb.titel}`); fertig.add("beziehung"); letzte = s.rennT; await pause(); continue; }
    // Persoenlichkeit: Angriff-Einblender (Titel mit Persoenlichkeitswort) UND Etikett im Bild
    if (braucht("persoenlichkeit") && naeher && s.karte && s.einb && s.einb.art === "angriff" && /^Angriff/.test(s.einb.kopf || "") && im(s, s.fokus)) { await pause(); await page.waitForTimeout(700); await schiess("persoenlichkeit", `Angriff mit Persönlichkeit: ${s.einb.titel}`); fertig.add("persoenlichkeit"); letzte = s.rennT; await pause(); continue; }
    if (braucht("kontakt") && naeher && s.karte && s.einb && /Anschieben|Hilfe|Rivale|Freund|Bund|Erzfeind/.test(s.einb.kopf || "") && (s.einb.zeilen || []).some((z) => z[0] === "Abstand") && im(s, s.fokus)) { await pause(); await page.waitForTimeout(700); await schiess("kontakt", `Kontakt: ${s.einb.kopf} · ${s.einb.titel}`); fertig.add("kontakt"); letzte = s.rennT; await pause(); continue; }
  }
  bericht.sonde = await page.evaluate(() => window.__arena.zfBeziehungen().zaehler);
} finally { await browser.close(); }
writeFileSync(path.join(OUT, "bericht.json"), JSON.stringify(bericht, null, 2));
console.log(JSON.stringify(bericht.bilder.map((b) => [b.datei, b.rennT, b.einstellung, b.grund])), bericht.konsole.length ? bericht.konsole : "keine Konsolenfehler");
