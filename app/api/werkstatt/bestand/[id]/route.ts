export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { PRUEFER_OWNER_ID } from "@/lib/auth/pruefer";
import { resolveAuthoritativeWriteOwnerId } from "@/lib/auth/session";
import { aendereBestand, ladeBestandEintrag } from "@/lib/werkstatt/bestand";
import { darfWerkstattAendern } from "@/lib/werkstatt/rechte";
import type { WerkstattBestandAktion, WerkstattWerte } from "@/lib/werkstatt/typen";

const AKTIONEN: ReadonlySet<string> = new Set<WerkstattBestandAktion>(["speichern", "freischalten", "original", "passt"]);
type Kontext = { params: Promise<{ id: string }> };

/** Ein Spieler zum Ansehen. Reines Lesen. Ramonas private Originaltexte bekommen nur Menschen, nicht der Lese-Zugang der Agenten. */
export async function GET(_request: Request, { params }: Kontext) {
  try {
    const eintrag = ladeBestandEintrag((await params).id);
    if (eintrag && (await resolveAuthoritativeWriteOwnerId()) === PRUEFER_OWNER_ID) eintrag.originalText = "";
    return eintrag ? NextResponse.json({ ok: true, eintrag }) : NextResponse.json({ ok: false, error: "nicht_gefunden" }, { status: 404 });
  } catch (fehler) {
    console.error("werkstatt_bestand_fehlgeschlagen", fehler);
    return NextResponse.json({ ok: false, error: "werkstatt_bestand_fehlgeschlagen" }, { status: 500 });
  }
}

/** Änderung speichern, für neue Spiele freischalten, das Original zurückholen oder über die offenen Punkte entscheiden. Nie ein Spielstand. */
export async function POST(request: Request, { params }: Kontext) {
  if (!(await darfWerkstattAendern())) {
    return NextResponse.json({ ok: false, error: "nur_chris", message: "Nur Chris darf hier etwas ändern." }, { status: 403 });
  }
  const body = (await request.json().catch(() => null)) as { aktion?: unknown; werte?: WerkstattWerte } | null;
  if (!body || typeof body.aktion !== "string" || !AKTIONEN.has(body.aktion)) {
    return NextResponse.json({ ok: false, error: "anfrage_ungueltig" }, { status: 400 });
  }
  try {
    const ergebnis = aendereBestand((await params).id, body.aktion as WerkstattBestandAktion, body.werte, "chris");
    return ergebnis.ok
      ? NextResponse.json({ ok: true, eintrag: ergebnis.eintrag })
      : NextResponse.json({ ok: false, error: "nicht_gespeichert", fehler: ergebnis.fehler }, { status: ergebnis.status });
  } catch (grund) {
    console.error("werkstatt_bestand_speichern_fehlgeschlagen", grund);
    return NextResponse.json({ ok: false, error: "werkstatt_bestand_speichern_fehlgeschlagen" }, { status: 500 });
  }
}
