import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { KatalogFehler } from "@/lib/einstellen/berechne";
import { aktualisiereVersionen, entwurfAnzeige, legeEntwuerfeAn, legeFreienEntwurfAn, pruefeImHintergrund, type FreierEntwurf, type NeuerEntwurf } from "@/lib/einstellen/entwuerfe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const MAX_JE_AUFRUF = 20;

/** Liste der Entwürfe (ohne Foto). `?status=entwurf,geprueft,…`; ohne Angabe alle offenen. */
export async function GET(req: NextRequest) {
  const s = req.nextUrl.searchParams.get("status");
  const status = s ? s.split(",").map((x) => x.trim()) : ["entwurf", "geprueft", "sendet", "fehler"];
  // Alte Fehler aus der früheren, zu groben Doppelt-Regel (anderer Set-Code galt als doppelt) zurücknehmen: die nächste Prüfung entscheidet neu.
  await prisma.einstellEntwurf.updateMany({ where: { status: "fehler", fehler: { startsWith: "Gesperrt: bei eBay ist diese Karte schon aktiv" } }, data: { status: "entwurf", fehler: null } });
  const liste = await prisma.einstellEntwurf.findMany({ where: { status: { in: status } }, orderBy: { createdAt: "asc" }, take: 300, omit: { foto: true } });
  // Alte Versionslisten (vor 29.12.) im Hintergrund neu rechnen, einzeln nacheinander; nur die Liste, nie Preis/Titel/Seltenheit.
  const alt = liste.filter((e) => !e.code.startsWith("FREI-") && ["entwurf", "geprueft", "fehler"].includes(e.status) && !String(e.merkmale ?? "").includes('"alternativenV":2')).map((e) => e.id);
  if (alt.length > 0 && !aktualisiereLaeuft) {
    aktualisiereLaeuft = true;
    void (async () => {
      try {
        for (const id of alt) await aktualisiereVersionen(prisma, id).catch(() => false);
      } finally {
        aktualisiereLaeuft = false;
      }
    })();
  }
  return NextResponse.json({ ok: true, entwuerfe: liste.map(entwurfAnzeige) });
}
let aktualisiereLaeuft = false;

/**
 * Entwürfe anlegen, der einzige Schreibweg, den der Agent-Zugang hat (Middleware, `agentZugangErlaubt`). Er legt NUR Entwürfe an:
 * Prüfen, Ändern, Freigeben und Einstellen gehen nur mit Chris' Anmeldung. `{ entwuerfe: [{ code, seltenheit, name?, auflage?, zustand?, pack?,
 * menge?, ek?, unsicher?, quelle?, fotoBase64?, fotoMime?, cm? }] }`, höchstens 20 je Aufruf.
 */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as { entwuerfe?: NeuerEntwurf[]; frei?: FreierEntwurf } | null;
  // Freies Angebot (Konvolut, anderes Spiel): `{ frei: { titel, preis, beschreibung, merkmale, … } }`, ein Entwurf je Aufruf; der Yu-Gi-Oh!-Weg bleibt unberührt.
  if (b?.frei && typeof b.frei === "object") {
    const r = await legeFreienEntwurfAn(prisma, b.frei);
    if (r.status === "angelegt" && r.id) pruefeImHintergrund(prisma, [r.id]);
    return NextResponse.json({ ok: r.status !== "fehler", ergebnisse: [r] }, { status: r.status === "fehler" ? 400 : 200 });
  }
  const liste = Array.isArray(b?.entwuerfe) ? b.entwuerfe : [];
  if (liste.length === 0) return NextResponse.json({ error: "bad_request", message: "entwuerfe fehlt." }, { status: 400 });
  if (liste.length > MAX_JE_AUFRUF) return NextResponse.json({ error: "bad_request", message: `höchstens ${MAX_JE_AUFRUF} je Aufruf` }, { status: 400 });
  if (liste.some((k) => typeof k?.code !== "string" || typeof k?.seltenheit !== "string")) return NextResponse.json({ error: "bad_request", message: "code und seltenheit sind Pflicht." }, { status: 400 });
  try {
    const ergebnisse = await legeEntwuerfeAn(prisma, liste);
    pruefeImHintergrund(prisma, ergebnisse.filter((x) => x.id && (x.status === "angelegt" || x.status === "foto_ersetzt")).map((x) => x.id as string));
    return NextResponse.json({ ok: true, ergebnisse });
  } catch (e) {
    if (e instanceof KatalogFehler) return NextResponse.json({ error: "katalog", message: e.message }, { status: 502 });
    throw e;
  }
}
