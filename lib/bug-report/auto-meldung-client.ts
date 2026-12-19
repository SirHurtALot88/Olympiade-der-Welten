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
    const message = err ? err.message : typeof fehler === "string" ? fehler : beschreibeFehlerwert(fehler);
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

/**
 * GEMELDET (`idibf1`, „Team · Spieler", Tab Overview): eine Auto-Meldung bestand nur aus
 * `{"isTrusted":true}` — null Diagnosewert. Ursache: irgendwo wurde eine Promise mit einem rohen
 * DOM-Event statt einem `Error` abgelehnt (haeufigstes Muster: `element.onerror = reject` ohne
 * `new Error(...)` drumherum). `JSON.stringify` eines Events liefert fast nichts, weil `type` und
 * `target` auf dem Prototyp sitzen und damit keine EIGENEN aufzaehlbaren Eigenschaften sind — nur
 * `isTrusted` ist eine eigene Eigenschaft. Die genaue Fundstelle dieses einen Vorfalls liess sich
 * daraus nicht mehr rekonstruieren; diese Funktion sorgt dafuer, dass ein KUENFTIGES Vorkommen
 * wenigstens Ereignistyp und Ziel-Element nennt, statt wieder nur `{"isTrusted":true}`.
 *
 * Duck-Typing statt `instanceof Event`: dieselbe Logik soll ohne DOM (Node-Tests, kein jsdom in
 * diesem Projekt) pruefbar bleiben — ein einfaches Objekt mit denselben Feldern reicht.
 */
function beschreibeFehlerwert(value: unknown): string {
  if (wirktWieBrowserEvent(value)) {
    const typ = typeof value.type === "string" ? value.type : "unbekannt";
    const ziel = beschreibeEventZiel(value.target);
    return `Browser-Event "${typ}"${ziel ? ` auf ${ziel}` : ""} wurde ohne Error-Objekt abgelehnt/geworfen.`;
  }
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
}

function wirktWieBrowserEvent(value: unknown): value is { type?: unknown; target?: unknown } {
  return (
    value !== null &&
    typeof value === "object" &&
    "isTrusted" in value &&
    typeof (value as { isTrusted?: unknown }).isTrusted === "boolean" &&
    !("message" in value) &&
    !("stack" in value)
  );
}

function beschreibeEventZiel(ziel: unknown): string | null {
  if (!ziel || typeof ziel !== "object" || !("tagName" in ziel) || typeof (ziel as { tagName?: unknown }).tagName !== "string") {
    return null;
  }
  const element = ziel as { tagName: string; id?: unknown; src?: unknown; currentSrc?: unknown; href?: unknown };
  const quelle =
    typeof element.src === "string"
      ? element.src
      : typeof element.currentSrc === "string"
        ? element.currentSrc
        : null;
  // GEMELDET (`zp76u4`, „Spieltag · Taktik"): die erste Fassung kannte nur `src`/`currentSrc` — bei
  // einem <link> (das seine Ressource ueber `href` traegt, nicht `src`) blieb die Meldung bei
  // `<link>` ohne jeden Hinweis darauf, WELCHE Datei nicht lud. `<a>` traegt ihre Ressource ebenso
  // ueber `href`.
  const ressource = quelle ?? (typeof element.href === "string" ? element.href : null);
  const attribute = [
    typeof element.id === "string" && element.id ? `id="${element.id}"` : null,
    ressource ? `${quelle ? "src" : "href"}="${ressource}"` : null,
  ]
    .filter((wert): wert is string => wert != null)
    .join(" ");
  return `<${element.tagName.toLowerCase()}${attribute ? ` ${attribute}` : ""}>`;
}

/** Nur fuer Tests. */
export const nurFuerTests = { beschreibeFehlerwert };

/** Nur fuer Tests. */
export function setzeBrowserFehlerZurueck() {
  gesendet.clear();
}
