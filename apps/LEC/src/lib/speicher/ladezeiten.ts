import type { IncomingMessage, ServerResponse } from "node:http";

/**
 * Ladezeiten je Seite und Schnittstelle (Chris 29.12.2026: „verbessere … die allgemeine Performance“): Statt zu schätzen, misst der Server
 * jede Anfrage selbst, von der Ankunft bis zum letzten Byte (bei gestreamten Seiten also bis der langsamste Bereich fertig ist). Gezählt werden
 * Seiten, Neuladen der Seite (`router.refresh`, Kennung „neu laden“) und `/api`; Bilder, Skripte und `_next` nicht. Je Pfad bleiben die letzten
 * 100 Zeiten im Arbeitsspeicher (nach einem Neustart leer), lesbar unter GET /api/speicher als `ladezeiten`. Ändert an den Anfragen nichts.
 */

export interface LadezeitZeile {
  pfad: string;
  anzahl: number;
  medianMs: number;
  p90Ms: number;
  maxMs: number;
  letzteMs: number;
  letzte: string;
  /** Antworten mit Status ab 500. */
  fehler: number;
}

interface Eintrag {
  anzahl: number;
  fehler: number;
  zeiten: number[];
  letzte: number;
}

const BEHALTEN = 100;
/** Ruhende Verbindungen so lange offen halten: länger als Caddys 2 Minuten, damit nie Node zuerst schließt (Chris 30.12.2026, „nicht gespeichert“). */
export const KEEP_ALIVE_MS = 130_000;

declare global {
  // eslint-disable-next-line no-var
  var __lecLadezeiten: Map<string, Eintrag> | undefined;
  // eslint-disable-next-line no-var
  var __lecLadezeitenAn: boolean | undefined;
}

const speicher = () => (globalThis.__lecLadezeiten ??= new Map());

/** Kennungen (cuid, eBay-Nummern, lange Zahlen) durch `:id` ersetzen, damit gleiche Seiten zusammen gezählt werden. */
export function pfadGruppe(url: string): string | null {
  const pfad = (url.split("?")[0] ?? "/").replace(/\/+$/, "") || "/";
  if (pfad.startsWith("/_next") || /\.[a-z0-9]{2,5}$/i.test(pfad) || pfad.startsWith("/api/images") || pfad === "/api/health" || pfad === "/api/agent-token/pruefen") return null;
  return pfad
    .split("/")
    .map((t) => (/^c[a-z0-9]{20,}$/.test(t) || /^\d{5,}$/.test(t) || /^[0-9a-f-]{32,36}$/i.test(t) ? ":id" : t))
    .join("/");
}

/** Eine gemessene Anfrage merken. */
export function merkeLadezeit(gruppe: string, ms: number, jetzt: number = Date.now(), status = 200): void {
  const m = speicher();
  let e = m.get(gruppe);
  if (!e) {
    e = { anzahl: 0, fehler: 0, zeiten: [], letzte: jetzt };
    m.set(gruppe, e);
  }
  e.anzahl++;
  if (status >= 500) e.fehler++;
  e.zeiten.push(Math.round(ms));
  if (e.zeiten.length > BEHALTEN) e.zeiten.shift();
  e.letzte = jetzt;
}

const quantil = (sortiert: number[], q: number) => sortiert[Math.min(sortiert.length - 1, Math.floor(q * sortiert.length))] ?? 0;

/** Übersicht, langsamste (Median) zuerst. */
export function ladezeiten(): LadezeitZeile[] {
  return [...speicher()]
    .map(([pfad, e]) => {
      const s = [...e.zeiten].sort((a, b) => a - b);
      return { pfad, anzahl: e.anzahl, medianMs: quantil(s, 0.5), p90Ms: quantil(s, 0.9), maxMs: s[s.length - 1] ?? 0, letzteMs: e.zeiten[e.zeiten.length - 1] ?? 0, letzte: new Date(e.letzte).toISOString(), fehler: e.fehler };
    })
    .sort((a, b) => b.medianMs - a.medianMs);
}

export function ladezeitenLeeren(): void {
  speicher().clear();
}

/** Gruppe einer Anfrage: Neuladen einer Seite (RSC) und Server-Aktionen bekommen einen Zusatz. */
export function anfrageGruppe(req: Pick<IncomingMessage, "url" | "method" | "headers">): string | null {
  const g = pfadGruppe(req.url ?? "/");
  if (!g) return null;
  const methode = req.method && req.method !== "GET" ? `${req.method} ` : "";
  const rsc = !g.startsWith("/api") && req.headers["rsc"] === "1" ? " (neu laden)" : "";
  return `${methode}${g}${rsc}`;
}

/** Zeitmessung am Node-Server einhängen (einmal je Prozess, nur Produktion). Fehler beim Messen stören die Anfrage nie. */
export async function starteLadezeitMessung(): Promise<void> {
  if (globalThis.__lecLadezeitenAn) return;
  globalThis.__lecLadezeitenAn = true;
  const http = await import("node:http");
  const emit = http.Server.prototype.emit;
  http.Server.prototype.emit = function (this: unknown, ereignis: string | symbol, ...args: unknown[]) {
    if (ereignis === "request") {
      try {
        // Ruhende Verbindungen länger offen halten als Caddy davor (siehe start-hosted.sh); headersTimeout muss darüber liegen.
        const srv = this as { keepAliveTimeout?: number; headersTimeout?: number };
        if ((srv.keepAliveTimeout ?? 0) < KEEP_ALIVE_MS) srv.keepAliveTimeout = KEEP_ALIVE_MS;
        if ((srv.headersTimeout ?? 0) <= KEEP_ALIVE_MS) srv.headersTimeout = KEEP_ALIVE_MS + 1000;
      } catch {
        // nur Einstellung
      }
      try {
        const [req, res] = args as [IncomingMessage, ServerResponse];
        const gruppe = anfrageGruppe(req);
        if (gruppe) {
          const start = performance.now();
          res.once("finish", () => {
            try {
              merkeLadezeit(gruppe, performance.now() - start, Date.now(), res.statusCode);
            } catch {
              // nur Messung
            }
          });
        }
      } catch {
        // nur Messung
      }
    }
    return (emit as (this: unknown, e: string | symbol, ...a: unknown[]) => boolean).call(this, ereignis, ...args);
  } as typeof emit;
}
