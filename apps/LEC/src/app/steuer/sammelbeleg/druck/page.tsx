import { prisma } from "@/lib/db/client";
import { AutoDruck } from "@/app/sortiment/ladenhueter/druck/AutoDruck";
import "@/app/sortiment/ladenhueter/druck/druck.css";
import { istMonat, ladeAuszahlungen, ladeMonatsbeleg, ladeSammelbeleg } from "@/lib/tax/sammelbelegLoad";
import type { Sammelbeleg } from "@/lib/tax/sammelbeleg";

export const dynamic = "force-dynamic";

const de2 = (v: number) => v.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dmy = (iso: string | null) => (iso ? new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso).toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" }) : "–");

function Abschnitt({ b }: { b: Sammelbeleg }) {
  const a = b.auszahlung;
  return (
    <>
      <h2>Rechnungen nach § 25a auf diesem Beleg ({b.zeilen.length})</h2>
      <table>
        <thead><tr><th>Rechnungsnr.</th><th>Datum</th><th>Bestellung</th><th className="num">Verkauf brutto</th><th className="num">Einkauf</th><th className="num">Marge</th><th className="num">eBay − LEC</th><th className="num">Gebühr</th><th className="num">Netto bei eBay</th><th>Hinweis</th></tr></thead>
        <tbody>
          {b.zeilen.map((z) => (
            <tr key={z.ref}>
              <td>{z.rechnungsNr ?? "–"}</td><td>{dmy(z.rechnungsDatum)}</td><td>{z.ref}</td>
              <td className="num">{de2(z.vk)}</td><td className="num">{de2(z.ek)}</td><td className={`num${z.marge < 0 ? " flag" : ""}`}>{de2(z.marge)}</td>
              <td className={`num${z.abweichungEbay != null && Math.abs(z.abweichungEbay) > 0.015 ? " flag" : ""}`}>{z.abweichungEbay == null ? "–" : de2(z.abweichungEbay)}</td>
              <td className="num">{de2(z.gebuehr)}</td><td className="num">{de2(z.netto)}</td>
              <td className="flag">{[z.ekFehlt ? "EK fehlt" : "", !z.rechnungsNr ? "Nr. fehlt" : ""].filter(Boolean).join(", ")}</td>
            </tr>
          ))}
          <tr><th colSpan={3}>Summe</th><th className="num">{de2(b.summen.vk)}</th><th className="num">{de2(b.summen.ek)}</th><th className="num">{de2(b.summen.margeGesamt)}</th><th colSpan={4}></th></tr>
        </tbody>
      </table>
      <h2>Zum Abtippen in Lexoffice (eine Einnahme, zwei Positionen)</h2>
      <table>
        <tbody>
          <tr><td>Marge brutto, Steuersatz 19 % (darin USt {de2(b.summen.ustInMarge)} €, Bemessungsgrundlage netto {de2(b.summen.bemessungNetto)} €)</td><td className="num"><b>{de2(b.summen.margeBrutto19)} €</b></td></tr>
          <tr><td>Einkaufsanteil, Steuersatz 0 % (ohne USt)</td><td className="num"><b>{de2(b.summen.ekAnteil0)} €</b></td></tr>
          <tr><td>Belegsumme (= Verkauf brutto der Rechnungen oben)</td><td className="num"><b>{de2(b.summen.vk)} €</b></td></tr>
        </tbody>
      </table>
      <h2>Aufgeht-Übersicht dieser Auszahlung</h2>
      <table>
        <thead><tr><th>Posten</th><th className="num">Anzahl</th><th className="num">Betrag</th></tr></thead>
        <tbody>
          {b.abgleich.aufgliederung.map((k) => (<tr key={k.art}><td>Verkäufe: {k.label}</td><td className="num">{k.anzahl}</td><td className="num">{de2(k.brutto)}</td></tr>))}
          <tr><th>Verkäufe brutto gesamt</th><th></th><th className="num">{de2(b.abgleich.verkaeufeBrutto)}</th></tr>
          <tr><td>− eBay-Verkaufsgebühren</td><td></td><td className="num">{de2(-b.abgleich.gebuehrenVerkauf)}</td></tr>
          <tr><td>− Erstattungen</td><td></td><td className="num">{de2(b.abgleich.erstattungen)}</td></tr>
          {b.abgleich.sonstige.map((s) => (<tr key={s.typ}><td>Sonstige Buchungen: {s.typ}</td><td className="num">{s.anzahl}</td><td className="num">{de2(s.betrag)}</td></tr>))}
          <tr><th>= Summe der Buchungen</th><th></th><th className="num">{de2(b.abgleich.buchungenSumme)}</th></tr>
          <tr><td>Auszahlungsbetrag laut eBay</td><td></td><td className="num">{a.betrag == null ? "unbekannt" : de2(a.betrag)}</td></tr>
          <tr><th>Rest (muss 0,00 sein)</th><th></th><th className={`num${b.abgleich.rest != null && Math.abs(b.abgleich.rest) > 0.015 ? " flag" : ""}`}>{b.abgleich.rest == null ? "nicht prüfbar" : de2(b.abgleich.rest)}</th></tr>
        </tbody>
      </table>
      {b.hinweise.some((h) => h.art !== "nichtInLec") && (
        <>
          <h2>Nicht auf dem Beleg, nur zur Kontrolle ({b.hinweise.filter((h) => h.art !== "nichtInLec").length})</h2>
          <table>
            <thead><tr><th>Bestellung</th><th>Rechnungsnr.</th><th>Datum</th><th className="num">Brutto</th><th className="num">Gebühr</th><th className="num">Etikett</th><th className="num">Netto bei eBay</th><th>Hinweis</th></tr></thead>
            <tbody>
              {b.hinweise.filter((h) => h.art !== "nichtInLec").map((h) => (
                <tr key={`${h.art}-${h.ref}`}><td>{h.ref}</td><td>{h.rechnungsNr ?? "–"}</td><td>{dmy(h.rechnungsDatum)}</td><td className="num">{h.brutto == null ? "–" : de2(h.brutto)}</td><td className="num">{h.gebuehr == null ? "–" : de2(h.gebuehr)}</td><td className="num">{h.etikett == null ? "–" : de2(h.etikett)}</td><td className="num">{h.netto == null ? "–" : de2(h.netto)}</td><td>{h.text}</td></tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      {b.privat.anzahl > 0 && (
        <>
          <h2>Privatverkäufe in dieser Auszahlung: als Privateinlage buchen ({b.privat.anzahl})</h2>
          <table>
            <thead><tr><th>Bestellung</th><th className="num">Verkauf brutto</th><th className="num">eBay-Gebühr</th><th className="num">Versandetikett</th><th className="num">Netto (Privateinlage)</th></tr></thead>
            <tbody>
              {b.hinweise.filter((h) => h.art === "nichtInLec").map((h) => (
                <tr key={h.ref}><td>{h.ref}</td><td className="num">{h.brutto == null ? "–" : de2(h.brutto)}</td><td className="num">{h.gebuehr == null ? "–" : de2(-h.gebuehr)}</td><td className="num">{h.etikett == null ? "–" : de2(h.etikett)}</td><td className="num">{h.netto == null ? "–" : de2(h.netto)}</td></tr>
              ))}
              <tr><th>Summe</th><th className="num">{de2(b.privat.brutto)}</th><th className="num">{de2(-b.privat.gebuehr)}</th><th className="num">{de2(b.privat.etikett)}</th><th className="num">{de2(b.privat.netto)}</th></tr>
            </tbody>
          </table>
        </>
      )}
    </>
  );
}

/**
 * Druckansicht des Sammelbelegs (Chris 02.01.2027): `?monat=2027-01` = EIN Beleg je Monat über alle eBay-Auszahlungen des Monats (Hauptweg),
 * `?payout=<id>` = eine einzelne Auszahlung. Als PDF speichern über den Druckdialog, in Lexoffice als Einnahme hochladen und mit Teilbeträgen den
 * Auszahlungen zuordnen. Unten die Übersicht, die auf den Cent aufgehen muss; jede Abweichung steht als Warnung da.
 * Die volle Aufzeichnung nach § 25a Abs. 6 UStG je Verkauf liegt in LEC (/steuer, CSV); jede Rechnung hier ist über ihre Nummer dort auffindbar.
 */
export default async function Page({ searchParams }: { searchParams: Promise<{ payout?: string; monat?: string }> }) {
  const { payout, monat } = await searchParams;
  if (monat) return istMonat(monat) ? <Monat monat={monat} /> : <div className="druck">Monat im Format JJJJ-MM.</div>;
  if (!payout) return <div className="druck">Auszahlung oder Monat fehlt (?monat=2027-01 oder ?payout=…).</div>;
  let b: Sammelbeleg | null = null;
  let fehler: string | null = null;
  try {
    b = await ladeSammelbeleg(prisma, payout);
  } catch (e) {
    fehler = e instanceof Error ? e.message : String(e);
  }
  if (!b) return <div className="druck">Sammelbeleg nicht erzeugt: {fehler}</div>;
  const a = b.auszahlung;
  return (
    <div className="druck">
      <AutoDruck />
      <div className="druck-kopf noprint">Druckdialog öffnet sich automatisch: Ziel „Als PDF speichern“.</div>
      <h2>Sammelbeleg § 25a (Differenzbesteuerung) zur eBay-Auszahlung</h2>
      <p>Auszahlung {dmy(a.datum)} · Betrag {a.betrag == null ? "unbekannt" : `${de2(a.betrag)} €`} · Kennung {a.payoutId}{a.quelle === "berechnet" ? " · Betrag aus den Buchungen berechnet" : ""}</p>
      <Warnungen w={b.warnungen} />
      <Abschnitt b={b} />
      <Summen s={b.summen} />
      <p>Erstellt von LEC. Die Einzelrechnungen (Nummer oben) liegen in Billbee; Verkaufs- und Einkaufspreis je Verkauf und die Bemessungsgrundlagen stehen in der § 25a-Aufzeichnung in LEC (/steuer).</p>
    </div>
  );
}

function Warnungen({ w }: { w: string[] }) {
  if (w.length === 0) return null;
  return (
    <div className="druck-hinweis">
      ACHTUNG, bitte vor dem Hochladen prüfen:
      <ul>{w.map((x) => <li key={x}>{x}</li>)}</ul>
    </div>
  );
}

function Summen({ s }: { s: Sammelbeleg["summen"] }) {
  return (
    <>
      <h2>Zum Abtippen in Lexoffice (eine Einnahme, zwei Positionen)</h2>
      <table>
        <tbody>
          <tr><td>Marge brutto, Steuersatz 19 % (darin USt {de2(s.ustInMarge)} €, Bemessungsgrundlage netto {de2(s.bemessungNetto)} €)</td><td className="num"><b>{de2(s.margeBrutto19)} €</b></td></tr>
          <tr><td>Einkaufsanteil, Steuersatz 0 % (ohne USt)</td><td className="num"><b>{de2(s.ekAnteil0)} €</b></td></tr>
          <tr><td>Belegsumme (= Verkauf brutto aller § 25a-Rechnungen oben)</td><td className="num"><b>{de2(s.vk)} €</b></td></tr>
        </tbody>
      </table>
    </>
  );
}

async function Monat({ monat }: { monat: string }) {
  let m: Awaited<ReturnType<typeof ladeMonatsbeleg>> | null = null;
  let fehler: string | null = null;
  try {
    m = await ladeMonatsbeleg(prisma, monat);
  } catch (e) {
    fehler = e instanceof Error ? e.message : String(e);
  }
  if (!m) return <div className="druck">Monatsbeleg nicht erzeugt: {fehler}</div>;
  const [j, mm] = monat.split("-");
  return (
    <div className="druck">
      <AutoDruck />
      <div className="druck-kopf noprint">Druckdialog öffnet sich automatisch: Ziel „Als PDF speichern“.</div>
      <h2>Sammelbeleg § 25a (Differenzbesteuerung) {mm}/{j}{m.fertig ? "" : " — ENTWURF, Monat noch nicht vorbei"}</h2>
      <p>{m.belege.length} eBay-Auszahlung(en) im Monat · Auszahlungen zusammen {de2(m.auszahlungenSumme)} €</p>
      <Warnungen w={m.warnungen} />
      <Summen s={m.summen} />
      <h2>Aufteilung auf die Auszahlungen (für die Zuordnung in Lexoffice)</h2>
      <table>
        <thead><tr><th>Auszahlung</th><th className="num">Betrag</th><th className="num">§ 25a-Anteil (Verkauf brutto)</th><th className="num">davon Marge</th><th className="num">Rest der Auszahlung (19 %, 2026, Gebühren …)</th></tr></thead>
        <tbody>
          {m.belege.map((b) => (
            <tr key={b.auszahlung.payoutId}>
              <td>{dmy(b.auszahlung.datum)} · {b.auszahlung.payoutId}</td>
              <td className="num">{b.auszahlung.betrag == null ? "–" : de2(b.auszahlung.betrag)}</td>
              <td className="num">{de2(b.summen.vk)}</td>
              <td className="num">{de2(b.summen.margeGesamt)}</td>
              <td className="num">{b.auszahlung.betrag == null ? "–" : de2(b.auszahlung.betrag - b.summen.vk)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {m.belege.map((b) => (
        <section key={b.auszahlung.payoutId} className="druck-ordner">
          <h2>Auszahlung {dmy(b.auszahlung.datum)} · Betrag {b.auszahlung.betrag == null ? "unbekannt" : `${de2(b.auszahlung.betrag)} €`} · Kennung {b.auszahlung.payoutId}</h2>
          <Abschnitt b={b} />
        </section>
      ))}
      <p>Erstellt von LEC. Die Einzelrechnungen (Nummer oben) liegen in Billbee; Verkaufs- und Einkaufspreis je Verkauf und die Bemessungsgrundlagen stehen in der § 25a-Aufzeichnung in LEC (/steuer).</p>
    </div>
  );
}
