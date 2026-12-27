import Link from "next/link";
import { Erklaerung } from "@/components/shell/Erklaerung";
import { AppShell } from "@/components/shell/AppShell";
import { AdsTable, type AdsRowView } from "@/components/ads/AdsTable";
import { HonestyActions } from "@/components/ads/HonestyActions";
import { AdsSyncActions } from "@/components/ads/AdsSyncActions";
import { TrafficCard } from "@/components/ads/TrafficCard";
import { isEbayConnected, loadAdsSync, loadCsvComparison } from "@/lib/ebay/adsSync";
import "@/components/orders/bestellungen.css";
import "@/components/tax/tax.css";
import "@/components/ads/ads.css";
import { prisma } from "@/lib/db/client";
import { loadAdsPage } from "@/lib/ads/load";
import { REGELWERK_AB } from "@/lib/ads/regelwerk";
import { dayKey } from "@/lib/orders/days";
import { eur } from "@/lib/orders/view";
import { listExperiments } from "@/lib/experiments/store";
import { wirkungJe30Tage, wirkungSumme } from "@/lib/ads/wirkung";
import { HONESTY_COUNT, HONESTY_KIND, HONESTY_RATE_A, HONESTY_RECOMMENDED_FROM, HONESTY_WEEKS, honestyRecommended } from "@/lib/experiments/honesty";

export const dynamic = "force-dynamic";

const dmy = (d: Date) => {
  const k = dayKey(d.toISOString());
  return `${k.slice(8, 10)}.${k.slice(5, 7)}.${k.slice(2, 4)}`;
};
const num = (n: number, d = 1) => n.toLocaleString("de-DE", { minimumFractionDigits: d, maximumFractionDigits: d });
const pctOf = (n: number | null) => (n === null ? "–" : `${num(n * 100, 1)} %`);

export default async function Page() {
  const now = new Date();
  const [data, experiments, sync, connected] = await Promise.all([loadAdsPage(prisma, now), listExperiments(prisma, HONESTY_KIND), loadAdsSync(prisma), isEbayConnected(prisma, now)]);
  const csvCompare = await loadCsvComparison(prisma, sync);
  const running = experiments.find((e) => e.status === "laufend");
  const lastDone = experiments.find((e) => e.status === "beendet");
  const shown = running ?? lastDone ?? null;
  const rows: AdsRowView[] = data.rows.map((r) => ({
    articleId: r.articleId, name: r.name, itemId: r.itemId, price: r.price, stock: r.stock, db: r.db, cap: r.cap, rate: r.rate, source: r.rateSource,
    action: r.action, newRate: r.newRate, reason: r.reason, sold: r.sold, impressions: r.impressions, wirkung: wirkungJe30Tage(r),
  }));
  const wirkung = wirkungSumme(data.rows);

  return (
    <AppShell title="Anzeigen" subtitle="Anzeigensatz je Angebot in Schritten von einem Punkt: so niedrig wie möglich, ohne Verkäufe zu verlieren">
      <div className="bst ads">
        <p className="bst-sub">
          <Link href="/anzeigen/wochen">Wochen-Tracking ansehen</Link>: Satz, Impressions, Verkäufe und geänderte Artikel je Woche mit automatischer Auswertung.
        </p>
        <section className="bst-card">
          <h3>Automatischer Abruf der Zahlen</h3>
          <p className="bst-sub">
            {connected
              ? `Mit eBay verbunden: LEC holt die Anzeigenzahlen alle 14 Tage selbst (die letzten 14 Tage, Ende gestern). Der Kampagnenbericht zum Hochladen bleibt als Rückfall.${sync.lastOkAt ? ` Letzter Abruf: ${dmy(new Date(sync.lastOkAt))}${sync.periodStart && sync.periodEnd ? ` (Zeitraum ${dmy(new Date(sync.periodStart))} bis ${dmy(new Date(sync.periodEnd))})` : ""}.` : " Noch kein Abruf."}`
              : "Noch nicht mit eBay verbunden (Einstellungen, eBay-Schnittstelle). Bis dahin den Kampagnenbericht von Hand einlesen."}
          </p>
          {sync.lastError && <div className="bst-note">Letzter Abruf fehlgeschlagen: {sync.lastError}</div>}
          <AdsSyncActions connected={connected} />
          {csvCompare && (
            <>
              <p className="bst-sub">Gegenüberstellung mit dem CSV-Bericht für denselben Zeitraum (eingelesen am {dmy(new Date(csvCompare.importedAt))}). Test T3 gilt als bestanden, wenn die Zahlen zusammenpassen.</p>
              <div className="tax-scroll">
                <table className="tax-table">
                  <thead>
                    <tr><th>Kennzahl</th><th className="num">eBay-Abruf</th><th className="num">CSV</th><th className="num">Abweichung</th></tr>
                  </thead>
                  <tbody>
                    {csvCompare.lines.map((l) => (
                      <tr key={l.label}>
                        <td>{l.label}</td>
                        <td className="num">{num(l.api, l.label.includes("umsatz") || l.label.includes("gebühr") ? 2 : 0)}</td>
                        <td className="num">{num(l.csv, l.label.includes("umsatz") || l.label.includes("gebühr") ? 2 : 0)}</td>
                        <td className="num">{l.diffPct === null ? "–" : `${l.diffPct >= 0 ? "+" : "−"}${num(Math.abs(l.diffPct), 1)} %`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>

        <section className="bst-card">
          <h3>Berichte im Verlauf</h3>
          {data.reports.length === 0 ? (
            <p className="bst-sub">Noch kein Kampagnenbericht gespeichert. Den Bericht unten bei „Kampagnenbericht“ einlesen (auch ein Kurzbericht über zwei Wochen zählt), dann erscheint hier der Verlauf.</p>
          ) : (
            <div className="tax-scroll">
              <table className="tax-table">
                <thead>
                  <tr><th>Zeitraum</th><th className="num">Anzeigenumsatz</th><th className="num">Gebühr</th><th className="num">Gemessener Satz</th><th className="num">Anteil Anzeigenverkäufe</th><th className="num">Impressionen Anzeige</th><th className="num">Impressionen organisch</th><th className="num">Anzeigenverkäufe/Tag</th><th className="num">Premium</th><th className="num">Extern</th></tr>
                </thead>
                <tbody>
                  {data.reports.map((r) => (
                    <tr key={r.id}>
                      <td>{dmy(r.periodStart)} bis {dmy(r.periodEnd)} <span className="bst-sub">({r.days} Tage)</span></td>
                      <td className="num">{eur(r.adRevenue)}</td>
                      <td className="num">{eur(r.adFees)}</td>
                      <td className="num">{r.measuredAdRate === null ? "–" : pctOf(r.measuredAdRate)}</td>
                      <td className="num">{pctOf(r.adShare)}</td>
                      <td className="num">{r.adImpressions.toLocaleString("de-DE")}</td>
                      <td className="num">{r.organicImpressions.toLocaleString("de-DE")}</td>
                      <td className="num">{num(r.adTempo, 2)}</td>
                      <td className="num" title={r.other ? `Verkaufsbericht ${dmy(r.other.from)} bis ${dmy(r.other.to)}` : "kein Verkaufsbericht für diesen Zeitraum"}>{r.other ? eur(r.other.premium) : "–"}</td>
                      <td className="num" title={r.other ? `Verkaufsbericht ${dmy(r.other.from)} bis ${dmy(r.other.to)}` : "kein Verkaufsbericht für diesen Zeitraum"}>{r.other ? eur(r.other.external) : "–"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Erklaerung>
            Ziel seit der Regelbesteuerung (Chris, 27.12.2026) ist der Nettoumsatz in Euro (was nach Umsatzsteuer, Gebühren, Anzeigen, Porto und Einkauf übrig bleibt), je mehr, desto besser (Wochenzeile auf „Heute“). Den ROAS nicht als Ziel lesen: bei Basis-Anzeigen ist er nur 100 ÷ Satz. Aussagekräftig ist das Tempo bei sinkendem Satz. Premium-Anzeigen (je Klick) lohnten fast nie, externe Anzeigen mal so, mal so: ihre Kosten stehen hier nur zum Mitverfolgen und kommen aus dem Verkaufsbericht (Zeitraum kann vom Kampagnenbericht abweichen).
          </Erklaerung>
        </section>

        <section className="bst-card">
          <h3>Satz je Angebot</h3>
          <p className="bst-sub">
            Basis-Anzeigen kosten nur beim Verkauf, nicht je Klick: kein Angebot wird aus der Werbung genommen. Der Satz geht in Schritten von einem bis zwei Punkten, höchstens 15 %, mindestens 2 %.
            Obergrenze je Angebot: die Gebühr (Satz × Bruttopreis) darf höchstens 35 % des Gewinns (DB II vor Anzeigen, nach Umsatzsteuer) auffressen. Neue Sätze werden frühestens 14 Tage nach der letzten Änderung bewertet,
            und nur mit einem Bericht, der nach der Änderung beginnt.
          </p>
          <div className="bst-note">
            {data.today >= REGELWERK_AB
              ? <>Seit dem {REGELWERK_AB.slice(8, 10)}.{REGELWERK_AB.slice(5, 7)}.{REGELWERK_AB.slice(0, 4)} gilt das Regelwerk „Traffic gegen Ersparnis“: Zielspanne nach organischem Verkaufsanteil, Schritte von 1 bis 2 Punkten, nur montags in Runden, Bewertung nach 2 Wochen in Euro. Vorschläge, Bewertung und Bilanz stehen im <Link href="/anzeigen/wochen">Wochenbericht</Link>.</>
              : <>Ab dem {REGELWERK_AB.slice(8, 10)}.{REGELWERK_AB.slice(5, 7)}.{REGELWERK_AB.slice(0, 4)} gilt das Regelwerk „Traffic gegen Ersparnis“ (Vorschau im <Link href="/anzeigen/wochen">Wochenbericht</Link>); bis dahin die Schritt-Regel von einem Punkt.</>}
          </div>
          <div className="bst-note">
            Export für den Seller Hub: Die CSV (<code>Artikelnummer;Anzeigensatz</code>) funktioniert nur mit einer Kampagne mit Satz je Angebot (nicht dynamisch). Das Spaltenformat ist einmal gegen die Vorlage im Seller Hub zu prüfen, bevor die erste Datei hochgeladen wird.
          </div>
          {!data.hasReports ? (
            <p className="bst-sub">Ohne gespeicherten Kampagnenbericht gibt es keine Vorschläge. Bericht unten einlesen.</p>
          ) : (
            <>
              {wirkung.mitVorschlag > 0 && (
                <p className="bst-sub">
                  Alle {wirkung.mitVorschlag} Vorschläge zusammen: Anzeigengebühr {wirkung.gebuehrDelta > 0 ? "+" : wirkung.gebuehrDelta < 0 ? "−" : ""}{eur(Math.abs(wirkung.gebuehrDelta))} je 30 Tage
                  {wirkung.mitZahl < wirkung.mitVorschlag ? ` (für ${wirkung.mitZahl} von ${wirkung.mitVorschlag} mit Anzeigenumsatz im Bericht)` : ""}.
                  {wirkung.schnittJetzt !== null && wirkung.schnittDanach !== null && <> Umsatzgewichteter Durchschnittssatz: {num(wirkung.schnittJetzt, 2)} % heute, {num(wirkung.schnittDanach, 2)} % nach Übernahme (Ziel: ein bis zwei Punkte weniger).</>}
                </p>
              )}
              <AdsTable rows={rows} />
            </>
          )}
        </section>

        <section className="bst-card">
          <h3>Ehrlichkeitsprobe</h3>
          <p className="bst-sub">
            Bringen die Anzeigen etwas, oder kaufen die Leute die Renner sowieso? {HONESTY_COUNT} Renner (die meistverkauften Artikel der letzten 90 Tage mit Bestand und aktivem Angebot) werden per Los in zwei Gruppen geteilt:
            Gruppe A läuft {HONESTY_WEEKS} Wochen mit {HONESTY_RATE_A} %, Gruppe B normal. Danach geht A auf den alten Satz zurück. LEC vergleicht Stück, Umsatz und DB je Tag mit der anderen Gruppe und mit den {HONESTY_WEEKS} Wochen davor (Auswertung auf der Seite Tests).
            Während des Tests fasst die Schritt-Regel diese Angebote nicht an.
          </p>
          {!honestyRecommended(data.today) && !running && (
            <div className="bst-note">Empfohlen ab {dmy(new Date(`${HONESTY_RECOMMENDED_FROM}T12:00:00Z`))}: Der Januar ist durch die Preisrunde gestört, die Zahlen davor und danach wären nicht vergleichbar.</div>
          )}
          <HonestyActions running={!!running} id={running?.id} recommended={honestyRecommended(data.today)} />
          {shown && (
            <p className="bst-sub">
              {shown.status === "laufend" ? "Läuft" : "Beendet"}: {dmy(shown.startedAt)} bis {dmy(shown.endsAt)} · Gruppe A {shown.groupA.length} Karten, Gruppe B {shown.groupB.length} Karten.{" "}
              Die Auswertung (Stück, Umsatz, DB je Tag, Belastbarkeit) steht auf der Seite <Link href={`/tests#${shown.id}`}>Tests</Link>.
            </p>
          )}
        </section>

        {/* Seit dem täglichen API-Abruf nur noch Rückfall, falls die Schnittstelle ausfällt (Review 13.12.2026). */}
        <details className="bst-card">
          <summary style={{ cursor: "pointer", fontWeight: 700 }}>Kampagnenbericht von Hand einlesen (nur falls der automatische Abruf ausfällt)</summary>
          <TrafficCard />
        </details>
      </div>
    </AppShell>
  );
}
