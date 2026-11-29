import { AppShell } from "@/components/shell/AppShell";
import "@/components/orders/bestellungen.css";
import { prisma } from "@/lib/db/client";

export const dynamic = "force-dynamic";

/** Artikel ohne Einkaufspreis (weder im Billbee-Stamm noch als Einkauf erfasst), nach Verkäufen der letzten 12 Monate sortiert. */
export default async function Page() {
  const since = new Date(Date.now() - 365 * 86_400_000);
  const articles = await prisma.article.findMany({
    where: { isCard: true, hidden: false, OR: [{ currentEk: null }, { currentEk: 0 }], purchases: { none: {} } },
    select: { id: true, nameRaw: true, setCode: true, rarity: true, edition: true, codeNameEn: true, stock: true, active: true },
  });
  const sold = await prisma.sale.groupBy({ by: ["articleId"], where: { soldAt: { gte: since }, articleId: { in: articles.map((a) => a.id) } }, _sum: { qty: true } });
  const soldBy = new Map(sold.map((s) => [s.articleId, s._sum.qty ?? 0]));
  const rows = articles
    .map((a) => ({ ...a, sold: soldBy.get(a.id) ?? 0 }))
    .sort((a, b) => b.sold - a.sold || a.nameRaw.localeCompare(b.nameRaw, "de"));
  const text = rows
    .map((r) => [r.setCode ?? "", r.codeNameEn ?? "", r.rarity ?? "", r.edition ?? "", r.nameRaw, `verkauft12M=${r.sold}`, `bestand=${r.stock}`].join(" | "))
    .join("\n");
  return (
    <AppShell title="Artikel ohne Einkaufspreis" subtitle={`${rows.length} Artikel, nach Verkäufen der letzten 12 Monate`}>
      <div className="bst">
        <p className="bst-sub">Alles markieren und kopieren, um die Einkaufspreise aus den Cardmarket-Mails zuzuordnen.</p>
        <textarea readOnly value={text} rows={24} style={{ width: "100%", fontFamily: "monospace", fontSize: 12 }} />
      </div>
    </AppShell>
  );
}
