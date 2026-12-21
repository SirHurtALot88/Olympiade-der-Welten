"use client";

/**
 * Kleine Bausteine der Gebaeude-Seite (30.11.): Symbol je Gebaeude, Stufen-Striche, Zustandsbalken und die Karte der
 * Vorstands-Freigabe. Reine Anzeige, die Zahlen kommen aus `gebaeude-modell.ts`.
 */
import type { FacilityId } from "@/lib/facilities/facility-catalog";

import { C, freigabeBalken, sperrGrund, type FreigabeAnsicht } from "@/app/foundation/facilities-v2/gebaeude-modell";

const GEBAEUDE_PFAD: Record<FacilityId, React.ReactNode> = {
  training_center: <path d="M3 9v6M6 6v12M18 6v12M21 9v6M6 12h12" />,
  recovery_center: (
    <>
      <path d="M12 20s-7-4.5-7-10a4 4 0 017-2.5A4 4 0 0119 10c0 5.5-7 10-7 10z" />
      <path d="M9 11h2l1-2 1 4 1-2h2" />
    </>
  ),
  scouting_office: (
    <>
      <circle cx="11" cy="11" r="6" />
      <path d="M16 16l5 5" />
    </>
  ),
  analytics_room: <path d="M4 20V4M4 20h16M8 16l4-5 3 3 5-7" />,
  fan_shop: <path d="M4 9l1-5h14l1 5M4 9v11h16V9M4 9c0 3 4 3 4 0 0 3 4 3 4 0 0 3 4 3 4 0 0 3 4 3 4 0M10 20v-5h4v5" />,
  marketing_center: (
    <>
      <path d="M3 10v4h3l7 4V6L6 10H3z" />
      <path d="M16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11" />
    </>
  ),
  academy: (
    <>
      <path d="M2 9l10-5 10 5-10 5z" />
      <path d="M6 11v5c3 3 9 3 12 0v-5M22 9v6" />
    </>
  ),
  specialist_wing: <path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.3 6-5.4-3.1-5.4 3.1 1.3-6L3.4 9.3l6-.7z" />,
  arena_upgrade: <path d="M3 19c0-6 4-10 9-10s9 4 9 10H3zM7 19c0-3 2-5 5-5s5 2 5 5M6 9V4M18 9V4" />,
};

export function GebaeudeSymbol({ id }: { id: FacilityId }) {
  return (
    <span className="geb-ico" aria-hidden="true">
      <svg className="bc-icon" viewBox="0 0 24 24">
        {GEBAEUDE_PFAD[id]}
      </svg>
    </span>
  );
}

/** Fuenf Striche: gebaut (gold), geplant (Umriss), offen (grau). */
export function Stufen({ stufe, ziel }: { stufe: number; ziel: number }) {
  return (
    <span className="geb-pips" role="img" aria-label={`Stufe ${stufe} von 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <i key={i} className={i <= stufe ? "is-an" : i <= ziel ? "is-ziel" : undefined} />
      ))}
    </span>
  );
}

export const TON_FARBE = {
  gut: "var(--bc-gut)",
  acht: "var(--bc-acht)",
  warn: "var(--bc-warn)",
  ng: "var(--bc-stumm)",
  /** BAUZEIT: Filter „im Bau“. */
  bau: "var(--bc-gold)",
} as const;

/** Karte "Vorstands-Freigabe": Balken (dieser Ausbau, frei danach, nicht freigegeben) und der Grund im Klartext. */
export function FreigabeKarte({ f, kosten, titel = "Vorstands-Freigabe" }: { f: FreigabeAnsicht; kosten: number; titel?: string }) {
  const b = freigabeBalken(f, kosten);
  const grund = sperrGrund(f, kosten);
  const tag = f.sparauflage ? "is-w" : f.quotePct < 90 ? "is-a" : "is-g";
  // Die Karte zeigt höchstens drei kurze Zeilen; alles Weitere steht im Hover (title), wie bei den anderen Kacheln.
  const mehr = f.gedeckelt
    ? `Diese Saison ausgegeben ${C(f.ausgegeben)}. ${f.grund} Das Geld bleibt auf dem Konto, nur der freie Teil darf für Ablösen und Gebäude ausgegeben werden.` +
      (f.vorschau
        ? ` Nächster Kassensturz nach Spieltag ${f.vorschau.nachSpieltag}: ${f.vorschau.betrag > 0 ? `voraussichtlich +${C(f.vorschau.betrag)}` : "keine neue Freigabe zu erwarten"}.`
        : "")
    : `${f.grund} Ablösen und Gebäude zahlen aus der Kasse.`;
  return (
    <div className="geb-frei" data-testid="gebaeude-freigabe">
      <h4>
        {titel} <span className={`geb-tag ${tag}`}>Quote {f.quotePct} %</span>
      </h4>
      <div className="geb-frei__bal" role="img" aria-label="Investitionstopf, Anteile an der Kasse">
        <em className={b.zu ? "is-zu" : undefined} style={{ width: `${b.ausbauPct}%` }} title="dieser Ausbau" />
        <b style={{ width: `${b.freiPct}%` }} title="frei danach" />
        <u style={{ width: `${b.gesperrtPct}%` }} title="nicht freigegeben" />
      </div>
      <p className="bc-t geb-frei__kurz" title={mehr}>
        {f.gedeckelt ? (
          <>
            Im Topf frei <b>{C(f.frei)}</b> von {C(f.kasse)} Kasse
            <br />
            {kosten > 0 && !grund ? (
              <>
                danach frei <b>{C(f.freiGesamt - kosten)}</b>
              </>
            ) : f.bauGesamt > 0 || f.vorschau ? (
              <span data-testid="gebaeude-baufreigabe">
                Baufreigabe <b>{C(f.bauOffen)}</b> offen
              </span>
            ) : null}
            <br />
            <span className="geb-frei__grund">{f.grund}</span>
          </>
        ) : (
          <>
            <span className="geb-frei__grund">{f.grund}</span>
            <br />
            Ablösen und Gebäude zahlen aus der Kasse.
          </>
        )}
      </p>
    </div>
  );
}
