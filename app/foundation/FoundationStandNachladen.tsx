"use client";

import { useEffect, useState, type ComponentType } from "react";

import { holeStartStand, type StartStandErgebnis } from "@/lib/foundation/foundation-start-stand";
import type { FoundationPageClientProps } from "@/lib/foundation/tabs/foundation-page-types";

/** Holt den Spielstand und baut die App erst danach auf, mit denselben Props wie früher beim eingebetteten Stand. */
export function FoundationStandNachladen({
  seite,
  App,
}: {
  seite: FoundationPageClientProps;
  App: ComponentType<FoundationPageClientProps>;
}) {
  const [ergebnis, setErgebnis] = useState<StartStandErgebnis | null>(null);
  const [versuch, setVersuch] = useState(0);
  const { initialSaveId, initialSaveMode } = seite;

  useEffect(() => {
    let abgebrochen = false;
    void holeStartStand({ initialSaveId, initialSaveMode }).then((geholt) => {
      if (!abgebrochen) setErgebnis(geholt);
    });
    return () => {
      abgebrochen = true;
    };
  }, [initialSaveId, initialSaveMode, versuch]);

  if (ergebnis?.art === "stand") return <App {...seite} standNachladen={false} initialPersistenceState={ergebnis.stand} />;
  if (ergebnis?.art === "kein-spielstand") return <App {...seite} standNachladen={false} />;

  return (
    <main className="app-shell foundation-shell foundation-app is-new-look">
      {ergebnis ? (
        <div className="foundation-persistence-banner transfer-callout is-warning" role="status">
          <strong>Der Spielstand konnte nicht geladen werden.</strong>
          <button
            className="secondary-button inline-button"
            type="button"
            onClick={() => {
              setErgebnis(null);
              setVersuch((n) => n + 1);
            }}
          >
            Neu laden
          </button>
        </div>
      ) : (
        <div className="foundation-bootstrap-overlay" role="status" aria-live="polite">
          <div className="foundation-bootstrap-overlay-card">
            <strong>Foundation lädt</strong>
            <span>Spielstand wird geholt …</span>
          </div>
        </div>
      )}
    </main>
  );
}
