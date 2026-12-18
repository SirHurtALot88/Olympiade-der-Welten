"use client";

import { Component, type ReactNode } from "react";
import "./bereich.css";

/**
 * Fehlerrand je Bereich einer Seite (Review 18.12.2026): fällt eine Berechnung aus, zeigt nur dieser Block eine Meldung mit
 * „Neu laden“, der Rest der Seite bleibt. Das Laden selbst deckt `<Suspense fallback={<BereichLaden …/>}>` ab.
 */
interface Props {
  titel: string;
  children: ReactNode;
}

export class BereichFehlerRand extends Component<Props, { fehler: boolean }> {
  state = { fehler: false };
  static getDerivedStateFromError() {
    return { fehler: true };
  }
  componentDidCatch(e: unknown) {
    console.error(`[bereich:${this.props.titel}]`, e);
  }
  render() {
    if (!this.state.fehler) return this.props.children;
    return (
      <section className="bst-card bereich-fehler" role="alert">
        <h3>{this.props.titel}</h3>
        <p className="bst-sub">Dieser Bereich konnte nicht berechnet werden. Der Rest der Seite ist in Ordnung.</p>
        <button type="button" className="bst-btn" onClick={() => window.location.reload()}>
          Neu laden
        </button>
      </section>
    );
  }
}

/** Platzhalter, solange ein Bereich rechnet. */
export function BereichLaden({ titel, zeilen = 3 }: { titel: string; zeilen?: number }) {
  return (
    <section className="bst-card bereich-laden" aria-busy="true" aria-live="polite">
      <h3>{titel}</h3>
      <p className="bst-sub">Wird geladen …</p>
      {Array.from({ length: zeilen }, (_, i) => (
        <div key={i} className="bereich-balken" style={{ width: `${92 - i * 14}%` }} />
      ))}
    </section>
  );
}
