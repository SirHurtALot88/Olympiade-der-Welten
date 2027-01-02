import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/shell/AppShell";
import { OrderEkEditor } from "@/components/orders/OrderEkEditor";
import { OrderReorderEditor } from "@/components/orders/OrderReorderEditor";
import { ErstattungGrundWahl } from "@/components/orders/ErstattungGrundWahl";
import { Stars } from "@/components/orders/Stars";
import "@/components/orders/bestellungen.css";
import { prisma } from "@/lib/db/client";
import { eur, loadOrder, pct } from "@/lib/orders/view";
import { ordnerNummer, ordnerUeberschrift, sortiereNachOrdner } from "@/lib/orders/ordnerSort";
import { REGEL_UST } from "@/lib/tax/regime";
import { loadRadar } from "@/lib/reorder/load";

export const dynamic = "force-dynamic";

const dayFmt = new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", timeZone: "Europe/Berlin" });
const whenFmt = new Intl.DateTimeFormat("de-DE", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const found = await loadOrder(prisma, id);
  if (!found) notFound();
  const { order: o } = found;
  // Nachbestellen gibt es nur im Einkauf-Radar (/einkauf); hier steht nur, ob der Artikel dort als leerer oder bald leerer Renner liegt.
  const radar = await loadRadar(prisma).catch(() => null);
  const imRadar = new Map<string, "leer" | "bald">([...(radar?.bald ?? []).map((z) => [z.id, "bald" as const] as const), ...(radar?.jetzt ?? []).map((z) => [z.id, "leer" as const] as const)]);
  const r = o.rating;
  const tone = r.profit === null ? "" : r.loss ? "crit" : r.stars !== null && r.stars >= 4 ? "good" : "warn";
  return (
    <AppShell title="Bestellung" subtitle={<Link href="/bestellungen">← alle Bestellungen</Link>}>
      <div className="bst bst-detail">
        <div className="bst-card">
          <p className="bst-title">{whenFmt.format(new Date(o.placedAt))}</p>
          <div className="bst-sub">
            Nr. {o.ref} · {r.units} {r.units === 1 ? "Artikel" : "Artikel"}
          </div>
          <div className="bst-row" style={{ marginTop: 8 }}>
            <Stars count={r.stars} />
            {r.profit !== null && <span className={`bst-pill ${tone}`}>{r.ekEstimated ? "ca. " : ""}DB II {eur(r.profit)}</span>}
            {r.complete && r.ekEstimated && <span className="bst-pill mkt">EK geschätzt</span>}
            {r.foreign && <span className="bst-pill mkt">Ausland{o.country ? ` ${o.country}` : ""}</span>}
            {r.loss && <span className="bst-pill crit">Verlust</span>}
            {o.erstattung && <span className={`bst-pill ${o.erstattung.offen ? "warn" : "mkt"}`}>Erstattet</span>}
            {!r.complete && <span className="bst-pill mkt">unvollständig</span>}
          </div>
          <div className={`bst-todo big ${o.todo.kind}`}>{o.todo.text}</div>
          {r.hint && <div className="bst-note">{r.hint}</div>}
          {!r.complete && o.items.some((i) => i.ek === null && i.articleId) && (
            <div style={{ marginTop: 10 }}>
              <Link className="bst-btn" href={`/sortiment?artikel=${encodeURIComponent(o.items.find((i) => i.ek === null && i.articleId)!.articleId!)}`}>
                Artikel öffnen und EK eintragen
              </Link>
            </div>
          )}
        </div>

        {o.erstattung && (
          <div className="bst-card">
            <h3>Erstattung</h3>
            <div className="bst-kv"><span>An den Käufer zurück ({dayFmt.format(new Date(o.erstattung.erstattetAm))})</span><span className="bst-num">{eur(o.erstattung.brutto)}</span></div>
            <div className="bst-kv"><span>Davon von eBay abgezogen (Rest ist Gebührengutschrift)</span><span className="bst-num">{eur(o.erstattung.netto)}</span></div>
            {o.erstattung.gesamt !== null && <div className="bst-kv"><span>Bestellsumme laut eBay</span><span className="bst-num">{eur(o.erstattung.gesamt)}</span></div>}
            <ErstattungGrundWahl orderRef={o.ref} grund={o.erstattung.grund} offen={o.erstattung.offen} versandt={o.erstattung.versandt} />
            <p className="bst-foot" style={{ marginTop: 8 }}>
              Die Rechnung unten ist schon nach der Erstattung gerechnet: Umsatz, Gebühr und Umsatzsteuer sinken um den erstatteten Betrag. Bei „Karte weg“ bleiben Einkauf und Porto als Verlust stehen,
              bei „Karte wieder da“ zählt der Einkauf nicht. Den Bestand ändert LEC nicht: eine zurückgekommene Karte trägst du in Billbee wieder ein.
              {o.erstattung.zurueckgeholt ? " Die Bestellung war in Billbee storniert und ist nur für diese Rechnung zurückgeholt." : ""}
            </p>
          </div>
        )}

        <div className="bst-card">
          <h3>Positionen</h3>
          {(() => {
            let letzter: string | null | undefined;
            return sortiereNachOrdner(o.items).map((i, n) => {
              const kopfText = ordnerUeberschrift(i);
              const kopf = kopfText !== letzter ? kopfText : null;
              letzter = kopfText;
              const ekText = i.ek !== null ? `EK ${i.ekEstimated ? "ca. " : ""}${eur(i.ek)}` : "EK fehlt";
              const ekHinweis = i.ek === null ? "" : i.ekEstimated ? "Marktwert" : i.ekManual ? "von Hand" : i.ekFifo ? (i.ekFifoGeschaetzt ? "FIFO, geschätzt" : "") : "";
              const reorderLabel = i.reorderedAt ? `bestellt ${dayFmt.format(new Date(i.reorderedAt))}${i.reorderedQty ? ` · ${i.reorderedQty} Stk` : ""}` : null;
              const radarHinweis = i.articleId && !i.reorderedAt ? imRadar.get(i.articleId) : undefined;
              const dbI = i.line ? i.line.revenue - (i.line.ust ?? 0) - i.line.ek : null;
              const dbMarge = i.line && i.line.revenue > 0 ? i.line.profit / i.line.revenue : null;
              const inner = (
                <>
                  {i.hasImage && i.articleId ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img className="bst-thumb" src={`/api/article-image/${encodeURIComponent(i.articleId)}?v=${encodeURIComponent(i.imageVersion)}`} alt="" loading="lazy" />
                  ) : (
                    <span className="bst-thumb" aria-hidden="true" />
                  )}
                  <span>
                    <span className="n">
                      {i.qty > 1 && <span className="bst-menge" aria-label={`${i.qty} Stück`}>{i.qty}×</span>}
                      {i.title}
                    </span>
                    <br />
                    <span className="s">
                      <b>{i.pack ? "3er-Pack" : ordnerNummer(i.ordner) ? `Ordner ${ordnerNummer(i.ordner)}` : "Ordner ?"}</b> · {ekText}
                      {ekHinweis ? ` (${ekHinweis})` : ""}
                      {i.stock !== null ? ` · Bestand ${i.stock}` : ""}
                      {i.verdict && <span className={`bst-pill ${i.verdict.answer === "ja" ? "warn" : i.verdict.answer === "unklar" ? "mkt" : ""}`} style={{ marginLeft: 8 }}>{i.verdict.label}</span>}
                      {radarHinweis && <span className="bst-pill warn" style={{ marginLeft: 6 }}>{radarHinweis === "leer" ? "Renner leer" : "Renner bald leer"}</span>}
                    </span>
                    {i.line && dbI !== null && (
                      <>
                        <br />
                        <span className="s">
                          DB I {eur(dbI)} · <b className={i.line.profit < 0 ? "bst-neg" : undefined}>DB II {eur(i.line.profit)}</b>
                          {dbMarge !== null ? ` (${pct(dbMarge)})` : ""}
                        </span>
                      </>
                    )}
                  </span>
                  <span className="bst-num">{eur(i.qty * i.unitPrice)}</span>
                </>
              );
              return (
                <div key={`${n}-${i.title}`}>
                  {kopf && <div className="bst-ordnerkopf">{kopf}</div>}
                  {i.articleId ? (
                    <Link href={`/sortiment?artikel=${encodeURIComponent(i.articleId)}`} className={i.qty > 1 ? "bst-pos mehr" : "bst-pos"}>
                      {inner}
                    </Link>
                  ) : (
                    <div className={i.qty > 1 ? "bst-pos mehr" : "bst-pos"}>{inner}</div>
                  )}
                  <div className="bst-acts">
                    {i.cmUrl && (
                      <a className="bst-btn" href={i.cmUrl} target="_blank" rel="noopener noreferrer">CM ↗</a>
                    )}
                    {i.articleId && <OrderReorderEditor articleId={i.articleId} reorderedLabel={reorderLabel} />}
                    <OrderEkEditor orderRef={o.ref} title={i.title} current={i.ek} manual={i.ekManual} />
                  </div>
                </div>
              );
            });
          })()}
        </div>

        <div className="bst-card">
          <h3>Rechnung</h3>
          <div className="bst-kv"><span>Verkauf</span><span className="bst-num">{eur(r.revenue)}</span></div>
          {r.shippingIncome > 0 && <div className="bst-kv"><span>Versand vom Käufer</span><span className="bst-num">+ {eur(r.shippingIncome)}</span></div>}
          {r.ust > 0 && <div className="bst-kv"><span title={r.topf === "25a" ? "Differenzbesteuerung: 19/119 auf Verkauf plus Versand minus Einkauf" : undefined}>{r.topf === "25a" ? "Umsatzsteuer auf die Marge (§ 25a)" : r.topf === "gemischt" ? `Umsatzsteuer (${Math.round(REGEL_UST.satz * 100)} % und § 25a auf die Marge)` : `Umsatzsteuer (${Math.round(REGEL_UST.satz * 100)} %)`}</span><span className="bst-num">− {eur(r.ust)}</span></div>}
          <div className="bst-kv"><span>{r.topf === "25a" ? "Einkauf (voll, ohne Vorsteuer)" : r.topf === "gemischt" ? "Einkauf (§ 25a voll, Rest netto)" : `Einkauf${r.ust > 0 ? " (netto)" : ""}`}</span><span className="bst-num">{r.complete ? `− ${eur(r.ek)}` : "offen"}</span></div>
          {r.complete && <div className="bst-kv sub" title={r.ust > 0 ? "Rohertrag (DB I) = Verkauf + Versand − Umsatzsteuer − Einkauf (netto), dieselbe Zahl wie in der Liste" : "Rohertrag (DB I) = Verkauf + Versand − Einkauf"}><span>= Rohertrag (DB I)</span><span className="bst-num">{eur(r.revenue + r.shippingIncome - r.ust - r.ek)}</span></div>}
          <div className="bst-kv"><span>eBay-Gebühr{r.feeKind === "aktion" ? " (Aktion)" : ""}</span><span className="bst-num">− {eur(r.fee)}</span></div>
          {r.adFee > 0 && <div className="bst-kv"><span title={o.adLabel.title}>{o.adLabel.label}</span><span className="bst-num">− {eur(r.adFee)}</span></div>}
          <div className="bst-kv"><span>{r.foreign ? (r.tracked ? "Porto Ausland (Brief + Tracking) + Verpackung" : "Porto Ausland (180er Marke, ohne Tracking) + Verpackung") : r.registered ? "Porto (Einschreiben + Marke) + Verpackung" : "Porto (Standardbrief) + Verpackung"}</span><span className="bst-num">− {eur(r.shippingPackaging)}</span></div>
          {r.buyShipping > 0 && <div className="bst-kv"><span>Einkaufsversand (anteilig)</span><span className="bst-num">− {eur(r.buyShipping)}</span></div>}
          <div className="bst-kv total" title="Deckungsbeitrag (DB II) = Rohertrag − eBay-Gebühr − Anzeigen − Porto und Verpackung − anteiliger Einkaufsversand (direkte Kosten dieser Bestellung)"><span>= Deckungsbeitrag (DB II)</span><span className="bst-num">{r.profit !== null ? eur(r.profit) : "offen"}</span></div>
          {r.topf === "25a" || r.topf === "gemischt" ? <p className="bst-foot" style={{ marginTop: 8 }}>Differenzbesteuerung (§ 25a): Umsatzsteuer nur auf die Marge (Verkauf plus Versand minus Einkauf, 19/119), der Einkauf zählt voll, weil es keine Vorsteuer gibt. Gebühren, Anzeigen und Verpackung zählen netto.{r.topf === "gemischt" ? " Stücke aus dem 19-%-Topf sind voll mit 19 % und mit Einkauf netto gerechnet." : ""}</p> : r.vatRegime === "regel" && <p className="bst-foot" style={{ marginTop: 8 }}>Gebühren netto, Vorsteuer verrechnet: ab 2027 zahlst du auf jede Bestellung (auch auf den Versand vom Käufer) Umsatzsteuer; eBay-Gebühren, Anzeigen und Verpackung zählen ohne Umsatzsteuer, vom Einkauf nur der Teil mit Rechnung ohne Vorsteuer. Die Marge bezieht sich auf den Umsatz nach Umsatzsteuer.</p>}
          <p className="bst-foot" style={{ marginTop: 8 }}>Gebühren, Porto und Verpackung sind nach dem Kostenmodell geschätzt, nicht die echten Beträge dieser Bestellung. In den Positionen sind sie nach Umsatzanteil verteilt (abzüglich Versand vom Käufer), die Deckungsbeiträge der Positionen ergeben zusammen den Deckungsbeitrag hier. Er zieht nur die direkten Kosten dieser Bestellung ab; Fixkosten (Shop-Abo, Billbee, Lexoffice …) zieht erst der kalkulatorische Gewinn (DB III) in der Bestellliste ab. Die Rohmarge einer Position rechnet nur Verkauf minus Einkauf.</p>
        </div>
      </div>
    </AppShell>
  );
}
