import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { revalidiere as revalidatePath } from "@/lib/dashboard/sortimentCache";
import { ladeAnzeigenSetzenStand, setzeAlleJetzt, setzeAutomatik, setzeEinen, uebernehmeAlteKampagne, vorschauAlle } from "@/lib/ads/anzeigenAutomatik";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const VORSCHAU_MAX = 400;

function fehler(e: unknown) {
  const message = e instanceof Error ? e.message : "Fehlgeschlagen.";
  return NextResponse.json({ error: "anzeigen_setzen_failed", message }, { status: 502 });
}

/**
 * { action: "stand" } liest Schalter, letztes Ergebnis und Protokoll.
 * { action: "vorschau" } rechnet für alle aktiven Angebote, was bei eBay geschähe (ändert nichts).
 * { action: "setzen" } bringt alle aktiven Angebote jetzt auf ihren Satz (Doppel-Schutz, Rücklesen).
 * { action: "einzeln", articleId } überträgt den aktuellen Satz nur dieses einen Angebots zu eBay (Regler im Artikel-Drawer).
 * { action: "automatik", an: boolean } schaltet die Automatik.
 * { action: "alte-uebernehmen", campaignId, bestaetigt: true } beendet die genannte alte Kampagne und übernimmt alle Angebote in die LEC-Kampagne.
 */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const action = b?.action;
  try {
    if (action === "stand") return NextResponse.json({ ok: true, stand: await ladeAnzeigenSetzenStand(prisma) });
    if (action === "vorschau") {
      const erg = await vorschauAlle(prisma);
      const wichtig = erg.eintraege.filter((e) => e.status !== "unveraendert");
      return NextResponse.json({ ok: true, ergebnis: { ...erg, eintraege: wichtig.slice(0, VORSCHAU_MAX), abgeschnitten: Math.max(0, wichtig.length - VORSCHAU_MAX) } });
    }
    if (action === "setzen") {
      const erg = await setzeAlleJetzt(prisma, "Knopf „Jetzt bei eBay setzen“");
      if (!erg) return NextResponse.json({ error: "laeuft_schon", message: "Es läuft gerade schon ein Lauf. Bitte kurz warten." }, { status: 409 });
      revalidatePath("/anzeigen/wochen");
      return NextResponse.json({ ok: true, ergebnis: { ...erg, eintraege: erg.eintraege.filter((e) => e.status !== "unveraendert").slice(0, VORSCHAU_MAX) } });
    }
    if (action === "einzeln") {
      const articleId = typeof b?.articleId === "string" ? b.articleId : "";
      if (!articleId) return NextResponse.json({ error: "Artikel fehlt." }, { status: 400 });
      const erg = await setzeEinen(prisma, articleId, "Regler im Artikel");
      if (!erg) return NextResponse.json({ error: "laeuft_schon", message: "Es läuft gerade ein Lauf der Anzeigen-Automatik. Bitte kurz warten." }, { status: 409 });
      revalidatePath("/anzeigen/wochen");
      const e = erg.eintraege[0] ?? null;
      return NextResponse.json({ ok: true, status: e?.status ?? "unveraendert", hinweis: e?.hinweis ?? null, satz: e?.satz ?? null });
    }
    if (action === "automatik") {
      if (typeof b?.an !== "boolean") return NextResponse.json({ error: "an fehlt" }, { status: 400 });
      const state = await setzeAutomatik(prisma, b.an, "Schalter in LEC");
      revalidatePath("/anzeigen/wochen");
      return NextResponse.json({ ok: true, state });
    }
    if (action === "alte-uebernehmen") {
      const campaignId = typeof b?.campaignId === "string" ? b.campaignId : "";
      if (!campaignId) return NextResponse.json({ error: "Kampagne fehlt." }, { status: 400 });
      if (b?.bestaetigt !== true) return NextResponse.json({ error: "Ohne ausdrückliche Bestätigung wird keine Kampagne beendet." }, { status: 400 });
      const r = await uebernehmeAlteKampagne(prisma, campaignId, "Knopf „Alte Kampagne beenden“");
      if (!r) return NextResponse.json({ error: "laeuft_schon", message: "Es läuft gerade schon ein Lauf. Bitte kurz warten." }, { status: 409 });
      revalidatePath("/anzeigen/wochen");
      return NextResponse.json({ ok: true, beendet: r.beendet, ergebnis: { ...r.ergebnis, eintraege: r.ergebnis.eintraege.filter((e) => e.status !== "unveraendert").slice(0, VORSCHAU_MAX) } });
    }
    return NextResponse.json({ error: "Unbekannte Aktion." }, { status: 400 });
  } catch (e) {
    return fehler(e);
  }
}
