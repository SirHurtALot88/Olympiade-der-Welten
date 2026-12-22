export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { wunschGehaelterFuer } from "@/lib/market/transfermarkt-local-service";

/** Hoechstens so viele Spieler je Aufruf (rund 3 ms je Spieler): die Marktliste holt den Pool in Portionen. */
const HOECHSTENS = 200;

/** Nur lesen: das Gehalt zum Wunschvertrag je Spieler (`ids` mit Komma), fuer die Marktliste (`wunschGehaelterFuer`). */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const saveId = searchParams.get("saveId")?.trim() ?? "";
  const teamId = searchParams.get("teamId")?.trim() ?? "";
  const playerIds = (searchParams.get("ids") ?? "").split(",").filter(Boolean).slice(0, HOECHSTENS);
  if (!saveId || !teamId || !playerIds.length) {
    return NextResponse.json({ error: "saveId, teamId und ids sind nötig.", gehaelter: {} }, { status: 400 });
  }
  try {
    return NextResponse.json({ gehaelter: wunschGehaelterFuer({ saveId, teamId, playerIds }) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gehälter konnten nicht berechnet werden.", gehaelter: {} }, { status: 400 });
  }
}
