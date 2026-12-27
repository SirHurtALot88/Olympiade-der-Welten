export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { NextResponse } from "next/server";

import {
  anmeldeBremse,
  bekanntesGeraet,
  geraetCookieName,
  herkunftAus,
  neuesGeraetCookie,
  type Anmeldeversuch,
} from "@/lib/auth/anmelde-bremse";
import { getAuthUserConfig, getSessionSecret, isAuthEnabled, verifyCredentials, type AuthUsername } from "@/lib/auth/config";
import { createSession } from "@/lib/auth/session";
import { createFestlegeSchein, FESTLEGEN_COOKIE_NAME, FESTLEGEN_TTL_MS, sessionCookieOptions } from "@/lib/auth/session-cookie";
import {
  merkeStartAnmeldung,
  MIT_BISHERIGEM_PASSWORT,
  mussEigenesFestlegen,
  pruefeStartPasswort,
  zaehleFehlversuch,
  zugang,
} from "@/lib/auth/zugaenge";

const GERAET_MERKEN_SEKUNDEN = 60 * 60 * 24 * 365;

function pausenText(sekunden: number): string {
  if (sekunden < 120) return `${sekunden} Sekunden`;
  return `${Math.ceil(sekunden / 60)} Minuten`;
}

/** Kein Zugang, nur der Schein zum Festlegen des eigenen Passworts. */
function festlegenAntwort(username: AuthUsername, nr: string | undefined) {
  const schein = nr ? createFestlegeSchein(username, nr) : null;
  if (!schein) {
    return NextResponse.json({ ok: false, error: "Login ist derzeit nicht verfuegbar (fehlende Server-Konfiguration)." }, { status: 500 });
  }
  const antwort = NextResponse.json({ ok: true, passwortFestlegen: true });
  antwort.cookies.set(FESTLEGEN_COOKIE_NAME, schein, {
    ...sessionCookieOptions(),
    sameSite: "strict",
    path: "/api/auth",
    maxAge: FESTLEGEN_TTL_MS / 1000,
  });
  return antwort;
}

export async function POST(request: Request) {
  // Phase-1-Login ist standardmaessig AUS: solange OLY_AUTH_ENABLED nicht "1"
  // ist, gibt es keinen Login, auch nicht bei korrekten (Dev-Fallback-)
  // Zugangsdaten - der Auth-OFF-Pfad bleibt so vollstaendig inert.
  if (!isAuthEnabled()) {
    return NextResponse.json({ ok: false, error: "Login ist deaktiviert." }, { status: 404 });
  }

  let body: { username?: unknown; password?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Ungueltige Anfrage." }, { status: 400 });
  }

  const username = typeof body.username === "string" ? body.username : "";
  const password = typeof body.password === "string" ? body.password : "";

  // Unbekannte Namen teilen sich einen Zaehler. Zwischen Pruefen und Zaehlen darf kein `await` stehen,
  // sonst kaemen gleichzeitige Versuche an der Bremse vorbei.
  const konto = getAuthUserConfig(username)?.username ?? "unbekannt";
  const geheimnis = getSessionSecret();
  const versuch: Anmeldeversuch = {
    konto,
    herkunft: herkunftAus(request.headers),
    geraet: bekanntesGeraet(request.headers.get("cookie"), konto, geheimnis),
  };

  const warten = anmeldeBremse.wartezeitSekunden(versuch);
  if (warten > 0) {
    return NextResponse.json(
      { ok: false, error: `Zu viele Fehlversuche. Bitte in ${pausenText(warten)} erneut versuchen.` },
      { status: 429, headers: { "Retry-After": String(warten) } },
    );
  }

  const user = verifyCredentials(username, password);
  if (!user) {
    // Offene erste Anmeldung (lib/auth/zugaenge.ts): noch keine Sitzung, nur der Schein zum Festlegen.
    const person = getAuthUserConfig(username);
    if (person && pruefeStartPasswort(person.username, password)) {
      anmeldeBremse.erfolg(versuch);
      merkeStartAnmeldung(person.username);
      const nr = zugang(person.username).fenster?.nr;
      return festlegenAntwort(person.username, nr);
    }
    anmeldeBremse.fehlversuch(versuch);
    if (person) zaehleFehlversuch(person.username);
    return NextResponse.json({ ok: false, error: "Falscher Benutzer oder falsches Passwort." }, { status: 401 });
  }
  anmeldeBremse.erfolg(versuch);

  // Mitspieler ohne eigenes Passwort: keine Sitzung, erst Passwort und Mail festlegen (lib/auth/zugaenge.ts).
  if (mussEigenesFestlegen(user.username)) return festlegenAntwort(user.username, MIT_BISHERIGEM_PASSWORT);

  const sessionCreated = await createSession(user.username);
  if (!sessionCreated) {
    // Fail closed: OLY_AUTH_SECRET fehlt in Produktion.
    return NextResponse.json(
      { ok: false, error: "Login ist derzeit nicht verfuegbar (fehlende Server-Konfiguration)." },
      { status: 500 },
    );
  }

  const antwort = NextResponse.json({
    ok: true,
    user: { username: user.username, displayName: user.displayName, ownerId: user.ownerId },
  });
  if (geheimnis && !versuch.geraet) {
    antwort.cookies.set(geraetCookieName(user.username), neuesGeraetCookie(user.username, geheimnis), {
      ...sessionCookieOptions(),
      path: "/api/auth",
      maxAge: GERAET_MERKEN_SEKUNDEN,
    });
  }
  return antwort;
}
