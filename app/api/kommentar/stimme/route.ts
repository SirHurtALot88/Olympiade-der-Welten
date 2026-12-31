export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { NextResponse } from "next/server";

import { isAuthEnabled } from "@/lib/auth/config";
import { istPruefer } from "@/lib/auth/pruefer";
import { getSessionUser } from "@/lib/auth/session";
import { pruefeSatz, sprich, stimmeStand } from "@/lib/kommentar-stimme/dienst";

/** Zaehler fuer die Toneinstellungen. Kostet nichts. */
export async function GET() {
  const stand = stimmeStand();
  return NextResponse.json({ ...stand, aktiv: stand.aktiv && isAuthEnabled() });
}

/**
 * `{sprecher, stimmung, text}` -> WAV. 204 mit `X-Stimme-Grund`, wenn still weitergespielt werden soll.
 * Nur angemeldete Mitspieler: ohne Login-Pflicht (lokal) ist der Weg zu, sonst erzeugten Fremde Saetze auf fremde Kosten.
 */
export async function POST(request: Request) {
  const still = (grund: string) => new NextResponse(null, { status: 204, headers: { "X-Stimme-Grund": grund } });
  if (!isAuthEnabled()) return still("aus");
  const person = await getSessionUser();
  if (!person || istPruefer(person)) {
    return NextResponse.json({ error: "nicht_angemeldet" }, { status: 401 });
  }
  const satz = pruefeSatz(await request.json().catch(() => null));
  if (!satz) return NextResponse.json({ error: "ungueltiger_satz" }, { status: 400 });
  const ergebnis = await sprich(satz, { signal: request.signal });
  if (!ergebnis.ok) return still(ergebnis.grund);
  return new NextResponse(new Uint8Array(ergebnis.ton), {
    headers: {
      "Content-Type": "audio/wav",
      "Cache-Control": "private, max-age=86400",
      "X-Dauer-Ms": String(ergebnis.dauerMs),
    },
  });
}
