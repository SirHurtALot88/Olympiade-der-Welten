import type { PrismaClient } from "@prisma/client";
import type { Zuteilung } from "./lots";
import { zeilenFuerBestellung } from "./aufzeichnung25a";
import type { TaxOrderDiff } from "./quarter";

/**
 * Anteil je Bestellung, der nach Differenzbesteuerung (§ 25a) läuft (Chris 02.01.2027: die Rücklage darf nicht 19/119 auf den ganzen Umsatz rechnen).
 * Quelle ist dieselbe Rechnung wie in der § 25a-Aufzeichnung (`zeilenFuerBestellung` aus der Zuteilung der Stücke zu den Losen), es gibt keine zweite Logik.
 * Bestellungen ohne Zuteilung (2026, noch nicht zugeteilt, storniert) fehlen im Ergebnis und zählen wie bisher voll mit 19 %.
 */
export async function loadDiffJeBestellung(prisma: PrismaClient, refs: readonly string[]): Promise<Map<string, TaxOrderDiff>> {
  const out = new Map<string, TaxOrderDiff>();
  if (refs.length === 0) return out;
  const taxes = await prisma.orderTax.findMany({ where: { ref: { in: [...refs] }, status: { not: "storniert" } } });
  if (taxes.length === 0) return out;
  const orders = await prisma.shopOrder.findMany({
    where: { ref: { in: taxes.map((t) => t.ref) } },
    select: { ref: true, shippingPaid: true, items: { select: { articleId: true, title: true, qty: true, unitPrice: true } } },
  });
  const byRef = new Map(orders.map((o) => [o.ref, o]));
  for (const t of taxes) {
    const o = byRef.get(t.ref);
    if (!o) continue;
    const zeilen = zeilenFuerBestellung({
      ref: t.ref,
      tag: "",
      status: t.status,
      expected: t.expected,
      lots: JSON.parse(t.lots) as (Zuteilung & { articleId: string | null })[],
      items: o.items,
      versand: o.shippingPaid,
    }).filter((z) => z.besteuerung === "differenz");
    if (zeilen.length === 0) continue;
    out.set(t.ref, {
      vk: zeilen.reduce((s, z) => s + z.vk, 0),
      ek: zeilen.reduce((s, z) => s + z.ek, 0),
      ohneEk: zeilen.filter((z) => z.hinweis.includes("EK fehlt")).reduce((s, z) => s + z.stueck, 0),
    });
  }
  return out;
}
