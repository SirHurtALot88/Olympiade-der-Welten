import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/client";
import { isNum } from "@/lib/forecast/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const STATUS = ["ist", "vorlaeufig", "abgeleitet"];

/**
 * EÜR-Monat eintragen oder ersetzen (zum Beispiel die echten Zahlen für November). `umsatz` = Betriebseinnahmen, `wareneinkauf` = Zeile 27,
 * `gebuehren` = Zeile 60, `betriebskosten` = alle übrigen Ausgaben. Mit `loeschen: true` wird der Monat entfernt (er rechnet dann wieder als Forecast).
 */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b || !isNum(b.jahr) || !Number.isInteger(b.jahr) || b.jahr < 2020 || b.jahr > 2030) return NextResponse.json({ error: "jahr (2020 bis 2030) fehlt" }, { status: 400 });
  if (!isNum(b.monat) || !Number.isInteger(b.monat) || b.monat < 0 || b.monat > 11) return NextResponse.json({ error: "monat muss 0 (Januar) bis 11 (Dezember) sein" }, { status: 400 });
  const where = { jahr_monat: { jahr: b.jahr, monat: b.monat } };
  if (b.loeschen === true) {
    await prisma.euerMonat.deleteMany({ where: { jahr: b.jahr, monat: b.monat } });
  } else {
    for (const k of ["umsatz", "wareneinkauf", "gebuehren", "betriebskosten"]) if (!isNum(b[k]) || Math.abs(b[k] as number) > 1e7) return NextResponse.json({ error: `${k} muss eine Zahl sein` }, { status: 400 });
    const status = typeof b.status === "string" && STATUS.includes(b.status) ? b.status : "ist";
    const r2 = (v: unknown) => Math.round((v as number) * 100) / 100;
    const data = { umsatz: r2(b.umsatz), wareneinkauf: r2(b.wareneinkauf), gebuehren: r2(b.gebuehren), betriebskosten: r2(b.betriebskosten), status, notiz: typeof b.notiz === "string" ? b.notiz.slice(0, 200) : null };
    await prisma.euerMonat.upsert({ where, create: { jahr: b.jahr, monat: b.monat, ...data }, update: data });
  }
  revalidatePath("/forecast");
  return NextResponse.json({ ok: true });
}
