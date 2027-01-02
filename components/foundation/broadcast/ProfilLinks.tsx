"use client";

import type { ReactNode } from "react";

import { oeffneSpielerProfil, oeffneTeamSeite } from "@/lib/foundation/profil-ruf";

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
