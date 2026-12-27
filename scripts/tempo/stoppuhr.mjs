/**
 * Stoppuhr-Kern: teilt die Zeit eines Klicks in Server + Übertragung + Anzeige.
 * `deckung` und `teile` sind übernommen aus `scripts/lokal/messfenster.mjs` (Branch claude/project-thread-rhlfzb), ohne Fensterteil.
 * `beobachte` ist dessen Netz-Mitschnitt, ergänzt um Pfad und Bytes je Anfrage; den Schritt setzt hier das Messskript,
 * nicht der Klick im Fenster (so lassen sich Hintergrundläufe mit abwarten).
 */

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

/** Läuft in der Seite: merkt sich die letzte Änderung am Bild. */
function inDerSeite() {
  if (window.top !== window) return;
  window.__olyBild = Date.now();
  const merke = () => (window.__olyBild = Date.now());
  new MutationObserver(merke).observe(document, { subtree: true, childList: true, characterData: true });
  try {
    window.__olyLang = { summe: 0, max: 0 };
    new PerformanceObserver((liste) => {
      merke();
      for (const e of liste.getEntries()) {
        window.__olyLang.summe += e.duration;
        window.__olyLang.max = Math.max(window.__olyLang.max, e.duration);
      }
    }).observe({ type: "longtask" });
  } catch {
    /* Browser ohne longtask */
  }
}

/** Schneidet alle Anfragen eines Browser-Kontexts mit. `offen` = laufende, `fertig` = beendete. */
export async function beobachte(kontext) {
  const offen = new Map();
  const fertig = [];
  const uhr = { offen, fertig, letzteAntwort: 0 };
  await kontext.addInitScript(inDerSeite);
  const zaehlt = (a) => !a.url().includes("/socket.io");
  kontext.on("request", (a) => zaehlt(a) && offen.set(a, Date.now()));
  const vorbei = async (a) => {
    const von = offen.get(a);
    if (von === undefined) return;
    offen.delete(a);
    const z = a.timing();
    const bis = z.responseEnd >= 0 ? z.startTime + z.responseEnd : Date.now();
    uhr.letzteAntwort = Math.max(uhr.letzteAntwort, bis);
    const url = new URL(a.url());
    const eintrag = {
      methode: a.method(),
      pfad: url.pathname + (url.search ? `?${url.search.slice(1).replace(/saveId=[^&]+&?/, "").slice(0, 90)}` : ""),
      von: z.startTime || von,
      gesendet: z.startTime + Math.max(0, z.requestStart),
      antwort: z.responseStart >= 0 ? z.startTime + z.responseStart : bis,
      bis,
      bytes: 0,
      status: 0,
      rechnet: ["fetch", "xhr", "document"].includes(a.resourceType()),
    };
    fertig.push(eintrag);
    try {
      eintrag.bytes = (await a.sizes()).responseBodySize;
      eintrag.status = (await a.response())?.status() ?? 0;
    } catch {
      /* Anfrage abgebrochen */
    }
  };
  kontext.on("requestfinished", vorbei);
  kontext.on("requestfailed", vorbei);
  return uhr;
}
