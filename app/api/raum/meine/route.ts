export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { NextResponse } from "next/server";

import { meineRaeume } from "@/lib/room/meine-raeume";
import { RAUM_SITZE_HEADER, sitzeAusHeader } from "@/lib/room/raum-sitze";

/** Nur lesen: fuehren die gespeicherten Sitzplaetze dieses Browsers noch in einen offenen Raum? */
export function GET(request: Request) {
  return NextResponse.json({ raeume: meineRaeume(sitzeAusHeader(request.headers.get(RAUM_SITZE_HEADER))) });
}
