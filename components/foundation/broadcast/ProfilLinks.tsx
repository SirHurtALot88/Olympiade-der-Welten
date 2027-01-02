"use client";

import type { KeyboardEvent, MouseEvent, ReactNode } from "react";

import { oeffneSpielerProfil, oeffneTeamSeite } from "@/lib/foundation/profil-ruf";
import { springe, type SprungZiel } from "@/lib/foundation/sprung";

import { NamenLink } from "./NamenLink";

type LinkProps = {
  children: ReactNode;
  className?: string;
  testId?: string;
  titel?: string;
  /** "span": Der Link steckt schon in einem Knopf (Karte, Auswahlzeile). Sein Klick bedient den Knopf nicht mit. */
  als?: "knopf" | "span";
};

/**
 * SPIELER-LINK: um Namen ODER Porträt legen, der Klick öffnet das Profil. Ohne Kennung (leerer Platz, unbekannt im Nebel)
 * bleibt der Inhalt einfach stehen.
 */
export function SpielerLink({ id, children, titel = "Spielerprofil öffnen", ...rest }: LinkProps & { id: string | null | undefined }) {
  if (!id) return <>{children}</>;
  return (
    <NamenLink {...rest} titel={titel} onOpen={() => oeffneSpielerProfil(id)}>
      {children}
    </NamenLink>
  );
}

/** TEAM-LINK: um Teamnamen ODER Wappen legen, der Klick öffnet die Teamseite (auch für Auslandsklubs). */
export function TeamLink({ id, children, titel = "Teamseite öffnen", ...rest }: LinkProps & { id: string | null | undefined }) {
  if (!id) return <>{children}</>;
  return (
    <NamenLink {...rest} titel={titel} onOpen={() => oeffneTeamSeite(id)}>
      {children}
    </NamenLink>
  );
}

/**
 * SPRUNG (Sprung-Karte, 02.01.): macht eine Zahl, Zeile oder Kachel zum Link an die passende Stelle. Als Eigenschaften auf das
 * vorhandene Element gestreut, damit sich am Layout nichts ändert: `<div {...sprungEigenschaften(ziel, "…")}>`.
 * Ohne Ziel (`null`) bleibt das Element, wie es ist.
 */
export function sprungEigenschaften(ziel: SprungZiel | null, titel: string) {
  if (!ziel) return {};
  const los = (ereignis: MouseEvent | KeyboardEvent) => {
    ereignis.preventDefault();
    ereignis.stopPropagation();
    springe(ziel);
  };
  return {
    role: "link" as const,
    tabIndex: 0,
    title: titel,
    "data-sprung-link": ziel.art === "profil" ? ziel.reiter : ziel.art,
    onClick: (ereignis: MouseEvent) => los(ereignis),
    onKeyDown: (ereignis: KeyboardEvent) => {
      if (ereignis.key === "Enter" || ereignis.key === " ") los(ereignis);
    },
  };
}
