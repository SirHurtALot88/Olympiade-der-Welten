import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { deleteDoc, getDoc, isPlainObject, listCollection, RankingStoreError, setDoc, updateDoc } from "@/lib/ranking/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Game Ranking (Reiter „Game Ranking“, Chris 05.12.2026): Speicher der Spiele-Rangliste unter
 * /game-ranking. Ein Aufruf = ein Verb: { op: "get" | "list" | "set" | "update" | "delete", path, data?, orderBy?, dir?, limit? }.
 * Steht wie alles hinter dem LEC-Login (Middleware).
 *
 * Chris 12.12.: „Seite schneller laden“. Dazu { op: "batch", ops: [...] }: bis zu 25 Lesezugriffe (get/list) in einem
 * Aufruf, damit der Start nur noch eine Anfrage braucht. Jeder Eintrag bekommt sein eigenes Ergebnis oder { error }.
 */
type Lesen = { op?: unknown; path?: unknown; orderBy?: unknown; dir?: unknown; limit?: unknown };
async function lies(x: Lesen): Promise<Record<string, unknown>> {
  const path = typeof x.path === "string" ? x.path : "";
  try {
    if (x.op === "get") return { doc: await getDoc(prisma, path) };
    if (x.op === "list") {
      return {
        docs: await listCollection(prisma, path, {
          orderBy: typeof x.orderBy === "string" ? x.orderBy : undefined,
          dir: x.dir === "desc" ? "desc" : "asc",
          limit: typeof x.limit === "number" ? x.limit : undefined,
        }),
      };
    }
    return { error: "im Sammelaufruf nur get und list" };
  } catch (e) {
    if (e instanceof RankingStoreError) return { error: e.message };
    throw e;
  }
}

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const op = typeof body?.op === "string" ? body.op : "";
  const path = typeof body?.path === "string" ? body.path : "";
  try {
    switch (op) {
      case "get":
        return NextResponse.json({ doc: await getDoc(prisma, path) });
      case "list": {
        const dir = body?.dir === "desc" ? "desc" : "asc";
        const orderBy = typeof body?.orderBy === "string" ? body.orderBy : undefined;
        const limit = typeof body?.limit === "number" ? body.limit : undefined;
        return NextResponse.json({ docs: await listCollection(prisma, path, { orderBy, dir, limit }) });
      }
      case "batch": {
        const ops = Array.isArray(body?.ops) ? (body.ops as Lesen[]) : null;
        if (!ops || ops.length > 25) return NextResponse.json({ error: "ops: Liste mit höchstens 25 Einträgen" }, { status: 400 });
        return NextResponse.json({ results: await Promise.all(ops.map((x) => lies(isPlainObject(x) ? x : {}))) });
      }
      case "set":
        await setDoc(prisma, path, body?.data);
        return NextResponse.json({ ok: true });
      case "update":
        await updateDoc(prisma, path, body?.data);
        return NextResponse.json({ ok: true });
      case "delete":
        await deleteDoc(prisma, path);
        return NextResponse.json({ ok: true });
      default:
        return NextResponse.json({ error: "unbekannte Aktion" }, { status: 400 });
    }
  } catch (e) {
    if (e instanceof RankingStoreError) return NextResponse.json({ error: e.message }, { status: 400 });
    throw e;
  }
}
