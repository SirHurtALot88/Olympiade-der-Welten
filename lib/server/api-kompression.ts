/**
 * GZIP FUER API-ANTWORTEN (Stabilitaets-Durchlauf 07.12., docs/design/stabilitaet-07-12.md, Befund P1).
 *
 * `next.config.ts` setzt `compress: true`, aber diese Kompression haengt Next nur in seinen eigenen Router-Server
 * (`next start`). Die Olympiade laeuft ueber den eigenen `server.ts` (`app.getRequestHandler()`): Seiten und `public/`
 * kommen dort komprimiert an, die JSON-Antworten der App-Routen NICHT. Gemessen (lokal und live, 07.12.):
 * `GET /api/singleplayer-state?compact=foundation-initial` 14,98 MB ungepackt, mit gzip 1,78 MB. Caddy komprimiert absichtlich
 * nicht (Caddyfile). Diese Huelle legt Nexts eigene `compression`-Middleware (gzip, Standardstufe) vor die `/api/`-Routen.
 *
 * Nur `/api/`: Seiten und statische Dateien komprimiert Next schon selbst; bereits kodierte Antworten laesst `compression`
 * ohnehin in Ruhe. Server-Sent Events (`text/event-stream`) bleiben ungepackt, damit nichts gepuffert wird.
 * Rueckweg nur Server: `OLY_API_GZIP=aus`.
 */
import { createRequire } from "node:module";
import type { IncomingMessage, ServerResponse } from "node:http";

import { GEPACKT_ANTWORTKOPF, GEPACKT_MOEGLICH_ANFRAGEKOPF } from "@/lib/server/gepackte-antwort";

type Middleware = (req: IncomingMessage, res: ServerResponse, next: () => void) => void;
type CompressionFactory = (options?: { filter?: (req: IncomingMessage, res: ServerResponse) => boolean }) => Middleware;

const require_ = createRequire(import.meta.url);
const compression = require_("next/dist/compiled/compression") as CompressionFactory;

export function istApiPfad(url: string | undefined): boolean {
  return typeof url === "string" && (url === "/api" || url.startsWith("/api/") || url.startsWith("/api?"));
}

export function apiGzipAktiv(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.OLY_API_GZIP !== "aus";
}

/**
 * Komprimierbar: JSON, Text, JavaScript, XML; nie Server-Sent Events. Next setzt `Content-Type` an App-Routen als ARRAY
 * (`["application/json"]`); der Standardfilter von `compression` (`compressible(type)`) lehnt das ab, deshalb ein eigener Filter.
 */
export function apiAntwortKomprimierbar(contentType: number | string | string[] | undefined): boolean {
  const typ = String(Array.isArray(contentType) ? (contentType[0] ?? "") : (contentType ?? "")).toLowerCase();
  if (!typ || typ.includes("text/event-stream")) return false;
  return /json|^text\/|javascript|xml/.test(typ);
}

/** Macht aus dem Ersatzkopf einer schon gepackten Antwort `Content-Encoding` (siehe `gepackte-antwort.ts`). */
function uebersetzeGepacktKopf(res: ServerResponse): void {
  for (const methode of ["setHeader", "appendHeader"] as const) {
    const original = res[methode].bind(res) as (name: string, wert: string | number | readonly string[]) => ServerResponse;
    res[methode] = ((name: string, wert: string | number | readonly string[]) =>
      original(name.toLowerCase() === GEPACKT_ANTWORTKOPF ? "Content-Encoding" : name, wert)) as ServerResponse["setHeader"];
  }
}

/** Huellt einen Request-Handler: `/api/`-Antworten gehen gzip-komprimiert raus, alles andere unveraendert. */
export function mitApiKompression(
  handle: (req: IncomingMessage, res: ServerResponse) => unknown,
  env: NodeJS.ProcessEnv = process.env,
): (req: IncomingMessage, res: ServerResponse) => void {
  if (!apiGzipAktiv(env)) {
    return (req, res) => {
      delete req.headers?.[GEPACKT_MOEGLICH_ANFRAGEKOPF];
      void handle(req, res);
    };
  }
  const komprimiere = compression({ filter: (_req, res) => apiAntwortKomprimierbar(res.getHeader("Content-Type")) });
  return (req, res) => {
    // Nie vom Client uebernehmen: nur diese Huelle sagt der Route, dass sie selbst packen darf.
    delete req.headers?.[GEPACKT_MOEGLICH_ANFRAGEKOPF];
    if (!istApiPfad(req.url)) {
      void handle(req, res);
      return;
    }
    if (req.headers) req.headers[GEPACKT_MOEGLICH_ANFRAGEKOPF] = "1";
    uebersetzeGepacktKopf(res);
    komprimiere(req, res, () => void handle(req, res));
  };
}
