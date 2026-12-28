export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { kartenZugriff } from "@/lib/kartenschmiede/besitzer";
import { spielerDokument } from "@/lib/kartenschmiede/seite";

/** Spieleransicht für Handy und Tablet (Franky, Ramona): keine Maps, keine Gegner, keine Kampagnentexte. */
export async function GET() {
  if ((await kartenZugriff()) === null) return new NextResponse(null, { status: 307, headers: { Location: "/login" } });
  return new NextResponse(spielerDokument(), {
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" },
  });
}
