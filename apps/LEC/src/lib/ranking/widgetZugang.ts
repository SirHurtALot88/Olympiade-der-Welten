import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { getDoc, updateDoc } from "./store";
import { tokenGleich, WIDGET_ZUGANG_PFAD } from "./zugang";

/** Prüft den Widget-Schlüssel (?t=) und merkt sich den letzten Abruf. */
export async function widgetErlaubt(req: NextRequest): Promise<boolean> {
  const t = req.nextUrl.searchParams.get("t") ?? "";
  const z = await getDoc(prisma, WIDGET_ZUGANG_PFAD);
  if (!z || !tokenGleich(z.data.token, t)) return false;
  await updateDoc(prisma, WIDGET_ZUGANG_PFAD, { letzterZugriff: new Date().toISOString() }).catch(() => undefined);
  return true;
}
