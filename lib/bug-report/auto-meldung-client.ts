/**
 * Browser-Seite des automatischen Fehlerprotokolls (Audit-Punkt 23).
 *
 * Schickt unerwartete Fehler an `/api/bug-report` mit `quelle: "auto-browser"` — derselbe Endpunkt
 * und dieselben Kontextfelder wie die Flagge. Der Server filtert und entprellt noch einmal; hier
 * wird nur das Offensichtliche vorab verworfen und je Seitenaufruf gedeckelt, damit ein Fehler in
 * einer Schleife nicht tausend Anfragen erzeugt.
 */
import { fehlerSchluessel, istHarmlosFehler } from "@/lib/bug-report/auto-meldung-filter";

const MAX_JE_SEITENAUFRUF = 5;

const gesendet = new Set<string>();

export type BrowserFehlerArt = "error" | "unhandledrejection" | "react-boundary";

export function meldeBrowserFehler(
  fehler: unknown,
  art: BrowserFehlerArt,
  zusatz: { fundstelle?: string | null } = {},
): void {
  try {
    if (typeof window === "undefined") return;
    const err = fehler instanceof Error ? fehler : null;
    const message = err ? err.message : typeof fehler === "string" ? fehler : describe(fehler);
    const stack = err?.stack ?? zusatz.fundstelle ?? null;
    if (istHarmlosFehler(message, stack)) return;
    const schluessel = fehlerSchluessel(message, stack);
    if (gesendet.has(schluessel) || gesendet.size >= MAX_JE_SEITENAUFRUF) return;
    gesendet.add(schluessel);

    const params = new URLSearchParams(window.location.search);
    void fetch("/api/bug-report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // Ueberlebt ein Neuladen/Seitenwechsel direkt nach dem Fehler.
      keepalive: true,
      body: JSON.stringify({
        quelle: "auto-browser",
        fehler: { art, name: err?.name ?? null, message, stack },
        // Gleiche Kontextfelder wie die Flagge; der Server leitet Spielstand (`saveId` aus der URL),
        // Saison und Spieltag daraus ab. Wer meldet, setzt der Server aus der Sitzung.
        url: window.location.href,
        view: params.get("view"),
        path: window.location.pathname,
        tab: params.get("tab"),
        pageTitle: document.title,
        viewport: { width: window.innerWidth, height: window.innerHeight },
        clientTime: new Date().toISOString(),
      }),
    }).catch(() => undefined);
  } catch {
    // Das Protokoll darf nie selbst einen Fehler werfen.
  }
}

function describe(value: unknown): string {
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
}

/** Nur fuer Tests. */
export function setzeBrowserFehlerZurueck() {
  gesendet.clear();
}
