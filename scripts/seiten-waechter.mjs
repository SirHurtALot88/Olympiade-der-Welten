// Seiten-Waechter (06.12., Backlog #3): geht alle Ansichten der Icon-Schiene am Spielstand-Abbild durch und findet typische
// Oberflaechenfehler automatisch. Siehe docs/regeln/ui-stil.md, Abschnitt "Seiten-Waechter: wie starten".
//
// Gefunden werden (Art in Klammern):
//   scroll      Seitenscroll: Dokument ist breiter/hoeher als das Fenster
//   abgeschnitten  Text, den overflow:hidden/ellipsis/line-clamp kappt (scrollWidth > clientWidth bzw. scrollHeight > clientHeight)
//   ueberlappung   gleichrangige Kacheln/Karten (Geschwister im Fluss), deren Boxen sich schneiden
//   plusminus   Zahlen wie "+4,8" / "−4,3" ohne Farbklasse (bc-plus/bc-minus/is-plus/... bzw. eigene Farbe)
//   rohe-id     sichtbarer Text mit matchday-12, season-2-..., player-123-..., undefined, NaN, [object Object]
//   konsole     console.error / pageerror;  http  Antworten >= 400 (ohne Favicon)
//
// Dev-Server auf der KOPIE eines Abbilds (nie auf dem echten Store):
//   OLY_APP_SQLITE_PATH=<kopie> OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0 IS_WEBPACK_TEST=1 NODE_OPTIONS=--max-old-space-size=6144 PORT=3377 npm run dev
// Aufruf (nur EIN Browser zugleich, andere Agenten nehmen parallel auf):
//   flock /tmp/oly-aufnahme.lock node scripts/seiten-waechter.mjs --save <saveId> --team <teamId> [--url http://localhost:3377]
//        [--out docs/design/seiten-waechter-06-12] [--vps 1920x1080,2560x1440[,1710x1112]] [--nur home,teams,...] [--ohne-extras]
//        [--ohne-reiter] [--warte 3000] [--teil 1/2]
// Anmeldung (nur wenn die App auf /login umleitet): SW_USER=chris SW_PASSWORT=...  (Passwort nie ins Repo).
//        [--altlasten <datei.json>] [--altlasten-schreiben]   (CI-Tor, 13.12.: neue Funde = Exit 3, bekannte Altlasten nicht)
// Exit-Code 0 immer (ohne --altlasten), ausser die App ist nicht erreichbar (2); die Funde stehen in <out>/seiten-waechter.md und .json.
import { chromium } from "playwright";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const W = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && i + 1 < process.argv.length && !process.argv[i + 1].startsWith("--") ? process.argv[i + 1] : def;
};
const flag = (name) => process.argv.includes(`--${name}`);

const URL_BASIS = (arg("url", process.env.SW_URL || "http://localhost:3377")).replace(/\/$/, "");
const SAVE = arg("save", process.env.SW_SAVE || "");
const TEAM = arg("team", process.env.SW_TEAM || "");
const OUT = path.resolve(arg("out", "docs/design/seiten-waechter-06-12"));
const VPS = arg("vps", "1920x1080,2560x1440").split(",").map((v) => v.split("x").map(Number));
const NUR = arg("nur", "") ? arg("nur", "").split(",") : null;
const WARTE = Number(arg("warte", "3000"));
const MIT_EXTRAS = !flag("ohne-extras");
const MIT_REITER = !flag("ohne-reiter");
const MAX_ANSICHT = Number(arg("max-ansicht", "420000")); // ms je Ansicht samt Reitern
// CI (13.12.): hartes Zeitgeruest, damit nie der ganze Lauf haengt. --timeout = Grenze je Warte-/Klickschritt (Standard wie bisher
// grosszuegig fuer den Dev-Server), --budget = Gesamtzeit; ist sie um, werden die restlichen Ansichten uebersprungen (Warnung, nie Rot).
const TIMEOUT = Number(arg("timeout", "240000"));
const BUDGET = Number(arg("budget", "0"));
const T0 = Date.now();
const sek = (ms) => (ms / 1000).toFixed(0) + "s";
const ALLE_BILDER = flag("alle-bilder"); // Aufnahme auch ohne Fund (zum Pruefen des Waechters selbst)
mkdirSync(OUT, { recursive: true });

/** Seit 2.1. liegen die Menüpunkte im aufgeklappten Bereich der Leiste: erst den Bereich überfahren. */
const oeffneMenueFeld = (page, id) => page.locator(`[data-menue-bereich]:has([data-testid="foundation-nav-${id}"]) .oly-menue-knopf`).first().hover({ timeout: 20000 }).catch(() => {});

// ---- Ansichten: aus der Navigation ableiten, nicht raten ------------------------------------------------------------------
function ansichtenAusNavigation() {
  const src = readFileSync(path.join(W, "lib/foundation/foundation-nav-config.ts"), "utf8");
  const gruppen = [...src.matchAll(/\{\s*id:\s*"(\w+)",\s*label:\s*"([^"]+)"/g)].map((m) => ({ id: m[1], label: m[2] }));
  // Gruppen haben ebenfalls id/label, aber ohne tooltip direkt dahinter; die Items stehen mit tooltip. Gruppen filtern: ihre Ids stehen
  // im Typ `FoundationNavGroup` der Navigation (18.12.: neue Gruppen club, league, system kamen mit #2537 hinzu und galten als Ansichten).
  const typ = /type FoundationNavGroup = \{\s*id:\s*([^;]+);/.exec(src);
  const gruppenIds = new Set(typ ? [...typ[1].matchAll(/"(\w+)"/g)].map((m) => m[1]) : []);
  if (!gruppenIds.size) throw new Error("Gruppen-Ids im Typ FoundationNavGroup nicht gefunden");
  // Kredite sind seit 21.12. ein Reiter der Finanzen-Seite (CREDITS_TAB_ENABLED = false): kein eigener Schienenpunkt, also nicht als Schiene erwarten (siehe EXTRAS).
  const kreditePunkt = !/CREDITS_TAB_ENABLED\s*=\s*false/.test(src);
  // Entwickler-Werkzeuge stehen nicht in der Schiene (NUR_ENTWICKLER_ANSICHTEN): per URL laden statt klicken.
  const nurAdresse = new Set([...(/NUR_ENTWICKLER_ANSICHTEN[^=]*=\s*new Set\(\[([^\]]*)\]\)/.exec(src)?.[1] ?? "").matchAll(/"(\w+)"/g)].map((m) => m[1]));
  return gruppen
    .filter((g) => !gruppenIds.has(g.id) && (g.id !== "credits" || kreditePunkt))
    .map((g) => ({ ...g, schiene: !nurAdresse.has(g.id) }));
}
// Nicht in der Schiene, aber echte Ansichten (Reiter/Unterseiten); per URL geladen.
const EXTRAS = [
  { id: "historyV2", label: "Historie: Transfers" },
  { id: "allTimeTable", label: "Historie: Ewige Tabelle" },
  { id: "recordsLegends", label: "Historie: Rekorde" },
  { id: "erinnerungsfotos", label: "Erinnerungsfotos" },
  { id: "saisonFeier", label: "Saisonende-Feier" },
  { id: "nachDemSpieltag", label: "Nach dem Spieltag" },
  { id: "seasonPreview", label: "Saisonvorschau" },
  { id: "teamProfile", label: "Teamprofil" },
  { id: "credits", label: "Finanzen: Kredite" },
];
let ansichten = ansichtenAusNavigation();
if (MIT_EXTRAS) ansichten = ansichten.concat(EXTRAS.map((a) => ({ ...a, schiene: false })));
if (NUR) ansichten = ansichten.filter((a) => NUR.includes(a.id));
// --teil 1/2 (22.12., CI-Wartezeit): nur jede zweite Ansicht, damit zwei Runner sich die Liste teilen.
const TEIL = arg("teil", "");
if (TEIL) {
  const [nr, von] = TEIL.split("/").map(Number);
  if (!(nr >= 1 && nr <= von)) throw new Error(`--teil ${TEIL}: erwartet z. B. 1/2`);
  ansichten = ansichten.filter((_, i) => i % von === nr - 1);
}
if (!ansichten.length) throw new Error("Keine Ansicht ausgewaehlt");

// ---- Die Pruefungen laufen im Browser ----------------------------------------------------------------------------------------
const PRUEFUNG = `(() => {
  const funde = [];
  const vw = innerWidth, vh = innerHeight;
  const sichtbar = (e) => {
    const st = getComputedStyle(e);
    if (st.display === "none" || st.visibility === "hidden" || Number(st.opacity) === 0) return false;
    const b = e.getBoundingClientRect();
    if (b.width < 2 || b.height < 2) return false;
    if (b.right <= 0 || b.bottom <= 0 || b.left >= vw || b.top >= vh * 3) return false;
    return true;
  };
  const sel = (e) => {
    const teile = [];
    for (let x = e, n = 0; x && x.nodeType === 1 && x !== document.body && n < 4; x = x.parentElement, n++) {
      const tid = x.getAttribute("data-testid");
      let s = x.tagName.toLowerCase();
      if (tid) { teile.unshift(s + '[data-testid="' + tid + '"]'); break; }
      if (x.id) { teile.unshift(s + "#" + x.id); break; }
      const k = (typeof x.className === "string" ? x.className : "").split(/\\s+/).filter(Boolean).slice(0, 2).join(".");
      teile.unshift(s + (k ? "." + k : ""));
    }
    return teile.join(" > ");
  };
  const kurz = (t, n = 90) => { t = (t || "").replace(/\\s+/g, " ").trim(); return t.length > n ? t.slice(0, n) + "…" : t; };
  const markiere = (e) => { try { e.setAttribute("data-sw-fund", "1"); } catch {} };
  const add = (art, e, text, detail) => { funde.push({ art, selektor: sel(e), text: kurz(text), detail: detail || "" }); markiere(e); };
  const imDialog = (e) => !!e.closest("[role=dialog], dialog, [aria-modal=true]");

  // 1. Seitenscroll (Dokument) ---------------------------------------------------------------------------------------------
  const se = document.scrollingElement;
  window.scrollTo(0, 99999);
  const sy = window.scrollY;
  window.scrollTo(0, 0);
  if (se.scrollWidth > vw + 1) add("scroll", se, "", "breiter als Fenster: scrollWidth " + se.scrollWidth + " > " + vw);
  if (se.scrollHeight > vh + 1 || sy > 1) add("scroll", se, "", "hoeher als Fenster: scrollHeight " + se.scrollHeight + " > " + vh + ", scrollY nach Scrollen " + sy);
  // Elemente, die ueber den rechten/unteren Fensterrand hinausragen (ohne Scroll-Container-Inhalt)
  const alle = [...document.body.querySelectorAll("*")];
  const inScrollbox = (e) => {
    for (let x = e.parentElement; x && x !== document.body; x = x.parentElement) {
      const st = getComputedStyle(x);
      if (/(auto|scroll|hidden|clip)/.test(st.overflowX + st.overflowY)) return true;
    }
    return false;
  };

  // 2. Abgeschnittener Text -----------------------------------------------------------------------------------------------
  for (const e of alle) {
    if (["SCRIPT", "STYLE", "SVG", "PATH", "CANVAS", "IMG", "INPUT", "SELECT", "TEXTAREA", "OPTION", "BR", "HTML", "BODY", "MAIN"].includes(e.tagName)) continue;
    if (e instanceof SVGElement) continue;
    const st = getComputedStyle(e);
    const kappt = /(hidden|clip)/.test(st.overflowX);
    const kapptY = /(hidden|clip)/.test(st.overflowY);
    if (!kappt && !kapptY) continue;
    if (!sichtbar(e)) continue;
    const text = (e.innerText || e.textContent || "").trim();
    if (!text) continue;
    const dx = e.scrollWidth - e.clientWidth, dy = e.scrollHeight - e.clientHeight;
    const ellipsis = st.textOverflow === "ellipsis";
    const klemmt = (st.webkitLineClamp && st.webkitLineClamp !== "none") || (st.getPropertyValue("-webkit-line-clamp") || "none") !== "none";
    // Wirklich gekappt nur, wenn der TEXT ueber den Kasten hinausragt (nicht bloss eine breitere Dekoration/Schraegung):
    // Nur die Textknoten messen (nicht Dekorations-Kinder wie die Schraegung im bc-hero, 07.12.): Vereinigung ihrer Boxen.
    const tb = { left: Infinity, right: -Infinity, bottom: -Infinity };
    const tbw = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    for (let tn = tbw.nextNode(); tn; tn = tbw.nextNode()) {
      if (!(tn.nodeValue || "").trim()) continue;
      const r = document.createRange();
      r.selectNodeContents(tn);
      const b = r.getBoundingClientRect();
      if (b.width < 1) continue;
      tb.left = Math.min(tb.left, b.left); tb.right = Math.max(tb.right, b.right); tb.bottom = Math.max(tb.bottom, b.bottom);
    }
    const eb = e.getBoundingClientRect();
    if (tb.right === -Infinity) continue;
    if (/^[\s\u2605\u2606\u2022\u00b7*]+$/.test(text) || /fill|bar|balken|meter/i.test(typeof e.className === "string" ? e.className : "")) continue; // Sterne-/Fuellbalken kappen absichtlich
    const textRaus = tb.right > eb.right + 1.5 || tb.left < eb.left - 1.5;
    const textUnten = tb.bottom > eb.bottom + 1.5;
    if (kappt && dx > 1 && textRaus) {
      add("abgeschnitten", e, text, "Breite " + e.clientWidth + " von " + e.scrollWidth + (ellipsis ? " (ellipsis)" : " (overflow hidden)"));
    } else if (kapptY && dy > 2 && e.clientHeight > 0 && textUnten && (klemmt || (st.whiteSpace !== "nowrap" && e.children.length === 0))) {
      add("abgeschnitten", e, text, "Hoehe " + e.clientHeight + " von " + e.scrollHeight + (klemmt ? " (line-clamp)" : " (overflow hidden)"));
    }
  }

  // 3. Ueberlappende Kacheln/Karten ---------------------------------------------------------------------------------------
  const KARTE = /(card|karte|kachel|tile|panel|box|widget|slot|tafel|cell|item|block)/i;
  const geprueft = new Set();
  for (const eltern of alle) {
    if (geprueft.has(eltern)) continue;
    const kinder = [...eltern.children].filter((k) => {
      if (!(k instanceof HTMLElement)) return false;
      const st = getComputedStyle(k);
      if (st.position === "absolute" || st.position === "fixed" || st.position === "sticky") return false;
      if (st.display === "none" || st.display === "contents") return false;
      if (!sichtbar(k)) return false;
      const b = k.getBoundingClientRect();
      if (b.width < 48 || b.height < 28) return false;
      return KARTE.test(typeof k.className === "string" ? k.className : "");
    });
    if (kinder.length < 2 || kinder.length > 60) continue;
    for (let i = 0; i < kinder.length; i++) {
      for (let j = i + 1; j < kinder.length; j++) {
        const a = kinder[i].getBoundingClientRect(), b = kinder[j].getBoundingClientRect();
        const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (w > 3 && h > 3 && w * h > 0.04 * Math.min(a.width * a.height, b.width * b.height)) {
          add("ueberlappung", kinder[i], kinder[i].innerText, "schneidet " + sel(kinder[j]) + " um " + Math.round(w) + "×" + Math.round(h) + " px");
        }
      }
    }
  }

  // 4. Plus/Minus ohne Farbe ----------------------------------------------------------------------------------------------
  const FARBKLASSE = /(^|[\\s_-])(bc-plus|bc-minus|bc-delta|plus|minus|plusz|is-plus|is-minus|pos|neg|positiv|negativ|gut|schlecht|up|down|gain|loss|delta)([\\s_-]|$)|plus|minus|delta/i;
  const ZAHL = /^[+\\u2212\\u2013-]\\s?\\d[\\d.]*(,\\d+)?\\s?(%|C|Pp|PP|pp|Mio\\.?|k|M)?$/;
  const hatFarbklasse = (e) => {
    for (let x = e, n = 0; x && x !== document.body && n < 4; x = x.parentElement, n++) {
      const k = typeof x.className === "string" ? x.className : "";
      if (FARBKLASSE.test(k)) return true;
    }
    return false;
  };
  for (const e of alle) {
    if (e.children.length > 0 && !(e.children.length === 1 && e.firstElementChild.children.length === 0)) continue;
    if (e instanceof SVGElement) continue;
    const t = (e.textContent || "").trim().replace(/\\u00a0/g, " ");
    if (!t || t.length > 14 || !ZAHL.test(t)) continue;
    if (!sichtbar(e)) continue;
    if (e.closest("input, select, textarea, [contenteditable]")) continue;
    if (hatFarbklasse(e)) continue;
    // Delta-Baustein: traegt ein Kind (Klasse bc-delta) die Farbe, ist die Zahl gefaerbt (Fehlalarm 06.12.)
    if (e.querySelector('[class*="bc-delta"]')) continue;
    // Huelle um genau ein Blatt (Zelle mit farbigem Chip): das Blatt wird selbst geprueft, die Huelle nur, wenn das Kind nicht eigens gefaerbt ist
    if (e.firstElementChild && getComputedStyle(e.firstElementChild).color !== getComputedStyle(e).color) continue;
    const eltern = e.parentElement;
    const farbe = getComputedStyle(e).color;
    const elternFarbe = eltern ? getComputedStyle(eltern).color : farbe;
    if (farbe !== elternFarbe) continue; // eigene Farbe gesetzt
    // Farbe kommt von einer Klasse weiter oben (z. B. .bz.pos b): als gefaerbt gelten gesaettigte Farben (Gruen/Rot/Gold), nicht Grau/Weiss
    const kan = (farbe.match(/[0-9.]+/g) || []).slice(0, 3).map(Number);
    if (kan.length === 3 && Math.max(...kan) - Math.min(...kan) > 45) continue;
    add("plusminus", e, t, "Farbe " + farbe + " = Elternfarbe, keine Farbklasse");
  }

  // 5. Rohe IDs und Platzhalter im sichtbaren Text --------------------------------------------------------------------------
  const ID_MUSTER = [
    [/\\b(?:season-\\d+-)?matchday-\\d+(?:-[a-z0-9]+)*\\b/i, "Spieltag-ID"],
    [/\\bseason-\\d+(?:-[a-z0-9]+)+\\b/i, "Saison-ID"],
    [/\\bplayer-\\d+(?:-[a-z0-9]+)*\\b/i, "Spieler-ID"],
    [/\\bnew-game-\\d{8,}-[a-z0-9]+\\b/i, "Spielstand-ID"],
    [/\\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\b/i, "UUID"],
    [/\\bundefined\\b/, "undefined"],
    [/\\bNaN\\b/, "NaN"],
    [/\\[object Object\\]/, "[object Object]"],
    [/\\bInfinity\\b/, "Infinity"],
  ];
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const gesehen = new Set();
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    const e = n.parentElement;
    if (!e || ["SCRIPT", "STYLE", "NOSCRIPT", "OPTION", "TEXTAREA"].includes(e.tagName)) continue;
    if (e.closest("script, style, [data-nextjs-dialog], nextjs-portal, [data-nextjs-toast]")) continue;
    // Inhalt eines zugeklappten <details> ist nicht zu sehen (Fehlalarm Saison-Vorschau 07.12.)
    const dt = e.closest("details");
    if (dt && !dt.open && !e.closest("summary")) continue;
    const text = n.nodeValue || "";
    if (!text.trim() || !sichtbar(e)) continue;
    for (const [re, name] of ID_MUSTER) {
      const m = re.exec(text);
      if (!m) continue;
      const key = name + "|" + m[0] + "|" + sel(e);
      if (gesehen.has(key)) continue;
      gesehen.add(key);
      add("rohe-id", e, text, name + ": " + m[0]);
      break;
    }
  }
  // Fehler-Overlay von Next (Dev) melden
  const ov = document.querySelector("nextjs-portal");
  if (ov && ov.shadowRoot && ov.shadowRoot.querySelector("[data-nextjs-dialog]")) funde.push({ art: "konsole", selektor: "nextjs-portal", text: kurz(ov.shadowRoot.textContent, 200), detail: "Next-Fehler-Overlay offen" });
  return funde;
})()`;

// ---- Lauf --------------------------------------------------------------------------------------------------------------------
const fest = ["/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].find(existsSync);
const SCHWERE = { navigation: "hoch", scroll: "hoch", ueberlappung: "hoch", "rohe-id": "hoch", konsole: "hoch", http: "mittel", abgeschnitten: "mittel", plusminus: "niedrig" };
let alleFunde = [];
let ansichtenErgebnis = [];
// --anhaengen: vorhandene Ergebnisse in --out behalten (je Aufloesung ein Durchgang, damit die Aufnahme-Sperre zwischendurch frei wird)
if (flag("anhaengen") && existsSync(path.join(OUT, "seiten-waechter.json"))) {
  const alt = JSON.parse(readFileSync(path.join(OUT, "seiten-waechter.json"), "utf8"));
  alleFunde = alt.funde || [];
  ansichtenErgebnis = alt.ansichten || [];
}

function urlFuer(id) {
  const q = new URLSearchParams({ view: id });
  if (TEAM) q.set("team", TEAM);
  if (SAVE) q.set("saveId", SAVE);
  return `${URL_BASIS}/foundation?${q.toString()}`;
}
const dateiname = (s) => s.replace(/[^a-zA-Z0-9_-]+/g, "_");

// Schienenpunkte, deren Klick auf ein anderes Ziel fuehrt (getDefaultFoundationViewTarget): sie bleiben dort aktiv.
const getDefaultAktiv = (id) => id;

async function anmelden(page) {
  if (!/\/login/.test(page.url())) return;
  const user = process.env.SW_USER, pw = process.env.SW_PASSWORT;
  if (!user || !pw) throw new Error("App verlangt Anmeldung: SW_USER und SW_PASSWORT setzen");
  await page.getByRole("radio", { name: new RegExp(user, "i") }).click();
  await page.locator('input[type="password"]').fill(pw);
  await page.getByRole("button", { name: /Anmelden/ }).click();
  await page.waitForURL(/\/foundation/, { timeout: 60000 });
}

// Warten, bis die Ansicht wirklich steht: Schienenpunkt aktiv (aria-current) und kein "wird geladen"/"Lade ..." mehr sichtbar.
// Im Dev-Server kompiliert jede Ansicht beim ersten Besuch, das dauert mitunter eine Minute.
async function bereit(page, aktiveSchiene) {
  let erreicht = true;
  if (aktiveSchiene) erreicht = await page.waitForSelector(`[data-testid="foundation-nav-${aktiveSchiene}"][aria-current="page"]`, { state: "attached", timeout: Math.min(90000, TIMEOUT) }).then(() => true).catch(() => false);
  await page.waitForFunction(() => !/(wird geladen|lädt\.\.\.|laedt|wird vorbereitet|loading\.\.\.)/i.test(document.body.innerText), null, { timeout: Math.min(120000, TIMEOUT) }).catch(() => {});
  return erreicht;
}

async function offeneBlaetterSchliessen(page) {
  for (const n of [/^Erledigt$/, /^Sp(ä|ae)ter$/, /^Verstanden$/, /^Schlie(ß|ss)en$/]) {
    const b = page.getByRole("dialog").getByRole("button", { name: n });
    if (await b.first().isVisible().catch(() => false)) await b.first().click({ timeout: 3000 }).catch(() => {});
  }
}

async function pruefeSeite(page, ctx, name, vp, fehlerSammler, aktiveSchiene) {
  const [w, h] = vp;
  // KEIN Escape/Backspace: beides ist in der App "zurueck" (use-foundation-keyboard-navigation.ts) und warf den Waechter auf die
  // vorherige Ansicht bzw. nach about:blank zurueck (Ursache des "Schienenklick kommt nicht an", 07.12.). Offene Blaetter per Knopf schliessen.
  await offeneBlaetterSchliessen(page);
  // Maus aus der Schiene nehmen: nach einem Schienenklick liegt sie dort, die Schiene bleibt aufgeklappt und deckt die Ansicht im Bild ab.
  await page.mouse.move(vp[0] - 3, Math.round(vp[1] / 2)).catch(() => {});
  const erreicht = await bereit(page, aktiveSchiene);
  if (!erreicht) {
    // Nicht die falsche (alte) Seite pruefen: als Fund melden und weiter.
    const diag = await page.evaluate(() => `url=${location.pathname}${location.search} aktiv=${[...document.querySelectorAll('[data-testid^="foundation-nav-"][aria-current="page"]')].map((e) => e.getAttribute("data-testid")).join(",") || "-"}`).catch(() => "keine Diagnose");
    console.log("  Diagnose:", diag);
    const f = { art: "navigation", selektor: `foundation-nav-${aktiveSchiene}`, text: "", detail: "Ansicht nach 90 s nicht aktiv (Schienenpunkt ohne aria-current), " + diag, ansicht: name, breite: w, hoehe: h, schwere: "hoch", bild: null };
    alleFunde.push(f);
    ansichtenErgebnis.push({ ansicht: name, breite: w, hoehe: h, funde: 1, bild: null });
    console.log(`${name.padEnd(34)} ${w}x${h}  NICHT ERREICHT`);
    fehlerSammler.length = 0;
    return;
  }
  await page.waitForTimeout(WARTE);
  let funde;
  for (let versuch = 0; ; versuch++) {
    try { funde = await page.evaluate(PRUEFUNG); break; } catch (e) { if (versuch >= 2) throw e; await page.waitForLoadState("domcontentloaded").catch(() => {}); await page.waitForTimeout(WARTE); }
  }
  for (const f of fehlerSammler.splice(0)) funde.push(f);
  const dedup = new Map();
  for (const f of funde) {
    const k = [f.art, f.selektor, f.text, f.detail].join("|");
    if (!dedup.has(k)) dedup.set(k, { ...f, ansicht: name, breite: w, hoehe: h, schwere: SCHWERE[f.art] || "niedrig" });
  }
  const liste = [...dedup.values()];
  let shot = null;
  if (liste.length || ALLE_BILDER) {
    await page.addStyleTag({ content: '[data-sw-fund="1"]{outline:2px solid #ff2d55 !important;outline-offset:-2px}' }).catch(() => {});
    shot = `${dateiname(name)}-${w}.png`;
    await page.screenshot({ path: path.join(OUT, "bilder", shot) }).catch(() => { shot = null; });
  }
  await page.evaluate(() => document.querySelectorAll("[data-sw-fund]").forEach((e) => e.removeAttribute("data-sw-fund"))).catch(() => {});
  for (const f of liste) f.bild = shot;
  alleFunde.push(...liste);
  ansichtenErgebnis.push({ ansicht: name, breite: w, hoehe: h, funde: liste.length, bild: shot });
  console.log(`${name.padEnd(34)} ${w}x${h}  ${liste.length ? liste.length + " Funde (" + [...new Set(liste.map((f) => f.art))].join(",") + ")" : "ok"}`);
}

async function warteAufServer() {
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(`${URL_BASIS}/api/health`); if (r.ok) return true; } catch {}
    await new Promise((r) => setTimeout(r, 5000));
  }
  return false;
}

async function main() {
  mkdirSync(path.join(OUT, "bilder"), { recursive: true });
  const browser = await chromium.launch({ ...(fest ? { executablePath: fest } : {}), args: ["--disable-dev-shm-usage", "--disable-gpu"] });
  try {
    for (const vp of VPS) {
      const [w, h] = vp;
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: "dark" });
      const sammler = [];
      const neuePage = async () => {
        const p = await ctx.newPage();
        p.setDefaultTimeout(TIMEOUT);
        p.on("console", (m) => { if (m.type() === "error") sammler.push({ art: "konsole", selektor: "console.error", text: m.text().replace(/\s+/g, " ").slice(0, 160), detail: m.location()?.url?.replace(URL_BASIS, "") || "" }); });
        p.on("pageerror", (e) => sammler.push({ art: "konsole", selektor: "pageerror", text: String(e.message || e).replace(/\s+/g, " ").slice(0, 160), detail: "" }));
        p.on("response", (r) => {
          const st = r.status();
          if (st >= 400 && !/favicon|\.map$/.test(r.url())) sammler.push({ art: "http", selektor: `${r.request().method()} ${r.url().replace(URL_BASIS, "").slice(0, 100)}`, text: String(st), detail: "" });
        });
        return p;
      };
      let page = await neuePage();
      let erste = true;
      let wiederholt = null;
      for (let ai = 0; ai < ansichten.length; ai++) {
        const a = ansichten[ai];
        if (BUDGET && Date.now() - T0 > BUDGET) {
          const rest = ansichten.slice(ai).map((x) => x.id);
          console.log(`BUDGET ${sek(BUDGET)} aufgebraucht, uebersprungen: ${rest.join(",")}`);
          alleFunde.push({ art: "konsole", selektor: "Waechter", text: `Zeitbudget ${sek(BUDGET)} aufgebraucht`, detail: `uebersprungen: ${rest.join(",")}`, ansicht: a.id, breite: w, hoehe: h, schwere: "hoch", bild: null });
          schreibe();
          break;
        }
        const tAnsicht = Date.now();
        console.log(`> ${a.id} ${w}x${h} (Gesamt ${sek(Date.now() - T0)})`);
        // Zeitlimit je Ansicht (samt Reitern): haengt sie, wird die Seite geschlossen und der Fehler unten gemeldet.
        const wache = setTimeout(() => { page.close().catch(() => {}); }, MAX_ANSICHT);
        try {
          // Erste Ansicht und alle Nicht-Schienen-Ansichten per URL, Schienenpunkte per Klick (echter Navigationsweg).
          const btn = a.schiene && !erste ? page.getByTestId(`foundation-nav-${a.id}`) : null;
          let geklickt = false;
          await schliesseBriefing(page, erste ? 6000 : 0);
          if (btn && (await btn.count())) {
            // Klick kann vor der Hydration verpuffen: bis zu dreimal klicken, sonst per URL laden.
            for (let v = 0; v < 3 && !geklickt; v++) {
              await schliesseBriefing(page);
              await oeffneMenueFeld(page, a.id);
              await btn.first().click({ timeout: 20000 });
              geklickt = await page.waitForSelector(`[data-testid="foundation-nav-${a.id}"][aria-current="page"]`, { state: "attached", timeout: v === 0 ? 25000 : 15000 }).then(() => true).catch(() => false);
            }
            if (!geklickt) {
              // App-Fund: der Schienenklick selbst kam nicht an (Ersatz: URL laden, damit die Ansicht trotzdem geprueft wird)
              alleFunde.push({ art: "navigation", selektor: `foundation-nav-${a.id}`, text: "", detail: "Schienenklick kam nach 3 Versuchen nicht an (Ansicht per URL geladen), aktiv: " + await page.evaluate(() => [...document.querySelectorAll('[data-testid^="foundation-nav-"][aria-current="page"]')].map((e) => e.getAttribute("data-testid")).join(",") || "-").catch(() => "?"), ansicht: a.id, breite: w, hoehe: h, schwere: "hoch", bild: null });
            }
          }
          if (!geklickt) {
            const antwort = await page.goto(urlFuer(a.id), { waitUntil: "domcontentloaded", timeout: TIMEOUT });
            await anmelden(page);
            if (/\/login/.test(page.url()) === false && antwort && antwort.status() >= 400) sammler.push({ art: "http", selektor: "GET " + urlFuer(a.id).replace(URL_BASIS, ""), text: String(antwort.status()), detail: "" });
            await page.getByTestId("foundation-area-today").first().waitFor({ state: "visible", timeout: TIMEOUT }).catch(() => {});
          }
          erste = false;
          await schliesseBriefing(page, 3000);
          await pruefeSeite(page, ctx, a.id, vp, sammler, a.schiene ? getDefaultAktiv(a.id) : null);
          // Reiter der Ansicht durchklicken (nur die, die in der Seite selbst liegen, nicht die Schiene)
          if (MIT_REITER) {
            const holeReiter = () => page.evaluate(() => {
              const sicht = (e) => { const b = e.getBoundingClientRect(); const st = getComputedStyle(e); return b.width > 4 && b.height > 4 && st.visibility !== "hidden" && st.display !== "none"; };
              document.querySelectorAll("[data-sw-reiter]").forEach((e) => e.removeAttribute("data-sw-reiter"));
              const kandidaten = [...document.querySelectorAll('[role="tab"], [data-testid*="reiter"], [data-testid*="-tab-"], [data-testid$="-tab"]')].filter((e) => sicht(e) && !e.closest(".foundation-sidebar"));
              const gesehen = new Set();
              const aus = [];
              kandidaten.forEach((e, i) => {
                const id = e.getAttribute("data-testid") || "";
                const text = (e.textContent || "").trim().replace(/\s+/g, " ").slice(0, 30);
                const aktiv = e.getAttribute("aria-selected") === "true" || /is-active|aktiv|active/.test(e.className || "");
                const k = id || text;
                if (!k || gesehen.has(k)) return;
                gesehen.add(k);
                e.setAttribute("data-sw-reiter", String(i));
                aus.push({ nr: i, id, text, aktiv });
              });
              return aus;
            });
            const reiter = await holeReiter();
            for (const r of reiter.filter((x) => !x.aktiv).slice(0, 12)) {
              const name = r.id || r.text;
              try {
                // Reiter-Markierung kann nach einem Klick (Neuaufbau) fehlen: neu markieren und per Namen wiederfinden
                let loc = page.locator(`[data-sw-reiter="${r.nr}"]`).first();
                if (!(await loc.count())) {
                  const neu = await holeReiter();
                  const m = neu.find((x) => (x.id || x.text) === name);
                  if (!m) { console.log(`  Reiter ${name} nach Neuaufbau weg`); continue; }
                  loc = page.locator(`[data-sw-reiter="${m.nr}"]`).first();
                }
                await loc.click({ timeout: 5000 }).catch(async () => { await loc.evaluate((e) => e.click()); });
                await pruefeSeite(page, ctx, `${a.id}#${name}`, vp, sammler, null);
              } catch (e) {
                console.log(`  Reiter ${name} nicht klickbar: ${String(e.message).split("\n")[0]}`);
              }
            }
          }
        } catch (e) {
          alleFunde.push({ art: "konsole", selektor: "Waechter", text: String(e.message || e).split("\n")[0].slice(0, 160), detail: "Ansicht konnte nicht geprueft werden", ansicht: a.id, breite: w, hoehe: h, schwere: "hoch", bild: null });
          console.log(`${a.id} ${w}x${h} FEHLER ${String(e.message).split("\n")[0]}`);
          sammler.length = 0;
          // Dev-Server kann im knappen Speicher sterben (OOM): auf ihn warten und die Ansicht ein zweites Mal pruefen,
          // den ersten Fehlversuch nicht als Fund werten.
          if (/ERR_CONNECTION|ECONNREFUSED|ERR_EMPTY/.test(String(e.message)) && wiederholt !== a.id) {
            wiederholt = a.id;
            alleFunde.pop();
            if (await warteAufServer()) { page = page.isClosed() ? await neuePage() : page; erste = true; ai--; continue; }
          }
          if (/crash/i.test(String(e.message))) {
            // Seite abgestuerzt (Speicher/Renderer): neue Seite, naechste Ansicht per URL
            await page.close().catch(() => {});
            page = await neuePage();
            erste = true;
          } else if (/closed/i.test(String(e.message))) {
            page = await neuePage();
            erste = true;
          }
        } finally {
          clearTimeout(wache);
          console.log(`  ${a.id} fertig nach ${sek(Date.now() - tAnsicht)}`);
          schreibe();
        }
      }
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
  schreibe(false);
  pruefeAltlasten();
}

// Die Saison-Info (season-briefing-backdrop) oeffnet sich beim Betreten einer Saison von selbst und faengt jeden Klick auf die
// Schiene ab (frisches Spiel, CI-Smoke-Abbild; 13.12.): vor jedem Klick und jeder Pruefung wegklicken wie ein Spieler.
async function schliesseBriefing(page, warteMs = 0) {
  const backdrop = page.getByTestId("season-briefing-backdrop");
  if (warteMs) await backdrop.waitFor({ state: "visible", timeout: warteMs }).catch(() => {});
  for (let i = 0; i < 6; i++) {
    if (!(await backdrop.isVisible().catch(() => false))) return;
    const knopf = page.getByRole("button", { name: /^(Erledigt|Später)$/ }).first();
    if (await knopf.isVisible().catch(() => false)) await knopf.click({ timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(500);
  }
}

function schreibe(still = true) {
  const rang = { hoch: 0, mittel: 1, niedrig: 2 };
  const sortiert = [...alleFunde].sort((a, b) => rang[a.schwere] - rang[b.schwere] || a.ansicht.localeCompare(b.ansicht) || a.breite - b.breite);
  writeFileSync(path.join(OUT, "seiten-waechter.json"), JSON.stringify({ erzeugt: new Date().toISOString(), url: URL_BASIS, save: SAVE, team: TEAM, fenster: [...new Set(ansichtenErgebnis.map((a) => `${a.breite}x${a.hoehe}`))], ansichten: ansichtenErgebnis, funde: sortiert }, null, 2));
  const esc = (s) => String(s ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ");
  const zeilen = [];
  zeilen.push(`# Seiten-Wächter`, "", `Lauf ${new Date().toISOString()} auf ${URL_BASIS}, Spielstand ${SAVE || "-"}, Team ${TEAM || "-"}, Fenster ${[...new Set(ansichtenErgebnis.map((a) => `${a.breite}×${a.hoehe}`))].join(", ")}.`, "");
  zeilen.push(`${ansichtenErgebnis.length} Prüfungen (Ansicht × Fenster), ${ansichtenErgebnis.filter((a) => a.funde).length} mit Funden, ${alleFunde.length} Funde gesamt.`, "");
  for (const art of ["scroll", "ueberlappung", "rohe-id", "navigation", "konsole", "http", "abgeschnitten", "plusminus"]) {
    const l = sortiert.filter((f) => f.art === art);
    if (!l.length) continue;
    zeilen.push(`## ${art} (${l.length})`, "", "| Ansicht | Fenster | Schwere | Selektor | Text | Detail | Bild |", "|---|---|---|---|---|---|---|");
    for (const f of l) zeilen.push(`| ${esc(f.ansicht)} | ${f.breite} | ${f.schwere} | \`${esc(f.selektor)}\` | ${esc(f.text)} | ${esc(f.detail)} | ${f.bild ? `bilder/${f.bild}` : ""} |`);
    zeilen.push("");
  }
  zeilen.push("## Je Ansicht", "", "| Ansicht | Fenster | Funde |", "|---|---|---|");
  for (const a of ansichtenErgebnis) zeilen.push(`| ${esc(a.ansicht)} | ${a.breite}×${a.hoehe} | ${a.funde || "ok"} |`);
  writeFileSync(path.join(OUT, "seiten-waechter.md"), zeilen.join("\n") + "\n");
  if (!still) console.log(`\n${alleFunde.length} Funde in ${path.relative(process.cwd(), OUT)}/seiten-waechter.md`);
}

// CI-Tor: Fundschluessel ohne Fenster und Reiter (Reiternamen tragen Live-Zahlen, die Fenster wechseln), also art|ansicht|selektor.
// Die Liste ist eine Altlastenliste nach dem Muster von docs/regeln/lint-regeln.md: sie darf nur schrumpfen; ein Fund, der nicht
// darin steht, macht das Tor rot. Fehler des Waechters selbst (konsole|Waechter: Ansicht nicht pruefbar) sind Infrastruktur und nur Warnung.
function pruefeAltlasten() {
  const datei = arg("altlasten", "");
  if (!datei) return;
  const schluessel = [...new Set(alleFunde.filter((f) => f.selektor !== "Waechter").map((f) => `${f.art}|${f.ansicht.split("#")[0]}|${f.selektor}`))].sort();
  const pfad = path.resolve(datei);
  if (flag("altlasten-schreiben")) {
    // Der Abschnitt "statisch" gehoert dem Quelltext-Waechter (scripts/seiten-regeln-waechter.mjs) und bleibt erhalten.
    let statisch = [];
    try { statisch = JSON.parse(readFileSync(pfad, "utf8")).statisch ?? []; } catch { /* neue Datei */ }
    writeFileSync(pfad, JSON.stringify({ erzeugt: new Date().toISOString().slice(0, 10), anzahl: schluessel.length, funde: schluessel, statisch }, null, 2) + "\n");
    console.log(`Altlastenliste mit ${schluessel.length} Eintraegen geschrieben: ${datei}`);
    return;
  }
  // Ein Lauf, der kaum etwas geprueft hat (Server nicht erreichbar, falscher Port, Dauerhaenger), darf nicht gruen sein.
  const geprueft = new Set(ansichtenErgebnis.map((a) => a.ansicht.split("#")[0])).size;
  if (geprueft * 2 < ansichten.length) {
    console.error(`\nSEITEN-WAECHTER ROT: nur ${geprueft} von ${ansichten.length} Ansichten geprueft (Server, Port --url, Zeitgeruest pruefen).`);
    process.exit(4);
  }
  const bekannt = new Set(JSON.parse(readFileSync(pfad, "utf8")).funde);
  const neu = schluessel.filter((k) => !bekannt.has(k));
  const behoben = [...bekannt].filter((k) => !schluessel.includes(k));
  const pruefFehler = alleFunde.filter((f) => f.selektor === "Waechter");
  for (const f of pruefFehler) console.log(`::warning::Seiten-Waechter konnte ${f.ansicht} nicht pruefen: ${f.text}`);
  // Teillauf ohne Reiter (Pull Requests): Funde, die nur in Reitern entstehen (Verkaufen-Knopf, Arena-Buehne), fehlen dort immer;
  // der Hinweis "nicht mehr gefunden" waere falsch und verleitet zum Streichen (dann wird main rot, 18.12.). Nur der volle Lauf meldet es.
  if (behoben.length && MIT_REITER) console.log(`${behoben.length} Altlasten nicht mehr gefunden (aus ${datei} streichen, die Liste darf nur schrumpfen):\n  ${behoben.join("\n  ")}`);
  if (neu.length) {
    console.error(`\nSEITEN-WAECHTER ROT: ${neu.length} neue Funde, nicht in ${datei}:\n  ${neu.join("\n  ")}`);
    process.exit(3);
  }
  console.log(`Seiten-Waechter gruen: keine neuen Funde (${schluessel.length} Altlasten bekannt).`);
}

main().catch((e) => {
  console.error("Seiten-Waechter abgebrochen:", e.message);
  if (alleFunde.length || ansichtenErgebnis.length) schreibe(false);
  process.exit(2);
});
