import Link from "next/link";
import { AppShell } from "@/components/shell/AppShell";
import "@/components/orders/bestellungen.css";
import { prisma } from "@/lib/db/client";
import { dayKey, dayLabel, startOfBerlinDay } from "@/lib/orders/days";
import { ORDER_WINDOW_MAX } from "@/lib/orders/filter";
import { ordnerUeberschrift } from "@/lib/orders/ordnerSort";
import { bauePickliste, imZeitraum, parseTag } from "@/lib/orders/pickliste";
import { loadOrderRange } from "@/lib/orders/view";
import { PickHaken } from "@/components/orders/PickHaken";

export const dynamic = "force-dynamic";

const zeitFmt = new Intl.DateTimeFormat("de-DE", { weekday: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });
const tagFmt = new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" });

function tageZurueck(key: string, n: number): string {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const now = new Date();
  const heute = dayKey(now.toISOString());
  // Ohne Angabe „Gestern + heute“ (Chris packt morgens die Bestellungen vom Vortag; „Heute“ allein war morgens meist leer).
  const ohneAngabe = !parseTag(sp.bis) && !parseTag(sp.von);
  let bis = parseTag(sp.bis) ?? heute;
  let von = parseTag(sp.von) ?? (ohneAngabe ? tageZurueck(heute, 1) : bis);
  if (von > bis) [von, bis] = [bis, von];
  const zurueck = Math.round((Date.parse(`${heute}T12:00:00Z`) - Date.parse(`${von}T12:00:00Z`)) / 86_400_000);
  const zuAlt = zurueck > ORDER_WINDOW_MAX;
  // Nur den gewählten Zeitraum lesen und rechnen (früher alles von „von“ bis heute).
  const bisEnde = startOfBerlinDay(tageZurueck(bis, -1));
  const { orders: alle } = zuAlt ? { orders: [] } : await loadOrderRange(prisma, startOfBerlinDay(von), bisEnde, now);
  const orders = zuAlt ? [] : imZeitraum(alle, von, bis);
  const zeilen = bauePickliste(orders);
  const stueck = zeilen.reduce((s, z) => s + z.qty, 0);
  const q = (v: string, b: string) => `/bestellungen/pickliste?von=${v}&bis=${b}`;
  const gestern = tageZurueck(heute, 1);
  const kurz = [
    { label: "Heute", von: heute, bis: heute },
    { label: "Gestern", von: gestern, bis: gestern },
    { label: "Gestern + heute", von: gestern, bis: heute },
    { label: "Letzte 3 Tage", von: tageZurueck(heute, 2), bis: heute },
  ];
  const titel = von === bis ? dayLabel(von, now) : `${dayLabel(von, now)} bis ${dayLabel(bis, now)}`;
  let letzter: string | null = null;
  return (
    <AppShell title="Pickliste" subtitle={<Link href="/bestellungen">← alle Bestellungen</Link>}>
      <div className="bst">
        <div className="bst-card">
          <h3>Zeitraum</h3>
          <div className="bst-row" style={{ gap: 8, flexWrap: "wrap" }}>
            {kurz.map((k) => (
              <Link key={k.label} className={`bst-btn${k.von === von && k.bis === bis ? " pri" : ""}`} href={q(k.von, k.bis)}>{k.label}</Link>
            ))}
          </div>
          <form method="get" className="bst-row" style={{ gap: 8, flexWrap: "wrap", marginTop: 10 }}>
            <label>von <input type="date" name="von" defaultValue={von} max={heute} /></label>
            <label>bis <input type="date" name="bis" defaultValue={bis} max={heute} /></label>
            <button type="submit" className="bst-btn">Anzeigen</button>
          </form>
          <p className="bst-sub" style={{ marginTop: 8 }}>
            {titel} ({tagFmt.format(new Date(`${von}T12:00:00Z`))}{von !== bis ? ` bis ${tagFmt.format(new Date(`${bis}T12:00:00Z`))}` : ""}) · {orders.length} {orders.length === 1 ? "Bestellung" : "Bestellungen"} · {stueck} Stück · {zeilen.length} verschiedene Karten.
            Gleiche Karten sind zusammengezählt, die Reihenfolge ist wie auf der Bestellseite (Ordner 1 bis 5, dann 3er-Packs). Privatverkäufe stehen nicht drin.
          </p>
        </div>
        <div className="bst-card">
          <h3>Karten holen</h3>
          {zuAlt && <p className="bst-sub">Dieser Zeitraum liegt weiter als {ORDER_WINDOW_MAX} Tage zurück.</p>}
          {!zuAlt && zeilen.length === 0 && <p className="bst-sub">Keine Bestellung in diesem Zeitraum.</p>}
          {zeilen.map((z, n) => {
            const kopfText = ordnerUeberschrift(z);
            const kopf = kopfText !== letzter ? kopfText : null;
            letzter = kopfText;
            return (
              <div key={`${n}-${z.title}`}>
                {kopf && <div className="bst-ordnerkopf">{kopf}</div>}
                <div className={z.qty > 1 ? "bst-pos mehr" : "bst-pos"}>
                  {z.hasImage && z.articleId ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img className="bst-thumb" src={`/api/article-image/${encodeURIComponent(z.articleId)}?v=${encodeURIComponent(z.imageVersion)}`} alt="" loading="lazy" />
                  ) : (
                    <span className="bst-thumb" aria-hidden="true" />
                  )}
                  <span>
                    <span className="n">
                      <span className="bst-menge" aria-label={`${z.qty} Stück`}>{z.qty}×</span>
                      {z.title}
                    </span>
                    <br />
                    <span className="s">
                      {z.von.map((v, k) => (
                        <span key={v.orderId}>
                          {k > 0 ? " · " : ""}
                          <Link href={`/bestellungen/${v.orderId}`}>{zeitFmt.format(new Date(v.placedAt))}</Link>
                          {z.von.length > 1 || v.qty > 1 ? ` (${v.qty}×)` : ""}
                        </span>
                      ))}
                    </span>
                  </span>
                  <PickHaken id={`${von}|${bis}|${z.articleId ?? z.title}`} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}
