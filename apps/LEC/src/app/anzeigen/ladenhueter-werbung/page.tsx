import { AppShell } from "@/components/shell/AppShell";
import "@/components/orders/bestellungen.css";
import "@/components/tax/tax.css";
import { prisma } from "@/lib/db/client";
import { ABVERKAUF_ENDE } from "@/lib/ads/abverkaufMindestsatz";
import { addDays, weekLabel } from "@/lib/ads/weeks";
import type { WochenSumme } from "@/lib/ads/ladenhueterWerbung";
import { loadLadenhueterWerbung } from "@/lib/ads/ladenhueterWerbungLoad";
import { LadenhueterListe } from "@/components/ads/LadenhueterListe";

export const dynamic = "force-dynamic";

const nf = (n: number, d = 0) => n.toLocaleString("de-DE", { minimumFractionDigits: d, maximumFractionDigits: d });
const de = (tag: string) => tag.split("-").reverse().join(".");
const PHASE = { vorher: "vorher", start: "Startwoche", seit: "Test" } as const;

function Tabelle({ zeilen }: { zeilen: WochenSumme[] }) {
  return (
    <div className="tax-scroll">
      <table className="tax-table">
        <thead>
          <tr>
            <th>Woche</th>
            <th>Phase</th>
            <th className="num">Artikel aktiv</th>
            <th className="num">Ø Satz</th>
            <th className="num">Impr. Anz.</th>
            <th className="num">Impr. org.</th>
            <th className="num">Klicks</th>
            <th className="num">CTR</th>
            <th className="num">Verk. (Anz. + org.)</th>
            <th className="num">Anzeigengebühr</th>
          </tr>
        </thead>
        <tbody>
          {zeilen.map((w) => (
            <tr key={w.key} style={w.phase === "vorher" ? { opacity: 0.7 } : undefined}>
              <td>{weekLabel(w.key)}</td>
              <td>{w.keineDaten ? "noch nicht abgerufen" : PHASE[w.phase]}</td>
              {w.keineDaten ? (
                <td className="num" colSpan={8}>
                  –
                </td>
              ) : (
                <>
                  <td className="num">{nf(w.artikel)}</td>
                  <td className="num">{w.satz === null ? "–" : `${nf(w.satz, 1)} %`}</td>
                  <td className="num">{nf(w.adImpressions)}</td>
                  <td className="num">{nf(w.organicImpressions)}</td>
                  <td className="num">{nf(w.adClicks)}</td>
                  <td className="num">{w.ctr === null ? "–" : `${nf(w.ctr * 100, 2)} %`}</td>
                  <td className="num">
                    {nf(w.adSold + w.organicSold)} <span className="bst-sub">({nf(w.adSold)} + {nf(w.organicSold)})</span>
                  </td>
                  <td className="num">{nf(w.adFees, 2)} €</td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function Page() {
  const d = await loadLadenhueterWerbung(prisma);
  const bis = de(addDays(ABVERKAUF_ENDE, -1));
  const n15 = d.artikel.filter((a) => a.arm === 15).length;
  const n20 = d.artikel.length - n15;
  return (
    <AppShell title="Ladenhüter-Werbung" subtitle="Mehr Werbung statt Rabatt: Test 15 % gegen 20 % Anzeigensatz, Woche für Woche">
      <div className="bst tax bst-voll">
        <section className="bst-card">
          <h3>
            Gruppe: {nf(d.anzahl)} Artikel, Test seit {de(d.start)}, gilt bis {bis}
          </h3>
          <p className="bst-sub">
            Per Los (Artikel-Id, fester Schlüssel) bekommt die Hälfte 20 % Anzeigensatz, die andere Hälfte 15 %: {nf(n20)} Artikel im Arm 20 %, {nf(n15)} im Arm 15 %. Die Zahlen
            sind Wochensummen aus den gespeicherten eBay-Wochenberichten (Montag bis Sonntag); die Wochen davor sind die Vergleichsbasis, die Startwoche ist gemischt. Impressionen
            und Klicks zählen nur Artikel mit Aktivität in der Woche.
          </p>
        </section>
        <section className="bst-card">
          <h3>Arm 20 % ({nf(n20)} Artikel)</h3>
          <Tabelle zeilen={d.wochen["20"]} />
        </section>
        <section className="bst-card">
          <h3>Arm 15 % ({nf(n15)} Artikel)</h3>
          <Tabelle zeilen={d.wochen["15"]} />
        </section>
        <section className="bst-card">
          <h3>Artikel</h3>
          <p className="bst-sub">Zahlen seit der Startwoche (ganze Wochen, Anzeige und organisch). Spaltenkopf anklicken zum Sortieren, Name öffnet das Artikel-Detail.</p>
          <LadenhueterListe artikel={d.artikel} />
        </section>
      </div>
    </AppShell>
  );
}
