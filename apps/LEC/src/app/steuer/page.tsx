import Link from "next/link";
import { AppShell } from "@/components/shell/AppShell";
import { DeleteVoucher, FiledButton, VoucherForm } from "@/components/tax/TaxActions";
import { TaxDueBanner } from "@/components/tax/TaxDueBanner";
import "@/components/orders/bestellungen.css";
import "@/components/tax/tax.css";
import { prisma } from "@/lib/db/client";
import { dayKey } from "@/lib/orders/days";
import { eur } from "@/lib/orders/view";
import { dueDay, EU_THRESHOLD, nextQuarter, parseQuarter, prevQuarter, projectQuarter, projectQuarterMuster, RUECKLAGE_SATZ, sollRuecklage, quarterKey, quarterLabel, quarterRange, REGEL_START, VOUCHER_KINDS } from "@/lib/tax/quarter";
import { loadForecast } from "@/lib/forecast/store";
import { buildModel } from "@/lib/forecast/model";
import { ustLiquiditaet, zahlplanAb } from "@/lib/tax/zahlung";
import { currentQuarter, euYearGross, loadBelegquote, loadDifferenzJahr, loadFiled, loadQuarterTax } from "@/lib/tax/load";
import { annahmeHinweis, BELEGQUOTE, euroProPunkt } from "@/lib/tax/belegquote";

export const dynamic = "force-dynamic";

const dmy = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}`;
const MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const kindLabel = (k: string) => VOUCHER_KINDS.find((v) => v.kind === k)?.label ?? k;

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const now = new Date();
  const today = dayKey(now.toISOString());
  const id = parseQuarter(typeof sp.q === "string" ? sp.q : null) ?? currentQuarter(now);
  const { from, to } = quarterRange(id);
  const [t, filed, vouchers, euYear, quote] = await Promise.all([
    loadQuarterTax(prisma, id),
    loadFiled(prisma),
    prisma.taxVoucher.findMany({ where: { day: { gte: from, lte: to } }, orderBy: [{ day: "desc" }, { createdAt: "desc" }] }),
    euYearGross(prisma, id.year),
    loadBelegquote(prisma, id.year),
  ]);
  const quoteMonths = quote.rows.filter((r) => r.quote !== null);
  const quoteHint = annahmeHinweis(quote.rows);
  const proPunkt = euroProPunkt(quote.wareneinkaufVorjahr);
  // Forecast laden: Monatsmuster für die Hochrechnung und Zahlplan der nächsten Quartale (gleiche Rechnung wie im Forecast-Reiter).
  const fc = await loadForecast(prisma).catch(() => null);
  const model = fc ? buildModel(fc.euer, fc.settings, fc.adjustments, fc.faktoren, now) : null;
  const regel = fc?.ustRegel ?? { modus: "quartal" as const, dfv: false };
  const liq = model ? ustLiquiditaet({ 2026: model.rows[2026].map((r) => r.Zl), 2027: model.rows[2027].map((r) => r.Zl), 2028: model.rows[2028].map((r) => r.Zl) }, regel) : null;
  const plan = liq ? zahlplanAb(today, liq, regel, 4) : [];
  const rowsOfYear = model ? model.rows[id.year as 2026 | 2027 | 2028] : undefined;
  const monthU = rowsOfYear ? rowsOfYear.slice((id.q - 1) * 3, id.q * 3).map((r) => r.U) : [];
  // Schattenrechnung Differenzbesteuerung (nur Anzeige): Wareneinkauf aus dem Forecast ersetzt Monate ohne EÜR-Eintrag.
  const forecastWare = rowsOfYear ? rowsOfYear.map((r) => r.WE) : [];
  const diff = await loadDifferenzJahr(prisma, id.year, forecastWare, fc?.settings.vstWE ?? 50, (qt) => {
    const mu = rowsOfYear ? rowsOfYear.slice((qt.id.q - 1) * 3, qt.id.q * 3).map((r) => r.U) : [];
    return (projectQuarterMuster(qt, today, mu) ?? projectQuarter(qt, today))?.factor ?? 1;
  });
  const key = quarterKey(id);
  const due = dueDay(id, regel.dfv);
  const linear = projectQuarter(t, today);
  const muster = projectQuarterMuster(t, today, monthU);
  const proj = muster ?? linear;
  const soll = sollRuecklage(t.gross);
  const ended = today > to;
  const filedOn = filed[key];

  return (
    <AppShell title="Steuer" subtitle="Umsatzsteuer je Quartal: was sich ansammelt, welche Vorsteuer zurückkommt, was ans Finanzamt geht">
      <div className="bst tax">
        <TaxDueBanner />
        <nav className="tax-nav" aria-label="Quartal wählen">
          <Link className="bst-btn" href={`/steuer?q=${quarterKey(prevQuarter(id))}`}>‹</Link>
          <b>{quarterLabel(id)}</b>
          <Link className="bst-btn" href={`/steuer?q=${quarterKey(nextQuarter(id))}`}>›</Link>
          <span className="bst-sub">{dmy(from)} bis {dmy(to)} · Voranmeldung fällig bis {dmy(due)}</span>
        </nav>

        {!t.regel && (
          <div className="bst-note">
            Probelauf: Bis 31.12.2026 bist du Kleinunternehmer, es fällt keine Umsatzsteuer an. Die Zahlen zeigen, was in diesem Quartal mit 19 % angefallen wäre. Ab {dmy(REGEL_START)} gilt es.
          </div>
        )}

        <section className="bst-card">
          <h3>Zahllast {quarterLabel(id)}{proj ? " bis heute" : ""}</h3>
          <div className="bst-daysum bst-four">
            <div title="19/119 aus Umsatz inklusive Käufer-Versand, dazu 19 % auf Entnahmen."><span>Umsatzsteuer</span><b>{eur(t.ust)}</b><small className="bst-perday">aus {t.gross.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} € Umsatz · {t.orders} Bestellungen</small></div>
            <div title="Steuer aus Eingangsrechnungen (Displays, Händler, eBay, Verpackung)."><span>Vorsteuer</span><b>{eur(t.kz66)}</b></div>
            <div title="Umsatzsteuer minus Vorsteuer: das geht ans Finanzamt."><span>Zahllast</span><b className={t.zahllast < 0 ? "neg" : undefined}>{eur(t.zahllast)}</b>{t.gross > 0 && <small className="bst-perday">{((t.zahllast / t.gross) * 100).toFixed(1).replace(".", ",")} % vom Umsatz</small>}</div>
            <div title="Lineare Hochrechnung der Zahllast aufs ganze Quartal: so viel zurücklegen."><span>{proj ? "Rücklage fürs Quartal" : "Rücklage"}</span><b>{eur(proj ? proj.zahllast : t.zahllast)}</b>{proj && <small className="bst-perday">hochgerechnet</small>}</div>
          </div>
          <div className="tax-kz">
            <div><span>Kz 81</span> Umsätze 19 %, Bemessungsgrundlage (volle Euro) <b>{t.kz81.toLocaleString("de-DE")} €</b> · Steuer <b>{eur(t.ust)}</b>{t.entnahmeBase > 0 && <> · darin Entnahmen {eur(t.entnahmeBase)}</>}</div>
            <div><span>Kz 66</span> Vorsteuer aus Rechnungen <b>{eur(t.kz66)}</b></div>
            <div><span>Kz 83</span> Vorauszahlung <b>{eur(t.zahllast)}</b></div>
          </div>
          {t.regel && ended && (
            <div className="tax-filed">
              {filedOn ? <span className="bst-pill good">abgegeben am {dmy(filedOn)}</span> : <span className={`bst-pill ${today > due ? "crit" : "warn"}`}>noch nicht abgegeben · fällig {dmy(due)}</span>}
              <FiledButton quarter={key} filed={!!filedOn} />
            </div>
          )}
          <div className="tax-kz">
            <div><span>Soll-Rücklage</span> {Math.round(RUECKLAGE_SATZ * 100)} % vom Bruttoumsatz seit Quartalsbeginn <b>{eur(soll)}</b></div>
            {proj && <div><span>Hochrechnung</span> Zahllast fürs ganze Quartal {muster ? "nach dem Monatsmuster des Forecasts" : "linear nach Tagen"} <b>{eur(proj.zahllast)}</b>{muster && linear && <> · linear {eur(linear.zahllast)}</>} · Soll-Rücklage {proj.zahllast - soll > 0.5 ? "reicht nicht, es fehlen" : "reicht, Puffer"} <b>{eur(Math.abs(proj.zahllast - soll))}</b></div>}
            <div><span>Frist</span> {quarterLabel(id)}: fällig bis <b>{dmy(due)}</b>{regel.dfv ? " (mit Dauerfristverlängerung)" : " (ohne Dauerfristverlängerung)"}{regel.modus === "monat" ? " · Forecast rechnet mit monatlicher Voranmeldung" : ""} · Einstellung im <Link href="/forecast">Forecast</Link></div>
          </div>
          <p className="bst-foot">Lexware Office erstellt die Voranmeldung aus deinen Buchungen. LEC ist die Kontrolle daneben und zeigt die Rücklage schon während des Quartals. Weichen die Zahlen ab, fehlt meist ein Beleg auf einer der beiden Seiten.</p>
        </section>

        <section className="bst-card">
          <h3>Zahlplan der nächsten Zahlungen</h3>
          {plan.length === 0 ? <p className="bst-sub">Keine anstehenden Zahlungen im Forecast.</p> : (
            <div className="tax-scroll"><table className="tax-table">
              <thead><tr><th>Voranmeldung</th><th>Fällig am</th><th className="num">Geschätzt (Forecast)</th></tr></thead>
              <tbody>{plan.map((p) => <tr key={p.key}><td>{p.label}</td><td>{dmy(p.due)}</td><td className="num">{eur(p.betrag)}</td></tr>)}</tbody>
            </table></div>
          )}
          <p className="bst-foot">Betrag aus der Zahllast des Forecasts, im Fälligkeitsmonat gebucht. Voranmeldung {regel.modus === "quartal" ? "vierteljährlich" : "monatlich"}, {regel.dfv ? "mit" : "ohne"} Dauerfristverlängerung (Einstellung im Forecast-Reiter).</p>
        </section>

        <section className="bst-card">
          <h3>Monate</h3>
          <div className="tax-scroll"><table className="tax-table">
            <thead><tr><th>Monat</th><th className="num">Bestellungen</th><th className="num">Umsatz</th><th className="num">Umsatzsteuer</th><th className="num">Vorsteuer</th><th className="num">Zahllast</th></tr></thead>
            <tbody>
              {t.months.map((m) => (
                <tr key={m.month}>
                  <td>{MONTHS[Number(m.month.slice(5, 7)) - 1]}</td>
                  <td className="num">{m.orders}</td>
                  <td className="num">{eur(m.gross)}</td>
                  <td className="num">{eur(m.ust)}</td>
                  <td className="num">{eur(m.vorsteuer)}{m.ebayEstimated && <span className="tax-est" title="eBay-Gebühren aus den Bestellungen geschätzt; mit der eBay-Monatsrechnung als Beleg wird es genau."> *</span>}</td>
                  <td className="num">{eur(m.ust - m.vorsteuer)}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </section>

        <section className="bst-card">
          <h3>Vorsteuer nach Herkunft</h3>
          {t.vorsteuer.length === 0 ? <p className="bst-sub">Noch keine Vorsteuer in diesem Quartal.</p> : t.vorsteuer.map((v) => (
            <div key={v.kind} className="bst-kv"><span>{v.label}</span><b className="bst-num">{eur(v.amount)}</b></div>
          ))}
          <p className="bst-foot">Vorsteuer gibt es nur mit Rechnung, auf der die Umsatzsteuer ausgewiesen ist (bis 250 € reicht eine Kleinbetragsrechnung mit Steuersatz). Käufe von Privatleuten, Kleinunternehmern und differenzbesteuerten Händlern bringen keine. Faustregel beim Einkauf: Händler lohnt sich, solange sein Preis höchstens Privatpreis × 1,19 ist.</p>
        </section>

        <section className="bst-card">
          <h3>Belegquote {id.year}</h3>
          <p className="bst-sub">Anteil des Wareneinkaufs, für den du eine Rechnung mit ausgewiesener Umsatzsteuer hast (Belege „Händlerkarten“ gegen den Wareneinkauf der EÜR). Ziel: mindestens {Math.round(BELEGQUOTE.ziel * 100)} %.</p>
          {id.year < 2027 ? <p className="bst-sub">Die Belegquote zählt ab 2027, vorher gibt es keine Vorsteuer.</p> : (
            <div className="tax-scroll"><table className="tax-table">
              <thead><tr><th>Monat</th><th className="num">Händlerbelege</th><th className="num">Wareneinkauf</th><th className="num">Belegquote</th></tr></thead>
              <tbody>
                {quote.rows.map((r) => (
                  <tr key={r.month}>
                    <td>{MONTHS[Number(r.month.slice(5, 7)) - 1]}</td>
                    <td className="num">{eur(r.haendler)}</td>
                    <td className="num">{r.wareneinkauf !== null ? eur(r.wareneinkauf) : "–"}</td>
                    <td className="num">{r.quote !== null ? <span className={`bst-pill ${r.tone}`}>{Math.round(r.quote * 100)} %</span> : "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          )}
          {id.year >= 2027 && quoteMonths.length === 0 && <p className="bst-sub">Noch kein Monat mit Wareneinkauf in der EÜR.</p>}
          {proPunkt > 0 && <p className="bst-foot">Jeder Punkt mehr Belegquote senkt die Zahllast um etwa {eur(proPunkt)} im Jahr (Wareneinkauf des Vorjahres × 19/119 × 1 %).</p>}
          {quoteHint && <div className="bst-note">{quoteHint.text} Die Kalkulation ändert sich nicht von selbst; der Wert steht in <code>src/lib/tax/regime.ts</code> (<code>ekMitRechnung</code>).</div>}
        </section>

        <section className="bst-card">
          <h3>Belege {quarterLabel(id)}</h3>
          <VoucherForm />
          {vouchers.length > 0 && (
            <div className="tax-scroll"><table className="tax-table">
              <thead><tr><th>Datum</th><th>Art</th><th>Lieferant / Notiz</th><th className="num">Betrag</th><th className="num">Satz</th><th className="num">Steuer</th><th></th></tr></thead>
              <tbody>
                {vouchers.map((v) => {
                  const tax = v.kind === "entnahme" ? v.amount * (v.rate / 100) : (v.amount * (v.rate / 100)) / (1 + v.rate / 100);
                  return (
                    <tr key={v.id}>
                      <td>{dmy(v.day)}</td>
                      <td>{kindLabel(v.kind)}</td>
                      <td>{v.supplier ?? ""}</td>
                      <td className="num">{eur(v.amount)}{v.kind === "entnahme" ? " netto" : ""}</td>
                      <td className="num">{v.rate} %</td>
                      <td className="num">{v.kind === "entnahme" ? "+" : "−"}{eur(tax)}</td>
                      <td><DeleteVoucher id={v.id} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table></div>
          )}
        </section>

        <section className="bst-card">
          <h3>Vergleich: Differenzbesteuerung (nur Rechnung, nicht gebucht) {id.year}</h3>
          {diff.mitDaten === 0 ? <p className="bst-sub">Für {id.year} liegen noch keine Umsätze oder Wareneinkäufe vor.</p> : (
            <div className="tax-scroll"><table className="tax-table">
              <thead><tr><th>Quartal</th><th className="num">Echte Zahllast{id.year < 2027 ? " (Probelauf)" : ""}</th><th className="num">Mit Differenzbesteuerung (Schätzung)</th><th className="num">Unterschied</th><th className="num">Belegquote</th></tr></thead>
              <tbody>
                {diff.quartale.filter((d) => d.hatDaten).map((d) => (
                  <tr key={quarterKey(d.id)}>
                    <td>{quarterLabel(d.id)}{d.faktor !== 1 ? " (hochgerechnet)" : ""}</td>
                    <td className="num">{eur(d.echtHoch)}</td>
                    <td className="num">{eur(d.schattenHoch)}</td>
                    <td className={`num${d.schattenHoch - d.echtHoch < 0 ? " neg" : ""}`}>{d.schattenHoch - d.echtHoch > 0 ? "+" : ""}{eur(Math.round((d.schattenHoch - d.echtHoch) * 100) / 100)}</td>
                    <td className="num" title={d.qQuelle === "belege" ? "Händler- und Display-Belege gegen den Wareneinkauf der EÜR" : "Annahme aus dem Forecast, es liegen noch keine Wareneinkäufe der EÜR vor"}>{Math.round(d.schatten.q * 100)} %{d.qQuelle === "annahme" ? " (Annahme)" : ""}</td>
                  </tr>
                ))}
                <tr>
                  <td><b>Summe {id.year}</b></td>
                  <td className="num"><b>{eur(diff.echtSumme)}</b></td>
                  <td className="num"><b>{eur(diff.schattenSumme)}</b></td>
                  <td className={`num${diff.unterschied < 0 ? " neg" : ""}`}><b>{diff.unterschied > 0 ? "+" : ""}{eur(diff.unterschied)}</b></td>
                  <td />
                </tr>
              </tbody>
            </table></div>
          )}
          <p className="bst-foot">
            Schätzung: Was die Zahllast mit Differenzbesteuerung (§ 25a UStG, Gesamtdifferenz) gewesen wäre. Minus beim Unterschied heißt: günstiger als die Regelbesteuerung. Entscheidung zur Wiedervorlage am 14.06.2027.
            Annahmen: Ware mit USt-Rechnung (Belegquote) bleibt regulär besteuert, der Rest des Einkaufs (Privat, Kleinunternehmer) wird als Differenz je Quartal gerechnet, negative Differenzen verfallen; die Verkäufe verteilen sich wie der Einkauf; Gebühren und übrige Vorsteuer wie in der echten Rechnung. Fehlen EÜR-Werte, gelten Wareneinkauf und Belegquote aus dem Forecast. Keine Steuerberatung; die Antwort des Finanzamts zu Sammelkarten steht aus.
          </p>
        </section>

        <section className="bst-card">
          <h3>Ausland</h3>
          <div className="bst-kv"><span>EU-Privatkunden {id.year} bis heute (Lieferschwelle {EU_THRESHOLD.toLocaleString("de-DE")} €)</span><b className="bst-num">{eur(euYear)}</b></div>
          <div className="bst-kv"><span>EU in diesem Quartal</span><b className="bst-num">{t.eu.orders} · {eur(t.eu.gross)}</b></div>
          <div className="bst-kv"><span>Außerhalb der EU (z. B. Schweiz) in diesem Quartal</span><b className="bst-num">{t.drittland.orders} · {eur(t.drittland.gross)}</b></div>
          <p className="bst-foot">
            Unter der Schwelle von 10.000 € im Jahr gilt für EU-Privatkunden die deutsche Umsatzsteuer, darüber die des Ziellands (OSS). Lieferungen außerhalb der EU sind nur mit Ausfuhrnachweis steuerfrei; LEC rechnet sie sicherheitshalber mit 19 %. Beides mit dem Steuerberater klären.
          </p>
        </section>
      </div>
    </AppShell>
  );
}
