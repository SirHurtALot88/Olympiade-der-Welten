/**
 * GZIP FUER API-ANTWORTEN (Stabilitaets-Durchlauf 07.12., Befund P1): der eigene `server.ts` komprimiert `/api/`-JSON
 * (vorher 15 MB ungepackt je Laden des Spielstands), laesst andere Pfade und Server-Sent Events unveraendert, Rueckweg `OLY_API_GZIP=aus`.
 */
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { gunzipSync, gzipSync } from "node:zlib";

import { describe, expect, it } from "vitest";

import { apiAntwortKomprimierbar, istApiPfad, mitApiKompression } from "@/lib/server/api-kompression";

const KOERPER = JSON.stringify({ gameState: "x".repeat(50_000) });

function normal(typ: string | string[]) {
  return (_req: IncomingMessage, res: ServerResponse) => {
    res.setHeader("Content-Type", typ);
    res.end(KOERPER);
  };
}

async function hole(env: NodeJS.ProcessEnv, pfad: string, typ: string | string[] = "application/json", handle = normal(typ)) {
  const server = createServer(mitApiKompression(handle, env));
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const port = (server.address() as AddressInfo).port;
  try {
    const antwort = await new Promise<{ kodierung: string | undefined; roh: Buffer }>((resolve, reject) => {
      import("node:http").then(({ get }) =>
        get({ host: "127.0.0.1", port, path: pfad, headers: { "accept-encoding": "gzip" } }, (res) => {
          const teile: Buffer[] = [];
          res.on("data", (c: Buffer) => teile.push(c));
          res.on("end", () => resolve({ kodierung: res.headers["content-encoding"], roh: Buffer.concat(teile) }));
        }).on("error", reject),
      );
    });
    return antwort;
  } finally {
    server.close();
  }
}

describe("API-Kompression im eigenen Server", () => {
  it("erkennt nur /api/-Pfade", () => {
    expect(istApiPfad("/api/singleplayer-state?compact=foundation-initial")).toBe(true);
    expect(istApiPfad("/api")).toBe(true);
    expect(istApiPfad("/apix")).toBe(false);
    expect(istApiPfad("/foundation")).toBe(false);
    expect(istApiPfad(undefined)).toBe(false);
  });

  it("packt JSON unter /api/ mit gzip, der Inhalt bleibt gleich", async () => {
    const { kodierung, roh } = await hole({}, "/api/singleplayer-state");
    expect(kodierung).toBe("gzip");
    expect(roh.length).toBeLessThan(KOERPER.length / 10);
    expect(gunzipSync(roh).toString("utf8")).toBe(KOERPER);
  });

  it("packt auch, wenn Content-Type wie bei Next als Array gesetzt ist (Ursache: Standardfilter lehnte das ab)", async () => {
    expect(apiAntwortKomprimierbar(["application/json"])).toBe(true);
    expect(apiAntwortKomprimierbar("image/png")).toBe(false);
    expect(apiAntwortKomprimierbar(["text/event-stream"])).toBe(false);
    const { kodierung, roh } = await hole({}, "/api/singleplayer-state", ["application/json"]);
    expect(kodierung).toBe("gzip");
    expect(gunzipSync(roh).toString("utf8")).toBe(KOERPER);
    expect((await hole({}, "/api/media/bild", "image/png")).kodierung).toBeUndefined();
  });

  it("laesst andere Pfade, Server-Sent Events und den Rueckweg ungepackt", async () => {
    expect((await hole({}, "/foundation")).kodierung).toBeUndefined();
    expect((await hole({}, "/api/stream", "text/event-stream")).kodierung).toBeUndefined();
    const aus = await hole({ OLY_API_GZIP: "aus" }, "/api/singleplayer-state");
    expect(aus.kodierung).toBeUndefined();
    expect(aus.roh.toString("utf8")).toBe(KOERPER);
  });

  it("eine schon gepackte Antwort der Route geht unveraendert raus, nie doppelt gepackt", async () => {
    const vorgepackt = (req: IncomingMessage, res: ServerResponse) => {
      expect(req.headers["x-oly-gepackt-moeglich"]).toBe("1");
      // So kopiert Next die Koepfe einer Route an die Antwort.
      res.appendHeader("content-type", "application/json");
      res.appendHeader("x-oly-gepackt", "gzip");
      res.end(gzipSync(KOERPER));
    };
    const { kodierung, roh } = await hole({}, "/api/singleplayer-state", "application/json", vorgepackt);
    expect(kodierung).toBe("gzip");
    expect(gunzipSync(roh).toString("utf8")).toBe(KOERPER);
  });
});
