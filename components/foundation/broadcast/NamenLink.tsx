"use client";

import type { KeyboardEvent, MouseEvent, ReactNode } from "react";

import "./broadcast.css";

/**
 * NAMEN-LINK (Chris, 21.12., wie im Football Manager): Ein Spieler- oder Teamname ist kontextsensitiv. Beim Überfahren wird er
 * unterstrichen; ein Klick GENAU auf den Namen öffnet das Profil, ein Klick irgendwo sonst in der Zeile wählt nur die Zeile.
 * Darum hält der Klick auf den Namen die Zeile heraus (`stopPropagation`). Ein Baustein für alle Listen:
 *
 *   <NamenLink onOpen={() => openPlayerDrawerById(id)} titel="Spielerprofil öffnen">{name}</NamenLink>
 *
 * Tastatur: der Name ist ein Knopf (Tab, Enter, Leertaste). REINE ANZEIGE, keine eigene Navigation.
 */
export function NamenLink({
  children,
  onOpen,
  titel,
  className,
  testId,
}: {
  children: ReactNode;
  onOpen: () => void;
  titel?: string;
  className?: string;
  testId?: string;
}) {
  const beiKlick = (ereignis: MouseEvent) => {
    ereignis.stopPropagation();
    onOpen();
  };
  const beiTaste = (ereignis: KeyboardEvent) => {
    // Enter und Leertaste gehören dem Namen, nicht der Zeile darum herum.
    if (ereignis.key === "Enter" || ereignis.key === " ") ereignis.stopPropagation();
  };
  return (
    <button type="button" className={className ? `bc-name ${className}` : "bc-name"} title={titel} onClick={beiKlick} onKeyDown={beiTaste} data-testid={testId}>
      {children}
    </button>
  );
}
