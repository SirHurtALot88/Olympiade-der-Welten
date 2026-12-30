import type { CockpitViewModel } from "@/lib/cockpit/viewModel";
import { eur, pct } from "./format";

/**
 * „Auf einen Blick“ (Chris 29.12.2026: in wenigen Sekunden sehen, was übrig bleibt und was Aufmerksamkeit braucht).
 * Zeigt nur Zahlen, die weiter unten ohnehin stehen: nichts wird neu berechnet, keine Kennzahl entfällt.
 */
export function AufEinenBlick({ vm }: { vm: CockpitViewModel }) {
  const w = vm.current;
  const anteil = w.revenueNetto > 0 ? w.dbIII / w.revenueNetto : 0;
  const punkte: { text: string; href?: string; ton: "warn" | "crit" }[] = [];
  for (const g of vm.guardrails) {
    if (g.tone === "warn" || g.tone === "crit") {
      const wert = g.value === null ? "" : g.unit === "%" ? `${g.value.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %` : eur(g.value);
      punkte.push({ text: `${g.title}: ${wert} ${g.tone === "crit" ? "(rot)" : "(gelb)"}`, ton: g.tone });
    }
  }
  if (vm.ekGap.missingActiveWithSales90 > 0) punkte.push({ text: `${vm.ekGap.missingActiveWithSales90.toLocaleString("de-DE")} verkaufte Artikel ohne EK (Marge unsicher)`, ton: "warn", href: "/sortiment" });
  if (vm.unterMindestmarge > 0) punkte.push({ text: `${vm.unterMindestmarge.toLocaleString("de-DE")} Artikel unter Mindestmarge`, ton: "warn", href: "/sortiment?aufgabe=preis" });
  return (
    <section className="ck-card ck-blick" aria-label="Auf einen Blick">
      <div className="ck-blick-main">
        <span className="ck-lab">Übrig nach allen Kosten · {vm.windowLabel}</span>
        <b className={`ck-blick-wert ${w.qty === 0 ? "" : w.dbIII >= 0 ? "ck-pos" : "ck-neg"}`}>{eur(w.dbIII)}</b>
        <span className="ck-sub">{pct(anteil, 1)} vom Umsatz</span>
      </div>
      <div className="ck-blick-punkte">
        {punkte.length === 0 ? (
          <span className="ck-blick-ok">Nichts Auffälliges: Ampeln grün, kein EK-Loch bei Verkäufen.</span>
        ) : (
          <>
            <span className="ck-lab">Braucht Aufmerksamkeit</span>
            <ul>
              {punkte.map((p) => (
                <li key={p.text} className={`ck-${p.ton}`}>
                  {p.href ? <a href={p.href}>{p.text} →</a> : p.text}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
