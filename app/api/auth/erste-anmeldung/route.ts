export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { NextResponse } from "next/server";

import { AUTH_USERNAMES, AUTH_USERS, getAuthUserConfig, isAuthEnabled, istKonfiguriertesPasswort } from "@/lib/auth/config";
import { getSessionUser } from "@/lib/auth/session";
import { kontoMitEigenemPasswort, oeffneFenster, schliesseFenster, startPasswortFehler, zugang } from "@/lib/auth/zugaenge";

/** Chris öffnet oder schließt die erste Anmeldung der Mitspieler (lib/auth/zugaenge.ts). Gibt nie Mail-Adressen heraus. */
async function istChris(): Promise<boolean> {
  return isAuthEnabled() && (await getSessionUser())?.username === "chris";
}

const nurChris = () => NextResponse.json({ error: "nur_chris", message: "Nur Chris verwaltet die Anmeldungen." }, { status: 403 });
const geht = () => NextResponse.json({ error: "nicht_moeglich", message: "Das ging nicht. Bitte lade die Seite neu." }, { status: 400 });

const konten = () =>
  AUTH_USERNAMES.filter(kontoMitEigenemPasswort).map((konto) => {
    const { eigenes, fenster, festgelegtAm, benutztAm, fehlstoppAm, gestoert } = zugang(konto);
    return { konto, name: AUTH_USERS[konto].displayName, eigenes, offenBis: fenster?.bis ?? null, festgelegtAm, benutztAm, fehlstoppAm, gestoert };
  });

export async function GET() {
  // Wie beim Agenten-Zugang: fuer alle ausser Chris 200 mit sichtbar:false, sonst meldet der Browser einen Konsolenfehler.
  if (!(await istChris())) return NextResponse.json({ sichtbar: false, konten: [] });
  return NextResponse.json({ sichtbar: true, konten: konten() });
}

export async function POST(request: Request) {
  if (!(await istChris())) return nurChris();
  const body = (await request.json().catch(() => null)) as { konto?: unknown; startpasswort?: unknown } | null;
  const user = getAuthUserConfig(typeof body?.konto === "string" ? body.konto : null);
  const startpasswort = typeof body?.startpasswort === "string" ? body.startpasswort : "";
  const fehler = startPasswortFehler(startpasswort);
  if (fehler) return NextResponse.json({ error: "startpasswort", message: fehler }, { status: 400 });
  // Das Passwort aus der Konfiguration kann bekannt sein und taugt deshalb auch nicht als Startpasswort.
  if (user && istKonfiguriertesPasswort(user.username, startpasswort)) {
    return NextResponse.json({ error: "startpasswort", message: "Bitte nimm ein neues Startpasswort." }, { status: 400 });
  }
  if (!user || !oeffneFenster(user.username, startpasswort)) return geht();
  return NextResponse.json({ konten: konten() });
}

export async function DELETE(request: Request) {
  if (!(await istChris())) return nurChris();
  const user = getAuthUserConfig(new URL(request.url).searchParams.get("konto"));
  if (!user || !schliesseFenster(user.username)) return geht();
  return NextResponse.json({ konten: konten() });
}
