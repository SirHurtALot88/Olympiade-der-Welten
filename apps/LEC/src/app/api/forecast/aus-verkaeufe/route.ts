import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db/client";
import { buildModel, berlinYmd, type Year } from "@/lib/forecast/model";
import { forecastAusVerkaeufeAn, loadForecast } from "@/lib/forecast/store";
import { euerAusTabelle, SCHALTER_KEY, vergleicheMitEuer } from "@/lib/forecast/ausVerkaeufe";
import { ladeVerkaufTabelle } from "@/lib/verkaeufe/speicher";
import { mitAutoWerten } from "@/lib/verkaeufe/auto";
import { ladeAutoDaten } from "@/lib/verkaeufe/autoLauf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const r0 = (v: number) => Math.round(v);

async function summen(ausVerkaeufe: boolean) {
  const d = await loadForecast(prisma, { ausVerkaeufe });
  const m = buildModel(d.euer, d.settings, d.adjustments, d.faktoren, new Date());
  return Object.fromEntries(([2026, 2027] as Year[]).map((y) => {
    const rows = m.rows[y];
    const sum = (f: (r: (typeof rows)[number]) => number) => r0(rows.reduce((s, r) => s + f(r), 0));
    return [y, { umsatz: sum((r) => r.U), wareneinkauf: sum((r) => r.WE), gebuehren: sum((r) => r.Z), betriebskosten: sum((r) => r.R), ergebnisNachUst: sum((r) => r.En) }];
  }));
}

/** Schalter, abgeleitete Monate und Vorher/Nachher-Summen; nur lesend (auch mit Agent-Token). */
export async function GET() {
  const roh = await ladeVerkaufTabelle(prisma);
  const t = roh ? mitAutoWerten(roh, await ladeAutoDaten(prisma)).tabelle : null;
  const p = berlinYmd(new Date());
  const heute = `${p.y}-${String(p.m + 1).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
  const aus = t ? euerAusTabelle(t, heute) : [];
  const echt = (await loadForecast(prisma, { ausVerkaeufe: false })).euer;
  return NextResponse.json({ an: await forecastAusVerkaeufeAn(prisma), abgeleitet: aus, vergleich: vergleicheMitEuer(echt, aus), vorher: await summen(false), nachher: await summen(true) });
}

/** `{ an: true | false }`: Schalter setzen. Standard aus, erst nach Chris' Ja an. */
export async function PUT(req: NextRequest) {
  const b = (await req.json().catch(() => null)) as { an?: unknown } | null;
  if (!b || typeof b.an !== "boolean") return NextResponse.json({ error: "an (true/false) fehlt" }, { status: 400 });
  const value = b.an ? "1" : "0";
  await prisma.appSetting.upsert({ where: { key: SCHALTER_KEY }, create: { key: SCHALTER_KEY, value }, update: { value } });
  revalidatePath("/forecast");
  revalidatePath("/verkaeufe");
  return NextResponse.json({ ok: true, an: b.an });
}
