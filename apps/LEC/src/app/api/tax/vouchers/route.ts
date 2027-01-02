import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/client";
import { VOUCHER_KINDS } from "@/lib/tax/quarter";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const KINDS = new Set<string>(VOUCHER_KINDS.map((k) => k.kind));

/** Neuer Beleg: { day, kind, amount, rate?, supplier?, note? }. */
export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const day = typeof b?.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.day) ? b.day : null;
  const kind = typeof b?.kind === "string" && KINDS.has(b.kind) ? b.kind : null;
  const amount = typeof b?.amount === "number" ? b.amount : Number(String(b?.amount ?? "").replace(",", "."));
  const rate = b?.rate === undefined || b?.rate === "" ? 19 : Number(String(b.rate).replace(",", "."));
  if (!day) return NextResponse.json({ error: "Datum fehlt (JJJJ-MM-TT)." }, { status: 400 });
  if (!kind) return NextResponse.json({ error: "Art des Belegs fehlt." }, { status: 400 });
  if (!Number.isFinite(amount) || amount <= 0 || amount > 100_000) return NextResponse.json({ error: "Betrag fehlt oder ist unplausibel." }, { status: 400 });
  if (![0, 7, 19].includes(rate)) return NextResponse.json({ error: "Steuersatz 19, 7 oder 0 %." }, { status: 400 });
  const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 200) : null);
  const row = await prisma.taxVoucher.create({ data: { day, kind, amount: Math.round(amount * 100) / 100, rate, supplier: text(b?.supplier), note: text(b?.note), rechnungFehlt: b?.rechnungFehlt === true && (kind === "display" || kind === "haendler") } });
  revalidatePath("/steuer");
  return NextResponse.json({ ok: true, id: row.id });
}

/**
 * { id, rechnungFehlt: false, amount?, rate? }: die Rechnung liegt vor, die Vorsteuer zählt ab jetzt. Braucht eine angehängte Rechnungsdatei
 * (`ohneDatei: true` nur für Notfälle); Brutto und Satz dürfen dabei nach der Rechnung korrigiert werden. `rechnungFehlt: true` macht es wieder offen.
 */
export async function PATCH(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as { id?: unknown; rechnungFehlt?: unknown; amount?: unknown; rate?: unknown; ohneDatei?: unknown } | null;
  if (!b || typeof b.id !== "string" || typeof b.rechnungFehlt !== "boolean") return NextResponse.json({ error: "id und rechnungFehlt (true/false) fehlen." }, { status: 400 });
  const v = await prisma.taxVoucher.findFirst({ where: { id: b.id, kind: { in: ["display", "haendler"] } }, select: { id: true, _count: { select: { files: true } } } });
  if (!v) return NextResponse.json({ error: "Beleg nicht gefunden (nur Display und Händlerkarten)." }, { status: 404 });
  if (b.rechnungFehlt === false && v._count.files === 0 && b.ohneDatei !== true) return NextResponse.json({ error: "Erst die Rechnung als Datei anhängen." }, { status: 409 });
  const data: { rechnungFehlt: boolean; amount?: number; rate?: number } = { rechnungFehlt: b.rechnungFehlt };
  if (b.amount !== undefined) {
    const amount = typeof b.amount === "number" ? b.amount : Number(String(b.amount).replace(",", "."));
    if (!Number.isFinite(amount) || amount <= 0 || amount > 100_000) return NextResponse.json({ error: "Betrag unplausibel." }, { status: 400 });
    data.amount = Math.round(amount * 100) / 100;
  }
  if (b.rate !== undefined) {
    const rate = Number(String(b.rate).replace(",", "."));
    if (![0, 7, 19].includes(rate)) return NextResponse.json({ error: "Steuersatz 19, 7 oder 0 %." }, { status: 400 });
    data.rate = rate;
  }
  await prisma.taxVoucher.update({ where: { id: b.id }, data });
  revalidatePath("/steuer");
  return NextResponse.json({ ok: true });
}

/** ?id=… löscht einen Beleg. */
export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id fehlt" }, { status: 400 });
  await prisma.taxVoucher.delete({ where: { id } }).catch(() => null);
  revalidatePath("/steuer");
  return NextResponse.json({ ok: true });
}
