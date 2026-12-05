import { NextResponse } from "next/server";
import { getVersion } from "@/lib/version";

/** Health-Check fuer Deploy/Monitoring (analog zur Oly), immer oeffentlich erreichbar. Nennt Version (Kurz-Commit), Bauzeit und Serverstart. */
export async function GET() {
  const v = getVersion();
  return NextResponse.json({ status: "ok", service: "lec-cockpit", version: v.commit, builtAt: v.builtAt, startedAt: v.startedAt }, { status: 200 });
}
