export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { NextResponse } from "next/server";

import { AUTH_USERS, getAuthUserConfig, isAuthEnabled } from "@/lib/auth/config";
import { getSessionUser } from "@/lib/auth/session";
import { brauchtEigenesPasswort, KONTEN_MIT_EIGENEM_PASSWORT, setzeZugangZurueck, zugangStand } from "@/lib/auth/zugaenge";

/** Chris' Knopf „Passwort zurücksetzen“ in den Einstellungen. Gibt nie Mail-Adressen heraus. */
async function istChris(): Promise<boolean> {
  return isAuthEnabled() && (await getSessionUser())?.username === "chris";
}

const konten = () =>
  KONTEN_MIT_EIGENEM_PASSWORT.filter((konto) => brauchtEigenesPasswort(konto)).map((konto) => ({
    konto,
    name: AUTH_USERS[konto].displayName,
    stand: zugangStand(konto).art,
  }));

export async function GET() {
  // Wie beim Agenten-Zugang: fuer alle ausser Chris 200 mit sichtbar:false, sonst meldet der Browser einen Konsolenfehler.
  if (!(await istChris())) return NextResponse.json({ sichtbar: false, konten: [] });
  const liste = konten();
  return NextResponse.json({ sichtbar: liste.length > 0, konten: liste });
}

export async function POST(request: Request) {
  if (!(await istChris())) return NextResponse.json({ error: "nur_chris", message: "Nur Chris setzt Passwörter zurück." }, { status: 403 });
  const body = (await request.json().catch(() => null)) as { konto?: unknown } | null;
  const user = getAuthUserConfig(typeof body?.konto === "string" ? body.konto : null);
  if (!user || !setzeZugangZurueck(user.username)) {
    return NextResponse.json({ error: "nicht_moeglich", message: "Das Passwort konnte nicht zurückgesetzt werden." }, { status: 400 });
  }
  return NextResponse.json({ konten: konten() });
}
