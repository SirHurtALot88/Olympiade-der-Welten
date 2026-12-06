import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { sendPushToAll } from "@/lib/push/send";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Game Ranking: Testmeldung an die im Game Ranking angemeldeten Geräte. Hinter dem Login. */
export async function POST() {
  const r = await sendPushToAll(prisma, { title: "Game Ranking", body: "So sieht eine Release-Meldung aus. Tippen öffnet die App.", url: "/game-ranking", tag: "ranking-test" }, undefined, "ranking");
  return NextResponse.json(r);
}
