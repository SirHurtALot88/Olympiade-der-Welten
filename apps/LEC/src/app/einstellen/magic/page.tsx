import { AppShell } from "@/components/shell/AppShell";
import "@/components/orders/bestellungen.css";
import "@/components/tax/tax.css";

export const dynamic = "force-dynamic";

export default function Page() {
  return (
    <AppShell title="Magic einstellen" subtitle="Entwürfe für Magic-Karten, mit Prüfung und Freigabe wie bei Yu-Gi-Oh!.">
      <div className="bst tax">
        <div className="bst-note">
          Magic ist noch nicht freigeschaltet. Geplant: Set und Kartennummer, Foil-Art, Showcase oder Borderless, Sprache und Zustand, dazu die Cardmarket-Werte der
          passenden Version mit Link. Bis dahin stellst du Magic-Karten wie bisher von Hand ein.
        </div>
      </div>
    </AppShell>
  );
}
