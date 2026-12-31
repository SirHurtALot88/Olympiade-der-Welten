import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { korrigiereGesendeten } from "@/lib/einstellen/korrigiereGesendet";
import { aktualisiereHinweise, setzeNeuSatz, pruefeEntwurf, sendeEntwurf, verwirfEntwurf, waehleVersion } from "@/lib/einstellen/entwuerfe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * `{ aktion: "pruefen" | "senden" | "verwerfen" | "version" (+ idProduct, seltenheit), trotzdemNeu? }`. Nur mit Chris' Anmeldung (der Agent-Zugang darf hier nie durch).
 * „pruefen“ ruft eBays Prüfaufruf (legt nichts an), „senden“ stellt wirklich ein und geht nur auf einen geprüften, seither unveränderten Entwurf.
 */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const b = (await req.json().catch(() => null)) as { aktion?: unknown; trotzdemNeu?: unknown; idProduct?: unknown; seltenheit?: unknown; name?: unknown } | null;
  if (b?.aktion === "version") {
    if (typeof b.idProduct !== "number" || !Number.isInteger(b.idProduct)) return NextResponse.json({ error: "bad_request", message: "idProduct fehlt." }, { status: 400 });
    const r = await waehleVersion(prisma, params.id, b.idProduct, typeof b.seltenheit === "string" ? b.seltenheit : null);
    return NextResponse.json(r.ok ? { ok: true } : { ok: false, meldung: r.meldung }, { status: r.ok ? 200 : 422 });
  }
  if (b?.aktion === "seltenheit") {
    // Seltenheit gewechselt: Version, Marktwert, Preisvorschlag nachziehen (eigener Preis bleibt) und gleich bei eBay prüfen.
    if (typeof b.seltenheit !== "string" || !b.seltenheit.trim()) return NextResponse.json({ error: "bad_request", message: "Seltenheit fehlt." }, { status: 400 });
    const pb = typeof (b as { preisBehalten?: unknown }).preisBehalten === "number" ? ((b as { preisBehalten?: number }).preisBehalten as number) : null;
    const w = await waehleVersion(prisma, params.id, null, b.seltenheit.trim(), pb);
    if (!w.ok) return NextResponse.json({ ok: false, meldung: w.meldung }, { status: 422 });
    const r = await pruefeEntwurf(prisma, params.id);
    return NextResponse.json(r, { status: r.ok ? 200 : 422 });
  }
  if (b?.aktion === "pruefen") {
    const r = await pruefeEntwurf(prisma, params.id);
    return NextResponse.json(r, { status: r.ok ? 200 : 422 });
  }
  if (b?.aktion === "senden") {
    const r = await sendeEntwurf(prisma, params.id, b.trotzdemNeu === true, fetch, new Date(), true);
    return NextResponse.json(r, { status: r.ok ? 200 : 422 });
  }
  if (b?.aktion === "hinweise") {
    const r = await aktualisiereHinweise(prisma, params.id);
    return NextResponse.json(r, { status: r.ok ? 200 : 422 });
  }
  if (b?.aktion === "satz") {
    const e = await prisma.einstellEntwurf.findUnique({ where: { id: params.id }, select: { status: true, ebayItemId: true, titel: true, preis: true } });
    if (!e || e.status !== "gesendet" || !e.ebayItemId) return NextResponse.json({ ok: false, meldung: "Nur für eingestellte Entwürfe." }, { status: 422 });
    return NextResponse.json({ ok: true, meldung: await setzeNeuSatz(prisma, e.ebayItemId, e.titel, e.preis) });
  }
  if (b?.aktion === "korrigieren") {
    try {
      const r = await korrigiereGesendeten(prisma, params.id, fetch, new Date(), typeof b.name === "string" ? b.name : undefined);
      return NextResponse.json(r, { status: r.ok ? 200 : 422 });
    } catch (err) {
      return NextResponse.json({ ok: false, meldung: err instanceof Error ? err.message : String(err) }, { status: 502 });
    }
  }
  if (b?.aktion === "verwerfen") {
    const ok = await verwirfEntwurf(prisma, params.id);
    return NextResponse.json({ ok }, { status: ok ? 200 : 422 });
  }
  return NextResponse.json({ error: "bad_request", message: 'aktion muss "pruefen", "senden" oder "verwerfen" sein.' }, { status: 400 });
}
