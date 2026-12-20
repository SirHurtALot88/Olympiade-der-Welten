"use client";

import type { ReactNode } from "react";

import type { StationArt } from "@/lib/foundation/spielerprofil-leistung-modell";

/**
 * Kleine Vektorzeichen der Profil-Startseite (Mockup 19.12.): Medaille in Gold, Silber, Bronze, Platz 2 oder 3 (zweifarbig),
 * Saison-Award (Pokal), rotes Kreuz für Verletzung, Karten, Vertrag, Draft. Reine Zeichen, keine Bilder.
 */
const MEDAILLE = { gold: "#f0c35a", silber: "#c9d2de", bronze: "#c98a55" } as const;
const MEDAILLE_NAME = { gold: "Gold", silber: "Silber", bronze: "Bronze", podium: "Platz 2 oder 3" } as const;

function Sym({ name, children }: { name: string; children: ReactNode }) {
  return (
    <svg className="sps-sym" viewBox="0 0 20 20" role="img" aria-label={name}>
      {children}
    </svg>
  );
}

export function MedailleZeichen({ stufe }: { stufe: "gold" | "silber" | "bronze" | "podium" }) {
  const band = <path d="M5 1h3.7l1.3 4.8H7.3zM11.3 1H15l-2.3 4.8H10z" fill="#5c7bd0" />;
  return (
    <Sym name={MEDAILLE_NAME[stufe]}>
      {band}
      {stufe === "podium" ? (
        <>
          <path d="M10 6.5a6.1 6.1 0 1 0 0 12.2z" fill={MEDAILLE.silber} />
          <path d="M10 6.5a6.1 6.1 0 1 1 0 12.2z" fill={MEDAILLE.bronze} />
        </>
      ) : (
        <circle cx="10" cy="12.6" r="6.1" fill={MEDAILLE[stufe]} />
      )}
      <circle cx="10" cy="12.6" r="3.8" fill="none" stroke="rgba(0,0,0,.32)" strokeWidth="1.1" />
    </Sym>
  );
}

export function AwardZeichen() {
  return (
    <Sym name="Saison-Award">
      <path d="M6 2.4h8v4.4a4 4 0 0 1-8 0z" fill="#f0c35a" />
      <path d="M6 3.6H3.4v1.1a2.8 2.8 0 0 0 3 2.8M14 3.6h2.6v1.1a2.8 2.8 0 0 1-3 2.8" fill="none" stroke="#f0c35a" strokeWidth="1.3" />
      <path d="M9.1 10.4h1.8v3.3H9.1z" fill="#f0c35a" />
      <rect x="6" y="13.5" width="8" height="2.8" rx=".7" fill="#f0c35a" />
    </Sym>
  );
}

export function VerletztZeichen() {
  return (
    <Sym name="Verletzung">
      <rect x="1.5" y="1.5" width="17" height="17" rx="3.6" fill="#f4f1ea" />
      <path d="M8 4.4h4V8h3.6v4H12v3.6H8V12H4.4V8H8z" fill="#e0322d" />
    </Sym>
  );
}

export function VertragZeichen() {
  return (
    <Sym name="Wechsel">
      <path d="M5 2h7l4 4v12H5z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M12 2v4h4M7.6 10.2h5.8M7.6 13.6h5.8" fill="none" stroke="currentColor" strokeWidth="1.3" />
    </Sym>
  );
}

export function DraftZeichen() {
  return (
    <Sym name="Draft">
      <path d="M10 2v9.2M6 7.6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M3 12.5V17h14v-4.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    </Sym>
  );
}

export function KarteZeichen({ art }: { art: "gelb" | "rot" }) {
  return (
    <Sym name={art === "gelb" ? "Gelbe Karte" : "Rote Karte"}>
      <rect x="5.2" y="2.4" width="9.6" height="15.2" rx="1.6" style={{ fill: art === "gelb" ? "var(--stufe-gelb)" : "#e5604d" }} transform="rotate(8 10 10)" />
    </Sym>
  );
}

export function ZeitstrafeZeichen() {
  return (
    <Sym name="Zeitstrafe">
      <circle cx="10" cy="11.2" r="6.4" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M10 7.4v4l2.5 1.5M8 2.2h4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </Sym>
  );
}

/** Zeichen einer Station (Plakette). */
export function StationsZeichen({ art, stufe }: { art: StationArt; stufe?: "gold" | "silber" | "bronze" | "podium" }) {
  if (art === "medaille") return <MedailleZeichen stufe={stufe ?? "gold"} />;
  if (art === "award") return <AwardZeichen />;
  if (art === "verletzung") return <VerletztZeichen />;
  if (art === "draft") return <DraftZeichen />;
  return <VertragZeichen />;
}

/** Medaillen als Reihe: Gold, Silber, Bronze mit Zahl; „Platz 2 oder 3“ nur, wenn es solche ungetrennten Podien gibt. */
export function MedaillenReihe({ gold, silber, bronze, podium = 0, nurVorhandene = false }: { gold: number; silber: number; bronze: number; podium?: number; nurVorhandene?: boolean }) {
  const teile: Array<["gold" | "silber" | "bronze" | "podium", number]> = [
    ["gold", gold],
    ["silber", silber],
    ["bronze", bronze],
    ["podium", podium],
  ];
  const sichtbar = teile.filter(([stufe, n]) => (nurVorhandene ? n > 0 : stufe !== "podium" || n > 0));
  if (sichtbar.length === 0) return <span className="is-stumm">–</span>;
  return (
    <span className="sps-med">
      {sichtbar.map(([stufe, n]) => (
        <span key={stufe} title={`${MEDAILLE_NAME[stufe]}: ${n}`}>
          <MedailleZeichen stufe={stufe} />
          {nurVorhandene && n === 1 ? null : <b>{n}</b>}
        </span>
      ))}
    </span>
  );
}
