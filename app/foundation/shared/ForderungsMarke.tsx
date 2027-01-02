"use client";

/**
 * FORDERUNGS-MARKE (13.12., Backlog O21): sichtbare Marke an Spielern mit offener Forderung, dazu die Knoepfe Annehmen und Ablehnen.
 * Reine Anzeige ueber `lib/morale/forderungs-anzeige.ts`; die Knoepfe rufen nur die uebergebenen, bereits vorhandenen Schreibwege auf
 * (Trainingsmodus ueber `/api/training`, Kapitaen ernennen, Postfach-Meldung erledigen). Ohne Schreibrecht (`darfHandeln` false) bleiben
 * Marke und Hinweis sichtbar, die Knoepfe fehlen. Keine neue Moral- oder Geldfolge.
 */
import type { MouseEvent } from "react";

import { forderungsTitel, istKnappeForderung, type ForderungsAnzeige } from "@/lib/morale/forderungs-anzeige";

import "./forderungs-marke.css";

/** Kleine Marke fuer Karten und Listen: Anzahl und Kurztext der ersten Forderung. */
export function ForderungsMarke({ forderungen: alle, kompakt = false }: { forderungen: readonly ForderungsAnzeige[]; kompakt?: boolean }) {
  // HINWEIS NUR, WENN ES BRENNT (02.01.): die Marke erscheint erst, wenn eine Forderung knapp wird. Alle stehen weiter im Profil und bei den Verträgen.
  const forderungen = alle.filter(istKnappeForderung);
  if (forderungen.length === 0) return null;
  const erste = forderungen[0]!;
  const hoch = forderungen.some((f) => f.demand.priority === "high");
  return (
    <span
      className={`frd-marke${hoch ? " is-hoch" : ""}`}
      title={forderungen.map(forderungsTitel).join("\n")}
      data-testid="forderungs-marke"
    >
      <i aria-hidden="true">!</i>
      {kompakt ? "Forderung" : erste.kurz}
      {forderungen.length > 1 ? <b className="bc-t">+{forderungen.length - 1}</b> : null}
    </span>
  );
}

export function ForderungsKnoepfe({
  forderungen,
  darfHandeln,
  beschaeftigt = false,
  onAnnehmen,
  onAblehnen,
}: {
  forderungen: readonly ForderungsAnzeige[];
  darfHandeln: boolean;
  beschaeftigt?: boolean;
  onAnnehmen?: (f: ForderungsAnzeige) => void;
  onAblehnen?: (f: ForderungsAnzeige) => void;
}) {
  if (forderungen.length === 0) return <span className="frd-leer">—</span>;
  const stop = (e: MouseEvent) => e.stopPropagation();
  return (
    <div className="frd-liste" onClick={stop} data-testid="forderungs-liste">
      {forderungen.map((f) => (
        <div key={f.demand.demandId} className="frd-zeile" data-testid="forderung" data-typ={f.demand.type}>
          <span className="frd-text" title={forderungsTitel(f)}>
            <b>{f.kurz}</b>
            <small>
              {f.demand.status === "at_risk" ? "unter Druck · " : f.demand.status === "failed" ? "ignoriert · " : ""}
              <span className="bc-plus">+{f.demand.moraleReward}</span> erfüllt · <span className="bc-minus">{f.demand.moralePenalty}</span> ignoriert
            </small>
          </span>
          {darfHandeln && f.annehmbar && onAnnehmen ? (
            <button type="button" className="frd-kn ja" disabled={beschaeftigt} onClick={() => onAnnehmen(f)} data-testid="forderung-annehmen">
              Annehmen
            </button>
          ) : null}
          {darfHandeln && f.ablehnbar && onAblehnen ? (
            <button
              type="button"
              className="frd-kn nein"
              disabled={beschaeftigt}
              onClick={() => onAblehnen(f)}
              title="Wunsch ablehnen: die Meldung wird erledigt, der Wunsch bleibt beim Spieler bestehen und wirkt weiter auf die Moral."
              data-testid="forderung-ablehnen"
            >
              Ablehnen
            </button>
          ) : null}
          {!f.annehmbar && f.wegHinweis ? <em className="frd-hinweis">{f.wegHinweis}</em> : null}
        </div>
      ))}
    </div>
  );
}
