import { NextResponse, type NextRequest } from "next/server";
import { getAuthConfig } from "./lib/auth/config";
import { COOKIE_NAME, verifySessionToken } from "./lib/auth/session";
import { agentTokenAusKopf, agentZugangErlaubt } from "./lib/agent/zugang";

/**
 * Zugangsschutz fuer die gesamte App (Seiten + API), siehe
 * src/lib/auth/config.ts fuer die Ein/Aus-Regeln. Zusaetzlich wird auf jede
 * Antwort ein "X-Robots-Tag: noindex, nofollow" gesetzt, damit die (nicht
 * gelistete) Subdomain nicht versehentlich indexiert wird.
 */
// Webhook von Billbee (Token im Pfad), LEC-Handy-Widget (/api/widget prueft seinen eigenen Schluessel; die Verwaltung liegt bewusst unter /api/widget-schluessel, hinter dem Login), Service Worker, Manifest und Symbole der Handy-App muessen ohne Login erreichbar sein.
// /api/ranking/claude: Game-Ranking-Link fuer Claude, geschuetzt durch den geheimen Schluessel (?t=), den Chris im Profil erzeugt.
// Game-Ranking-App: Manifest, Symbole und Service Worker muessen ohne Login ladbar sein (Installation aufs Handy);
// /api/ranking/widget ist durch einen eigenen Lese-Schluessel (?t=) geschuetzt, den Chris im Reiter „Handy & Widget“ erzeugt.
const PUBLIC_PATHS = [
  "/login",
  "/api/auth/login",
  "/api/health",
  "/api/billbee/webhook",
  "/api/widget",
  "/api/push-bild",
  "/lec-widget.apk",
  "/api/ranking/claude",
  "/api/agent-token/pruefen",
  "/api/ranking/widget",
  "/sw.js",
  "/manifest.webmanifest",
  "/icons",
  "/game-ranking/manifest.webmanifest",
  "/game-ranking/icons",
  "/game-ranking-sw.js",
];

function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const auth = getAuthConfig();

  if (!auth.enabled) {
    return withRobotsHeader(NextResponse.next());
  }

  if (auth.misconfigured) {
    // Fail closed: ohne Passwort/Secret in Produktion NIE durchlassen.
    const message = "LEC Cockpit ist falsch konfiguriert (LEC_PASSWORD/LEC_AUTH_SECRET fehlen).";
    if (pathname.startsWith("/api")) {
      return withRobotsHeader(
        NextResponse.json({ error: "auth_misconfigured", message }, { status: 503 })
      );
    }
    return withRobotsHeader(new NextResponse(message, { status: 503 }));
  }

  if (isPublicPath(pathname)) {
    return withRobotsHeader(NextResponse.next());
  }

  const token = req.cookies.get(COOKIE_NAME)?.value;
  const valid = token ? await verifySessionToken(token, auth.secret!) : false;

  if (!valid && agentZugangErlaubt(req.method, pathname)) {
    // Agent-Token (nur lesen, nur /api): die Edge-Laufzeit kann die Datenbank nicht lesen, deshalb fragt sie den eigenen Server.
    const agent = agentTokenAusKopf(req.headers.get("authorization"));
    if (agent && (await agentTokenGueltig(agent))) return withRobotsHeader(NextResponse.next());
  }

  if (!valid) {
    if (pathname.startsWith("/api")) {
      return withRobotsHeader(NextResponse.json({ error: "unauthenticated" }, { status: 401 }));
    }
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("next", pathname);
    return withRobotsHeader(NextResponse.redirect(loginUrl));
  }

  return withRobotsHeader(NextResponse.next());
}

async function agentTokenGueltig(token: string): Promise<boolean> {
  try {
    const res = await fetch(`http://127.0.0.1:${process.env.PORT || "3000"}/api/agent-token/pruefen`, {
      headers: { authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    return res.ok;
  } catch {
    return false;
  }
}

function withRobotsHeader(res: NextResponse): NextResponse {
  res.headers.set("X-Robots-Tag", "noindex, nofollow");
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|robots.txt).*)"],
};
