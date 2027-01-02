import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/client";
import { dayKey } from "@/lib/orders/days";
import { currentRate } from "@/lib/ads/rates";
import { istGuenstigLange, ladenhueterDeckel, planeRunde, zielspanne, tageOhneVerkauf, GANZ_TEUER_AB, SEHR_TEUER_AB, TEUER_AB } from "@/lib/ads/regelwerk";
import { ladeRegelArtikel } from "@/lib/ads/regelwerkLoad";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Nur lesend, für Agenten mit Token (GET unter /api): in welche Stufe nach Tagen ohne Verkauf und Preis fallen die aktiven Angebote (Chris 31.12.2026),
 * wie viele Sätze über der neuen Obergrenze liegen und was die nächste Runde ändern würde. Ändert nichts.
 */
export async function GET(req: Request) {
  const charge = new URL(req.url).searchParams.get("charge");
  const now = new Date();
  const { artikel, history } = await ladeRegelArtikel(prisma, now);
  const aktiv = artikel.filter((a) => a.active && a.stock !== null && a.stock > 0);
  const stufeTage = (t: number | null) => (t === null ? "unter180" : t > 365 ? "ueber365" : t > 180 ? "ueber180" : "unter180");
  const preisKlasse = (p: number | null) => (p === null ? "ohnePreis" : p > GANZ_TEUER_AB ? "ueber100" : p > SEHR_TEUER_AB ? "50bis100" : p >= TEUER_AB ? "30bis50" : "unter30");
  const zaehl: Record<string, number> = {};
  const ueberDeckel: { id: string; name: string; preis: number | null; satz: number; deckel: number; tage: number | null; inTest: boolean; quelle: string | null }[] = [];
  let ueber50HoeherAls10 = 0;
  for (const a of aktiv) {
    const t = tageOhneVerkauf(a);
    const k = `${stufeTage(t)}|${preisKlasse(a.price)}`;
    zaehl[k] = (zaehl[k] ?? 0) + 1;
    const cur = currentRate(history.get(a.articleId));
    const deckel = ladenhueterDeckel(a.price, t);
    if (a.price !== null && a.price > SEHR_TEUER_AB && cur.rate > 10) ueber50HoeherAls10++;
    if (cur.rate > deckel + 1e-9) ueberDeckel.push({ id: a.articleId, name: a.name, preis: a.price, satz: cur.rate, deckel, tage: t, inTest: a.inTest, quelle: cur.entry?.source ?? null });
  }
  const runde = planeRunde(dayKey(now.toISOString()), artikel, history);
  const aktionen: Record<string, number> = {};
  for (const v of runde.vorschlaege) aktionen[v.aktion] = (aktionen[v.aktion] ?? 0) + 1;
  // Günstige Karten (Chris 02.01.2027): über 90 Tage ohne Verkauf, Preis über 3,99 und unter 5 €. Wie viele stehen schon auf 20 % (Preis-Kandidat 3,99 €), wie viele gehen erst auf 20 %.
  const guenstig = { schonAuf20: 0, gehtAuf20: 0, ueber180: 0, inTest: 0, beispiele: [] as { id: string; name: string; preis: number | null; satz: number; tage: number | null }[] };
  for (const a of aktiv) {
    const t = tageOhneVerkauf(a);
    if (!istGuenstigLange(a.price, t) || (a.price ?? 0) <= 3.995) continue;
    if (a.inTest) { guenstig.inTest++; continue; }
    const cur = currentRate(history.get(a.articleId)).rate;
    if (cur >= 20 - 1e-9) guenstig.schonAuf20++;
    else guenstig.gehtAuf20++;
    if ((t ?? 0) > 180) guenstig.ueber180++;
    if (guenstig.beispiele.length < 15) guenstig.beispiele.push({ id: a.articleId, name: a.name, preis: a.price, satz: cur, tage: t });
  }
  // ?charge=runde-JJJJ-MM-TT: Angebote, deren jüngster Satz aus dieser Charge stammt und über der heutigen Zielspanne liegt (Prüfung nach einer Regeländerung).
  const ueberZiel: { id: string; name: string; itemId: string; vorher: number | null; satz: number; zielMax: number; tage: number | null }[] = [];
  if (charge) {
    for (const a of artikel) {
      const e = currentRate(history.get(a.articleId)).entry;
      if (!e || e.batch !== charge || e.prevRate === null || !(e.rate > e.prevRate)) continue;
      const z = zielspanne(a);
      if (e.rate > z.max + 1e-9) ueberZiel.push({ id: a.articleId, name: a.name, itemId: a.itemId, vorher: e.prevRate, satz: e.rate, zielMax: z.max, tage: tageOhneVerkauf(a) });
    }
  }
  const stufen: Record<string, number> = { unter180: 0, ueber180: 0, ueber365: 0 };
  for (const [k, n] of Object.entries(zaehl)) stufen[k.split("|")[0]] += n;
  return NextResponse.json({
    aktiv: aktiv.length,
    stufen,
    stufeUndPreis: zaehl,
    ueber50MitSatzUeber10: ueber50HoeherAls10,
    satzUeberDeckel: ueberDeckel.length,
    satzUeberDeckelOhneTestOderHand: ueberDeckel.filter((x) => !x.inTest && x.quelle !== "hand").length,
    ueber50UeberDeckel: ueberDeckel.filter((x) => x.preis !== null && x.preis > SEHR_TEUER_AB).sort((x, y) => y.satz - x.satz).slice(0, 60),
    naechsteRunde: { vorschau: runde.vorschau, aktionen },
    guenstig,
    ...(charge ? { charge, ueberZiel } : {}),
  });
}
