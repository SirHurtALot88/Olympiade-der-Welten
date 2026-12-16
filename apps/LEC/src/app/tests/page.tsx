import { AppShell } from "@/components/shell/AppShell";
import { Erklaerung } from "@/components/shell/Erklaerung";
import { SortierListe, type ListeSpalte, type ListeZeile } from "@/components/sortiment/SortierListe";
import { Pruefliste, SichtKnoepfe, TestAnlegen, TestKnoepfe } from "@/components/tests/TestsClient";
import { standSichtbarkeit, vorschauSichtbarkeit } from "@/lib/experiments/sichtbarkeitStore";
import type { SichtArm, SichtAuswertung, SichtPlan } from "@/lib/experiments/sichtbarkeit";
import "@/components/orders/bestellungen.css";
import "@/components/tax/tax.css";
import "@/components/ads/ads.css";
import { prisma } from "@/lib/db/client";
import { dayKey } from "@/lib/orders/days";
import { eur } from "@/lib/orders/view";
import { ergebnisFuer, listTests, type TestView } from "@/lib/experiments/testsStore";
import { belastbarkeit, KIND_NAME, STATUS_NAME, type PortoVergleich, type Pruefpunkt } from "@/lib/experiments/tests";
import { effektMitBereich, type Delta, type TestEvaluation } from "@/lib/experiments/evaluate";
import { EbayTestliste } from "@/components/tests/EbayTestliste";
import { BillbeeApiTests } from "@/components/tests/BillbeeApiTests";
import { EbaySteuerTests } from "@/components/tests/EbaySteuerTests";

export const dynamic = "force-dynamic";

const dmy = (d: Date | string) => {
  const k = typeof d === "string" ? d : dayKey(d.toISOString());
  return `${k.slice(8, 10)}.${k.slice(5, 7)}.${k.slice(2, 4)}`;
};
const num = (n: number, d = 1) => n.toLocaleString("de-DE", { minimumFractionDigits: d, maximumFractionDigits: d });
const signed = (n: number | null) => (n === null ? "–" : `${n >= 0 ? "+" : "−"}${num(Math.abs(n) * 100, 0)} %`);
const de2 = (v: number) => v.toFixed(2).replace(".", ",");

const GRUPPEN_SPALTEN: ListeSpalte[] = [
  { key: "artikel", label: "Artikel" },
  { key: "billbee", label: "Billbee-ID" },
  { key: "ebay", label: "eBay-Nr." },
  { key: "alt", label: "Aktuell" },
  { key: "neu", label: "Neu" },
];

interface ArtInfo {
  id: string;
  nameRaw: string;
  billbeeId: string | null;
  ebayItemId: string | null;
}

/** Gruppenbezeichnungen je Test-Typ. */
function gruppenNamen(t: TestView): { a: string; b: string } {
  if (t.kind === "kleinpreis") return { a: `A (${de2(Number(t.params.neu ?? 5.99))} €)`, b: `B (bleibt ${de2(Number(t.params.alt ?? 4.99))} €)` };
  if (t.kind === "deutsch") return { a: "A (Titel mit „Deutsch“)", b: "B (Titel unverändert)" };
  if (t.kind === "spartest") return { a: "A (3 Punkte günstiger)", b: "B (Satz bleibt)" };
  return { a: `A (${Number(t.params.rateA ?? 2)} %)`, b: "B (normal)" };
}

function GruppenTabelle({ t, ev }: { t: TestView; ev: TestEvaluation }) {
  const n = gruppenNamen(t);
  const row = (label: string, g: "a" | "b", d: Delta) => (
    <tr>
      <td>{label}</td>
      <td className="num">{ev.during[g].articles}</td>
      <td className="num">{ev.during[g].pieces}</td>
      <td className="num">{eur(ev.during[g].revenue)}</td>
      <td className="num">{num(ev.during[g].piecesPerDay, 2)}</td>
      <td className="num">{eur(ev.during[g].revenuePerDay)}</td>
      <td className="num">{eur(ev.during[g].dbPerDay)}</td>
      <td className="num">{signed(d.db)}</td>
    </tr>
  );
  const b = belastbarkeit(ev.during.days, ev.during.a.pieces, ev.during.b.pieces);
  const eff = effektMitBereich(ev);
  const pct = (x: number) => `${x >= 0 ? "+" : "−"}${num(Math.abs(x) * 100, 0)} %`;
  return (
    <div className="tax-scroll">
      <table className="tax-table">
        <thead>
          <tr><th>Gruppe</th><th className="num">Artikel</th><th className="num">Stück</th><th className="num">Umsatz</th><th className="num">Stück/Tag</th><th className="num">Umsatz/Tag</th><th className="num">DB/Tag</th><th className="num">DB gegen Vorwochen</th></tr>
        </thead>
        <tbody>
          {row(n.a, "a", ev.vsBefore.a)}
          {row(n.b, "b", ev.vsBefore.b)}
        </tbody>
      </table>
      <Erklaerung>
        A gegen B im Test ({ev.during.days} Tage): Stück {signed(ev.aVsB.during.pieces)}, Umsatz {signed(ev.aVsB.during.revenue)}, DB {signed(ev.aVsB.during.db)}.
        Schon vorher lag A gegenüber B bei Stück {signed(ev.aVsB.before.pieces)} und DB {signed(ev.aVsB.before.db)}: nur der Unterschied dieser beiden Zahlen ist der Effekt des Tests.
      </Erklaerung>
      <p className={b.belastbar ? "bst-foot" : "bst-note"}>{b.text}</p>
      <Erklaerung>
        {eff
          ? <>Effekt auf die Stückzahl (A gegen B, verglichen mit davor): <b>{pct(eff.effekt)}</b>, 95-%-Bereich {pct(eff.low)} bis {pct(eff.high)}. {eff.erkennbar ? "Der Bereich schließt 0 aus: der Effekt ist vom Zufall zu unterscheiden." : "Der Bereich schließt 0 ein: noch kein erkennbarer Effekt, nur größere Unterschiede oder mehr Verkäufe zeigen ihn."}</>
          : "Effekt auf die Stückzahl: noch nicht zu schätzen, eine der vier Zahlen (A/B, Test/davor) ist 0."}
      </Erklaerung>
    </div>
  );
}

function PortoTabelle({ v }: { v: PortoVergleich }) {
  if (v.weeks === 0) return <p className="bst-sub">Noch keine ganze Woche seit dem Stichtag {dmy(v.stichtag)}: der Vergleich beginnt, sobald sieben Tage um sind.</p>;
  return (
    <div className="tax-scroll">
      <table className="tax-table">
        <thead>
          <tr><th>Woche</th><th className="num">Bestellungen nachher</th><th className="num">Artikelumsatz nachher</th><th className="num">Versand-Saldo nachher</th><th className="num">Bestellungen davor</th><th className="num">Artikelumsatz davor</th><th className="num">Versand-Saldo davor</th></tr>
        </thead>
        <tbody>
          {v.after.perWeek.map((w, i) => {
            const vorher = v.before.perWeek[i]!;
            return (
              <tr key={w.week}>
                <td>{w.week}. Woche ab {dmy(w.from)} <span className="bst-sub">(gegen {dmy(vorher.from)})</span></td>
                <td className="num">{w.orders}</td>
                <td className="num">{eur(w.revenue)}</td>
                <td className="num">{eur(w.versand)}</td>
                <td className="num">{vorher.orders}</td>
                <td className="num">{eur(vorher.revenue)}</td>
                <td className="num">{eur(vorher.versand)}</td>
              </tr>
            );
          })}
          <tr>
            <td><b>Summe {v.weeks} Wochen</b></td>
            <td className="num"><b>{v.after.orders}</b> ({signed(v.deltaOrders)})</td>
            <td className="num"><b>{eur(v.after.revenue)}</b> ({signed(v.deltaRevenue)})</td>
            <td className="num"><b>{eur(v.after.versand)}</b></td>
            <td className="num"><b>{v.before.orders}</b></td>
            <td className="num"><b>{eur(v.before.revenue)}</b></td>
            <td className="num"><b>{eur(v.before.versand)}</b></td>
          </tr>
        </tbody>
      </table>
      <Erklaerung>
        Österreich nachher {v.after.byCountry.AT.orders} Bestellungen ({eur(v.after.byCountry.AT.revenue)}), Schweiz {v.after.byCountry.CH.orders} ({eur(v.after.byCountry.CH.revenue)});
        davor Österreich {v.before.byCountry.AT.orders} ({eur(v.before.byCountry.AT.revenue)}), Schweiz {v.before.byCountry.CH.orders} ({eur(v.before.byCountry.CH.revenue)}).
        Verglichen werden nur ganze Wochen, jeweils gleich viele vor und nach dem Stichtag.
        Der Umsatz ist der Artikelumsatz ohne das Porto vom Käufer (sonst sänke er mit dem Porto allein); der Versand-Saldo ist Käuferporto minus Portokosten.
        Artikelumsatz plus Versand-Saldo: {signed(v.deltaGesamt)} gegenüber davor. Entscheidend sind Bestellungen und diese Summe.
      </Erklaerung>
      <p className={v.belastbarkeit.belastbar ? "bst-foot" : "bst-note"}>{v.belastbarkeit.text}</p>
    </div>
  );
}

function istPorto(r: TestEvaluation | PortoVergleich): r is PortoVergleich {
  return "stichtag" in r;
}

/** Listen zum Umstellen in Billbee (Gruppe A) beziehungsweise zum Zurückstellen. */
function umstellListe(t: TestView, art: Map<string, ArtInfo>, zurueck: boolean): ListeZeile[] {
  const titles = (t.params.titles ?? {}) as Record<string, { alt: string; neu: string }>;
  return t.groupA.map((id) => {
    const a = art.get(id);
    const name = a?.nameRaw ?? id;
    const base = { artikel: name, billbee: a?.billbeeId ?? "", ebay: a?.ebayItemId ?? "" };
    if (t.kind === "deutsch") {
      const x = titles[id];
      return { id, cells: { ...base, alt: zurueck ? (x?.neu ?? "") : (x?.alt ?? ""), neu: zurueck ? (x?.alt ?? "") : (x?.neu ?? "") } };
    }
    const alt = Number(t.params.alt ?? 4.99);
    const neu = Number(t.params.neu ?? 5.99);
    return { id, cells: { ...base, alt: zurueck ? neu : alt, neu: zurueck ? alt : neu } };
  });
}

const ARM_NAME: Record<SichtArm, string> = { vergleich: "Vergleich (Satz bleibt)", "17.5": "17,5 %", "20": "20 %" };

function SichtVorschau({ plan }: { plan: Pick<SichtPlan, "kandidaten" | "schwaechste" | "grenze" | "kosten" | "gruppen"> }) {
  return (
    <div className="tax-scroll">
      <p className="bst-sub">
        {plan.kandidaten} Angebote bis 20 € mit Bestand (ohne die Ladenhüter-Werbung bis 13.02.2027, ohne Angebote unter 30 Tagen), davon die schwächsten 25 %: <b>{plan.schwaechste}</b>
        {plan.grenze ? <> (höchstens {plan.grenze.sold} Verkäufe im eBay-Zeitraum und {num(plan.grenze.clicksPerDay, 2)} Klicks je Tag)</> : null}.
        Mehrkosten in 30 Tagen bei gleich vielen Verkäufen etwa <b>{eur(plan.kosten.mehrkosten30)}</b>, bei doppelt so vielen Verkäufen etwa {eur(plan.kosten.mehrkosten30Doppelt)} (Gebühr bisher {eur(plan.kosten.gebuehr30Vorher)}).
      </p>
      <table className="tax-table">
        <thead><tr><th>Gruppe</th><th className="num">Artikel</th><th className="num">Satz vorher Ø</th><th className="num">Preis Ø</th><th className="num">Verkäufe 90 T</th><th className="num">Klicks/Tag</th><th className="num">Impressionen/Tag</th></tr></thead>
        <tbody>
          {plan.gruppen.map((g) => (
            <tr key={g.arm}><td>{ARM_NAME[g.arm]}</td><td className="num">{g.artikel}</td><td className="num">{num(g.schnittSatzVorher)} %</td><td className="num">{eur(g.schnittPreis)}</td><td className="num">{g.verkaeufe90}</td><td className="num">{num(g.klicksJeTag, 1)}</td><td className="num">{g.impressionenJeTag}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SichtTabelle({ a }: { a: SichtAuswertung }) {
  const pp = (x: number | null) => (x === null ? "–" : `${x >= 0 ? "+" : "−"}${num(Math.abs(x) * 100, 0)} %`);
  return (
    <div className="tax-scroll">
      <p className="bst-sub">Vergleichswochen ab {a.vorherWochen.map((m) => dmy(m)).join(", ")}; Testwochen ab {a.testWochen.map((m) => dmy(m)).join(", ")} ({a.vorhandeneTestWochen.length} von {a.testWochen.length} schon da).</p>
      <table className="tax-table">
        <thead><tr><th>Gruppe</th><th className="num">Artikel</th><th className="num">Impressionen</th><th className="num">Klicks</th><th className="num">Verkäufe</th><th className="num">Anzeigengebühr</th><th className="num">Impr. gegen Vergleich</th><th className="num">Klicks gegen Vergleich</th><th className="num">Verkäufe gegen Vergleich</th></tr></thead>
        <tbody>
          {a.arme.map((e) => (
            <tr key={e.arm}>
              <td>{ARM_NAME[e.arm]}</td>
              <td className="num">{e.artikel}</td>
              <td className="num">{e.nachher.adImpressions + e.nachher.organicImpressions} ({pp(e.aenderung.impressionen)})</td>
              <td className="num">{e.nachher.adClicks} ({pp(e.aenderung.klicks)})</td>
              <td className="num">{e.nachher.adSold + e.nachher.organicSold} ({pp(e.aenderung.verkaeufe)})</td>
              <td className="num">{eur(e.nachher.adFees)} ({pp(e.aenderung.gebuehr)})</td>
              <td className="num">{pp(e.gegenVergleich?.impressionen ?? null)}</td>
              <td className="num">{pp(e.gegenVergleich?.klicks ?? null)}</td>
              <td className="num">{pp(e.gegenVergleich?.verkaeufe ?? null)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {a.shop && a.shop.length > 0 && (
        <>
          <p className="bst-sub" style={{ marginTop: 12 }}>Gesamter Shop je Woche (Ziel: ROAS über die Wochen steigern; am Anfang darf er durch den Test sinken).</p>
          <table className="tax-table">
            <thead><tr><th>Woche ab</th><th className="num">ROAS</th><th className="num">Anzeigenumsatz</th><th className="num">Gebühr</th><th className="num">Verkauft Anzeige</th><th className="num">Verkauft organisch</th><th className="num">Impressionen</th><th className="num">Klicks</th></tr></thead>
            <tbody>
              {a.shop.map((w) => (
                <tr key={w.montag}>
                  <td>{dmy(w.montag)}{a.testWochen.includes(w.montag) ? " (Test)" : a.vorherWochen.includes(w.montag) ? " (vorher)" : ""}</td>
                  <td className="num">{w.roas === null ? "–" : num(w.roas, 2)}</td>
                  <td className="num">{eur(w.anzeigenUmsatz)}</td>
                  <td className="num">{eur(w.gebuehr)}</td>
                  <td className="num">{w.verkauftAnzeige}</td>
                  <td className="num">{w.verkauftOrganisch}</td>
                  <td className="num">{w.impressionen.toLocaleString("de-DE")}</td>
                  <td className="num">{w.klicks}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      <Erklaerung>
        In Klammern: Änderung je Woche gegen die eigenen Wochen vor dem Test. „Gegen Vergleich“: diese Änderung minus die Änderung der Vergleichsgruppe
        (gleich schwache Angebote, per Los gezogen, Satz unverändert). Erst diese Zahl zeigt den Effekt des höheren Satzes; Weihnachten und Saison stecken in beiden Gruppen.
        Verkäufe sind bei schwachen Angeboten selten: Impressionen und Klicks sind die verlässlicheren Zeichen.
      </Erklaerung>
    </div>
  );
}

type SichtStand = Awaited<ReturnType<typeof standSichtbarkeit>>;

function TestKarte({ t, ev, art, sicht }: { t: TestView; ev: TestEvaluation | PortoVergleich | null; art: Map<string, ArtInfo>; sicht: SichtStand }) {
  const gruppen = t.groupA.length + t.groupB.length > 0;
  const umgestellt = typeof t.params.umgestelltAm === "string" ? (t.params.umgestelltAm as string) : null;
  const liste = t.kind === "kleinpreis" || t.kind === "deutsch";
  const zurueck = liste && (t.status === "verworfen" || t.status === "beendet");
  const nameOf = (id: string) => art.get(id)?.nameRaw ?? id;
  const zeitText =
    t.status === "angelegt"
      ? "Noch nicht gestartet: nach dem Umstellen in Billbee „umgestellt am …“ eintragen, ab dann läuft die Zeit."
      : `${dmy(t.startedAt)} bis ${dmy(t.endsAt)}${umgestellt ? ` (umgestellt am ${dmy(umgestellt)})` : ""}`;
  return (
    <section className="bst-card" id={t.id}>
      <h3>{t.name} <span className="bst-sub">· {STATUS_NAME[t.status]}</span></h3>
      <p className="bst-sub">{zeitText}</p>
      {gruppen && (
        <p className="bst-sub">
          Gruppe A {t.groupA.length} Artikel, Gruppe B {t.groupB.length} Artikel.
        </p>
      )}
      {t.kind === "spartest" && (
        <p className="bst-sub">60 meistverkaufte Angebote per Los: A 3 Punkte günstiger (mindestens 4 %), B unverändert, beide ruhen für die Montags-Runde. „Test beenden“ stellt A auf den alten Satz zurück und hält die Auswertung fest.</p>
      )}
      {t.kind === "ehrlichkeit" && (
        <p className="bst-sub">Die Ehrlichkeitsprobe wird auf der Seite <a href="/anzeigen">Anzeigen</a> gestartet und beendet; hier steht nur die Auswertung.</p>
      )}
      {t.kind === "kleinpreis" && t.status === "angelegt" && (
        <div className="bst-note">Gruppe A ({t.groupA.length} Karten) in Billbee von {de2(Number(t.params.alt ?? 4.99))} € auf {de2(Number(t.params.neu ?? 5.99))} € stellen: die Liste unten als CSV laden. Gruppe B bleibt.</div>
      )}
      {t.kind === "deutsch" && t.status === "angelegt" && (
        <div className="bst-note">Titel der Gruppe A mit dem Vorschlag „… Deutsch“ ersetzen (höchstens 80 Zeichen): die Liste unten als CSV laden. Laufzeit 6 Wochen.</div>
      )}
      {zurueck && <div className="bst-note">{t.status === "verworfen" ? "Verworfen: " : "Beendet: "}Wer zurück will, stellt Gruppe A mit der folgenden Liste wieder auf den alten {t.kind === "deutsch" ? "Titel" : "Preis"} (Billbee).</div>}
      {liste && (
        <details>
          <summary>{zurueck ? "Liste zum Zurückstellen" : "Liste zum Umstellen"} (Gruppe A, {t.groupA.length})</summary>
          <SortierListe spalten={GRUPPEN_SPALTEN} zeilen={umstellListe(t, art, zurueck)} csvName={`${t.kind}-${zurueck ? "zurueck" : "umstellen"}.csv`} leer="Keine Artikel." />
        </details>
      )}
      {gruppen && (
        <details>
          <summary>Gruppen mit Artikeln anzeigen</summary>
          <div className="bst-sub" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 16 }}>
            <div>
              <b>A ({t.groupA.length})</b>
              <ul>{t.groupA.map((id) => <li key={id}>{nameOf(id)}</li>)}</ul>
            </div>
            <div>
              <b>B ({t.groupB.length})</b>
              <ul>{t.groupB.map((id) => <li key={id}>{nameOf(id)}</li>)}</ul>
            </div>
          </div>
        </details>
      )}
      {t.kind === "auslandsporto" && <p className="bst-sub">Stichtag {typeof t.params.stichtag === "string" ? dmy(t.params.stichtag) : "–"}, Laufzeit {Number(t.params.weeks ?? 8)} Wochen. Österreich und Schweiz, Umsatz und Bestellungen je Woche gegen die gleiche Zahl Wochen davor.</p>}
      {t.kind === "pruefpunkte" && <Pruefliste id={t.id} punkte={(t.params.punkte as Pruefpunkt[]) ?? []} zu={t.status !== "laufend" && t.status !== "beendet"} />}
      {t.kind === "sichtbarkeit" && sicht && sicht.id === t.id && (
        <>
          <p className="bst-sub">
            {sicht.params.vergleichEingefroren === false
              ? <>Testgruppen 17,5 % und 20 % zusammen {t.groupA.length} Angebote, die Montags-Runde ändert sie bis zum Ende nicht. Ohne Vergleichsgruppe (Chris): die Zeile „Vergleich“ ist nur eine Referenz, die nächsten 25 % der schwachen Angebote ({sicht.params.arme.vergleich.length}), nicht eingefroren.</>
              : <>Testgruppen 17,5 % und 20 % zusammen {t.groupA.length} Angebote (Gruppe A), Vergleich {t.groupB.length} (Gruppe B). Alle drei Gruppen ändert die Montags-Runde bis zum Ende nicht.</>}
          </p>
          <SichtTabelle a={sicht.auswertung} />
          <details><summary>Plan beim Start</summary><SichtVorschau plan={sicht.params.plan} /></details>
        </>
      )}
      {ev && (istPorto(ev) ? <PortoTabelle v={ev} /> : <GruppenTabelle t={t} ev={ev} />)}
      {t.kind === "sichtbarkeit" ? <SichtKnoepfe id={t.id} laufend={t.status === "laufend"} /> : <TestKnoepfe id={t.id} status={t.status} kind={t.kind} />}
    </section>
  );
}

export default async function Page() {
  const now = new Date();
  const tests = await listTests(prisma);
  const ids = [...new Set(tests.flatMap((t) => [...t.groupA, ...t.groupB]))];
  const arts = ids.length ? await prisma.article.findMany({ where: { id: { in: ids } }, select: { id: true, nameRaw: true, billbeeId: true, ebayItemId: true } }) : [];
  const art = new Map(arts.map((a) => [a.id, a]));
  const ergebnisse = new Map<string, TestEvaluation | PortoVergleich | null>();
  for (const t of tests) ergebnisse.set(t.id, await ergebnisFuer(prisma, t, now).catch(() => null));
  const aktiv = tests.filter((t) => t.status === "angelegt" || t.status === "laufend");
  const fertig = tests.filter((t) => t.status === "beendet" || t.status === "verworfen");
  const offeneTypen = aktiv.map((t) => t.kind);
  const sicht = await standSichtbarkeit(prisma).catch(() => null);
  const sichtLaeuft = aktiv.some((t) => t.kind === "sichtbarkeit");
  const sichtVorschau = sichtLaeuft ? null : await vorschauSichtbarkeit(prisma, now).catch(() => null);

  return (
    <AppShell title="Werkzeuge · Tests" subtitle="Kleine, ehrliche Versuche: Los, Vergleichsgruppe, Auswertung. Erst nach Wochen entscheiden.">
      <div className="bst ads">
        <section className="bst-card">
          <h3>Test anlegen</h3>
          <p className="bst-sub">
            Ein Ergebnis gilt als belastbar, wenn der Test mindestens 4 Wochen lief und jede Gruppe mindestens 20 Verkäufe hat. Davor steht „noch nicht belastbar“: nicht entscheiden.
            Die Ehrlichkeitsprobe für Anzeigen wird auf der Seite <a href="/anzeigen">Anzeigen</a> gestartet. Den Kleinpreis-Test siehst du auch in der <a href="/sortiment/preisrunde">Preisrunde</a>.
          </p>
          <TestAnlegen vorhanden={offeneTypen} />
        </section>

        {sichtVorschau && (
          <section className="bst-card" id="sichtbarkeit">
            <h3>Sichtbarkeitstest Anzeigensatz (Vorschau)</h3>
            <p className="bst-sub">
              Die schwächsten 25 % der Angebote bis 20 € (nach Verkäufen, dann Klicks und Impressionen je Tag) per Los in drei Gruppen: Vergleich, 17,5 % und 20 %.
              Laufzeit: 4 ganze Wochen ab {dmy(sichtVorschau.wochen.test[0])}, Ende {dmy(sichtVorschau.wochen.ende)}; danach erinnert „Heute“ an die Auswertung.
            </p>
            <SichtVorschau plan={sichtVorschau.plan} />
            <SichtKnoepfe id={null} laufend={false} />
          </section>
        )}

        <h2 className="bst-sub" style={{ margin: "16px 0 4px" }}>Laufende Tests ({aktiv.length})</h2>
        {aktiv.length === 0 && <p className="bst-sub">Gerade läuft kein Test.</p>}
        {aktiv.map((t) => <TestKarte key={t.id} t={t} ev={ergebnisse.get(t.id) ?? null} art={art} sicht={sicht} />)}

        <h2 className="bst-sub" style={{ margin: "16px 0 4px" }}>Abgeschlossene Tests ({fertig.length})</h2>
        {fertig.length === 0 && <p className="bst-sub">Noch kein Test abgeschlossen.</p>}
        {fertig.map((t) => <TestKarte key={t.id} t={t} ev={ergebnisse.get(t.id) ?? null} art={art} sicht={sicht} />)}
        <section className="bst-card" id="billbee-tests">
          <h3>Billbee-Prüfläufe B1 bis B3</h3>
          <BillbeeApiTests />
        </section>
        <section className="bst-card" id="steuer-tests">
          <h3>Steuer am eBay-Angebot: S1 und S2</h3>
          <EbaySteuerTests />
        </section>
        <section className="bst-card" id="ebay-tests">
          <h3>eBay-Prüfpunkte T1 bis T10</h3>
          <EbayTestliste />
        </section>
        <p className="bst-foot">Test-Typen: {Object.values(KIND_NAME).join(", ")}.</p>
      </div>
    </AppShell>
  );
}
