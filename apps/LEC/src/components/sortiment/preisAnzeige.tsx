"use client";

import type { SortimentRow } from "@/lib/dashboard/viewModel";
import { RANGE_TOLERANCE } from "@/lib/pricing/costEngine";

export const STATUS_PILL: Record<SortimentRow["priceStatus"], { cls: string; label: string }> = {
  // Zielspanne = 25 % bis 33 % Deckungsbeitrags-Marge (Chris, 13.10.), mindestens 4,99 €.
  unter_min: { cls: "p-warn", label: "Marge unter 25 %" },
  im_korridor: { cls: "p-good", label: "Marge 25–33 %" },
  ueber_gut: { cls: "p-muted-pill", label: "Marge über 33 %" },
  // FIX 1: kein Korridor-Status, sondern Kennzeichnung "wir kennen den EK nicht" --
  // bewusst NICHT gruen/rot, damit hier keine falsche Sicherheit vorgetaeuscht wird.
  kein_ek: { cls: "p-muted-pill", label: "EK fehlt" },
};

/** Die Pille der Preis-Ampel; "noch nie eingekauft" ist keine fehlende Eingabe und steht eigens da (Chris, 01.12.). */
export function statusPill(row: Pick<SortimentRow, "priceStatus" | "neverBought">): { cls: string; label: string } {
  return row.neverBought ? { cls: "p-muted-pill", label: "noch nie eingekauft" } : STATUS_PILL[row.priceStatus];
}

export function MicroVelocity({ values, max }: { values: [number, number, number]; max: number }) {
  return (
    <span className="veloc">
      <span className="micro" title="Velocity 30/90/365 T (gleiche Skala)">
        {values.map((v, i) => (
          <i key={i} style={{ height: `${Math.max(2, (v / max) * 20)}px` }} />
        ))}
      </span>
      <span className="vnums">{values.join(" · ")}</span>
    </span>
  );
}

interface CorridorProps {
  min: number;
  good: number;
  vk: number;
  /** Deckungsbeitrags-Grenze: VK, unter dem jeder Verkauf schon vor Fixkosten Geld kostet (roter Marker "DB"). */
  contribution?: number;
  /** Optionaler Cardmarket-Preistrend -- rendert einen zusaetzlichen blauen Markt-Marker (PAGES_CONCEPT §3). */
  marketValue?: number | null;
}

export function Corridor({ min, good, vk, contribution, marketValue }: CorridorProps) {
  const hasContribution = contribution !== undefined && Number.isFinite(contribution) && contribution > 0;
  const rangeMin = Math.min(min, hasContribution ? contribution : min) * 0.7;
  const rangeMax = good * 1.25;
  const range = rangeMax - rangeMin || 1;
  const pos = (x: number) => Math.max(0, Math.min(100, ((x - rangeMin) / range) * 100));
  const meColor =
    vk === 0
      ? "var(--faint)"
      : vk < min * (1 - RANGE_TOLERANCE)
        ? "var(--crit)"
        : vk > good * (1 + RANGE_TOLERANCE)
          ? "var(--market)"
          : "var(--good)";

  return (
    <div className="corridor">
      <div className="crange">
        <div
          className="band"
          style={{ left: `${pos(min)}%`, width: `${pos(good) - pos(min)}%` }}
        />
        {hasContribution && (
          <div
            className="dk"
            style={{ left: `${pos(contribution)}%` }}
            title={`Deckungsbeitrags-Grenze ${contribution.toFixed(2)} € — darunter Verlust pro Verkauf`}
          />
        )}
        <div className="mn" style={{ left: `${pos(min)}%` }} />
        <div className="gx" style={{ left: `${pos(good)}%` }} />
        {marketValue !== undefined && marketValue !== null && marketValue > 0 && (
          <div className="mk" style={{ left: `${pos(marketValue)}%` }} title={`Marktwert ${marketValue.toFixed(2)} €`} />
        )}
        {vk > 0 && <div className="me" style={{ left: `${pos(vk)}%`, background: meColor }} />}
      </div>
      <div className="clabels">
        {hasContribution && <span title="Deckungsbeitrags-Grenze">DB {contribution.toFixed(2)}</span>}
        <span title="VK für 25 % Deckungsbeitrags-Marge">25 % {min.toFixed(2)}</span>
        <span title="VK für 33 % Deckungsbeitrags-Marge">33 % {good.toFixed(2)}</span>
      </div>
    </div>
  );
}
