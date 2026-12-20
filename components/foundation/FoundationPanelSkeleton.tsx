"use client";

import { useEffect, useState } from "react";

/** Nach so vielen Millisekunden Skelett gilt das Laden als gescheitert (Fehlerklasse 9, Chris 20.12.). */
const LADEN_FEHLGESCHLAGEN_NACH_MS = 25_000;

type FoundationPanelSkeletonProps = {
  variant?: "default" | "homeV2" | "marketV2" | "lineup" | "teams" | "seasonV2" | "trainingCompact";
  label?: string;
  testId?: string;
  id?: string;
  sectionClassName?: string;
};

export default function FoundationPanelSkeleton({
  variant = "default",
  label = "Ansicht wird vorbereitet…",
  testId,
  id,
  sectionClassName,
}: FoundationPanelSkeletonProps) {
  const [zuLange, setZuLange] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setZuLange(true), LADEN_FEHLGESCHLAGEN_NACH_MS);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <div
      className={`foundation-panel-skeleton foundation-panel-skeleton--${variant}${sectionClassName ? ` ${sectionClassName}` : ""}`}
      id={id}
      data-testid={testId}
      aria-busy={zuLange ? undefined : "true"}
      aria-live="polite"
    >
      {zuLange ? (
        <span className="foundation-panel-skeleton__pill" role="alert" data-testid="foundation-panel-skeleton-fehler">
          Laden fehlgeschlagen ·{" "}
          <button type="button" className="foundation-panel-skeleton__neu" onClick={() => window.location.reload()}>
            Neu laden
          </button>
        </span>
      ) : (
        <span className="foundation-panel-skeleton__pill">{label}</span>
      )}
      <div className="foundation-panel-skeleton__grid">
        <div className="foundation-panel-skeleton__block is-wide" />
        <div className="foundation-panel-skeleton__block" />
        <div className="foundation-panel-skeleton__block" />
        {variant === "marketV2" ? (
          <>
            <div className="foundation-panel-skeleton__block is-tall" />
            <div className="foundation-panel-skeleton__block is-tall" />
            <div className="foundation-panel-skeleton__block is-tall" />
          </>
        ) : null}
        {variant === "lineup" ? (
          <>
            <div className="foundation-panel-skeleton__block is-tall" />
            <div className="foundation-panel-skeleton__block is-tall" />
          </>
        ) : null}
        {variant === "seasonV2" ? (
          <>
            <div className="foundation-panel-skeleton__block is-wide is-tall" />
            <div className="foundation-panel-skeleton__block is-wide" />
          </>
        ) : null}
        {variant === "trainingCompact" ? (
          <>
            <div className="foundation-panel-skeleton__block is-wide" />
            <div className="foundation-panel-skeleton__block is-tall" />
            <div className="foundation-panel-skeleton__block is-tall" />
          </>
        ) : null}
      </div>
    </div>
  );
}
