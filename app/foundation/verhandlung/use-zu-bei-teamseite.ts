"use client";

import { useEffect, useRef } from "react";

import { SPIELER_PROFIL_EREIGNIS, TEAM_SEITE_EREIGNIS } from "@/lib/foundation/profil-ruf";

/**
 * Vollbild-Gespräche liegen über der Seite: Ein Klick auf einen Spieler oder ein Team würde Profil bzw. Teamseite unsichtbar
 * darunter öffnen. Darum geht das Fenster dann zu (das Gespräch selbst bleibt offen, wie beim Knopf „Zurück“).
 * `nurTeam`: das Kurzprofil (Arena) wechselt bei einem Spieler-Link nur seinen Inhalt und bleibt stehen.
 */
export function useZuBeiTeamseite(zu: () => void, optionen?: { nurTeam?: boolean }): void {
  const ref = useRef(zu);
  ref.current = zu;
  const nurTeam = Boolean(optionen?.nurTeam);
  useEffect(() => {
    const ruf = () => ref.current();
    const ereignisse = nurTeam ? [TEAM_SEITE_EREIGNIS] : [TEAM_SEITE_EREIGNIS, SPIELER_PROFIL_EREIGNIS];
    for (const e of ereignisse) window.addEventListener(e, ruf);
    return () => {
      for (const e of ereignisse) window.removeEventListener(e, ruf);
    };
  }, [nurTeam]);
}
