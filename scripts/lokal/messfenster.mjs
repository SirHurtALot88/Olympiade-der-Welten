/**
 * Stoppuhr im Browser: je Klick die Zeit bis die Seite wieder ruhig ist, geteilt in
 *   Server (der Spielserver rechnet) + Uebertragung (Daten unterwegs) + Anzeige (der Browser baut das Bild).
 * Geht mit dem lokalen Spiel und mit der Website; sie schaut nur zu und aendert nichts.
 */
import { appendFileSync, mkdirSync } from "node:fs";
import path from "node:path";

const RUHE_MS = 1500;
const HOECHSTENS_MS = 120_000;
const sek = (ms) => (ms / 1000).toFixed(1).replace(".", ",");

/** Laeuft in der Seite: meldet Klicks (samt Beschriftung) und merkt sich die letzte Aenderung am Bild. */
function inDerSeite() {
  if (window.top !== window) return;
  window.__olyBild = Date.now();
  const merke = () => (window.__olyBild = Date.now());
  new MutationObserver(merke).observe(document, { subtree: true, childList: true, characterData: true });
  try {
    new PerformanceObserver(merke).observe({ type: "longtask" });
  } catch {
    /* Browser ohne longtask */
  }
  const melde = (ziel, taste) => {
    const knopf = ziel?.closest?.("button, a, [role=button], [role=tab], summary, select, input[type=submit]");
    if (!knopf && !taste) return;
    const text = (knopf?.innerText || knopf?.getAttribute("aria-label") || knopf?.getAttribute("title") || taste || "").replace(/\s+/g, " ").trim();
    window.olyKlick?.(text.slice(0, 40) || "Klick", Date.now());
  };
  addEventListener("click", (e) => e.isTrusted && e.detail > 0 && melde(e.target), true);
  addEventListener("keydown", (e) => (e.key === "Enter" || e.key === " ") && !e.repeat && melde(e.target, "Taste"), true);
}

/** Zusammenhaengende Gesamtlaenge ueberlappender Abschnitte, begrenzt auf [von, bis]. */
export function deckung(abschnitte, von, bis) {
  let summe = 0;
  let ende = von;
  for (const [a, b] of [...abschnitte].sort((x, y) => x[0] - y[0])) {
    const anfang = Math.max(a, ende);
    const schluss = Math.min(b, bis);
    if (schluss > anfang) {
      summe += schluss - anfang;
      ende = schluss;
    }
  }
  return summe;
}

export function teile({ start, ende, anfragen, rtt }) {
  const netz = anfragen.map((a) => [a.von, a.bis]);
  const server = anfragen.filter((a) => a.rechnet).map((a) => [a.gesendet, Math.max(a.gesendet, a.antwort - rtt)]);
  const gesamt = ende - start;
  const inNetz = deckung(netz, start, ende);
  const imServer = deckung(server, start, ende);
  return { gesamt, server: imServer, uebertragung: Math.max(0, inNetz - imServer), anzeige: Math.max(0, gesamt - inNetz) };
}

export const zeile = (name, t, zusatz = "") =>
  `${name.padEnd(42)} ${sek(t.gesamt).padStart(6)} s  =  Server ${sek(t.server).padStart(5)}  +  Uebertragung ${sek(t.uebertragung).padStart(5)}  +  Anzeige ${sek(t.anzeige).padStart(5)}${zusatz}`;

/** Haengt die Stoppuhr an einen Browser-Kontext; `fertig(name, zeiten, zusatz)` je abgeschlossenem Schritt. */
export async function beobachte(kontext, { rtt, fertig }) {
  const offen = new Map();
  let anfragen = [];
  let aktion = null;
  let letzteAntwort = 0;

  const abschliessen = (ende, zusatz) => {
    if (!aktion) return;
    const { name, start } = aktion;
    aktion = null;
    const t = teile({ start, ende: Math.max(start, ende), anfragen, rtt });
    anfragen = [];
    if (t.gesamt >= 300) fertig(name, t, zusatz);
  };
  const beginne = (name, start) => {
    abschliessen(Math.max(letzteAntwort, aktion?.bild ?? 0), "   (naechster Klick kam vorher)");
    aktion = { name, start, bild: 0 };
    anfragen = [];
  };

  await kontext.exposeBinding("olyKlick", (_quelle, name, zeit) => beginne(name, zeit));
  await kontext.addInitScript(inDerSeite);

  const zaehlt = (anfrage) => !anfrage.url().includes("/socket.io");
  kontext.on("request", (anfrage) => {
    if (!zaehlt(anfrage)) return;
    if (anfrage.isNavigationRequest() && anfrage.frame().parentFrame() === null && !aktion) {
      beginne(`Seite laden ${new URL(anfrage.url()).pathname}`, Date.now());
    }
    offen.set(anfrage, Date.now());
  });
  const vorbei = (anfrage) => {
    const von = offen.get(anfrage);
    if (von === undefined) return;
    offen.delete(anfrage);
    const z = anfrage.timing();
    const bis = z.responseEnd >= 0 ? z.startTime + z.responseEnd : Date.now();
    letzteAntwort = Math.max(letzteAntwort, bis);
    if (!aktion) return;
    anfragen.push({
      von: z.startTime || von,
      gesendet: z.startTime + Math.max(0, z.requestStart),
      antwort: z.responseStart >= 0 ? z.startTime + z.responseStart : bis,
      bis,
      rechnet: ["fetch", "xhr", "document"].includes(anfrage.resourceType()),
    });
  };
  kontext.on("requestfinished", vorbei);
  kontext.on("requestfailed", vorbei);

  let prueft = false;
  const takt = setInterval(async () => {
    if (!aktion || prueft) return;
    prueft = true;
    try {
      const seite = kontext.pages().at(-1);
      const bild = (await seite?.evaluate(() => window.__olyBild).catch(() => null)) ?? 0;
      if (!aktion) return;
      aktion.bild = bild;
      const jetzt = Date.now();
      const zuletzt = Math.max(bild, letzteAntwort, aktion.start);
      // Eine haengende Anfrage (Dauerverbindung) haelt hoechstens 30 s auf.
      const laeuft = [...offen.values()].some((seit) => jetzt - seit < 30_000);
      if (!laeuft && jetzt - zuletzt > RUHE_MS) abschliessen(zuletzt, "");
      else if (jetzt - aktion.start > HOECHSTENS_MS) abschliessen(letzteAntwort, "   (Bild lief weiter)");
    } finally {
      prueft = false;
    }
  }, 300);
  return { ruhig: () => !aktion, stopp: () => clearInterval(takt) };
}

export async function kuerzesteLaufzeit(basis) {
  let beste = Infinity;
  for (let i = 0; i < 5; i += 1) {
    const beginn = performance.now();
    try {
      await (await fetch(`${basis}/api/health`, { cache: "no-store" })).arrayBuffer();
      beste = Math.min(beste, performance.now() - beginn);
    } catch {
      /* naechster Versuch */
    }
  }
  return Number.isFinite(beste) ? beste : 0;
}

/** Edge ist auf jedem Windows da und zeigt wie dein eigener Browser; sonst der mitgebrachte Chromium. */
async function starte(chromium, profil, optionen) {
  if (process.env.OLY_LOKAL_BROWSER_PFAD) return chromium.launchPersistentContext(profil, { ...optionen, executablePath: process.env.OLY_LOKAL_BROWSER_PFAD });
  if (process.platform === "win32") {
    const edge = await chromium.launchPersistentContext(profil, { ...optionen, channel: "msedge" }).catch(() => null);
    if (edge) return edge;
  }
  return chromium.launchPersistentContext(profil, { ...optionen, channel: "chromium" });
}

/** Fenster zum selbst Spielen; jede Zeile landet im Fenster und in `messung/klicks-<art>.txt`. Endet, wenn es geschlossen wird. */
export async function messfenster({ basis, ordner, art }) {
  const { chromium } = await import("playwright");
  const datei = path.join(ordner, "messung", `klicks-${art}.txt`);
  mkdirSync(path.dirname(datei), { recursive: true });
  const schreib = (text) => {
    console.log(text);
    appendFileSync(datei, `${text}\r\n`);
  };
  const rtt = await kuerzesteLaufzeit(basis);
  const kontext = await starte(chromium, path.join(ordner, "messbrowser", art), { headless: false, viewport: null, args: ["--start-maximized"] });
  schreib(`\n=== Stoppuhr ${art}, ${new Date().toLocaleString("de-DE")}, Weg zum Server ${Math.round(rtt)} ms ===`);
  console.log(`\n  Spiel ganz normal im neuen Fenster. Jede Aktion erscheint hier mit ihren Zeiten.\n  Fenster schliessen beendet die Stoppuhr. Gespeichert in ${datei}\n`);
  const uhr = await beobachte(kontext, { rtt, fertig: (name, t, zusatz) => schreib(zeile(name, t, zusatz)) });
  const seite = kontext.pages()[0] ?? (await kontext.newPage());
  const zu = new Promise((fertig) => kontext.once("close", fertig));
  await seite.goto(`${basis}/foundation`, { timeout: 120_000 }).catch((fehler) => console.warn(fehler.message));
  // Schliesst man das letzte Fenster, endet auch der Browser.
  kontext.on("page", (neu) => neu.once("close", () => kontext.pages().length || kontext.close()));
  seite.once("close", () => kontext.pages().length || kontext.close().catch(() => undefined));
  await zu;
  uhr.stopp();
}

/** Fuer die automatische Messung: das Spiel einmal wirklich im Browser laden (kalt und noch einmal). */
export async function seiteImBrowser({ basis, ordner }) {
  const { chromium } = await import("playwright");
  const kontext = await starte(chromium, path.join(ordner, "messbrowser", "automatisch"), { headless: true, viewport: { width: 1920, height: 1080 } });
  const zeilen = [];
  const namen = ["Spiel im Browser oeffnen", "Seite im Browser neu laden"];
  try {
    const uhr = await beobachte(kontext, { rtt: await kuerzesteLaufzeit(basis), fertig: (_name, t, zusatz) => zeilen.push(zeile(namen[zeilen.length] ?? "Seite", t, zusatz)) });
    const seite = kontext.pages()[0] ?? (await kontext.newPage());
    for (let i = 0; i < namen.length; i += 1) {
      if (i === 0) await seite.goto(`${basis}/foundation`, { timeout: 120_000 });
      else await seite.reload({ timeout: 120_000 });
      for (let warten = 0; warten < 260 && !(zeilen.length > i); warten += 1) await new Promise((r) => setTimeout(r, 500));
    }
    uhr.stopp();
  } finally {
    await kontext.close();
  }
  return zeilen;
}
