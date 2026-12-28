export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { NextResponse } from "next/server";

import { anmeldeBremse, bekanntesGeraet, herkunftAus } from "@/lib/auth/anmelde-bremse";
import { getSessionSecret, isAuthEnabled, istKonfiguriertesPasswort, verifyCredentials, type AuthUsername } from "@/lib/auth/config";
import { istPruefer } from "@/lib/auth/pruefer";
import { createSession, getSessionUser } from "@/lib/auth/session";
import { getSessionUserFromCookieHeader } from "@/lib/auth/session-cookie";
import { aenderePasswort, neuesPasswortFehler, zugang } from "@/lib/auth/zugaenge";
import { sperreGeraeteVon } from "@/lib/pc-abgleich/geraete";

/**
 * „Mein Passwort ändern“ für die angemeldete Person (27.12., lib/auth/zugaenge.ts). `/api/auth/...` ist in `proxy.ts` frei,
 * deshalb prüft die Route die Sitzung selbst. Nichts davon protokollieren.
 */
async function angemeldet() {
  if (!isAuthEnabled() || !getSessionSecret()) return null;
  const user = await getSessionUser();
  return user && !istPruefer(user) ? { ...user, username: user.username as AuthUsername } : null;
}

export async function GET() {
  const user = await angemeldet();
  // 200 mit sichtbar:false wie bei den anderen Zugangs-Karten, sonst meldet der Browser einen Konsolenfehler.
  if (!user) return NextResponse.json({ sichtbar: false });
  return NextResponse.json({ sichtbar: true, name: user.displayName, eigenesSeit: zugang(user.username).festgelegtAm });
}

export async function POST(request: Request) {
  const user = await angemeldet();
  if (!user) return NextResponse.json({ ok: false, error: "Bitte melde dich neu an." }, { status: 401 });

  const body = (await request.json().catch(() => null)) as { altes?: unknown; neues?: unknown; wiederholung?: unknown } | null;
  const text = (wert: unknown) => (typeof wert === "string" ? wert : "");
  const altes = text(body?.altes);
  const neues = text(body?.neues);

  const konto = user.username;
  const versuch = {
    konto,
    herkunft: herkunftAus(request.headers),
    geraet: bekanntesGeraet(request.headers.get("cookie"), konto, getSessionSecret()),
  };
  // Von hier bis zum Speichern steht kein `await`: gleichzeitige Versuche kommen weder an der Bremse noch am alten Passwort vorbei.
  const warten = anmeldeBremse.wartezeitSekunden(versuch);
  if (warten > 0) {
    return NextResponse.json(
      { ok: false, error: `Zu viele Fehlversuche. Bitte in ${warten} Sekunden erneut versuchen.` },
      { status: 429, headers: { "Retry-After": String(warten) } },
    );
  }
  const nein = (error: string) => NextResponse.json({ ok: false, error }, { status: 400 });
  if (!verifyCredentials(konto, altes)) {
    anmeldeBremse.fehlversuch(versuch);
    return nein("Das alte Passwort stimmt nicht.");
  }
  anmeldeBremse.erfolg(versuch);
  if (neues !== text(body?.wiederholung)) return nein("Die beiden neuen Passwörter sind verschieden.");
  const fehler =
    neues === altes || istKonfiguriertesPasswort(konto, neues) ? "Bitte wähle ein anderes Passwort." : neuesPasswortFehler(konto, neues);
  if (fehler) return nein(fehler);
  if (!aenderePasswort(konto, neues)) return nein("Das ging nicht. Bitte lade die Seite neu.");

  // Auch offene Verbindungen und die angemeldeten PC-Spiele dieser Person enden.
  for (const socket of global.__olyIo?.sockets.sockets.values() ?? []) {
    if (!getSessionUserFromCookieHeader(socket.handshake.headers.cookie)) socket.disconnect(true);
  }
  let pcOffen = false;
  try {
    sperreGeraeteVon(konto);
  } catch (error) {
    pcOffen = true;
    console.error("[passwort] PC-Zugänge nicht gesperrt", error instanceof Error ? error.name : "");
  }
  // Diese Anmeldung bleibt: neues Cookie mit dem neuen Stand.
  if (!(await createSession(konto))) return nein("Gespeichert. Bitte melde dich neu an.");
  return NextResponse.json({ ok: true, pcOffen, eigenesSeit: zugang(konto).festgelegtAm });
}
