import { NextResponse, type NextRequest } from "next/server";

import { pruefMethodeErlaubt, pruefTokenGueltig } from "@/lib/auth/pruefer";
import { einladungsZiel } from "@/lib/auth/einladungs-ziel";
import { seiteBrauchtAnmeldung } from "@/lib/auth/seiten-schutz";
import { SESSION_COOKIE_NAME, verifySession } from "@/lib/auth/session-cookie";
import { pcAbgleichRolle } from "@/lib/pc-abgleich/schalter";

/**
 * API-ANMELDEPFLICHT (Stabilitaets-Durchlauf 07.12., docs/design/stabilitaet-07-12.md, Befund S1).
 *
 * Gemessen am Live-Server: `GET /api/singleplayer-state` antwortete OHNE Anmeldung mit dem kompletten aktiven Spielstand
 * (15 MB). Die Login-Pflicht sass nur in den Layouts (`app/foundation/layout.tsx`, `app/room/layout.tsx`); die API-Routen
 * pruefen die Sitzung nicht, und Schreibwege ohne Sitzung fallen in `resolveAuthoritativeWriteOwnerId` auf den lokalen
 * Standard-Besitzer zurueck. Mit `OLY_AUTH_ENABLED=1` braucht deshalb jede `/api/`-Anfrage eine gueltige Sitzung.
 *
 * Frei bleiben nur Anmeldung/Abmeldung/Sitzungsabfrage (`/api/auth/...`) und der Healthcheck (`/api/health`). Der Server ruft
 * seine eigene API nicht auf (Arena-Chromium laedt per `file://`, Spiegel und Crons lesen die SQLite), Browser-Anfragen
 * derselben Herkunft tragen das Sitzungs-Cookie. Rueckweg nur Server: `OLY_API_LOGIN=aus`.
 */
export function apiBrauchtAnmeldung(pathname: string, env: NodeJS.ProcessEnv = process.env, method = "GET"): boolean {
  if (env.OLY_AUTH_ENABLED !== "1" || env.OLY_API_LOGIN === "aus") return false;
  const p = pathname.toLowerCase().replace(/\/+$/, "");
  if (p !== "/api" && !p.startsWith("/api/")) return false;
  if (p === "/api/health" || p === "/api/auth" || p.startsWith("/api/auth/")) return false;
  // Der GitHub-Workflow `bug-reports-mirror.yml` holt Chris' In-Game-Meldungen per `GET /api/bug-report` ohne Sitzung ab
  // (Spiegel auf den Branch `bug-reports`). Nur dieses Lesen bleibt frei; das Melden selbst (POST) braucht die Sitzung.
  if (p === "/api/bug-report" && method.toUpperCase() === "GET") return false;
  // PC-Abgleich (24.12.): die Route prueft selbst einen Schluessel je Geraet (`lib/pc-abgleich/geraete.ts`) und antwortet ohne Schalter 404.
  if (pcAbgleichRolle(env) === "server" && p.startsWith("/api/pc-abgleich/")) return false;
  // Werkstatt direkt (29.12.): die Route prueft selbst einen eigenen Schluessel und antwortet ohne ihn 404 (`lib/werkstatt/direkt-schluessel.ts`).
  if (p === "/api/werkstatt/direkt") return false;
  return true;
}

export function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  if (apiBrauchtAnmeldung(pathname, process.env, request.method)) {
    const person = verifySession(request.cookies.get(SESSION_COOKIE_NAME)?.value ?? null);
    // Pruefer-Zugang (lib/auth/pruefer.ts): Bearer-Token statt Sitzung, nur Lesen. Cookie einer Person hat Vorrang.
    const pruefer = !person && pruefTokenGueltig(request.headers.get("authorization"));
    if (!person && !pruefer) {
      return NextResponse.json({ error: "nicht_angemeldet", message: "Bitte anmelden." }, { status: 401 });
    }
    if (pruefer && !pruefMethodeErlaubt(request.method)) {
      return NextResponse.json({ error: "pruefer_nur_lesen", message: "Der Prüfer darf nur ansehen." }, { status: 403 });
    }
  }

  // Seiten ohne Anmeldung: hier umleiten, bevor Next rechnet (27.12.).
  if (seiteBrauchtAnmeldung(pathname)) {
    const person = verifySession(request.cookies.get(SESSION_COOKIE_NAME)?.value ?? null);
    const pruefer = !person && pruefMethodeErlaubt(request.method) && pruefTokenGueltig(request.headers.get("authorization"));
    if (!person && !pruefer) {
      // Einladungslink (24.12.): die Login-Seite merkt sich den Raum, sonst landete man danach auf der Startseite.
      const raum = einladungsZiel(pathname);
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.search = raum ? `?weiter=${encodeURIComponent(raum)}` : "";
      return NextResponse.redirect(url);
    }
  }

  const normalizedPathname = pathname.trim().replace(/\/+$/, "").toLowerCase();

  if (normalizedPathname === "/foundation" && pathname !== "/foundation") {
    const url = request.nextUrl.clone();
    url.pathname = "/foundation";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}
