import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { consumeState, exchangeCode } from "@/lib/ebay/oauth";
import { publicBaseUrl } from "@/lib/billbee/webhook";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Rueckkehr von eBay (Auth accepted URL des RuName). Der Browser bringt das LEC-Login-Cookie mit
 * (SameSite=Lax erlaubt die Weiterleitung von aussen). Prueft state, tauscht den Code, speichert das Token.
 */
export async function GET(req: NextRequest) {
  const base = publicBaseUrl(req.headers) ?? req.nextUrl.origin;
  const back = (msg: string, ok: boolean) => NextResponse.redirect(`${base}/einstellungen?${ok ? "ebay_ok" : "ebay"}=${encodeURIComponent(msg)}`);
  const q = req.nextUrl.searchParams;
  if (q.get("error")) return back(`eBay hat die Anmeldung abgebrochen oder abgelehnt (${q.get("error_description") ?? q.get("error")}).`, false);
  if (!(await consumeState(prisma, q.get("state"))))
    return back("Die Anmeldung ist abgelaufen oder gehört nicht zu dieser Sitzung. Bitte noch einmal „Mit eBay verbinden“ drücken.", false);
  const code = q.get("code");
  if (!code) return back("eBay hat keinen Anmeldecode geschickt.", false);
  try {
    await exchangeCode(prisma, code);
  } catch (e) {
    return back(e instanceof Error ? e.message : "Der Tausch des Anmeldecodes ist fehlgeschlagen.", false);
  }
  return back("Mit eBay verbunden.", true);
}
