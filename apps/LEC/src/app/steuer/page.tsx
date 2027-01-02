import { Suspense } from "react";
import Link from "next/link";
import { Erklaerung } from "@/components/shell/Erklaerung";
import { BereichFehlerRand, BereichLaden } from "@/components/shell/Bereich";
import { neueMessung } from "@/lib/messung";
import { AppShell } from "@/components/shell/AppShell";
import { AbschlussHaken, DeleteVoucher, ZugangEntscheiden, RechnungBox, FiledButton, SatzUmgestellt, SteuerartSchalter, UstRegelForm, VorjahrBezahltForm, VoucherForm } from "@/components/tax/TaxActions";
import { TaxDueBanner } from "@/components/tax/TaxDueBanner";
import "@/components/orders/bestellungen.css";
import "@/components/tax/tax.css";
import { prisma } from "@/lib/db/client";
import { dayKey } from "@/lib/orders/days";
import { eur } from "@/lib/orders/view";
import { EU_THRESHOLD, euSchwelle, filingEnd, nextQuarter, parseQuarter, prevQuarter, projectQuarter, quarterFilings, RUECKLAGE_SATZ, sollRuecklage, quarterKey, quarterLabel, quarterRange, VOUCHER_KINDS } from "@/lib/tax/quarter";
import { REGELBESTEUERUNG_AB } from "@/lib/tax/regime";
import { currentQuarter, euYearGross, loadBelegquote, loadDifferenzJahr, loadFiled, loadJahreswechselHinweis, loadQuarterTax } from "@/lib/tax/load";
import { hochrechnungFuer, loadZahlplan, monatsMuster } from "@/lib/tax/zahlplan";
import { loadStichtagPlan, loadStichtagStand } from "@/lib/tax/lotsDb";
import { loadKontrollliste, vatModeAuto } from "@/lib/tax/orderTax";
import { STICHTAG_GRUND, vatModeLabel } from "@/lib/tax/lots";
import { loadZugaenge } from "@/lib/tax/lotsSync";
import { loadUnbestaetigteZugaenge } from "@/lib/tax/zugangBestaetigen";
import { loadEbayVatStand } from "@/lib/tax/ebayVat";
import { annahmeHinweis, BELEGQUOTE, ersparnisBeiZiel, euroProPunkt } from "@/lib/tax/belegquote";
import { loadSatzAbweichungen } from "@/lib/tax/billbeeSatz";
import { loadAufzeichnung } from "@/lib/tax/aufzeichnungLoad";
import { loadAbschluesse, monatName } from "@/lib/tax/monatsabschluss";
import { loadEinkaufAbgleich } from "@/lib/tax/einkaufAbgleichLoad";
import { ABGLEICH_TOLERANZ } from "@/lib/tax/einkaufAbgleich";

export const dynamic = "force-dynamic";

const dmy = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}`;
const MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const kindLabel = (k: string) => VOUCHER_KINDS.find((v) => v.kind === k)?.label ?? k;

type SteuerId = ReturnType<typeof currentQuarter>;

async function DifferenzKarte({ promise, id }: { promise: Promise<Awaited<ReturnType<typeof loadDifferenzJahr>>>; id: SteuerId }) {
  const diff = await promise;
  return (
        <section className="bst-card">
          <h3>Vergleich: volle 19 % gegen Differenzbesteuerung (Schätzung, nicht gebucht) {id.year}</h3>
          {diff.mitDaten === 0 ? <p className="bst-sub">Für {id.year} liegen noch keine Umsätze oder Wareneinkäufe vor.</p> : (
            <div className="tax-scroll"><table className="tax-table">
              <thead><tr><th>Quartal</th><th className="num">Zahllast mit 19 % auf alles{id.year < 2027 ? " (Probelauf)" : ""}</th><th className="num">Mit Differenzbesteuerung (Schätzung)</th><th className="num">Unterschied</th><th className="num">Belegquote</th></tr></thead>
              <tbody>
                {diff.quartale.filter((d) => d.hatDaten).map((d) => (
                  <tr key={quarterKey(d.id)}>
                    <td>{quarterLabel(d.id)}{d.faktor !== 1 ? " (hochgerechnet)" : ""}</td>
                    <td className="num">{eur(d.echtHoch)}</td>
                    <td className="num">{eur(d.schattenHoch)}</td>
                    <td className={`num${d.schattenHoch - d.echtHoch < 0 ? " neg" : ""}`}>{d.schattenHoch - d.echtHoch > 0 ? "+" : ""}{eur(Math.round((d.schattenHoch - d.echtHoch) * 100) / 100)}</td>
                    <td className="num" title={d.qQuelle === "belege" ? "Händler- und Display-Belege gegen den Wareneinkauf der EÜR" : "Annahme der App (Belegquote 50 %), es liegen noch keine Wareneinkäufe der EÜR vor"}>{Math.round(d.schatten.q * 100)} %{d.qQuelle === "annahme" ? " (Annahme)" : ""}</td>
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
          <Erklaerung>
            Schätzung: Was die Zahllast mit Differenzbesteuerung (§ 25a UStG, Gesamtdifferenz) gewesen wäre. Minus beim Unterschied heißt: günstiger als die Regelbesteuerung. Ab 2027 gilt die Differenzbesteuerung mit zwei Töpfen (Entscheidung 08.12.2026); die echte Rechnung aus den Töpfen ersetzt diese Schätzung.
            Annahmen: Ware mit USt-Rechnung (Belegquote) bleibt regulär besteuert, der Rest des Einkaufs (Privat, Kleinunternehmer) wird als Gesamtdifferenz besteuert; die Verkäufe verteilen sich wie der Einkauf; Gebühren und übrige Vorsteuer wie in der echten Rechnung. Fehlen EÜR-Werte, gelten der Wareneinkauf des Forecasts und die Belegquote-Annahme der App.
            Die Quartalszeilen sind je Quartal gerechnet (negative Differenz = 0); die Summe verrechnet die Quartale im Jahr, so wie § 25a Abs. 4 UStG die Gesamtdifferenz für das Kalenderjahr ermittelt{diff.jahresVerrechnung !== 0 ? <> (Verrechnung in der Summe: {eur(diff.jahresVerrechnung)})</> : null}. Mit dem Steuerberater bestätigen. Keine Steuerberatung. Laut Finanzamt (26.11.2026) fallen Yu-Gi-Oh-Karten, die ohne ausgewiesene Umsatzsteuer eingekauft wurden, grundsätzlich unter § 25a.
          </Erklaerung>
        </section>
  );
}

async function AuslandKarte({ promise, id, t }: { promise: Promise<[number, number]>; id: SteuerId; t: Awaited<ReturnType<typeof loadQuarterTax>> }) {
  const [euYear, euPrev] = await promise;
  const eu = euSchwelle(euYear, euPrev, id.year);
  return (
        <section className="bst-card">
          <h3>Ausland</h3>
          <div className="bst-kv"><span>EU-Privatkunden {id.year} bis heute, netto (Lieferschwelle {EU_THRESHOLD.toLocaleString("de-DE")} € netto)</span><b className={`bst-num${eu.ueber ? " neg" : ""}`}>{eur(eu.netto)}</b></div>
          <div className="bst-kv"><span>EU-Privatkunden {id.year - 1}, netto (die Schwelle gilt für das Vorjahr und das laufende Jahr)</span><b className={`bst-num${eu.vorjahrUeber ? " neg" : ""}`}>{eur(eu.nettoVorjahr)}</b></div>
          <div className="bst-kv"><span>EU in diesem Quartal</span><b className="bst-num">{t.eu.orders} · {eur(t.eu.gross)}</b></div>
          <div className="bst-kv"><span>Außerhalb der EU (z. B. Schweiz) in diesem Quartal</span><b className="bst-num">{t.drittland.orders} · {eur(t.drittland.gross)}</b></div>
          <Erklaerung>
            Unter der Schwelle von 10.000 € netto im Vorjahr und im laufenden Jahr gilt für EU-Privatkunden die deutsche Umsatzsteuer, darüber die des Ziellands (OSS). Lieferungen außerhalb der EU sind nur mit Ausfuhrnachweis steuerfrei; LEC rechnet sie sicherheitshalber mit 19 %. Beides mit dem Steuerberater klären.
          </Erklaerung>
        </section>
  );
}

/** Ladezeiten je Teil, sobald die nachladenden Karten fertig sind. */
async function Fusszeile({ m, teile }: { m: ReturnType<typeof neueMessung>; teile: Promise<unknown>[] }) {
  await Promise.allSettled(teile);
  return <p className="bst-foot" style={{ textAlign: "right", opacity: 0.6 }}>{m.text()}</p>;
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const now = new Date();
  const today = dayKey(now.toISOString());
  const id = parseQuarter(typeof sp.q === "string" ? sp.q : null) ?? currentQuarter(now);
  const { from, to } = quarterRange(id);
  const m = neueMessung("steuer");
  // Alles, was nicht voneinander abhängt, lädt gleichzeitig (Chris 12.12.2026: schnelleres Laden); die Zeiten stehen klein unten auf der Seite.
  const stichtagP = m.mess("Töpfe", loadStichtagStand(prisma).then(async (stand) => ({ stand, plan: stand ? null : await loadStichtagPlan(prisma) })));
  const zweiteP = Promise.all([
    m.mess("Kontrollliste", loadKontrollliste(prisma, now)),
    m.mess("Satz in Billbee", loadSatzAbweichungen(prisma)),
    m.mess("USt-Automatik", vatModeAuto(prisma)),
    m.mess("Zugänge", loadZugaenge(prisma)),
    m.mess("eBay-USt", loadEbayVatStand(prisma)),
    m.mess("§ 25a-Aufzeichnung", loadAufzeichnung(prisma, id)),
    m.mess("Monatsabschluss", loadAbschluesse(prisma, today)),
    m.mess("Abgleich Wareneinkauf", loadEinkaufAbgleich(prisma, id.year)),
  ]);
  // Schwere Teile (EU-Schwelle, Differenzbesteuerung) laden einzeln nach (Review 18.12.2026): sie starten sofort, blockieren aber den Rest der Seite nicht.
  const euP = m.mess("EU-Schwelle", Promise.all([euYearGross(prisma, id.year), euYearGross(prisma, id.year - 1)]));
  const [t, filed, vouchers, quote, zp, wechsel] = await Promise.all([
    m.mess("Quartal", loadQuarterTax(prisma, id, today)),
    loadFiled(prisma),
    prisma.taxVoucher.findMany({ where: { day: { gte: from, lte: to } }, orderBy: [{ day: "desc" }, { createdAt: "desc" }], include: { files: { select: { id: true, name: true }, orderBy: { createdAt: "asc" } } } }),
    m.mess("Belegquote", loadBelegquote(prisma, id.year)),
    // Zahlplan: dieselbe Funktion wie im Morgenbericht (echte Zahllast für vorbei, Hochrechnung fürs laufende Quartal, sonst Forecast).
    m.mess("Zahlplan", loadZahlplan(prisma, now, { heute: today })),
    id.year === 2026 || (id.year === 2027 && id.q === 1) ? loadJahreswechselHinweis(prisma) : Promise.resolve(null),
  ]);
  const { plan, regel, model } = zp;
  const unbestaetigt = await loadUnbestaetigteZugaenge(prisma).catch(() => []);
  // Töpfe (Differenzbesteuerung ab 2027): vor dem Festschreiben die Vorschau, danach der gespeicherte Stand.
  const [{ stand: stichtagStand, plan: stichtag }, [kontrolle, satzAbw, autoVat, zugaenge, ebayVat, aufz, abschluesse, abgleich]] = await Promise.all([stichtagP, zweiteP]);
  const offeneZugaenge = zugaenge.filter((z) => z.topf === "25a" && z.ekBrutto == null).length;
  const HERKUNFT: Record<string, string> = { neu: "neuer Artikel", nachkauf: "Nachkauf", nachkauf_19: "Nachkauf mit USt-Rechnung", hand: "neuer Artikel, privat gekauft", neu_ek: "neuer Artikel mit EK (privat gekauft)" };
  const STATUS_TEXT: Record<string, string> = { wartet: "wartet auf Billbee", offen: "noch offen", gesetzt: "gesetzt", abweichend: "abweichend", fehler: "Fehler", ausland: "Ausland: selbst prüfen" };
  const quoteMonths = quote.rows.filter((r) => r.quote !== null);
  const quoteHint = annahmeHinweis(quote.rows);
  const proPunkt = euroProPunkt(quote.wareneinkaufVorjahr);
  const quoteIst = quoteMonths.length > 0 ? quoteMonths.reduce((s, r) => s + (r.quote ?? 0), 0) / quoteMonths.length : null;
  const ersparnis = quoteIst !== null ? ersparnisBeiZiel(quoteIst, quote.wareneinkaufVorjahr) : null;
  const rowsOfYear = model ? model.rows[id.year as 2026 | 2027 | 2028] : undefined;
  const monthU = monatsMuster(rowsOfYear, id);
  // Schattenrechnung Differenzbesteuerung (nur Anzeige): Wareneinkauf aus dem Forecast ersetzt Monate ohne EÜR-Eintrag.
  const forecastWare = rowsOfYear ? rowsOfYear.map((r) => r.WE) : [];
  const diffP = m.mess("Differenzbesteuerung", loadDifferenzJahr(prisma, id.year, forecastWare, (qt) => {
    const mu = monatsMuster(rowsOfYear, qt.id);
    return hochrechnungFuer(qt, today, mu)?.factor ?? 1;
  }, today));
  diffP.catch(() => {});
  euP.catch(() => {});
  const filings = quarterFilings(id, regel);
  const due = filings[filings.length - 1].due;
  const proj = hochrechnungFuer(t, today, monthU);
  const linear = projectQuarter(t, today);
  const soll = sollRuecklage(t.gross * (proj?.factor ?? 1));
  const ruecklage = proj ? proj.zahllast : t.zahllast;
  const ended = today > to;

  return (
    <AppShell title="Steuer" subtitle="Umsatzsteuer je Quartal: was sich ansammelt, welche Vorsteuer zurückkommt, was ans Finanzamt geht">
      <div className="bst tax steuer">
        <TaxDueBanner />
        <nav className="tax-nav" aria-label="Quartal wählen">
          <Link className="bst-btn" href={`/steuer?q=${quarterKey(prevQuarter(id))}`}>‹</Link>
          <b>{quarterLabel(id)}</b>
          <Link className="bst-btn" href={`/steuer?q=${quarterKey(nextQuarter(id))}`}>›</Link>
          <span className="bst-sub">{dmy(from)} bis {dmy(to)} · Voranmeldung fällig bis {dmy(due)}{regel.modus === "monat" ? " (letzter Monat des Quartals)" : ""}</span>
        </nav>

        {!t.regel && (
          <div className="bst-note">
            Probelauf: Bis 31.12.2026 bist du Kleinunternehmer, es fällt keine Umsatzsteuer an. Die Zahlen zeigen, was in diesem Quartal mit 19 % angefallen wäre. Ab {dmy(REGELBESTEUERUNG_AB)} gilt es.
          </div>
        )}

        {wechsel && wechsel.orders > 0 && (
          <div className="bst-note">
            Jahreswechsel: {wechsel.orders} Bestellungen ({eur(wechsel.gross)}) vom 29. bis 31.12.2026 stehen nach Bestelldatum noch im Kleinunternehmer-Jahr 2026, ohne Umsatzsteuer. Maßgeblich ist aber das Lieferdatum:
            Geht eine davon erst im Januar raus, ist sie 2027 steuerpflichtig (etwa 19/119 des Betrags, rund {eur(wechsel.gross * 19 / 119)} bei allen). Versanddatum in Billbee prüfen und diese Bestellungen von Hand in den Belegen nachtragen oder dem Steuerberater nennen.
          </div>
        )}

        <section className="bst-card">
          <h3>Rücklage und Zahllast {quarterLabel(id)}</h3>
          <div className="bst-daysum">
            <div title={proj ? `Zahllast bis heute hochgerechnet aufs Quartalsende (${proj.muster ? "nach dem Monatsmuster des Forecasts" : "linear nach Tagen"}). Nur Umsatz und Gebührenschätzung wachsen mit, einmalige Belege und Entnahmen bleiben, wie gebucht.` : "Umsatzsteuer minus Vorsteuer: das geht ans Finanzamt."}>
              <span>{proj ? "Rücklage fürs Quartal (hochgerechnet)" : t.regel && ended ? "Zahllast" : "Rücklage"}</span>
              <b className={ruecklage < 0 ? "neg" : undefined}>{eur(ruecklage)}</b>
              <small className="bst-perday">
                {proj ? <>bisher {eur(t.zahllast)} · </> : null}
                aus {t.gross.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} € Umsatz · {t.orders} Bestellungen
                {t.gross > 0 && !proj ? ` · ${((t.zahllast / t.gross) * 100).toFixed(1).replace(".", ",")} % vom Umsatz` : ""}
              </small>
            </div>
          </div>
          <div className="tax-kz">
            <div><span>Kz 81</span> Umsätze 19 %, Bemessungsgrundlage (volle Euro) <b>{t.kz81.toLocaleString("de-DE")} €</b> · Steuer <b>{eur(t.ust)}</b>{t.entnahmeBase > 0 && <> · darin Entnahmen {eur(t.entnahmeBase)}</>}</div>
            {t.toepfe.diffVk > 0 && (
              <div className="bst-sub" title="Die Rücklage rechnet nach Töpfen: 19 % auf den vollen Preis beim Regelteil (Display), bei § 25a nur auf die Marge (Verkauf minus Einkauf), nie negativ. Einzel- oder Gesamtdifferenz ist beim Steuerberater noch offen; hier gilt die Gesamtdifferenz des Zeitraums.">
                Regelteil {eur(t.toepfe.regelBrutto)} · § 25a: Verkauf {eur(t.toepfe.diffVk)} − Einkauf {eur(t.toepfe.diffEk)} = Marge {eur(t.toepfe.gesamtdifferenz)}
                {t.toepfe.ohneEk > 0 && <> · <b className="neg">{t.toepfe.ohneEk} Stück ohne EK, vorsichtig mit vollem Preis gerechnet</b></>}
              </div>
            )}
            <div><span>Kz 66</span> Vorsteuer aus Rechnungen <b>{eur(t.kz66)}</b>{t.belegeOhneRechnung > 0 && <> · <b className="neg">noch offen: {eur(t.vorsteuerOffen)}</b> aus {t.belegeOhneRechnung} {t.belegeOhneRechnung === 1 ? "Beleg" : "Belegen"} ohne Rechnung (zählt erst mit der Rechnung)</>}</div>
            <div><span>Kz 83</span> Vorauszahlung <b>{eur(t.zahllast)}</b></div>
          </div>
          {t.regel && filings.some((f) => filingEnd(f.key) < today) && (
            <div className="tax-filed">
              {filings.filter((f) => filingEnd(f.key) < today).map((f) => {
                const filedOn = filed[f.key];
                return (
                  <span key={f.key} className="tax-filed-item">
                    {regel.modus === "monat" && <b>{f.label}: </b>}
                    {filedOn ? <span className="bst-pill good">abgegeben am {dmy(filedOn)}</span> : <span className={`bst-pill ${today > f.due ? "crit" : "warn"}`}>noch nicht abgegeben · fällig {dmy(f.due)}</span>}
                    <FiledButton quarter={f.key} filed={!!filedOn} />
                  </span>
                );
              })}
            </div>
          )}
          <div className="tax-kz">
            <div><span>Gegenprobe</span> {Math.round(RUECKLAGE_SATZ * 100)} % vom Bruttoumsatz{proj ? " (aufs Quartalsende hochgerechnet)" : ""}: <b>{eur(soll)}</b> · {ruecklage - soll > 0.5 ? "die 8 % reichen nicht, es fehlen" : "die 8 % reichen, Puffer"} <b>{eur(Math.abs(ruecklage - soll))}</b>{proj && linear && proj.muster ? <> · linear nach Tagen gerechnet wären es {eur(linear.zahllast)}</> : null}</div>
            <div><span>Frist</span> {filings.map((f) => `${f.label} bis ${dmy(f.due)}`).join(" · ")}{regel.dfv ? " (mit Dauerfristverlängerung)" : " (ohne Dauerfristverlängerung)"}</div>
          </div>
          <UstRegelForm modus={regel.modus} dfv={regel.dfv} />
          <Erklaerung>Lexware Office erstellt die Voranmeldung aus deinen Buchungen. LEC ist die Kontrolle daneben und zeigt die Rücklage schon während des Quartals. Weichen die Zahlen ab, fehlt meist ein Beleg auf einer der beiden Seiten.</Erklaerung>
        </section>

        <section className="bst-card" id="abschluss">
          <h3>Monatsabschluss</h3>
          {abschluesse.length === 0 ? (
            <p className="bst-sub">Der erste Abschluss ist für Dezember 2026 vorgesehen, am 1. bis 5. Januar 2027. Ab dann steht er auch auf „Heute“, bis alles abgehakt ist.</p>
          ) : (
            abschluesse.slice(0, 3).map((a, i) => (
              <details key={a.month} open={i === 0 && !a.zu} style={{ marginTop: i ? 6 : 0 }}>
                <summary style={{ cursor: "pointer" }}>
                  <b>{monatName(a.month)}</b> · {a.zu ? <span className="bst-pill good">zu</span> : <span className={`bst-pill ${today > a.bis ? "crit" : "warn"}`}>{a.offen} von {a.punkte.length} offen · bis {dmy(a.bis)}</span>}
                </summary>
                <ul className="tax-check">
                  {a.punkte.map((p) => (
                    <li key={p.key}>
                      {p.auto ? <input type="checkbox" checked={p.erledigt} disabled aria-label="prüft LEC" /> : <AbschlussHaken month={a.month} punkt={p.key} erledigt={p.erledigt} />}
                      <span><b>{p.label}</b>{p.auto && !p.erledigt ? <> · {p.offen} offen, <a href="#zugaenge">unten ansehen</a></> : null}{p.am ? <> · abgehakt am {dmy(p.am)}</> : null}<br /><small className="bst-sub">{p.hilfe}</small>{p.hinweis ? <><br /><small className="bst-pill warn">{p.hinweis}</small></> : null}</span>
                    </li>
                  ))}
                </ul>
              </details>
            ))
          )}
          <Erklaerung>Ein Monat ist erst zu, wenn alles abgehakt ist. Die Wareneingänge prüft LEC selbst. Die Rücklage überweist du auf dein eigenes Konto; den Betrag nennt der Morgenbericht am Monatsersten.</Erklaerung>
        </section>

        {unbestaetigt.length > 0 && (
          <section className="bst-card" id="unbestaetigt">
            <h3>Unbestätigte Zugänge · <span className="bst-pill warn">{unbestaetigt.length} offen</span></h3>
            <p className="bst-sub">Der Bestand ist in Billbee gestiegen, ohne dass eine Lieferung erkennbar war (kein neuer EK, kein „Gerade nachbestellt“). Das kann ein Storno, eine Korrektur oder ein echter Nachkauf zum gleichen Preis sein. Sie zählen erst mit deiner Bestätigung als Einkauf, in Steuer-Losen und Summen; der Bestand folgt Billbee schon jetzt.</p>
            <div className="tax-scroll"><table className="tax-table">
              <thead><tr><th>Datum</th><th>Artikel</th><th className="num">Stück</th><th className="num">EK je Stück</th><th className="num">Bestand jetzt</th><th></th></tr></thead>
              <tbody>
                {unbestaetigt.map((u) => (
                  <tr key={u.id}>
                    <td>{dmy(dayKey(u.am))}</td><td>{u.name}</td><td className="num">{u.qty}</td><td className="num">{eur(u.unitEk)}</td><td className="num">{u.bestand}</td>
                    <td><ZugangEntscheiden id={u.id} /></td>
                  </tr>
                ))}
              </tbody>
            </table></div>
            <Erklaerung>„Echter Wareneingang“: die Ware ist wirklich eingegangen, der Zugang zählt als Einkauf (Topf § 25a, mit dem eingetragenen EK). „Kein Einkauf“: es war nur eine Bestandskorrektur, er wird als Fehlbuchung mit Menge 0 festgehalten, gelöscht wird nichts. Wird ein unbestätigtes Stück verkauft, bevor du entschieden hast, läuft es als § 25a mit dem eingetragenen EK (außer der Artikel ist ausdrücklich 19 %); auf „Heute“ steht dann „Verkauft, aber Zugang unbestätigt“.</Erklaerung>
          </section>
        )}

        <section className="bst-card" id="zugaenge">
          <h3>Wareneingang: Topf je Einkauf{offeneZugaenge > 0 ? <> · <span className="bst-pill warn">{offeneZugaenge} ohne EK</span></> : null}</h3>
          {zugaenge.length === 0 ? (
            <p className="bst-sub">Ab 01.01.2027 wird jeder Einkauf und jeder neue Artikel ein Zugang. Der Topf setzt sich selbst: § 25a, neue Display-Ware ohne EK 19 %.</p>
          ) : (
            <div className="tax-scroll"><table className="tax-table">
              <thead><tr><th>Datum</th><th>Artikel</th><th className="num">Stück</th><th className="num">EK je Stück</th><th className="num">EK gesamt</th><th>Topf</th><th className="num">Darin Steuer</th></tr></thead>
              <tbody>
                {zugaenge.map((z) => {
                  const gesamt = z.ekBrutto == null ? null : z.ekBrutto * z.menge;
                  const ust = z.topf === "19" && gesamt != null ? (gesamt * 19) / 119 : null;
                  return (
                    <tr key={z.id}>
                      <td>{dmy(dayKey(z.am))}</td><td>{z.name}</td><td className="num">{z.menge}</td>
                      <td className="num">{z.ekBrutto == null ? <span className={z.topf === "25a" ? "bst-pill warn" : "bst-sub"}>{z.topf === "25a" ? "EK fehlt" : "–"}</span> : eur(z.ekBrutto)}</td>
                      <td className="num">{gesamt == null ? "–" : eur(gesamt)}</td>
                      <td>{z.topf === "19" ? "19 %" : "§ 25a"}<small className="bst-sub"> · {HERKUNFT[z.herkunft] ?? z.herkunft}</small></td>
                      <td className="num">{ust == null ? "–" : <>{eur(ust)}<small className="bst-sub"> (netto {eur(gesamt! - ust)})</small></>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table></div>
          )}
          <Erklaerung>Den Topf wählst du nicht: Nachkäufe sind § 25a, neue Display-Ware ohne EK ist 19 %. Der EK kommt aus dem Einkauf und gilt als Schätzung, bis du die Ware geprüft hast. Fehlt er bei § 25a, wird beim Verkauf die ganze Einnahme besteuert, das gibt zu viel Steuer. „Darin Steuer“ steht nur bei 19 % und ist 19/119 vom Bruttobetrag. Die Vorsteuer daraus zählt nur über den Beleg (Display- oder Händlerrechnung), nie aus dieser Zeile, damit sie nicht doppelt zählt. Schon verkaufte Stücke bleiben so abgerechnet, wie sie in Billbee stehen.</Erklaerung>
        </section>

        <section className="bst-card">
          <h3>Zahlplan der nächsten Zahlungen</h3>
          {plan.length === 0 ? <p className="bst-sub">Keine anstehenden Zahlungen.</p> : (
            <div className="tax-scroll"><table className="tax-table">
              <thead><tr><th>Voranmeldung</th><th>Fällig am</th><th className="num">Betrag</th><th>Herkunft</th></tr></thead>
              <tbody>{plan.map((p) => <tr key={p.key}><td>{p.label}</td><td>{dmy(p.due)}</td><td className="num">{eur(p.betrag)}</td><td className="bst-sub">{p.quelle === "ist" ? "echte Zahllast" : p.quelle === "hochrechnung" ? "Hochrechnung" : "Forecast-Schätzung"}</td></tr>)}</tbody>
            </table></div>
          )}
          <Erklaerung>Zeiträume, die vorbei sind, zeigen die echte Zahllast aus Bestellungen und Belegen (dieselbe Zahl wie im Morgenbericht), das laufende Quartal die Hochrechnung, spätere die Schätzung des Forecasts, jeweils im Fälligkeitsmonat. Voranmeldung {regel.modus === "quartal" ? "vierteljährlich" : "monatlich"}, {regel.dfv ? "mit" : "ohne"} Dauerfristverlängerung (Einstellung oben bei der Rücklage).</Erklaerung>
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
          <Erklaerung>Vorsteuer gibt es nur mit Rechnung, auf der die Umsatzsteuer ausgewiesen ist (bis 250 € reicht eine Kleinbetragsrechnung mit Steuersatz). Käufe von Privatleuten, Kleinunternehmern und differenzbesteuerten Händlern bringen keine. Faustregel beim Einkauf: Händler lohnt sich, solange sein Preis höchstens Privatpreis × 1,19 ist.</Erklaerung>
        </section>

        <section className="bst-card">
          <h3>Belegquote {id.year}</h3>
          <p className="bst-sub">Anteil des Wareneinkaufs, für den du eine Rechnung mit ausgewiesener Umsatzsteuer hast (Belege „Händlerkarten“ und „Display“ gegen den Wareneinkauf der EÜR; ab 2027 steht die EÜR netto, LEC rechnet sie auf die Brutto-Belege um). Ziel: mindestens {Math.round(BELEGQUOTE.ziel * 100)} %.</p>
          {id.year < 2027 ? <p className="bst-sub">Die Belegquote zählt ab 2027, vorher gibt es keine Vorsteuer.</p> : (
            <div className="tax-scroll"><table className="tax-table">
              <thead><tr><th>Monat</th><th className="num">Belege mit Rechnung (brutto)</th><th className="num">Wareneinkauf (EÜR)</th><th className="num">Belegquote</th></tr></thead>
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
          {ersparnis !== null && ersparnis.euro > 0 && <p className="bst-foot">Bei Ziel {Math.round(BELEGQUOTE.ziel * 100)} % statt jetzt {Math.round(ersparnis.istProzent)} %: etwa {eur(ersparnis.euro)} weniger Zahllast im Jahr ({Math.round(ersparnis.punkte)} Punkte × {eur(proPunkt)}).</p>}
          {quoteHint && <div className="bst-note">{quoteHint.text} Die Kalkulation ändert sich nicht von selbst; die eine Annahme der App steht in <code>src/lib/tax/regime.ts</code> (<code>ekMitRechnung</code>), der Forecast-Regler „Einkauf mit Rechnung“ ist davon getrennt.</div>}
        </section>

        <section className="bst-card" id="einkauf-abgleich">
          <h3>Abgleich Wareneinkauf {id.year}: EÜR gegen LEC</h3>
          <p className="bst-sub">Den Wareneinkauf der EÜR trägst du einmal im Monat im <Link href="/forecast">Forecast</Link> ein (nach Monatsabschluss, am 1. des Folgemonats). LEC teilt ihn in die Töpfe: Belege mit USt (Händlerkarten, Display) sind Topf 19 %, der Rest ist § 25a. Dagegen steht der reine Warenwert der Zugänge in LEC (Artikelwert ohne Versand). Was übrig bleibt, ist der Versand deiner Privatkäufe.</p>
          <div className="tax-scroll"><table className="tax-table">
            <thead><tr><th>Monat</th><th className="num">EÜR (brutto)</th><th className="num">davon Belege mit USt</th><th className="num">§ 25a laut EÜR</th><th className="num">§ 25a in LEC</th><th className="num">19 % in LEC</th><th className="num">ohne Topf</th><th className="num">Versand Privatkäufe</th></tr></thead>
            <tbody>
              {abgleich.monate.map((r) => (
                <tr key={r.month}>
                  <td>{MONTHS[Number(r.month.slice(5, 7)) - 1]}</td>
                  <td className="num">{r.euerBrutto !== null ? eur(r.euerBrutto) : "–"}</td>
                  <td className="num">{eur(r.belege19)}</td>
                  <td className="num">{r.euer25a !== null ? eur(r.euer25a) : "–"}</td>
                  <td className="num">{eur(r.lec25a)}{r.ohneEk > 0 ? ` (${r.ohneEk} ohne EK)` : ""}</td>
                  <td className="num">{eur(r.lec19)}</td>
                  <td className="num">{r.lecOhneTopf > 0 ? eur(r.lecOhneTopf) : "–"}</td>
                  <td className="num">{r.diff25a !== null ? <span className={`bst-pill ${r.diff25a < -ABGLEICH_TOLERANZ ? "warn" : "good"}`}>{eur(r.diff25a)}</span> : r.versandForecast !== null && r.lec25a > 0 ? <span className="muted">ca. {eur(r.versandForecast)} (Schätzung)</span> : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
          {abgleich.bis === null ? <p className="bst-sub">Noch kein Monat mit Wareneinkauf in der EÜR.</p> : (
            <>
              <div className="bst-kv"><span>§ 25a-Einkauf bis {monatName(abgleich.bis)}: laut EÜR{abgleich.vorjahrBezahlt > 0 ? ` (mit ${eur(abgleich.vorjahrBezahlt)} aus ${id.year - 1})` : ""} / Warenwert in LEC</span><b className="bst-num">{eur(abgleich.euer25a)} / {eur(abgleich.lec25a)}</b></div>
              <div className="bst-kv"><span>Davon Versand und Nebenkosten der Privatkäufe{abgleich.versandQuote !== null ? ` (${Math.round(abgleich.versandQuote * 100)} % auf den Warenwert)` : ""}</span><b className="bst-num">{eur(abgleich.versand)}</b></div>
              <div className="bst-kv"><span>§ 25a-Einkauf mit Versand (Vorschlag)</span><b className="bst-num">{eur(abgleich.anrechenbarMitVersand)}</b></div>
              {abgleich.versand > ABGLEICH_TOLERANZ && <div className="bst-note">Zählt der Versand in den § 25a-Einkauf, sind es {eur(abgleich.versandSteuer)} weniger Umsatzsteuer (19/119 des Versands). Bisher rechnet LEC mit {eur(abgleich.anrechenbar)} ohne Versand; die Steuerrechnung übernimmt den Versand erst, wenn der Steuerberater zugestimmt hat.{abgleich.versandSchaetzungLec > 0 ? ` Zum Vergleich: der Versand-Durchschnitt der Kalkulation käme nur auf ${eur(abgleich.versandSchaetzungLec)}.` : ""}</div>}
              {abgleich.versandForecast > 0 && <div className="bst-kv"><span>Schätzung Versand für die Monate ohne EÜR (Warenwert × bisherige Quote)</span><b className="bst-num">ca. {eur(abgleich.versandForecast)}</b></div>}
              {abgleich.rechnungFehlt > 0 && <div className="bst-note">Möglicher Grund für die Abweichung: Eine Display- oder Händlerrechnung fehlt noch als Beleg, offen ca. {eur(abgleich.rechnungFehlt)} (der normale Einkaufsversand von rund 1,60 € je Einkauf ist schon abgezogen). Beleg im Bereich Belege erfassen.</div>}
              {abgleich.versandQuote !== null && abgleich.versandQuote > 0.8 && <div className="bst-note">Der Rest ist ungewöhnlich hoch für reinen Versand. Vermutlich fehlt in LEC ein Zugang oder ein Händlerbeleg mit USt ist nicht als Beleg erfasst.</div>}
              {abgleich.ohneEuer > ABGLEICH_TOLERANZ && <div className="bst-note">In LEC stehen {eur(abgleich.ohneEuer)} mehr § 25a-Einkauf als in der EÜR. Das zählt nicht (sonst wären {eur(abgleich.steuerVermiedenZuWenig)} zu wenig Steuer). Meist ein falscher EK in LEC, ein Einkauf, der in Lexware fehlt, oder Ware, die im Vormonat bezahlt wurde.</div>}
            </>
          )}
          <VorjahrBezahltForm jahr={id.year} betrag={abgleich.vorjahrBezahlt} />
          <Erklaerung>Rechnung: EÜR-Wareneinkauf (was wirklich geflossen ist, Versand eingeschlossen) minus Belege mit USt (Displays, Händler) = alle Privatkäufe mit Versand. Minus den Artikelwert der § 25a-Zugänge in LEC = Versand der Privatkäufe. Gezählt wird seit Januar aufsummiert, so gleichen sich Monatsverschiebungen (im einen Monat bezahlt, im nächsten angekommen) über das Jahr aus; was im Vorjahr bezahlt und erst jetzt angekommen ist, trägst du einmal als Startwert ein. Für den laufenden Monat steht bis zum Abschluss eine Schätzung. Die Steuerrechnung bleibt bis zur Zustimmung des Steuerberaters beim kleineren Wert ohne Versand. Keine Steuerberatung.</Erklaerung>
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
                      <td className="num">{v.rechnungFehlt ? <><span className="bst-pill warn">Rechnung fehlt</span> <small className="bst-sub">Vorsteuer {eur(tax)} noch offen</small></> : <>{v.kind === "entnahme" ? "+" : "−"}{eur(tax)}</>}</td>
                      <td>{(v.kind === "display" || v.kind === "haendler") && <RechnungBox id={v.id} amount={v.amount} rate={v.rate} fehlt={v.rechnungFehlt} files={v.files} />} <DeleteVoucher id={v.id} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table></div>
          )}
        </section>

        <section className="bst-card" id="steuerart">
          <h3>Steuerart der Bestellungen (Kontrollliste vor dem Rechnungslauf)</h3>
          {kontrolle.some((k) => k.status !== "gesetzt" && k.status !== "storniert" && k.status !== "erstattet") && (
            <p className="bst-sub neg"><b>Noch nicht geprüft: {kontrolle.filter((k) => k.status !== "gesetzt" && k.status !== "storniert" && k.status !== "erstattet").length} Bestellung(en). Für diese noch keine Rechnung erstellen.</b></p>
          )}
          {kontrolle.length === 0 ? (
            <p className="bst-sub">Ab 01.01.2027 setzt LEC bei jeder neuen Bestellung in Billbee die Steuerart: nur §-25a-Ware → Differenzbesteuerung, sonst Regelbesteuerung (19 %). Hier steht dann je Bestellung, ob das geklappt hat.</p>
          ) : (
            <div className="tax-scroll"><table className="tax-table">
              <thead><tr><th>Bestellung</th><th>Datum</th><th>Steuerart</th><th className="num">Stück 19 %</th><th className="num">Stück § 25a</th><th>Stand</th></tr></thead>
              <tbody>
                {kontrolle.map((k) => (
                  <tr key={k.ref}>
                    <td>{k.ref}</td>
                    <td>{dmy(dayKey(k.placedAt))}</td>
                    <td>{vatModeLabel(k.expected)}</td>
                    <td className="num">{k.stueck19}</td>
                    <td className="num">{k.stueck25a}</td>
                    <td className={k.status === "gesetzt" ? "" : "neg"} title={k.detail ?? undefined}>{STATUS_TEXT[k.status] ?? k.status}{k.detail ? ` (${k.detail})` : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          )}
          {stichtagStand && (
            <div className="bst-kv"><span>eBay-Angebote mit 19 %</span><b className="bst-num">{ebayVat.auf19}{ebayVat.offen > 0 ? ` · ${ebayVat.offen} noch zu setzen` : ""}</b></div>
          )}
          {ebayVat.fehler.length > 0 && <p className="bst-sub neg">Letzte Fehler am eBay-Angebot: {ebayVat.fehler.map((f) => `${f.itemId}: ${f.text}`).join(" · ")}</p>}
          <SteuerartSchalter auto={autoVat} ebayAuto={ebayVat.auto} />
          <Erklaerung>Rechnungen in Billbee erst erstellen, wenn alle Bestellungen „gesetzt“ zeigen. Gemischte Bestellungen rechnet Billbee je Position (Display 19 %, private 0 % mit § 25a-Satz). Drittland läuft wie Inland (kein Ausfuhrnachweis): reine § 25a-Ware mit Differenzbesteuerung, sonst mit 19 %. Der Schalter ist der Notschalter: aus = LEC teilt weiter zu, schreibt aber nichts nach Billbee.</Erklaerung>
        </section>

        {satzAbw.length > 0 && (
          <section className="bst-card" id="satz-billbee">
            <h3>Satz in Billbee umstellen ({satzAbw.length} Artikel)</h3>
            <p className="bst-sub">Bei diesen Artikeln passt der Satz in Billbee nicht mehr zum Topf, der als Nächstes verkauft wird (zuerst Topf 19). Die Billbee-API kann das nicht setzen: Artikel markieren, Stift+, Preise &amp; Lager, „USt. Index“, „Speichern“ (nie „Speichern &amp; Exportieren“). Danach hier „Umgestellt“.</p>
            <div className="tax-scroll"><table className="tax-table">
              <thead><tr><th>Artikel</th><th>Jetzt in Billbee</th><th>Soll</th><th className="num">Stück 19 %</th><th className="num">Stück § 25a</th><th></th></tr></thead>
              <tbody>
                {satzAbw.slice(0, 200).map((a) => (
                  <tr key={a.articleId}>
                    <td>{a.setCode ? `${a.setCode} ` : ""}{a.name}</td>
                    <td>{a.inBillbee} %</td>
                    <td><b>{a.soll} %</b></td>
                    <td className="num">{a.stueck19}</td>
                    <td className="num">{a.stueck25a}</td>
                    <td><SatzUmgestellt articleIds={[a.articleId]} /></td>
                  </tr>
                ))}
              </tbody>
            </table></div>
            <SatzUmgestellt articleIds={satzAbw.map((a) => a.articleId)} />
          </section>
        )}

        <section className="bst-card" id="aufzeichnung">
          <h3>§ 25a-Aufzeichnung {quarterLabel(id)}: Dateien für Prüfer und Lexoffice</h3>
          {aufz.bestellungen === 0 ? (
            <p className="bst-sub">{id.year < 2027 ? "Die Aufzeichnung beginnt mit den Verkäufen ab 01.01.2027." : "In diesem Quartal ist noch keine Bestellung den Töpfen zugeteilt."}</p>
          ) : (
            <>
              <div className="bst-kv"><span>Bestellungen (Steuertag = Versanddatum)</span><b className="bst-num">{aufz.bestellungen}</b></div>
              <div className="bst-kv"><span>Differenzbesteuerung § 25a: Verkauf · Einkauf · Gesamtdifferenz</span><b className="bst-num">{eur(aufz.summe.differenz.vk)} · {eur(aufz.summe.differenz.ek)} · <span className={aufz.summe.differenz.gesamtdifferenz < 0 ? "neg" : undefined}>{eur(aufz.summe.differenz.gesamtdifferenz)}</span></b></div>
              <div className="bst-kv"><span>Differenzbesteuerung: Bemessungsgrundlage netto · Steuer</span><b className="bst-num">{eur(aufz.summe.differenz.bemessung)} · {eur(aufz.summe.differenz.steuer)}</b></div>
              <div className="bst-kv"><span>Regelbesteuerung 19 % (auch die 19-%-Positionen gemischter Bestellungen): Verkauf · Steuer</span><b className="bst-num">{eur(aufz.summe.regel.vk)} · {eur(aufz.summe.regel.steuer)}</b></div>
              {aufz.summe.ohneEk > 0 && <p className="bst-sub neg">{aufz.summe.ohneEk} Zeilen ohne Einkaufspreis: in der Datei als 0 gerechnet (eher zu viel Steuer). EK im Artikel nachtragen, dann stimmen künftige Lose.</p>}
            </>
          )}
          <div className="tax-dl">
            <a className="bst-btn pri" href={`/api/tax/export?art=verkaeufe&q=${quarterKey(id)}`} download>Verkäufe {quarterLabel(id)} (CSV)</a>
            <a className="bst-btn" href={`/api/tax/export?art=zugaenge&q=${quarterKey(id)}`} download>Wareneingänge {quarterLabel(id)} (CSV)</a>
            <Link className="bst-btn" href="/steuer/sammelbeleg">Sammelbeleg je eBay-Auszahlung (Lexoffice)</Link>
            <a className="bst-btn" href="/api/tax/export?art=stichtag" download>Stichtagsliste 31.12.2026{stichtagStand ? "" : " (Vorschau)"} (CSV)</a>
          </div>
          <Erklaerung>Je Verkauf: Steuertag, Bestellung, Artikel, Topf, Besteuerung, Einkaufs- und Verkaufspreis, Differenz, Bemessungsgrundlage und Steuer (§ 25a Abs. 6 UStG). Nur Bestellungen, die ganz aus §-25a-Stücken bestehen, laufen mit Differenzbesteuerung; gemischte ganz mit 19 %. Die Steuer der Differenzbesteuerung entsteht aus der Gesamtdifferenz des Zeitraums, ein negativer Rest wird 0. Versand steht als eigene Zeile (EK 0, Steuer in beiden Lesarten gleich). Die Stichtagsliste wird beim Festschreiben am 01.01.2027 eingefroren. Keine Steuerberatung.</Erklaerung>
        </section>

        <section className="bst-card" id="stichtag">
          <h3>Stichtag 31.12.2026: Bestand in zwei Töpfe</h3>
          {stichtagStand ? (
            <>
              <div className="bst-kv"><span>Festgeschrieben am</span><b className="bst-num">{dmy(stichtagStand.at.slice(0, 10))}</b></div>
              <div className="bst-kv"><span>Topf 19 % (Display-Ware)</span><b className="bst-num">{stichtagStand.summe["19"].artikel} Artikel · {stichtagStand.summe["19"].stueck} Stück · EK {eur(stichtagStand.summe["19"].ekWert)}</b></div>
              <div className="bst-kv"><span>Topf § 25a</span><b className="bst-num">{stichtagStand.summe["25a"].artikel} Artikel · {stichtagStand.summe["25a"].stueck} Stück · EK {eur(stichtagStand.summe["25a"].ekWert)}</b></div>
            </>
          ) : stichtag ? (
            <>
              <p className="bst-sub">Vorschau mit dem heutigen Bestand. Festgeschrieben wird am 01.01.2027 um 0 Uhr mit dem Bestand von dann.</p>
              <div className="bst-kv"><span>Topf 19 %</span><b className="bst-num">{stichtag.summe["19"].artikel} Artikel · {stichtag.summe["19"].stueck} Stück · EK {eur(stichtag.summe["19"].ekWert)}</b></div>
              <div className="bst-kv"><span>davon nie verkauft (Display) · neu eingestellt ab 12.12. ohne EK</span><b className="bst-num">{stichtag.gruende.display} · {stichtag.gruende.neu} Artikel</b></div>
              <div className="bst-kv"><span>davon von Hand mit USt-Rechnung (Haken im Artikel abgewählt)</span><b className="bst-num">{stichtag.gruende.ust ?? 0} Artikel</b></div>
              <div className="bst-kv"><span>Topf § 25a: davon mit EK eingetragen (privat gekauft) · von Hand vorgemerkt</span><b className="bst-num">{stichtag.gruende.neu_ek ?? 0} · {stichtag.gruende.privat ?? 0} Artikel</b></div>
              <div className="bst-kv"><span>gemischt: erfasster Zugang mit EK § 25a, übrige Stücke 19 %</span><b className="bst-num">{stichtag.gemischt ?? 0} Artikel</b></div>
              <div className="bst-kv"><span>Topf § 25a (schon verkauft, neu mit EK oder von Hand)</span><b className="bst-num">{stichtag.summe["25a"].artikel} Artikel · {stichtag.summe["25a"].stueck} Stück · EK {eur(stichtag.summe["25a"].ekWert)}</b></div>
              <div className="bst-kv"><span>Ersparnis durch § 25a (16 % des EK im Topf § 25a)</span><b className="bst-num">{eur(Math.round(stichtag.summe["25a"].ekWert * (19 / 119) * 100) / 100)}</b></div>
              <details style={{ marginTop: 8 }}>
                <summary style={{ cursor: "pointer" }}>Artikel im Topf 19 % ({stichtag.summe["19"].artikel})</summary>
                <div className="tax-scroll"><table className="tax-table">
                  <thead><tr><th>Artikel</th><th>Grund</th><th>Set erschienen</th><th className="num">Bestand</th><th className="num">EK</th></tr></thead>
                  <tbody>
                    {stichtag.rows.filter((r) => r.topf === "19").slice(0, 800).map((r) => (
                      <tr key={r.id}><td>{r.name}</td><td>{STICHTAG_GRUND[r.grund]}{r.gemischt ? " · gemischt (Rest neben Zugang mit EK)" : ""}</td><td>{r.setDatum ? dmy(r.setDatum) : "–"}</td><td className="num">{r.stock}</td><td className="num">{r.ek != null ? eur(r.ek) : "–"}</td></tr>
                    ))}
                  </tbody>
                </table></div>
              </details>
            </>
          ) : null}
          <Erklaerung>
            Regel (Chris, 12.12.2026): Alles ist § 25a (Nachkäufe von privat), außer Artikel, die noch nie verkauft wurden, und Artikel, die ab 12.12.2026 ohne EK neu eingestellt werden (Display-Ware): die gehen in den Topf 19 %. Ein eingetragener EK heißt privat gekauft und geht in § 25a, auch bei nie verkauftem Altbestand (Chris, 13.12. und 27.12.2026); ausdrücklich „mit USt gekauft“ bleibt 19 %. Der Haken „privat gekauft“ im Artikel zeigt den Topf; abgehakt oder angehakt gegen die Regel gilt von Hand. Ab 01.01.2027: neu eingestellte Artikel ohne EK 19 %, mit EK § 25a (Vorschlag, jeder Zugang wird bestätigt), Nachkauf von Bestandskarten § 25a (außer ausdrücklich 19 %). Verkauft wird zuerst aus dem Topf 19 %.
          </Erklaerung>
        </section>

        <BereichFehlerRand titel={`Vergleich 19 % gegen Differenzbesteuerung ${id.year}`}>
          <Suspense fallback={<BereichLaden titel={`Vergleich 19 % gegen Differenzbesteuerung ${id.year}`} zeilen={4} />}>
            <DifferenzKarte promise={diffP} id={id} />
          </Suspense>
        </BereichFehlerRand>

        <BereichFehlerRand titel="Ausland">
          <Suspense fallback={<BereichLaden titel="Ausland" zeilen={3} />}>
            <AuslandKarte promise={euP} id={id} t={t} />
          </Suspense>
        </BereichFehlerRand>
      </div>
      <Suspense fallback={null}>
        <Fusszeile m={m} teile={[diffP, euP]} />
      </Suspense>
    </AppShell>
  );
}
