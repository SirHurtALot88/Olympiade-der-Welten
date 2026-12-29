import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { ladeKaeufe, speichereKauf, speichereZuordnung } from "@/lib/sets/displayErgebnisLoad";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const fehler = (m: string) => NextResponse.json({ error: m }, { status: 400 });

/**
 * Display-Käufe erfassen und Karten zuordnen (Chris 28.12.2026). Nichts wird gelöscht: ein Kauf wird storniert, eine Handzuordnung zurückgenommen.
 * - { aktion: "kauf", id?, set, datum, anzahl, preisGesamt, ustRechnung, notiz? } legt an bzw. ändert (mit id)
 * - { aktion: "storno", id, storniert } storniert bzw. nimmt zurück
 * - { aktion: "zuordnung", articleId, zuordnung: "display" | "privat" | null }
 */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b) return fehler("Anfrage ungültig");
  if (b.aktion === "zuordnung") {
    if (typeof b.articleId !== "string" || !b.articleId) return fehler("articleId fehlt");
    if (b.zuordnung !== null && b.zuordnung !== "display" && b.zuordnung !== "privat") return fehler("zuordnung: display, privat oder null");
    const a = await prisma.article.findUnique({ where: { id: b.articleId }, select: { id: true } });
    if (!a) return fehler("Artikel unbekannt");
    await speichereZuordnung(prisma, b.articleId, b.zuordnung);
    return NextResponse.json({ ok: true });
  }
  if (b.aktion === "storno") {
    const alle = await ladeKaeufe(prisma);
    const k = alle.find((x) => x.id === b.id);
    if (!k) return fehler("Kauf unbekannt");
    await speichereKauf(prisma, { ...k, storniert: b.storniert !== false });
    return NextResponse.json({ ok: true });
  }
  if (b.aktion === "kauf") {
    const set = typeof b.set === "string" ? b.set.trim().toUpperCase() : "";
    if (!/^[A-Z0-9]{2,8}$/.test(set)) return fehler("set: Kürzel wie GLVI");
    if (typeof b.datum !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(b.datum)) return fehler("datum: JJJJ-MM-TT");
    if (typeof b.anzahl !== "number" || !Number.isInteger(b.anzahl) || b.anzahl < 1 || b.anzahl > 1000) return fehler("anzahl: ganze Zahl 1 bis 1000");
    if (typeof b.preisGesamt !== "number" || !Number.isFinite(b.preisGesamt) || b.preisGesamt < 0 || b.preisGesamt > 1_000_000) return fehler("preisGesamt: Betrag in EUR");
    const alt = b.id === undefined ? undefined : (await ladeKaeufe(prisma)).find((x) => x.id === b.id);
    if (b.id !== undefined && !alt) return fehler("Kauf unbekannt");
    const id = await speichereKauf(prisma, {
      id: b.id as string | undefined,
      set,
      datum: b.datum,
      anzahl: b.anzahl,
      preisGesamt: Math.round(b.preisGesamt * 100) / 100,
      ustRechnung: b.ustRechnung === true,
      storniert: alt?.storniert,
      notiz: typeof b.notiz === "string" && b.notiz.trim() ? b.notiz.trim().slice(0, 200) : undefined,
    });
    return NextResponse.json({ ok: true, id });
  }
  return fehler("aktion: kauf, storno oder zuordnung");
}
