export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { NextResponse } from "next/server";

import { resolveSessionOwnerId } from "@/lib/auth/session";

import { meineRaeume } from "@/lib/room/meine-raeume";
import { RAUM_SITZE_HEADER, sitzeAusHeader } from "@/lib/room/raum-sitze";

/** Nur lesen: offene Raeume zu den gespeicherten Sitzplaetzen dieses Browsers und zum angemeldeten Zugang. */
export async function GET(request: Request) {
  const sitze = sitzeAusHeader(request.headers.get(RAUM_SITZE_HEADER));
  return NextResponse.json({ raeume: meineRaeume(sitze, await resolveSessionOwnerId()) });
}
