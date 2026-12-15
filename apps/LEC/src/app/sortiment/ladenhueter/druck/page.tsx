import { prisma } from "@/lib/db/client";
import { KARTENART_FARBE } from "@/lib/market/kartenart";
import { ladeLadenhueterTage } from "@/lib/dashboard/ladenhueterTageLoad";
import { abschnittVon, sortiereFuerOrdner, waehleAus } from "@/lib/dashboard/ladenhueterTage";
import { AutoDruck } from "./AutoDruck";
import "./druck.css";

export const dynamic = "force-dynamic";

const de2 = (v: number) => v.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * Druckansicht der Ladenhüter-Liste (Chris, 15.12.2026): Tabelle mit Gitternetz und Abhak-Kästchen, je Ordner eine eigene Seite
 * (für Ramona pro Ordner). Als PDF speichern über den Druckdialog (Ziel "Als PDF speichern"). Nur Anzeige.
 */
export default async function Page({ searchParams }: { searchParams: Promise<{ tage?: string; gruppe?: string; markiert?: string }> }) {
  const sp = await searchParams;
  const tage = Number(sp.tage) > 0 ? Math.min(3650, Math.floor(Number(sp.tage))) : 365;
  const gruppe = sp.gruppe === "mindest" || sp.gruppe === "teurer" || sp.gruppe === "ohnePreis" ? sp.gruppe : "alle";
  const nurMarkiert = sp.markiert === "1";
  const erg = await ladeLadenhueterTage(prisma);
  const treffer = sortiereFuerOrdner(waehleAus(erg.zeilen, tage, gruppe, nurMarkiert));
  const proOrdner = new Map<string, typeof treffer>();
  for (const r of treffer) {
    const k = abschnittVon(r);
    (proOrdner.get(k) ?? proOrdner.set(k, []).get(k)!).push(r);
  }
  const datum = new Date().toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" });
  const gruppeText = { alle: "alle Preise", mindest: "Mindest-VK (unter 5 €)", teurer: "teurer (ab 5 €)", ohnePreis: "ohne Preis" }[gruppe];
  return (
    <div className="druck">
      <AutoDruck />
      <div className="druck-kopf noprint">
        Druckdialog öffnet sich automatisch: Ziel „Als PDF speichern“, Format A4 hoch oder quer. {treffer.length} Artikel.
      </div>
      {nurMarkiert && (
        <div className="druck-hinweis">
          HINWEIS: Alle Artikel dieser Liste bitte bei eBay beenden (eBay-Nr. in der Liste) und danach aus den Ordnern holen. Beendete Artikel bleiben auf der Liste.
        </div>
      )}
      {treffer.length === 0 && <p>Keine Artikel in dieser Auswahl.</p>}
      {[...proOrdner.entries()].map(([ordner, zeilen]) => (
        <section key={ordner} className="druck-ordner">
          <h2>
            {ordner} <span>({zeilen.length} Artikel · mehr als {tage} Tage nicht verkauft · {gruppeText}{nurMarkiert ? " · zum Auslisten markiert" : ""} · Stand {datum})</span>
          </h2>
          <table>
            <thead>
              <tr>
                <th className="ok">✓</th>
                <th>Nr.</th>
                <th>Artikel</th>
                <th>eBay-Nr.</th>
                <th>Seltenheit</th>
                <th>Kartenart</th>
                <th className="num">Bestand</th>
                <th className="num">Preis</th>
                <th className="num">Tage</th>
              </tr>
            </thead>
            <tbody>
              {zeilen.map((r, i) => (
                <tr key={r.id}>
                  <td className="ok">☐</td>
                  <td className="num">{i + 1}</td>
                  <td>
                    {r.name}
                    {r.markiert ? <b className="flag"> · markiert</b> : null}
                    {r.beendet ? <b className="flag"> · bei eBay beendet</b> : null}
                  </td>
                  <td className="num">{r.ebayItemId ?? ""}</td>
                  <td>{r.seltenheit ?? ""}</td>
                  <td>{r.kartenart ? `${r.kartenart}${KARTENART_FARBE[r.kartenart as keyof typeof KARTENART_FARBE] ? ` (${KARTENART_FARBE[r.kartenart as keyof typeof KARTENART_FARBE]})` : ""}` : ""}</td>
                  <td className="num">{r.stock}</td>
                  <td className="num">{r.preis === null ? "–" : de2(r.preis)}</td>
                  <td className="num">{r.tage}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </div>
  );
}
