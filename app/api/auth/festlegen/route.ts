export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { NextResponse } from "next/server";

import { getSessionSecret, isAuthEnabled, istKonfiguriertesPasswort, verifyCredentials } from "@/lib/auth/config";
import { createSession } from "@/lib/auth/session";
import { FESTLEGEN_COOKIE_NAME, sessionCookieOptions, verifyFestlegeSchein } from "@/lib/auth/session-cookie";
import { legeZugangFest, mailFehler, neuesPasswortFehler } from "@/lib/auth/zugaenge";
import { sperreGeraeteVon } from "@/lib/pc-abgleich/geraete";

function scheinAus(cookieKopf: string | null): string | null {
  const vorsatz = `${FESTLEGEN_COOKIE_NAME}=`;
  const paar = cookieKopf?.split(";").map((teil) => teil.trim()).find((teil) => teil.startsWith(vorsatz));
  return paar ? paar.slice(vorsatz.length) : null;
}

/** Eigenes Passwort und Mail festlegen, nach der Anmeldung mit dem Startpasswort (lib/auth/zugaenge.ts). Nichts davon protokollieren. */
export async function POST(request: Request) {
  if (!isAuthEnabled() || !getSessionSecret()) {
    return NextResponse.json({ ok: false, error: "Login ist deaktiviert." }, { status: 404 });
  }
  const abgelaufen = () =>
    NextResponse.json({ ok: false, neuAnmelden: true, error: "Das hat zu lange gedauert. Bitte melde dich noch einmal an." }, { status: 401 });
  const schein = verifyFestlegeSchein(scheinAus(request.headers.get("cookie")));
  if (!schein) return abgelaufen();

  const body = (await request.json().catch(() => null)) as { password?: unknown; email?: unknown } | null;
  const password = typeof body?.password === "string" ? body.password : "";
  const email = typeof body?.email === "string" ? body.email : "";
  const { username, displayName, ownerId } = schein.user;
  const konto = username as Parameters<typeof legeZugangFest>[0];
  // Weder das bisherige eigene noch das aus der Konfiguration zaehlt als neues.
  const altes = verifyCredentials(konto, password) || istKonfiguriertesPasswort(konto, password) ? "Bitte wähle ein anderes Passwort." : null;
  const fehler = neuesPasswortFehler(konto, password) ?? altes ?? mailFehler(email);
  if (fehler) return NextResponse.json({ ok: false, error: fehler }, { status: 400 });

  if (!legeZugangFest(konto, password, email, schein.nr) || !(await createSession(konto))) return abgelaufen();

  // Alte PC-Anmeldungen dieser Person enden mit dem neuen Passwort.
  try {
    sperreGeraeteVon(konto);
  } catch (error) {
    console.error("[festlegen] PC-Zugänge nicht gesperrt", error instanceof Error ? error.name : "");
  }

  const antwort = NextResponse.json({ ok: true, user: { username, displayName, ownerId } });
  antwort.cookies.set(FESTLEGEN_COOKIE_NAME, "", { ...sessionCookieOptions(), path: "/api/auth", maxAge: 0 });
  return antwort;
}
