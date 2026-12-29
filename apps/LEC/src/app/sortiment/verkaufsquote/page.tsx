import { AppShell } from "@/components/shell/AppShell";
import "@/components/orders/bestellungen.css";
import "@/components/tax/tax.css";
import { prisma } from "@/lib/db/client";
import { FENSTER, type QuoteZeile, type QuoteZelle } from "@/lib/dashboard/verkaufsquote";
import { SpielLinks } from "@/components/shell/SpielLinks";
import { parseSpielParam, SPIEL_NAMEN } from "@/lib/parsing/cardFilter";
import { loadVerkaufsquote } from "@/lib/dashboard/verkaufsquoteLoad";

export const dynamic = "force-dynamic";

const pct = (z: QuoteZelle) => (z.quote === null ? "–" : `${Math.round(z.quote * 100)} %`);
const n = (v: number) => v.toLocaleString("de-DE");
const datum = (d: Date | null) => (d ? d.toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" }) : "–");

function Tabelle({ zeilen, titel }: { zeilen: QuoteZeile[]; titel: string }) {
  return (
    <div className="tax-scroll">
      <table className="tax-table">
        <thead>
          <tr>
            <th>{titel}</th>
            <th className="num">Artikel</th>
            {FENSTER.map((t) => (
              <th key={t} className="num">
                in {t} Tagen
              </th>
            ))}
            <th className="num">Median Tage bis Verkauf</th>
          </tr>
        </thead>
        <tbody>
          {zeilen.map((z) => (
            <tr key={z.key}>
              <td>{z.label}</td>
              <td className="num">{n(z.artikel)}</td>
              {z.zellen.map((c, i) => (
                <td key={FENSTER[i]} className="num" title={`${n(c.verkauft)} von ${n(c.basis)} Artikeln, die seit mindestens ${FENSTER[i]} Tagen eingestellt sind`}>
                  {pct(c)} <span className="bst-sub">({n(c.basis)})</span>
                </td>
              ))}
              <td className="num">{z.medianTage ?? "–"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const spiel = parseSpielParam((await searchParams).spiel);
  const d = await loadVerkaufsquote(prisma, new Date(), spiel);
  const zu = d.zuordnung;
  return (
    <AppShell title={spiel ? `Verkaufsquote ${SPIEL_NAMEN[spiel]}` : "Verkaufsquote"} topbarRight={<SpielLinks pfad="/sortiment/verkaufsquote" spiel={spiel} />} subtitle="Wie viel Prozent der Artikel verkaufen sich in den ersten 30, 60, 90, 180 und 365 Tagen nach dem Einstellen?">
      <div className="bst tax bst-breit">
        <section className="bst-card">
          <h3>Alle Artikel</h3>
          <p className="bst-sub">
            Anteil der Artikel mit mindestens einem Verkauf in den ersten X Tagen. In Klammern: wie viele Artikel lange genug eingestellt sind, um mitzuzählen (jüngere fehlen
            bewusst). Ausgeblendete, ausgelistete und ausgelaufene Artikel zählen mit.
          </p>
          <Tabelle titel="Gruppe" zeilen={[d.gesamt, d.nurExakt]} />
        </section>
        <section className="bst-card">
          <h3>Nach Preis</h3>
          <p className="bst-sub">Preis je Verkaufseinheit heute (eBay-Preis, sonst Billbee-VK, sonst mittlerer Verkaufspreis).{d.ohnePreis > 0 ? ` ${n(d.ohnePreis)} Artikel ohne Preis fehlen hier.` : ""}</p>
          <Tabelle titel="Preisklasse" zeilen={d.preis} />
          <div style={{ marginTop: 12 }} />
          <Tabelle titel="Preisklasse fein" zeilen={d.preisFein} />
        </section>
        <section className="bst-card">
          <h3>Verkauft sich ein Ladenhüter noch?</h3>
          <p className="bst-sub">Von den Artikeln, die nach X Tagen noch keinen Verkauf hatten: Anteil, der bis Y Tage doch noch verkauft wurde.</p>
          <div className="tax-scroll">
            <table className="tax-table">
              <thead>
                <tr>
                  <th>nach X Tagen unverkauft</th>
                  <th className="num">bis Y Tage verkauft</th>
                  <th className="num">alle</th>
                  {d.spaet[0]?.preis.map((p) => (
                    <th key={p.label} className="num">
                      {p.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {d.spaet.map((s) => (
                  <tr key={`${s.bis}-${s.dann}`}>
                    <td>{s.bis} Tage</td>
                    <td className="num">{s.dann} Tage</td>
                    <td className="num">
                      {pct(s.zelle)} <span className="bst-sub">({n(s.zelle.basis)})</span>
                    </td>
                    {s.preis.map((p) => (
                      <td key={p.label} className="num">
                        {pct(p.zelle)} <span className="bst-sub">({n(p.zelle.basis)})</span>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="bst-card">
          <h3>Nach Einstelljahr</h3>
          <Tabelle titel="Jahr" zeilen={d.jahre} />
        </section>
        <section className="bst-card">
          <h3>Woher das Einstelldatum kommt</h3>
          <p className="bst-sub">
            Exakt aus dem eBay-Kampagnenbericht: {n(zu.exakt)} Artikel. Geschätzt aus der eBay-Artikelnummer: {n(zu.geschaetzt)} Artikel (die Nummern wachsen mit der Zeit; Grundlage
            sind {n(d.kurvenPunkte)} exakt bekannte Angebote vom {datum(d.kurveVon)} bis {datum(d.kurveBis)}
            {d.kurvenFehler ? `, Fehler der Schätzung im Median ${Math.round(d.kurvenFehler.median)} Tage, bei 90 % höchstens ${Math.round(d.kurvenFehler.p90)} Tage` : ""}). Nicht
            gezählt: {n(zu.ohneDatum)} Artikel ohne Datum (keine Artikelnummer oder außerhalb des bekannten Bereichs) und {n(zu.verkaufVorStart)} Artikel mit einem Verkauf vor dem
            Einstelldatum (ein älteres Angebot ist unbekannt). Hatte ein Artikel mehrere Angebote, zählt das älteste.
          </p>
        </section>
      </div>
    </AppShell>
  );
}
