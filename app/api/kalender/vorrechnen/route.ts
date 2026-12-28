export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { beobachteMarkt } from "@/lib/season/markt-vorrat";

/**
 * Eine Wochen-Seite ist offen: die nächste Marktrunde darf vorgerechnet werden (`lib/season/markt-vorrat.ts`). Schreibt nichts und
 * verrät nichts, deshalb ohne Besitzprüfung; die Anmeldung prüft der Server wie bei jeder Route.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { saveId?: string };
  const saveId = body.saveId?.trim();
  if (saveId) beobachteMarkt(saveId);
  return NextResponse.json({ ok: true });
}
