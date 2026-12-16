export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { NextResponse } from "next/server";

import { isAuthEnabled } from "@/lib/auth/config";
import { erzeugeAgentToken, listeAgentTokens, sperreAgentToken } from "@/lib/auth/pruefer-tokens";
import { getSessionUser } from "@/lib/auth/session";

/**
 * AGENTEN-ZUGANG verwalten (16.12., Chris). Nur Chris' eigenes Konto (angemeldet per Passwort/Cookie, nie der Pruefer, nie ein anderer Benutzer).
 * `/api/auth/*` ist von der API-Anmeldepflicht in `proxy.ts` ausgenommen, deshalb prueft diese Route die Sitzung selbst.
 * GET = Liste (ohne Klartext), POST = neues Token (Klartext nur in dieser Antwort), DELETE `?id=` = sperren.
 */
async function nurChris(): Promise<NextResponse | null> {
  if (!isAuthEnabled()) {
    return NextResponse.json({ error: "login_aus", message: "Ohne Anmeldung gibt es keinen Agenten-Zugang." }, { status: 404 });
  }
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "nicht_angemeldet", message: "Bitte anmelden." }, { status: 401 });
  if (user.username !== "chris") return NextResponse.json({ error: "nur_chris", message: "Nur Chris verwaltet den Agenten-Zugang." }, { status: 403 });
  return null;
}

export async function GET() {
  // Die Karte in den Einstellungen fragt bei JEDEM Seitenaufruf. Fuer alle ausser Chris (oder ohne Anmeldung) ist das
  // kein Fehler, sondern „nicht zustaendig“: Antwort 200 mit sichtbar:false (sonst meldet der Browser einen 4xx als Konsolenfehler
  // und der Seiten-Waechter wird rot).
  const abgelehnt = await nurChris();
  if (abgelehnt) return NextResponse.json({ sichtbar: false, tokens: [] });
  return NextResponse.json({ sichtbar: true, tokens: listeAgentTokens() });
}

export async function POST(request: Request) {
  const abgelehnt = await nurChris();
  if (abgelehnt) return abgelehnt;
  const body = (await request.json().catch(() => ({}))) as { label?: unknown };
  const label = typeof body.label === "string" ? body.label : "";
  const { klartext, eintrag } = erzeugeAgentToken(label);
  return NextResponse.json({ klartext, eintrag, tokens: listeAgentTokens() });
}

export async function DELETE(request: Request) {
  const abgelehnt = await nurChris();
  if (abgelehnt) return abgelehnt;
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!sperreAgentToken(id)) return NextResponse.json({ error: "unbekannt", message: "Dieses Token gibt es nicht." }, { status: 404 });
  return NextResponse.json({ tokens: listeAgentTokens() });
}
