"use client";

import { useEffect, useState, type ComponentType } from "react";

import { holeStartStand, type StartStandErgebnis } from "@/lib/foundation/foundation-start-stand";
import type { FoundationPageClientProps } from "@/lib/foundation/tabs/foundation-page-types";

const DAUERT_NACH_MS = 30_000;

/** Lädt die ganze Seite neu (bei abgelaufener Anmeldung führt das auch zur Anmeldung). */
function NeuLaden() {
  return (
    <button className="secondary-button inline-button" type="button" onClick={() => window.location.reload()}>
      Neu laden
    </button>
  );
}

/** Holt den Spielstand und baut die App erst danach auf, mit denselben Props wie früher beim eingebetteten Stand. */
export function FoundationStandNachladen({
  seite,
  App,
}: {
  seite: FoundationPageClientProps;
  App: ComponentType<FoundationPageClientProps>;
}) {
  const [ergebnis, setErgebnis] = useState<StartStandErgebnis | null>(null);
  const [dauert, setDauert] = useState(false);
  const { initialSaveId, initialSaveMode } = seite;

  useEffect(() => {
    let abgebrochen = false;
    // Bleibt die Übertragung mitten im Antworttext hängen, greift kein Zeitlimit: dann gibt es hier den Knopf.
    const hinweis = window.setTimeout(() => setDauert(true), DAUERT_NACH_MS);
    holeStartStand({ initialSaveId, initialSaveMode })
      .catch((): StartStandErgebnis => ({ art: "fehler" }))
      .then((geholt) => {
        if (!abgebrochen) setErgebnis(geholt);
      });
    return () => {
      abgebrochen = true;
      window.clearTimeout(hinweis);
    };
  }, [initialSaveId, initialSaveMode]);

  if (ergebnis?.art === "stand") return <App {...seite} standNachladen={false} initialPersistenceState={ergebnis.stand} />;
  if (ergebnis?.art === "kein-spielstand") return <App {...seite} standNachladen={false} />;

  return (
    <main className="app-shell foundation-shell foundation-app is-new-look">
      {ergebnis ? (
        <div className="foundation-persistence-banner transfer-callout is-warning" role="status">
          <strong>Der Spielstand konnte nicht geladen werden.</strong>
          <NeuLaden />
        </div>
      ) : (
        <div className="foundation-bootstrap-overlay" role="status" aria-live="polite">
          <div className="foundation-bootstrap-overlay-card">
            <strong>Foundation lädt</strong>
            <span>Spielstand wird geladen …</span>
            {dauert ? (
              <>
                <span>Das dauert länger als gewöhnlich.</span>
                <NeuLaden />
              </>
            ) : null}
          </div>
        </div>
      )}
    </main>
  );
}
