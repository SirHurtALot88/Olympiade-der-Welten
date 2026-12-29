export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { ladeBestandEintrag, rechneBestand } from "@/lib/werkstatt/bestand";
import { werkstattListen } from "@/lib/werkstatt/listen";
import { neueFehler, pruefeWerte } from "@/lib/werkstatt/pruefung";
import { rechneVorschlag } from "@/lib/werkstatt/rechnung";
import { mitVertragsgehalt } from "@/lib/werkstatt/vertragsgehalt";
import type { WerkstattWerte } from "@/lib/werkstatt/typen";

/** Marktwert und Gehalt zu den gerade eingestellten Werten. Rechnet nur, speichert nichts. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { werte?: WerkstattWerte; playerId?: string } | null;
  if (!body?.werte?.race) return NextResponse.json({ ok: false, error: "werte_fehlen" }, { status: 400 });
  // Ein Spieler, der schon im Spiel ist: nur was die Änderung neu falsch macht, zählt.
  if (typeof body.playerId === "string") {
    try {
      const original = ladeBestandEintrag(body.playerId)?.vorschlag;
      if (!original) return NextResponse.json({ ok: false, error: "nicht_gefunden" }, { status: 404 });
      const neu = neueFehler(original, body.werte, werkstattListen());
      if (neu.length) return NextResponse.json({ ok: false, error: "werte_ungueltig", fehler: neu }, { status: 400 });
      return NextResponse.json({ ok: true, rechnung: mitVertragsgehalt(rechneBestand(body.playerId, body.werte)!, body.werte), fehler: [] });
    } catch (grund) {
      console.error("werkstatt_rechnung_fehlgeschlagen", grund);
      return NextResponse.json({ ok: false, error: "werkstatt_rechnung_fehlgeschlagen" }, { status: 500 });
    }
  }
  // Als Entwurf geprüft: eine eigene Figur rechnet schon, bevor alles ausgefüllt ist.
  const fehler = pruefeWerte(body.werte, werkstattListen(), { entwurf: true });
  // Zu viele Einträge oder ein Widerspruch verhindern das Rechnen nicht, unbekannte Werte schon.
  const hart = fehler.filter((f) => f.includes("gibt es im Spiel nicht") || f.startsWith("Wert ") || f.startsWith("Unbekannte") || f.includes("Listen"));
  if (hart.length) return NextResponse.json({ ok: false, error: "werte_ungueltig", fehler: hart }, { status: 400 });
  try {
    return NextResponse.json({ ok: true, rechnung: mitVertragsgehalt(rechneVorschlag(body.werte), body.werte), fehler });
  } catch (grund) {
    console.error("werkstatt_rechnung_fehlgeschlagen", grund);
    return NextResponse.json({ ok: false, error: "werkstatt_rechnung_fehlgeschlagen" }, { status: 500 });
  }
}
