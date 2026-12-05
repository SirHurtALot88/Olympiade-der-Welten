/**
 * AUTOMATISCHE FEHLERMELDUNGEN — der reine Teil (ohne Node-, Next- oder Datei-Zugriff).
 *
 * Liegt getrennt vom Schreibweg, weil Browser UND Server ihn brauchen: der Browser sortiert
 * offensichtlich Harmloses schon vor dem Senden aus, der Server prueft noch einmal (dem Client
 * traut man nicht) und entprellt.
 */

export type AutoQuelle = "auto-browser" | "auto-server";

/** Hoechstens so viele Auto-Meldungen je Kalendertag (UTC) — danach schweigt das Protokoll. */
export const AUTO_TAGESKAPPE = 50;
/** Gleicher Fehler (gleicher Schluessel) hoechstens einmal in dieser Zeit. */
export const AUTO_ENTPRELLUNG_MS = 60 * 60 * 1000;

const MAX_MELDUNG = 600;
const MAX_STACK_ZEILEN = 12;
const MAX_STACK_ZEICHEN = 2000;

/** Bekannte harmlose Faelle: Abbruch beim Seitenwechsel, Browser-Rauschen, Selbstheilung. */
const HARMLOS: RegExp[] = [
  /ResizeObserver loop/i,
  // Abbruch beim Seitenwechsel / ueberholte Anfrage
  /\bAbortError\b/,
  /The (user|operation) aborted/i,
  /signal is aborted/i,
  /\baborted\b.*\b(request|fetch|signal)\b/i,
  /NetworkError when attempting to fetch resource/i,
  /^(Failed to fetch|Load failed|fetch failed)$/i,
  /\bcancell?ed\b/i,
  // Fremdes Skript ohne lesbare Daten
  /^Script error\.?$/i,
  // Next-Steuerfluss, kein Fehler
  /NEXT_REDIRECT/,
  /NEXT_NOT_FOUND/,
  /NEXT_HTTP_ERROR_FALLBACK/,
  // Stale-Deploy: heilt sich per Neuladen selbst (app/foundation/error.tsx)
  /ChunkLoadError/,
  /Loading (CSS )?chunk [\w-]+ failed/i,
  /Failed to fetch dynamically imported module/i,
  /error loading dynamically imported module/i,
  // Browser-Erweiterungen
  /(chrome|moz|safari)-extension:\/\//,
];

export function istHarmlosFehler(meldung: string | null | undefined, stack?: string | null): boolean {
  const text = (meldung ?? "").trim();
  if (!text) return true; // ohne Text ist nichts zu lesen
  if (HARMLOS.some((muster) => muster.test(text))) return true;
  const kopf = (stack ?? "").slice(0, 400);
  return /(chrome|moz|safari)-extension:\/\//.test(kopf);
}

/**
 * Passwoerter, Token und Cookies raus — aus Text, der aus Fehlermeldungen, Stacks und URLs stammt.
 * Lieber zu viel schwaerzen: ein Fehlertext ist nie der Ort, an dem ein Geheimnis lesbar sein muss.
 */
export function schwaerzeGeheimnisse(text: string): string {
  return text
    .replace(/\b(set-)?cookie\s*[:=]\s*[^\n]*/gi, "$1cookie: [entfernt]")
    .replace(/\bauthorization\s*[:=]\s*[^\n]*/gi, "authorization: [entfernt]")
    .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/g, "Bearer [entfernt]")
    .replace(
      /\b([\w-]*(?:password|passwort|passwd|pwd|secret|token|apikey|api_key|session|sid)[\w-]*)(\s*["']?\s*[:=]\s*["']?)([^\s"'&,;}]+)/gi,
      "$1$2[entfernt]",
    );
}

/** URL mit geschwaerzten Query-Geheimnissen und gedeckelter Laenge. */
export function schwaerzeUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  return schwaerzeGeheimnisse(url.slice(0, 1000));
}

export function kuerzeMeldung(meldung: string | null | undefined): string {
  return schwaerzeGeheimnisse((meldung ?? "").trim().slice(0, MAX_MELDUNG));
}

/** Stack auf die ersten Zeilen und eine Zeichengrenze gekuerzt, Geheimnisse geschwaerzt. */
export function kuerzeStack(stack: string | null | undefined): string | null {
  if (!stack) return null;
  const zeilen = stack.split("\n").slice(0, MAX_STACK_ZEILEN).join("\n");
  return schwaerzeGeheimnisse(zeilen.slice(0, MAX_STACK_ZEICHEN));
}

/** Erste Stack-Zeile mit Fundstelle (nicht die Kopfzeile "Error: ..."). */
function ersteStackZeile(stack: string | null | undefined): string {
  if (!stack) return "";
  const zeilen = stack.split("\n").map((zeile) => zeile.trim());
  return zeilen.find((zeile) => /^at\s/.test(zeile) || /@.+:\d+/.test(zeile)) ?? "";
}

/**
 * Schluessel zum Entprellen: Meldung + erste Stack-Zeile, beides von Zahlen, Ids und Build-Hashes
 * befreit — damit derselbe Fehler nach einem Deploy (neue Chunk-Hashes, neue Zeilennummern) und mit
 * anderer Spieler-/Spielstand-Id derselbe Schluessel bleibt.
 */
export function fehlerSchluessel(meldung: string | null | undefined, stack?: string | null): string {
  const norm = (text: string) =>
    text
      .toLowerCase()
      .replace(/[0-9a-f]{8,}/g, "#")
      .replace(/\d+/g, "#")
      .replace(/\s+/g, " ")
      .trim();
  return `${norm((meldung ?? "").slice(0, MAX_MELDUNG))}|${norm(ersteStackZeile(stack))}`;
}

/** Zustand der Bremse. Wird vom Server im Speicher gehalten und beim Start aus den Dateien gefuellt. */
export type AutoBremse = {
  letzte: Map<string, number>;
  tag: string;
  anzahl: number;
};

export function neueAutoBremse(): AutoBremse {
  return { letzte: new Map(), tag: "", anzahl: 0 };
}

export type AutoEntscheidung = { erlaubt: true } | { erlaubt: false; grund: "entprellt" | "tageskappe" };

/**
 * Entscheidet ueber eine Meldung und verbucht sie, wenn sie durchgeht. Ein verworfener Fall zaehlt
 * nicht gegen die Tageskappe (sonst koennte ein Dauerfeuer des einen Fehlers die Kappe fuer alle
 * anderen verbrauchen — er wird ja vorher entprellt).
 */
export function pruefeAutoBremse(
  bremse: AutoBremse,
  schluessel: string,
  jetzt: number,
  optionen: { kappe?: number; entprellMs?: number } = {},
): AutoEntscheidung {
  const kappe = optionen.kappe ?? AUTO_TAGESKAPPE;
  const entprellMs = optionen.entprellMs ?? AUTO_ENTPRELLUNG_MS;
  const tag = new Date(jetzt).toISOString().slice(0, 10);
  if (bremse.tag !== tag) {
    bremse.tag = tag;
    bremse.anzahl = 0;
  }
  const zuletzt = bremse.letzte.get(schluessel);
  if (zuletzt !== undefined && jetzt - zuletzt < entprellMs) return { erlaubt: false, grund: "entprellt" };
  if (bremse.anzahl >= kappe) return { erlaubt: false, grund: "tageskappe" };
  bremse.letzte.set(schluessel, jetzt);
  bremse.anzahl += 1;
  // Speicher klein halten: Schluessel, die laenger als die Entprellzeit zurueckliegen, wegraeumen.
  if (bremse.letzte.size > 500) {
    for (const [key, zeit] of bremse.letzte) {
      if (jetzt - zeit >= entprellMs) bremse.letzte.delete(key);
    }
  }
  return { erlaubt: true };
}
