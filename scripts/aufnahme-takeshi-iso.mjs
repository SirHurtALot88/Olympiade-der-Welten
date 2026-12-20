// AUFNAHME TAKESHI-ISO (Scheibe 1 bis 3c, 18.12.): Bilder der Iso-Probe aus der Motor-Seite, ohne Dev-Server, ohne Spiel.
//   flock /tmp/oly-aufnahme.lock node scripts/aufnahme-takeshi-iso.mjs [--ausgabe=<ordner>] [--viewport=1920x1080] [--skala=1] [--saat=7] [--nur=<name,name>] [--t=<s> --kamera=<name>] [--gestellt --liste=s2|s2b]
// Seit Scheibe 3c (Standard, --liste=s3c): die Vorschau spielt die RECHNUNG ab (tkPoolRennen); die Zeitpunkte je Szene kommen aus dem Ereignis-Zeitplan dieser Saat (--saat=<n>), die Ausgabe heisst s3c/<saat>-<szene>.png.
// Mit --gestellt die feste Szene aus Scheibe 1/2 (Rueckfall; Listen s2 und s2b).
// Ruft window.__arena.setDisc("takeshis-castle") und window.__arena.tkIsoVorschau({t, kamera, saat}) (arena-engine/61-15) und speichert je Szene ein PNG der Leinwand #cv.
// --ts=<s,s,s> --kamera=<name> --name=<praefix>: mehrere Einzelbilder (Datei <praefix>-<t>.png).
// Standard-Ausgabe: /mnt/project-files/disziplin-bau/takeshi/s2/. Die Zeiten der Standard-Szenen kommen aus dem Zeitplan (window.__arena.tkIsoPlan()), nicht aus festen Zahlen; --t=<s> --kamera=<name> fuer ein einzelnes Bild, --plan druckt den Zeitplan. Die Vorschau wartet, bis Bilder und Figuren geladen sind (Rueckgabe `bereit`).
// Leinwand: das Spiel skaliert die logische Leinwand (1240 x 470) nur per CSS; leinwandScharf (51-01) legt den Zeichenpuffer auf die echte Anzeigegroesse.
// Mit --skala=2 (deviceScaleFactor) wird das Bild auf hochaufloesenden Schirmen geprueft. Reine Anzeige: keine Wertung, kein Spielstand.
import { chromium } from "playwright";
import { createReadStream, existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = path.join(WURZEL, "public");
const args = process.argv.slice(2);
const flag = (n, d) => { const a = args.find((x) => x.startsWith("--" + n + "=")); return a ? a.slice(n.length + 3) : d; };
const GESTELLT = args.includes("--gestellt");
const AUSGABE = path.resolve(flag("ausgabe", GESTELLT ? "/mnt/project-files/disziplin-bau/takeshi/s2" : flag("kurs", "kurz") === "lang" ? "/mnt/project-files/disziplin-bau/takeshi/s5-o05-o07" : "/mnt/project-files/disziplin-bau/takeshi/s3c"));
const [VB, VH] = flag("viewport", "1920x1080").split("x").map(Number);
const SKALA = Number(flag("skala", "1"));
const SAAT = Number(flag("saat", "7"));
const NUR = flag("nur", "") ? flag("nur", "").split(",") : null;

// Standard-Szenen: Name, Zeit in Sekunden (aus dem Zeitplan P = tkIsoPlan()), Kamera (weggelassen = Regie-Spur)
const EINZEL = flag("t", "") !== "";
// --kamera=gx,gy,T,h = freie Kamera (Weltmitte in m, Pixel je Rautenbreite, Fokushoehe), sonst der Name einer Voreinstellung
const kameraWert = (k) => (k && k.includes(",") ? (([gx, gy, T, h]) => ({ gx, gy, T, h }))(k.split(",").map(Number)) : k || undefined);
const KURS = flag("kurs", "kurz");   // "lang" = Scheibe 4 (Dornenhecke, Leuchtpfad, Gegenlauf-Band)
const LISTE = flag("liste", GESTELLT ? "s2" : KURS === "lang" ? "s5" : "s3c");
// Szenen aus der Rechnung: jede Zeit aus den Ereignissen (art, t) des Plans dieser Saat; fehlt ein Ereignis in der Saat, entfaellt die Szene (steht im Bericht)
const rechnungsListe = (P) => {
  const ev = (art, n = 0) => P.ereignisse.filter((e) => e.art === art)[n];
  const out = [];
  const mit = (name, e, dt, kamera) => { if (e) out.push({ name, t: Math.max(0, e.t + dt), kamera }); else out.push({ name, fehlt: true }); };
  out.push({ name: "01-start", t: 0.6, kamera: "start" });
  const g1 = ev("gefegt");
  mit("02-fegearm-wartender", g1, -3.2, "fegearm");
  mit("03-fegearm-vor-dem-treffer", g1, -0.5, "fegearm");
  mit("04-fegearm-treffer", g1, 0.1, "fegearm");
  // Gabelung: der Zeitpunkt, an dem die meisten verschiedenen Wege gleichzeitig laufen
  let best = null;
  for (let t = 0; t < P.schleife; t += 0.5) { const w = new Set(P.gabel.filter((q) => t >= q.von && t <= q.bis).map((q) => q.weg)); if (!best || w.size > best.n) best = { n: w.size, t }; }
  out.push({ name: "05-gabelung-mehrere-wege", t: best.t, kamera: "gabelung" });
  mit("06-bruecke-sturz", ev("bruecke_sturz"), 0.4, "bruecke");
  const tu = ev("tuer_echt") || ev("tuer_pappe") || ev("tuer_wand");
  mit("07-tueren-lesen", tu, -1.6, "tueren");
  mit("08-kanone-ring", ev("einschlag") || ev("ausgewichen"), -1.3, "kanone");
  mit("09-kanone-einschlag", ev("einschlag"), 0.3, "kanone");
  mit("10-mauer-raeuberleiter", ev("raeuberleiter"), 0.2, undefined);
  mit("11-mauer-seil", ev("seil"), 0.4, undefined);
  mit("12-seil-kappen", ev("seil_gekappt"), 0.4, "seil");
  out.push({ name: "13-ziel", t: P.tReiss + 0.4, kamera: "ziel" });
  out.push({ name: "14-totale", t: P.schleife * 0.45, kamera: "totale2" });
  return out;
};
// Scheibe 4: je Station vor und im Moment der Aktion (Zeiten aus den Ereignissen der Rechnung)
const s4Liste = (P) => {
  const ev = (art, n = 0) => P.ereignisse.filter((e) => e.art === art)[n];
  const out = [];
  const mit = (name, e, dt, kamera) => { if (e) out.push({ name, t: Math.max(0, e.t + dt), kamera }); else out.push({ name, fehlt: true }); };
  mit("01-dornen-vor-dem-durchbruch", ev("dornen_durch"), -1.6, "dornen");
  mit("02-dornen-durchbruch", ev("dornen_durch"), 1.4, "dornen");
  mit("03-leuchtpfad-vor-dem-fehltritt", ev("platte_falsch"), -0.6, "leucht");
  mit("04-leuchtpfad-fehltritt", ev("platte_falsch"), 1.2, "leucht");
  mit("05-band-vor-dem-rutschen", ev("band_zurueck"), -0.8, "band");
  mit("06-band-rutscht-zurueck", ev("band_zurueck"), 0.4, "band");
  out.push({ name: "07-ziel", t: P.tReiss + 0.4, kamera: "ziel" });
  return out;
};
// Scheibe 5: Torwaechter (Gunst, Hieb, Bluff), Raetseltor (falsche Kombination, Zufluestern), Schlammgrube (in der Spur) und die Politur an der Dornenhecke
const s5Liste = (P) => {
  const ev = (art, n = 0) => P.ereignisse.filter((e) => e.art === art)[n];
  const out = [];
  const mit = (name, e, dt, kamera) => { if (e) out.push({ name, t: Math.max(0, e.t + dt), kamera }); else out.push({ name, fehlt: true }); };
  mit("01-waechter-hieb", ev("hieb"), 0.5, "waechter");
  mit("02-waechter-bluff", ev("bluff"), 0.5, "waechter");
  mit("03-raetseltor-falsch", ev("tor_falsch"), 0.4, "raetsel");
  mit("04-raetseltor-zufluestern", ev("zufluestern"), 0.3, "raetsel");
  mit("05-dornenhecke-luecke", ev("dornen_durch"), 1.4, "dornen");
  if (P.ereignisse.some((e) => e.station === "O05" || e.art === "grube")) mit("06-grube", ev("grube"), 0, "grube");
  return out;
};
const szenenListe = (P) => {
  if (LISTE === "s5") return s5Liste(P);
  if (LISTE === "s3c") return rechnungsListe(P);
  if (LISTE === "s4") return s4Liste(P);
  const X = P.extra, ev = (id) => P.ereignisse.find((e) => e.id === id), k = X.kanone.schuesse;
  if (LISTE === "s2b") {
    const sc = X.schlamm, kn = (k) => k;
    return [
      { name: "01-fegearm-vor-dem-treffer", t: X.feg1.t - 0.45, kamera: "fegearm" },
      { name: "02-fegearm-im-treffer-1", t: X.feg1.t + 0.04, kamera: "fegearm" },
      { name: "03-fegearm-im-treffer-2", t: X.feg2.t + 0.04, kamera: "fegearm" },
      { name: "04-fegearm-nach-dem-rueckwurf", t: X.feg1.t + 0.6, kamera: "fegearm" },
      { name: "05-fegearm-schubs", t: X.feg2.tPush + 0.02, kamera: "fegearm" },
      { name: "06-gabelung-totale-schlammpfad", t: ev("gabelWahl").t0 + 2.2, kamera: "gabelung" },
      { name: "07-schlammpfad-nah-einsinken", t: sc.tSinkt + 1.3, kamera: kn({ gx: 72, gy: 56, T: 72, h: 0.6 }) },
      { name: "08-schlammpfad-spuren-vorlaeufer", t: sc.t7.t0 + 1.6, kamera: kn({ gx: 72, gy: 56, T: 72, h: 0.6 }) },
      { name: "09-wellenboxen-start", t: 0.6, kamera: "start" },
      { name: "10-mauerfuss-kuerzel", t: ev("raeuberC").tK + 0.9 },
      { name: "11-zuschauerrand-nah", t: 0.6, kamera: { gx: 4, gy: 81, T: 96, h: 0.8 } },
    ];
  }
  return [
    { name: "01-start", t: 0.6, kamera: "start" },
    { name: "02-fegearm-vor-dem-treffer", t: X.feg1.t - 0.9, kamera: "fegearm" },
    { name: "03-fegearm-treffer", t: X.feg1.t + 0.4, kamera: "fegearm" },
    { name: "04-fegearm-schubs", t: X.feg2.tPush - 0.1, kamera: "fegearm" },
    { name: "05-gabelung-wahl-totale", t: ev("gabelWahl").t0 + 2.2, kamera: "gabelung" },
    { name: "06-bruecke-sturz", t: X.fallA.t + 0.45, kamera: "bruecke" },
    { name: "07-tueren-lesen", t: X.tuerEcht.t - 1.6, kamera: "tueren" },
    { name: "08-tuer-pappe-davor", t: X.tuerPappe.t - 0.8, kamera: "tueren" },
    { name: "09-tuer-pappe-bruch", t: X.tuerPappe.t + 0.3, kamera: "tueren" },
    { name: "10-seil-kappen", t: X.seil.tKappt + 0.4, kamera: "seil" },
    { name: "11-kanone-ring", t: k[0].tRast - 0.5, kamera: "kanone" },
    { name: "12-kanone-einschlag", t: k[0].tImpact + 0.3, kamera: "kanone" },
    { name: "13-kanone-ausweichen", t: k[1].tImpact + 0.2, kamera: "kanone" },
    { name: "14-totale-mehrere-stationen", t: ev("seil").t0 + 1.0, kamera: "totale2" },
    { name: "15-mauer", t: ev("raeuberC").t0 + 1.2 },
    { name: "16-ziel", t: P.tReiss + 0.4, kamera: "ziel" },
  ];
};

const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf", ".otf": "font/otf" };
function starteServer() {
  return new Promise((resolve) => {
    const server = createServer((req, res) => {
      const url = new URL(req.url, "http://localhost");
      let p = path.join(PUBLIC, decodeURIComponent(url.pathname));
      if (!p.startsWith(PUBLIC)) { res.writeHead(403); res.end(); return; }
      try {
        const st = statSync(p);
        if (st.isDirectory()) p = path.join(p, "index.html");
        res.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" });
        createReadStream(p).pipe(res);
      } catch { res.writeHead(404); res.end("not found"); }
    });
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}
const CHROMIUM = ["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1194/chrome-linux/chrome"].find((p) => existsSync(p));

mkdirSync(AUSGABE, { recursive: true });
const server = await starteServer();
const port = server.address().port;
let browser;
const bericht = [];
try {
  browser = await chromium.launch(CHROMIUM ? { executablePath: CHROMIUM } : {});
  const ctxB = await browser.newContext({ viewport: { width: VB, height: VH }, deviceScaleFactor: SKALA });
  const seite = await ctxB.newPage();
  const fehler = [];
  // Die Spielschleife zeichnet in jedem Bild neu (loop() ruft draw()); fuer die stehende Vorschau wird requestAnimationFrame ab dem Schalter angehalten.
  await seite.addInitScript(() => {
    window.__rafStopp = false;
    const roh = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (f) => (window.__rafStopp ? 0 : roh(f));
  });
  seite.on("pageerror", (e) => fehler.push(String(e)));
  seite.on("console", (m) => { if (m.type() === "error") fehler.push("console: " + m.text()); });
  seite.on("response", (r) => { if (r.status() >= 400) fehler.push(r.status() + " " + r.url()); });
  await seite.goto(`http://127.0.0.1:${port}/mockups/battle-mode.html`, { waitUntil: "networkidle" });
  await seite.waitForFunction(() => window.__arena && window.__arena.setDisc && window.__arena.tkIsoVorschau, null, { timeout: 30000 });
  await seite.evaluate(() => window.__arena.setDisc("takeshis-castle"));
  // Wie screenshot-disziplin.mjs: erst die Arena-Ansicht (#t2) oeffnen, sonst ist die Leinwand unsichtbar
  try { await seite.click("#t2", { timeout: 3000 }); } catch { /* Ansicht schon offen */ }
  await seite.waitForTimeout(500);
  await seite.evaluate(() => { window.__rafStopp = true; });
  await seite.waitForTimeout(200);
  if (args.some((x) => x.startsWith("--suche"))) {
    // welche Saat zeigt welche Ereignisarten (Standardlaeufer der Vorschau)? --suche=1-60
    const [a, b] = flag("suche", "1-40").split("-").map(Number);
    for (let sa = a; sa <= b; sa++) {
      const P = await seite.evaluate((o) => window.__arena.tkIsoPlan(o), { saat: sa, kurs: KURS });
      const z = {}; for (const e of P.ereignisse) z[e.art] = (z[e.art] || 0) + 1;
      console.log("saat " + sa, JSON.stringify(z), "kontakte=" + P.kontakte.length, "schleife=" + P.schleife);
    }
    process.exit(0);
  }
  const PLAN = await seite.evaluate((o) => window.__arena.tkIsoPlan(o), { saat: SAAT, gestellt: GESTELLT, kurs: KURS });
  if (args.includes("--plan")) console.log(JSON.stringify(PLAN, null, 1));
  const SZENEN = flag("ts", "") ? flag("ts", "").split(",").map((x) => ({ name: flag("name", "frei") + "-" + x, t: Number(x), kamera: kameraWert(flag("kamera", "")) })) : EINZEL ? [{ name: flag("name", "frei"), t: Number(flag("t", "0")), kamera: kameraWert(flag("kamera", "")) }] : szenenListe(PLAN);
  for (const s of SZENEN) {
    if (NUR && !NUR.includes(s.name)) continue;
    if (s.fehlt) { console.log(s.name, "entfaellt: kein passendes Ereignis in Saat " + SAAT); bericht.push({ name: s.name, fehlt: true }); continue; }
    let r = null;
    for (let i = 0; i < 80; i++) {
      r = await seite.evaluate((o) => window.__arena.tkIsoVorschau(o), { t: s.t, kamera: s.kamera, saat: SAAT, gestellt: GESTELLT, kurs: KURS });
      if (r && r.bereit) break;
      await seite.waitForTimeout(250);
    }
    await seite.waitForTimeout(150);
    r = await seite.evaluate((o) => window.__arena.tkIsoVorschau(o), { t: s.t, kamera: s.kamera, saat: SAAT, gestellt: GESTELLT, kurs: KURS });
    // Leinwand pur (ohne die HTML-Overlays des Seitenrahmens): der Zeichenpuffer selbst, scharf in der Anzeigegroesse mal Skala
    const url = await seite.evaluate(() => document.getElementById("cv").toDataURL("image/png"));
    const datei = path.join(AUSGABE, (LISTE === "s3c" || LISTE === "s4" || LISTE === "s5" ? "saat" + SAAT + "-" : "") + s.name + ".png");
    writeFileSync(datei, Buffer.from(url.split(",")[1], "base64"));
    const box = await (await seite.$("#cv")).boundingBox();
    // gezeichnete Kuerzel-Rechtecke (Antwort `kuerzel`): keine zwei duerfen sich schneiden
    const kz = r.kuerzel || [];
    let kuerzelUeberlappungen = 0;
    for (let a = 0; a < kz.length; a++) for (let b = a + 1; b < kz.length; b++) if (kz[a].x < kz[b].x + kz[b].w && kz[a].x + kz[a].w > kz[b].x && kz[a].y < kz[b].y + kz[b].h && kz[a].y + kz[a].h > kz[b].y) kuerzelUeberlappungen++;
    bericht.push({ name: s.name, t: s.t, kamera: r.kamera, bereit: r.bereit, ereignis: r.ereignis, kuerzel: kz.length, kuerzelUeberlappungen, leinwand: r.leinwand, anzeige: box ? [Math.round(box.width), Math.round(box.height)] : null, datei });
    console.log(s.name, "t=" + s.t, "kamera=" + r.kamera.name + " T=" + r.kamera.T, "bereit=" + r.bereit, "ereignis=" + r.ereignis, "anzeige=" + (box ? Math.round(box.width) + "x" + Math.round(box.height) : "?"), "kuerzel=" + kz.length + " ueberlappend=" + kuerzelUeberlappungen);
  }
  writeFileSync(path.join(AUSGABE, LISTE === "s3c" || LISTE === "s4" || LISTE === "s5" ? "bericht-saat" + SAAT + ".json" : "bericht.json"), JSON.stringify({ quelle: PLAN.quelle || "gestellt", zielzeiten: PLAN.zielzeiten, schleife: PLAN.schleife, kontakte: PLAN.kontakte.length, viewport: [VB, VH], skala: SKALA, saat: SAAT, szenen: bericht, seitenfehler: fehler }, null, 2));
  console.log("Seitenfehler: " + (fehler.length ? fehler.join(" | ") : "keine"));
} finally {
  if (browser) await browser.close();
  server.close();
}
