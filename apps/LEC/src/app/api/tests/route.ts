import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/client";
import { ergebnisFuer, listTests, beendeTest, createAuslandsporto, createDeutsch, createKleinpreis, createPruefpunkte, markUmgestellt, setPruefpunkt, verwirfTest } from "@/lib/experiments/testsStore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Nur lesen (Agenten-Lesezugang): alle Tests mit Status, Laufzeit, Gruppengrößen und Auswertung (live bei laufenden, gespeichert bei beendeten).
 * Optional `?kind=spartest` oder `?id=…`. Ändert nichts, beendet nichts.
 */
export async function GET(req: NextRequest) {
  const kind = req.nextUrl.searchParams.get("kind");
  const id = req.nextUrl.searchParams.get("id");
  const alle = await listTests(prisma);
  const tests = alle.filter((t) => (!kind || t.kind === kind) && (!id || t.id === id));
  const out = [];
  for (const t of tests) {
    const { groupA, groupB, ...rest } = t;
    let ergebnis: unknown = null;
    let ergebnisFehler: string | null = null;
    try {
      ergebnis = await ergebnisFuer(prisma, t);
    } catch (e) {
      ergebnisFehler = e instanceof Error ? e.message : "Auswertung fehlgeschlagen.";
    }
    out.push({ ...rest, groesseA: groupA.length, groesseB: groupB.length, groupA, groupB, ergebnis, ergebnisFehler });
  }
  // Plausibilitätsprüfung der Verkaufszuordnung (nur bei ?diagnose=1): Verkäufe der Gruppen je Tag gegen den ganzen Shop, in den 90 Tagen vor dem Start.
  let diagnose: unknown = undefined;
  if (req.nextUrl.searchParams.get("diagnose") === "1") {
    diagnose = [];
    for (const t of tests) {
      if (!t.groupA.length) continue;
      const von = new Date(t.startedAt.getTime() - 90 * 86_400_000);
      const bis = new Date(Math.min(Date.now(), t.endsAt.getTime()));
      const rows = await prisma.sale.findMany({ where: { soldAt: { gte: von, lt: bis } }, select: { articleId: true, soldAt: true, qty: true, source: true, orderRef: true } });
      const a = new Set(t.groupA), b = new Set(t.groupB);
      const tag = new Map<string, { shop: number; a: number; b: number }>();
      const quellen: Record<string, number> = {};
      let vorA = 0, vorB = 0;
      for (const r of rows) {
        const d = r.soldAt.toISOString().slice(0, 10);
        const z = tag.get(d) ?? { shop: 0, a: 0, b: 0 };
        z.shop += r.qty;
        if (a.has(r.articleId)) z.a += r.qty;
        if (b.has(r.articleId)) z.b += r.qty;
        tag.set(d, z);
        if (r.soldAt >= t.startedAt) quellen[r.source] = (quellen[r.source] ?? 0) + r.qty;
        else if (a.has(r.articleId)) vorA += r.qty;
        else if (b.has(r.articleId)) vorB += r.qty;
      }
      const artikel = await prisma.article.findMany({ where: { id: { in: [...a, ...b] } }, select: { id: true, nameRaw: true, setCode: true, stock: true, active: true, hidden: true, packQty: true, ebayItemId: true } });
      const codes = new Set(artikel.map((x) => x.setCode).filter((c): c is string => !!c));
      const nach = new Map<string, { vor7: number; test: number; vor90: number }>();
      for (const r of rows) {
        if (!a.has(r.articleId) && !b.has(r.articleId)) continue;
        const z = nach.get(r.articleId) ?? { vor7: 0, test: 0, vor90: 0 };
        if (r.soldAt >= t.startedAt) z.test += r.qty;
        else {
          z.vor90 += r.qty;
          if (r.soldAt >= new Date(t.startedAt.getTime() - 7 * 86_400_000)) z.vor7 += r.qty;
        }
        nach.set(r.articleId, z);
      }
      const gleicherCode = artikel.length
        ? await prisma.article.findMany({ where: { setCode: { in: [...codes] }, id: { notIn: [...a, ...b] } }, select: { id: true, nameRaw: true, setCode: true, stock: true, active: true } })
        : [];
      const fremdTest: Record<string, number> = {};
      const fremd = new Map(gleicherCode.map((x) => [x.id, x]));
      for (const r of rows) if (r.soldAt >= t.startedAt && fremd.has(r.articleId)) fremdTest[fremd.get(r.articleId)!.nameRaw] = (fremdTest[fremd.get(r.articleId)!.nameRaw] ?? 0) + r.qty;
      (diagnose as unknown[]).push({
        id: t.id,
        von: von.toISOString(),
        bis: bis.toISOString(),
        stueckVorStart90T: { a: vorA, b: vorB },
        quellenImTest: quellen,
        artikelGefunden: artikel.length,
        artikel: artikel.map((x) => ({ id: x.id, gruppe: a.has(x.id) ? "A" : "B", name: x.nameRaw, code: x.setCode, bestand: x.stock, aktiv: x.active, versteckt: x.hidden, pack: x.packQty, ebayNr: x.ebayItemId, ...(nach.get(x.id) ?? { vor7: 0, test: 0, vor90: 0 }) })),
        andereArtikelGleicherCodeImTest: fremdTest,
        jeTag: [...tag.entries()].sort().slice(-30).map(([d, v]) => ({ d, ...v })),
      });
    }
  }
  return NextResponse.json({ jetzt: new Date().toISOString(), tests: out, diagnose });
}

/**
 * Seite „Tests“: { action: "anlegen", typ: "kleinpreis" | "deutsch" | "auslandsporto" | "pruefpunkte", stichtag? },
 * { action: "umgestellt", id, day }, { action: "beenden", id }, { action: "verwerfen", id }, { action: "punkt", id, key, done, note }.
 */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  try {
    let id: string | null = null;
    switch (b?.action) {
      case "anlegen": {
        const typ = str(b.typ);
        if (typ === "kleinpreis") id = (await createKleinpreis(prisma)).id;
        else if (typ === "deutsch") id = (await createDeutsch(prisma)).id;
        else if (typ === "auslandsporto") id = (await createAuslandsporto(prisma, str(b.stichtag))).id;
        else if (typ === "pruefpunkte") id = (await createPruefpunkte(prisma)).id;
        else return NextResponse.json({ error: "Unbekannter Test-Typ." }, { status: 400 });
        break;
      }
      case "umgestellt":
        id = (await markUmgestellt(prisma, str(b.id), str(b.day))).id;
        break;
      case "beenden":
        id = (await beendeTest(prisma, str(b.id))).id;
        break;
      case "verwerfen":
        id = (await verwirfTest(prisma, str(b.id))).id;
        break;
      case "punkt":
        id = (await setPruefpunkt(prisma, str(b.id), str(b.key), b.done === true, str(b.note))).id;
        break;
      default:
        return NextResponse.json({ error: "Unbekannte Aktion." }, { status: 400 });
    }
    revalidatePath("/tests");
    return NextResponse.json({ ok: true, id });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Fehlgeschlagen." }, { status: 400 });
  }
}
