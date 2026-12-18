import { AppShell } from "./AppShell";
import { BereichLaden } from "./Bereich";
import "@/components/orders/bestellungen.css";

/**
 * Gerüst für `loading.tsx` jeder Seite (Review 18.12.2026): Kopfzeile, Unter-Tabs und Suche stehen sofort,
 * darunter Platzhalter, bis die Seite ihre Daten hat.
 */
export function SeitenGeruest({ titel, karten = ["Übersicht", "Liste"] }: { titel: string; karten?: string[] }) {
  return (
    <AppShell title={titel} subtitle="wird geladen …">
      <div className="bst">
        {karten.map((k, i) => (
          <BereichLaden key={k} titel={k} zeilen={i === 0 ? 3 : 4} />
        ))}
      </div>
    </AppShell>
  );
}
