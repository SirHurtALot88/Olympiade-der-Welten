"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { AppShell } from "@/components/shell/AppShell";
import { bereichFuerPfad } from "@/lib/navigation";
import "@/components/orders/bestellungen.css";
import "@/components/shell/bereich.css";

/**
 * Fehlerseite statt der Standardseite (Review 18.12.2026): Kopfzeile, Unter-Tabs und Suche bleiben, nur der Inhalt zeigt die Meldung.
 * Fehler einzelner Blöcke fängt vorher `BereichFehlerRand` auf der Seite selbst ab.
 */
export default function Fehler({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const pfad = usePathname() ?? "/";
  useEffect(() => {
    console.error("[seite]", error);
  }, [error]);
  return (
    <AppShell title={bereichFuerPfad(pfad).label} subtitle="Fehler">
      <div className="bst">
        <section className="bst-card bereich-fehler" role="alert">
          <h3>Dieser Bereich konnte nicht berechnet werden</h3>
          <p className="bst-sub">Die Daten sind nicht verloren. Ein erneuter Versuch hilft oft; hilft er nicht, steht die Ursache im Server-Protokoll{error.digest ? ` (Kennung ${error.digest})` : ""}.</p>
          <button type="button" className="bst-btn" onClick={() => reset()}>
            Neu laden
          </button>
        </section>
      </div>
    </AppShell>
  );
}
