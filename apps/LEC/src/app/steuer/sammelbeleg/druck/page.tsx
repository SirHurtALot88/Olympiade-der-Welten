import { prisma } from "@/lib/db/client";
import { AutoDruck } from "@/app/sortiment/ladenhueter/druck/AutoDruck";
import "@/app/sortiment/ladenhueter/druck/druck.css";
import { ladeAuszahlungen, ladeSammelbeleg } from "@/lib/tax/sammelbelegLoad";
import type { Sammelbeleg } from "@/lib/tax/sammelbeleg";

export const dynamic = "force-dynamic";

const de2 = (v: number) => v.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dmy = (iso: string | null) => (iso ? new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso).toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" }) : "–");

/**
 * Druckansicht des Sammelbelegs einer eBay-Auszahlung (Chris 02.01.2027). Als PDF speichern über den Druckdialog, dann in Lexoffice als
 * Einnahme hochladen und der Auszahlung zuordnen. Unten die Übersicht, die auf den Cent aufgehen muss; jede Abweichung steht als Warnung da.
 * Die volle Aufzeichnung nach § 25a Abs. 6 UStG je Verkauf liegt in LEC (/steuer, CSV); jede Rechnung hier ist über ihre Nummer dort auffindbar.
 */
export default async function Page({ searchParams }: { searchParams: Promise<{ payout?: string }> }) {
  const { payout } = await searchParams;
  if (!payout) return <div className="druck">Auszahlung fehlt (?payout=…).</div>;
  let b: Sammelbeleg | null = null;
  let fehler: string | null = null;
  try {
    b = await ladeSammelbeleg(prisma, payout);
    if (b.auszahlung.quelle === "berechnet") {
      // Betrag und Datum aus der Auszahlungsliste nachziehen, wenn lesbar (Fenster um das Buchungsdatum).
      const d = b.auszahlung.datum?.slice(0, 10);
      if (d) {
        const bis = new Date(new Date(`${d}T00:00:00Z`).getTime() + 3 * 86_400_000).toISOString().slice(0, 10);
        const von = new Date(new Date(`${d}T00:00:00Z`).getTime() - 40 * 86_400_000).toISOString().slice(0, 10);
        const l = await ladeAuszahlungen(prisma, von, bis).catch(() => null);
        const a = l?.auszahlungen.find((x) => x.payoutId === payout && x.quelle === "ebay");
        if (a) b = await ladeSammelbeleg(prisma, payout, a);
      }
    }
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
      <p>
        Auszahlung {dmy(a.datum)} · Betrag {a.betrag == null ? "unbekannt" : `${de2(a.betrag)} €`} · Kennung {a.payoutId}
        {a.quelle === "berechnet" ? " · Betrag aus den Buchungen berechnet" : ""}
      </p>
      {b.warnungen.length > 0 && (
        <div className="druck-hinweis">
          ACHTUNG, bitte vor dem Hochladen prüfen:
          <ul>{b.warnungen.map((w) => <li key={w}>{w}</li>)}</ul>
        </div>
      )}
      <h2>Rechnungen nach § 25a auf diesem Beleg ({b.zeilen.length})</h2>
      <table>
        <thead><tr><th>Rechnungsnr.</th><th>Datum</th><th>Bestellung</th><th className="num">Verkauf brutto</th><th className="num">Einkauf</th><th className="num">Marge</th><th className="num">eBay − LEC</th><th>Hinweis</th></tr></thead>
        <tbody>
          {b.zeilen.map((z) => (
            <tr key={z.ref}>
              <td>{z.rechnungsNr ?? "–"}</td><td>{dmy(z.rechnungsDatum)}</td><td>{z.ref}</td>
              <td className="num">{de2(z.vk)}</td><td className="num">{de2(z.ek)}</td><td className={`num${z.marge < 0 ? " flag" : ""}`}>{de2(z.marge)}</td>
              <td className={`num${z.abweichungEbay != null && Math.abs(z.abweichungEbay) > 0.015 ? " flag" : ""}`}>{z.abweichungEbay == null ? "–" : de2(z.abweichungEbay)}</td>
              <td className="flag">{[z.ekFehlt ? "EK fehlt" : "", !z.rechnungsNr ? "Nr. fehlt" : ""].filter(Boolean).join(", ")}</td>
            </tr>
          ))}
          <tr><th colSpan={3}>Summe</th><th className="num">{de2(b.summen.vk)}</th><th className="num">{de2(b.summen.ek)}</th><th className="num">{de2(b.summen.margeGesamt)}</th><th colSpan={2}></th></tr>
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
      {b.hinweise.length > 0 && (
        <>
          <h2>Nicht auf dem Beleg, nur zur Kontrolle ({b.hinweise.length})</h2>
          <table>
            <thead><tr><th>Bestellung</th><th>Rechnungsnr.</th><th>Datum</th><th className="num">Brutto</th><th>Hinweis</th></tr></thead>
            <tbody>
              {b.hinweise.map((h) => (
                <tr key={`${h.art}-${h.ref}`}><td>{h.ref}</td><td>{h.rechnungsNr ?? "–"}</td><td>{dmy(h.rechnungsDatum)}</td><td className="num">{h.brutto == null ? "–" : de2(h.brutto)}</td><td>{h.text}</td></tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      <p>Erstellt von LEC. Die Einzelrechnungen (Nummer oben) liegen in Billbee; Verkaufs- und Einkaufspreis je Verkauf und die Bemessungsgrundlagen stehen in der § 25a-Aufzeichnung in LEC (/steuer).</p>
    </div>
  );
}
