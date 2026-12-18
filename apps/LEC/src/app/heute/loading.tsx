import { AppShell } from "@/components/shell/AppShell";
import { BereichLaden } from "@/components/shell/Bereich";
import "@/components/orders/bestellungen.css";
import "@/components/report/heute.css";

/** Platzhalter, bis die Seite „Heute“ ihr Gerüst hat. */
export default function Loading() {
  return (
    <AppShell title="Heute" subtitle="wird geladen …">
      <div className="bst heute hx">
        <BereichLaden titel="Heute zu tun" />
        <BereichLaden titel="Letzte 7 Tage" zeilen={2} />
      </div>
    </AppShell>
  );
}
