import { type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { aufzeichnungDatei, stichtagDatei, zugaengeDatei } from "@/lib/tax/aufzeichnungLoad";
import { currentQuarter } from "@/lib/tax/load";
import { parseQuarter } from "@/lib/tax/quarter";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Dateien für Prüfer und Lexoffice (CSV, Semikolon, Dezimalkomma):
 * `?art=verkaeufe&q=2027-Q1` § 25a-Aufzeichnung je Quartal, `?art=zugaenge&q=…` Wareneingänge mit Topf, `?art=stichtag` Stichtagsliste 31.12.2026.
 */
export async function GET(req: NextRequest) {
  const art = req.nextUrl.searchParams.get("art") ?? "verkaeufe";
  const q = parseQuarter(req.nextUrl.searchParams.get("q")) ?? currentQuarter();
  const datei = art === "stichtag" ? await stichtagDatei(prisma) : art === "zugaenge" ? await zugaengeDatei(prisma, q) : art === "verkaeufe" ? await aufzeichnungDatei(prisma, q) : null;
  if (!datei) return new Response("Unbekannte Datei (art=verkaeufe|zugaenge|stichtag).", { status: 400 });
  return new Response("﻿" + datei.csv, {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${datei.name}"`, "cache-control": "no-store" },
  });
}
