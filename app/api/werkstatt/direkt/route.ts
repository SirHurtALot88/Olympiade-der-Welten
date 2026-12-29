export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { DIREKT_HOECHSTENS_BYTES, DIREKT_MIT_BILD_HOECHSTENS_BYTES, legeAusDatenAb } from "@/lib/werkstatt/direkt";
import { uebertrageWerkstattOptik } from "@/lib/werkstatt/optik";
import { DIREKT_KOPFZEILE, schluesselGueltig, schluesselStand } from "@/lib/werkstatt/direkt-schluessel";

/** Je 10 Minuten; falsche Schlüssel zählen getrennt, damit sie den richtigen nicht aussperren. */
const HOECHSTENS = { richtig: 60, falsch: 20 };
const fenster = { bis: 0, richtig: 0, falsch: 0 };

function zuViele(art: "richtig" | "falsch"): boolean {
  if (Date.now() > fenster.bis) Object.assign(fenster, { bis: Date.now() + 10 * 60_000, richtig: 0, falsch: 0 });
  return ++fenster[art] > HOECHSTENS[art];
}

const antwort = (status: number, ...fehler: string[]) => NextResponse.json({ ok: false, fehler }, { status });

/**
 * Die einzige Tür für den Charakter-Thread: eine Figur „zur Prüfung“ anlegen oder eine eigene, noch ungeprüfte ergänzen.
 * Ohne Anmeldung erreichbar (`proxy.ts`), dafür nur mit dem eigenen Schlüssel. Schreibt nur die Werkstatt-Ablage.
 */
export async function POST(request: Request) {
  // Am PC läge die Figur nur auf dem PC.
  if (!schluesselStand().aktiv || process.env.OLY_PC_ABGLEICH === "pc") return antwort(404, "Schnittstelle ist aus: in der Werkstatt ist kein Schlüssel erzeugt.");
  if (!schluesselGueltig(request.headers.get(DIREKT_KOPFZEILE))) {
    return zuViele("falsch") ? antwort(429, "Zu viele Versuche, in 10 Minuten noch einmal.") : antwort(401, "Schlüssel fehlt oder stimmt nicht.");
  }
  if (zuViele("richtig")) return antwort(429, "Zu viele Anfragen, in 10 Minuten noch einmal.");
  const zuGross = antwort(413, `Zu groß: ${DIREKT_HOECHSTENS_BYTES / 1024} KB Daten je Figur, dazu ein Bild bis 20 MB.`);
  if (Number(request.headers.get("content-length") ?? 0) > DIREKT_MIT_BILD_HOECHSTENS_BYTES) return zuGross;
  const roh = Buffer.from(await request.arrayBuffer());
  if (roh.length > DIREKT_MIT_BILD_HOECHSTENS_BYTES) return zuGross;
  let daten: unknown;
  try {
    daten = JSON.parse(roh.toString("utf8"));
  } catch {
    return antwort(400, "Das ist kein gültiges JSON.");
  }
  const ohneBild = daten && typeof daten === "object" ? { ...daten, bildBase64: undefined } : daten;
  if (Buffer.byteLength(JSON.stringify(ohneBild)) > DIREKT_HOECHSTENS_BYTES) return zuGross;
  try {
    const ergebnis = await legeAusDatenAb(daten);
    if (ergebnis.ok) uebertrageWerkstattOptik();
    return NextResponse.json(ergebnis, { status: ergebnis.ok ? 200 : ergebnis.status });
  } catch (grund) {
    console.error("werkstatt_direkt_fehlgeschlagen", grund);
    return antwort(500, "Auf dem Server ging etwas schief, nichts gespeichert.");
  }
}
